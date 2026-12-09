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
  useTheme,
  api,
  errorMessage,
  useAuth,
} from '@uxr/mobile-ui';
import type { User } from '@/lib/types';

type Step = 'phone' | 'code' | 'name';

export default function Login() {
  const { signIn } = useAuth();
  const { c } = useTheme();
  const [step, setStep] = useState<Step>('phone');
  const [digits, setDigits] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [pending, setPending] = useState<{ token: string; user: User } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phone = `+91${digits}`;
  const phoneValid = /^[6-9]\d{9}$/.test(digits) || /^0{4}\d{6}$/.test(digits); // + demo numbers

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
      const res = await api<{ devCode?: string }>('/auth/otp/request', { body: { phone, role: 'customer' } });
      setDevCode(res.devCode ?? null);
      setCode('');
      setStep('code');
    });

  const verify = () =>
    run(async () => {
      const res = await api<{ token: string; user: User }>('/auth/otp/verify', { body: { phone, role: 'customer', code } });
      if (res.user.name) await signIn(res.token, res.user);
      else {
        setPending(res);
        setStep('name');
      }
    });

  const saveName = () =>
    run(async () => {
      if (!pending) return;
      const user = await api<User>('/auth/me', { method: 'PATCH', body: { name: name.trim() }, token: pending.token });
      await signIn(pending.token, user);
    });

  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'space-between' }}>
        <View style={{ gap: 24, paddingTop: 40 }}>
          <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: c.spark, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="flash" size={28} color="onSpark" />
          </View>

          {step === 'phone' && (
            <>
              <View style={{ gap: 8 }}>
                <Txt variant="display">Home services, in minutes.</Txt>
                <Txt color="inkMuted">Verified pros near you. Fixed prices or a clear quote before any work starts.</Txt>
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
            </>
          )}

          {step === 'code' && (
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

          {step === 'name' && (
            <>
              <View style={{ gap: 8 }}>
                <Txt variant="h1">What should we call you?</Txt>
                <Txt color="inkMuted">Your pro will see your first name.</Txt>
              </View>
              <Input label="Your name" value={name} onChangeText={setName} autoFocus autoComplete="name" placeholder="Priya Sharma" />
            </>
          )}

          <ErrorBanner message={error} />
        </View>

        <View style={{ paddingBottom: 12 }}>
          {step === 'phone' && <Button title="Get code" onPress={requestCode} loading={busy} disabled={!phoneValid} />}
          {step === 'code' && <Button title="Verify" onPress={verify} loading={busy} disabled={code.length !== 6} />}
          {step === 'name' && <Button title="Continue" onPress={saveName} loading={busy} disabled={name.trim().length < 2} />}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
