//! The small part of the Telegram Bot API the relay needs: long polling for updates and
//! downloading the files attached to them.

use std::fmt;
use std::time::Duration;

use bytes::Bytes;
use serde::Deserialize;
use serde::de::DeserializeOwned;

/// How long Telegram may hold a `getUpdates` request open waiting for something to arrive.
const LONG_POLL_SECS: u64 = 50;
/// The Bot API refuses to serve files larger than this.
pub const MAX_DOWNLOAD_BYTES: u64 = 20 * 1024 * 1024;

#[derive(Debug)]
pub enum Error {
    /// The request never got a usable answer (network, TLS, timeout, bad JSON).
    Transport(String),
    /// Telegram answered with `ok: false`.
    Api { code: i64, description: String },
}

impl Error {
    /// Telegram returns 409 when another consumer is polling this bot or a webhook is set.
    pub fn is_conflict(&self) -> bool {
        matches!(self, Self::Api { code: 409, .. })
    }

    pub fn is_unauthorized(&self) -> bool {
        matches!(self, Self::Api { code: 401, .. })
    }
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Transport(message) => write!(f, "{message}"),
            Self::Api { code, description } => write!(f, "Telegram error {code}: {description}"),
        }
    }
}

impl From<reqwest::Error> for Error {
    fn from(err: reqwest::Error) -> Self {
        // Request URLs contain the bot token, so strip the URL before the error is ever printed.
        let err = err.without_url();
        // reqwest's own message is terse ("error sending request"); the causes say why.
        let mut message = err.to_string();
        let mut cause = std::error::Error::source(&err);
        while let Some(inner) = cause {
            message.push_str(&format!(": {inner}"));
            cause = inner.source();
        }
        Self::Transport(message)
    }
}

