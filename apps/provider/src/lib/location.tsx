import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as Location from 'expo-location';
import { ClientEvents } from '@uxr/shared/types';
import { storage, useSocket, type LatLng } from '@uxr/mobile-ui';

/** Near the seeded demo customers' area (Koramangala), for testing from anywhere. */
export const DEMO_POSITION: LatLng = { lat: 12.9392, lng: 77.6275 };
const DEMO_KEY = 'uxr.provider.demoLocation';

interface LocationValue {
  position: LatLng | null;
  demo: boolean;
  error: string | null;
  setDemo: (on: boolean) => void;
  /** Current position, asking for permission if needed. Throws if unavailable. */
  locate: () => Promise<LatLng>;
  /** Stream position to the server while `on` (online or on a job). */
  setSharing: (on: boolean) => void;
}

const Ctx = createContext<LocationValue | null>(null);

export function ProviderLocationProvider({ children }: { children: ReactNode }) {
  const socket = useSocket();
  const [position, setPosition] = useState<LatLng | null>(null);
  const [demo, setDemoState] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const watchRef = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    void storage.get(DEMO_KEY).then((v) => setDemoState(v === '1'));
  }, []);

  const setDemo = useCallback((on: boolean) => {
    setDemoState(on);
    void storage.set(DEMO_KEY, on ? '1' : '0');
    if (on) setPosition(DEMO_POSITION);
  }, []);

  const locate = useCallback(async (): Promise<LatLng> => {
    if (demo) {
      setPosition(DEMO_POSITION);
      return DEMO_POSITION;
    }
    setError(null);
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') {
      const msg = 'Location permission is needed to go online. Or turn on demo location in Account.';
      setError(msg);
      throw new Error(msg);
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    setPosition(p);
    return p;
  }, [demo]);

  // While sharing: real GPS is watched and every fix is sent over the socket; demo mode sends the fixed point
  // every 60 s so the server never treats the position as stale.
  useEffect(() => {
    if (!sharing || !socket) return;
    let cancelled = false;
    const send = (p: LatLng) => socket.emit(ClientEvents.ProviderLocation, p);

    if (demo) {
      setPosition(DEMO_POSITION);
      send(DEMO_POSITION);
      const t = setInterval(() => send(DEMO_POSITION), 60_000);
      return () => clearInterval(t);
    }
    Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, distanceInterval: 25, timeInterval: 10_000 },
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPosition(p);
        send(p);
      },
    )
      .then((sub) => {
        if (cancelled) sub.remove();
        else watchRef.current = sub;
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Location unavailable'));
    return () => {
      cancelled = true;
      watchRef.current?.remove();
      watchRef.current = null;
    };
  }, [sharing, socket, demo]);

  const value = useMemo(
    () => ({ position, demo, error, setDemo, locate, setSharing }),
    [position, demo, error, setDemo, locate],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProviderLocation() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useProviderLocation outside ProviderLocationProvider');
  return ctx;
}
