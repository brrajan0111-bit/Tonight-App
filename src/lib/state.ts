import { PREMIUM_READY } from './config.ts';
import { LEGACY_IDS, SAMPLE_TITLES } from './sampleData.ts';
import { FREE_PICKS_PER_DAY, today } from './format.ts';
import type { Profile, Rating, Signal, SkipReason, Title } from './types.ts';

/** A guess we made before the user told us what they thought. */
export interface Guess {
  id: string;
  p: number;
  right: boolean;
}

export interface SavedState {
  onboarded: boolean;
  profile: Profile;
  ratings: Record<string, Rating>;
  /** Skipped without an opinion: "not on my apps". */
  hidden: string[];
  /** "Not tonight": hidden until the day changes. */
  snoozed: Record<string, string>;
  watchlist: string[];
  /** Everything we need to remember about titles the user touched. */
  known: Record<string, Title>;
  guesses: Guess[];
  premium: boolean;
  picks: { day: string; used: number };
}

export const DEFAULT_PROFILE: Profile = {
  country: 'India',
  services: [],
  languages: [],
  subtitlesOk: true,
  avoid: [],
  shortOnly: false,
};

export const INITIAL: SavedState = {
  onboarded: false,
  profile: DEFAULT_PROFILE,
  ratings: {},
  hidden: [],
  snoozed: {},
  watchlist: [],
  known: {},
  guesses: [],
  premium: false,
  picks: { day: today(), used: 0 },
};

/** Favourites needed before suggestions mean anything. */
export const MIN_LOVED = 3;

/** How much each answer counts when learning. */
const TRUST: Record<Rating, number> = { 3: 1.6, 1: 1, [-2]: 1.3, 0: 0 } as Record<Rating, number>;
const TRUST_SAVED = 0.5;

/** Turns what the user did into lessons for the engine, strongest and newest first. */
export function toSignals(s: Pick<SavedState, 'ratings' | 'watchlist' | 'known'>): Signal[] {
  const out: Signal[] = [];
  for (const [id, r] of Object.entries(s.ratings).reverse()) {
    const t = s.known[id];
    if (t && r !== 0) out.push({ t, y: r > 0 ? 1 : 0, w: TRUST[r] });
  }
  for (const id of s.watchlist) {
    const t = s.known[id];
    if (t && s.ratings[id] === undefined) out.push({ t, y: 1, w: TRUST_SAVED });
  }
  return out.sort((a, b) => b.w - a.w);
}

export const remember = (known: Record<string, Title>, t: Title) => {
  const old = known[t.id];
  // Never swap a full record for a bare search result.
  return old && isFull(old) && !isFull(t) ? known : { ...known, [t.id]: t };
};
export const isFull = (t: Title) => t.keywords.length + t.recs.length + t.directors.length + t.people.length > 0;

export function applyRating(p: SavedState, t: Title, r: Rating, guess?: number): SavedState {
  const first = p.ratings[t.id] === undefined && r !== 0 && guess !== undefined;
  // Re-insert so the newest rating is last.
  const { [t.id]: _, ...rest } = p.ratings;
  return {
    ...p,
    ratings: { ...rest, [t.id]: r },
    known: remember(p.known, t),
    guesses: first ? [...p.guesses, { id: t.id, p: guess, right: guess >= 0.5 === r > 0 }].slice(-50) : p.guesses,
  };
}

export function applySkip(p: SavedState, t: Title, why: SkipReason, day = today()): SavedState {
  if (why === 'taste') return applyRating(p, t, -2);
  if (why === 'seen') return applyRating(p, t, 0);
  if (why === 'later') return { ...p, snoozed: { ...p.snoozed, [t.id]: day } };
  return { ...p, hidden: [...new Set([...p.hidden, t.id])] };
}

export const toggleSaved = (p: SavedState, t: Title): SavedState => ({
  ...p,
  known: remember(p.known, t),
  watchlist: p.watchlist.includes(t.id) ? p.watchlist.filter((x) => x !== t.id) : [t.id, ...p.watchlist],
});

/** Titles that should not be suggested again (or not today). */
export const doneIds = (s: SavedState, day = today()) =>
  new Set([
    ...Object.keys(s.ratings),
    ...s.hidden,
    ...Object.entries(s.snoozed)
      .filter(([, d]) => d === day)
      .map(([id]) => id),
  ]);

export const picksLeft = (s: SavedState, day = today(), limited = PREMIUM_READY) => (s.premium || !limited ? Infinity : Math.max(0, FREE_PICKS_PER_DAY - (s.picks.day === day ? s.picks.used : 0)));

/** Carries over what version 1 saved. Its made-up sample ids become real ones. */
export function migrateV1(old: Partial<SavedState>): SavedState {
  const fix = (id: string) => LEGACY_IDS[id] ?? id;
  const ratings: Record<string, Rating> = {};
  for (const [id, r] of Object.entries(old.ratings ?? {})) {
    // In v1's quiz, 0 meant "haven't seen it", which wrongly hid the title for good.
    if (r === 0 && LEGACY_IDS[id]) continue;
    ratings[fix(id)] = r;
  }
  const watchlist = (old.watchlist ?? []).map(fix);
  const known: Record<string, Title> = {};
  for (const id of [...Object.keys(ratings), ...watchlist]) {
    const t = SAMPLE_TITLES.find((x) => x.id === id);
    if (t) known[id] = t;
  }
  const p = { ...DEFAULT_PROFILE, ...old.profile };
  return {
    ...INITIAL,
    // Ask for favourites again if there is too little to learn from.
    onboarded: !!old.onboarded && Object.values(ratings).filter((r) => r > 0).length >= MIN_LOVED,
    profile: { country: p.country, services: p.services, languages: p.languages, subtitlesOk: p.subtitlesOk, avoid: p.avoid, shortOnly: p.shortOnly },
    ratings,
    watchlist,
    known,
    premium: !!old.premium,
  };
}
