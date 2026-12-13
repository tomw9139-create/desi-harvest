import {useFrame} from '@react-three/fiber';
import {CuboidCollider, RigidBody} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {LEVEL_UNLOCKS} from '../constants';
import type {FruitTreeData, FruitTreeKind} from '../types';
import {createSeededRandom} from '../utils';
import {getFoliageMaps, getRockMaps} from '../utils/proceduralTextures';
import type {AtmosphereState} from './FarmWorld';
import {SeatedNpcFigure} from './ForestCampingZone';
import {
  SmoothCowModel,
  SmoothGoatModel,
  SmoothSheepModel,
} from './SmoothModels';

/**
 * Larger Distinct Circular Fruit Bagh (Unlocks at Level 16):
 * Positioned further north away from the Royal Garden/Fair and closer to the northern mountains.
 */
export const CIRCULAR_BAGH_CENTER = {x: 86, z: -84} as const;
export const CIRCULAR_BAGH_RADIUS = 18.2;
export const CIRCULAR_BAGH_GATE_POS = {
  x: CIRCULAR_BAGH_CENTER.x - CIRCULAR_BAGH_RADIUS,
  z: CIRCULAR_BAGH_CENTER.z,
} as const;

/** Nearby Lively Hillside Activity (Grazing Animals & Cozy Camp Spot) cleanly beside the Circular Bagh. */
export const HILLSIDE_ACTIVITY_CENTER = {x: 118, z: -76} as const;
export const HILLSIDE_ACTIVITY_RADIUS = 12.5;

/**
 * 18 Pure Fruit Trees inside the Larger Circular Fruit Bagh (IDs 8..25):
 * Registered directly into Game.tsx's interactive FruitOrchard so Tariq can water & harvest every tree!
 */
export const CIRCULAR_BAGH_TREE_SPECS: readonly FruitTreeData[] = (() => {
  const cx = CIRCULAR_BAGH_CENTER.x;
  const cz = CIRCULAR_BAGH_CENTER.z;
  const specs: FruitTreeData[] = [];
  let id = 8;

  // Outer circular ring of 11 lush fruit trees (leaving a wide clear West entrance corridor centered at PI)
  const outerKinds: FruitTreeKind[] = [
    'mango',
    'apple',
    'banana',
    'orange',
    'mango',
    'apple',
    'banana',
    'orange',
    'mango',
    'apple',
    'orange',
  ];
  const outerCount = 11;
  const startAng = -Math.PI * 0.84;
  const endAng = Math.PI * 0.84;
  for (let i = 0; i < outerCount; i++) {
    const t = i / (outerCount - 1);
    const ang = startAng + (endAng - startAng) * t;
    specs.push({
      id: id++,
      kind: outerKinds[i % outerKinds.length],
      x: Math.round((cx + Math.cos(ang) * 13.0) * 10) / 10,
      z: Math.round((cz + Math.sin(ang) * 13.0) * 10) / 10,
      stage: 2,
      growProgress: 1,
    });
  }

  // Middle circular ring of 6 mixed fruit trees around the lush center lawn (radius 6.9m)
  const innerKinds: FruitTreeKind[] = [
    'mango',
    'banana',
    'apple',
    'orange',
    'mango',
    'banana',
  ];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
    specs.push({
      id: id++,
      kind: innerKinds[i],
      x: Math.round((cx + Math.cos(ang) * 6.9) * 10) / 10,
      z: Math.round((cz + Math.sin(ang) * 6.9) * 10) / 10,
      stage: 2,
      growProgress: 1,
    });
  }

  // Central hero Mango tree crowning the center of the Circular Fruit Bagh
  specs.push({
    id: id++,
    kind: 'mango',
    x: cx,
    z: cz,
    stage: 2,
    growProgress: 1,
  });

  return specs;
})();

/** Checks if (x, z) falls inside the Circular Fruit Bagh, its approach trail, or the nearby Grazing Camp (wild tree clearance). */
export function isInCircularBaghOrActivity(
  x: number,
  z: number,
  pad = 2.4,
): boolean {
  if (
    Math.hypot(x - CIRCULAR_BAGH_CENTER.x, z - CIRCULAR_BAGH_CENTER.z) <
    CIRCULAR_BAGH_RADIUS + pad
  ) {
    return true;
  }
  if (
    Math.hypot(x - HILLSIDE_ACTIVITY_CENTER.x, z - HILLSIDE_ACTIVITY_CENTER.z) <
    HILLSIDE_ACTIVITY_RADIUS + pad
  ) {
    return true;
  }
  // Dirt path from x=62 north road directly East to the single West gate of the Circular Fruit Bagh
  if (x >= 60 && x <= 71 && Math.abs(z - CIRCULAR_BAGH_CENTER.z) < 4.4) {
    return true;
  }
  return false;
}

