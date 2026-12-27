import { DULL, type Brain } from './engine.ts';

/** The learned taste in plain words, strongest first. */
export function tasteSummary(brain: Brain) {
  const words = (list: Brain['likes'], types: string, n: number) =>
    [...new Set(list.filter((x) => types.includes(x.type) && !DULL.test(x.label)).map((x) => x.label.charAt(0).toUpperCase() + x.label.slice(1)))].slice(0, n);
  const themes = words(brain.likes, 'kg', 10);
  // "Comedy" can be both a genre and a theme. Don't say they like and skip it.
  const avoid = words(brain.dislikes, 'kg', 12).filter((w) => !brain.likes.some((l) => l.label.toLowerCase() === w.toLowerCase()));
  return { themes, people: words(brain.likes, 'da', 6), avoid: avoid.slice(0, 6) };
}
