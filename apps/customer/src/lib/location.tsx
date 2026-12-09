import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as Location from 'expo-location';
import { storage } from '@uxr/mobile-ui';

export interface Place {
  lat: number;
  lng: number;
  area: string;
  address: string;
  source: 'gps' | 'demo';
}

/** The seeded demo providers are around here — handy when you're testing from elsewhere. */
export const DEMO_PLACE: Place = {
  lat: 12.9352,
  lng: 77.6245,
  area: 'Koramangala',
  address: '12, 5th Cross, Koramangala 4th Block, Bengaluru',
  source: 'demo',
};

const KEY = 'uxr.customer.place';

interface LocationValue {
  place: Place | null;
  locating: boolean;
  error: string | null;
  locateMe: () => Promise<void>;
  chooseDemo: () => void;
  setAddress: (address: string, area?: string) => void;
}

const Ctx = createContext<LocationValue | null>(null);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [place, setPlace] = useState<Place | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback((p: Place) => {
    setPlace(p);
    void storage.set(KEY, JSON.stringify(p));
  }, []);

  const locateMe = useCallback(async () => {
    setLocating(true);
    setError(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('Location permission denied');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      let area = 'Current location';
      let address = '';
      try {
        const [g] = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        if (g) {
          area = g.district || g.subregion || g.city || area;
          address = [g.name, g.street, g.district, g.city].filter(Boolean).join(', ');
        }
      } catch {
        // reverse geocoding isn't available on every platform; the user can type the address
      }
      save({ lat: pos.coords.latitude, lng: pos.coords.longitude, area, address, source: 'gps' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not get your location');
    } finally {
      setLocating(false);
    }
  }, [save]);

  const chooseDemo = useCallback(() => save(DEMO_PLACE), [save]);

  const setAddress = useCallback(
    (address: string, area?: string) => {
      setPlace((p) => {
        if (!p) return p;
        const next = { ...p, address, area: area ?? p.area };
        void storage.set(KEY, JSON.stringify(next));
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    (async () => {
      const saved = await storage.get(KEY);
      if (saved) {
        try {
          setPlace(JSON.parse(saved));
          return;
        } catch {}
      }
      await locateMe();
    })();
  }, [locateMe]);

  const value = useMemo(
    () => ({ place, locating, error, locateMe, chooseDemo, setAddress }),
    [place, locating, error, locateMe, chooseDemo, setAddress],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLocation() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useLocation outside LocationProvider');
  return ctx;
}
