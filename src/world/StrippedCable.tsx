import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { buildSkillGroups } from '../data/skillGroups';
import { SKILL_COLOR } from './colors';
import { PX } from './paths';
import { world } from './bridge';
import { scrollState } from './scrollState';
import { emit } from '../lib/events';

const conductors = buildSkillGroups().flatMap(({ group, skills }) =>
  skills.map((s) => ({ name: s.name, level: s.level, group, color: new THREE.Color(SKILL_COLOR[group]) })),
);
const COUNT = conductors.length;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** Sunflower packing in a unit disc; consecutive conductors form rings, so groups stay together. */
const SEATS = conductors.map((_, i) => {
  const r = 0.88 * Math.sqrt((i + 0.5) / COUNT);
  return new THREE.Vector2(Math.cos(i * GOLDEN) * r, Math.sin(i * GOLDEN) * r);
});
const CORE_R = 0.115;

/**
 * A thick cable cut open: every conductor is one skill and its length is how well
 * I know it. It follows the sticky stage element, so it holds still while the text scrolls.
 */
export default function StrippedCable({ width, still, isDark }: { width: number; still: boolean; isDark: boolean }) {
  const group = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const jackets = useRef<THREE.InstancedMesh>(null);
  const copper = useRef<THREE.InstancedMesh>(null);
  const stage = useRef<HTMLElement | null>(null);
  const lengths = useRef(new Float32Array(COUNT));
  const lit = useRef(new Float32Array(COUNT).fill(1));

  const geometry = useMemo(() => {
    const jacket = new THREE.CylinderGeometry(CORE_R, CORE_R, 1, 36).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    const wire = new THREE.CylinderGeometry(CORE_R * 0.55, CORE_R * 0.55, 1, 28).rotateX(Math.PI / 2).translate(0, 0, 0.5);
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -0.9),
      new THREE.Vector3(1.4, -0.1, -2.2),
      new THREE.Vector3(4.2, -0.5, -2.6),
      new THREE.Vector3(9, -0.6, -1.2),
    ]);
    const sheath = new THREE.TubeGeometry(path, 110, 1.06, 72);
    const rim = new THREE.TorusGeometry(1.02, 0.07, 18, 110);
    const face = new THREE.CircleGeometry(1.02, 72);
    return { jacket, wire, sheath, rim, face };
  }, []);
  useEffect(() => () => Object.values(geometry).forEach((g) => g.dispose()), [geometry]);

  const scratch = useMemo(() => ({ o: new THREE.Object3D(), c: new THREE.Color(), dim: new THREE.Color('#93a1ad'), v: new THREE.Vector3() }), []);

  useFrame((state, delta) => {
    if (!group.current || !spin.current || !jackets.current || !copper.current) return;
    if (!stage.current?.isConnected) stage.current = document.querySelector<HTMLElement>('[data-loom="stage"]');
    const rect = stage.current?.getBoundingClientRect();
    const visible = !!rect && rect.bottom > -200 && rect.top < scrollState.viewport + 200;
    group.current.visible = visible;
    if (!visible || !rect) return;

    const dt = Math.min(delta, 0.05);
    const R = Math.min(rect.width, rect.height) * 0.3 * PX;
    group.current.position.set(
      (rect.left + rect.width / 2 - width / 2) * PX,
      -(scrollState.y + rect.top + rect.height / 2) * PX,
      R * 0.4,
    );
    group.current.scale.setScalar(R);
    const px = scrollState.pointerActive && !still ? state.pointer.x : 0;
    const py = scrollState.pointerActive && !still ? state.pointer.y : 0;
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, 0.3 - py * 0.16, 4, dt);
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, -0.5 + px * 0.22, 4, dt);
    // Turning the cut face with the scroll keeps the long pin from feeling stuck.
    if (!still) spin.current.rotation.z = (scrollState.y + rect.top) * 0.0004 - scrollState.y * 0.0009;

    const { o, c, dim, v } = scratch;
    let nearest: string | null = null;
    let best = 38;
    const mouseX = (state.pointer.x * 0.5 + 0.5) * state.size.width;
    const mouseY = (0.5 - state.pointer.y * 0.5) * state.size.height;
    const hovering = scrollState.pointerActive && mouseX > rect.left && mouseX < rect.right;

    conductors.forEach((k, i) => {
      const inGroup = world.skillGroup === null || world.skillGroup === k.group;
      const picked = world.skill === k.name;
      const reach = (0.35 + Math.pow((k.level - 50) / 50, 1.3) * 1.5) * (inGroup ? 1 : 0.32) + (picked ? 0.45 : 0);
      lengths.current[i] = still ? reach : THREE.MathUtils.damp(lengths.current[i], reach, 5 + (i % 7) * 0.5, dt);
      lit.current[i] = still ? (inGroup ? 1 : 0.12) : THREE.MathUtils.damp(lit.current[i], inGroup ? 1 : 0.12, 6, dt);
      const L = Math.max(0.01, lengths.current[i]);
      const seat = SEATS[i];
      o.position.set(seat.x, seat.y, 0);
      // Conductors splay a little once they leave the jacket.
      o.rotation.set(-seat.y * 0.2, seat.x * 0.2, 0);
      o.scale.set(1, 1, L);
      o.updateMatrix();
      jackets.current!.setMatrixAt(i, o.matrix);
      jackets.current!.setColorAt(i, c.copy(dim).lerp(k.color, lit.current[i]));
      o.scale.set(1, 1, L + 0.2);
      o.updateMatrix();
      copper.current!.setMatrixAt(i, o.matrix);

      if (hovering && inGroup) {
        v.set(0, 0, 1).applyMatrix4(o.matrix).applyMatrix4(spin.current!.matrixWorld).project(state.camera);
        const d = Math.hypot((v.x * 0.5 + 0.5) * state.size.width - mouseX, (0.5 - v.y * 0.5) * state.size.height - mouseY);
        if (d < best) {
          best = d;
          nearest = k.name;
        }
      }
    });
    jackets.current.instanceMatrix.needsUpdate = true;
    copper.current.instanceMatrix.needsUpdate = true;
    if (jackets.current.instanceColor) jackets.current.instanceColor.needsUpdate = true;

    if (nearest && nearest !== world.skill) emit('skill-picked', { name: nearest });
  });

  return (
    <group ref={group} rotation={[0.3, -0.5, 0]}>
      <mesh geometry={geometry.sheath} castShadow receiveShadow>
        <meshPhysicalMaterial color={isDark ? '#3a5570' : '#26384b'} roughness={0.5} clearcoat={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geometry.rim} castShadow>
        <meshPhysicalMaterial color={isDark ? '#3a5570' : '#26384b'} roughness={0.5} clearcoat={0.3} />
      </mesh>
      <mesh geometry={geometry.face} position-z={0.005} receiveShadow>
        <meshStandardMaterial color="#0c141d" roughness={0.9} />
      </mesh>
      <group ref={spin}>
        <instancedMesh ref={jackets} args={[geometry.jacket, undefined, COUNT]} frustumCulled={false} castShadow receiveShadow>
          <meshPhysicalMaterial roughness={0.4} clearcoat={0.4} />
        </instancedMesh>
        <instancedMesh ref={copper} args={[geometry.wire, undefined, COUNT]} frustumCulled={false} castShadow receiveShadow>
          <meshStandardMaterial color="#f79a63" metalness={0.85} roughness={0.32} />
        </instancedMesh>
      </group>
    </group>
  );
}
