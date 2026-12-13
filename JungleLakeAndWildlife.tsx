import {useFrame} from '@react-three/fiber';
import {
  CapsuleCollider,
  CylinderCollider,
  type RapierRigidBody,
  RigidBody,
} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {createSeededRandom, isBodyAlive} from '../utils';
import {gameAudio} from '../utils/helper';
import {
  getFarmSoilMaps,
  getFurMaps,
  getRockMaps,
} from '../utils/proceduralTextures';
import type {AtmosphereState} from './FarmWorld';
import {CAMP_CENTER, CAMP_CLEARING_RADIUS} from './ForestCampingZone';
import {
  createMurkyLakeWaterTextures,
  syncStandardWaterMood,
} from './RealisticWater';
import {SmoothFarmerModel} from './SmoothModels';

/**
 * Two Murky Sunken Forest Lakes positioned in the deep northern woods behind the camping zone:
 * - Lake 1 (-40, -124): Original sunken murky lagoon with armored crocodile.
 * - Lake 2 (-88, -118): Second wider murky sunken lake in the open forest ahead/beyond Lake 1.
 */
export const MURKY_LAKE_CENTER = {x: -40, z: -124} as const;
export const MURKY_LAKE_2_CENTER = {x: -88, z: -118} as const;
export const MURKY_LAKE_WATER_Y = -0.52;
export const MURKY_LAKE_BED_Y = -1.36;

/** Jungle Rescue Encounter spot where a male villager is stalked/cornered by the Forest Lion. */
export const JUNGLE_RESCUE_POS = {x: -14, z: -116} as const;

interface MurkyLakeSpec {
  id: number;
  x: number;
  z: number;
  baseR: number;
  phaseShift: number;
  seed: number;
  hasCroc: boolean;
}

export const MURKY_LAKE_SPECS: readonly MurkyLakeSpec[] = [
  {
    id: 1,
    x: MURKY_LAKE_CENTER.x,
    z: MURKY_LAKE_CENTER.z,
    baseR: 9.4,
    phaseShift: 0.0,
    seed: 491723,
    hasCroc: true,
  },
  {
    id: 2,
    x: MURKY_LAKE_2_CENTER.x,
    z: MURKY_LAKE_2_CENTER.z,
    baseR: 10.4,
    phaseShift: 1.95,
    seed: 917355,
    hasCroc: false,
  },
];

/**
 * Irregular, organic, uneven shoreline radius (terha-merha lagoon contour — NOT a circle!).
 */
export function getMurkyLakeRadius(
  angle: number,
  baseR = 9.4,
  phaseShift = 0,
): number {
  const a = angle + phaseShift;
  return (
    baseR +
    Math.sin(a * 2 + 0.45) * 2.15 +
    Math.cos(a * 3 - 0.85) * 1.42 +
    Math.sin(a * 5 + 1.15) * 0.68
  );
}

/** Smooth sunken basin depression depth (<= 0) carved directly into the forest ground mesh for BOTH murky lakes. */
export function getMurkyLakeBasinDepth(x: number, z: number): number {
  let deepest = 0;
  for (let i = 0; i < MURKY_LAKE_SPECS.length; i++) {
    const lk = MURKY_LAKE_SPECS[i];
    const dx = x - lk.x;
    const dz = z - lk.z;
    const maxCheck = lk.baseR + 8.5;
    const distSq = dx * dx + dz * dz;
    if (distSq > maxCheck * maxCheck) continue;
    const dist = Math.sqrt(distSq);
    const edgeR = getMurkyLakeRadius(Math.atan2(dz, dx), lk.baseR, lk.phaseShift);
    const rimOuter = edgeR + 2.4;
    if (dist >= rimOuter) continue;
    const innerFlat = Math.max(1.5, edgeR - 1.6);
    const t = THREE.MathUtils.smoothstep(dist, innerFlat, rimOuter);
    const depth = MURKY_LAKE_BED_Y * (1 - t);
    if (depth < deepest) deepest = depth;
  }
  return deepest;
}

/** Checks whether (x, z) lies inside or immediately bordering EITHER murky sunken lake (tree/grass clearance). */
export function isInMurkyLakeBasin(x: number, z: number, pad = 2.8): boolean {
  for (let i = 0; i < MURKY_LAKE_SPECS.length; i++) {
    const lk = MURKY_LAKE_SPECS[i];
    const dx = x - lk.x;
    const dz = z - lk.z;
    const dist = Math.hypot(dx, dz);
    if (dist > lk.baseR + 8 + pad) continue;
    const edgeR = getMurkyLakeRadius(Math.atan2(dz, dx), lk.baseR, lk.phaseShift);
    if (dist < edgeR + pad) return true;
  }
  return false;
}

/** Checks if Tariq enters or stands near the red danger ring around the villager & lion. */
export function isNearJungleRescue(x: number, z: number): boolean {
  return Math.hypot(x - JUNGLE_RESCUE_POS.x, z - JUNGLE_RESCUE_POS.z) <= 10.5;
}

// Pre-allocated plain JS velocity object for zero-GC physics updates
const wildlifeVelScratch = {x: 0, y: 0, z: 0};

