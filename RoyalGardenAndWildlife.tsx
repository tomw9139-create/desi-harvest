import {useFrame} from '@react-three/fiber';
import {
  CuboidCollider,
  CylinderCollider,
  RigidBody,
} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {LEVEL_UNLOCKS} from '../constants';
import {createSeededRandom} from '../utils';
import {HARBOR_PIER_X, OCEAN_WATER_Y} from './CoastalHarborAndWaterfall';
import type {AtmosphereState} from './FarmWorld';
import {SeatedNpcFigure} from './ForestCampingZone';
import {RealisticFruitItem} from './SmoothModels';

/** Royal Garden (Baagh) center & gate coordinates shifted back (+12m East) for spacious open meadows near the unlocked fields. */
export const ROYAL_GARDEN_GATE_X = 72.5;
export const ROYAL_GARDEN_MIN_X = 73;
export const ROYAL_GARDEN_MAX_X = 108;
export const ROYAL_GARDEN_MIN_Z = -36;
export const ROYAL_GARDEN_MAX_Z = 28;

/** Realistic Farm-Side Riverbank Desi Chakki Watermill on the West riverbank (waterwheel dips directly into the flowing river!). */
export const PROCESSING_MILL_POS = {x: 26.2, z: 26.0} as const;
export const PROCESSING_MILL_INTERACT = {x: 21.6, z: 26.0} as const;

/** Checks if player is standing near the locked Royal Garden entrance gate. */
export function isNearRoyalGardenGate(x: number, z: number): boolean {
  return (
    Math.hypot(x - ROYAL_GARDEN_GATE_X, z - 0) <= 5.2 ||
    (x >= ROYAL_GARDEN_GATE_X - 3.0 &&
      x <= ROYAL_GARDEN_GATE_X + 1.5 &&
      z >= ROYAL_GARDEN_MIN_Z &&
      z <= ROYAL_GARDEN_MAX_Z)
  );
}

/** Checks if player is standing in front of the Riverbank Desi Chakki Mill. */
export function isNearProcessingMill(x: number, z: number): boolean {
  return (
    Math.hypot(x - PROCESSING_MILL_INTERACT.x, z - PROCESSING_MILL_INTERACT.z) <=
      4.0 ||
    Math.hypot(x - PROCESSING_MILL_POS.x, z - PROCESSING_MILL_POS.z) <= 5.6
  );
}

/**
 * Lush, leafy green hedge wall (ghansi / patton wali deewar) surrounding all 4 sides
 * of the Royal Garden perimeter with layered foliage clusters, blossoms, and solid walls.
 */
