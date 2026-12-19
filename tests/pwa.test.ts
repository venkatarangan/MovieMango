import { describe, expect, it } from 'vitest';
import { isInstalledPwa, isIos, type PwaEnv } from '../src/lib/pwa';

const modes = (...on: string[]): PwaEnv['matchMedia'] => (q) => ({ matches: on.some((m) => q.includes(`display-mode: ${m}`)) });

describe('installed app detection', () => {
  it('detects iPhone and iPad home-screen apps by navigator.standalone', () => {
    expect(isInstalledPwa({ navigator: { standalone: true }, matchMedia: modes() })).toBe(true);
  });

  it('detects Android installed apps by display-mode', () => {
    expect(isInstalledPwa({ matchMedia: modes('standalone') })).toBe(true);
    expect(isInstalledPwa({ matchMedia: modes('minimal-ui') })).toBe(true);
    expect(isInstalledPwa({ matchMedia: modes('fullscreen') })).toBe(true);
  });

  it('detects a Trusted Web Activity by its referrer', () => {
    expect(isInstalledPwa({ matchMedia: modes(), referrer: 'android-app://com.example.twa' })).toBe(true);
  });

  it('says no in a normal browser tab', () => {
    expect(isInstalledPwa({ navigator: { standalone: false }, matchMedia: modes('browser'), referrer: 'https://www.google.com/' })).toBe(false);
    expect(isInstalledPwa({})).toBe(false);
  });

  it('does not throw when matchMedia fails', () => {
    expect(isInstalledPwa({ matchMedia: () => { throw new Error('nope'); } })).toBe(false);
  });
});

describe('iOS detection', () => {
  it('detects iPhone and iPod by user agent', () => {
    expect(isIos({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' })).toBe(true);
    expect(isIos({ userAgent: 'Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X)' })).toBe(true);
  });

  it('detects iPad, including iPadOS that reports itself as a Mac with touch', () => {
    expect(isIos({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)' })).toBe(true);
    expect(isIos({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true);
  });

  it('says no on Android, Windows and a real Mac', () => {
    expect(isIos({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36', platform: 'Linux armv8l', maxTouchPoints: 5 })).toBe(false);
    expect(isIos({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130', platform: 'Win32', maxTouchPoints: 0 })).toBe(false);
    expect(isIos({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
    expect(isIos({})).toBe(false);
  });
});
