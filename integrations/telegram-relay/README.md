# telegram-relay

Watches a Telegram chat and hands every screenshot posted there to the janggi-coach web app
(`../../app`), which then opens its "import from screenshot" dialog on it automatically.

```
Telegram channel --(Bot API, long polling)--> telegram-relay --(SSE + HTTP on 127.0.0.1)--> web server (/relay) --> web app
```

The bot token stays inside this program. The web app reaches the relay's local
HTTP server through its own web server, which passes `/relay/*` on, so nothing secret ends up
in the browser and the relay needs no public address.

## Setup

1. **Create a bot.** Talk to [@BotFather](https://t.me/BotFather), send `/newbot`, and copy the
   token. Use a bot made only for this relay: Telegram delivers a bot's updates to one reader.
2. **Add the bot to the chat.** For a channel, add it as an administrator (bots only receive
   channel posts as admins). For a group, either make it an admin or turn off privacy mode in
   BotFather so it sees ordinary messages.
3. **Configure.**

   ```bash
   cp .env.example .env
   # put the token in TELEGRAM_BOT_TOKEN, leave TELEGRAM_CHAT_ID empty for now
   ```

4. **Find the chat id.** Run the relay and post anything in the chat. The relay prints the
   chat's id; put it in `TELEGRAM_CHAT_ID` and restart.

   ```bash
   cargo run --release
   ```

5. **Turn it on in the app.** Start the web app (`pnpm dev` in `app/`), open the
   "국면 불러오기" card and tick "텔레그램 연동". The status line turns green when connected.

From then on, posting a game screenshot in the chat opens the position check dialog in the
app. Both photos and images sent "as a file" work.

## Settings

Read from the environment, or from a `.env` file in the directory the relay is started from.

| Variable | Default | Meaning |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | (required) | Token from @BotFather |
| `TELEGRAM_CHAT_ID` | (empty) | Chat to watch: numeric id or `@username`. Empty = only print chat ids |
| `RELAY_LISTEN` | `127.0.0.1:8787` | Address the local HTTP server binds to |
| `APP_ORIGINS` | `http://localhost:5173`, `:4173` and the `127.0.0.1` forms | Web app origins allowed to read from the relay |

`APP_ORIGINS` only matters when the browser talks to the relay directly instead of through the
web server's `/relay`. In that case add the app's origin there and put the relay's address in
the app's "중계 주소" field. To use the app from another machine, see "Opening it from other
machines" in `../../app/README.md`.

## HTTP API

| Route | Description |
| --- | --- |
| `GET /events` | Server-Sent Events. `hello` on connect, then a `screenshot` event per image with `{"id", "url", "mime", "received_at"}` |
| `GET /screenshots/{id}` | The image. The last 20 are kept in memory |
| `GET /health` | `{"status": "ok", "relaying": true}` |

## Behaviour worth knowing

- Only images from the configured chat are relayed; other chats and text posts are ignored.
- Images posted more than 5 minutes before the relay sees them are skipped, so starting the
  relay does not replay old screenshots.
- A screenshot that arrives while no web app is connected is not delivered later.
- Screenshots are held in memory only and disappear when the relay stops.
- The relay listens on `127.0.0.1` by default. Anything on this machine can read the kept
  screenshots from it; do not bind it to a public address.
- Telegram error 409 means another program is polling this bot or a webhook is set on it.

## Development

```bash
cargo test
cargo clippy --all-targets
```

The Bot API base URL can be overridden with `TELEGRAM_API_BASE` to point the relay at a mock
server for testing.
