import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { radius } from '@uxr/shared/theme';
import { Txt, api, errorMessage, shadow, useTheme } from '@uxr/mobile-ui';
import { useProviderLocation } from '@/lib/location';
import { useProfile } from '@/lib/profile';

/** The big Online / Offline switch — the first thing on the provider's home screen. */
export function OnlineToggle({ locked, onError }: { locked?: string | null; onError: (msg: string | null) => void }) {
  const { c, scheme } = useTheme();
  const { me, reload } = useProfile();
  const { locate } = useProviderLocation();
  const [busy, setBusy] = useState(false);
  const online = !!me?.isOnline;

  async function toggle() {
    if (online && locked) {
      onError(locked);
      return;
    }
    setBusy(true);
    onError(null);
    try {
      if (online) await api('/provider/online', { body: { online: false } });
      else {
        const p = await locate();
        await api('/provider/online', { body: { online: true, lat: p.lat, lng: p.lng } });
      }
      await reload();
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      onPress={toggle}
      disabled={busy}
      accessibilityRole="switch"
      accessibilityState={{ checked: online, busy }}
      accessibilityLabel={online ? 'Online. Tap to go offline' : 'Offline. Tap to go online'}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          height: 56,
          paddingLeft: 20,
          paddingRight: 6,
          borderRadius: radius.pill,
          backgroundColor: online ? c.success : c.surfaceRaised,
        },
        shadow('e2', scheme),
      ]}
    >
      <View style={{ flex: 1 }}>
        <Txt variant="bodyStrong" color={online ? 'onSpark' : 'ink'}>
          {online ? "You're online" : "You're offline"}
        </Txt>
        <Txt variant="caption" color={online ? 'onSpark' : 'inkMuted'}>
          {online ? 'New jobs will pop up here' : 'Tap to start receiving jobs'}
        </Txt>
      </View>
      <View
        style={{
          width: 72,
          height: 44,
          borderRadius: radius.pill,
          backgroundColor: online ? 'rgba(255,255,255,0.3)' : c.line,
          padding: 4,
          alignItems: online ? 'flex-end' : 'flex-start',
        }}
      >
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          {busy && <ActivityIndicator size="small" color={c.spark} />}
        </View>
      </View>
    </Pressable>
  );
}
