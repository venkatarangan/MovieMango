/** The app-icon badge (Badging API): installed Chrome/Edge, and iPhone home-screen apps once notifications are allowed. Never throws. */
export async function setAppBadgeCount(n: number): Promise<void> {
  try {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (n > 0 && typeof nav.setAppBadge === 'function') await nav.setAppBadge(n);
    else if (typeof nav.clearAppBadge === 'function') await nav.clearAppBadge();
  } catch {
    /* unsupported or not allowed: the in-app bell still shows the count */
  }
}
