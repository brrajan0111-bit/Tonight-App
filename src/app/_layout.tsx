import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, useFonts } from '@expo-google-fonts/bricolage-grotesque';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Button, ToastProvider } from '../components/ui';
import { StoreProvider } from '../lib/store';
import { useColors } from '../lib/theme';

export default function RootLayout() {
  const c = useColors();
  const [loaded, error] = useFonts({ BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold });
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <ToastProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
            <Stack.Screen name="title/[id]" />
            <Stack.Screen name="premium" options={{ presentation: 'modal' }} />
            <Stack.Screen name="privacy" options={{ headerShown: true, title: 'Privacy policy', headerStyle: { backgroundColor: c.bg }, headerTintColor: c.text }} />
            <Stack.Screen name="about" options={{ headerShown: true, title: 'About', headerStyle: { backgroundColor: c.bg }, headerTintColor: c.text }} />
          </Stack>
        </ToastProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

/** Shown instead of a crash. The small print is for us, from a screenshot. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const c = useColors();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
      <Text style={{ color: c.text, fontSize: 24, fontWeight: '800' }}>Something went wrong</Text>
      <Text style={{ color: c.muted, fontSize: 16, lineHeight: 23 }}>Your list and ratings are safe. Try again. If it keeps happening, send us a screenshot of this page.</Text>
      <Button label="Try again" onPress={retry} />
      <Text selectable style={{ color: c.muted, fontSize: 12 }}>
        {error.message}
        {'\n'}
        {error.stack?.split('\n').slice(1, 6).join('\n')}
      </Text>
    </ScrollView>
  );
}
