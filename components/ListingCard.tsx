import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Skeleton, Text, tap } from '@/components/ui';
import { categoryOf, conditionLabel, formatPrice, timeAgo } from '@/lib/catalog';
import { photoUrl } from '@/lib/supabase';
import { radius, space, useColors } from '@/lib/theme';
import { useSavedStore } from '@/hooks/useSaved';
import { useUserId } from '@/stores/auth';
import type { ListingWithSeller } from '@/lib/api';

export const ListingCard = memo(function ListingCard({ item, width, compact }: {
  item: ListingWithSeller; width: number; compact?: boolean;
}) {
  const c = useColors();
  const me = useUserId();
  const saved = useSavedStore((s) => s.ids.has(item.id));
  const toggle = useSavedStore((s) => s.toggle);
  const cat = categoryOf(item.category);
  const img = photoUrl(item.photos[0]);
  const mine = item.seller_id === me;
  const imgH = compact ? width * 0.8 : width;

  return (
    <Pressable onPress={() => { tap(); router.push(`/listing/${item.id}`); }}
      accessibilityRole="button" accessibilityLabel={`${item.title}, ${formatPrice(item)}`}
      style={({ pressed }) => [{ width, opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
      <View style={[styles.imageWrap, { height: imgH, backgroundColor: c.surfaceAlt }]}>
        {img ? (
          <Image source={img} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} recyclingKey={item.id} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.noImage, { backgroundColor: cat.tint + '22' }]}>
            <Ionicons name={item.kind === 'wanted' ? 'search' : cat.icon} size={width * 0.22} color={cat.tint} />
          </View>
        )}
        {item.kind === 'wanted' && (
          <View style={[styles.flag, { backgroundColor: c.info }]}><Text variant="label" color="#fff">WANTED</Text></View>
        )}
        {item.status === 'reserved' && (
          <View style={[styles.flag, { backgroundColor: c.ink }]}><Text variant="label" color={c.onInk}>RESERVED</Text></View>
        )}
        {item.status === 'sold' && (
          <View style={[styles.flag, { backgroundColor: c.success }]}><Text variant="label" color="#fff">SOLD</Text></View>
        )}
        {!mine && (
          <Pressable onPress={() => me && toggle(me, item.id)} hitSlop={8} accessibilityRole="button"
            accessibilityLabel={saved ? 'Remove from saved' : 'Save'}
            style={[styles.heart, { backgroundColor: c.surface }]}>
            <Ionicons name={saved ? 'heart' : 'heart-outline'} size={18} color={saved ? c.danger : c.text} />
          </Pressable>
        )}
      </View>
      <Text variant="price" style={{ marginTop: space.sm }} numberOfLines={1}>{formatPrice(item)}</Text>
      <Text variant="body" numberOfLines={compact ? 1 : 2} style={{ marginTop: 2 }}>{item.title}</Text>
      <Text variant="small" color="textFaint" numberOfLines={1} style={{ marginTop: 2 }}>
        {[conditionLabel(item.condition), timeAgo(item.bumped_at)].filter(Boolean).join(' · ')}
      </Text>
    </Pressable>
  );
});

export function ListingCardSkeleton({ width }: { width: number }) {
  return (
    <View style={{ width }}>
      <Skeleton height={width} radius={radius.lg} />
      <Skeleton height={16} width="45%" style={{ marginTop: 10 }} />
      <Skeleton height={14} width="85%" style={{ marginTop: 8 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  imageWrap: { borderRadius: radius.lg, overflow: 'hidden' },
  noImage: { alignItems: 'center', justifyContent: 'center' },
  flag: { position: 'absolute', top: 10, left: 10, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  heart: { position: 'absolute', top: 8, right: 8, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