function LeafyGardenHedgePerimeter() {
  const {leafClusters, flowerDots} = useMemo(() => {
    const rng = createSeededRandom(628318);
    const leaves: {
      x: number;
      y: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      color: string;
    }[] = [];
    const blossoms: {x: number; y: number; z: number; color: string}[] = [];
    const greens = ['#236320', '#2d7a28', '#388e30', '#45a038', '#1e541c'];
    const flowerPalette = ['#f472b6', '#fde047', '#fb923c', '#ffffff', '#f43f5e'];

    const addHedgeRun = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
    ) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const steps = Math.max(2, Math.ceil(len / 1.45));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const bx = x0 + (x1 - x0) * t;
        const bz = z0 + (z1 - z0) * t;
        // 2 vertical tiers of overlapping rounded leafy foliage balls per step
        for (let tier = 0; tier < 2; tier++) {
          const jitterX = (rng() - 0.5) * 0.4;
          const jitterZ = (rng() - 0.5) * 0.4;
          const r = 0.72 + rng() * 0.28;
          leaves.push({
            x: bx + jitterX,
            y: tier === 0 ? 0.65 + rng() * 0.15 : 1.45 + rng() * 0.22,
            z: bz + jitterZ,
            sx: r * (0.95 + rng() * 0.25),
            sy: r * (0.85 + rng() * 0.25),
            sz: r * (0.95 + rng() * 0.25),
            color: greens[Math.floor(rng() * greens.length)],
          });
        }
        if (i % 3 === 0) {
          blossoms.push({
            x: bx + (rng() - 0.5) * 0.6,
            y: 1.35 + rng() * 0.45,
            z: bz + (rng() - 0.5) * 0.6,
            color: flowerPalette[blossoms.length % flowerPalette.length],
          });
        }
      }
    };

    // West side (North & South of the open gateway at z = -3.8..3.8)
    addHedgeRun(ROYAL_GARDEN_GATE_X, -36, ROYAL_GARDEN_GATE_X, -4.4);
    addHedgeRun(ROYAL_GARDEN_GATE_X, 4.4, ROYAL_GARDEN_GATE_X, 28);
    // North side
    addHedgeRun(ROYAL_GARDEN_GATE_X, -36, ROYAL_GARDEN_MAX_X, -36);
    // East side
    addHedgeRun(ROYAL_GARDEN_MAX_X, -36, ROYAL_GARDEN_MAX_X, 28);
    // South side
    addHedgeRun(ROYAL_GARDEN_GATE_X, 28, ROYAL_GARDEN_MAX_X, 28);

    return {leafClusters: leaves, flowerDots: blossoms};
  }, []);

  const leafRef = useRef<THREE.InstancedMesh>(null);
  const flowerRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    if (leafRef.current) {
      leafClusters.forEach((lf, i) => {
        dummy.position.set(lf.x, lf.y, lf.z);
        dummy.scale.set(lf.sx, lf.sy, lf.sz);
        dummy.rotation.set(i * 0.4, i * 0.7, 0);
        dummy.updateMatrix();
        leafRef.current!.setMatrixAt(i, dummy.matrix);
        col.set(lf.color);
        leafRef.current!.setColorAt(i, col);
      });
      leafRef.current.instanceMatrix.needsUpdate = true;
      if (leafRef.current.instanceColor) {
        leafRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (flowerRef.current) {
      flowerDots.forEach((fl, i) => {
        dummy.position.set(fl.x, fl.y, fl.z);
        dummy.scale.setScalar(0.16);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        flowerRef.current!.setMatrixAt(i, dummy.matrix);
        col.set(fl.color);
        flowerRef.current!.setColorAt(i, col);
      });
      flowerRef.current.instanceMatrix.needsUpdate = true;
      if (flowerRef.current.instanceColor) {
        flowerRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [leafClusters, flowerDots]);

  return (
    <group>
      {/* Solid North, East & South perimeter hedge colliders */}
      <RigidBody type="fixed" colliders={false} name="royal-garden-hedge-walls">
        <CuboidCollider args={[18, 1.4, 0.7]} position={[90.25, 1.4, -36]} />
        <CuboidCollider args={[18, 1.4, 0.7]} position={[90.25, 1.4, 28]} />
        <CuboidCollider args={[0.7, 1.4, 32]} position={[ROYAL_GARDEN_MAX_X, 1.4, -4]} />
      </RigidBody>

      {/* Subtle low sandstone base curb beneath the leafy hedges */}
      <mesh position={[90.25, 0.14, -36]} receiveShadow>
        <boxGeometry args={[36, 0.28, 0.9]} />
        <meshStandardMaterial color="#c9b89c" roughness={0.92} />
      </mesh>
      <mesh position={[90.25, 0.14, 28]} receiveShadow>
        <boxGeometry args={[36, 0.28, 0.9]} />
        <meshStandardMaterial color="#c9b89c" roughness={0.92} />
      </mesh>
      <mesh position={[ROYAL_GARDEN_MAX_X, 0.14, -4]} receiveShadow>
        <boxGeometry args={[0.9, 0.28, 64]} />
        <meshStandardMaterial color="#c9b89c" roughness={0.92} />
      </mesh>

      {/* Lush Instanced Leafy Foliage Hedge Wall (shadow casting disabled for 60 FPS mobile sweeps) */}
      <instancedMesh
        ref={leafRef}
        args={[undefined, undefined, leafClusters.length]}
        receiveShadow
        frustumCulled={false}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.85} />
      </instancedMesh>

      {/* Blooming Hedge Flowers */}
      <instancedMesh
        ref={flowerRef}
        args={[undefined, undefined, flowerDots.length]}
        frustumCulled={false}>
        <sphereGeometry args={[1, 7, 6]} />
        <meshStandardMaterial color="#ffffff" roughness={0.65} />
      </instancedMesh>
    </group>
  );
}

/**
 * Realistic Riverbank Stone & Timber Desi Chakki Watermill situated peacefully on the open
 * South-East riverbank (unlocks at Level 14). Features a river-driven rotating wooden waterwheel,
 * dressed river-stone masonry, half-timbered millhouse with terracotta roof, grooved stone chakki
 * millstones, wooden grain hopper, flour chute & catching tray, and clean cobblestone landing apron.
 */
export function DesiProcessingMill({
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
  const waterwheelRef = useRef<THREE.Group>(null);
  const millstoneRef = useRef<THREE.Group>(null);
  const flywheelRef = useRef<THREE.Group>(null);
  const splashRingRef = useRef<THREE.Mesh>(null);
  const windowGlowRef = useRef<THREE.MeshStandardMaterial>(null);
  const lampRef = useRef<THREE.PointLight>(null);

  // Procedural dressed river-stone masonry texture for realistic natural mill stonework
  const stoneWallTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#6c665d';
      ctx.fillRect(0, 0, 256, 256);
      const stonePalette = ['#8c8274', '#7a7267', '#9b907f', '#6b655c', '#82796a'];
      const rows = 8;
      const rh = 256 / rows;
      for (let r = 0; r < rows; r++) {
        const cols = 5 + (r % 2);
        const cw = 256 / cols;
        const off = (r % 2) * (cw * 0.45);
        for (let k = -1; k <= cols; k++) {
          ctx.fillStyle = stonePalette[(r * 5 + k + 17) % stonePalette.length];
          ctx.fillRect(k * cw + off + 3, r * rh + 3, cw - 6, rh - 6);
          ctx.fillStyle = 'rgba(255, 248, 232, 0.14)';
          ctx.fillRect(k * cw + off + 4, r * rh + 4, cw - 8, 5);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  const signTex = useMemo(
    () =>
      createSignTex(
        unlocked ? 'RIVERBANK CHAKKI MILL' : 'CHAKKI MILL: LOCKED',
        unlocked
          ? 'CRAFT FLOUR, JUICE, GHEE & JAM'
          : `UNLOCK AT LEVEL ${LEVEL_UNLOCKS.processingMill}`,
        unlocked ? '#451a03' : '#3f1d1d',
        unlocked ? '#fbbf24' : '#f59e0b',
        '#fef3c7',
        unlocked ? '#86efac' : '#fde047',
      ),
    [unlocked, createSignTex],
  );

  useEffect(() => {
    return () => {
      stoneWallTex.dispose();
      signTex.dispose();
    };
  }, [stoneWallTex, signTex]);

  useFrame(({clock}, delta) => {
    const ng = atmosphereRef.current.nightGlow;
    if (lampRef.current) {
      lampRef.current.intensity = ng * 20;
    }
    if (windowGlowRef.current) {
      windowGlowRef.current.emissiveIntensity = 0.25 + ng * 1.9;
    }
    if (paused) return;
    const dt = Math.min(delta, 0.05);
    // Flowing river current gently turns the wooden waterwheel continuously; brisker once active!
    const wheelRate = unlocked ? 1.15 : 0.42;
    if (waterwheelRef.current) {
      waterwheelRef.current.rotation.x -= dt * wheelRate;
    }
    if (splashRingRef.current) {
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 5.2) * 0.16;
      splashRingRef.current.scale.set(pulse, pulse, 1);
    }
    if (!unlocked) return;
    if (millstoneRef.current) millstoneRef.current.rotation.y += dt * 1.85;
    if (flywheelRef.current) flywheelRef.current.rotation.x -= dt * 2.3;
  });

  return (
    <group position={[PROCESSING_MILL_POS.x, 0, PROCESSING_MILL_POS.z]}>
      {/* Clean Natural Compacted-Earth & Stone Riverbank Landing Apron + Clear West Footpath to Farming/Beach Road */}
      <mesh position={[-2.2, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[6.4, 24]} />
        <meshStandardMaterial color="#bfa37a" roughness={0.94} />
      </mesh>
      <mesh position={[-8.8, 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10.5, 3.6]} />
        <meshStandardMaterial color="#c4a77d" roughness={0.94} />
      </mesh>
      {/* Flat natural stone stepping slabs leading cleanly from the Farm/Beach road into the Chakki courtyard */}
      {[
        [-4.8, -1.5, 1.1, 0.85],
        [-5.3, 0.0, 1.25, 0.95],
        [-4.7, 1.6, 1.05, 0.8],
        [-7.2, 0.1, 1.2, 0.88],
        [-9.2, -0.1, 1.15, 0.85],
      ].map(([sx, sz, w, d], idx) => (
        <mesh
          key={idx}
          position={[sx, 0.032, sz]}
          rotation={[0, idx * 0.4, 0]}
          receiveShadow>
          <boxGeometry args={[w, 0.06, d]} />
          <meshStandardMaterial color="#9c9284" roughness={0.9} />
        </mesh>
      ))}

      <RigidBody type="fixed" colliders={false} name="desi-processing-mill">
        {/* Solid collider covering the stone millhouse + covered Chakki grinding veranda + East river waterwheel */}
        <CuboidCollider args={[3.4, 2.2, 3.2]} position={[0.2, 2.2, 0]} />
        <CuboidCollider args={[0.95, 1.6, 2.1]} position={[4.45, 0.7, 0]} />

        {/* === DEEP DRESSED RIVER-STONE FOUNDATION & RIVERBANK RETAINING ABUTMENT === */}
        {/* Main stone plinth anchored cleanly into the West riverbank slope */}
        <mesh position={[0.4, -0.58, 0]} receiveShadow castShadow>
          <boxGeometry args={[7.4, 1.68, 6.6]} />
          <meshStandardMaterial map={stoneWallTex} roughness={0.92} />
        </mesh>
        {/* East (+X) river-facing dressed stone abutment descending cleanly into the flowing river waterline */}
        <mesh position={[3.65, -0.78, 0]} receiveShadow castShadow>
          <boxGeometry args={[1.15, 2.35, 5.4]} />
          <meshStandardMaterial map={stoneWallTex} color="#787168" roughness={0.94} />
        </mesh>
        {/* Stone entrance step on the West (-X) farming courtyard side */}
        <mesh position={[-3.5, 0.12, 0]} receiveShadow castShadow>
          <boxGeometry args={[0.75, 0.24, 3.2]} />
          <meshStandardMaterial color="#968c7e" roughness={0.9} />
        </mesh>

        {/* === NATURAL STONE & HALF-TIMBER MILLHOUSE (East River-Side Half: x in [-0.3 .. +3.4]) === */}
        <mesh position={[1.55, 1.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.6, 1.8, 5.6]} />
          <meshStandardMaterial map={stoneWallTex} roughness={0.9} />
        </mesh>
        <mesh position={[1.55, 2.75, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.5, 1.5, 5.45]} />
          <meshStandardMaterial color="#e8d6b8" roughness={0.86} />
        </mesh>
        {[-0.18, 3.28].map((bx, xi) =>
          [-2.72, 0, 2.72].map((bz, zi) => (
            <mesh key={`post-${xi}-${zi}`} position={[bx, 2.75, bz]} castShadow>
              <boxGeometry args={[0.18, 1.56, 0.18]} />
              <meshStandardMaterial color="#4e2e18" roughness={0.9} />
            </mesh>
          )),
        )}
        <mesh position={[1.55, 2.02, 0]}>
          <boxGeometry args={[3.72, 0.16, 5.68]} />
          <meshStandardMaterial color="#4e2e18" roughness={0.9} />
        </mesh>
        <mesh position={[1.55, 3.48, 0]}>
          <boxGeometry args={[3.72, 0.16, 5.68]} />
          <meshStandardMaterial color="#4e2e18" roughness={0.9} />
        </mesh>

        {/* Warm Lit Millhouse Windows on North (-Z) & South (+Z) Walls */}
        {[-2.76, 2.76].map((wz, idx) => (
          <group key={idx} position={[1.55, 2.68, wz]}>
            <mesh>
              <boxGeometry args={[1.18, 0.96, 0.12]} />
              <meshStandardMaterial color="#4e2e18" roughness={0.86} />
            </mesh>
            <mesh position={[0, 0, idx === 0 ? -0.05 : 0.05]}>
              <boxGeometry args={[0.92, 0.72, 0.06]} />
              <meshStandardMaterial
                ref={idx === 1 ? windowGlowRef : undefined}
                color="#fef08a"
                emissive="#f59e0b"
                emissiveIntensity={0.3}
              />
            </mesh>
          </group>
        ))}

        {/* Steep Gabled Terracotta Tile Roof over Millhouse + Sloped Veranda Roof over Chakki Bay */}
        <mesh position={[0.52, 4.3, 0]} rotation={[0, 0, 0.52]} castShadow>
          <boxGeometry args={[2.75, 0.2, 6.4]} />
          <meshStandardMaterial color="#9a3e22" roughness={0.84} />
        </mesh>
        <mesh position={[2.58, 4.3, 0]} rotation={[0, 0, -0.52]} castShadow>
          <boxGeometry args={[2.75, 0.2, 6.4]} />
          <meshStandardMaterial color="#9a3e22" roughness={0.84} />
        </mesh>
        <mesh position={[1.55, 4.98, 0]} castShadow>
          <boxGeometry args={[0.34, 0.24, 6.55]} />
          <meshStandardMaterial color="#6b2e19" roughness={0.86} />
        </mesh>
        <mesh position={[1.55, 4.18, -2.7]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.75, 1.75, 0.2, 3]} />
          <meshStandardMaterial color="#dfd0b5" roughness={0.88} />
        </mesh>
        <mesh position={[1.55, 4.18, 2.7]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[1.75, 1.75, 0.2, 3]} />
          <meshStandardMaterial color="#dfd0b5" roughness={0.88} />
        </mesh>
        {/* Natural River-Stone Hearth Chimney */}
        <mesh position={[1.95, 4.85, -2.2]} castShadow>
          <boxGeometry args={[0.85, 2.4, 0.85]} />
          <meshStandardMaterial map={stoneWallTex} roughness={0.92} />
        </mesh>
        <mesh position={[1.95, 6.1, -2.2]} castShadow>
          <boxGeometry args={[1.02, 0.18, 1.02]} />
          <meshStandardMaterial color="#57534e" roughness={0.9} />
        </mesh>

        {/* === OPEN TIMBER VERANDA PORTICO HOUSING THE STONE CHAKKI GRINDER (West Farming Side) === */}
        {[-2.55, 0, 2.55].map((pz, idx) => (
          <group key={idx} position={[-2.85, 0.26, pz]}>
            <mesh position={[0, 0.16, 0]} castShadow>
              <boxGeometry args={[0.42, 0.32, 0.42]} />
              <meshStandardMaterial color="#8c8274" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.56, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.145, 2.7, 9]} />
              <meshStandardMaterial color="#59351c" roughness={0.9} />
            </mesh>
          </group>
        ))}
        <mesh position={[-1.75, 3.35, 0]} rotation={[0, 0, 0.26]} castShadow>
          <boxGeometry args={[3.35, 0.18, 6.1]} />
          <meshStandardMaterial color="#a64324" roughness={0.84} />
        </mesh>

        {/* === AUTHENTIC TRADITIONAL STONE CHAKKI MILLSTONE, WOODEN HOPPER & FLOUR CHUTE === */}
        <group position={[-1.45, 0.26, -0.55]}>
          <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.18, 1.3, 0.92, 18]} />
            <meshStandardMaterial map={stoneWallTex} roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.12, 0.08, 8, 22]} />
            <meshStandardMaterial color="#6b4223" roughness={0.86} />
          </mesh>

          <group ref={millstoneRef} position={[0, 1.12, 0]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[1.02, 1.06, 0.32, 18]} />
              <meshStandardMaterial color="#a8a095" roughness={0.88} />
            </mesh>
            {[0, 1, 2, 3].map((i) => (
              <mesh
                key={i}
                position={[0, 0.165, 0]}
                rotation={[0, (i * Math.PI) / 4, 0]}>
                <boxGeometry args={[1.92, 0.03, 0.07]} />
                <meshStandardMaterial color="#78716c" roughness={0.92} />
              </mesh>
            ))}
            <mesh position={[0, 0.18, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.08, 12]} />
              <meshStandardMaterial color="#3f3f46" metalness={0.55} roughness={0.45} />
            </mesh>
          </group>

          {[-0.65, 0.65].map((hx, i) => (
            <mesh key={i} position={[hx, 1.55, 0]} castShadow>
              <boxGeometry args={[0.1, 1.25, 0.12]} />
              <meshStandardMaterial color="#59351c" roughness={0.88} />
            </mesh>
          ))}
          <mesh position={[0, 2.02, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <cylinderGeometry args={[0.68, 0.22, 0.68, 4]} />
            <meshStandardMaterial color="#875830" roughness={0.86} />
          </mesh>
          <mesh position={[0, 2.34, 0]} scale={[1, 0.35, 1]}>
            <sphereGeometry args={[0.42, 10, 8]} />
            <meshStandardMaterial color="#eab308" roughness={0.9} />
          </mesh>

          {/* Slanted Wooden Flour Chute pouring fresh white Atta into a Wooden Catching Trough (Parat) */}
          <mesh position={[-0.96, 0.76, 0.45]} rotation={[0, 0.45, 0.35]} castShadow>
            <boxGeometry args={[0.72, 0.1, 0.36]} />
            <meshStandardMaterial color="#7a4c28" roughness={0.88} />
          </mesh>
          <group position={[-1.28, 0.32, 0.65]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.48, 0.36, 0.44, 14]} />
              <meshStandardMaterial color="#6e4423" roughness={0.88} />
            </mesh>
            <mesh position={[0, 0.24, 0]} scale={[1, 0.42, 1]}>
              <sphereGeometry args={[0.4, 12, 8]} />
              <meshStandardMaterial color="#fef9e7" roughness={0.94} />
            </mesh>
          </group>
        </group>

        {/* === COUPLED TIMBER DRIVE SHAFT & SPOKED IRON FLYWHEEL (Transmitting Waterwheel Power!) === */}
        <group position={[-0.55, 1.05, 1.35]}>
          <mesh position={[0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 1.25, 10]} />
            <meshStandardMaterial color="#3f3f46" metalness={0.55} roughness={0.45} />
          </mesh>
          <mesh position={[-0.45, -0.42, 0]} castShadow>
            <boxGeometry args={[0.95, 0.84, 0.72]} />
            <meshStandardMaterial color="#5c391e" roughness={0.9} />
          </mesh>
          <group ref={flywheelRef} position={[-0.45, 0, 0]}>
            <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
              <torusGeometry args={[0.64, 0.085, 10, 20]} />
              <meshStandardMaterial color="#334155" metalness={0.62} roughness={0.38} />
            </mesh>
            {[0, 1, 2].map((s) => (
              <mesh key={s} rotation={[(s * Math.PI) / 3, 0, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 1.22, 6]} />
                <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.42} />
              </mesh>
            ))}
          </group>
        </group>

        {/* === NATURAL RIVERBANK MILL PROPS (Burlap Atta Sacks, Wheat Crates & Clay Ghee Pots) === */}
        {[
          [-2.15, 0.62, 1.95, '#e7d9ba'],
          [-2.68, 0.58, 1.65, '#d6c099'],
          [-2.38, 1.08, 1.82, '#ece0c4'],
        ].map(([sx, sy, sz, col], idx) => (
          <mesh key={idx} position={[sx, sy, sz]} scale={[1, 1.22, 0.88]} castShadow>
            <sphereGeometry args={[0.35, 10, 8]} />
            <meshStandardMaterial color={col as string} roughness={0.94} />
          </mesh>
        ))}
        <mesh position={[-1.95, 0.56, -2.15]} castShadow>
          <boxGeometry args={[0.82, 0.56, 0.72]} />
          <meshStandardMaterial color="#784824" roughness={0.9} />
        </mesh>
        <mesh position={[-1.95, 0.88, -2.15]}>
          <boxGeometry args={[0.7, 0.14, 0.6]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.75} />
        </mesh>
        <mesh position={[-1.15, 0.52, -2.25]} castShadow>
          <sphereGeometry args={[0.25, 10, 8]} />
          <meshStandardMaterial color="#b45309" roughness={0.82} />
        </mesh>

        {/* Warm Brass Hanging Lantern under Veranda Eave */}
        <mesh position={[-2.88, 2.75, 0]}>
          <sphereGeometry args={[0.16, 8, 8]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#fb923c"
            emissiveIntensity={1.2}
          />
        </mesh>

        {/* Lock signboard facing West (-X) toward farming fields — completely removed once unlocked at Level 14! */}
        {!unlocked && (
          <group position={[-3.15, 3.85, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.14, 1.25, 4.1]} />
              <meshStandardMaterial color="#3b2412" />
            </mesh>
            <mesh position={[-0.09, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[3.95, 1.14]} />
              <meshBasicMaterial map={signTex} />
            </mesh>
            <mesh position={[0.09, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[3.95, 1.14]} />
              <meshBasicMaterial map={signTex} />
            </mesh>
          </group>
        )}
      </RigidBody>

      {/* === RIVER-DRIVEN ROTATING WOODEN WATERWHEEL ON EAST (+X) SIDE — DIPPING DIRECTLY INTO RIVER WATER === */}
      {/* World X = 26.2 + 4.45 = 30.65 (squarely inside river water ribbon x = 29.68..43.04); bottom paddles dip to y = -1.36 below water y = -0.82! */}
      <group position={[4.45, 0.36, 0]}>
        {/* Heavy horizontal timber axle & iron journal bracket connecting to East stone abutment */}
        <mesh position={[-0.52, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.18, 0.18, 1.55, 10]} />
          <meshStandardMaterial color="#4a2b14" roughness={0.9} />
        </mesh>
        {/* Outer timber bearing trestle post anchored solidly into the riverbed */}
        <mesh position={[0.64, -1.15, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.18, 2.55, 8]} />
          <meshStandardMaterial color="#4e3018" roughness={0.92} />
        </mesh>

        {/* Spinning Wooden Waterwheel Drum (12 carved paddle buckets churning directly through the river current!) */}
        <group ref={waterwheelRef}>
          {[-0.42, 0.42].map((rx, idx) => (
            <mesh key={idx} position={[rx, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
              <torusGeometry args={[1.65, 0.11, 8, 24]} />
              <meshStandardMaterial color="#6b4122" roughness={0.88} />
            </mesh>
          ))}
          {[-0.42, 0.42].map((rx, idx) => (
            <mesh key={`hub-${idx}`} position={[rx, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.52, 0.06, 6, 14]} />
              <meshStandardMaterial color="#3f3f46" metalness={0.5} roughness={0.5} />
            </mesh>
          ))}
          {[0, 1, 2, 3].map((i) => (
            <React.Fragment key={`spoke-${i}`}>
              <mesh position={[-0.42, 0, 0]} rotation={[(i * Math.PI) / 4, 0, 0]}>
                <boxGeometry args={[0.09, 3.25, 0.12]} />
                <meshStandardMaterial color="#59351c" roughness={0.9} />
              </mesh>
              <mesh position={[0.42, 0, 0]} rotation={[(i * Math.PI) / 4, 0, 0]}>
                <boxGeometry args={[0.09, 3.25, 0.12]} />
                <meshStandardMaterial color="#59351c" roughness={0.9} />
              </mesh>
            </React.Fragment>
          ))}
          {Array.from({length: 12}, (_, i) => {
            const ang = (i / 12) * Math.PI * 2;
            const py = Math.sin(ang) * 1.65;
            const pz = Math.cos(ang) * 1.65;
            return (
              <mesh
                key={`pad-${i}`}
                position={[0, py, pz]}
                rotation={[-ang, 0, 0]}
                castShadow>
                <boxGeometry args={[0.96, 0.09, 0.44]} />
                <meshStandardMaterial color="#7a4c28" roughness={0.86} />
              </mesh>
            );
          })}
        </group>

        {/* Animated foamy whitewater splash ring sitting right on the river surface (world y = -0.78) where paddles churn! */}
        <mesh
          ref={splashRingRef}
          position={[0.05, -1.14, 0]}
          rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.85, 1.55, 22]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.65} depthWrite={false} />
        </mesh>
      </group>

      {/* Glowing Amber/Emerald Interaction Mat on the open West (-X) Farming Courtyard */}
      <mesh position={[-4.6, 0.042, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.15, 1.55, 24]} />
        <meshBasicMaterial
          color={unlocked ? '#fbbf24' : '#f97316'}
          transparent
          opacity={0.88}
        />
      </mesh>
      <mesh position={[-4.6, 0.036, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.15, 24]} />
        <meshBasicMaterial
          color={unlocked ? '#f59e0b' : '#9a3412'}
          transparent
          opacity={0.28}
        />
      </mesh>

      <pointLight
        ref={lampRef}
        position={[-3.4, 3.1, 0]}
        color="#fbbf24"
        intensity={0}
        distance={22}
        decay={2}
      />
    </group>
  );
}

const ROYAL_MANGO_TREES: readonly [number, number][] = [
  [78.5, -24],
  [100.5, -24],
  [78.5, -9],
  [101.0, -8],
  [78.5, 9],
  [101.0, 8],
  [78.5, 22],
  [100.5, 22],
];

const FLOWER_BEDS: readonly {x: number; z: number; colors: readonly string[]}[] = [
  {x: 80, z: -3.8, colors: ['#f43f5e', '#fbbf24', '#fb7185']},
  {x: 80, z: 3.8, colors: ['#a855f7', '#fde047', '#ec4899']},
  {x: 96, z: -3.8, colors: ['#fb923c', '#fef08a', '#f43f5e']},
  {x: 96, z: 3.8, colors: ['#38bdf8', '#f472b6', '#fde047']},
  {x: 88, z: -26.5, colors: ['#ec4899', '#fbbf24', '#ffffff']},
  {x: 88, z: 24.5, colors: ['#f43f5e', '#c084fc', '#fde047']},
  {x: 103.5, z: -16, colors: ['#fbbf24', '#f97316', '#f43f5e']},
  {x: 103.5, z: 16, colors: ['#a855f7', '#f472b6', '#ffffff']},
];

const GARDEN_MANGO_OFFSETS: readonly [number, number, number][] = [
  [-0.95, 2.85, 0.85],
  [0.95, 2.95, 0.78],
  [-0.85, 3.1, -0.82],
  [0.85, 2.8, -0.82],
  [0.05, 2.65, 1.15],
];

/** Single lush Royal Garden Mango Tree with solid trunk collider & sculpted mangoes. */
function RoyalMangoTree({
  x,
  z,
  idx,
}: {
  x: number;
  z: number;
  idx: number;
  [key: string]: any;
}) {
  return (
    <RigidBody
      type="fixed"
      position={[x, 0, z]}
      colliders={false}
      name={`royal-mango-${idx}`}>
      <CylinderCollider args={[1.9, 0.44]} position={[0, 1.9, 0]} />
      <group rotation={[0, idx * 1.2, 0]}>
        <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.22, 0.4, 3.3, 10]} />
          <meshStandardMaterial color="#5c4028" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.22, 0]} receiveShadow>
          <cylinderGeometry args={[0.36, 0.56, 0.44, 10]} />
          <meshStandardMaterial color="#4e3420" roughness={0.95} />
        </mesh>
        {/* Spreading natural branches */}
        <mesh position={[-0.58, 2.85, 0.22]} rotation={[0.18, 0, 0.65]}>
          <cylinderGeometry args={[0.08, 0.14, 1.35, 8]} />
          <meshStandardMaterial color="#5c4028" roughness={0.92} />
        </mesh>
        <mesh position={[0.58, 2.9, -0.22]} rotation={[-0.18, 0, -0.65]}>
          <cylinderGeometry args={[0.08, 0.14, 1.35, 8]} />
          <meshStandardMaterial color="#5c4028" roughness={0.92} />
        </mesh>
        {/* Lush smooth mango canopy (main dome casts clean ground shadow) */}
        <group position={[0, 3.65, 0]}>
          <mesh scale={[1.18, 0.88, 1.18]} castShadow>
            <sphereGeometry args={[1.5, 14, 12]} />
            <meshStandardMaterial color="#2a722d" roughness={0.82} />
          </mesh>
          <mesh position={[-1.05, -0.28, 0.42]}>
            <sphereGeometry args={[1.12, 12, 10]} />
            <meshStandardMaterial color="#348234" roughness={0.84} />
          </mesh>
          <mesh position={[1.05, -0.24, -0.38]}>
            <sphereGeometry args={[1.15, 12, 10]} />
            <meshStandardMaterial color="#3e8f38" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.65, 0]}>
            <sphereGeometry args={[1.0, 12, 10]} />
            <meshStandardMaterial color="#4c9c3d" roughness={0.8} />
          </mesh>
        </group>
        {/* Sculpted golden-orange Desi Mangoes hanging in the canopy */}
        {GARDEN_MANGO_OFFSETS.map((pos, mIdx) => (
          <RealisticFruitItem key={mIdx} kind="mango" position={pos} />
        ))}
      </group>
    </RigidBody>
  );
}