/** Builds an irregular organic filled disc geometry following getMurkyLakeRadius(angle). */
function createIrregularLakeGeometry(
  spec: MurkyLakeSpec,
  radialScale: number,
  yOffset: number,
  radialRings = 6,
  angularSegs = 48,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  positions.push(0, yOffset, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= radialRings; r++) {
    const frac = r / radialRings;
    for (let a = 0; a < angularSegs; a++) {
      const ang = (a / angularSegs) * Math.PI * 2;
      const rad =
        getMurkyLakeRadius(ang, spec.baseR, spec.phaseShift) * radialScale * frac;
      const vx = Math.cos(ang) * rad;
      const vz = Math.sin(ang) * rad;
      positions.push(vx, yOffset, vz);
      uvs.push(0.5 + (vx / 28) * 0.5, 0.5 + (vz / 28) * 0.5);
    }
  }

  for (let a = 0; a < angularSegs; a++) {
    const next = (a + 1) % angularSegs;
    indices.push(0, 1 + next, 1 + a);
  }
  for (let r = 1; r < radialRings; r++) {
    const ringStart = 1 + (r - 1) * angularSegs;
    const nextRingStart = 1 + r * angularSegs;
    for (let a = 0; a < angularSegs; a++) {
      const next = (a + 1) % angularSegs;
      const v0 = ringStart + a;
      const v1 = ringStart + next;
      const v2 = nextRingStart + a;
      const v3 = nextRingStart + next;
      indices.push(v0, v1, v3, v0, v3, v2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sloped muddy earth shoreline skirt bridging Y=0.04 rim down to Y=-1.36 bed along the irregular contour. */
function createIrregularMudBankGeometry(
  spec: MurkyLakeSpec,
  angularSegs = 56,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= angularSegs; i++) {
    const t = i / angularSegs;
    const ang = t * Math.PI * 2;
    const baseR = getMurkyLakeRadius(ang, spec.baseR, spec.phaseShift);
    const outerR = baseR + 1.95;
    const innerR = Math.max(2.0, baseR - 2.25);

    positions.push(
      Math.cos(ang) * outerR,
      0.04,
      Math.sin(ang) * outerR,
      Math.cos(ang) * innerR,
      MURKY_LAKE_BED_Y + 0.04,
      Math.sin(ang) * innerR,
    );
    uvs.push(t * 10, 0, t * 10, 1);

    if (i < angularSegs) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Detailed 3D Crocodile authored facing -Z with dorsal armored scutes, snout & undulating tail. */
function CrocodileModel({paused}: {paused: boolean}) {
  const tail1Ref = useRef<THREE.Group>(null);
  const tail2Ref = useRef<THREE.Group>(null);
  const jawRef = useRef<THREE.Group>(null);
  const scaleMaps = useMemo(() => getRockMaps(), []);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime();
    if (tail1Ref.current) tail1Ref.current.rotation.y = Math.sin(t * 3.1) * 0.24;
    if (tail2Ref.current) tail2Ref.current.rotation.y = Math.sin(t * 3.1 - 0.9) * 0.34;
    if (jawRef.current) {
      jawRef.current.rotation.x = 0.04 + Math.max(0, Math.sin(t * 0.65)) * 0.08;
    }
  });

  const hide = '#364a28';
  const scute = '#23311a';
  const belly = '#8c8a5c';

  return (
    <group>
      <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.28, 1.0, 0.72]} castShadow receiveShadow>
        <capsuleGeometry args={[0.34, 1.38, 8, 14]} />
        <meshStandardMaterial
          color={hide}
          map={scaleMaps.map}
          bumpMap={scaleMaps.bumpMap}
          bumpScale={0.045}
          roughness={0.64}
        />
      </mesh>
      <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.1, 0.95, 0.55]}>
        <capsuleGeometry args={[0.3, 1.28, 6, 10]} />
        <meshStandardMaterial color={belly} roughness={0.8} />
      </mesh>
      {[-0.58, -0.28, 0.02, 0.32, 0.62].map((sz, idx) => (
        <React.Fragment key={idx}>
          <mesh position={[-0.14, 0.48, sz]} scale={[0.7, 0.6, 1.15]}>
            <dodecahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color={scute} roughness={0.78} />
          </mesh>
          <mesh position={[0.14, 0.48, sz]} scale={[0.7, 0.6, 1.15]}>
            <dodecahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color={scute} roughness={0.78} />
          </mesh>
        </React.Fragment>
      ))}

      <group position={[0, 0.28, -0.96]}>
        <mesh scale={[1.08, 0.68, 1.12]} castShadow>
          <sphereGeometry args={[0.32, 12, 10]} />
          <meshStandardMaterial
            color={hide}
            map={scaleMaps.map}
            bumpMap={scaleMaps.bumpMap}
            bumpScale={0.04}
            roughness={0.62}
          />
        </mesh>
        {[-0.17, 0.17].map((ex, idx) => (
          <group key={idx} position={[ex, 0.18, -0.06]}>
            <mesh>
              <sphereGeometry args={[0.085, 8, 8]} />
              <meshStandardMaterial color={scute} roughness={0.75} />
            </mesh>
            <mesh position={[ex < 0 ? -0.045 : 0.045, 0.02, -0.04]}>
              <sphereGeometry args={[0.042, 8, 6]} />
              <meshStandardMaterial
                color="#facc15"
                emissive="#ca8a04"
                emissiveIntensity={0.45}
                roughness={0.2}
              />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.04, -0.62]} rotation={[Math.PI / 2, 0, 0]} scale={[0.92, 1, 0.56]} castShadow>
          <capsuleGeometry args={[0.21, 0.78, 8, 10]} />
          <meshStandardMaterial color={hide} roughness={0.72} />
        </mesh>
        <mesh position={[-0.08, 0.14, -1.02]}>
          <sphereGeometry args={[0.045, 6, 6]} />
          <meshStandardMaterial color={scute} />
        </mesh>
        <mesh position={[0.08, 0.14, -1.02]}>
          <sphereGeometry args={[0.045, 6, 6]} />
          <meshStandardMaterial color={scute} />
        </mesh>
        {[-0.36, -0.58, -0.8].map((tz, idx) => (
          <React.Fragment key={idx}>
            <mesh position={[-0.17, -0.06, tz]}>
              <coneGeometry args={[0.024, 0.08, 5]} />
              <meshStandardMaterial color="#fef9c3" roughness={0.4} />
            </mesh>
            <mesh position={[0.17, -0.06, tz]}>
              <coneGeometry args={[0.024, 0.08, 5]} />
              <meshStandardMaterial color="#fef9c3" roughness={0.4} />
            </mesh>
          </React.Fragment>
        ))}
        <group ref={jawRef} position={[0, -0.08, -0.1]}>
          <mesh position={[0, -0.02, -0.48]} rotation={[Math.PI / 2, 0, 0]} scale={[0.82, 1, 0.45]}>
            <capsuleGeometry args={[0.18, 0.72, 6, 8]} />
            <meshStandardMaterial color={belly} roughness={0.78} />
          </mesh>
        </group>
      </group>

      {[
        {x: -0.46, z: -0.52, ry: 0.4},
        {x: 0.46, z: -0.52, ry: -0.4},
        {x: -0.48, z: 0.54, ry: -0.35},
        {x: 0.48, z: 0.54, ry: 0.35},
      ].map((leg, i) => (
        <group key={i} position={[leg.x, 0.16, leg.z]} rotation={[0, leg.ry, 0]}>
          <mesh rotation={[0, 0, leg.x < 0 ? 1.05 : -1.05]}>
            <capsuleGeometry args={[0.085, 0.28, 6, 8]} />
            <meshStandardMaterial color={hide} roughness={0.78} />
          </mesh>
          <mesh position={[leg.x < 0 ? -0.14 : 0.14, -0.1, -0.06]} scale={[1.2, 0.45, 1.3]}>
            <sphereGeometry args={[0.09, 8, 6]} />
            <meshStandardMaterial color={scute} roughness={0.8} />
          </mesh>
        </group>
      ))}

      <group ref={tail1Ref} position={[0, 0.24, 0.92]}>
        <mesh position={[0, 0, 0.48]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.25, 0.15, 0.98, 10]} />
          <meshStandardMaterial color={hide} roughness={0.74} />
        </mesh>
        <mesh position={[0, 0.19, 0.42]} scale={[0.5, 0.8, 1.6]}>
          <dodecahedronGeometry args={[0.11, 0]} />
          <meshStandardMaterial color={scute} roughness={0.78} />
        </mesh>
        <group ref={tail2Ref} position={[0, 0, 0.95]}>
          <mesh position={[0, 0, 0.54]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.15, 1.1, 8]} />
            <meshStandardMaterial color={scute} roughness={0.76} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Reusable Murky Sunken Forest Lake with Dark Greenish-Brown Swirling Water, Sloped Muddy Basin,
 * Irregular Uneven Stone Rim (Terha-Merha), Cattail Reeds, Floating Log & Optional Crocodile.
 */
