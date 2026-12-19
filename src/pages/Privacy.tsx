import { Box, Link, Typography } from '@mui/material';
import { analyticsConfigured } from '../lib/analytics';

export default function Privacy() {
  return (
    <Box sx={{ maxWidth: 760, mx: 'auto', '& h2': { mt: 3 } }}>
      <Typography variant="h4" component="h1">
        Privacy
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>
        Short version: your data stays with you. MovieMango has no server and no accounts.
      </Typography>

      <Typography variant="h6" component="h2">What stays on your device</Typography>
      <Typography>
        Your lists, ratings, notes and watch links, favourite people (name, photo and whether they act or direct), where your titles stream, taste portrait, settings and API keys are stored in your browser (IndexedDB), and in your own Google Drive if you connect it. Your keys go to Drive too unless you switch off “Include my API keys” (Settings → Google Drive); Remove on your Google AI Studio or MDBList key also removes it from your Drive copy and from your other devices as they sync. Backup files you download never include your keys.
      </Typography>
      <Typography sx={{ mt: 1 }}>
        Some things stay on this device only and are never synced or backed up: recent TMDB answers (so MovieMango asks TMDB less often), your inbox, short-lived saved lookups (what’s new, this week, changes on your services), your sort and filter choices, and your Google sign-in while it lasts. The browser also keeps the app’s own files, and the posters you have seen for up to 30 days, so the app opens quickly and offline. Clearing the site’s data, or “Erase everything” in Settings, removes your lists, ratings, keys, settings and saved lookups from this browser. “Clear cached data” clears only the saved TMDB and MDBList answers, nothing you created.
      </Typography>

      <Typography variant="h6" component="h2">Google Drive</Typography>
      <Typography>
        If you sign in with Google, MovieMango saves one file to a hidden app folder in <b>your own</b> Google Drive, using the drive.appdata permission. It also reads your email address (the openid and email permissions) to show which account is connected. MovieMango can’t see, open or change any of your other files. The data goes directly from your browser to Google. Disconnect in Settings. To delete the Drive copy, remove MovieMango under Google Drive → Settings → Manage apps, or revoke access from your Google Account’s security page.
      </Typography>
      <Typography sx={{ mt: 1 }}>
        MovieMango’s use of information received from Google APIs adheres to the <Link href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</Link>, including the Limited Use requirements.
      </Typography>

      <Typography variant="h6" component="h2">Who else MovieMango talks to</Typography>
      <Typography component="div">
        <ul>
          <li><b>TMDB</b> (api.themoviedb.org): searches, title details, trailer addresses, where titles stream, what is new on your services and in cinemas, episode lists and when the next episode of a show you follow airs, and the titles you import, using your own key. Titles you looked at recently are kept in your browser, so MovieMango asks TMDB less often.</li>
          <li><b>TMDB images</b> (image.tmdb.org): posters, photos and logos load straight from TMDB’s image servers, which see your IP address like any website does.</li>
          <li><b>JustWatch</b>: where a title streams comes from TMDB, which gets it from JustWatch. MovieMango doesn’t contact JustWatch itself; it links to JustWatch as the credit.</li>
          <li><b>Wikipedia and Wikidata</b>: background summaries and, if you turn it on, today’s headlines.</li>
          <li><b>WordPress.com</b>: Mangoidiots reviews, if turned on.</li>
          <li><b>Google Gemini API</b>: only if you add your own key and use the cloud engine. Your prompt (mood, time, saved titles, favourite people, today’s headlines if you turned them on, and candidates), or a review you ask it to summarise, goes to Google. On Google’s free tier, prompts may be used to improve Google’s products.</li>
          <li><b>Google sign-in and Drive</b>: only if you sign in with Google (the sign-in script loads from accounts.google.com). See “Google Drive” below.</li>
          <li><b>MDBList</b>: only if you add your own MDBList key in Settings. When you open a title, its TMDB id and your key go to MDBList (api.mdblist.com) to fetch IMDb, Rotten Tomatoes and Letterboxd scores, which are kept in your browser for 7 days. With no key, nothing is ever sent to MDBList. Scores are shown as text, with “Data via MDBList”.</li>
          <li><b>Hugging Face and GitHub</b>: a one-time download if you choose the Qwen engine (the model from Hugging Face, a small runtime file from GitHub).</li>
          <li><b>YouTube (youtube-nocookie.com)</b>: only after you tap Watch trailer, to play it. Before that, nothing is loaded from YouTube, not even a thumbnail. Once a trailer plays, YouTube’s player handles that video under Google’s own privacy policy.</li>
          <li><b>Google Analytics</b> (googletagmanager.com): anonymous usage counts, unless you turn them off. See “Analytics” below.</li>
          <li><b>Streaming services</b>: only when you tap Play, which opens their site or app.</li>
        </ul>
      </Typography>

      <Typography variant="h6" component="h2">The clipboard</Typography>
      <Typography>
        In the installed app (not in a browser tab), MovieMango can look at your clipboard when it opens, and offers to search for it if it looks like a movie or TV title. It only searches when you tap “Search the clipboard text”. The text is used for that one TMDB search and is never saved (only a short fingerprint, so the same text isn’t offered twice in a row) or sent to analytics. Links, emails and long keys or passwords are ignored. Turn it off in Settings → When the app opens. iPhone and iPad don’t let apps look at the clipboard, so MovieMango never tries there; paste into the Search box instead.
      </Typography>
      <Typography sx={{ mt: 1 }}>
        On Android, if you install the app, MovieMango appears in the Share menu. A shared link or text opens a MovieMango search on your device; it isn’t stored or sent to analytics.
      </Typography>

      <Typography variant="h6" component="h2">Reminders and the inbox</Typography>
      <Typography>
        MovieMango keeps a small inbox on this device: your 20 newest items (new episodes of shows you follow, and titles arriving on or leaving your services). Only the newest 20 are kept (older ones are removed), and an item you leave unread for two weeks is marked read. The inbox isn’t synced to Drive or included in backups, and it’s removed with “Erase everything”. MovieMango has no server, so there is no push messaging: it checks when you open the app (the inbox itself makes no requests of its own: it files what the app’s normal lookups already found). Where your phone supports it, the unread count also shows as a badge on the app icon; on iPhone that needs notifications allowed. Turn the inbox off in Settings → Reminders.
      </Typography>
      <Typography sx={{ mt: 1 }}>
        On an installed Android app you can also switch on a background check (Settings → Reminders). Chrome decides when it runs, at most about twice a day (often less) and only when you’re online; it asks TMDB, with your own key, about up to 10 of your shows and adds new episodes to the inbox. MovieMango asks for notification permission only when you tap that switch; a notification appears only if you allow it, and it comes from your phone, never from a server. iPhone, iPad and desktop browsers can’t do background checks for web apps, so there MovieMango checks only when you open it.
      </Typography>

      <Typography variant="h6" component="h2">Staying signed in to Google Drive</Typography>
      <Typography>
        Google sign-ins last about an hour. MovieMango keeps that short-lived sign-in on your device (in this browser’s storage, shared by your MovieMango tabs) until it expires or you disconnect, so you don’t have to sign in again in every tab. When you open the app, in the installed app or a browser tab, it also quietly asks Google for a new one (turn this off in Settings → When the app opens). It can only reach MovieMango’s own folder in your Drive.
      </Typography>

      <Typography variant="h6" component="h2">On-device AI</Typography>
      <Typography>Gemini Nano (Chrome) and Qwen (WebGPU) run entirely on your device. Nothing you type is sent anywhere.</Typography>

      <Typography variant="h6" component="h2">Analytics</Typography>
      {analyticsConfigured() ? (
        <>
          <Typography>
            This site uses Google Analytics to count how MovieMango is used, so the author can see what is worth improving. It is on by default; turn it off any time in Settings → Privacy (“Share anonymous usage stats”). Once it’s off, nothing more is sent, and if it’s off when you open the app, the Google Analytics script isn’t even loaded. No personal information is collected.
          </Typography>
          <Typography sx={{ mt: 1 }}>
            <b>What is counted.</b> Page views: only the kind of page, with ids removed (for example “/title/movie”, never which title), and no search text. Feature use: the name of a feature plus a few small details, such as search was used (never what you searched for), which streaming service’s Play button was tapped, which rating button was used (never for which title), a title was added to or removed from Watchlist, Watched or a custom list, or a list was created (never the list’s name or titles), what kind of share and how, an import started or finished (counts), a Tonight run (AI engine, minutes, discovery on or off, and whether you typed something, never what you typed), onboarding finished (counts, and whether the AI step was skipped), Google Drive connected or failed, keys saved (the fact only, never the key), notes saved (which field, never the content), an episode marked, a custom title added, edited or deleted, a “Feeling lucky” shuffle, a review opened or summarised with AI (never which one), a tap on your own watch link, Tonight feedback taps (never which title), the clipboard search being used (never the text), quiet Google sign-in renewals, your year recap being opened and its picture shared or saved (only how, never what it showed), a trailer being played (only that it happened, never which title), and the Share menu being used to open MovieMango (only that it happened, never what was shared), a calendar file of coming episodes being made (only how many episodes), an MDBList key being saved (the fact only), the inbox being opened, and the Reminders switches being changed (on or off, and whether the Android background check is on).
          </Typography>
          <Typography sx={{ mt: 1 }}>
            <b>What is never sent.</b> Titles, list names or contents, search words, moods or anything you type, your notes or links, ratings tied to titles, API keys, your Google account email, or anything from your Drive.
          </Typography>
          <Typography sx={{ mt: 1 }}>
            <b>Advertising is off.</b> Ads storage, ad personalisation, ad user data and Google signals are all switched off, and the data is not used for ads.
          </Typography>
          <Typography sx={{ mt: 1 }}>
            <b>Cookies and your IP address.</b> Google Analytics sets a first-party cookie holding a random ID, which tells one visit from another. It isn’t linked to your name or email. As with any website, Google sees your IP address briefly while serving the request, and uses it to estimate your country and city; Google Analytics doesn’t store it.
          </Typography>
          <Typography sx={{ mt: 1 }}>
            <b>What the author sees.</b> Only aggregate reports: counts of pages and features, countries and device types. Never anything that identifies a person. There is no MovieMango server. An ad blocker may block Google Analytics; MovieMango works exactly the same.
          </Typography>
        </>
      ) : (
        <Typography>This build has no analytics.</Typography>
      )}

      <Typography variant="h6" component="h2">Contact</Typography>
      <Typography>Questions or concerns: open an issue on the project’s GitHub page.</Typography>
    </Box>
  );
}
