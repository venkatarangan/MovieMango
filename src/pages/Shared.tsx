import { Box, CircularProgress, Typography } from '@mui/material';
import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { findByImdb, mediaTypeOf } from '../api/tmdb';
import { useToast } from '../components/Toast';
import { trackEvent } from '../lib/analytics';
import { quietly, withTimeout } from '../lib/guard';
import { parseShared } from '../lib/shared';

/** The landing page for Android's Share menu: works out what was shared and moves on (always by replacing, so Back doesn't loop). */
export default function Shared() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const target = parseShared({ title: params.get('mm_share_title'), text: params.get('mm_share_text'), url: params.get('mm_share_url') });
    trackEvent('share_target_open', { kind: target.kind });
    const toSearch = (q?: string) => navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search', { replace: true });
    (async () => {
      try {
        if (target.kind === 'title') return navigate(`/title/${target.type}/${target.id}`, { replace: true });
        if (target.kind === 'search') return toSearch(target.q);
        if (target.kind === 'imdb') {
          const found = await withTimeout(quietly(() => findByImdb(target.id), null), 10_000, null);
          const hit = found?.movie_results?.[0] ?? found?.tv_results?.[0];
          if (hit) return navigate(`/title/${mediaTypeOf(hit, found?.movie_results?.length ? 'movie' : 'tv')}/${hit.id}`, { replace: true });
          return toSearch(target.q);
        }
        toast('Couldn’t find a title in what you shared. Try typing it.', 'info');
        toSearch();
      } catch {
        toSearch();
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '50vh', textAlign: 'center', gap: 1.5 }}>
      <Box>
        <CircularProgress />
        <Typography color="text.secondary" sx={{ mt: 1.5 }}>
          Looking that up…
        </Typography>
      </Box>
    </Box>
  );
}
