/**
 * Cable routing. The document is the world: anchors arrive in CSS pixels measured
 * from the top of the page, and leave as world units where 100 px = 1 unit and
 * y points up. Every cable has two poses, A (tangled, unplugged) and B (combed,
 * plugged); the vertex shader blends between them.
 */
import { MathUtils, Vector3 } from 'three';

export const PX = 0.01;
/** Widest page that uses the narrow layout. Matches `media.lg`, where the columns collapse. */
export const COMPACT_MAX = 1024;

/** Rings per region: hero tangle, spine through the timeline, then projects to the end. */
export const HERO_RINGS = 420;
const SPINE_RINGS = 180;
const TAIL_RINGS = 600;
export const RINGS = HERO_RINGS + SPINE_RINGS + TAIL_RINGS;
/** Rings before this use the comb blend, rings after it the plug blend. Both poses agree here. */
export const SPLIT_RING = HERO_RINGS + SPINE_RINGS / 2;

/** Smoothing passes over the knot: real cable cannot fold back on itself. */
const RELAX_PASSES = 8;
/** One per cable, picked by measuring 400: the most tangled shape that never bends tighter than 3x its radius. */
const TANGLE_SEEDS = [286, 144, 340, 231, 396, 142, 377, 209, 159, 105, 229, 298, 380, 270, 361, 113, 285, 84, 210, 266, 29, 308];
const TWIST_PX = 1500;
/** Pixels of extra ring budget per radian of bend. */
const BEND_WEIGHT = 160;

export interface Anchors {
  width: number;
  viewport: number;
  docHeight: number;
  /** y where the comb is finished and the loom runs straight. */
  spineTop: number;
  spineX: number;
  ties: number[];
  railX: number;
  workTop: number;
  workEnd: number;
  ports: { id: number; x: number; y: number }[];
  /** Empty bands between the quieter sections, where the last line crosses the page. */
  gaps: number[];
  socket: { x: number; y: number } | null;
}

export interface Cable {
  kind: 'core' | 'project' | 'spare';
  color: string;
  radius: number;
  projectId?: number;
}

export interface Paths {
  /** RGBA float texels, RINGS wide, two rows per cable (A then B): xyz + distance along the cable. */
  position: Float32Array;
  /** Same layout: parallel-transported normal. */
  normal: Float32Array;
}

/** Small deterministic generator so the tangle is the same on every visit. */
function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hexagonal packing around the core cable, nearest slots first. */
function packOffsets(count: number, spacing: number): [number, number][] {
  const slots: [number, number][] = [];
  for (let q = -4; q <= 4; q++) {
    for (let r = -4; r <= 4; r++) slots.push([spacing * (q + r / 2), spacing * r * 0.866]);
  }
  return slots.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)).slice(0, count);
}

