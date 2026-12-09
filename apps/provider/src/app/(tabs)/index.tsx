import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { gutter, radius } from '@uxr/shared/theme';
import { ServerEvents } from '@uxr/shared/types';
import {
  Card,
  Chip,
  ErrorBanner,
  Icon,
  JobMap,
  Row,
  StatusChip,
  Txt,
  rupees,
  useApi,
  useSocketEvent,
  useTheme,
} from '@uxr/mobile-ui';
import { OnlineToggle } from '@/components/OnlineToggle';
import { useProviderLocation } from '@/lib/location';
import { useProfile } from '@/lib/profile';
import { ACTIVE_STATUSES, type ProviderJob } from '@/lib/types';

export default function Home() {
  const { c } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { me } = useProfile();
  const { position, demo, error: locError } = useProviderLocation();
  const jobs = useApi<ProviderJob[]>('/provider/jobs');
  const [toggleError, setToggleError] = useState<string | null>(null);
  useSocketEvent(ServerEvents.JobUpdated, () => void jobs.reload());

  const active = jobs.data?.find((j) => ACTIVE_STATUSES.includes(j.status));

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <View style={{ height: '42%' }}>
        <JobMap pro={position} proLabel="You" />
        <View style={{ position: 'absolute', top: insets.top + 12, left: gutter, right: gutter }}>
          <OnlineToggle locked={active ? 'Finish your current job before going offline.' : null} onError={setToggleError} />
        </View>
      </View>

      <ScrollView
        style={{ flex: 1, marginTop: -24, backgroundColor: c.paper, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl }}
        contentContainerStyle={{ padding: gutter, gap: 16, paddingBottom: 32 }}
      >
        <ErrorBanner message={toggleError ?? locError} />

        {active && (
          <Card raised onPress={() => router.push(`/job/${active.id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: 6 }}>
                <StatusChip status={active.status} />
                <Txt variant="h3">{active.service.name}</Txt>
                <Txt variant="caption" color="inkMuted" numberOfLines={1}>
                  {active.customer.name ?? 'Customer'} · {active.area}
                </Txt>
              </View>
              <Row gap={4}>
                <Txt variant="bodyStrong">Continue</Txt>
                <Icon name="chevron-forward" />
              </Row>
            </Row>
          </Card>
        )}

        <Txt variant="h2">Today</Txt>
        <Row gap={12}>
          <Stat label="Earnings" value={rupees(me?.today.earningsPaise ?? 0)} />
          <Stat label="Jobs done" value={String(me?.today.jobs ?? 0)} />
          <Stat label="Rating" value={me?.rating ? `${me.rating} ★` : 'New'} />
        </Row>

        <Card style={{ gap: 10 }}>
          <Row gap={10}>
            <Icon name="shield-checkmark-outline" color="success" />
            <Txt variant="bodyStrong" style={{ flex: 1 }}>
              How jobs reach you
            </Txt>
          </Row>
          <Txt variant="caption" color="inkMuted">
            When you're online, nearby customers' requests pop up with a 30-second timer. The first pro to accept gets the
            job. Jobs rotate fairly: if you've been waiting longer, you're offered sooner. Skipping never counts against you.
          </Txt>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {me?.skills.map((s) => <Chip key={s.id} label={s.name} />)}
            {demo && <Chip label="Demo location" tone="spark" icon="location" />}
          </Row>
        </Card>
      </ScrollView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card style={{ flex: 1, gap: 4, padding: 14 }}>
      <Txt variant="h2" tabular numberOfLines={1}>
        {value}
      </Txt>
      <Txt variant="caption" color="inkMuted">
        {label}
      </Txt>
    </Card>
  );
}
