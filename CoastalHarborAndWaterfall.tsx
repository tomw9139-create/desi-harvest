import {useFrame} from '@react-three/fiber';
import {
  CuboidCollider,
  CylinderCollider,
  RigidBody,
} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {createSeededRandom} from '../utils';
import {
  getBarkMaps,
  getBeachSandMaps,
  getFoliageMaps,
  getRockMaps,
  getWoodMaps,
} from '../utils/proceduralTextures';
import type {AtmosphereState} from './FarmWorld';
import {
  createOceanWaterTextures,
  syncStandardWaterMood,
} from './RealisticWater';

/** Expanded 5x open world bounds (all existing farm landmarks stay untouched in their exact positions). */
export const WORLD_MIN_X = -158;
export const WORLD_MAX_X = 158;
export const WORLD_MIN_Z = -152; // Far North elevated mountain & waterfall base
export const WORLD_MAX_Z = 148; // Far South ocean horizon boundary

/** Coastal elevation & sea-level constants. */
export const COAST_SLOPE_START_Z = 54; // Existing farm plateau ends well south of all fields
export const BEACH_START_Z = 61; // Wide golden sandy beach starts smoothly along the coastal slope
export const SHORELINE_Z = 84.5;
export const OCEAN_WATER_Y = -2.55;
export const OCEAN_BED_Y = -4.1;

/** Northern Mountain Waterfall coordinates (far North of the 5x valley). */
export const WATERFALL_Z = -146;

/** Wooden Harbor (Bandargah) & Boat Shop coordinates on the southern sandy coast. */
export const HARBOR_PIER_X = 12;
export const HARBOR_DECK_Y = -1.55;
export const HARBOR_SHOP_POS = {x: HARBOR_PIER_X, z: 96.5} as const;
export const HARBOR_SHOP_INTERACT = {x: HARBOR_PIER_X, z: 93.2} as const;

/**
 * Smooth ground elevation profile:
 * - z <= 56: strictly Y = 0 (existing farm plateau completely untouched!)
 * - 56 < z < 84: gentle slope down from elevated farmland (Y=0) to sea-level beach (Y=-2.35)
 * - z >= 84: slopes gently underwater to ocean bed (Y=-4.1)
 */
export function getGroundElevation(z: number): number {
  if (z <= COAST_SLOPE_START_Z) return 0;
  if (z < SHORELINE_Z) {
    const t = (z - COAST_SLOPE_START_Z) / (SHORELINE_Z - COAST_SLOPE_START_Z);
    const smooth = t * t * (3 - 2 * t);
    return -2.35 * smooth;
  }
  const oceanT = Math.min(1, (z - SHORELINE_Z) / 18);
  return -2.35 - 1.75 * oceanT;
}

/**
 * Lowered river water surface elevation (-0.82m on the farm plateau) so natural earth/soil
 * (mitti) banks and riverbed edges are clearly visible before descending to the ocean (-2.55m).
 */
export function getRiverWaterY(z: number): number {
  if (z <= COAST_SLOPE_START_Z) return -0.82;
  if (z >= SHORELINE_Z) return OCEAN_WATER_Y;
  const t = (z - COAST_SLOPE_START_Z) / (SHORELINE_Z - COAST_SLOPE_START_Z);
  const smooth = t * t * (3 - 2 * t);
  return -0.82 + (OCEAN_WATER_Y - -0.82) * smooth;
}

/** Checks if player is standing on the Bandargah wooden pier. */
export function isOnHarborPier(x: number, z: number): boolean {
  return (
    Math.abs(x - HARBOR_PIER_X) <= 4.3 &&
    z >= 77.5 &&
    z <= 105.0
  );
}

/** Checks if player is at the Bandargah Harbor Boat Shop counter. */
export function isNearHarborShop(x: number, z: number): boolean {
  return (
    Math.hypot(x - HARBOR_SHOP_INTERACT.x, z - HARBOR_SHOP_INTERACT.z) <= 3.8 ||
    Math.hypot(x - HARBOR_SHOP_POS.x, z - HARBOR_SHOP_POS.z) <= 4.0
  );
}

/** Checks if player is swimming in the southern ocean (off the wooden pier). */
export function isInOceanWater(x: number, z: number): boolean {
  return z >= SHORELINE_Z - 0.8 && !isOnHarborPier(x, z);
}

/** Checks if player is at a scenic Fishing Spot (Bandargah Pier deck or sandy beach shoreline). */
export function isNearFishingSpot(x: number, z: number): boolean {
  const onPierFishingDeck =
    isOnHarborPier(x, z) && z >= 83 && !isNearHarborShop(x, z);
  const onBeachShoreline = z >= SHORELINE_Z - 6.5 && z <= SHORELINE_Z + 0.5;
  return onPierFishingDeck || onBeachShoreline;
}

/**
 * Natural Dense Forest & Stepped Rocky Cliff Borders sealing the West & East sides
 * of the 3x open world (while North holds Mountains + Waterfall and South holds Beach + Ocean).
 */
