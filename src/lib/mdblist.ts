/**
 * Pure parsing of an MDBList "media info" response (GET api.mdblist.com/tmdb/{movie|show}/{id}/).
 * Only four sources are shown, as text: IMDb (/10), Rotten Tomatoes critics (%), Rotten Tomatoes audience (%, "popcorn")
 * and Letterboxd (/5). Everything else, and any missing or odd value, is dropped. Nothing here builds a link from MDBList's
 * own `url` field (it is inconsistent: a number, a path or null); the IMDb link comes from `ids.imdb` when it looks right.
 */

export interface OtherRating {
  source: 'imdb' | 'tomatoes' | 'popcorn' | 'letterboxd';
  /** Source name, as text. */
  label: string;
  /** The score as shown: "8.8", "81%", "4.3/5". */
  display: string;
  /** Set for IMDb only. */
  url?: string;
}

interface Spec {
  label: string;
  max: number;
  show: (v: number) => string;
}

const SPECS: Record<OtherRating['source'], Spec> = {
  imdb: { label: 'IMDb', max: 10, show: (v) => v.toFixed(1) },
  tomatoes: { label: 'Rotten Tomatoes', max: 100, show: (v) => `${Math.round(v)}%` },
  popcorn: { label: 'RT audience', max: 100, show: (v) => `${Math.round(v)}%` },
  letterboxd: { label: 'Letterboxd', max: 5, show: (v) => `${v.toFixed(1)}/5` },
};
const ORDER: OtherRating['source'][] = ['imdb', 'tomatoes', 'popcorn', 'letterboxd'];

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Ratings in a fixed order (IMDb, Rotten Tomatoes, RT audience, Letterboxd). Anything unexpected gives []. Never throws. */
export function parseRatings(json: unknown): OtherRating[] {
  try {
    if (!isRecord(json) || !Array.isArray(json.ratings)) return [];
    const imdbId = isRecord(json.ids) && typeof json.ids.imdb === 'string' && /^tt\d+$/.test(json.ids.imdb) ? json.ids.imdb : undefined;
    const found = new Map<OtherRating['source'], OtherRating>();
    for (const r of json.ratings) {
      if (!isRecord(r) || typeof r.source !== 'string') continue;
      const source = r.source.toLowerCase() as OtherRating['source'];
      if (!Object.prototype.hasOwnProperty.call(SPECS, source) || found.has(source)) continue;
      const spec = SPECS[source];
      const v = r.value;
      if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0 || v > spec.max) continue;
      found.set(source, { source, label: spec.label, display: spec.show(v), ...(source === 'imdb' && imdbId ? { url: `https://www.imdb.com/title/${imdbId}/` } : {}) });
    }
    return ORDER.flatMap((s) => found.get(s) ?? []);
  } catch {
    return [];
  }
}
