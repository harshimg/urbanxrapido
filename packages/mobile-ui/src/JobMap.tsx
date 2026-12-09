import { useEffect, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useTheme } from './theme';
import { Icon } from './primitives';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface JobMapProps {
  /** The customer's place (house pin). */
  home?: LatLng | null;
  /** The pro's live position (person pin, spark). */
  pro?: LatLng | null;
  homeLabel?: string;
  proLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** Map with the customer's place and/or the pro's live position; fits both when both are known. */
export function JobMap({ home, pro, homeLabel = 'Your place', proLabel = 'Your pro', style }: JobMapProps) {
  const ref = useRef<MapView>(null);
  const { c } = useTheme();
  const center = home ?? pro ?? { lat: 12.9352, lng: 77.6245 };

  useEffect(() => {
    if (home && pro) {
      ref.current?.fitToCoordinates(
        [home, pro].map((p) => ({ latitude: p.lat, longitude: p.lng })),
        { edgePadding: { top: 80, right: 80, bottom: 80, left: 80 }, animated: true },
      );
    } else {
      const p = home ?? pro;
      if (p) ref.current?.animateCamera({ center: { latitude: p.lat, longitude: p.lng } });
    }
  }, [home, pro]);

  return (
    <MapView
      ref={ref}
      style={[{ flex: 1 }, style]}
      initialRegion={{ latitude: center.lat, longitude: center.lng, latitudeDelta: 0.03, longitudeDelta: 0.03 }}
      showsPointsOfInterests={false}
      toolbarEnabled={false}
    >
      {home && (
        <Marker coordinate={{ latitude: home.lat, longitude: home.lng }} title={homeLabel}>
          <View style={{ backgroundColor: c.ink, borderRadius: 16, padding: 6 }}>
            <Icon name="home" size={16} color="onInk" />
          </View>
        </Marker>
      )}
      {pro && (
        <Marker coordinate={{ latitude: pro.lat, longitude: pro.lng }} title={proLabel}>
          <View style={{ backgroundColor: c.spark, borderRadius: 16, padding: 6 }}>
            <Icon name="person" size={16} color="onSpark" />
          </View>
        </Marker>
      )}
    </MapView>
  );
}
