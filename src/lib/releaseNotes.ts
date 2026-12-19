/**
 * Friendly release notes for the About page's "What's new" box, newest first.
 * Add an entry here with every release (CLAUDE.md); tests/releaseNotes.test.ts fails if the newest one isn't the current version.
 * Plain words for end users: no internals, no keys. `date` is YYYY-MM-DD and matches the CHANGELOG heading.
 */
export interface ReleaseNote {
  version: string;
  date: string;
  title: string;
  items: string[];
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '0.10.2',
    date: '2026-12-19',
    title: 'Docs and privacy in sync',
    items: [
      'This “What’s new” box, so you can see the latest changes without leaving the app.',
      'The privacy page now lists every site MovieMango can talk to, and exactly what is kept on your device.',
      'About, the README and the privacy page all say what the app does today.',
    ],
  },
  {
    version: '0.10.1',
    date: '2026-12-19',
    title: 'Remove means removed',
    items: [
      'Remove on your Google AI Studio or MDBList key now removes it everywhere, even when you sync keys with Drive.',
      'Erase everything also clears what the app remembered about your library, so Home and the inbox start clean.',
    ],
  },
  {
    version: '0.10.0',
    date: '2026-12-19',
    title: 'Don’t miss it',
    items: [
      'This week on your shows: new episodes on Home, with an “Add to calendar” file.',
      'An inbox bell for new episodes and titles arriving on or leaving your services.',
      'Optional IMDb, Rotten Tomatoes and Letterboxd scores on title pages, with your own free MDBList key.',
      'Android app: an optional background check for new episodes.',
    ],
  },
  {
    version: '0.9.0',
    date: '2026-12-19',
    title: 'What’s new on Home',
    items: [
      'New on your services: films that came to streaming in India in the last month.',
      'In theatres now, and a small card for saved titles that arrived on or left your services.',
      'Watch trailer on any title page. Nothing loads from YouTube until you tap.',
    ],
  },
  {
    version: '0.8.0',
    date: '2026-12-19',
    title: 'Your year in films',
    items: [
      'A recap of what you watched this year, with a picture card to share (made on your device, no posters).',
      'Series order: films in a series, in release order, with what you’ve watched.',
      'Android: share a link or title from any app to MovieMango to look it up.',
      'If a lookup fails, its section now hides instead of showing an error.',
    ],
  },
  {
    version: '0.7.1',
    date: '2026-12-19',
    title: 'Ratings on every poster',
    items: [
      'Every poster shows TMDB’s rating at the end of its caption.',
      '“Movie” is left out beside a rating so it fits on narrow phones.',
    ],
  },
  {
    version: '0.7.0',
    date: '2026-12-19',
    title: 'Sort everything',
    items: [
      'A Sort menu on Library, Browse, person pages and Search: name, year, genre or TMDB rating.',
      'Names ignore “The”, “A” and “An”; titles with no year, genre or rating come last.',
      'Browse’s old Sort is now “Show first”.',
    ],
  },
];

/** "19 Dec 2026" from YYYY-MM-DD, without a time zone shift. */
export function prettyDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
