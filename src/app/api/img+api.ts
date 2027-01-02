/**
 * Posters for phones on networks that block TMDB's picture site, which some
 * Indian providers do: /api/img?p=/w342/abc.jpg.
 */
const ALLOWED = /^\/w(92|342|780)\/[A-Za-z0-9]+\.(jpg|png)$/;

export async function GET(request: Request): Promise<Response> {
  const path = new URL(request.url).searchParams.get('p') ?? '';
  if (!ALLOWED.test(path)) return new Response('Path not allowed', { status: 400 });
  const upstream = await fetch(`https://image.tmdb.org/t/p${path}`);
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'content-type': upstream.headers.get('content-type') ?? 'image/jpeg',
      'cache-control': upstream.ok ? 'public, max-age=2592000, immutable' : 'no-store',
      'access-control-allow-origin': '*',
    },
  });
}
