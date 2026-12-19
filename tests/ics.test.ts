import { describe, expect, it } from 'vitest';
import { buildIcs, escapeIcsText, foldLine } from '../src/lib/ics';

const now = new Date('2026-12-19T10:15:30.000Z');
const ev = { uid: '211-s2e5@watch.mangoidiots.com', date: '2026-12-21', title: 'Madras Nights S2E5', description: 'Night Shift', url: 'https://watch.mangoidiots.com/#/title/tv/211' };
const utf8 = (s: string) => new TextEncoder().encode(s).length;

describe('buildIcs', () => {
  it('writes a CRLF calendar with an all-day event and a stable UID', () => {
    const ics = buildIcs([ev], now);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//MovieMango//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\n')).toBe(true);
    expect(ics.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('UID:211-s2e5@watch.mangoidiots.com\r\n');
    expect(ics).toContain('DTSTAMP:20261219T101530Z\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261221\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20261222\r\n');
    expect(ics).toContain('SUMMARY:Madras Nights S2E5\r\n');
    expect(ics).toContain('URL:https://watch.mangoidiots.com/#/title/tv/211\r\n');
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    expect(buildIcs([ev], new Date('2027-01-01T00:00:00Z'))).toContain('UID:211-s2e5@watch.mangoidiots.com'); // same UID on every export
  });

  it('ends an all-day event the next day across a month and year end', () => {
    expect(buildIcs([{ ...ev, date: '2026-12-31' }], now)).toContain('DTEND;VALUE=DATE:20270101');
    expect(buildIcs([{ ...ev, date: '2026-02-28' }], now)).toContain('DTEND;VALUE=DATE:20260301');
  });

  it('skips events with a bad date and still writes a valid empty calendar', () => {
    const ics = buildIcs([{ ...ev, date: 'soon' }], now);
    expect(ics).not.toContain('BEGIN:VEVENT');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('escapes backslash, semicolon, comma and newlines', () => {
    expect(escapeIcsText('a;b,c\\d\ne')).toBe('a\\;b\\,c\\\\d\\ne');
    expect(buildIcs([{ ...ev, title: 'Tea, Time; Part 2' }], now)).toContain('SUMMARY:Tea\\, Time\\; Part 2\r\n');
  });

  it('folds long lines at 75 bytes, counting UTF-8 bytes, without splitting a Tamil letter', () => {
    const tamil = 'வணக்கம் மாம்பழம் '.repeat(8);
    const ics = buildIcs([{ ...ev, title: tamil }], now);
    for (const line of ics.split('\r\n')) expect(utf8(line)).toBeLessThanOrEqual(75);
    // Unfolding gives the original text back.
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain(`SUMMARY:${tamil}`);
    expect(ics).toContain('\r\n ');
  });

  it('leaves a short line alone', () => {
    expect(foldLine('SUMMARY:Short')).toBe('SUMMARY:Short');
    expect(foldLine('x'.repeat(75))).toBe('x'.repeat(75));
    expect(foldLine('x'.repeat(76))).toBe('x'.repeat(75) + '\r\n x');
  });
});
