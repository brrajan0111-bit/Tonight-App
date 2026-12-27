import { reply, tmdb } from '../../server/tmdb';

/**
 * Details for up to 10 titles in one answer, cut down to what the app uses:
 * /api/titles?ids=movie:1,series:2&region=IN. A phone would otherwise make
 * about 200 downloads (20 MB) to fill the home screen.
 */
/** Our host completes only 10 lookups per request. */
const MAX = 10;
const ID = /^(movie|series):\d{1,9}$/;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const pick = (o: Any, keys: string[]) => Object.fromEntries(keys.filter((k) => o?.[k] != null).map((k) => [k, o[k]]));
const ITEM = ['id', 'title', 'name', 'release_date', 'first_air_date', 'original_language', 'vote_average', 'vote_count', 'popularity', 'poster_path', 'backdrop_path'];
const providers = (l?: Any[]) => l?.map((x) => ({ provider_name: x.provider_name }));

function trim(d: Any, region: string) {
  const where = d['watch/providers']?.results?.[region];
  const tags = d.keywords?.keywords ?? d.keywords?.results ?? [];
  return {
    ...pick(d, [...ITEM, 'overview', 'runtime', 'episode_run_time', 'number_of_seasons']),
    genres: (d.genres ?? []).map((g: Any) => ({ id: g.id })),
    last_episode_to_air: d.last_episode_to_air && { runtime: d.last_episode_to_air.runtime },
    created_by: d.created_by?.map((c: Any) => ({ name: c.name })),
    keywords: { keywords: tags.slice(0, 24).map((k: Any) => pick(k, ['id', 'name'])) },
    credits: {
      cast: (d.credits?.cast ?? []).slice(0, 5).map((c: Any) => pick(c, ['id', 'name'])),
      crew: (d.credits?.crew ?? []).filter((c: Any) => c.job === 'Director').map((c: Any) => pick(c, ['id', 'name', 'job'])),
    },
    recommendations: { results: (d.recommendations?.results ?? []).map((r: Any) => ({ ...pick(r, ITEM.filter((k) => k !== 'backdrop_path')), genre_ids: r.genre_ids })) },
    videos: { results: (d.videos?.results ?? []).filter((v: Any) => v.site === 'YouTube' && /Trailer|Teaser/.test(v.type)).map((v: Any) => pick(v, ['site', 'type', 'key', 'official'])) },
    'watch/providers': { results: where ? { [region]: { link: where.link, flatrate: providers(where.flatrate), rent: providers(where.rent), buy: providers(where.buy) } } : {} },
  };
}

export async function GET(request: Request): Promise<Response> {
  if (!process.env.TMDB_TOKEN) return reply({ error: 'Server is missing TMDB_TOKEN' }, 500);
  const q = new URL(request.url).searchParams;
  const ids = [...new Set((q.get('ids') ?? '').split(','))];
  const region = q.get('region') ?? '';
  if (ids.length > MAX || !ids.every((x) => ID.test(x)) || !/^[A-Z]{2}$/.test(region)) return reply({ error: 'Bad request' }, 400);

  const params = new URLSearchParams({ append_to_response: 'credits,keywords,recommendations,videos,watch/providers' });
  const failed: string[] = [];
  const found = await Promise.all(
    ids.map(async (id) => {
      const [kind, num] = id.split(':');
      try {
        const r = await tmdb(`/${kind === 'movie' ? 'movie' : 'tv'}/${num}`, params);
        if (r.ok) return [id, trim(await r.json(), region)] as const;
        if (r.status !== 404) failed.push(id);
      } catch {
        failed.push(id);
      }
      return null;
    }),
  );
  const titles = Object.fromEntries(found.filter((x) => x !== null));
  if (failed.length === ids.length) return reply({ error: 'TMDB is not answering' }, 502);
  const res = reply({ titles, failed });
  // Don't let a bad moment be remembered.
  if (failed.length) res.headers.set('cache-control', 'no-store');
  return res;
}
