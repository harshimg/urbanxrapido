import { useState } from 'react';
import { View } from 'react-native';
import { Button, EmptyState, ErrorBanner, Screen, useAuth, type IconName } from '@uxr/mobile-ui';
import { useProfile } from '@/lib/profile';

const COPY: Record<string, { icon: IconName; title: string; body: string }> = {
  pending_kyc: {
    icon: 'hourglass-outline',
    title: 'Verification in progress',
    body: "We're checking your details. You'll be able to go online as soon as you're approved.",
  },
  rejected: {
    icon: 'close-circle-outline',
    title: "We couldn't verify you",
    body: 'Your details did not pass verification. Contact support to try again.',
  },
  suspended: {
    icon: 'pause-circle-outline',
    title: 'Account paused',
    body: 'Your account is temporarily suspended. Contact support for details.',
  },
};

export default function Verification() {
  const { me, state, error, reload } = useProfile();
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const copy = state === 'error' ? { icon: 'cloud-offline-outline' as IconName, title: "Can't reach the server", body: 'Check your connection and try again.' } : COPY[me?.status ?? 'pending_kyc'];

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <>
          <Button
            title="Check again"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              await reload();
              setBusy(false);
            }}
          />
          <Button title="Sign out" variant="ghost" size="md" onPress={signOut} />
        </>
      }
    >
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <EmptyState icon={copy.icon} title={copy.title} body={copy.body} />
        <ErrorBanner message={state === 'error' ? error : null} />
      </View>
    </Screen>
  );
}
