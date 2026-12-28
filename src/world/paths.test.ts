import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CatmullRomCurve3, Vector3 } from 'three';
import { buildPaths, curveSampler, HERO_RINGS, PX, RINGS, seatedBy, SPLIT_RING, type Anchors, type Cable } from './paths.ts';

const anchors: Anchors = {
  width: 1440, viewport: 900, docHeight: 12000, spineTop: 2000, spineX: 600,
  ties: [2200, 2600, 3000], railX: 1300, workTop: 3600, workEnd: 5000,
  ports: [{ id: 7, x: 800, y: 4200 }], gaps: [7000, 8000], socket: { x: 1000, y: 11500 },
};
const cables: Cable[] = [
  { kind: 'core', color: '#fff', radius: 13 },
  { kind: 'project', color: '#fff', radius: 9, projectId: 7 },
  { kind: 'project', color: '#fff', radius: 9, projectId: 99 },
  { kind: 'spare', color: '#fff', radius: 9 },
];
const { position, normal } = buildPaths(anchors, cables);
const at = (row: number, ring: number) => [...position.slice((row * RINGS + ring) * 4, (row * RINGS + ring) * 4 + 4)];
const near = (a: number, b: number, tolerance: number, what: string) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${what}: ${a} is not within ${tolerance} of ${b}`);

test('every texel is finite and every normal is unit length', () => {
  assert.ok(position.every(Number.isFinite));
  for (let i = 0; i < normal.length; i += 4) near(Math.hypot(normal[i], normal[i + 1], normal[i + 2]), 1, 1e-3, 'normal');
});

test('both poses meet where the blend switches, so no cable tears', () => {
  cables.forEach((_, i) => {
    const a = at(i * 2, SPLIT_RING);
    const b = at(i * 2 + 1, SPLIT_RING);
    for (let k = 0; k < 3; k++) near(a[k], b[k], 0.05, `cable ${i} axis ${k}`);
  });
});

test('a plugged cable ends exactly at its port, the core at the socket', () => {
  const project = at(3, RINGS - 1);
  near(project[0], (800 - 720) * PX, 1e-3, 'port x');
  near(project[1], -4200 * PX, 1e-3, 'port y');
  const core = at(1, RINGS - 1);
  near(core[0], (1000 - 720) * PX, 1e-3, 'socket x');
  near(core[1], -11500 * PX, 1e-3, 'socket y');
});

test('distance along the cable never decreases', () => {
  for (let row = 0; row < cables.length * 2; row++) {
    for (let r = 1; r < RINGS; r++) assert.ok(at(row, r)[3] >= at(row, r - 1)[3]);
  }
});

test('layout works before the lower sections have mounted', () => {
  const early = buildPaths({ ...anchors, ties: [], ports: [], gaps: [], socket: null }, cables);
  assert.ok(early.position.every(Number.isFinite));
});

test('no cable in the tangle is folded tighter than its own thickness', () => {
  for (const [width, viewport, spineTop] of [[1440, 900, 2970], [1920, 1080, 3450], [390, 844, 2360], [820, 1180, 3300], [1024, 768, 2380]]) {
    const scale = width > 1024 ? 1 : 0.45;
    const loom: Cable[] = Array.from({ length: 22 }, (_, i) => ({ kind: i ? 'spare' : 'core', color: '#fff', radius: (i ? 10 : 13) * scale }));
    const below = { ties: [spineTop + 200], workTop: spineTop + 3000, workEnd: spineTop + 5000, ports: [], gaps: [], socket: null };
    const p = buildPaths({ ...anchors, ...below, width, viewport, spineTop, docHeight: 20000 }, loom).position;
    loom.forEach((cable, i) => {
      for (let r = 3; r < HERO_RINGS - 3; r++) {
        const [a, b, c] = [r - 2, r, r + 2].map((q) => new Vector3().fromArray(p, (i * 2 * RINGS + q) * 4));
        const before = b.clone().sub(a);
        const after = c.clone().sub(b);
        const bend = (before.length() + after.length()) / 2 / Math.max(before.angleTo(after), 1e-4) / PX;
        assert.ok(bend > cable.radius * 2, `${width}px, cable ${i} bends to ${bend.toFixed(0)}px at ring ${r}`);
      }
    });
  }
});

test('scrolling seats plugs one after another, not all at once', () => {
  const viewport = 900;
  const [first, second] = [4200, 4800];
  assert.equal(seatedBy(0, first, viewport), 0, 'loose at the top of the page');
  const whenFirstSeats = first - viewport * 0.6;
  assert.equal(seatedBy(whenFirstSeats, first, viewport), 1);
  assert.equal(seatedBy(whenFirstSeats, second, viewport), 0, 'the next row waits for its turn');
});

test('the curve sampler follows the same curve as three', () => {
  const points = [[0, 0, 0], [3, 1, 0], [3, 1, 0], [4, 8, 2], [-5, 9, 1], [0, 20, 0]].map((p) => new Vector3(...p));
  const curve = new CatmullRomCurve3(points, false, 'centripetal');
  const sampleAt = curveSampler(points);
  const got = new Float64Array(3);
  for (let i = 0; i <= 500; i++) {
    const at = (i / 500) * (points.length - 1);
    sampleAt(at, got, 0);
    near(curve.getPoint(i / 500).distanceTo(new Vector3(...got)), 0, 1e-9, `point at ${at}`);
  }
});