/** Checks if Tariq is standing near the single West entry gate or locked rim of the Circular Fruit Bagh. */
export function isNearCircularBaghGate(x: number, z: number): boolean {
  const gateDist = Math.hypot(
    x - (CIRCULAR_BAGH_GATE_POS.x - 1.2),
    z - CIRCULAR_BAGH_GATE_POS.z,
  );
  if (gateDist <= 5.6) return true;
  const centerDist = Math.hypot(
    x - CIRCULAR_BAGH_CENTER.x,
    z - CIRCULAR_BAGH_CENTER.z,
  );
  return (
    centerDist <= CIRCULAR_BAGH_RADIUS + 2.8 &&
    centerDist >= CIRCULAR_BAGH_RADIUS - 1.8
  );
}

/** Checks if a coordinate falls inside the Circular Fruit Bagh interior (strictly blocked below Level 16). */
export function isInsideCircularBagh(x: number, z: number): boolean {
  return (
    Math.hypot(x - CIRCULAR_BAGH_CENTER.x, z - CIRCULAR_BAGH_CENTER.z) <
    CIRCULAR_BAGH_RADIUS - 0.9
  );
}

/** Obstacle zones for roaming animals & NPCs around the Circular Bagh & Grazing Camp. */
export const CIRCULAR_BAGH_OBSTACLES: readonly {
  x: number;
  z: number;
  radius: number;
}[] = [
  {
    x: CIRCULAR_BAGH_CENTER.x,
    z: CIRCULAR_BAGH_CENTER.z,
    radius: CIRCULAR_BAGH_RADIUS + 1.4,
  },
  {
    x: HILLSIDE_ACTIVITY_CENTER.x + 3.2,
    z: HILLSIDE_ACTIVITY_CENTER.z - 4.4,
    radius: 3.0,
  },
  {x: HILLSIDE_ACTIVITY_CENTER.x, z: HILLSIDE_ACTIVITY_CENTER.z, radius: 2.4},
];