/** Calm Decorative Garden Lotus Pond with Dressed Stone Rim, Water, Lily Pads & Pink Lotuses. */
function DecorativeLotusPond({
  x,
  z,
  rx = 5.4,
  rz = 4.2,
}: {
  x: number;
  z: number;
  rx?: number;
  rz?: number;
}) {
  return (
    <group position={[x, 0, z]}>
      {/* Raised sandstone pond curb */}
      <mesh
        position={[0, 0.16, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[1, rz / rx, 1]}
        receiveShadow>
        <torusGeometry args={[rx, 0.36, 10, 28]} />
        <meshStandardMaterial color="#d6c5a9" roughness={0.88} />
      </mesh>
      {/* Calm reflective turquoise pond water */}
      <mesh
        position={[0, 0.14, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[1, rz / rx, 1]}>
        <circleGeometry args={[rx - 0.1, 28]} />
        <meshStandardMaterial
          color="#2bb5d8"
          roughness={0.14}
          metalness={0.18}
          transparent
          opacity={0.88}
        />
      </mesh>
      {/* Floating green lily pads & blooming pink/white lotus flowers */}
      {[
        [-2.2, -1.2, true],
        [1.9, -1.4, true],
        [-1.4, 1.5, false],
        [2.3, 1.1, true],
        [0.1, 0.2, true],
        [-0.3, -1.9, false],
      ].map(([lx, lz, hasLotus], idx) => (
        <group key={idx} position={[lx as number, 0.18, lz as number]}>
          <mesh rotation={[-Math.PI / 2, 0, idx * 1.1]}>
            <circleGeometry args={[0.52, 12, 0.25, Math.PI * 1.82]} />
            <meshStandardMaterial color="#2e8538" roughness={0.78} />
          </mesh>
          {hasLotus && (
            <group position={[0, 0.1, 0]}>
              <mesh scale={[1.1, 0.7, 1.1]}>
                <sphereGeometry args={[0.18, 10, 8]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? '#f472b6' : '#fdf2f8'}
                  emissive="#ec4899"
                  emissiveIntensity={0.14}
                  roughness={0.5}
                />
              </mesh>
              <mesh position={[0, 0.08, 0]}>
                <sphereGeometry args={[0.07, 8, 6]} />
                <meshStandardMaterial color="#fde047" />
              </mesh>
            </group>
          )}
        </group>
      ))}
    </group>
  );
}

/** Colorful Raised Sandstone Flower Bed with Multi-Tone Blooms. */
function RaisedFlowerBed({
  x,
  z,
  colors,
}: {
  x: number;
  z: number;
  colors: readonly string[];
  [key: string]: any;
}) {
  return (
    <group position={[x, 0, z]}>
      {/* Sandstone border frame */}
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
        <boxGeometry args={[4.4, 0.24, 2.2]} />
        <meshStandardMaterial color="#d4c0a1" roughness={0.9} />
      </mesh>
      {/* Rich dark garden soil */}
      <mesh position={[0, 0.21, 0]} receiveShadow>
        <boxGeometry args={[4.0, 0.12, 1.8]} />
        <meshStandardMaterial color="#4a311c" roughness={0.95} />
      </mesh>
      {/* Lush foliage & colorful blossoms */}
      {[-1.4, -0.7, 0, 0.7, 1.4].map((fx, ix) =>
        [-0.45, 0.45].map((fz, iz) => {
          const c = colors[(ix + iz) % colors.length];
          return (
            <group key={`${ix}-${iz}`} position={[fx, 0.26, fz]}>
              <mesh position={[0, 0.12, 0]}>
                <sphereGeometry args={[0.26, 8, 8]} />
                <meshStandardMaterial color="#2f7a2c" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.34, 0]}>
                <sphereGeometry args={[0.17, 10, 8]} />
                <meshStandardMaterial
                  color={c}
                  emissive={c}
                  emissiveIntensity={0.14}
                  roughness={0.55}
                />
              </mesh>
            </group>
          );
        }),
      )}
    </group>
  );
}

