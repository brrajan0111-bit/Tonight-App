import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PosterCard } from '../../components/Rail';
import { Button, Empty, Heading } from '../../components/ui';
import { isOnMyServices } from '../../lib/engine';
import { useStore } from '../../lib/store';
import { useColors } from '../../lib/theme';
import type { Title } from '../../lib/types';

export default function Watchlist() {
  const c = useColors();
  const s = useStore();
  const list = s.watchlist
    .map(s.byId)
    .filter((t): t is Title => !!t)
    .map((t) => ({ t, p: s.brain.predict(t).p }))
    .sort((a, b) => b.p - a.p);
  const groups = [
    { title: 'Ready on your apps', items: list.filter((r) => isOnMyServices(r.t, s.profile)) },
    { title: 'Somewhere else', items: list.filter((r) => !isOnMyServices(r.t, s.profile)) },
  ].filter((g) => g.items.length);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8, gap: 22 }}>
        <Heading size={28}>My list</Heading>
        {groups.length === 0 && (
          <Empty icon="bookmark-outline" title="Nothing saved yet" body="Swipe right on anything you want to watch and it lands here, best match first.">
            <Button label="Start swiping" onPress={() => router.navigate('/swipe')} />
          </Empty>
        )}
        {groups.map((g) => (
          <View key={g.title} style={{ gap: 12 }}>
            <Heading size={19}>{g.title}</Heading>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 18 }}>
              {g.items.map((r) => (
                <PosterCard key={r.t.id} r={r} width={106} />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
