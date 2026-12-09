import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { gutter, radius } from '@uxr/shared/theme';
import { ServerEvents, type JobStatus } from '@uxr/shared/types';
import {
  Button,
  Card,
  CodeDisplay,
  Divider,
  EmptyState,
  ErrorBanner,
  Icon,
  Loading,
  Pill,
  Radar,
  Row,
  Screen,
  Sheet,
  Stars,
  StatusChip,
  Timeline,
  Txt,
  rupees,
  shadow,
  useTheme,
  api,
  errorMessage,
  useSocketEvent,
  useApi,
  Header,
  JobMap,
} from '@uxr/mobile-ui';
import type { JobView, LatLng } from '@/lib/types';

interface SearchProgress {
  jobId: string;
  wave: number;
  totalWaves: number;
  radiusKm: number;
  offered: number;
}

const CANCELLABLE: JobStatus[] = ['searching', 'no_provider', 'assigned', 'en_route'];

export default function JobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: job, error, reload } = useApi<JobView>(`/jobs/${id}`);
  const [progress, setProgress] = useState<SearchProgress | null>(null);
  const [proLoc, setProLoc] = useState<LatLng | null>(null);
  const prevStatus = useRef<JobStatus | null>(null);

  useSocketEvent<{ jobId?: string }>(ServerEvents.JobUpdated, (p) => {
    if (!p.jobId || p.jobId === id) void reload();
  });
  useSocketEvent<SearchProgress>(ServerEvents.JobSearchProgress, (p) => {
    if (p.jobId === id) setProgress(p);
  });
  useSocketEvent<{ jobId: string; lat: number; lng: number }>(ServerEvents.ProviderLocation, (p) => {
    if (p.jobId === id) setProLoc({ lat: p.lat, lng: p.lng });
  });

  // Safety net if a socket event is missed: poll while something is changing on the other side.
  useEffect(() => {
    if (!job || ['completed', 'cancelled', 'no_provider'].includes(job.status)) return;
    const t = setInterval(() => void reload(), 10_000);
    return () => clearInterval(t);
  }, [job, reload]);

  useEffect(() => {
    if (!job) return;
    if (prevStatus.current === 'searching' && job.status === 'assigned' && Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    prevStatus.current = job.status;
    if (job.provider?.location && !proLoc) setProLoc(job.provider.location);
  }, [job, proLoc]);

  if (!job) {
    return (
      <Screen>
        <Header title="Booking" />
        {error ? <ErrorBanner message={error} /> : <Loading />}
      </Screen>
    );
  }

  switch (job.status) {
    case 'searching':
      return <Searching job={job} progress={progress?.wave === job.wave ? progress : null} onChanged={reload} />;
    case 'no_provider':
      return <NoProvider job={job} onChanged={reload} />;
    case 'completed':
      return <Completed job={job} />;
    case 'cancelled':
      return <Cancelled job={job} />;
    default:
      return <Active job={job} proLoc={proLoc} onChanged={reload} />;
  }
}

// ---------------------------------------------------------------------------

function Searching({ job, progress, onChanged }: { job: JobView; progress: SearchProgress | null; onChanged: () => void }) {
  const [cancel, setCancel] = useState(false);
  const scheduled = job.mode === 'scheduled';
  return (
    <Screen edges={['top']} footer={<Button title="Cancel request" variant="outline" onPress={() => setCancel(true)} />}>
      <Header title={job.service.name} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24 }}>
        <Radar />
        <View style={{ gap: 6, alignItems: 'center' }}>
          <Txt variant="h1" center>
            {scheduled ? 'Finding a pro for your slot' : 'Finding a pro near you'}
          </Txt>
          <Txt color="inkMuted" center>
            {progress
              ? `Round ${progress.wave} of ${progress.totalWaves} · within ${progress.radiusKm} km · ${progress.offered} pro${progress.offered === 1 ? '' : 's'} alerted`
              : `Alerting verified pros around ${job.area}…`}
          </Txt>
          {scheduled && job.scheduledAt && (
            <Txt variant="caption" color="inkMuted" center>
              {new Date(job.scheduledAt).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · pros
              have a few minutes to respond
            </Txt>
          )}
        </View>
        {job.boostPaise > 0 && <Txt variant="caption" color="spark">Boost {rupees(job.boostPaise)} added</Txt>}
      </View>
      <CancelSheet job={job} visible={cancel} onClose={() => setCancel(false)} onDone={onChanged} />
    </Screen>
  );
}

// ---------------------------------------------------------------------------

const BOOSTS = [3000, 5000, 10000];

