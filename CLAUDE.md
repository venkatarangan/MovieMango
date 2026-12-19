# MovieMango: notes for AI coding sessions

Private, free, open movie/TV companion PWA. Live at https://watch.mangoidiots.com (GitHub Pages, HTTPS enforced, Cloudflare DNS-only CNAME), repo github.com/venkatarangan/MovieMango (MIT). The owner is Venkatarangan Thirumalai (Mangoidiots).

## Commands
- `npm run dev` (port 5173) · `npm test` (Vitest) · `npm run e2e` (Playwright, all APIs mocked) · `npm run typecheck` · `npm run build`
- Run `npm test` and `npm run e2e` before committing UI or logic changes, and look at the screenshots in `test-results/screens/`.
- A push to `main` deploys (GitHub Actions → Pages) in about a minute. Hosting, DNS and fixes: `docs/operations.md`.
- **Every push to `main` bumps the version** (each push is a release). Patch for fixes, copy and small tweaks; minor for new features or data-model changes. `npm version patch|minor --no-git-tag-version` updates `package.json` and the lockfile; add a dated `CHANGELOG.md` entry in the same commit, and a matching friendly entry (newest first) in `src/lib/releaseNotes.ts`, which feeds the About page's "What's new" box (`tests/releaseNotes.test.ts` fails if the newest entry isn't the current version or its date isn't the CHANGELOG's). The app reads the version from `package.json` at build time (`vite.config.ts` → `src/lib/appInfo.ts`); the deploy also stamps the commit id (`VITE_BUILD_SHA`), shown in Settings and the footer tooltip.

## Where things are
- Code map and key decisions: `docs/architecture.md`. Local testing: `docs/testing-locally.md`.
- **Session log:** `moviemango-plan.md` keeps every user prompt word for word, with a short response, round by round. Append a new round for each significant request, and update the Status line at the top.
- Local handover notes: `handover/HANDOVER.md` (git-ignored, never commit, no keys in it); read it at the start of a session and refresh it after big ones.
- Branding: `branding/logo.py` regenerates all logo/icon files (copy them to `public/`).

## Product rules
- No backend, ever. User data lives in IndexedDB, plus the user's own Drive `appDataFolder` when connected.
- Users bring their own keys (TMDB required, Gemini optional). Never commit keys. `VITE_*` values are public.
- The AI only re-ranks real TMDB candidates; it must never invent titles. Basic (no AI) mode is used only when the user chooses it.
- Region is India only in v1. Show subscription, free and ads offers only, never rent/buy.
- Each title has a status (Watchlist or Watched) and an optional rating: 👎 Not for me · 👍 Liked it · ❤️ Loved it (`MyRating`, `src/lib/ratings.ts`). Mango ratings (`MangoRating`) are only the Mangoidiots review scale, never a user rating.
- Keep attribution: the TMDB notice ("uses the TMDB API but is not endorsed or certified by TMDB") with its logo, JustWatch for availability, Mangoidiots for reviews.

## Style
- End-user copy: short, friendly, explains what something does and why it's safe or free. Developer docs: terse; readers use AI agents.
- Match existing code style. MUI `sx` `borderRadius` numbers are multiplied by 16 px, so use pixel strings like `'12px'`.

