import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { PREMIUM_READY } from '../lib/config';
import { FREE_PICKS_PER_DAY } from '../lib/format';
import { useStore } from '../lib/store';
import { useColors } from '../lib/theme';
import { MOODS, type Mood } from '../lib/types';
import { BottomSheet } from './Sheet';
import { Button, Chip, Heading, useToast } from './ui';

export interface PickParams {
  max: string; // minutes or "any"
  mood: string; // a Mood or "any"
  ex: string; // comma-separated ids already shown
}

/** Picks a title and opens it. Returns false if nothing was opened. */
export function useRunPick() {
  const s = useStore();
  const toast = useToast();
  return (p: PickParams, replace = false): boolean => {
    const exclude = p.ex ? p.ex.split(',') : [];
    const t = s.pick({ maxMinutes: p.max === 'any' ? null : Number(p.max), mood: p.mood === 'any' ? null : (p.mood as Mood), exclude });
    if (t === 'none') {
      toast(exclude.length ? "That's everything that fits. Try any length or any mood." : 'Nothing on your apps fits. Try any length or any mood.');
      return false;
    }
    if (t === 'limit') {
      router.push('/premium');
      return false;
    }
    const href = { pathname: '/title/[id]' as const, params: { id: t.id, pick: '1', max: p.max, mood: p.mood, ex: [...exclude, t.id].join(',') } };
    if (replace) router.replace(href);
    else router.push(href);
    return true;
  };
}

const LENGTHS = [
  ['any', 'Any length'],
  ['60', 'Under 1 hour'],
  ['120', 'Under 2 hours'],
];

export function PickSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = useColors();
  const s = useStore();
  const run = useRunPick();
  const [max, setMax] = useState('any');
  const [mood, setMood] = useState('any');
  return (
    <BottomSheet visible={visible} onClose={onClose} label="Pick for me">
      <Heading size={24}>Pick one for tonight</Heading>
      <Text style={{ color: c.muted, fontSize: 15 }}>One title, only from apps you already pay for.</Text>
      <Text style={{ color: c.text, fontWeight: '700', marginTop: 8 }}>How long have you got?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {LENGTHS.map(([k, l]) => (
          <Chip key={k} small label={l} on={max === k} onPress={() => setMax(k)} />
        ))}
      </View>
      <Text style={{ color: c.text, fontWeight: '700', marginTop: 8 }}>What are you in the mood for?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {['any', ...MOODS].map((m) => (
          <Chip key={m} small label={m === 'any' ? 'Anything' : m} on={mood === m} onPress={() => setMood(m)} />
        ))}
      </View>
      <Button
        style={{ marginTop: 14 }}
        icon="sparkles"
        label="Pick one for me"
        onPress={() => {
          onClose();
          run({ max, mood, ex: '' });
        }}
      />
      {PREMIUM_READY && <Text style={{ color: c.muted, fontSize: 13, textAlign: 'center' }}>{s.premium ? 'Unlimited picks with Premium' : `${s.picksLeft} of ${FREE_PICKS_PER_DAY} free picks left today`}</Text>}
    </BottomSheet>
  );
}
