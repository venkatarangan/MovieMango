import EventRoundedIcon from '@mui/icons-material/EventRounded';
import { Box, Button, Card, CardActionArea, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { Link as RouterLink } from 'react-router';
import { trackEvent } from '../lib/analytics';
import { todayIso } from '../lib/episodes';
import { quietly, withTimeout } from '../lib/guard';
import { buildIcs } from '../lib/ics';
import { downloadText } from '../lib/share';
import type { UserItem } from '../lib/types';
import { airLabel, type Upcoming } from '../lib/upcoming';
import { ingestUpcoming } from '../reco/reminders';
import { followedShows, loadUpcoming, stillUnseen } from '../reco/upcoming';
import { SectionTitle } from './common';
import { Poster } from './PosterCard';
import { useToast } from './Toast';

const lineOf = (u: Upcoming) => `S${u.season} E${u.episode} · ${u.kind === 'aired' ? 'New episode out' : u.kind === 'today' ? 'Today' : airLabel(u.airDate)}`;

/** The .ics text for the episodes still to come (today and the week ahead). */
export function calendarFor(list: Upcoming[]): string {
  return buildIcs(
    list
      .filter((u) => u.kind !== 'aired')
      .map((u) => ({
        uid: `${u.tmdbId}-s${u.season}e${u.episode}@watch.mangoidiots.com`,
        date: u.airDate,
        title: `${u.title} S${u.season}E${u.episode}`,
        description: u.name ? `${u.title} S${u.season} E${u.episode}: ${u.name}` : `${u.title} season ${u.season}, episode ${u.episode}`,
        url: `https://watch.mangoidiots.com/#/title/tv/${u.tmdbId}`,
      })),
  );
}

/** "📅 This week on your shows": new episodes of shows you follow, with an "Add to calendar" file. Hidden when empty or anything fails. */
export function ThisWeekRow({ items }: { items: UserItem[] }) {
  const toast = useToast();
  const shows = useMemo(() => followedShows(items), [items]);
  const sig = shows.map((s) => s.key).sort().join(',');
  const day = todayIso();
  const query = useQuery({
    queryKey: ['this-week', day, sig],
    queryFn: () => withTimeout(quietly(() => loadUpcoming(items), []), 60_000, []),
    enabled: shows.length > 0,
    retry: 0,
    staleTime: Infinity,
  });
  const posterOf = useMemo(() => new Map(items.map((i) => [i.key, i.posterPath])), [items]);
  const list = stillUnseen(query.data ?? [], items);
  const listKey = list.map((u) => `${u.key}:${u.season}:${u.episode}`).join(',');
  useEffect(() => {
    if (list.length) void ingestUpcoming(list);
  }, [listKey]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!shows.length || !list.length) return null;
  const events = list.filter((u) => u.kind !== 'aired');

  const addToCalendar = () => {
    try {
      downloadText(calendarFor(list), 'MovieMango-episodes.ics', 'text/calendar');
      trackEvent('calendar_export', { count: events.length });
    } catch {
      toast('Couldn’t make the calendar file on this device.', 'info');
    }
  };

  return (
    <Box component="section" data-testid="this-week">
      <SectionTitle
        action={
          events.length > 0 && (
            <Button size="small" startIcon={<EventRoundedIcon />} onClick={addToCalendar}>
              Add to calendar
            </Button>
          )
        }
      >
        📅 This week on your shows
      </SectionTitle>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 1.5 }}>
        {list.map((u) => (
          <Card key={`${u.key}:${u.season}:${u.episode}`} variant="outlined" sx={{ borderRadius: '16px' }}>
            <CardActionArea component={RouterLink} to={`/title/tv/${u.tmdbId}`} sx={{ p: 1.25, display: 'flex', gap: 1.5, alignItems: 'center', justifyContent: 'flex-start' }}>
              <Box sx={{ width: 48, flexShrink: 0 }}>
                <Poster path={posterOf.get(u.key)} title="" />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600, lineHeight: 1.2 }} noWrap>
                  {u.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {lineOf(u)}
                </Typography>
                {u.name && (
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                    {u.name}
                  </Typography>
                )}
              </Box>
            </CardActionArea>
          </Card>
        ))}
      </Box>
    </Box>
  );
}
