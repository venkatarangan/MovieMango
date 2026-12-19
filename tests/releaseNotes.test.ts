import { describe, expect, it } from 'vitest';
import changelog from '../CHANGELOG.md?raw';
import pkg from '../package.json';
import { prettyDate, RELEASE_NOTES } from '../src/lib/releaseNotes';

const parts = (v: string) => v.split('.').map(Number);
const cmp = (a: string, b: string) => {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};

describe('release notes (About → What’s new)', () => {
  it('start with the version being released: add an entry in src/lib/releaseNotes.ts with every version bump', () => {
    expect(RELEASE_NOTES[0].version).toBe(pkg.version);
  });

  it('are newest first, with no repeated version', () => {
    for (let i = 1; i < RELEASE_NOTES.length; i++) {
      expect(cmp(RELEASE_NOTES[i - 1].version, RELEASE_NOTES[i].version), `${RELEASE_NOTES[i - 1].version} before ${RELEASE_NOTES[i].version}`).toBeGreaterThan(0);
      expect(RELEASE_NOTES[i - 1].date >= RELEASE_NOTES[i].date).toBe(true);
    }
  });

  it('every entry has a title, a proper date and at least one item, and each date matches the CHANGELOG heading', () => {
    for (const r of RELEASE_NOTES) {
      expect(r.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.title.trim()).not.toBe('');
      expect(r.items.length).toBeGreaterThanOrEqual(1);
      for (const t of r.items) expect(t.trim()).not.toBe('');
      expect(changelog).toContain(`## ${r.version} (${r.date})`);
    }
  });

  it('formats dates without a time zone shift', () => {
    expect(prettyDate('2026-12-19')).toBe('19 Dec 2026');
    expect(prettyDate('junk')).toBe('junk');
  });
});
