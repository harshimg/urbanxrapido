import { View } from 'react-native';
import { useTheme } from './theme';
import { Icon, Txt } from './primitives';
import type { JobMapProps, LatLng } from './JobMap';

// react-native-maps has no web build. In the browser preview we draw a simple schematic map:
// the first known point in the middle, the other placed relative to it.
export function JobMap({ home, pro, style }: JobMapProps) {
  const { c } = useTheme();
  const origin = home ?? pro;
  const span =
    home && pro ? Math.max(Math.abs(pro.lat - home.lat), Math.abs(pro.lng - home.lng), 0.002) * 2.6 : 1;
  const pos = (p: LatLng) => ({
    left: `${origin ? 50 + ((p.lng - origin.lng) / span) * 100 : 50}%` as const,
    top: `${origin ? 50 - ((p.lat - origin.lat) / span) * 100 : 50}%` as const,
  });
  return (
    <View style={[{ flex: 1, backgroundColor: c.surface, overflow: 'hidden' }, style]}>
      {Array.from({ length: 12 }, (_, i) => (
        <View key={`h${i}`} style={{ position: 'absolute', left: 0, right: 0, top: `${(i + 1) * 8}%`, height: 1, backgroundColor: c.line }} />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <View key={`v${i}`} style={{ position: 'absolute', top: 0, bottom: 0, left: `${(i + 1) * 8}%`, width: 1, backgroundColor: c.line }} />
      ))}
      {home && <Pin at={pos(home)} bg={c.ink} icon="home" fg="onInk" />}
      {pro && <Pin at={pos(pro)} bg={c.spark} icon="person" fg="onSpark" />}
      <View style={{ position: 'absolute', right: 8, bottom: 8 }}>
        <Txt variant="micro" color="inkFaint">
          Map preview (web)
        </Txt>
      </View>
    </View>
  );
}

function Pin({ at, bg, icon, fg }: { at: { left: `${number}%`; top: `${number}%` }; bg: string; icon: 'home' | 'person'; fg: 'onInk' | 'onSpark' }) {
  return (
    <View style={{ position: 'absolute', ...at, transform: [{ translateX: -14 }, { translateY: -14 }], backgroundColor: bg, borderRadius: 16, padding: 6 }}>
      <Icon name={icon} size={16} color={fg} />
    </View>
  );
}
