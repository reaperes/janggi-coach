//! telegram-relay: watches a Telegram chat for screenshots and hands them to the
//! janggi-coach web app, which then runs its "import from screenshot" on them.
//!
//! The bot token stays in this process. The web app only ever talks to the local HTTP
//! server in `server.rs`.

mod config;
mod server;
mod store;
mod telegram;

use std::future::IntoFuture;
use std::process::ExitCode;
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use config::Config;
use server::AppState;
use telegram::{Client, Message, Update};

/// Posts older than this when they reach the relay are skipped. Telegram keeps undelivered
/// updates for a day, and replaying yesterday's screenshots on startup would be a surprise.
const MAX_POST_AGE_SECS: i64 = 5 * 60;
/// Wait before the first retry of a failed poll; it doubles with each failure in a row.
const RETRY_DELAY_MIN: Duration = Duration::from_secs(1);
/// The wait between retries never grows past this.
const RETRY_DELAY_MAX: Duration = Duration::from_secs(15);

/// The wait after a failed poll, given the wait used after the one before it (`None` when
/// the previous poll succeeded): 1 s, 2 s, 4 s, 8 s, then 15 s for as long as it keeps failing.
fn next_retry_delay(previous: Option<Duration>) -> Duration {
    match previous {
        None => RETRY_DELAY_MIN,
        Some(delay) => (delay * 2).min(RETRY_DELAY_MAX),
    }
}

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn chat_label(msg: &Message) -> String {
    let name = msg
        .chat
        .title
        .clone()
        .or_else(|| msg.chat.username.as_ref().map(|u| format!("@{u}")))
        .unwrap_or_else(|| "(no title)".into());
    format!("\"{name}\" (id {})", msg.chat.id)
}

async fn handle_update(update: Update, config: &Config, client: &Client, state: &AppState) {
    let Some(msg) = update.channel_post.or(update.message) else {
        return;
    };

    let Some(filter) = &config.chat else {
        // Discovery mode: show which chat this was so its id can be configured.
        println!(
            "Post seen in chat {}. To relay screenshots from it, set TELEGRAM_CHAT_ID={} and restart.",
            chat_label(&msg),
            msg.chat.id
        );
        return;
    };
    if !filter.matches(msg.chat.id, msg.chat.username.as_deref()) {
        return;
    }
    let Some((file_id, size)) = msg.image() else {
        return;
    };

    let age = now() as i64 - msg.date;
    if age > MAX_POST_AGE_SECS {
        println!("Skipped an image posted {age}s ago (older than {MAX_POST_AGE_SECS}s).");
        return;
    }
    if size.is_some_and(|s| s > telegram::MAX_DOWNLOAD_BYTES) {
        println!("Skipped an image larger than the 20 MB the Bot API can serve.");
        return;
    }

    let bytes = match client.download(file_id).await {
        Ok(bytes) => bytes,
        Err(err) => {
            eprintln!("Could not download the image: {err}");
            return;
        }
    };
    let Some(mime) = store::sniff_image(&bytes) else {
        println!("Skipped a file that is not a JPEG, PNG or WebP image.");
        return;
    };
    let (announcement, listeners) = state.store.add(mime, bytes.clone(), now());
    println!(
        "Screenshot #{} from {} ({mime}, {} KB) -> {}",
        announcement.id,
        chat_label(&msg),
        bytes.len() / 1024,
        match listeners {
            0 => "no web app is connected, so nothing opened it".to_owned(),
            1 => "sent to 1 connected web app".to_owned(),
            n => format!("sent to {n} connected web apps"),
        }
    );
}

/// Long-polls Telegram forever, retrying after errors with a growing wait (see
/// `next_retry_delay`). One successful poll puts the wait back to its start.
async fn poll(config: Config, client: Client, state: Arc<AppState>) {
    let mut offset = None;
    let mut retry_delay: Option<Duration> = None;
    loop {
        match client.get_updates(offset).await {
            Ok(updates) => {
                retry_delay = None;
                for update in updates {
                    // Acknowledge by asking for the next id on the following poll.
                    offset = Some(update.update_id + 1);
                    handle_update(update, &config, &client, &state).await;
                }
            }
            Err(err) => {
                if err.is_conflict() {
                    eprintln!(
                        "{err}\n  Another program is reading this bot's updates, or a webhook is set. \
                         Use a bot dedicated to this relay (or remove the webhook with deleteWebhook)."
                    );
                } else {
                    eprintln!("Could not get updates: {err}");
                }
                let delay = next_retry_delay(retry_delay);
                retry_delay = Some(delay);
                eprintln!("  Trying again in {} s.", delay.as_secs());
                tokio::time::sleep(delay).await;
            }
        }
    }
}

async fn run() -> Result<(), String> {
    // A missing .env is fine; the variables may come from the real environment.
    let _ = dotenvy::dotenv();
    let config = Config::from_env()?;
    let client = Client::new(&config.api_base, &config.bot_token)
        .map_err(|err| format!("Could not set up the HTTP client: {err}"))?;

    let me = client.get_me().await.map_err(|err| {
        if err.is_unauthorized() {
            "Telegram rejected the bot token. Check TELEGRAM_BOT_TOKEN.".to_owned()
        } else {
            format!("Could not reach Telegram: {err}")
        }
    })?;
    println!(
        "Signed in to Telegram as @{}",
        me.username.as_deref().unwrap_or("(unknown bot)")
    );
    match &config.chat {
        Some(filter) => println!("Relaying images posted in chat {filter}"),
        None => println!(
            "TELEGRAM_CHAT_ID is not set: nothing will be relayed yet.\n  \
             Post anything in the chat (with the bot added as an admin) and its id will be printed here."
        ),
    }

    let state = Arc::new(AppState {
        store: store::Store::new(),
        app_origins: config.app_origins.clone(),
        relaying: config.chat.is_some(),
    });
    let listener = tokio::net::TcpListener::bind(config.listen)
        .await
        .map_err(|err| format!("Could not listen on {}: {err}", config.listen))?;
    println!("Serving the web app at http://{}", config.listen);
    println!("  allowed app origins: {}", config.app_origins.join(", "));

    tokio::spawn(poll(config, client, state.clone()));
    // Stop at once on Ctrl-C. A graceful shutdown would wait for every web app to close its
    // event stream, which an open browser tab never does.
    tokio::select! {
        served = axum::serve(listener, server::router(state)).into_future() => {
            served.map_err(|err| format!("HTTP server error: {err}"))
        }
        _ = tokio::signal::ctrl_c() => {
            println!("\nStopping.");
            Ok(())
        }
    }
}

#[tokio::main]
async fn main() -> ExitCode {
    match run().await {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("error: {message}");
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn retry_delay_doubles_up_to_the_cap() {
        let mut delay = None;
        let mut seen = Vec::new();
        for _ in 0..7 {
            let next = next_retry_delay(delay);
            seen.push(next.as_secs());
            delay = Some(next);
        }
        assert_eq!(seen, [1, 2, 4, 8, 15, 15, 15]);
    }
}
