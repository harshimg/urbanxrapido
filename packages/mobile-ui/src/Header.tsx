import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Icon, Txt } from './primitives';

export function Header({ title, right, onBack }: { title?: string; right?: ReactNode; onBack?: () => void }) {
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 52, gap: 8 }}>
      <Pressable
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={12}
        style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -6 }}
      >
        <Icon name="arrow-back" size={24} />
      </Pressable>
      <Txt variant="h3" numberOfLines={1} style={{ flex: 1 }}>
        {title}
      </Txt>
      {right}
    </View>
  );
}
