import { describe, expect, it } from 'vitest';
import { incomingRoute, parseShared } from '../src/lib/shared';

describe('parseShared', () => {
  it('reads a TMDB link, in the url or the text', () => {
    expect(parseShared({ url: 'https://www.themoviedb.org/movie/105-starfall' })).toEqual({ kind: 'title', type: 'movie', id: 105 });
    expect(parseShared({ text: 'Look: https://themoviedb.org/tv/2316?language=en' })).toEqual({ kind: 'title', type: 'tv', id: 2316 });
  });

  it('reads an IMDb link (desktop or mobile), keeping the title text for a fallback search', () => {
    expect(parseShared({ url: 'https://www.imdb.com/title/tt0000001/' })).toEqual({ kind: 'imdb', id: 'tt0000001', q: undefined });
    expect(parseShared({ title: 'Jailer (2023) - IMDb', url: 'https://m.imdb.com/title/tt16539454/?ref_=ext_shr' })).toEqual({ kind: 'imdb', id: 'tt16539454', q: 'Jailer' });
  });

  it('searches for a title with "(2023) - IMDb" and links taken off', () => {
    expect(parseShared({ title: 'Jailer (2023) - IMDb', url: 'https://example.com/x' })).toEqual({ kind: 'search', q: 'Jailer' });
  });

  it('takes the title out of "Check out Jailer on Netflix! https://…"', () => {
    expect(parseShared({ text: 'Check out Jailer on Netflix! https://www.netflix.com/title/81' })).toEqual({ kind: 'search', q: 'Jailer' });
    expect(parseShared({ text: 'Watch Leo on Prime Video' })).toEqual({ kind: 'search', q: 'Leo' });
    expect(parseShared({ text: 'Watch Vikram on JioHotstar.' })).toEqual({ kind: 'search', q: 'Vikram' });
  });

  it('gives up on paragraphs, JSON and nothing', () => {
    expect(parseShared({ text: 'Hey, are we still on for Saturday? I was thinking we could watch something at your place around 8.\nLet me know what you think.\nAlso bring snacks.' })).toEqual({ kind: 'none' });
    expect(parseShared({ text: '{"a": 1, "b": [1,2,3]}' })).toEqual({ kind: 'none' });
    expect(parseShared({})).toEqual({ kind: 'none' });
    expect(parseShared({ title: '', text: null, url: null })).toEqual({ kind: 'none' });
  });
});

describe('incomingRoute', () => {
  it('turns share parameters into the Shared page, keeping only the three, cut to 2000 characters', () => {
    const r = incomingRoute(`?mm_share_title=Dune&junk=1&mm_share_text=${'a'.repeat(3000)}`, '/');
    expect(r).toMatch(/^\/#\/shared\?mm_share_title=Dune&mm_share_text=a+$/);
    expect(r!.split('mm_share_text=')[1]).toHaveLength(2000);
    expect(r).not.toContain('junk');
  });

  it('still turns ?q= into Search, and share wins over q', () => {
    expect(incomingRoute('?q=dune%20part%20two', '/')).toBe('/#/search?q=dune%20part%20two');
    expect(incomingRoute('?q=x&mm_share_url=https%3A%2F%2Fa.b', '/')).toContain('#/shared?');
  });

  it('ignores other addresses', () => {
    expect(incomingRoute('', '/')).toBeNull();
    expect(incomingRoute('?utm=1', '/')).toBeNull();
  });
});
