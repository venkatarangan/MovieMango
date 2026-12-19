import { useRef } from 'react';
import { fillSlots } from './slots';

/**
 * The first `size` candidates that aren't hidden. When a shown title becomes hidden (saved,
 * watched, 👎), the next candidate takes its slot and the others stay put; Undo brings it back.
 * A new list starts over.
 */
export function useSlots<T>(list: T[], key: (t: T) => string, hidden: Set<string>, size: number): T[] {
  const keys = list.map(key);
  const state = useRef({ id: '', slots: [] as string[][] });
  const id = keys.join('|');
  if (state.current.id !== id) state.current = { id, slots: [] };
  const { slots, shown } = fillSlots(state.current.slots, keys, hidden, size);
  state.current.slots = slots;
  const byKey = new Map(list.map((t, i) => [keys[i], t]));
  return shown.map((k) => byKey.get(k)!);
}
