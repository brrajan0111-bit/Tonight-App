import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SkipSheet } from '../../components/Sheet';
import { TitleCard } from '../../components/TitleCard';
import { Button, Chip, useToast } from '../../components/ui';
import { runPick } from '../../lib/pick';
import { useStore } from '../../lib/store';
import { FREE_PICKS_PER_DAY, rankFeed } from '../../lib/taste';
import { radius, useColors } from '../../lib/theme';
import { MOODS, type Title } from '../../lib/types';

type Filter = 'all' | 'movies' | 'series' | 'mine' | 'short' | string;
const AD_EVERY = 10;

export default function ForYou() {
  const c = useColors();
  const s = useStore();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const [max, setMax] = useState('any');
  const [mood, setMood] = useState('any');
  const [skipping, setSkipping] = useState<Title | null>(null);

  const feed = useMemo(() => {
    let list = rankFeed(s.titles, s.weights, s.profile, { ratings: s.ratings, hidden: s.hidden });
    if (filter === 'movies') list = list.filter((t) => t.kind === 'movie');
    else if (filter === 'series') list = list.filter((t) => t.kind === 'series');
    else if (filter === 'mine') list = list.filter((t) => t.stream.some((x) => s.profile.services.includes(x)));
    else if (filter === 'short') list = list.filter((t) => t.runtime <= 120);
    else if (filter !== 'all') list = list.filter((t) => t.language === filter);
    return list;
  }, [s.titles, s.weights, s.profile, s.ratings, s.hidden, filter]);

  const filters: [Filter, string][] = [
    ['all', 'All'],
    ['movies', 'Movies'],
    ['series', 'Series'],
    ['mine', 'On my services'],
    ['short', 'Under 2 hours'],
    ...s.profile.languages.slice(0, 4).map((l) => [l, l] as [Filter, string]),
  ];

  const header = (
    <View style={{ gap: 14, marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <Text style={{ color: c.text, fontSize: 26, fontWeight: '800' }}>
            Tonight<Text style={{ color: c.accent }}>.</Text>
          </Text>
          <Text style={{ color: c.muted, fontSize: 13 }}>For you in {s.profile.country}</Text>
        </View>
        {!s.live && (
          <View style={{ backgroundColor: c.surface2, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3 }}>
            <Text style={{ color: c.muted, fontSize: 11, fontWeight: '600' }}>SAMPLE DATA</Text>
          </View>
        )}
      </View>

      <View style={{ backgroundColor: c.accentSoft, borderColor: c.line, borderWidth: 1, borderRadius: radius.card, padding: 14, gap: 10 }}>
        <View>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Can't decide? We'll pick one.</Text>
          <Text style={{ color: c.muted, fontSize: 13 }}>Only from apps you already pay for.</Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {[
            ['90', 'Under 90 min'],
            ['120', 'Under 2 hours'],
            ['any', 'Any length'],
          ].map(([k, l]) => (
            <Chip key={k} small label={l} on={max === k} onPress={() => setMax(k)} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {['any', ...MOODS].map((m) => (
            <Chip key={m} small label={m === 'any' ? 'Any mood' : m} on={mood === m} onPress={() => setMood(m)} />
          ))}
        </View>
        <Button
          label="Pick one for me"
          onPress={() =>
            runPick(
              { titles: s.titles, weights: s.weights, profile: s.profile, ratings: s.ratings, hidden: s.hidden, usePick: s.usePick, toast },
              { max, mood, ex: '' },
            )
          }
        />
        <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>
          {s.premium ? 'Premium: unlimited picks' : `${s.picksLeft} of ${FREE_PICKS_PER_DAY} free picks left today`}
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {filters.map(([k, l]) => (
          <Chip key={k} small label={l} on={filter === k} onPress={() => setFilter(k)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={feed}
        keyExtractor={(t) => t.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        ListHeaderComponent={header}
        ListEmptyComponent={<Text style={{ color: c.muted, textAlign: 'center', padding: 40 }}>No matches with this filter. Try All.</Text>}
        renderItem={({ item, index }) => (
          <View style={{ gap: 10 }}>
            <TitleCard t={item} onSkip={setSkipping} />
            {!s.premium && index % AD_EVERY === AD_EVERY - 1 && <AdCard />}
          </View>
        )}
      />
      <SkipSheet title={skipping} onClose={() => setSkipping(null)} />
    </SafeAreaView>
  );
}

/** Placeholder for a native ad slot. Real ads are wired up before launch. */
function AdCard() {
  const c = useColors();
  return (
    <View style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: c.line, borderRadius: radius.card, padding: 12, gap: 6, backgroundColor: c.surface }}>
      <Text style={{ color: c.muted, fontSize: 11, fontWeight: '700', letterSpacing: 1 }}>SPONSORED</Text>
      <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>Ad space</Text>
      <Text style={{ color: c.muted, fontSize: 13 }}>Free users see one small card like this every 10 or so titles.</Text>
      <Pressable onPress={() => router.push('/premium')} accessibilityRole="button">
        <Text style={{ color: c.accent, fontWeight: '600' }}>Remove ads with Premium</Text>
      </Pressable>
    </View>
  );
}
