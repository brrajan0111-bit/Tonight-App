import type { Mood, Profile, Rating, SkipReason, Title, Weights } from './types';

/** Builds the first taste profile from the onboarding quiz answers. */
export function seedWeights(p: Profile): Weights {
  const w: Weights = { genre: {}, language: {}, mood: {} };
  p.genres.forEach((g) => (w.genre[g] = 2));
  p.avoid.forEach((g) => (w.genre[g] = -4));
  p.languages.forEach((l) => (w.language[l] = 2));
  p.moods.forEach((m) => (w.mood[m] = 1.5));
  return w;
}

/** Moves the profile toward (amount > 0) or away from (amount < 0) a title's traits. */
export function nudge(w: Weights, t: Title, amount: number): Weights {
  const next: Weights = {
    genre: { ...w.genre },
    language: { ...w.language },
    mood: { ...w.mood },
  };
  t.genres.forEach((g) => (next.genre[g] = (next.genre[g] ?? 0) + amount));
  next.language[t.language] = (next.language[t.language] ?? 0) + amount * 0.5;
  next.mood[t.mood] = (next.mood[t.mood] ?? 0) + amount * 0.6;
  return next;
}

/** How much a rating moves the profile. */
export const RATING_WEIGHT: Record<Rating, number> = { 3: 3, 1: 1.5, [-2]: -2, 0: 0 } as Record<Rating, number>;

/** How a skip moves the profile: only "not my kind" counts against taste. */
export const SKIP_WEIGHT: Record<SkipReason, number> = { seen: 0, taste: -1.5, apps: 0, later: 0 };

export const isOnMyServices = (t: Title, p: Profile) => t.stream.some((s) => p.services.includes(s));

/** Match score for one title. Higher is a better suggestion. */
export function score(t: Title, w: Weights, p: Profile): number {
  let s = t.genres.reduce((sum, g) => sum + (w.genre[g] ?? 0), 0);
  const lw = w.language[t.language] ?? 0;
  s += lw > 0 ? lw * 1.5 : p.subtitlesOk ? -1 : -5;
  s += w.mood[t.mood] ?? 0;
  if (isOnMyServices(t, p)) s += 2.5;
  if (p.shortOnly && t.kind === 'movie' && t.runtime > 120) s -= 2;
  s += t.rating - 7.5;
  return s;
}

export interface Seen {
  ratings: Record<string, Rating>;
  hidden: string[];
}

/** Titles ranked for the For You feed, best first. */
export function rankFeed(titles: Title[], w: Weights, p: Profile, seen: Seen): Title[] {
  const hidden = new Set(seen.hidden);
  return titles
    .filter((t) => seen.ratings[t.id] === undefined && !hidden.has(t.id))
    .map((t) => ({ t, s: score(t, w, p) }))
    .filter((x) => x.s > -3)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.t);
}

export interface PickOptions {
  maxMinutes: number | null;
  mood: Mood | null;
  exclude: string[];
}

/** One title for "Pick one for me": only from the user's own services. */
export function pickOne(titles: Title[], w: Weights, p: Profile, seen: Seen, o: PickOptions): Title | null {
  const ex = new Set(o.exclude);
  const ranked = rankFeed(titles, w, p, seen).filter(
    (t) =>
      !ex.has(t.id) &&
      isOnMyServices(t, p) &&
      (o.maxMinutes === null || t.runtime <= o.maxMinutes) &&
      (o.mood === null || t.mood === o.mood),
  );
  return ranked[0] ?? null;
}

/** The one-line reason shown on each suggestion. */
export function reason(t: Title, w: Weights, loved: Title[]): string {
  const twin = loved.find((o) => o.id !== t.id && o.genres.filter((g) => t.genres.includes(g)).length >= 2);
  if (twin) return `Because you loved ${twin.title}`;
  if ((w.mood[t.mood] ?? 0) > 1.5) return `${t.mood} pick, like you asked`;
  const top = [...t.genres].sort((a, b) => (w.genre[b] ?? 0) - (w.genre[a] ?? 0))[0];
  return `Matches your taste for ${top}`;
}

/** Top liked genres, strongest first. */
export function topGenres(w: Weights, n = 6): [string, number][] {
  return Object.entries(w.genre)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

/** Free users get this many "Pick one for me" a day. */
export const FREE_PICKS_PER_DAY = 3;

export const today = (d = new Date()) => d.toISOString().slice(0, 10);

export function formatLength(t: Title): string {
  if (t.kind === 'series') {
    const s = t.seasons ?? 1;
    return `${s} season${s > 1 ? 's' : ''} · ${t.runtime}m episodes`;
  }
  return `${Math.floor(t.runtime / 60)}h ${t.runtime % 60}m`;
}

/** Guesses a mood from genres, for live titles that have none. */
export function moodFromGenres(genres: string[]): Mood {
  const has = (g: string) => genres.includes(g);
  if (has('Sci-Fi')) return 'Mind-bending';
  if (has('Thriller') || has('Crime') || has('Mystery') || has('Action') || has('Horror')) return 'Gripping';
  if (has('Comedy') || has('Animation') || has('Family')) return 'Light and fun';
  return 'Emotional';
}
