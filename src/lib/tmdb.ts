import { countryByName, normalizeProvider } from './countries.ts';
import { moodsOf } from './moods.ts';
import type { Kind, Profile, Title } from './types.ts';

/**
 * Live catalogue from TMDB. Set EXPO_PUBLIC_API_BASE (our server) or, for local
 * testing only, EXPO_PUBLIC_TMDB_TOKEN (a TMDB "API Read Access Token") to turn
 * it on; without it the app uses the built-in sample data. Where-to-watch data
 * comes from JustWatch via TMDB and must be credited in the app (see About).
 */
const TOKEN = process.env.EXPO_PUBLIC_TMDB_TOKEN ?? '';
/** Our own server (EAS Hosting) that holds the TMDB token. Preferred over TOKEN. */
export const API_BASE = (process.env.EXPO_PUBLIC_API_BASE ?? '').replace(/\/$/, '');
const BASE = 'https://api.themoviedb.org/3';
export const IMG = 'https://image.tmdb.org/t/p';

export const hasLiveData = () => API_BASE.length > 0 || TOKEN.length > 0;

const LANG_CODES: Record<string, string> = {
  Hindi: 'hi',
  English: 'en',
  Tamil: 'ta',
  Telugu: 'te',
  Malayalam: 'ml',
  Kannada: 'kn',
  Korean: 'ko',
  Spanish: 'es',
  Japanese: 'ja',
};
/** Names for languages we show but don't offer in the quiz. */
const OTHER_LANGS: Record<string, string> = {
  fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese', zh: 'Chinese', cn: 'Cantonese', bn: 'Bengali',
  mr: 'Marathi', pa: 'Punjabi', gu: 'Gujarati', ur: 'Urdu', ru: 'Russian', tr: 'Turkish', da: 'Danish',
  sv: 'Swedish', no: 'Norwegian', pl: 'Polish', th: 'Thai', id: 'Indonesian', ar: 'Arabic', fa: 'Persian',
};
const CODE_TO_LANG: Record<string, string> = {
  ...OTHER_LANGS,
  ...Object.fromEntries(Object.entries(LANG_CODES).map(([k, v]) => [v, k])),
};

const GENRE_IDS: Record<number, string[]> = {
  28: ['Action'],
  12: ['Action'],
  10759: ['Action'],
  16: ['Animation'],
  35: ['Comedy'],
  80: ['Crime'],
  99: ['Documentary'],
  18: ['Drama'],
  10751: ['Family'],
  10762: ['Family'],
  14: ['Fantasy'],
  36: ['History'],
  10752: ['History'],
  10768: ['History'],
  27: ['Horror'],
  9648: ['Mystery'],
  10749: ['Romance'],
  878: ['Sci-Fi'],
  10765: ['Sci-Fi', 'Fantasy'],
  53: ['Thriller'],
};
/** News, reality, soap and talk: not what "what should I watch tonight" means. */
const SKIP_GENRES = [10763, 10764, 10766, 10767];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Phones wait forever on a stalled connection unless told otherwise. */
async function request<T>(url: string, headers?: Record<string, string>): Promise<T> {
  for (let tries = 0; ; tries++) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 15000);
    let status = 0;
    try {
      const res = await fetch(url, { headers, signal: stop.signal });
      status = res.status;
      if (res.ok) return (await res.json()) as T;
      throw new Error(`Request failed (${status})`);
    } catch (e) {
      // Try once more, unless the answer was a clear no.
      if (tries > 0 || (status >= 400 && status < 500 && status !== 429)) throw e;
    } finally {
      clearTimeout(timer);
    }
    await wait(600);
  }
}

const get = <T>(path: string, params: Record<string, string> = {}): Promise<T> =>
  API_BASE
    ? request<T>(`${API_BASE}/api/tmdb?${new URLSearchParams({ p: path, ...params }).toString()}`)
    : request<T>(`${BASE}${path}?${new URLSearchParams(params).toString()}`, { Authorization: `Bearer ${TOKEN}`, accept: 'application/json' });

/** Titles to load at once. Our server answers 10 per request, so this is a few requests. */
const WIDE = API_BASE ? 80 : 8;

/** Runs jobs a few at a time. Failed ones are dropped. */
async function mapLimit<A, B>(items: A[], limit: number, job: (a: A) => Promise<B>): Promise<B[]> {
  const out: (B | undefined)[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        try {
          out[i] = await job(items[i]);
        } catch {
          // One missing title should not lose the rest.
        }
      }
    }),
  );
  return out.filter((x): x is B => x !== undefined);
}

