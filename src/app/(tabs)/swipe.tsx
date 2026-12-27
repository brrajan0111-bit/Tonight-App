import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openTitle } from '../../components/Rail';
import { SeenSheet } from '../../components/Sheet';
import { Empty, Heading, Match, Poster, RoundButton, useToast } from '../../components/ui';
import { reasons, teachingDeck, type Ranked } from '../../lib/engine';
import { formatLength } from '../../lib/format';
import { useStore } from '../../lib/store';
import { useColors } from '../../lib/theme';
import type { Rating, Title } from '../../lib/types';

const native = Platform.OS !== 'web';

/** Swipe right to save, left if it's not for you. Every answer trains the engine. */
export default function Swipe() {
  const c = useColors();
  const s = useStore();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [deck, setDeck] = useState<Ranked[]>([]);
  const [count, setCount] = useState(0);
  const [seen, setSeen] = useState<Title | null>(null);

  const saved = useMemo(() => new Set(s.watchlist), [s.watchlist]);
  // Deal a few cards at a time, so each new hand uses what the last one taught.
  useEffect(() => {
    if (deck.length > 1) return;
    const open = s.ranked.filter((r) => !saved.has(r.t.id) && r.t.id !== deck[0]?.t.id);
    const more = teachingDeck(open, s.brain, 6);
    if (more.length) setDeck([...deck, ...more]);
  }, [deck, s.ranked, s.brain, saved]);

  const next = () => {
    setDeck((d) => d.slice(1));
    setCount((n) => n + 1);
  };
  const top = deck[0];

  const act = (dir: 'left' | 'right') => {
    if (!top) return;
    if (dir === 'right') s.toggleWatchlist(top.t);
    else s.rate(top.t, -2);
    next();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 8 }}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
        <Heading size={28}>Want to watch?</Heading>
        <Text style={{ color: c.muted, fontSize: 14.5, marginTop: 2 }}>
          {count === 0 ? 'Swipe right for yes, left for no.' : `${count} answered. ${count < 5 ? 'Keep going, it adds up.' : 'Your Tonight page has been updated.'}`}
        </Text>
      </View>
      {top ? (
        <>
          <View style={{ flex: 1, marginHorizontal: 16 }}>
            {deck[1] && (
              <View key={deck[1].t.id} style={[StyleSheet.absoluteFill, { transform: [{ scale: 0.95 }, { translateY: 14 }], opacity: 0.55, borderRadius: 24, overflow: 'hidden' }]}>
                <Poster t={big(deck[1].t)} />
              </View>
            )}
            <Card key={top.t.id} r={top} onSwipe={act} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 26, paddingTop: 26, paddingBottom: 14 }}>
            <Action icon="close" label="Not for me" color={c.bad} onPress={() => act('left')} />
            <Action icon="eye" label="Seen it" color={c.text} onPress={() => setSeen(top.t)} />
            <Action icon="bookmark" label="Want to watch" color={c.good} onPress={() => act('right')} />
          </View>
        </>
      ) : s.loading ? (
        <ActivityIndicator color={c.accent} size="large" style={{ marginTop: 120 }} />
      ) : (
        <Empty icon="checkmark-done" title="You're all caught up" body="You've answered everything we have for now. New titles arrive as your taste grows." />
      )}
      <SeenSheet
        title={seen}
        onClose={() => setSeen(null)}
        onDone={(r: Rating) => {
          if (seen) {
            s.rate(seen, r);
            if (r > 0) toast(`Noted. More like ${seen.title} on the way.`);
          }
          setSeen(null);
          next();
        }}
      />
    </View>
  );
}

const big = (t: Title): Title => ({ ...t, posterUrl: t.posterUrl?.replace('/w342/', '/w780/') });

function Action({ icon, label, color, onPress }: { icon: 'close' | 'eye' | 'bookmark'; label: string; color: string; onPress: () => void }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', gap: 7, width: 92 }}>
      <RoundButton icon={icon} label={label} onPress={onPress} size={62} color={color} bg={c.surface2} />
      <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

function Card({ r, onSwipe }: { r: Ranked; onSwipe: (d: 'left' | 'right') => void }) {
  const c = useColors();
  const s = useStore();
  const { width } = useWindowDimensions();
  const pos = useRef(new Animated.ValueXY()).current;
  const latest = useRef(onSwipe);
  latest.current = onSwipe;
  const why = reasons(r.t, r, s.brain, s.loved)[0];

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderMove: (_, g) => pos.setValue({ x: g.dx, y: g.dy * 0.3 }),
        onPanResponderRelease: (_, g) => {
          const far = Math.abs(g.dx) > width * 0.28 || (Math.abs(g.vx) > 0.6 && Math.abs(g.dx) > 30);
          if (!far) {
            Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: native }).start();
            return;
          }
          const dir = g.dx > 0 ? 'right' : 'left';
          Animated.timing(pos, { toValue: { x: Math.sign(g.dx) * width * 1.3, y: g.dy }, duration: 190, useNativeDriver: native }).start(() => latest.current(dir));
        },
        onPanResponderTerminate: () => Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: native }).start(),
      }),
    [pos, width],
  );

  const rotate = pos.x.interpolate({ inputRange: [-width, width], outputRange: ['-14deg', '14deg'] });
  const yes = pos.x.interpolate({ inputRange: [20, width * 0.28], outputRange: [0, 1], extrapolate: 'clamp' });
  const no = pos.x.interpolate({ inputRange: [-width * 0.28, -20], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <Animated.View {...pan.panHandlers} style={[StyleSheet.absoluteFill, { borderRadius: 24, overflow: 'hidden', transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}>
      <Poster t={big(r.t)} />
      <LinearGradient colors={['transparent', 'rgba(10,12,19,0.75)', 'rgba(10,12,19,0.97)']} locations={[0.42, 0.7, 1]} style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]} />
      <Stamp text="WANT TO WATCH" color={c.good} style={{ left: 18, opacity: yes, transform: [{ rotate: '-10deg' }] }} />
      <Stamp text="NOT FOR ME" color={c.bad} style={{ right: 18, opacity: no, transform: [{ rotate: '10deg' }] }} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 18, gap: 7 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Match p={r.p} big />
          <Text numberOfLines={1} style={{ color: '#e3e1dc', fontSize: 13.5, flex: 1 }}>
            {[r.t.year, r.t.language, formatLength(r.t)].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Heading size={28} lines={2}>
          {r.t.title}
        </Heading>
        <Text numberOfLines={2} style={{ color: '#d5d3ce', fontSize: 14.5, lineHeight: 20 }}>
          {r.t.overview}
        </Text>
        <View style={{ flexDirection: 'row', gap: 7, alignItems: 'center' }}>
          <Ionicons name={why.icon} size={15} color={c.accent} />
          <Text numberOfLines={1} style={{ color: c.text, fontSize: 14, flex: 1 }}>
            {why.text}
          </Text>
          <Text onPress={() => openTitle(r.t)} accessibilityRole="link" style={{ color: c.accent, fontSize: 14, fontWeight: '700', paddingVertical: 6 }}>
            Details
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

function Stamp({ text, color, style }: { text: string; color: string; style: object }) {
  return (
    <Animated.View style={[{ position: 'absolute', top: 30, borderWidth: 3, borderColor: color, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(10,12,19,0.6)' }, style]}>
      <Text style={{ color, fontWeight: '800', fontSize: 20 }}>{text}</Text>
    </Animated.View>
  );
}
