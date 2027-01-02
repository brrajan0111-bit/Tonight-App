import { router } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { AdChoices } from '../components/AdCard';
import { Button } from '../components/ui';
import { useStore } from '../lib/store';
import { useColors } from '../lib/theme';

export default function About() {
  const c = useColors();
  const s = useStore();
  const P = ({ children }: { children: string }) => <Text style={{ color: c.text, fontSize: 14, lineHeight: 21 }}>{children}</Text>;
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, gap: 12 }}>
      <P>Tonight suggests movies and series you'll like and shows where to watch them in your country.</P>
      <P>This product uses the TMDB API but is not endorsed or certified by TMDB.</P>
      <P>Where-to-watch data is provided by JustWatch.</P>
      {!s.live && <P>You are seeing built-in sample data. Live data turns on when a TMDB key is added.</P>}
      <Button ghost label="Privacy policy" onPress={() => router.push('/privacy')} />
      <AdChoices />
      <Button ghost label="Reset the app (clears your taste and lists)" onPress={() => s.resetAll()} />
    </ScrollView>
  );
}
