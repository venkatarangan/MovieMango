import NotificationsRoundedIcon from '@mui/icons-material/NotificationsRounded';
import { Badge, Box, Button, Drawer, IconButton, List, ListItemButton, ListItemText, SwipeableDrawer, Typography, useMediaQuery, useTheme } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { markAllRead, markRead, useInbox } from '../db/inbox';
import { useSettings } from '../db/settings';
import { trackEvent } from '../lib/analytics';
import { setAppBadgeCount } from '../lib/badge';
import { relativeTime, unreadCount, type InboxItem } from '../lib/inbox';
import { runReminders } from '../reco/reminders';
import { useAllItems } from '../db/items';
import SafeBoundary from './SafeBoundary';

function InboxList({ items, onOpen }: { items: InboxItem[]; onOpen: (i: InboxItem) => void }) {
  if (!items.length)
    return (
      <Typography color="text.secondary" sx={{ p: 3 }} data-testid="inbox-empty">
        Nothing new. MovieMango checks when you open the app.
      </Typography>
    );
  return (
    <List disablePadding data-testid="inbox-list">
      {items.map((i) => (
        <ListItemButton key={i.id} onClick={() => onOpen(i)} divider data-testid="inbox-item" data-unread={i.readAt ? 'no' : 'yes'} sx={{ alignItems: 'flex-start', gap: 1.5, py: 1.25 }}>
          <Box aria-hidden sx={{ mt: '7px', width: 10, height: 10, flexShrink: 0, borderRadius: '50%', bgcolor: i.readAt ? 'transparent' : 'secondary.main' }} />
          <ListItemText
            primary={i.title}
            secondary={`${i.body} · ${relativeTime(i.createdAt)}`}
            slotProps={{ primary: { sx: { fontWeight: i.readAt ? 400 : 700 } } }}
          />
        </ListItemButton>
      ))}
    </List>
  );
}

function InboxBellInner() {
  const settings = useSettings();
  const items = useInbox();
  const navigate = useNavigate();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const [open, setOpen] = useState(false);
  const list = items ?? [];
  const unread = unreadCount(list);
  if (!settings?.onboarded || settings.reminders === false) return null;

  const close = () => setOpen(false);
  const body = (
    <Box sx={{ width: { xs: 'auto', md: 380 }, maxWidth: '100vw', display: 'flex', flexDirection: 'column', maxHeight: { xs: '75vh', md: '100vh' }, height: { md: '100%' } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="h6" component="h2">
          Inbox
        </Typography>
        <Button size="small" disabled={!unread} onClick={() => void markAllRead()}>
          Mark all read
        </Button>
      </Box>
      <Box sx={{ overflowY: 'auto', flex: 1 }}>
        <InboxList
          items={list}
          onOpen={(i) => {
            void markRead(i.id);
            close();
            navigate(i.to);
          }}
        />
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ px: 2, py: 1.25, borderTop: 1, borderColor: 'divider' }}>
        Keeps your 20 newest. Unread items are marked read after 2 weeks.
      </Typography>
    </Box>
  );

  return (
    <>
      <IconButton
        color="inherit"
        aria-label={unread ? `Inbox, ${unread} unread` : 'Inbox'}
        onClick={() => {
          setOpen(true);
          trackEvent('inbox_open');
        }}
        sx={{ p: 1 }}
      >
        <Badge badgeContent={unread} color="secondary" max={9} invisible={!unread} data-testid="inbox-badge">
          <NotificationsRoundedIcon />
        </Badge>
      </IconButton>
      {desktop ? (
        <Drawer anchor="right" open={open} onClose={close}>
          {body}
        </Drawer>
      ) : (
        <SwipeableDrawer anchor="bottom" open={open} onOpen={() => setOpen(true)} onClose={close} disableSwipeToOpen slotProps={{ paper: { sx: { borderRadius: '16px 16px 0 0' } } }}>
          {body}
        </SwipeableDrawer>
      )}
    </>
  );
}

/** The bell in the top bar, with the unread count. If anything inside breaks, the bell simply isn't shown. */
export function InboxBell() {
  return (
    <SafeBoundary name="inbox">
      <InboxBellInner />
    </SafeBoundary>
  );
}

/**
 * No visible UI. When the app opens or comes back to the front it files what the caches hold into the inbox
 * (at most every 30 minutes), and keeps the app-icon badge in step with the unread count.
 */
export function RemindersRunner() {
  const settings = useSettings();
  const items = useAllItems();
  const inbox = useInbox();
  const latest = useRef({ settings, items });
  latest.current = { settings, items };
  const ready = !!settings && !!items;

  useEffect(() => {
    if (!ready) return;
    const go = () => {
      const { settings: s, items: i } = latest.current;
      if (s && i) void runReminders(i, s);
    };
    go();
    const onVisible = () => document.visibilityState === 'visible' && go();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [ready]);

  const on = !!settings?.onboarded && settings.reminders !== false;
  const unread = inbox ? unreadCount(inbox) : undefined;
  useEffect(() => {
    if (unread === undefined || !settings) return;
    void setAppBadgeCount(on ? unread : 0);
  }, [unread, on]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