## Gotchas
- Mangoidiots is WordPress.com site **974561** (mangoidiots.com redirects to venkatarangan.com). Review rating tags: Rotten 1523, Raw 1524, Ripe 1525, Delicious 1527. Categories: movies 26, TV 232.
- TMDB provider IDs change after mergers (e.g. Hotstar → JioHotstar); `src/lib/providers.ts` matches by name.
- The WebLLM chunk (~6 MB) is lazy and excluded from the service-worker precache (`vite.config.ts`).
- Playwright runs with `timezoneId: Asia/Kolkata` so India is detected.
- Node isn't installed on Windows here; run npm in WSL (nvm). From Git Bash, prefix `wsl` calls with `MSYS_NO_PATHCONV=1` or `/mnt/c` paths get mangled.
- Headless Chromium in WSL has no emoji font, so emoji show as boxes in screenshots; that's not an app bug. Pixel 7 emulation still reports `hover: hover`, so row arrows show in mobile screenshots (not on real phones).
- Tests on `/mnt/c` (WSL) can stall (jsdom import takes minutes when the disk is busy). Run them from an rsync copy on the Linux filesystem with its own `npm ci`, excluding `*.tsbuildinfo` (a stale one hid a type error that then failed CI). Port 5199 must be free for Playwright.
- `tsconfig.json` has no Node types (it covers `e2e` too), so specs can't import `node:*`; read downloads in the page instead.
- IndexedDB can't store functions (a `ServiceDef` has a `search` function) and fails silently behind `.catch`: store service keys and look them up on load (`packState` in `src/reco/tonightState.ts`).
- Custom titles have a **negative `tmdbId`**: never send one to TMDB (`isCustom()`).
- TMDB responses are cached hard (`src/api/http.ts`, `src/api/recent.ts`); cached objects are shared, so don't mutate them. Every new TMDB call should go through `tmdbGet`.
- Drive sync is batched (2-minute window, at most 3 Drive calls per sync, one sync at a time, backoff on 429/403 rate limits/5xx). Don't sync per change; see `docs/architecture.md`.
- iOS (Safari and the home-screen app) rejects `navigator.clipboard.readText()` even right after a tap, so the launch clipboard card is not shown on iPhone/iPad (`isIos()`; the Search box is already there for pasting; the 0.5.2 paste box was removed in 0.6.2); only Android Chrome can read it. Confirmed on a real iPhone with 0.5.1.
- The Chrome Prompt API has been stable for web pages since Chrome 148. Check fast-moving facts like this before stating limits.