export interface Item {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  original_language: string;
  genre_ids?: number[];
  vote_average: number;
  vote_count: number;
  popularity: number;
  overview?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  media_type?: string;
}

type Named = { id: number; name: string };
type Provider = { provider_name: string };

interface Details extends Item {
  genres: { id: number }[];
  runtime?: number;
  episode_run_time?: number[];
  last_episode_to_air?: { runtime?: number } | null;
  number_of_seasons?: number;
  created_by?: { name: string }[];
  keywords?: { keywords?: Named[]; results?: Named[] };
  credits?: { cast: Named[]; crew: { id: number; name: string; job: string }[] };
  recommendations?: { results: Item[] };
  videos?: { results: { site: string; type: string; key: string; official: boolean }[] };
  'watch/providers'?: { results: Record<string, { link?: string; flatrate?: Provider[]; rent?: Provider[]; buy?: Provider[] }> };
}

/** Provider names, without add-on channels sold inside another app (e.g. "X Amazon Channel"). */
const names = (list?: Provider[]) =>
  [...new Set((list ?? []).filter((p) => !/ (amazon|apple tv) channel$/i.test(p.provider_name)).map((p) => normalizeProvider(p.provider_name)))];

const genreNames = (ids: number[]) => [...new Set(ids.flatMap((g) => GENRE_IDS[g] ?? []))];
export const languageName = (code: string) => CODE_TO_LANG[code] ?? code.toUpperCase();
const yearOf = (i: Item) => Number((i.release_date ?? i.first_air_date ?? '').slice(0, 4)) || 0;

/** What a search or list result tells us, before the details are loaded. */
function lite(kind: Kind, i: Item): Title {
  const genres = genreNames(i.genre_ids ?? []);
  const moods = moodsOf(genres, []);
  return {
    id: `${kind}:${i.id}`,
    kind,
    title: i.title ?? i.name ?? 'Untitled',
    year: yearOf(i),
    language: languageName(i.original_language),
    genres,
    mood: moods[0],
    moods,
    runtime: 0,
    rating: Math.round(i.vote_average * 10) / 10,
    votes: i.vote_count,
    overview: i.overview ?? '',
    cast: '',
    posterUrl: i.poster_path ? `${IMG}/w342${i.poster_path}` : undefined,
    backdropUrl: i.backdrop_path ? `${IMG}/w780${i.backdrop_path}` : undefined,
    hue: i.id % 360,
    keywords: [],
    directors: [],
    people: [],
    recs: [],
    stream: [],
    rent: [],
    buy: [],
  };
}

interface Loaded {
  t: Title;
  /** Full list items behind t.recs, used to find candidates. */
  recs: Item[];
  /** TMDB ids for finding titles that share a director, star or theme. */
  link: { directors: number[]; stars: number[]; themes: number[]; lang: string };
}

/** Most titles our server gives in one answer. */
const BATCH = 10;
type Waiting = { id: string; retried?: boolean; done: (d: Details) => void; fail: (e: unknown) => void };
const queues = new Map<string, Waiting[]>();

/** Asks our server for many titles at once: calls made together share a request. */
const batched = (id: string, region: string) => new Promise<Details>((done, fail) => enqueue({ id, done, fail }, region));

function enqueue(x: Waiting, region: string) {
  const q = queues.get(region) ?? [];
  q.push(x);
  if (q.length > 1) return;
  queues.set(region, q);
  setTimeout(() => flush(region), 10);
}

function flush(region: string) {
  const q = queues.get(region) ?? [];
  queues.delete(region);
  for (let i = 0; i < q.length; i += BATCH) {
    const part = q.slice(i, i + BATCH);
    const ids = [...new Set(part.map((x) => x.id))].join();
    request<{ titles: Record<string, Details>; failed: string[] }>(`${API_BASE}/api/titles?${new URLSearchParams({ ids, region }).toString()}`).then(
      ({ titles, failed }) =>
        part.forEach((x) => {
          if (titles[x.id]) x.done(titles[x.id]);
          else if (failed.includes(x.id) && !x.retried) enqueue({ ...x, retried: true }, region);
          else x.fail(new Error(`No details for ${x.id}`));
        }),
      (e) => part.forEach((x) => x.fail(e)),
    );
  }
}

const parse = (id: string): [Kind, string] => id.split(':') as [Kind, string];

