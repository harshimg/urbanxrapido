import { forwardRef, useEffect, useRef, type ComponentProps, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontFamily, gutter, radius, sizes, type as typeScale, type Colors } from '@uxr/shared/theme';
import { shadow, useTheme } from './theme';

// ---------- Text ----------

export type TextVariant = keyof typeof typeScale;
const familyFor: Record<string, string> = {
  '400': fontFamily.regular,
  '500': fontFamily.medium,
  '600': fontFamily.semibold,
  '700': fontFamily.bold,
  '800': fontFamily.extrabold,
};

export interface TxtProps extends TextProps {
  variant?: TextVariant;
  color?: keyof Colors;
  center?: boolean;
  /** Tabular numerals for prices, timers, OTPs. */
  tabular?: boolean;
}

export function Txt({ variant = 'body', color = 'ink', center, tabular, style, ...rest }: TxtProps) {
  const { c } = useTheme();
  const t = typeScale[variant];
  const s: TextStyle = {
    fontSize: t.fontSize,
    lineHeight: t.lineHeight,
    fontFamily: familyFor[t.fontWeight],
    color: c[color],
    letterSpacing: 'letterSpacing' in t ? t.letterSpacing : undefined,
    textTransform: variant === 'micro' ? 'uppercase' : undefined,
    textAlign: center ? 'center' : undefined,
    fontVariant: tabular ? ['tabular-nums'] : undefined,
  };
  return <Text {...rest} style={[s, style]} />;
}

// ---------- Icon ----------

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 20, color = 'ink' }: { name: IconName; size?: number; color?: keyof Colors }) {
  const { c } = useTheme();
  return <Ionicons name={name} size={size} color={c[color]} />;
}

// ---------- Button ----------

type ButtonVariant = 'primary' | 'spark' | 'outline' | 'accent' | 'ghost' | 'danger';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: 'lg' | 'md' | 'sm';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ title, onPress, variant = 'primary', size = 'lg', icon, loading, disabled, full = true, style }: ButtonProps) {
  const { c } = useTheme();
  const palette: Record<ButtonVariant, { bg: string; fg: keyof Colors; border?: string }> = {
    primary: { bg: c.ink, fg: 'onInk' },
    spark: { bg: c.spark, fg: 'onSpark' },
    outline: { bg: 'transparent', fg: 'ink', border: c.line },
    accent: { bg: c.paper, fg: 'spark', border: c.line },
    ghost: { bg: 'transparent', fg: 'ink' },
    danger: { bg: 'transparent', fg: 'danger', border: c.danger },
  };
  const p = palette[variant];
  const height = size === 'lg' ? sizes.buttonPrimary : size === 'md' ? sizes.buttonSecondary : 34;
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        {
          height,
          paddingHorizontal: size === 'sm' ? 14 : 20,
          borderRadius: radius.pill,
          backgroundColor: p.bg,
          borderWidth: p.border ? 1 : 0,
          borderColor: p.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          alignSelf: full ? 'stretch' : 'flex-start',
          opacity: inactive ? 0.45 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c[p.fg]} />
      ) : (
        <>
          {icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} color={p.fg} />}
          <Txt variant={size === 'sm' ? 'caption' : 'bodyStrong'} color={p.fg}>
            {title}
          </Txt>
        </>
      )}
    </Pressable>
  );
}

// ---------- Layout ----------

export function Screen({
  children,
  scroll,
  padded = true,
  edges = ['top'],
  footer,
  bg = 'paper',
}: {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  footer?: ReactNode;
  bg?: keyof Colors;
}) {
  const { c } = useTheme();
  const pad = padded ? { paddingHorizontal: gutter } : null;
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c[bg] }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[pad, { paddingBottom: 32 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad]}>{children}</View>
      )}
      {footer && <Footer>{footer}</Footer>}
    </SafeAreaView>
  );
}

/** Sticky bottom action area in the thumb zone. */
export function Footer({ children }: { children: ReactNode }) {
  const { c, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        {
          paddingHorizontal: gutter,
          paddingTop: 12,
          paddingBottom: Math.max(insets.bottom, 12),
          backgroundColor: c.surfaceRaised,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: c.line,
          gap: 8,
        },
        shadow('e2', scheme),
      ]}
    >
      {children}
    </View>
  );
}

export function Row({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Card({ children, style, onPress, raised }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; raised?: boolean }) {
  const { c, scheme } = useTheme();
  // White card with a hairline border (marketplace look); `raised` adds a soft shadow on top.
  const base: ViewStyle = {
    backgroundColor: c.surfaceRaised,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: radius.lg,
    padding: 16,
    ...(raised ? shadow('e1', scheme) : null),
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, { opacity: pressed ? 0.9 : 1 }, style]}>
      {children}
    </Pressable>
  );
}

export function Divider({ space = 12 }: { space?: number }) {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginVertical: space }} />;
}

// ---------- Chips ----------

