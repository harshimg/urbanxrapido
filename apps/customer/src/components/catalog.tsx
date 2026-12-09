import { Pressable, View } from 'react-native';
import type { BookingMode } from '@uxr/shared/types';
import { radius } from '@uxr/shared/theme';
import { Button, Icon, PriceTag, Row, Txt, shadow, useTheme, type IconName } from '@uxr/mobile-ui';
import type { CategoryDto, ServiceDto } from '@/lib/types';

/** Segmented Instant / Schedule switch — the product's core choice. Quiet white segments, accent only on the icon. */
export function ModeSwitch({ value, onChange }: { value: BookingMode; onChange: (m: BookingMode) => void }) {
  const { c, scheme } = useTheme();
  const seg = (m: BookingMode, label: string, icon: IconName) => {
    const active = value === m;
    return (
      <Pressable
        onPress={() => onChange(m)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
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
        <Icon name={icon} size={16} color={active ? (m === 'instant' ? 'spark' : 'ink') : 'inkFaint'} />
        <Txt variant="bodyStrong" color={active ? 'ink' : 'inkMuted'}>
          {label}
        </Txt>
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.surface, borderRadius: radius.md, padding: 4, gap: 4 }}>
      {seg('instant', 'Instant', 'flash')}
      {seg('scheduled', 'Schedule', 'calendar-outline')}
    </View>
  );
}

/** Grid tile: soft grey icon square with the label underneath (3 per row). */
export function CategoryTile({ category, onPress }: { category: CategoryDto; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} style={{ width: '33.333%', padding: 6 }} accessibilityRole="button" accessibilityLabel={category.name}>
      {({ pressed }) => (
        <View style={{ alignItems: 'center', gap: 8, opacity: pressed ? 0.7 : 1 }}>
          <View
            style={{
              width: '100%',
              aspectRatio: 1.15,
              borderRadius: radius.md,
              backgroundColor: c.surface,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name={category.icon as IconName} size={30} />
          </View>
          <Txt variant="caption" center numberOfLines={2} style={{ paddingHorizontal: 2, minHeight: 36 }}>
            {category.name}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

export function ServiceCard({ service, mode, onBook }: { service: ServiceDto; mode: BookingMode; onBook: () => void }) {
  const { c } = useTheme();
  const instantBlocked = mode === 'instant' && !service.instantAvailable;
  return (
    <View style={{ paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: c.line, gap: 12 }}>
      <View style={{ gap: 4 }}>
        {service.instantAvailable && (
          <Row gap={4} style={{ marginBottom: 2 }}>
            <Icon name="flash" size={12} color="spark" />
            <Txt variant="micro" color="spark">
              Instant available
            </Txt>
          </Row>
        )}
        <Txt variant="h3">{service.name}</Txt>
        <Row gap={6}>
          <Icon name="time-outline" size={14} color="inkMuted" />
          <Txt variant="caption" color="inkMuted">
            {service.durationMin} min
          </Txt>
          <Txt variant="caption" color="inkFaint">
            •
          </Txt>
          <Txt variant="caption" color="inkMuted">
            {service.pricingModel === 'fixed' ? 'Fixed price' : 'Visit + quote'}
          </Txt>
        </Row>
      </View>
      <Txt variant="caption" color="inkMuted">
        {service.description}
      </Txt>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <PriceTag model={service.pricingModel} basePaise={service.basePricePaise} />
        <Button
          title={instantBlocked ? 'Schedule' : mode === 'instant' ? 'Book now' : 'Book'}
          variant="accent"
          size="md"
          full={false}
          onPress={onBook}
          style={{ minWidth: 104 }}
        />
      </Row>
    </View>
  );
}
