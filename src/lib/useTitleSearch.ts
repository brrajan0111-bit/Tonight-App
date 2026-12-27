import { useEffect, useState } from 'react';
import { SAMPLE_TITLES } from './sampleData';
import { searchTitles } from './tmdb';
import type { Title } from './types';

/** Results for a query, a beat after typing stops. */
export function useTitleSearch(q: string, live: boolean) {
  const [state, setState] = useState<{ q: string; items: Title[]; failed?: boolean }>({ q: '', items: [] });
  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) {
      setState({ q: '', items: [] });
      return;
    }
    if (!live) {
      const t = term.toLowerCase();
      setState({ q: term, items: SAMPLE_TITLES.filter((x) => `${x.title} ${x.people.join(' ')} ${x.genres.join(' ')}`.toLowerCase().includes(t)) });
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      searchTitles(term)
        .then((items) => !cancelled && setState({ q: term, items }))
        .catch(() => !cancelled && setState({ q: term, items: [], failed: true }));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term, live]);
  return { ...state, busy: term.length >= 2 && state.q !== term };
}
