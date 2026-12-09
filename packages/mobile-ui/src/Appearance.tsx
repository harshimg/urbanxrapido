import { Pressable, View } from 'react-native';
import { radius } from '@uxr/shared/theme';
import { Icon, Txt, type IconName } from './primitives';
import { shadow, useTheme, type ThemePreference } from './theme';

const OPTIONS: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
  { value: 'system', label: 'System', icon: 'phone-portrait-outline' },
];

/** Light / Dark / System segmented control for Account screens. Light is the default. */
export function AppearancePicker() {
  const { c, scheme, preference, setPreference } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', backgroundColor: c.surface, borderRadius: radius.md, padding: 4, gap: 4 }}>
      {OPTIONS.map((o) => {
        const active = preference === o.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => setPreference(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            style={[
              {
                flex: 1,
                height: 40,
                borderRadius: radius.sm + 2,
                backgroundColor: active ? c.surfaceRaised : 'transparent',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              },
              active ? shadow('e1', scheme) : null,
            ]}
          >
            <Icon name={o.icon} size={16} color={active ? 'ink' : 'inkFaint'} />
            <Txt variant="caption" color={active ? 'ink' : 'inkMuted'}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
