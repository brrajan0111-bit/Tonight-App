import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PosterCard } from '../../components/Rail';
import { Empty, Heading } from '../../components/ui';
import { useStore } from '../../lib/store';
import { radius, useColors } from '../../lib/theme';
import { useTitleSearch } from '../../lib/useTitleSearch';

export default function Search() {
  const c = useColors();
  const s = useStore();
  const { width } = useWindowDimensions();
  const [q, setQ] = useState('');
  const found = useTitleSearch(q, s.live);
  const cols = Math.max(3, Math.floor(width / 150));
  const card = (width - 32 - (cols - 1) * 12) / cols;
  // Use the full record where we have it, so the card can say where to watch.
  const items = useMemo(() => found.items.map((t) => s.byId(t.id) ?? t), [found.items, s.byId]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ padding: 16, paddingTop: 8, gap: 12 }}>
        <Heading size={28}>Search</Heading>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Any movie or series"
          placeholderTextColor={c.muted}
          accessibilityLabel="Search titles"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={{ color: c.text, backgroundColor: c.surface2, borderRadius: radius.button, paddingHorizontal: 16, height: 50, fontSize: 16 }}
        />
      </View>
      <FlatList
        key={cols}
        data={items}
        numColumns={cols}
        keyExtractor={(t) => t.id}
        keyboardShouldPersistTaps="handled"
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32, gap: 18 }}
        ListEmptyComponent={
          found.busy ? (
            <ActivityIndicator color={c.accent} style={{ marginTop: 60 }} />
          ) : found.failed ? (
            <Empty icon="cloud-offline-outline" title="Search didn't work" body="Check your internet connection and type again." />
          ) : found.q ? (
            <Empty icon="search" title={`Nothing found for "${found.q}"`} body="Check the spelling, or try the original title." />
          ) : (
            <Empty icon="heart" title="Seen something great lately?" body="Find it and tap Loved it. That teaches us more than anything else." />
          )
        }
        renderItem={({ item }) => (
          <View>
            <PosterCard r={{ t: item }} width={card} />
            {s.ratings[item.id] > 0 && <Text style={{ color: c.accent, fontSize: 12 }}>{s.ratings[item.id] === 3 ? 'You loved it' : 'You liked it'}</Text>}
          </View>
        )}
      />
    </SafeAreaView>
  );
}
