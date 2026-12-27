import { canWatch, diversify, isOnMyServices, readiness, solidRating, type Brain, type Ranked } from './engine.ts';
import type { Mood, Profile, Title } from './types.ts';

export interface Row {
  key: string;
  title: string;
  sub?: string;
  items: Ranked[];
}

export interface Home {
  hero?: Ranked;
  rows: Row[];
}

export interface HomeFilter {
  kind: 'all' | 'movie' | 'series';
  mood: Mood | null;
}

const MIN_ROW = 3;

/** Lays out the home screen. A title appears once, in the row that explains it best. */
export function buildHome(ranked: Ranked[], brain: Brain, profile: Profile, loved: Title[], f: HomeFilter): Home {
  const list = ranked.filter((r) => canWatch(r.t) && (f.kind === 'all' || r.t.kind === f.kind) && (!f.mood || r.t.moods.includes(f.mood)));
  const used = new Set<string>();
  const rows: Row[] = [];
  const free = () => list.filter((r) => !used.has(r.t.id));
  const add = (key: string, title: string, items: Ranked[], sub?: string) => {
    if (items.length < MIN_ROW) return;
    items.forEach((r) => used.add(r.t.id));
    rows.push({ key, title, sub, items });
  };
  const ready = (r: Ranked) => readiness(r, profile);

  const top = diversify(list, brain, ready, 11);
  const hero = top.shift();
  if (hero) used.add(hero.t.id);
  add('top', 'Your best matches', top.sort((a, b) => b.p - a.p));

  // One row per favourite, for the favourites with the strongest links.
  const seeds = loved
    .map((seed) => ({
      seed,
      items: free()
        .map((r) => ({ r, link: brain.related(seed, r.t) }))
        .filter((x) => x.link >= 0.3 && x.r.p >= 0.35)
        .sort((a, b) => b.link * b.r.p - a.link * a.r.p)
        .slice(0, 10),
    }))
    .filter((x) => x.items.length >= MIN_ROW)
    .sort((a, b) => b.items.reduce((s, i) => s + i.link, 0) - a.items.reduce((s, i) => s + i.link, 0));
  const seedRow = (i: number) => {
    const s = seeds[i];
    if (s) add(`seed-${s.seed.id}`, `Because you loved ${s.seed.title}`, s.items.map((x) => x.r).filter((r) => !used.has(r.t.id)));
  };

  seedRow(0);
  add('mine', 'Ready on your apps', diversify(free().filter((r) => isOnMyServices(r.t, profile)), brain, (r) => r.p, 12, 0.2), 'Nothing extra to pay');
  seedRow(1);
  add(
    'gems',
    'Hidden gems',
    free()
      .filter((r) => brain.fame(r.t) <= 0.5 && r.t.votes < (r.t.language === 'English' ? 4000 : 400) && solidRating(r.t) >= 6.8 && r.p >= 0.3)
      .slice(0, 10),
    'Loved by the few who found them',
  );
  seedRow(2);
  if (f.kind === 'all') add('binge', 'Series to get into', free().filter((r) => r.t.kind === 'series' && r.p >= 0.2).slice(0, 10));
  add('short', 'Done in under 2 hours', free().filter((r) => r.t.kind === 'movie' && r.t.runtime > 0 && r.t.runtime <= 120 && r.p >= 0.2).slice(0, 10));
  add(
    'wild',
    'Something different',
    free()
      .filter((r) => solidRating(r.t) >= 7.2)
      .sort((a, b) => b.unsure - a.unsure)
      .slice(0, 10),
    'Well rated, outside your usual',
  );
  return { hero, rows };
}
