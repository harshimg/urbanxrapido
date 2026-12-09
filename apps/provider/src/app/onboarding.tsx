import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { radius } from '@uxr/shared/theme';
import {
  Button,
  ErrorBanner,
  Icon,
  Input,
  Loading,
  Screen,
  Txt,
  api,
  errorMessage,
  useApi,
  useAuth,
  useTheme,
  type IconName,
} from '@uxr/mobile-ui';
import { useProfile } from '@/lib/profile';
import type { CategoryDto } from '@/lib/types';

export default function Onboarding() {
  const { c } = useTheme();
  const { signOut } = useAuth();
  const { reload } = useProfile();
  const categories = useApi<CategoryDto[]>('/catalog/categories');
  const [name, setName] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [idDoc, setIdDoc] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) => setSkills((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const valid = name.trim().length >= 2 && skills.length > 0 && idDoc.trim().length >= 4;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await api('/provider/profile', { body: { name: name.trim(), categoryIds: skills, idDocNumber: idDoc.trim() } });
      await reload();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Screen
      scroll
      edges={['top']}
      footer={
        <>
          <Button title="Submit for verification" onPress={submit} loading={busy} disabled={!valid} />
          <Button title="Sign out" variant="ghost" size="md" onPress={signOut} />
        </>
      }
    >
      <View style={{ gap: 8, paddingTop: 24, paddingBottom: 24 }}>
        <Txt variant="h1">Set up your pro profile</Txt>
        <Txt color="inkMuted">We verify every pro before they can take jobs. It usually takes a day.</Txt>
      </View>

      <View style={{ gap: 16 }}>
        <Input label="Full name (as on your ID)" value={name} onChangeText={setName} autoComplete="name" placeholder="Ramesh Kumar" />

        <View style={{ gap: 8 }}>
          <Txt variant="caption" color="inkMuted">
            What services do you offer?
          </Txt>
          {categories.loading && !categories.data ? (
            <Loading />
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {categories.data?.map((cat) => {
                const on = skills.includes(cat.id);
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => toggle(cat.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 12,
                      height: 40,
                      borderRadius: radius.pill,
                      borderWidth: 1,
                      borderColor: on ? c.ink : c.line,
                      backgroundColor: on ? c.ink : 'transparent',
                    }}
                  >
                    <Icon name={cat.icon as IconName} size={16} color={on ? 'onInk' : 'ink'} />
                    <Txt variant="caption" color={on ? 'onInk' : 'ink'}>
                      {cat.name}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        <Input
          label="Government ID number (Aadhaar last 4 / PAN / DL)"
          value={idDoc}
          onChangeText={setIdDoc}
          autoCapitalize="characters"
          placeholder="XXXX1234"
        />
        <Txt variant="caption" color="inkFaint">
          Only our verification team sees this. Never share your full Aadhaar number.
        </Txt>
        <ErrorBanner message={error ?? categories.error} />
      </View>
    </Screen>
  );
}
