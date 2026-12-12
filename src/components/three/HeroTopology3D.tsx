import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Activity, AlertTriangle, ShieldCheck } from 'lucide-react';

export type SimMode = 'nominal' | 'cascade' | 'isolated';

interface ServiceNodeSpec {
  id: string;
  label: string;
  role: string;
  pos: [number, number, number];
  latencyMs: number;
  errorPct: number;
  isRootCause?: boolean;
  cascadeOrder: number; // 0 = root trigger, 1..3 = downstream
}

const SERVICE_SPECS: ServiceNodeSpec[] = [
  { id: 'postgres-primary', label: 'postgres-primary', role: 'Primary Store', pos: [-3.4, -0.7, 1.8], latencyMs: 940, errorPct: 22.0, isRootCause: true, cascadeOrder: 0 },
  { id: 'order-engine', label: 'order-engine', role: 'Core Service', pos: [-1.4, 0.85, 2.7], latencyMs: 5200, errorPct: 66.7, cascadeOrder: 1 },
  { id: 'payment-ledger', label: 'payment-ledger', role: 'Settlement', pos: [2.2, 0.65, 2.5], latencyMs: 4120, errorPct: 50.0, cascadeOrder: 2 },
  { id: 'edge-gateway', label: 'edge-gateway', role: 'Ingress Edge', pos: [0.2, 1.85, 3.2], latencyMs: 5005, errorPct: 40.0, cascadeOrder: 3 },
  { id: 'redis-cache', label: 'redis-cache', role: 'Hot Cache', pos: [-3.2, 1.1, -1.6], latencyMs: 140, errorPct: 12.0, cascadeOrder: 2 },
  { id: 'kafka-bus', label: 'kafka-bus', role: 'Event Stream', pos: [3.3, -0.45, -1.2], latencyMs: 65, errorPct: 0.4, cascadeOrder: 4 },
  { id: 'auth-service', label: 'auth-service', role: 'Identity', pos: [1.6, 1.5, -2.6], latencyMs: 24, errorPct: 0.1, cascadeOrder: 4 },
  { id: 'notification-worker', label: 'notification-worker', role: 'Async Worker', pos: [-0.8, -1.1, -2.9], latencyMs: 1920, errorPct: 35.0, cascadeOrder: 3 },
];

const LINK_PAIRS: Array<[string, string]> = [
  ['edge-gateway', 'order-engine'],
  ['order-engine', 'postgres-primary'],
  ['order-engine', 'redis-cache'],
  ['payment-ledger', 'order-engine'],
  ['notification-worker', 'order-engine'],
  ['edge-gateway', 'auth-service'],
  ['payment-ledger', 'kafka-bus'],
];

// Pre-allocated math helpers outside render loop
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _color = new THREE.Color();

interface HeroTopology3DProps {
  theme: 'dark' | 'light';
  initialMode?: SimMode;
  compact?: boolean;
  onSelectService?: (serviceId: string) => void;
}