export function WestAndEastNaturalBorders() {
  const {cliffs, forestTrunks, forestCanopies} = useMemo(() => {
    const rng = createSeededRandom(314159);
    const cliffList: {
      x: number;
      y: number;
      z: number;
      rx: number;
      ry: number;
      rz: number;
      color: string;
    }[] = [];
    const trunkList: {x: number; y: number; z: number; h: number}[] = [];
    const canopyList: {
      x: number;
      y: number;
      z: number;
      r: number;
      color: string;
    }[] = [];

    const rockColors = ['#5e666b', '#6b7278', '#525b60', '#706a61'];
    const leafColors = ['#245922', '#2d6a27', '#35782c', '#1e4f1e'];

    for (const side of [-1, 1] as const) {
      const baseX = side === -1 ? WORLD_MIN_X - 3.5 : WORLD_MAX_X + 3.5;

      // Stepped rocky cliffs along West & East perimeters of the 5x world (z = -148 to +82)
      for (let z = -148; z <= 82; z += 14) {
        const gy = getGroundElevation(z);
        const h = 8.5 + rng() * 7.5;
        cliffList.push({
          x: baseX + side * (4.0 + rng() * 4.0),
          y: gy + h * 0.42,
          z: z + (rng() - 0.5) * 4,
          rx: 7.5 + rng() * 4.0,
          ry: h,
          rz: 9.5 + rng() * 3.5,
          color: rockColors[Math.floor(rng() * rockColors.length)],
        });
      }

      // Dense overlapping woodland forest treeline lining both sides (z = -144 to +58)
      for (let z = -144; z <= 56; z += 6.2) {
        for (let row = 0; row < 2; row++) {
          const tx = baseX + side * (row * 4.8 - 1.5) + (rng() - 0.5) * 2.2;
          const tz = z + (rng() - 0.5) * 2.5;
          const th = 4.4 + rng() * 2.6;
          trunkList.push({x: tx, y: th * 0.5, z: tz, h: th});
          canopyList.push({
            x: tx,
            y: th + 0.9,
            z: tz,
            r: 2.3 + rng() * 1.0,
            color: leafColors[Math.floor(rng() * leafColors.length)],
          });
        }
      }
    }

    return {
      cliffs: cliffList,
      forestTrunks: trunkList,
      forestCanopies: canopyList,
    };
  }, []);

  const trunkMeshRef = useRef<THREE.InstancedMesh>(null);
  const canopyMeshRef = useRef<THREE.InstancedMesh>(null);
  const rock = useMemo(() => getRockMaps(), []);
  const bark = useMemo(() => getBarkMaps(), []);
  const foliage = useMemo(() => getFoliageMaps(), []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    if (trunkMeshRef.current) {
      forestTrunks.forEach((tr, i) => {
        dummy.position.set(tr.x, tr.y, tr.z);
        dummy.scale.set(0.36, tr.h, 0.36);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        trunkMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      trunkMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    if (canopyMeshRef.current) {
      forestCanopies.forEach((c, i) => {
        dummy.position.set(c.x, c.y, c.z);
        dummy.scale.set(c.r, c.r * 0.92, c.r);
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.updateMatrix();
        canopyMeshRef.current!.setMatrixAt(i, dummy.matrix);
        col.set(c.color);
        canopyMeshRef.current!.setColorAt(i, col);
      });
      canopyMeshRef.current.instanceMatrix.needsUpdate = true;
      if (canopyMeshRef.current.instanceColor) {
        canopyMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [forestTrunks, forestCanopies]);

  return (
    <group>
      {/* Rocky West & East Cliff Ridge Formations */}
      {cliffs.map((c, idx) => (
        <mesh
          key={idx}
          position={[c.x, c.y, c.z]}
          scale={[c.rx, c.ry * 0.65, c.rz]}
          receiveShadow>
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color={c.color}
            map={rock.map}
            bumpMap={rock.bumpMap}
            bumpScale={0.14}
            roughness={0.94}
            flatShading
          />
        </mesh>
      ))}
      {/* Instanced Dense Woodland Forest Border (frustumCulled=false prevents popping) */}
      <instancedMesh
        ref={trunkMeshRef}
        args={[undefined, undefined, forestTrunks.length]}
        frustumCulled={false}>
        <cylinderGeometry args={[0.7, 1.0, 1, 7]} />
        <meshStandardMaterial color="#6e4e32" map={bark.map} roughness={0.94} />
      </instancedMesh>
      <instancedMesh
        ref={canopyMeshRef}
        args={[undefined, undefined, forestCanopies.length]}
        frustumCulled={false}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#ffffff" map={foliage.map} bumpMap={foliage.bumpMap} bumpScale={0.05} roughness={0.86} />
      </instancedMesh>
    </group>
  );
}

/** Rustic Coastal Trail Gate that locks the Sandy Beach & Fishing until Level 10. */
export function BeachLevelGate({
  unlocked,
  createSignTex,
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
}) {
  const gateTex = useMemo(
    () =>
      createSignTex(
        'BEACH & FISHING',
        'UNLOCK AT LEVEL 10',
        '#451a03',
        '#f59e0b',
        '#fef3c7',
        '#fde047',
      ),
    [createSignTex],
  );

  useEffect(() => {
    return () => gateTex.dispose();
  }, [gateTex]);

  if (unlocked) return null;

  return (
    <group position={[0, 0, COAST_SLOPE_START_Z]}>
      {/* Solid impassable coastal barrier blocking beach access until Level 10 */}
      <RigidBody type="fixed" colliders={false} name="beach-level-10-gate">
        <CuboidCollider args={[164, 5, 0.7]} position={[0, 2.5, 0]} />
      </RigidBody>

      {/* Visible rustic wooden gate & Level 10 signpost right across the south coastal road */}
      <group position={[HARBOR_PIER_X, 0, 0]}>
        <mesh position={[-3.2, 1.0, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.18, 2.0, 8]} />
          <meshStandardMaterial color="#59351c" roughness={0.9} />
        </mesh>
        <mesh position={[3.2, 1.0, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.18, 2.0, 8]} />
          <meshStandardMaterial color="#59351c" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.15, 0]} castShadow>
          <boxGeometry args={[6.4, 0.2, 0.14]} />
          <meshStandardMaterial color="#875b34" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.58, 0]} castShadow>
          <boxGeometry args={[6.4, 0.2, 0.14]} />
          <meshStandardMaterial color="#875b34" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.95, 0]} castShadow>
          <boxGeometry args={[3.5, 1.2, 0.14]} />
          <meshStandardMaterial color="#3b2412" />
        </mesh>
        <mesh position={[0, 1.95, -0.08]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[3.35, 1.08]} />
          <meshBasicMaterial map={gateTex} />
        </mesh>
        <mesh position={[0, 1.95, 0.08]}>
          <planeGeometry args={[3.35, 1.08]} />
          <meshBasicMaterial map={gateTex} />
        </mesh>
      </group>
    </group>
  );
}

