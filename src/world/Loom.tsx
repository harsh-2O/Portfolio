import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { createCableMaterials, createPrintTexture, createUniforms } from './cableMaterial';
import { PX, RINGS, seatedBy, type Anchors, type Cable, type Paths } from './paths';
import { world } from './bridge';
import { scrollState } from './scrollState';

const CHUNK = 60;

interface LoomProps {
  anchors: Anchors;
  cables: Cable[];
  paths: Paths;
  radialSegments: number;
  still: boolean;
  shadows: boolean;
}

/** A length of tube, `CHUNK` rings long, drawn once per cable by instancing. */
function tubeChunk(start: number, radial: number, instances: number): THREE.InstancedBufferGeometry {
  const rings = Math.min(CHUNK, RINGS - 1 - start) + 1;
  const ring: number[] = [];
  const circle: number[] = [];
  const angle: number[] = [];
  const index: number[] = [];
  for (let r = 0; r < rings; r++) {
    for (let k = 0; k <= radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      ring.push(start + r);
      circle.push(Math.cos(a), Math.sin(a));
      angle.push(a, 0, 0);
      if (r < rings - 1 && k < radial) {
        const p = r * (radial + 1) + k;
        const q = p + radial + 1;
        index.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.instanceCount = instances;
  geometry.setIndex(index);
  geometry.setAttribute('aRing', new THREE.Float32BufferAttribute(ring, 1));
  geometry.setAttribute('aCircle', new THREE.Float32BufferAttribute(circle, 2));
  // The shader places every vertex itself, so `position` only carries the angle round the tube.
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(angle, 3));
  return geometry;
}

const dataTexture = (data: Float32Array, rows: number) => {
  const t = new THREE.DataTexture(data, RINGS, rows, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
};

export default function Loom({ anchors, cables, paths, radialSegments, still, shadows }: LoomProps) {
  const count = cables.length;
  const uniforms = useMemo(() => createUniforms(count), [count]);
  const { material, depth } = useMemo(() => createCableMaterials(uniforms, count), [uniforms, count]);
  const chunks = useMemo(
    () =>
      Array.from({ length: Math.ceil((RINGS - 1) / CHUNK) }, (_, i) => {
        const mesh = new THREE.Mesh(tubeChunk(i * CHUNK, radialSegments, count), material);
        mesh.customDepthMaterial = depth;
        mesh.castShadow = mesh.receiveShadow = shadows;
        mesh.frustumCulled = false;
        return mesh;
      }),
    [material, depth, radialSegments, count, shadows],
  );
  const invalidate = useThree((s) => s.invalidate);
  const pointer = useRef(new THREE.Vector3(0, 0, 0));

  /* Vertical extent of every chunk, across all cables and both poses. */
  const extents = useMemo(
    () =>
      chunks.map((_, c) => {
        let top = -Infinity;
        let bottom = Infinity;
        for (let row = 0; row < count * 2; row++) {
          for (let r = c * CHUNK; r <= Math.min(RINGS - 1, (c + 1) * CHUNK); r += 4) {
            const y = paths.position[(row * RINGS + r) * 4 + 1];
            top = Math.max(top, y);
            bottom = Math.min(bottom, y);
          }
        }
        return { top: top + 1.5, bottom: bottom - 1.5 };
      }),
    [chunks, paths, count],
  );

  useEffect(() => {
    const pos = dataTexture(paths.position, count * 2);
    const nor = dataTexture(paths.normal, count * 2);
    uniforms.uPos.value = pos;
    uniforms.uNor.value = nor;
    invalidate();
    return () => {
      pos.dispose();
      nor.dispose();
    };
  }, [paths, uniforms, count, invalidate]);

  useEffect(() => {
    cables.forEach((c, i) => {
      uniforms.uColor.value[i].set(c.color);
      uniforms.uRadius.value[i] = c.radius * PX;
      uniforms.uRead.value[i] = c.kind === 'project' ? -1 : 1;
    });
  }, [cables, uniforms]);

  useEffect(() => {
    const print = createPrintTexture('HARSH MEHTA     SOFTWARE ENGINEER     PYTHON  GO  C++  TYPESCRIPT     IIIT VADODARA 2024');
    uniforms.uPrint.value = print;
    return () => print.dispose();
  }, [uniforms]);

  useEffect(
    () => () => {
      chunks.forEach((m) => m.geometry.dispose());
    },
    [chunks],
  );
  useEffect(
    () => () => {
      material.dispose();
      depth.dispose();
    },
    [material, depth],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const u = uniforms;
    const { y, viewport } = scrollState;
    const atEnd = y + window.innerHeight >= anchors.docHeight - 80;
    if (!still) u.uTime.value += dt;
    u.uSway.value = still ? 0 : 1;

    // The tangle starts to give as soon as the page moves and is straight before the timeline.
    const comb = THREE.MathUtils.smoothstep(y, viewport * 0.12, anchors.spineTop - viewport * 0.75);
    // Under reduced motion the page position alone sets the comb: nothing moves once scrolling stops.
    u.uComb.value = still ? comb : THREE.MathUtils.damp(u.uComb.value, comb, 7, dt);

    const halfH = viewport / 2;
    pointer.current.set(
      state.pointer.x * (state.size.width / 2) * PX,
      -(y + halfH - state.pointer.y * halfH) * PX,
      scrollState.pointerActive && !still ? 1 : 0,
    );
    const p = u.uPointer.value;
    p.x = THREE.MathUtils.damp(p.x, pointer.current.x, 9, dt);
    // Vertical position tracks the page exactly; damping it would drag the dent behind the scroll.
    p.y = pointer.current.y;
    p.z = THREE.MathUtils.damp(p.z, pointer.current.z, 4, dt);

    cables.forEach((cable, i) => {
      let plugged = 1;
      let scrubbed = 1;
      let heat = cable.kind === 'spare' ? 0.12 : 0.3;
      if (cable.kind === 'core') {
        if (anchors.socket) {
          plugged = atEnd ? 1 : 0;
          scrubbed = THREE.MathUtils.smoothstep(y, anchors.docHeight - viewport * 1.35, anchors.docHeight - viewport - 80);
        }
        heat = atEnd ? 1.6 : 0.5;
      } else if (cable.projectId !== undefined) {
        const port = anchors.ports.find((q) => q.id === cable.projectId);
        plugged = port && port.y - y < viewport * 0.8 ? 1 : 0;
        scrubbed = port ? seatedBy(y, port.y, viewport) : 0;
        if (world.project === cable.projectId) heat = 2.2;
        else if (world.project !== null) heat = 0;
      }
      const tail = u.uTail.value;
      // Reduced motion: the scroll position seats each plug, so nothing moves on its own.
      tail[i] = still ? scrubbed : THREE.MathUtils.damp(tail[i], plugged, 6, dt);
      u.uHeat.value[i] = still ? 0 : THREE.MathUtils.damp(u.uHeat.value[i], heat, 6, dt);
    });
    scrollState.tail = u.uTail.value;

    const top = -y * PX;
    const bottom = -(y + viewport) * PX;
    chunks.forEach((mesh, c) => {
      mesh.visible = extents[c].bottom < top && extents[c].top > bottom;
    });
  });

  return (
    <>
      {chunks.map((mesh, i) => (
        <primitive key={i} object={mesh} />
      ))}
    </>
  );
}
