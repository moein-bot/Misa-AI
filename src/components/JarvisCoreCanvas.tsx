import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { CoreState } from '../types/jarvis';

interface JarvisCoreCanvasProps {
  coreState: CoreState;
  audioEnergyRef: React.MutableRefObject<number>;
}

const _rareSapphire = new THREE.Color('#4F7CFF');
const _rareAmethyst = new THREE.Color('#8B5CF6');
const _idleAccent = new THREE.Color('#4268D6');
const _speakAccent = new THREE.Color('#6D6AFF');
const _targetAccentA = new THREE.Color();
const _targetAccentB = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createHorizonSheenTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      2,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, 'rgba(79, 124, 255, 0.20)');
    grad.addColorStop(0.28, 'rgba(139, 92, 246, 0.08)');
    grad.addColorStop(0.6, 'rgba(14, 18, 30, 0.04)');
    grad.addColorStop(1, 'rgba(4, 5, 8, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 3D Ashima Simplex Noise + Fluid Obsidian Displacement Shader
const LIQUID_ORB_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uAudio;
  uniform float uTurbulence;
  uniform vec2 uPointer;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vElevation;
  varying float vRidge;

  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fluidField(vec3 p) {
    float t = uTime * 0.28;
    vec3 q = p * 1.45 + vec3(t, -t * 0.65, t * 0.45);
    float n1 = snoise(q);
    float n2 = snoise(p * 2.85 - vec3(t * 1.3, t * 0.85, -t * 0.7) + n1 * 0.55);
    float harmonic = sin(p.y * 5.0 - uTime * 2.4) * uAudio * 0.28;
    return (n1 * 0.62 + n2 * 0.38) * (0.11 + uTurbulence * 0.08 + uAudio * 0.19) + harmonic * 0.14;
  }

  void main() {
    vec3 dir = normalize(position);
    float disp = fluidField(dir);

    // Compute smooth tangent basis for analytical perturbed normal
    vec3 upVec = abs(dir.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 tangent = normalize(cross(upVec, dir));
    vec3 bitangent = normalize(cross(dir, tangent));

    float eps = 0.035;
    vec3 pCenter = dir * (1.36 + disp);
    vec3 dT = normalize(dir + tangent * eps);
    vec3 dB = normalize(dir + bitangent * eps);
    vec3 pT = dT * (1.36 + fluidField(dT));
    vec3 pB = dB * (1.36 + fluidField(dB));

    // Subtle magnetic lean toward cursor
    vec3 pointerBias = vec3(uPointer.x * 0.05, uPointer.y * 0.05, 0.0);
    pCenter += pointerBias * smoothstep(0.0, 1.0, max(0.0, dot(dir, normalize(vec3(uPointer, 1.0)))));

    vec3 perturbedNormal = normalize(cross(pT - pCenter, pB - pCenter));
    if (dot(perturbedNormal, dir) < 0.0) {
      perturbedNormal = -perturbedNormal;
    }

    vec4 worldPos = modelMatrix * vec4(pCenter, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * perturbedNormal);
    vElevation = disp;
    vRidge = 1.0 - abs(snoise(dir * 2.6 + vec3(uTime * 0.22, -uTime * 0.18, uTime * 0.14)));

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const LIQUID_ORB_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAudio;
  uniform float uAccentBoost;
  uniform vec3 uColorSapphire;
  uniform vec3 uColorAmethyst;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vElevation;
  varying float vRidge;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = max(dot(N, V), 0.0);

    // Pure volcanic liquid obsidian base (~85% of surface remains ultra-deep mirror dark)
    vec3 obsidian = vec3(0.014, 0.017, 0.026);
    vec3 deepSlate = vec3(0.048, 0.056, 0.082);

    // Studio 3-point specular & architectural reflections
    vec3 L1 = normalize(vec3(3.2, 4.8, 4.2)); // Crisp cool-white gallery key light
    vec3 L2 = normalize(vec3(-4.5, 1.5, -2.8)); // Rare sapphire rim light
    vec3 L3 = normalize(vec3(3.0, -3.4, -2.5)); // Rare amethyst under-rim

    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    vec3 H3 = normalize(L3 + V);

    float diff1 = max(dot(N, L1), 0.0);
    float specSharp = pow(max(dot(N, H1), 0.0), 88.0);
    float specBroad = pow(max(dot(N, H1), 0.0), 16.0);
    float specRimBlue = pow(max(dot(N, H2), 0.0), 26.0);
    float specRimViolet = pow(max(dot(N, H3), 0.0), 22.0);

    // Crisp Fresnel glass-obsidian edge reflection
    float fresnel = pow(1.0 - ndotv, 3.6);
    float tightRim = pow(1.0 - ndotv, 6.0);

    // Rare caustic veins strictly along sharp fluid crests
    float veinMask = pow(clamp(vRidge, 0.0, 1.0), 9.5) * smoothstep(0.01, 0.22, vElevation + 0.14);
    float colorBlend = smoothstep(-0.65, 0.65, sin(vWorldPos.x * 1.4 - vWorldPos.y * 1.1 + uTime * 0.45));
    vec3 rareColor = mix(uColorSapphire, uColorAmethyst, colorBlend);

    // Compose liquid obsidian surface
    vec3 col = mix(obsidian, deepSlate, diff1 * 0.32 + specBroad * 0.24);

    // Studio silver-white liquid sheen
    col += vec3(0.86, 0.90, 0.98) * specSharp * 0.72;
    col += vec3(0.45, 0.50, 0.62) * fresnel * 0.26;

    // Rare blue & purple rim + caustic veins (sparingly concentrated)
    float energyGain = 0.75 + uAccentBoost * 0.95 + uAudio * 1.25;
    col += uColorSapphire * specRimBlue * (0.48 * energyGain);
    col += uColorAmethyst * specRimViolet * (0.42 * energyGain);
    col += rareColor * tightRim * (0.95 * energyGain);
    col += rareColor * veinMask * (0.85 * energyGain);

    // Subtle deep inner glow only when speaking or actively searching
    float innerPulse = pow(ndotv, 2.2) * (uAudio * 0.34 + uAccentBoost * 0.10);
    col += mix(uColorSapphire, uColorAmethyst, 0.45) * innerPulse;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Volumetric Back-Face Atmospheric Fresnel Halo
const HALO_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uIntensity;
  uniform float uTime;

  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vNormal);
    float rim = pow(clamp(0.68 - dot(N, -V), 0.0, 1.0), 3.4);
    float sweep = 0.5 + 0.5 * sin(vWorldPos.x * 1.1 + vWorldPos.y * 0.9 + uTime * 0.5);
    vec3 col = mix(uColorA, uColorB, sweep);
    gl_FragColor = vec4(col * uIntensity, rim * 0.42 * uIntensity);
  }
`;

// Deep-Space Optical Particle Field Shader (Crisp soft-disc motes)
const PARTICLES_VERTEX = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aAccent;

  uniform float uTime;
  uniform float uAudio;
  uniform float uPixelRatio;

  varying float vAccent;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float orbit = uTime * 0.055 + aPhase;
    float c = cos(orbit);
    float s = sin(orbit);
    vec3 rotated = vec3(pos.x * c - pos.z * s, pos.y + sin(uTime * 0.4 + aPhase) * 0.12, pos.x * s + pos.z * c);
    rotated *= 1.0 + uAudio * 0.06;

    vec4 mvPos = modelViewMatrix * vec4(rotated, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float distAtten = 28.0 / max(1.0, -mvPos.z);
    gl_PointSize = clamp(aScale * distAtten * uPixelRatio, 1.2, 6.5);
    vAccent = aAccent;
    vAlpha = smoothstep(14.0, 3.0, -mvPos.z) * (0.28 + 0.25 * sin(uTime * 0.9 + aPhase * 3.0));
  }
`;

const PARTICLES_FRAGMENT = /* glsl */ `
  uniform vec3 uColorSapphire;
  uniform vec3 uColorAmethyst;
  uniform float uAudio;

  varying float vAccent;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float soft = smoothstep(0.5, 0.06, d);

    vec3 silver = vec3(0.76, 0.80, 0.90);
    vec3 rare = vAccent > 0.92 ? uColorAmethyst : (vAccent > 0.84 ? uColorSapphire : silver);
    float boost = vAccent > 0.84 ? (1.1 + uAudio * 0.9) : 0.72;

    gl_FragColor = vec4(rare * boost, soft * vAlpha);
  }
`;

export function JarvisCoreCanvas({
  coreState,
  audioEnergyRef,
}: JarvisCoreCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<CoreState>(coreState);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    stateRef.current = coreState;
  }, [coreState]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => e.preventDefault();
    const onContextRestored = () => {
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040508');
    scene.fog = new THREE.FogExp2('#040508', 0.052);

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60,
    );
    camera.position.set(0, 0.28, 6.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 4.2;
    controls.maxDistance = 9.0;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.05;
    controls.target.set(0, 0.16, 0);

    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];
    const texturesToDispose: THREE.Texture[] = [];

    const singularityGroup = new THREE.Group();
    singularityGroup.position.set(0, 0.22, 0);
    scene.add(singularityGroup);

    // 1. Liquid Obsidian Ferrofluid Singularity Orb
    const orbSegments = isSoftwareGl ? 64 : 128;
    const orbGeo = new THREE.SphereGeometry(1.0, orbSegments, orbSegments);
    geometriesToDispose.push(orbGeo);

    const pointerTarget = new THREE.Vector2(0, 0);
    const pointerSmooth = new THREE.Vector2(0, 0);

    const orbMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAudio: { value: 0 },
        uTurbulence: { value: 0.25 },
        uAccentBoost: { value: 0.2 },
        uPointer: { value: pointerSmooth },
        uColorSapphire: { value: _idleAccent.clone() },
        uColorAmethyst: { value: _rareAmethyst.clone() },
      },
      vertexShader: LIQUID_ORB_VERTEX,
      fragmentShader: LIQUID_ORB_FRAGMENT,
    });
    materialsToDispose.push(orbMat);
    const orbMesh = new THREE.Mesh(orbGeo, orbMat);
    singularityGroup.add(orbMesh);

    // 2. Back-Face Volumetric Atmospheric Fresnel Corona
    const haloGeo = new THREE.SphereGeometry(1.92, 48, 48);
    geometriesToDispose.push(haloGeo);
    const haloMat = new THREE.ShaderMaterial({
      uniforms: {
        uColorA: { value: _rareSapphire.clone() },
        uColorB: { value: _rareAmethyst.clone() },
        uIntensity: { value: 0.55 },
        uTime: { value: 0 },
      },
      vertexShader: HALO_VERTEX,
      fragmentShader: HALO_FRAGMENT,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    materialsToDispose.push(haloMat);
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    singularityGroup.add(haloMesh);

    // 3. Single Whisper-Thin Optical Lensing Hairline Orbit
    const arcPoints: THREE.Vector3[] = [];
    const arcCount = 160;
    for (let i = 0; i < arcCount; i++) {
      const a = (i / arcCount) * Math.PI * 2;
      arcPoints.push(new THREE.Vector3(Math.cos(a) * 2.18, Math.sin(a) * 2.18, 0));
    }
    const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPoints);
    geometriesToDispose.push(arcGeo);
    const arcMat = new THREE.LineBasicMaterial({
      color: 0xa5b4fc,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
    });
    materialsToDispose.push(arcMat);
    const opticalArc = new THREE.LineLoop(arcGeo, arcMat);
    opticalArc.rotation.set(Math.PI * 0.43, 0.22, 0.14);
    singularityGroup.add(opticalArc);

    // 4. Deep-Space Optical Particle Field (1,350 fine motes)
    const PARTICLE_COUNT = isSoftwareGl ? 650 : 1350;
    const pPositions = new Float32Array(PARTICLE_COUNT * 3);
    const pScales = new Float32Array(PARTICLE_COUNT);
    const pPhases = new Float32Array(PARTICLE_COUNT);
    const pAccents = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const r = 2.3 + Math.pow(Math.random(), 1.25) * 7.2;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pPositions[i * 3 + 1] = r * Math.cos(phi) * 0.72;
      pPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      pScales[i] = 0.65 + Math.random() * 1.45;
      pPhases[i] = Math.random() * Math.PI * 2;
      pAccents[i] = Math.random();
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('aScale', new THREE.BufferAttribute(pScales, 1));
    particleGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhases, 1));
    particleGeo.setAttribute('aAccent', new THREE.BufferAttribute(pAccents, 1));
    geometriesToDispose.push(particleGeo);

    const particleMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAudio: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uColorSapphire: { value: _rareSapphire.clone() },
        uColorAmethyst: { value: _rareAmethyst.clone() },
      },
      vertexShader: PARTICLES_VERTEX,
      fragmentShader: PARTICLES_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    materialsToDispose.push(particleMat);
    const particleField = new THREE.Points(particleGeo, particleMat);
    scene.add(particleField);

    // 5. Subtle Grounded Studio Horizon Sheen
    const sheenTex = createHorizonSheenTexture();
    texturesToDispose.push(sheenTex);
    const floorGeo = new THREE.PlaneGeometry(8.5, 8.5);
    geometriesToDispose.push(floorGeo);
    const floorMat = new THREE.MeshBasicMaterial({
      map: sheenTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    materialsToDispose.push(floorMat);
    const floorPlane = new THREE.Mesh(floorGeo, floorMat);
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = -2.35;
    scene.add(floorPlane);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      pointerTarget.set(nx, ny);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let energySmooth = 0;
    let turbulenceSmooth = 0.25;
    let accentBoostSmooth = 0.2;
    let haloSmooth = 0.52;
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();
      const state = stateRef.current;
      const motionScale = reducedMotion ? 0.15 : 1.0;

      let targetTurb = 0.24;
      let targetAccent = 0.18;
      let targetHalo = 0.45;
      let syntheticPulse = 0;

      if (state === 'idle') {
        _targetAccentA.copy(_idleAccent);
        _targetAccentB.copy(_rareAmethyst);
        targetTurb = 0.22;
        targetAccent = 0.16;
        targetHalo = 0.42;
      } else if (state === 'listening') {
        _targetAccentA.copy(_rareSapphire);
        _targetAccentB.copy(_rareSapphire);
        targetTurb = 0.72;
        targetAccent = 0.85;
        targetHalo = 0.95;
        syntheticPulse = 0.14 + Math.abs(Math.sin(elapsed * 4.5)) * 0.16;
      } else if (state === 'searching' || state === 'thinking') {
        _targetAccentA.copy(_rareAmethyst);
        _targetAccentB.copy(_rareSapphire);
        targetTurb = 0.95;
        targetAccent = 0.92;
        targetHalo = 1.05;
        syntheticPulse = 0.16 + Math.abs(Math.sin(elapsed * 5.8)) * 0.18;
      } else if (state === 'speaking') {
        _targetAccentA.copy(_speakAccent);
        _targetAccentB.copy(_rareAmethyst);
        targetTurb = 0.65;
        targetAccent = 0.78;
        targetHalo = 0.88;
        syntheticPulse =
          0.12 +
          Math.abs(Math.sin(elapsed * 6.8)) * 0.16 +
          Math.abs(Math.cos(elapsed * 10.2)) * 0.1;
      }

      const rawAudio = Math.max(audioEnergyRef.current, syntheticPulse);
      energySmooth = THREE.MathUtils.damp(energySmooth, rawAudio, 8, delta);
      turbulenceSmooth = THREE.MathUtils.damp(turbulenceSmooth, targetTurb, 4, delta);
      accentBoostSmooth = THREE.MathUtils.damp(accentBoostSmooth, targetAccent, 4, delta);
      haloSmooth = THREE.MathUtils.damp(haloSmooth, targetHalo + energySmooth * 0.45, 5, delta);

      pointerSmooth.x = THREE.MathUtils.damp(pointerSmooth.x, pointerTarget.x, 3, delta);
      pointerSmooth.y = THREE.MathUtils.damp(pointerSmooth.y, pointerTarget.y, 3, delta);

      // Update uniforms
      orbMat.uniforms.uTime.value = elapsed * motionScale;
      orbMat.uniforms.uAudio.value = energySmooth;
      orbMat.uniforms.uTurbulence.value = turbulenceSmooth;
      orbMat.uniforms.uAccentBoost.value = accentBoostSmooth;
      orbMat.uniforms.uColorSapphire.value.lerp(_targetAccentA, Math.min(1, delta * 3.5));
      orbMat.uniforms.uColorAmethyst.value.lerp(_targetAccentB, Math.min(1, delta * 3.5));

      haloMat.uniforms.uTime.value = elapsed * motionScale;
      haloMat.uniforms.uIntensity.value = haloSmooth;
      haloMat.uniforms.uColorA.value.copy(orbMat.uniforms.uColorSapphire.value);
      haloMat.uniforms.uColorB.value.copy(orbMat.uniforms.uColorAmethyst.value);

      particleMat.uniforms.uTime.value = elapsed * motionScale;
      particleMat.uniforms.uAudio.value = energySmooth;

      // Subtle organic levitation & optical horizon precession
      singularityGroup.position.y =
        0.22 + Math.sin(elapsed * 0.95) * 0.055 * motionScale;
      orbMesh.rotation.y += delta * (0.14 + energySmooth * 0.35) * motionScale;
      opticalArc.rotation.z += delta * (0.12 + energySmooth * 0.45) * motionScale;
      opticalArc.rotation.x =
        Math.PI * 0.43 + Math.sin(elapsed * 0.35) * 0.08 * motionScale;
      arcMat.opacity = 0.1 + energySmooth * 0.24;

      floorMat.opacity = 0.42 + energySmooth * 0.32;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      controls.dispose();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [audioEnergyRef]);

  if (webglFailed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#040508]">
        <div className="w-56 h-56 rounded-full bg-gradient-to-br from-[#101423] via-[#06070B] to-[#130E24] border border-white/10 shadow-[0_0_80px_rgba(79,124,255,0.18)]" />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="w-full h-full cursor-grab active:cursor-grabbing"
      aria-label="MISA Liquid Obsidian 3D Singularity"
    />
  );
}
