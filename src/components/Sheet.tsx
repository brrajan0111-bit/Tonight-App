import type { ReactNode } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../lib/store';
import { useColors } from '../lib/theme';
import type { SkipReason, Title } from '../lib/types';
import { useToast } from './ui';

export function BottomSheet({ visible, onClose, children, label }: { visible: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: c.scrim }} onPress={onClose} accessibilityLabel="Close" />
      <View
        accessibilityLabel={label}
        style={{ backgroundColor: c.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, paddingBottom: 16 + insets.bottom, gap: 8 }}
      >
        {children}
      </View>
    </Modal>
  );
}

const REASONS: { why: SkipReason; title: string; sub: (t: Title) => string }[] = [
  { why: 'seen', title: 'Already seen it', sub: () => "We'll add it to your history" },
  { why: 'taste', title: 'Not my kind of title', sub: (t) => `Fewer ${t.genres[0] ?? ''} titles like this` },
  { why: 'apps', title: 'Not on my apps', sub: () => 'Hide it, no change to your taste' },
  { why: 'later', title: 'Just not tonight', sub: () => 'Hide it for now' },
];

const DONE: Record<SkipReason, (t: Title) => string> = {
  seen: (t) => `Added ${t.title} to your history.`,
  taste: (t) => `Got it. Fewer titles like ${t.title}.`,
  apps: () => 'Hidden. Your taste is unchanged.',
  later: () => 'Hidden for tonight.',
};

export function SkipSheet({ title, onClose }: { title: Title | null; onClose: () => void }) {
  const c = useColors();
  const s = useStore();
  const toast = useToast();
  return (
    <BottomSheet visible={!!title} onClose={onClose} label="Why skip?">
      {title && (
        <>
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>Why skip {title.title}?</Text>
          <Text style={{ color: c.muted, fontSize: 13, marginBottom: 4 }}>One tap. It helps us pick better.</Text>
          {REASONS.map((r) => (
            <Pressable
              key={r.why}
              accessibilityRole="button"
              onPress={() => {
                s.skip(title, r.why);
                onClose();
                toast(DONE[r.why](title));
              }}
              style={{ borderWidth: 1, borderColor: c.line, backgroundColor: c.bg, borderRadius: 12, padding: 13 }}
            >
              <Text style={{ color: c.text, fontWeight: '500', fontSize: 15 }}>{r.title}</Text>
              <Text style={{ color: c.muted, fontSize: 12.5 }}>{r.sub(title)}</Text>
            </Pressable>
          ))}
        </>
      )}
    </BottomSheet>
  );
}
