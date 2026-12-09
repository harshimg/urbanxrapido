import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { BookingMode } from '@uxr/shared/types';
import {
  Button,
  Card,
  Chip,
  Divider,
  ErrorBanner,
  Icon,
  Input,
  Loading,
  Pill,
  PriceTag,
  Row,
  Screen,
  Txt,
  rupees,
  api,
  errorMessage,
  useApi,
  Header,
} from '@uxr/mobile-ui';
import { ModeSwitch } from '@/components/catalog';
import { LocationSheet } from '@/components/LocationSheet';
import { useLocation } from '@/lib/location';
import type { JobView, ServiceDto } from '@/lib/types';

const SLOT_HOURS = [9, 11, 13, 15, 17, 19];

function nextDays(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
    return d;
  });
}

const dayLabel = (d: Date, i: number) =>
  i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
const hourLabel = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'AM' : 'PM'}`;

export default function BookScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ serviceId: string; mode?: BookingMode }>();
  const { data: service, error: loadError } = useApi<ServiceDto>(`/catalog/services/${params.serviceId}`);
  const { place, setAddress } = useLocation();

  const [mode, setMode] = useState<BookingMode>(params.mode === 'scheduled' ? 'scheduled' : 'instant');
  const days = useMemo(() => nextDays(4), []);
  const [dayIdx, setDayIdx] = useState(0);
  const [hour, setHour] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slotTime = (dIdx: number, h: number) => {
    const d = new Date(days[dIdx]);
    d.setHours(h);
    return d;
  };
  const slotOpen = (dIdx: number, h: number) => slotTime(dIdx, h).getTime() >= Date.now() + 60 * 60_000;

  if (!service) {
    return (
      <Screen>
        <Header title="Book" />
        {loadError ? <ErrorBanner message={loadError} /> : <Loading />}
      </Screen>
    );
  }

  const instantBlocked = !service.instantAvailable;
  const effectiveMode: BookingMode = instantBlocked ? 'scheduled' : mode;
  const addressOk = !!place && (place.address ?? '').trim().length >= 5;
  const canBook = addressOk && (effectiveMode === 'instant' || hour !== null);

  async function book() {
    if (!place) return;
    setBusy(true);
    setError(null);
    try {
      const job = await api<JobView>('/jobs', {
        body: {
          serviceId: service!.id,
          mode: effectiveMode,
          address: place.address.trim(),
          area: place.area,
          lat: place.lat,
          lng: place.lng,
          scheduledAt: effectiveMode === 'scheduled' && hour !== null ? slotTime(dayIdx, hour).toISOString() : undefined,
        },
      });
      router.replace(`/job/${job.id}`);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Screen
      scroll
      footer={
        <Button
          title={effectiveMode === 'instant' ? 'Find a pro now' : 'Confirm booking'}
          icon={effectiveMode === 'instant' ? 'flash' : 'calendar'}
          variant={effectiveMode === 'instant' ? 'spark' : 'primary'}
          onPress={book}
          loading={busy}
          disabled={!canBook}
        />
      }
    >
      <Header title="Confirm booking" />

      <Card style={{ gap: 8 }}>
        <Txt variant="h3">{service.name}</Txt>
        <Txt variant="caption" color="inkMuted">
          {service.description}
        </Txt>
        <Row gap={6}>
          <Chip label={`${service.durationMin} min`} icon="time-outline" />
          <Chip label={service.pricingModel === 'fixed' ? 'Fixed price' : 'Visit + quote'} />
        </Row>
      </Card>

      <Txt variant="h2" style={{ marginTop: 24, marginBottom: 8 }}>
        When
      </Txt>
      {instantBlocked ? (
        <Txt variant="caption" color="inkMuted" style={{ marginBottom: 8 }}>
          This service needs to be scheduled.
        </Txt>
      ) : (
        <ModeSwitch value={mode} onChange={setMode} />
      )}
      {effectiveMode === 'instant' ? (
        <Row gap={8} style={{ marginTop: 12 }}>
          <Icon name="flash" color="spark" size={18} />
          <Txt variant="caption" color="inkMuted" style={{ flex: 1 }}>
            We'll alert verified pros within 3 km, then 6 km. You'll see who accepts in real time.
          </Txt>
        </Row>
      ) : (
        <View style={{ gap: 12, marginTop: 12 }}>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {days.map((d, i) => (
              <Pill key={i} label={dayLabel(d, i)} selected={dayIdx === i} onPress={() => { setDayIdx(i); setHour(null); }} />
            ))}
          </Row>
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {SLOT_HOURS.filter((h) => slotOpen(dayIdx, h)).map((h) => (
              <Pill key={h} label={hourLabel(h)} selected={hour === h} onPress={() => setHour(h)} />
            ))}
            {SLOT_HOURS.every((h) => !slotOpen(dayIdx, h)) && (
              <Txt variant="caption" color="inkMuted">
                No slots left today. Pick another day.
              </Txt>
            )}
          </Row>
        </View>
      )}

      <Row style={{ justifyContent: 'space-between', marginTop: 24, marginBottom: 8 }}>
        <Txt variant="h2">Where</Txt>
        <Button title="Change" variant="ghost" size="sm" full={false} onPress={() => setSheet(true)} />
      </Row>
      {place ? (
        <View style={{ gap: 12 }}>
          <Row gap={6}>
            <Icon name="location" size={16} color={place.source === 'demo' ? 'spark' : 'ink'} />
            <Txt variant="bodyStrong">{place.area}</Txt>
            {place.source === 'demo' && <Chip label="Demo" tone="spark" />}
          </Row>
          <Input
            label="House / flat, street, landmark"
            value={place.address}
            onChangeText={(t) => setAddress(t)}
            placeholder="Flat 302, Green Residency, near City Mall"
            error={place.address && !addressOk ? 'Add a bit more detail so your pro can find you' : null}
          />
        </View>
      ) : (
        <Button title="Set location" variant="outline" icon="locate" onPress={() => setSheet(true)} />
      )}

      <Txt variant="h2" style={{ marginTop: 24, marginBottom: 8 }}>
        Price
      </Txt>
      <Card style={{ gap: 4 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt>{service.pricingModel === 'fixed' ? 'Service' : 'Visit & inspection'}</Txt>
          <PriceTag model="fixed" basePaise={service.basePricePaise} />
        </Row>
        {service.pricingModel === 'visit_quote' && (
          <>
            <Divider space={8} />
            <Txt variant="caption" color="inkMuted">
              Your pro inspects and sends an itemised quote in the app. Work starts only if you approve. Decline and you pay
              only the {rupees(service.basePricePaise)} visit fee.
            </Txt>
          </>
        )}
      </Card>

      <View style={{ marginTop: 16 }}>
        <ErrorBanner message={error} />
      </View>
      <LocationSheet visible={sheet} onClose={() => setSheet(false)} />
    </Screen>
  );
}
