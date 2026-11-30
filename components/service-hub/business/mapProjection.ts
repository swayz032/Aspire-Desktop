/**
 * Screen projection for the Living Geography 3D map (pure maths, no DOM — unit tested).
 *
 * Google's Map3DElement camera is a perspective camera looking at `center` from `range` metres away,
 * `tilt` degrees from straight down, facing compass `heading`. A 35° vertical field of view reproduces
 * Google's on-screen marker positions to within ~1 px horizontally and ~6 px vertically (measured live,
 * 2026-11-30, 1231×867 stage, 53.6 km range, 59.6° tilt). Ground is treated as a plane at the centre's
 * height — exact enough for the city-to-county spreads the canvas frames.
 *
 * This lets the canvas SOLVE a framing (every bubble on screen, clear of panels) before it flies, so a
 * view change is one smooth flight instead of a chain of measure-and-correct hops.
 */
import type { Camera, LatLng } from './mapCamera';
import { MAX_RANGE_M, MIN_RANGE_M, tiltForRange } from './mapCamera';

export const FOV_VERTICAL_DEG = 35;
const M_PER_LAT = 110_540;

export type Viewport = { width: number; height: number };
/** Screen-space box. For anchored items it is relative to the anchor's projected ground point. */
export type Box = { left: number; top: number; right: number; bottom: number };
export type Anchored = { point: LatLng; box: Box };

type Vec = [number, number, number];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rad = (deg: number) => (deg * Math.PI) / 180;
const mPerLng = (lat: number) => 111_320 * Math.cos(rad(lat));

function basis(cam: Camera) {
  const h = rad(cam.heading);
  const t = rad(cam.tilt);
  const forward: Vec = [Math.sin(h) * Math.sin(t), Math.cos(h) * Math.sin(t), -Math.cos(t)];
  const right: Vec = [Math.cos(h), -Math.sin(h), 0];
  const up: Vec = [
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0],
  ];
  const eye: Vec = [-cam.range * forward[0], -cam.range * forward[1], -cam.range * forward[2]];
  return { forward, right, up, eye };
}

const focal = (vp: Viewport) => vp.height / 2 / Math.tan(rad(FOV_VERTICAL_DEG / 2));

/** Where a ground point lands on screen (px from the stage's top-left), or null if behind the camera. */
export function projectToScreen(cam: Camera, p: LatLng, vp: Viewport): { x: number; y: number } | null {
  const { forward, right, up, eye } = basis(cam);
  const world: Vec = [(p.lng - cam.center.lng) * mPerLng(cam.center.lat), (p.lat - cam.center.lat) * M_PER_LAT, 0];
  const d: Vec = [world[0] - eye[0], world[1] - eye[1], world[2] - eye[2]];
  const depth = dot(d, forward);
  if (depth <= 1) return null;
  const k = focal(vp);
  return { x: vp.width / 2 + (dot(d, right) / depth) * k, y: vp.height / 2 - (dot(d, up) / depth) * k };
}

/** The ground point under a screen pixel, or null when that pixel shows sky. */
export function groundAt(cam: Camera, x: number, y: number, vp: Viewport): LatLng | null {
  const { forward, right, up, eye } = basis(cam);
  const k = focal(vp);
  const sx = (x - vp.width / 2) / k;
  const sy = -(y - vp.height / 2) / k;
  const dir: Vec = [forward[0] + sx * right[0] + sy * up[0], forward[1] + sx * right[1] + sy * up[1], forward[2] + sx * right[2] + sy * up[2]];
  if (dir[2] >= -1e-6) return null;
  const s = -eye[2] / dir[2];
  const e = eye[0] + s * dir[0];
  const n = eye[1] + s * dir[1];
  return { lat: cam.center.lat + n / M_PER_LAT, lng: cam.center.lng + e / mPerLng(cam.center.lat) };
}

/** Screen boxes of anchored items under a camera (null entries are behind the camera). */
export function projectBoxes(cam: Camera, items: Anchored[], vp: Viewport): Array<Box | null> {
  return items.map(({ point, box }) => {
    const s = projectToScreen(cam, point, vp);
    return s ? { left: s.x + box.left, top: s.y + box.top, right: s.x + box.right, bottom: s.y + box.bottom } : null;
  });
}

