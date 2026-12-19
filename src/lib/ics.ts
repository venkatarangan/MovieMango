/** A tiny iCalendar (RFC 5545) writer for all-day events. Pure: no network, no libraries. */

export interface IcsEvent {
  uid: string;
  /** YYYY-MM-DD */
  date: string;
  title: string;
  description?: string;
  url?: string;
}

const encoder = new TextEncoder();

/** Escapes text values: backslash, semicolon, comma and line breaks. */
export function escapeIcsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

/** Folds a content line to at most 75 octets (UTF-8 bytes) per line; continuation lines start with one space. Never splits a character. */
export function foldLine(line: string): string {
  const parts: string[] = [];
  let cur = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const n = encoder.encode(ch).length;
    if (bytes + n > limit) {
      parts.push(cur);
      cur = '';
      bytes = 0;
      limit = 74; // the leading space of a continuation line takes one octet
    }
    cur += ch;
    bytes += n;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

const compact = (iso: string) => iso.replace(/-/g, '');
const dayAfter = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return compact(new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10));
};
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** One VCALENDAR with an all-day VEVENT per event (invalid dates are skipped). CRLF line endings. */
export function buildIcs(events: IcsEvent[], now = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MovieMango//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) continue;
    lines.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${stamp(now)}`, `DTSTART;VALUE=DATE:${compact(e.date)}`, `DTEND;VALUE=DATE:${dayAfter(e.date)}`, `SUMMARY:${escapeIcsText(e.title)}`);
    if (e.description) lines.push(`DESCRIPTION:${escapeIcsText(e.description)}`);
    if (e.url) lines.push(`URL:${e.url}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
