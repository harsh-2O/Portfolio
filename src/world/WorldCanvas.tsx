import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import styled from '@emotion/styled';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { projects } from '../data/projects';
import { useTheme } from '../context/ThemeContext';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { dark, light } from '../theme/tokens';
import { emit } from '../lib/events';
import { getLenis } from '../lib/scroll';
import { buildPaths, COMPACT_MAX, PX, type Anchors, type Cable } from './paths';
import { CABLE, CATEGORY_COLOR, SPARE_COLORS } from './colors';
import { measureAnchors } from './bridge';
import { scrollState } from './scrollState';
import Loom from './Loom';
import Hardware from './Hardware';
import StrippedCable from './StrippedCable';

const FOV = 30;

/* Above the hero name so cables pass in front of it, below everything meant to be read. */
const Frame = styled.div`
  position: fixed;
  inset: 0 0 auto 0;
  height: 100lvh;
  z-index: 1;
  pointer-events: none;
`;

function buildCables(compact: boolean): Cable[] {
  const thin = compact ? 4.5 : 10;
  return [
    { kind: 'core', color: CABLE.yellow, radius: compact ? 6.5 : 13 },
    ...projects.map((p): Cable => ({ kind: 'project', color: CATEGORY_COLOR[p.category], radius: thin, projectId: p.id })),
    ...SPARE_COLORS.slice(0, compact ? 4 : 8).map((color): Cable => ({ kind: 'spare', color, radius: thin })),
  ];
}

/** Camera and lights ride the page. Runs first each frame so everything else reads one scroll value. */
function Rig({ still, shadows, isDark }: { still: boolean; shadows: boolean; isDark: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const wall = useRef<THREE.Mesh>(null);
  const lean = useRef({ x: 0, y: 0 });
  const { scene, gl } = useThree();

  /* Studio softboxes, rendered once into an environment map: no HDR download. */
  useEffect(() => {
    const studio = new THREE.Scene();
    const box = (intensity: number, w: number, h: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(intensity, intensity, intensity), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      studio.add(m);
    };
    studio.background = new THREE.Color(isDark ? 0.09 : 0.42, isDark ? 0.12 : 0.46, isDark ? 0.17 : 0.5);
    box(isDark ? 7 : 9, 6, 2.2, -3, 7, 4);
    box(isDark ? 3 : 4, 1.4, 8, 8, 1, 3);
    box(isDark ? 1.6 : 2.2, 1.4, 8, -8, -1, 2);
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(studio, 0.03);
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
      studio.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    };
  }, [scene, gl, isDark]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05) || 0.016;
    const viewport = state.size.height;
    const y = window.scrollY;
    const speed = (y - scrollState.y) / viewport / dt;
    scrollState.speed = still ? 0 : THREE.MathUtils.damp(scrollState.speed, THREE.MathUtils.clamp(speed, -4, 4), 5, dt);
    scrollState.y = y;
    scrollState.viewport = viewport;

    const active = scrollState.pointerActive && !still;
    lean.current.x = THREE.MathUtils.damp(lean.current.x, active ? state.pointer.x : 0, 3, dt);
    lean.current.y = THREE.MathUtils.damp(lean.current.y, active ? state.pointer.y : 0, 3, dt);

    // At this distance one CSS pixel is exactly PX units on the z = 0 plane.
    const distance = (viewport * PX) / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const cy = -(y + viewport / 2) * PX;
    const yaw = lean.current.x * 0.07;
    const pitch = lean.current.y * 0.04 - scrollState.speed * 0.022;
    state.camera.position.set(Math.sin(yaw) * distance, cy + Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance);
    state.camera.lookAt(0, cy, 0);
    const camera = state.camera as THREE.PerspectiveCamera;
    if (Math.abs(camera.far - distance * 2) > 0.01) {
      camera.near = distance * 0.2;
      camera.far = distance * 2;
      camera.updateProjectionMatrix();
      const fog = state.scene.fog as THREE.Fog;
      fog.near = distance + 0.5;
      fog.far = distance + 11;
    }

    wall.current?.position.set(0, cy, -1.3);
    if (light.current) {
      light.current.position.set(-5, cy + 9, 12);
      light.current.target.position.set(0, cy, 0);
      light.current.target.updateMatrixWorld();
    }
  }, -1);

  return (
    <>
      <directionalLight
        ref={light}
        intensity={isDark ? 1.9 : 2.1}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
        shadow-radius={5}
      >
        <orthographicCamera attach="shadow-camera" args={[-13, 13, 9, -9, 1, 40]} />
      </directionalLight>
      <hemisphereLight args={['#ffffff', isDark ? '#1b3350' : '#aebcc8', isDark ? 0.25 : 0.55]} />
      {shadows && (
        <mesh ref={wall} receiveShadow renderOrder={-1}>
          <planeGeometry args={[60, 30]} />
          <shadowMaterial transparent opacity={isDark ? 0.5 : 0.2} color={isDark ? '#000814' : '#1c3248'} depthWrite={false} />
        </mesh>
      )}
    </>
  );
}