/** Builds a sculpted 5-petal vibrant blossom BufferGeometry for instanced bagh flower beds. */
function createBaghFlowerGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const petals = 5;
  const rInner = 0.04;
  const rOuter = 0.22;
  const yCup = 0.07;
  for (let i = 0; i < petals; i++) {
    const a0 = (i / petals) * Math.PI * 2;
    const aMid = ((i + 0.5) / petals) * Math.PI * 2;
    const a1 = ((i + 0.84) / petals) * Math.PI * 2;
    const a2 = ((i + 0.16) / petals) * Math.PI * 2;
    positions.push(
      Math.cos(a0) * rInner, 0, Math.sin(a0) * rInner,
      Math.cos(a2) * rOuter * 0.78, yCup * 0.85, Math.sin(a2) * rOuter * 0.78,
      Math.cos(aMid) * rOuter, yCup, Math.sin(aMid) * rOuter,

      Math.cos(a0) * rInner, 0, Math.sin(a0) * rInner,
      Math.cos(aMid) * rOuter, yCup, Math.sin(aMid) * rOuter,
      Math.cos(a1) * rOuter * 0.78, yCup * 0.85, Math.sin(a1) * rOuter * 0.78,
    );
    for (let k = 0; k < 6; k++) normals.push(0, 1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Builds a graceful sculpted butterfly wing BufferGeometry hinged cleanly at X = 0. */
function createButterflyWingGeometry(side: -1 | 1): THREE.BufferGeometry {
  const s = side;
  // Upper forewing + lower hindwing silhouette hinged along local X = 0
  const positions = [
    // Forewing (larger swept lobe)
    0, 0, 0.04,
    s * 0.28, 0.02, -0.14,
    s * 0.26, 0.01, 0.08,

    0, 0, 0.04,
    0, 0, -0.1,
    s * 0.28, 0.02, -0.14,

    // Hindwing (rounded trailing lobe)
    0, 0, 0.02,
    s * 0.21, 0, 0.08,
    s * 0.14, -0.01, 0.22,

    0, 0, 0.02,
    s * 0.14, -0.01, 0.22,
    0, 0, 0.14,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geo.computeVertexNormals();
  return geo;
}

/**
 * Colorful Instanced Flower Patches framing BOTH the outside perimeter and the inside
 * borders, walkways, and tree rings of the Circular Fruit Bagh (only 2 GPU draw calls!).
 */
function BaghFlowerPatches() {
  const bloomRef = useRef<THREE.InstancedMesh>(null);
  const foliageRef = useRef<THREE.InstancedMesh>(null);

  const flowerGeo = useMemo(() => createBaghFlowerGeometry(), []);
  useEffect(() => () => flowerGeo.dispose(), [flowerGeo]);

  const bloomCount = 280;
  const foliageCount = 150;

  useEffect(() => {
    const rng = createSeededRandom(316891);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = [
      '#f43f5e', // Vibrant rose red
      '#fb923c', // Marigold orange
      '#fde047', // Sunburst yellow
      '#ec4899', // Magenta pink
      '#a855f7', // Royal lavender
      '#38bdf8', // Sky bluebell
      '#fffbeb', // Jasmine cream
    ];

    let bIdx = 0;
    let fIdx = 0;

    const addFlowerPatch = (
      px: number,
      pz: number,
      count: number,
      spread: number,
      colHex: string,
    ) => {
      if (foliageRef.current && fIdx < foliageCount) {
        const fs = 0.55 + rng() * 0.38;
        dummy.position.set(px, 0.1, pz);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(fs * 1.35, fs * 0.42, fs * 1.25);
        dummy.updateMatrix();
        foliageRef.current.setMatrixAt(fIdx, dummy.matrix);
        color
          .set('#357c29')
          .offsetHSL((rng() - 0.5) * 0.03, 0.02, (rng() - 0.5) * 0.06);
        foliageRef.current.setColorAt(fIdx, color);
        fIdx++;
      }

      if (!bloomRef.current) return;
      for (let k = 0; k < count && bIdx < bloomCount; k++) {
        const a = rng() * Math.PI * 2;
        const r = Math.sqrt(rng()) * spread;
        const s = 0.92 + rng() * 0.65;
        dummy.position.set(
          px + Math.cos(a) * r,
          0.16 + rng() * 0.18,
          pz + Math.sin(a) * r,
        );
        dummy.rotation.set(
          (rng() - 0.5) * 0.3,
          rng() * Math.PI * 2,
          (rng() - 0.5) * 0.3,
        );
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        bloomRef.current.setMatrixAt(bIdx, dummy.matrix);
        color
          .set(colHex)
          .offsetHSL((rng() - 0.5) * 0.02, 0.02, (rng() - 0.5) * 0.04);
        bloomRef.current.setColorAt(bIdx, color);
        bIdx++;
      }
    };

    // 1) Vibrant outer perimeter flower patches hugging the outside of the circular hedge (skipping West gate corridor)
    const outerClusters = 22;
    for (let i = 0; i < outerClusters; i++) {
      const ang = (i / outerClusters) * Math.PI * 2;
      // Leave single West entry gate path clear (angle near PI)
      if (Math.abs(Math.atan2(Math.sin(ang - Math.PI), Math.cos(ang - Math.PI))) < 0.24) {
        continue;
      }
      const r = CIRCULAR_BAGH_RADIUS + 1.45 + (i % 2) * 0.65;
      addFlowerPatch(
        Math.cos(ang) * r,
        Math.sin(ang) * r,
        5,
        1.15,
        palette[i % palette.length],
      );
    }

    // 2) Flanking colorful entrance flower beds right beside the single West Gate posts
    addFlowerPatch(-CIRCULAR_BAGH_RADIUS - 1.6, -4.3, 6, 1.0, '#fb923c');
    addFlowerPatch(-CIRCULAR_BAGH_RADIUS - 1.6, 4.3, 6, 1.0, '#ec4899');

    // 3) Lush inner perimeter flower beds lining the inside of the circular hedge
    const innerEdgeClusters = 18;
    for (let i = 0; i < innerEdgeClusters; i++) {
      const ang = (i / innerEdgeClusters) * Math.PI * 2 + 0.1;
      if (Math.abs(Math.atan2(Math.sin(ang - Math.PI), Math.cos(ang - Math.PI))) < 0.24) {
        continue;
      }
      const r = CIRCULAR_BAGH_RADIUS - 1.55;
      addFlowerPatch(
        Math.cos(ang) * r,
        Math.sin(ang) * r,
        5,
        0.95,
        palette[(i + 2) % palette.length],
      );
    }

    // 4) Interior colorful wildflower pockets bordering the inner walking path & central lawn
    const innerRingClusters = 14;
    for (let i = 0; i < innerRingClusters; i++) {
      const ang = (i / innerRingClusters) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(ang - Math.PI), Math.cos(ang - Math.PI))) < 0.22) {
        continue;
      }
      const r = i % 2 === 0 ? 4.4 : 11.2;
      addFlowerPatch(
        Math.cos(ang) * r,
        Math.sin(ang) * r,
        4,
        0.9,
        palette[(i + 4) % palette.length],
      );
    }

    if (bloomRef.current) {
      bloomRef.current.count = bIdx;
      bloomRef.current.instanceMatrix.needsUpdate = true;
      if (bloomRef.current.instanceColor) {
        bloomRef.current.instanceColor.needsUpdate = true;
      }
    }
    if (foliageRef.current) {
      foliageRef.current.count = fIdx;
      foliageRef.current.instanceMatrix.needsUpdate = true;
      if (foliageRef.current.instanceColor) {
        foliageRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, []);

  return (
    <group>
      <instancedMesh
        ref={foliageRef}
        args={[undefined, undefined, foliageCount]}
        frustumCulled={false}>
        <dodecahedronGeometry args={[0.85, 0]} />
        <meshStandardMaterial color="#ffffff" roughness={0.88} />
      </instancedMesh>
      <instancedMesh
        ref={bloomRef}
        args={[flowerGeo, undefined, bloomCount]}
        frustumCulled={false}>
        <meshStandardMaterial
          color="#ffffff"
          roughness={0.52}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
    </group>
  );
}

// Pre-allocated module-scope scratch objects for zero-GC butterfly wing animation
const bfPos = new THREE.Vector3();
const bfQuat = new THREE.Quaternion();
const bfWingQuat = new THREE.Quaternion();
const bfFinalQuat = new THREE.Quaternion();
const bfEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const bfWingEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const bfScale = new THREE.Vector3();
const bfMat = new THREE.Matrix4();

/**
 * 24 Gently Fluttering Animated Butterflies flying around the flower beds and fruit trees
 * inside & around the Circular Fruit Bagh using just 2 instanced draw calls (0 GC churn).
 */
function BaghButterflies({paused}: {paused: boolean}) {
  const leftWingRef = useRef<THREE.InstancedMesh>(null);
  const rightWingRef = useRef<THREE.InstancedMesh>(null);

  const leftGeo = useMemo(() => createButterflyWingGeometry(-1), []);
  const rightGeo = useMemo(() => createButterflyWingGeometry(1), []);
  useEffect(() => {
    return () => {
      leftGeo.dispose();
      rightGeo.dispose();
    };
  }, [leftGeo, rightGeo]);

  const count = 24;
  const seeds = useMemo(() => {
    const rng = createSeededRandom(842913);
    const colors = [
      '#fb923c', // Monarch orange
      '#fde047', // Golden sulphur
      '#38bdf8', // Morpho sky blue
      '#f472b6', // Rose pink
      '#c084fc', // Violet butterfly
      '#fef9c3', // Cream swallowtail
    ];
    return Array.from({length: count}, (_, i) => ({
      anchorX: Math.cos((i / count) * Math.PI * 2) * (3.5 + rng() * 14.5),
      anchorZ: Math.sin((i / count) * Math.PI * 2) * (3.5 + rng() * 14.5),
      orbitRx: 1.8 + rng() * 3.4,
      orbitRz: 1.8 + rng() * 3.4,
      baseY: 1.05 + rng() * 2.55,
      bobAmp: 0.28 + rng() * 0.35,
      speed: (0.42 + rng() * 0.45) * (i % 2 === 0 ? 1 : -1),
      flapSpeed: 12.5 + rng() * 5.5,
      phase: rng() * Math.PI * 2,
      scale: 0.95 + rng() * 0.55,
      color: colors[i % colors.length],
    }));
  }, []);

  useEffect(() => {
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      col.set(seeds[i].color);
      leftWingRef.current?.setColorAt(i, col);
      rightWingRef.current?.setColorAt(i, col);
    }
    if (leftWingRef.current?.instanceColor) {
      leftWingRef.current.instanceColor.needsUpdate = true;
    }
    if (rightWingRef.current?.instanceColor) {
      rightWingRef.current.instanceColor.needsUpdate = true;
    }
  }, [seeds]);

  useFrame(({clock}) => {
    if (paused || !leftWingRef.current || !rightWingRef.current) return;
    const t = clock.getElapsedTime();

    for (let i = 0; i < count; i++) {
      const b = seeds[i];
      const a = t * b.speed + b.phase;
      // Smooth meandering figure-8 flight around flowers & fruit canopies
      const x = b.anchorX + Math.sin(a) * b.orbitRx;
      const z = b.anchorZ + Math.sin(a * 1.5 + 0.7) * b.orbitRz;
      const y = b.baseY + Math.sin(t * 2.1 + b.phase) * b.bobAmp;

      // Tangent flight heading (-Z forward)
      const vx = Math.cos(a) * b.orbitRx * b.speed;
      const vz = Math.cos(a * 1.5 + 0.7) * b.orbitRz * b.speed * 1.5;
      const yaw = Math.atan2(vx, vz) + Math.PI;
      const flap = Math.sin(t * b.flapSpeed + b.phase) * 0.92;

      bfPos.set(x, y, z);
      bfEuler.set(0.14, yaw, 0);
      bfQuat.setFromEuler(bfEuler);
      bfScale.setScalar(b.scale);

      // Left wing rotation
      bfWingEuler.set(0, 0, flap);
      bfWingQuat.setFromEuler(bfWingEuler);
      bfFinalQuat.multiplyQuaternions(bfQuat, bfWingQuat);
      bfMat.compose(bfPos, bfFinalQuat, bfScale);
      leftWingRef.current.setMatrixAt(i, bfMat);

      // Right wing mirrored rotation
      bfWingEuler.set(0, 0, -flap);
      bfWingQuat.setFromEuler(bfWingEuler);
      bfFinalQuat.multiplyQuaternions(bfQuat, bfWingQuat);
      bfMat.compose(bfPos, bfFinalQuat, bfScale);
      rightWingRef.current.setMatrixAt(i, bfMat);
    }

    leftWingRef.current.instanceMatrix.needsUpdate = true;
    rightWingRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh
        ref={leftWingRef}
        args={[leftGeo, undefined, count]}
        frustumCulled={false}>
        <meshStandardMaterial
          color="#ffffff"
          roughness={0.42}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
      <instancedMesh
        ref={rightWingRef}
        args={[rightGeo, undefined, count]}
        frustumCulled={false}>
        <meshStandardMaterial
          color="#ffffff"
          roughness={0.42}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
    </group>
  );
}

/** Single Animated Grazing Meadow Animal interacting naturally beside the Circular Fruit Bagh. */
function GrazingMeadowAnimal({
  kind,
  color,
  orbitR,
  speed,
  phase,
  paused,
}: {
  kind: 'goat' | 'sheep' | 'cow';
  color: string;
  orbitR: number;
  speed: number;
  phase: number;
  paused: boolean;
}) {
  const grpRef = useRef<THREE.Group>(null);
  const animStateRef = useRef({
    ang: phase,
    pauseTimer: 0,
    moving: true,
    rotY: 0,
  });
  const [movingVisual, setMovingVisual] = React.useState(true);

  useFrame(({clock}, delta) => {
    if (paused || !grpRef.current) return;
    const dt = Math.min(delta, 0.05);
    const s = animStateRef.current;
    const t = clock.getElapsedTime();

    const cycleWave = Math.sin(t * 0.42 + phase);
    const shouldMove = cycleWave > -0.35;
    if (shouldMove !== s.moving) {
      s.moving = shouldMove;
      setMovingVisual(shouldMove);
    }

    if (shouldMove) {
      s.ang += dt * speed;
    }

    const r = orbitR + Math.sin(s.ang * 2.1 + phase) * 1.1;
    const lx = Math.cos(s.ang) * r;
    const lz = Math.sin(s.ang) * r;

    const vx = -Math.sin(s.ang) * speed;
    const vz = Math.cos(s.ang) * speed;
    if (shouldMove) {
      s.rotY = Math.atan2(vx, vz) + Math.PI;
    }

    grpRef.current.position.set(lx, 0, lz);
    grpRef.current.rotation.y = s.rotY;
  });

  return (
    <group
      ref={grpRef}
      position={[Math.cos(phase) * orbitR, 0, Math.sin(phase) * orbitR]}>
      {kind === 'cow' ? (
        <SmoothCowModel spotColor={color} moving={movingVisual} />
      ) : kind === 'sheep' ? (
        <SmoothSheepModel moving={movingVisual} />
      ) : (
        <SmoothGoatModel color={color} moving={movingVisual} />
      )}
    </group>
  );
}

/**
 * Nearby Lively Hillside Meadow Camp & Grazing Animals (beside the Circular Fruit Bagh):
 * Cozy expedition tent, warm flickering campfire, seated shepherd NPC, wooden watering trough,
 * and 5 animated grazing goats, sheep & cow roaming naturally around the clearing!
 */
function HillsideGrazingCamp({
  atmosphereRef,
  paused,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
  paused: boolean;
}) {
  const fireRef = useRef<THREE.Mesh>(null);
  const fireLightRef = useRef<THREE.PointLight>(null);

  useFrame(({clock}) => {
    const ng = atmosphereRef.current.nightGlow;
    const t = clock.getElapsedTime();
    const flick = Math.sin(t * 11) * 0.12 + Math.sin(t * 17) * 0.05;
    if (fireRef.current) {
      fireRef.current.scale.set(
        1 + flick * 0.35,
        1 + flick * 0.9,
        1 - flick * 0.35,
      );
    }
    if (fireLightRef.current) {
      fireLightRef.current.intensity = THREE.MathUtils.lerp(7, 24, ng) + flick * 6;
    }
  });

  return (
    <group position={[HILLSIDE_ACTIVITY_CENTER.x, 0, HILLSIDE_ACTIVITY_CENTER.z]}>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[5.4, 20]} />
        <meshStandardMaterial color="#a88b5e" roughness={0.95} />
      </mesh>

      <group position={[3.4, 0, -4.4]} rotation={[0, -0.75, 0]}>
        <RigidBody type="fixed" colliders={false} name="hillside-cozy-tent">
          <CuboidCollider args={[1.55, 1.2, 1.75]} position={[0, 1.2, 0]} />
          <mesh position={[0, 0.03, 0]} receiveShadow>
            <boxGeometry args={[3.2, 0.06, 3.6]} />
            <meshStandardMaterial color="#3f3f46" roughness={0.92} />
          </mesh>
          <mesh
            position={[0, 1.15, 0]}
            rotation={[Math.PI / 2, Math.PI / 6, 0]}
            scale={[1.2, 1, 1.04]}
            castShadow
            receiveShadow>
            <cylinderGeometry args={[1.52, 1.52, 3.4, 3]} />
            <meshStandardMaterial color="#b45309" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.82, 1.72]}>
            <coneGeometry args={[0.85, 1.55, 3]} />
            <meshStandardMaterial color="#1c1917" roughness={0.95} />
          </mesh>
          <mesh position={[0, 2.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 3.7, 8]} />
            <meshStandardMaterial color="#6b4123" roughness={0.9} />
          </mesh>
        </RigidBody>
      </group>

      <group position={[0, 0, 0]}>
        {Array.from({length: 9}, (_, i) => {
          const a = (i / 9) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * 0.88, 0.16, Math.sin(a) * 0.88]}>
              <dodecahedronGeometry args={[0.24, 1]} />
              <meshStandardMaterial color="#78716c" roughness={0.92} />
            </mesh>
          );
        })}
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.78, 12]} />
          <meshStandardMaterial
            color="#451a03"
            emissive="#ea580c"
            emissiveIntensity={1.4}
          />
        </mesh>
        <mesh ref={fireRef} position={[0, 0.56, 0]}>
          <coneGeometry args={[0.42, 0.96, 8]} />
          <meshStandardMaterial
            color="#fb923c"
            emissive="#f97316"
            emissiveIntensity={2.4}
            transparent
            opacity={0.9}
          />
        </mesh>
        <pointLight
          ref={fireLightRef}
          position={[0, 1.5, 0]}
          color="#ffa64d"
          intensity={10}
          distance={22}
          decay={2}
        />
      </group>

      <group position={[-2.4, 0, 1.8]} rotation={[0, -0.85, 0]}>
        <RigidBody type="fixed" colliders={false} name="hillside-camp-log">
          <CuboidCollider args={[1.2, 0.35, 0.3]} position={[0, 0.3, 0]} />
          <mesh
            position={[0, 0.28, 0]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow>
            <cylinderGeometry args={[0.24, 0.26, 2.4, 8]} />
            <meshStandardMaterial color="#6b4423" roughness={0.94} />
          </mesh>
        </RigidBody>
        <group position={[0, 0.45, 0]}>
          <SeatedNpcFigure
            kurtaColor="#0f766e"
            capColor="#fde68a"
            scarfColor="#f59e0b"
            phase={1.2}
          />
        </group>
      </group>

      <group position={[-3.8, 0, -3.4]} rotation={[0, 0.4, 0]}>
        <mesh position={[0, 0.36, 0]} castShadow>
          <boxGeometry args={[2.1, 0.62, 0.9]} />
          <meshStandardMaterial color="#6b4223" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.85, 0.68]} />
          <meshStandardMaterial
            color="#38bdf8"
            roughness={0.18}
            metalness={0.2}
          />
        </mesh>
      </group>

      <GrazingMeadowAnimal kind="goat" color="#f5f5f4" orbitR={6.2} speed={0.24} phase={0.2} paused={paused} />
      <GrazingMeadowAnimal kind="goat" color="#d6c3a5" orbitR={7.3} speed={-0.21} phase={2.1} paused={paused} />
      <GrazingMeadowAnimal kind="sheep" color="#fafaf9" orbitR={8.4} speed={0.18} phase={3.8} paused={paused} />
      <GrazingMeadowAnimal kind="sheep" color="#f5f5f4" orbitR={9.1} speed={-0.17} phase={5.2} paused={paused} />
      <GrazingMeadowAnimal kind="cow" color="#7c2d12" orbitR={9.8} speed={0.14} phase={1.3} paused={paused} />
    </group>
  );
}

