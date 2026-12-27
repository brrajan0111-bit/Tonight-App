import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openTitle } from '../../components/Rail';
import { Button, Heading, Poster, type IconName } from '../../components/ui';
import { PREMIUM_READY } from '../../lib/config';
import { useStore } from '../../lib/store';
import { radius, useColors } from '../../lib/theme';
import { tasteSummary } from '../../lib/summary';
import type { Title } from '../../lib/types';

export default function MyTaste() {
  const c = useColors();
  const s = useStore();
  const p = s.profile;
  const taste = tasteSummary(s.brain);
  const rated = Object.entries(s.ratings)
    .reverse()
    .filter(([, r]) => r !== 0)
    .map(([id, r]) => ({ t: s.byId(id), r }))
    .filter((x): x is { t: Title; r: typeof x.r } => !!x.t);
  const right = s.guesses.filter((g) => g.right).length;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 32, gap: 26 }}>
        <View style={{ gap: 4 }}>
          <Heading size={28}>My taste</Heading>
          <Text style={{ color: c.muted, fontSize: 15 }}>Learned from {rated.length + s.watchlist.length} titles you rated or saved.</Text>
        </View>

        <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: 18, gap: 18 }}>
          <Traits icon="heart" color={c.good} title="You go for" words={taste.themes} />
          {taste.people.length > 0 && <Traits icon="videocam" color={c.accent} title="People you like" words={taste.people} />}
          {taste.avoid.length > 0 && <Traits icon="close-circle" color={c.bad} title="You tend to skip" words={taste.avoid} />}
        </View>

        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Ionicons name="analytics" size={26} color={c.accent} />
          <Text style={{ color: c.text, fontSize: 15, lineHeight: 21, flex: 1 }}>
            {s.guesses.length >= 5
              ? `We guessed right on ${right} of your last ${s.guesses.length} ratings.`
              : `Rate ${5 - s.guesses.length} more ${s.guesses.length === 4 ? 'title' : 'titles'} and we'll show how often our guesses are right.`}
          </Text>
        </View>

        {rated.length > 0 && (
          <Section title="Titles you've rated">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
              {rated.map(({ t, r }) => (
                <Pressable key={t.id} onPress={() => openTitle(t)} accessibilityRole="button" accessibilityLabel={`${t.title}, ${r > 0 ? 'liked' : 'not for me'}`} style={{ width: 84, gap: 5 }}>
                  <Poster t={t} width={84} />
                  <Text style={{ color: r > 0 ? c.good : c.bad, fontSize: 12, fontWeight: '600' }}>{r === 3 ? 'Loved' : r === 1 ? 'Liked' : 'Not for me'}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </Section>
        )}

        <Section title="Your setup">
          <View style={{ gap: 12 }}>
            <Setting k="Watching from" v={p.country} />
            <Setting k="Your apps" v={p.services.join(', ') || 'None picked'} />
            <Setting k="Languages" v={`${p.languages.join(', ')}${p.subtitlesOk ? ', and others with subtitles' : ''}`} />
            {p.avoid.length > 0 && <Setting k="Never show" v={p.avoid.join(', ')} />}
          </View>
          <Button ghost icon="options" label="Change my setup" onPress={() => router.push('/onboarding')} />
        </Section>

        {PREMIUM_READY && (
          <Section title="Tonight Premium">
            {s.premium ? (
              <Text style={{ color: c.text, fontSize: 15 }}>You're on Premium. No ads and unlimited picks.</Text>
            ) : (
              <>
                <Text style={{ color: c.muted, fontSize: 15 }}>No ads and as many picks as you like.</Text>
                <Button label="See Premium" onPress={() => router.push('/premium')} />
              </>
            )}
          </Section>
        )}

        <Text onPress={() => router.push('/about')} accessibilityRole="link" style={{ color: c.muted, fontSize: 14, textAlign: 'center', padding: 8 }}>
          About and data credits
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 14 }}>
      <Heading size={19}>{title}</Heading>
      {children}
    </View>
  );
}

function Setting({ k, v }: { k: string; v: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Text style={{ color: c.muted, fontSize: 15, width: 112 }}>{k}</Text>
      <Text style={{ color: c.text, fontSize: 15, flex: 1 }}>{v}</Text>
    </View>
  );
}

function Traits({ icon, color, title, words }: { icon: IconName; color: string; title: string; words: string[] }) {
  const c = useColors();
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Ionicons name={icon} size={17} color={color} />
        <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{title}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {words.map((w, i) => (
          <View key={w} style={{ backgroundColor: c.surface2, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 7 }}>
            <Text style={{ color: c.text, fontSize: i < 3 ? 16 : 14, fontWeight: i < 3 ? '700' : '500' }}>{w}</Text>
          </View>
        ))}
        {words.length === 0 && <Text style={{ color: c.muted, fontSize: 14 }}>Rate a few titles to fill this in.</Text>}
      </View>
    </View>
  );
}
