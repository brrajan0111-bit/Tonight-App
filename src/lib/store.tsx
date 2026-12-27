import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildBrain, pickOne, rank, type Brain, type PickOptions, type Ranked } from './engine';
import { today } from './format';
import { SAMPLE_TITLES } from './sampleData';
import {
  applyRating,
  applySkip,
  doneIds,
  INITIAL,
  isFull,
  migrateV1,
  picksLeft,
  remember,
  toggleSaved,
  toSignals,
  type SavedState,
} from './state';
import { hasLiveData, loadPool, loadTitle, type DetailCache } from './tmdb';
import type { Profile, Rating, SkipReason, Title } from './types';

const KEY = 'tonight/state/v2';
const KEY_V1 = 'tonight/state/v1';
const POOL_KEY = 'tonight/pool/v2';
const DAY = 864e5;

interface Store extends SavedState {
  ready: boolean;
  live: boolean;
  /** Looking for titles. The old ones stay on screen meanwhile. */
  loading: boolean;
  failed: boolean;
  retry: () => void;
  brain: Brain;
  ranked: Ranked[];
  loved: Title[];
  byId: (id: string) => Title | undefined;
  finishOnboarding: (profile: Profile, loved: Title[]) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  /** Keeps a title found outside the feed, for example in search. */
  keep: (t: Title) => void;
  rate: (t: Title, r: Rating) => void;
  skip: (t: Title, why: SkipReason) => void;
  toggleWatchlist: (t: Title) => void;
  picksLeft: number;
  /** Finds one title and uses up a pick. "limit" means no free picks are left. */
  pick: (o: PickOptions) => Title | 'none' | 'limit';
  setPremium: (on: boolean) => void;
  resetAll: () => void;
}

const Ctx = createContext<Store | null>(null);

interface SavedPool {
  key: string;
  at: number;
  titles: Title[];
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const live = hasLiveData();
  const [s, setS] = useState<SavedState>(INITIAL);
  const [ready, setReady] = useState(false);
  const [pool, setPool] = useState<SavedPool | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [extra, setExtra] = useState<Record<string, Title>>({});
  const cache = useRef<DetailCache>(new Map());
  const latest = useRef(s);
  latest.current = s;

  useEffect(() => {
    (async () => {
      try {
        const [[, raw], [, v1], [, saved]] = await AsyncStorage.multiGet([KEY, KEY_V1, POOL_KEY]);
        if (raw) setS({ ...INITIAL, ...(JSON.parse(raw) as SavedState) });
        else if (v1) setS(migrateV1(JSON.parse(v1) as Partial<SavedState>));
        if (saved && live) setPool(JSON.parse(saved) as SavedPool);
      } catch {
        // Unreadable storage: start fresh rather than crash.
      }
      setReady(true);
    })();
  }, [live]);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  }, [s, ready]);

  const signals = useMemo(() => toSignals(s), [s.ratings, s.watchlist, s.known]);
  const { country, languages, subtitlesOk } = s.profile;
  const seeds = signals.filter((x) => x.y === 1).slice(0, 14).map((x) => x.t.id);
  const poolKey = [country, languages.join(), subtitlesOk, seeds.join()].join('|');

  // Look for new titles when the favourites or the basics change.
  useEffect(() => {
    if (!live || !ready || !s.onboarded) return;
    if (pool?.key === poolKey && Date.now() - pool.at < DAY && attempt === 0) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    const timer = setTimeout(
      async () => {
        try {
          const now = latest.current;
          // Quiz taps and old ratings only have a name and poster. Fill in the rest.
          const bare = [...Object.keys(now.ratings), ...now.watchlist].filter((id) => !now.known[id] || !isFull(now.known[id]));
          const full = (await Promise.all(bare.map((id) => loadTitle(id, country).catch(() => null)))).filter((t): t is Title => !!t);
          if (cancelled) return;
          if (full.length) setS((p) => ({ ...p, known: full.reduce(remember, p.known) }));
          const titles = await loadPool({ profile: now.profile, seeds, skip: doneIds(now), cache: cache.current });
          if (cancelled) return;
          if (!titles.length) throw new Error('No titles');
          const next = { key: poolKey, at: Date.now(), titles };
          setPool(next);
          setAttempt(0);
          AsyncStorage.setItem(POOL_KEY, JSON.stringify(next)).catch(() => {});
        } catch {
          if (!cancelled) setFailed(true);
        }
        if (!cancelled) setLoading(false);
      },
      // Wait for a pause in swiping before asking for more.
      pool ? 2500 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // The key covers the seeds and the profile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolKey, ready, live, s.onboarded, attempt]);

  const titles = useMemo(() => (live ? pool?.titles ?? [] : SAMPLE_TITLES), [live, pool]);
  const index = useMemo(() => new Map([...Object.values(extra), ...Object.values(s.known), ...titles].map((t) => [t.id, t])), [titles, s.known, extra, live]);
  const byId = useCallback((id: string) => index.get(id), [index]);
  const keep = useCallback((t: Title) => setExtra((e) => ({ ...e, [t.id]: t })), []);

  const brain = useMemo(() => buildBrain(titles, signals, s.profile), [titles, signals, s.profile]);
  const ranked = useMemo(() => rank(titles, brain, s.profile, doneIds(s)), [titles, brain, s.profile, s.ratings, s.hidden, s.snoozed]);

  const store = useMemo<Store>(() => {
    const left = picksLeft(s);
    return {
      ...s,
      ready,
      live,
      loading,
      failed,
      retry: () => setAttempt((a) => a + 1),
      brain,
      ranked,
      loved: signals.filter((x) => x.y === 1 && s.ratings[x.t.id] !== undefined).map((x) => x.t),
      byId,
      finishOnboarding: (profile, loved) =>
        setS((p) => loved.reduce<SavedState>((acc, t) => (acc.ratings[t.id] === 3 ? acc : applyRating(acc, t, 3)), { ...p, onboarded: true, profile })),
      updateProfile: (patch) => setS((p) => ({ ...p, profile: { ...p.profile, ...patch } })),
      keep,
      rate: (t, r) => {
        const guess = brain.predict(t).p;
        setS((p) => applyRating(p, t, r, guess));
      },
      skip: (t, why) => setS((p) => applySkip(p, t, why)),
      toggleWatchlist: (t) => setS((p) => toggleSaved(p, t)),
      picksLeft: left,
      pick: (o) => {
        const best = pickOne(ranked, s.profile, o);
        if (!best) return 'none';
        if (left <= 0) return 'limit';
        const day = today();
        setS((p) => ({ ...p, picks: { day, used: (p.picks.day === day ? p.picks.used : 0) + 1 } }));
        return best.t;
      },
      setPremium: (on) => setS((p) => ({ ...p, premium: on })),
      resetAll: () => {
        setPool(null);
        AsyncStorage.multiRemove([POOL_KEY, KEY_V1]).catch(() => {});
        setS(INITIAL);
      },
    };
  }, [s, ready, live, loading, failed, brain, ranked, signals, byId, keep]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}