async function load(id: string, region: string): Promise<Loaded> {
  const [kind, num] = parse(id);
  const d = API_BASE
    ? await batched(id, region)
    : await get<Details>(`/${kind === 'movie' ? 'movie' : 'tv'}/${num}`, { append_to_response: 'credits,keywords,recommendations,videos,watch/providers' });
  const where = d['watch/providers']?.results?.[region];
  const ids = d.genres.map((g) => g.id);
  const genres = genreNames(ids);
  const tags = (d.keywords?.keywords ?? d.keywords?.results ?? []).slice(0, 24);
  const keywords = tags.map((k) => k.name.toLowerCase());
  const directors = (d.credits?.crew ?? []).filter((c) => c.job === 'Director');
  const moods = moodsOf(genres, keywords);
  const people = (d.credits?.cast ?? []).slice(0, 5).map((c) => c.name);
  const videos = (d.videos?.results ?? []).filter((v) => v.site === 'YouTube');
  const trailer = videos.find((v) => v.type === 'Trailer' && v.official) ?? videos.find((v) => v.type === 'Trailer') ?? videos.find((v) => v.type === 'Teaser');
  const recs = d.recommendations?.results ?? [];
  return {
    recs,
    link: {
      directors: directors.map((c) => c.id).slice(0, 2),
      stars: (d.credits?.cast ?? []).slice(0, 2).map((c) => c.id),
      themes: tags.map((k) => k.id).slice(0, 12),
      lang: d.original_language,
    },
    t: {
      ...lite(kind, { ...d, genre_ids: ids }),
      genres,
      mood: moods[0],
      moods,
      runtime: kind === 'movie' ? d.runtime ?? 0 : d.episode_run_time?.[0] ?? d.last_episode_to_air?.runtime ?? 0,
      seasons: d.number_of_seasons,
      keywords,
      directors: (kind === 'movie' ? directors : d.created_by ?? []).map((c) => c.name).slice(0, 3),
      people,
      cast: people.slice(0, 3).join(', '),
      trailer: trailer?.key,
      recs: recs.map((r) => `${kind}:${r.id}`),
      stream: names(where?.flatrate),
      rent: names(where?.rent),
      buy: names(where?.buy),
      watchLink: where?.link,
    },
  };
}

/** Everything we know about one title. */
export const loadTitle = (id: string, country: string): Promise<Title> => load(id, countryByName(country).code).then((x) => x.t);

const usable = (i: Item) => !!i.poster_path && !(i.genre_ids ?? []).some((g) => SKIP_GENRES.includes(g));

const discover = (kind: Kind, params: Record<string, string>) =>
  get<{ results: Item[] }>(`/discover/${kind === 'movie' ? 'movie' : 'tv'}`, params)
    .then((r) => r.results.filter(usable).map((item) => ({ kind, item })))
    .catch(() => []);

const KINDS: Kind[] = ['movie', 'series'];
const codesFor = (p: Profile) => {
  const codes = p.languages.map((l) => LANG_CODES[l]).filter(Boolean).slice(0, 5);
  return codes.length ? codes : ['en'];
};

/** Details already fetched, so learning something new only loads what's new. */
export type DetailCache = Map<string, Loaded>;

export interface PoolInput {
  profile: Profile;
  /** Favourites, most telling first. */
  seeds: string[];
  /** Titles not to look up again. */
  skip: Set<string>;
  cache: DetailCache;
  size?: number;
}

/**
 * Finds titles worth scoring. Most come from the user's favourites: what
 * people who liked them also liked, up to two steps away. The rest are
 * well-loved and current titles in the user's languages, so the feed never
 * closes in on itself.
 */
