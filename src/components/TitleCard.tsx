import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '../lib/store';
import { formatLength, reason } from '../lib/taste';
import { radius, useColors } from '../lib/theme';
import type { Title } from '../lib/types';
import { Poster, ServiceTags, useToast } from './ui';

export function TitleCard({ t, onSkip }: { t: Title; onSkip?: (t: Title) => void }) {
  const c = useColors();
  const s = useStore();
  const toast = useToast();
  const saved = s.watchlist.includes(t.id);
  const open = () => router.push(`/title/${encodeURIComponent(t.id)}`);
  const tags = t.stream.length > 0 ? t.stream : t.rent.map((r) => `Rent: ${r}`);

  return (
    <View style={{ backgroundColor: c.surface, borderColor: c.line, borderWidth: 1, borderRadius: radius.card, padding: 10, flexDirection: 'row', gap: 12 }}>
      <Pressable onPress={open} accessibilityLabel={`Open ${t.title}`}>
        <Poster t={t} width={92} />
      </Pressable>
      <View style={{ flex: 1, gap: 5, minWidth: 0 }}>
        <Pressable onPress={open}>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }} numberOfLines={2}>
            {t.title}
          </Text>
        </Pressable>
        <Text style={{ color: c.muted, fontSize: 12.5 }}>
          {t.kind === 'series' ? 'Series · ' : ''}
          {t.year} · {t.language} · {formatLength(t)} · ★ {t.rating}
        </Text>
        <View style={{ alignSelf: 'flex-start', backgroundColor: c.accentSoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
          <Text style={{ color: c.text, fontSize: 12.5 }}>{reason(t, s.weights, s.loved)}</Text>
        </View>
        <ServiceTags names={tags} mine={s.profile.services} empty={`Not streaming in ${s.profile.country}`} />
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 'auto', paddingTop: 4 }}>
          <IconBtn
            icon="heart-outline"
            label="Like"
            onPress={() => {
              s.like(t);
              toast(`Liked. More ${t.genres[0] ?? 'like this'} coming up.`);
            }}
          />
          {onSkip && <IconBtn icon="close" label="Not interested" onPress={() => onSkip(t)} />}
          <IconBtn
            icon={saved ? 'bookmark' : 'add'}
            label={saved ? 'Saved' : 'Watchlist'}
            showLabel
            on={saved}
            onPress={() => {
              s.toggleWatchlist(t);
              toast(saved ? 'Removed from your watchlist.' : 'Saved to your watchlist.');
            }}
          />
        </View>
      </View>
    </View>
  );
}

function IconBtn({
  icon,
  label,
  onPress,
  showLabel,
  on,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  showLabel?: boolean;
  on?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={{
        height: 34,
        minWidth: 34,
        paddingHorizontal: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: on ? c.accent : c.line,
        backgroundColor: on ? c.accent : 'transparent',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
      }}
    >
      <Ionicons name={icon} size={16} color={on ? c.accentInk : c.text} />
      {showLabel && <Text style={{ color: on ? c.accentInk : c.text, fontSize: 12.5, fontWeight: '600' }}>{label}</Text>}
    </Pressable>
  );
}