const union = (boxes: Box[]): Box => ({
  left: Math.min(...boxes.map((b) => b.left)), top: Math.min(...boxes.map((b) => b.top)),
  right: Math.max(...boxes.map((b) => b.right)), bottom: Math.max(...boxes.map((b) => b.bottom)),
});

/** True when every box sits inside `area` (with `slack` px tolerance). */
export function fitsArea(boxes: Array<Box | null>, area: Box, slack = 0): boolean {
  return boxes.every((b) => !!b && b.left >= area.left - slack && b.right <= area.right + slack && b.top >= area.top - slack && b.bottom <= area.bottom + slack);
}

/**
 * Solve the camera (centre + range; heading kept, tilt eased with range) that frames every anchored
 * box inside `area`, centred, filling `fill` of the tighter dimension. Converges in a few iterations;
 * bounded at 40. Pure: no flight happens here.
 */
export function fitCamera(start: Camera, items: Anchored[], area: Box, vp: Viewport, fill = 0.9): Camera {
  if (items.length === 0) return start;
  let cam: Camera = { ...start, center: { ...start.center }, tilt: tiltForRange(start.range) };
  const areaW = area.right - area.left;
  const areaH = area.bottom - area.top;
  for (let i = 0; i < 40; i += 1) {
    const boxes = projectBoxes(cam, items, vp);
    if (boxes.some((b) => b === null)) {
      const range = Math.min(MAX_RANGE_M, cam.range * 1.5);
      cam = { ...cam, range, tilt: tiltForRange(range) };
      continue;
    }
    const placed = boxes as Box[];
    const anchorsX = placed.map((b, j) => b.left - items[j].box.left);
    const anchorsY = placed.map((b, j) => b.bottom - items[j].box.bottom);
    const spreadX = Math.max(...anchorsX) - Math.min(...anchorsX);
    const spreadY = Math.max(...anchorsY) - Math.min(...anchorsY);
    const all = union(placed);
    // Card sizes do not scale with range; only the spread between anchors does.
    const roomX = Math.max(areaW * fill - ((all.right - all.left) - spreadX), areaW * 0.15);
    const roomY = Math.max(areaH * fill - ((all.bottom - all.top) - spreadY), areaH * 0.15);
    const need = Math.max(spreadX / roomX, spreadY / roomY, 1e-3);
    const scale = Math.min(4, Math.max(0.25, need)) ** 0.8; // damped for a stable perspective solve
    const range = Math.min(MAX_RANGE_M, Math.max(MIN_RANGE_M, cam.range * scale));
    // Pan so the union's centre lands on the area's centre (exact for planar ground).
    const from = groundAt(cam, (all.left + all.right) / 2, (all.top + all.bottom) / 2, vp);
    const to = groundAt(cam, (area.left + area.right) / 2, (area.top + area.bottom) / 2, vp);
    const dx = (area.left + area.right) / 2 - (all.left + all.right) / 2;
    const dy = (area.top + area.bottom) / 2 - (all.top + all.bottom) / 2;
    const center = from && to
      ? { ...cam.center, lat: cam.center.lat + (from.lat - to.lat), lng: cam.center.lng + (from.lng - to.lng) }
      : cam.center;
    const settled = Math.abs(dx) < 1.5 && Math.abs(dy) < 1.5 && Math.abs(range - cam.range) / cam.range < 0.005;
    cam = { ...cam, center, range, tilt: tiltForRange(range) };
    if (settled) break;
  }
  return cam;
}

/**
 * Lift plan for close-together cards: the lowest card on screen stays; a card that would overlap one
 * already placed is lifted (longer stem) until clear. Returns the lift in px per input box (max 180).
 */
export function planLifts(boxes: Box[], gap = 8, maxLift = 180): number[] {
  const order = boxes.map((b, i) => ({ b, i })).sort((a, z) => z.b.bottom - a.b.bottom);
  const lifts = new Array<number>(boxes.length).fill(0);
  const placed: Box[] = [];
  for (const { b, i } of order) {
    let lift = 0;
    for (let guard = 0; guard < 6; guard += 1) {
      const hit = placed.find((p) => b.left < p.right + gap && p.left < b.right + gap && b.top - lift < p.bottom + gap && p.top < b.bottom - lift + gap);
      if (!hit) break;
      lift += (b.bottom - lift) - hit.top + gap + 4;
    }
    lifts[i] = Math.min(lift, maxLift);
    placed.push({ ...b, top: b.top - lifts[i], bottom: b.bottom - lifts[i] });
  }
  return lifts;
}
