/**
 * Compares the prediction engine with the app's first version (genre points)
 * on real titles, end to end. For each made-up viewer below we hide one
 * favourite at a time, let each version find and rank titles from the rest,
 * and see how high the hidden favourite comes out, if it is found at all.
 *
 *   npm run compare        (needs EXPO_PUBLIC_TMDB_TOKEN)
 *
 * The viewers are hand-written, so read this as a sanity check, not as a
 * measure of how often real people will agree.
 */
import { buildBrain, rank } from '../src/lib/engine.ts';
import { loadPool, loadTitle, searchTitles, type DetailCache } from '../src/lib/tmdb.ts';
import type { Profile, Signal, Title } from '../src/lib/types.ts';

const VIEWERS: { name: string; languages: string[]; loves: string[]; hates: string[] }[] = [
  { name: 'Hirani-style comedy drama', languages: ['Hindi'], loves: ['3 Idiots', 'PK', 'Munna Bhai M.B.B.S.', 'Taare Zameen Par', 'Chhichhore', 'Hindi Medium'], hates: ['Raaz'] },
  { name: 'Hindi twisty thrillers', languages: ['Hindi'], loves: ['Drishyam', 'Andhadhun', 'Kahaani', 'Talaash', 'Badla', 'A Wednesday!'], hates: ['Housefull'] },
  { name: 'Friendship and travel', languages: ['Hindi', 'English'], loves: ['Zindagi Na Milegi Dobara', 'Dil Chahta Hai', 'Yeh Jawaani Hai Deewani', 'Tamasha', 'Queen', 'Dil Dhadakne Do'], hates: ['Gangs of Wasseypur - Part 1'] },
  { name: 'Small-town series', languages: ['Hindi'], loves: ['Panchayat', 'Gullak', 'Kota Factory', 'TVF Pitchers', 'Aspirants', 'Yeh Meri Family'], hates: ['Sacred Games'] },
  { name: 'Hindi crime series', languages: ['Hindi'], loves: ['Mirzapur', 'Sacred Games', 'The Family Man', 'Paatal Lok', 'Delhi Crime', 'Asur'], hates: ['Gullak'] },
  { name: 'South action', languages: ['Tamil', 'Telugu', 'Kannada'], loves: ['Vikram', 'Kaithi', 'Leo', 'K.G.F: Chapter 1', 'Pushpa: The Rise - Part 1', 'RRR'], hates: ['96'] },
  { name: 'Malayalam slice of life', languages: ['Malayalam'], loves: ['Kumbalangi Nights', 'Premam', 'Bangalore Days', 'Maheshinte Prathikaaram', 'Hridayam', 'Charlie'], hates: ['Marco'] },
  { name: 'Big-idea sci-fi', languages: ['English'], loves: ['Interstellar', 'Inception', 'Arrival', 'Blade Runner 2049', 'The Martian', 'Ex Machina'], hates: ['The Notebook'] },
  { name: 'Clever whodunits', languages: ['English'], loves: ['Knives Out', 'Glass Onion: A Knives Out Mystery', 'Murder on the Orient Express', 'See How They Run', 'Gone Girl', 'The Nice Guys'], hates: ['Transformers'] },
  { name: 'Animated family', languages: ['English'], loves: ['Coco', 'Inside Out', 'Up', 'Ratatouille', 'Soul', 'Encanto'], hates: ['Saw'] },
  { name: 'Korean thrillers', languages: ['Korean', 'English'], loves: ['Parasite', 'Oldboy', 'Memories of Murder', 'The Handmaiden', 'Train to Busan', 'I Saw the Devil'], hates: ['Mean Girls'] },
  { name: 'Prestige crime series', languages: ['English'], loves: ['Breaking Bad', 'Better Call Saul', 'Ozark', 'Narcos', 'True Detective', 'Fargo'], hates: ['Friends'] },
];

/** The first version's scoring, kept here only for this comparison. */
function oldRank(pool: Title[], train: Signal[], v: Profile): Title[] {
  const g: Record<string, number> = {};
  const l: Record<string, number> = Object.fromEntries(v.languages.map((x) => [x, 2]));
  const m: Record<string, number> = {};
  for (const s of train) {
    const a = s.y ? 3 : -2;
    s.t.genres.forEach((x) => (g[x] = (g[x] ?? 0) + a));
    l[s.t.language] = (l[s.t.language] ?? 0) + a * 0.5;
    m[s.t.mood] = (m[s.t.mood] ?? 0) + a * 0.6;
  }
  const score = (t: Title) => t.genres.reduce((a, x) => a + (g[x] ?? 0), 0) + ((l[t.language] ?? 0) > 0 ? l[t.language] * 1.5 : -1) + (m[t.mood] ?? 0) + t.rating - 7.5;
  return [...pool].sort((a, b) => score(b) - score(a));
}

