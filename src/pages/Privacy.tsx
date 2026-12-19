import { Box, Typography } from '@mui/material';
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

      <Typography variant="h6" component="h2">What stays in your browser</Typography>
      <Typography>
        Your lists, ratings, favourite people (name, photo and whether they act or direct), taste portrait, settings and API keys are stored in your browser (IndexedDB), and in your own Google Drive if you connect it (you can keep keys out of Drive in Settings). Clearing the site’s data, or “Erase everything” in Settings, removes them. Backup files you download never include your keys.
      </Typography>

      <Typography variant="h6" component="h2">Who MovieMango talks to</Typography>
      <Typography component="div">
        <ul>
          <li><b>TMDB</b>: searches, title details, trailer addresses, what is new on your services and in cinemas, episode lists and when the next episode of a show you follow airs, and the titles you import, using your own key. Titles you looked at recently are kept in your browser, so MovieMango asks TMDB less often.</li>
          <li><b>Wikipedia and Wikidata</b>: background summaries and, if you turn it on, today’s headlines.</li>
          <li><b>WordPress.com</b>: Mangoidiots reviews, if turned on.</li>
          <li><b>Google Gemini API</b>: only if you add your own key and use the cloud engine. Your prompt (mood, time, saved titles, favourite people and candidates) goes to Google. On Google’s free tier, prompts may be used to improve Google’s products.</li>
          <li><b>Google Drive</b>: only if you sign in with Google. Your lists, ratings, favourite people, synced settings and (unless you switch it off) API keys are saved to one file in a hidden app folder in <b>your own</b> Drive. MovieMango asks only for that folder (the drive.appdata permission) plus your email address to show which account is connected. It can’t see any of your other files. Disconnect in Settings; to delete the Drive copy, remove MovieMango under Drive → Settings → Manage apps.</li>
          <li><b>MDBList</b>: only if you add your own MDBList key in Settings. When you open a title, its TMDB id and your key go to MDBList (api.mdblist.com) to fetch IMDb, Rotten Tomatoes and Letterboxd scores, which are kept in your browser for 7 days. With no key, nothing is ever sent to MDBList. Scores are shown as text, with “Data via MDBList”.</li>
          <li><b>Hugging Face</b>: a one-time model download if you choose the Qwen engine.</li>
          <li><b>YouTube (youtube-nocookie.com)</b>: only after you tap Watch trailer, to play it. Before that, nothing is loaded from YouTube, not even a thumbnail. Once a trailer plays, YouTube’s player handles that video under Google’s own privacy policy.</li>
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
        MovieMango keeps a small inbox on this device: your 20 newest items (new episodes of shows you follow, and titles arriving on or leaving your services). Unread items are marked read after two weeks, and older ones are deleted. The inbox isn’t synced to Drive or included in backups, and it’s removed with “Erase everything”. MovieMango has no server, so there is no push messaging: it checks when you open the app (the inbox itself makes no requests of its own: it files what the app’s normal lookups already found). Where your phone supports it, the unread count also shows as a badge on the app icon; on iPhone that needs notifications allowed. Turn the inbox off in Settings → Reminders.
      </Typography>
      <Typography sx={{ mt: 1 }}>
        On an installed Android app you can also switch on a background check (Settings → Reminders). Chrome decides when it runs, usually about once a day at most and only when you’re online; it asks TMDB, with your own key, about up to 10 of your shows and adds new episodes to the inbox. MovieMango asks for notification permission only when you tap that switch; a notification appears only if you allow it, and it comes from your phone, never from a server. iPhone, iPad and desktop browsers can’t do background checks for web apps, so there MovieMango checks only when you open it.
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
            <b>What is counted.</b> Page views: only the kind of page, with ids removed (for example “/title/movie”, never which title), and no search text. Feature use: the name of a feature plus a few small details, such as search was used (never what you searched for), which streaming service’s Play button was tapped, which rating button was used (never for which title), a title was added to or removed from Watchlist, Watched or a custom list (never the list’s name or titles), what kind of share and how, an import started or finished (counts), a Tonight run (AI engine, minutes, discovery on or off, and whether you typed something, never what you typed), onboarding finished (counts), Google Drive connected or failed, keys saved (the fact only, never the key), notes saved (which field, never the content), an episode marked, a custom title added, edited or deleted, a “Feeling lucky” shuffle, a review opened, a tap on your own watch link, Tonight feedback taps (never which title), the clipboard search being used (never the text), quiet Google sign-in renewals, your year recap being opened and its picture shared or saved (only how, never what it showed), a trailer being played (only that it happened, never which title), and the Share menu being used to open MovieMango (only that it happened, never what was shared), a calendar file of coming episodes being made (only how many episodes), an MDBList key being saved (the fact only), the inbox being opened, and the Reminders switches being changed (on or off, and whether the Android background check is on).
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
