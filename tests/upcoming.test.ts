import { describe, expect, it } from 'vitest';
import { addDaysIso, airLabel, sortUpcoming, upcomingFrom, type Upcoming } from '../src/lib/upcoming';

const today = '2026-12-19';
const show = (next?: string | null, last?: string | null, lastEp = 4) => ({
  id: 211,
  name: 'Madras Nights',
  next_episode_to_air: next ? { season_number: 2, episode_number: 5, air_date: next, name: 'Night Shift' } : null,
  last_episode_to_air: last ? { season_number: 2, episode_number: lastEp, air_date: last, name: 'Last aired' } : null,
});
const item = (seen?: Record<string, number[]>) => ({ title: 'Madras Nights', episodesSeen: seen });

describe('upcomingFrom', () => {
  it('counts an episode airing today and one 7 days ahead, not 8', () => {
    expect(upcomingFrom(show(today), item(), today)).toMatchObject([{ kind: 'today', season: 2, episode: 5, airDate: today }]);
    expect(upcomingFrom(show('2026-12-26'), item(), today)).toMatchObject([{ kind: 'week' }]);
    expect(upcomingFrom(show('2026-12-27'), item(), today)).toEqual([]);
  });

  it('ignores an episode that aired already (as "next") and a missing date', () => {
    expect(upcomingFrom(show('2026-12-18'), item(), today)).toEqual([]);
    expect(upcomingFrom(show(null, null), item(), today)).toEqual([]);
    expect(upcomingFrom({ id: 1, next_episode_to_air: { season_number: 1, episode_number: 1, air_date: null }, last_episode_to_air: null }, item(), today)).toEqual([]);
  });

  it('flags a recently aired, unseen episode: 3 days back yes, 4 no', () => {
    expect(upcomingFrom(show(null, '2026-12-16'), item(), today)).toMatchObject([{ kind: 'aired', episode: 4 }]);
    expect(upcomingFrom(show(null, '2026-12-15'), item(), today)).toEqual([]);
  });

  it('leaves out an aired episode you have already seen', () => {
    expect(upcomingFrom(show(null, '2026-12-18'), item({ '2': [1, 2, 3, 4] }), today)).toEqual([]);
    expect(upcomingFrom(show(null, '2026-12-18'), item({ '2': [1, 2, 3] }), today)).toHaveLength(1);
  });

  it('does not list the same episode twice when it is both next and last', () => {
    const both = { ...show(today, today, 5) };
    expect(upcomingFrom(both, item(), today)).toHaveLength(1);
  });

  it('uses the stored title when TMDB has no name', () => {
    expect(upcomingFrom({ id: 5, next_episode_to_air: { season_number: 1, episode_number: 2, air_date: today } }, item(), today)[0].title).toBe('Madras Nights');
  });
});

describe('sortUpcoming', () => {
  const u = (title: string, airDate: string, kind: Upcoming['kind']): Upcoming => ({ key: `tv:${title}`, tmdbId: 1, title, season: 1, episode: 1, airDate, kind });
  it('puts just-aired first, then by date, then title, without changing the input', () => {
    const list = [u('B', '2026-12-21', 'week'), u('A', '2026-12-21', 'week'), u('C', '2026-12-19', 'today'), u('Z', '2026-12-18', 'aired')];
    const sorted = sortUpcoming(list);
    expect(sorted.map((x) => x.title)).toEqual(['Z', 'C', 'A', 'B']);
    expect(list[0].title).toBe('B');
  });
});

describe('dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('labels a date without a time', () => {
    expect(airLabel('2026-12-25')).toBe('Fri 25 Dec');
    expect(airLabel('nonsense')).toBe('nonsense');
  });
});
