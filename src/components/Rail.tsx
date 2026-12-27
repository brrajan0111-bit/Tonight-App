import { router } from 'expo-router';
import { FlatList, Pressable, Text, View } from 'react-native';
import type { Ranked } from '../lib/engine';
import { useStore } from '../lib/store';
import { useColors } from '../lib/theme';
import type { Title } from '../lib/types';
import { Heading, Match, Poster } from './ui';

export const openTitle = (t: Title) => router.push(`/title/${encodeURIComponent(t.id)}`);

/** Where to watch, in a few words: their own app first. */
export function whereText(t: Title, services: string[]): { text: string; mine: boolean } {
  const mine = t.stream.find((x) => services.includes(x));
  if (mine) return { text: mine, mine: true };
  if (t.stream[0]) return { text: t.stream[0], mine: false };
  if (t.rent.length || t.buy.length) return { text: 'Rent or buy', mine: false };
  return { text: `${t.year || ''}`, mine: false };
}

export function PosterCard({ r, width = 124 }: { r: Pick<Ranked, 't'> & { p?: number }; width?: number }) {
  const c = useColors();
  const s = useStore();
  const w = whereText(r.t, s.profile.services);
  return (
    <Pressable onPress={() => openTitle(r.t)} accessibilityRole="button" accessibilityLabel={`${r.t.title}, ${w.text}`} style={({ pressed }) => ({ width, opacity: pressed ? 0.75 : 1 })}>
      <View>
        <Poster t={r.t} width={width} />
        {r.p !== undefined && (
          <View style={{ position: 'absolute', left: 6, bottom: 6 }}>
            <Match p={r.p} />
          </View>
        )}
      </View>
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 13.5, fontWeight: '600', marginTop: 7 }}>
        {r.t.title}
      </Text>
      <Text numberOfLines={1} style={{ color: w.mine ? c.good : c.muted, fontSize: 12.5, marginTop: 1 }}>
        {w.text}
      </Text>
    </Pressable>
  );
}

export function Rail({ title, sub, items, inset = 16 }: { title: string; sub?: string; items: (Pick<Ranked, 't'> & { p?: number })[]; inset?: number }) {
  const c = useColors();
  return (
    <View style={{ gap: 11 }}>
      <View style={{ paddingHorizontal: inset }}>
        <Heading size={19} lines={2}>
          {title}
        </Heading>
        {sub && <Text style={{ color: c.muted, fontSize: 13.5, marginTop: 2 }}>{sub}</Text>}
      </View>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(r) => r.t.id}
        showsHorizontalScrollIndicator={false}
        initialNumToRender={4}
        contentContainerStyle={{ paddingHorizontal: inset, gap: 12 }}
        renderItem={({ item }) => <PosterCard r={item} />}
      />
    </View>
  );
}
