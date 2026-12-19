import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { Box, Button, Skeleton, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router';
import { SectionTitle } from './common';
import { PosterRow } from './PosterCard';

/** A titled row of posters on Home. Renders nothing when `empty`. */
export default function Shelf({ title, to, children, empty, note }: { title: string; to?: string; children: ReactNode; empty?: boolean; note?: string }) {
  if (empty) return null;
  return (
    <Box component="section">
      <SectionTitle
        action={
          to && (
            <Button component={RouterLink} to={to} size="small" endIcon={<ArrowForwardRoundedIcon />}>
              See all
            </Button>
          )
        }
      >
        {title}
      </SectionTitle>
      {note && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: -1, mb: 1.5 }}>
          {note}
        </Typography>
      )}
      <PosterRow>{children}</PosterRow>
    </Box>
  );
}

export function ShelfSkeleton() {
  return (
    <PosterRow>
      {Array.from({ length: 7 }, (_, i) => (
        <Skeleton key={i} variant="rounded" sx={{ width: '100%', height: 'auto', aspectRatio: '2 / 3' }} />
      ))}
    </PosterRow>
  );
}
