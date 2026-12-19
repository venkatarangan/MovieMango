import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import IosShareRoundedIcon from '@mui/icons-material/IosShareRounded';
import { Box, Button, Chip, CircularProgress, FormControlLabel, Stack, Switch, Typography, useTheme } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState, SectionTitle } from '../components/common';
import PosterCard, { PosterRow } from '../components/PosterCard';
import SafeBoundary from '../components/SafeBoundary';
import { useToast } from '../components/Toast';
import { useAllItems } from '../db/items';
import { trackEvent } from '../lib/analytics';
import { drawYearCard, shareOrDownload, type ShareImageOutcome } from '../lib/shareCard';
import { buildRecap, parseRecapYear } from '../lib/yearRecap';

const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

function Big({ value, label }: { value: number | string; label: string }) {
  return (
    <Box sx={{ flex: 1, minWidth: 130, textAlign: 'center' }}>
      <Typography sx={{ fontFamily: 'Fredoka, sans-serif', fontWeight: 600, fontSize: { xs: 40, sm: 52 }, lineHeight: 1.05, color: '#27323F' }}>{value}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 600, color: '#27323F' }}>
        {label}
      </Typography>
    </Box>
  );
}

function YearBody() {
  const [params] = useSearchParams();
  const year = parseRecapYear(params.get('y'));
  const items = useAllItems();
  const toast = useToast();
  const theme = useTheme();
  const [includeBulk, setIncludeBulk] = useState(false);
  const [busy, setBusy] = useState<'share' | 'download' | null>(null);
  const recap = useMemo(() => (items ? buildRecap(items, year, { includeBulk }) : null), [items, year, includeBulk]);

  useEffect(() => {
    trackEvent('year_recap_view');
  }, []);

  if (!recap) return null;

  const make = async (mode: 'share' | 'download') => {
    setBusy(mode);
    let outcome: ShareImageOutcome = 'failed';
    try {
      const blob = await drawYearCard(recap, { dark: theme.palette.mode === 'dark' });
      if (!blob) toast('Couldn’t make the image on this device.', 'info');
      else {
        outcome = await shareOrDownload(blob, `MovieMango-${year}.png`, { downloadOnly: mode === 'download' });
        if (outcome === 'downloaded') toast('Saved the image');
        if (outcome === 'failed') toast('Couldn’t make the image on this device.', 'info');
      }
    } catch {
      toast('Couldn’t make the image on this device.', 'info');
    } finally {
      setBusy(null);
      trackEvent('year_card_share', { how: outcome });
    }
  };

  const maxMonth = Math.max(1, ...recap.months);

  return (
    <Box>
      <Typography variant="h4" component="h1" sx={{ mb: 0.5 }}>
        Your {year} in films
      </Typography>
      <Typography color="text.secondary">Made on this device from the dates you marked titles Watched.</Typography>

      {recap.count === 0 ? (
        <EmptyState emoji="🎞️" title={`Nothing marked watched in ${year} yet`}>
          <Typography variant="body2">Mark a title Watched (or tap 👍 or ❤️ after seeing it) and it shows up here, with your top genres and languages and a picture card you can share.</Typography>
        </EmptyState>
      ) : (
        <>
          <Box sx={{ mt: 2.5, p: { xs: 2, sm: 3 }, borderRadius: '20px', bgcolor: 'primary.main', display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Big value={recap.count} label={recap.count === 1 ? 'title watched' : 'titles watched'} />
            <Big value={recap.movies} label={recap.movies === 1 ? 'film' : 'films'} />
            <Big value={recap.shows} label={recap.shows === 1 ? 'show' : 'shows'} />
            {recap.hours > 0 && <Big value={recap.hours} label="hours of films (about)" />}
          </Box>

          <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
            <Button variant="contained" startIcon={busy === 'share' ? <CircularProgress size={16} color="inherit" /> : <IosShareRoundedIcon />} disabled={!!busy} onClick={() => make('share')}>
              Share as image
            </Button>
            <Button variant="outlined" color="inherit" startIcon={busy === 'download' ? <CircularProgress size={16} /> : <DownloadRoundedIcon />} disabled={!!busy} onClick={() => make('download')}>
              Download image
            </Button>
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
            The picture is drawn on your device, with no posters, and goes nowhere unless you share it.
          </Typography>

          {recap.topGenres.length > 0 && (
            <>
              <SectionTitle>Top genres</SectionTitle>
              <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1 }}>
                {recap.topGenres.map((g) => (
                  <Chip key={g.id} label={`${g.name} · ${g.count}`} />
                ))}
              </Stack>
            </>
          )}
          {recap.topLanguages.length > 0 && (
            <>
              <SectionTitle>Top languages</SectionTitle>
              <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1 }}>
                {recap.topLanguages.map((l) => (
                  <Chip key={l.code} label={`${l.name} · ${l.count}`} />
                ))}
              </Stack>
            </>
          )}

          <SectionTitle>Month by month</SectionTitle>
          <Box role="img" aria-label={`Titles watched per month: ${recap.months.join(', ')}`} sx={{ display: 'flex', gap: '6px', alignItems: 'flex-end', height: 90, maxWidth: 520 }}>
            {recap.months.map((n, i) => (
              <Box key={i} sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', height: '100%' }}>
                <Box sx={{ width: '100%', height: `${n ? Math.max(8, (n / maxMonth) * 66) : 4}px`, borderRadius: '4px', bgcolor: n ? 'primary.main' : 'action.hover' }} />
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, lineHeight: 1 }}>
                  {MONTHS[i]}
                </Typography>
              </Box>
            ))}
          </Box>

          {recap.loved.length > 0 && (
            <>
              <SectionTitle>❤️ Loved it ({recap.loved.length})</SectionTitle>
              <PosterRow>
                {recap.loved.slice(0, 12).map((i) => (
                  <PosterCard key={i.key} snap={i} />
                ))}
              </PosterRow>
            </>
          )}
        </>
      )}

      <Box sx={{ mt: 3, maxWidth: 640 }}>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          Counted from the dates you marked titles Watched, on this device or synced ones. TV shows count when you mark the whole show Watched.
        </Typography>
        {recap.bulkTotal > 0 && (
          <>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              {includeBulk
                ? `${recap.bulkTotal} title${recap.bulkTotal === 1 ? '' : 's'} you added in bulk (an import or setup) ${recap.bulkTotal === 1 ? 'is' : 'are'} included.`
                : `${recap.bulkExcluded} title${recap.bulkExcluded === 1 ? '' : 's'} you added in bulk (an import or setup) ${recap.bulkExcluded === 1 ? 'isn’t' : 'aren’t'} counted, because we don’t know when you watched ${recap.bulkExcluded === 1 ? 'it' : 'them'}.`}
            </Typography>
            <FormControlLabel control={<Switch size="small" checked={includeBulk} onChange={(_, v) => setIncludeBulk(v)} />} label={<Typography variant="caption">Include titles added in bulk</Typography>} />
          </>
        )}
        {recap.undated > 0 && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
            {recap.undated} watched title{recap.undated === 1 ? ' has' : 's have'} no date, so {recap.undated === 1 ? 'it isn’t' : 'they’re not'} counted.
          </Typography>
        )}
      </Box>
    </Box>
  );
}

export default function Year() {
  return (
    <SafeBoundary name="year" fallback={<Typography color="text.secondary">Your year couldn’t be shown.</Typography>}>
      <YearBody />
    </SafeBoundary>
  );
}
