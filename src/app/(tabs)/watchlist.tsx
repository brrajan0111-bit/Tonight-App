import { FlatList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TitleCard } from '../../components/TitleCard';
import { useStore } from '../../lib/store';
import { useColors } from '../../lib/theme';
import type { Title } from '../../lib/types';

export default function Watchlist() {
  const c = useColors();
  const s = useStore();
  const list = s.watchlist.map(s.byId).filter((t): t is Title => !!t);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={list}
        keyExtractor={(t) => t.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        ListHeaderComponent={<Text style={{ color: c.text, fontSize: 24, fontWeight: '700', marginBottom: 4 }}>Watchlist</Text>}
        ListEmptyComponent={
          <Text style={{ color: c.muted, textAlign: 'center', padding: 40 }}>
            Tap Watchlist on any title to save it here. We'll flag it when it lands on one of your apps.
          </Text>
        }
        renderItem={({ item }) => {
          const on = item.stream.find((x) => s.profile.services.includes(x));
          return (
            <View style={{ gap: 6 }}>
              <View style={{ alignSelf: 'flex-start', backgroundColor: on ? c.good : c.surface2, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ color: on ? '#fff' : c.muted, fontSize: 12, fontWeight: '600' }}>
                  {on ? `Ready to watch on ${on}` : "Not on your apps yet. We'll alert you when it arrives."}
                </Text>
              </View>
              <TitleCard t={item} />
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}
