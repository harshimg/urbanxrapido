import { useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { gutter, radius } from '@uxr/shared/theme';
import { ServerEvents, type JobStatus } from '@uxr/shared/types';
import {
  Button,
  Card,
  Divider,
  ErrorBanner,
  Footer,
  Header,
  Icon,
  JobMap,
  Loading,
  OtpInput,
  Row,
  Screen,
  StatusChip,
  Timeline,
  Txt,
  api,
  errorMessage,
  rupees,
  shadow,
  useApi,
  useSocketEvent,
  useTheme,
} from '@uxr/mobile-ui';
import { QuoteSheet } from '@/components/QuoteSheet';
import { useProviderLocation } from '@/lib/location';
import { useProfile } from '@/lib/profile';
import type { ProviderJob } from '@/lib/types';

export default function ProviderJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: job, error, reload } = useApi<ProviderJob>(`/provider/jobs/${id}`);
  useSocketEvent<{ jobId?: string }>(ServerEvents.JobUpdated, (p) => {
    if (!p.jobId || p.jobId === id) void reload();
  });

  if (!job) {
    return (
      <Screen>
        <Header title="Job" />
        {error ? <ErrorBanner message={error} /> : <Loading />}
      </Screen>
    );
  }
  return <JobView job={job} reload={reload} />;
}

function headline(job: ProviderJob) {
  const name = job.customer.name?.split(' ')[0] ?? 'the customer';
  const map: Partial<Record<JobStatus, string>> = {
    assigned: `Head to ${name}`,
    en_route: `On the way to ${name}`,
    arrived: 'Ask for the start code',
    in_progress: 'Work in progress',
    quote_pending: 'Waiting for approval',
    completed: 'Job complete',
    cancelled: 'Customer cancelled',
  };
  return map[job.status] ?? job.status;
}

function steps(job: ProviderJob) {
  const order: JobStatus[] = ['assigned', 'en_route', 'arrived', 'in_progress', 'completed'];
  const idx = order.indexOf(job.status === 'quote_pending' ? 'in_progress' : job.status);
  // Steps up to the current status are done; "Working" stays highlighted while the work is under way.
  const working = idx === 3;
  return ['Accepted', 'Travelling', 'Arrived', 'Working', 'Completed'].map((label, i) => ({
    label,
    done: i <= idx && !(working && i === 3),
    current: working && i === 3,
  }));
}

