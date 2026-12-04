//! The local HTTP side of the relay, which the web app talks to.
//!
//! - `GET /events` is a Server-Sent Events stream announcing each new screenshot.
//! - `GET /screenshots/{id}` returns the image.
//! - `GET /health` reports that the relay is up.

use std::convert::Infallible;
use std::sync::Arc;

use axum::Json;
use axum::Router;
use axum::extract::{Path, Request, State};
use axum::http::header::{ACCESS_CONTROL_ALLOW_ORIGIN, CACHE_CONTROL, CONTENT_TYPE, ORIGIN, VARY};
use axum::http::{HeaderName, HeaderValue, StatusCode};
use axum::middleware::{self, Next};
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use futures_util::stream::{self, Stream, StreamExt};
use serde_json::json;
use tokio_stream::wrappers::BroadcastStream;

use crate::store::Store;

pub struct AppState {
    pub store: Store,
    /// Origins of the web app allowed to read from the relay.
    pub app_origins: Vec<String>,
    /// Whether a chat is configured, i.e. screenshots will actually be relayed.
    pub relaying: bool,
}

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/events", get(events))
        .route("/screenshots/{id}", get(screenshot))
        .layer(middleware::from_fn_with_state(state.clone(), cross_origin))
        .with_state(state)
}

/// Lets the web app, which is served from another origin, read the responses.
async fn cross_origin(
    State(state): State<Arc<AppState>>,
    request: Request,
    next: Next,
) -> Response {
    let origin = request.headers().get(ORIGIN).cloned();
    let mut response = next.run(request).await;
    let headers = response.headers_mut();
    if let Some(origin) = origin {
        let allowed = origin
            .to_str()
            .is_ok_and(|o| state.app_origins.iter().any(|allowed| allowed == o));
        if allowed {
            headers.insert(ACCESS_CONTROL_ALLOW_ORIGIN, origin);
        }
    }
    headers.insert(VARY, HeaderValue::from_static("Origin"));
    // The app runs cross-origin isolated (COEP) for its WASM engine; without this header
    // the browser would refuse the image even when CORS allows it.
    headers.insert(
        HeaderName::from_static("cross-origin-resource-policy"),
        HeaderValue::from_static("cross-origin"),
    );
    response
}

async fn health(State(state): State<Arc<AppState>>) -> Json<serde_json::Value> {
    Json(json!({ "status": "ok", "relaying": state.relaying }))
}

async fn events(
    State(state): State<Arc<AppState>>,
) -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    // A first event right away lets the app show "connected" without waiting for a screenshot.
    let hello = Event::default()
        .event("hello")
        .data(json!({ "relaying": state.relaying }).to_string());
    let live = BroadcastStream::new(state.store.subscribe()).filter_map(|item| async move {
        // A lagged receiver just misses old announcements; the stream itself carries on.
        let announcement = item.ok()?;
        let event = Event::default()
            .event("screenshot")
            .id(announcement.id.to_string())
            .data(serde_json::to_string(&announcement).ok()?);
        Some(Ok(event))
    });
    Sse::new(stream::once(async { Ok(hello) }).chain(live)).keep_alive(KeepAlive::default())
}

async fn screenshot(State(state): State<Arc<AppState>>, Path(id): Path<u64>) -> Response {
    match state.store.get(id) {
        Some((mime, bytes)) => (
            [
                (CONTENT_TYPE, HeaderValue::from_static(mime)),
                (CACHE_CONTROL, HeaderValue::from_static("no-store")),
            ],
            bytes,
        )
            .into_response(),
        None => (
            StatusCode::NOT_FOUND,
            "screenshot not found or no longer kept",
        )
            .into_response(),
    }
}
