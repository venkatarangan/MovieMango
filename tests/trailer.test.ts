import { describe, expect, it } from 'vitest';
import { embedUrl, pickTrailer, type Video } from '../src/lib/trailer';

const v = (over: Partial<Video>): Video => ({ key: 'abcdef12345', site: 'YouTube', type: 'Trailer', official: true, name: 'x', ...over });

describe('pickTrailer', () => {
  it('ranks: official trailer in my language, official trailer, trailer, official teaser, teaser', () => {
    const list = [
      v({ key: 'teaser00001', type: 'Teaser', official: false }),
      v({ key: 'teaser00002', type: 'Teaser' }),
      v({ key: 'trailer0003', official: false }),
      v({ key: 'trailer0004', iso_639_1: 'en' }),
      v({ key: 'trailer0005', iso_639_1: 'ta' }),
    ];
    expect(pickTrailer(list, 'ta')?.key).toBe('trailer0005');
    expect(pickTrailer(list, 'hi')?.key).toBe('trailer0004'); // first official trailer (ties: both newest-less, stable order)
    expect(pickTrailer(list.slice(0, 3))?.key).toBe('trailer0003');
    expect(pickTrailer(list.slice(0, 2))?.key).toBe('teaser00002');
    expect(pickTrailer(list.slice(0, 1))?.key).toBe('teaser00001');
  });

  it('ties go to the newest', () => {
    const list = [v({ key: 'old00000001', published_at: '2025-01-01T00:00:00Z' }), v({ key: 'new00000001', published_at: '2026-05-01T00:00:00Z' }), v({ key: 'mid00000001', published_at: '2025-09-01T00:00:00Z' })];
    expect(pickTrailer(list)?.key).toBe('new00000001');
  });

  it('never picks a clip, featurette or behind the scenes', () => {
    expect(pickTrailer([v({ type: 'Clip' }), v({ type: 'Featurette' }), v({ type: 'Behind the Scenes' })])).toBeUndefined();
  });

  it('rejects a key that could break out of the embed address', () => {
    expect(pickTrailer([v({ key: 'abc' })])).toBeUndefined();
    expect(pickTrailer([v({ key: 'abc/../../x?y=1' })])).toBeUndefined();
    expect(pickTrailer([v({ key: 'abcdef"onload=1' })])).toBeUndefined();
    expect(pickTrailer([v({ key: 'a'.repeat(21) })])).toBeUndefined();
    expect(embedUrl('abcdef12345')).toBe('https://www.youtube-nocookie.com/embed/abcdef12345?autoplay=1&rel=0&modestbranding=1&playsinline=1');
  });

  it('ignores other sites (Vimeo)', () => {
    expect(pickTrailer([v({ site: 'Vimeo' })])).toBeUndefined();
  });

  it('survives empty or garbage input', () => {
    expect(pickTrailer(undefined)).toBeUndefined();
    expect(pickTrailer(null)).toBeUndefined();
    expect(pickTrailer([])).toBeUndefined();
    expect(pickTrailer('nope' as never)).toBeUndefined();
    expect(pickTrailer([null, undefined, {}] as never)).toBeUndefined();
  });
});
