import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect } from 'expo-router';
import Tabs from 'expo-router/js-tabs';
import { ActivityIndicator, View, type ColorValue } from 'react-native';
import type { IconName } from '../../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../../lib/store';
import { useColors } from '../../lib/theme';

const icon =
  (on: IconName, off: IconName) =>
  ({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) => <Ionicons name={focused ? on : off} color={color as string} size={size} />;

export default function TabsLayout() {
  const c = useColors();
  const s = useStore();
  const insets = useSafeAreaInsets();
  if (!s.ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <ActivityIndicator color={c.accent} />
      </View>
    );
  }
  if (!s.onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line, height: 60 + insets.bottom, paddingTop: 6 },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Tonight', tabBarIcon: icon('moon', 'moon-outline') }} />
      <Tabs.Screen name="swipe" options={{ title: 'Swipe', tabBarIcon: icon('albums', 'albums-outline') }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: icon('search', 'search-outline') }} />
      <Tabs.Screen name="watchlist" options={{ title: 'My list', tabBarIcon: icon('bookmark', 'bookmark-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'My taste', tabBarIcon: icon('finger-print', 'finger-print-outline') }} />
    </Tabs>
  );
}
