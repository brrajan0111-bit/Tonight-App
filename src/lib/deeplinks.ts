/**
 * Links that open a streaming service at a title. TMDB does not give us each
 * service's own title id, so for now we open the service's search for the
 * title. These are https links: on Android and iPhone they open the service's
 * app when it is installed (if the app claims that web address), otherwise
 * the website. Exact title links come later from the Streaming Availability
 * API, which returns them per title.
 */
const SEARCH: Record<string, (q: string) => string> = {
  Netflix: (q) => `https://www.netflix.com/search?q=${q}`,
  'Prime Video': (q) => `https://www.primevideo.com/search/?phrase=${q}`,
  JioHotstar: (q) => `https://www.hotstar.com/in/explore?search_query=${q}`,
  SonyLIV: (q) => `https://www.sonyliv.com/search?searchTerm=${q}`,
  ZEE5: (q) => `https://www.zee5.com/search?q=${q}`,
  'Apple TV+': (q) => `https://tv.apple.com/search?term=${q}`,
  'Disney+': (q) => `https://www.disneyplus.com/search?q=${q}`,
  Max: (q) => `https://play.max.com/search?q=${q}`,
  Hulu: (q) => `https://www.hulu.com/search?q=${q}`,
  Peacock: (q) => `https://www.peacocktv.com/watch/search?q=${q}`,
};

export interface WatchTarget {
  url: string;
  /** True when the link goes to the exact title, false when it is a search. */
  exact: boolean;
}

export function watchTarget(service: string, title: string, fallback?: string): WatchTarget | null {
  const make = SEARCH[service];
  if (make) return { url: make(encodeURIComponent(title)), exact: false };
  if (fallback) return { url: fallback, exact: false };
  return null;
}

export const supportedServices = () => Object.keys(SEARCH);
