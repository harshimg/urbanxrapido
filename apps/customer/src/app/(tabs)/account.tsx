import { useState } from 'react';
import { View } from 'react-native';
import { AppearancePicker, Button, Card, Divider, Icon, Row, Screen, Txt, API_URL, useAuth } from '@uxr/mobile-ui';
import { LocationSheet } from '@/components/LocationSheet';
import { useLocation } from '@/lib/location';

export default function Account() {
  const { user, signOut } = useAuth();
  const { place } = useLocation();
  const [sheet, setSheet] = useState(false);
  return (
    <Screen scroll>
      <Txt variant="h1" style={{ paddingTop: 8, paddingBottom: 16 }}>
        Account
      </Txt>
      <Card style={{ gap: 4 }}>
        <Txt variant="h2">{user?.name ?? 'Customer'}</Txt>
        <Txt color="inkMuted">{user?.phone}</Txt>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row gap={10} style={{ flex: 1 }}>
            <Icon name="location-outline" />
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">Service location</Txt>
              <Txt variant="caption" color="inkMuted" numberOfLines={1}>
                {place ? `${place.area}${place.source === 'demo' ? ' (demo)' : ''}` : 'Not set'}
              </Txt>
            </View>
          </Row>
          <Button title="Change" variant="ghost" size="sm" full={false} onPress={() => setSheet(true)} />
        </Row>
        <Divider />
        <Row gap={10}>
          <Icon name="shield-checkmark-outline" />
          <Txt variant="caption" color="inkMuted" style={{ flex: 1 }}>
            Pros never see your phone number. They see your first name, and your address only after accepting.
          </Txt>
        </Row>
      </Card>

      <Txt variant="h3" style={{ marginTop: 24, marginBottom: 8 }}>
        Appearance
      </Txt>
      <AppearancePicker />

      <Button title="Sign out" variant="outline" style={{ marginTop: 24 }} onPress={signOut} />
      <Txt variant="micro" color="inkFaint" center style={{ marginTop: 24 }}>
        Server: {API_URL}
      </Txt>
      <LocationSheet visible={sheet} onClose={() => setSheet(false)} />
    </Screen>
  );
}