/**
 * Giant Rotating Royal Garden Ferris Wheel (Bari Gol Jhoola) with 8 counter-rotating
 * cabins, seated NPC passengers, festive glowing rim lights & warm night illumination.
 */
function RoyalGardenFerrisWheel({
  position,
  atmosphereRef,
  paused,
}: {
  position: [number, number, number];
  atmosphereRef: MutableRefObject<AtmosphereState>;
  paused: boolean;
}) {
  const wheelGroupRef = useRef<THREE.Group>(null);
  const cabinRefs = useRef<(THREE.Group | null)[]>([]);
  const wheelLightTopRef = useRef<THREE.PointLight>(null);
  const wheelLightBaseRef = useRef<THREE.PointLight>(null);
  const angleRef = useRef(0);

  const cabinCount = 8;
  const wheelRadius = 6.8;
  const hubHeight = 9.4;

  // Shared emissive materials so ALL rim bulbs, rose accent bulbs, cabin lanterns & hub glow in unison at night
  const {warmBulbMat, roseBulbMat, hubGlowMat} = useMemo(
    () => ({
      warmBulbMat: new THREE.MeshStandardMaterial({
        color: '#fef9c3',
        emissive: '#fbbf24',
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
      roseBulbMat: new THREE.MeshStandardMaterial({
        color: '#ffe4e6',
        emissive: '#fb7185',
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
      hubGlowMat: new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#f59e0b',
        emissiveIntensity: 0.35,
        roughness: 0.32,
      }),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      warmBulbMat.dispose();
      roseBulbMat.dispose();
      hubGlowMat.dispose();
    };
  }, [warmBulbMat, roseBulbMat, hubGlowMat]);

  const cabinSpecs = useMemo(
    () => [
      {color: '#dc2626', canopy: '#fef3c7', kurta: '#0f766e', cap: '#fde68a', hasNpc: true},
      {color: '#0284c7', canopy: '#fde047', kurta: '#b91c1c', cap: '#ffffff', hasNpc: true},
      {color: '#16a34a', canopy: '#fef3c7', kurta: '#7e22ce', cap: '#fde68a', hasNpc: true},
      {color: '#d97706', canopy: '#fffbeb', kurta: '#1d4ed8', cap: '#fef3c7', hasNpc: false},
      {color: '#9333ea', canopy: '#fde047', kurta: '#ea580c', cap: '#ffffff', hasNpc: true},
      {color: '#e11d48', canopy: '#fef3c7', kurta: '#15803d', cap: '#fde047', hasNpc: true},
      {color: '#0d9488', canopy: '#fde047', kurta: '#be185d', cap: '#fef3c7', hasNpc: true},
      {color: '#ca8a04', canopy: '#fffbeb', kurta: '#0369a1', cap: '#fde68a', hasNpc: false},
    ],
    [],
  );

  useFrame((_, delta) => {
    const ng = atmosphereRef.current.nightGlow;
    warmBulbMat.emissiveIntensity = 0.4 + ng * 3.4;
    roseBulbMat.emissiveIntensity = 0.4 + ng * 3.0;
    hubGlowMat.emissiveIntensity = 0.35 + ng * 2.4;
    if (wheelLightTopRef.current) {
      wheelLightTopRef.current.intensity = ng * 36;
    }
    if (wheelLightBaseRef.current) {
      wheelLightBaseRef.current.intensity = ng * 26;
    }

    if (paused) return;
    const dt = Math.min(delta, 0.05);
    angleRef.current = (angleRef.current + dt * 0.28) % (Math.PI * 2);

    if (wheelGroupRef.current) {
      wheelGroupRef.current.rotation.x = angleRef.current;
    }
    // Keep every hanging gondola cabin upright as the giant wheel turns
    for (let i = 0; i < cabinCount; i++) {
      const c = cabinRefs.current[i];
      if (c) c.rotation.x = -angleRef.current;
    }
  });

  return (
    <group position={position}>
      {/* Solid Octagonal Stone Base & A-Frame Steel Support Towers */}
      <RigidBody type="fixed" colliders={false} name="royal-ferris-wheel">
        <CuboidCollider args={[2.3, 0.5, 4.6]} position={[0, 0.4, 0]} />
        <CuboidCollider args={[0.45, 4.8, 0.45]} position={[-1.65, 4.8, -3.7]} />
        <CuboidCollider args={[0.45, 4.8, 0.45]} position={[-1.65, 4.8, 3.7]} />
        <CuboidCollider args={[0.45, 4.8, 0.45]} position={[1.65, 4.8, -3.7]} />
        <CuboidCollider args={[0.45, 4.8, 0.45]} position={[1.65, 4.8, 3.7]} />

        {/* Raised stone platform deck */}
        <mesh position={[0, 0.26, 0]} receiveShadow castShadow>
          <boxGeometry args={[4.8, 0.52, 9.2]} />
          <meshStandardMaterial color="#d4c0a1" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.55, 0]} receiveShadow>
          <boxGeometry args={[4.2, 0.1, 8.6]} />
          <meshStandardMaterial color="#b85a3a" roughness={0.86} />
        </mesh>

        {/* Twin A-Frame Support Legs on West (-X) and East (+X) sides */}
        {[-1.55, 1.55].map((sx, sIdx) => (
          <group key={sIdx} position={[sx, 0, 0]}>
            <mesh
              position={[0, hubHeight * 0.52, -1.95]}
              rotation={[0.37, 0, 0]}
              castShadow>
              <cylinderGeometry args={[0.18, 0.26, hubHeight * 1.04, 10]} />
              <meshStandardMaterial color="#991b1b" roughness={0.48} metalness={0.35} />
            </mesh>
            <mesh
              position={[0, hubHeight * 0.52, 1.95]}
              rotation={[-0.37, 0, 0]}
              castShadow>
              <cylinderGeometry args={[0.18, 0.26, hubHeight * 1.04, 10]} />
              <meshStandardMaterial color="#991b1b" roughness={0.48} metalness={0.35} />
            </mesh>
            {/* Horizontal cross-brace */}
            <mesh position={[0, 4.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.1, 0.1, 4.2, 8]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.45} metalness={0.4} />
            </mesh>
          </group>
        ))}

        {/* Central Steel Axle */}
        <mesh position={[0, hubHeight, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.28, 0.28, 3.7, 12]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.55} roughness={0.35} />
        </mesh>
      </RigidBody>

      {/* === ROTATING GIANT WHEEL ASSEMBLY (Spins smoothly in YZ plane) === */}
      <group ref={wheelGroupRef} position={[0, hubHeight, 0]}>
        {/* Decorative Glowing Golden Hub Caps */}
        {[-1.32, 1.32].map((hx, idx) => (
          <mesh
            key={idx}
            position={[hx, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            material={hubGlowMat}>
            <cylinderGeometry args={[0.92, 0.92, 0.18, 16]} />
          </mesh>
        ))}

        {/* Twin Outer & Inner Decorative Wheel Rims */}
        {[-1.12, 1.12].map((rx, idx) => (
          <group key={idx} position={[rx, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <mesh castShadow>
              <torusGeometry args={[wheelRadius, 0.16, 10, 36]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.45} roughness={0.38} />
            </mesh>
            <mesh>
              <torusGeometry args={[wheelRadius * 0.66, 0.09, 8, 28]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.45} />
            </mesh>
          </group>
        ))}

        {/* 16 Pairs of Festive Warm Glowing Rim Light Bulbs around both sides of the wheel */}
        {Array.from({length: 16}, (_, i) => {
          const ang = (i / 16) * Math.PI * 2;
          const by = Math.sin(ang) * (wheelRadius + 0.16);
          const bz = Math.cos(ang) * (wheelRadius + 0.16);
          const bulbMat = i % 2 === 0 ? warmBulbMat : roseBulbMat;
          return (
            <React.Fragment key={i}>
              <mesh position={[-1.24, by, bz]} material={bulbMat}>
                <sphereGeometry args={[0.18, 8, 6]} />
              </mesh>
              <mesh position={[1.24, by, bz]} material={bulbMat}>
                <sphereGeometry args={[0.18, 8, 6]} />
              </mesh>
            </React.Fragment>
          );
        })}

        {/* Radial Spokes & 8 Counter-Rotating Ornate Gondola Cabins with Seated NPC Passengers */}
        {cabinSpecs.map((spec, i) => {
          const ang = (i / cabinCount) * Math.PI * 2;
          const cy = Math.sin(ang) * wheelRadius;
          const cz = Math.cos(ang) * wheelRadius;
          return (
            <group key={i}>
              {/* Twin Radial Spokes */}
              {[-1.12, 1.12].map((sx, sIdx) => (
                <mesh
                  key={sIdx}
                  position={[sx, cy * 0.5, cz * 0.5]}
                  rotation={[Math.PI * 0.5 - ang, 0, 0]}>
                  <cylinderGeometry args={[0.055, 0.055, wheelRadius, 6]} />
                  <meshStandardMaterial color="#fef3c7" roughness={0.45} metalness={0.3} />
                </mesh>
              ))}

              {/* Cabin Hanger Axle & Counter-Rotating Cabin */}
              <group position={[0, cy, cz]}>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.07, 0.07, 2.32, 8]} />
                  <meshStandardMaterial color="#44403c" metalness={0.5} />
                </mesh>

                <group
                  ref={(el) => {
                    cabinRefs.current[i] = el;
                  }}>
                  {/* Hanger Struts */}
                  <mesh position={[-0.75, -0.58, 0]}>
                    <cylinderGeometry args={[0.04, 0.04, 1.15, 6]} />
                    <meshStandardMaterial color="#57534e" />
                  </mesh>
                  <mesh position={[0.75, -0.58, 0]}>
                    <cylinderGeometry args={[0.04, 0.04, 1.15, 6]} />
                    <meshStandardMaterial color="#57534e" />
                  </mesh>
                  {/* Festive Cabin Canopy Roof */}
                  <mesh position={[0, -0.18, 0]}>
                    <boxGeometry args={[1.65, 0.14, 1.45]} />
                    <meshStandardMaterial color={spec.canopy} roughness={0.75} />
                  </mesh>
                  {/* Glowing Mini Cabin Lantern under Roof */}
                  <mesh position={[0, -0.32, 0]} material={warmBulbMat}>
                    <sphereGeometry args={[0.11, 8, 6]} />
                  </mesh>
                  {/* Gondola Basket Floor, Side Walls & Bench Seat */}
                  <mesh position={[0, -1.68, 0]}>
                    <boxGeometry args={[1.62, 0.12, 1.38]} />
                    <meshStandardMaterial color="#784824" roughness={0.88} />
                  </mesh>
                  <mesh position={[0, -1.32, -0.66]}>
                    <boxGeometry args={[1.62, 0.65, 0.1]} />
                    <meshStandardMaterial color={spec.color} roughness={0.68} />
                  </mesh>
                  <mesh position={[0, -1.32, 0.66]}>
                    <boxGeometry args={[1.62, 0.65, 0.1]} />
                    <meshStandardMaterial color={spec.color} roughness={0.68} />
                  </mesh>
                  <mesh position={[-0.78, -1.32, 0]}>
                    <boxGeometry args={[0.1, 0.65, 1.36]} />
                    <meshStandardMaterial color={spec.color} roughness={0.68} />
                  </mesh>
                  <mesh position={[0.78, -1.32, 0]}>
                    <boxGeometry args={[0.1, 0.65, 1.36]} />
                    <meshStandardMaterial color={spec.color} roughness={0.68} />
                  </mesh>

                  {/* Cheerful Seated NPC Passenger inside the Cabin */}
                  {spec.hasNpc && (
                    <group position={[0, -1.16, 0.16]} rotation={[0, Math.PI / 2, 0]}>
                      <SeatedNpcFigure
                        kurtaColor={spec.kurta}
                        capColor={spec.cap}
                        scarfColor="#fbbf24"
                        phase={i * 1.1}
                        scale={0.86}
                      />
                    </group>
                  )}
                </group>
              </group>
            </group>
          );
        })}
      </group>

      {/* Warm Festive Night Lights illuminating the Giant Ferris Wheel & Garden */}
      <pointLight
        ref={wheelLightTopRef}
        position={[-2.2, hubHeight + 1.5, 0]}
        color="#ffbe55"
        intensity={0}
        distance={36}
        decay={2}
      />
      <pointLight
        ref={wheelLightBaseRef}
        position={[-2.6, 3.6, 0]}
        color="#fb923c"
        intensity={0}
        distance={26}
        decay={2}
      />
    </group>
  );
}

/** Comfortable Wooden & Iron Royal Garden Bench with Seated Relaxing NPCs. */
function RoyalGardenBench({
  position,
  rotY,
  sitters,
}: {
  position: [number, number, number];
  rotY: number;
  sitters: readonly {ox: number; kurta: string; cap: string; scarf: string; phase: number}[];
  [key: string]: any;
}) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <RigidBody type="fixed" colliders={false} name="garden-bench">
        <CuboidCollider args={[1.25, 0.55, 0.42]} position={[0, 0.55, 0]} />

        {/* Wrought-iron side legs & curved armrests */}
        {[-1.02, 1.02].map((lx, idx) => (
          <group key={idx} position={[lx, 0, 0]}>
            <mesh position={[0, 0.24, -0.22]}>
              <cylinderGeometry args={[0.045, 0.055, 0.48, 8]} />
              <meshStandardMaterial color="#27272a" roughness={0.6} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.24, 0.22]}>
              <cylinderGeometry args={[0.045, 0.055, 0.48, 8]} />
              <meshStandardMaterial color="#27272a" roughness={0.6} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.62, 0]} rotation={[0, Math.PI / 2, 0]}>
              <boxGeometry args={[0.62, 0.07, 0.08]} />
              <meshStandardMaterial color="#27272a" roughness={0.55} metalness={0.5} />
            </mesh>
          </group>
        ))}

        {/* Warm polished wooden seat slats & backrest */}
        <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.1, 0.62]} />
          <meshStandardMaterial color="#8c5830" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.84, 0.27]} rotation={[-0.16, 0, 0]} castShadow>
          <boxGeometry args={[2.35, 0.46, 0.08]} />
          <meshStandardMaterial color="#7a4a26" roughness={0.82} />
        </mesh>
      </RigidBody>

      {/* Seated NPCs relaxing & enjoying the Royal Garden */}
      {sitters.map((s, idx) => (
        <group key={idx} position={[s.ox, 0.52, -0.02]}>
          <SeatedNpcFigure
            kurtaColor={s.kurta}
            capColor={s.cap}
            scarfColor={s.scarf}
            phase={s.phase}
            scale={0.94}
          />
        </group>
      ))}
    </group>
  );
}