function MurkyForestLakeInstance({
  spec,
  paused,
  atmosphereRef,
}: {
  spec: MurkyLakeSpec;
  paused: boolean;
  atmosphereRef: MutableRefObject<AtmosphereState>;
  [key: string]: any;
}) {
  const crocRef = useRef<THREE.Group>(null);
  const rippleRef = useRef<THREE.Mesh>(null);
  const lakeWater = useMemo(
    () => createMurkyLakeWaterTextures(spec.seed),
    [spec.seed],
  );
  const lakeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const rockMaps = useMemo(() => getRockMaps(), []);
  const soilMaps = useMemo(() => getFarmSoilMaps(), []);

  const {waterGeo, bedGeo, mudBankGeo} = useMemo(
    () => ({
      waterGeo: createIrregularLakeGeometry(spec, 0.96, MURKY_LAKE_WATER_Y, 6, 52),
      bedGeo: createIrregularLakeGeometry(spec, 0.9, MURKY_LAKE_BED_Y + 0.04, 4, 44),
      mudBankGeo: createIrregularMudBankGeometry(spec, 56),
    }),
    [spec],
  );

  // Irregular, organic, uneven stone rim rocks (varied sizes, clusters, gaps & tilts — NOT symmetric!)
  const {rimRocks, reeds} = useMemo(() => {
    const rng = createSeededRandom(spec.seed);
    const rockColors = ['#66635b', '#756f64', '#575b56', '#6b6458', '#525852'];
    const rocks: {
      x: number;
      y: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      rx: number;
      ry: number;
      rz: number;
      color: string;
      moss: boolean;
      colliderR: number;
    }[] = [];

    const count = 52;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.2;
      if (i % 7 === 3) continue; // Organic muddy gap with cattail reeds
      const baseR = getMurkyLakeRadius(ang, spec.baseR, spec.phaseShift);
      const radialOffset = -0.35 + rng() * 1.5;
      const dist = baseR + radialOffset;
      const sx = 0.55 + rng() * 0.98;
      const sy = 0.34 + rng() * 0.64;
      const sz = 0.52 + rng() * 0.94;
      rocks.push({
        x: Math.cos(ang) * dist,
        y: sy * 0.32 - (radialOffset < 0.25 ? 0.18 : 0.02),
        z: Math.sin(ang) * dist,
        sx,
        sy,
        sz,
        rx: (rng() - 0.5) * 0.5,
        ry: rng() * Math.PI * 2,
        rz: (rng() - 0.5) * 0.5,
        color: rockColors[i % rockColors.length],
        moss: rng() > 0.35,
        colliderR: Math.max(sx, sz) * 0.85,
      });
    }

    const reedList: {x: number; y: number; z: number; h: number; yaw: number}[] = [];
    for (let i = 0; i < 26; i++) {
      const ang = rng() * Math.PI * 2;
      const r = getMurkyLakeRadius(ang, spec.baseR, spec.phaseShift) - 0.3 + rng() * 1.15;
      reedList.push({
        x: Math.cos(ang) * r,
        y: -0.32,
        z: Math.sin(ang) * r,
        h: 1.05 + rng() * 0.68,
        yaw: rng() * Math.PI * 2,
      });
    }

    return {rimRocks: rocks, reeds: reedList};
  }, [spec]);

  useEffect(() => {
    return () => {
      lakeWater.colorMap.dispose();
      lakeWater.bumpMap.dispose();
      waterGeo.dispose();
      bedGeo.dispose();
      mudBankGeo.dispose();
    };
  }, [lakeWater, waterGeo, bedGeo, mudBankGeo]);

  useFrame(({clock}, delta) => {
    syncStandardWaterMood(lakeMatRef.current, atmosphereRef.current, true);
    if (paused) return;
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    lakeWater.colorMap.offset.x += dt * 0.012;
    lakeWater.colorMap.offset.y += Math.sin(t * 0.25 + spec.id) * dt * 0.008;
    lakeWater.bumpMap.offset.x -= dt * 0.025;
    lakeWater.bumpMap.offset.y += dt * 0.018;

    if (spec.hasCroc && crocRef.current) {
      const phase = t * 0.22;
      const cx = Math.cos(phase) * 4.8 + Math.sin(phase * 2) * 1.2;
      const cz = Math.sin(phase) * 3.9 + 1.4;
      const vx = (-Math.sin(phase) * 4.8 + Math.cos(phase * 2) * 2.4) * 0.22;
      const vz = Math.cos(phase) * 3.9 * 0.22;

      crocRef.current.position.set(
        cx,
        MURKY_LAKE_WATER_Y - 0.14 + Math.sin(t * 1.7) * 0.035,
        cz,
      );
      crocRef.current.rotation.y = Math.atan2(vx, vz) + Math.PI;

      if (rippleRef.current) {
        rippleRef.current.position.set(cx, MURKY_LAKE_WATER_Y + 0.03, cz);
        const pulse = 1 + ((t * 0.55) % 1) * 0.75;
        rippleRef.current.scale.setScalar(pulse);
      }
    }
  });

  return (
    <group position={[spec.x, 0, spec.z]}>
      <mesh geometry={bedGeo} receiveShadow>
        <meshStandardMaterial color="#2c2418" bumpMap={soilMaps.bumpMap} bumpScale={0.1} roughness={0.96} />
      </mesh>
      <mesh geometry={mudBankGeo} receiveShadow>
        <meshStandardMaterial
          color="#59462d"
          map={soilMaps.map}
          bumpMap={soilMaps.bumpMap}
          bumpScale={0.14}
          roughness={0.92}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Always-Visible Standard PBR Murky Lagoon Water with Depth, Subtle Ripples & Swamp Sheen */}
      <mesh geometry={waterGeo} receiveShadow>
        <meshStandardMaterial
          ref={lakeMatRef}
          map={lakeWater.colorMap}
          bumpMap={lakeWater.bumpMap}
          bumpScale={0.055}
          color="#86995d"
          roughness={0.24}
          metalness={0.14}
          transparent
          opacity={0.93}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Floating Mossy Half-Submerged Swamp Log */}
      <mesh
        position={[spec.id === 1 ? -3.2 : 2.8, MURKY_LAKE_WATER_Y + 0.08, spec.id === 1 ? -2.6 : 2.1]}
        rotation={[0.05, spec.id === 1 ? 0.75 : -0.62, Math.PI / 2]}>
        <cylinderGeometry args={[0.24, 0.28, 3.9, 8]} />
        <meshStandardMaterial color="#4a3824" roughness={0.95} />
      </mesh>

      {/* Irregular, Organic, Uneven Stone Rim (Terha-Merha) with Solid Colliders */}
      <RigidBody type="fixed" colliders={false} name={`murky-lake-rim-${spec.id}`}>
        <CylinderCollider args={[1.6, spec.baseR - 2.6]} position={[0, 0.4, 0]} />
        {rimRocks.map((rk, i) => (
          <React.Fragment key={i}>
            {i % 2 === 0 && (
              <CylinderCollider
                args={[rk.sy * 0.7, rk.colliderR]}
                position={[rk.x, rk.sy * 0.5, rk.z]}
              />
            )}
            <group position={[rk.x, rk.y, rk.z]} rotation={[rk.rx, rk.ry, rk.rz]}>
              <mesh scale={[rk.sx, rk.sy, rk.sz]} receiveShadow>
                <dodecahedronGeometry args={[1, 1]} />
                <meshStandardMaterial
                  color={rk.color}
                  map={rockMaps.map}
                  bumpMap={rockMaps.bumpMap}
                  bumpScale={0.09}
                  roughness={0.9}
                />
              </mesh>
              {rk.moss && (
                <mesh
                  position={[0, rk.sy * 0.65, 0]}
                  scale={[rk.sx * 0.72, rk.sy * 0.25, rk.sz * 0.68]}>
                  <sphereGeometry args={[0.92, 8, 6]} />
                  <meshStandardMaterial color="#4a6b2c" roughness={0.94} />
                </mesh>
              )}
            </group>
          </React.Fragment>
        ))}
      </RigidBody>

      {/* Marsh Cattail Reeds & Water Grasses */}
      {reeds.map((rd, idx) => (
        <group key={idx} position={[rd.x, rd.y, rd.z]} rotation={[0, rd.yaw, 0]}>
          {[-0.1, 0, 0.1].map((ox, sIdx) => (
            <group
              key={sIdx}
              position={[ox, 0, (sIdx - 1) * 0.08]}
              rotation={[(sIdx - 1) * 0.12, 0, -ox * 0.9]}>
              <mesh position={[0, rd.h * 0.5, 0]}>
                <cylinderGeometry args={[0.02, 0.03, rd.h, 5]} />
                <meshStandardMaterial color="#4d6e2d" roughness={0.86} />
              </mesh>
              {sIdx === 1 && (
                <mesh position={[0, rd.h * 0.85, 0]}>
                  <capsuleGeometry args={[0.055, 0.22, 4, 6]} />
                  <meshStandardMaterial color="#59331a" roughness={0.94} />
                </mesh>
              )}
            </group>
          ))}
        </group>
      ))}

      {/* 1 Animated Crocodile swimming & prowling Lake 1 */}
      {spec.hasCroc && (
        <>
          <group ref={crocRef} position={[3.5, MURKY_LAKE_WATER_Y - 0.12, 2.2]}>
            <CrocodileModel paused={paused} />
          </group>
          <mesh
            ref={rippleRef}
            position={[3.5, MURKY_LAKE_WATER_Y + 0.03, 2.2]}
            rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.05, 1.32, 20]} />
            <meshBasicMaterial color="#9aa878" transparent opacity={0.36} />
          </mesh>
        </>
      )}
    </group>
  );
}

