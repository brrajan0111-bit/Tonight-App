export type Kind = 'movie' | 'series';

export const MOODS = ['Light and fun', 'Gripping', 'Emotional', 'Mind-bending'] as const;
export type Mood = (typeof MOODS)[number];

export const GENRES = [
  'Action',
  'Animation',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Thriller',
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
  /** Main mood, and every mood it fits (main one first). */
  mood: Mood;
  moods: Mood[];
  /** Minutes: the film's length, or one episode's length for a series. 0 if unknown. */
  runtime: number;
  seasons?: number;
  rating: number;
  /** How many people rated it. Tells a solid 8.0 from a lucky one. */
  votes: number;
  overview: string;
  cast: string;
  posterUrl?: string;
  backdropUrl?: string;
  /** YouTube id of the trailer. */
  trailer?: string;
  /** Hue for the generated poster when there is no image. */
  hue: number;
  /** Themes and plot elements, e.g. "coming of age". */
  keywords: string[];
  /** Directors of a film, creators of a series. */
  directors: string[];
  /** Lead cast. */
  people: string[];
  /** Ids of titles that people who liked this one also liked, closest first. */
  recs: string[];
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
  avoid: string[];
  shortOnly: boolean;
}

/** 3 = loved, 1 = liked, -2 = not for me, 0 = seen, no opinion given. */
export type Rating = 3 | 1 | -2 | 0;

export type SkipReason = 'seen' | 'taste' | 'apps' | 'later';

/** One thing the user told us about a title. The engine learns only from these. */
export interface Signal {
  t: Title;
  /** 1 = they like it, 0 = they don't. */
  y: 0 | 1;
  /** How sure we are: loving a title they've seen counts more than saving one they haven't. */
  w: number;
}
