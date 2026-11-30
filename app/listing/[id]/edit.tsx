import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Empty, Header, Loading } from '@/components/ui';
import { ListingForm } from '@/components/ListingForm';
import { fetchListing } from '@/lib/api';
import { useColors } from '@/lib/theme';
import { useUserId } from '@/stores/auth';
import type { Listing } from '@/types/database';

export default function EditListing() {
  const c = useColors();
  const me = useUserId();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [listing, setListing] = useState<Listing | null | undefined>(undefined);

  useEffect(() => { fetchListing(id).then(setListing).catch(() => setListing(null)); }, [id]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Edit listing" />
      {listing === undefined ? <Loading /> : !listing || listing.seller_id !== me || listing.status === 'hidden' ? (
        <Empty icon="lock-closed-outline" title="You can't edit this listing" />
      ) : (
        <ListingForm initial={listing} onSaved={() => router.back()} />
      )}
    </SafeAreaView>
  );
}
