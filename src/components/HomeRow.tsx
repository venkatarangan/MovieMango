import { Box } from '@mui/material';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import SafeBoundary from './SafeBoundary';

/** Renders its children only once the row is near the screen, so rows that call TMDB wait until they're needed. */
function Lazy({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen || !ref.current) return;
    let obs: IntersectionObserver | undefined;
    try {
      obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setSeen(true);
            obs?.disconnect();
          }
        },
        { rootMargin: '400px' },
      );
      obs.observe(ref.current);
    } catch {
      setSeen(true);
    }
    return () => obs?.disconnect();
  }, [seen]);
  return seen ? <>{children}</> : <Box ref={ref} aria-hidden sx={{ height: '1px' }} />;
}

/** A Home row that can't break the page (SafeBoundary) and loads lazily. */
export default function HomeRow({ id, children }: { id: string; children: ReactNode }) {
  return (
    <SafeBoundary name={id}>
      <Lazy>{children}</Lazy>
    </SafeBoundary>
  );
}
