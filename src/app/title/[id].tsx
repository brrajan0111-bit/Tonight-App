import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdCard } from '../../components/AdCard';
import { useRunPick } from '../../components/PickSheet';
import { Picture } from '../../components/Picture';
import { Rail } from '../../components/Rail';
import { RATINGS } from '../../components/Sheet';
import { Button, Empty, Heading, Match, RoundButton, useToast } from '../../components/ui';
import { watchTarget } from '../../lib/deeplinks';
import { DULL, matchPercent, reasons } from '../../lib/engine';
import { formatLength } from '../../lib/format';
import { isFull } from '../../lib/state';
import { useStore } from '../../lib/store';
import { useColors } from '../../lib/theme';
import { loadTitle } from '../../lib/tmdb';
import type { Rating } from '../../lib/types';

export default function TitleScreen() {
  const c = useColors();
  const s = useStore();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const runPick = useRunPick();
  const q = useLocalSearchParams<{ id: string; pick?: string; max?: string; mood?: string; ex?: string }>();
  const id = decodeURIComponent(q.id);
  const t = s.byId(id);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);

  // Titles found in search arrive without details. Fetch them.
  const need = s.ready && s.live && !(t && isFull(t));
  const { keep } = s;
  useEffect(() => {
    if (!need) return;
    let cancelled = false;
    loadTitle(id, s.profile.country)
      .then((x) => !cancelled && keep(x))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [need, id, keep, s.profile.country]);

  const pred = useMemo(() => t && s.brain.predict(t), [t, s.brain]);
  const like = useMemo(
    () =>
      t
        ? s.ranked
            .filter((r) => r.t.id !== t.id)
            .map((r) => ({ r, link: s.brain.related(t, r.t) }))
            .filter((x) => x.link >= 0.28)
            .sort((a, b) => b.link - a.link)
            .slice(0, 10)
            .map((x) => x.r)
        : [],
    [t, s.ranked, s.brain],
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!t || !pred) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: c.bg }}>
        {s.ready && (failed || !s.live) ? (
          <Empty icon="cloud-offline-outline" title="Couldn't open this title" body="Check your internet connection and try again.">
            <Button label="Go back" onPress={back} />
          </Empty>
        ) : (
          <ActivityIndicator color={c.accent} size="large" />
        )}
      </View>
    );
  }

  const mine = s.profile.services;
  const myApp = t.stream.find((x) => mine.includes(x));
  const saved = s.watchlist.includes(t.id);
  const rated = s.ratings[t.id];
  const guess = s.guesses.find((g) => g.id === t.id);
  const why = reasons(t, pred, s.brain, s.loved);
  const themes = t.keywords.filter((k) => !DULL.test(k)).slice(0, 8);
  const heroH = Math.min(width * 0.86, 440);

  const openService = (name: string) => {
    const target = watchTarget(name, t.title, t.watchLink);
    if (!target) {
      toast(`Open ${name} and search for ${t.title}.`);
      return;
    }
    toast(`Opening ${name}…`);
    Linking.openURL(target.url).catch(() => toast(`Couldn't open ${name}. Open it and search for ${t.title}.`));
  };

  const rate = (r: Rating) => {
    s.rate(t, r);
    toast(r > 0 ? `Noted. More like ${t.title} on the way.` : `Noted. Fewer like ${t.title}.`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 + insets.bottom }}>
        <View style={{ height: heroH, justifyContent: 'flex-end', backgroundColor: `hsl(${t.hue}, 34%, 20%)` }}>
          <Picture url={t.backdropUrl ?? t.posterUrl} />
          <LinearGradient colors={['rgba(10,12,19,0.45)', 'transparent', 'rgba(10,12,19,0.7)', c.bg]} locations={[0, 0.3, 0.7, 1]} style={StyleSheet.absoluteFill} />
          {t.trailer && (
            <View style={{ position: 'absolute', alignSelf: 'center', top: heroH * 0.36 }}>
              <Pressable
                onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${t.trailer}`).catch(() => toast("Couldn't open the trailer."))}
                accessibilityRole="link"
                style={({ pressed }) => ({ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: 'rgba(10,12,19,0.66)', borderRadius: 99, paddingHorizontal: 18, height: 46, opacity: pressed ? 0.7 : 1 })}
              >
                <Ionicons name="play" size={18} color="#fff" />
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Trailer</Text>
              </Pressable>
            </View>
          )}
          <View style={{ paddingHorizontal: 16, gap: 8 }}>
            <Match p={pred.p} big />
            <Heading size={34} lines={3}>
              {t.title}
            </Heading>
            <Text style={{ color: '#d5d3ce', fontSize: 14 }}>
              {[t.kind === 'series' && 'Series', t.year, t.language, formatLength(t), t.rating > 0 && `★\u00a0${t.rating}`].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>

        <View style={{ padding: 16, gap: 26 }}>
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {t.stream.length > 0 ? (
                <Button style={{ flex: 1 }} icon="play" label={`Watch on ${myApp ?? t.stream[0]}`} onPress={() => openService(myApp ?? t.stream[0])} />
              ) : (
                <Button
                  style={{ flex: 1 }}
                  icon={saved ? 'bookmark' : 'bookmark-outline'}
                  label={saved ? 'On your list' : 'Save to my list'}
                  onPress={() => s.toggleWatchlist(t)}
                />
              )}
              {t.stream.length > 0 && (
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
              )}
            </View>
            {q.pick === '1' && <Button ghost icon="refresh" label="Pick another" onPress={() => runPick({ max: q.max ?? 'any', mood: q.mood ?? 'any', ex: q.ex ?? '' }, true)} />}
          </View>

          {rated === undefined && (
            <Section title={pred.p >= 0.55 ? "Why we think you'll like it" : 'What to know'}>
              <View style={{ gap: 12 }}>
                {why.map((r) => (
                  <View key={r.text} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <Ionicons name={r.icon} size={20} color={c.accent} />
                    <Text style={{ color: c.text, fontSize: 15.5, lineHeight: 21, flex: 1 }}>{r.text}</Text>
                  </View>
                ))}
              </View>
            </Section>
          )}

          <Section title="Seen it? Tell us">
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {RATINGS.map(([r, l]) => {
                const on = rated === r;
                return (
                  <Pressable
                    key={l}
                    onPress={() => rate(r)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={({ pressed }) => ({ flex: 1, minHeight: 48, backgroundColor: on ? c.accent : c.surface2, borderRadius: 13, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}
                  >
                    <Text style={{ color: on ? c.accentInk : c.text, fontWeight: '700', fontSize: 14.5 }}>{l}</Text>
                  </Pressable>
                );
              })}
            </View>
            {guess && <Text style={{ color: c.muted, fontSize: 14 }}>We had guessed a {matchPercent(guess.p)}% match.</Text>}
          </Section>

          <View style={{ gap: 12 }}>
            <Text numberOfLines={more ? undefined : 5} onPress={() => setMore(!more)} style={{ color: c.text, fontSize: 16, lineHeight: 24 }}>
              {t.overview || 'No description yet.'}
            </Text>
            {(t.directors.length > 0 || t.cast !== '') && (
              <Text style={{ color: c.muted, fontSize: 14.5, lineHeight: 21 }}>
                {t.directors.length > 0 && `${t.kind === 'series' ? 'Created' : 'Directed'} by ${t.directors.join(', ')}. `}
                {t.cast && `With ${t.cast}.`}
              </Text>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
              {[...t.genres, ...themes].map((k) => (
                <View key={k} style={{ backgroundColor: c.surface2, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
                  <Text style={{ color: t.genres.includes(k) ? c.text : c.muted, fontSize: 13 }}>{k}</Text>
                </View>
              ))}
            </View>
          </View>

          <Section title={`Where to watch in ${s.profile.country}`}>
            {t.stream.length + t.rent.length + t.buy.length === 0 && <Text style={{ color: c.muted, fontSize: 15 }}>Not available here yet. Save it and check back.</Text>}
            <Where label="Stream" names={t.stream} mine={mine} onOpen={openService} />
            <Where label="Rent" names={t.rent} mine={[]} onOpen={openService} />
            <Where label="Buy" names={t.buy} mine={[]} onOpen={openService} />
            <Text style={{ color: c.muted, fontSize: 12.5 }}>{s.live ? 'Availability by JustWatch, via TMDB.' : 'Sample availability, not live.'}</Text>
          </Section>
        </View>
        <AdCard spot="title" />
        {like.length >= 3 && <Rail title={`More like ${t.title}`} items={like} />}
      </ScrollView>
      <View style={{ position: 'absolute', top: insets.top + 8, left: 12 }}>
        <RoundButton icon="chevron-back" label="Back" onPress={back} />
      </View>
    </View>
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

function Where({ label, names, mine, onOpen }: { label: string; names: string[]; mine: string[]; onOpen: (n: string) => void }) {
  const c = useColors();
  if (!names.length) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Text style={{ width: 54, color: c.muted, fontSize: 14.5, paddingTop: 10 }}>{label}</Text>
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {names.map((n) => {
          const yours = mine.includes(n);
          return (
            <Pressable key={n} onPress={() => onOpen(n)} accessibilityRole="link" style={({ pressed }) => ({ backgroundColor: yours ? c.good : c.surface2, borderRadius: 10, paddingHorizontal: 13, height: 40, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
              <Text style={{ color: yours ? c.goodInk : c.text, fontSize: 14, fontWeight: '700' }}>{n}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