/** Seats for a set of cables, and the radius of the finished bundle in pixels. */
export function seatCables(cables: Cable[]): { offsets: [number, number][]; bundle: number } {
  const radii = cables.map((c) => c.radius);
  const offsets = packOffsets(cables.length, Math.max(...radii) + Math.min(...radii));
  return { offsets, bundle: Math.max(...offsets.map((o, i) => Math.hypot(...o) + radii[i])) };
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

type Region = [Vector3[], Vector3[], Vector3[]];

/**
 * Centripetal Catmull-Rom through `points`, the same curve as three's `CatmullRomCurve3`, which works
 * out the segment again for every sample. Samples here come in order, so each segment is worked out once.
 */
export function curveSampler(points: Vector3[]): (at: number, out: Float64Array, o: number) => void {
  const last = points.length - 1;
  const c = new Float64Array(12);
  let current = -1;
  const enter = (i: number) => {
    const p1 = points[i];
    const p2 = points[i + 1];
    // Past either end the curve carries on in a straight line.
    const p0 = i > 0 ? points[i - 1] : p1.clone().sub(p2).add(p1);
    const p3 = i + 2 <= last ? points[i + 2] : p2.clone().sub(p1).add(p2);
    let d0 = Math.pow(p0.distanceToSquared(p1), 0.25);
    let d1 = Math.pow(p1.distanceToSquared(p2), 0.25);
    let d2 = Math.pow(p2.distanceToSquared(p3), 0.25);
    if (d1 < 1e-4) d1 = 1;
    if (d0 < 1e-4) d0 = d1;
    if (d2 < 1e-4) d2 = d1;
    const axis = (o: number, x0: number, x1: number, x2: number, x3: number) => {
      const t1 = ((x1 - x0) / d0 - (x2 - x0) / (d0 + d1) + (x2 - x1) / d1) * d1;
      const t2 = ((x2 - x1) / d1 - (x3 - x1) / (d1 + d2) + (x3 - x2) / d2) * d1;
      c[o] = x1;
      c[o + 1] = t1;
      c[o + 2] = -3 * x1 + 3 * x2 - 2 * t1 - t2;
      c[o + 3] = 2 * x1 - 2 * x2 + t1 + t2;
    };
    axis(0, p0.x, p1.x, p2.x, p3.x);
    axis(4, p0.y, p1.y, p2.y, p3.y);
    axis(8, p0.z, p1.z, p2.z, p3.z);
    current = i;
  };
  return (at, out, o) => {
    const i = Math.min(last - 1, Math.floor(at));
    if (i !== current) enter(i);
    const t = at - i;
    for (let k = 0; k < 3; k++) out[o + k] = c[k * 4] + t * (c[k * 4 + 1] + t * (c[k * 4 + 2] + t * c[k * 4 + 3]));
  };
}

const REGION_RINGS = [HERO_RINGS, SPINE_RINGS, TAIL_RINGS];
/** Curve samples taken per ring before spacing the rings out. */
const OVERSAMPLE = 3;
/* Scratch space, reused by every cable. */
const pts = new Float64Array((Math.max(...REGION_RINGS) * OVERSAMPLE + 1) * 3);
const len = new Float64Array(Math.max(...REGION_RINGS) * OVERSAMPLE + 1);
const rings = new Float64Array(RINGS * 3);

/** One curve through all three regions, resampled so rings crowd where the cable bends. */
function sample(regions: Region, out: Float32Array, normals: Float32Array, row: number): void {
  const points = regions.flat();
  const pointAt = curveSampler(points);
  const last = points.length - 1;

  let startIndex = 0;
  let ring = 0;
  regions.forEach((region, r) => {
    const endIndex = Math.min(last, startIndex + region.length);
    const dense = REGION_RINGS[r] * OVERSAMPLE;
    let bx = 0;
    let by = 0;
    let bz = 0;
    let before = 0;
    for (let i = 0; i <= dense; i++) {
      const o = i * 3;
      pointAt(mix(startIndex, endIndex, i / dense), pts, o);
      if (i === 0) continue;
      const x = pts[o] - pts[o - 3];
      const y = pts[o + 1] - pts[o - 2];
      const z = pts[o + 2] - pts[o - 1];
      const step = Math.sqrt(x * x + y * y + z * z);
      const cos = (x * bx + y * by + z * bz) / (step * before);
      // Two samples on the same spot count as a right angle, as in Vector3.angleTo.
      const turn = i === 1 ? 0 : step * before === 0 ? Math.PI / 2 : Math.acos(Math.min(1, Math.max(-1, cos)));
      len[i] = len[i - 1] + step + turn * BEND_WEIGHT;
      bx = x;
      by = y;
      bz = z;
      before = step;
    }
    let k = 0;
    // The final region includes its end point; the others leave it to the next region.
    const steps = r === 2 ? REGION_RINGS[r] - 1 : REGION_RINGS[r];
    for (let i = 0; i < REGION_RINGS[r]; i++, ring++) {
      const target = (len[dense] * i) / steps;
      while (k < dense - 1 && len[k + 1] < target) k++;
      const t = Math.min(1, (target - len[k]) / (len[k + 1] - len[k] || 1));
      for (let axis = 0; axis < 3; axis++) rings[ring * 3 + axis] = mix(pts[k * 3 + axis], pts[k * 3 + 3 + axis], t);
    }
    startIndex = endIndex;
  });

  const tangent = new Vector3();
  const normal = new Vector3(0, 0, 1);
  const p = new Vector3();
  const neighbour = new Vector3();
  let distance = 0;
  for (let i = 0; i < RINGS; i++) {
    p.fromArray(rings, i * 3);
    if (i > 0) distance += p.distanceTo(neighbour.fromArray(rings, (i - 1) * 3)) * PX;
    tangent.fromArray(rings, Math.min(RINGS - 1, i + 1) * 3).sub(neighbour.fromArray(rings, Math.max(0, i - 1) * 3)).normalize();
    normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
    const o = (row * RINGS + i) * 4;
    out[o] = p.x * PX;
    out[o + 1] = p.y * PX;
    out[o + 2] = p.z * PX;
    out[o + 3] = distance;
    normal.toArray(normals, o);
  }
}

export function buildPaths(a: Anchors, cables: Cable[], seeds = TANGLE_SEEDS): Paths {
  const position = new Float32Array(RINGS * cables.length * 2 * 4);
  const normal = new Float32Array(position.length);
  const compact = a.width <= COMPACT_MAX;
  const { offsets } = seatCables(cables);
  // The knot is a smaller share of a narrow page, so it needs denser points to keep its loops.
  const heroPoints = compact ? 200 : 72;

  /** Document pixels to centred, y-up pixels. */
  const v = (x: number, y: number, z: number) => new Vector3(x - a.width / 2, -y, z);

  /** The loom swells between ties and is pinched at each one. */
  const bulge = (y: number) => {
    // Above the first tie the loom is freshly combed and lies tight.
    if (a.ties.length === 0 || y < a.ties[0] - 260) return 1.06;
    const d = Math.min(...a.ties.map((t) => Math.abs(t - y)));
    return 1 + (compact ? 0.14 : 0.32) * smooth(0, 150, d);
  };
  const strand = (i: number, x: number, y: number) => {
    const [ox, oz] = offsets[i];
    const turn = (y / TWIST_PX) * Math.PI * 2;
    const k = bulge(y);
    return v(x + (ox * Math.cos(turn) - oz * Math.sin(turn)) * k, y, (ox * Math.sin(turn) + oz * Math.cos(turn)) * k);
  };

  const crossTop = a.workTop - 60;
  const crossEnd = a.workTop + 260;
  const loomX = (y: number) => mix(a.spineX, a.railX, smooth(crossTop, crossEnd, y));

  // Lanes follow the order of the seats, so strands converge without passing through each other.
  const seatX = cables.map((_, i) => strand(i, a.spineX, a.spineTop).x);
  const order = cables.map((_, i) => i).sort((p, q) => seatX[p] - seatX[q]);

  cables.forEach((cable, i) => {
    const rnd = random(seeds[i % seeds.length]);
    const lane = cables.length > 1 ? order.indexOf(i) / (cables.length - 1) - 0.5 : 0;

    /* Hero: B is a flat sheet of strands sweeping in from above, A the same strand in a knot. */
    const tidy: Vector3[] = [];
    const messy: Vector3[] = [];
    const phase = Array.from({ length: 6 }, () => rnd() * Math.PI * 2);
    const freq = Array.from({ length: 6 }, () => 0.6 + rnd() * 1.5);
    // Every sixth strand strays across the name; the rest keep clear so it stays readable.
    const stray = !compact && i % 6 === 1 ? 1.55 : 1;
    const reachX = Math.min(a.width * (compact ? 0.3 : 0.19), 460) * (0.6 + rnd() * 0.45) * stray;
    const reachY = a.viewport * (compact ? 0.125 : 0.27) * (0.6 + rnd() * 0.45);
    // Tablets have room beside the name; on a phone the knot sits below it.
    const cx = a.width * (compact ? (a.width > 600 ? 0.76 : 0.55) : 0.785);
    const cy = a.viewport * (compact ? 0.5 : 0.42);
    const startX = a.width * (compact ? 0.96 : 0.72) + lane * a.width * (compact ? 0.2 : 0.42);
    const startY = -220;
    for (let j = 0; j < heroPoints; j++) {
      const t = j / heroPoints;
      const y = mix(startY, a.spineTop, t);
      const gather = smooth(a.viewport * 0.95, a.viewport * 1.65, y);
      const inLoom = strand(i, a.spineX, y);
      const sheet = v(startX, y, offsets[i][1] * 2.5 + Math.sin(t * 5 + lane * 4) * 20);
      tidy.push(new Vector3(mix(sheet.x, inLoom.x, gather), -y, mix(sheet.z, inLoom.z, gather)));

      // Tied to the viewport, not the page, so the knot keeps its shape when the copy below it changes.
      const s = (y / a.viewport) * (compact ? 5.5 : 1.8);
      const knot = v(
        cx + reachX * (Math.sin(s * freq[0] * 1.7 + phase[0]) + 0.45 * Math.sin(s * freq[1] * 3.1 + phase[1])) * 0.8,
        cy + reachY * (Math.sin(s * freq[2] * 1.6 + phase[2]) + 0.45 * Math.cos(s * freq[3] * 2.9 + phase[3])) * 0.8,
        (compact ? 60 : 130) + (compact ? 110 : 250) * Math.sin(s * freq[4] * 1.4 + phase[4]) * (0.6 + 0.4 * Math.sin(phase[5])),
      );
      const w = smooth(compact ? a.viewport * 0.26 : startY, a.viewport * (compact ? 0.46 : 0.12), y) * (1 - smooth(a.viewport * (compact ? 0.52 : 0.8), a.viewport * (compact ? 0.74 : 1.9), y));
      messy.push(tidy[j].clone().lerp(knot, w));
    }

    for (let pass = 0; pass < RELAX_PASSES; pass++) {
      for (let j = 1; j < messy.length - 1; j++) messy[j].multiplyScalar(2).add(messy[j - 1]).add(messy[j + 1]).divideScalar(4);
    }

    /* Spine: identical in both poses. */
    const spine: Vector3[] = [];
    const spineSteps = Math.max(4, Math.ceil((crossTop - a.spineTop) / 150));
    for (let j = 0; j < spineSteps; j++) {
      spine.push(strand(i, a.spineX, mix(a.spineTop, crossTop, j / spineSteps)));
    }

    /* Tail: along the rail, then wherever this cable is going. */
    const along = (to: number) => {
      const pts: Vector3[] = [];
      const steps = Math.max(3, Math.ceil((to - crossTop) / 110));
      for (let j = 0; j < steps; j++) {
        const y = mix(crossTop, to, j / steps);
        pts.push(strand(i, loomX(y), y));
      }
      return pts;
    };

    let tailA: Vector3[];
    let tailB: Vector3[];
    const port = cable.projectId === undefined ? undefined : a.ports.find((p) => p.id === cable.projectId);

    if (cable.kind === 'core') {
      const pts = along(a.workEnd);
      const margin = compact ? 7 : Math.max(20, Math.min(46, a.width * 0.016));
      const off = a.width + 260;
      pts.push(v(a.railX + 60, a.workEnd + 110, 20), v(off, a.workEnd + 260, 0));
      let side = off;
      a.gaps.forEach((gap, g) => {
        const next = g % 2 === 0 ? margin : a.width - margin;
        const prev = pts[pts.length - 1];
        const fromY = -prev.y;
        const steps = Math.max(1, Math.floor((gap - 90 - fromY) / 260));
        for (let j = 1; j <= steps; j++) pts.push(v(side, mix(fromY, gap - 90, j / steps), 0));
        // Spare length is coiled in the middle of the gap rather than cut.
        const r = compact ? 34 : 74;
        const mid = a.width / 2;
        const dir = next < side ? -1 : 1;
        pts.push(v(mix(Math.min(side, a.width), mid, 0.45), gap + r * 0.9, 0));
        for (let turn = 0; turn <= 16; turn++) {
          const ang = (turn / 8) * Math.PI * 2;
          pts.push(v(mid + dir * (Math.sin(ang) * r + (turn - 8) * 5), gap + Math.cos(ang) * r * 0.9, turn * (compact ? 2.4 : 4)));
        }
        pts.push(v(mix(mid, next, 0.55), gap + r * 0.9, 10), v(next, gap + r + 60, 0));
        side = next;
      });
      const from = -pts[pts.length - 1].y;
      if (a.socket) {
        const { x, y } = a.socket;
        const pull = compact ? 34 : 90;
        const steps = Math.max(1, Math.floor((y - 220 - from) / 260));
        for (let j = 1; j <= steps; j++) pts.push(v(side, mix(from, y - 160, j / steps), 0));
        // The plug always enters the socket travelling right.
        const run = Math.min(420, Math.max(60, x * 0.4));
        const end = (dx: number, dy: number, dz: number) => [
          v(mix(side, x - run, 0.6), y - 40 + dy, 20),
          v(x - run * 0.5 - dx, y + dy * 0.5, 24 + dz),
          v(x - 40 - dx, y + dy, 24 + dz),
          v(x - dx, y + dy, 24 + dz),
        ];
        tailA = [...pts, ...end(pull, pull * 0.45, pull * 0.6)];
        tailB = [...pts, ...end(0, 0, 0)];
      } else {
        pts.push(v(side, Math.max(from + 200, a.docHeight + 200), 0));
        tailA = tailB = pts;
      }
    } else if (port) {
      const { x, y } = port;
      const drop = Math.min(120, (a.railX - x) * 0.6);
      const pts = along(y - drop - 40);
      const end = (dx: number, dy: number, dz: number) => {
        const reach = a.railX - x;
        return [
          v(a.railX - reach * 0.12, y - drop * 0.4, 36),
          v(a.railX - reach * 0.42, y + 16 + dy * 0.7, 40),
          v(x + reach * 0.2 + dx, y + dy, 28 + dz),
          v(x + dx, y + dy, 24 + dz),
        ];
      };
      const pull = compact ? 22 : 84;
      tailA = [...pts, ...end(pull, pull * 0.5, pull * 0.7)];
      tailB = [...pts, ...end(0, 0, 0)];
    } else {
      const pts = along(a.workEnd);
      pts.push(v(a.railX + 70, a.workEnd + 110 + lane * 60, 20 + lane * 60), v(a.width + 260, a.workEnd + 260 + lane * 160, lane * 120));
      tailA = tailB = pts;
    }

    sample([messy, spine, tailA], position, normal, i * 2);
    sample([tidy, spine, tailB], position, normal, i * 2 + 1);
  });

  return { position, normal };
}

/** World position of a cable's end for a given plug blend. */
export function cableEnd(paths: Paths, cable: number, blend: number, out: Vector3): Vector3 {
  const a = (cable * 2 * RINGS + RINGS - 1) * 4;
  const b = a + RINGS * 4;
  const p = paths.position;
  return out.set(mix(p[a], p[b], blend), mix(p[a + 1], p[b + 1], blend), mix(p[a + 2], p[b + 2], blend));
}

/** How far a plug or tie at page position `target` is seated, 0 to 1, from the scroll position alone. */
export function seatedBy(scrollY: number, target: number, viewport: number): number {
  return MathUtils.smoothstep(scrollY, target - viewport * 0.92, target - viewport * 0.6);
}
