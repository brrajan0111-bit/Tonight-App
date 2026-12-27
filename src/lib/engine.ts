import type { Mood, Profile, Signal, Title } from './types.ts';

/**
 * The prediction engine. It runs on the phone and combines three different
 * ways of guessing whether someone will like a title:
 *
 *  1. Viewers alike (`crowd`): titles that people who liked your favourites
 *     also liked, found by walking the "also liked" links between titles.
 *  2. Movie DNA (`dna`): how close a title is to each of your favourites on
 *     themes, director, cast, genre, language and era. Rare traits ("con
 *     artist") count for more than common ones ("Drama").
 *  3. Your own model (`learned`): a small Bayesian logistic regression trained
 *     on every like and dislike. It learns traits you like or avoid across
 *     titles, and knows how unsure it is, which decides what to ask next.
 *
 * The three are blended with a quality score into one probability.
 */

/* ---------- DNA vectors ---------- */

type Vec = Map<string, number>;

/** How much each kind of trait says about taste. */
const TRAIT_WEIGHT: Record<string, number> = { k: 1, d: 1.5, a: 0.9, g: 0.9, m: 0.5, l: 0.5, e: 0.3, x: 0.2 };

/** Traits of a title, as "type:value" keys. */
export function traits(t: Title): string[] {
  return [
    ...t.keywords.map((k) => `k:${k}`),
    ...t.directors.map((d) => `d:${d}`),
    ...t.people.map((a) => `a:${a}`),
    ...t.genres.map((g) => `g:${g}`),
    ...t.moods.map((m) => `m:${m}`),
    `l:${t.language}`,
    `e:${Math.floor(t.year / 10) * 10}`,
    `x:${t.kind}`,
  ];
}