interface PalmSpec {
  id: number;
  x: number;
  z: number;
  kind: 'date' | 'coconut';
  height: number;
  lean: number;
  yaw: number;
}

/** Generates Date Palm (Khajoor) and Coconut Palm (Nariyal) placements along the golden beach. */
export function buildBeachPalms(
  getRiverCenterX: (z: number) => number,
): PalmSpec[] {
  const rng = createSeededRandom(773311);
  const palms: PalmSpec[] = [];
  const xs = [
    -138, -120, -104, -88, -76, -64, -52, -41, -30, -19, -9, -1, 4.5, 19.5, 44,
    52, 62, 73, 84, 95, 112, 128, 144, -58, -24, 57, 79, -70,
  ];
  xs.forEach((x, idx) => {
    const z = 69.5 + (idx % 3) * 3.4 + rng() * 1.8;
    // Keep wider river mouth & harbor pier ramp completely clear
    if (Math.abs(x - getRiverCenterX(z)) < 12.2) return;
    if (Math.abs(x - HARBOR_PIER_X) < 6.4) return;
    palms.push({
      id: idx,
      x,
      z,
      kind: idx % 2 === 0 ? 'coconut' : 'date',
      height: 5.4 + rng() * 2.2,
      lean: 0.14 + rng() * 0.14,
      yaw: rng() * Math.PI * 2,
    });
  });
  return palms;
}

/** Smooth 3D Date Palm (Khajoor) or Coconut Palm (Nariyal) with curved trunk & hanging fruit clusters. */
function BeachPalmTree({
  palm,
}: {
  palm: PalmSpec;
  [key: string]: any;
}) {
  const bark = useMemo(() => getBarkMaps(), []);
  const foliage = useMemo(() => getFoliageMaps(), []);
  const groundY = getGroundElevation(palm.z);
  const segCount = 5;
  const segH = palm.height / segCount;

  // Precompute graceful curved trunk spine points
  const segments = useMemo(() => {
    const pts: {x: number; y: number; rotZ: number; rBot: number; rTop: number}[] = [];
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < segCount; i++) {
      const t = i / segCount;
      const tilt = palm.lean * (0.4 + t * 1.1);
      const nextX = cx + Math.sin(tilt) * segH;
      const nextY = cy + Math.cos(tilt) * segH;
      pts.push({
        x: (cx + nextX) * 0.5,
        y: (cy + nextY) * 0.5,
        rotZ: -tilt,
        rBot: 0.28 - t * 0.1,
        rTop: 0.25 - t * 0.1,
      });
      cx = nextX;
      cy = nextY;
    }
    return {pts, topX: cx, topY: cy};
  }, [palm.height, palm.lean, segH]);

  return (
    <RigidBody
      type="fixed"
      position={[palm.x, groundY, palm.z]}
      colliders={false}
      name={`palm-${palm.id}`}>
      <CylinderCollider args={[2.4, 0.34]} position={[0, 2.4, 0]} />
      <group rotation={[0, palm.yaw, 0]}>
        {/* Flared sandy root base */}
        <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.3, 0.48, 0.45, 9]} />
          <meshStandardMaterial color="#735133" roughness={0.94} />
        </mesh>

        {/* Curved ringed palm trunk */}
        {segments.pts.map((seg, i) => (
          <mesh
            key={i}
            position={[seg.x, seg.y, 0]}
            rotation={[0, 0, seg.rotZ]}
            castShadow
            receiveShadow>
            <cylinderGeometry args={[seg.rTop, seg.rBot, segH + 0.08, 9]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? '#946e4b' : '#805c3c'}
              map={bark.map}
              bumpMap={bark.bumpMap}
              bumpScale={0.05}
              roughness={0.92}
            />
          </mesh>
        ))}

        {/* Crown of arching palm fronds + Khajoor (Dates) or Nariyal (Coconuts) */}
        <group position={[segments.topX, segments.topY, 0]}>
          <mesh>
            <sphereGeometry args={[0.3, 10, 8]} />
            <meshStandardMaterial color="#4a7514" roughness={0.85} />
          </mesh>

          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const ang = (i / 8) * Math.PI * 2;
            return (
              <group key={i} rotation={[0, ang, 0]}>
                <mesh
                  position={[0, 0.28, -0.95]}
                  rotation={[0.32, 0, 0]}
                  scale={[0.85, 0.14, 1.9]}
                  castShadow>
                  <sphereGeometry args={[0.52, 10, 8]} />
                  <meshStandardMaterial
                    color={palm.kind === 'date' ? '#35732a' : '#408730'}
                    map={foliage.map}
                    bumpMap={foliage.bumpMap}
                    bumpScale={0.03}
                    roughness={0.8}
                  />
                </mesh>
                <mesh
                  position={[0, -0.05, -2.15]}
                  rotation={[-0.48, 0, 0]}
                  scale={[0.68, 0.12, 1.65]}>
                  <sphereGeometry args={[0.46, 10, 8]} />
                  <meshStandardMaterial
                    color={palm.kind === 'date' ? '#448534' : '#4f993b'}
                    map={foliage.map}
                    bumpMap={foliage.bumpMap}
                    bumpScale={0.03}
                    roughness={0.8}
                  />
                </mesh>
              </group>
            );
          })}

          {palm.kind === 'coconut' ? (
            /* Nariyal (Coconut) clusters nestled beneath crown */
            [
              [-0.28, -0.25, 0.2],
              [0.26, -0.28, 0.18],
              [0.02, -0.26, -0.28],
              [-0.18, -0.32, -0.18],
            ].map(([cx, cy, cz], idx) => (
              <mesh key={idx} position={[cx, cy, cz]}>
                <sphereGeometry args={[0.2, 10, 8]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? '#65a30d' : '#713f12'}
                  roughness={0.68}
                />
              </mesh>
            ))
          ) : (
            /* Khajoor (Date) hanging golden-amber fruit bunches */
            [0, 1, 2, 3].map((i) => {
              const ang = (i / 4) * Math.PI * 2 + 0.4;
              return (
                <group
                  key={i}
                  position={[Math.cos(ang) * 0.34, -0.45, Math.sin(ang) * 0.34]}>
                  <mesh scale={[0.7, 1.35, 0.7]}>
                    <sphereGeometry args={[0.24, 10, 8]} />
                    <meshStandardMaterial
                      color="#d97706"
                      emissive="#92400e"
                      emissiveIntensity={0.12}
                      roughness={0.55}
                    />
                  </mesh>
                  <mesh position={[0, -0.22, 0]} scale={[0.6, 1.0, 0.6]}>
                    <sphereGeometry args={[0.18, 8, 8]} />
                    <meshStandardMaterial color="#b45309" roughness={0.6} />
                  </mesh>
                </group>
              );
            })
          )}
        </group>
      </group>
    </RigidBody>
  );
}

