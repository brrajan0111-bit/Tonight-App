import type { Mood } from './types.ts';

const RULES: { mood: Mood; genres: Record<string, number>; words: RegExp }[] = [
  {
    mood: 'Light and fun',
    genres: { Comedy: 2, Animation: 1, Family: 1.2, Romance: 0.4 },
    words: /comedy|hilarious|amused|playful|feel.?good|parody|satire|friendship|buddy|wedding|whimsical|cheerful|lighthearted|road trip/,
  },
  {
    mood: 'Gripping',
    genres: { Thriller: 2, Crime: 1.5, Mystery: 1.4, Action: 1.2, Horror: 1.5, History: 0.3 },
    words: /suspense|murder|serial killer|heist|revenge|spy|terroris|investigation|survival|kidnapping|police|gangster|tense|conspiracy|whodunit|assassin|undercover/,
  },
  {
    mood: 'Emotional',
    genres: { Drama: 1.2, Romance: 1.6, Family: 0.6, History: 0.5 },
    words: /coming of age|grief|love|loss|family relationships|parent child|father|mother|inspirational|tragedy|biography|true story|heartbreak|illness|friendship|nostalgi|poverty/,
  },
  {
    mood: 'Mind-bending',
    genres: { 'Sci-Fi': 1.3, Mystery: 0.8, Fantasy: 0.3 },
    words: /time travel|time loop|parallel|multiverse|dream|surreal|psychological|twist|alternate reality|artificial intelligence|memory|amnesia|nonlinear|simulation|philosoph|dystopia|complex/,
  },
];

/** Every mood a title fits, strongest first. Always at least one. */
export function moodsOf(genres: string[], keywords: string[]): Mood[] {
  const scored = RULES.map((r) => ({
    mood: r.mood,
    s: genres.reduce((a, g) => a + (r.genres[g] ?? 0), 0) + Math.min(3, keywords.filter((k) => r.words.test(k)).length) * 0.8,
  })).sort((a, b) => b.s - a.s);
  if (scored[0].s === 0) return ['Emotional'];
  return scored.filter((x) => x.s >= 1.5 && x.s >= scored[0].s * 0.55 || x === scored[0]).map((x) => x.mood);
}
