import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PickSheet } from '../../components/PickSheet';
import { openTitle, Rail, whereText } from '../../components/Rail';
import { SkipSheet } from '../../components/Sheet';
import { Button, Chip, Empty, Heading, Match, RoundButton, useToast } from '../../components/ui';
import { PREMIUM_READY } from '../../lib/config';
import { reasons, type Ranked } from '../../lib/engine';
import { formatLength } from '../../lib/format';
import { buildHome, type HomeFilter } from '../../lib/rows';
import { useStore } from '../../lib/store';
import { radius, useColors } from '../../lib/theme';
import { MOODS, type Title } from '../../lib/types';

export default function Tonight() {
  const c = useColors();
  const s = useStore();
  const insets = useSafeAreaInsets();
  const [f, setF] = useState<HomeFilter>({ kind: 'all', mood: null });
  const [picking, setPicking] = useState(false);
  const [skipping, setSkipping] = useState<Title | null>(null);
  const home = useMemo(() => buildHome(s.ranked, s.brain, s.profile, s.loved, f), [s.ranked, s.brain, s.profile, s.loved, f]);
  const filtered = f.kind !== 'all' || f.mood !== null;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32, gap: 26 }}>
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
            <Heading size={30}>
              Tonight<Text style={{ color: c.accent }}>.</Text>
            </Heading>
            <Pressable
              onPress={() => setPicking(true)}
              accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: c.accent, borderRadius: 99, paddingHorizontal: 15, height: 42, opacity: pressed ? 0.8 : 1 })}
            >
              <Ionicons name="sparkles" size={16} color={c.accentInk} />
              <Text style={{ color: c.accentInk, fontWeight: '700', fontSize: 15 }}>Pick for me</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
            <Chip small label="Movies" on={f.kind === 'movie'} onPress={() => setF({ ...f, kind: f.kind === 'movie' ? 'all' : 'movie' })} />
            <Chip small label="Series" on={f.kind === 'series'} onPress={() => setF({ ...f, kind: f.kind === 'series' ? 'all' : 'series' })} />
            {MOODS.map((m) => (
              <Chip key={m} small label={m} on={f.mood === m} onPress={() => setF({ ...f, mood: f.mood === m ? null : m })} />
            ))}
          </ScrollView>
        </View>

        {home.hero ? (
          <Hero r={home.hero} onSkip={setSkipping} />
        ) : s.loading ? (
          <View style={{ alignItems: 'center', gap: 14, paddingVertical: 90, paddingHorizontal: 32 }}>
            <ActivityIndicator color={c.accent} size="large" />
            <Heading size={21} style={{ textAlign: 'center' }}>
              Finding titles for you
            </Heading>
            <Text style={{ color: c.muted, fontSize: 15, textAlign: 'center' }}>We're following what fans of your favourites watch next.</Text>
          </View>
        ) : s.failed ? (
          <Empty icon="cloud-offline-outline" title="Couldn't load titles" body="Check your internet connection, then try again.">
            <Button label="Try again" onPress={s.retry} />
          </Empty>
        ) : (
          <Empty icon="film-outline" title="Nothing left that fits" body={filtered ? 'Try a different mood, or show everything.' : 'Add a language or an app in My taste to see more.'}>
            {filtered && <Button label="Show everything" onPress={() => setF({ kind: 'all', mood: null })} />}
          </Empty>
        )}

        {home.rows.map((row, i) => (
          <View key={row.key} style={{ gap: 26 }}>
            <Rail title={row.title} sub={row.sub} items={row.items} />
            {i === 0 && <SwipeNudge />}
            {i === 2 && PREMIUM_READY && !s.premium && <AdSlot />}
          </View>
        ))}
        {!s.live && <Text style={{ color: c.muted, fontSize: 13, textAlign: 'center', paddingHorizontal: 32 }}>Sample titles. Live data turns on when a movie data key is added.</Text>}
      </ScrollView>
      <PickSheet visible={picking} onClose={() => setPicking(false)} />
      <SkipSheet title={skipping} onClose={() => setSkipping(null)} />
    </View>
  );
}

/** The one title we'd bet on tonight. */
function Hero({ r, onSkip }: { r: Ranked; onSkip: (t: Title) => void }) {
  const c = useColors();
  const s = useStore();
  const toast = useToast();
  const { width, height } = useWindowDimensions();
  const t = r.t;
  const saved = s.watchlist.includes(t.id);
  const why = reasons(t, r, s.brain, s.loved)[0];
  const where = whereText(t, s.profile.services);
  const w = Math.min(width, 560) - 32;
  return (
    <Pressable
      onPress={() => openTitle(t)}
      accessibilityLabel={`Tonight's best match: ${t.title}`}
      style={{ width: w, height: Math.min(w * 1.32, height * 0.6), alignSelf: 'center', borderRadius: 24, overflow: 'hidden', backgroundColor: c.surface, justifyContent: 'flex-end' }}
    >
      <Image source={t.posterUrl?.replace('/w342/', '/w780/') ?? t.backdropUrl} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={250} />
      <LinearGradient colors={['transparent', 'rgba(10,12,19,0.72)', 'rgba(10,12,19,0.98)']} locations={[0.28, 0.62, 1]} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', top: 12, right: 12 }}>
        <RoundButton icon="close" label={`Hide ${t.title}`} onPress={() => onSkip(t)} size={40} />
      </View>
      <View style={{ padding: 18, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Match p={r.p} big />
          <Text numberOfLines={1} style={{ color: '#e3e1dc', fontSize: 13.5, flex: 1 }}>
            {[t.year, t.language, formatLength(t)].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Heading size={32} lines={2}>
          {t.title}
        </Heading>
        <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}>
          <Ionicons name={why.icon} size={16} color={c.accent} />
          <Text numberOfLines={2} style={{ color: c.text, fontSize: 15, flex: 1 }}>
            {why.text}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
          <Button style={{ flex: 1 }} icon="play" label={where.mine ? `On ${where.text}` : 'See where to watch'} onPress={() => openTitle(t)} />
          <RoundButton
            icon={saved ? 'bookmark' : 'bookmark-outline'}
            label={saved ? 'Remove from my list' : 'Save to my list'}
            size={50}
            bg={c.surface2}
            color={saved ? c.accent : c.text}
            onPress={() => {
              s.toggleWatchlist(t);
              toast(saved ? 'Removed from your list.' : 'Saved to your list.');
            }}
          />
        </View>
      </View>
    </Pressable>
  );
}

function SwipeNudge() {
  const c = useColors();
  return (
    <Pressable
      onPress={() => router.navigate('/swipe')}
      accessibilityRole="button"
      style={({ pressed }) => ({ marginHorizontal: 16, backgroundColor: c.accentSoft, borderRadius: radius.card, padding: 16, flexDirection: 'row', gap: 14, alignItems: 'center', opacity: pressed ? 0.8 : 1 })}
    >
      <Ionicons name="albums" size={26} color={c.accent} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>Make these matches better</Text>
        <Text style={{ color: c.muted, fontSize: 14, marginTop: 2 }}>Swipe a few titles. Every answer changes this page.</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.muted} />
    </Pressable>
  );
}

/** Where the one native ad goes for free users. Real ads are connected before launch. */
function AdSlot() {
  const c = useColors();
  return (
    <Pressable onPress={() => router.push('/premium')} accessibilityRole="button" style={{ marginHorizontal: 16, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: 14 }}>
      <Text style={{ color: c.muted, fontSize: 13 }}>
        Ad space. <Text style={{ color: c.accent, fontWeight: '700' }}>Go ad-free with Premium</Text>
      </Text>
    </Pressable>
  );
}
