import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Heading, Poster } from '../components/ui';
import { COUNTRIES, countryByName } from '../lib/countries';
import { SAMPLE_TITLES } from '../lib/sampleData';
import { DEFAULT_PROFILE, MIN_LOVED } from '../lib/state';
import { useStore } from '../lib/store';
import { radius, useColors } from '../lib/theme';
import { loadLike, loadStarters } from '../lib/tmdb';
import { GENRES, LANGUAGES, type Profile, type Title } from '../lib/types';
import { useTitleSearch } from '../lib/useTitleSearch';

const LAST = 3;
const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

export default function Onboarding() {
  const c = useColors();
  const s = useStore();
  const [step, setStep] = useState(s.onboarded ? 1 : 0);
  const [p, setP] = useState<Profile>({
    ...DEFAULT_PROFILE,
    ...s.profile,
    languages: s.profile.languages.length ? s.profile.languages : ['Hindi', 'English'],
  });
  const [loved, setLoved] = useState<Title[]>(() => s.loved.filter((t) => s.ratings[t.id] === 3));
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const missing = Math.max(0, MIN_LOVED - loved.length);
  const canNext = step === 2 ? p.languages.length > 0 : step === 3 ? missing === 0 : true;

  const next = () => {
    if (step < LAST) return setStep(step + 1);
    s.finishOnboarding(p, loved);
    router.replace('/');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      {step > 0 && (
        <View style={{ flexDirection: 'row', gap: 5, paddingHorizontal: 16, paddingTop: 10 }} accessibilityLabel={`Step ${step} of ${LAST}`}>
          {[1, 2, 3].map((i) => (
            <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? c.accent : c.surface2 }} />
          ))}
        </View>
      )}
      {step === 0 && <Welcome />}
      {step === 1 && (
        <Page title="Which apps do you have?" sub="We'll put titles you can already watch first.">
          <Wrap>
            {countryByName(p.country).services.map((x) => (
              <Chip key={x} label={x} on={p.services.includes(x)} onPress={() => set({ services: toggle(p.services, x) })} />
            ))}
          </Wrap>
          <Label>You're watching from</Label>
          <Wrap>
            {COUNTRIES.map((k) => (
              <Chip key={k.code} small label={k.name} on={p.country === k.name} onPress={() => set({ country: k.name, services: p.services.filter((x) => k.services.includes(x)) })} />
            ))}
          </Wrap>
        </Page>
      )}
      {step === 2 && (
        <Page title="What do you watch in?" sub="Pick every language you enjoy.">
          <Wrap>
            {LANGUAGES.map((x) => (
              <Chip key={x} label={x} on={p.languages.includes(x)} onPress={() => set({ languages: toggle(p.languages, x) })} />
            ))}
          </Wrap>
          <Label>Other languages with subtitles</Label>
          <Wrap>
            <Chip small label="Sure" on={p.subtitlesOk} onPress={() => set({ subtitlesOk: true })} />
            <Chip small label="No thanks" on={!p.subtitlesOk} onPress={() => set({ subtitlesOk: false })} />
          </Wrap>
          <Label>Never show me (optional)</Label>
          <Wrap>
            {GENRES.map((x) => (
              <Chip key={x} small label={x} on={p.avoid.includes(x)} onPress={() => set({ avoid: toggle(p.avoid, x) })} />
            ))}
          </Wrap>
        </Page>
      )}
      {step === 3 && <Favourites profile={p} loved={loved} setLoved={setLoved} live={s.live} />}
      <View style={{ flexDirection: 'row', gap: 10, padding: 16, borderTopWidth: step === 3 ? 1 : 0, borderTopColor: c.line }}>
        {step > 0 && <Button ghost label="Back" onPress={() => (step === 1 && s.onboarded ? router.back() : setStep(step - 1))} />}
        <Button
          style={{ flex: 1 }}
          label={step === 0 ? 'Get started' : step < LAST ? 'Next' : missing ? `Pick ${missing} more` : `Find my matches (${loved.length})`}
          disabled={!canNext}
          onPress={next}
        />
      </View>
    </SafeAreaView>
  );
}

