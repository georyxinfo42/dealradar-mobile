import type { GeoPoint } from '../data/destinationGeo';

/**
 * Small, dependency-free projection for the destination picker map.
 * Equirectangular with a 35° standard parallel: undistorted enough around the
 * Mediterranean, trivially invertible, and it keeps every coordinate in plain
 * screen pixels so hit testing needs no SVG viewBox maths.
 */

const STANDARD_PARALLEL_COS = Math.cos((35 * Math.PI) / 180);

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface MapFrame {
  width: number;
  height: number;
  /** Pixels per projected degree. */
  scale: number;
  /** Projected centre of the view. */
  centerX: number;
  centerY: number;
}

const projectX = (lon: number) => lon * STANDARD_PARALLEL_COS;
const projectY = (lat: number) => -lat;

export interface FitOptions {
  /** Empty space kept around the outermost points, in pixels. */
  paddingPx?: number;
  /** Smallest span shown, in degrees, so a single-airport region is not zoomed in absurdly. */
  minSpanDeg?: number;
}

/** A view that fits every point into a `width`×`height` box. */
export function fitFrame(points: readonly GeoPoint[], width: number, height: number, options: FitOptions = {}): MapFrame {
  const { paddingPx = 28, minSpanDeg = 14 } = options;
  if (points.length === 0 || width <= 0 || height <= 0) {
    return { width: Math.max(0, width), height: Math.max(0, height), scale: 1, centerX: 0, centerY: 0 };
  }

  const xs = points.map((p) => projectX(p.lon));
  const ys = points.map((p) => projectY(p.lat));
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const spanX = Math.max(maxX - minX, projectX(minSpanDeg));
  const spanY = Math.max(maxY - minY, minSpanDeg / 2);
  const innerW = Math.max(1, width - paddingPx * 2);
  const innerH = Math.max(1, height - paddingPx * 2);

  return {
    width,
    height,
    scale: Math.min(innerW / spanX, innerH / spanY),
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

export function project(frame: MapFrame, point: GeoPoint): ScreenPoint {
  return {
    x: (projectX(point.lon) - frame.centerX) * frame.scale + frame.width / 2,
    y: (projectY(point.lat) - frame.centerY) * frame.scale + frame.height / 2,
  };
}

/** Longitudes and latitudes (multiples of `stepDeg`) whose grid lines cross the view. */
export function graticule(frame: MapFrame, stepDeg = 10): { lons: number[]; lats: number[] } {
  if (frame.scale <= 0) return { lons: [], lats: [] };
  const halfW = frame.width / 2 / frame.scale;
  const halfH = frame.height / 2 / frame.scale;
  const lonMin = (frame.centerX - halfW) / STANDARD_PARALLEL_COS;
  const lonMax = (frame.centerX + halfW) / STANDARD_PARALLEL_COS;
  const latMin = -(frame.centerY + halfH);
  const latMax = -(frame.centerY - halfH);

  const steps = (from: number, to: number) => {
    const out: number[] = [];
    for (let v = Math.ceil(from / stepDeg) * stepDeg; v <= to; v += stepDeg) out.push(v);
    return out;
  };
  return { lons: steps(lonMin, lonMax), lats: steps(latMin, latMax) };
}

/** SVG path for a gently curved flight arc between two screen points. */
export function arcPath(from: ScreenPoint, to: ScreenPoint, bend = 0.2): string {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // Control point offset perpendicular to the chord, (dy, -dx) scaled so it always
  // bows "up" on screen (screen y grows downwards).
  const k = dx >= 0 ? bend : -bend;
  const cx = mx + k * dy;
  const cy = my - k * dx;
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M${r(from.x)} ${r(from.y)} Q${r(cx)} ${r(cy)} ${r(to.x)} ${r(to.y)}`;
}

/** Index of the point closest to `tap`, or -1 when none is within `maxDistancePx`. */
export function nearestPoint(points: readonly ScreenPoint[], tap: ScreenPoint, maxDistancePx: number): number {
  let best = -1;
  let bestDistance = maxDistancePx * maxDistancePx;
  points.forEach((p, index) => {
    const d = (p.x - tap.x) ** 2 + (p.y - tap.y) ** 2;
    if (d <= bestDistance) {
      best = index;
      bestDistance = d;
    }
  });
  return best;
}