// The same lists are asked for again and again here, so remember the answers.
const direct = globalThis.fetch;
const seenUrls = new Map<string, Promise<Response>>();
globalThis.fetch = async (url, init) => {
  const key = String(url);
  if (!seenUrls.has(key)) seenUrls.set(key, direct(url, init));
  return (await seenUrls.get(key)!).clone();
};

const cache: DetailCache = new Map();
const find = async (name: string, langs: string[]) => {
  const all = await searchTitles(name);
  const same = all.filter((t) => t.title.toLowerCase() === name.toLowerCase());
  const pick = (same.length ? same : all).sort((a, b) => Number(langs.includes(b.language)) - Number(langs.includes(a.language)) || b.votes - a.votes)[0];
  if (!pick) throw new Error(`Not found: ${name}`);
  return loadTitle(pick.id, 'India');
};

const people = await Promise.all(
  VIEWERS.map(async (v) => {
    const profile: Profile = { country: 'India', services: [], languages: v.languages, subtitlesOk: true, avoid: [], shortOnly: false };
    const loves = await Promise.all(v.loves.map((x) => find(x, v.languages)));
    const hates = await Promise.all(v.hates.map((x) => find(x, v.languages)));
    return { ...v, profile, loves, hates };
  }),
);

/** What version 1 loaded: popular titles in the viewer's languages, whatever they loved. */
const popular = new Map<string, Promise<Title[]>>();
function oldPool(langs: string[]): Promise<Title[]> {
  const key = langs.join();
  if (!popular.has(key)) popular.set(key, loadPopular(langs));
  return popular.get(key)!;
}
async function loadPopular(langs: string[]): Promise<Title[]> {
  const each = Math.ceil(24 / langs.length);
  const ids: string[] = [];
  for (const lang of langs)
    for (const kind of ['movie', 'tv']) {
      const q = new URLSearchParams({ watch_region: 'IN', with_watch_monetization_types: 'flatrate|rent|buy', with_original_language: CODES[lang], sort_by: 'popularity.desc', 'vote_count.gte': '100' });
      const r = await fetch(`https://api.themoviedb.org/3/discover/${kind}?${q}`, { headers: { Authorization: `Bearer ${process.env.EXPO_PUBLIC_TMDB_TOKEN}` } });
      ids.push(...((await r.json()) as { results: { id: number }[] }).results.slice(0, each).map((x) => `${kind === 'movie' ? 'movie' : 'series'}:${x.id}`));
    }
  return Promise.all(ids.map((id) => loadTitle(id, 'India')));
}
const CODES: Record<string, string> = { Hindi: 'hi', English: 'en', Tamil: 'ta', Telugu: 'te', Kannada: 'kn', Malayalam: 'ml', Korean: 'ko' };

/** Position of the hidden favourite, or "-" when it was never even considered. */
const place = (list: Title[], id: string) => list.findIndex((t) => t.id === id) + 1 || Infinity;
const show = (xs: number[]) => xs.map((x) => (x === Infinity ? '-' : x)).join(', ');

const totals = { old: [] as number[], now: [] as number[] };
for (const p of people) {
  const old: number[] = [];
  const now: number[] = [];
  let last: string[] = [];
  for (const hidden of p.loves) {
    const train: Signal[] = [
      ...p.loves.filter((t) => t !== hidden).map((t) => ({ t, y: 1 as const, w: 1.6 })),
      ...p.hates.map((t) => ({ t, y: 0 as const, w: 1.3 })),
    ];
    const done = new Set(train.map((s) => s.t.id));
    const seeds = train.filter((s) => s.y).map((s) => s.t.id);
    const before = (await oldPool(p.languages)).filter((t) => !done.has(t.id));
    old.push(place(oldRank(before, train, p.profile), hidden.id));
    const pool = await loadPool({ profile: p.profile, seeds, skip: done, cache });
    const ranked = rank(pool, buildBrain(pool, train, p.profile), p.profile, done);
    now.push(place(ranked.map((r) => r.t), hidden.id));
    last = ranked.slice(0, 8).map((r) => `${r.t.title} ${Math.round(r.p * 100)}%`);
  }
  totals.old.push(...old);
  totals.now.push(...now);
  console.log(`${p.name}\n  first version: ${show(old)}\n  new engine:    ${show(now)}\n  top now: ${last.join(', ')}`);
}
const top = (xs: number[], n: number) => `${xs.filter((x) => x <= n).length} of ${xs.length}`;
for (const k of ['old', 'now'] as const) console.log(`\n${k === 'old' ? 'First version' : 'New engine'}: hidden favourite in the top 10 for ${top(totals[k], 10)}, top 20 for ${top(totals[k], 20)}, found at all for ${top(totals[k], 9999)}`);
