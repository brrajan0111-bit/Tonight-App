import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { matchPercent } from '../lib/engine';
import { font, radius, useColors } from '../lib/theme';
import type { Title } from '../lib/types';

export type IconName = keyof typeof Ionicons.glyphMap;

export function Heading({ children, size = 24, style, lines }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle>; lines?: number }) {
  const c = useColors();
  return (
    <Text
      accessibilityRole="header"
      numberOfLines={lines}
      style={[{ color: c.text, fontFamily: size >= 24 ? font.display : font.heading, fontSize: size, lineHeight: Math.round(size * 1.14), letterSpacing: size >= 24 ? -0.5 : -0.2 }, style]}
    >
      {children}
    </Text>
  );
}

export function Chip({ label, on, onPress, small }: { label: string; on: boolean; onPress: () => void; small?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      hitSlop={small ? 5 : 0}
      style={[styles.chip, small && styles.chipSmall, { backgroundColor: on ? c.accent : c.surface2 }]}
    >
      <Text style={{ color: on ? c.accentInk : c.text, fontWeight: '600', fontSize: small ? 13.5 : 15 }}>{label}</Text>
    </Pressable>
  );
}

export function Button({
  label,
  icon,
  onPress,
  ghost,
  disabled,
  style,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  ghost?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const ink = ghost ? c.text : c.accentInk;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, { backgroundColor: ghost ? c.surface2 : c.accent, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}
    >
      {icon && <Ionicons name={icon} size={18} color={ink} />}
      <Text numberOfLines={1} style={{ color: ink, fontWeight: '700', fontSize: 16, flexShrink: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Round icon button for use over pictures. */
export function RoundButton({ icon, label, onPress, size = 44, color, bg }: { icon: IconName; label: string; onPress: () => void; size?: number; color?: string; bg?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg ?? 'rgba(10,12,19,0.62)',
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pressed ? 0.92 : 1 }],
      })}
    >
      <Ionicons name={icon} size={size * 0.48} color={color ?? '#fff'} />
    </Pressable>
  );
}

/** Poster image, or a coloured card with the name when there is none. Fills its parent unless given a width. */
export function Poster({ t, width, style }: { t: Title; width?: number; style?: StyleProp<ViewStyle> }) {
  const box: ViewStyle = width ? { width, height: width * 1.5, borderRadius: radius.poster } : { width: '100%', height: '100%' };
  return (
    <View style={[box, { overflow: 'hidden', backgroundColor: `hsl(${t.hue}, 34%, 20%)`, justifyContent: 'flex-end' }, style]}>
      {t.posterUrl ? (
        <Image source={t.posterUrl} style={StyleSheet.absoluteFill} contentFit="cover" transition={180} accessibilityLabel={`${t.title} poster`} />
      ) : (
        <Heading size={16} lines={4} style={{ padding: 10 }}>
          {t.title}
        </Heading>
      )}
    </View>
  );
}

/** "92% match". Hidden for weak guesses, where a number would only mislead. */
export function Match({ p, big, min = 0.55 }: { p: number; big?: boolean; min?: number }) {
  const c = useColors();
  if (p < min) return null;
  return (
    <View style={{ backgroundColor: c.good, borderRadius: 7, paddingHorizontal: big ? 9 : 6, paddingVertical: big ? 4 : 2, alignSelf: 'flex-start' }}>
      <Text style={{ color: c.goodInk, fontWeight: '800', fontSize: big ? 14 : 11.5, fontVariant: ['tabular-nums'] }}>
        {matchPercent(p)}%{big ? ' match' : ''}
      </Text>
    </View>
  );
}

export function Empty({ icon, title, body, children }: { icon: IconName; title: string; body: string; children?: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', gap: 10, padding: 32, paddingTop: 56 }}>
      <Ionicons name={icon} size={34} color={c.accent} />
      <Heading size={20} style={{ textAlign: 'center' }}>
        {title}
      </Heading>
      <Text style={{ color: c.muted, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 300 }}>{body}</Text>
      {children}
    </View>
  );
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
        <Animated.View style={[styles.toast, { backgroundColor: c.text, opacity, pointerEvents: 'none' }]} accessibilityLiveRegion="polite">
          <Text style={{ color: c.bg, fontSize: 14, fontWeight: '600' }}>{msg}</Text>
        </Animated.View>
      )}
    </ToastCtx.Provider>
  );
}

const styles = StyleSheet.create({
  chip: { borderRadius: radius.chip, paddingHorizontal: 16, paddingVertical: 11 },
  chipSmall: { paddingHorizontal: 13, paddingVertical: 8 },
  button: { borderRadius: radius.button, minHeight: 50, paddingHorizontal: 18, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  toast: { position: 'absolute', bottom: 104, alignSelf: 'center', maxWidth: '90%', paddingHorizontal: 16, paddingVertical: 11, borderRadius: 14 },
});
