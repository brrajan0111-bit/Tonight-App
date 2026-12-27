import type { ReactNode } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../lib/store';
import { useColors } from '../lib/theme';
import type { Rating, SkipReason, Title } from '../lib/types';
import { Heading, useToast } from './ui';

export function BottomSheet({ visible, onClose, children, label }: { visible: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: c.scrim }} onPress={onClose} accessibilityLabel="Close" />
      <View
        accessibilityLabel={label}
        style={{ backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 20 + insets.bottom, gap: 10 }}
      >
        {children}
      </View>
    </Modal>
  );
}

export const RATINGS: [Rating, string][] = [
  [3, 'Loved it'],
  [1, 'Liked it'],
  [-2, 'Not for me'],
];

export function Choice({ title, sub, onPress }: { title: string; sub?: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ backgroundColor: c.surface2, borderRadius: 14, padding: 15, opacity: pressed ? 0.75 : 1 })}>
      <Text style={{ color: c.text, fontWeight: '600', fontSize: 16 }}>{title}</Text>
      {sub && <Text style={{ color: c.muted, fontSize: 13.5, marginTop: 2 }}>{sub}</Text>}
    </Pressable>
  );
}

/** "You've seen it. How was it?" */
export function SeenSheet({ title, onClose, onDone }: { title: Title | null; onClose: () => void; onDone: (r: Rating) => void }) {
  return (
    <BottomSheet visible={!!title} onClose={onClose} label="How was it?">
      <Heading size={21}>How was {title?.title}?</Heading>
      {RATINGS.map(([r, l]) => (
        <Choice key={l} title={l} onPress={() => onDone(r)} />
      ))}
      <Choice title="Can't remember" onPress={() => onDone(0)} />
    </BottomSheet>
  );
}

const REASONS: { why: SkipReason; title: string; sub: string; done: (t: Title) => string }[] = [
  { why: 'taste', title: 'Not my kind of thing', sub: "We'll steer away from titles like it", done: (t) => `Got it. Fewer like ${t.title}.` },
  { why: 'later', title: 'Not tonight', sub: "It can come back tomorrow", done: () => 'Hidden until tomorrow.' },
  { why: 'apps', title: "I can't watch it", sub: "Hides it. Your taste stays the same", done: () => 'Hidden. Your taste is unchanged.' },
];

export function SkipSheet({ title, onClose, onSkipped }: { title: Title | null; onClose: () => void; onSkipped?: () => void }) {
  const s = useStore();
  const toast = useToast();
  return (
    <BottomSheet visible={!!title} onClose={onClose} label="Why hide this?">
      <Heading size={21}>Why hide {title?.title}?</Heading>
      {REASONS.map((r) => (
        <Choice
          key={r.why}
          title={r.title}
          sub={r.sub}
          onPress={() => {
            if (!title) return;
            s.skip(title, r.why);
            toast(r.done(title));
            onClose();
            onSkipped?.();
          }}
        />
      ))}
    </BottomSheet>
  );
}
