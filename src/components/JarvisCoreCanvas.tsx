import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CoreState } from '../types/jarvis';

interface JarvisCoreCanvasProps {
  coreState: CoreState;
  audioEnergyRef: React.MutableRefObject<number>;
}

// Pre-allocated helpers to keep zero GC allocations inside the render loop
const _dummy = new THREE.Object3D();
const _targetColor = new THREE.Color();
const _idleSapphire = new THREE.Color('#3556B8');
const _activeSapphire = new THREE.Color('#4F7CFF');
const _rareAmethyst = new THREE.Color('#8B5CF6');
const _speakingMix = new THREE.Color('#6E6BFF');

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

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      4,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.45, 'rgba(18, 24, 48, 0.28)');
    grad.addColorStop(0.75, 'rgba(8, 9, 12, 0.06)');
    grad.addColorStop(1, 'rgba(8, 9, 12, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    renderer.shadowMap.enabled = false;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Scene & Studio Environment
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#08090C');
    scene.fog = new THREE.FogExp2('#08090C', 0.048);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80,
    );
    camera.position.set(0, 0.55, 6.7);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.minDistance = 4.5;
    controls.maxDistance = 9.5;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.target.set(0, 0.12, 0);

    // 3-Point Studio Lighting with Rare Sapphire & Amethyst Rim Accents
    const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
    keyLight.position.set(5.5, 7, 5.5);
    scene.add(keyLight);

    const hemiFill = new THREE.HemisphereLight(0xaabce0, 0x0b0c12, 0.85);
    scene.add(hemiFill);

    const sapphireRim = new THREE.DirectionalLight(0x4f7cff, 1.35);
    sapphireRim.position.set(-5.5, 2.2, -5.5);
    scene.add(sapphireRim);

    const amethystRim = new THREE.PointLight(0x8b5cf6, 1.1, 14, 2);
    amethystRim.position.set(3.8, -2.5, -3.5);
    scene.add(amethystRim);

    // Composite Procedural 3D Sculpture Group
    const coreRoot = new THREE.Group();
    coreRoot.position.set(0, 0.18, 0);
    scene.add(coreRoot);

    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];
    const texturesToDispose: THREE.Texture[] = [];

    // 1. Primary Faceted Obsidian-Titanium Core
    const coreGeo = new THREE.IcosahedronGeometry(0.96, 1);
    geometriesToDispose.push(coreGeo);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x131620,
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      flatShading: true,
      emissive: new THREE.Color('#131F44'),
      emissiveIntensity: 0.28,
    });
    materialsToDispose.push(coreMat);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreRoot.add(coreMesh);

    // 2. Inner Rare Accent Energy Nucleus
    const nucleusGeo = new THREE.OctahedronGeometry(0.56, 0);
    geometriesToDispose.push(nucleusGeo);
    const nucleusMat = new THREE.MeshStandardMaterial({
      color: 0x4f7cff,
      emissive: new THREE.Color('#4F7CFF'),
      emissiveIntensity: 0.95,
      metalness: 0.3,
      roughness: 0.2,
      flatShading: true,
    });
    materialsToDispose.push(nucleusMat);
    const nucleusMesh = new THREE.Mesh(nucleusGeo, nucleusMat);
    coreRoot.add(nucleusMesh);

    // 3. Suspended Geodesic Hairline Lattice + Translucent Optical Cage
    const cageBaseGeo = new THREE.IcosahedronGeometry(1.36, 1);
    const cageEdgesGeo = new THREE.EdgesGeometry(cageBaseGeo);
    geometriesToDispose.push(cageBaseGeo, cageEdgesGeo);

    const cageLineMat = new THREE.LineBasicMaterial({
      color: 0xd5dbe8,
      transparent: true,
      opacity: 0.16,
    });
    materialsToDispose.push(cageLineMat);
    const cageLines = new THREE.LineSegments(cageEdgesGeo, cageLineMat);
    coreRoot.add(cageLines);

    const glassShellMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6ecff,
      metalness: 0.05,
      roughness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.85,
      thickness: 0.4,
      ior: 1.48,
      transparent: true,
      opacity: isSoftwareGl ? 0.09 : 0.24,
      depthWrite: false,
    });
    materialsToDispose.push(glassShellMat);
    const glassShell = new THREE.Mesh(cageBaseGeo, glassShellMat);
    glassShell.renderOrder = 4;
    coreRoot.add(glassShell);

    // 4. Machined Satin Titanium Equatorial Ring + 4 Micro Calibration Tabs
    const innerRingGroup = new THREE.Group();
    const innerRingGeo = new THREE.TorusGeometry(1.82, 0.018, 18, 120);
    geometriesToDispose.push(innerRingGeo);
    const titaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0xadb5c7,
      metalness: 0.94,
      roughness: 0.18,
      clearcoat: 0.4,
    });
    materialsToDispose.push(titaniumMat);
    const innerRing = new THREE.Mesh(innerRingGeo, titaniumMat);
    innerRingGroup.add(innerRing);

    const tabGeo = new THREE.BoxGeometry(0.11, 0.045, 0.045);
    geometriesToDispose.push(tabGeo);
    const tabMat = new THREE.MeshStandardMaterial({
      color: 0x3b4152,
      metalness: 0.72,
      roughness: 0.48,
    });
    materialsToDispose.push(tabMat);
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const tab = new THREE.Mesh(tabGeo, tabMat);
      tab.position.set(Math.cos(angle) * 1.82, Math.sin(angle) * 1.82, 0);
      tab.rotation.z = angle;
      innerRingGroup.add(tab);
    }

    // Rare Sapphire Arc Filament mounted along inner ring
    const sapphireArcGeo = new THREE.TorusGeometry(
      1.82,
      0.027,
      16,
      56,
      Math.PI * 0.42,
    );
    geometriesToDispose.push(sapphireArcGeo);
    const sapphireArcMat = new THREE.MeshStandardMaterial({
      color: 0x4f7cff,
      emissive: new THREE.Color('#4F7CFF'),
      emissiveIntensity: 1.25,
      metalness: 0.2,
      roughness: 0.15,
    });
    materialsToDispose.push(sapphireArcMat);
    const sapphireArc = new THREE.Mesh(sapphireArcGeo, sapphireArcMat);
    sapphireArc.rotation.z = 0.35;
    innerRingGroup.add(sapphireArc);
    innerRingGroup.rotation.set(0.45, 0.15, 0);
    coreRoot.add(innerRingGroup);

    // 5. Matte Dark Graphite Outer Gimbal Ring + Rare Amethyst Arc Filament
    const outerRingGroup = new THREE.Group();
    const outerRingGeo = new THREE.TorusGeometry(2.18, 0.013, 16, 128);
    geometriesToDispose.push(outerRingGeo);
    const graphiteMat = new THREE.MeshStandardMaterial({
      color: 0x363b48,
      metalness: 0.42,
      roughness: 0.62,
    });
    materialsToDispose.push(graphiteMat);
    const outerRing = new THREE.Mesh(outerRingGeo, graphiteMat);
    outerRingGroup.add(outerRing);

    const amethystArcGeo = new THREE.TorusGeometry(
      2.18,
      0.024,
      16,
      48,
      Math.PI * 0.3,
    );
    geometriesToDispose.push(amethystArcGeo);
    const amethystArcMat = new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      emissive: new THREE.Color('#8B5CF6'),
      emissiveIntensity: 1.1,
      metalness: 0.25,
      roughness: 0.2,
    });
    materialsToDispose.push(amethystArcMat);
    const amethystArc = new THREE.Mesh(amethystArcGeo, amethystArcMat);
    amethystArc.rotation.z = Math.PI + 0.6;
    outerRingGroup.add(amethystArc);
    outerRingGroup.rotation.set(-0.55, 0.35, 0.2);
    coreRoot.add(outerRingGroup);

    // 6. Instanced Minimal Orbital Micro-Nodes
    const NODE_COUNT = 78;
    const nodeGeo = new THREE.OctahedronGeometry(0.024, 0);
    geometriesToDispose.push(nodeGeo);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.8,
      roughness: 0.25,
      emissive: new THREE.Color('#3B5BDB'),
      emissiveIntensity: 0.22,
    });
    materialsToDispose.push(nodeMat);
    const instancedNodes = new THREE.InstancedMesh(nodeGeo, nodeMat, NODE_COUNT);
    instancedNodes.frustumCulled = false;

    const nodeMeta: Array<{
      radius: number;
      theta: number;
      phi: number;
      speed: number;
      scale: number;
    }> = [];
    for (let i = 0; i < NODE_COUNT; i++) {
      const golden = Math.acos(1 - (2 * (i + 0.5)) / NODE_COUNT);
      const azimuth = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 2.48 + (i % 5) * 0.14;
      const scale = 0.7 + ((i * 19) % 10) * 0.08;
      nodeMeta.push({
        radius,
        theta: azimuth,
        phi: golden,
        speed: 0.08 + (i % 4) * 0.025,
        scale,
      });

      _dummy.position.set(
        radius * Math.sin(golden) * Math.cos(azimuth),
        radius * Math.cos(golden),
        radius * Math.sin(golden) * Math.sin(azimuth),
      );
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      instancedNodes.setMatrixAt(i, _dummy.matrix);
    }
    instancedNodes.instanceMatrix.needsUpdate = true;
    instancedNodes.computeBoundingSphere();
    coreRoot.add(instancedNodes);

    // 7. Grounded Architectural Studio Contact Shadow + Horizon Ring
    const shadowTex = createContactShadowTexture();
    texturesToDispose.push(shadowTex);
    const shadowGeo = new THREE.PlaneGeometry(5.8, 5.8);
    geometriesToDispose.push(shadowGeo);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    materialsToDispose.push(shadowMat);
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -2.35;
    scene.add(shadowPlane);

    const floorRingGeo = new THREE.RingGeometry(2.38, 2.4, 96);
    geometriesToDispose.push(floorRingGeo);
    const floorRingMat = new THREE.MeshBasicMaterial({
      color: 0x262a36,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    materialsToDispose.push(floorRingMat);
    const floorRing = new THREE.Mesh(floorRingGeo, floorRingMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = -2.33;
    scene.add(floorRing);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Smooth runtime animation parameters
    let speedFactor = 1;
    let energySmooth = 0;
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

      // Target dynamics per assistant state
      let targetSpeed = 1.0;
      let targetEmissive = 0.85;
      let targetAmethystIntensity = 0.85;
      let syntheticPulse = 0;

      if (state === 'idle') {
        _targetColor.copy(_idleSapphire);
        targetSpeed = 0.85;
        targetEmissive = 0.65;
        targetAmethystIntensity = 0.65;
      } else if (state === 'listening') {
        _targetColor.copy(_activeSapphire);
        targetSpeed = 2.1;
        targetEmissive = 1.85;
        targetAmethystIntensity = 0.9;
        syntheticPulse = 0.18 + Math.abs(Math.sin(elapsed * 5.2)) * 0.22;
      } else if (state === 'searching' || state === 'thinking') {
        _targetColor.copy(_rareAmethyst);
        targetSpeed = 3.1;
        targetEmissive = 2.05;
        targetAmethystIntensity = 2.1;
        syntheticPulse = 0.14 + Math.abs(Math.sin(elapsed * 4.0)) * 0.18;
      } else if (state === 'speaking') {
        _targetColor.copy(_speakingMix);
        targetSpeed = 1.85;
        targetEmissive = 1.65;
        targetAmethystIntensity = 1.5;
        syntheticPulse =
          0.16 +
          Math.abs(Math.sin(elapsed * 7.5)) * 0.2 +
          Math.abs(Math.cos(elapsed * 11.3)) * 0.14;
      }

      const liveEnergy = Math.max(audioEnergyRef.current, syntheticPulse);
      energySmooth = THREE.MathUtils.damp(energySmooth, liveEnergy, 7, delta);
      speedFactor = THREE.MathUtils.damp(speedFactor, targetSpeed, 4, delta);

      const motionScale = reducedMotion ? 0.12 : 1;

      // Smooth damped rotations & breathing
      coreMesh.rotation.y += delta * 0.22 * speedFactor * motionScale;
      coreMesh.rotation.x += delta * 0.09 * speedFactor * motionScale;

      const coreScale = 1 + Math.sin(elapsed * 1.6) * 0.018 * motionScale + energySmooth * 0.14;
      coreMesh.scale.setScalar(coreScale);

      nucleusMesh.rotation.y -= delta * 0.55 * speedFactor * motionScale;
      nucleusMesh.rotation.z += delta * 0.32 * speedFactor * motionScale;
      nucleusMesh.scale.setScalar(0.95 + energySmooth * 0.35);

      cageLines.rotation.y -= delta * 0.11 * speedFactor * motionScale;
      cageLines.rotation.x += delta * 0.05 * speedFactor * motionScale;
      glassShell.rotation.copy(cageLines.rotation);
      const cageScale = 1 + energySmooth * 0.07;
      cageLines.scale.setScalar(cageScale);
      glassShell.scale.setScalar(cageScale);

      innerRingGroup.rotation.z += delta * 0.38 * speedFactor * motionScale;
      innerRingGroup.rotation.x =
        0.45 + Math.sin(elapsed * 0.45) * 0.14 * motionScale;

      outerRingGroup.rotation.z -= delta * 0.24 * speedFactor * motionScale;
      outerRingGroup.rotation.y += delta * 0.14 * speedFactor * motionScale;

      // Subtle color & rare emissive transitions
      nucleusMat.emissive.lerp(_targetColor, Math.min(1, delta * 4));
      nucleusMat.color.lerp(_targetColor, Math.min(1, delta * 4));
      nucleusMat.emissiveIntensity = THREE.MathUtils.damp(
        nucleusMat.emissiveIntensity,
        targetEmissive + energySmooth * 1.2,
        6,
        delta,
      );

      sapphireArcMat.emissiveIntensity = THREE.MathUtils.damp(
        sapphireArcMat.emissiveIntensity,
        state === 'listening' ? 2.2 : 1.05 + energySmooth * 0.7,
        5,
        delta,
      );
      amethystArcMat.emissiveIntensity = THREE.MathUtils.damp(
        amethystArcMat.emissiveIntensity,
        targetAmethystIntensity + energySmooth * 0.6,
        5,
        delta,
      );
      amethystRim.intensity = THREE.MathUtils.damp(
        amethystRim.intensity,
        state === 'searching' || state === 'thinking' ? 2.1 : 1.0,
        4,
        delta,
      );

      // Gentle float & orbital node motion
      coreRoot.position.y = 0.18 + Math.sin(elapsed * 1.1) * 0.06 * motionScale;

      if (!reducedMotion) {
        const nodeSpin = elapsed * 0.12 * (0.7 + speedFactor * 0.3);
        for (let i = 0; i < NODE_COUNT; i++) {
          const m = nodeMeta[i];
          const a = m.theta + nodeSpin * m.speed * 4;
          const r = m.radius + energySmooth * 0.18;
          _dummy.position.set(
            r * Math.sin(m.phi) * Math.cos(a),
            r * Math.cos(m.phi),
            r * Math.sin(m.phi) * Math.sin(a),
          );
          _dummy.scale.setScalar(m.scale * (1 + energySmooth * 0.3));
          _dummy.updateMatrix();
          instancedNodes.setMatrixAt(i, _dummy.matrix);
        }
        instancedNodes.instanceMatrix.needsUpdate = true;
      }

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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      controls.dispose();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [audioEnergyRef]);

  if (webglFailed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#08090C]">
        <div className="relative w-56 h-56 rounded-full border border-white/10 flex items-center justify-center bg-[#111318]">
          <div className="w-32 h-32 rounded-full border border-[#4F7CFF]/50 flex items-center justify-center">
            <div className="w-16 h-16 rounded-full border border-[#8B5CF6]/60 bg-[#4F7CFF]/15" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="w-full h-full cursor-grab active:cursor-grabbing"
      aria-label="Interactive 3D JARVIS core"
    />
  );
}
