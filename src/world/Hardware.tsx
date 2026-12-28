import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cableEnd, PX, seatCables, seatedBy, type Anchors, type Cable, type Paths } from './paths';
import { scrollState } from './scrollState';

interface HardwareProps {
  anchors: Anchors;
  cables: Cable[];
  paths: Paths;
  compact: boolean;
  still: boolean;
  isDark: boolean;
}

/** Plugs, their jacks, and the ties that pinch the loom at every timeline entry. */
export default function Hardware({ anchors, cables, paths, compact, still, isDark }: HardwareProps) {
  const connectors = useMemo(
    () =>
      cables.flatMap((cable, index) => {
        if (cable.kind === 'core') return anchors.socket ? [{ index, color: cable.color, ...anchors.socket, scale: compact ? 1.2 : 2.3, turn: Math.PI }] : [];
        const port = anchors.ports.find((p) => p.id === cable.projectId);
        return port ? [{ index, color: cable.color, x: port.x, y: port.y, scale: compact ? 0.62 : 1, turn: 0 }] : [];
      }),
    [anchors, cables, compact],
  );

  const geometry = useMemo(() => {
    const boot = new THREE.CylinderGeometry(0.135, 0.095, 0.34, 20).rotateZ(Math.PI / 2).translate(0.1, 0, 0);
    const body = new RoundedBoxGeometry(0.36, 0.3, 0.26, 3, 0.035).translate(-0.2, 0, 0);
    const pins = new THREE.BoxGeometry(0.16, 0.2, 0.27).translate(-0.3, 0, 0);
    const jack = new RoundedBoxGeometry(0.62, 0.52, 0.46, 3, 0.05).translate(-0.62, 0, 0);
    const lamp = new THREE.SphereGeometry(0.05, 16, 12).translate(-0.72, 0.12, 0.23);
    const tie = new THREE.TorusGeometry(1, 0.085, 10, 48).rotateX(Math.PI / 2).scale(1, 1.7, 1);
    const head = new RoundedBoxGeometry(0.2, 0.17, 0.13, 2, 0.03);
    return { boot, body, pins, jack, lamp, tie, head };
  }, []);
  useEffect(() => () => Object.values(geometry).forEach((g) => g.dispose()), [geometry]);

  const boots = useRef<THREE.InstancedMesh>(null);
  const bodies = useRef<THREE.InstancedMesh>(null);
  const pins = useRef<THREE.InstancedMesh>(null);
  const jacks = useRef<THREE.InstancedMesh>(null);
  const lamps = useRef<THREE.InstancedMesh>(null);
  const ties = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);

  const halfWidth = anchors.width / 2;
  const bundle = useMemo(() => seatCables(cables).bundle * PX, [cables]);

  const scratch = useMemo(() => ({ o: new THREE.Object3D(), end: new THREE.Vector3(), c: new THREE.Color(), off: new THREE.Color('#1a2430') }), []);
  const cinch = useRef<number[]>([]);

  useEffect(() => {
    const { o, c } = scratch;
    connectors.forEach((k, i) => {
      o.rotation.set(0, 0, k.turn);
      o.position.set((k.x - halfWidth) * PX, -k.y * PX, 0.24);
      o.scale.setScalar(k.scale);
      o.updateMatrix();
      jacks.current?.setMatrixAt(i, o.matrix);
      lamps.current?.setMatrixAt(i, o.matrix);
      boots.current?.setColorAt(i, c.set(k.color));
    });
    for (const mesh of [jacks.current, lamps.current]) if (mesh) mesh.instanceMatrix.needsUpdate = true;
    if (boots.current?.instanceColor) boots.current.instanceColor.needsUpdate = true;
  }, [connectors, halfWidth, scratch]);

  useFrame((_, delta) => {
    const { o, end, c, off } = scratch;
    const dt = Math.min(delta, 0.05);

    connectors.forEach((k, i) => {
      const blend = scrollState.tail[k.index] ?? 1;
      cableEnd(paths, k.index, blend, end);
      o.position.copy(end);
      // A loose plug hangs and tilts; a seated one is square to its jack.
      o.rotation.set((1 - blend) * 0.5, 0, k.turn + (1 - blend) * -0.45);
      o.scale.setScalar(k.scale);
      o.updateMatrix();
      boots.current?.setMatrixAt(i, o.matrix);
      bodies.current?.setMatrixAt(i, o.matrix);
      pins.current?.setMatrixAt(i, o.matrix);
      // The lamp comes on only once the plug is home.
      lamps.current?.setColorAt(i, blend > 0.96 ? c.set(k.color) : off);
    });
    for (const mesh of [boots.current, bodies.current, pins.current]) if (mesh) mesh.instanceMatrix.needsUpdate = true;
    if (lamps.current?.instanceColor) lamps.current.instanceColor.needsUpdate = true;

    anchors.ties.forEach((y, i) => {
      const seen = y - scrollState.y < scrollState.viewport * 0.78 ? 1 : 0;
      cinch.current[i] = still ? seatedBy(scrollState.y, y, scrollState.viewport) : THREE.MathUtils.damp(cinch.current[i] ?? 0, seen, 7, dt);
      const t = cinch.current[i];
      const r = bundle * (1.45 - 0.42 * t);
      o.position.set((anchors.spineX - halfWidth) * PX, -y * PX, 0);
      o.rotation.set((1 - t) * 0.5, 0, 0.06);
      o.scale.set(r, Math.max(0.001, t) * (compact ? 0.32 : 0.62), r);
      o.updateMatrix();
      ties.current?.setMatrixAt(i, o.matrix);
      o.position.z = r * 1.02;
      o.position.x += r * 0.25;
      o.scale.setScalar(Math.max(0.001, t) * (compact ? 0.6 : 1));
      o.updateMatrix();
      heads.current?.setMatrixAt(i, o.matrix);
    });
    for (const mesh of [ties.current, heads.current]) if (mesh) mesh.instanceMatrix.needsUpdate = true;
  });

  const n = connectors.length;
  const t = anchors.ties.length;
  const shared = { frustumCulled: false, castShadow: true, receiveShadow: true } as const;
  return (
    <>
      {n > 0 && (
        <group key={`c${n}`}>
          <instancedMesh ref={boots} args={[geometry.boot, undefined, n]} {...shared}>
            <meshStandardMaterial roughness={0.5} />
          </instancedMesh>
          <instancedMesh ref={bodies} args={[geometry.body, undefined, n]} {...shared}>
            <meshPhysicalMaterial color="#dfe8ee" roughness={0.18} clearcoat={1} />
          </instancedMesh>
          <instancedMesh ref={pins} args={[geometry.pins, undefined, n]} {...shared}>
            <meshStandardMaterial color="#e2b044" metalness={1} roughness={0.28} />
          </instancedMesh>
          <instancedMesh ref={jacks} args={[geometry.jack, undefined, n]} {...shared}>
            <meshStandardMaterial color={isDark ? '#3d556f' : '#2a3644'} roughness={0.55} metalness={0.25} />
          </instancedMesh>
          <instancedMesh ref={lamps} args={[geometry.lamp, undefined, n]} frustumCulled={false}>
            <meshBasicMaterial toneMapped={false} />
          </instancedMesh>
        </group>
      )}
      {t > 0 && (
        <group key={`t${t}`}>
          <instancedMesh ref={ties} args={[geometry.tie, undefined, t]} {...shared}>
            <meshStandardMaterial color={isDark ? '#dfe7ed' : '#18222d'} roughness={0.45} />
          </instancedMesh>
          <instancedMesh ref={heads} args={[geometry.head, undefined, t]} {...shared}>
            <meshStandardMaterial color={isDark ? '#dfe7ed' : '#18222d'} roughness={0.45} />
          </instancedMesh>
        </group>
      )}
    </>
  );
}
