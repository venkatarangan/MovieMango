import { Accordion, AccordionDetails, AccordionSummary, Box, Card, CardContent, Chip, Link, Typography } from '@mui/material';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { prettyDate, RELEASE_NOTES, type ReleaseNote } from '../lib/releaseNotes';
import { SOURCE_URL } from '../lib/appInfo';

const bullets = (r: ReleaseNote) => (
  <Box component="ul" sx={{ pl: 2.5, my: 0.5, '& li': { mb: 0.5 }, overflowWrap: 'anywhere' }}>
    {r.items.map((t) => (
      <li key={t}>
        <Typography variant="body2" component="span">{t}</Typography>
      </li>
    ))}
  </Box>
);

/** About page: the newest release in full, the two before it collapsed. Wrap in SafeBoundary where it's used. */
export default function WhatsNewBox() {
  const [latest, ...older] = RELEASE_NOTES.slice(0, 3);
  if (!latest) return null;
  return (
      <Card variant="outlined" id="whats-new" data-testid="whats-new" sx={{ borderRadius: '20px', mb: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="h6" component="h2">
              🆕 What’s new
            </Typography>
            <Chip size="small" color="primary" label={`v${latest.version}`} data-testid="whats-new-version" />
            <Typography variant="caption" color="text.secondary">
              {prettyDate(latest.date)}
            </Typography>
          </Box>
          <Typography variant="subtitle2" sx={{ mt: 1 }}>
            {latest.title}
          </Typography>
          {bullets(latest)}
          {older.map((r) => (
            <Accordion key={r.version} disableGutters elevation={0} square sx={{ mt: 0.5, bgcolor: 'transparent', '&:before': { display: 'none' }, borderTop: 1, borderColor: 'divider' }}>
              <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ px: 0, minHeight: 40, '& .MuiAccordionSummary-content': { my: 0.5, flexWrap: 'wrap', columnGap: 1, alignItems: 'baseline' } }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>v{r.version}</Typography>
                <Typography variant="body2" color="text.secondary">{r.title} · {prettyDate(r.date)}</Typography>
              </AccordionSummary>
              <AccordionDetails sx={{ px: 0, pt: 0 }}>{bullets(r)}</AccordionDetails>
            </Accordion>
          ))}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            <Link href={`${SOURCE_URL}/blob/main/CHANGELOG.md`} target="_blank" rel="noopener noreferrer">Every change</Link>
          </Typography>
        </CardContent>
      </Card>
  );
}
