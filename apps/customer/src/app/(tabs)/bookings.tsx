import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useRouter } from 'expo-router';
import { gutter } from '@uxr/shared/theme';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Icon,
  Loading,
  Row,
  Screen,
  StatusChip,
  Txt,
  rupees,
  useTheme,
  type IconName,
  useApi,
} from '@uxr/mobile-ui';
import type { JobView } from '@/lib/types';

function when(j: JobView) {
  const d = new Date(j.scheduledAt ?? j.createdAt);
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export default function Bookings() {
  const router = useRouter();
  const { c } = useTheme();
  const { data, error, loading, reload } = useApi<JobView[]>('/jobs');
  const [refreshing, setRefreshing] = useState(false);

  return (
    <Screen padded={false}>
      <Txt variant="h1" style={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 12 }}>
        Bookings
      </Txt>
      <View style={{ paddingHorizontal: gutter }}>
        <ErrorBanner message={error} />
      </View>
      {loading && !data ? (
        <Loading />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(j) => j.id}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: 24, gap: 12, flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={c.ink}
              onRefresh={async () => {
                setRefreshing(true);
                await reload();
                setRefreshing(false);
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title="No bookings yet"
              body="Book a service and it will show up here."
              action={<Button title="Browse services" size="md" full={false} onPress={() => router.push('/')} />}
            />
          }
          renderItem={({ item: j }) => (
            <Card onPress={() => router.push(`/job/${j.id}`)}>
              <Row gap={12} style={{ alignItems: 'flex-start' }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={j.category.icon as IconName} size={22} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Txt variant="h3" numberOfLines={1} style={{ flex: 1 }}>
                      {j.service.name}
                    </Txt>
                    <Txt variant="bodyStrong" tabular>
                      {rupees(j.totalPaise)}
                    </Txt>
                  </Row>
                  <Txt variant="caption" color="inkMuted">
                    {j.mode === 'instant' ? 'Instant' : 'Scheduled'} · {when(j)}
                    {j.provider?.name ? ` · ${j.provider.name}` : ''}
                  </Txt>
                  <StatusChip status={j.status} />
                </View>
              </Row>
            </Card>
          )}
        />
      )}
    </Screen>
  );
}
