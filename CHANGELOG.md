# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Security
- **Access token in the URL is now opt-in.** `/mcp?token=<token>` only works with `ALLOW_TOKEN_IN_URL=true` (or *Accept the access token in the URL* in Settings); URLs end up in proxy logs and histories. **Breaking** for clients that used `?token=`: turn the setting on, or send `Authorization: Bearer`.
- Anonymous OAuth client registrations can no longer push out connectors that are in use: when the 200 slots are full, the oldest never-authorized client is dropped, and registration is refused if every client holds tokens.
- Passkey sign-in starts (`/admin/api/login/options`) are limited per address, and pending sign-ins are capped and swept.
- Changing or removing a password, or removing a passkey, signs the user out everywhere else (the session making the change stays signed in).
- Upstream error bodies from Sonarr/Radarr/Lidarr/Prowlarr, Overseerr and Tautulli are no longer passed to MCP callers: only the status and a short validation message; the full body goes to the server log.
- `radarr_get_manual_import_candidates` with `folder` only scans inside Radarr's root folders, download-client folders, remote path mappings and output paths of queued downloads (other host paths are refused; `downloadId` is unchanged).
- CI actions are pinned to commit SHAs, the publish job installs a fixed npm version, the Docker base image is pinned by digest, and Dependabot keeps those pins current.

### Fixed
- **Sign in with Plex with several servers.** An account with access to more than one server (e.g. one shared by a friend) got stuck after Allow: the choice was never shown because Plex drops the `#fragment` of the return address. The server the account owns is now saved without asking when it is the only one; the return address uses `?signin=` instead.
- The web UI connection test names only the missing required fields (it listed every field, optional ones included).
- **Sign in with Plex on phones.** After Allow nothing happened on an iPhone: the sign-in opens as its own tab there and the web UI tab, which did the checking, is paused meanwhile. The server now watches the sign-in itself and saves the token as soon as Plex approves it, Plex sends the browser back to the Services page (`forwardUrl`) to show the result, and with pop-ups blocked the sign-in runs in the same tab instead of failing.

