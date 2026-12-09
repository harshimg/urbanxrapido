import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { BookingMode } from '@uxr/shared/types';
import { EmptyState, ErrorBanner, Loading, Screen, useApi, Header } from '@uxr/mobile-ui';
import { ModeSwitch, ServiceCard } from '@/components/catalog';
import type { CategoryDto, ServiceDto } from '@/lib/types';

export default function CategoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ slug: string; mode?: BookingMode }>();
  const [mode, setMode] = useState<BookingMode>(params.mode === 'scheduled' ? 'scheduled' : 'instant');
  const { data, error, loading } = useApi<{ category: CategoryDto; services: ServiceDto[] }>(
    `/catalog/categories/${encodeURIComponent(params.slug)}/services`,
  );

  return (
    <Screen scroll>
      <Header title={data?.category.name ?? ''} />
      <View style={{ marginTop: 4, marginBottom: 8 }}>
        <ModeSwitch value={mode} onChange={setMode} />
      </View>
      <ErrorBanner message={error} />
      {loading && !data ? (
        <Loading />
      ) : data?.services.length ? (
        data.services.map((s) => (
          <ServiceCard
            key={s.id}
            service={s}
            mode={mode}
            onBook={() => {
              const m = mode === 'instant' && !s.instantAvailable ? 'scheduled' : mode;
              router.push(`/book/${s.id}?mode=${m}`);
            }}
          />
        ))
      ) : (
        <EmptyState icon="construct-outline" title="No services here yet" />
      )}
    </Screen>
  );
}
