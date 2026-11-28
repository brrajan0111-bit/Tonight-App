import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Poster, SectionLabel, useToast } from '../components/ui';
import { COUNTRIES, countryByName } from '../lib/countries';
import { RATE_IDS } from '../lib/sampleData';
import { DEFAULT_PROFILE, useStore } from '../lib/store';
import { formatLength } from '../lib/taste';
import { useColors } from '../lib/theme';
import { GENRES, LANGUAGES, MOODS, type Profile, type Rating } from '../lib/types';

const STEPS = 6;
const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

export default function Onboarding() {
  const c = useColors();
  const s = useStore();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>({
    ...DEFAULT_PROFILE,
    ...s.profile,
    services: s.profile.services.length ? s.profile.services : ['Netflix', 'Prime Video'],
    languages: s.profile.languages.length ? s.profile.languages : ['Hindi', 'English'],
  });
  const [ratings, setRatings] = useState<Record<string, Rating>>({});
  const [rateIdx, setRateIdx] = useState(0);
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));

  const finish = (r = ratings) => {
    s.finishOnboarding(p, r);
    router.replace('/');
    toast('Your feed is ready.');
  };

  const canNext = step === 3 ? p.languages.length > 0 : step === 4 ? p.genres.length >= 3 : true;
  const services = countryByName(p.country).services;

  let body: React.ReactNode = null;
  if (step === 0) {
    body = (
      <View style={{ gap: 14, paddingTop: 48 }}>
        <Text style={{ color: c.accent, fontSize: 28, fontWeight: '800' }}>Tonight.</Text>
        <Text style={{ color: c.text, fontSize: 30, fontWeight: '700', lineHeight: 34 }}>What should you watch tonight?</Text>
        <Text style={{ color: c.muted, fontSize: 15 }}>
          Answer 6 quick questions. We'll find movies and series you'll like and show where to stream them in your country.
        </Text>
        <Text style={{ color: c.muted, fontSize: 13 }}>Takes about 2 minutes. You can change any answer later.</Text>
        <Button ghost label="Import ratings from Letterboxd, IMDb or Trakt" onPress={() => toast('Import is coming in the next update.')} />
      </View>
    );
  } else if (step === 1) {
    body = (
      <Q n={1} label="Country" title="Where do you watch from?" sub="Streaming catalogues differ by country.">
        <Wrap>
          {COUNTRIES.map((k) => (
            <Chip key={k.code} label={k.name} on={p.country === k.name} onPress={() => set({ country: k.name, services: p.services.filter((x) => k.services.includes(x)) })} />
          ))}
        </Wrap>
      </Q>
    );
  } else if (step === 2) {
    body = (
      <Q n={2} label="Your services" title="Which apps do you pay for?" sub="We'll put titles on these first.">
        <Wrap>
          {services.map((x) => (
            <Chip key={x} label={x} on={p.services.includes(x)} onPress={() => set({ services: toggle(p.services, x) })} />
          ))}
        </Wrap>
      </Q>
    );
  } else if (step === 3) {
    body = (
      <Q n={3} label="Languages" title="Which languages do you watch in?">
        <Wrap>
          {LANGUAGES.map((x) => (
            <Chip key={x} label={x} on={p.languages.includes(x)} onPress={() => set({ languages: toggle(p.languages, x) })} />
          ))}
        </Wrap>
        <View style={{ alignSelf: 'flex-start' }}>
          <Chip label="Subtitles are fine" on={p.subtitlesOk} onPress={() => set({ subtitlesOk: !p.subtitlesOk })} />
        </View>
      </Q>
    );
  } else if (step === 4) {
    body = (
      <Q n={4} label="Genres" title="Pick 3 or more genres you love">
        <Wrap>
          {GENRES.map((x) => (
            <Chip key={x} label={x} on={p.genres.includes(x)} onPress={() => set({ genres: toggle(p.genres, x), avoid: p.avoid.filter((a) => a !== x) })} />
          ))}
        </Wrap>
        <Text style={{ color: c.muted, fontSize: 13, marginTop: 8 }}>Never show me (optional)</Text>
        <Wrap>
          {GENRES.filter((g) => !p.genres.includes(g)).map((x) => (
            <Chip key={x} small label={x} on={p.avoid.includes(x)} onPress={() => set({ avoid: toggle(p.avoid, x) })} />
          ))}
        </Wrap>
      </Q>
    );
  } else if (step === 5) {
    body = (
      <Q n={5} label="Mood" title="What are you usually in the mood for?">
        <Wrap>
          {MOODS.map((x) => (
            <Chip key={x} label={x} on={p.moods.includes(x)} onPress={() => set({ moods: toggle(p.moods, x) })} />
          ))}
        </Wrap>
        <Text style={{ color: c.muted, fontSize: 13, marginTop: 8 }}>Movie length</Text>
        <Wrap>
          <Chip label="Under 2 hours" on={p.shortOnly} onPress={() => set({ shortOnly: true })} />
          <Chip label="Any length" on={!p.shortOnly} onPress={() => set({ shortOnly: false })} />
        </Wrap>
      </Q>
    );
  } else {
    const t = s.byId(RATE_IDS[rateIdx]);
    const rate = (r: Rating) => {
      const next = t ? { ...ratings, [t.id]: r } : ratings;
      setRatings(next);
      if (rateIdx < RATE_IDS.length - 1) setRateIdx(rateIdx + 1);
      else finish(next);
    };
    body = (
      <Q n={6} label="Rate some titles" title="Seen these?" sub={`${rateIdx + 1} of ${RATE_IDS.length}. This teaches us the most.`}>
        {t && (
          <View style={{ alignItems: 'center', gap: 12 }}>
            <Poster t={t} width={170} />
            <Text style={{ color: c.text, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>{t.title}</Text>
            <Text style={{ color: c.muted, fontSize: 13 }}>
              {t.kind === 'series' ? 'Series · ' : ''}
              {t.genres.join(', ')} · {formatLength(t)}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, width: '100%' }}>
              {(
                [
                  [3, 'Loved it'],
                  [1, 'Liked it'],
                  [-2, 'Not for me'],
                  [0, "Haven't seen"],
                ] as [Rating, string][]
              ).map(([r, l]) => (
                <Pressable
                  key={l}
                  onPress={() => rate(r)}
                  accessibilityRole="button"
                  style={{ flexBasis: '48%', flexGrow: 1, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, borderRadius: 12, padding: 13, alignItems: 'center' }}
                >
                  <Text style={{ color: c.text, fontWeight: '600' }}>{l}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </Q>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {step > 0 && (
          <View style={{ flexDirection: 'row', gap: 4, marginBottom: 20 }}>
            {Array.from({ length: STEPS }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? c.accent : c.line }} />
            ))}
          </View>
        )}
        {body}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8, padding: 16, borderTopWidth: 1, borderTopColor: c.line }}>
        {step > 0 && <Button ghost label="Back" onPress={() => setStep(step - 1)} />}
        <Button
          style={{ flex: 1 }}
          label={step === 0 ? 'Get started' : step === 6 ? 'Skip the rest' : 'Next'}
          disabled={!canNext}
          onPress={() => (step === 6 ? finish() : setStep(step + 1))}
        />
      </View>
    </SafeAreaView>
  );
}

function Q({ n, label, title, sub, children }: { n: number; label: string; title: string; sub?: string; children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 12 }}>
      <SectionLabel>
        {n} of {STEPS} · {label}
      </SectionLabel>
      <Text style={{ color: c.text, fontSize: 24, fontWeight: '700' }}>{title}</Text>
      {sub && <Text style={{ color: c.muted, fontSize: 15 }}>{sub}</Text>}
      {children}
    </View>
  );
}

const Wrap = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