function Welcome() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const w = (Math.min(width, 560) - 16 * 2 - 10 * 2) / 3;
  const wall = SAMPLE_TITLES.filter((t) => ['3 Idiots', 'Interstellar', 'Panchayat', 'RRR', 'Parasite', 'Andhadhun'].includes(t.title));
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', padding: 16, gap: 14 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        {wall.map((t) => (
          <Poster key={t.id} t={t} width={w} />
        ))}
      </View>
      <Heading size={38}>
        Know what to watch tonight<Text style={{ color: c.accent }}>.</Text>
      </Heading>
      <Text style={{ color: c.muted, fontSize: 17, lineHeight: 25 }}>Tell us a few titles you love. We'll work out why you love them, find more, and show which app has them.</Text>
    </ScrollView>
  );
}

/** A wall of posters that reshapes itself around whatever you tap. */
function Favourites({ profile, loved, setLoved, live }: { profile: Profile; loved: Title[]; setLoved: (f: (x: Title[]) => Title[]) => void; live: boolean }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const [wall, setWall] = useState<Title[]>(live ? [] : SAMPLE_TITLES);
  const [busy, setBusy] = useState(live);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [q, setQ] = useState('');
  const found = useTitleSearch(q, live);
  const expanded = useRef(new Set<string>());
  const picked = useMemo(() => new Set(loved.map((t) => t.id)), [loved]);

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    setBusy(true);
    setFailed(false);
    loadStarters(profile)
      .then((t) => {
        if (cancelled) return;
        setWall([...loved, ...t.filter((x) => !picked.has(x.id))]);
        setFailed(t.length === 0);
      })
      .catch(() => !cancelled && setFailed(true))
      .finally(() => !cancelled && setBusy(false));
    return () => {
      cancelled = true;
    };
    // Loaded once each time this step opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const tap = (t: Title) => {
    const on = picked.has(t.id);
    setLoved((x) => (on ? x.filter((y) => y.id !== t.id) : [...x, t]));
    if (on) return;
    if (q) {
      setQ('');
      setWall((w) => [t, ...w.filter((x) => x.id !== t.id)]);
    }
    if (!live || expanded.current.has(t.id)) return;
    expanded.current.add(t.id);
    // Slip a few similar titles in right after the one just tapped.
    loadLike(t)
      .then((more) =>
        setWall((w) => {
          const have = new Set(w.map((x) => x.id));
          const fresh = more.filter((x) => !have.has(x.id)).slice(0, 3);
          const at = w.findIndex((x) => x.id === t.id) + 1;
          return [...w.slice(0, at), ...fresh, ...w.slice(at)];
        }),
      )
      .catch(() => {});
  };

  const cols = Math.max(3, Math.floor(width / 150));
  const w = (width - 32 - (cols - 1) * 10) / cols;
  const shown = q.trim().length >= 2 ? found.items : wall;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 24, gap: 14 }}>
      <Heading size={30}>Tap everything you love</Heading>
      <Text style={{ color: c.muted, fontSize: 16, lineHeight: 23 }}>At least 3. Five or more gives much better matches.</Text>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Can't see it? Search"
        placeholderTextColor={c.muted}
        accessibilityLabel="Search for a title you love"
        autoCorrect={false}
        style={{ color: c.text, backgroundColor: c.surface2, borderRadius: radius.button, paddingHorizontal: 16, height: 48, fontSize: 16 }}
      />
      {(busy || found.busy) && <ActivityIndicator color={c.accent} style={{ marginVertical: 30 }} />}
      {(failed || found.failed) && (
        <View style={{ gap: 12, paddingVertical: 20 }}>
          <Text style={{ color: c.text, fontSize: 15 }}>We couldn't load titles. Check your internet connection.</Text>
          {failed && <Button ghost label="Try again" onPress={() => setAttempt(attempt + 1)} />}
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {shown.map((t) => {
          const on = picked.has(t.id);
          return (
            <Pressable key={t.id} onPress={() => tap(t)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={t.title}>
              <Poster t={t} width={w} style={{ borderWidth: 3, borderColor: on ? c.accent : 'transparent' }} />
              {on && (
                <View style={{ position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="heart" size={17} color={c.accentInk} />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

function Page({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  const c = useColors();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 24, gap: 14 }}>
      <Heading size={30}>{title}</Heading>
      <Text style={{ color: c.muted, fontSize: 16, marginBottom: 6 }}>{sub}</Text>
      {children}
    </ScrollView>
  );
}

function Label({ children }: { children: string }) {
  const c = useColors();
  return <Text style={{ color: c.text, fontSize: 16, fontWeight: '700', marginTop: 18 }}>{children}</Text>;
}

const Wrap = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>{children}</View>;
