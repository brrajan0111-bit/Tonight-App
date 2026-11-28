import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Poster, SectionLabel, useToast } from '../../components/ui';
import { watchTarget } from '../../lib/deeplinks';
import { runPick } from '../../lib/pick';
import { useStore } from '../../lib/store';
import { formatLength, reason } from '../../lib/taste';
import { radius, useColors } from '../../lib/theme';
import type { Rating } from '../../lib/types';

export default function TitleScreen() {
  const c = useColors();
  const s = useStore();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const q = useLocalSearchParams<{ id: string; pick?: string; max?: string; mood?: string; ex?: string }>();
  const t = s.byId(decodeURIComponent(q.id));

  if (!t) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg, padding: 24, gap: 12 }}>
        <Text style={{ color: c.text }}>This title isn't available any more.</Text>
        <Button label="Back" onPress={() => router.back()} />
      </View>
    );
  }

  const mine = s.profile.services;
  const myApp = t.stream.find((x) => mine.includes(x));
  const isPick = q.pick === '1';
  const saved = s.watchlist.includes(t.id);
  const rated = s.ratings[t.id];

  const openService = (name: string) => {
    const target = watchTarget(name, t.title, t.watchLink);
    if (!target) {
      toast(`Open ${name} and search for ${t.title}.`);
      return;
    }
    toast(`Opening ${name}…`);
    Linking.openURL(target.url).catch(() => toast(`Couldn't open ${name}. Open it and search for ${t.title}.`));
  };

  const rate = (r: Rating, label: string) => {
    s.rate(t, r);
    toast(r > 0 ? `${label}. Your feed will lean this way.` : `Noted. Fewer titles like ${t.title}.`);
  };

  const Row = ({ label, names }: { label: string; names: string[] }) => (
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.line }}>
      <Text style={{ width: 52, color: c.muted, fontSize: 12, fontWeight: '600', paddingTop: 6 }}>{label.toUpperCase()}</Text>
      {names.length === 0 ? (
        <Text style={{ color: c.muted, fontSize: 13.5, paddingTop: 5 }}>Not available in {s.profile.country}</Text>
      ) : (
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {names.map((n) => {
            const yours = mine.includes(n);
            return (
              <Pressable
                key={n}
                onPress={() => openService(n)}
                accessibilityRole="link"
                style={{ borderWidth: 1, borderColor: yours ? c.good : c.line, backgroundColor: c.surface2, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}
              >
                <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>
                  {n}
                  {yours ? ' · yours' : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 32 + insets.bottom }}>
      <View style={{ backgroundColor: `hsl(${t.hue}, 45%, 26%)`, paddingTop: insets.top + 12, padding: 16, flexDirection: 'row', gap: 14, alignItems: 'flex-end' }}>
        <Pressable
          onPress={() => router.back()}
          accessibilityLabel="Back"
          style={{ position: 'absolute', top: insets.top + 10, left: 12, zIndex: 1, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 99, padding: 8 }}
        >
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </Pressable>
        <View style={{ marginTop: 40 }}>
          <Poster t={t} width={110} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: '#ffffffd9', fontSize: 12.5 }}>
            {t.kind === 'series' ? 'Series · ' : ''}
            {t.year} · {t.language} · ★ {t.rating}
          </Text>
          <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>{t.title}</Text>
          <Text style={{ color: '#ffffffd9', fontSize: 12.5 }}>{formatLength(t)}</Text>
        </View>
      </View>

      <View style={{ padding: 16, gap: 14 }}>
        {(isPick || t.stream.length > 0) && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {t.stream.length > 0 && (
              <Button style={{ flex: 1 }} label={`Watch now on ${myApp ?? t.stream[0]}`} onPress={() => openService(myApp ?? t.stream[0])} />
            )}
            {isPick && (
              <Button
                ghost
                label="Another"
                onPress={() =>
                  runPick(
                    { titles: s.titles, weights: s.weights, profile: s.profile, ratings: s.ratings, hidden: s.hidden, usePick: s.usePick, toast },
                    { max: q.max ?? 'any', mood: q.mood ?? 'any', ex: q.ex ?? '' },
                    true,
                  )
                }
              />
            )}
          </View>
        )}
        <View style={{ alignSelf: 'flex-start', backgroundColor: c.accentSoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
          <Text style={{ color: c.text, fontSize: 12.5 }}>{reason(t, s.weights, s.loved)}</Text>
        </View>
        <Text style={{ color: c.text, fontSize: 15, lineHeight: 22 }}>{t.overview}</Text>
        <Text style={{ color: c.muted, fontSize: 13.5 }}>
          {t.genres.join(' · ')} · {t.mood}
          {t.cast ? `\nStarring ${t.cast}` : ''}
        </Text>

        <View style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, borderRadius: radius.card, overflow: 'hidden' }}>
          <Text style={{ color: c.text, fontSize: 15, fontWeight: '700', padding: 14, paddingBottom: 10 }}>Where to watch in {s.profile.country}</Text>
          <Row label="Stream" names={t.stream} />
          <Row label="Rent" names={t.rent} />
          {t.buy.length > 0 && <Row label="Buy" names={t.buy} />}
          <Text style={{ color: c.muted, fontSize: 11.5, paddingHorizontal: 14, paddingBottom: 12 }}>
            {s.live ? 'Availability by JustWatch, via TMDB.' : 'Sample availability. Live data from JustWatch via TMDB once a key is added.'}
          </Text>
        </View>

        <SectionLabel>Seen it? Rate it</SectionLabel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(
            [
              [3, 'Loved it'],
              [1, 'Liked it'],
              [-2, 'Not for me'],
            ] as [Rating, string][]
          ).map(([r, l]) => (
            <Pressable
              key={l}
              onPress={() => rate(r, l)}
              accessibilityRole="button"
              accessibilityState={{ selected: rated === r }}
              style={{ flexBasis: '30%', flexGrow: 1, borderWidth: 1, borderColor: rated === r ? c.accent : c.line, backgroundColor: c.surface, borderRadius: 12, padding: 12, alignItems: 'center' }}
            >
              <Text style={{ color: c.text, fontWeight: '600' }}>{l}</Text>
            </Pressable>
          ))}
        </View>
        <Button
          ghost
          label={saved ? 'In your watchlist' : 'Add to watchlist'}
          onPress={() => {
            s.toggleWatchlist(t);
            toast(saved ? 'Removed from your watchlist.' : 'Saved to your watchlist.');
          }}
        />
      </View>
    </ScrollView>
  );
}