/**
 * Larger Distinct Circular Fruit Bagh (Unlocks at Level 16) + Colorful Flowers + Butterflies + Nearby Grazing Camp:
 * - Positioned further north toward the mountains, cleanly clear of the Royal Garden / Fair
 * - Surrounded 360° by a 20-segment circular stone-and-leafy-hedge perimeter with ONLY ONE arched West entry gate
 * - Filled purely with 18 harvestable Mango, Apple, Banana & Orange trees, vibrant flowers & 24 fluttering butterflies!
 */
export function CircularFruitBaghAndMeadow({
  unlocked,
  createSignTex,
  atmosphereRef,
  paused,
}: {
  unlocked: boolean;
  createSignTex: (
    title: string,
    subtitle: string,
    bgColor?: string,
    borderColor?: string,
    titleColor?: string,
    subtitleColor?: string,
  ) => THREE.CanvasTexture;
  atmosphereRef: MutableRefObject<AtmosphereState>;
  paused: boolean;
}) {
  const gateLanternMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const baghLightRef = useRef<THREE.PointLight>(null);
  const foliage = useMemo(() => getFoliageMaps(), []);
  const rock = useMemo(() => getRockMaps(), []);

  const gateSignTex = useMemo(
    () =>
      createSignTex(
        unlocked ? 'CIRCULAR FRUIT BAGH' : 'CIRCULAR FRUIT BAGH: LOCKED',
        unlocked
          ? 'MANGO, APPLE, BANANA & ORANGE'
          : `UNLOCK AT LEVEL ${LEVEL_UNLOCKS.circularBagh}`,
        unlocked ? '#14532d' : '#451a03',
        unlocked ? '#4ade80' : '#f59e0b',
        '#fef9c3',
        '#fde047',
      ),
    [unlocked, createSignTex],
  );

  useEffect(() => {
    return () => gateSignTex.dispose();
  }, [gateSignTex]);

  // 20 circular perimeter wall segments (skipping West gate index 10 at angle = PI -> single gate!)
  const perimeterSegments = useMemo(() => {
    const segs: {x: number; z: number; rotY: number; idx: number}[] = [];
    const total = 20;
    const r = CIRCULAR_BAGH_RADIUS;
    for (let i = 0; i < total; i++) {
      const ang = (i / total) * Math.PI * 2;
      // Angle = PI (i === 10) is the ONLY entry gate (facing West toward x = 62 road!)
      if (i === 10) continue;
      segs.push({
        x: Math.cos(ang) * r,
        z: Math.sin(ang) * r,
        rotY: -ang + Math.PI / 2,
        idx: i,
      });
    }
    return segs;
  }, []);

  useFrame(() => {
    const ng = atmosphereRef.current.nightGlow;
    if (gateLanternMatRef.current) {
      gateLanternMatRef.current.emissiveIntensity = 0.35 + ng * 2.8;
    }
    if (baghLightRef.current) {
      baghLightRef.current.intensity = ng * 18;
    }
  });

  const cx = CIRCULAR_BAGH_CENTER.x;
  const cz = CIRCULAR_BAGH_CENTER.z;

  return (
    <group>
      {/* === CLEAN CONNECTING DIRT PATH (x=62 North Road -> Circular Bagh Single West Gate) === */}
      <mesh
        position={[65.4, 0.026, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[7.4, 4.4]} />
        <meshStandardMaterial color="#c4a574" roughness={0.93} />
      </mesh>

      {/* === LARGER CIRCULAR FRUIT BAGH ENCLOSURE (Pure Fruit Trees + Flowers + Butterflies + Single West Gate) === */}
      <group position={[cx, 0, cz]}>
        {/* Lush circular verdant orchard lawn floor + smooth inner circular walking trail */}
        <mesh
          position={[0, 0.022, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow>
          <circleGeometry args={[CIRCULAR_BAGH_RADIUS - 0.1, 40]} />
          <meshStandardMaterial color="#4e8c33" roughness={0.93} />
        </mesh>
        <mesh
          position={[0, 0.03, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow>
          <ringGeometry args={[8.9, 10.7, 36]} />
          <meshStandardMaterial color="#c7a978" roughness={0.94} />
        </mesh>
        {/* Entry walkway strip from single West gate inward to the circular walking trail */}
        <mesh
          position={[-14.2, 0.031, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow>
          <planeGeometry args={[8.2, 3.8]} />
          <meshStandardMaterial color="#c7a978" roughness={0.94} />
        </mesh>

        {/* Vibrant Colorful Flower Patches around Perimeter Sides & Inside the Circular Fruit Bagh */}
        <BaghFlowerPatches />

        {/* 24 Gently Fluttering Animated Butterflies around the Flowers & Fruit Trees */}
        <BaghButterflies paused={paused} />

        {/* Solid Circular Perimeter Enclosure Walls & Lush Leafy Hedge (All 19 non-gate arcs sealed!) */}
        <RigidBody type="fixed" colliders={false} name="circular-fruit-bagh-walls">
          {perimeterSegments.map((seg) => (
            <group
              key={seg.idx}
              position={[seg.x, 0, seg.z]}
              rotation={[0, seg.rotY, 0]}>
              <CuboidCollider args={[3.15, 2.4, 0.65]} position={[0, 2.3, 0]} />
              <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
                <boxGeometry args={[6.05, 0.72, 0.92]} />
                <meshStandardMaterial color="#9c8a72" map={rock.map} bumpMap={rock.bumpMap} bumpScale={0.07} roughness={0.92} />
              </mesh>
              <mesh position={[0, 1.38, 0]} castShadow receiveShadow>
                <boxGeometry args={[6.0, 1.48, 0.88]} />
                <meshStandardMaterial color="#2b6622" map={foliage.map} bumpMap={foliage.bumpMap} bumpScale={0.055} roughness={0.88} />
              </mesh>
              {[-2.1, -0.7, 0.7, 2.1].map((ox, pIdx) => (
                <mesh
                  key={pIdx}
                  position={[ox, 2.08 + ((seg.idx + pIdx) % 2) * 0.14, 0]}
                  scale={[1.15, 0.78, 0.95]}>
                  <dodecahedronGeometry args={[0.58, 1]} />
                  <meshStandardMaterial
                    color={(seg.idx + pIdx) % 2 === 0 ? '#387a2b' : '#438b33'}
                    map={foliage.map}
                    bumpMap={foliage.bumpMap}
                    bumpScale={0.05}
                    roughness={0.86}
                  />
                </mesh>
              ))}
            </group>
          ))}

          {/* Solid Gate Lock Barrier on the Single West Gate while playerLevel < 16 */}
          {!unlocked && (
            <CuboidCollider
              args={[0.85, 2.6, 3.3]}
              position={[-CIRCULAR_BAGH_RADIUS, 2.4, 0]}
            />
          )}
        </RigidBody>

        {/* === SINGLE ARCHED ENTRY GATE (West side at x = -CIRCULAR_BAGH_RADIUS, z = 0) === */}
        <group position={[-CIRCULAR_BAGH_RADIUS, 0, 0]}>
          {[-2.8, 2.8].map((pz, idx) => (
            <group key={idx} position={[0, 0, pz]}>
              <mesh position={[0, 2.15, 0]} castShadow>
                <cylinderGeometry args={[0.38, 0.48, 4.3, 10]} />
                <meshStandardMaterial color="#734726" roughness={0.88} />
              </mesh>
              <mesh position={[0, 4.45, 0]} castShadow>
                <sphereGeometry args={[0.48, 10, 8]} />
                <meshStandardMaterial color="#b45309" roughness={0.8} />
              </mesh>
              <mesh position={[-0.45, 3.15, 0]}>
                <cylinderGeometry args={[0.14, 0.11, 0.28, 8]} />
                <meshStandardMaterial
                  ref={idx === 0 ? gateLanternMatRef : undefined}
                  color="#fef3c7"
                  emissive="#fb923c"
                  emissiveIntensity={0.4}
                />
              </mesh>
            </group>
          ))}

          <mesh position={[0, 4.18, 0]} castShadow>
            <boxGeometry args={[0.72, 0.54, 6.5]} />
            <meshStandardMaterial color="#59351c" roughness={0.86} />
          </mesh>

          {/* Lock signboard & closed timber gate bars — completely removed once Circular Fruit Bagh unlocks at Level 16! */}
          {!unlocked && (
            <group>
              <mesh position={[-0.38, 5.02, 0]} castShadow>
                <boxGeometry args={[0.16, 1.38, 4.9]} />
                <meshStandardMaterial color="#3b2412" />
              </mesh>
              <mesh position={[-0.48, 5.02, 0]} rotation={[0, -Math.PI / 2, 0]}>
                <planeGeometry args={[4.74, 1.24]} />
                <meshBasicMaterial map={gateSignTex} />
              </mesh>
              <mesh position={[-0.28, 5.02, 0]} rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[4.74, 1.24]} />
                <meshBasicMaterial map={gateSignTex} />
              </mesh>
              <mesh position={[0, 2.05, 0]} castShadow>
                <boxGeometry args={[0.2, 0.24, 5.2]} />
                <meshStandardMaterial color="#784824" roughness={0.9} />
              </mesh>
              <mesh position={[0, 1.32, 0]} castShadow>
                <boxGeometry args={[0.2, 0.24, 5.2]} />
                <meshStandardMaterial color="#784824" roughness={0.9} />
              </mesh>
              <mesh position={[0, 0.62, 0]} castShadow>
                <boxGeometry args={[0.2, 0.24, 5.2]} />
                <meshStandardMaterial color="#784824" roughness={0.9} />
              </mesh>
              <mesh position={[-1.4, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1.15, 1.5, 24]} />
                <meshBasicMaterial
                  color="#f59e0b"
                  transparent
                  opacity={0.88}
                />
              </mesh>
            </group>
          )}

          <pointLight
            ref={baghLightRef}
            position={[-1.2, 4.0, 0]}
            color="#ffb74d"
            intensity={0}
            distance={24}
            decay={2}
          />
        </group>
      </group>

      {/* === NEARBY LIVELY HILLSIDE ACTIVITY BESIDE THE CIRCULAR BAGH (Grazing Animals & Cozy Camp) === */}
      <HillsideGrazingCamp atmosphereRef={atmosphereRef} paused={paused} />
    </group>
  );
}