function JobView({ job, reload }: { job: ProviderJob; reload: () => Promise<void> }) {
  const { c, scheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { position } = useProviderLocation();
  const { reload: reloadProfile } = useProfile();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quoteOpen, setQuoteOpen] = useState(false);

  const isQuoteJob = job.service.pricingModel === 'visit_quote';
  const needsQuote = job.status === 'in_progress' && isQuoteJob && !job.quote?.decision;
  const finished = job.status === 'completed' || job.status === 'cancelled';

  async function act(path: string, body?: object, success?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await api(`/provider/jobs/${job.id}/${path}`, { method: 'POST', body: body ?? {} });
      setCode('');
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      success?.();
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const navigate = () => {
    const { lat, lng } = job.location;
    void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
  };

  let footer: ReactNode = null;
  switch (job.status) {
    case 'assigned':
      footer = <Button title="Start trip" icon="navigate" onPress={() => act('en-route')} loading={busy} />;
      break;
    case 'en_route':
      footer = <Button title="I've arrived" icon="location" onPress={() => act('arrived')} loading={busy} />;
      break;
    case 'arrived':
      footer = (
        <>
          <Txt variant="caption" color="inkMuted" center>
            Ask the customer for the 4-digit start code
          </Txt>
          <OtpInput length={4} value={code} onChange={setCode} />
          <Button title="Start job" onPress={() => act('start', { otp: code })} loading={busy} disabled={code.length !== 4} />
        </>
      );
      break;
    case 'in_progress':
      footer = needsQuote ? (
        <Button title="Send quote" icon="document-text" onPress={() => setQuoteOpen(true)} />
      ) : (
        <>
          <Txt variant="caption" color="inkMuted" center>
            Done? Ask the customer for the 4-digit completion code
          </Txt>
          <OtpInput length={4} value={code} onChange={setCode} />
          <Button
            title="Complete job"
            onPress={() => act('complete', { otp: code }, () => void reloadProfile())}
            loading={busy}
            disabled={code.length !== 4}
          />
        </>
      );
      break;
    case 'quote_pending':
      footer = <Button title={`Waiting for customer · ${rupees(job.quote?.totalPaise ?? 0)}`} variant="outline" disabled />;
      break;
    default:
      footer = <Button title="Back to home" onPress={() => router.replace('/')} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      {!finished && (
        <View style={{ height: '34%' }}>
          <JobMap home={job.location} pro={position} homeLabel="Customer" proLabel="You" />
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={{
              position: 'absolute',
              top: insets.top + 8,
              left: gutter,
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: c.surfaceRaised,
              alignItems: 'center',
              justifyContent: 'center',
              ...shadow('e2', scheme),
            }}
          >
            <Icon name="arrow-back" size={22} />
          </Pressable>
        </View>
      )}
      <ScrollView
        style={{
          flex: 1,
          marginTop: finished ? insets.top : -24,
          backgroundColor: c.paper,
          borderTopLeftRadius: radius.xl,
          borderTopRightRadius: radius.xl,
        }}
        contentContainerStyle={{ padding: gutter, gap: 16, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 8 }}>
          <StatusChip status={job.status} />
          <Txt variant="h1">{headline(job)}</Txt>
          <Txt variant="caption" color="inkMuted">
            {job.service.name} · {job.service.durationMin} min
          </Txt>
        </View>

        {job.status === 'completed' && (
          <Card style={{ alignItems: 'center', gap: 6 }}>
            <Icon name="checkmark-circle" size={48} color="success" />
            <Txt variant="display" tabular>
              {rupees(job.totalPaise)}
            </Txt>
            <Txt variant="caption" color="inkMuted">
              Added to today's earnings
            </Txt>
          </Card>
        )}

        {!finished && (
          <Card style={{ gap: 10 }}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={12}>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt variant="h3">{job.customer.name ?? 'Customer'}</Txt>
                <Txt color="inkMuted">{job.address}</Txt>
              </View>
              <Button title="Navigate" icon="navigate-outline" variant="outline" size="sm" full={false} onPress={navigate} />
            </Row>
            {job.scheduledAt && (
              <Row gap={6}>
                <Icon name="calendar-outline" size={16} color="inkMuted" />
                <Txt variant="caption" color="inkMuted">
                  {new Date(job.scheduledAt).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                </Txt>
              </Row>
            )}
          </Card>
        )}

        <Card style={{ gap: 6 }}>
          <Line label={isQuoteJob ? 'Visit fee' : 'Service'} value={rupees(job.basePricePaise)} />
          {job.boostPaise > 0 && <Line label="Customer boost" value={rupees(job.boostPaise)} />}
          {job.quote && (
            <>
              <Divider space={6} />
              {job.quote.items.map((i) => (
                <Line key={i.label} label={i.label} value={rupees(i.amountPaise)} muted={job.quote?.decision === 'declined'} />
              ))}
              <Txt variant="caption" color={job.quote.decision === 'approved' ? 'success' : job.quote.decision === 'declined' ? 'danger' : 'warning'}>
                {job.quote.decision === 'approved'
                  ? 'Quote approved'
                  : job.quote.decision === 'declined'
                    ? 'Quote declined: only the visit fee applies. Wrap up and complete.'
                    : 'Waiting for the customer to approve'}
              </Txt>
            </>
          )}
          <Divider space={6} />
          <Line label="You earn" value={rupees(job.totalPaise)} strong />
        </Card>

        {!finished && (
          <Card>
            <Timeline steps={steps(job)} />
          </Card>
        )}
      </ScrollView>
      <View>
        {error && (
          <View style={{ paddingHorizontal: gutter, paddingBottom: 8 }}>
            <ErrorBanner message={error} />
          </View>
        )}
        <Footer>{footer}</Footer>
      </View>
      <QuoteSheet jobId={job.id} visible={quoteOpen} onClose={() => setQuoteOpen(false)} onSent={() => void reload()} />
    </View>
  );
}

function Line({ label, value, strong, muted }: { label: string; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Txt variant={strong ? 'bodyStrong' : 'body'} color={muted ? 'inkFaint' : strong ? 'ink' : 'inkMuted'} style={{ flex: 1 }}>
        {label}
      </Txt>
      <Txt variant={strong ? 'bodyStrong' : 'body'} tabular color={muted ? 'inkFaint' : 'ink'}>
        {value}
      </Txt>
    </Row>
  );
}
