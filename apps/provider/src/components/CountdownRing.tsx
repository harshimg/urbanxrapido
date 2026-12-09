import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Txt, useTheme } from '@uxr/mobile-ui';

/** Spark ring that empties as the offer's time runs out (DESIGN.md: OfferCard countdown). */
export function CountdownRing({ expiresAt, totalMs, size = 64 }: { expiresAt: string; totalMs: number; size?: number }) {
  const { c } = useTheme();
  const end = Date.parse(expiresAt);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, []);

  const left = Math.max(0, end - now);
  const frac = totalMs > 0 ? Math.min(1, left / totalMs) : 0;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const urgent = left < 8000;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`${Math.ceil(left / 1000)} seconds left`}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.line} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={urgent ? c.danger : c.spark}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={circ * (1 - frac)}
        />
      </Svg>
      <Txt variant="h2" tabular color={urgent ? 'danger' : 'ink'}>
        {Math.ceil(left / 1000)}
      </Txt>
    </View>
  );
}
