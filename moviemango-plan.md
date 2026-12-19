# MovieMango: Prompt and Design Response

*Date: 2026-10-03*

> **Status:** §1–6 design, §7–8 first build, §9–10 Drive sign-in, §11–12 local testing and docs, §13–14 publishing, §15–16 key-cost notes and infra check, §17–18 HTTPS, §19 backlog, §20–21 Home page, Drive options, episodes, custom titles, Markdown import, TMDB caching, §22 v0.2.0 docs and app texts, §23 Google OAuth client and Drive cost. §24 v0.3.0: 👎 👍 ❤️ ratings, poster actions, list sort/filter, genre and person pages, world discovery. §25 clean data format (no conversion), docs cleanup, batched Drive sync. §26 version in the footer, phone footer. §27 review covers, review "Add to watchlist", temp folder ignored. §28 version bump rule (0.3.1), build id, Home suggestions replaced in place. §29 Tonight pick actions and remembered picks (0.3.2). §34 streaming filter, logos and saved streaming info across Library/Browse/Home, your link and notes (0.4.0). §35 Google Analytics switched on (GA_ID set), privacy copy and docs updated (0.4.1). §36 GA/branding check, clean GA page address (0.4.2). §37 README screenshots, blurred (0.4.3). §38 link-preview (OG) tags and image, repo PII clean-up, git email rewritten (0.4.4). §39 installed-app launch (quiet Drive reconnect, clipboard search card) and skipping AI setup (0.5.0). §40 clipboard search fix (0.5.1), §41 iPhone paste box (0.5.2). §42 backup script retired (0.5.3). §43 sync check, shared Drive sign-in across tabs, people in search, favourite people and person-page streaming filter, dependency refresh, Google branding verified (0.6.0). §44 person-page "Not streaming" and About page refresh (0.6.1). §45 iPhone/iPad clipboard card and paste box removed (0.6.2). §46 sort by name, year, genre and TMDB rating on every title list (0.7.0). §47–48 TMDB rating on every poster caption, without "Movie" (0.7.1). §49 roadmap approved; 0.8.0 built: your year in films, series order, share to MovieMango; 0.9.0 built: New on your services, In theatres now, changes digest, trailers on tap; 0.10.0 built: This week on your shows with calendar export, ratings from elsewhere via the user's own MDBList key, in-app inbox with badge, optional Android background check (0.8.0, 0.9.0 and 0.10.0 pushed). §50 review fixes: Remove works with key sync on (explicit removal marker), Erase everything clears title caches (0.10.1). §51 docs, About, privacy and README brought in sync; About "What's new" box (0.10.2). **Later rounds replace earlier ones where they differ.** Notes for future sessions: `CLAUDE.md`.

---

## 1. The prompt (verbatim)

> I wish to build a free and open source, personal app, a web app that runs from github pages. an app that is modern UX, material UI like, works on mobile and web. it is a personal movie and tv show helper for a user. all the data remains in the local browser and user created data periodically saved to users personal google drive after getting oauth connected. it allows me to search for movie or a tv show, provide me replies from free and open data sources like wikipedia, The Movie Database (TMDB) and other services through API seamlessly. we can cache the looked up data, but no need to store all the fetched data locally. the app should allow users to save their favourite movies & tv shows, save their watchlist, watched list. and allow them to create custom lists to a maximum of fifty in total. it should say if possible in which OTT service the movie is playing in India (to begin with only India in v1, it can be expanded for other countries later) - from Netflix, Amazon Prime Video India, Jio Hotstar (the first three are super important), Zee, Sony Liv, and a few other top services (no need to go beyond the top 10). It can list only those that are available for free and for subscription. where do we fetch this data in a free and open way. Do these OTT services themselves provide free API - if so use them with care and respect the speed and throttle restriction - we are in no way going to resell or use the data in any commercial way, this is only for that individual user, we can even ask the users to signin with their account on each ott services for us to fetch the data by search if there is a clean way to do that without affecting enduser account.
>
> The App can use AI to make recommendations based on the favourite and with what's on watchlist, based on a consolidated model of everything we know about the user, time of the day, day, top news and likely sentiment. the user can also express their preference - how much time they currently have to watch, what mood they are in, what mood they are looking, already watched show or tv, or something new, or something serendipidious and so on. Basically a personal movie recommender, a movie and tv show expert at the user's call. It can even launch the OTT service player directly in a new browser tap to play the videos or launch the installed local app if on mobile.
>
> For the AI the choices I am thinking:
> 1) The app uses Prompt API for local AI when available, downloading as needed, if none available or non prompt api supported browsers, then use "WebGPU with a small Gemma or Qwen model" as available. All fails, then tell the user the support is not available.
>
> 2) Say Gemini AI if you think we can use it in the free quota available and the app in that case can be deployed on Firebase, in which case we can ask each user to create and supply their own free firebase/google cloud account - will that work.

---

## 2. Response

### TL;DR

- **The plan works as a static site on GitHub Pages.** It doesn't need a backend or Firebase.
- **OTT availability for India:** use **TMDB's "watch providers" data**, which comes from JustWatch. It's free for non-commercial use and covers India, including Netflix, Prime Video, JioHotstar, ZEE5 and SonyLIV. For **direct "play" deep links**, you can add the **Streaming Availability API** (free tier: 100 requests/day) as an optional extra.
- **None of the OTT services offer a public API.** Signing in with the user's OTT accounts and scraping isn't a clean option either: it breaks their terms of service, can get the account flagged, and browsers block it anyway. **Don't do it.**
- **AI:** offer both of your options as a tiered fallback: **Chrome Prompt API (Gemini Nano) → WebGPU small model (Qwen/Gemma via WebLLM) → bring-your-own Gemini API key → "AI unavailable"**. The Gemini option **doesn't need Firebase.** The user pastes a free AI Studio API key, and the browser calls Gemini directly.
- **The most important design rule for AI:** don't let the model come up with titles. **TMDB generates the candidates, filtered to what's streamable in India. The LLM only re-ranks them and explains its picks.** This keeps small local models useful and stops them from making up movies.

---

### 2.1 Feasibility on GitHub Pages (static hosting)

| Need | Works statically? | How |
|---|---|---|
| Search and metadata | ✅ | TMDB, Wikipedia and TVmaze all allow browser calls (CORS) |
| Local data | ✅ | IndexedDB (via Dexie.js) |
| Google Drive backup | ✅ | Google Identity Services token flow in the browser, no server |
| OTT availability | ✅ | TMDB watch providers (+ optional Streaming Availability API) |
| Local AI | ✅ | Prompt API / WebGPU in the browser |
| Cloud AI | ✅ | Gemini API called from the browser with the user's own key |
| Offline / installable | ✅ | PWA (service worker + manifest) |

**API keys on a static site:** anything shipped in the JS bundle is public. For a personal open-source app, the clean approach is **BYOK (bring your own key)**. A Settings screen asks for the user's own TMDB key (free, takes 2 minutes), and optionally a Gemini key and a Streaming Availability key. Keys stay in that browser's IndexedDB and in the user's Drive backup. They never go in the repo. Each person who forks the repo also registers their own Google OAuth Client ID. The Client ID is public by design, so that's fine.

---

### 2.2 Data sources

| Source | What we use it for | Cost / limits | Notes |
|---|---|---|---|
| **TMDB API v3** | Search, details, cast, posters, trailers, `recommendations`, `similar`, `discover`, **watch providers per region** | Free, non-commercial; generous rate limit (~50 req/s per IP) | Requires the "This product uses the TMDB API but is not endorsed or certified by TMDB" attribution and logo |
| **JustWatch (via TMDB)** | OTT availability in India: `flatrate` (subscription), `free`, `ads`, `rent`, `buy` | Included with TMDB | **Must credit JustWatch** wherever provider data is shown. TMDB returns a JustWatch page link, not per-service deep links |
| **Wikipedia REST API** | Plot/background summary (`/page/summary/{title}`), and the **"In the news"** feed (`/feed/featured/{yyyy}/{mm}/{dd}`) for the news/sentiment signal | Free, CORS with `origin=*` | Send a descriptive `Api-User-Agent` header |
| **Wikidata** | Cross-IDs (IMDb ID, some platform IDs such as Netflix ID), awards, original language | Free SPARQL/REST | Useful for building deep links when available |
| **TVmaze** | Episode lists, air schedules for TV | Free, no key, CORS | Good companion to TMDB for TV |
| **OMDb** (optional) | IMDb rating, Rotten Tomatoes / Metacritic scores | Free key, 1,000/day | Not "open" data but free; BYOK |
| **Streaming Availability API** (optional) | **Deep links** into Netflix / Prime / Hotstar etc. for a title, India supported | Free tier 100 req/day via RapidAPI, BYOK | Call it only when the user taps "Play", and cache the result |

#### OTT services: do they have APIs?

- **Netflix:** closed its public API in 2014. No partner access for individuals.
- **Prime Video, JioHotstar, ZEE5, SonyLIV, Aha, Sun NXT, etc.:** no public catalogue APIs.
- **"Sign in with your OTT account and we'll search for you":** **not recommended, and not technically clean.**
  - A web page can't read another site's session: same-origin policy, CORS and third-party cookie blocking all prevent it.
  - The only way would be a browser extension that scrapes logged-in pages. That violates every one of these services' terms of service and could get the user's account flagged or locked. It would also break every time the sites change.
  - JustWatch already aggregates exactly this data, and TMDB passes it on legally. **So use TMDB.**

#### India v1 provider list (top 10, subscription + free only)

Resolve provider IDs **at runtime** from `GET /watch/providers/movie?watch_region=IN` (and `/tv`). Don't hard-code them, because IDs change after mergers like Disney+ Hotstar → JioHotstar. Configured allow-list, by display name:

1. Netflix ⭐
2. Amazon Prime Video ⭐
3. JioHotstar ⭐
4. ZEE5
5. SonyLIV
6. Aha
7. Sun NXT
8. Apple TV+
9. MX Player (free/ads)
10. YouTube (free) *or* Lionsgate Play / ManoramaMAX / Hoichoi, depending on what you watch

**Filter:** show only the monetisation types `flatrate`, `free` and `ads`. Hide `rent` and `buy`, as you asked.

**Discovery tip:** TMDB `discover` accepts `watch_region=IN&with_watch_providers=8|119|...&with_watch_monetization_types=flatrate|free|ads`. This means "what can I watch right now on my subscriptions" is a single API call.

#### Launching the player

| Platform | Approach |
|---|---|
| Desktop | Open the service's title URL in a new tab, e.g. `https://www.netflix.com/title/{id}` |
| Android / iOS | Use the same **https** URLs. Netflix, Prime Video and JioHotstar register App Links / Universal Links, so the **installed app opens automatically**. On Android, `intent://` URLs are a fallback |
| No deep link known | Fall back to the service's search URL with the title, or to the JustWatch link from TMDB |

The service-specific title IDs come from the Streaming Availability API (best) or Wikidata (partial).

---

### 2.3 Local data model and Google Drive sync

**IndexedDB stores (Dexie):**

- `userItems`: `{ tmdbId, mediaType, lists: ['favourite','watchlist','watched', <customListIds>], rating?, notes?, watchedOn?, updatedAt, deleted? }`
- `customLists`: `{ id, name, emoji/colour, order, updatedAt, deleted? }`. **Capped at 50.** Built-in lists (Favourites, Watchlist, Watched) don't count toward the cap. *(This is my interpretation: confirm.)*
- `preferences`: region, providers you subscribe to, languages, AI tier choice, API keys
- `cache`: API responses with a TTL (details 7 days, watch providers 24 hours, search 1 hour), and an LRU cap of about 20 MB. **Only items the user saved are kept permanently.** For those, store a small snapshot (title, year, poster path, genres, runtime) so lists still render offline.

**Drive sync:**

- **Scope: `drive.appdata`.** This is a hidden, app-private folder in the user's Drive. Google treats it as a non-sensitive scope, so the app doesn't need a security assessment, and the app can't see any of the user's other files.
- Use the Google Identity Services **token client** (browser-only, no backend). Access tokens last about 1 hour. Re-request them silently, or prompt the user, when a sync runs.
- Store one file, `moviemango-backup.json`. Sync is **debounced**: 30 seconds after a change, plus on app open and on tab hide.
- **Merging:** each record has its own `updatedAt`, with last-write-wins per record and tombstones (`deleted: true`) for removals. This keeps phone and laptop edits from overwriting each other.
- In OAuth consent screen "Testing" mode, up to 100 test users can sign in. That's plenty for personal use, and verification isn't needed.

---

### 2.4 AI recommender

#### Tiered engine (your option 1 + option 2 combined)

```
detect() →
  1. Chrome Prompt API (Gemini Nano)           — on-device, free, private
  2. WebGPU + small model via WebLLM           — on-device, one-time download
  3. Gemini API with user's own AI Studio key  — cloud, free tier
  4. "AI recommendations unavailable" + non-AI fallback (TMDB recommendations/similar)
```

The user can also **pin** a tier in Settings, for example "always use Gemini cloud" on a weak phone.

**Tier 1: Prompt API (`LanguageModel` global)**
- Chrome shipped it with Gemini Nano in Chrome 148 (May 2026). It's **stable for extensions**, but for **ordinary web pages it's still behind an origin trial** as of this writing. Full web stable is expected around late 2026 or early 2027.
- **Action:** register your `*.github.io` origin for the origin trial, and add the token as a `<meta http-equiv="origin-trial">` tag.
- The model download is about 4 GB the first time. Check `LanguageModel.availability()` first, show download progress, and let the user opt in.
- Microsoft Edge has an equivalent Prompt API backed by Phi-4-mini, behind flags. Use the same code path. Firefox and Safari: not available.

