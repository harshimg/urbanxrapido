import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { BookingMode } from '@uxr/shared/types';
import { Card, ErrorBanner, Icon, Loading, Row, Screen, StatusChip, Txt, useTheme, useAuth, useApi } from '@uxr/mobile-ui';
import { CategoryTile, ModeSwitch } from '@/components/catalog';
import { LocationSheet } from '@/components/LocationSheet';
import { useLocation } from '@/lib/location';
import type { CategoryDto, JobView } from '@/lib/types';

const ACTIVE = ['searching', 'no_provider', 'assigned', 'en_route', 'arrived', 'in_progress', 'quote_pending'];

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

  return (
    <Screen scroll>
      <Pressable onPress={() => setSheet(true)} accessibilityRole="button" style={{ paddingTop: 8, paddingBottom: 16 }}>
        <Row gap={6}>
          <Icon name="location" size={18} color={place?.source === 'demo' ? 'spark' : 'ink'} />
          <Txt variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {locating ? 'Finding you…' : place?.area ?? 'Set your location'}
          </Txt>
          <Icon name="chevron-down" size={16} />
        </Row>
        {place?.address ? (
          <Txt variant="caption" color="inkMuted" numberOfLines={1} style={{ marginLeft: 24 }}>
            {place.address}
          </Txt>
        ) : null}
      </Pressable>

      <Txt variant="h1" style={{ marginBottom: 16 }}>
        Hi {user?.name?.split(' ')[0] ?? 'there'}, what needs fixing?
      </Txt>

      <ModeSwitch value={mode} onChange={setMode} />

      <View
        style={{
          marginTop: 12,
          borderRadius: 16,
          padding: 16,
          backgroundColor: mode === 'instant' ? c.sparkSoft : c.surface,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
        }}
      >
        <Icon name={mode === 'instant' ? 'flash' : 'calendar'} size={24} color={mode === 'instant' ? 'spark' : 'ink'} />
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong">{mode === 'instant' ? 'A verified pro, right now' : 'Book for later'}</Txt>
          <Txt variant="caption" color="inkMuted">
            {mode === 'instant'
              ? 'We alert pros nearby; the first to accept heads to you.'
              : 'Pick a day and time slot that suits you.'}
          </Txt>
        </View>
      </View>

      {active && (
        <Card raised onPress={() => router.push(`/job/${active.id}`)} style={{ marginTop: 16 }}>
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

      <Txt variant="h2" style={{ marginTop: 24, marginBottom: 8 }}>
        Services
      </Txt>
      <ErrorBanner message={categories.error} />
      {categories.loading && !categories.data ? (
        <Loading />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
          {categories.data?.map((cat) => (
            <CategoryTile key={cat.id} category={cat} onPress={() => router.push(`/category/${cat.slug}?mode=${mode}`)} />
          ))}
        </View>
      )}

      <Row gap={8} style={{ marginTop: 24 }}>
        <Icon name="shield-checkmark" size={18} color="success" />
        <Txt variant="caption" color="inkMuted" style={{ flex: 1 }}>
          Every pro is ID-verified. Work starts only when you share your code.
        </Txt>
      </Row>

      <LocationSheet visible={sheet} onClose={() => setSheet(false)} />
    </Screen>
  );
}
