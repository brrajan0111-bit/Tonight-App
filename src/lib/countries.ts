export interface Country {
  name: string;
  /** ISO 3166-1 code, used for TMDB watch regions. */
  code: string;
  services: string[];
}

export const COUNTRIES: Country[] = [
  { name: 'India', code: 'IN', services: ['Netflix', 'Prime Video', 'JioHotstar', 'SonyLIV', 'ZEE5', 'Apple TV+'] },
  { name: 'United States', code: 'US', services: ['Netflix', 'Prime Video', 'Disney+', 'Max', 'Hulu', 'Apple TV+', 'Peacock'] },
  { name: 'United Kingdom', code: 'GB', services: ['Netflix', 'Prime Video', 'Disney+', 'Apple TV+', 'NOW'] },
  { name: 'Canada', code: 'CA', services: ['Netflix', 'Prime Video', 'Disney+', 'Crave', 'Apple TV+'] },
  { name: 'Australia', code: 'AU', services: ['Netflix', 'Prime Video', 'Disney+', 'Stan', 'Apple TV+'] },
  { name: 'Germany', code: 'DE', services: ['Netflix', 'Prime Video', 'Disney+', 'WOW', 'Apple TV+'] },
  { name: 'Brazil', code: 'BR', services: ['Netflix', 'Prime Video', 'Disney+', 'Max', 'Globoplay'] },
  { name: 'Japan', code: 'JP', services: ['Netflix', 'Prime Video', 'Disney+', 'U-NEXT', 'Apple TV+'] },
];

export const countryByName = (name: string): Country =>
  COUNTRIES.find((c) => c.name === name) ?? COUNTRIES[0];

/** Maps TMDB provider names to the short names shown in the app. */
export function normalizeProvider(raw: string): string {
  const n = raw.toLowerCase();
  if (n.includes('amazon prime') || n === 'prime video') return 'Prime Video';
  if (n.includes('disney')) return 'Disney+';
  if (n.includes('hotstar')) return 'JioHotstar';
  if (n.includes('apple tv')) return 'Apple TV+';
  if (n.includes('sony')) return 'SonyLIV';
  if (n.includes('zee5')) return 'ZEE5';
  if (n === 'max' || n.includes('hbo max')) return 'Max';
  if (n.startsWith('netflix')) return 'Netflix';
  return raw;
}