## Open items
- Infra is complete (DNS, Pages, HTTPS). Social features (posts, reactions, friends) are out of scope; they would need a server.
- Google OAuth web client created 2026-10-07 (scopes `drive.appdata`, `openid`, `email`; origins watch.mangoidiots.com, localhost:5173 and :4173). The client ID is in the Actions variable `GOOGLE_CLIENT_ID` and in the local, git-ignored `.env.local`. Google branding is verified (the Cloud console, Auth → Branding, says "verified and is being shown to users", reported by the owner 2026-11-23), so the consent screen shows the app name and logo. The `drive.appdata` scope is not sensitive, so no further review is expected. The Drive API has no per-call cost to the owner; data counts against each user's own Drive.
- GA4 on since 2026-11-13 (Actions variable `GA_ID` = G-NBWLMTZJ22); copy in privacy.html, the in-app privacy page and Settings must match what `src/lib/analytics.ts` and `trackEvent` calls send.
- Built 2026-10-07 (v0.3.0): 👎 👍 ❤️ ratings, poster ＋/👎 with Undo, Library Loved/Not for me tabs, list sort/filter/find, genre browse pages, person pages, World picks, language of the week, Tonight "Any language", row arrows, batched Drive sync.
- Built 2026-10-03: Home page, TV episode tracking, custom titles, Markdown import/export, Drive sync options, search links, TMDB caching. "Now on your services" is an in-app Home row only (no notifications).
- Built 2026-11-12 (v0.4.0): shared streaming info (`src/db/streaming.ts`: one checker, one store synced for library titles, poster logos), Library and Browse Streaming menus with ⟳ refresh, your watch link and notes on saved titles.
- Built 2026-11-19 (v0.5.0): installed-app launch (`isInstalledPwa`; quiet Drive renewal `silentReconnect`; clipboard card `LaunchActions`, always asks before searching; 0.5.2 paste box on iPhone/iPad, removed in 0.6.2: no card on iOS) and "Skip AI for now". The webapp://watch.mangoidiots.com iPhone Shortcut launches the pinned app. Whether `prompt: 'none'` renews silently on real iPhone/Android is unverified.
- Built 2026-12-19 (v0.10.0): Home "📅 This week on your shows" with an .ics "Add to calendar" (`src/lib/upcoming.ts`, `src/lib/ics.ts`, `src/reco/upcoming.ts`; followed TV shows, ≤20, 3 lookups at a time via stored details, cached 6 h); optional MDBList ratings (`src/api/mdblist.ts`, `src/lib/mdblist.ts`: only with the user's own `mdblistKey` in `SECRET_SETTINGS`, `?apikey=` query, 7-day cache, 429 = no calls till midnight, IMDb/Rotten Tomatoes/RT audience/Letterboxd as text only, "Data via MDBList", text-only key guide in Settings); in-app inbox (`src/lib/inbox.ts`, `src/db/inbox.ts`: kv row `inbox`, device-local, newest 20 kept, unread auto-read after 14 days, bell + badge, Settings → Reminders); optional Android background check (`public/bg-check.js` via `workbox.importScripts`, Periodic Background Sync, ≤10 TMDB calls, opt-in switch is the only place notification permission is asked). Unverified on real devices: a real MDBList key, calendar import, Android periodic sync timing, Badging on real launchers.
- Built 2026-12-19 (v0.9.0): Home "📺 New on your services" (`src/reco/whatsNew.ts`: discover with release type 4, last 30 days ending today, at most 12 provider checks, services filter), "🎟️ In theatres now" (release types 2|3, last 56 days), and a digest of your saved titles' arrivals and departures (`src/lib/streamDiff.ts`, per-device `mm.streamSnap`, no TMDB calls), after the watchlist row, never above Continue watching; no future dates are ever asked for. Trailers on tap (`src/lib/trailer.ts`, `TrailerButton`: `youtube-nocookie.com` is contacted only after the tap; `getVideos` fallback for non-English trailers; event `trailer_play`). The live YouTube embed and real TMDB release-type data are unverified (e2e mocks both).
- Built 2026-12-19 (v0.8.0): Your year in films (`/year`, `src/lib/yearRecap.ts`, `src/lib/shareCard.ts`: canvas card with text and logo only, never TMDB images; bulk imports excluded by the ≥5-in-60-s rule), franchise order on movie pages (`getCollection`, `src/lib/franchise.ts`), Android Share to MovieMango (manifest `share_target` to `/`, `src/lib/shared.ts`). Building blocks for optional features: `SafeBoundary`, `HomeRow`, `src/lib/guard.ts`, `src/lib/ttlStore.ts`; every new section hides quietly on failure, with a failure e2e. The share target and canvas sharing are unverified on a real Android phone.
- Built 2026-12-19 (v0.7.0): Sort (Name A–Z/Z–A, Year, Genre, TMDB rating; missing data last) on Library tabs and lists, Browse, person pages and Search via `src/lib/sortTitles.ts`, `src/components/SortSelect.tsx` and `usePageSort` (`mm.sort.*` in localStorage, not synced); Browse's old Sort is now "Show first". Tonight, Import review and carousels are deliberately unsorted.
- Built 2026-11-23 (v0.6.0): people in Search (`PeopleRow`, Home suggestions), favourite people (`src/db/people.ts`, Dexie v4 `people` table with tombstones, synced and in the JSON backup; Library → People; boost and "Because you favourited" in Tonight/Home via `src/reco/people.ts`; adds nothing to lists), Streaming filter on person pages (batches of 24 via `checkMany`), Drive token shared across tabs (`localStorage` `mm.driveToken` plus the `storage` event; `silentReconnect` also in browser tabs), dependency refresh. Whether quiet renewal works in real Edge/Chrome tabs is unverified.
- Built 2026-12-19 (v0.8.0 to v0.10.1; details in `CHANGELOG.md` and `docs/architecture.md`): Your year (`/year`, canvas share picture without TMDB images), series order, Android share target, `SafeBoundary`/`guard`/`ttlStore` (optional sections hide on failure), New on your services, In theatres now and the streaming-changes digest on Home, trailers on tap (youtube-nocookie, only after a tap), This week + `.ics`, MDBList ratings (user's own key only), inbox + badge + optional Android background check (`public/bg-check.js`), key Remove that also clears Drive (`*KeyRemovedAt`), Erase everything clears title caches. 0.10.2: About "What's new" box, docs and privacy sync.
- Not built: share cards for titles (only the Year picture exists), Tamil/Hindi UI, YouTube sync, more regions.

## Backlog (build only when the owner asks)
1. ~~Markdown import/export~~: built (`/import`, `src/lib/markdown.ts`).
2. **MCP interface** so a local AI agent (PC/Mac only) can work with the app in that machine's browser. A web page can't host MCP itself; it needs a localhost bridge process or an extension. Opt-in, localhost-only.
3. ~~Custom titles~~: built (`src/lib/custom.ts`, `CustomTitleView`).
4. ~~Daily/weekend recommendation notifications~~: partly built in 0.10.0 as the in-app inbox with an app-icon badge and an optional Android background check for new episodes (no web push, no recommendations). A daily "what to watch" nudge is still not built; same limits apply (no backend).
