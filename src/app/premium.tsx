import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, SectionLabel, useToast } from '../components/ui';
import { useStore } from '../lib/store';
import { useColors } from '../lib/theme';

const BENEFITS = [
  'Unlimited Pick one for me',
  'No ads',
  'New-episode and leaving-soon alerts for every show you follow',
  'Watch-together picks for 2 or more people',
  'Up to 5 family profiles',
];

/**
 * Premium paywall. Store billing (Google Play / App Store) is connected in a
 * later step; until then "Start free trial" turns Premium on locally for testing.
 */
export default function Premium() {
  const c = useColors();
  const s = useStore();
  const toast = useToast();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.surface }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <SectionLabel>Tonight Premium</SectionLabel>
        <Text style={{ color: c.text, fontSize: 26, fontWeight: '800' }}>Unlimited picks, no ads</Text>
        <View style={{ gap: 8 }}>
          {BENEFITS.map((b) => (
            <Text key={b} style={{ color: c.text, fontSize: 15 }}>
              ✓ {b}
            </Text>
          ))}
        </View>
        <Button
          label={s.premium ? "You're on Premium" : 'Start 7-day free trial'}
          disabled={s.premium}
          onPress={() => {
            s.setPremium(true);
            router.back();
            toast('Premium is on. Ads are off and picks are unlimited.');
          }}
        />
        <Text style={{ color: c.muted, fontSize: 12.5, textAlign: 'center' }}>Then ₹99 a month or ₹799 a year. Cancel anytime.</Text>
        <Button ghost label="Not now" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}