function NoProvider({ job, onChanged }: { job: JobView; onChanged: () => void }) {
  const [boost, setBoost] = useState(5000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancel, setCancel] = useState(false);

  async function retry() {
    setBusy(true);
    setError(null);
    try {
      await api(`/jobs/${job.id}/boost`, { body: { amountPaise: boost } });
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      edges={['top']}
      footer={
        <>
          <Button title={`Retry with +${rupees(boost)}`} icon="flash" variant="spark" onPress={retry} loading={busy} />
          <Button title="Cancel request" variant="ghost" size="md" onPress={() => setCancel(true)} />
        </>
      }
    >
      <Header title={job.service.name} />
      <View style={{ flex: 1, justifyContent: 'center', gap: 20 }}>
        <EmptyState
          icon="hourglass-outline"
          title="No pro accepted yet"
          body="Pros near you are busy right now. Add a boost and we'll ask them again. The full boost goes to the pro."
        />
        <Row gap={8} style={{ justifyContent: 'center' }}>
          {BOOSTS.map((b) => (
            <Pill key={b} label={`+${rupees(b)}`} selected={boost === b} onPress={() => setBoost(b)} />
          ))}
        </Row>
        <Txt variant="caption" color="inkMuted" center>
          New price: {rupees(job.basePricePaise + job.boostPaise + boost)}
        </Txt>
        <ErrorBanner message={error} />
      </View>
      <CancelSheet job={job} visible={cancel} onClose={() => setCancel(false)} onDone={onChanged} />
    </Screen>
  );
}

// ---------------------------------------------------------------------------

function headline(job: JobView) {
  const name = job.provider?.name?.split(' ')[0] ?? 'Your pro';
  switch (job.status) {
    case 'assigned':
      return `${name} accepted your request`;
    case 'en_route':
      return `${name} is on the way`;
    case 'arrived':
      return `${name} has arrived`;
    case 'quote_pending':
      return `${name} sent a quote`;
    default:
      return 'Work in progress';
  }
}

function timeline(job: JobView) {
  const order: JobStatus[] = ['assigned', 'en_route', 'arrived', 'in_progress', 'completed'];
  const idx = order.indexOf(job.status === 'quote_pending' ? 'in_progress' : job.status);
  const steps = [
    { label: 'Pro assigned', at: 0 },
    { label: 'On the way', at: 1 },
    { label: 'Arrived', at: 2 },
    { label: 'Work started', at: 3 },
    { label: 'Completed', at: 4 },
  ];
  return steps.map((s) => ({ label: s.label, done: s.at < idx || (s.at === idx && s.at < 3), current: s.at === idx && s.at >= 3 }));
}

function Active({ job, proLoc, onChanged }: { job: JobView; proLoc: LatLng | null; onChanged: () => void }) {
  const { c, scheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [cancel, setCancel] = useState(false);
  const showStartCode = ['assigned', 'en_route', 'arrived'].includes(job.status) && job.startOtp;
  const showEndCode =
    job.status === 'in_progress' && job.endOtp && (job.service.pricingModel === 'fixed' || job.quote?.decision);

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <View style={{ height: '38%' }}>
        <JobMap home={job.location} pro={proLoc} />
        <Pressable
          onPress={() => router.replace('/')}
          accessibilityRole="button"
          accessibilityLabel="Back to home"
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
      <View
        style={{
          flex: 1,
          marginTop: -24,
          backgroundColor: c.paper,
          borderTopLeftRadius: radius.xl,
          borderTopRightRadius: radius.xl,
        }}
      >
        <ScrollView contentContainerStyle={{ padding: gutter, gap: 16, paddingBottom: 32 }}>
          <View style={{ gap: 8 }}>
            <StatusChip status={job.status} />
            <Txt variant="h1">{headline(job)}</Txt>
            <Txt variant="caption" color="inkMuted">
              {job.service.name} · {job.area}
            </Txt>
          </View>

          {job.provider && (
            <Card>
              <Row gap={12}>
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt variant="h2" color="onInk">
                    {(job.provider.name ?? '?').charAt(0)}
                  </Txt>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="h3">{job.provider.name}</Txt>
                  <Row gap={4}>
                    <Icon name="star" size={14} color="warning" />
                    <Txt variant="caption" color="inkMuted">
                      {job.provider.rating ?? 'New'} · ID verified
                    </Txt>
                  </Row>
                </View>
              </Row>
            </Card>
          )}

          {showStartCode && <CodeDisplay code={job.startOtp!} caption="Share this code when your pro arrives" />}
          {showEndCode && <CodeDisplay code={job.endOtp!} caption="Share this code once the work is done" />}
          {job.status === 'quote_pending' && job.quote && <QuoteCard job={job} onChanged={onChanged} />}

          <Card>
            <Timeline steps={timeline(job)} />
          </Card>

          <PriceSummary job={job} />

          {CANCELLABLE.includes(job.status) && (
            <Button title="Cancel booking" variant="ghost" size="md" onPress={() => setCancel(true)} />
          )}
        </ScrollView>
      </View>
      <CancelSheet job={job} visible={cancel} onClose={() => setCancel(false)} onDone={onChanged} />
    </View>
  );
}

function QuoteCard({ job, onChanged }: { job: JobView; onChanged: () => void }) {
  const [busy, setBusy] = useState<'approve' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const q = job.quote!;
  async function decide(d: 'approve' | 'decline') {
    setBusy(d);
    setError(null);
    try {
      await api(`/jobs/${job.id}/quote/${d}`, { method: 'POST' });
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }
  return (
    <Card raised style={{ gap: 10 }}>
      <Txt variant="h3">Quote from your pro</Txt>
      {q.items.map((i) => (
        <Row key={i.label} style={{ justifyContent: 'space-between' }}>
          <Txt>{i.label}</Txt>
          <Txt tabular>{rupees(i.amountPaise)}</Txt>
        </Row>
      ))}
      <Divider space={4} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt variant="bodyStrong">Repair total</Txt>
        <Txt variant="bodyStrong" tabular>
          {rupees(q.totalPaise)}
        </Txt>
      </Row>
      <Txt variant="caption" color="inkMuted">
        If you decline, you pay only the {rupees(job.basePricePaise + job.boostPaise)} visit fee.
      </Txt>
      <ErrorBanner message={error} />
      <Button title={`Approve ${rupees(q.totalPaise)}`} onPress={() => decide('approve')} loading={busy === 'approve'} disabled={!!busy} />
      <Button title="Decline" variant="outline" size="md" onPress={() => decide('decline')} loading={busy === 'decline'} disabled={!!busy} />
    </Card>
  );
}

function PriceSummary({ job }: { job: JobView }) {
  const visit = job.service.pricingModel === 'visit_quote';
  return (
    <Card style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt color="inkMuted">{visit ? 'Visit fee' : 'Service'}</Txt>
        <Txt tabular>{rupees(job.basePricePaise)}</Txt>
      </Row>
      {job.boostPaise > 0 && (
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt color="inkMuted">Boost</Txt>
          <Txt tabular>{rupees(job.boostPaise)}</Txt>
        </Row>
      )}
      {job.quote?.decision === 'approved' && (
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt color="inkMuted">Approved quote</Txt>
          <Txt tabular>{rupees(job.quote.totalPaise)}</Txt>
        </Row>
      )}
      <Divider space={6} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt variant="bodyStrong">Total</Txt>
        <Txt variant="bodyStrong" tabular>
          {rupees(job.totalPaise)}
          {visit && !job.quote?.decision ? ' + quote' : ''}
        </Txt>
      </Row>
    </Card>
  );
}

// ---------------------------------------------------------------------------

function Completed({ job }: { job: JobView }) {
  const router = useRouter();
  const [stars, setStars] = useState(0);
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function rate() {
    setState('busy');
    setError(null);
    try {
      await api(`/jobs/${job.id}/rate`, { body: { stars } });
      setState('done');
    } catch (e) {
      if ((e as { code?: string }).code === 'already_rated') setState('done');
      else {
        setError(errorMessage(e));
        setState('idle');
      }
    }
  }

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <Header title="Booking complete" onBack={() => router.replace('/')} />
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: 24 }}>
        <Icon name="checkmark-circle" size={64} color="success" />
        <Txt variant="h1" center>
          Job done
        </Txt>
        <Txt color="inkMuted" center>
          {job.service.name} by {job.provider?.name ?? 'your pro'}
        </Txt>
      </View>
      <PriceSummary job={job} />
      <Card style={{ marginTop: 16, gap: 12, alignItems: 'center' }}>
        {state === 'done' ? (
          <Txt variant="bodyStrong" center>
            Thanks for rating!
          </Txt>
        ) : (
          <>
            <Txt variant="h3" center>
              How was {job.provider?.name?.split(' ')[0] ?? 'your pro'}?
            </Txt>
            <Stars value={stars} onChange={setStars} />
            <ErrorBanner message={error} />
            <Button title="Submit rating" onPress={rate} disabled={!stars} loading={state === 'busy'} />
          </>
        )}
      </Card>
      <Button title="Back to home" variant="ghost" size="md" style={{ marginTop: 16 }} onPress={() => router.replace('/')} />
    </Screen>
  );
}

