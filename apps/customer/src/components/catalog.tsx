import { Pressable, View } from 'react-native';
import type { BookingMode } from '@uxr/shared/types';
import { radius, sizes } from '@uxr/shared/theme';
import { Button, Chip, Icon, PriceTag, Row, Txt, useTheme, type IconName } from '@uxr/mobile-ui';
import type { CategoryDto, ServiceDto } from '@/lib/types';

/** Segmented Instant / Schedule switch — the product's core choice. */
export function ModeSwitch({ value, onChange }: { value: BookingMode; onChange: (m: BookingMode) => void }) {
  const { c } = useTheme();
  const seg = (m: BookingMode, label: string, icon: IconName) => {
    const active = value === m;
    const bg = active ? (m === 'instant' ? c.spark : c.ink) : 'transparent';
    return (
      <Pressable
        onPress={() => onChange(m)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        style={{ flex: 1, height: 44, borderRadius: radius.pill, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
      >
        <Icon name={icon} size={16} color={active ? (m === 'instant' ? 'onSpark' : 'onInk') : 'inkMuted'} />
        <Txt variant="bodyStrong" color={active ? (m === 'instant' ? 'onSpark' : 'onInk') : 'inkMuted'}>
          {label}
        </Txt>
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.surface, borderRadius: radius.pill, padding: 4 }}>
      {seg('instant', 'Instant', 'flash')}
      {seg('scheduled', 'Schedule', 'calendar-outline')}
    </View>
  );
}

export function CategoryTile({ category, onPress }: { category: CategoryDto; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} style={{ width: '25%', alignItems: 'center', gap: 6, paddingVertical: 8 }} accessibilityRole="button">
      {({ pressed }) => (
        <>
          <View
            style={{
              width: sizes.categoryIcon,
              height: sizes.categoryIcon,
              borderRadius: radius.md,
              backgroundColor: c.surface,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
            }}
          >
            <Icon name={category.icon as IconName} size={28} />
          </View>
          <Txt variant="caption" center numberOfLines={2} style={{ paddingHorizontal: 2 }}>
            {category.name}
          </Txt>
        </>
      )}
    </Pressable>
  );
}

export function ServiceCard({ service, mode, onBook }: { service: ServiceDto; mode: BookingMode; onBook: () => void }) {
  const { c } = useTheme();
  const instantBlocked = mode === 'instant' && !service.instantAvailable;
  return (
    <View style={{ paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: c.line, gap: 10 }}>
      <Row style={{ alignItems: 'flex-start' }} gap={12}>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="h3">{service.name}</Txt>
          <Txt variant="caption" color="inkMuted">
            {service.description}
          </Txt>
          <Row gap={6} style={{ marginTop: 2, flexWrap: 'wrap' }}>
            <Chip label={service.pricingModel === 'fixed' ? 'Fixed price' : 'Visit + quote'} />
            <Chip label={`${service.durationMin} min`} icon="time-outline" />
            {service.instantAvailable ? <Chip label="Instant" tone="spark" icon="flash" /> : <Chip label="Schedule only" />}
          </Row>
        </View>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <PriceTag model={service.pricingModel} basePaise={service.basePricePaise} />
        <Button
          title={instantBlocked ? 'Schedule' : mode === 'instant' ? 'Book now' : 'Book'}
          icon={mode === 'instant' && !instantBlocked ? 'flash' : undefined}
          variant="outline"
          size="md"
          full={false}
          onPress={onBook}
        />
      </Row>
    </View>
  );
}
