/**
 * Standard PBR material whose vertices are placed by the path textures.
 * The same patch drives the depth material, so shadows follow the cables.
 */
import * as THREE from 'three';
import { RINGS, SPLIT_RING } from './paths';

export type CableUniforms = ReturnType<typeof createUniforms>;

export function createUniforms(count: number) {
  return {
    uPos: { value: null as THREE.DataTexture | null },
    uNor: { value: null as THREE.DataTexture | null },
    uPrint: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uComb: { value: 0 },
    uSway: { value: 1 },
    uPointer: { value: new THREE.Vector3(0, 999, 0) },
    uTail: { value: new Float32Array(count) },
    uHeat: { value: new Float32Array(count) },
    uRadius: { value: new Float32Array(count) },
    /** 1 or -1: which way the legend reads, so it is upright on cables that run right to left. */
    uRead: { value: new Float32Array(count).fill(1) },
    uColor: { value: Array.from({ length: count }, () => new THREE.Color()) },
  };
}

const header = (count: number) => /* glsl */ `
  #define RINGS ${RINGS}
  #define SPLIT ${SPLIT_RING}
  #define CABLES ${count}
  attribute float aRing;
  attribute vec2 aCircle;
  uniform highp sampler2D uPos;
  uniform highp sampler2D uNor;
  uniform float uTime, uComb, uSway;
  uniform vec3 uPointer;
  uniform float uTail[CABLES];
  uniform float uRadius[CABLES];

  float blendFor(int ring, int id) {
    if (ring >= SPLIT) return uTail[id];
    // Strands leave the tangle one after another, not all at once.
    float order = fract(float(id) * 0.618);
    return smoothstep(order * 0.45, order * 0.45 + 0.55, uComb);
  }

  vec4 pathAt(int ring, int id) {
    int r = clamp(ring, 0, RINGS - 1);
    vec4 p = mix(texelFetch(uPos, ivec2(r, id * 2), 0), texelFetch(uPos, ivec2(r, id * 2 + 1), 0), blendFor(ring, id));
    float loose = 1.0 - smoothstep(${(SPLIT_RING * 0.62).toFixed(1)}, ${(SPLIT_RING * 0.8).toFixed(1)}, float(ring));
    // Idle drift, strongest while tangled.
    float ph = float(id) * 1.7 + p.w * 0.35;
    p.xyz += vec3(sin(uTime * 0.45 + ph), cos(uTime * 0.38 + ph * 1.3), sin(uTime * 0.3 + ph * 0.7)) * 0.07 * loose * uSway;
    // The pointer pushes cables aside.
    vec2 d = p.xy - uPointer.xy;
    float push = exp(-dot(d, d) / 1.6) * mix(0.12, 0.75, loose) * uPointer.z;
    p.xy += d / (length(d) + 0.35) * push;
    p.z += push * 0.5;
    return p;
  }
`;

const place = /* glsl */ `
  int cable = gl_InstanceID;
  int ring = int(aRing + 0.5);
  vec4 here = pathAt(ring, cable);
  vec3 along = normalize(pathAt(ring + 1, cable).xyz - pathAt(ring - 1, cable).xyz + vec3(0.0, -1e-5, 0.0));
  vec3 n0 = mix(texelFetch(uNor, ivec2(ring, cable * 2), 0).xyz, texelFetch(uNor, ivec2(ring, cable * 2 + 1), 0).xyz, blendFor(ring, cable));
  n0 = normalize(n0 - along * dot(n0, along) + vec3(1e-5));
  vec3 radial = n0 * aCircle.x + cross(along, n0) * aCircle.y;
`;

function patchVertex(shader: { vertexShader: string; uniforms: Record<string, THREE.IUniform> }, uniforms: CableUniforms, count: number, colour: boolean) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>\n${header(count)}\n${colour ? 'uniform vec3 uColor[CABLES];\nuniform float uHeat[CABLES];\nuniform float uRead[CABLES];\nvarying vec3 vCable;\nvarying vec4 vAlong;' : ''}`,
    )
    .replace('#include <begin_vertex>', `${colour ? '' : place}\nvec3 transformed = here.xyz + radial * uRadius[cable];\n${
      colour ? 'vCable = uColor[cable];\nvAlong = vec4(here.w, position.x, uHeat[cable], uRead[cable]);' : ''
    }`);
  if (colour) {
    shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `${place}\nvec3 objectNormal = radial;`);
  }
}

export function createCableMaterials(uniforms: CableUniforms, count: number) {
  const material = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  material.onBeforeCompile = (shader) => {
    patchVertex(shader, uniforms, count, true);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uPrint;\nuniform float uTime;\nvarying vec3 vCable;\nvarying vec4 vAlong;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        diffuseColor.rgb = vCable;
        // Jacket legend, printed on two sides like real cable.
        float side = mod(vAlong.y + 1.5708, 3.14159) - 1.5708;
        vec2 legend = vec2(vAlong.x * 0.28 * vAlong.w, 0.5 - side / 1.3 * vAlong.w);
        float ink = texture2D(uPrint, legend).a * step(abs(side), 0.6);
        float light = dot(vCable, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(step(light, 0.42)) * 0.92 + 0.02, ink * 0.66);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        // Traffic: short packets of light, busier on the cable being looked at.
        float packet = pow(max(0.0, sin(vAlong.x * 0.9 - uTime * 3.2)), 24.0);
        totalEmissiveRadiance += (vCable * 0.7 + 0.3) * packet * vAlong.z;`,
      );
  };

  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => patchVertex(shader, uniforms, count, false);
  return { material, depth };
}

/** The legend that repeats along every jacket. */
export function createPrintTexture(text: string): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fff';
    ctx.font = '700 46px Archivo, Arial, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 12, 34, 2024);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}
