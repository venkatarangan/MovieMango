import { Box } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { getCollection, snapshotFromList, type TmdbListItem } from '../api/tmdb';
import { positionOf, orderParts, partSubtitle } from '../lib/franchise';
import { quietly, withTimeout } from '../lib/guard';
import { todayIso } from '../lib/episodes';
import { SectionTitle } from './common';
import PosterCard, { PosterRow } from './PosterCard';
import { useSavedItem } from './TitleActions';

function Part({ part, current, today }: { part: TmdbListItem; current: boolean; today: string }) {
  const snap = snapshotFromList(part, 'movie');
  const saved = useSavedItem(snap);
  return (
    <Box data-testid="franchise-part" data-current={current || undefined} sx={{ borderRadius: '16px', p: '3px', border: '2px solid', borderColor: current ? 'primary.main' : 'transparent' }}>
      <PosterCard snap={snap} subtitle={partSubtitle(part, saved, today)} />
    </Box>
  );
}

/** "Part 2 of 3" and the films of the series in release order. Shows nothing if the lookup fails or there's only one film. */
export default function FranchiseRow({ collection, currentId }: { collection: { id: number; name: string }; currentId: number }) {
  const query = useQuery({
    queryKey: ['collection', collection.id],
    queryFn: () => withTimeout(quietly(() => getCollection(collection.id), null), 12_000, null),
    retry: 0,
    staleTime: Infinity,
  });
  const parts = useMemo(() => orderParts(query.data?.parts), [query.data]);
  const pos = positionOf(parts, currentId);
  if (query.isError || parts.length < 2) return null;
  const today = todayIso();
  return (
    <>
      <SectionTitle>{pos ? `${query.data?.name || collection.name}: part ${pos.index + 1} of ${pos.total}` : query.data?.name || collection.name}</SectionTitle>
      <PosterRow>
        {parts.map((p) => (
          <Part key={p.id} part={p} current={p.id === currentId} today={today} />
        ))}
      </PosterRow>
    </>
  );
}
