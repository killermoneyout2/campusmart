import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '@/components/ui';
import { ListingForm } from '@/components/ListingForm';
import { useColors } from '@/lib/theme';
import type { ListingKind } from '@/types/database';

export default function Sell() {
  const c = useColors();
  const { kind } = useLocalSearchParams<{ kind?: ListingKind }>();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="New listing" />
      <ListingForm initialKind={kind === 'wanted' ? 'wanted' : 'offer'}
        onSaved={(id) => router.replace({ pathname: '/listing/[id]', params: { id, posted: '1' } })} />
    </SafeAreaView>
  );
}