export async function loadPool({ profile, seeds, skip, cache, size = 180 }: PoolInput): Promise<Title[]> {
  const region = countryByName(profile.country).code;
  const detail = async (id: string) => {
    const key = `${region}|${id}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const x = await load(id, region);
    cache.set(key, x);
    return x;
  };
  const codes = codesFor(profile);
  const watch = { watch_region: region, with_watch_monetization_types: 'flatrate|free|ads|rent|buy' };
  const recent = new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10);

  const [seedDetails, ...lists] = await Promise.all([
    mapLimit(seeds.slice(0, 14), WIDE, detail),
    ...codes.flatMap((lang) =>
      KINDS.flatMap((kind) => {
        const big = lang === 'en' ? 1500 : 60;
        return [
          discover(kind, { ...watch, with_original_language: lang, sort_by: 'vote_average.desc', 'vote_count.gte': `${big}` }),
          discover(kind, {
            ...watch,
            with_original_language: lang,
            sort_by: 'popularity.desc',
            'vote_count.gte': '25',
            [kind === 'movie' ? 'primary_release_date.gte' : 'first_air_date.gte']: recent,
          }),
        ];
      }),
    ),
  ]);

  // Score candidates cheaply first; only the best get their details loaded.
  const cand = new Map<string, { item: Item; score: number }>();
  const add = (kind: Kind, item: Item, points: number) => {
    const id = `${kind}:${item.id}`;
    if (skip.has(id) || !usable(item) || item.vote_count < (item.original_language === 'en' ? 200 : 15)) return;
    const c = cand.get(id) ?? { item, score: 0 };
    c.score += points;
    cand.set(id, c);
  };
  const inLang = (i: Item) => codes.includes(i.original_language);
  const fromSeed = (x: Loaded, strength: number) =>
    x.recs.forEach((item, i) => {
      if (!profile.subtitlesOk && !inLang(item)) return;
      const near = item.original_language === x.link.lang ? 1 : inLang(item) ? 0.5 : 0.35;
      add(x.t.kind, item, (strength * near) / (1 + i / 12));
    });
  seedDetails.forEach((x) => fromSeed(x, 1));

  // Same director, stars or themes, in the favourite's own language. This is
  // what finds good regional titles, where "also liked" links are thin.
  const watchable = { ...watch, 'vote_count.gte': '15' };
  const kin = await Promise.all(
    seedDetails.slice(0, 8).flatMap(({ t, link }) => {
      const themed = (kind: Kind) =>
        link.themes.length
          ? discover(kind, { ...watchable, with_original_language: link.lang, with_keywords: link.themes.join('|'), sort_by: 'vote_count.desc' }).then((items) => ({ items, points: kind === t.kind ? 0.7 : 0.45 }))
          : [];
      const by = (key: string, ids: number[], points: number) =>
        ids.length ? discover('movie', { ...watchable, [key]: ids.join('|'), sort_by: 'vote_count.desc' }).then((items) => ({ items, points })) : [];
      return [themed('movie'), themed('series'), by('with_crew', link.directors, 0.8), by('with_cast', link.stars, 0.4)];
    }),
  );
  kin.flat().forEach(({ items, points }) => items.forEach(({ kind, item }, i) => add(kind, item, points / (1 + i / 12))));

  // Second step: what fans of the strongest recommendations like.
  const near = [...cand.entries()].sort((a, b) => b[1].score - a[1].score).slice(0, 24).map(([id]) => id);
  (await mapLimit(near, WIDE, detail)).forEach((x) => fromSeed(x, 0.3));

  lists.forEach((l) => l.forEach(({ kind, item }, i) => add(kind, item, (seeds.length ? 0.35 : 1) / (1 + i / 10))));
  const quality = (i: Item) => (i.vote_average * i.vote_count + 6.6 * 100) / (i.vote_count + 100) - 6.6;
  const ids = [...cand.entries()]
    .map(([id, c]) => ({ id, s: c.score * (1 + 0.25 * quality(c.item)) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, size)
    .map((x) => x.id);
  return (await mapLimit(ids, WIDE, detail)).map((x) => x.t);
}

/** Famous titles to tap in the quiz, mixed across the user's languages. */
export async function loadStarters(profile: Profile): Promise<Title[]> {
  const lists = await Promise.all(
    codesFor(profile).flatMap((lang) =>
      KINDS.map((kind) =>
        discover(kind, {
          with_original_language: lang,
          sort_by: 'vote_count.desc',
          'vote_average.gte': '6.8',
          [kind === 'movie' ? 'primary_release_date.gte' : 'first_air_date.gte']: '2000-01-01',
        }).then((l) => l.slice(0, kind === 'movie' ? 14 : 8)),
      ),
    ),
  );
  const out: Title[] = [];
  for (let i = 0; lists.some((l) => l[i]); i++) lists.forEach((l) => l[i] && out.push(lite(l[i].kind, l[i].item)));
  return out;
}

/** Titles close to one just tapped in the quiz, in the same language. */
export async function loadLike(t: Title): Promise<Title[]> {
  const [kind, num] = parse(t.id);
  const r = await get<{ results: Item[] }>(`/${kind === 'movie' ? 'movie' : 'tv'}/${num}/recommendations`);
  return r.results.filter((i) => usable(i) && languageName(i.original_language) === t.language && i.vote_count >= 60).map((i) => lite(kind, i));
}

/** Searches the whole catalogue, not just what's in the feed. */
export async function searchTitles(query: string): Promise<Title[]> {
  const r = await get<{ results: Item[] }>('/search/multi', { query, include_adult: 'false' });
  return r.results
    .filter((i) => (i.media_type === 'movie' || i.media_type === 'tv') && i.poster_path)
    .map((i) => lite(i.media_type === 'movie' ? 'movie' : 'series', i));
}