### Added
- **Overseerr/Seerr requests:** `overseerr_request_media`, `overseerr_get_media_details`, `overseerr_get_services`.
- **Maintainerr rule editing:** `maintainerr_get_rule_group`, `maintainerr_get_rule_options`, and `maintainerr_create_rule_group` / `update` / `delete` (the last three require `confirm: true`).
- **Sign in with Plex** (web UI). The Plex card in the Services tab has a *Sign in with Plex* button: Plex's own sign-in page opens in a popup (just Allow when already signed in to plex.tv), and mcp-arr saves the chosen server's access token and local URL straight to the encrypted config; with several servers the admin picks one. The token never reaches the browser and the plex.tv account token is not stored. Needs internet access to plex.tv; manual token entry still works. Integration modules can offer such a flow with `signIn` (see `src/integration.ts`).
- **Self-signed HTTPS for qBittorrent, SABnzbd, Tdarr and Plex.** Each has an optional *trusted certificate* field (`<SERVICE>_TLS_FINGERPRINT`, or the web UI): the SHA-256 fingerprint of the service's self-signed certificate. The certificate is checked against it during the TLS handshake, before any request (or API key) is sent; certificate checks are never switched off. Without it, an untrusted certificate now gives an error that names the problem and shows the fingerprint the server presented, also in the web UI connection test. Integration modules opt in with `TLS_FINGERPRINT_FIELD` and `fetchFor()` from `src/tls-trust.ts`.
- **qBittorrent integration** (optional module, `src/integrations/qbittorrent.ts`) - enabled by `QBITTORRENT_URL`; log in with `QBITTORRENT_USERNAME` + `QBITTORRENT_PASSWORD`, use `QBITTORRENT_API_KEY` on qBittorrent 5.2+, or nothing when qBittorrent bypasses auth for this host (env or the web UI's Services tab):
  - `qbittorrent_status` (speed, limits, connection status, free disk), `qbittorrent_get_torrents` (filter, category, paging; `stalled` flag and a `stuck` reason, `stuckOnly`)
  - `qbittorrent_pause` / `qbittorrent_resume` (hashes or all; uses `stop`/`start` on WebAPI 2.11+), `qbittorrent_set_speed_limits`, `qbittorrent_recheck`, `qbittorrent_reannounce`
  - `qbittorrent_delete_torrents` (optional `deleteFiles`) requires `confirm: true`
- **SABnzbd integration** (optional module, `src/integrations/sabnzbd.ts`) - enabled by `SABNZBD_URL` + `SABNZBD_API_KEY`:
  - `sabnzbd_status`, `sabnzbd_get_queue` (`stuck` reason, `stuckOnly`), `sabnzbd_get_history` (`failedOnly`, failure reasons)
  - `sabnzbd_pause` / `sabnzbd_resume` (whole queue, timed pause or per job), `sabnzbd_set_speed_limit`, `sabnzbd_retry_failed`
  - `sabnzbd_delete_queue_item` and `sabnzbd_delete_history_item` (optional `deleteFiles`) require `confirm: true`
- **Optional integrations hook.** Services with their own HTTP API can now be added as a single module in `src/integrations/` (see CONTRIBUTING.md). A module declares its tools, which of them write or need `confirm: true`, and its credential fields (API key, token, username/password, optional or required). The encrypted config, web UI Services tab, connection test, `arr_status`, read-only mode, error redaction and the status board handle it without further changes. The list ships empty, so behaviour is unchanged.
- **Tdarr (transcoding) integration** - optional, a module on the integrations hook. Enabled by `TDARR_URL` alone; `TDARR_API_KEY` only when authentication is on in Tdarr (env or the web UI's Services tab):
  - `tdarr_status`, `tdarr_get_libraries` (flow/plugins, file counts, codecs per library), `tdarr_get_nodes` (workers with progress, fps, ETA), `tdarr_get_queue`, `tdarr_get_staged`, `tdarr_get_stats` (space saved, files per codec/container/resolution/status), `tdarr_get_file`
  - `tdarr_search_files` filters the file database by video codec, audio codec (every audio track), container, library, path, status and size - e.g. find AV1 video or DTS audio a TV cannot direct-play
  - `tdarr_requeue_files` sends matching files (or given file ids) back through the library's flow, at most 100 per call, and requires `confirm: true`; `tdarr_set_node_paused` pauses/resumes a node. Both are blocked by `ARR_READ_ONLY`
- **Plex Media Server integration** (module on the integrations hook) - optional, enabled with `PLEX_URL` + `PLEX_TOKEN` (env or the web UI's Services tab). Controls the server directly; Tautulli stays the place for history and statistics:
  - `plex_status`, `plex_get_libraries` (with item counts), `plex_get_sessions` (direct play / direct stream / transcode, codecs from -> to, inferred transcode reasons), `plex_get_transcode_sessions`, `plex_search`, `plex_get_recently_added`, `plex_get_item` (files and stream codecs), `plex_get_activities`, `plex_get_butler_tasks`
  - `plex_scan_library` (whole library or one folder inside it), `plex_refresh_metadata`, `plex_cancel_activity`
  - `plex_empty_trash` and `plex_terminate_session` require `confirm: true`; all write tools are blocked by `ARR_READ_ONLY`
  - The token is sent only as the `X-Plex-Token` header and redacted from errors; ids are validated before use in URLs, and scan paths must lie inside the library's folders

### Changed
- **Web UI services:** the desktop service sketch grows to two columns when there are more than seven services (Maintainerr was not drawn before).

### Security
- **BREAKING (HTTP mode):** MCP tokens of users with the *user* role now get read-only tools: tools that change state are hidden from `tools/list` and refused when called. Only *admin* accounts (and their OAuth connectors) can add, delete, approve or trigger anything. Previously the role only applied to the web UI.
- **HTTP mode, `TRUST_PROXY=true`:** rate limiting now uses the right-most `X-Forwarded-For` entry (the address your proxy saw) instead of the left-most one, which the client controls and could rotate to make unlimited login attempts. Password logins are also throttled per account name (20 failures per 15 minutes from any address).
- **Web UI service settings:** the saved API key is only sent to the saved address. Testing or saving a different host needs the key entered again. Link-local and cloud metadata addresses (`169.254.0.0/16`, `fe80::/10`, `metadata.google.internal`, …) are refused, and a failed connection test no longer echoes the other server's response.
- Updated `@modelcontextprotocol/sdk` to 1.32.2 (memory exhaustion from a single request, unbounded JSON-RPC batches) and its transitive dependencies (`zod`, `body-parser`, `hono`, `fast-uri`, `qs`); `npm audit` reports no known vulnerabilities.
- **HTTP mode:** a request with an unparseable target such as `//[` crashed the whole server before authentication. It now gets `400`, and no error from a request handler can stop the process.
- **BREAKING:** `sonarr_delete_series` and `radarr_delete_movie` now default `deleteFiles` to `false`. Pass `deleteFiles: true` to remove files from disk.
- **BREAKING:** delete tools, `radarr_delete_queue_item`, `tautulli_terminate_session`, `overseerr_approve_request` and `overseerr_decline_request` now require `confirm: true`.
- **BREAKING:** the server won't start if a configured service URL isn't a full `http://` or `https://` URL.
- Tool arguments are validated against each tool's schema before dispatch, in both stdio and HTTP mode. Numeric arguments must be integers, IDs must be positive, and IDs are encoded when placed in URLs, so a value like `../downloadclient/1` can no longer redirect a request to another endpoint.
- `sonarr_delete_season` rejects a missing or non-integer `seasonNumber`, which previously deleted every episode file in the series.
- API keys are redacted from error text returned to the client.
- Added `ARR_READ_ONLY=true` to hide and block tools that change state, and `readOnlyHint`/`destructiveHint` tool annotations.

### Changed
- **Web UI menu:** the flat row of twelve tabs is now a two-level menu: *Media*, *My account*, *Users*, *Server* and *About*, each with its own pages. The old *Settings* tab is split across *Server → Public address*, *Certificates & DNS* (certificate status and settings on one page), *Connectors & proxy* and *Security* (encryption and startup settings). Unsaved settings changes are kept across those pages and saved together.
- **BREAKING (HTTP mode):** `MCP_TRANSPORT=http` now serves **HTTPS with authentication**. It requires `PUBLIC_URL` and a writable `CONFIG_PATH`, and every MCP request needs a per-user access token created in the web UI. Existing unauthenticated plain-HTTP setups (e.g. n8n pointing at `http://host:3000/mcp`) must be updated - see README "Remote server". `TLS_MODE=off` keeps plain HTTP for use behind a TLS-terminating reverse proxy, but tokens are still required. stdio mode is unchanged.
- **Deploy workflow** (`deploy.yml`): the preflight check that the host compose file points `mcp-arr` at `ghcr.io/htilly/mcp-arr:main` reads the `image:` of the `mcp-arr` service block itself (quotes, trailing comments and CRLF tolerated) instead of running `docker compose config`, which validates every other service on the host and failed there although `up --no-deps mcp-arr` works. A missing or different image is reported by name.
- **Deploy workflow** (`deploy.yml`): the post-deploy check now works with the authenticated HTTPS server. It accepts `200` (older unauthenticated image, e.g. after a rollback) or `401` + `WWW-Authenticate: Bearer` (auth enforced), and, when `MCP_CHECK_TOKEN` is set on the runner, also runs an authenticated `initialize` over verified HTTPS (`MCP_ARR_CA_FILE`). An untrusted certificate falls back to an unverified liveness check with a warning (the token is never sent over it), and the rollback step also accepts a plain-HTTP older image behind an `https://` `APP_URL`. When the check fails it names the likely cause from curl's exit code (host does not resolve, connection refused, timeout, http/https scheme mismatch, untrusted certificate) without printing any host name. Responses and the token are never printed. The host compose file must run the HTTPS mode - see README "Self-hosted deploy".
- **Synced with upstream `aplaceforallmystuff/mcp-arr` v1.9.0 (previously v1.7.3).** Fork-only features are kept; where both sides changed the same tool, the result is a superset:
  - `sonarr_get_series` and `radarr_get_movies` accept upstream's `limit` / `offset` / `search` **and** the fork's `sortBy` / `sortDir`. Sorting is applied before pagination. **Behaviour change for fork users:** `limit` now defaults to 25 (max 100) instead of returning everything, and the response uses upstream's pagination fields (`total`, `returned`, `hasMore`, `nextOffset`, ...) instead of `totalCount` / `count` / `limitedTo`.
  - The server starts in TRaSH-only mode when nothing is configured, instead of exiting.
  - Readarr support is gone (removed upstream in 1.6.1); the Readarr tools no longer exist.
  - From v1.8.0: `sonarr_grab_release`, `radarr_grab_release` and `radarr_manual_import` keep upstream's `confirmed: true` guard and are also write tools here, so `ARR_READ_ONLY` and the *user* role block them. ID arguments of the new file/release tools must be positive integers and `limit` is capped at 100 (rejected above, not clamped). Fork-only tools get `openWorldHint: true`, and write tools without their own hint `idempotentHint: false`.
  - From v1.8.1 / v1.9.0: argument validation, `ARR_READ_ONLY` and sorting were contributed upstream from this fork. The fork keeps its own versions (explicit `WRITE_TOOLS` list, `confirm: true`, *user* role, metadata-host blocking) and adds upstream's `ToolArgumentError` and wider validation (`number`, `object`, minimum/maximum on any number). Upstream's security tests run as `test/security.test.mjs`; the fork's moved to `test/fork-security.test.mjs`.

### Added
- **Maintainerr (library cleanup) integration** - optional, enabled with `MAINTAINERR_URL` + `MAINTAINERR_API_KEY` (env or the web UI's Services tab):
  - `maintainerr_status`, `maintainerr_get_collections`, `maintainerr_get_collection_media` (with deletion dates), `maintainerr_get_collection_logs`, `maintainerr_get_rules`, `maintainerr_get_exclusions`, `maintainerr_search_media`, `maintainerr_get_media_status`
  - `maintainerr_run_rules`, `maintainerr_postpone_deletion`, `maintainerr_exclude_media`, `maintainerr_remove_exclusion`, `maintainerr_remove_from_collection`
  - `maintainerr_handle_collections` (deletes media past its grace period) requires `confirm: true`; all write tools are blocked by `ARR_READ_ONLY`
  - `arr_status` reports Maintainerr connection status
- Integer tool arguments now also honour a schema `maximum`.
- **`PUBLIC_URL` can be set in the web UI** (Settings → Public address). Changing it asks for confirmation with a clear warning - how many passkeys stop working (they are bound to the host name), which users have no password to fall back on, that MCP clients must be updated - and then restarts the server in-process on the new address. The environment variable still wins.
- **Setup mode**: without (or with an invalid) `PUBLIC_URL` the server no longer exits. It starts with a temporary self-signed certificate (not stored; an existing built-in CA is untouched), password sign-in only, no passkeys/OAuth/HSTS, and a banner leading to the setting. Saved settings that cannot be used at startup (e.g. missing certificate files) also no longer stop the server: it falls back to a temporary certificate and shows the error in the UI.
- **Web UI: Settings tab** (admins). Certificate mode (built-in CA / Let's Encrypt / own files / reverse proxy) and all certificate, ACME, DNS-provider (Cloudflare, acme-dns), OAuth and `TRUST_PROXY` settings can be changed in the browser and are **applied live without a restart** - including switching the listener between HTTPS and plain HTTP on the same port. **Test these settings** checks the form without applying it and shows a live log; for Let's Encrypt it requests a real test certificate from Let's Encrypt staging. Values are stored in the encrypted config file, secrets are never sent back to the browser, environment variables still win (shown read-only). Switching to Let's Encrypt keeps serving the current certificate until the new one is issued. `ACME_DNS_HOOK`, `PUBLIC_URL`, `PORT`, `HOST` and `MCP_PATH` stay environment-only.
- Docker image: `TLS_MODE` is no longer preset in the image (so it can be managed in the UI; the default is still `internal`), and the http-01 port default of 8080 comes from `MCP_ARR_DOCKER=1`.
- **`TLS_MODE=acme`: built-in Let's Encrypt** (or any ACME CA) for HTTP mode. A publicly trusted certificate is obtained and renewed automatically (when a third of its lifetime is left) and hot-swapped without a restart - no root certificate to install, and OAuth for Claude/ChatGPT connectors turns on by itself. Two ways to validate: **http-01** for servers reachable from the internet (a small listener on `ACME_HTTP_PORT` answers the check and redirects everything else to https) and **dns-01** for **LAN-only servers** and wildcards, with the providers `cloudflare` (API token), `acme-dns` (one-time CNAME, works with every DNS provider without handing out DNS credentials; the CNAME to create is shown in the log and the Certificates tab) and `exec` (your own script, lego-compatible). Also: `ACME_STAGING`, `ACME_DOMAINS`, `ACME_DIRECTORY_URL` with external account binding (ZeroSSL, step-ca ...), `ACME_PROFILE`. Account, certificate keys and acme-dns credentials are stored in the encrypted config. Failed requests back off from 15 minutes to 12 hours to respect rate limits. No new dependencies; tested end-to-end against Pebble in CI.
- Web UI: **live status board** on the Services tab. Every MCP tool call is counted per connection (Sonarr, Radarr, ... and "Claude tools" for TRaSH/search/status), per tool and per user: calls today / all time, success rate, average response time, a 24-hour chart, a live feed and the most-used tools (admins also see "Who is asking"; other users only see their own name). Calls stream in live over Server-Sent Events (`/admin/api/activity`) and animate on the hub sketch: ink flows along the arrow while a call runs, the brain wiggles, and the service hops with a "+1" (or shakes with a "!" on failure). Honours "reduce motion". Totals are kept in `stats.json` next to the config file (counts only - never tool arguments or results).
- Web UI: **My activity** tab for every user: personal calls today / all time, success rate, calls per connection, a 30-day chart with streaks, calls per app (access token or connected app; OAuth tokens are grouped by client name), favourite tools, recent calls (live), and sign-ins (count, method, last 20 with browser/OS, and a warning when wrong passwords were entered for the account). Deleting a user removes their personal statistics.
- Web UI: **Brand** tab - a brand guide for the sketchbook look: logo usage (light/dark, clear space, don'ts) with SVG download, colour palette with light and dark values (click to copy), typography, shapes and lines, service illustrations, components, motion (with a demo), voice and copyable CSS design tokens.
- **OAuth 2.1 sign-in for Claude and OpenAI/ChatGPT connectors** (HTTP mode). Connectors register themselves (dynamic client registration), send the user to the web UI to sign in with their passkey/password and approve, and then use short-lived access tokens with rotating refresh tokens (PKCE S256 required). Tokens appear as `OAuth: <client>` under "Access tokens" and can be revoked. Enabled automatically (`OAUTH=auto`) only when an https `PUBLIC_URL` is combined with a publicly trusted certificate setup (`TLS_MODE=file` with a non-self-signed certificate covering the host, or `TLS_MODE=off` behind a proxy); never with the built-in CA. New settings `OAUTH` (`auto|on|off`) and `OAUTH_ALLOWED_REDIRECT_HOSTS`. `/mcp` 401 responses now carry `resource_metadata` for discovery; manual tokens keep working.
- Web UI: phone layout. The page detects a narrow screen (and touch input) and adapts: swipeable tab row, a separate phone version of the Services sketch, tables that turn into stacked rows with the column name on each line, full-width buttons, 44 px touch targets and 16 px inputs (no zoom on iOS), and safe-area padding for notches.
- Web UI: simple **name + password** sign-in as an alternative to passkeys. Available in setup, recovery and invite flows, and under "My sign-in" for existing users (set / change / remove). Passwords are scrypt-hashed, minimum 8 characters, rate-limited like other sign-in attempts. User names are now unique (case-insensitive). The UI works on pages where passkeys are unavailable (untrusted certificate).

### Fixed
- `ARR_READ_ONLY` and *user*-role refusals of `sonarr_grab_release`, `radarr_grab_release` and `radarr_manual_import` now say why the call was refused. They were shown as the generic "Service request failed" message.
- Passkey errors in the web UI now show the browser's error name/message and a hint about the usual cause (untrusted root certificate, wrong host name) instead of only "cancelled or timed out".
- `@modelcontextprotocol/sdk` is a runtime dependency again (as upstream). It sat in `devDependencies`, so a production install (`npm ci --omit=dev`, as the Dockerfile does) left it out and the container crashed on start with `ERR_MODULE_NOT_FOUND`.
- `radarr_get_movies` reads `rating` / `ratingVotes` from the TMDB entry of Radarr's per-source `ratings` map. It read `ratings.value`, which does not exist on a Radarr movie, so the rating was never populated. The per-source `ratings` map from upstream is returned alongside.

### Added
- **Remote HTTPS server + web UI** (`MCP_TRANSPORT=http`, `PUBLIC_URL`), designed for networks without internet access:
  - Streamable HTTP MCP endpoint (`MCP_PATH`, default `/mcp`) over HTTPS, still stateless (fresh server per request, no session id) so Claude Code works
  - Built-in offline certificate authority (`TLS_MODE=internal`): name-constrained root CA, server certificate auto-renewed and hot-swapped; or bring your own certificate (`TLS_MODE=file`, reloaded on change), or `TLS_MODE=off` behind a reverse proxy
  - Whole config file encrypted at rest (AES-256-GCM): API keys, users, passkeys, token hashes, CA keys. Key from `CONFIG_ENCRYPTION_KEY` / `CONFIG_ENCRYPTION_KEY_FILE` (Docker secret) or an auto-generated key file (with warning); key migration and rotation (`CONFIG_ENCRYPTION_KEY_PREVIOUS`)
  - Per-user login with passkeys (WebAuthn), roles admin/user, single-use invite links, multiple passkeys per user, `ADMIN_RECOVERY` for lost passkeys
  - Per-user MCP access tokens (`Authorization: Bearer` or `?token=`), revoked when the user is deleted
  - Web UI: services (with connection test; tools reload live, no restart), users & invites, tokens, passkeys, certificates (download + install guide), security status
  - `docker-compose.yml` example with Docker secret; Dockerfile with `/config` and `/secrets` volumes
- Node.js 20+ is now required
- **Bazarr (subtitles) integration** – optional, enabled with `BAZARR_URL` + `BAZARR_API_KEY`; server can run with only Bazarr configured:
  - `bazarr_status`, `bazarr_get_health`, `bazarr_get_badges` – System status, health, missing-subtitle counts
  - `bazarr_get_series`, `bazarr_get_episodes`, `bazarr_get_movies` – Subtitle status per series/episode/movie
  - `bazarr_get_wanted_episodes`, `bazarr_get_wanted_movies` – Items missing subtitles
  - `bazarr_get_history` – Subtitle history (episodes or movies)
  - `bazarr_search_series`, `bazarr_search_movie` – Search missing subtitles
  - `bazarr_download_episode_subtitle`, `bazarr_download_movie_subtitle` – Download a subtitle in a specific language
  - `bazarr_get_providers`, `bazarr_reset_providers` – Provider status and reset throttling
  - `bazarr_get_languages` – Enabled languages and language profiles
  - `arr_status` now reports Bazarr connection status
- **Ratings and IMDB IDs in tool responses** (from connected *arr services):
  - `radarr_get_movies` and `radarr_search` now include `imdbId`, `rating` (TMDB), `ratingVotes`, and `ratingSource: 'tmdb'`
  - `sonarr_get_series` now includes `imdbId`, `rating` (TVDB), `ratingVotes`, and `ratingSource: 'tvdb'`
- **Tautulli (Plex) integration** – optional; server can run with only Tautulli configured:
  - `tautulli_get_activity` – Current Plex activity (now playing)
  - `tautulli_get_history` – Watch history (optional filters)
  - `tautulli_get_libraries` – Plex libraries
  - `tautulli_get_server_info` – Plex server info
  - `tautulli_get_home_stats` – Home stats (plays, duration)
  - `tautulli_get_users` – Plex users
  - `tautulli_get_recently_added` – Recently added media
  - `tautulli_server_status` – Tautulli/Plex server status
  - `tautulli_terminate_session` – Terminate a streaming session
- **Delete tools** for Radarr and Sonarr:
  - `radarr_delete_movie` – Delete a movie (optionally delete files from disk, add import exclusion)
  - `sonarr_delete_series` – Delete a whole series (optionally delete files, add import list exclusion)
  - `sonarr_delete_season` – Delete all episode files for a specific season
  - `sonarr_delete_episode_files` – Delete specific episode file(s) by episode file ID
- `sonarr_get_episodes` response now includes `episodeFileId` (when the episode has a file) for use with `sonarr_delete_episode_files`
- **Sorting options** for `sonarr_get_series` and `radarr_get_movies`:
  - `sortDir` parameter: 'asc' (ascending) or 'desc' (descending)
  - Default: 'asc' for dateAdded, 'desc' for sizeOnDisk
- **Overseerr integration** – request management for Plex:
  - `overseerr_get_requests` – List media requests with status, requester, and media details
  - `overseerr_get_request_count` – Get request counts by status
  - `overseerr_get_users` – List Overseerr users with request counts
  - `overseerr_get_user_requests` – Get all requests made by a specific user
  - `overseerr_approve_request` – Approve a pending media request
  - `overseerr_decline_request` – Decline a pending media request
  - `overseerr_search` – Search for movies and TV shows (uses TMDB)
  - `overseerr_status` – Get Overseerr server status and version

## [1.9.0] - 2026-11-15

### Added
- Optional `sortBy` (`dateAdded` or `sizeOnDisk`) and `sortDir` (`asc` or `desc`) for `sonarr_get_series` and `radarr_get_movies`. Sorting applies after the optional `search` filter and before pagination, so `limit` and `offset` page through the sorted order. Without `sortBy`, order and response shape are unchanged.
- `ARR_READ_ONLY=true` hides tools that change state from `tools/list` and refuses calls to them. Write tools are identified by their `readOnlyHint` annotation, so newly annotated tools are covered automatically.

Both contributed by Henrik Tilly ([@htilly](https://github.com/htilly)) in [#83](https://github.com/aplaceforallmystuff/mcp-arr/pull/83) and [#84](https://github.com/aplaceforallmystuff/mcp-arr/pull/84).

### CI
- The release workflow now updates the MCP Registry listing (`server.json`) after npm publishes, signing in with GitHub OIDC so no token is stored. Re-runs skip a version that's already listed.

## [1.8.1] - 2026-11-15

### Security
- Fixes [GHSA-78w2-pqhr-q7p7](https://github.com/aplaceforallmystuff/mcp-arr/security/advisories/GHSA-78w2-pqhr-q7p7) (affects 1.8.0 and earlier). Reported, with the fix, by Henrik Tilly ([@htilly](https://github.com/htilly)).
- Validate tool arguments against each tool's input schema before dispatch. ID arguments are now declared as positive integers, so a string such as `../downloadclient/5` can no longer redirect a request to another endpoint.
- Validate and URL-encode every ID used in a service request path or query string.
- Redact configured API keys from error text returned to clients.
- Stop at startup when a configured service URL is not a full `http://` or `https://` URL.

### Documentation
- Synchronize both registry tool catalogues with the updated input schemas.

## [1.8.0] - 2026-11-12

### Added
- Explicit read-only, destructive, idempotent and open-world annotations for all tools. Annotations describe behavior; guarded writes still require confirmation.
- Guarded Radarr manual import with fresh exact file selection, explicit confirmation/mode, narrow acknowledged preference overrides, and separate command status inspection.
- Confirmed exact Sonarr/Radarr release grabs with a fresh unique candidate, explicit download eligibility and narrow rejection overrides.
- Sonarr and Radarr interactive release inspection with exact identifiers, language/quality metadata, and rejection reasons.
- Queue responses include warning messages, download IDs, server output paths, and byte counts.
- Sonarr and Radarr file metadata tools with paginated summary or full MediaInfo responses.

### Documentation
- Synchronize both registry tool catalogues with the 73 tools advertised by the server.

## [1.7.4] - 2026-11-08

### Security
- Update `@modelcontextprotocol/sdk` to 1.32.2 and refresh compatible locked dependencies. The approved candidate reports zero findings with `npm audit --audit-level=high`.
- Reject tool arguments containing more than 1008 elements before walking the input. Advertised array inputs are limited to 1000 items.

### Documentation
- Add contribution instructions and document the verified Node.js 18 HTTP 400 limitation. Use Node.js 20 or newer for HTTP mode.

### Fixed
- Duplicate registrations for `lidarr_get_quality_profiles` and `lidarr_get_root_folders` in `tools/list`, which caused clients that require unique tool names to reject the server ([#52](https://github.com/aplaceforallmystuff/mcp-arr/issues/52)). The shared configuration tools and their existing handlers remain in place.

## [1.7.3] - 2026-07-29

### Fixed
- **Server no longer reports a stale version to clients.** `SERVER_VERSION` was hardcoded to `1.6.3` and had not been updated for three releases, so every client saw `1.6.3` in the `initialize` response regardless of the version actually running. It is now read from `package.json` at startup, which cannot drift. Falls back to `0.0.0-unknown` with a diagnostic on stderr if the file is unreadable, rather than failing startup.
- **`server.json` no longer drifts from the released version.** The MCP registry manifest was also stuck at `1.6.3`, in both its top-level `version` and its npm package entry. Because it is plain JSON it cannot read `package.json` at runtime, so it is now rewritten at bump time by `scripts/sync-server-json.mjs`, wired into the npm `version` lifecycle script. Running `npm version patch|minor|major` keeps the manifest in step automatically.

### Documentation
- Documented `sonarr_refresh_series` and `radarr_refresh_movie` in the README tool tables. Both shipped in 1.6.1 (via [#9](https://github.com/aplaceforallmystuff/mcp-arr/pull/9)) but were never listed, leaving 43 of 45 tools documented.

### Security
- Bumped `@modelcontextprotocol/sdk` from 1.29.0 to **1.30.0** and refreshed `package-lock.json` to clear seven Dependabot advisories in transitive dependencies. All were pulled in via the SDK; none are direct dependencies of this project, and none are reachable from the code paths this server uses (it imports only `Server`, `StdioServerTransport` and `StreamableHTTPServerTransport`, and builds its own listener on `node:http`). The lockfile still matters because the Docker image installs with `npm ci`.
  - `fast-uri` 3.1.2 → **3.1.4** (via `ajv`) — host confusion via literal backslash authority delimiter (GHSA-v2hh-gcrm-f6hx, high) and via failed IDN canonicalization (GHSA-4c8g-83qw-93j6, high).
  - `hono` 4.12.26 → **4.12.32** — server-side XSS via JSX escaping bypass in `cx()` (GHSA-w62v-xxxg-mg59), `hono/jsx` cross-request context disclosure (GHSA-hvrm-45r6-mjfj), and API Gateway v1 adapter dropping a repeated request header during de-duplication (GHSA-xgm2-5f3f-mvvc). This server uses no JSX and no Lambda adapter.
  - `@hono/node-server` 1.19.14 → **2.0.12** — `serve-static` path traversal on Windows via encoded backslash `%5C` (GHSA-frvp-7c67-39w9). Required the SDK bump: 1.29.0 pinned `^1.19.9`, which cannot reach the patched 2.0.5; 1.30.0 widens the range to `^1.19.9 || ^2.0.5`. This server does not use `serve-static`.
  - `body-parser` 2.2.2 → **2.3.0** (via `express`) — denial of service when an invalid limit value silently disables size enforcement (GHSA-v422-hmwv-36x6). This server does not use Express.

## [1.7.2] - 2026-06-30

### Fixed
- **HTTP transport no longer deadlocks behind a gateway/proxy** ([#22](https://github.com/aplaceforallmystuff/mcp-arr/pull/22), by [@rwlove](https://github.com/rwlove); fixes [#21](https://github.com/aplaceforallmystuff/mcp-arr/issues/21)). The previous implementation shared a single module-level `Server` and serialized every request through a queue, because one `Server` can only be connected to one transport at a time. The moment a streamable-HTTP client (e.g. an MCP gateway/proxy such as n8n) opened its long-lived `GET` SSE stream, that request never completed and blocked the queue permanently — every subsequent `POST` (`initialize`, `tools/list`, `tools/call`, …) hung with no response. The transport now builds a **fresh `Server` + `StreamableHTTPServerTransport` per request** (the SDK's documented stateless pattern) and tears them down on response close, so a long-lived stream can no longer block other requests. The stdio transport is unchanged. Verified: with a GET stream held open, a concurrent POST went from timing out at 8 s to returning in ~2 ms.

## [1.7.1] - 2026-06-30

### Security
- Bumped `hono` from 4.12.22 to **4.12.26** ([#26](https://github.com/aplaceforallmystuff/mcp-arr/pull/26)) to clear five advisories affecting `hono <= 4.12.24`: CORS middleware reflecting any origin with credentials (GHSA-88fw-hqm2-52qc), `serve-static` path traversal via encoded backslash on Windows (GHSA-wwfh-h76j-fc44), body-limit bypass on AWS Lambda (GHSA-rv63-4mwf-qqc2), and `Set-Cookie` / repeated-header dropping in the Lambda adapters (GHSA-j6c9-x7qj-28xf, GHSA-wgpf-jwqj-8h8p). Thanks to [@acesplit](https://github.com/acesplit) (#25) for the early report.

## [1.7.0] - 2026-06-30

### Added
- **Radarr feature expansion** ([#12](https://github.com/aplaceforallmystuff/mcp-arr/pull/12), by [@rappo](https://github.com/rappo)):
  - `radarr_update_movie` — update an existing movie's monitored state, quality profile, and other editable fields
  - `radarr_search_movies` — bulk-trigger searches across multiple movies at once
  - `radarr_delete_queue_item` — remove a stuck or unwanted item from the Radarr download queue
  - Quality-profile and quality fields surfaced on movie responses
- **Tag-triggered release pipeline** ([#20](https://github.com/aplaceforallmystuff/mcp-arr/pull/20), based on [#11](https://github.com/aplaceforallmystuff/mcp-arr/pull/11) by [@alejandrosnz](https://github.com/alejandrosnz)):
  - Multi-arch Docker images (`linux/amd64` + `linux/arm64`) built and pushed to **GHCR** on every `vX.Y.Z` tag, tagged `latest` / major / minor / exact
  - GitHub Release created automatically with notes pulled from this CHANGELOG
  - Hardened: every action pinned to a commit SHA, `workflow_dispatch` inputs passed via env vars, per-job least-privilege permissions, strict semver + package.json + CHANGELOG validation guards
  - **No npm publish and no stored `NPM_TOKEN`** — the pipeline uses only the per-run, auto-expiring `GITHUB_TOKEN`. npm publishing stays manual and passkey-gated.
- **`docker-compose.yml`** for self-hosters (n8n etc.) to run the server in HTTP mode in one command. Note: the compose HTTP endpoint is unauthenticated — intended for LAN / behind a reverse proxy only. Addresses the public-image request in [#5](https://github.com/aplaceforallmystuff/mcp-arr/issues/5).

## [1.6.5] - 2026-06-11

### Fixed
- HTTP transport now runs in **stateless mode** — a fresh `StreamableHTTPServerTransport` per request with no `Mcp-Session-Id` issued — fixing `400 Bad Request: Mcp-Session-Id header is required` for MCP clients that do not echo the session header back (notably **Claude Code**). The stateful implementation in 1.6.3/1.6.4 only worked for clients that round-tripped the session id. Request handling is serialized so the shared server is only ever connected to one transport at a time, and a fresh transport per request still sidesteps the SDK 1.27.x stateless-reuse guard. Added a regression test that exercises the no-session-header path. Thanks to [@jakefriz](https://github.com/jakefriz) (#15) and [@alejandrosnz](https://github.com/alejandrosnz) (#11) for independently identifying the stateless fix.

## [1.6.4] - 2026-06-10

### Security
- Bumped `@modelcontextprotocol/sdk` to `^1.29.0` to clear transitive CVEs in nested dependencies

### Note
- Supersedes the never-published-to-npm 1.6.3 (which was tagged but not released); 1.6.4 includes all 1.6.3 changes plus the dependency security update.

## [1.6.3] - 2026-04-27

### Fixed
- Fixed remote HTTP MCP mode failing after initialization with `@modelcontextprotocol/sdk` 1.27.x by enabling stateful HTTP sessions with generated MCP session IDs (#5, reported by [@michaelheyman](https://github.com/michaelheyman))

## [1.6.2] - 2026-04-22

### Fixed
- Upgraded `hono` and `path-to-regexp` to resolve 1 high and 2 moderate severity vulnerabilities (cookie name handling, path traversal in `toSSG`, static-serve middleware bypass, JSX SSR injection, IPv6 matching in `ipRestriction`, and ReDoS in `path-to-regexp`)

## [1.6.1] - 2026-04-22

### Added
- Remote HTTP MCP mode via `MCP_TRANSPORT=http` (with `HOST`, `PORT`, `MCP_PATH` env vars)
- Generic `search` and `fetch` tools for hosted/remote MCP clients (e.g. ChatGPT connectors)
- Docker usage examples in the README for both stdio and HTTP mode
- `limit` / `offset` pagination for:
  - `sonarr_get_queue`
  - `radarr_get_queue`
  - `lidarr_get_queue`
- `sonarr_refresh_series` and `radarr_refresh_movie` tools for triggering targeted metadata refresh ([#9](https://github.com/aplaceforallmystuff/mcp-arr/pull/9), contributed by [@ismael9291](https://github.com/ismael9291))
- `limit` / `offset` / `search` pagination for `sonarr_get_series` and `radarr_get_movies` ([#9](https://github.com/aplaceforallmystuff/mcp-arr/pull/9), contributed by [@ismael9291](https://github.com/ismael9291))

### Changed
- The server now starts in TRaSH-only mode even when no local *arr services are configured
- Queue responses now include pagination metadata (`total`, `returned`, `hasMore`, `nextOffset`, etc.)
- Refresh tool responses validate that the target exists before dispatching the command, and echo the resolved `id` / `title` / `year`
- README and server metadata updated to reflect remote MCP support and current versioning

### Fixed
- Broken README architecture image path
- Version drift between `package.json`, `server.json`, and runtime version metadata

### Removed
- Readarr (Books) support — replaced by Booklore + Shelfmark in Docker stack

## [1.5.4] - 2026-03-19

### Fixed
- Duplicate tool registrations for `sonarr_get_quality_profiles`, `sonarr_get_root_folders`, `radarr_get_quality_profiles`, and `radarr_get_root_folders` — each was registered twice (via `addConfigTools()` and manually), causing 8 duplicate entries ([#6](https://github.com/aplaceforallmystuff/mcp-arr/issues/6), reported by [@a1ad](https://github.com/a1ad))
- Updated dependencies to fix 3 high severity vulnerabilities (hono, @hono/node-server, express-rate-limit)

## [1.5.3] - 2026-02-27

### Fixed
- `lidarr_search` now returns `artistName` and `disambiguation` instead of generic `title` field
- `lidarr_search` accepts `term`, `query`, `artist`, or `name` parameters with validation
- Fixed null safety on `overview` field truncation in Lidarr search results

Based on [PR #2](https://github.com/aplaceforallmystuff/mcp-arr/pull/2) by [@bndlfm](https://github.com/bndlfm).

## [1.5.2] - 2026-02-27

### Fixed
- `@modelcontextprotocol/sdk` moved from devDependencies to dependencies — fixes `ERR_MODULE_NOT_FOUND` when installed via `npx` (#3)

## [1.5.1] - 2026-02-27

### Added
- Optional `tags` parameter on all add tools (`sonarr_add_series`, `radarr_add_movie`, `lidarr_add_artist`, `readarr_add_author`) - accepts array of tag IDs from the corresponding `*_get_tags` tool

## [1.5.0] - 2026-02-25

### Added
- `sonarr_add_series` - Add TV series to Sonarr library
- `radarr_add_movie` - Add movies to Radarr library
- `lidarr_add_artist` - Add artists to Lidarr library
- `readarr_add_author` - Add authors to Readarr library
- Helper tools for each service: `*_get_root_folders`, `*_get_quality_profiles`
- `lidarr_get_metadata_profiles` and `readarr_get_metadata_profiles` helpers

### Changed
- Search tool descriptions now reference the add workflow (e.g., "returns tvdbId needed for sonarr_add_series")

### Fixed
- Dependency vulnerabilities in @modelcontextprotocol/sdk, ajv, hono, and qs

## [1.4.1] - 2026-01-13

### Changed
- Updated `@modelcontextprotocol/sdk` to 1.25.2
- Updated `@types/node` to 20.19.29

### Fixed
- Security vulnerability in `qs` dependency (GHSA-6rw7-vpxm-498p)

### Added
- `CLAUDE.md` for Claude Code contributors

## [1.4.0] - 2025-12-01

### Added
- **TRaSH Guides Integration** - Access community-curated quality profiles, custom formats, and naming conventions directly through Claude:
  - `trash_list_profiles` - List available TRaSH quality profiles for Radarr or Sonarr
  - `trash_get_profile` - Get detailed profile with custom formats, scores, and quality settings
  - `trash_list_custom_formats` - List custom formats with optional category filter (hdr, audio, resolution, source, streaming, anime, unwanted, release, language)
  - `trash_get_naming` - Get recommended naming conventions for Plex, Emby, Jellyfin, or standard
  - `trash_get_quality_sizes` - Get recommended min/max/preferred sizes for each quality level
  - `trash_compare_profile` - Compare your profile against TRaSH recommendations
  - `trash_compare_naming` - Compare your naming config against TRaSH recommendations

- New `trash-client.ts` module for fetching and caching TRaSH Guides data from GitHub
- 1-hour cache for TRaSH data to minimize GitHub API calls
- Custom format categorization (HDR, audio, resolution, source, streaming, anime, etc.)

### Purpose
TRaSH Guides tools enable users to reference community best practices for *arr configuration without leaving Claude. Compare your current setup against TRaSH recommendations to identify missing custom formats, quality settings differences, and naming improvements.

## [1.3.0] - 2025-11-29

### Added
- **Configuration Review Tools** - New tools to inspect and analyze *arr service configurations:
  - `{service}_get_quality_profiles` - Detailed quality profile information including allowed qualities, upgrade settings, and custom format scores
  - `{service}_get_health` - Health check warnings and issues detected by the application
  - `{service}_get_root_folders` - Storage paths, free space, and accessibility status
  - `{service}_get_download_clients` - Download client configurations and settings
  - `{service}_get_naming` - File and folder naming conventions
  - `{service}_get_tags` - Tag definitions for content organization
  - `{service}_review_setup` - Comprehensive configuration dump for AI-assisted setup analysis

  These tools are available for Sonarr, Radarr, Lidarr, and Readarr (replace `{service}` with service name).

- New API client methods for configuration retrieval:
  - `getQualityProfiles()` - Full quality profile details
  - `getQualityDefinitions()` - Size limits per quality level
  - `getDownloadClients()` - Download client configurations
  - `getNamingConfig()` - Naming conventions
  - `getMediaManagement()` - File handling settings
  - `getHealth()` - Health check warnings
  - `getTags()` - Tag definitions
  - `getIndexers()` - Per-app indexer configs
  - `getMetadataProfiles()` - Metadata profiles (Lidarr/Readarr only)

### Purpose
The new configuration review tools enable natural language conversations about *arr setup optimization. Users can ask Claude to review their configuration and suggest improvements, especially helpful for understanding complex quality profiles and media management settings.

## [1.2.0] - 2025-11-28

### Added
- Sonarr episode management tools:
  - `sonarr_get_episodes` - List episodes for a series with availability status
  - `sonarr_search_missing` - Trigger search for missing episodes
  - `sonarr_search_episode` - Search for specific episodes
- Radarr download tools:
  - `radarr_search_movie` - Trigger search for a movie
- Lidarr album management tools:
  - `lidarr_get_albums` - List albums for an artist with availability status
  - `lidarr_search_album` - Trigger search for a specific album
  - `lidarr_search_missing` - Search for all missing albums for an artist
  - `lidarr_get_calendar` - View upcoming album releases
- Readarr book management tools:
  - `readarr_get_books` - List books for an author
  - `readarr_search_book` - Trigger search for specific books
  - `readarr_search_missing` - Search for missing books
  - `readarr_get_calendar` - View upcoming book releases
- Prowlarr indexer tools:
  - `prowlarr_test_indexers` - Health check all indexers
  - `prowlarr_get_stats` - Indexer statistics

## [1.1.0] - 2025-11-28

### Fixed
- Corrected API version for Lidarr, Readarr, and Prowlarr (use `/api/v1` instead of `/api/v3`)
- Added configurable `apiVersion` property to base ArrClient class

### Added
- `server.json` for MCP registry compatibility

## [1.0.0] - 2025-11-28

### Added
- Initial release with MCP tools for *arr media management suite
- **Sonarr** (TV) tools:
  - `sonarr_get_series` - List all TV series in library
  - `sonarr_search` - Search for TV series to add
  - `sonarr_get_queue` - View download queue
  - `sonarr_get_calendar` - View upcoming episodes
- **Radarr** (Movies) tools:
  - `radarr_get_movies` - List all movies in library
  - `radarr_search` - Search for movies to add
  - `radarr_get_queue` - View download queue
  - `radarr_get_calendar` - View upcoming releases
- **Lidarr** (Music) tools:
  - `lidarr_get_artists` - List all artists in library
  - `lidarr_search` - Search for artists to add
  - `lidarr_get_queue` - View download queue
- **Readarr** (Books) tools:
  - `readarr_get_authors` - List all authors in library
  - `readarr_search` - Search for authors to add
  - `readarr_get_queue` - View download queue
- **Prowlarr** (Indexers) tools:
  - `prowlarr_get_indexers` - List configured indexers
  - `prowlarr_search` - Search across all indexers
- **Cross-service** tools:
  - `arr_status` - Check health of all configured services
  - `arr_search_all` - Search across all media types
