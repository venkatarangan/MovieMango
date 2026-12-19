import { useCallback, useState } from 'react';
import { isTitleSort, type TitleSortKey } from './sortTitles';

/** "default" = the page's own order, unchanged. */
export type PageSort = TitleSortKey | 'default';

const STORE = 'mm.sort.';

export function loadPageSort(page: string): PageSort {
  try {
    const v = localStorage.getItem(STORE + page);
    return isTitleSort(v) ? v : 'default';
  } catch {
    return 'default';
  }
}

/** The sort picked on a page, remembered on this device only (localStorage; never synced to Drive). */
export function usePageSort(page: string): [PageSort, (k: PageSort) => void] {
  const [sort, setSort] = useState<PageSort>(() => loadPageSort(page));
  const set = useCallback(
    (k: PageSort) => {
      setSort(k);
      try {
        if (k === 'default') localStorage.removeItem(STORE + page);
        else localStorage.setItem(STORE + page, k);
      } catch {
        /* storage unavailable: the sort just isn't remembered */
      }
    },
    [page],
  );
  return [sort, set];
}