/**
 * Scenic Across-the-River Royal Mango, Flower & Lake Garden (Baagh) featuring the
 * Giant Rotating Ferris Wheel, festive night lighting & comfortable garden benches with seated NPCs.
 * Locked behind a decorative arched gate & solid barrier until Level 15!
 */
export function RoyalMangoFlowerGarden({
  unlocked,
  createSignTex,
  atmosphereRef,
  paused = false,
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
  paused?: boolean;
}) {
  const pavilionLightRef = useRef<THREE.PointLight>(null);

  const gateTex = useMemo(
    () =>
      createSignTex(
        unlocked ? 'ROYAL GARDEN (BAAGH)' : 'ROYAL GARDEN: LOCKED',
        unlocked
          ? 'MANGO GROVE, FLOWERS & LAKES'
          : `UNLOCK AT LEVEL ${LEVEL_UNLOCKS.royalGarden}`,
        unlocked ? '#14532d' : '#451a03',
        unlocked ? '#4ade80' : '#f59e0b',
        '#fef3c7',
        '#fde047',
      ),
    [unlocked, createSignTex],
  );

  useEffect(() => {
    return () => gateTex.dispose();
  }, [gateTex]);

  useFrame(() => {
    if (pavilionLightRef.current) {
      pavilionLightRef.current.intensity = atmosphereRef.current.nightGlow * 20;
    }
  });

  return (
    <group>
      {/* Lush emerald royal lawn carpet */}
      <mesh
        position={[90.5, 0.025, -4]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[36, 64]} />
        <meshStandardMaterial color="#4c8c35" roughness={0.92} />
      </mesh>

      {/* Winding Pale Sandstone Garden Walkways */}
      {/* Main east-west promenade from entrance gate through central Chhatri */}
      <mesh
        position={[90.5, 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[34, 3.6]} />
        <meshStandardMaterial color="#e0cfa9" roughness={0.9} />
      </mesh>
      {/* North-south promenade connecting both lotus ponds */}
      <mesh
        position={[88, 0.04, -1]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[3.4, 52]} />
        <meshStandardMaterial color="#e0cfa9" roughness={0.9} />
      </mesh>
      {/* Central octagonal plaza around pavilion */}
      <mesh
        position={[88, 0.045, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <circleGeometry args={[5.4, 16]} />
        <meshStandardMaterial color="#e7d9ba" roughness={0.88} />
      </mesh>

      {/* Decorative Central Garden Chhatri Pavilion */}
      <group position={[88, 0, 0]}>
        <mesh position={[0, 0.18, 0]} receiveShadow>
          <cylinderGeometry args={[3.4, 3.7, 0.36, 8]} />
          <meshStandardMaterial color="#d4c0a1" roughness={0.88} />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const ang = (i / 6) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * 2.6, 1.85, Math.sin(ang) * 2.6]}
              castShadow>
              <cylinderGeometry args={[0.14, 0.17, 3.1, 10]} />
              <meshStandardMaterial color="#e7d9ba" roughness={0.85} />
            </mesh>
          );
        })}
        {/* Ornate scalloped garden dome roof */}
        <mesh position={[0, 3.6, 0]} castShadow>
          <cylinderGeometry args={[3.4, 3.7, 0.25, 8]} />
          <meshStandardMaterial color="#b84a2a" roughness={0.82} />
        </mesh>
        <mesh position={[0, 4.35, 0]} castShadow>
          <sphereGeometry
            args={[2.6, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]}
          />
          <meshStandardMaterial color="#c95b32" roughness={0.78} />
        </mesh>
        <mesh position={[0, 6.2, 0]}>
          <coneGeometry args={[0.18, 0.7, 8]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.6} roughness={0.3} />
        </mesh>
        <pointLight
          ref={pavilionLightRef}
          position={[0, 3.1, 0]}
          color="#ffb74d"
          intensity={0}
          distance={24}
          decay={2}
        />
      </group>

      {/* Two Calm Decorative Lotus Lakes / Ponds */}
      <DecorativeLotusPond x={88} z={-14.5} rx={5.6} rz={4.4} />
      <DecorativeLotusPond x={88} z={14.5} rx={5.6} rz={4.4} />

      {/* === GIANT ROTATING FERRIS WHEEL (BARI GOL JHOOLA) WITH SEATED PASSENGERS & NIGHT LIGHTS === */}
      <RoyalGardenFerrisWheel
        position={[101.2, 0, 0]}
        atmosphereRef={atmosphereRef}
        paused={paused}
      />

      {/* === 4 COMFORTABLE ROYAL GARDEN BENCHES WITH SEATED RELAXING NPCs === */}
      <RoyalGardenBench
        position={[83.5, 0, -6.2]}
        rotY={-2.35}
        sitters={[
          {ox: -0.55, kurta: '#0f766e', cap: '#fef3c7', scarf: '#f59e0b', phase: 0.3},
          {ox: 0.55, kurta: '#be185d', cap: '#fde68a', scarf: '#fbbf24', phase: 1.7},
        ]}
      />
      <RoyalGardenBench
        position={[83.5, 0, 6.2]}
        rotY={-0.78}
        sitters={[
          {ox: 0, kurta: '#1d4ed8', cap: '#ffffff', scarf: '#38bdf8', phase: 2.9},
        ]}
      />
      <RoyalGardenBench
        position={[94.2, 0, -10.2]}
        rotY={1.05}
        sitters={[
          {ox: 0, kurta: '#15803d', cap: '#fde047', scarf: '#4ade80', phase: 4.1},
        ]}
      />
      <RoyalGardenBench
        position={[94.2, 0, 10.2]}
        rotY={2.08}
        sitters={[
          {ox: -0.52, kurta: '#9333ea', cap: '#fef3c7', scarf: '#f472b6', phase: 5.2},
          {ox: 0.55, kurta: '#c2410c', cap: '#fde68a', scarf: '#fde047', phase: 6.4},
        ]}
      />

      {/* 8 Colorful Raised Flower Beds */}
      {FLOWER_BEDS.map((bed, idx) => (
        <RaisedFlowerBed
          key={idx}
          x={bed.x}
          z={bed.z}
          colors={bed.colors}
        />
      ))}

      {/* 8 Lush Royal Mango Trees */}
      {ROYAL_MANGO_TREES.map(([mx, mz], idx) => (
        <RoyalMangoTree key={idx} x={mx} z={mz} idx={idx} />
      ))}

      {/* === ROYAL GARDEN ARCHED ENTRANCE GATEWAY & LEVEL 15 LOCK BARRIER === */}
      <group position={[ROYAL_GARDEN_GATE_X, 0, 0]}>
        {/* Decorative sandstone entrance pillars & overhead arch */}
        <RigidBody type="fixed" colliders={false} name="royal-garden-gate-pillars">
          <CuboidCollider args={[0.55, 2.2, 0.55]} position={[0, 2.2, -3.4]} />
          <CuboidCollider args={[0.55, 2.2, 0.55]} position={[0, 2.2, 3.4]} />
          {/* North & South garden hedge/stone walls framing the entrance */}
          <CuboidCollider args={[0.5, 1.4, 16]} position={[0, 1.4, -20]} />
          <CuboidCollider args={[0.5, 1.4, 12.5]} position={[0, 1.4, 16.5]} />
          {/* Solid lock barrier across the gateway while playerLevel < 15 */}
          {!unlocked && (
            <CuboidCollider args={[0.55, 2.2, 3.2]} position={[0, 2.0, 0]} />
          )}
        </RigidBody>

        {/* Visual sculpted entrance pillars */}
        {[-3.4, 3.4].map((pz, idx) => (
          <group key={idx} position={[0, 0, pz]}>
            <mesh position={[0, 2.1, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.42, 0.5, 4.2, 10]} />
              <meshStandardMaterial color="#e0cfa9" roughness={0.86} />
            </mesh>
            <mesh position={[0, 4.35, 0]} castShadow>
              <sphereGeometry args={[0.55, 10, 8]} />
              <meshStandardMaterial color="#c95b32" roughness={0.8} />
            </mesh>
          </group>
        ))}

        {/* Overhead timber-and-sandstone garden arch beam */}
        <mesh position={[0, 4.05, 0]} castShadow>
          <boxGeometry args={[0.75, 0.55, 7.6]} />
          <meshStandardMaterial color="#9c3f22" roughness={0.82} />
        </mesh>

        {/* Lock signboard & closed wooden lattice gate bars — completely removed once Royal Garden unlocks at Level 15! */}
        {!unlocked && (
          <group>
            <mesh position={[-0.38, 4.85, 0]} castShadow>
              <boxGeometry args={[0.16, 1.35, 4.4]} />
              <meshStandardMaterial color="#3b2412" />
            </mesh>
            <mesh position={[-0.48, 4.85, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[4.25, 1.22]} />
              <meshBasicMaterial map={gateTex} />
            </mesh>
            <mesh position={[-0.28, 4.85, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[4.25, 1.22]} />
              <meshBasicMaterial map={gateTex} />
            </mesh>
            <mesh position={[0, 1.35, 0]} castShadow>
              <boxGeometry args={[0.16, 0.22, 6.2]} />
              <meshStandardMaterial color="#784824" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.65, 0]} castShadow>
              <boxGeometry args={[0.16, 0.22, 6.2]} />
              <meshStandardMaterial color="#784824" roughness={0.9} />
            </mesh>
            <mesh
              position={[-1.4, 0.04, 0]}
              rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.05, 1.4, 24]} />
              <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} />
            </mesh>
          </group>
        )}
      </group>

      {/* Lush Leafy Green Hedge Wall (Ghansi / Patton Wali Deewar) around all 4 sides of the Garden */}
      <LeafyGardenHedgePerimeter />
    </group>
  );
}

