/** One dark look, like a cinema with the lights down. Posters bring the colour. */
const colors = {
  bg: '#0a0c13',
  surface: '#141824',
  surface2: '#1f2534',
  text: '#f3f1ec',
  muted: '#9ba3b7',
  line: '#2a3145',
  accent: '#ffb23e',
  accentInk: '#1c1203',
  accentSoft: '#33260f',
  good: '#4fce8f',
  goodInk: '#04190e',
  bad: '#ff7d6b',
  scrim: 'rgba(4,5,9,0.72)',
};

export type Colors = typeof colors;

export const useColors = (): Colors => colors;

export const radius = { card: 18, poster: 12, button: 14, chip: 99 };

/** Display face for titles and headings. Body text uses the phone's own font. */
export const font = { display: 'BricolageGrotesque_800ExtraBold', heading: 'BricolageGrotesque_700Bold' };
