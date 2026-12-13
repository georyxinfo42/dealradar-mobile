import { memo, useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import type { AirportCode, Region } from '../types/deals';
import { ORIGIN_COORDS, type DestinationCountry } from '../lib/data/destinationGeo';
import { arcPath, fitFrame, graticule, nearestPoint, project, type MapFrame, type ScreenPoint } from '../lib/map/mapProjection';
import { colors, radius, spacing } from '../lib/theme';

/** Wide enough to show the Mediterranean without dwarfing the country list below. */
const ASPECT_RATIO = 1.55;
/** Taps snap to the nearest pin within this distance (generous: pins are small and clustered). */
const HIT_RADIUS_PX = 30;
const LABEL_WIDTH = 150;
const RADAR_RINGS = [0.22, 0.45, 0.7];

interface DestinationMapProps {
  countries: readonly DestinationCountry[];
  /** Region to zoom to; `anywhere` shows everything. */
  focus: Region;
  selected: ReadonlySet<string>;
  origin: AirportCode;
  onToggle: (country: string) => void;
}

interface PlacedHub {
  country: DestinationCountry;
  point: ScreenPoint;
  inFocus: boolean;
}

function DestinationMapBase({ countries, focus, selected, origin, onToggle }: DestinationMapProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [fade] = useState(() => new Animated.Value(1));

  // A quick fade sells the zoom when the region changes.
  useEffect(() => {
    fade.setValue(0.25);
    Animated.timing(fade, { toValue: 1, duration: 240, useNativeDriver: true }).start();
  }, [focus, fade]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };

  const frame = useMemo<MapFrame | null>(() => {
    if (size.width === 0) return null;
    const inFocus = countries.filter((c) => focus === 'anywhere' || c.region === focus);
    const points = inFocus.flatMap((c) => c.hubs);
    // The home airport anchors the wide and European views.
    if (focus === 'anywhere' || focus === 'europe') points.push({ iata: origin, city: origin, ...ORIGIN_COORDS[origin] });
    return fitFrame(points, size.width, size.height, { paddingPx: 30 });
  }, [countries, focus, origin, size.width, size.height]);

  const placed = useMemo<PlacedHub[]>(() => {
    if (!frame) return [];
    return countries.flatMap((country) =>
      country.hubs.map((hub) => ({
        country,
        point: project(frame, hub),
        inFocus: focus === 'anywhere' || country.region === focus,
      })),
    );
  }, [countries, focus, frame]);

  const originPoint = frame ? project(frame, ORIGIN_COORDS[origin]) : null;
  const grid = frame ? graticule(frame, focus === 'anywhere' ? 20 : 10) : { lons: [], lats: [] };

  const handlePress = (event: GestureResponderEvent) => {
    const tappable = placed.filter((hub) => hub.inFocus);
    const index = nearestPoint(
      tappable.map((hub) => hub.point),
      { x: event.nativeEvent.locationX, y: event.nativeEvent.locationY },
      HIT_RADIUS_PX,
    );
    if (index >= 0) onToggle(tappable[index].country.name);
  };

  // One label per selected country, above its first airport. The zoomed-out view is
  // too dense for more than a few, so the pins and arcs speak for themselves there.
  const showLabels = frame !== null && (focus !== 'anywhere' || selected.size <= 3);
  const labels = frame && showLabels
    ? countries
        .filter((c) => selected.has(c.name))
        .map((country) => {
          const anchor = project(frame, country.hubs[0]);
          return { country, anchor };
        })
        .filter(({ anchor }) => anchor.x >= 0 && anchor.x <= frame.width && anchor.y >= 0 && anchor.y <= frame.height)
    : [];

  return (
    <Pressable
      onPress={handlePress}
      onLayout={onLayout}
      style={styles.root}
      // Pixel taps make no sense to a screen reader; the country list below is the accessible path.
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {frame ? (
        <Animated.View style={[StyleSheet.absoluteFill, styles.passThrough, { opacity: fade }]}>
          <Svg width={frame.width} height={frame.height} style={styles.passThrough}>
            <Rect x={0} y={0} width={frame.width} height={frame.height} fill={colors.mapBackground} />

            {/* Graticule */}
            <G>
              {grid.lons.map((lon) => {
                const x = project(frame, { lon, lat: 0 }).x;
                return <Line key={`lon${lon}`} x1={x} y1={0} x2={x} y2={frame.height} stroke={colors.mapGrid} strokeWidth={1} />;
              })}
              {grid.lats.map((lat) => {
                const y = project(frame, { lon: 0, lat }).y;
                return <Line key={`lat${lat}`} x1={0} y1={y} x2={frame.width} y2={y} stroke={colors.mapGrid} strokeWidth={1} />;
              })}
            </G>

            {/* Radar rings around the home airport */}
            {originPoint
              ? RADAR_RINGS.map((share) => (
                  <Circle
                    key={share}
                    cx={originPoint.x}
                    cy={originPoint.y}
                    r={Math.max(frame.width, frame.height) * share}
                    stroke={colors.mapRing}
                    strokeWidth={1}
                    fill="none"
                  />
                ))
              : null}

            {/* Flight arcs to selected destinations */}
            {originPoint
              ? placed
                  .filter((hub) => selected.has(hub.country.name))
                  .map((hub) => (
                    <Path
                      key={`arc-${hub.country.name}-${hub.point.x}-${hub.point.y}`}
                      d={arcPath(originPoint, hub.point)}
                      stroke={colors.accent}
                      strokeOpacity={0.75}
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      fill="none"
                    />
                  ))
              : null}

            {/* Destination pins */}
            {placed.map((hub, index) => {
              const isSelected = selected.has(hub.country.name);
              if (isSelected) {
                return (
                  <G key={index}>
                    <Circle cx={hub.point.x} cy={hub.point.y} r={11} fill={colors.accent} fillOpacity={0.22} />
                    <Circle cx={hub.point.x} cy={hub.point.y} r={5.5} fill={colors.accent} stroke={colors.mapLabel} strokeWidth={1.5} />
                  </G>
                );
              }
              return (
                <G key={index}>
                  <Circle cx={hub.point.x} cy={hub.point.y} r={7} fill={colors.mapPin} fillOpacity={hub.inFocus ? 0.18 : 0.06} />
                  <Circle cx={hub.point.x} cy={hub.point.y} r={3.5} fill={hub.inFocus ? colors.mapPin : colors.mapPinMuted} />
                </G>
              );
            })}

            {/* Home airport */}
            {originPoint ? (
              <Path
                d={`M${originPoint.x} ${originPoint.y - 6.5}L${originPoint.x + 6.5} ${originPoint.y}L${originPoint.x} ${originPoint.y + 6.5}L${originPoint.x - 6.5} ${originPoint.y}Z`}
                fill={colors.mapLabel}
              />
            ) : null}
          </Svg>

          {/* Text overlays as native views: crisp fonts and colour emoji on both platforms. */}
          {originPoint && originPoint.x > 0 && originPoint.x < frame.width && originPoint.y > 0 && originPoint.y < frame.height ? (
            <View style={[styles.originTag, { left: originPoint.x + 9, top: originPoint.y - 9 }]}>
              <Text style={styles.originText}>{origin}</Text>
            </View>
          ) : null}
          {labels.map(({ country, anchor }) => (
            <View
              key={country.name}
              style={[
                styles.labelWrap,
                {
                  left: Math.min(Math.max(anchor.x - LABEL_WIDTH / 2, 4), frame.width - LABEL_WIDTH - 4),
                  top: Math.max(anchor.y - 34, 4),
                },
              ]}
            >
              <View style={styles.label}>
                <Text style={styles.labelText} numberOfLines={1}>
                  {country.flag} {country.name}
                </Text>
              </View>
            </View>
          ))}
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

export const DestinationMap = memo(DestinationMapBase);

const styles = StyleSheet.create({
  root: {
    width: '100%',
    aspectRatio: ASPECT_RATIO,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.mapBackground,
  },
  // Overlays must never take the tap: the Pressable resolves it to the nearest pin.
  passThrough: {
    pointerEvents: 'none',
  },
  originTag: {
    position: 'absolute',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    backgroundColor: 'rgba(244, 245, 247, 0.12)',
  },
  originText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: colors.mapLabel,
  },
  labelWrap: {
    position: 'absolute',
    width: LABEL_WIDTH,
    alignItems: 'center',
  },
  label: {
    maxWidth: LABEL_WIDTH,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  labelText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.onPrimary,
  },
});
