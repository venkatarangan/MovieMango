import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { Box, Button, Card, CardContent, Dialog, DialogContent, DialogTitle, IconButton, Link, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router';
import { db } from '../db';
import { useSettings, type Settings } from '../db/settings';
import { quietly, withTimeout } from '../lib/guard';
import { serviceByKey } from '../lib/providers';
import { diffSnap, serviceNames, snapFrom, type Snap } from '../lib/streamDiff';
import { lsGet, lsRemove, lsSet, ttlGet, ttlSet } from '../lib/ttlStore';
import type { UserItem } from '../lib/types';
import { useSlots } from '../lib/useSlots';
import { inTheatres, newOnYourServices } from '../reco/whatsNew';
import PosterCard from './PosterCard';
import Shelf from './Shelf';

const SHELF_SIZE = 15;
const SNAP_KEY = 'mm.streamSnap';
const SNAP_AT_KEY = 'mm.streamSnapAt';
const DIGEST_KEY = 'mm.streamDigest';
const DIGEST_TTL_MS = 7 * 24 * 3600_000;
const keyOf = (s: { type: string; tmdbId: number }) => `${s.type}:${s.tmdbId}`;

/** "📺 New on your services": films that came to streaming in India in the last month, on your services. Hidden when nothing matches or anything fails. */
export function NewOnServicesRow({ settings, hidden }: { settings: Settings; hidden: Set<string> }) {
  const day = new Date().toDateString();
  const query = useQuery({
    queryKey: ['whats-new', day, settings.services, settings.languages],
    queryFn: ({ signal }) => withTimeout(quietly(() => newOnYourServices(settings, hidden, { signal }), []), 25_000, []),
    enabled: !!settings.tmdbToken,
    retry: 0,
    staleTime: Infinity,
  });
  const list = useSlots(query.data ?? [], (x) => keyOf(x.snap), hidden, SHELF_SIZE);
  return (
    <Shelf title="📺 New on your services" note="Came to streaming in India in the last 30 days, on your services." empty={!list.length}>
      {list.map((x) => (
        <PosterCard key={keyOf(x.snap)} snap={x.snap} subtitle={x.services.map((k) => serviceByKey(k)?.name ?? k).join(' · ')} />
      ))}
    </Shelf>
  );
}

/** "🎟️ In theatres now": released in Indian cinemas in the last 8 weeks. A logo appears on a poster once it's streaming. */
export function InTheatresRow({ settings, hidden }: { settings: Settings; hidden: Set<string> }) {
  const day = new Date().toDateString();
  const query = useQuery({
    queryKey: ['in-theatres', day, settings.region, settings.languages],
    queryFn: () => withTimeout(quietly(() => inTheatres(settings), []), 15_000, []),
    enabled: !!settings.tmdbToken,
    retry: 0,
    staleTime: Infinity,
  });
  const list = useSlots(query.data ?? [], keyOf, hidden, SHELF_SIZE);
  return (
    <Shelf title="🎟️ In theatres now" note="Released in Indian cinemas in the last 8 weeks. A logo appears once it’s streaming on a service." empty={!list.length}>
      {list.map((s) => (
        <PosterCard key={keyOf(s)} snap={s} streaming="check" />
      ))}
    </Shelf>
  );
}

interface DigestLine {
  key: string;
  title: string;
  kind: 'arrived' | 'left';
  services: string[];
}

/** What changed for your saved titles since the last time Home opened. Kept (and shown) for a week, or until dismissed. */
async function updateDigest(items: UserItem[], mine: string[]): Promise<DigestLine[]> {
  const rows = await db.streaming.toArray();
  const next = snapFrom(new Map(rows.map((r) => [r.key, r])), items);
  const prev = lsGet<Snap>(SNAP_KEY);
  const { arrived, left } = diffSnap(prev, next, mine);
  lsSet(SNAP_KEY, next);
  lsSet(SNAP_AT_KEY, Date.now());
  const titleOf = new Map(items.map((i) => [i.key, i.title]));
  const lines: DigestLine[] = [
    ...arrived.map((c) => ({ ...c, kind: 'arrived' as const, title: titleOf.get(c.key) ?? c.key })),
    ...left.map((c) => ({ ...c, kind: 'left' as const, title: titleOf.get(c.key) ?? c.key })),
  ];
  if (lines.length) ttlSet(DIGEST_KEY, lines, DIGEST_TTL_MS);
  const kept = ttlGet<DigestLine[]>(DIGEST_KEY);
  return Array.isArray(kept) ? kept.filter((l) => l && typeof l.key === 'string' && Array.isArray(l.services)) : [];
}

const lineText = (l: DigestLine) => (l.kind === 'arrived' ? ` is now on ${serviceNames(l.services)}` : ` left ${serviceNames(l.services)}`);

function DigestRow({ line }: { line: DigestLine }) {
  const [type, id] = line.key.split(':');
  return (
    <Typography variant="body2" data-testid="stream-digest-line">
      {line.kind === 'arrived' ? '▲ ' : '▼ '}
      <Link component={RouterLink} to={`/title/${type}/${id}`} sx={{ fontWeight: 600 }}>
        {line.title}
      </Link>
      {lineText(line)}
    </Typography>
  );
}

/** A small card on Home: "▲ Madras Nights is now on Netflix", "▼ Starfall left Prime Video". Uses only what the app already checked, no TMDB calls. */
export function StreamDigest({ items }: { items: UserItem[] }) {
  const settings = useSettings();
  const [lines, setLines] = useState<DigestLine[]>([]);
  const [all, setAll] = useState(false);
  const mine = settings?.services;
  const ready = !!mine;
  const first = useRef(items); // compared once, when Home opens

  useEffect(() => {
    if (!ready || !mine) return;
    let off = false;
    void quietly(async () => {
      const found = await updateDigest(first.current, mine);
      if (!off) setLines(found);
    }, undefined);
    return () => {
      off = true;
    };
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!lines.length) return null;
  const dismiss = () => {
    lsRemove(DIGEST_KEY);
    setLines([]);
    setAll(false);
  };
  const shown = lines.slice(0, 3);
  const more = lines.length - shown.length;
  return (
    <Card variant="outlined" sx={{ borderRadius: '20px', mt: 3 }} data-testid="stream-digest">
      <CardContent sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', '&:last-child': { pb: 2 } }}>
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Typography variant="subtitle2" component="h2">
            Changes on your services
          </Typography>
          {shown.map((l) => (
            <DigestRow key={`${l.kind}:${l.key}`} line={l} />
          ))}
          {more > 0 && (
            <Box>
              <Button size="small" onClick={() => setAll(true)} sx={{ ml: -1 }}>
                and {more} more
              </Button>
            </Box>
          )}
          <Typography variant="caption" color="text.secondary">
            Based on titles MovieMango checked recently.
          </Typography>
        </Box>
        <IconButton size="small" aria-label="Dismiss" onClick={dismiss}>
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </CardContent>
      <Dialog open={all} onClose={() => setAll(false)} fullWidth maxWidth="xs">
        <DialogTitle>Changes on your services</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {lines.map((l) => (
            <DigestRow key={`${l.kind}:${l.key}`} line={l} />
          ))}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
