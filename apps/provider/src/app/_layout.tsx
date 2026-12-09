import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { AuthProvider, Loading, SocketProvider, ThemeProvider, useAuth, useTheme } from '@uxr/mobile-ui';
import { OfferOverlay } from '@/components/OfferOverlay';
import { ProviderLocationProvider, useProviderLocation } from '@/lib/location';
import { OffersProvider } from '@/lib/offers';
import { ProfileProvider, useProfile } from '@/lib/profile';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider role="provider">
          <SocketProvider>
            <ProfileProvider>
              <ProviderLocationProvider>
                <OffersProvider>
                  <Gate fontsLoaded={fontsLoaded} />
                </OffersProvider>
              </ProviderLocationProvider>
            </ProfileProvider>
          </SocketProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Gate({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { ready, token } = useAuth();
  const { state, me } = useProfile();
  const { c, scheme } = useTheme();

  const signedIn = !!token;
  if (!ready || !fontsLoaded || (signedIn && state === 'loading')) return <Loading />;

  const onboarding = signedIn && state === 'missing';
  const approved = signedIn && state === 'ready' && me?.status === 'approved';
  const waiting = signedIn && !onboarding && !approved;

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" />
        </Stack.Protected>
        <Stack.Protected guard={onboarding}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={waiting}>
          <Stack.Screen name="verification" />
        </Stack.Protected>
        <Stack.Protected guard={approved}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="job/[id]" />
        </Stack.Protected>
      </Stack>
      {approved && <OfferOverlay />}
      {approved && <LocationSharing online={!!me?.isOnline} />}
    </>
  );
}

/** Location streams to the server whenever the pro is online (they can't go offline mid-job). */
function LocationSharing({ online }: { online: boolean }) {
  const { setSharing } = useProviderLocation();
  useEffect(() => {
    setSharing(online);
    return () => setSharing(false);
  }, [online, setSharing]);
  return null;
}
