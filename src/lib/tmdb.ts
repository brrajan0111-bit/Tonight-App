import { countryByName, normalizeProvider } from './countries';
import { moodFromGenres } from './taste';
import type { Kind, Profile, Title } from './types';

/**
 * Live catalogue from TMDB. Set EXPO_PUBLIC_API_BASE (our server) or, for local
 * testing only, EXPO_PUBLIC_TMDB_TOKEN (a TMDB "API Read
 * Access Token") in a .env file to turn it on; without it the app uses the
 * built-in sample data. Where-to-watch data comes from JustWatch via TMDB and
 * must be credited in the app (see the About screen).
 */
const TOKEN = process.env.EXPO_PUBLIC_TMDB_TOKEN ?? '';
/** Our own server (EAS Hosting) that holds the TMDB token. Preferred over TOKEN. */
const API_BASE = (process.env.EXPO_PUBLIC_API_BASE ?? '').replace(/\/$/, '');
const BASE = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/w342';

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
const CODE_TO_LANG = Object.fromEntries(Object.entries(LANG_CODES).map(([k, v]) => [v, k]));

const GENRE_IDS: Record<number, string> = {
  28: 'Action',
  12: 'Action',
  10759: 'Action',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  18: 'Drama',
  10751: 'Family',
  10762: 'Family',
  14: 'Sci-Fi',
  878: 'Sci-Fi',
  10765: 'Sci-Fi',
  27: 'Horror',
  9648: 'Mystery',
  10749: 'Romance',
  53: 'Thriller',
  10768: 'Drama',
  36: 'Drama',
};

async function get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const res = API_BASE
    ? await fetch(`${API_BASE}/api/tmdb?${new URLSearchParams({ p: path, ...params }).toString()}`)
    : await fetch(`${BASE}${path}?${new URLSearchParams(params).toString()}`, {
        headers: { Authorization: `Bearer ${TOKEN}`, accept: 'application/json' },
      });
  if (!res.ok) throw new Error(`TMDB ${res.status} on ${path}`);
  return res.json() as Promise<T>;
}

interface DiscoverItem {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  original_language: string;
  genre_ids: number[];
  vote_average: number;
  overview: string;
  poster_path: string | null;
}

interface Providers {
  results: Record<string, { link?: string; flatrate?: { provider_name: string }[]; rent?: { provider_name: string }[]; buy?: { provider_name: string }[] }>;
}

interface Details {
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  credits?: { cast: { name: string }[] };
  'watch/providers'?: Providers;
}

/** Provider names, without add-on channels sold inside another app (e.g. "X Amazon Channel"). */
const names = (list?: { provider_name: string }[]) =>
  [...new Set((list ?? []).filter((p) => !/ (amazon|apple tv) channel$/i.test(p.provider_name)).map((p) => normalizeProvider(p.provider_name)))];

async function toTitle(kind: Kind, item: DiscoverItem, region: string): Promise<Title> {
  const d = await get<Details>(`/${kind === 'movie' ? 'movie' : 'tv'}/${item.id}`, {
    append_to_response: 'credits,watch/providers',
  });
  const where = d['watch/providers']?.results?.[region];
  const genres = [...new Set(item.genre_ids.map((g) => GENRE_IDS[g]).filter(Boolean))];
  const date = item.release_date ?? item.first_air_date ?? '';
  return {
    id: `${kind}:${item.id}`,
    kind,
    title: item.title ?? item.name ?? 'Untitled',
    year: Number(date.slice(0, 4)) || 0,
    language: CODE_TO_LANG[item.original_language] ?? item.original_language.toUpperCase(),
    genres,
    mood: moodFromGenres(genres),
    runtime: kind === 'movie' ? d.runtime ?? 0 : d.episode_run_time?.[0] ?? 45,
    seasons: d.number_of_seasons,
    rating: Math.round(item.vote_average * 10) / 10,
    overview: item.overview,
    cast: (d.credits?.cast ?? []).slice(0, 3).map((c) => c.name).join(', '),
    posterUrl: item.poster_path ? `${IMG}${item.poster_path}` : undefined,
    hue: item.id % 360,
    stream: names(where?.flatrate),
    rent: names(where?.rent),
    buy: names(where?.buy),
    watchLink: where?.link,
  };
}

/** Popular titles in each of the user's languages, with where to watch. */
export async function loadCatalog(profile: Profile, perKind = 24): Promise<Title[]> {
  const region = countryByName(profile.country).code;
  const codes = profile.languages.map((l) => LANG_CODES[l]).filter(Boolean).slice(0, 4);
  const langs = codes.length ? codes : ['en'];
  // Ask per language so a smaller language (say Hindi) is not crowded out by English.
  const each = Math.max(4, Math.ceil(perKind / langs.length));
  const lists = await Promise.all(
    langs.flatMap((lang) =>
      (['movie', 'series'] as Kind[]).map(async (kind) => {
        const r = await get<{ results: DiscoverItem[] }>(`/discover/${kind === 'movie' ? 'movie' : 'tv'}`, {
          watch_region: region,
          with_watch_monetization_types: 'flatrate|rent|buy',
          with_original_language: lang,
          sort_by: 'popularity.desc',
          'vote_count.gte': '100',
        });
        return r.results.slice(0, each).map((i) => [kind, i] as [Kind, DiscoverItem]);
      }),
    ),
  );
  const settled = await Promise.allSettled(lists.flat().map(([k, i]) => toTitle(k, i, region)));
  return settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
}
