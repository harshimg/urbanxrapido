import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ServerEvents, type JobOffer } from '@uxr/shared/types';
import { api, useAuth, useSocketEvent } from '@uxr/mobile-ui';

interface OffersValue {
  offers: JobOffer[];
  remove: (offerId: string) => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<OffersValue | null>(null);

/**
 * Open job offers for this provider. Arrive live over the socket (offer:new), disappear when another
 * pro wins, the customer cancels, or the timer runs out (offer:revoked or local expiry).
 */
export function OffersProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [offers, setOffers] = useState<JobOffer[]>([]);

  const refresh = useCallback(async () => {
    try {
      setOffers(await api<JobOffer[]>('/provider/offers'));
    } catch {
      // keep what we have; the socket will catch us up
    }
  }, []);

  const remove = useCallback((offerId: string) => setOffers((list) => list.filter((o) => o.offerId !== offerId)), []);

  useEffect(() => {
    if (token) void refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && token && void refresh());
    return () => sub.remove();
  }, [token, refresh]);

  useSocketEvent<JobOffer & { reconnected?: boolean }>(ServerEvents.OfferNew, (o) => {
    if ((o as { reconnected?: boolean }).reconnected) return void refresh();
    setOffers((list) => (list.some((x) => x.offerId === o.offerId) ? list : [...list, o]));
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  });
  useSocketEvent<{ offerId: string }>(ServerEvents.OfferRevoked, (p) => p.offerId && remove(p.offerId));

  // drop offers whose timer ran out locally
  useEffect(() => {
    if (!offers.length) return;
    const t = setInterval(() => {
      const now = Date.now();
      setOffers((list) => {
        const live = list.filter((o) => Date.parse(o.expiresAt) > now);
        return live.length === list.length ? list : live;
      });
    }, 500);
    return () => clearInterval(t);
  }, [offers.length]);

  const value = useMemo(() => ({ offers, remove, refresh }), [offers, remove, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useOffers() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useOffers outside OffersProvider');
  return ctx;
}
