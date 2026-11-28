import { useMemo, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TitleCard } from '../../components/TitleCard';
import { useStore } from '../../lib/store';
import { radius, useColors } from '../../lib/theme';

export default function Search() {
  const c = useColors();
  const s = useStore();
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return s.titles.filter((t) => `${t.title} ${t.cast} ${t.language} ${t.genres.join(' ')} ${t.kind}`.toLowerCase().includes(term));
  }, [q, s.titles]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={results}
        keyExtractor={(t) => t.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 10 }}
        ListHeaderComponent={
          <View style={{ gap: 8, marginBottom: 6 }}>
            <Text style={{ color: c.text, fontSize: 24, fontWeight: '700' }}>Search</Text>
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder="Title, actor, language or genre"
              placeholderTextColor={c.muted}
              accessibilityLabel="Search titles"
              autoCorrect={false}
              style={{ color: c.text, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: radius.button, padding: 13, fontSize: 15 }}
            />
          </View>
        }
        ListEmptyComponent={
          <Text style={{ color: c.muted, textAlign: 'center', padding: 40 }}>
            {q ? `Nothing matches "${q}".` : "Search anything you've seen and rate it. It teaches your profile too."}
          </Text>
        }
        renderItem={({ item }) => <TitleCard t={item} />}
      />
    </SafeAreaView>
  );
}
