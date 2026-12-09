import { Pressable, View } from 'react-native';
import { Icon, Sheet, Txt, useTheme, ErrorBanner, type IconName } from '@uxr/mobile-ui';
import { useLocation } from '@/lib/location';

export function LocationSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { locateMe, chooseDemo, locating, error } = useLocation();
  return (
    <Sheet visible={visible} onClose={onClose} title="Where do you need the service?">
      <View style={{ gap: 8 }}>
        <Option
          icon="locate"
          title={locating ? 'Finding you…' : 'Use my current location'}
          body="Uses GPS. Pros are matched around this point."
          onPress={async () => {
            await locateMe();
            onClose();
          }}
        />
        <Option
          icon="business-outline"
          title="Koramangala, Bengaluru (demo)"
          body="Where the demo pros are. Use this to test from anywhere."
          onPress={() => {
            chooseDemo();
            onClose();
          }}
        />
        <ErrorBanner message={error} />
      </View>
    </Sheet>
  );
}

function Option({ icon, title, body, onPress }: { icon: IconName; title: string; body: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 12, backgroundColor: pressed ? c.surface : 'transparent' })}
    >
      <Icon name={icon} size={22} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="bodyStrong">{title}</Txt>
        <Txt variant="caption" color="inkMuted">
          {body}
        </Txt>
      </View>
    </Pressable>
  );
}
