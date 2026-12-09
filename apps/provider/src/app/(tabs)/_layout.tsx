import { Tabs } from 'expo-router';
import { fontFamily } from '@uxr/shared/theme';
import { Icon, useTheme, type IconName } from '@uxr/mobile-ui';

const tab = (name: IconName, focusedName: IconName) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Icon name={focused ? focusedName : name} size={22} color={focused ? 'ink' : 'inkFaint'} />;
  };

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.ink,
        tabBarInactiveTintColor: c.inkFaint,
        tabBarStyle: { backgroundColor: c.paper, borderTopColor: c.line },
        tabBarLabelStyle: { fontFamily: fontFamily.semibold, fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tab('speedometer-outline', 'speedometer') }} />
      <Tabs.Screen name="jobs" options={{ title: 'Jobs', tabBarIcon: tab('briefcase-outline', 'briefcase') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: tab('person-outline', 'person') }} />
    </Tabs>
  );
}
