import { useColorScheme } from 'react-native';

const light = {
  bg: '#eef0f5',
  surface: '#ffffff',
  surface2: '#e4e7ef',
  text: '#171a24',
  muted: '#5d6375',
  line: '#d3d7e2',
  accent: '#e0902a',
  accentInk: '#1a1206',
  accentSoft: '#fbe8cc',
  good: '#2f8f5b',
  bad: '#c2453a',
  scrim: 'rgba(0,0,0,0.45)',
};

const dark: typeof light = {
  bg: '#0f1118',
  surface: '#181b25',
  surface2: '#222634',
  text: '#eef0f6',
  muted: '#9aa1b4',
  line: '#2c3142',
  accent: '#f2a93b',
  accentInk: '#1a1206',
  accentSoft: '#3a2c17',
  good: '#5cc48b',
  bad: '#ef7a6e',
  scrim: 'rgba(0,0,0,0.6)',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const radius = { card: 14, button: 12, chip: 99 };