export function dot(a: Vec, b: Vec): number {
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  let s = 0;
  small.forEach((v, k) => (s += v * (big.get(k) ?? 0)));
  return s;
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/* ---------- Learned model ---------- */

interface Model {
  w: Vec;
  /** Precision (certainty) per trait. */
  h: Vec;
}

const PRIOR = 1.2;

/** Fits logistic regression with a Gaussian prior, then its diagonal posterior. */
function fit(rows: { x: Vec; y: number; w: number }[]): Model {
  const w: Vec = new Map();
  let bias = 0;
  const epochs = 60;
  for (let e = 0; e < epochs; e++) {
    const lr = 0.6 / (1 + e / 15);
    for (const r of rows) {
      const err = r.w * (r.y - sigmoid(bias + dot(r.x, w)));
      bias += lr * 0.3 * err;
      r.x.forEach((v, k) => {
        const old = w.get(k) ?? 0;
        w.set(k, old + lr * (err * v - (PRIOR / rows.length) * old));
      });
    }
  }
  const h: Vec = new Map();
  for (const r of rows) {
    const p = sigmoid(bias + dot(r.x, w));
    r.x.forEach((v, k) => h.set(k, (h.get(k) ?? PRIOR) + r.w * p * (1 - p) * v * v));
  }
  return { w, h };
}

/* ---------- Brain ---------- */

export interface Prediction {
  /** Chance they'll like it, 0 to 1. */
  p: number;
  /** How unsure the learned model is, about 0 (sure) to 1 (guessing). */
  unsure: number;
  /** The favourite this title is most tied to, and how strongly (0 to 1). */
  twin?: { t: Title; strength: number; crowd: number };
}

export interface Brain {
  predict: (t: Title) => Prediction;
  /** How closely two titles are related, 0 to 1. */
  related: (a: Title, b: Title) => number;
  /** How widely seen a title is within its own language, 0 to 1. */
  fame: (t: Title) => number;
  /** Traits learned from the signals, strongest first. */
  likes: LearnedTrait[];
  dislikes: LearnedTrait[];
  /** Number of signals learned from. */
  size: number;
}

export interface LearnedTrait {
  key: string;
  label: string;
  type: string;
  weight: number;
  /** How many of their titles have it. */
  count: number;
}

/** Blend of the parts, checked against the old scoring in scripts/compare.ts. */
const BLEND = { base: -1.1, crowd: 2.3, dna: 4.2, dislike: 2.6, learned: 0.8, quality: 0.8, foreign: 0.9, long: 0.6, language: 1.6, era: 0.45, fame: 1.1 };

/** Average rating pulled toward 6.6 until enough people have voted. */
export const solidRating = (t: Title) => (t.rating * t.votes + 6.6 * 150) / (t.votes + 150);

export function buildBrain(pool: Title[], signals: Signal[], profile: Profile): Brain {
  const corpus = new Map<string, Title>();
  pool.forEach((t) => corpus.set(t.id, t));
  signals.forEach((s) => corpus.set(s.t.id, s.t));

  // Rarity of each trait, and how often each title is recommended overall.
  const df = new Map<string, number>();
  const indegree = new Map<string, number>();
  corpus.forEach((t) => {
    new Set(traits(t)).forEach((k) => df.set(k, (df.get(k) ?? 0) + 1));
    t.recs.forEach((id) => indegree.set(id, (indegree.get(id) ?? 0) + 1));
  });
  const n = corpus.size;

  const cache = new Map<string, Vec>();
  const vec = (t: Title): Vec => {
    const hit = cache.get(t.id);
    if (hit) return hit;
    const v: Vec = new Map();
    let len = 0;
    for (const k of new Set(traits(t))) {
      const d = df.get(k) ?? 1;
      // A trait nothing else shares can't link titles, so it is left out.
      if (d < 2) continue;
      const x = TRAIT_WEIGHT[k[0]] * Math.log(1 + n / d);
      v.set(k, x);
      len += x * x;
    }
    len = Math.sqrt(len) || 1;
    v.forEach((x, k) => v.set(k, x / len));
    cache.set(t.id, v);
    return v;
  };

  const recRank = new Map<string, Map<string, number>>();
  const ranks = (t: Title) => {
    let r = recRank.get(t.id);
    if (!r) recRank.set(t.id, (r = new Map(t.recs.map((id, i) => [id, i]))));
    return r;
  };

  /**
   * "Also liked" link between two titles, 0 to 1. A one-way link counts for
   * little unless something else backs it up: a link back, shared neighbours
   * or similar DNA. For less-watched titles, lone links are often noise.
   */
  const crowdLink = (a: Title, b: Title): number => {
    const ra = ranks(a);
    const rb = ranks(b);
    const direct = (r: number | undefined) => (r === undefined ? 0 : 1 / (1 + r / 12));
    let shared = 0;
    ra.forEach((_, id) => {
      // Neighbours that everything points to say little about these two.
      if (rb.has(id)) shared += 1 / Math.sqrt(indegree.get(id) ?? 1);
    });
    const there = direct(ra.get(b.id));
    const back = direct(rb.get(a.id));
    const backing = clamp((there && back ? 0.6 : 0) + 0.25 * shared + 2 * dot(vec(a), vec(b)) - (a.language === b.language ? 0 : 0.2), 0, 1);
    return 1 - Math.exp(-((there + back) * (0.15 + 0.85 * backing) + 0.35 * shared));
  };

  const pos = signals.filter((s) => s.y === 1);
  const neg = signals.filter((s) => s.y === 0);

  // Titles they haven't touched act as faint "no"s, so the model learns what
  // sets their favourites apart rather than what is common everywhere.
  const touched = new Set(signals.map((s) => s.t.id));
  const background = pool.filter((t) => !touched.has(t.id));
  const step = Math.max(1, Math.floor(background.length / 80));
  const faint = background.filter((_, i) => i % step === 0);
  const totalPos = pos.reduce((a, s) => a + s.w, 0);
  const model = fit([
    ...signals.map((s) => ({ x: vec(s.t), y: s.y, w: s.w })),
    ...faint.map((t) => ({ x: vec(t), y: 0, w: Math.min(0.15, totalPos / (2 * faint.length)) })),
  ]);

  // Which languages and years their favourites come from. Picking a language in
  // the quiz says "I can watch this"; loving titles in it says a lot more.
  const langShare = new Map<string, number>();
  pos.forEach((s) => langShare.set(s.t.language, (langShare.get(s.t.language) ?? 0) + s.w));
  const langs = Math.max(1, new Set([...profile.languages, ...langShare.keys()]).size);
  const share = (l: string) => ((langShare.get(l) ?? 0) + 1.5 / langs) / (totalPos + 1.5);
  const maxShare = Math.max(...[...profile.languages, ...langShare.keys()].map(share), 1 / langs);
  const oldest = Math.min(...pos.filter((s) => s.w >= 1 && s.t.year).map((s) => s.t.year), new Date().getFullYear() - 15);

  // Compared within each language, since Hindi films get fewer votes than English ones.
  const votesBy = new Map<string, number[]>();
  corpus.forEach((t) => {
    const v = votesBy.get(t.language);
    if (v) v.push(t.votes);
    else votesBy.set(t.language, [t.votes]);
  });
  const fame = (t: Title) => {
    const v = votesBy.get(t.language);
    // Too few titles to compare with: call it average.
    return v && v.length >= 8 ? v.filter((x) => x <= t.votes).length / v.length : 0.5;
  };

  const predict = (t: Title): Prediction => {
    const v = vec(t);

    const ties = pos
      .filter((s) => s.t.id !== t.id)
      .map((s) => {
        const crowd = crowdLink(s.t, t);
        const dna = dot(vec(s.t), v);
        const trust = Math.min(1, 0.55 + 0.25 * s.w);
        return { t: s.t, crowd: crowd * trust, dna: dna * trust, strength: clamp((crowd * 0.6 + dna * 1.3) * trust, 0, 1), rawCrowd: crowd };
      });
    // The closest favourite matters most; a second and third add support.
    const top3 = (xs: number[]) => {
      const [a = 0, b = 0, c = 0] = xs.sort((x, y) => y - x);
      return 0.65 * a + 0.22 * b + 0.13 * c;
    };
    const crowd = top3(ties.map((x) => x.crowd));
    const dna = top3(ties.map((x) => x.dna));
    const dislike = Math.max(0, ...neg.map((s) => (s.t.id === t.id ? 0 : Math.min(1, s.w) * (dot(vec(s.t), v) * 0.8 + crowdLink(s.t, t) * 0.2))));

    let variance = 0;
    v.forEach((x, k) => (variance += (x * x) / (model.h.get(k) ?? PRIOR)));

    let z = BLEND.base + BLEND.crowd * crowd + BLEND.dna * dna - BLEND.dislike * dislike;
    z += BLEND.learned * clamp(dot(v, model.w), -2, 2);
    z += BLEND.quality * clamp(solidRating(t) - 6.8, -2, 1.6);
    if (!profile.languages.includes(t.language)) z -= BLEND.foreign;
    z -= BLEND.language * (1 - Math.sqrt(share(t.language) / maxShare));
    z += BLEND.fame * (fame(t) - 0.5);
    if (t.year) z -= BLEND.era * Math.min(3, Math.max(0, oldest - 8 - t.year) / 10);
    if (profile.shortOnly && t.kind === 'movie' && t.runtime > 120) z -= BLEND.long;

    const best = ties.sort((a, b) => b.strength - a.strength)[0];
    return {
      p: sigmoid(z),
      unsure: clamp(Math.sqrt(variance * PRIOR), 0, 1),
      twin: best && { t: best.t, strength: best.strength, crowd: best.rawCrowd },
    };
  };

  const learnt: LearnedTrait[] = [];
  model.w.forEach((weight, key) => {
    const type = key[0];
    if ('kdag'.includes(type)) learnt.push({ key, type, weight, label: key.slice(2), count: 0 });
  });
  // A trait is only "yours" if it shows up in something you told us about.
  const tally = (list: Signal[]) => {
    const m = new Map<string, number>();
    list.forEach((s) => new Set(traits(s.t)).forEach((k) => m.set(k, (m.get(k) ?? 0) + 1)));
    return m;
  };
  const inPos = tally(pos);
  const inNeg = tally(neg);
  // Traits seen in several titles come before one-offs.
  const pick = (seen: Map<string, number>, sign: 1 | -1) =>
    learnt
      .filter((x) => x.weight * sign > 0.02 && seen.has(x.key))
      .map((x) => ({ ...x, count: seen.get(x.key) ?? 0 }))
      .sort((a, b) => Math.min(b.count, 3) - Math.min(a.count, 3) || sign * (b.weight - a.weight));

  return {
    predict,
    fame,
    related: (a, b) => clamp(crowdLink(a, b) * 0.6 + dot(vec(a), vec(b)) * 1.3, 0, 1),
    likes: pick(inPos, 1),
    dislikes: pick(inNeg, -1),
    size: signals.length,
  };
}

/* ---------- Ranking ---------- */

export interface Ranked {
  t: Title;
  p: number;
  unsure: number;
  twin?: Prediction['twin'];
}

export const isOnMyServices = (t: Title, p: Profile) => t.stream.some((s) => p.services.includes(s));
export const canWatch = (t: Title) => t.stream.length + t.rent.length + t.buy.length > 0;

/** Every title still worth suggesting, best guess first. */
export function rank(pool: Title[], brain: Brain, profile: Profile, done: Set<string>): Ranked[] {
  return pool
    .filter(
      (t) =>
        !done.has(t.id) &&
        !t.genres.some((g) => profile.avoid.includes(g)) &&
        (profile.subtitlesOk || profile.languages.includes(t.language)),
    )
    .map((t) => ({ t, ...brain.predict(t) }))
    .sort((a, b) => b.p - a.p);
}

/** Order for the feed: the match, plus a lift for titles they can watch right now. */
export const readiness = (r: Ranked, profile: Profile) => r.p + (isOnMyServices(r.t, profile) ? 0.12 : canWatch(r.t) ? 0 : -0.25);

/** Picks a varied list: each next title should be good and unlike the ones above it. */
export function diversify(list: Ranked[], brain: Brain, score: (r: Ranked) => number, count: number, variety = 0.35): Ranked[] {
  const left = [...list].sort((a, b) => score(b) - score(a)).slice(0, count * 4);
  const out: Ranked[] = [];
  while (out.length < count && left.length) {
    let bestI = 0;
    let best = -Infinity;
    left.forEach((r, i) => {
      const twin = out.length ? Math.max(...out.map((o) => brain.related(o.t, r.t))) : 0;
      const s = score(r) - variety * twin;
      if (s > best) [best, bestI] = [s, i];
    });
    out.push(...left.splice(bestI, 1));
  }
  return out;
}

/**
 * Cards for the Swipe tab: likely hits mixed with titles the model is unsure
 * about, because an answer on those teaches it the most.
 */
export function teachingDeck(list: Ranked[], brain: Brain, count = 20): Ranked[] {
  const fame = (t: Title) => Math.min(1, Math.log10(1 + t.votes) / 4);
  return diversify(list, brain, (r) => 0.6 * r.p + 0.35 * r.unsure + 0.25 * fame(r.t), count, 0.45);
}

/* ---------- Reasons ---------- */

export interface Reason {
  icon: 'people' | 'finger-print' | 'videocam' | 'person' | 'star' | 'compass';
  text: string;
}

/** Themes too vague to be worth naming. */
export const DULL = /based on|aftercredits|duringcredits|sequel|remake|woman director|independent film|subjective|plot twist|flashback|voice over|cartoon|anime|cinematic universe|^(critical|complex|amused|excited|hilarious|suspenseful|suspense|assertive|admiring|intense|playful|bold|cheerful|dramatic|india|bollywood|mumbai|delhi)/;

/** Themes, director or stars two titles share, most telling first. */
export function sharedTraits(a: Title, b: Title) {
  return {
    themes: a.keywords.filter((k) => b.keywords.includes(k) && !DULL.test(k)),
    directors: a.directors.filter((d) => b.directors.includes(d)),
    stars: a.people.filter((x) => b.people.includes(x)),
  };
}

/** Why we suggest a title, strongest reason first. Only claims links that exist. */
export function reasons(t: Title, pred: Prediction, brain: Brain, loved: Title[]): Reason[] {
  const out: Reason[] = [];
  const twin = pred.twin;
  if (twin && twin.strength >= 0.3) {
    const s = sharedTraits(t, twin.t);
    if (s.directors.length) out.push({ icon: 'videocam', text: `From ${s.directors[0]}, who made ${twin.t.title}` });
    if (twin.crowd >= 0.3) out.push({ icon: 'people', text: `People who like ${twin.t.title} like this too` });
    if (s.themes.length) out.push({ icon: 'finger-print', text: `${cap(s.themes.slice(0, 2).join(' and '))}, like ${twin.t.title}` });
    if (s.stars.length) out.push({ icon: 'person', text: `Stars ${s.stars[0]} from ${twin.t.title}` });
  }
  if (!out.some((r) => r.icon === 'videocam')) {
    const d = t.directors.find((x) => loved.some((l) => l.id !== t.id && l.directors.includes(x)));
    if (d) out.push({ icon: 'videocam', text: `From ${d}, a director you like` });
  }
  const mine = new Set(traits(t));
  const learned = brain.likes.filter((x) => x.count >= 2 && mine.has(x.key) && x.type !== 'd' && !DULL.test(x.label) && !out.some((r) => r.text.toLowerCase().includes(x.label.toLowerCase())));
  if (learned.length) {
    const top = learned.slice(0, 2).map((x) => (x.type === 'g' ? x.label.toLowerCase() : x.label));
    out.push({ icon: 'finger-print', text: `You keep liking ${top.join(' and ')}` });
  }
  if (solidRating(t) >= 7.8) out.push({ icon: 'star', text: `Rated ${t.rating} by ${compact(t.votes)} people` });
  if (!out.length) out.push({ icon: 'compass', text: pred.unsure > 0.75 ? 'A bit outside your usual' : 'A popular choice in your languages' });
  return out.slice(0, 4);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `${n}`);

/** Match shown to people. Capped below 100 because it is a guess. */
export const matchPercent = (p: number) => Math.round(clamp(p, 0.05, 0.98) * 100);

/* ---------- Pick one ---------- */

export interface PickOptions {
  maxMinutes: number | null;
  mood: Mood | null;
  exclude: string[];
}

/** One title for "Pick for me": only from the user's own services. */
export function pickOne(list: Ranked[], profile: Profile, o: PickOptions): Ranked | null {
  const ex = new Set(o.exclude);
  return (
    list.find(
      ({ t }) =>
        !ex.has(t.id) &&
        isOnMyServices(t, profile) &&
        (o.maxMinutes === null || (t.runtime > 0 && t.runtime <= o.maxMinutes)) &&
        (o.mood === null || t.moods.includes(o.mood)),
    ) ?? null
  );
}
