import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Divider, ErrorBanner, Icon, Input, Row, Sheet, Txt, api, errorMessage, rupees } from '@uxr/mobile-ui';

interface Line {
  label: string;
  rupees: string;
}

/** Itemised quote the pro builds on site; the customer approves or declines it in their app. */
export function QuoteSheet({ jobId, visible, onClose, onSent }: { jobId: string; visible: boolean; onClose: () => void; onSent: () => void }) {
  const [lines, setLines] = useState<Line[]>([{ label: '', rupees: '' }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = lines.map((l) => ({ label: l.label.trim(), amountPaise: Math.round(Number(l.rupees) * 100) }));
  const valid = parsed.length > 0 && parsed.every((l) => l.label.length >= 2 && Number.isFinite(l.amountPaise) && l.amountPaise >= 100);
  const total = parsed.reduce((s, l) => s + (Number.isFinite(l.amountPaise) ? l.amountPaise : 0), 0);

  const update = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await api(`/provider/jobs/${jobId}/quote`, { body: { items: parsed } });
      onClose();
      onSent();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title="Send a quote">
      <View style={{ gap: 12 }}>
        <Txt variant="caption" color="inkMuted">
          List parts and labour. The customer sees each line and approves before you start the repair.
        </Txt>
        {lines.map((l, i) => (
          <Row key={i} gap={8} style={{ alignItems: 'flex-end' }}>
            <View style={{ flex: 2 }}>
              <Input label={i === 0 ? 'Item' : undefined} value={l.label} onChangeText={(t) => update(i, { label: t })} placeholder={i === 0 ? 'Part, e.g. new tap' : 'Labour'} />
            </View>
            <View style={{ flex: 1 }}>
              <Input
                label={i === 0 ? 'Amount' : undefined}
                prefix="₹"
                value={l.rupees}
                onChangeText={(t) => update(i, { rupees: t.replace(/[^\d.]/g, '') })}
                keyboardType="decimal-pad"
                placeholder="450"
              />
            </View>
            {lines.length > 1 && (
              <Pressable onPress={() => setLines((ls) => ls.filter((_, j) => j !== i))} accessibilityLabel="Remove item" style={{ height: 52, justifyContent: 'center' }}>
                <Icon name="close-circle" color="inkFaint" />
              </Pressable>
            )}
          </Row>
        ))}
        {lines.length < 10 && (
          <Button title="Add item" icon="add" variant="ghost" size="sm" full={false} onPress={() => setLines((ls) => [...ls, { label: '', rupees: '' }])} />
        )}
        <Divider space={4} />
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="bodyStrong">Quote total</Txt>
          <Txt variant="h2" tabular>
            {rupees(total)}
          </Txt>
        </Row>
        <ErrorBanner message={error} />
        <Button title="Send to customer" onPress={send} loading={busy} disabled={!valid} />
      </View>
    </Sheet>
  );
}