**Tier 2: WebGPU small model**
- **WebLLM (MLC)** is the most mature option. Good candidates: **Qwen3-1.7B** or **Qwen2.5-1.5B-Instruct** (~1–1.2 GB at q4), or **Gemma-2-2B-it / Gemma 3 1B**. Alternatives are Transformers.js v3 (WebGPU) and MediaPipe LLM Inference (Gemma 3n).
- Cache the weights in Cache Storage, so the download happens only once.
- Phones with less than 6 GB RAM may struggle. Default to the smallest model on mobile.

**Tier 3: Gemini, without Firebase**
- **You don't need Firebase, or a Firebase project per user.** Asking every user to set up Firebase/GCP would be heavy and confusing.
- Instead, the user creates a free key at **Google AI Studio** (no credit card), pastes it into Settings, and the app calls `generativelanguage.googleapis.com` from the browser.
- Free tier: **Flash / Flash-Lite models only** (Pro models left the free tier in April 2026). Expect roughly **15 requests/minute and low thousands per day**. Google doesn't publish a fixed table anymore, so check the live quota in AI Studio. A personal recommender uses maybe 5–20 calls a day, so this is ample.
- **Privacy caveat to show in the UI:** on the free tier, Google may use prompts to improve its products. Prompts will contain the user's taste profile, so be clear about that.
- Use **Firebase AI Logic** only if you later host a shared, multi-user instance where *you* pay. It's not needed for a personal app.

#### Recommendation pipeline (grounded, hallucination-resistant)

```
1. Build taste profile (local, deterministic)
   - genres/keywords/cast/directors/languages weighted from Favourites (×3),
     Watched with high rating (×2), Watchlist (×1), disliked (−)
   - typical runtime, decade, TV vs movie ratio

2. Gather context
   - time of day, weekday/weekend, (optional) local weather
   - "mood of the day": Wikipedia "In the news" headlines → LLM classifies tone
     (e.g. heavy news day → suggest lighter/comforting picks) — opt-in, light touch
   - user's explicit inputs: time available, current mood, desired mood,
     rewatch vs new vs serendipity, movie/TV/either, language, who's watching

3. Generate candidates (TMDB — real titles only)
   - /recommendations + /similar for top favourites
   - /discover filtered by: my subscribed providers in IN, runtime ≤ time available,
     genres mapped from mood, language, min vote count
   - serendipity: sample from adjacent genres / other languages / older decades
   - exclude Watched (unless rewatch mode)
   → ~40–60 candidates with compact metadata

4. LLM re-ranks + explains
   - prompt = profile summary + context + candidate list (id, title, year, genres,
     runtime, 1-line overview, provider)
   - output JSON (use responseConstraint / JSON schema): top 5–8 ids with a
     one-sentence "why you'll like this now" each
   - validate ids ∈ candidates; drop anything else

5. Present
   - cards with poster, provider chips, runtime, "▶ Play on Netflix" button,
     "Not tonight" / "Never" feedback that updates the profile
```

**Mood → genre mapping** is a small editable table, for example: *"tired, want comfort" → comedy, family, feel-good, short runtime*; *"want to think" → mystery, drama, documentary*. The LLM can adjust it, but the table makes the non-AI fallback work too.

**"Movie expert at my call":** add a chat panel that uses the same tier engine. Ground it with tool-style lookups: the app fetches TMDB/Wikipedia facts for the titles mentioned and injects them into the prompt, so the model answers from real data.

---

### 2.5 Tech stack

| Layer | Choice | Why |
|---|---|---|
| Build | **Vite + TypeScript** | Fast, static output, works well with GitHub Pages |
| UI | **React + MUI (Material UI)**, Material 3 theming, dark mode | Most mature Material component set, responsive |
| Routing | Hash router (or a 404.html redirect) | GitHub Pages has no SPA rewrites |
| State/data | TanStack Query (API cache) + Dexie (IndexedDB) | Query handles TTL/retry/throttle; Dexie handles persistence |
| PWA | vite-plugin-pwa (Workbox) | Installable on Android/iOS/desktop; offline lists |
| Auth/Drive | Google Identity Services + Drive REST v3 | No backend |
| AI | `LanguageModel` (Prompt API), `@mlc-ai/web-llm`, `@google/genai` | Three tiers behind one `AiEngine` interface |
| Deploy | GitHub Actions → GitHub Pages | Free |
| License | MIT or Apache-2.0 | Note the third-party data terms (TMDB/JustWatch attribution) in the README |

**Rate-limit politeness:** a single request queue per API with a token bucket (TMDB ≤ 20 req/s, Wikipedia ≤ 5 req/s, Streaming Availability only on Play tap), exponential backoff on 429 errors, and caching responses before calling again.

---

### 2.6 Suggested screens

1. **Home / Tonight:** "What should I watch?" prompt chips (time, mood, new/rewatch/surprise) → AI picks. Below that: "New on your services", plus your Watchlist shortcut.
2. **Search:** unified movie + TV search, filter "only on my services".
3. **Title detail:** poster, summary (TMDB + Wikipedia), cast, trailer, **"Where to watch in India"** chips (Subscription / Free) with ▶ Play, and add-to-list buttons.
4. **Library:** Favourites, Watchlist, Watched, and Custom Lists (max 50).
5. **Ask the expert:** chat.
6. **Settings:** my subscriptions, region (IN), API keys, AI tier and model download, Google Drive connect / sync now / restore, export/import JSON, attributions.

---

### 2.7 Roadmap

| Phase | Scope |
|---|---|
| **v0.1** | Vite/React/MUI shell, TMDB search + detail, India watch providers, lists in IndexedDB, PWA, GitHub Pages deploy |
| **v0.2** | Google Drive appdata sync + merge, export/import |
| **v0.3** | Non-AI recommender (profile + TMDB discover), mood/time filters |
| **v0.4** | AI tiers (Prompt API → WebLLM → Gemini BYOK), LLM re-rank + explanations |
| **v0.5** | Deep-link Play via Streaming Availability API, news/sentiment context, expert chat |
| **v1.0** | Polish, accessibility, multi-region groundwork (region becomes a setting) |

---

### 2.8 Risks and open questions

- **Prompt API on the open web** is still an origin trial. The origin-trial token has to be renewed, and the behaviour could change before it ships as stable.
- **TMDB/JustWatch India data** is good but not perfect, especially for regional catalogues on Aha and Sun NXT. Show "Data by JustWatch" and a "last checked" time.
- **Deep links** are best-effort: the free tier has 100 requests/day, and some services change URL formats.
- **News-based mood inference** can feel intrusive. Keep it opt-in and subtle.
- **To confirm:**
  1. Does "max fifty lists" mean 50 *custom* lists (my assumption), or 50 lists including the built-in ones?
  2. Which OTT services do you personally subscribe to? This will be the default "my services" filter.
  3. Languages to prioritise, e.g. Tamil, Hindi, English, Malayalam?
  4. App name: is "MovieMango" the working name?

---

### Sources

