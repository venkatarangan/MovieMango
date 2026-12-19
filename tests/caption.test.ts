import { describe, expect, it } from 'vitest';
import { caption } from '../src/lib/caption';

const film = { year: 2019, type: 'movie' as const, voteAverage: 7.44, voteCount: 300 };

describe('poster caption', () => {
  it('adds the TMDB rating and drops "Movie" beside it', () => {
    expect(caption(film)).toBe('2019 · ★ 7.4');
    expect(caption(film, '2019 · Movie · Hindi')).toBe('2019 · Hindi · ★ 7.4');
  });
  it('keeps "Series" so a bare year means a film', () => {
    expect(caption({ ...film, type: 'tv' })).toBe('2019 · Series · ★ 7.4');
  });
  it('keeps "Movie" and adds nothing when the title is unrated', () => {
    expect(caption({ ...film, voteAverage: 0, voteCount: 0 })).toBe('2019 · Movie');
    expect(caption({ year: 2019, type: 'movie' }, '2019 · Movie · Tamil')).toBe('2019 · Movie · Tamil');
  });
  it('leaves other subtitles alone', () => {
    expect(caption(film, 'Next: S2 E5')).toBe('Next: S2 E5 · ★ 7.4');
    expect(caption({ ...film, year: undefined }, 'Hindi')).toBe('Hindi · ★ 7.4');
  });
});
