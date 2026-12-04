//! Settings, read from environment variables (and a `.env` file next to where the relay runs).

use std::env;
use std::fmt;
use std::net::SocketAddr;

/// Which chat's posts are relayed.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ChatFilter {
    /// Numeric chat id, e.g. `-1001234567890` for a channel.
    Id(i64),
    /// Public username without the leading `@`, lowercased.
    Username(String),
}

impl ChatFilter {
    fn parse(raw: &str) -> Result<Self, String> {
        let raw = raw.trim();
        if let Some(name) = raw.strip_prefix('@') {
            if name.is_empty() {
                return Err("TELEGRAM_CHAT_ID is '@' with no username after it".into());
            }
            return Ok(Self::Username(name.to_lowercase()));
        }
        raw.parse::<i64>().map(Self::Id).map_err(|_| {
            format!("TELEGRAM_CHAT_ID must be a numeric chat id or an @username, got '{raw}'")
        })
    }

    pub fn matches(&self, chat_id: i64, username: Option<&str>) -> bool {
        match self {
            Self::Id(id) => *id == chat_id,
            Self::Username(name) => username.is_some_and(|u| u.to_lowercase() == *name),
        }
    }
}

impl fmt::Display for ChatFilter {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Id(id) => write!(f, "{id}"),
            Self::Username(name) => write!(f, "@{name}"),
        }
    }
}

#[derive(Debug, Clone)]
pub struct Config {
    pub bot_token: String,
    /// `None` runs in discovery mode: nothing is relayed, but each chat that posts is logged
    /// with its id so it can be copied into `TELEGRAM_CHAT_ID`.
    pub chat: Option<ChatFilter>,
    pub listen: SocketAddr,
    /// Origins of the web app that may read from the relay.
    pub app_origins: Vec<String>,
    /// Base URL of the Bot API. Only changed for tests or a self-hosted Bot API server.
    pub api_base: String,
}

const DEFAULT_LISTEN: &str = "127.0.0.1:8787";
const DEFAULT_ORIGINS: &str =
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173";
const DEFAULT_API_BASE: &str = "https://api.telegram.org";

fn var(name: &str) -> Option<String> {
    env::var(name)
        .ok()
        .map(|v| v.trim().to_owned())
        .filter(|v| !v.is_empty())
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let bot_token = var("TELEGRAM_BOT_TOKEN").ok_or(
            "TELEGRAM_BOT_TOKEN is not set. Create a bot with @BotFather and put its token in .env",
        )?;
        let chat = var("TELEGRAM_CHAT_ID")
            .map(|raw| ChatFilter::parse(&raw))
            .transpose()?;
        let listen_raw = var("RELAY_LISTEN").unwrap_or_else(|| DEFAULT_LISTEN.into());
        let listen = listen_raw.parse().map_err(|_| {
            format!("RELAY_LISTEN must look like 127.0.0.1:8787, got '{listen_raw}'")
        })?;
        let app_origins = var("APP_ORIGINS")
            .unwrap_or_else(|| DEFAULT_ORIGINS.into())
            .split(',')
            .map(|o| o.trim().trim_end_matches('/').to_owned())
            .filter(|o| !o.is_empty())
            .collect();
        let api_base = var("TELEGRAM_API_BASE")
            .unwrap_or_else(|| DEFAULT_API_BASE.into())
            .trim_end_matches('/')
            .to_owned();
        Ok(Self {
            bot_token,
            chat,
            listen,
            app_origins,
            api_base,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_numeric_ids_and_usernames() {
        assert_eq!(
            ChatFilter::parse("-1001234567890"),
            Ok(ChatFilter::Id(-1001234567890))
        );
        assert_eq!(
            ChatFilter::parse(" @MyChannel "),
            Ok(ChatFilter::Username("mychannel".into()))
        );
        assert!(ChatFilter::parse("my channel").is_err());
        assert!(ChatFilter::parse("@").is_err());
    }

    #[test]
    fn matches_by_id_or_username() {
        assert!(ChatFilter::Id(-5).matches(-5, None));
        assert!(!ChatFilter::Id(-5).matches(-6, Some("x")));
        assert!(ChatFilter::Username("janggi".into()).matches(1, Some("Janggi")));
        assert!(!ChatFilter::Username("janggi".into()).matches(1, None));
    }
}
