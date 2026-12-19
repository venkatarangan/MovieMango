<p align="center"><img src="branding/moviemango-logo.svg" alt="MovieMango" width="120" /></p>

<h1 align="center">MovieMango</h1>
<p align="center"><b>Ripe picks for your mood and your moment.</b><br/>🔒 Private · 💸 Free · 🔓 Open · 🧠 Local AI by default</p>
<p align="center"><a href="https://watch.mangoidiots.com"><b>watch.mangoidiots.com</b></a></p>

MovieMango is a personal movie and TV companion. Tell it how much time you have and how you feel, and your AI movie buff picks something streaming on **your** services in India, in **your** languages, and tells you why. Tap Play to open it on Netflix, Prime Video, JioHotstar and more.

<p align="center"><img src="screenshots/homepage-0.4.2.png" alt="MovieMango home page (v0.4.2)" width="360" /></p>

More screenshots (v0.4.2, posters softened and personal details blurred): [Tonight](screenshots/tonight-page-0.4.2.png) · [Reviews](screenshots/reviews-page-0.4.2.png) · Settings [1](screenshots/settings-page1-0.4.2.png), [2](screenshots/settings-page2-0.4.2.png), [3](screenshots/settings-page3-0.4.2.png)

## Why I built this

I love movies, and not just Indian and Hollywood ones; some of my favourites come from all over the world. For years, my watched list and watchlist were scattered across Google, IMDb, YouTube, JustWatch and Plex, and I kept exporting and importing between them. I didn't want my movie life locked inside OTT apps or big tech, or to pay a subscription just to keep a list in the cloud. I'd meant to build this for years; with Claude's help, I finally did. Now I have one place to track what's good and discover what's next, and my data stays mine, ready for my own AI assistant to work with.

— Venkatarangan Thirumalai, [Mangoidiots](https://mangoidiots.com)

## What you can do

- **Home**: search first, then three "Feeling lucky?" picks, what to continue watching, watchlist titles now on your services, movies and shows for you, 🌏 World picks, a language of the week, and your latest watchlist and watched titles.
- **Tonight**: choose your time, mood and company and get a few picks, each with a reason. Or just type what you want. Open it up to any language if you're happy with subtitles.
- **Where to watch**: subscription and free options on India's top 10 services. Posters show small logos of where a title streams, and Library and Discover have a Streaming menu (on my services, a single service, other services, not streaming). Checks are gentle and slow on purpose, and saved so they're free next time.
- **Lists**: mark titles Watchlist or Watched, and rate them 👎 Not for me, 👍 Liked it or ❤️ Loved it. Every poster has quick ＋ and 👎 buttons, with Undo. Keep up to 50 lists of your own. Sort (name, year, genre, TMDB rating), filter and search any list, on Library, Browse, people and Search pages. Add your own watch link and notes to any saved title.
- **Discover**: tap a genre for its newest 100 titles (filter by theme, year, language or your services), or tap a name to see everything that actor or director made.
- **Your year**: in December and January (and under Library → Watched any time), a recap of what you watched, from the dates you marked titles Watched, with a picture card you can share. The picture is drawn on your device and has no posters.
- **What's new**: on Home, films that came to streaming in India in the last 30 days and are on your services, what's in Indian cinemas now (with a logo once it streams), and which of your saved titles arrived on or left your services.
- **This week and reminders**: on Home, new episodes of the shows you follow, with an "Add to calendar" file; an in-app inbox (your 20 newest items) of new episodes and titles arriving on your services, with an app-icon badge where supported. There's no server, so no push messages: it checks when you open the app, and optionally in the background on Android.
- **Ratings from elsewhere** (optional): add your own free MDBList key in Settings to see IMDb, Rotten Tomatoes and Letterboxd scores on title pages. Nothing is sent to MDBList without a key.
- **Trailers**: tap Watch trailer on a title page to play it right there. Nothing is loaded from YouTube until you tap.
- **Series order**: a film in a series shows its sister films in release order, with what you've watched.
- **Share to MovieMango** (Android, installed app): share a link or title from any app to look it up.
- **Mangoidiots reviews**: read the review and rating inside the app.
- **TV progress**: tick episodes or whole seasons and see what's next.
- **Your own titles**: add films and shows that aren't on TMDB, like old TV serials or home videos.
- **Share and import**: send a title or a list as text, export lists as Markdown (links and notes included), and import lists from Markdown, IMDb or Letterboxd (with an AI prompt for other apps).
- **Your data, your Drive**: sign in with Google to back up and sync between devices, automatically (changes go up together every couple of minutes) or only when you tap.
- **About**: what the app does, credits, and a "What's new" box with the latest releases in plain words.
- **Search links**: `watch.mangoidiots.com/?q=dune` opens a search, and browsers can add MovieMango as a search engine.

## Getting started

1. Open [watch.mangoidiots.com](https://watch.mangoidiots.com). On a phone, use "Add to Home screen".
2. Sign in with Google (optional, for backup and sync).
3. Get a free TMDB key. The app shows you how, step by step.
4. Pick your languages and services, and tap 10 titles you love.
5. Choose an AI: Gemini Nano (built into desktop Chrome), Qwen (runs on your device), your own free Google AI key, or no AI (you can skip this step and add AI later).

Installed as an app (Add to Home Screen on iPhone/iPad, Install app on Android), MovieMango also quietly renews your Google Drive sign-in when it opens, and offers to search for a title you just copied (Android only: iPhone and iPad don't let apps read the clipboard, so paste into the Search box there).

## Privacy

There's no MovieMango server. Your lists, ratings, notes, streaming info and keys live in your browser and, if you connect it, a hidden app folder in your own Google Drive that MovieMango alone can use. Your API keys go to Drive too unless you switch that off, and Remove clears them there as well. On-device AI never sends your prompts anywhere. YouTube and MDBList are contacted only when you tap Watch trailer or add your own MDBList key. The public site uses Google Analytics to count which pages and features are used (never your titles, lists, searches, notes or keys, and no ads or personal information); you can turn that off in Settings → Privacy. [Full privacy note](https://watch.mangoidiots.com/privacy.html).

## For developers

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run e2e      # browser tests, all APIs mocked (run `npx playwright install chromium` first)
```

React + TypeScript + MUI, Vite, Dexie (IndexedDB), WebLLM. No backend. Optional `.env.local` settings: `VITE_GOOGLE_CLIENT_ID` (Drive sign-in) and `VITE_GA_ID` (analytics; leave it empty for none). See [docs/testing-locally.md](docs/testing-locally.md) and [docs/architecture.md](docs/architecture.md). Pushing to `main` deploys to GitHub Pages.

## Credits

<img src="public/tmdb-logo.svg" alt="TMDB" height="12" /> This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability by [JustWatch](https://www.justwatch.com/in). Reviews by [Mangoidiots](https://mangoidiots.com). Ratings from other sites: data via [MDBList](https://mdblist.com) (only with your own key). Summaries from [Wikipedia](https://www.wikipedia.org/) (CC BY-SA). AI by Google Gemini and the Qwen team via [WebLLM](https://github.com/mlc-ai/web-llm).

## License

[MIT](LICENSE)