export function Chip({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: 'neutral' | 'spark' | 'success' | 'warning' | 'danger' | 'info';
  icon?: IconName;
}) {
  const { c } = useTheme();
  // Outlined so chips stay visible on both paper and surface (card) backgrounds.
  const map = {
    neutral: { bg: 'transparent', fg: 'inkMuted', border: c.line },
    spark: { bg: c.sparkSoft, fg: 'spark', border: c.sparkSoft },
    success: { bg: 'transparent', fg: 'success', border: c.success },
    warning: { bg: 'transparent', fg: 'warning', border: c.warning },
    danger: { bg: 'transparent', fg: 'danger', border: c.danger },
    info: { bg: 'transparent', fg: 'info', border: c.info },
  } as const;
  const t = map[tone];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'flex-start',
        backgroundColor: t.bg,
        borderWidth: 1,
        borderColor: t.border,
        borderRadius: radius.pill,
        paddingHorizontal: 10,
        paddingVertical: 4,
      }}
    >
      {icon && <Icon name={icon} size={12} color={t.fg} />}
      <Txt variant="micro" color={t.fg}>
        {label}
      </Txt>
    </View>
  );
}

/** Selectable pill (filters, slots, boost amounts). */
export function Pill({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        height: 38,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? c.spark : c.line,
        backgroundColor: selected ? c.sparkSoft : 'transparent',
      }}
    >
      {icon && <Icon name={icon} size={14} color={selected ? 'spark' : 'ink'} />}
      <Txt variant="caption" color={selected ? 'spark' : 'ink'}>
        {label}
      </Txt>
    </Pressable>
  );
}

// ---------- Inputs ----------

export interface InputProps extends ComponentProps<typeof TextInput> {
  label?: string;
  error?: string | null;
  prefix?: string;
}

export const Input = forwardRef<ComponentRef<typeof TextInput>, InputProps>(function Input({ label, error, prefix, style, ...rest }, ref) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label && (
        <Txt variant="caption" color="inkMuted">
          {label}
        </Txt>
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          height: sizes.input,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: error ? c.danger : c.line,
          backgroundColor: c.paper,
          paddingHorizontal: 14,
          gap: 8,
        }}
      >
        {prefix && <Txt variant="bodyStrong">{prefix}</Txt>}
        <TextInput
          ref={ref}
          placeholderTextColor={c.inkFaint}
          style={[{ flex: 1, fontSize: 16, fontFamily: fontFamily.medium, color: c.ink, height: '100%' }, style]}
          {...rest}
        />
      </View>
      {error ? (
        <Txt variant="caption" color="danger">
          {error}
        </Txt>
      ) : null}
    </View>
  );
});

/** Code entry shown as separate boxes, backed by one hidden input (works with paste + SMS autofill). */
export function OtpInput({ length, value, onChange, autoFocus }: { length: number; value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const { c } = useTheme();
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  const box = length > 4 ? 48 : sizes.otpBox;
  return (
    <Pressable onPress={() => ref.current?.focus()} style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
      {Array.from({ length }, (_, i) => {
        const active = i === value.length;
        return (
          <View
            key={i}
            style={{
              width: box,
              height: box + 4,
              borderRadius: radius.md,
              borderWidth: active ? 2 : 1,
              borderColor: active ? c.ink : c.line,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: c.paper,
            }}
          >
            <Txt variant="h1" tabular>
              {value[i] ?? ''}
            </Txt>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoFocus={autoFocus}
        maxLength={length}
        style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
      />
    </Pressable>
  );
}

// ---------- Bottom sheet ----------

export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const { c, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(400)).current;
  useEffect(() => {
    if (visible) Animated.timing(y, { toValue: 0, duration: 200, useNativeDriver: true }).start();
    else y.setValue(400);
  }, [visible, y]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={onClose} accessibilityLabel="Close" />
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            maxHeight: '90%',
            backgroundColor: c.surfaceRaised,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            paddingHorizontal: gutter,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom, 16),
            transform: [{ translateY: y }],
          },
          shadow('e3', scheme),
        ]}
      >
        <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: c.line, marginBottom: 14 }} />
        {title && (
          <Txt variant="h2" style={{ marginBottom: 12 }}>
            {title}
          </Txt>
        )}
        {children}
      </Animated.View>
    </Modal>
  );
}

// ---------- States ----------

export function Loading({ label }: { label?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 }}>
      <ActivityIndicator color={c.ink} />
      {label && <Txt color="inkMuted">{label}</Txt>}
    </View>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', gap: 10, padding: 32 }}>
      <Icon name={icon} size={40} color="inkFaint" />
      <Txt variant="h3" center>
        {title}
      </Txt>
      {body && (
        <Txt color="inkMuted" center>
          {body}
        </Txt>
      )}
      {action}
    </View>
  );
}

export function ErrorBanner({ message }: { message: string | null | undefined }) {
  const { c } = useTheme();
  if (!message) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.md, padding: 12 }}>
      <Icon name="alert-circle" size={18} color="danger" />
      <Txt variant="caption" color="danger" style={{ flex: 1 }}>
        {message}
      </Txt>
    </View>
  );
}
