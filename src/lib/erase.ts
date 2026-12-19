import { SNAP_AT_KEY, SNAP_KEY, DIGEST_KEY } from '../reco/digest';
import { NEW_DAY_KEY, NEW_SEEN_KEY, RAN_KEY, WHATS_NEW_KEY } from '../reco/reminders';
import { UPCOMING_KEY } from '../reco/upcoming';
import { lsRemove } from './ttlStore';

/**
 * Device-only localStorage caches that hold titles from the library (or a reminder clock tied to it). "Erase everything"
 * removes them along with the database, so Home and the reminders can't show or re-file the erased library.
 * Left alone on purpose: view preferences (`mm.sort.*`, `mm.view.*`), the MDBList pause flags (`mm.mdblist.*`) and the
 * Google token (`mm.driveToken`): none of them names a title.
 */
export const TITLE_CACHE_KEYS = [SNAP_KEY, SNAP_AT_KEY, DIGEST_KEY, UPCOMING_KEY, WHATS_NEW_KEY, RAN_KEY, NEW_SEEN_KEY, NEW_DAY_KEY];

/** Removes the title-bearing device caches. Never throws (a blocked store just means there is nothing to remove). */
export function clearTitleCaches(): void {
  for (const k of TITLE_CACHE_KEYS) lsRemove(k);
}
