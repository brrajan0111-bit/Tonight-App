import { router } from 'expo-router';
import { pickOne } from './taste';
import type { Mood, Profile, Rating, Title, Weights } from './types';

export interface PickParams {
  max: string; // minutes or "any"
  mood: string; // a Mood or "any"
  ex: string; // comma-separated ids already shown
}

interface PickDeps {
  titles: Title[];
  weights: Weights;
  profile: Profile;
  ratings: Record<string, Rating>;
  hidden: string[];
  usePick: () => boolean;
  toast: (m: string) => void;
}

/** Runs "Pick one for me" and opens the result; returns false if nothing fits. */
export function runPick(d: PickDeps, p: PickParams, replace = false): boolean {
  const exclude = p.ex ? p.ex.split(',') : [];
  const t = pickOne(
    d.titles,
    d.weights,
    d.profile,
    { ratings: d.ratings, hidden: d.hidden },
    {
      maxMinutes: p.max === 'any' ? null : Number(p.max),
      mood: p.mood === 'any' ? null : (p.mood as Mood),
      exclude,
    },
  );
  if (!t) {
    d.toast(exclude.length ? "That's everything that fits. Try a longer time or any mood." : 'Nothing on your apps fits. Try a longer time or any mood.');
    return false;
  }
  if (!d.usePick()) {
    router.push('/premium');
    return false;
  }
  const href = {
    pathname: '/title/[id]' as const,
    params: { id: t.id, pick: '1', max: p.max, mood: p.mood, ex: [...exclude, t.id].join(',') },
  };
  if (replace) router.replace(href);
  else router.push(href);
  return true;
}
