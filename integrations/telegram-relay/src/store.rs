//! Screenshots received from Telegram, kept in memory for the web app to fetch.

use std::collections::VecDeque;
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

use bytes::Bytes;
use serde::Serialize;
use tokio::sync::broadcast;

/// How many recent screenshots stay available for download.
const KEEP: usize = 20;

/// What the web app is told about a new screenshot.
#[derive(Debug, Clone, Serialize)]
pub struct Announcement {
    pub id: u64,
    /// Path on the relay the image can be fetched from.
    pub url: String,
    pub mime: &'static str,
    /// Unix time the relay received the image.
    pub received_at: u64,
}

struct Stored {
    id: u64,
    mime: &'static str,
    bytes: Bytes,
}

pub struct Store {
    next_id: AtomicU64,
    recent: Mutex<VecDeque<Stored>>,
    announcements: broadcast::Sender<Announcement>,
}

impl Store {
    pub fn new() -> Self {
        let (announcements, _) = broadcast::channel(16);
        Self {
            next_id: AtomicU64::new(1),
            recent: Mutex::new(VecDeque::new()),
            announcements,
        }
    }

    /// Saves an image and tells every connected web app about it.
    /// Returns the announcement and how many listeners received it.
    pub fn add(&self, mime: &'static str, bytes: Bytes, received_at: u64) -> (Announcement, usize) {
        let id = self.next_id.fetch_add(1, Ordering::Relaxed);
        {
            let mut recent = self.recent.lock().expect("store lock");
            recent.push_back(Stored { id, mime, bytes });
            while recent.len() > KEEP {
                recent.pop_front();
            }
        }
        let announcement = Announcement {
            id,
            url: format!("/screenshots/{id}"),
            mime,
            received_at,
        };
        // Sending fails only when nobody is listening, which is fine.
        let listeners = self.announcements.send(announcement.clone()).unwrap_or(0);
        (announcement, listeners)
    }

    pub fn get(&self, id: u64) -> Option<(&'static str, Bytes)> {
        let recent = self.recent.lock().expect("store lock");
        recent
            .iter()
            .find(|s| s.id == id)
            .map(|s| (s.mime, s.bytes.clone()))
    }

    pub fn subscribe(&self) -> broadcast::Receiver<Announcement> {
        self.announcements.subscribe()
    }
}

/// Identifies the image formats a browser can decode, from the file's first bytes.
pub fn sniff_image(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some("image/jpeg")
    } else if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some("image/png")
    } else if bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some("image/webp")
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sniffs_common_formats() {
        assert_eq!(sniff_image(&[0xFF, 0xD8, 0xFF, 0xE0]), Some("image/jpeg"));
        assert_eq!(sniff_image(b"\x89PNG\r\n\x1a\n...."), Some("image/png"));
        assert_eq!(sniff_image(b"RIFF\0\0\0\0WEBPVP8 "), Some("image/webp"));
        assert_eq!(sniff_image(b"%PDF-1.7"), None);
        assert_eq!(sniff_image(b""), None);
    }

    #[test]
    fn keeps_only_recent_screenshots() {
        let store = Store::new();
        for _ in 0..KEEP + 5 {
            store.add("image/png", Bytes::from_static(b"x"), 0);
        }
        assert!(store.get(1).is_none());
        assert!(store.get(5).is_none());
        assert!(store.get(6).is_some());
        assert!(store.get((KEEP + 5) as u64).is_some());
    }

    #[tokio::test]
    async fn announces_new_screenshots_to_subscribers() {
        let store = Store::new();
        let mut rx = store.subscribe();
        let (sent, listeners) = store.add("image/jpeg", Bytes::from_static(b"abc"), 42);
        assert_eq!(listeners, 1);
        let got = rx.recv().await.expect("announcement");
        assert_eq!(got.id, sent.id);
        assert_eq!(got.url, format!("/screenshots/{}", sent.id));
        assert_eq!(
            store.get(got.id),
            Some(("image/jpeg", Bytes::from_static(b"abc")))
        );
    }
}