/** Lowers the pixel ratio when frames run long, so slower machines lose sharpness and not smoothness. */
function Governor({ max }: { max: number }) {
  const setDpr = useThree((s) => s.setDpr);
  const stats = useRef({ slow: 0, frames: 0, dpr: max });
  useFrame((_, delta) => {
    const s = stats.current;
    // Counted, not averaged: one long frame (start-up, a hidden tab) says nothing about the GPU.
    if (delta > 1 / 52) s.slow++;
    if (++s.frames < 50) return;
    const struggling = s.slow > 20;
    s.slow = s.frames = 0;
    if (struggling && s.dpr > 0.75) {
      s.dpr = Math.max(0.75, s.dpr - 0.25);
      setDpr(s.dpr);
    }
  });
  return null;
}

/**
 * Holds its children back until their shaders are compiled, so the page never waits for the GPU driver.
 * Then draws everything once, off-screen parts included, while the visitor is still on the hero:
 * drivers build the pipeline and upload geometry on the first real draw.
 */
function WarmUp({ children }: { children: ReactNode }) {
  const { gl, scene, camera, invalidate } = useThree();
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    let alive = true;
    void gl.compileAsync(scene, camera).then(() => {
      if (!alive || !group.current) return;
      group.current.visible = true;
      const hidden: THREE.Object3D[] = [];
      const culled: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) hidden.push(o);
        if (o.frustumCulled) culled.push(o);
        o.visible = true;
        o.frustumCulled = false;
      });
      gl.render(scene, camera);
      hidden.forEach((o) => (o.visible = false));
      culled.forEach((o) => (o.frustumCulled = true));
      invalidate();
    });
    return () => {
      alive = false;
    };
  }, [gl, scene, camera, invalidate]);
  return (
    <group ref={group} visible={false}>
      {children}
    </group>
  );
}

/** Under reduced motion nothing runs on its own: draw only when the page or the hover state changes. */
function DrawOnDemand() {
  const invalidate = useThree((s) => s.invalidate);
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    // Lenis reports from inside its own frame, so drawing here lands in the same paint as the scroll.
    const stop = getLenis()?.on('scroll', () => advance(performance.now()));
    // A few frames over, to catch the hover and section changes that React applies just after the event.
    const draw = () => invalidate(20);
    const events = ['pointermove', 'focusin', 'resize'];
    events.forEach((e) => window.addEventListener(e, draw, { passive: true }));
    // Only after the page rests: drawing here as well would render every scrolled frame twice.
    let settle = 0;
    const onScroll = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(draw, 100);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    draw();
    return () => {
      stop?.();
      window.clearTimeout(settle);
      window.removeEventListener('scroll', onScroll);
      events.forEach((e) => window.removeEventListener(e, draw));
    };
  }, [invalidate, advance]);
  return null;
}

/** Memoised so a change of active nav item does not re-render the canvas. */
export default memo(function WorldCanvas() {
  const { isDarkMode } = useTheme();
  const still = useReducedMotion();
  const [anchors, setAnchors] = useState<Anchors | null>(null);
  const compact = (anchors?.width ?? window.innerWidth) <= COMPACT_MAX;
  const cables = useMemo(() => buildCables(compact), [compact]);
  const paths = useMemo(() => (anchors ? buildPaths(anchors, cables) : null), [anchors, cables]);
  const background = (isDarkMode ? dark : light).bg;
  const maxDpr = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 1.75);

  useEffect(() => {
    // The route depends on every section's position, so mount them all before measuring.
    emit('reveal-below-fold');
    emit('mount-all');

    let timer = 0;
    let last = '';
    const measure = () => {
      const next = measureAnchors(document.documentElement.clientWidth, window.innerHeight);
      const key = JSON.stringify(next);
      if (key === last) return;
      last = key;
      setAnchors(next);
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(measure, 90);
    };
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(document.getElementById('main') ?? document.body);
    window.addEventListener('resize', schedule);
    document.fonts?.ready.then(schedule);

    const onPointer = (e: PointerEvent) => {
      scrollState.pointerActive = e.pointerType === 'mouse';
    };
    const onLeave = () => {
      scrollState.pointerActive = false;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <Frame aria-hidden="true" data-world={anchors ? 'ready' : 'loading'}>
      <Canvas
        dpr={maxDpr}
        shadows={compact ? false : 'percentage'}
        frameloop={still ? 'demand' : 'always'}
        camera={{ fov: FOV, position: [0, 0, 17] }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
        onCreated={({ gl }) => {
          // Reading the shader logs makes the browser wait for the compiler.
          gl.debug.checkShaderErrors = import.meta.env.DEV;
        }}
        eventSource={document.documentElement}
        eventPrefix="client"
        style={{ pointerEvents: 'none' }}
      >
        <fog attach="fog" args={[background, 17, 27]} />
        <Rig still={still} shadows={!compact} isDark={isDarkMode} />
        {still ? <DrawOnDemand /> : <Governor max={maxDpr} />}
        {anchors && paths && (
          <WarmUp>
            <Loom anchors={anchors} cables={cables} paths={paths} radialSegments={compact ? 7 : 11} still={still} shadows={!compact} />
            <Hardware anchors={anchors} cables={cables} paths={paths} compact={compact} still={still} isDark={isDarkMode} />
            <StrippedCable width={anchors.width} still={still} isDark={isDarkMode} />
          </WarmUp>
        )}
      </Canvas>
    </Frame>
  );
});
