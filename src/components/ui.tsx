import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, useColors } from '../lib/theme';
import type { Title } from '../lib/types';

export function Chip({ label, on, onPress, small }: { label: string; on: boolean; onPress: () => void; small?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[
        styles.chip,
        small && styles.chipSmall,
        { backgroundColor: on ? c.accent : c.surface, borderColor: on ? c.accent : c.line },
      ]}
    >
      <Text style={{ color: on ? c.accentInk : c.text, fontWeight: '500', fontSize: small ? 13 : 15 }}>{label}</Text>
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  ghost,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  ghost?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        ghost ? { borderWidth: 1, borderColor: c.line } : { backgroundColor: c.accent },
        { opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      <Text style={{ color: ghost ? c.text : c.accentInk, fontWeight: '600', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export function Poster({ t, width }: { t: Title; width: number }) {
  const height = width * 1.5;
  if (t.posterUrl) {
    return <Image source={{ uri: t.posterUrl }} style={{ width, height, borderRadius: 10 }} accessibilityLabel={`${t.title} poster`} />;
  }
  return (
    <View
      style={{
        width,
        height,
        borderRadius: 10,
        padding: 8,
        justifyContent: 'flex-end',
        backgroundColor: `hsl(${t.hue}, 50%, 30%)`,
        overflow: 'hidden',
      }}
    >
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `hsla(${(t.hue + 40) % 360}, 60%, 12%, 0.55)`, top: '45%' }]} />
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: width > 120 ? 20 : 13 }} numberOfLines={3}>
        {t.title}
      </Text>
      <Text style={{ color: '#ffffffd9', fontSize: 11, marginTop: 2 }}>
        {t.year} · {t.language}
      </Text>
    </View>
  );
}

export function ServiceTags({ names, mine, empty }: { names: string[]; mine: string[]; empty: string }) {
  const c = useColors();
  if (names.length === 0) return <Text style={{ color: c.muted, fontSize: 12 }}>{empty}</Text>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {names.map((n) => {
        const yours = mine.includes(n);
        return (
          <View key={n} style={{ backgroundColor: yours ? c.good : c.surface2, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 }}>
            <Text style={{ color: yours ? '#fff' : c.text, fontSize: 11, fontWeight: '600' }}>{n}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase' }}>{children}</Text>;
}

/* ---------- Toasts ---------- */

const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const c = useColors();
  const [msg, setMsg] = useState<string | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(
    (m: string) => {
      setMsg(m);
      Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }).start();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setMsg(null));
      }, 2400);
    },
    [opacity],
  );
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <Animated.View pointerEvents="none" style={[styles.toast, { backgroundColor: c.text, opacity }]} accessibilityLiveRegion="polite">
          <Text style={{ color: c.bg, fontSize: 14, fontWeight: '500' }}>{msg}</Text>
        </Animated.View>
      )}
    </ToastCtx.Provider>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1, borderRadius: radius.chip, paddingHorizontal: 14, paddingVertical: 9 },
  chipSmall: { paddingHorizontal: 11, paddingVertical: 6 },
  button: { borderRadius: radius.button, paddingVertical: 14, paddingHorizontal: 18, alignItems: 'center' },
  toast: { position: 'absolute', bottom: 100, alignSelf: 'center', maxWidth: '90%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
});
