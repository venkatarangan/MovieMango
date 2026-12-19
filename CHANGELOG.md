# Changelog

## 0.10.2 (2026-12-19)

- **What's new on the About page.** A box near the top shows the latest release in plain words, with the two before it folded away and a link to every change.
- **Privacy, About and the docs now match what the app does.** Both privacy pages (in the app and `privacy.html`) say the same things and now name every site MovieMango can talk to (including TMDB's image servers, JustWatch via TMDB, Google sign-in, Google Analytics and the Qwen download from Hugging Face and GitHub), what stays on your device, that Remove clears a key from Drive too, and three usage counts that were missing (a list created, a review summarised with AI, whether the AI step was skipped). About now covers Tonight and search links and is clear about what only works on installed Android.
- Under the hood: release notes live in `src/lib/releaseNotes.ts` and a test fails if the newest entry isn't the current version.

## 0.10.1 (2026-12-19)

- **Remove now removes your MDBList and Google AI Studio keys for good, even when you sync keys with Drive.** Before, the Drive copy quietly put the key back. Pressing Remove now leaves a small "removed" time (never the key) that travels with your settings, so your other devices let go of the key too. Saving a new key works as before, and a new device with no keys still picks up the ones in your Drive.
- A note on the fix above: devices still on 0.10.0 or older don't know about the "removed" time, so one of them can put a key back until it updates, and a device whose clock is far ahead can make a newly saved key lose to an older removal (just save it again).
- **Erase everything now also clears what this device remembered about your library**: the "changes on your services" card, the saved upcoming-shows and new-releases lookups, and the reminder bookkeeping. Home and the inbox start clean, and the confirmation says so.

## 0.10.0 (2026-12-19)

- **This week on your shows.** A Home row right after Continue watching: new episodes of the shows you follow that air today or in the next 7 days, and ones that came out in the last 3 days that you haven't marked seen. Dates are TMDB's air dates, shown as "Fri 26 Dec" (never a time). "Add to calendar" downloads a small .ics file you can open in Google, Apple or any other calendar app; it's made on your device. Up to 20 shows are looked at, 3 at a time, mostly from details MovieMango already has, and the answer is remembered for 6 hours.
- **Ratings from elsewhere (optional).** Add your own free MDBList key in Settings and title pages show IMDb, Rotten Tomatoes (critics and audience) and Letterboxd scores as plain text, with "Data via MDBList". Without a key nothing is ever sent to MDBList. A title is looked up only when you open it, never holds up the page, and its scores are kept for 7 days. If MDBList says you've hit the day's limit, MovieMango stops asking until tomorrow. The key stays on your device (and in your Drive copy only if you sync keys), never in backups. Settings has a "How do I get a key?" panel with the steps in words.
- **Inbox.** A bell in the top bar collects new episodes of your shows and titles arriving on or leaving your services. It keeps your 20 newest items, marks anything unread for two weeks as read, and stays on this device (not synced, not in backups). Where your phone allows, the app icon shows the unread count. There's no server, so there are no push messages: MovieMango checks when you open it. Turn it off in Settings → Reminders.
- **Background check (Android, optional).** In the installed Android app, Settings → Reminders can also check for new episodes in the background. Chrome decides when (at most about twice a day, only online); it asks TMDB, with your key, about up to 10 of your shows and adds what it finds to the inbox. Notifications are shown only if you allow them when you turn the switch on, and never come from a server. iPhone, iPad and desktop don't offer this for web apps, and Settings says so.
- Privacy page and `privacy.html` list MDBList (only with your key), the new "Reminders and the inbox" section and the new usage counts (calendar file made, MDBList key saved, inbox opened, Reminders switched; never what was in them). About mentions all three features and credits MDBList. Every new lookup and browser feature is guarded so a failure hides the section instead of showing an error, with a failure test for each (server error, rate limit, no network, bad data, empty answer), including the inbox and the Android background check (which also stops at the first rate-limit or key error and never fails loudly).

## 0.9.0 (2026-12-19)

- **New on your services.** A Home row of films that came to streaming in India in the last 30 days and are on one of your services, with the service names under each poster. It only looks at the past (TMDB's dates for upcoming Indian streaming releases are mostly empty), checks at most 12 titles, and the checks are saved so posters get their logos for free. If nothing matches, or TMDB doesn't answer, the row just isn't there.
- **In theatres now.** A row of films released in Indian cinemas in the last 8 weeks. A service logo appears on a poster once it starts streaming. Titles you've watched or marked 👎 are hidden; your watchlist stays, so you can see when one lands.
- **Changes on your services.** A small card on Home: "▲ Madras Nights is now on Netflix", "▼ Starfall left Prime Video", for the titles you've saved. It uses only what MovieMango has already checked (no extra TMDB calls), says so, and stays for a week or until you dismiss it. Both rows and the card sit after your watchlist row, never above Continue watching.
- **Trailers on tap.** Titles have a "Watch trailer" button that plays the trailer right on the page. Nothing is loaded from YouTube until you tap (no thumbnail either), and the player is YouTube's privacy-friendly one (youtube-nocookie.com). "Open on YouTube" is there too. Where TMDB's English details have no trailer, MovieMango looks once for one in the film's own language (Tamil, Hindi…). Off when you're offline.
- Privacy page and `privacy.html` list YouTube (only after you tap) and the new usage count (a trailer played, never which title). About and the README mention both. Both new Home rows and the trailer button are wrapped so a failed lookup hides them instead of showing an error, with a failure test for each (server error, rate limit, no network, bad data, empty answer).

## 0.8.0 (2026-12-19)

- **Your year in films.** A recap of what you watched this year: titles, films and shows, about how many hours of films, your top genres and languages, a month-by-month strip and the titles you loved. It's on Home in December and January, and under Library → Watched any time (`/year`). It's worked out on your device from the dates you marked titles Watched, so it says plainly what it left out: titles added in bulk (an import or the first-run "tap 10 you love", which all carry the moment you added them, not when you watched), with a switch to include them, and watched titles with no date.
- **Share your year as a picture.** "Share as image" opens your phone's share sheet (or downloads a PNG on a computer). The picture is drawn on your device from text, colours and the MovieMango logo only: no posters, and nothing is uploaded.
- **Series order.** A film that belongs to a series shows "Part 2 of 3" and the films of the series in release order, with what you've watched, on your watchlist, your rating and "Coming 2027" for those not out yet. One lookup per series, saved for 30 days. If it can't be fetched, the section just isn't there.
- **Share to MovieMango (Android).** With the app installed, MovieMango shows up in the Share menu: share a link or title from YouTube, IMDb, WhatsApp or anywhere and it opens the title or a search. TMDB and IMDb links go straight to the title. iPhone and iPad don't offer this for web apps. (After updating, Chrome may take a day or a reopen to add MovieMango to the Share menu.)
- Under the hood: new sections are wrapped so a failed lookup hides the section instead of showing an error, and there are tests that break each lookup on purpose (server error, rate limit, no network, bad data, empty answer). Privacy page and `privacy.html` list the new usage counts (year recap opened and picture shared, Share menu used; never what was shown or shared).

## 0.7.1 (2026-12-19)

- Every poster now shows TMDB's rating at the end of its caption (for example "2019 · ★ 7.4"), on every list: Library, Browse, person pages, Search, Home and Tonight pickers. Before, it showed only while a list was sorted by rating. Titles with no votes show none.
- To keep the caption on one line on narrow phone cards, "Movie" is left out beside a rating. "Series" stays, so a year alone means a film.

## 0.7.0 (2026-12-19)

- Sort every list of titles by name, year, genre or TMDB rating. Library tabs and your own lists (their Sort menu gains Name Z–A, Genre and TMDB rating lowest first), genre and other Browse pages, person pages (Acting and Directing) and Search results (trending or results) all have a Sort menu now. Names ignore case and a leading "The", "A" or "An". Titles with no year, no genre or no TMDB rating always come last, whichever way you sort. Nothing changes until you pick one: Browse keeps TMDB's order, person pages stay newest first, Search keeps best match, and each page remembers its choice on this device only (never synced).
- On Browse the old Sort menu is now "Show first" (Newest first, Most popular, Top rated: which 100 titles TMDB sends). The new Sort reorders the titles already on the page, so it costs no extra TMDB calls.
- While a list is sorted by TMDB rating, each poster's caption shows the rating (for example "★ 7.4"), so you can see what the order is based on. Titles with no votes show none. It's hidden for every other sort.
- Library's labels now read Name A–Z, Year: newest first, Year: oldest first and TMDB rating: highest first (saved choices still work). TMDB rating now puts titles with no votes last.
- Tonight picks, Import review, the Home carousels and "More like this" keep their own order (they are ranked or still being checked).

## 0.6.2 (2026-12-19)

- iPhone and iPad: the "Search what you copied?" card with the paste box (added in 0.5.2) is gone. The Search box is already on screen for pasting, and iOS doesn't let apps read the clipboard, so the card added nothing there. The app doesn't even try to read the clipboard on iOS now (iPadOS in desktop mode is recognised too), and Settings → When the app opens hides "Offer to search what I copied" there. Android's "Search the clipboard text" card is unchanged. About, Privacy and README wording updated.

## 0.6.1 (2026-11-23)

- Person pages: the Streaming menu now has "Not streaming" too, like Library, listing their titles that no service carries in India right now (only titles that have been checked can be counted).
- About page brought up to date: searching for people, favourite people, where to watch (service filters, logos, your own link and notes), Mangoidiots reviews, and the shared Drive sign-in.

## 0.6.0 (2026-11-23)

- Search finds people: actors, directors and other crew now show as a "People" row on the Search page (above the titles when a name is the best match, below when a title is), and up to two people appear in the Home search suggestions. Tap one to open their page.
- Favourite people: a heart on every person page. Your favourites are listed in Library → People, with an Undo when you remove one. Favouriting adds nothing to your Watchlist or other lists. They are stored in your browser, your Drive backup and the JSON backup, and sync between devices.
- Favourites shape suggestions: Tonight and "Feeling lucky" add a few well-known titles from your favourite people to the pool (still only real TMDB titles, with the usual language, service and watched filters) and say "Because you favourited …". Home has a "From your favourite people" row.
- Person pages: a Streaming menu like the one in Library and Browse (your services or one service) shows which of their films and shows stream where. Titles are checked in batches of 24, newest first, with a "Check 24 more" button, and the choice is kept in the link.
- Drive sign-in is shared by all tabs of the same browser: connect once and a new tab, or a link opened in a new tab, is already connected until Google's hour is up. A tab waiting at "Reconnect Drive" connects by itself when another tab signs in, and disconnecting in one tab disconnects all. The quiet renewal that the installed app already used now also runs in browser tabs (Settings → When the app opens). Google gives out one-hour sign-ins with no longer option for a site without a server, so a new sign-in is still needed after an hour when Google won't renew it quietly.
- Updated all libraries (React 19.3.1, MUI 9.5, React Router 8.5, Vite 8.3.8, Vitest 5.1, Playwright 1.65, jsdom 31, vite-plugin-pwa 2.0, among others); `npm audit` high-severity findings are gone.

## 0.5.3 (2026-11-19)

- Housekeeping: the local backup script is gone, so its `.gitignore` entries are removed. No change to the app.

## 0.5.2 (2026-11-19)

- iPhone and iPad: the clipboard card now shows a box ("Tap here, then Paste"). iOS refuses to let a web app read the clipboard, even right after a tap, so "Search the clipboard text" ended in an error. Pasting into the box is your own paste, which iOS always allows, and it starts the search straight away (links and "(2024)" are still cleaned off). Android is unchanged.

## 0.5.1 (2026-11-19)

- Clipboard search fix: shared text such as a title followed by a link is cleaned to just the title (links, emails, quotes, a trailing "(2024)" or "- IMDb" are removed), so the search finds it. Before, the link stayed in the search text and nothing matched.
- If you tap "Search the clipboard text" and what you copied can't be searched (a link only, a paragraph, a key, an empty clipboard, or the phone refusing to share it), a short message says so instead of opening an empty Search page.

## 0.5.0 (2026-11-19)

- Skip AI: setup now has a clear "Skip AI for now" (Basic mode), and a slow Google check for a Gemini key times out after 12 seconds and offers to skip. Tonight works without AI and shows one line instead of a setup card.
- Installed app (Add to Home Screen on iPhone/iPad, Install app on Android): when it opens, MovieMango quietly asks Google for a new Drive sign-in, so you don't have to press "Reconnect Drive". If Google needs a tap, nothing interrupts; the Reconnect chip stays. The sign-in is kept on the device until its hour is up.
- Installed app: if you copied something that looks like a title, a small card offers "Search the clipboard text". It only searches when you tap it; iPhone and iPad ask for a tap before the clipboard can be read. Links, emails and long keys are ignored; the text is never stored or sent to analytics.
- About page: new "Install it" note, and says AI is optional.
- Settings → When the app opens: switches for both. Privacy page and Settings text explain the clipboard and the stored sign-in.

## 0.4.4 (2026-11-13)

- Link previews: sharing watch.mangoidiots.com on WhatsApp, Facebook, X, LinkedIn, Telegram and similar apps now shows a picture, title and description (Open Graph and Twitter card tags, 42 KB share image). The privacy page has its own preview.
- Test fixtures use neutral sample text; `tmp/` is git-ignored.

## 0.4.3 (2026-11-13)

- README: screenshots of the app (v0.4.2) added in `screenshots/`, with personal details blurred and movie posters softened.

## 0.4.2 (2026-11-13)

- Analytics: the page address given to Google Analytics never includes anything after "?" or "#", so even a page view Google's tag sends by itself can't carry a search or a title.

## 0.4.1 (2026-11-13)

- Google Analytics is now on for the public site (anonymous page and feature counts; turn it off in Settings → Privacy).
- The privacy note, About, Settings and README explain exactly what's counted and what never is.

## 0.4.0 (2026-11-13)

- Library: a new **Streaming** menu on every list. Pick On my services, any one service (yours first, then others that carry something in the list) or Not streaming, with counts. The choice is remembered per list, and Share/Export follow it.
- Where a title streams is checked once and saved. Library titles keep that answer until you tap ⟳ next to the menu, which checks them all again and tells you how many changed. Titles you've only seen while browsing are checked again after 2 days.
- Streaming logos on posters in the Library, Browse and Home: your services first, and "New" when one of them got the title this week.
- Browse: the "On my services" switch is now a Streaming menu (On my services or any one service). TMDB does the filtering, so it costs nothing extra. Posters are checked only once you've stopped on them for a moment, a few at a time, and never twice.
- Saved streaming info syncs to your Google Drive with your lists, in the same batched sync, so other devices don't need to check again. "New on your services" now syncs too.
- **Your link and notes** on any saved title: a legal place to watch it that isn't one of the known services (like a YouTube upload by the makers), and up to 1 KB of notes. Saved as you type, private, synced to your own Drive. The link shows on the title page next to the services. Posters with notes get a small mark, and "Find in this list" searches your notes.
- Markdown export and import carry your link and notes as indented `link:` and `notes:` lines. A "notes" or "review" column in an imported list now becomes your notes (descriptions use `>` lines or "description").
- README and the privacy note now mention your notes, watch links and saved streaming info.

## 0.3.4 (2026-11-07)

- About: the "Books by the author" heading now matches the other section headings.

## 0.3.3 (2026-11-07)

- Tonight shows 10 picks instead of 6, and keeps up to 10 more in reserve: when you sort a pick (Watchlist, Watched, Liked, Loved, Not for me), the next one slides in. Your AI explains the first 10; the reserve has plain reasons, so a small on-device model isn't asked to write 20 reasons at once.
- Tonight looks at titles in waves: 24 first (16 for the quick run), and more only while too few pass your filters. Mangoidiots reviews are checked for the top 16 only. A cold run is about 30 TMDB calls; a repeat costs none.
- Tonight is never empty: your time and mood choices and your last picks are kept on the device (not just in the tab) for six hours, so leaving, reloading or reopening shows them again with no TMDB calls. If there are none yet, a quick run without AI is made, and "Find my picks" has your AI choose and explain.
- Home's 🎲 Feeling lucky now shows Tonight's picks (same run, same cache). Sort a pick on either page and the next one takes its place on both; Shuffle moves on to the next three. If there's no run yet, Home makes the quick one that Tonight then shows.
- The recent-titles store keeps 250 titles (was 100), so a few different moods don't evict each other's details.
- Fixed: picks restored after leaving Tonight lost their service search links.
- About: a small, quiet "Books by the author" note under Credits.

## 0.3.2 (2026-10-07)

- Tonight: each pick has Watchlist (also skips it tonight), Watched, Liked it, Loved it and Not for me; the pick leaves the list, with Undo. "Later" and "Not tonight" are folded into Watchlist.
- Tonight remembers your last picks and choices while the tab is open: leave and come back, and they're still there until you find new ones.

## 0.3.1 (2026-10-07)

- The version is in every footer (linked to this changelog), in Settings, and on the Welcome screens. Phones get a short footer at the end of each page.
- Welcome lists a fourth promise: 🧠 Local AI, which runs on your device by default.
- Home: save, watch or 👎 a suggestion (Movies/Shows for you, World picks, this week's language, Feeling lucky) and the next one takes its place; Undo puts it back. Feeling lucky picks have ＋ and 👎 too, and the rows no longer suggest titles already on your watchlist.
- Reviews: covers show whole, without cropping; the full review opens with its cover; "Add to watchlist" finds the reviewed film and saves it, or opens Search to pick when unsure.

## 0.3.0 (2026-10-07)

- Ratings: 👎 Not for me · 👍 Liked it · ❤️ Loved it, right under Watchlist and Watched on every title. 👍 and ❤️ mark it watched; 👎 keeps it out of your picks.
- Quick ＋ and 👎 on every poster: save to Watchlist or Watched, 👍, ❤️, or hide a title, with Undo.
- Library: Watchlist, Watched, ❤️ Loved, 👎 Not for me and My lists, each with Films/Shows chips, eight sort orders, filters (genre, language, your rating, decade) and a find box.
- Genre pages: tap a genre on a title to see the newest 100, then the next 100; filter by a theme word, year or decade, language or your services.
- Cast and director pages: tap a name to see everything they acted in or directed.
- Discovery beyond your languages: a 🌏 World picks row and a weekly language row on Home, and "Any language (subtitles OK)" in Tonight.
- Lighter Drive sync: changes made within 2 minutes go up together, and it also syncs when you open, leave or come back to the app. Retries politely when Google is busy.
- Arrows on Home rows for mouse users; the footer links Mangoidiots and says "Local AI by default".

## 0.2.0 (2026-10-03)

- Home page: search with suggestions, three instant "Feeling lucky?" picks, Continue watching, watchlist titles now on your services (marked New when a service adds them), and random movie and TV shelves. Tonight has its own tab.
- Search links: `/?q=title` and `/#/search?q=title` open Search; browsers can add MovieMango as a search engine; app shortcuts for Search and Tonight.
- Drive sync options: sync automatically or only when you tap, and choose whether your keys go to Drive.
- Far fewer repeat TMDB calls: a session memory cache, the last 100 titles kept on the device, background refresh of streaming info, and cached data served when TMDB is unreachable.
- Your own titles: add movies and series that aren't on TMDB (original-script title, description, director, cast, link), from Search or the Library.
- Markdown export of any list or all lists, and an Import page: paste Markdown, a plain list or an IMDb/Letterboxd CSV, review the TMDB matches, then import. Includes a ready-made AI prompt for other apps' exports.
- TV episode tracking: tick episodes, whole seasons or "watched up to here" on a show's page, see your progress and the next episode, and mark an ended show as watched when you're done. Syncs through Drive.

## 0.1.0 (2026-10-03)

First release.

- Tonight: AI picks by time, mood and company, with reasons, from what's streaming on your services in India.
- Four AI options: Gemini Nano, Qwen (on-device), Gemini with your own key, or none.
- Title pages with where-to-watch and Play links, and Mangoidiots reviews with their mango ratings.
- Watchlist, Watched and up to 50 of your own lists; text share/export.
- Google Drive sign-in during first run, for backup and sync across devices.
- Light and dark themes; installable PWA.