export const HeroTopology3D: React.FC<HeroTopology3DProps> = ({
  theme,
  initialMode = 'cascade',
  compact = false,
  onSelectService,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [simMode, setSimMode] = useState<SimMode>(initialMode);
  const [hoveredSpec, setHoveredSpec] = useState<ServiceNodeSpec | null>(null);
  const [selectedSpec, setSelectedSpec] = useState<ServiceNodeSpec | null>(SERVICE_SPECS[0]);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const simModeRef = useRef<SimMode>(simMode);
  const explodeRef = useRef<number>(0);
  const themeRef = useRef<'dark' | 'light'>(theme);
  const onSelectRef = useRef(onSelectService);

  useEffect(() => {
    simModeRef.current = simMode;
  }, [simMode]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    onSelectRef.current = onSelectService;
  }, [onSelectService]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!probeGl) {
      setWebglUnavailable(true);
      return;
    }

    const isSoftwareGl = (() => {
      const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probeGl.RENDERER;
      const gpu = String(probeGl.getParameter(param) ?? '');
      probeGl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    const darkBg = new THREE.Color(0x060911);
    const lightBg = new THREE.Color(0xf1f5f9);
    scene.background = themeRef.current === 'dark' ? darkBg.clone() : lightBg.clone();
    scene.fog = new THREE.FogExp2(themeRef.current === 'dark' ? 0x060911 : 0xf1f5f9, 0.045);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 3.6, 10.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const onContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // 3-point balanced studio lighting + hemisphere fill
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
    keyLight.position.set(6, 9, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-7, 4, -6);
    scene.add(rimLight);

    const corePointLight = new THREE.PointLight(0x06b6d4, 2.2, 12);
    corePointLight.position.set(0, 0.6, 0);
    scene.add(corePointLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 6.2;
    controls.maxDistance = 15.5;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.autoRotate = !isSoftwareGl && !prefersReducedMotion;
    controls.autoRotateSpeed = 0.45;

    // Ground architectural grid + contact shadow disc
    const gridGroup = new THREE.Group();
    gridGroup.position.y = -2.1;
    const gridHelper = new THREE.GridHelper(18, 24, 0x1e293b, 0x0f172a);
    gridHelper.position.y = 0.02;
    gridGroup.add(gridHelper);

    const basePlane = new THREE.Mesh(
      new THREE.CircleGeometry(7.5, 48),
      new THREE.MeshStandardMaterial({
        color: 0x0b1120,
        roughness: 0.85,
        metalness: 0.2,
        transparent: true,
        opacity: 0.72,
      })
    );
    basePlane.rotation.x = -Math.PI / 2;
    basePlane.receiveShadow = true;
    gridGroup.add(basePlane);
    scene.add(gridGroup);

    // Composite AI Intelligence Core (5 distinct parts)
    const aiCoreGroup = new THREE.Group();
    aiCoreGroup.position.set(0, 0.35, 0);

    const innerCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.9,
      roughness: 0.18,
      metalness: 0.35,
      clearcoat: 1.0,
    });
    const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 1), innerCoreMat);
    aiCoreGroup.add(innerCore);

    const shellCageMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.9,
      wireframe: true,
    });
    const shellCage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), shellCageMat);
    aiCoreGroup.add(shellCage);

    const gyroMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.92,
    });
    const gyroRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.032, 16, 64), gyroMat);
    gyroRing1.rotation.x = Math.PI * 0.32;
    aiCoreGroup.add(gyroRing1);

    const gyroRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.024, 16, 64),
      new THREE.MeshStandardMaterial({
        color: 0x8b5cf6,
        emissive: 0x6d28d9,
        emissiveIntensity: 0.45,
        roughness: 0.28,
        metalness: 0.88,
      })
    );
    gyroRing2.rotation.y = Math.PI * 0.4;
    aiCoreGroup.add(gyroRing2);

    const pedestalMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.85, 0.22, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.85 })
    );
    pedestalMesh.position.y = -1.25;
    aiCoreGroup.add(pedestalMesh);

    scene.add(aiCoreGroup);

    // Build Composite Microservice Nodes
    interface NodeRuntime {
      spec: ServiceNodeSpec;
      group: THREE.Group;
      basePos: THREE.Vector3;
      beaconMat: THREE.MeshStandardMaterial;
      ringMat: THREE.MeshStandardMaterial;
      hitProxy: THREE.Mesh;
    }

    const nodeRuntimes = new Map<string, NodeRuntime>();
    const clickableMeshes: THREE.Object3D[] = [];

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.82,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.22,
      metalness: 0.9,
    });

    for (const spec of SERVICE_SPECS) {
      const group = new THREE.Group();
      const basePos = new THREE.Vector3(...spec.pos);
      group.position.copy(basePos);

      // Part 1: Hexagonal chassis
      const chassis = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.22, 6), plinthMat);
      chassis.castShadow = !isSoftwareGl;
      chassis.receiveShadow = !isSoftwareGl;
      group.add(chassis);

      // Part 2: Upper metallic cap
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.14, 6), capMat);
      cap.position.y = 0.17;
      group.add(cap);

      // Part 3: Emissive status ring
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.4,
      });
      const statusRing = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.025, 12, 32), ringMat);
      statusRing.rotation.x = Math.PI / 2;
      statusRing.position.y = 0.08;
      group.add(statusRing);

      // Part 4: Vertical crystal telemetry beacon
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.9,
        roughness: 0.15,
        metalness: 0.3,
      });
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), beaconMat);
      beacon.position.y = 0.42;
      group.add(beacon);

      // Simplified invisible raycast proxy on layer 1
      const hitProxy = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitProxy.layers.set(1);
      hitProxy.userData.spec = spec;
      group.add(hitProxy);
      clickableMeshes.push(hitProxy);

      scene.add(group);
      nodeRuntimes.set(spec.id, { spec, group, basePos, beaconMat, ringMat, hitProxy });
    }

    // Build Curved Data Stream Conduits + Core Telemetry Links
    interface LinkCurve {
      curve: THREE.CatmullRomCurve3;
      tubeMat: THREE.MeshStandardMaterial;
      fromSpec: ServiceNodeSpec;
      toSpec?: ServiceNodeSpec;
      isCoreLink: boolean;
    }

    const linkCurves: LinkCurve[] = [];

    for (const [srcId, dstId] of LINK_PAIRS) {
      const src = nodeRuntimes.get(srcId);
      const dst = nodeRuntimes.get(dstId);
      if (!src || !dst) continue;
      const mid = src.basePos.clone().add(dst.basePos).multiplyScalar(0.5);
      mid.y += 0.45;
      const curve = new THREE.CatmullRomCurve3([src.basePos.clone(), mid, dst.basePos.clone()]);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.022, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.25,
        roughness: 0.35,
        metalness: 0.6,
        transparent: true,
        opacity: 0.78,
      });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      scene.add(tube);
      linkCurves.push({ curve, tubeMat, fromSpec: src.spec, toSpec: dst.spec, isCoreLink: false });
    }

    // Also subtle links from each node into the central AI Core
    for (const rt of nodeRuntimes.values()) {
      const mid = rt.basePos.clone().multiplyScalar(0.5);
      mid.y += 0.35;
      const curve = new THREE.CatmullRomCurve3([
        rt.basePos.clone(),
        mid,
        aiCoreGroup.position.clone(),
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.012, 6, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x8b5cf6,
        emissiveIntensity: 0.18,
        roughness: 0.4,
        metalness: 0.5,
        transparent: true,
        opacity: 0.45,
      });
      scene.add(new THREE.Mesh(tubeGeo, tubeMat));
      linkCurves.push({ curve, tubeMat, fromSpec: rt.spec, isCoreLink: true });
    }

    // InstancedMesh animated data packets along conduits
    const particlesPerLink = 3;
    const totalPackets = linkCurves.length * particlesPerLink;
    const packetGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const packetMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const packetMesh = new THREE.InstancedMesh(packetGeo, packetMat, totalPackets);
    packetMesh.frustumCulled = false;
    scene.add(packetMesh);

    // Raycasting & subtle pointer parallax
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2(99, 99);
    let lastHoverTime = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const spec = hits[0].object.userData.spec as ServiceNodeSpec;
        setHoveredSpec(spec);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoveredSpec(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const spec = hits[0].object.userData.spec as ServiceNodeSpec;
        setSelectedSpec(spec);
        onSelectRef.current?.(spec.id);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onClick);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Pre-warm shader programs on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    let currentExplode = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const mode = simModeRef.current;
      const isDark = themeRef.current === 'dark';

      // Sync theme background & fog smoothly
      const targetBg = isDark ? darkBg : lightBg;
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(targetBg, 0.14);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(targetBg, 0.14);
      }
      basePlane.material.color.setHex(isDark ? 0x0b1120 : 0xe2e8f0);
      hemiLight.groundColor.setHex(isDark ? 0x0f172a : 0xcbd5e1);

      // Exponentially damp exploded tier factor
      currentExplode = THREE.MathUtils.damp(currentExplode, explodeRef.current, 6, delta);

      if (!prefersReducedMotion) {
        innerCore.rotation.y += delta * 0.45;
        innerCore.rotation.x += delta * 0.22;
        shellCage.rotation.y -= delta * 0.25;
        gyroRing1.rotation.z += delta * 0.55;
        gyroRing2.rotation.x -= delta * 0.42;
      }

      // Core color reflects simulation mode
      if (mode === 'cascade') {
        innerCoreMat.color.setHex(0xf43f5e);
        innerCoreMat.emissive.setHex(0xe11d48);
        corePointLight.color.setHex(0xf43f5e);
      } else if (mode === 'isolated') {
        innerCoreMat.color.setHex(0x8b5cf6);
        innerCoreMat.emissive.setHex(0x7c3aed);
        corePointLight.color.setHex(0x8b5cf6);
      } else {
        innerCoreMat.color.setHex(0x06b6d4);
        innerCoreMat.emissive.setHex(0x0891b2);
        corePointLight.color.setHex(0x06b6d4);
      }

      const cascadeWave = (elapsed * 0.75) % 4.5;

      // Update microservice nodes
      for (const rt of nodeRuntimes.values()) {
        const floatY = prefersReducedMotion ? 0 : Math.sin(elapsed * 1.4 + rt.spec.cascadeOrder) * 0.08;
        const radialOffset = currentExplode * 1.35;
        _vec3A.copy(rt.basePos).normalize().multiplyScalar(radialOffset);
        rt.group.position.set(
          rt.basePos.x + _vec3A.x,
          rt.basePos.y + floatY + (rt.spec.isRootCause ? -currentExplode * 0.45 : currentExplode * 0.35),
          rt.basePos.z + _vec3A.z
        );

        let targetColorHex = isDark ? 0x06b6d4 : 0x2563eb;
        let emissiveHex = isDark ? 0x0891b2 : 0x1d4ed8;
        let pulseBoost = 0.75;

        if (mode === 'cascade') {
          const hit = cascadeWave >= rt.spec.cascadeOrder * 0.75 && rt.spec.cascadeOrder <= 3;
          if (rt.spec.isRootCause || hit) {
            targetColorHex = rt.spec.cascadeOrder <= 1 ? 0xf43f5e : 0xf59e0b;
            emissiveHex = rt.spec.cascadeOrder <= 1 ? 0xe11d48 : 0xd97706;
            pulseBoost = 1.15 + Math.sin(elapsed * 5) * 0.3;
          }
        } else if (mode === 'isolated') {
          if (rt.spec.isRootCause) {
            targetColorHex = 0xf43f5e;
            emissiveHex = 0xe11d48;
            pulseBoost = 1.3;
          } else {
            targetColorHex = 0x10b981;
            emissiveHex = 0x059669;
            pulseBoost = 0.7;
          }
        }

        rt.beaconMat.color.setHex(targetColorHex);
        rt.beaconMat.emissive.setHex(emissiveHex);
        rt.beaconMat.emissiveIntensity = pulseBoost;
        rt.ringMat.color.setHex(targetColorHex);
        rt.ringMat.emissive.setHex(emissiveHex);
      }

      // Update instanced data packets along curves
      let instanceIdx = 0;
      for (let i = 0; i < linkCurves.length; i++) {
        const lc = linkCurves[i];
        const isFaultLink =
          mode === 'cascade' &&
          !lc.isCoreLink &&
          (lc.fromSpec.cascadeOrder <= 2 || (lc.toSpec && lc.toSpec.cascadeOrder <= 2));

        if (mode === 'cascade' && isFaultLink) {
          lc.tubeMat.emissive.setHex(0xf43f5e);
          lc.tubeMat.emissiveIntensity = 0.65;
        } else if (mode === 'isolated' && lc.isCoreLink && lc.fromSpec.isRootCause) {
          lc.tubeMat.emissive.setHex(0xf43f5e);
          lc.tubeMat.emissiveIntensity = 0.9;
        } else {
          lc.tubeMat.emissive.setHex(lc.isCoreLink ? 0x8b5cf6 : isDark ? 0x06b6d4 : 0x2563eb);
          lc.tubeMat.emissiveIntensity = lc.isCoreLink ? 0.22 : 0.35;
        }

        const speed = prefersReducedMotion ? 0.05 : isFaultLink ? 0.55 : 0.26;
        for (let p = 0; p < particlesPerLink; p++) {
          const t = ((elapsed * speed + p / particlesPerLink + i * 0.13) % 1 + 1) % 1;
          lc.curve.getPointAt(t, _vec3B);
          _mat4.compose(_vec3B, _quat, _scale);
          packetMesh.setMatrixAt(instanceIdx, _mat4);
          if (isFaultLink) {
            _color.setHex(0xfb7185);
          } else if (lc.isCoreLink) {
            _color.setHex(0xa78bfa);
          } else {
            _color.setHex(isDark ? 0x22d3ee : 0x3b82f6);
          }
          packetMesh.setColorAt(instanceIdx, _color);
          instanceIdx++;
        }
      }
      packetMesh.instanceMatrix.needsUpdate = true;
      if (packetMesh.instanceColor) packetMesh.instanceColor.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      envTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div className="relative w-full h-full min-h-[400px] rounded-2xl border border-[var(--line)] bg-[var(--surface-card)] flex flex-col items-center justify-center p-8 text-center">
        <Activity className="w-8 h-8 text-blue-600 dark:text-[#fd9c36] mb-3" />
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#f4f1eb]">
          3D Service Map
        </h3>
        <p className="text-xs text-slate-600 dark:text-[#9ca3af] max-w-sm mt-1.5">
          3D graphics are disabled in this browser. Use the 2D Service Map inside the workspace instead.
        </p>
      </div>
    );
  }

  const activeInfo = hoveredSpec || selectedSpec;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--line)] ${
        compact ? 'h-[420px]' : 'h-[480px] lg:h-[540px]'
      }`}
    >
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Minimal Top Node Readout */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-start justify-between gap-4">
        <div className="pointer-events-auto rounded-xl border border-[var(--line)] bg-white/95 dark:bg-[#0f131c]/95 px-3.5 py-2.5 shadow-sm max-w-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs font-semibold text-slate-900 dark:text-[#f4f1eb]">
              {activeInfo ? activeInfo.label : 'AI Core'}
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#9ca3af]">
              {activeInfo?.role}
            </span>
          </div>
          {activeInfo && (
            <div className="mt-1 flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600 dark:text-[#b4b0a8]">
              <span>{activeInfo.latencyMs}ms</span>
              <span aria-hidden="true">·</span>
              <span className={activeInfo.errorPct > 10 ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>
                {activeInfo.errorPct}% err
              </span>
              {activeInfo.isRootCause && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-rose-600 dark:text-[#fd9c36] font-semibold">Source</span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="hidden sm:block rounded-xl border border-[var(--line)] bg-white/95 dark:bg-[#0f131c]/95 px-3 py-1.5 text-xs text-slate-600 dark:text-[#b4b0a8]">
          Drag to rotate · Click node
        </div>
      </div>

      {/* Simple Mode Switcher */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10">
        <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-white/95 dark:bg-[#0f131c]/95 p-1 shadow-lg">
          <button
            type="button"
            onClick={() => setSimMode('nominal')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              simMode === 'nominal'
                ? 'bg-slate-100 dark:bg-white/10 text-blue-600 dark:text-cyan-400'
                : 'text-slate-600 dark:text-[#9ca3af] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Healthy</span>
          </button>
          <button
            type="button"
            onClick={() => setSimMode('cascade')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              simMode === 'cascade'
                ? 'bg-slate-100 dark:bg-white/10 text-rose-600 dark:text-rose-400'
                : 'text-slate-600 dark:text-[#9ca3af] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Outage Flow</span>
          </button>
          <button
            type="button"
            onClick={() => setSimMode('isolated')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              simMode === 'isolated'
                ? 'bg-slate-100 dark:bg-white/10 text-amber-600 dark:text-[#fd9c36]'
                : 'text-slate-600 dark:text-[#9ca3af] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Source Node</span>
          </button>
        </div>
      </div>
    </div>
  );
};
