/** Server only. Calls TMDB with the secret token. */
export async function tmdb(path: string, params: URLSearchParams): Promise<Response> {
  return fetch(`https://api.themoviedb.org/3${path}?${params.toString()}`, {
    headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}`, accept: 'application/json' },
  });
}

export const reply = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'cache-control': status === 200 ? 'public, max-age=3600' : 'no-store', 'access-control-allow-origin': '*' },
  });
