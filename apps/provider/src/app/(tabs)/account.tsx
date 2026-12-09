import { Switch, View } from 'react-native';
import { API_URL, AppearancePicker, Button, Card, Chip, Divider, Icon, Row, Screen, Txt, useAuth, useTheme } from '@uxr/mobile-ui';
import { useProviderLocation } from '@/lib/location';
import { useProfile } from '@/lib/profile';

export default function Account() {
  const { c } = useTheme();
  const { signOut } = useAuth();
  const { me } = useProfile();
  const { demo, setDemo } = useProviderLocation();
  const subActive = me?.subscriptionUntil && Date.parse(me.subscriptionUntil) > Date.now();

  return (
    <Screen scroll>
      <Txt variant="h1" style={{ paddingTop: 8, paddingBottom: 16 }}>
        Account
      </Txt>

      <Card style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="h2">{me?.name ?? 'Pro'}</Txt>
          <Chip label="Verified" tone="success" icon="shield-checkmark" />
        </Row>
        <Txt color="inkMuted">{me?.phone}</Txt>
        <Row gap={4}>
          <Icon name="star" size={16} color="warning" />
          <Txt variant="caption" color="inkMuted">
            {me?.rating ? `${me.rating} from ${me.ratingCount} rating${me.ratingCount === 1 ? '' : 's'}` : 'No ratings yet'}
          </Txt>
        </Row>
      </Card>

      <Txt variant="h2" style={{ marginTop: 24, marginBottom: 8 }}>
        Your services
      </Txt>
      <Row gap={8} style={{ flexWrap: 'wrap' }}>
        {me?.skills.map((s) => <Chip key={s.id} label={s.name} />)}
      </Row>

      <Card style={{ marginTop: 24, gap: 12 }}>
        <Row gap={10}>
          <Icon name="card-outline" />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">Zero-commission plan</Txt>
            <Txt variant="caption" color="inkMuted">
              You keep 100% of every job. {subActive ? `Active until ${new Date(me!.subscriptionUntil!).toLocaleDateString('en-IN')}.` : 'Free during the pilot.'}
            </Txt>
          </View>
        </Row>
        <Divider space={0} />
        <Row gap={10}>
          <Icon name="location-outline" />
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">Demo location</Txt>
            <Txt variant="caption" color="inkMuted">
              Pretend you're in Koramangala, Bengaluru, where demo customers book. For testing only.
            </Txt>
          </View>
          <Switch value={demo} onValueChange={setDemo} trackColor={{ true: c.spark, false: c.line }} thumbColor="#FFFFFF" />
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
    </Screen>
  );
}