/** Graceful sculpted 3D Dolphin model authored facing -Z. */
function DolphinModel() {
  return (
    <group>
      {/* Sleek curved aquatic torpedo body */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.32, 1.25, 10, 14]} />
        <meshStandardMaterial
          color="#5c84a8"
          roughness={0.28}
          metalness={0.14}
        />
      </mesh>
      {/* Pale silver-white belly */}
      <mesh position={[0, -0.14, -0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[0.8, 0.9, 0.72]}>
        <capsuleGeometry args={[0.28, 1.05, 8, 12]} />
        <meshStandardMaterial color="#dbeafe" roughness={0.32} />
      </mesh>
      {/* Rounded beak / rostrum (-Z) */}
      <mesh position={[0, -0.05, -0.96]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.15, 0.56, 10]} />
        <meshStandardMaterial color="#4e7496" roughness={0.28} />
      </mesh>
      {/* Curved dorsal fin */}
      <mesh position={[0, 0.42, 0.08]} rotation={[-0.45, 0, 0]} scale={[0.22, 1.0, 0.75]}>
        <coneGeometry args={[0.3, 0.52, 8]} />
        <meshStandardMaterial color="#4a6e8f" roughness={0.3} />
      </mesh>
      {/* Swept pectoral flippers */}
      <mesh position={[-0.36, -0.12, -0.22]} rotation={[0.2, 0.45, 0.75]} scale={[0.9, 0.16, 0.48]}>
        <sphereGeometry args={[0.38, 10, 8]} />
        <meshStandardMaterial color="#4a6e8f" roughness={0.3} />
      </mesh>
      <mesh position={[0.36, -0.12, -0.22]} rotation={[0.2, -0.45, -0.75]} scale={[0.9, 0.16, 0.48]}>
        <sphereGeometry args={[0.38, 10, 8]} />
        <meshStandardMaterial color="#4a6e8f" roughness={0.3} />
      </mesh>
      {/* Tapered tail peduncle & horizontal tail flukes (+Z) */}
      <mesh position={[0, 0, 0.98]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.24, 0.8, 10]} />
        <meshStandardMaterial color="#52789c" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, 1.38]} scale={[1.8, 0.14, 0.65]}>
        <sphereGeometry args={[0.35, 10, 8]} />
        <meshStandardMaterial color="#436585" roughness={0.32} />
      </mesh>
    </group>
  );
}

