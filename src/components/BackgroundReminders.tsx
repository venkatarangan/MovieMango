import { Box, FormControlLabel, Switch, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { saveSettings, type Settings } from '../db/settings';
import { trackEvent } from '../lib/analytics';
import { quietly, withTimeout } from '../lib/guard';
import { isInstalledPwa, isIos } from '../lib/pwa';
import { useToast } from './Toast';

interface PeriodicSync {
  register: (tag: string, opts?: { minInterval?: number }) => Promise<void>;
  unregister: (tag: string) => Promise<void>;
}
type Reg = ServiceWorkerRegistration & { periodicSync?: PeriodicSync };

const TAG = 'mm-episodes';
const HOURS_12 = 12 * 3600_000;
const NOT_HERE = 'Background checks aren’t available here; MovieMango checks when you open it.';

/** The service worker registration, if this browser can run periodic background checks (Android Chrome, installed app). */
async function periodicRegistration(): Promise<Reg | null> {
  if (!isInstalledPwa() || isIos() || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  const reg = await withTimeout(
    quietly<Reg | null>(async () => (await navigator.serviceWorker.ready) as Reg, null),
    3000,
    null,
  );
  return reg && reg.periodicSync && typeof reg.periodicSync.register === 'function' ? reg : null;
}

/**
 * Settings → Reminders: the optional background check (installed Android Chrome only). Turning it on is the only place the app
 * ever asks for notification permission, and only because the person tapped this switch. Every step is guarded.
 */
export default function BackgroundReminders({ settings }: { settings: Settings }) {
  const toast = useToast();
  const [reg, setReg] = useState<Reg | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let off = false;
    void periodicRegistration().then((r) => !off && setReg(r));
    return () => {
      off = true;
    };
  }, []);

  if (reg === undefined) return null;
  if (!reg)
    return (
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        {NOT_HERE}
      </Typography>
    );

  const turnOn = async () => {
    setBusy(true);
    let ok = false;
    try {
      // Only now, because of this tap, ask whether notifications are allowed. "No" is fine: the inbox and badge still update.
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') await Notification.requestPermission();
      await reg.periodicSync!.register(TAG, { minInterval: HOURS_12 });
      const status = await navigator.permissions.query({ name: 'periodic-background-sync' as PermissionName });
      ok = status.state === 'granted';
      if (!ok) await reg.periodicSync!.unregister(TAG).catch(() => undefined);
    } catch {
      ok = false;
    }
    await saveSettings({ remindersBackground: ok });
    trackEvent('reminders_set', { on: settings.reminders, background: ok });
    if (!ok) toast('This phone doesn’t allow background checks for MovieMango. The inbox still updates when you open it.', 'info');
    setBusy(false);
  };

  const turnOff = async () => {
    setBusy(true);
    await quietly(() => reg.periodicSync!.unregister(TAG), undefined);
    await saveSettings({ remindersBackground: false });
    trackEvent('reminders_set', { on: settings.reminders, background: false });
    setBusy(false);
  };

  return (
    <Box sx={{ mt: 1 }}>
      <FormControlLabel
        control={<Switch checked={settings.remindersBackground} disabled={busy || !settings.reminders} onChange={(e) => void (e.target.checked ? turnOn() : turnOff())} />}
        label="Check for new episodes in the background (Android app)"
      />
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 6, mt: -0.5 }}>
        Chrome decides how often, at most about twice a day (often less), and only when your phone is online. It asks TMDB (with your key) about up to 10 of your shows. A notification shows only if you allow it.
      </Typography>
    </Box>
  );
}
