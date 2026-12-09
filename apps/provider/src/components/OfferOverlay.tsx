import { useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { gutter, radius } from '@uxr/shared/theme';
import type { JobOffer } from '@uxr/shared/types';
import { Button, Chip, ErrorBanner, Icon, Row, Txt, api, errorMessage, rupees, shadow, useTheme } from '@uxr/mobile-ui';
import { useOffers } from '@/lib/offers';
import { useProfile } from '@/lib/profile';
import { CountdownRing } from './CountdownRing';

/**
 * Rapido-style offer card. Slides up over any screen while an offer is open; the provider has until
 * the ring empties to accept. First valid accept wins on the server — losing the race is handled here.
 */
export function OfferOverlay() {
  const { offers } = useOffers();
  const offer = offers[0];
  if (!offer) return null;
  return <OfferCard key={offer.offerId} offer={offer} more={offers.length - 1} />;
}

const firstSeen = new Map<string, number>();

function OfferCard({ offer, more }: { offer: JobOffer; more: number }) {
  const { c, scheme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { remove } = useOffers();
  const { reload } = useProfile();
  const [busy, setBusy] = useState<'accept' | 'skip' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const y = useRef(new Animated.Value(500)).current;

  if (!firstSeen.has(offer.offerId)) firstSeen.set(offer.offerId, Date.now());
  // Offers normally run 30 s; if we only saw this one part-way through, scale the ring to what's left.
  const totalMs = Math.max(Date.parse(offer.expiresAt) - firstSeen.get(offer.offerId)!, 1000);

  useEffect(() => {
    Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
  }, [y]);

  async function accept() {
    setBusy('accept');
    setError(null);
    try {
      const job = await api<{ id: string }>(`/provider/offers/${offer.offerId}/accept`, { method: 'POST' });
      remove(offer.offerId);
      void reload();
      router.push(`/job/${job.id}`);
    } catch (e) {
      setError(errorMessage(e));
      setTimeout(() => remove(offer.offerId), 1800);
      setBusy(null);
    }
  }

  async function skip() {
    setBusy('skip');
    try {
      await api(`/provider/offers/${offer.offerId}/skip`, { method: 'POST' });
    } catch {
      // already closed on the server — nothing to do
    }
    remove(offer.offerId);
  }

  return (
    <View style={{ position: 'absolute', inset: 0, justifyContent: 'flex-end' }} pointerEvents="box-none">
      <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.45)' }} />
      <Animated.View
        accessibilityViewIsModal
        style={[
          {
            backgroundColor: c.surfaceRaised,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            padding: gutter,
            paddingBottom: Math.max(insets.bottom, 16),
            gap: 16,
            transform: [{ translateY: y }],
          },
          shadow('e3', scheme),
        ]}
      >
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ gap: 8, flex: 1 }}>
            <Row gap={6}>
              <Chip label="New job" tone="spark" icon="flash" />
              {more > 0 && <Chip label={`+${more} more`} />}
            </Row>
            <Txt variant="h2">{offer.serviceName}</Txt>
          </View>
          <CountdownRing expiresAt={offer.expiresAt} totalMs={totalMs} />
        </Row>

        <View style={{ gap: 2 }}>
          <Txt variant="display" tabular>
            {rupees(offer.earningsPaise)}
          </Txt>
          <Txt variant="caption" color="inkMuted">
            {offer.pricingModel === 'visit_quote'
              ? 'Visit fee — you can add an itemised quote on site'
              : 'Fixed price — you keep 100%, no commission'}
          </Txt>
        </View>

        <Row gap={16}>
          <Row gap={6}>
            <Icon name="navigate-outline" size={18} color="inkMuted" />
            <Txt variant="bodyStrong" tabular>
              {offer.distanceKm} km
            </Txt>
          </Row>
          <Row gap={6} style={{ flex: 1 }}>
            <Icon name="location-outline" size={18} color="inkMuted" />
            <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
              {offer.areaHint}
            </Txt>
          </Row>
        </Row>

        <ErrorBanner message={error} />
        <View style={{ gap: 8 }}>
          <Button title="Accept job" icon="checkmark" onPress={accept} loading={busy === 'accept'} disabled={!!busy || !!error} />
          <Button title="Skip" variant="ghost" size="md" onPress={skip} loading={busy === 'skip'} disabled={!!busy} />
          <Txt variant="caption" color="inkFaint" center>
            Skipping is fine — it won't affect your rating or future jobs.
          </Txt>
        </View>
      </Animated.View>
    </View>
  );
}