/** Pod of 4 Animated Dolphins swimming and gracefully leaping in the ocean waves near the beach & Bandargah. */
export function OceanDolphins({paused}: {paused: boolean}) {
  const specs = useMemo(
    () => [
      {cx: HARBOR_PIER_X + 18, cz: 106, rx: 14, rz: 7, speed: 0.42, phase: 0.0, jumpFreq: 2.0, scale: 1.05},
      {cx: HARBOR_PIER_X + 20, cz: 108, rx: 14, rz: 7, speed: 0.42, phase: 0.45, jumpFreq: 2.0, scale: 0.88},
      {cx: HARBOR_PIER_X - 24, cz: 104, rx: 16, rz: 6.5, speed: 0.36, phase: 2.1, jumpFreq: 2.0, scale: 1.0},
      {cx: 56, cz: 107, rx: 15, rz: 7.5, speed: 0.38, phase: 4.0, jumpFreq: 2.0, scale: 0.96},
    ],
    [],
  );

  const refs = useRef<(THREE.Group | null)[]>([]);
  const splashRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime();

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const grp = refs.current[i];
      const splash = splashRefs.current[i];
      if (!grp) continue;

      const ang = t * s.speed + s.phase;
      const x = s.cx + Math.cos(ang) * s.rx;
      const z = s.cz + Math.sin(ang) * s.rz;
      const vx = -Math.sin(ang) * s.rx * s.speed;
      const vz = Math.cos(ang) * s.rz * s.speed;

      // Graceful periodic leap arc out of the ocean surface
      const jumpWave = Math.sin(ang * s.jumpFreq);
      const jumpDeriv = Math.cos(ang * s.jumpFreq) * s.jumpFreq;
      const y =
        jumpWave > -0.15
          ? OCEAN_WATER_Y - 0.25 + (jumpWave + 0.15) * 2.5
          : OCEAN_WATER_Y - 0.85;

      grp.position.set(x, y, z);
      grp.rotation.order = 'YXZ';
      grp.rotation.y = Math.atan2(vx, vz) + Math.PI;
      grp.rotation.x = THREE.MathUtils.clamp(jumpDeriv * 0.28, -0.68, 0.68);
      grp.scale.setScalar(s.scale);

      if (splash) {
        const nearSurface = Math.abs(y - OCEAN_WATER_Y) < 0.7;
        splash.visible = nearSurface;
        if (nearSurface) {
          splash.position.set(x, OCEAN_WATER_Y + 0.05, z);
          const ringScale = 1.0 + (0.7 - Math.abs(y - OCEAN_WATER_Y)) * 2.2;
          splash.scale.setScalar(ringScale);
        }
      }
    }
  });

  return (
    <group>
      {specs.map((_, i) => (
        <React.Fragment key={i}>
          <group
            ref={(el) => {
              refs.current[i] = el;
            }}>
            <DolphinModel />
          </group>
          <mesh
            ref={(el) => {
              splashRefs.current[i] = el;
            }}
            rotation={[-Math.PI / 2, 0, 0]}
            visible={false}>
            <ringGeometry args={[0.55, 0.92, 18]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.62} />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
}

/** Flocks of 18 Animated Flying Birds soaring across the sky, trees, river & Royal Garden. */
export function SkyBirdsFlock({paused}: {paused: boolean}) {
  const specs = useMemo(() => {
    const rng = createSeededRandom(909088);
    const birdColors = ['#f8fafc', '#e2e8f0', '#cbd5e1', '#78350f', '#fde68a'];
    // Three scenic flight zones: Farm/River sky, Royal Garden sky, and Beach/Harbor seagulls
    const zones = [
      {cx: 6, cz: -8, rx: 34, rz: 28, alt: 16},
      {cx: 74, cz: -4, rx: 22, rz: 24, alt: 14},
      {cx: 22, cz: 82, rx: 38, rz: 18, alt: 13},
    ];
    return Array.from({length: 18}, (_, i) => {
      const z = zones[i % zones.length];
      return {
        cx: z.cx + (rng() - 0.5) * 14,
        cz: z.cz + (rng() - 0.5) * 14,
        rx: z.rx * (0.72 + rng() * 0.45),
        rz: z.rz * (0.72 + rng() * 0.45),
        alt: z.alt + rng() * 8.5,
        speed: (0.22 + rng() * 0.16) * (i % 2 === 0 ? 1 : -1),
        phase: rng() * Math.PI * 2,
        flapSpeed: 7.5 + rng() * 4.5,
        color: i % 3 === 2 ? '#f8fafc' : birdColors[i % birdColors.length],
        scale: 0.72 + rng() * 0.35,
      };
    });
  }, []);

  const bodyRefs = useRef<(THREE.Group | null)[]>([]);
  const leftWingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const rightWingRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime();

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const grp = bodyRefs.current[i];
      if (!grp) continue;

      const ang = t * s.speed + s.phase;
      const x = s.cx + Math.cos(ang) * s.rx;
      const z = s.cz + Math.sin(ang) * s.rz;
      const vx = -Math.sin(ang) * s.rx * s.speed;
      const vz = Math.cos(ang) * s.rz * s.speed;
      const y = s.alt + Math.sin(t * 1.1 + s.phase) * 1.4;

      grp.position.set(x, y, z);
      grp.rotation.y = Math.atan2(vx, vz) + Math.PI;
      grp.rotation.z = s.speed > 0 ? 0.12 : -0.12;
      grp.scale.setScalar(s.scale);

      const flap = Math.sin(t * s.flapSpeed + s.phase) * 0.55;
      const lw = leftWingRefs.current[i];
      const rw = rightWingRefs.current[i];
      if (lw) lw.rotation.z = flap;
      if (rw) rw.rotation.z = -flap;
    }
  });

  return (
    <group>
      {specs.map((s, i) => (
        <group
          key={i}
          ref={(el) => {
            bodyRefs.current[i] = el;
          }}>
          {/* Sleek bird torso (-Z forward) */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.11, 0.34, 6, 8]} />
            <meshStandardMaterial color={s.color} roughness={0.75} />
          </mesh>
          {/* Head & tiny beak (-Z) */}
          <mesh position={[0, 0.04, -0.25]}>
            <sphereGeometry args={[0.09, 8, 6]} />
            <meshStandardMaterial color={s.color} roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.03, -0.36]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.03, 0.1, 6]} />
            <meshStandardMaterial color="#f59e0b" />
          </mesh>
          {/* Animated flapping left & right wings */}
          <mesh
            ref={(el) => {
              leftWingRefs.current[i] = el;
            }}
            position={[-0.36, 0.04, 0]}
            scale={[1.8, 0.12, 0.72]}>
            <sphereGeometry args={[0.24, 8, 6]} />
            <meshStandardMaterial color={s.color} roughness={0.8} />
          </mesh>
          <mesh
            ref={(el) => {
              rightWingRefs.current[i] = el;
            }}
            position={[0.36, 0.04, 0]}
            scale={[1.8, 0.12, 0.72]}>
            <sphereGeometry args={[0.24, 8, 6]} />
            <meshStandardMaterial color={s.color} roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
