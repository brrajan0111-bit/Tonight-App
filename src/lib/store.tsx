import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SAMPLE_TITLES } from './sampleData';
import { FREE_PICKS_PER_DAY, nudge, RATING_WEIGHT, seedWeights, SKIP_WEIGHT, today } from './taste';
import { hasLiveData, loadCatalog } from './tmdb';
import type { Profile, Rating, SkipReason, Title, Weights } from './types';

const KEY = 'tonight/state/v1';

export interface SavedState {
  onboarded: boolean;
  profile: Profile;
  weights: Weights;
  ratings: Record<string, Rating>;
  hidden: string[];
  watchlist: string[];
  premium: boolean;
  picks: { day: string; used: number };
}

export const DEFAULT_PROFILE: Profile = {
  country: 'India',
  services: [],
  languages: [],
  subtitlesOk: true,
  genres: [],
  avoid: [],
  moods: [],
  shortOnly: false,
};

const INITIAL: SavedState = {
  onboarded: false,
  profile: DEFAULT_PROFILE,
  weights: { genre: {}, language: {}, mood: {} },
  ratings: {},
  hidden: [],
  watchlist: [],
  premium: false,
  picks: { day: today(), used: 0 },
};

interface Store extends SavedState {
  ready: boolean;
  titles: Title[];
  live: boolean;
  byId: (id: string) => Title | undefined;
  loved: Title[];
  finishOnboarding: (profile: Profile, ratings: Record<string, Rating>) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  rate: (t: Title, r: Rating) => void;
  like: (t: Title) => void;
  skip: (t: Title, why: SkipReason) => void;
  toggleWatchlist: (t: Title) => void;
  picksLeft: number;
  usePick: () => boolean;
  setPremium: (on: boolean) => void;
  resetAll: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<SavedState>(INITIAL);
  const [ready, setReady] = useState(false);
  const [liveTitles, setLiveTitles] = useState<Title[] | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setS({ ...INITIAL, ...(JSON.parse(raw) as SavedState) });
      })
      .catch(() => {})
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
  }, [s]);

  const profileKey = `${s.profile.country}|${s.profile.languages.join(',')}`;
  useEffect(() => {
    if (!hasLiveData() || !s.onboarded) return;
    let cancelled = false;
    loadCatalog(s.profile)
      .then((t) => !cancelled && t.length > 0 && setLiveTitles(t))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Reload only when country or languages change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileKey, s.onboarded]);

  const titles = liveTitles ?? SAMPLE_TITLES;
  const byId = useCallback(
    (id: string) => titles.find((t) => t.id === id) ?? SAMPLE_TITLES.find((t) => t.id === id),
    [titles],
  );

  const store = useMemo<Store>(() => {
    const day = today();
    const used = s.picks.day === day ? s.picks.used : 0;
    const loved = Object.entries(s.ratings)
      .filter(([, r]) => r >= 1)
      .map(([id]) => byId(id))
      .filter((t): t is Title => !!t);
    return {
      ...s,
      ready,
      titles,
      live: liveTitles !== null,
      byId,
      loved,
      finishOnboarding: (profile, ratings) =>
        setS((p) => {
          let w = seedWeights(profile);
          for (const [id, r] of Object.entries(ratings)) {
            const t = byId(id);
            if (t && r !== 0) w = nudge(w, t, RATING_WEIGHT[r]);
          }
          return { ...p, onboarded: true, profile, weights: w, ratings: { ...p.ratings, ...ratings } };
        }),
      updateProfile: (patch) => setS((p) => ({ ...p, profile: { ...p.profile, ...patch } })),
      rate: (t, r) =>
        setS((p) => {
          const before = RATING_WEIGHT[p.ratings[t.id] ?? 0];
          return { ...p, ratings: { ...p.ratings, [t.id]: r }, weights: nudge(p.weights, t, RATING_WEIGHT[r] - before) };
        }),
      like: (t) => setS((p) => ({ ...p, ratings: { ...p.ratings, [t.id]: 1 }, weights: nudge(p.weights, t, 1.5) })),
      skip: (t, why) =>
        setS((p) => ({
          ...p,
          ratings: why === 'seen' ? { ...p.ratings, [t.id]: 0 } : p.ratings,
          hidden: why === 'seen' ? p.hidden : [...p.hidden, t.id],
          weights: SKIP_WEIGHT[why] ? nudge(p.weights, t, SKIP_WEIGHT[why]) : p.weights,
        })),
      toggleWatchlist: (t) =>
        setS((p) => ({
          ...p,
          watchlist: p.watchlist.includes(t.id) ? p.watchlist.filter((x) => x !== t.id) : [t.id, ...p.watchlist],
        })),
      picksLeft: s.premium ? Infinity : Math.max(0, FREE_PICKS_PER_DAY - used),
      usePick: () => {
        if (!s.premium && used >= FREE_PICKS_PER_DAY) return false;
        setS((p) => ({ ...p, picks: { day, used: used + 1 } }));
        return true;
      },
      setPremium: (on) => setS((p) => ({ ...p, premium: on })),
      resetAll: () => setS(INITIAL),
    };
  }, [s, ready, titles, liveTitles, byId]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}
