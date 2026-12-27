import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Heading, useToast } from '../components/ui';
import { PRICES } from '../lib/config';
import { FREE_PICKS_PER_DAY } from '../lib/format';
import { useStore } from '../lib/store';
import { useColors } from '../lib/theme';

const NOW = ['Unlimited "Pick for me"', 'No ads'];
const LATER = ['Alerts for new episodes', 'Picks for two or more people', 'Family profiles'];

/**
 * Premium paywall. Store billing (Google Play / App Store) is connected in a
 * later step; until then the button turns Premium on locally for testing.
 */
export default function Premium() {
  const c = useColors();
  const s = useStore();
  const toast = useToast();
  const price = s.profile.country === 'India' ? PRICES.india : PRICES.elsewhere;
  const List = ({ items, soon }: { items: string[]; soon?: boolean }) => (
    <View style={{ gap: 12 }}>
      {items.map((b) => (
        <View key={b} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Ionicons name={soon ? 'time-outline' : 'checkmark-circle'} size={21} color={soon ? c.muted : c.good} />
          <Text style={{ color: soon ? c.muted : c.text, fontSize: 17 }}>{b}</Text>
        </View>
      ))}
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 36, gap: 22 }}>
        <Heading size={34}>Never run out of picks</Heading>
        {!s.premium && s.picksLeft === 0 && <Text style={{ color: c.muted, fontSize: 16 }}>You've used today's {FREE_PICKS_PER_DAY} free picks. They refill tomorrow.</Text>}
        <List items={NOW} />
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }}>Coming later, included</Text>
        <List items={LATER} soon />
        <View style={{ gap: 10, marginTop: 8 }}>
          <Button
            label={s.premium ? "You're on Premium" : 'Start 7-day free trial'}
            disabled={s.premium}
            onPress={() => {
              s.setPremium(true);
              router.back();
              toast('Premium is on.');
            }}
          />
          <Text style={{ color: c.muted, fontSize: 13, textAlign: 'center' }}>
            Then {price.month} a month or {price.year} a year. Cancel anytime.
          </Text>
          <Button ghost label="Not now" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