#[derive(Deserialize)]
struct ApiResponse<T> {
    ok: bool,
    result: Option<T>,
    error_code: Option<i64>,
    description: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct User {
    pub username: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct Update {
    pub update_id: i64,
    pub message: Option<Message>,
    pub channel_post: Option<Message>,
}

#[derive(Debug, Deserialize)]
pub struct Message {
    /// Unix time the message was sent.
    pub date: i64,
    pub chat: Chat,
    /// The same photo in several sizes.
    pub photo: Option<Vec<PhotoSize>>,
    /// Set when the image was sent uncompressed, "as a file".
    pub document: Option<Document>,
}

#[derive(Debug, Deserialize)]
pub struct Chat {
    pub id: i64,
    pub title: Option<String>,
    pub username: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PhotoSize {
    pub file_id: String,
    pub width: u32,
    pub height: u32,
    pub file_size: Option<u64>,
}

#[derive(Debug, Deserialize)]
pub struct Document {
    pub file_id: String,
    pub mime_type: Option<String>,
    pub file_size: Option<u64>,
}

#[derive(Debug, Deserialize)]
struct File {
    file_path: Option<String>,
}

pub struct Client {
    http: reqwest::Client,
    api_base: String,
    token: String,
}

impl Client {
    pub fn new(api_base: &str, token: &str) -> Result<Self, Error> {
        let http = reqwest::Client::builder()
            // Must outlast the long poll, or every idle poll would end in a timeout error.
            .timeout(Duration::from_secs(LONG_POLL_SECS + 20))
            .connect_timeout(Duration::from_secs(15))
            .build()?;
        Ok(Self {
            http,
            api_base: api_base.to_owned(),
            token: token.to_owned(),
        })
    }

    async fn call<T: DeserializeOwned>(
        &self,
        method: &str,
        params: &[(&str, String)],
    ) -> Result<T, Error> {
        let url = format!("{}/bot{}/{}", self.api_base, self.token, method);
        let body: ApiResponse<T> = self
            .http
            .get(url)
            .query(params)
            .send()
            .await?
            .json()
            .await?;
        match body.result {
            Some(result) if body.ok => Ok(result),
            _ => Err(Error::Api {
                code: body.error_code.unwrap_or(0),
                description: body.description.unwrap_or_else(|| "no description".into()),
            }),
        }
    }

    pub async fn get_me(&self) -> Result<User, Error> {
        self.call("getMe", &[]).await
    }

    /// Waits for updates after `offset`. Returns an empty list when the long poll times out.
    pub async fn get_updates(&self, offset: Option<i64>) -> Result<Vec<Update>, Error> {
        let mut params = vec![
            ("timeout", LONG_POLL_SECS.to_string()),
            (
                "allowed_updates",
                r#"["message","channel_post"]"#.to_owned(),
            ),
        ];
        if let Some(offset) = offset {
            params.push(("offset", offset.to_string()));
        }
        self.call("getUpdates", &params).await
    }

    /// Downloads the file behind a `file_id`.
    pub async fn download(&self, file_id: &str) -> Result<Bytes, Error> {
        let file: File = self
            .call("getFile", &[("file_id", file_id.to_owned())])
            .await?;
        let path = file
            .file_path
            .ok_or_else(|| Error::Transport("Telegram returned no file path".into()))?;
        let url = format!("{}/file/bot{}/{}", self.api_base, self.token, path);
        let response = self.http.get(url).send().await?.error_for_status()?;
        Ok(response.bytes().await?)
    }
}

impl Message {
    /// The best image attached to the message, as `(file_id, size if known)`.
    ///
    /// For photos that is the largest rendition. A document only counts when Telegram
    /// labels it as an image.
    pub fn image(&self) -> Option<(&str, Option<u64>)> {
        if let Some(largest) = self
            .photo
            .as_ref()
            .and_then(|sizes| sizes.iter().max_by_key(|p| p.width * p.height))
        {
            return Some((&largest.file_id, largest.file_size));
        }
        let doc = self.document.as_ref()?;
        doc.mime_type
            .as_deref()
            .is_some_and(|mime| mime.starts_with("image/"))
            .then_some((doc.file_id.as_str(), doc.file_size))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn message(json: &str) -> Message {
        serde_json::from_str(json).expect("valid message JSON")
    }

    #[test]
    fn picks_the_largest_photo_size() {
        let msg = message(
            r#"{"date":1,"chat":{"id":-100,"title":"Janggi"},
                "photo":[{"file_id":"small","width":90,"height":160},
                         {"file_id":"big","width":591,"height":1280,"file_size":70000},
                         {"file_id":"mid","width":320,"height":693}]}"#,
        );
        assert_eq!(msg.image(), Some(("big", Some(70000))));
    }

    #[test]
    fn accepts_image_documents_only() {
        let png = message(
            r#"{"date":1,"chat":{"id":1},"document":{"file_id":"f","mime_type":"image/png"}}"#,
        );
        assert_eq!(png.image(), Some(("f", None)));
        let pdf = message(
            r#"{"date":1,"chat":{"id":1},"document":{"file_id":"f","mime_type":"application/pdf"}}"#,
        );
        assert_eq!(pdf.image(), None);
        let text = message(r#"{"date":1,"chat":{"id":1}}"#);
        assert_eq!(text.image(), None);
    }

    #[test]
    fn parses_a_channel_post_update() {
        let update: Update = serde_json::from_str(
            r#"{"update_id":7,"channel_post":{"message_id":3,"date":1700000000,
                "chat":{"id":-1001,"title":"Janggi","username":"janggi_shots","type":"channel"},
                "photo":[{"file_id":"a","file_unique_id":"u","width":591,"height":1280}]}}"#,
        )
        .expect("valid update JSON");
        assert_eq!(update.update_id, 7);
        let post = update.channel_post.expect("channel post");
        assert_eq!(post.chat.id, -1001);
        assert_eq!(post.chat.username.as_deref(), Some("janggi_shots"));
        assert!(update.message.is_none());
    }
}
