import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, Input, Text, tap } from '@/components/ui';
import { CATEGORIES, CONDITIONS } from '@/lib/catalog';
import { pickPhotos, uploadPhoto, removePhotos } from '@/lib/photos';
import { photoUrl, supabase, friendlyError } from '@/lib/supabase';
import { radius, space, useColors } from '@/lib/theme';
import { choose, notify } from '@/lib/dialog';
import { useUserId } from '@/stores/auth';
import type { CategoryKey, Condition, Listing, ListingKind, PriceType } from '@/types/database';

const MAX_PHOTOS = 5;

type Photo = { key: string; local?: string; path?: string };

export function ListingForm({ initial, initialKind = 'offer', onSaved }: {
  initial?: Listing; initialKind?: ListingKind; onSaved: (id: string) => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const me = useUserId()!;
  const editing = !!initial;

  const [kind, setKind] = useState<ListingKind>(initial?.kind ?? initialKind);
  const [photos, setPhotos] = useState<Photo[]>((initial?.photos ?? []).map((p) => ({ key: p, path: p })));
  const [title, setTitle] = useState(initial?.title ?? '');
  const [category, setCategory] = useState<CategoryKey | null>(initial?.category ?? null);
  const [condition, setCondition] = useState<Condition | null>(initial?.condition ?? null);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [priceType, setPriceType] = useState<PriceType>(initial?.price_type ?? 'fixed');
  const [price, setPrice] = useState(initial?.price != null ? String(Number(initial.price)) : '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');

  const wanted = kind === 'wanted';
  const needsCondition = !wanted && category && !['services', 'food', 'events', 'hostel'].includes(category);

  const addPhotos = async (camera: boolean) => {
    const uris = await pickPhotos(MAX_PHOTOS - photos.length, camera);
    if (uris.length) setPhotos((p) => [...p, ...uris.map((u) => ({ key: u, local: u }))].slice(0, MAX_PHOTOS));
  };

  const choosePhotoSource = () => {
    if (Platform.OS === 'web') return addPhotos(false);
    choose('Add photos', [
      { label: 'Take photo', run: () => addPhotos(true) },
      { label: 'Choose from library', run: () => addPhotos(false) },
    ]);
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (title.trim().length < 3) e.title = 'Give it a clear title (at least 3 characters).';
    if (!category) e.category = 'Pick a category so people can find it.';
    if (!wanted && priceType !== 'free') {
      const n = Number(price);
      if (!price.trim() || isNaN(n) || n <= 0) e.price = 'Enter a price in cedis, or mark it as free.';
    }
    if (wanted && price.trim() && isNaN(Number(price))) e.price = 'Enter a number, or leave it empty.';
    if (!wanted && !photos.length) e.photos = 'Add at least one photo. Listings with photos sell much faster.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) { tap('warning'); return; }
    setBusy(true);
    const uploaded: string[] = [];
    try {
      const paths: string[] = [];
      for (let i = 0; i < photos.length; i++) {
        const ph = photos[i]!;
        if (ph.path) { paths.push(ph.path); continue; }
        setProgress(`Uploading photo ${i + 1} of ${photos.length}…`);
        const path = await uploadPhoto(ph.local!, me, 'listing-photos');
        uploaded.push(path); paths.push(path);
      }
      setProgress(editing ? 'Saving…' : 'Publishing…');
      const row = {
        kind, title: title.trim(), category: category!, description: description.trim(),
        condition: needsCondition ? condition : null,
        price_type: wanted && priceType === 'free' ? 'fixed' : priceType,
        price: priceType === 'free' && !wanted ? 0 : price.trim() ? Number(price) : null,
        photos: paths,
      };
      if (editing) {
        const { error } = await supabase.from('listings').update(row).eq('id', initial!.id);
        if (error) throw error;
        const removed = (initial!.photos ?? []).filter((p) => !paths.includes(p));
        removePhotos(removed).catch(() => {});
        tap('success'); onSaved(initial!.id);
      } else {
        const { data, error } = await supabase.from('listings').insert({ ...row, seller_id: me }).select('id').single();
        if (error) throw error;
        tap('success'); onSaved((data as { id: string }).id);
      }
    } catch (e) {
      removePhotos(uploaded).catch(() => {});
      tap('warning');
      notify(editing ? 'Couldn\'t save' : 'Couldn\'t publish', friendlyError(e));
    } finally {
      setBusy(false); setProgress('');
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center' }}>
          {!editing && (
            <View style={[styles.segment, { backgroundColor: c.surfaceAlt }]}>
              {(['offer', 'wanted'] as const).map((k) => (
                <Pressable key={k} onPress={() => { tap(); setKind(k); setErrors({}); }} accessibilityRole="tab" accessibilityLabel={k === 'offer' ? 'I\'m selling' : 'I\'m looking for'}
                  accessibilityState={{ selected: kind === k }}
                  style={[styles.segmentItem, kind === k && { backgroundColor: c.surface }]}>
                  <Ionicons name={k === 'offer' ? 'pricetag-outline' : 'search-outline'} size={16} color={c.text} />
                  <Text variant="bodyStrong" style={{ marginLeft: 6 }}>{k === 'offer' ? 'I\'m selling' : 'I\'m looking for'}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* Photos */}
          <Text variant="heading" style={styles.h}>Photos{wanted ? ' (optional)' : ''}</Text>
          <Text variant="small" color="textMuted" style={{ marginBottom: space.md }}>
            {wanted ? 'A picture of what you\'re looking for helps.' : `Up to ${MAX_PHOTOS}. The first one is the cover. Natural light works best.`}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
            {photos.map((p, i) => (
              <View key={p.key} style={[styles.photo, { backgroundColor: c.surfaceAlt }]}>
                <Image source={p.local ?? photoUrl(p.path)} style={StyleSheet.absoluteFill} contentFit="cover" />
                {i === 0 && <View style={[styles.cover, { backgroundColor: c.ink }]}><Text variant="label" color={c.onInk}>COVER</Text></View>}
                <Pressable onPress={() => setPhotos(photos.filter((x) => x.key !== p.key))} hitSlop={6}
                  accessibilityLabel="Remove photo" style={[styles.remove, { backgroundColor: c.ink }]}>
                  <Ionicons name="close" size={14} color={c.onInk} />
                </Pressable>
                {i > 0 && (
                  <Pressable onPress={() => { const n = [...photos]; n.splice(i, 1); n.unshift(p); setPhotos(n); }}
                    accessibilityLabel="Make cover photo" style={[styles.makeCover, { backgroundColor: c.surface }]}>
                    <Text variant="label">Set cover</Text>
                  </Pressable>
                )}
              </View>
            ))}
            {photos.length < MAX_PHOTOS && (
              <Pressable onPress={choosePhotoSource} accessibilityRole="button" accessibilityLabel="Add photos"
                style={[styles.photo, styles.addPhoto, { borderColor: errors.photos ? c.danger : c.border, backgroundColor: c.surface }]}>
                <Ionicons name="camera-outline" size={28} color={c.text} />
                <Text variant="smallStrong" style={{ marginTop: 6 }}>Add photos</Text>
                <Text variant="small" color="textFaint">{photos.length}/{MAX_PHOTOS}</Text>
              </Pressable>
            )}
          </ScrollView>
          {errors.photos && <Text variant="small" color="danger" style={{ marginTop: 6 }}>{errors.photos}</Text>}

          {/* Details */}
          <Text variant="heading" style={styles.h}>Details</Text>
          <Input label="Title" value={title} onChangeText={setTitle} maxLength={80} error={errors.title}
            placeholder={wanted ? 'e.g. Looking for ECON 201 textbook' : 'e.g. HP laptop charger, 65W'} />

          <Text variant="smallStrong" color="textMuted" style={{ marginBottom: 8 }}>Category</Text>
          <View style={styles.wrap}>
            {CATEGORIES.map((cat) => (
              <Chip key={cat.key} label={cat.label} icon={cat.icon} active={category === cat.key}
                onPress={() => setCategory(cat.key)} />
            ))}
          </View>
          {errors.category && <Text variant="small" color="danger" style={{ marginTop: 4 }}>{errors.category}</Text>}

          {needsCondition && (
            <>
              <Text variant="smallStrong" color="textMuted" style={{ marginTop: space.lg, marginBottom: 8 }}>Condition</Text>
              <View style={{ gap: space.sm }}>
                {CONDITIONS.map((x) => (
                  <Pressable key={x.key} onPress={() => { tap(); setCondition(x.key); }} accessibilityRole="radio" accessibilityLabel={x.label}
                    accessibilityState={{ checked: condition === x.key }}
                    style={[styles.radio, { borderColor: condition === x.key ? c.text : c.border, backgroundColor: c.surface }]}>
                    <Ionicons name={condition === x.key ? 'radio-button-on' : 'radio-button-off'} size={20} color={condition === x.key ? c.text : c.textFaint} />
                    <View style={{ marginLeft: 12, flex: 1 }}>
                      <Text variant="bodyStrong">{x.label}</Text>
                      <Text variant="small" color="textMuted">{x.hint}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          <View style={{ marginTop: space.lg }}>
            <Input label="Description" value={description} onChangeText={setDescription} multiline maxLength={2000}
              placeholder={wanted ? 'What exactly do you need, and by when?'
                : 'Brand, size, edition, what\'s included, any faults, where on campus to meet…'}
              hint={`${description.length}/2000`} />
          </View>

          {/* Price */}
          <Text variant="heading" style={styles.h}>{wanted ? 'Budget' : 'Price'}</Text>
          {!wanted && (
            <View style={[styles.wrap, { marginBottom: space.md }]}>
              {(['fixed', 'negotiable', 'free'] as const).map((p) => (
                <Chip key={p} label={p === 'fixed' ? 'Fixed price' : p === 'negotiable' ? 'Open to offers' : 'Free'}
                  active={priceType === p} onPress={() => setPriceType(p)} />
              ))}
            </View>
          )}
          {(wanted || priceType !== 'free') && (
            <Input value={price} onChangeText={(t) => setPrice(t.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad"
              placeholder={wanted ? 'Optional: up to how much?' : '0'} error={errors.price}
              right={<Text variant="bodyStrong" color="textMuted">GH₵</Text>} />
          )}
          {!wanted && (
            <View style={[styles.tip, { backgroundColor: c.brandSoft }]}>
              <Ionicons name="shield-checkmark-outline" size={18} color={c.text} />
              <Text variant="small" style={{ flex: 1, marginLeft: 10 }}>
                Buyers pay you directly by MoMo or cash when you meet. Never send an item before you're paid.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: c.bg, borderTopColor: c.border, paddingBottom: Math.max(insets.bottom, space.md) }]}>
        <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center' }}>
          {progress ? <Text variant="small" color="textMuted" style={{ textAlign: 'center', marginBottom: 8 }}>{progress}</Text> : null}
          <Button title={editing ? 'Save changes' : wanted ? 'Post wanted ad' : 'Publish listing'} onPress={save} loading={busy} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', padding: 4, borderRadius: radius.md, marginBottom: space.sm },
  segmentItem: { flex: 1, height: 42, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  h: { marginTop: space.xxl, marginBottom: space.sm },
  photo: { width: 112, height: 112, borderRadius: radius.md, overflow: 'hidden' },
  addPhoto: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  cover: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  remove: { position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  makeCover: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm },
  radio: { flexDirection: 'row', alignItems: 'center', padding: space.md, borderRadius: radius.md, borderWidth: 1.5 },
  tip: { flexDirection: 'row', alignItems: 'center', padding: space.md, borderRadius: radius.md },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
