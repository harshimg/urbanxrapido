import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { BookingMode } from '@uxr/shared/types';
import { radius } from '@uxr/shared/theme';
import { Card, ErrorBanner, Icon, Loading, Row, Screen, StatusChip, Txt, useTheme, useAuth, useApi, type IconName } from '@uxr/mobile-ui';
import { CategoryTile, ModeSwitch } from '@/components/catalog';
import { LocationSheet } from '@/components/LocationSheet';
import { useLocation } from '@/lib/location';
import type { CategoryDto, JobView } from '@/lib/types';

const ACTIVE = ['searching', 'no_provider', 'assigned', 'en_route', 'arrived', 'in_progress', 'quote_pending'];

const PROMISES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'shield-checkmark-outline', title: 'ID-verified pros', body: 'Every professional is checked before their first job.' },
  { icon: 'pricetag-outline', title: 'Clear pricing', body: 'Fixed prices, or a quote you approve before work starts.' },
  { icon: 'key-outline', title: 'You stay in control', body: 'Work begins only when you share your start code.' },
];

export default function Home() {
  const router = useRouter();
  const { c } = useTheme();
  const { user } = useAuth();
  const { place, locating } = useLocation();
  const [mode, setMode] = useState<BookingMode>('instant');
  const [sheet, setSheet] = useState(false);
  const categories = useApi<CategoryDto[]>('/catalog/categories');
  const jobs = useApi<JobView[]>('/jobs');
  const active = jobs.data?.find((j) => ACTIVE.includes(j.status));
  const initial = (user?.name?.trim()[0] ?? 'U').toUpperCase();

  return (
    <Screen scroll>
      {/* Top bar: location + profile */}
      <Row style={{ paddingTop: 12, paddingBottom: 20, justifyContent: 'space-between' }} gap={12}>
        <Pressable onPress={() => setSheet(true)} accessibilityRole="button" style={{ flex: 1 }}>
          <Row gap={4}>
            <Txt variant="h3" numberOfLines={1} style={{ flexShrink: 1 }}>
              {locating ? 'Finding you…' : place?.area ?? 'Set your location'}
            </Txt>
            <Icon name="chevron-down" size={16} />
          </Row>
          <Txt variant="caption" color="inkMuted" numberOfLines={1}>
            {place?.address ?? 'Tap to choose where you need the service'}
          </Txt>
        </Pressable>
        <Pressable
          onPress={() => router.push('/account')}
          accessibilityRole="button"
          accessibilityLabel="Account"
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}
        >
          <Txt variant="bodyStrong">{initial}</Txt>
        </Pressable>
      </Row>

      <Txt variant="h1" style={{ marginBottom: 4 }}>
        Home services at your doorstep
      </Txt>
      <Txt color="inkMuted" style={{ marginBottom: 20 }}>
        Hi {user?.name?.split(' ')[0] ?? 'there'}, book a trusted pro in a few taps.
      </Txt>

      <ModeSwitch value={mode} onChange={setMode} />
      <Txt variant="caption" color="inkMuted" style={{ marginTop: 8, marginLeft: 4 }}>
        {mode === 'instant'
          ? 'We alert verified pros nearby — the first to accept heads to you.'
          : 'Pick a day and time slot that suits you.'}
      </Txt>

      {active && (
        <Card
          raised
          onPress={() => router.push(`/job/${active.id}`)}
          style={{ marginTop: 20 }}
        >
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 6 }}>
              <StatusChip status={active.status} />
              <Txt variant="h3">{active.service.name}</Txt>
              {active.provider?.name && (
                <Txt variant="caption" color="inkMuted">
                  with {active.provider.name}
                </Txt>
              )}
            </View>
            <Icon name="chevron-forward" />
          </Row>
        </Card>
      )}

      {/* Category grid in a bordered panel */}
      <View style={{ marginTop: 24, borderWidth: 1, borderColor: c.line, borderRadius: radius.lg, padding: 10 }}>
        <Txt variant="h3" style={{ paddingHorizontal: 6, paddingTop: 4, paddingBottom: 8 }}>
          What are you looking for?
        </Txt>
        <ErrorBanner message={categories.error} />
        {categories.loading && !categories.data ? (
          <Loading />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {categories.data?.map((cat) => (
              <CategoryTile key={cat.id} category={cat} onPress={() => router.push(`/category/${cat.slug}?mode=${mode}`)} />
            ))}
          </View>
        )}
      </View>

      {/* Why book with us */}
      <Txt variant="h2" style={{ marginTop: 32, marginBottom: 12 }}>
        Why book with UrbanXRapid
      </Txt>
      <View style={{ gap: 16 }}>
        {PROMISES.map((p) => (
          <Row key={p.title} gap={14} style={{ alignItems: 'flex-start' }}>
            <View style={{ width: 40, height: 40, borderRadius: radius.md, backgroundColor: c.sparkSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={p.icon} size={20} color="spark" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="bodyStrong">{p.title}</Txt>
              <Txt variant="caption" color="inkMuted">
                {p.body}
              </Txt>
            </View>
          </Row>
        ))}
      </View>

      <LocationSheet visible={sheet} onClose={() => setSheet(false)} />
    </Screen>
  );
}
