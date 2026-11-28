export type Kind = 'movie' | 'series';

export const MOODS = ['Light and fun', 'Gripping', 'Emotional', 'Mind-bending'] as const;
export type Mood = (typeof MOODS)[number];

export const GENRES = [
  'Thriller',
  'Drama',
  'Comedy',
  'Action',
  'Sci-Fi',
  'Romance',
  'Animation',
  'Mystery',
  'Crime',
  'Family',
  'Horror',
] as const;

export const LANGUAGES = [
  'Hindi',
  'English',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Korean',
  'Spanish',
  'Japanese',
] as const;

/** A movie or series, from sample data or the live catalogue. */
export interface Title {
  id: string;
  kind: Kind;
  title: string;
  year: number;
  language: string;
  genres: string[];
  mood: Mood;
  /** Minutes: the film's length, or one episode's length for a series. */
  runtime: number;
  seasons?: number;
  rating: number;
  overview: string;
  cast: string;
  posterUrl?: string;
  /** Hue for the generated poster when there is no image. */
  hue: number;
  /** Services that stream it in the user's country (subscription). */
  stream: string[];
  rent: string[];
  buy: string[];
  /** Page that lists every way to watch it (JustWatch via TMDB). */
  watchLink?: string;
}

export interface Profile {
  country: string;
  services: string[];
  languages: string[];
  subtitlesOk: boolean;
  genres: string[];
  avoid: string[];
  moods: string[];
  shortOnly: boolean;
}

export interface Weights {
  genre: Record<string, number>;
  language: Record<string, number>;
  mood: Record<string, number>;
}

/** 3 = loved, 1 = liked, -2 = not for me, 0 = haven't seen. */
export type Rating = 3 | 1 | -2 | 0;

export type SkipReason = 'seen' | 'taste' | 'apps' | 'later';
