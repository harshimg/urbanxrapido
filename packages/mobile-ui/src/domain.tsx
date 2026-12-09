import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, View } from 'react-native';
import type { JobStatus, PricingModel } from '@uxr/shared/types';
import { motion, radius } from '@uxr/shared/theme';
import { useTheme } from './theme';
import { Chip, Icon, Txt, type IconName } from './primitives';

export function rupees(paise: number): string {
  const r = paise / 100;
  return `₹${r.toLocaleString('en-IN', { maximumFractionDigits: r % 1 ? 2 : 0 })}`;
}

/** Shows the pricing model explicitly (DESIGN.md §5 PriceTag). */
export function PriceTag({ model, basePaise, boostPaise = 0, compact }: { model: PricingModel; basePaise: number; boostPaise?: number; compact?: boolean }) {
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
        <Txt variant="bodyStrong" tabular>
          {rupees(basePaise)}
          {model === 'visit_quote' ? ' visit' : ''}
        </Txt>
        {boostPaise > 0 && (
          <Txt variant="caption" color="spark" tabular>
            + {rupees(boostPaise)} boost
          </Txt>
        )}
      </View>
      {model === 'visit_quote' && !compact && (
        <Txt variant="caption" color="inkMuted">
          Final price after inspection
        </Txt>
      )}
    </View>
  );
}

const STATUS: Record<JobStatus, { label: string; tone: 'spark' | 'info' | 'warning' | 'success' | 'danger' | 'neutral'; icon: IconName }> = {
  searching: { label: 'Searching', tone: 'spark', icon: 'radio-outline' },
  no_provider: { label: 'No pro found', tone: 'warning', icon: 'alert-circle-outline' },
  assigned: { label: 'Assigned', tone: 'info', icon: 'person-outline' },
  en_route: { label: 'On the way', tone: 'info', icon: 'navigate-outline' },
  arrived: { label: 'Arrived', tone: 'info', icon: 'location-outline' },
  in_progress: { label: 'In progress', tone: 'warning', icon: 'construct-outline' },
  quote_pending: { label: 'Quote to review', tone: 'warning', icon: 'document-text-outline' },
  completed: { label: 'Completed', tone: 'success', icon: 'checkmark-circle-outline' },
  cancelled: { label: 'Cancelled', tone: 'danger', icon: 'close-circle-outline' },
};

export function StatusChip({ status }: { status: JobStatus }) {
  const s = STATUS[status];
  return <Chip label={s.label} tone={s.tone} icon={s.icon} />;
}

/** Pulsing spark rings for the "finding a pro" state. Static when reduce-motion is on. */
export function Radar({ size = 220 }: { size?: number }) {
  const { c } = useTheme();
  const rings = [useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current];
  useEffect(() => {
    let loops: Animated.CompositeAnimation[] = [];
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || cancelled) return;
      loops = rings.map((v, i) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay((i * motion.radarPulse) / rings.length),
            Animated.timing(v, { toValue: 1, duration: motion.radarPulse, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
          ]),
        ),
      );
      loops.forEach((l) => l.start());
    });
    return () => {
      cancelled = true;
      loops.forEach((l) => l.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {rings.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2,
            borderColor: c.spark,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }],
          }}
        />
      ))}
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: c.spark,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="flash" size={28} color="onSpark" />
      </View>
    </View>
  );
}

export function Stars({ value, onChange, size = 36 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} onPress={() => onChange?.(n)} disabled={!onChange} accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}>
          <Icon name={n <= value ? 'star' : 'star-outline'} size={size} color={n <= value ? 'warning' : 'inkFaint'} />
        </Pressable>
      ))}
    </View>
  );
}

export interface TimelineStep {
  label: string;
  done: boolean;
  current?: boolean;
}

export function Timeline({ steps }: { steps: TimelineStep[] }) {
  const { c } = useTheme();
  return (
    <View>
      {steps.map((s, i) => (
        <View key={s.label} style={{ flexDirection: 'row', gap: 12, minHeight: 36 }}>
          <View style={{ alignItems: 'center', width: 16 }}>
            <View
              style={{
                width: 14,
                height: 14,
                borderRadius: 7,
                marginTop: 3,
                backgroundColor: s.done ? c.ink : s.current ? c.spark : c.paper,
                borderWidth: s.done || s.current ? 0 : 2,
                borderColor: c.line,
              }}
            />
            {i < steps.length - 1 && <View style={{ flex: 1, width: 2, backgroundColor: s.done ? c.ink : c.line }} />}
          </View>
          <Txt variant={s.current ? 'bodyStrong' : 'body'} color={s.done || s.current ? 'ink' : 'inkFaint'} style={{ paddingBottom: 12 }}>
            {s.label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

/** Big code display ("Share this code when your pro arrives"). */
export function CodeDisplay({ code, caption }: { code: string; caption: string }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, padding: 16, alignItems: 'center', gap: 8 }}>
      <Txt variant="caption" color="inkMuted" center>
        {caption}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {code.split('').map((d, i) => (
          <View
            key={i}
            style={{ width: 48, height: 56, borderRadius: radius.md, backgroundColor: c.paper, alignItems: 'center', justifyContent: 'center' }}
          >
            <Txt variant="display" tabular>
              {d}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}
