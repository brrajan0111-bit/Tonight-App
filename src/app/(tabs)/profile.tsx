import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, SectionLabel } from '../../components/ui';
import { useStore } from '../../lib/store';
import { topGenres } from '../../lib/taste';
import { radius, useColors } from '../../lib/theme';

export default function ProfileScreen() {
  const c = useColors();
  const s = useStore();
  const genres = topGenres(s.weights);
  const max = Math.max(1, ...genres.map(([, v]) => Math.abs(v)));
  const history = Object.entries(s.ratings)
    .filter(([, r]) => r !== 0)
    .map(([id, r]) => [s.byId(id), r] as const)
    .filter(([t]) => !!t);
  const label = (r: number) => (r >= 3 ? 'Loved' : r >= 1 ? 'Liked' : 'Not for me');
  const p = s.profile;

  const Panel = ({ children }: { children: ReactNode }) => (
    <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: radius.card, padding: 14, gap: 10 }}>{children}</View>
  );
  const Setting = ({ k, v }: { k: string; v: string }) => (
    <View>
      <Text style={{ color: c.muted, fontSize: 13 }}>{k}</Text>
      <Text style={{ color: c.text, fontSize: 14 }}>{v}</Text>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Text style={{ color: c.text, fontSize: 24, fontWeight: '700' }}>Your taste</Text>
        <Text style={{ color: c.muted, fontSize: 13.5 }}>This changes every time you like, skip or rate a title.</Text>

        <Panel>
          <SectionLabel>Top genres</SectionLabel>
          {genres.map(([g, v]) => (
            <View key={g} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Text style={{ color: c.text, width: 84, fontSize: 13.5 }}>{g}</Text>
              <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.surface2, overflow: 'hidden' }}>
                <View style={{ width: `${Math.max(4, (Math.max(v, 0) / max) * 100)}%`, height: '100%', backgroundColor: c.accent, borderRadius: 4 }} />
              </View>
              <Text style={{ color: c.muted, width: 52, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                {v > 0 ? '+' : ''}
                {v.toFixed(1)}
              </Text>
            </View>
          ))}
        </Panel>

        <Panel>
          <SectionLabel>Settings from your quiz</SectionLabel>
          <Setting k="Country" v={p.country} />
          <Setting k="Services" v={p.services.join(', ') || 'None picked'} />
          <Setting k="Languages" v={`${p.languages.join(', ')}${p.subtitlesOk ? ' (subtitles OK)' : ''}`} />
          <Setting k="Mood" v={`${p.moods.join(', ') || 'Any'} · ${p.shortOnly ? 'Under 2 hours' : 'Any length'}`} />
          <Button ghost label="Change my answers" onPress={() => router.push('/onboarding')} />
        </Panel>

        <Panel>
          <SectionLabel>Tonight Premium</SectionLabel>
          {s.premium ? (
            <Text style={{ color: c.text, fontSize: 14 }}>You're on Premium. Ads are off and picks are unlimited.</Text>
          ) : (
            <>
              <Text style={{ color: c.text, fontSize: 14 }}>No ads, unlimited picks, alerts for every show and watch-together picks.</Text>
              <Button label="See Premium" onPress={() => router.push('/premium')} />
            </>
          )}
        </Panel>

        <Panel>
          <SectionLabel>Watch history</SectionLabel>
          {history.length === 0 ? (
            <Text style={{ color: c.muted, fontSize: 14 }}>Nothing rated yet.</Text>
          ) : (
            history.map(([t, r]) => (
              <View key={t!.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: c.text, fontSize: 14, flex: 1 }} numberOfLines={1}>
                  {t!.title}
                </Text>
                <Text style={{ color: c.muted, fontSize: 14 }}>{label(r)}</Text>
              </View>
            ))
          )}
        </Panel>

        <Button ghost label="About and data credits" onPress={() => router.push('/about')} />
      </ScrollView>
    </SafeAreaView>
  );
}
