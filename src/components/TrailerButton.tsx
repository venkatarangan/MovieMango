import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import PlayCircleRoundedIcon from '@mui/icons-material/PlayCircleRounded';
import { Box, Button, Tooltip } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { getVideos, type TmdbVideo } from '../api/tmdb';
import { trackEvent } from '../lib/analytics';
import { quietly, withTimeout } from '../lib/guard';
import { embedUrl, pickTrailer, watchUrl } from '../lib/trailer';
import type { MediaType } from '../lib/types';

const useOnline = () => {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
};

/**
 * "▶ Watch trailer" with a player that opens right under the buttons. Nothing is loaded from YouTube until
 * the tap: no thumbnail, no embed, no YouTube address in the page. Sits in a wrapping flex row (the player takes the full width, after the other buttons).
 * Uses the trailer already in the title's details; only when there is none, asks TMDB once for more languages.
 * Renders nothing when there's no trailer or the lookup fails.
 */
export default function TrailerButton({ type, id, title, videos, lang }: { type: MediaType; id: number; title: string; videos?: TmdbVideo[]; lang?: string }) {
  const [open, setOpen] = useState(false);
  const online = useOnline();
  const appended = pickTrailer(videos, lang);
  const more = useQuery({
    queryKey: ['videos', type, id, lang ?? ''],
    queryFn: () => withTimeout(quietly(() => getVideos(type, id, lang), null), 10_000, null),
    enabled: !appended,
    retry: 0,
    staleTime: Infinity,
  });
  const trailer = appended ?? pickTrailer(more.data?.results, lang);
  if (!trailer) return null;

  return (
    <>
      <Tooltip title={online ? '' : 'You’re offline'}>
        <Box component="span" sx={{ display: 'inline-flex' }}>
          <Button
            startIcon={<PlayCircleRoundedIcon />}
            variant="outlined"
            color="inherit"
            disabled={!online}
            aria-expanded={open}
            onClick={() => {
              setOpen(true);
              trackEvent('trailer_play');
            }}
          >
            Watch trailer
          </Button>
        </Box>
      </Tooltip>
      {open && online && (
        <Box sx={{ order: 1, flexBasis: '100%', width: '100%', maxWidth: 760, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ aspectRatio: '16 / 9', width: '100%', borderRadius: '12px', overflow: 'hidden', bgcolor: '#000' }}>
            <Box
              component="iframe"
              src={embedUrl(trailer.key)}
              title={`Trailer: ${title}`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              loading="lazy"
              sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
              sx={{ width: '100%', height: '100%', border: 0, display: 'block' }}
            />
          </Box>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Button size="small" color="inherit" startIcon={<CloseRoundedIcon />} onClick={() => setOpen(false)}>
              Close trailer
            </Button>
            <Button size="small" color="inherit" href={watchUrl(trailer.key)} target="_blank" rel="noopener noreferrer" endIcon={<OpenInNewRoundedIcon />}>
              Open on YouTube
            </Button>
          </Box>
        </Box>
      )}
    </>
  );
}