- [Google ships Chrome Prompt API embedding Gemini Nano (Chrome 148)](https://www.shopifreaks.com/google-ships-chrome-prompt-api-embedding-gemini-nano-despite-formal-opposition-from-mozilla-apple-microsoft-and-w3c/)
- [Chrome's Prompt API: extension-stable vs web origin trial](https://jwatte.com/blog/chrome-prompt-api-free-browser-llm.md)
- [Gemini Nano in the browser, Chrome 148](https://pasqualepillitteri.it/en/news/3145/gemini-nano-chrome-built-in-ai-client-side-en)
- [Gemini API pricing changes, April 2026 (free tier Flash-only)](https://agentdeals.dev/gemini-api-pricing-changes)
- [Gemini API pricing in 2026](https://geotoolbox.ai/blog/gemini-api-pricing)
- [Streaming Availability API (GitHub)](https://github.com/movieofthenight/streaming-availability-api)
- [streaming-availability npm package](https://npmjs.org/package/streaming-availability)
- TMDB API docs: https://developer.themoviedb.org/docs
- Wikimedia REST API: https://api.wikimedia.org/wiki/Core_REST_API
- Google Drive appDataFolder: https://developers.google.com/drive/api/guides/appdata
- WebLLM: https://github.com/mlc-ai/web-llm

---

## 3. Follow-up prompt (verbatim)

> 1. Yes, 50 is over and above the 3 basic one. 2. by default keep them to netflix, amazon prime and hotstar, allow users to select more. 3. by default english, tamil and hindi, users can select more. 4. MovieMango will be the name for the project and repo. the logo can be made from combining mangoidiots logo (mangoidiots.com) and movie related ideas, keep it minimalist. 5. regarding ai, let us go with google gemini in pcs and mac when running from google chrome and where prompt api is available and in other cases let us ask the user for google ai studio key, make it configurable for the user to switch between the two when both are available. 6. the recommendation personalised and based on mood, time available, etc. is the core value of the app. 7. this will entirely be free and open source, so feel free to use the best libraries and frameworks including AGPL, no restrictions. 8. allow users to export as a text file the details of the movie or tv show they are seeing and the data in their lists to others using share cards in mobile and as a downloadable text file in other places. 9. do you have any other suggestions? 10. acknowledgement to tmbd, justwatch as appropriate in all docs, about. 11. give a nice byline for the app, highlight in the docs and about us the app is private, free and open. 12. i will give the google analytics tag later. 13. I will also supply why I wrote this app text later - for now leave a place holder. 14. we can go with github.

---

## 4. Response: decisions and updated design

### 4.1 Decisions

| # | Topic | Decision |
|---|---|---|
| 1 | Lists | Three built-in lists (**Favourites, Watchlist, Watched**) plus **up to 50 custom lists** |
| 2 | Default OTT services | **Netflix, Amazon Prime Video, JioHotstar**. The user can add more from the India top-10 list |
| 3 | Default languages | **English (`en`), Tamil (`ta`), Hindi (`hi`)**. The user can add more (`ml`, `te`, `kn`, `bn`, `mr`, `ko`, `ja`, `es`, …) |
| 4 | Name / repo | **MovieMango**. Repo `github.com/<you>/MovieMango` |
| 5 | AI | **On-device Gemini Nano** (Chrome Prompt API) where available. **Otherwise Gemini cloud with the user's own Google AI Studio key.** The user can switch when both are available. The WebGPU tier from §2.4 is **dropped for v1** |
| 6 | Core value | **Personalised recommendations by mood and time available.** These get the most design and test effort |
| 7 | License | Fully FOSS. **AGPL-3.0** is recommended for the repo (see 4.8). Any OSS library is allowed |
| 8 | Share / export | Text export of a title or a list. **Share sheet on mobile, `.txt` download elsewhere** |
| 10 | Attribution | TMDB and JustWatch, plus Wikipedia, in the README, About page, exports and wherever their data appears |
| 12 | Analytics | Google Analytics tag to be supplied later. There's a config slot, and it stays off until then |
| 13 | "Why I built this" | Placeholder in the README and About page |
| 14 | Hosting | GitHub repo + GitHub Pages + GitHub Actions |

### 4.2 Byline

**Primary:** **"MovieMango: Ripe picks for your mood and your moment."**
**Values line, shown with it everywhere:** **"Private. Free. Open."**

The byline nods to the Mangoidiots rating scale (Rotten / Raw / Ripe / Delicious) and states the core value: mood and time.

Alternates, if you want them:
- "What to watch, right now: picked for your mood."
- "Your pocket film buff. Private, free and open."

### 4.3 Logo (minimalist, from the Mangoidiots mango)

The Mangoidiots mark is a yellow mango (`#FED201`) with a green leaf (`#8CC63F`), navy glasses and a moustache (`#27323F`). I drafted two flat vector concepts in `branding/`:

| Concept | File | Idea | Best use |
|---|---|---|---|
| **A: "Cine-specs"** | `branding/concept-a-3d-glasses.svg` | The Mangoidiots mango wearing **red/cyan 3D movie glasses** | Main logo, About page, README, share cards |
| **B: "Play mango"** | `branding/concept-b-play.svg` | The glasses become a **play button**, and the moustache stays | App icon, favicon, PWA maskable icon (it reads better at 32 px) |

**Recommendation:** use them as a pair. **A** is the brand mark, and **B** is the app icon. Both are drafts made from geometric shapes (`branding/make.py` regenerates them). A designer pass, or another iteration together, will refine the curves. `branding/preview.png` shows both side by side with 32 px previews.

### 4.4 AI engine (revised)

```
On app start:
  nano = 'LanguageModel' in self && await LanguageModel.availability()
         // 'available' | 'downloadable' | 'downloading' | 'unavailable'
  key  = settings.geminiApiKey

  engines available:
    • On-device: Gemini Nano (Chrome desktop)   if nano !== 'unavailable'
    • Cloud: Gemini via your AI Studio key      if key present

  default: On-device if available, else Cloud.
  if neither: show a friendly card → "Add a free Google AI Studio key" (deep-link to
              aistudio.google.com/apikey, 3-step guide) — and still show non-AI picks.

  Settings → "AI engine": [ On-device (private, no key) | Cloud (faster, smarter) ]
  Home screen: small chip showing the active engine; tap to switch when both exist.
```

**Facts that shape this:**
- **Where Gemini Nano runs:** the Prompt API runs in **Chrome on desktop only**: Windows, macOS, Linux and Chromebook Plus. It doesn't run in Chrome on Android, on iOS, or in other browsers. Chrome also needs enough free disk space for the ~4 GB model, plus a capable GPU or enough RAM. So in practice, **phones will use the cloud key.**
- **The origin trial is still needed for websites** as of Chrome 148. Register the GitHub Pages origin (or a custom domain, see 4.7) and ship the token in a `<meta>` tag. Renew it when Chrome asks. When the API goes fully stable, delete the tag.
- **First-run download:** use `LanguageModel.create({ monitor })` to show download progress. Explain that the download happens once and then works offline.
- **Cloud:** call the `@google/genai` SDK straight from the browser. Let the user pick the model, with a Flash-Lite / Flash default fetched from `models.list`, and don't hard-code version strings. Show the note: *"On Google's free tier, prompts may be used to improve Google's products."*
- **Both engines use the same JSON schema.** The Prompt API uses `responseConstraint`; Gemini uses `responseSchema`. The output is validated with `zod`, and only IDs from the TMDB candidate list are accepted (see §2.4).

### 4.5 The core recommender: "Tonight" flow

Recommendations are the core value, so **they must work well even with no AI available.** AI improves the ranking and adds explanations, but it isn't required.

**Inputs (3 taps, with smart defaults):**

| Input | Options | Default |
|---|---|---|
| Time I have | 30 min · 1 hr · 2 hr · 3 hr+ · "a series to binge" | Guessed from the time of day and day of week |
| Mood now | Tired · Stressed · Happy · Bored · Sad · Curious | (none) |
| Want to feel | Laugh · Cry · Thrill · Think · Comfort · Wow | Mapped from "mood now" |
| Discovery | Rewatch a favourite · Something new · Surprise me | Something new |
| With | Solo · Partner · Family · Kids | Solo |
| Type | Movie · Series · Either | Either |

**Pipeline:** taste profile → TMDB candidates (filtered to *your* services in India, *your* languages, runtime ≤ time available, certification for "With") → **deterministic score** → (optional) **LLM re-rank + one-line "why"** → 5 picks + 1 "wild card".

**Deterministic score:** `taste_similarity × 0.45 + mood_fit × 0.25 + time_fit × 0.15 + quality (vote avg, weighted by count) × 0.10 + freshness/serendipity × 0.05`. Make the weights tunable in a debug panel.

**Learning:** "Not tonight" lowers a title temporarily, and "Never" hides it. After a title moves to Watched, a quick **mango rating** prompt updates the profile.

**Test harness:** keep a small set of fixture personas, for example "Tamil thriller fan, 45 min, tired", and snapshot their top picks. That way, changes to the weights or prompts can be judged by what they change.

### 4.6 Share and export

**What can be exported:**
1. **A single title**, from the title page
2. **A single list**: Favourites, Watchlist, Watched or any custom list
3. **Everything**, as human-readable text. (The full JSON backup/restore in Settings is a separate feature.)

**How:**

| Context | Behaviour |
|---|---|
| Mobile (Web Share API available) | `navigator.share({ title, text, url })`. If `navigator.canShare({ files })`, also attach `MovieMango-<name>.txt`. **Optional share card:** a PNG image with the poster, title, year, runtime, "Where to watch in India" chips, your mango rating and the MovieMango logo, rendered on the device with `html-to-image`. It goes out through the same share sheet to WhatsApp, Instagram and so on |
| Desktop / no Web Share | **Download `.txt`** (Blob + `<a download>`), plus a **Copy to clipboard** button |

**Text format (title):**
```
🎬 Jailer (2023) · Movie · 2h 48m · Tamil
Action, Comedy, Thriller · TMDB 7.0/10 · My rating: Ripe 🥭
Director: Nelson Dilipkumar · Cast: Rajinikanth, Mohanlal, Shiva Rajkumar

A retired jailer goes on a manhunt to find his son's killers...

Where to watch (India): Netflix (subscription), Sun NXT (subscription)
More: https://www.themoviedb.org/movie/<id>

Shared from MovieMango: ripe picks for your mood and your moment.
Data: TMDB (not endorsed or certified by TMDB) · Streaming availability: JustWatch
```

**Text format (list):** a header with the list name, count and date, then one line per title: `1. Title (Year) · Type · Runtime · Where to watch · My rating`. The same credit footer goes at the end.

### 4.7 Hosting on GitHub

- **Repo:** `MovieMango`. **Pages:** `https://<you>.github.io/MovieMango/`, deployed from GitHub Actions on every push to `main`.
- **Optional custom domain:** `moviemango.mangoidiots.com`, set up with a CNAME. It ties in your brand and gives the app a clean origin for the Prompt API origin trial and Google OAuth. **Decide this before registering the origin trial and OAuth client,** because both are tied to the origin.
- **Config without secrets:** set the OAuth Client ID, origin-trial token and Google Analytics ID through `VITE_*` build variables in GitHub Actions. All three are public values. The user's own API keys stay on the user's device.

### 4.8 License

The decision is **AGPL-3.0** for MovieMango itself. It guarantees that anyone who hosts a modified MovieMango has to publish their source too, which fits "free and open". All the libraries suggested here (MIT/Apache/BSD) can be used in an AGPL project. If you'd rather make reuse as easy as possible, MIT is the alternative. It's your call, and it can be changed early on with no cost.

### 4.9 Attribution: where and what

| Place | TMDB | JustWatch | Wikipedia |
|---|---|---|---|
| **About page** | TMDB logo + "This product uses the TMDB API but is not endorsed or certified by TMDB." + link | "Streaming availability data provided by JustWatch." + link | "Summaries from Wikipedia, CC BY-SA 4.0." |
| **Title page** | Small TMDB credit in the footer | "Data by JustWatch" under the "Where to watch" chips | "From Wikipedia" link under the summary |
| **README / docs** | Same as the About page | Same | Same |
| **Exports / share cards** | Credit line | Credit line | (only if a Wikipedia summary is included) |

The TMDB logo must be less prominent than the MovieMango logo, which is a TMDB rule. Gemini and Google Drive are credited as services the app uses on the About and Privacy pages.

### 4.10 About page and README structure

```
MovieMango
Ripe picks for your mood and your moment.
🔒 Private · 💸 Free · 🔓 Open

Private — Your lists, ratings and taste profile live only in your browser and,
          if you connect it, in a hidden app folder in *your own* Google Drive.
          No MovieMango server exists. On-device AI keeps prompts on your machine.
Free    — No ads, no subscriptions, no accounts with us. Ever.
Open    — Source code on GitHub under AGPL-3.0. Fork it, audit it, improve it.

Why I built this
  [PLACEHOLDER — author to supply]

How it works · Your data & privacy · AI engines · Acknowledgements (TMDB, JustWatch,
Wikipedia, Google Gemini) · License · Source code · Report an issue
```

### 4.11 Analytics vs "private": one thing to get right

Google Analytics on a page that promises "private" will be noticed. Here's how to keep the claim honest:
- **Off until you supply the tag.** After that, use Consent Mode with everything **denied by default**, and show a one-line opt-in banner.
- **Send only anonymous page views and feature events,** like "used Tonight" or "exported a list". **Never send titles, lists, moods, ratings or keys.**
- Word the claim carefully: *"Your data never leaves your device or your Drive. If you opt in, we count anonymous page views."*
- Alternative, if you'd rather skip GA: **GoatCounter**, which is open source, cookie-free and free for non-commercial use.

### 4.12 Other suggestions (#9)

In priority order:

1. **Mango ratings.** Your own rating scale for titles is **Rotten / Raw / Ripe / Delicious**, the Mangoidiots scale. It's on-brand, quick to tap, and feeds directly into the taste profile.
2. **"Now on your services" alerts.** When the app opens, recheck a few watchlist titles a day for provider changes. If a title becomes streamable on your services, badge it. This is one of the most useful things a watchlist can do.
3. **Mangoidiots review link.** mangoidiots.com runs on WordPress.com, so the title page can search its REST API. If you've reviewed the title, it shows "Read the Mangoidiots review".
4. **Cold start onboarding.** Pick your services and languages, then tap 10 titles you love from a poster grid. That gives you a good profile in 60 seconds. Later: import from IMDb or Letterboxd CSV exports.
5. **TV progress.** Track "next episode", and add "continue a series" as a "Tonight" option. TVmaze has free episode data for this.
6. **Watching with Family/Kids** uses TMDB's Indian certifications (U / UA / A) as a hard filter.
7. **Offline-first PWA.** Lists, cached title pages and the last set of recommendations all work without a network connection.
8. **UI in Tamil and Hindi later.** Set up `react-i18next` from day one so translating later is cheap.
9. **Known data gaps to show honestly:** TMDB/JustWatch doesn't reliably track dubbed audio languages, and regional catalogues on smaller services can lag.

### 4.13 Updated stack

| Area | Choice |
|---|---|
| App | Vite + React + TypeScript, **MUI** (Material 3 theme in mango yellow and navy, with dark mode) |
| Data | Dexie (IndexedDB), TanStack Query, `zod` |
| PWA | `vite-plugin-pwa` (Workbox) |
| AI | Chrome Prompt API (`LanguageModel`), `@google/genai` |
| Google | Google Identity Services token client + Drive v3 `appDataFolder` |
| Share | Web Share API, `html-to-image` for share cards |
| i18n | `react-i18next` |
| Quality | Vitest, Playwright (smoke test on mobile and desktop viewports), ESLint + Prettier |
| CI/CD | GitHub Actions → GitHub Pages |

### 4.14 Updated roadmap

| Phase | Scope |
|---|---|
| **v0.1** | Repo, CI/CD to Pages, app shell + theme + logo, TMDB search and title page, India "where to watch" (defaults: Netflix / Prime / JioHotstar), lists (3 + 50 custom), attribution, About page with placeholders |
| **v0.2** | Settings (services, languages, keys), share/export (text, share sheet, download), JSON backup/restore |
| **v0.3** | **"Tonight" recommender, non-AI version**: profile, mood/time inputs, scoring, feedback, persona test harness |
| **v0.4** | AI engines: Gemini Nano (origin trial) + Gemini cloud (own key), engine switcher, LLM re-rank + "why" |
| **v0.5** | Google Drive sync, mango ratings, "now on your services" alerts, share cards (image) |
| **v1.0** | Onboarding, TV progress, Mangoidiots review link, analytics (consent-gated), polish and accessibility |

### 4.15 Still needed from you

1. **Pick the logo:** A + B as a pair (my recommendation), or a different direction.
2. **Domain:** `<you>.github.io/MovieMango` or a custom domain such as `moviemango.mangoidiots.com`. This must be settled before the OAuth and origin-trial setup.
3. **License:** AGPL-3.0 (recommended) or MIT.
4. **Later:** the Google Analytics tag and the "Why I built this" text.

---

## 5. Third-round prompt (verbatim)

> 1. logo, let us go with cine-specs option, ensure it is drawn tastefully. 2. your byline suggestion is fine. 3. You are wrong, prompt ai is freely available I suppose, if you are doubtful, go with downloading WebGPU and Qwen Model from Huggingface, fallback and configurable will be Google AI Studio. 4. AI personalised improvement is the core value, lowest denominator can be what you suggested with no AI and it has to be user configured. 5. Sharing OK. 6. Google Analytics is needed, savvy users can github repo clone and get it removed. 7. Allow users to see the Mangoidiots rating and even read the mangoidiots review summary and the full review on the app itself using wordpress.com public api as mangoidiots is hosted there. 8. A 60 second setup is fine, but it should be tailored on the location of the user and languages they choose. 9. yes, track tv episode is fine. 10. Yes to family filter, allow all ratings if users ask for them. 11. the app lives at watch.mangoidiots.com. 12. license if none of the framework you are going to use require agpl, go with mit otherwise agpl. 13. in future versions we can allow youtube watchlist sync and support as well.

---

## 6. Response: current design (supersedes §2 and §4 where they differ)

### 6.1 Decisions

| # | Topic | Decision |
|---|---|---|
| 1 | Logo | **Cine-specs**, redrawn. Final assets are in `branding/` (see 6.2) |
| 2 | Byline | **"Ripe picks for your mood and your moment."** + **"Private. Free. Open."** |
| 3 | AI | **Chrome Prompt API → WebGPU + Qwen (from Hugging Face) → Google AI Studio key.** The user can choose any of these (see 6.3) |
| 4 | Core value | **AI-personalised recommendations.** The non-AI "Basic" mode exists only when the **user chooses it** |
| 5 | Sharing | As in §4.6 |
| 6 | Analytics | **Google Analytics is in.** The tag is supplied later through config. Forks can remove it |
| 7 | Mangoidiots | Show the **Mangoidiots rating**, the **review summary** and the **full review** inside the app, through the WordPress.com public API (see 6.5) |
| 8 | Onboarding | 60-second setup **tailored to the user's location and chosen languages** (see 6.6) |
| 9 | TV | Episode tracking (see 6.8) |
| 10 | Family filter | Certification filter by audience, with **"Show all ratings"** when the user asks (see 6.7) |
| 11 | Domain | **https://watch.mangoidiots.com** (see 6.9) |
| 12 | License | **MIT.** No dependency needs AGPL (see 6.11) |
| 13 | Future | YouTube watchlist sync and support (see 6.12) |

### 6.2 Logo: Cine-specs (final draft)

The mark is the Mangoidiots mango in red/cyan 3D cinema glasses. It's redrawn for polish:
- An **asymmetric mango body** with a soft lower-right shade crescent and a top-left highlight, so it has depth without a gradient
- Two **leaves**: the main leaf has a midrib, plus a smaller second leaf. An **olive S-curve stem** (`#5A6B2E`) stays visible in dark mode, where the earlier navy stem disappeared
- **Rounded-rectangle 3D glasses** with navy frames, a curved bridge, temples, and a diagonal shine on each lens. The lenses are coral red `#EF5350` and cyan `#26C6DA`
- A symmetrical **handlebar moustache**, the Mangoidiots signature
- Brand palette: mango `#FED201`, shade `#F2B705`, leaf `#8CC63F`, navy `#27323F`, cream `#FFF8E1`

| File | Use |
|---|---|
| `moviemango-logo.svg` / `-512.png` / `-192.png` | Main mark, transparent background |
| `moviemango-icon-maskable.svg` / `-512.png` / `-192.png` | PWA icon on cream, kept inside the maskable safe zone |
| `apple-touch-icon-180.png` | iOS home screen |
| `favicon.svg` / `favicon-32.png` / `favicon-16.png` | Simplified: no shine, highlight or leaf rib, so it stays crisp at small sizes |
| `preview.png` | Contact sheet in light and dark, plus the icon and favicon sizes |
| `logo.py` | Regenerates everything (`pip install cairosvg`) |

### 6.3 AI engine (final)

**Correction:** you were right. **The Prompt API is in stable Chrome for ordinary websites as of Chrome 148**, and no origin trial is needed. Only the extra sampling-parameters feature is in a trial. Chrome's official requirements for Gemini Nano are:
- Windows 10/11, macOS 13+, Linux, or a Chromebook Plus
- **22 GB free disk space**
- A GPU with more than 4 GB VRAM, *or* 16 GB RAM and 4+ CPU cores

**Chrome on Android and iOS is not supported.** That's where the WebGPU + Qwen tier comes in: it covers phones, Safari, Firefox and lower-spec PCs.

**Engines:**

| Engine | Where it runs | Notes |
|---|---|---|
| **Gemini Nano** (Chrome Prompt API) | Chrome desktop that meets the requirements | Free, private, works offline after Chrome downloads the model once |
| **Qwen on WebGPU** (WebLLM, weights from Hugging Face `mlc-ai`) | Any browser with WebGPU: Chrome/Edge desktop, Chrome Android, Safari 26 | Default **Qwen3-1.7B** (q4); **Qwen3-0.6B** on low-memory or mobile devices. **Ask before downloading** (show the size, ~0.5–1.5 GB), then keep it in browser storage so it's a one-time download |
| **Gemini cloud** (Google AI Studio key) | Anywhere | Free tier. The user pastes a key. Fastest and smartest; prompts leave the device |
| **Basic (no AI)** | Anywhere | **Used only when the user chooses it in Settings** |

**Settings → AI engine:** `Auto (recommended)` · `Gemini Nano (on-device)` · `Qwen (on-device)` · `Gemini (cloud, my key)` · `Basic (no AI)`

**Auto** tries Nano, then Qwen (asking before the download), then Gemini cloud if a key is saved. If none of them is available, it shows: *"AI isn't available on this device yet."* with three buttons: **[Add Google AI Studio key]** · **[Try on-device Qwen]** · **[Use Basic mode]**. The app never drops to Basic silently. A chip on Home shows the active engine and lets the user switch between the engines this device supports.

**What AI adds (the core value):**
1. **Re-rank + "why this, now"** for the TMDB candidates (grounded: only candidate IDs are accepted, as in §2.4).
2. **Free-text intent:** for example, *"something light, under 90 minutes, Tamil, not a romance"* is parsed into filters and mood.
3. **Taste portrait:** a short, editable paragraph like "You love slow-burn Malayalam thrillers and 90s Tamil comedies…". The user can correct it, and it steers future picks.
4. **Context blend:** time of day, weekday or weekend, the "In the news" tone (opt-in), plus your inputs.
5. **Refine in conversation:** "lighter", "shorter", "more like #2", "something I'd never pick".
6. **Mangoidiots-aware**, optional: give a boost to titles Mangoidiots rated Ripe or Delicious, and use review text as extra evidence about a title.

### 6.4 Analytics

- GA4 loads from `VITE_GA_ID`. It's **left out of the build when the variable is empty**, so forks get no analytics by default. The README explains how to remove or replace it.
- It sends only **page views and feature events**, never titles, lists, moods, ratings, review reads or keys.
- The About and Privacy pages say this plainly. Settings has an **"Anonymous usage stats"** toggle (on by default). This keeps the "Private" promise honest and is sensible under India's DPDP Act.

### 6.5 Mangoidiots: ratings and reviews in the app

I checked the WordPress.com public API, and it works from the browser:
- The API returns `Access-Control-Allow-Origin` for `https://watch.mangoidiots.com`.
- The Mangoidiots site is **WordPress.com site ID `974561`**. `mangoidiots.com` redirects to `venkatarangan.com`, so query by ID, not by domain.
- Base URL: `https://public-api.wordpress.com/wp/v2/sites/974561/`
- Categories: **Movies `26`** (~1,400 posts), **Television `232`** (~95)
- **Rating tags:** **Rotten `1523`** · **Raw `1524`** · **Ripe `1525`** · **Delicious `1527`**

**Flow:**
1. **Find the review.** On a title page, call `posts?search=<title>&categories=26,232&_fields=id,title,link,date,excerpt,tags`.
2. **Match it.** Review titles look like `Title (Year), tagline`, for example *"Yezhu Kadal Yezhu Malai (2026), a train toilet rat"*. Normalise both titles (case, accents, punctuation, transliteration variants), compare, and confirm with the year. Cache the TMDB-ID → post-ID mapping, including "no review found", for 7 days.
3. **Rating badge.** Map the post's tags to Rotten, Raw, Ripe or Delicious, and show the mango badge next to the TMDB score.
4. **Summary.** Show the post `excerpt`. An optional "AI summary" turns the full review into 3 lines using the active engine.
5. **Full review in the app.** Fetch `posts/<id>?_fields=title,content,link,date` and render `content.rendered` in a reader view, sanitised with **DOMPurify**, with images lazy-loaded. Include a byline and an **"Open on Mangoidiots"** link.
6. **Browse.** Add a "Mangoidiots reviews" shelf, filterable by rating, for example *"All Delicious Tamil films on my services"*.

Rate limits: about one search per title page view, all cached. That's well within what the public API allows.

### 6.6 60-second onboarding, tailored

1. **Where and what language.** Detect without asking for permission: the timezone from `Intl` (`Asia/Kolkata` → India) and `navigator.languages`. Show what was detected:
   - **Region:** India (other countries marked "coming soon")
   - **Languages:** English, Tamil and Hindi pre-ticked, plus anything detected from the browser (for example, `ml-IN` adds Malayalam)
   - **Services:** Netflix, Prime Video and JioHotstar pre-ticked; the other top-10 services can be added with one tap
2. **"Tap 10 you love."** A grid of ~36 posters from TMDB `discover`, using `watch_region=IN`, the chosen languages (spread proportionally) and streamable on the chosen services. It mixes movies and TV, decades and genres. Swiping reveals more. An optional "not for me" long-press counts as negative evidence.
3. **AI engine.** Auto-detect, with a one-line explanation and a choice.
4. **Optional: connect Google Drive** for backup.
5. **First "Tonight" picks**, right away.

### 6.7 Audience and certification filter

| "Watching with" | Default certification limit (India / CBFC, as TMDB reports it) |
|---|---|
| Kids | U |
| Family | U, UA (including UA 7+ / 13+ where TMDB has them) |
| Partner / Solo | All |

- A **"Show all ratings"** toggle lifts the limit for the session, or permanently from Settings.
- Titles with no certification data are shown with an "unrated" note, and are hidden in Kids mode.

### 6.8 TV episode tracking

- For each show: season and episode checkboxes, "mark season watched", and a **Next up** chip.
- A **Continue watching** row on Home. "Continue a series" is one of the "Tonight" options.
- New-episode badges use air dates from TMDB and TVmaze, checked when the app opens and throttled.
- Watched episodes are synced through Drive along with everything else.

### 6.9 watch.mangoidiots.com setup

- **DNS (Cloudflare):** add a `CNAME watch → <github-user>.github.io` record set to **DNS only** (grey cloud), so GitHub can issue the HTTPS certificate. Make sure the existing `mangoidiots.com → venkatarangan.com` redirect rule doesn't catch `watch.` as well.
- **GitHub Pages:** a `CNAME` file containing `watch.mangoidiots.com`, plus **Enforce HTTPS**.
- **Google OAuth (Drive):**
  - Add `https://watch.mangoidiots.com` as an authorised JavaScript origin.
  - This is a **public** app, so the consent screen must be **published to production**. Testing mode only allows 100 hand-added users.
  - Verify `mangoidiots.com` in Google Search Console. `drive.appdata` is a non-sensitive scope, so only brand verification should be needed.
  - Serve static `/privacy.html` and `/about.html` pages; the verification form needs plain URLs.
- **TMDB key:** for a public site, **ship a project TMDB key** (registered for watch.mangoidiots.com) so new users get through the 60-second setup with no key step. Users can still override it with their own key in Settings. Gemini stays bring-your-own-key.

### 6.10 Docs and About: attribution and "Private, Free, Open"

As in §4.9 and §4.10, with these changes:
- **The Mangoidiots credit** is added: *"Reviews and mango ratings by Mangoidiots (mangoidiots.com), © Venkatarangan Thirumalai."*
- **The license line** now reads MIT.
- **Model credits:** Gemini Nano (Google), Qwen (Alibaba Qwen team, Apache-2.0, via MLC/WebLLM and Hugging Face), Gemini API (Google).
- **The privacy text** now covers the opt-out analytics toggle.
- **"Why I built this":** still a placeholder.

### 6.11 License: MIT

None of the planned dependencies need AGPL:

| Dependency | License |
|---|---|
| React, MUI, TanStack Query, zod, html-to-image, react-i18next, Workbox / vite-plugin-pwa, Vite | MIT |
| Dexie | Apache-2.0 |
| WebLLM | Apache-2.0 |
| @google/genai | Apache-2.0 |
| DOMPurify | MPL-2.0 / Apache-2.0 |

Qwen3 weights are Apache-2.0 and are downloaded at runtime, not bundled. **So the repo license is MIT.**

### 6.12 Future: YouTube

- Add YouTube as a provider. TMDB already lists "YouTube" (free) for some Indian titles.
- **"Play on YouTube"** deep links, and full movies that are free on official channels.
- **Sync:** the YouTube Data API **doesn't expose Watch Later or watch history** (they've been blocked since 2016). Sync will therefore work with **the user's own playlists and liked videos**, through the `youtube.readonly` scope. That scope is sensitive, so it needs Google verification, which is a reason to keep it for v2+.

### 6.13 Updated roadmap

| Phase | Scope |
|---|---|
| **v0.1** | Repo (MIT), CI/CD to watch.mangoidiots.com, app shell + Cine-specs branding + dark mode, TMDB search and title pages, India "where to watch", lists (3 + 50), attribution, About and Privacy, GA slot |
| **v0.2** | Tailored 60-second onboarding, Settings, share/export, JSON backup |
| **v0.3** | **AI engines** (Nano → Qwen WebGPU → Gemini key; Basic as a user option) + "Tonight" with re-rank, "why", free-text intent and taste portrait |
| **v0.4** | **Mangoidiots** rating, summary, in-app review reader and review shelf; certification filter |
| **v0.5** | Google Drive sync, TV episode tracking, "now on your services" alerts, image share cards |
| **v1.0** | Conversational refine, news and context blend, polish, accessibility, performance |
| **v2+** | YouTube provider and playlist sync, more regions, Tamil and Hindi UI |

### 6.14 Next step

Scaffold the **MovieMango** repo with v0.1. Needed from you:
1. Your **GitHub username or org**, and whether I should create the repo with `gh`.
2. *(Later)* the GA measurement ID, the TMDB key for the public site, and the "Why I built this" text.

### Sources (round 3)

- [Chrome Prompt API docs: status and hardware requirements](https://developer.chrome.com/docs/ai/prompt-api)
- [Prompt API sampling-parameters origin trial](https://developer.chrome.com/blog/prompt-multimodal-origin-trial)
- WordPress.com REST API (checked live): `https://public-api.wordpress.com/wp/v2/sites/974561/`

---

## 7. Fourth-round prompt (verbatim)

> go ahead with the development and local repo. let us ask the users for their tmdb key but give a link to get one, and give instructions to follow. i will give the github username, etc once I have tested the app locally.

---

## 8. Response: first build (v0.1.0)

### 8.1 Decisions this round

- **TMDB key: bring your own.** Onboarding and Settings show a 4-step guide with links (sign up → Settings → API → form values → paste the token). The key is verified against TMDB before it's saved. Both the v4 Read Access Token and the v3 API Key work.
- **Local git repo** on `main`. GitHub username, remote, GA ID and the "Why I built this" text come later.

### 8.2 What's built

| Area | Status |
|---|---|
| App shell | Vite 8 + React 19 + TypeScript + MUI 9, hash routing, PWA (installable, offline lists), light/dark theme in the Cine-specs palette, self-hosted fonts, lazy-loaded pages |
| Onboarding | 5 steps: welcome → TMDB key → region/languages/services (detected from time zone + browser, defaults en/ta/hi and Netflix/Prime/JioHotstar) → tap 10 you love (tailored by language and services) → AI engine |
| Tonight | Time, feeling, want, discovery, audience, type, and free text (needs AI); TMDB candidates → scoring → checks (services, runtime, certification) → AI re-rank with reasons; Later / Not tonight / Never feedback |
| AI engines | Gemini Nano (Prompt API) → Qwen3 on WebGPU (WebLLM, Hugging Face) → Gemini (AI Studio key, REST) → Basic (only when chosen). Auto choice plus manual switch; downloads only on request; JSON-schema output validated with zod |
| Title page | Details, India where-to-watch with Play buttons, mango rating, Mangoidiots rating + excerpt + AI summary + full in-app review reader, Wikipedia summary, cast, trailer, more like this, share |
| Library | Favourites, Watchlist, Watched, up to 50 custom lists (create, rename, delete), taste portrait (AI-written, editable), export of each list or everything |
| Reviews | Mangoidiots shelf filtered by rating, with paging and an in-app reader |
| Share/export | Share sheet with an attached `.txt` on phones; download / copy elsewhere; TMDB + JustWatch credits in every export |
| Settings | Services, languages, AI engine + Gemini model + Qwen model, personalisation toggles, TMDB key, JSON backup/restore, cache clear, erase all, analytics opt-out |
| Attribution | TMDB (logo + required notice), JustWatch, Mangoidiots, Wikipedia/Wikidata, AI models: on the About page, in the footer, on title pages, in exports and in the README |
| Analytics | GA4 only when `VITE_GA_ID` is set at build time; page views with IDs stripped plus feature names; consent mode with ads denied; opt-out in Settings |
| Deploy | GitHub Actions → GitHub Pages, `public/CNAME` = watch.mangoidiots.com |
| Tests | 32 unit tests (scoring, profile, providers, Mangoidiots matching, export text, engine choice, AI output handling, lists cap, backup merge, locale, and the full Tonight pipeline against a mocked TMDB) + Playwright smoke tests on phone and desktop viewports, including dark mode |

### 8.3 Not built yet

- Google Drive sync (needs an OAuth client ID). JSON backup/restore covers this for now.
- TV episode tracking, "now on your services" alerts, image share cards, Tamil/Hindi UI.
- Search deep links for SonyLIV, aha, Sun NXT and MX Player open the service's home page.

### 8.4 Verified, and not yet verified

- **Verified:** type check, unit tests, production build, and browser smoke tests with mocked APIs. The live Mangoidiots WordPress API was checked with real requests (CORS, search, rating tags).
- **Not verified yet:** live TMDB responses (no key during the build), live Gemini Nano, Qwen and Gemini cloud generation, and real OTT Play links.

---

## 9. Fifth-round prompt (verbatim)

> Prompt the user in first run and get the google drive login. It has to be interactive with the user

---

## 10. Response: Google Drive sign-in and sync

### 10.1 First-run flow (now 6 steps)

Welcome → **Google Drive** → TMDB key → You (languages and services) → Tap 10 you love → AI engine.

The Drive step:
- Explains what's stored and where (one file in a hidden app folder in the user's own Drive; nothing else visible; no MovieMango server).
- Shows a Google-branded **Sign in with Google** button. The Google popup (account chooser, then consent) opens only from that tap.
- On success it shows the connected email and either "first backup saved", or, for a returning user, **"Welcome back! We brought over N titles and M lists"**.
- **Returning users skip ahead**: when Drive brings back a TMDB key and favourites, setup jumps straight to the AI step. With only a key, it skips the key step.
- **Not now** is allowed, but first shows a warning that the lists would live only in this browser.
- Errors (popup blocked, window closed, permission unticked) are explained in plain words, with **Try again**.

### 10.2 Sync behaviour

- Google Identity Services token flow, browser-only. Scopes: `drive.appdata` + `openid email`, all non-sensitive.
- One JSON file, `moviemango-sync.json`, in `appDataFolder`. It holds titles, lists (with tombstones), synced settings (languages, services, keys, Gemini model, toggles, taste portrait) and their timestamps. Per-device choices (AI engine, theme) aren't synced.
- Merge is newest-wins per title, per list and for the settings block. An empty key never overwrites a saved one, so a new device picks up the user's keys.
- Triggers: about 15 s after any change, when the tab is hidden, on app start (if the token is still valid), and **Sync now**.
- Tokens last about 1 hour and are kept for the current tab only. When one expires, the header shows **Reconnect Drive**, which is one tap. A cloud icon shows synced / syncing / error.
- Settings has a **Google Drive backup and sync** panel: connected account, last sync, Sync now, Sign in again, Disconnect (revokes the token).

### 10.3 To test locally

Create a Google OAuth **Web** client (steps in the README: enable the Drive API, consent screen with the three scopes, yourself as a test user, origins `http://localhost:5173` and `https://watch.mangoidiots.com`). Put the client ID in `.env.local` as `VITE_GOOGLE_CLIENT_ID`. Without it, the Drive step tells the user it isn't configured and continues.

### 10.4 Verified

- 3 new unit tests for the merge rules (35 in total).
- Playwright tests with Google sign-in and Drive stubbed: first-run sign-in → first backup → 10 favourites reach Drive after a sync; and a returning user on a new device restores 6 titles, a custom list, the TMDB key, languages, services and the taste portrait, then lands on the AI step.
- Not yet verified against real Google: that needs your OAuth client ID.

---

## 11. Sixth- and seventh-round prompts (verbatim)

> can I test the locally app without google oauth capabilities

> commit everything we did here in this session and write markdowns

---

## 12. Response: local testing and documentation

**Testing without Google OAuth: yes.** Drive sign-in switches on only when `VITE_GOOGLE_CLIENT_ID` is set. Without it:
- First-run step 2 says Drive sync isn't configured and shows **Continue**.
- The header has no sync icon, and Settings says Drive isn't configured (file backup/restore still works).
- Everything else works. A TMDB key is still needed. For AI, use Chrome 148+ (Gemini Nano), a Google AI Studio key, WebGPU (Qwen), or Basic mode.

Full guide: `docs/testing-locally.md`.

**Docs written this round:**

| File | Contents |
|---|---|
| `docs/testing-locally.md` | Running without Google sign-in, getting a TMDB key, AI options, tips, enabling Google sign-in later, automated tests |
| `docs/architecture.md` | System overview, source layout, data model, Tonight pipeline, AI engine choice, Drive sync, caching and rate limits, privacy-relevant choices |
| `CHANGELOG.md` | 0.1.0 and the unreleased Drive sign-in work |
| `docs/original-prompt.txt` | The session's original prompt (was `input.txt`) |
| `README.md` | Links to the docs above |

**Housekeeping:** `tsconfig.tsbuildinfo` was removed from git and is now ignored.

---

## 13. Eighth-round prompt (verbatim)

> overall write the readme, docs and app main screen and about - keep them short and to point, no need to be unnecessarily verbose, especially on the technical side, as devs are smart and likely to use ai agents to understand the code and the app, for end-user give explanations. publish to github, setup the github pages at watch.mangoidiots.com, give me instructions for dns entry with cloudflare I will do it manually. the reason for me to use this app is (rephrase and reword to sound nice, write it short and convey the spirit and point of what I am trying here without being too long and boring) "I am a movie fan, like to watch world movies apart from Indian and Hollywood movies, keeping track of movies tv shows that are good, that I would like to watch, discovering new ones based on my likes, and not having the data locked with OTT Services, big tech or pay ridiculous subscription just for a cloud database storage has been something I have been wanting to avoid and I was planning to write an app myself for years, but never found the time. i have saved my movie watched list, watch list in google, imdb, youtube, justwatch, plex and had to manually keep exporting and importing, managing it across services and finding what I want when I want has always been a problem. thanks to claude ai, now I could write an app that solves my problem for me, without spending much and keep owning data I generate with me, so that in future I can use my AI assistant to operate on it".

---

## 14. Response: concise docs, "Why I built this", publishing

- **"Why I built this"** (README and About): a short rewrite of the author's story covering world cinema, lists scattered across Google, IMDb, YouTube, JustWatch and Plex, no lock-in or cloud subscription, built at last with Claude, and data owned and ready for a personal AI assistant.
- **Shortened:** README (end-user first, a short developer section), About page, Tonight page wording, `docs/testing-locally.md`, `docs/architecture.md` and the changelog.
- **Published:** `github.com/venkatarangan/MovieMango` (public), GitHub Pages deployed from Actions with the custom domain `watch.mangoidiots.com`.
- **Cloudflare DNS (done manually by the owner):** a `CNAME` record `watch` → `venkatarangan.github.io`, **DNS only** (grey cloud). Then turn on **Enforce HTTPS** in GitHub Pages once the certificate is issued.

---

## 15. Ninth-round prompts (verbatim)

> dns entry is done. have you included for enduser while using the app instructions on how to get tmdb api key and google cloud ai studio api key in a simple way, make it clear to them there are no costs for normal usage and give them link to the respective sites for more details to convince them.

> can you dns and basics in infra are in order. commit and write markdownds for future sessions

---

## 16. Response: "it's free" notes, infra check, session notes

- **Key instructions in the app:** both the TMDB and the Google AI Studio steps were already there. Each now also has a green **"💸 Free. No cost for normal use."** note with links to the provider's own pages:
  - **TMDB:** free for personal, non-commercial use, no card or payment details asked. Links: TMDB API terms, TMDB API FAQ.
  - **Gemini:** a free tier with no card and no billing account, so the user can't be charged; past the daily limit, requests pause until the next day; no Google Cloud setup needed. Links: Gemini API pricing (free tier), free-tier limits.
- **Infra check:** the CNAME resolves straight to GitHub (DNS only, as intended); the site, `privacy.html`, manifest, service worker and logos are all served; github.io redirects to the custom domain. The HTTPS certificate was still being issued; Enforce HTTPS is switched on once it's ready.
- **For future sessions:** `CLAUDE.md` (context, commands, rules, gotchas, open items) and `docs/operations.md` (hosting, DNS, variables, routine tasks).

---

## 17. Tenth-round prompt (verbatim)

> can you check now and enable https. and then update markdown and claude.md

---

## 18. Response: HTTPS enabled

- The certificate was still pending, so the custom domain was removed and re-added in Pages. GitHub issued a Let's Encrypt certificate for `watch.mangoidiots.com` within a minute (valid to 2027-01-01, renews automatically).
- **Enforce HTTPS** is on. `https://watch.mangoidiots.com` returns 200, `http://` redirects to `https://`, and `venkatarangan.github.io/MovieMango` redirects to the custom domain.
- Updated `docs/operations.md` (HTTPS status and the fix for a stuck certificate) and `CLAUDE.md` (infra complete, social features out of scope).

---

## 19. Eleventh-round prompt (verbatim) and response

> for a future version remember these improvements, when I ask you for them and instruct you to do them. 1. allow bulk import and export of titles as a markdown from any source manually by user, give a sample in that page for users to prepare a markdown or helping users to use ai to get it from 3rd party sources - this works for each list or entire lists. 2. add support for mcp interface for any ai agent running locally in this machine to the app running locally in this machine's browser, only available for pc and mac; 3. allow feature to add custom movies or tv shows, i should be able to add the basic titles: title name in english, in unicode, description, director, actors, external url for more information - this is to facilitate adding titles not in tmdb, and should support both movies and tv shows. 4. give me daily recommendations or weekend recommendations by notifications in the app.

Recorded as a backlog, not built. It's in the **Backlog** section of `CLAUDE.md` and in Claude's project memory, to be done only when the owner asks. Notes to keep in mind:
- MCP needs a small localhost bridge or an extension, because a web page can't host an MCP server.
- Notifications without a backend are limited to in-app reminders and Periodic Background Sync on an installed Chrome PWA. There's no web push.

---

## 20. Twelfth-round prompts (verbatim)

> write a windows batch file to copy the necessary files including docs, readme, local git, and excluding runtimes, frameworks, etc that may have been downloaded and can be obtained again to keep the size small. this is a backup batch file. source is the current folder, target is /mnt/c/dev/aimade/moviemango name as the current one. do a robocopy overwrite, whatever is in target can be deleted and only files here should exist.

> add this batch file to gitignore, but the batch file should be part of its copy/backup

> go ahead and implement google drive sync, keep it configurable. 2. the home screen once setup and all connected, should start with  promimently the search facility, a carousel of movies and tv shows in each carousel randomly pickedup and a combination of latest added watchlist, carousel of watched titles and on top a feature like "I am feeling lucky" to make a few suggestions with link to tonight full page.  3. the search should be easily accessible by a get parameter (is this doable when the app runs locally?) 4. let me know which from the pending list you want to implement now. any questions on the above ask me.

Answers to Claude's questions (options chosen): Drive "configurable" = sync settings in the app; Home replaces the Search tab; "Feeling lucky" instant with no AI, carousels from the user's services; build Markdown import/export, the "now streaming" row, custom titles and TV episode tracking. Plus, verbatim:

> overall launch an agent to ensure the app reduces the number of calls to tmdb to respect their usage restrictions, cache the data that was called during the session and even writes locally the last movies and tv shows called say to a maximum of 100 so that we dont' keep reading from tmdb.

---

## 21. Response: Home page, Drive options, episodes, custom titles, Markdown import, TMDB caching

- **Backup:** `backup.bat` (git-ignored, but copied by itself) wipes the backup copy (`<project>`) and runs `robocopy /MIR`, skipping `node_modules`, `dist`, test output and caches.
- **Drive sync** was already built (§10). It stays dormant until the owner creates the OAuth client (`GOOGLE_CLIENT_ID`). New per-device switches: **Sync automatically** (off = only "Sync now", with an orange cloud while changes wait) and **Include my TMDB and Gemini keys**.
- **Home** (`/`): search with live suggestions → **🎲 Feeling lucky?** (3 instant picks, Shuffle, link to Tonight) → Continue watching → From your watchlist, on your services ("New" for a week when a service adds a title) → Movies for you / Shows for you (random, on your services and languages) → Latest on your watchlist → Recently watched. Nav: Home · Tonight · Library · Reviews · Settings.
- **Search links:** `/?q=dune` and `/#/search?q=dune`, also on localhost. OpenSearch (hash form, so the term stays in the browser) and PWA shortcuts.
- **TV episodes:** a "Your progress" section on show pages; seasons load when opened; "watched up to here"; next episode; offer to mark an ended show watched.
- **Custom titles:** negative `tmdbId`, never sent to TMDB; added from Search or the Library; own page with edit and delete.
- **Markdown:** export per list or all lists; `/import` takes Markdown, plain lists or IMDb/Letterboxd CSV, matches on TMDB, and the user reviews before importing. Includes a prompt for converting other apps' exports with an AI.
- **TMDB calls:** session memory cache; the last 100 titles kept on the device (LRU); streaming info refreshed in the background after 2 days; cached data served when TMDB is down or rate-limits; normalised cache keys. Tonight now looks closer at 20 candidates (was 28), and Home's lucky picks at 12.
- Built by three parallel agents (caching, episodes, custom titles + Markdown) plus the main session; merged on `main`. Tests: 96 unit and 12 Playwright, all passing.

---

## 22. Thirteenth-round prompt (verbatim) and response

> once things are done, checked, update the docs, app texts, about and then please commit them all. write the claude.md and markdowns.

- **Version 0.2.0** (`package.json`, `src/lib/appInfo.ts`, `CHANGELOG.md`).
- **About:** a short "What else it does" list (Home, lists and TV progress, your own titles, import/export, sync); the Open card mentions Markdown export.
- **Privacy** (in-app and `privacy.html`): TMDB also gets episode lists and imported titles; recently viewed titles are kept in the browser; keys can be kept out of Drive.
- **Docs:** README features, `docs/architecture.md` (code map, routes, Home, search links, sync options, caching, custom titles, Markdown, episodes), `docs/testing-locally.md` (search links locally), `CLAUDE.md` (built items, backlog status, gotchas: tests on `/mnt/c`, negative ids, shared cached objects).
- **Checked:** typecheck, production build, 96 unit tests and 12 Playwright tests (phone and desktop), screenshots reviewed.


---

## 23. Fourteenth-round prompts (verbatim) and response

> supporting google drive by users in this app, will it incur any cost to me if the user base increases?

> give me the actual steps in console.cloud.google.com on how to do these, their ui is too complex for me to follow.

> add VITE_GOOGLE_CLIENT_ID=… to .env.local. I have also published the app

> yes update claude.md. do a new build to reflect it and push.

- **Cost:** none. The Drive API is free, data sits in each user's own `appDataFolder`, calls go browser → Google. `drive.appdata` is non-sensitive, so no paid security assessment. Scale limits are quotas (errors, not bills) and the unverified-app screen until brand verification.
- **Setup done by the owner:** Drive API enabled; Google Auth Platform (External, published); scopes `drive.appdata`, `openid`, `userinfo.email`; Web client with origins `https://watch.mangoidiots.com`, `http://localhost:5173`, `http://localhost:4173`. Client ID in the Actions variable `GOOGLE_CLIENT_ID` and `.env.local`.
- **Next:** Branding (homepage, `privacy.html`, `mangoidiots.com` domain) and Verification Center, to remove the unverified-app screen.
- Pushed to redeploy so the live build includes the client ID.

---

## 24. Fifteenth-round prompts (verbatim) and response

> go through the improvements I want and suggest how to do or get clarifications from me, do them carefully. @todo-from-user.txt

`todo-from-user.txt`:

> few enhancements
>
> 1. In the home page and other listing pages, below the thumbnail and movie title & info, or over the thumbnail, I should have a quick option to Add or dislike; dislike automatically adds to the movie to the never list, Add asks whether it should go to watchlist, watchlist or favourite.
>
> 2. In tonight page and also in #1, where does the movies and tv shows added to never goes, can it be a list listed in library?
>
> 3. In the movie page like: https://watch.mangoidiots.com/#/title/movie/101 in the genre buttons on top next to TMDB Rating button, the genre buttons should take me to a listing page where it lists all the movies in the genre, the first hundred on latest. There should be a way for me to type a word or a year or other parameters to filter and see a different hundred.
>
> 4. In the lists how do users sort tv shows and movies, today all are jumpled. what do you propose
>
> 5. In the movie or tv show listing page, the lead actors and directors name should be hyperlink and clicking should a listing page of the movies/tv shows they acted or directed.
>
> 6. In the footer " Reviews by Mangoidiots", the mangoidiots should be an hyperlink to mangoidiots.com website. Also add next to "🔒 Private · 💸 Free · 🔓 Open ", a new label "Local AI by default"
>
> 7. In the homepage carousels for movies for you, shows for you, where is the navigation to scroll through them? I don't find it now.
>
> 8. In all the lists including favourites, watchlist, watched I should be able to sort them in many parameter axis or filter them on various way. what do you suggest.
>
> 9. How do I get recommendation for movies not in the languages I have selected, today with Netflix and subtitles many users would love to watch a movie in any language, how to bring serependitious suggestion or discovery? Your thoughts.
>
> 10. Most importantly today we have too many options to ask from the user, like, dislike, favourite, watched, watchlist, moviemango rating: rotten, raw, ripe, delicious. it is overwhelming, how do you propose we consolidate and then reimplement the pages and the whole app.

> will users understand the ratings or shall we go with universal ratings: thumbs-up, thumbs-down and favourites (this is used for recommendations by AI)?

Owner's choices: 👎 👍 ❤️ with ❤️ as favourite; corner buttons always on; World picks, Tonight "Any language", language of the week; genre pages show everything with filters to narrow.

- **#10 Ratings (v0.3.0):** one status (Watchlist / Watched; TV "watching" from episodes) plus one rating: 👎 Not for me · 👍 Liked it · ❤️ Loved it. 👍/❤️ mark watched; 👎 merges "Never" and "Rotten" and hides the title. Favourites list removed (❤️ instead). Mango ratings stay for Mangoidiots reviews only. Old data converts on open, on sync and on restore (Delicious/Favourite → ❤️, Ripe → 👍, Rotten/never → 👎, Raw → watched). Markdown keeps reading the old words.
- **#1** ＋ and 👎 on every poster's corner; ＋ opens Watchlist / Watched / 👍 / ❤️; every change has Undo. **#2** Library tab 👎 Not for me (and ❤️ Loved); Tonight's "Never" is now "Not for me".
- **#3** `/browse/:type`: newest released 100, Next/Previous 100, filter box that reads theme words (TMDB keywords), years/decades and languages, plus genre, sort, language, "On my services", "My languages".
- **#4/#8** every list: Films/Shows chips with counts, 8 sorts, filters (genre, language, rating, decade), find box; remembered per list.
- **#5** `/person/:id` from director/creator and cast names: Acting and Directing tabs, newest first, Films/Shows chips.
- **#6** footer link and "🧠 Local AI by default" (also an About card). **#7** ‹ › arrows on rows for mouse users.
- **#9** 🌏 World picks row, weekly language row, Tonight "Any language (subtitles OK)" (adds acclaimed titles from other languages to the pool).
- **Checked:** typecheck, production build, 105 unit tests, 14 Playwright tests (phone and desktop, incl. new `e2e/discover.spec.ts`), screenshots reviewed.

---

## 25. Sixteenth-round prompt (verbatim) and response

> okay, dont worry about existing users as there are none. so no need to convert any data, you can remove those codes and go with clean format for the new features and data structures. also launch an agent to clean up the documentation to show only the new features and labels, how it works, no need to have any reside of the older names, it will confuse users. and lets us ensure we dont hit any google drive throttle limits for enduser, even if the data is synced only on change, we can bundle changes together and sync every 2 minutes or so, not on every change (do the recommended way to handle this).

- **No conversion:** removed `upgradeItem`, the Dexie v3 upgrade (schema stays v2), and the conversion in sync merge and backup restore. User ratings are only `dislike | like | love`; Markdown no longer reads mango words for ratings (stars, scores and 👎 👍 ❤️ words still work). Mango ratings remain for Mangoidiots reviews only. Leftover copy fixed ("Rewatch one I loved", Tonight tip).
- **Docs:** a subagent rewrote README, CHANGELOG, `docs/architecture.md`, `docs/operations.md` and CLAUDE.md in current terms only. `docs/original-prompt.txt` and this log stay verbatim.
- **Drive sync, batched** (`src/sync/sync.ts`, `src/sync/drive.ts`): the first unsynced change starts a 2-minute window and the whole batch goes up in one sync (later changes don't push it back); pending changes flush when the tab is hidden or closed (small uploads use `keepalive`); returning after 2+ minutes pulls other devices' changes. A sync is at most 3 calls (metadata, download only if the file changed since our last sync, upload only if needed), one at a time. 429, rate-limit 403s and 5xx are retried with exponential backoff and jitter (honouring `Retry-After`), up to 5 tries; a failed batch retries in the next window.
- **Checked:** typecheck, 107 unit tests (new `tests/drive.test.ts`), 16 Playwright tests (new `e2e/sync.spec.ts` checks one upload per window, no re-download, flush on hide).

---

## 26. Seventeenth-round prompts (verbatim) and response

> include the version in footer for easy glance

> anyway to show the version number on mobile, what is your suggestion? what happens to the footer on mobile?

> yes, do both. test and then committ, publish

- Desktop footer ends with `v0.3.0`, linked to `CHANGELOG.md` on GitHub.
- Phones had no footer (the fixed tab bar replaces it). Now a short footer ends each page's content: the four pillars, then About · Privacy · Mangoidiots · version. Settings also ends with "MovieMango v0.3.0 · What's new".
- Checked: typecheck, build, 107 unit tests, 16 Playwright tests, phone screenshots.

> right in the welcomescreen, pre setup, version and smaller footer has to be visible.

- Welcome (all steps, all screen sizes) ends with the small footer (pillars, About · Privacy · Mangoidiots · version), shared as `SmallFooter` in `Layout.tsx`. The Welcome hero also lists the fourth pillar, 🧠 Local AI.

---

## 27. Eighteenth-round prompt (verbatim) and response

> 1) Add temp folder to gitignore and also to backup.bat
> 2) See the two screenshots in temp folder. #1 shows the https://watch.mangoidiots.com/#/reviews listing page, you will see the blog cover image cropped, they are in 1550 pixels wide, so try to create a square frame and in that show the blog cover image in the centre to avoid it or any other better fix. 2) in the #2 image you will see the full blog review, the blog cover image is missing, show it on top for adding a character. 3) when they see a review, at the bottom you have "Find movie" instead say "Add to watchlist movie"

- `temp/` is git-ignored and skipped by `backup.bat`.
- Covers: a square frame would leave big empty bands around a 1550×600 image, so `ReviewCover` uses a 1550:600 frame (whole image, no crop); other shapes are centred over a blurred copy of themselves. Used on review cards and at the top of the full review.
- "Find …" became "Add “Title” to watchlist" (cards and the bottom of the full review; hidden on title pages, which have their own button). It matches the headline's title and year on TMDB (`src/lib/reviewMatch.ts`), adds with Undo, then shows "On your watchlist · Open"; with no sure match it opens Search to pick.
- Checked: typecheck, build, 107 unit tests, 16 Playwright tests (reviews checks added), screenshots.

---

## 28. Nineteenth-round prompt (verbatim) and response

> why are you not incrementing the version number automatically. hence forth, keep incrementing

- My miss: three deploys after 0.3.0 kept the same number (and the lockfile was still at 0.2.0). Now 0.3.1, with a CHANGELOG entry for those changes.
- The version has one source: `package.json`, read at build time (`vite.config.ts` `define` → `APP_VERSION`). The deploy also stamps the commit id (`VITE_BUILD_SHA`), shown in Settings ("build 1a2b3c4") and the footer tooltip, so every deploy is identifiable.
- Rule (CLAUDE.md and assistant memory): every push to `main` bumps the version (patch for fixes, minor for features) with a dated CHANGELOG entry. `tests/appInfo.test.ts` fails if the app version, `package.json`, the lockfile and the top CHANGELOG entry disagree.

> in the homepage, in  Feeling lucky, or movie suggestions once I add it to a list either watched or watchlist, you can remove this item and show a new one on its place.

- Home suggestion rows (Movies/Shows for you, World picks, this week's language) and Feeling lucky keep their slots: when a shown title is saved, watched, 👍/❤️ or 👎, the next candidate takes that exact slot and the rest don't move; Undo puts the original back (`src/lib/slots.ts`, `useSlots` in `Home.tsx`). The rows also skip titles already on the watchlist. Feeling lucky picks got inline ＋ and 👎 (`QuickActions inline`); picks that were already on the watchlist (the nudge) stay until acted on.
- Part of 0.3.1 (not yet published when asked). Checked: typecheck, build, 110 unit tests (`tests/slots.test.ts`), 16 Playwright tests (row size kept, saved title replaced, lucky pick replaced).

---

## 29. Twentieth-round prompt (verbatim) and response

> in the https://watch.mangoidiots.com/#/tonight list how to say add watchlist (this should do not tonight), wathched, liked it, loved it lists. once i add they can go away from there. there should also be an option not for me. 2) Once a tonight list is shown it can be cached, so that I go to another page and come here, currently the page is empty, it can show the last result with last selections - once I change and press find my picks, they can be changed. any questions?

- No questions; one call made: "Later" and "Not tonight" are folded into **Watchlist** (adds to the watchlist and skips it for a day in Tonight).
- Each pick ends with an action bar: Watchlist · Watched · Liked it · Loved it · Not for me. Acting takes the pick off the list; the toast's Undo restores the item (incl. `notTonightUntil`, now part of `restoreItem`) and the pick. When every pick is sorted: "You've sorted every pick".
- Tonight keeps the last run in `sessionStorage` (`mm.tonight.last`: picks, hidden picks, time) and all selections incl. the typed request (`mm.tonight`), so leaving and coming back shows them until "Find new picks". The header shows when the picks were made. Tab-only, like before.
- 0.3.2. Checked: typecheck, build, 110 unit tests, 16 Playwright tests (smoke covers an action removing a pick and the picks surviving navigation), screenshots.

---

## 30. Twenty-first-round prompt (verbatim) and response

> in https://watch.mangoidiots.com/#/tonight as I add items to the list and it gets removed, show a new one, may be initially keep a larger buffer list to keep showing. and the tonight suggestions can be a longer list say 10 to 20 items - can the local model handle this?

- Tonight now keeps up to 20 picks: 10 shown, the rest in reserve; sorting a pick slides the next one in. The AI ranks and explains 10 from 20 candidates; the reserve is ranked by score with plain reasons.
- Local model answer: 10 reasons fit (about 500 output tokens, 20 input lines about 2k tokens, inside Nano's ~6k window and Qwen's ~4k). 20 reasons would not (output over the 900-token cap, slow on 0.6B/1.7B, and weaker picks), hence the split. Details in `docs/architecture.md`.
- 0.3.3. Tonight looks at titles in waves (see next round).

---

## 31. Twenty-second-round prompt (verbatim) and response

> do a thorough check of the tonight page to ensure unnecessary load doesnt go to tmdb and everything is cached, coming back to the page again doesnt show an empty page. also in the homepage feeling lucky implement the same cache and logic as in tonight page, so that we can use the same data pipeline for similar functionality, as the user makes changes in tonight page, the homepage feeling lucky changes too.

- **Audit.** HTTP caching was already sound (memory → IndexedDB → network; discover 12 h, details 30 d, providers 2 d; a repeat run costs 0 calls). Gaps fixed: details were enriched in one big batch (now waves, only more while too few titles pass); the recent-titles store held 100 titles (now 250) so moods evicted each other; Mangoidiots lookups ran for all 24 finalists (now top 16); the last run lived only in `sessionStorage`, and the 0.3.2 restore silently dropped each service's search link (functions don't survive JSON), so it was fixed along the way.
- **Shared state.** `src/reco/tonightState.ts` holds Tonight's choices and run in memory plus IndexedDB (6 h, same services/languages only). Tonight and Home read it; if no run is valid, either page makes a quick one without AI (so Tonight is never empty), and "Find my picks" runs the AI and replaces it.
- **Home.** Feeling lucky shows the first three open picks of that run; sorting a pick on either page makes way for the next one on both; Shuffle moves to the next three. `luckyPicks` removed.
- Checked: typecheck, 120 unit tests (new `tests/tonightState.test.ts`), 16 Playwright tests (sorting on Tonight hides the pick on Home, reload keeps the run, zero TMDB calls after reload).

---

## 32. Twenty-third-round prompts (verbatim) and response

> add drafts folder to gitignore; use the github noreply email id
>
> check whether the files here are in sync with the github live. also use ~/tempu for temporary files, as I am calling you from wsl, the folder is in windows mount and may be slow, so copy only the finished files there.
>
> in the about page I would like to subtly add a promotion to my books. i have kept the proposed text with hyperlinks at drafts folder in a file called books.md. remember it has to be subtle.
>
> change the backup rules, i don't want you to copy the files or do any backup henceforth, remove that rule entirely.
>
> fine, go ahead, commit and publish all the changes to github, verify the changes alone quickly, no need to do extensively tests now. ensure there are no pii in local before publish

- `drafts/` is git-ignored; commits use the GitHub noreply address. Live matched `origin/main` (0.3.2, build b01a6fa) before this release.
- About: a small grey "Books by the author" note with three links under Credits (text from `books.md`).
- The "Backup after every publish" rule is removed from `CLAUDE.md`; no backup step after pushes.
- Released with 0.3.3. PII and secrets scan of everything committed was clean; personal notes and the backup marker stay untracked. Light checks only (typecheck, unit tests).


---

## 33. Twenty-fourth-round prompt (verbatim) and response

> the Books by the author section in about is not like the other headings, make them the same.

- The heading uses the same style as Credits and the other About headings (h5). 0.3.4.


---

## 34. Twenty-fifth-round prompts (verbatim) and response

> in the #/library page listing, give me a way to select a particular streaming service and see the items in the list that are in that streaming list of my choice, also to see only the items that are not in streaming services. give me the plan on the UX you are planning to do for this

> 1. dropdown is fine, 2. yes include on my services, 3. yes show other services as well. 4. remember to cache as much as possible and in my watchlist try to store the services they streamed the first time we checked, give a button next to it, to refresh the saved info only for saved info. give me the overall ux plan for my approval

> 1. add streaming filters to browse. 2. sync streaming info to google drive. 3. already the homepage posters have streaming services logo on top of them, the same can be used for browse and watchlist pages apart from the new feature we are asking for - what do you say - can you sync up and ensure one set of feature is common to ensure save, cache works correctly and not repeated. give me the plan and your questions for approval

> 1. which will be your recommendation without overwhelm TMDB calls and get us throttled as well as user friendly. 2. do you see a downside to always on. 3. yes. 4. okay. 5. I also want a new feature for every item in my watchlist to have two fields for user input - the first will be a URL like a Youtube URL or third-party site URl where the movie or the tv-show may be available legally apart from streaming services we know, the second field is a general text for any notes to be written, upto say 1kb in size. give me your plan.

> 1. ok, go with yoru suggestions. 2. go with your suggestion. 5. go with your suggestions, i like the search the notes as well, do it. yes, allow it on any saved title. yes, add to the markdown. go ahead and implement the changes we discussed carefully, verify them, while I am away.

- One shared streaming feature (`src/db/streaming.ts`, `src/lib/streaming.ts`): a `streaming` table, one queued checker (3 at a time, paced, pause on 429/5xx, never twice), poster logos everywhere (`StreamingBadge`), Home's watchlist row moved onto it.
- Library: Streaming menu (On my services, each service, other services, Not streaming, with counts), remembered per list; ⟳ re-checks saved info and reports changes. Library titles keep their first answer; posters are checked only after 500 ms on screen.
- Browse: Streaming menu (`on=` in the URL) filtered by TMDB itself; one service gives every poster its logo for free.
- Streaming info for library titles syncs to Drive in the existing batch; other rows stay local and expire.
- Your link and notes (1 KB) on any saved title: title page card, "Your link" button, poster mark, notes search, Markdown `link:`/`notes:` lines. Not in text shares.
- Changes from the plan: logos sit bottom-left (top-left crowded the ＋/👎 buttons on phones); an imported "notes" column always becomes your notes, also for custom titles (descriptions use `>` lines), so Markdown round-trips without loss.
- 0.4.0. Tests: 138 unit, 22 e2e (phone and desktop) pass. Not committed or pushed yet.

## 35. Twenty-sixth-round prompts (verbatim) and response

> please ensure the readme.md and other docs are updated; temporary files are cleaned; no pii is pushed; then push it to github. verify. use sonnet and haiku for these tasks

> perfect. anything else pending

> 1. give me instructions for google brand verification. 2. instructions for the ga4 id

> here is the tag for google analytics, set the variable in github: [pasted a Google Tag Manager snippet, container GTM-52FXJ95G]

> here is the measurement id: G-NBWLMTZJ22. add it to github variable. update the privacy, about, readme.md and other docs to reflect google analytics, explain what is being collected and no PII is ever accessed by google or author (reword to sound correct and nice). ask me for clarifications if any. check and push. verify. use sonnet for implementation. haiku for verification.

- 0.4.0 docs and privacy note updated, scanned for personal data, pushed and verified live.
- Gave the steps for Google brand verification and for GA4. Noted the privacy page is linked from the app footer, About and Settings (Settings → Privacy details), not only from About.
- Declined the GTM container id (GTM-...) in favour of the GA4 `G-` measurement id, which is what the app's built-in tag needs.
- `GA_ID` set to the measurement id. Privacy note (`public/privacy.html`, in-app Privacy page), About, Settings help text, README and docs now say plainly that Google Analytics is used and exactly what is and is not sent (0.4.1). GA4 enhanced measurement "Page changes based on browser history events" should be off.

## 36. Twenty-seventh-round prompts (verbatim) and response

> i have verified the branding in google cloud. the google analytics and search console are fixed as well. please check whether they are all in orderr

> i have turned off the enhanced measurement; please do your optional 0.4.2 fix.

- Checked from outside: Search Console TXT record on mangoidiots.com; Google sign-in shows "to continue to MovieMango" with the logo, Privacy Policy → `#/privacy`, Terms → `#/about`; GA4 hits reach G-NBWLMTZJ22 with ads personalisation off.
- Found Google's tag sending its own page view at load with the full URL (query string included). Owner turned off Enhanced measurement; 0.4.2 sets `page_location` in the gtag config to origin + path only (`src/lib/analytics.ts`).


## 37. Twenty-eighth-round prompts (verbatim) and response

> I have screenshots of my session of couple of pages in the app @screenshots/. launch agents to check whether there is any PII information in the screenshot, if so, list them and blur them. launch agents with haiku model to do: also there are movie posters in the screenshots, blurred them little to avoid copyright issues but give a feel. also rename the screenshot files with the version 0.4.2 number so that we know it was a snapshot. then add one screenshot in the readme.md, about, then give links to the other screenshots from the screenshots folder.

> push it

- Six Haiku agents, one per screenshot. Only PII: the Google account email on Settings page 3 (blurred). Posters lightly blurred (radius 5) on Home, Tonight and Reviews. Files renamed `*-0.4.2.png`.
- README shows the home screenshot and links the rest. Pushed as 0.4.3.

## 38. Twenty-ninth-round prompts (verbatim) and response

> check whether OG tags are present, especially to enable the preview when you share the site link in social media like whatsapp. if none is present, create the images for this purpose, show it to me for approval.

> c:\temp folder is fine, I was able to see it ... launch agents to do the following: 1) Option B is fine, see if you can reduce the filesize of it a bit, go live with this, implement all the necessary OG tags so that preview works in WhatsApp, Twitter, Facebook and other places of interest. 2. delete the other temporary files, including the files you copied to claude.ai/artefact. 3. use the git config user.email and remove Email in git history, always in all future projects to github, remember to do this by default. 4. cleanup the minor items you found.

- No OG tags existed. Added Open Graph and Twitter card tags to `index.html` and `public/privacy.html`, plus `public/og-image.png` (1200×630, 256-colour PNG, 42 KB; home-screen option B).
- Git author/committer email in history rewritten to the GitHub noreply address and force-pushed; global `user.email` set to it.
- Neutral e2e fixture text, `tmp/` ignored, temp files and the preview artifact deleted.


## 39. Thirtieth-round prompt (verbatim) and response

> now, i am trying to install this app as a pwa on my mobile devices like iphone, ipad and may be android also. I was able to use the url format webapp://watch.mangoidiots.com to call the app from shortcuts and it launches correctly after I have pinned to my homescreen, remember that this way of calling works in iphone shortcuts, in your overall memory. now I want you to modify the app so that when it is launched, it determines whether it was setup already, if so, was it installed as a pwa (use the appropriate check for iphone, ipad and android), if it is installed as pwa, then automatically reconnect to google drive, no need for the user to explicitly press the button; also if it is installed, then inspect the clipboard, if it contains a text field, then use that text to search for movies or tv shows our regular workflow. a second feature i want is an ability in the setup to skip AI setup or AI setup especially google cloud takes a long time to respond for whatever reason, currently the app is unusable without an ai setup. do the planning for the above as you understood from my ask, I will review the ask and give you approval. you can use opus for the planning as necessary, implementation can be with sonnet

- Plan delivered first (no code); owner approved with these decisions:
  > 1. yes, keep it that way. 2. if that fails, a popup can away when the user explicitly clicks the button, donot interrupt the flow, especially when the user comes here for a quick search; 3. keep them as defaults, and get a confirmation from user to say something like "Search the Clipboard text", 4. auto and make the skip obvious. i checked in iphone, the shortcut, copy to clipboard and launch works from the shortcut end.
- Built as 0.5.0 (not yet pushed): `src/lib/pwa.ts` (installed-app check), `src/lib/clipboard.ts` + `LaunchActions` card ("Search the clipboard text", never auto-searches), `silentReconnect` in `sync.ts` (`prompt: 'none'`, 8 s timeout, chip stays if refused), token kept in localStorage in the installed app, Settings → When the app opens, Welcome "Skip AI for now", 12 s Gemini key-check timeout, one-line Tonight notice. Privacy copy updated in all three places. New unit tests (pwa, clipboard, gemini) and `e2e/launch.spec.ts`.
- Needs a real-device check: whether Google's quiet renewal works without a popup in the iPhone/iPad home-screen app and in Android Chrome (fallback is the Reconnect chip).


## 40. Thirty-first-round prompts (verbatim) and response

> go ahead, make the documentation and about page changes, verify them, then push it.

> the reconnect, skip features are fine. After I press search clipboard it is not triggering the search page correctly, check that workflow

- 0.5.0 pushed with About ("Install it", AI optional), README, architecture docs and privacy copy. Reconnect and Skip AI confirmed fine on the owner's device.
- Clipboard bug hunt: couldn't reproduce the exact failure, but found that the text was not cleaned (a title + link share searched for "Title https://…", "(2024)" and "- IMDb" stayed in, quotes stayed) and a rejected text opened an empty Search page silently. `clipboardQuery` now takes the first meaningful line, strips links, emails, quotes, trailing year and site names, allows a title plus one detail line; `LaunchActions` shows a toast for each failure. New unit and e2e tests (shared snippet, already on Search, not-a-title). Shipped as 0.5.1.


## 41. Thirty-second-round prompt (verbatim) and response

> yes, go ahead

> @templocal/screenshot-error-1.jpeg see this error in iphone

- 0.5.1 pushed. The owner's iPhone screenshot showed the toast "Your phone didn't let MovieMango read the clipboard": iOS rejected `navigator.clipboard.readText()` even after tapping the card's button.
- Fix (0.5.2): on iPhone/iPad (read blocked) the card shows a text box at the top; the user's own Paste fires the `paste` event (no permission needed) and starts the search. Android still shows the found text. Copy updated in Settings, both privacy pages, About, architecture; e2e rewritten to simulate a paste.


## 42. Thirty-third-round prompts (verbatim) and response

> works. all good. cleanup all the temporary and scratch files.

> remove drafts backup.ps1 and any other backup batch files.

> this functionality is no more needed, are there any references to it in claude.md or elsewhere? backup.ps1 mirrored the project to C:\l\dev\aimade\moviemango.

> go ahead and do that. it is fine if it is a version bump.

- Cleaned scratch and build files (repo `dist/`, `tsbuildinfo`, `~/mm-work` outputs, the owner's phone screenshot). Deleted `drafts/` and `backup.ps1`.
- **The local backup script (`backup.bat`, later `backup.ps1`, described in §20–21 and §23 above) is retired and no longer used.** Nothing in CLAUDE.md, docs or README referenced it; its `.gitignore` lines are removed. The old entries above stay as history. The mirror folder `C:\l\dev\aimade\moviemango` was not visible from WSL; delete it by hand if it exists.
- Shipped as 0.5.3 (no app change).


## 43. Thirty-fourth-round prompts (verbatim) and response

> study this project. let me know if everything is in sync. anything pending

> Take up each of these new tasks and after implementation, validate them. launch parallell agents where possible. use sonnet for general tasks and haiku for tool calling, validation and other simpler tasks. 
>
> 1. I open the app in one tab in say Microsoft Edge, press reconnect drive and sync with google drive. now, if I open the same app in a new tab or click on a link anywhere in the app and say open in a new tab, the instance in that tab is asking me to reconnect drive again. is there a way to avoid and let the app be signed in my PC too for a longer time without requiring repeated sign-ins?
>
> 2. In the person pages like https://watch.mangoidiots.com/#/person/1336965, which open when I click on an actor or director or other stakeholders in a movie or show, this page opens up. here I want to have two features: a) a filter like the one we have in #/library with which to filter the streaming options and see the movie this person is associated with streaming in a particular service. b) can I favourite a person, actor or director, and place in a separate list in the library; i don't want to automatically add all their works into watchlist or anything, just that I am interested in these persons; may be when you recommend movies you can use this also as an input. 
>
> 3. When I enter a text in the search box, do you search actors and directors names as well for showing the results?
>
>  4. Let me know the proposed text you want to use in privacy for filling the gap, after my approval modify it. 
>
> 5. I have completed: verifying mangoidiots.com on your GitHub profile; Google brand verification - are they still showing not done, can you check?. 
>
> 6. I have handled the Mirror folder: C:\l\dev\aimade\moviemango, you can forget it.
>
> 7. do the Dependency updates. 

> I want you to do #3, search for people, show the results, show a people row.

> the google cloud page at https://console.cloud.google.com/auth/branding?project=moviemango says "Verification status
>  Your branding has been verified and is being shown to users."

- Sync check: git, CI, live site, docs and tests all matched 0.5.3 (151 unit, 40 e2e). One gap: the privacy "What is counted" list omitted `clipboard_search`, `drive_silent_reconnect`, `lucky_shuffle`, `review_read`, `review_ai_summary`, `my_link_click` and the Tonight `feedback` kind.
- #1: the token sat in `sessionStorage` (per tab) in a browser; now `localStorage` for every context, shared by tabs via the `storage` event, quiet renewal also in browser tabs. Hard limit stays: one hour, no refresh token without a server.
- #2: person-page Streaming filter (checked in batches of 24), favourite people (Dexie v4 `people`, tombstones, Drive sync, JSON backup, Library → People, Tonight/Home input; nothing is added to lists).
- #3: answered that search dropped people (`Search.tsx` filtered them out); built a People row and people in Home suggestions.
- #4: privacy wording proposed to the owner; not applied until approved.
- #5: GitHub domain TXT record found in DNS; Google branding confirmed verified by the owner (CLAUDE.md, operations.md updated). #6: mirror folder dropped.
- #7: all libraries updated (jsdom 31 and vite-plugin-pwa 2 are majors), `npm audit` highs gone.
- Built as 0.6.0 (not yet pushed).


## 44. Thirty-fifth-round prompts (verbatim) and response

> approve. shorten the text you use fill the gap in " D. The old gap". then commit & push.

> in the filter in people page, you added streaming but it didn't show "not streaming" as an option which library page list. also check whether about page is uptodate, if not please do it

- 0.6.0 pushed with the approved privacy wording (item D shortened to one line) and deployed.
- Person page: "Not streaming" added to the Streaming menu (it had been hidden with `showNone={false}`); `validStreamFilter` accepts `none`; the status and empty-state lines read differently for it. Only titles already checked can be counted. New unit and e2e tests.
- About page: added people search, favourite people, where to watch, Reviews, shared Drive sign-in; Install-it bullet reworded.
- Built as 0.6.1 (not yet pushed).


## 45. Thirty-sixth-round prompt (verbatim) and response

> remove the popup that appears on ios to copy and search, as it is redundant, as the search box is already there and this adds no new functionality as in ios the auto copy and search anyway is prevent by ios

- `LaunchActions` no longer shows on iPhone/iPad (new `isIos()` in `src/lib/pwa.ts`: iPhone/iPad/iPod user agents, or `MacIntel` with touch for iPadOS in desktop mode). The 0.5.2 paste box, its toast and its e2e steps are removed; the card is now only the Android "Search the clipboard text" offer, and nothing is shown if a read is refused. The "Offer to search what I copied" Settings toggle is hidden on iOS; About, Privacy (in-app and `privacy.html`), README, `docs/architecture.md` and `CLAUDE.md` updated.
- New unit tests for `isIos`; new e2e (iPhone user agent: no card, clipboard never read, no toggle) and a not-iOS "clipboard refused: no card" test.
- Built as 0.6.2 (not yet pushed).


## 46. Thirty-seventh-round prompt (verbatim) and response

> include a feature that allows sorting of the list shown based on names, year of release, genre and tmdb ratings in all listings pages

- One shared sort (`src/lib/sortTitles.ts`, `SortSelect`, `usePageSort`) instead of a second mechanism: Library tabs and custom lists (existing Sort menu extended: Name A–Z/Z–A, Year newest/oldest, Genre, TMDB rating highest/lowest), Browse and genre pages, person pages (Acting/Directing) and Search results. Names skip The/A/An; missing year, genre or rating always last; sorts work on a copy, from data the lists already hold (no extra TMDB calls; custom titles just sort last). Default order on every page is unchanged until a sort is picked, and the choice is remembered per page in `localStorage` only.
- Browse's old Sort (Newest/Most popular/Top rated, which 100 titles TMDB returns) is renamed "Show first"; the new Sort reorders the loaded page.
- Left out on purpose: Tonight (ranked picks), Import review (file order, still being matched), Home carousels and "More like this", Library People, Reviews.
- Built as 0.7.0 (not yet pushed).


## 47. Thirty-eighth-round prompts (verbatim) and response

> commit as one release. what about the show of tmdb rating and sorting by it

- The TMDB rating was only shown on the title page, so a rating sort reordered posters with no visible reason. `PosterCard` now takes `showRating` and adds "★ 7.4" to the caption while a list is sorted by rating (Library tabs and lists, Browse, person pages, Search); it is hidden for other sorts, and titles with no votes show nothing. New e2e checks for Library and Browse.
- 0.6.2 (iPhone/iPad clipboard card removed) and 0.7.0 (sorting) are released together as 0.7.0; the 0.6.2 changelog entry stays as its own section.


## 48. Thirty-ninth-round prompts (verbatim) and response

> show me a rendering of both with rating on every card on narrow phone cards with and without for me to choose

> for rating on every card on narrow phone cards, let us go with choice b without movies, as you gave.

- Rendered both variants at Pixel 7 width (Library, Search, Browse; side by side in `C:\temp\moviemango-rating-preview`); the owner picked "rating on every card, without Movie".
- `caption()` (`src/lib/caption.ts`) builds the line under a poster: the TMDB rating "★ 7.4" is added whenever the title has votes, and a plain "Movie" is dropped beside it ("Series" stays). `showRating` is gone from `PosterCard` and the pages. New unit tests and updated sort e2e.
- Built as 0.7.1 (not yet pushed).


## 49. Fortieth-round prompts (verbatim) and response

> give me the new set of lists as per your recommendations for me to view and approve

> go ahead and implement all the features in one go, one after another carefully, do the planning with opus, implement with sonnet, verify with haiku. inbox items more than the last 20 can be removed so not to clutter, items kept unread for over two weeks can be marked read. ensure none of these features cause any errors to users even if some calls fail. no need to draft the email. implement only basic features from tmdb that will not cause any policy violations. browse sort memory can be in general, no need for individual genre. overall proceed carefully. parents guide features dropped is fine, they donot need to be implemented.

- TMDB check (owner-run, 2026-12-19): digital release dates are well filled once past (97–165% of theatrical, Jun–Dec 2026) but only about 12% filled for upcoming (9 digital vs 73 theatrical, 20 Dec–31 Mar). So "Coming soon" was reshaped: item 4 is merged with 6 into "New on your services" (recent digital dates confirmed against the owner's services) plus "In theatres now, check for streaming".
- Approved roadmap: 0.8.0 "Your year" (1 year recap and share card, 2 franchise order, 3 share to MovieMango), 0.9.0 "What's new" (4+6, 5 trailers on tap), 0.10.0 "Don't miss it" (7 TV this week and calendar export, 8 Remind me inbox and badge, 9 ratings from elsewhere via the user's own MDBList key). Dropped: Parents' guide, Pick for two, Award winners, Watchmode/Streaming Availability. Browse sort memory stays one general choice (`mm.sort.browse`).
- Owner rules: inbox keeps the newest 20 and marks anything unread over two weeks as read; no user-visible errors when calls fail; only basic TMDB data (no policy risk); TMDB AI-terms email not needed (Tonight's AI data left as is for now).
- Process: Opus plans, Sonnet implements one feature at a time, Haiku verifies; local commits per release, not pushed until the owner says so.
- Built as 0.8.0 "Your year" (committed locally, not pushed): shared building blocks (`SafeBoundary`, `HomeRow`, `src/lib/guard.ts`, `src/lib/ttlStore.ts`, failure helpers in `e2e/fixtures.ts`); **Your year in films** (`/year`, `yearRecap.ts`, canvas share card with no TMDB images; bulk rule ≥5 watched within 60 s excluded by default with an Include switch; 👎-but-watched still counts; Home card 1 Dec–31 Jan; Library → Watched link); **Franchise order** (`getCollection`, `franchise.ts`, `FranchiseRow`); **Share to MovieMango** (manifest `share_target` to `/`, `shared.ts`, `Shared.tsx`). Privacy (page and `privacy.html`), About, README, architecture and CLAUDE.md updated. 0.9.0 is below; 0.10.0 is still to do.
- Built as 0.9.0 "What's new" (committed locally, not pushed): **New on your services** (`src/reco/whatsNew.ts`: `discover('movie')` with release type 4, `release_date.gte` 30 days ago and `lte` today, at most 12 provider checks, keep titles on the owner's services), **In theatres now** (release types 2|3, last 56 days, dwell-checked logos), a no-TMDB-call **digest** of saved titles that arrived on or left your services (`streamDiff.ts`, per-device `mm.streamSnap`), all after the watchlist row on Home, in `HomeRow`; no future dates (owner decision after the TMDB check). **Trailers on tap** (`trailer.ts`, `TrailerButton`, `getVideos` fallback; `youtube-nocookie.com` only after the tap; event `trailer_play`). Privacy (page and `privacy.html`), About, README, architecture and CLAUDE.md updated; failure e2e (500, 429, abort, bad JSON, empty) for both features. 0.10.0 is still to do.
- Built as 0.10.0 "Don't miss it" (committed locally, not pushed): **This week on your shows** (`upcoming.ts`, `ics.ts`, `reco/upcoming.ts`, `ThisWeek.tsx`; `mapLimit` in `guard.ts`; `.ics` all-day events, CRLF, 75-byte folding; row after Continue watching); **Ratings from elsewhere** via MDBList with the user's own key only (`api/mdblist.ts`, `lib/mdblist.ts` written to the owner's verified response: IMDb /10, Rotten Tomatoes %, RT audience %, Letterboxd /5, text only, IMDb link from `ids.imdb`, 7-day cache, 429 = no calls until midnight, `mdblistKey` in `SECRET_SETTINGS`; text-only "How do I get a key?" panel, no screenshots, free plan 1,000 requests a day); **Inbox** (`lib/inbox.ts`, `db/inbox.ts`, `reco/reminders.ts`, `Inbox.tsx`: newest 20 kept, unread auto-read after 14 days, device-local, bell + app-icon badge, Settings → Reminders); **Background check** shipped as an opt-in Android installed-app switch (`public/bg-check.js` through `workbox.importScripts`, ≤10 TMDB calls, notification permission asked only from that switch; checked in a real service worker via CDP, not on a real phone). Tests: failure-injection e2e for each feature (500, 429, abort, badjson, empty), unit tests for inbox rules (also run against `bg-check.js`), ICS, upcoming, MDBList parse and cache. Docs, Privacy (both), About, README, CLAUDE.md updated.


## 50. Forty-first-round prompts (verbatim) and response

> go ahead and do the fixes as well. also write a handover file in a folder and that remains local, and .gitignored always

- Two non-blocking review findings fixed. **Remove with key sync on:** Remove on the Gemini and MDBList keys sets `geminiKeyRemovedAt` / `mdblistKeyRemovedAt` (synced settings, never the key; cleared when a key is saved); `mergePayloads` lets the newest removal beat a saved key unless that side's settings changed after the removal, and an empty key with no marker still never wipes the Drive copy (so a new device keeps picking up keys). With key sync off the markers stay local. **Erase everything:** `clearTitleCaches` (`src/lib/erase.ts`) removes the title-bearing localStorage caches (`mm.streamSnap`, `mm.streamSnapAt`, `mm.streamDigest`, `mm.upcoming`, `mm.whatsNew`, `mm.remindersAt`, `mm.inboxNewSeen`, `mm.inboxNewDay`) after `db.delete()` and just before the reload; view preferences (`mm.sort.*`, `mm.view.*`), the MDBList pause flags and the Drive token stay. The dialog text mentions saved lookups.
- `handover/` is git-ignored (local notes, never committed).
- Built as 0.10.1.


## 51. Forty-second-round prompts (verbatim) and response

> yes push 10.1

> ensure the readme and docs, about us, privacy are all in sync with the changes we made. show a whats new in about page in a box.

- 0.10.1 was pushed. Audit of README, `docs/`, About, both privacy pages, Settings copy and `CLAUDE.md` against the code (every `trackEvent` name, every host in `src`, what is stored on the device).
- Privacy (`Privacy.tsx` and `privacy.html`, now saying the same things): new "What stays on your device" (IndexedDB, device-only caches, inbox, service worker, Erase, Remove and key sync); every host named (TMDB images, JustWatch via TMDB, Google sign-in and Analytics, Hugging Face and GitHub for Qwen); on-device AI section added to `privacy.html`, Drive section and the Google API user-data line added to the in-app page; three usage counts that were missing (list created, review AI summary, AI step skipped).
- About: "What's new" box near the top (`WhatsNewBox`, data in `src/lib/releaseNotes.ts`, newest in full, two older folded, in `SafeBoundary`); Tonight and search links added; background-check and MDBList wording made exact. `tests/releaseNotes.test.ts` and `e2e/about.spec.ts` added; `CLAUDE.md` now says every release adds a release-notes entry.
- README, `docs/architecture.md`, `docs/operations.md`, `docs/testing-locally.md` and `CLAUDE.md` (Open items, backlog 4) corrected.
- Built as 0.10.2 (committed locally, not pushed).
