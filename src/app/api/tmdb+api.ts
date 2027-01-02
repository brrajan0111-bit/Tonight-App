import { reply, tmdb } from '../../server/tmdb';

/**
 * Server-side proxy to TMDB, deployed with EAS Hosting. The app calls
 * /api/tmdb?p=/discover/movie&... and this adds the secret TMDB token, so the
 * token never ships inside the app. Only the read-only paths the app needs
 * are allowed.
 */
const ALLOWED = /^\/(discover\/(movie|tv)|(movie|tv)\/\d+(\/recommendations)?|search\/multi)$/;

export async function GET(request: Request): Promise<Response> {
  if (!process.env.TMDB_TOKEN) return reply({ error: 'Server is missing TMDB_TOKEN' }, 500);

  const params = new URL(request.url).searchParams;
  const path = params.get('p') ?? '';
  if (!ALLOWED.test(path)) return reply({ error: 'Path not allowed' }, 400);
  params.delete('p');

  const upstream = await tmdb(path, params);
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'content-type': 'application/json',
      'cache-control': upstream.ok ? 'public, max-age=3600' : 'no-store',
      'access-control-allow-origin': '*',
    },
  });
}