/** Majestic Smooth Anatomical Forest Lion facing -Z with paws strictly at Y = 0. */
function SmoothLionModel({
  moving,
  stalking,
}: {
  moving: boolean;
  stalking: boolean;
}) {
  const fl = useRef<THREE.Group>(null);
  const fr = useRef<THREE.Group>(null);
  const bl = useRef<THREE.Group>(null);
  const br = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const bodyRoot = useRef<THREE.Group>(null);
  const fur = useMemo(() => getFurMaps(), []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const rate = stalking ? 9.5 : 7.8;
    const swing = moving ? Math.sin(t * rate) * (stalking ? 0.44 : 0.36) : 0;
    if (fl.current) fl.current.rotation.x = swing;
    if (br.current) br.current.rotation.x = swing;
    if (fr.current) fr.current.rotation.x = -swing;
    if (bl.current) bl.current.rotation.x = -swing;
    if (tail.current) {
      tail.current.rotation.z = Math.sin(t * (stalking ? 6.2 : 3.4)) * 0.3;
    }
    if (head.current) {
      head.current.rotation.y = moving ? 0 : Math.sin(t * 1.1) * 0.2;
      head.current.rotation.x = stalking ? 0.14 + Math.sin(t * 4.5) * 0.08 : 0;
    }
    if (bodyRoot.current) {
      // Safe non-destructive periodic pounce-threat crouch while stalking the villager
      const lungeWave = stalking ? Math.max(0, Math.sin(t * 2.4)) : 0;
      bodyRoot.current.position.y = lungeWave * 0.14;
      bodyRoot.current.rotation.x = -lungeWave * 0.12;
    }
  });

  const coat = '#c48b3b';
  const mane = '#5a2b10';
  const muzzle = '#e3c78e';

  return (
    <group ref={bodyRoot}>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.88, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      <mesh position={[0, 0.94, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.33, 0.86, 10, 14]} />
        <meshStandardMaterial color={coat} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.018} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.96, -0.38]} scale={[1.08, 1.05, 1.0]} castShadow>
        <sphereGeometry args={[0.34, 12, 10]} />
        <meshStandardMaterial color={coat} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.018} roughness={0.78} />
      </mesh>

      <group ref={head} position={[0, 1.14, -0.74]}>
        <mesh position={[0, 0.02, 0.04]} scale={[1.18, 1.2, 1.05]} castShadow>
          <dodecahedronGeometry args={[0.38, 1]} />
          <meshStandardMaterial color={mane} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.035} roughness={0.92} />
        </mesh>
        <mesh position={[0, -0.14, 0.14]} scale={[1.05, 1.0, 0.9]}>
          <dodecahedronGeometry args={[0.32, 1]} />
          <meshStandardMaterial color="#451f0a" map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.032} roughness={0.94} />
        </mesh>
        <mesh position={[0, 0.04, -0.16]} castShadow>
          <sphereGeometry args={[0.24, 14, 12]} />
          <meshStandardMaterial color={coat} map={fur.map} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.04, -0.36]} scale={[1.05, 0.82, 0.95]}>
          <sphereGeometry args={[0.135, 12, 10]} />
          <meshStandardMaterial color={muzzle} roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.01, -0.48]}>
          <sphereGeometry args={[0.048, 8, 6]} />
          <meshStandardMaterial color="#1c1917" roughness={0.35} />
        </mesh>
        {[-0.12, 0.12].map((ex, idx) => (
          <mesh key={idx} position={[ex, 0.1, -0.34]}>
            <sphereGeometry args={[0.03, 8, 6]} />
            <meshStandardMaterial
              color={stalking ? '#fb923c' : '#f59e0b'}
              emissive={stalking ? '#ea580c' : '#b45309'}
              emissiveIntensity={stalking ? 0.6 : 0.3}
            />
          </mesh>
        ))}
        <mesh position={[-0.22, 0.28, -0.06]} scale={[0.9, 0.9, 0.5]}>
          <sphereGeometry args={[0.085, 8, 8]} />
          <meshStandardMaterial color={coat} roughness={0.82} />
        </mesh>
        <mesh position={[0.22, 0.28, -0.06]} scale={[0.9, 0.9, 0.5]}>
          <sphereGeometry args={[0.085, 8, 8]} />
          <meshStandardMaterial color={coat} roughness={0.82} />
        </mesh>
      </group>

      <group ref={tail} position={[0, 1.0, 0.72]}>
        <mesh position={[0, -0.22, 0.26]} rotation={[0.68, 0, 0]}>
          <capsuleGeometry args={[0.036, 0.65, 6, 8]} />
          <meshStandardMaterial color={coat} roughness={0.82} />
        </mesh>
        <mesh position={[0, -0.48, 0.52]} scale={[0.85, 1.35, 0.85]}>
          <sphereGeometry args={[0.09, 8, 8]} />
          <meshStandardMaterial color={mane} roughness={0.92} />
        </mesh>
      </group>

      {[
        {ref: fl, x: -0.22, z: -0.44},
        {ref: fr, x: 0.22, z: -0.44},
        {ref: bl, x: -0.22, z: 0.44},
        {ref: br, x: 0.22, z: 0.44},
      ].map((leg, i) => (
        <group key={i} ref={leg.ref} position={[leg.x, 0.68, leg.z]}>
          <mesh position={[0, -0.3, 0]} castShadow>
            <cylinderGeometry args={[0.095, 0.072, 0.6, 10]} />
            <meshStandardMaterial color={coat} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.62, -0.04]} scale={[1.1, 0.65, 1.35]}>
            <sphereGeometry args={[0.088, 10, 8]} />
            <meshStandardMaterial color={muzzle} roughness={0.84} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Villager NPC in the jungle being stalked/cornered by the Lion until Tariq rescues him!
 * Displays a clear pulsing 3D alert ring & floating exclamation beacon while in danger,
 * switching to a relieved, safe stance once Tariq drives the lion away.
 */
function JungleVillagerInDanger({
  rescued,
  paused,
}: {
  rescued: boolean;
  paused: boolean;
}) {
  const npcRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Group>(null);
  const outerDangerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const celebrateTimerRef = useRef(0);
  const prevRescuedRef = useRef(rescued);

  useFrame(({clock}, delta) => {
    if (paused) return;
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    if (rescued && !prevRescuedRef.current) {
      prevRescuedRef.current = true;
      celebrateTimerRef.current = 1.6;
    } else if (!rescued && prevRescuedRef.current) {
      prevRescuedRef.current = false;
      celebrateTimerRef.current = 0;
    }

    if (celebrateTimerRef.current > 0) {
      celebrateTimerRef.current = Math.max(0, celebrateTimerRef.current - dt);
    }

    if (npcRef.current) {
      if (!rescued) {
        // Nervously pivots to watch the circling lion while waving arms for help
        npcRef.current.rotation.y = Math.sin(t * 2.2) * 0.75 + Math.PI * 0.25;
        npcRef.current.position.y = 0;
      } else {
        // Relieved cheerful bounce right after rescue, then calm grateful idle facing Tariq/south
        npcRef.current.rotation.y = Math.PI + Math.sin(t * 0.8) * 0.18;
        npcRef.current.position.y =
          celebrateTimerRef.current > 0
            ? Math.abs(Math.sin(t * 9.5)) * 0.22 * Math.min(1, celebrateTimerRef.current)
            : 0;
      }
    }

    if (beaconRef.current) {
      beaconRef.current.position.y = 2.65 + Math.sin(t * 4.5) * 0.18;
      beaconRef.current.rotation.y = t * 1.8;
    }

    if (outerDangerRingRef.current) {
      const pulse = 1 + Math.sin(t * 4.8) * 0.05;
      outerDangerRingRef.current.scale.setScalar(pulse);
    }

    if (innerRingRef.current) {
      const pulse = rescued ? 1 : 1 + Math.sin(t * 5.2) * 0.1;
      innerRingRef.current.scale.setScalar(pulse);
    }
  });

  return (
    <group position={[JUNGLE_RESCUE_POS.x, 0, JUNGLE_RESCUE_POS.z]}>
      {/* Fallen forest log behind the villager giving dramatic cornered context */}
      <mesh position={[1.4, 0.26, -1.2]} rotation={[0, 0.65, Math.PI / 2]} receiveShadow>
        <cylinderGeometry args={[0.26, 0.3, 3.2, 8]} />
        <meshStandardMaterial color="#59381d" roughness={0.94} />
      </mesh>
      {/* Dropped woven harvest basket beside him */}
      <mesh position={[0.9, 0.16, 0.45]}>
        <cylinderGeometry args={[0.24, 0.18, 0.28, 10]} />
        <meshStandardMaterial color="#b48342" roughness={0.92} />
      </mesh>

      {/* Solid Villager NPC (waves frantically in 'action' state while in danger, calm 'idle' when rescued) */}
      <RigidBody type="fixed" colliders={false} name="jungle-rescue-villager">
        <CapsuleCollider args={[0.45, 0.38]} position={[0, 0.85, 0]} />
        <group ref={npcRef}>
          <SmoothFarmerModel
            state={rescued ? 'idle' : 'action'}
            equippedTool="none"
            skinColor="#c98e63"
            kurtaColor="#0284c7"
            pantsColor="#f5f5f4"
            capColor="#fef3c7"
            scarfColor="#f59e0b"
            scale={1.0}
          />
        </group>
      </RigidBody>

      {/* Prominent Outer Red Danger Zone Ring framing both Villager & Stalking Lion */}
      {!rescued && (
        <mesh
          ref={outerDangerRingRef}
          position={[0, 0.045, 0]}
          rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.55, 4.15, 32]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.78} />
        </mesh>
      )}

      {/* Inner Villager Ring (Red Alert when in danger -> Soft Emerald Safe ring when rescued) */}
      <mesh
        ref={innerRingRef}
        position={[0, 0.055, 0]}
        rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.2, 1.58, 24]} />
        <meshBasicMaterial
          color={rescued ? '#34d399' : '#fb923c'}
          transparent
          opacity={rescued ? 0.55 : 0.88}
        />
      </mesh>

      {/* Floating 3D Alert Beacon (! when in danger, vanishes cleanly once rescued) */}
      {!rescued && (
        <group ref={beaconRef} position={[0, 2.65, 0]}>
          <mesh position={[0, 0.28, 0]}>
            <capsuleGeometry args={[0.11, 0.44, 6, 8]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#f97316"
              emissiveIntensity={1.6}
            />
          </mesh>
          <mesh position={[0, -0.18, 0]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#f59e0b"
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * Physics-backed Forest Lion:
 * - While `!villagerRescued`: actively stalks and circles tightly around the trapped villager at JUNGLE_RESCUE_POS
 *   with periodic lunging posture and growls so the danger is unmistakable.
 * - Once `villagerRescued` becomes `true`: immediately recoils & retreats deep into the northern forest
 *   and resumes peaceful roaming far from the rescued villager!
 */
function RoamingForestLion({
  paused,
  villagerRescued,
}: {
  paused: boolean;
  villagerRescued: boolean;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const visualRef = useRef<THREE.Group>(null);
  const [walking, setWalking] = useState(true);
  const prevRescuedRef = useRef(villagerRescued);

  const ai = useRef({
    homeX: -22,
    homeZ: -138,
    targetX: -26,
    targetZ: -138,
    rotY: 0.4,
    stalkAngle: 0,
    retreatTimer: 0,
    waitTimer: 0.8,
    walkTimer: 4.0,
    moving: true,
    lastRoarTime: -20,
  });

  useFrame(({camera, clock}, delta) => {
    if (paused) return;
    const body = bodyRef.current;
    const vis = visualRef.current;
    if (!body || !vis || !isBodyAlive(body)) return;

    const dt = Math.min(delta, 0.05);
    const t = body.translation();
    const state = ai.current;
    const now = clock.getElapsedTime();

    // Detect rescue trigger -> startled hop & sprint away deep into the northern woods!
    if (villagerRescued && !prevRescuedRef.current) {
      prevRescuedRef.current = true;
      state.retreatTimer = 4.6;
      state.waitTimer = 0;
      state.targetX = -20;
      state.targetZ = -142;
      state.walkTimer = 5.2;
      wildlifeVelScratch.x = 0;
      wildlifeVelScratch.y = 3.6;
      wildlifeVelScratch.z = -5.5;
      body.setLinvel(wildlifeVelScratch, true);
    } else if (!villagerRescued && prevRescuedRef.current) {
      prevRescuedRef.current = false;
      state.retreatTimer = 0;
    }

    // Proximity lion growl/roar
    if (
      now - state.lastRoarTime > (villagerRescued ? 11.0 : 7.0) &&
      Math.hypot(camera.position.x - t.x, camera.position.z - t.z) < 18.5
    ) {
      state.lastRoarTime = now;
      gameAudio.playLionRoar();
    }

    // === MODE A: STALKING / ATTACKING THE TRAPPED VILLAGER ===
    if (!villagerRescued) {
      state.stalkAngle += dt * 0.92;
      // Tightly circles around the villager at ~3.0m, bobbing slightly closer on lunge beats
      const lungeIn = Math.max(0, Math.sin(now * 2.4)) * 0.72;
      const orbitR = 3.25 - lungeIn;
      const desiredX = JUNGLE_RESCUE_POS.x + Math.cos(state.stalkAngle) * orbitR;
      const desiredZ = JUNGLE_RESCUE_POS.z + Math.sin(state.stalkAngle) * orbitR;

      const dx = desiredX - t.x;
      const dz = desiredZ - t.z;
      const dist = Math.hypot(dx, dz);
      const speed = Math.min(4.2, dist * 3.4);

      wildlifeVelScratch.x = dist > 0.05 ? (dx / dist) * speed : 0;
      wildlifeVelScratch.y = body.linvel().y;
      wildlifeVelScratch.z = dist > 0.05 ? (dz / dist) * speed : 0;
      body.setLinvel(wildlifeVelScratch, true);

      // Keep head locked menacingly toward the trapped villager
      const faceDx = JUNGLE_RESCUE_POS.x - t.x;
      const faceDz = JUNGLE_RESCUE_POS.z - t.z;
      const targetRotY = Math.atan2(faceDx, faceDz) + Math.PI;
      const turn =
        THREE.MathUtils.euclideanModulo(
          targetRotY - state.rotY + Math.PI,
          Math.PI * 2,
        ) - Math.PI;
      state.rotY += THREE.MathUtils.clamp(turn, -5.5 * dt, 5.5 * dt);
      vis.rotation.y = state.rotY;

      if (!state.moving) {
        state.moving = true;
        setWalking(true);
      }
      return;
    }

    // === MODE B: DRIVEN AWAY -> RETREATING & PEACEFUL DEEP-FOREST ROAMING ===
    if (state.retreatTimer > 0) {
      state.retreatTimer = Math.max(0, state.retreatTimer - dt);
    }

    if (state.waitTimer > 0 && state.retreatTimer <= 0) {
      state.waitTimer -= dt;
      wildlifeVelScratch.x = 0;
      wildlifeVelScratch.y = body.linvel().y;
      wildlifeVelScratch.z = 0;
      body.setLinvel(wildlifeVelScratch, true);
      if (state.moving) {
        state.moving = false;
        setWalking(false);
      }
      if (state.waitTimer <= 0) {
        for (let attempt = 0; attempt < 12; attempt++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 5 + Math.random() * 14;
          const tx = THREE.MathUtils.clamp(state.homeX + Math.cos(ang) * dist, -68, 4);
          const tz = THREE.MathUtils.clamp(state.homeZ + Math.sin(ang) * dist, -144, -130);
          if (Math.hypot(tx - CAMP_CENTER.x, tz - CAMP_CENTER.z) < CAMP_CLEARING_RADIUS + 2) {
            continue;
          }
          if (Math.hypot(tx - JUNGLE_RESCUE_POS.x, tz - JUNGLE_RESCUE_POS.z) < 14) {
            continue;
          }
          if (isInMurkyLakeBasin(tx, tz, 3.2)) continue;
          state.targetX = tx;
          state.targetZ = tz;
          break;
        }
        state.walkTimer = 4.5 + Math.random() * 3.5;
      }
      return;
    }

    state.walkTimer -= dt;
    let dx = state.targetX - t.x;
    let dz = state.targetZ - t.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 1.1 || state.walkTimer <= 0) {
      state.waitTimer = 2.0 + Math.random() * 2.8;
      return;
    }

    dx /= dist;
    dz /= dist;

    // Steer cleanly away from both murky lakes & camp clearing
    for (let i = 0; i < MURKY_LAKE_SPECS.length; i++) {
      const lk = MURKY_LAKE_SPECS[i];
      const ldx = t.x - lk.x;
      const ldz = t.z - lk.z;
      const ldist = Math.hypot(ldx, ldz);
      if (ldist < lk.baseR + 4.8 && ldist > 0.01) {
        dx += (ldx / ldist) * 1.6;
        dz += (ldz / ldist) * 1.6;
      }
    }
    const campDx = t.x - CAMP_CENTER.x;
    const campDz = t.z - CAMP_CENTER.z;
    const campDist = Math.hypot(campDx, campDz);
    if (campDist < CAMP_CLEARING_RADIUS + 2.5 && campDist > 0.01) {
      dx += (campDx / campDist) * 1.6;
      dz += (campDz / campDist) * 1.6;
    }

    const norm = Math.hypot(dx, dz) || 1;
    dx /= norm;
    dz /= norm;

    const targetRotY = Math.atan2(dx, dz) + Math.PI;
    const turn =
      THREE.MathUtils.euclideanModulo(
        targetRotY - state.rotY + Math.PI,
        Math.PI * 2,
      ) - Math.PI;
    state.rotY += THREE.MathUtils.clamp(turn, -4.5 * dt, 4.5 * dt);

    const roamSpeed = state.retreatTimer > 0 ? 7.2 : 2.15;
    wildlifeVelScratch.x = dx * roamSpeed;
    wildlifeVelScratch.y = body.linvel().y;
    wildlifeVelScratch.z = dz * roamSpeed;
    body.setLinvel(wildlifeVelScratch, true);
    vis.rotation.y = state.rotY;

    if (!state.moving) {
      state.moving = true;
      setWalking(true);
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="dynamic"
      position={[JUNGLE_RESCUE_POS.x - 3.2, 0.15, JUNGLE_RESCUE_POS.z + 1.0]}
      colliders={false}
      mass={4}
      lockRotations
      linearDamping={0.4}
      name="forest-lion">
      <CapsuleCollider args={[0.5, 0.52]} position={[0, 1.02, 0]} friction={0} />
      <group ref={visualRef}>
        <SmoothLionModel moving={walking} stalking={!villagerRescued} />
      </group>
    </RigidBody>
  );
}

/** Single Slithering Forest Snake gliding smoothly around the forest behind the camping area. */
function RoamingForestSnake({
  homeX,
  homeZ,
  primaryColor,
  bandColor,
  phaseOffset,
  paused,
}: {
  homeX: number;
  homeZ: number;
  primaryColor: string;
  bandColor: string;
  phaseOffset: number;
  paused: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const [moving, setMoving] = useState(true);
  const ai = useRef({
    x: homeX,
    z: homeZ,
    rotY: phaseOffset,
    targetX: homeX + 4,
    targetZ: homeZ - 3,
    waitTimer: 0.4,
    slitherTimer: 5.0,
    moving: true,
    lastHissTime: -15,
  });

  useFrame(({camera, clock}, delta) => {
    if (paused || !groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const state = ai.current;

    const now = clock.getElapsedTime();
    if (
      now - state.lastHissTime > 7.5 &&
      Math.hypot(camera.position.x - state.x, camera.position.z - state.z) < 12.5
    ) {
      state.lastHissTime = now;
      gameAudio.playSnakeHiss();
    }

    if (state.waitTimer > 0) {
      state.waitTimer -= dt;
      if (state.moving) {
        state.moving = false;
        setMoving(false);
      }
      if (state.waitTimer <= 0) {
        for (let attempt = 0; attempt < 8; attempt++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 3.5 + Math.random() * 9.5;
          const tx = THREE.MathUtils.clamp(homeX + Math.cos(ang) * dist, -110, 4);
          const tz = THREE.MathUtils.clamp(homeZ + Math.sin(ang) * dist, -142, -104);
          if (Math.hypot(tx - CAMP_CENTER.x, tz - CAMP_CENTER.z) < CAMP_CLEARING_RADIUS + 1.5) {
            continue;
          }
          if (isInMurkyLakeBasin(tx, tz, 2.5)) continue;
          state.targetX = tx;
          state.targetZ = tz;
          break;
        }
        state.slitherTimer = 4.0 + Math.random() * 3.5;
      }
      return;
    }

    state.slitherTimer -= dt;
    let dx = state.targetX - state.x;
    let dz = state.targetZ - state.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.7 || state.slitherTimer <= 0) {
      state.waitTimer = 1.4 + Math.random() * 2.2;
      return;
    }

    dx /= dist;
    dz /= dist;

    for (let i = 0; i < MURKY_LAKE_SPECS.length; i++) {
      const lk = MURKY_LAKE_SPECS[i];
      const ldx = state.x - lk.x;
      const ldz = state.z - lk.z;
      const ldist = Math.hypot(ldx, ldz);
      if (ldist < lk.baseR + 4.2 && ldist > 0.01) {
        dx += (ldx / ldist) * 1.5;
        dz += (ldz / ldist) * 1.5;
      }
    }
    const norm = Math.hypot(dx, dz) || 1;
    dx /= norm;
    dz /= norm;

    const targetRotY = Math.atan2(dx, dz) + Math.PI;
    const turn =
      THREE.MathUtils.euclideanModulo(
        targetRotY - state.rotY + Math.PI,
        Math.PI * 2,
      ) - Math.PI;
    state.rotY += THREE.MathUtils.clamp(turn, -4.2 * dt, 4.2 * dt);

    const speed = 1.85;
    state.x += dx * speed * dt;
    state.z += dz * speed * dt;

    groupRef.current.position.set(state.x, 0.02, state.z);
    groupRef.current.rotation.y = state.rotY;

    if (!state.moving) {
      state.moving = true;
      setMoving(true);
    }
  });

  return (
    <group ref={groupRef} position={[homeX, 0.02, homeZ]}>
      <SmoothSnakeModel
        primaryColor={primaryColor}
        bandColor={bandColor}
        moving={moving}
        phaseOffset={phaseOffset}
      />
    </group>
  );
}

/** Articulated Undulating 3D Forest Snake facing -Z with belly resting cleanly on Y = 0. */
function SmoothSnakeModel({
  primaryColor,
  bandColor,
  moving,
  phaseOffset,
}: {
  primaryColor: string;
  bandColor: string;
  moving: boolean;
  phaseOffset: number;
}) {
  const segCount = 9;
  const segRefs = useRef<(THREE.Mesh | null)[]>([]);
  const headRef = useRef<THREE.Group>(null);
  const tongueRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime() + phaseOffset;
    const freq = moving ? 6.8 : 2.1;
    const amp = moving ? 0.24 : 0.08;

    if (headRef.current) {
      headRef.current.position.x = Math.sin(t * freq) * amp * 0.45;
      headRef.current.rotation.y = Math.cos(t * freq) * (moving ? 0.25 : 0.12);
    }
    if (tongueRef.current) {
      tongueRef.current.visible = Math.sin(t * 2.6) > 0.55;
    }
    for (let i = 0; i < segCount; i++) {
      const seg = segRefs.current[i];
      if (!seg) continue;
      seg.position.x = Math.sin(t * freq - (i + 1) * 0.68) * amp;
    }
  });

  return (
    <group>
      <group ref={headRef} position={[0, 0.11, -0.18]}>
        <mesh scale={[1.05, 0.68, 1.4]} castShadow>
          <sphereGeometry args={[0.115, 10, 8]} />
          <meshStandardMaterial color={primaryColor} roughness={0.55} />
        </mesh>
        <mesh position={[-0.065, 0.045, -0.06]}>
          <sphereGeometry args={[0.024, 6, 6]} />
          <meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0.065, 0.045, -0.06]}>
          <sphereGeometry args={[0.024, 6, 6]} />
          <meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.4} />
        </mesh>
        <mesh ref={tongueRef} position={[0, -0.01, -0.22]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.008, 0.014, 0.16, 4]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
      </group>

      {Array.from({length: segCount}, (_, i) => {
        const radius = 0.105 * (1 - (i / segCount) * 0.68);
        return (
          <mesh
            key={i}
            ref={(el) => {
              segRefs.current[i] = el;
            }}
            position={[0, radius, 0.06 + i * 0.22]}
            scale={[1, 0.85, 1.38]}>
            <sphereGeometry args={[radius, 10, 8]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? primaryColor : bandColor}
              roughness={0.36}
              metalness={0.08}
            />
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * Complete Deep Forest Zone behind the Camping Area:
 * - Murky Sunken Lake #1 (with armored Crocodile)
 * - Murky Sunken Lake #2 (in the open forest ahead/beyond Lake #1)
 * - Jungle Villager in Danger + Stalking Forest Lion (rescuable by Tariq!)
 * - 2 Roaming Banded Forest Snakes
 */
export function JungleLakeAndWildlife({
  paused,
  atmosphereRef,
  villagerRescued,
}: {
  paused: boolean;
  atmosphereRef: MutableRefObject<AtmosphereState>;
  villagerRescued: boolean;
}) {
  return (
    <group>
      {MURKY_LAKE_SPECS.map((spec) => (
        <MurkyForestLakeInstance
          key={spec.id}
          spec={spec}
          paused={paused}
          atmosphereRef={atmosphereRef}
        />
      ))}
      <JungleVillagerInDanger rescued={villagerRescued} paused={paused} />
      <RoamingForestLion paused={paused} villagerRescued={villagerRescued} />
      <RoamingForestSnake
        homeX={-62}
        homeZ={-114}
        primaryColor="#365314"
        bandColor="#bef264"
        phaseOffset={0.6}
        paused={paused}
      />
      <RoamingForestSnake
        homeX={-24}
        homeZ={-136}
        primaryColor="#713f12"
        bandColor="#facc15"
        phaseOffset={2.8}
        paused={paused}
      />
    </group>
  );
}
