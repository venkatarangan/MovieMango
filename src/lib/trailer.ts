/** A video entry as TMDB returns it (appended to details, or from /videos). */
export interface Video {
  key: string;
  site: string;
  type: string;
  official?: boolean;
  name: string;
  iso_639_1?: string;
  published_at?: string;
}

const KEY = /^[A-Za-z0-9_-]{6,20}$/;

/** Lower is better. Clips, featurettes, behind-the-scenes and anything else aren't trailers. */
function rank(v: Video, lang?: string): number {
  const official = v.official === true;
  if (v.type === 'Trailer') return official ? (lang && v.iso_639_1 === lang ? 0 : 1) : 2;
  if (v.type === 'Teaser') return official ? 3 : 4;
  return 99;
}

const stamp = (v: Video) => {
  const t = v.published_at ? Date.parse(v.published_at) : NaN;
  return Number.isNaN(t) ? 0 : t;
};

/**
 * The best YouTube trailer: official Trailer in `lang`, official Trailer, any Trailer, official Teaser, any Teaser.
 * Ties go to the newest. Only YouTube videos with a well-formed key qualify (the key goes into an embed URL).
 */
export function pickTrailer(videos: Video[] | null | undefined, lang?: string): Video | undefined {
  if (!Array.isArray(videos)) return undefined;
  const ok = videos.filter((v): v is Video => !!v && typeof v.key === 'string' && v.site === 'YouTube' && KEY.test(v.key) && rank(v, lang) < 99);
  return [...ok].sort((a, b) => rank(a, lang) - rank(b, lang) || stamp(b) - stamp(a))[0];
}

/** The embed address. Only call it with a key that passed `pickTrailer`. */
export const embedUrl = (key: string) => `https://www.youtube-nocookie.com/embed/${key}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
export const watchUrl = (key: string) => `https://www.youtube.com/watch?v=${key}`;
