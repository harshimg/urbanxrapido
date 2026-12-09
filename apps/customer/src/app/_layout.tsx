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
import { Loading, ThemeProvider, useTheme, AuthProvider, useAuth, SocketProvider } from '@uxr/mobile-ui';
import { LocationProvider } from '@/lib/location';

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
        <AuthProvider role="customer">
          <Gate fontsLoaded={fontsLoaded} />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function Gate({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { ready, token } = useAuth();
  const { c, scheme } = useTheme();
  if (!ready || !fontsLoaded) return <Loading />;
  const signedIn = !!token;
  return (
    <SocketProvider>
      <LocationProvider>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper } }}>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="login" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="category/[slug]" />
            <Stack.Screen name="book/[serviceId]" />
            <Stack.Screen name="job/[id]" />
          </Stack.Protected>
        </Stack>
      </LocationProvider>
    </SocketProvider>
  );
}