/** Elevated Northern Mountain Range (ONLY on the far North side) + Natural Cascading Waterfall. */
export function NorthernMountainsAndWaterfall({
  waterfallX,
  paused,
}: {
  waterfallX: number;
  paused: boolean;
}) {
  const mistRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const rock = useMemo(() => getRockMaps(), []);
  const mistCount = 34;

  const waterfallTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 128, 0);
      grad.addColorStop(0, 'rgba(224,242,254,0.85)');
      grad.addColorStop(0.2, 'rgba(56,189,248,0.88)');
      grad.addColorStop(0.5, 'rgba(186,230,253,0.92)');
      grad.addColorStop(0.8, 'rgba(56,189,248,0.88)');
      grad.addColorStop(1, 'rgba(224,242,254,0.85)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 256);
      for (let i = 0; i < 48; i++) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect((i * 19) % 120, (i * 29) % 256, 6 + (i % 4) * 3, 24);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2.5);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    return () => waterfallTex.dispose();
  }, [waterfallTex]);

  const northPeaks = useMemo(() => {
    const rng = createSeededRandom(442299);
    const peaks: {
      id: number;
      x: number;
      z: number;
      radius: number;
      height: number;
      color: string;
      snow: boolean;
      yaw: number;
    }[] = [];
    const palette = ['#64748b', '#5b6770', '#6d7882', '#737067', '#55636e'];
    // Primary elevated mountain range stretching strictly across the far North side of the 5x map
    for (let i = 0; i < 22; i++) {
      const x = -172 + (i / 21) * 344 + (rng() - 0.5) * 9;
      const nearWaterfall = Math.abs(x - waterfallX) < 13;
      const z = WATERFALL_Z - 18 - rng() * 14 - (nearWaterfall ? 7 : 0);
      const height = nearWaterfall ? 30 + rng() * 7 : 30 + rng() * 26;
      const radius = 18 + rng() * 12;
      peaks.push({
        id: i,
        x,
        z,
        radius,
        height,
        color: palette[i % palette.length],
        snow: height > 38,
        yaw: rng() * Math.PI * 2,
      });
    }
    // Tall dramatic background alpine ridge behind the North range
    for (let i = 0; i < 15; i++) {
      const x = -188 + (i / 14) * 376;
      peaks.push({
        id: 100 + i,
        x,
        z: WATERFALL_Z - 42 - rng() * 15,
        radius: 25 + rng() * 13,
        height: 46 + rng() * 24,
        color: '#526070',
        snow: true,
        yaw: rng() * Math.PI * 2,
      });
    }
    return peaks;
  }, [waterfallX]);

  const mistSeeds = useMemo(() => {
    const rng = createSeededRandom(661133);
    return Array.from({length: mistCount}, () => ({
      ox: (rng() - 0.5) * 9.5,
      oz: (rng() - 0.5) * 4.5,
      phase: rng() * Math.PI * 2,
      speed: 0.65 + rng() * 0.6,
      maxH: 2.2 + rng() * 2.4,
    }));
  }, []);

  useFrame(({clock}, delta) => {
    if (paused) return;
    const dt = Math.min(delta, 0.05);
    waterfallTex.offset.y += dt * 1.45;

    if (mistRef.current) {
      const t = clock.getElapsedTime();
      for (let i = 0; i < mistCount; i++) {
        const s = mistSeeds[i];
        const cycle = (t * s.speed + s.phase) % 1;
        dummy.position.set(
          waterfallX + s.ox * (0.7 + cycle * 0.5),
          0.1 + cycle * s.maxH,
          WATERFALL_Z + 3.2 + s.oz + cycle * 2.2,
        );
        const sc = Math.sin(cycle * Math.PI) * 0.95;
        dummy.scale.setScalar(Math.max(0.05, sc));
        dummy.updateMatrix();
        mistRef.current.setMatrixAt(i, dummy.matrix);
      }
      mistRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Distant Northern Mountain Peaks (ONLY on the elevated North side) */}
      {northPeaks.map((m) => (
        <group key={m.id} position={[m.x, -1.5, m.z]} rotation={[0, m.yaw, 0]}>
          <mesh position={[0, m.height / 2, 0]} receiveShadow>
            <coneGeometry args={[m.radius, m.height, 8]} />
            <meshStandardMaterial
              color={m.color}
              map={rock.map}
              bumpMap={rock.bumpMap}
              bumpScale={0.18}
              roughness={0.94}
              flatShading
            />
          </mesh>
          {m.snow && (
            <mesh position={[0, m.height * 0.84, 0]}>
              <coneGeometry args={[m.radius * 0.34, m.height * 0.34, 8]} />
              <meshStandardMaterial color="#eef4fa" roughness={0.74} flatShading />
            </mesh>
          )}
        </group>
      ))}

      {/* === NORTHERN MOUNTAIN WATERFALL CLIFF & CASCADE === */}
      <group position={[waterfallX, 0, WATERFALL_Z]}>
        {/* Left & Right stepped craggy rocky waterfall canyon walls */}
        <mesh position={[-8.8, 10.5, -2.5]} scale={[1.1, 1.35, 1]} receiveShadow>
          <dodecahedronGeometry args={[8.5, 1]} />
          <meshStandardMaterial color="#5e6870" map={rock.map} bumpMap={rock.bumpMap} bumpScale={0.18} roughness={0.92} flatShading />
        </mesh>
        <mesh position={[8.8, 10.5, -2.5]} scale={[1.1, 1.35, 1]} receiveShadow>
          <dodecahedronGeometry args={[8.5, 1]} />
          <meshStandardMaterial color="#57626a" map={rock.map} bumpMap={rock.bumpMap} bumpScale={0.18} roughness={0.92} flatShading />
        </mesh>
        {/* Central cliff wall behind cascade */}
        <mesh position={[0, 10.2, -5.2]} scale={[1.1, 1.15, 0.7]}>
          <dodecahedronGeometry args={[9.5, 1]} />
          <meshStandardMaterial color="#4b5563" map={rock.map} bumpMap={rock.bumpMap} bumpScale={0.16} roughness={0.94} flatShading />
        </mesh>
        {/* Upper mountain stream spout */}
        <mesh position={[0, 19.6, -2.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[7.4, 7.0]} />
          <meshStandardMaterial
            map={waterfallTex}
            color="#bae6fd"
            roughness={0.2}
          />
        </mesh>
        {/* Main cascading vertical waterfall sheet */}
        <mesh position={[0, 9.8, 1.55]} rotation={[-0.08, 0, 0]}>
          <planeGeometry args={[7.8, 20.6]} />
          <meshStandardMaterial
            map={waterfallTex}
            color="#e0f2fe"
            emissive="#38bdf8"
            emissiveIntensity={0.18}
            roughness={0.18}
            transparent
            opacity={0.92}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Secondary terraced cascade apron */}
        <mesh position={[-2.6, 5.2, 2.2]} rotation={[-0.14, 0, 0]}>
          <planeGeometry args={[3.2, 11.0]} />
          <meshStandardMaterial
            map={waterfallTex}
            color="#f0f9ff"
            transparent
            opacity={0.78}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Foaming white plunge pool splash oval resting flush on the lowered river surface */}
        <mesh position={[0, -0.78, 3.0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[6.2, 24]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.76} />
        </mesh>
        <mesh position={[0, -0.75, 3.0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[4.2, 6.9, 24]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.6} />
        </mesh>
      </group>

      {/* Rising animated waterfall mist clouds */}
      <instancedMesh
        ref={mistRef}
        args={[undefined, undefined, mistCount]}
        frustumCulled={false}>
        <sphereGeometry args={[0.95, 8, 8]} />
        <meshBasicMaterial
          color="#f0f9ff"
          transparent
          opacity={0.34}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

/** Graceful Wooden Coastal Cargo Boat (Desi Kishti / Dhow) with Curved Hull & Sail. */
function CoastalBoatModel({
  hullColor = '#7c4322',
  trimColor = '#f59e0b',
  atmosphereRef,
}: {
  hullColor?: string;
  trimColor?: string;
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const lanternMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    if (lanternMatRef.current) {
      lanternMatRef.current.emissiveIntensity =
        0.35 + atmosphereRef.current.nightGlow * 2.2;
    }
  });

  return (
    <group>
      {/* Curved boat hull */}
      <mesh position={[0, 0.35, 0]} scale={[1.15, 0.72, 2.6]} castShadow>
        <sphereGeometry args={[1.45, 14, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} />
        <meshStandardMaterial color={hullColor} roughness={0.82} side={THREE.DoubleSide} />
      </mesh>
      {/* Flat timber deck */}
      <mesh position={[0, 0.38, 0]} scale={[1.05, 0.14, 2.35]} receiveShadow>
        <cylinderGeometry args={[1.38, 1.38, 0.6, 14]} />
        <meshStandardMaterial color="#a67243" roughness={0.88} />
      </mesh>
      {/* Painted coastal gunwale trim */}
      <mesh position={[0, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.1, 2.45, 1]}>
        <torusGeometry args={[1.4, 0.08, 8, 20]} />
        <meshStandardMaterial color={trimColor} roughness={0.65} />
      </mesh>
      {/* Wooden Mast & Lateen Sail */}
      <mesh position={[0, 2.65, -0.3]} castShadow>
        <cylinderGeometry args={[0.08, 0.12, 4.6, 8]} />
        <meshStandardMaterial color="#59351c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.2, 0.15]} rotation={[0.18, 0.12, 0]} castShadow>
        <coneGeometry args={[1.85, 3.4, 3]} />
        <meshStandardMaterial color="#fef9c3" roughness={0.78} side={THREE.DoubleSide} />
      </mesh>
      {/* Cargo Crates on Deck */}
      <mesh position={[-0.45, 0.78, 0.85]} castShadow>
        <boxGeometry args={[0.75, 0.58, 0.75]} />
        <meshStandardMaterial color="#854d27" roughness={0.9} />
      </mesh>
      <mesh position={[0.42, 0.74, 1.1]} castShadow>
        <boxGeometry args={[0.68, 0.52, 0.68]} />
        <meshStandardMaterial color="#a16207" roughness={0.9} />
      </mesh>
      {/* Warm Boat Bow Lantern */}
      <mesh position={[0, 1.25, -2.9]}>
        <sphereGeometry args={[0.18, 10, 8]} />
        <meshStandardMaterial
          ref={lanternMatRef}
          color="#fef08a"
          emissive="#fb923c"
          emissiveIntensity={0.4}
        />
      </mesh>
    </group>
  );
}

/**
 * Southern Sandy Beach, Shimmering Lower Ocean, Date/Coconut Palms (Khajoor & Nariyal),
 * and the Wooden Harbor / Pier (Bandargah) with Arriving Boats & Boat Trade Shop!
 */
export function CoastalBeachAndBandargah({
  getRiverCenterX,
  createSignTex,
  atmosphereRef,
  paused,
}: {
  getRiverCenterX: (z: number) => number;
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
  const dockedBoatRef = useRef<THREE.Group>(null);
  const arrivingBoatRef = useRef<THREE.Group>(null);
  const harborLightRef = useRef<THREE.PointLight>(null);

  const palms = useMemo(
    () => buildBeachPalms(getRiverCenterX),
    [getRiverCenterX],
  );

  const oceanWater = useMemo(() => createOceanWaterTextures(), []);
  const oceanMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const surfRef = useRef<THREE.Mesh>(null);
  const surf2Ref = useRef<THREE.Mesh>(null);

  const sandMaps = useMemo(() => getBeachSandMaps(), []);
  const woodMaps = useMemo(() => getWoodMaps(), []);

  const harborSignTex = useMemo(
    () =>
      createSignTex(
        'BANDARGAH BOAT SHOP',
        'SELL TO BOATS (+15% BONUS)',
        '#0c4a6e',
        '#fbbf24',
        '#fef9c3',
        '#7dd3fc',
      ),
    [createSignTex],
  );

  // Wide realistic golden sandy beach (z = 60..108) cleanly split around the wider river mouth
  // so sand never covers the flowing river channel and never z-fights with grass!
  const {beachGeo, wetSandGeo, beachTransitionGeo} = useMemo(() => {
    const buildSandBand = (zMin: number, zMax: number, yLift: number) => {
      const len = zMax - zMin;
      const zMid = (zMin + zMax) * 0.5;
      const geo = new THREE.PlaneGeometry(360, len, 56, 18);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const xWorld = pos.getX(i);
        const zWorld = pos.getZ(i) + zMid;
        // Gently dip the sand down into the riverbed where the winding river enters the sea
        const distToRiver = Math.abs(xWorld - getRiverCenterX(zWorld));
        const riverDip =
          distToRiver < 8.4
            ? -1.45 * (1 - THREE.MathUtils.smoothstep(distToRiver, 5.2, 8.4))
            : 0;
        const duneRipple =
          Math.sin(xWorld * 0.09) * Math.cos(zWorld * 0.14) * 0.08 *
          (zWorld < SHORELINE_Z - 3 ? 1 : 0);
        pos.setY(i, getGroundElevation(zWorld) + yLift + riverDip + duneRipple);
      }
      geo.computeVertexNormals();
      return geo;
    };

    return {
      beachGeo: buildSandBand(61, 108, 0.045),
      wetSandGeo: buildSandBand(80.5, 88.5, 0.065),
      beachTransitionGeo: buildSandBand(56.5, 63.5, 0.03),
    };
  }, [getRiverCenterX]);

  useEffect(() => {
    return () => {
      oceanWater.colorMap.dispose();
      oceanWater.bumpMap.dispose();
      oceanWater.foamMap?.dispose();
      harborSignTex.dispose();
      beachGeo.dispose();
      wetSandGeo.dispose();
      beachTransitionGeo.dispose();
    };
  }, [
    oceanWater,
    harborSignTex,
    beachGeo,
    wetSandGeo,
    beachTransitionGeo,
  ]);

  useFrame(({clock}, delta) => {
    if (harborLightRef.current) {
      harborLightRef.current.intensity = atmosphereRef.current.nightGlow * 22;
    }
    syncStandardWaterMood(oceanMatRef.current, atmosphereRef.current, false);
    if (paused) return;
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    // Rolling coastal swells & sparkling sunlit ocean surface ripples
    oceanWater.colorMap.offset.y -= dt * 0.1;
    oceanWater.colorMap.offset.x += Math.sin(t * 0.28) * dt * 0.022;
    oceanWater.bumpMap.offset.y -= dt * 0.19;
    oceanWater.bumpMap.offset.x += Math.cos(t * 0.35) * dt * 0.045;
    if (oceanWater.foamMap) {
      oceanWater.foamMap.offset.x += dt * 0.03;
    }
    if (surfRef.current) {
      surfRef.current.position.z = SHORELINE_Z + 0.45 + Math.sin(t * 1.45) * 0.95;
    }
    if (surf2Ref.current) {
      surf2Ref.current.position.z =
        SHORELINE_Z + 3.1 + Math.sin(t * 1.45 - 1.9) * 1.05;
    }

    // Gentle bobbing for the docked trade boat right beside the Bandargah pier
    if (dockedBoatRef.current) {
      dockedBoatRef.current.position.y =
        OCEAN_WATER_Y - 0.1 + Math.sin(t * 1.9) * 0.1;
      dockedBoatRef.current.rotation.z = Math.sin(t * 1.5) * 0.05;
      dockedBoatRef.current.rotation.x = Math.cos(t * 1.2) * 0.03;
    }

    // Second arriving cargo boat sailing smoothly in & out along the harbor bay
    if (arrivingBoatRef.current) {
      const cycle = (t * 0.045) % 1;
      // Glides smoothly from far east -> slows & docks near west side of pier -> departs west
      const bx = HARBOR_PIER_X - 42 + Math.sin(cycle * Math.PI * 2) * 34;
      const bz = 109 + Math.cos(cycle * Math.PI * 2) * 8;
      const vx = Math.cos(cycle * Math.PI * 2) * 34;
      const vz = -Math.sin(cycle * Math.PI * 2) * 8;
      arrivingBoatRef.current.position.set(
        bx,
        OCEAN_WATER_Y - 0.1 + Math.sin(t * 2.1 + 1) * 0.12,
        bz,
      );
      arrivingBoatRef.current.rotation.y = Math.atan2(vx, vz) + Math.PI;
      arrivingBoatRef.current.rotation.z = Math.sin(t * 1.7) * 0.055;
    }
  });

  return (
    <group>
      {/* Warm grassy-sand coastal dune blend strip */}
      <mesh geometry={beachTransitionGeo} position={[0, 0, 60]} receiveShadow>
        <meshStandardMaterial color="#b9b56e" roughness={0.94} />
      </mesh>

      {/* Wide Warm Golden Sandy Beach Slope (z = 61..108) */}
      <mesh geometry={beachGeo} position={[0, 0, 84.5]} receiveShadow>
        <meshStandardMaterial
          map={sandMaps.map}
          bumpMap={sandMaps.bumpMap}
          bumpScale={0.12}
          roughness={0.88}
        />
      </mesh>

      {/* Darker Wet-Sand Tidal Strip along the Ocean Shoreline */}
      <mesh geometry={wetSandGeo} position={[0, 0, 84.5]} receiveShadow>
        <meshStandardMaterial
          color="#b58d50"
          roughness={0.34}
          metalness={0.12}
        />
      </mesh>

      {/* Always-Visible Standard PBR Lower Ocean Water (shallow turquoise->deep sea + animated ripple bump speculars) */}
      <mesh
        position={[0, OCEAN_WATER_Y, 188]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[580, 214]} />
        <meshStandardMaterial
          ref={oceanMatRef}
          map={oceanWater.colorMap}
          bumpMap={oceanWater.bumpMap}
          bumpScale={0.095}
          color="#cceeff"
          roughness={0.12}
          metalness={0.26}
          transparent
          opacity={0.92}
        />
      </mesh>

      {/* Dual Natural Animated Lacy Shoreline Surf Foam Waves rolling onto wet sand */}
      <mesh
        ref={surfRef}
        position={[0, OCEAN_WATER_Y + 0.045, SHORELINE_Z + 0.45]}
        rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[360, 2.8]} />
        <meshBasicMaterial
          map={oceanWater.foamMap}
          color="#f0f9ff"
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>
      <mesh
        ref={surf2Ref}
        position={[0, OCEAN_WATER_Y + 0.04, SHORELINE_Z + 3.1]}
        rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[360, 2.2]} />
        <meshBasicMaterial
          map={oceanWater.foamMap}
          color="#e0f2fe"
          transparent
          opacity={0.52}
          depthWrite={false}
        />
      </mesh>

      {/* Natural Coastal Driftwood & Warm Beach Pebbles */}
      {[-36, -12, 3, 22, 48, 66].map((dx, idx) => {
        const dz = 75.5 + (idx % 3) * 2.2;
        const gy = getGroundElevation(dz);
        return (
          <group key={idx} position={[dx, gy + 0.14, dz]} rotation={[0, idx * 0.9, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} receiveShadow>
              <cylinderGeometry args={[0.14, 0.2, 2.2, 8]} />
              <meshStandardMaterial color="#8c7154" roughness={0.94} />
            </mesh>
          </group>
        );
      })}

      {/* Date Palm (Khajoor) & Coconut Palm (Nariyal) Trees along the Sandy Beach */}
      {palms.map((palm) => (
        <BeachPalmTree key={palm.id} palm={palm} />
      ))}

      {/* === SOLID OCEAN SHORELINE BARRIERS (Prevent player/animals/vehicles from entering the sea across full 5x width) === */}
      <RigidBody type="fixed" colliders={false} name="ocean-shoreline-barrier">
        {/* West of Bandargah Pier: x from -168 to 7.7 */}
        <CuboidCollider
          args={[87.85, 4.0, 0.7]}
          position={[-80.15, 0.5, SHORELINE_Z - 1.5]}
        />
        {/* East of Bandargah Pier: x from 16.3 to 168 */}
        <CuboidCollider
          args={[75.85, 4.0, 0.7]}
          position={[92.15, 0.5, SHORELINE_Z - 1.5]}
        />
      </RigidBody>

      {/* === WOODEN HARBOR / PIER (BANDARGAH) & HARBOR BOAT SHOP === */}
      <group position={[HARBOR_PIER_X, 0, 0]}>
        <RigidBody type="fixed" colliders={false} name="bandargah-pier">
          {/* Smooth walkable ramp connecting sandy beach (z=76..81) up to pier deck (Y=-1.55) */}
          <CuboidCollider
            args={[3.6, 0.2, 3.0]}
            position={[0, -1.78, 78.2]}
            rotation={[-0.08, 0, 0]}
            friction={0.85}
          />
          {/* Main sturdy wooden pier deck (z = 81 .. 104.5, Y = -1.55) */}
          <CuboidCollider
            args={[4.2, 0.25, 11.8]}
            position={[0, HARBOR_DECK_Y - 0.25, 92.8]}
            friction={0.85}
          />
          {/* Solid Pier Side & End Guardrails so player stays safely on the pier above the sea */}
          <CuboidCollider
            args={[0.25, 1.4, 12.2]}
            position={[-4.25, HARBOR_DECK_Y + 1.2, 92.6]}
          />
          <CuboidCollider
            args={[0.25, 1.4, 12.2]}
            position={[4.25, HARBOR_DECK_Y + 1.2, 92.6]}
          />
          <CuboidCollider
            args={[4.3, 1.4, 0.25]}
            position={[0, HARBOR_DECK_Y + 1.2, 104.5]}
          />
          {/* Solid Harbor Shop Counter Collider */}
          <CuboidCollider
            args={[2.4, 1.5, 1.25]}
            position={[0, HARBOR_DECK_Y + 1.5, 96.8]}
          />

          {/* Visual Wooden Access Ramp */}
          <mesh
            position={[0, -1.72, 78.2]}
            rotation={[-0.08, 0, 0]}
            receiveShadow>
            <boxGeometry args={[7.2, 0.26, 6.2]} />
            <meshStandardMaterial color="#8c5c33" roughness={0.88} />
          </mesh>

          {/* Visual Main Timber Harbor Pier Deck */}
          <mesh position={[0, HARBOR_DECK_Y - 0.14, 92.8]} castShadow receiveShadow>
            <boxGeometry args={[8.4, 0.3, 23.6]} />
            <meshStandardMaterial
              color="#966a40"
              map={woodMaps.map}
              bumpMap={woodMaps.bumpMap}
              bumpScale={0.04}
              roughness={0.88}
            />
          </mesh>

          {/* Pier Timber Support Pilings, Mooring Bollards & Safety Rope Railings */}
          {[82, 87, 92, 97, 102].map((pz, idx) => (
            <React.Fragment key={idx}>
              <mesh position={[-3.9, HARBOR_DECK_Y - 0.75, pz]} castShadow>
                <cylinderGeometry args={[0.22, 0.26, 4.5, 8]} />
                <meshStandardMaterial color="#59351c" roughness={0.94} />
              </mesh>
              <mesh position={[3.9, HARBOR_DECK_Y - 0.75, pz]} castShadow>
                <cylinderGeometry args={[0.22, 0.26, 4.5, 8]} />
                <meshStandardMaterial color="#59351c" roughness={0.94} />
              </mesh>
            </React.Fragment>
          ))}
          {/* Pier Side Safety Timber Rails */}
          <mesh position={[-3.9, HARBOR_DECK_Y + 0.92, 92.6]} castShadow>
            <boxGeometry args={[0.14, 0.14, 22.8]} />
            <meshStandardMaterial color="#6e4423" roughness={0.9} />
          </mesh>
          <mesh position={[3.9, HARBOR_DECK_Y + 0.92, 92.6]} castShadow>
            <boxGeometry args={[0.14, 0.14, 22.8]} />
            <meshStandardMaterial color="#6e4423" roughness={0.9} />
          </mesh>
          <mesh position={[0, HARBOR_DECK_Y + 0.92, 104.2]} castShadow>
            <boxGeometry args={[8.0, 0.14, 0.14]} />
            <meshStandardMaterial color="#6e4423" roughness={0.9} />
          </mesh>

          {/* === BANDARGAH BOAT SHOP STALL ON THE PIER === */}
          <group position={[0, HARBOR_DECK_Y, 96.8]}>
            <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
              <boxGeometry args={[4.6, 1.0, 1.5]} />
              <meshStandardMaterial color="#9c6638" roughness={0.86} />
            </mesh>
            {[
              [-2.15, -0.75],
              [2.15, -0.75],
              [-2.15, 0.75],
              [2.15, 0.75],
            ].map(([px, pz], idx) => (
              <mesh key={idx} position={[px, 1.45, pz]} castShadow>
                <boxGeometry args={[0.2, 2.9, 0.2]} />
                <meshStandardMaterial color="#59381d" roughness={0.9} />
              </mesh>
            ))}
            {/* Coastal blue & cream striped harbor awning */}
            {[-1.8, -0.9, 0, 0.9, 1.8].map((sx, idx) => (
              <mesh
                key={idx}
                position={[sx, 2.95, 0]}
                rotation={[-0.18, 0, 0]}
                castShadow>
                <boxGeometry args={[0.92, 0.16, 3.1]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? '#0284c7' : '#fef3c7'}
                  roughness={0.74}
                />
              </mesh>
            ))}
            {/* Bandargah Shop Signboard facing North (-Z, toward arriving player) */}
            <mesh position={[0, 3.65, -0.95]} castShadow>
              <boxGeometry args={[3.9, 1.25, 0.14]} />
              <meshStandardMaterial color="#082f49" roughness={0.85} />
            </mesh>
            <mesh position={[0, 3.65, -1.03]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[3.75, 1.15]} />
              <meshBasicMaterial map={harborSignTex} />
            </mesh>
            <mesh position={[0, 3.65, -0.87]}>
              <planeGeometry args={[3.75, 1.15]} />
              <meshBasicMaterial map={harborSignTex} />
            </mesh>
          </group>
        </RigidBody>

        {/* Glowing Coastal Interaction Ring in front of Harbor Boat Shop */}
        <mesh
          position={[0, HARBOR_DECK_Y + 0.04, 93.4]}
          rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.15, 1.55, 24]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.88} />
        </mesh>
        <mesh
          position={[0, HARBOR_DECK_Y + 0.035, 93.4]}
          rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.15, 24]} />
          <meshBasicMaterial color="#0284c7" transparent opacity={0.28} />
        </mesh>

        {/* Warm Harbor Night Lamp */}
        <pointLight
          ref={harborLightRef}
          position={[0, HARBOR_DECK_Y + 3.4, 94.2]}
          color="#fbbf24"
          intensity={0}
          distance={24}
          decay={2}
        />

        {/* Docked Coastal Trade Boat right alongside the Bandargah Pier */}
        <group
          ref={dockedBoatRef}
          position={[6.4, OCEAN_WATER_Y, 97.5]}
          rotation={[0, -0.15, 0]}>
          <CoastalBoatModel
            hullColor="#7c4322"
            trimColor="#f59e0b"
            atmosphereRef={atmosphereRef}
          />
        </group>
      </group>

      {/* Second Arriving / Sailing Trade Boat gliding across the harbor bay */}
      <group
        ref={arrivingBoatRef}
        position={[HARBOR_PIER_X - 24, OCEAN_WATER_Y, 112]}>
        <CoastalBoatModel
          hullColor="#5b341c"
          trimColor="#38bdf8"
          atmosphereRef={atmosphereRef}
        />
      </group>
    </group>
  );
}