function Cancelled({ job }: { job: JobView }) {
  const router = useRouter();
  return (
    <Screen edges={['top', 'bottom']} footer={<Button title="Book again" onPress={() => router.replace(`/book/${job.service.id}?mode=${job.mode}`)} />}>
      <Header title={job.service.name} onBack={() => router.replace('/')} />
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <EmptyState icon="close-circle-outline" title="Booking cancelled" body="No charges for this booking." />
      </View>
    </Screen>
  );
}

// ---------------------------------------------------------------------------

function CancelSheet({ job, visible, onClose, onDone }: { job: JobView; visible: boolean; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await api(`/jobs/${job.id}/cancel`, { body: { reason: 'Cancelled by customer' } });
      onClose();
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet visible={visible} onClose={onClose} title="Cancel this booking?">
      <View style={{ gap: 12 }}>
        <Txt color="inkMuted">
          {job.provider ? `${job.provider.name} will be told the booking is cancelled.` : 'We will stop looking for a pro.'} There is no
          cancellation fee.
        </Txt>
        <ErrorBanner message={error} />
        <Button title="Yes, cancel" variant="danger" onPress={confirm} loading={busy} />
        <Button title="Keep booking" variant="ghost" size="md" onPress={onClose} />
      </View>
    </Sheet>
  );
}
