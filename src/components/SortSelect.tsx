import { MenuItem, TextField } from '@mui/material';
import type { PageSort } from '../lib/sortPref';
import { TITLE_SORTS } from '../lib/sortTitles';

/** The one Sort dropdown. Pass your own `options` (Library adds "Recently added"), or use the shared title sorts with a "default" entry. */
export default function SortSelect<K extends string = PageSort>({ value, onChange, options, defaultLabel = 'Default order', minWidth = 170 }: { value: K; onChange: (k: K) => void; options?: { key: K; label: string }[]; defaultLabel?: string; minWidth?: number }) {
  const list = (options ?? [{ key: 'default', label: defaultLabel }, ...TITLE_SORTS]) as { key: K; label: string }[];
  return (
    <TextField select size="small" label="Sort" value={value} onChange={(e) => onChange(e.target.value as K)} sx={{ minWidth }}>
      {list.map((s) => (
        <MenuItem key={s.key} value={s.key}>
          {s.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
