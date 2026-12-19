import { Box, Chip, Link, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router';
import { getOtherRatings, mdblistKeyRejected, takeKeyHint } from '../api/mdblist';
import { useSettings } from '../db/settings';
import { quietly, withTimeout } from '../lib/guard';
import type { MediaType } from '../lib/types';

/**
 * IMDb, Rotten Tomatoes and Letterboxd scores from MDBList, as plain text chips. Only with the user's own key; without one it
 * renders nothing at all. Loads on its own after the title page is up, and hides on any problem.
 */
export default function OtherRatings({ type, id }: { type: MediaType; id: number }) {
  const settings = useSettings();
  const key = settings?.mdblistKey ?? '';
  const query = useQuery({
    queryKey: ['mdblist', type, id, !!key],
    queryFn: () => withTimeout(quietly(() => getOtherRatings(type, id), null), 15_000, null),
    enabled: !!key,
    retry: 0,
    staleTime: Infinity,
  });
  const list = query.data ?? [];
  const rejected = query.isSuccess && !list.length && mdblistKeyRejected(key);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (rejected && takeKeyHint()) setHint(true);
  }, [rejected]);

  if (hint)
    return (
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }} data-testid="mdblist-hint">
        MDBList didn’t accept your key. Check it in <RouterLink to="/settings">Settings</RouterLink>.
      </Typography>
    );
  if (!key || !list.length) return null;
  return (
    <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }} data-testid="other-ratings">
      {list.map((r) => (
        <Chip
          key={r.source}
          size="small"
          variant="outlined"
          label={`${r.label} ${r.display}`}
          {...(r.url ? { component: 'a', href: r.url, target: '_blank', rel: 'noopener noreferrer', clickable: true } : {})}
        />
      ))}
      <Typography variant="caption" color="text.secondary">
        <Link href="https://mdblist.com" target="_blank" rel="noopener noreferrer" color="inherit">
          Data via MDBList
        </Link>
      </Typography>
    </Box>
  );
}
