import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import {
  Button,
  ErrorBanner,
  Icon,
  Input,
  OtpInput,
  Screen,
  Txt,
  api,
  errorMessage,
  useAuth,
  useTheme,
  type AuthUser,
} from '@uxr/mobile-ui';

export default function Login() {
  const { signIn } = useAuth();
  const { c } = useTheme();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [digits, setDigits] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phone = `+91${digits}`;
  const phoneValid = /^[6-9]\d{9}$/.test(digits) || /^0{4}\d{6}$/.test(digits); // + seeded demo numbers

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const requestCode = () =>
    run(async () => {
      const res = await api<{ devCode?: string }>('/auth/otp/request', { body: { phone, role: 'provider' } });
      setDevCode(res.devCode ?? null);
      setCode('');
      setStep('code');
    });

  // New pros fill in their name on the onboarding screen, so no name step here.
  const verify = () =>
    run(async () => {
      const res = await api<{ token: string; user: AuthUser }>('/auth/otp/verify', { body: { phone, role: 'provider', code } });
      await signIn(res.token, res.user);
    });

  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'space-between' }}>
        <View style={{ gap: 24, paddingTop: 40 }}>
          <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="construct" size={26} color="onInk" />
          </View>

          {step === 'phone' ? (
            <>
              <View style={{ gap: 8 }}>
                <Txt variant="display">Earn on your own time.</Txt>
                <Txt color="inkMuted">
                  Go online when you want, take the jobs you like. Skipping a job never hurts your rating.
                </Txt>
              </View>
              <Input
                label="Mobile number"
                prefix="+91"
                value={digits}
                onChangeText={(t) => setDigits(t.replace(/\D/g, '').slice(0, 10))}
                keyboardType="phone-pad"
                autoComplete="tel"
                placeholder="98765 43210"
                autoFocus
                onSubmitEditing={() => phoneValid && requestCode()}
              />
              <Txt variant="caption" color="inkFaint">
                Demo pros: 0000000101 to 0000000105
              </Txt>
            </>
          ) : (
            <>
              <View style={{ gap: 8 }}>
                <Txt variant="h1">Enter the 6-digit code</Txt>
                <Txt color="inkMuted">Sent to {phone}</Txt>
              </View>
              <OtpInput length={6} value={code} onChange={setCode} autoFocus />
              {devCode && (
                <Txt variant="caption" color="inkMuted" center>
                  Dev mode: your code is {devCode}
                </Txt>
              )}
              <Button title="Change number" variant="ghost" size="sm" full={false} style={{ alignSelf: 'center' }} onPress={() => setStep('phone')} />
            </>
          )}
          <ErrorBanner message={error} />
        </View>

        <View style={{ paddingBottom: 12 }}>
          {step === 'phone' ? (
            <Button title="Get code" onPress={requestCode} loading={busy} disabled={!phoneValid} />
          ) : (
            <Button title="Verify" onPress={verify} loading={busy} disabled={code.length !== 6} />
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
