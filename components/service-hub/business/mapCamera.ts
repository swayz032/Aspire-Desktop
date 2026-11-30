/**
 * Camera framing for the Living Geography map (pure maths, no DOM — unit tested).
 *
 * Contractors' jobs can sit in one city or across nearby cities and counties, so framing scales from
 * a single site (~2.5 km) to a regional spread (~400 km). The camera turns so the jobs' long axis runs
 * across the wide stage, and the tilt flattens as the spread grows: oblique and photographic for one
 * city, higher for multi-county views so the frame is ground, not horizon.
 */
export type LatLng = { lat: number; lng: number };
export type Camera = { center: LatLng & { altitude: number }; range: number; tilt: number; heading: number };

export const MIN_RANGE_M = 2_500;
export const MAX_RANGE_M = 400_000;
const CITY_RANGE_M = 30_000;
const REGION_RANGE_M = 200_000;
const CITY_TILT = 66;
const REGION_TILT = 45;

/** 66° up to a city-sized view, easing (log scale) to 45° for regional, multi-county views. */
export function tiltForRange(range: number): number {
  if (range <= CITY_RANGE_M) return CITY_TILT;
  if (range >= REGION_RANGE_M) return REGION_TILT;
  const t = Math.log(range / CITY_RANGE_M) / Math.log(REGION_RANGE_M / CITY_RANGE_M);
  return CITY_TILT + (REGION_TILT - CITY_TILT) * t;
}

const clampRange = (r: number) => Math.min(MAX_RANGE_M, Math.max(MIN_RANGE_M, r));

/** Same camera, pulled back by `factor`, with the tilt re-eased for the new range. */
export function widen(camera: Camera, factor: number): Camera {
  const range = clampRange(camera.range * factor);
  return { ...camera, range, tilt: tiltForRange(range) };
}

export function overviewCamera(points: LatLng[]): Camera {
  if (points.length === 0) throw new Error('overviewCamera needs at least one point');
  const lat0 = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const lng0 = points.reduce((s, p) => s + p.lng, 0) / points.length;
  const mPerLat = 110_540;
  const mPerLng = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  const xy = points.map((p) => ({ x: (p.lng - lng0) * mPerLng, y: (p.lat - lat0) * mPerLat }));
  const sxx = xy.reduce((s, p) => s + p.x * p.x, 0);
  const syy = xy.reduce((s, p) => s + p.y * p.y, 0);
  const sxy = xy.reduce((s, p) => s + p.x * p.y, 0);
  const theta = 0.5 * Math.atan2(2 * sxy, sxx - syy); // long axis, radians from east
  // Heading that lays the long axis across the screen; keep the more north-up of the two options.
  let heading = (((-(theta * 180) / Math.PI) % 360) + 360) % 360;
  if (heading > 90 && heading < 270) heading = (heading + 180) % 360;
  const ux = Math.cos(theta);
  const uy = Math.sin(theta);
  const along = xy.map((p) => p.x * ux + p.y * uy);
  const across = xy.map((p) => -p.x * uy + p.y * ux);
  const length = Math.max(...along) - Math.min(...along);
  const depth = Math.max(...across) - Math.min(...across);
  const midA = (Math.max(...along) + Math.min(...along)) / 2;
  const midC = (Math.max(...across) + Math.min(...across)) / 2;
  const cx = midA * ux - midC * uy;
  const cy = midA * uy + midC * ux;
  const range = clampRange(Math.max(length * 1.3, depth * 1.9));
  return {
    center: { lat: lat0 + cy / mPerLat, lng: lng0 + cx / mPerLng, altitude: 0 },
    range,
    tilt: tiltForRange(range),
    heading,
  };
}
