import type { Title } from './types.ts';

/** Free users get this many "Pick for me" a day. */
export const FREE_PICKS_PER_DAY = 3;

export const today = (d = new Date()) => d.toISOString().slice(0, 10);

/** "2h 14m", or seasons for a series. Empty when unknown. */
export function formatLength(t: Title): string {
  if (t.kind === 'series') {
    const s = t.seasons ?? 0;
    return [s && `${s} season${s > 1 ? 's' : ''}`, t.runtime && `${t.runtime}m episodes`].filter(Boolean).join(' · ');
  }
  if (!t.runtime) return '';
  const h = Math.floor(t.runtime / 60);
  return h ? `${h}h ${t.runtime % 60}m` : `${t.runtime}m`;
}
