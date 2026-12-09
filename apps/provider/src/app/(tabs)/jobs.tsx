import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useRouter } from 'expo-router';
import { gutter } from '@uxr/shared/theme';
import {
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
  useApi,
  useTheme,
  type IconName,
} from '@uxr/mobile-ui';
import type { ProviderJob } from '@/lib/types';

export default function Jobs() {
  const router = useRouter();
  const { c } = useTheme();
  const { data, error, loading, reload } = useApi<ProviderJob[]>('/provider/jobs');
  const [refreshing, setRefreshing] = useState(false);
  const earned = (data ?? []).filter((j) => j.status === 'completed').reduce((s, j) => s + j.totalPaise, 0);

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 12, gap: 2 }}>
        <Txt variant="h1">Jobs</Txt>
        {!!data?.length && (
          <Txt variant="caption" color="inkMuted">
            {data.filter((j) => j.status === 'completed').length} completed · {rupees(earned)} earned
          </Txt>
        )}
      </View>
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
          ListEmptyComponent={<EmptyState icon="briefcase-outline" title="No jobs yet" body="Go online from Home to start receiving jobs." />}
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
                  <Txt variant="caption" color="inkMuted" numberOfLines={1}>
                    {j.customer.name ?? 'Customer'} · {j.area} ·{' '}
                    {new Date(j.assignedAt ?? j.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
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
