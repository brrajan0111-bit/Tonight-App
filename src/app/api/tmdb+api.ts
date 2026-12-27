/**
 * Server-side proxy to TMDB, deployed with EAS Hosting. The app calls
 * /api/tmdb?p=/discover/movie&... and this adds the secret TMDB token, so the
 * token never ships inside the app. Only the read-only paths the app needs
 * are allowed.
 */
const ALLOWED = /^\/(discover\/(movie|tv)|(movie|tv)\/\d+(\/recommendations)?|search\/multi)$/;

export async function GET(request: Request): Promise<Response> {
  const token = process.env.TMDB_TOKEN;
  if (!token) return Response.json({ error: 'Server is missing TMDB_TOKEN' }, { status: 500 });

  const url = new URL(request.url);
  const path = url.searchParams.get('p') ?? '';
  if (!ALLOWED.test(path)) return Response.json({ error: 'Path not allowed' }, { status: 400 });
  url.searchParams.delete('p');

  const upstream = await fetch(`https://api.themoviedb.org/3${path}?${url.searchParams.toString()}`, {
    headers: { Authorization: `Bearer ${token}`, accept: 'application/json' },
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'content-type': 'application/json',
      'cache-control': upstream.ok ? 'public, max-age=3600' : 'no-store',
      'access-control-allow-origin': '*',
    },
  });
}
