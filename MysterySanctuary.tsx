import {useFrame} from '@react-three/fiber';
import {
  CuboidCollider,
  CylinderCollider,
  RigidBody,
} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {LEVEL_UNLOCKS, MYSTERY_UNLOCK_COST} from '../constants';
import {createSeededRandom} from '../utils';
import type {AtmosphereState} from './FarmWorld';

/** Ancient Mystery Ruins located in the wide-open South-West grassy meadow (unlocks at Lv.20+ for 20,000 Coins). */
export const MYSTERY_SITE_CENTER = {x: -74, z: 38} as const;
export const MYSTERY_GATE_POS = {x: -62.5, z: 38} as const;
export const MYSTERY_OUTER_RADIUS = 12.2;

/** Checks if (x, z) lies inside or near the Mystery Ruins footprint or its East approach path (for tree/flora clearance). */
export function isInMysterySiteClearing(x: number, z: number, pad = 2.6): boolean {
  if (
    Math.hypot(x - MYSTERY_SITE_CENTER.x, z - MYSTERY_SITE_CENTER.z) <
    MYSTERY_OUTER_RADIUS + pad
  ) {
    return true;
  }
  // Clear ancient stone approach walkway from x = -62.5 East to x = -46 at z = 38
  if (x >= -64 && x <= -45 && Math.abs(z - MYSTERY_SITE_CENTER.z) < 4.2) {
    return true;
  }
  return false;
}

/** Checks if Tariq is standing near the Mystery Ruins East archway entrance gate or perimeter. */
export function isNearMysteryGate(x: number, z: number): boolean {
  const distGate = Math.hypot(
    x - (MYSTERY_GATE_POS.x + 1.2),
    z - MYSTERY_GATE_POS.z,
  );
  if (distGate <= 5.6) return true;
  const distCenter = Math.hypot(
    x - MYSTERY_SITE_CENTER.x,
    z - MYSTERY_SITE_CENTER.z,
  );
  return distCenter <= MYSTERY_OUTER_RADIUS + 2.8 && distCenter >= MYSTERY_OUTER_RADIUS - 2.2;
}

/** Checks if a position lies strictly inside the Mystery Ruins interior enclosure (blocked until unlocked). */
export function isInsideMysteryRuins(x: number, z: number): boolean {
  return (
    Math.hypot(x - MYSTERY_SITE_CENTER.x, z - MYSTERY_SITE_CENTER.z) <
    MYSTERY_OUTER_RADIUS - 1.1
  );
}

/**
 * Ancient Starlight Mystery Ruins Sanctuary:
 * - Weathered mossy stone enclosure ring with standing carved monoliths & East archway portal
 * - Sealed by a pulsing mystic cyan-gold energy barrier until Level 20+ AND 20,000 Coins paid
 * - Once opened, Tariq can walk inside to explore the levitating crystal obelisk, glowing rune rings,
 *   four mystic braziers, relic pedestals, and ancient stone benches.
 */
export function MysterySanctuary({
  unlocked,
  playerLevel,
  createSignTex,
  atmosphereRef,
  paused,
}: {
  unlocked: boolean;
  playerLevel: number;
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
  const crystalRef = useRef<THREE.Group>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const barrierMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const centerLightRef = useRef<THREE.PointLight>(null);
  const moteMeshRef = useRef<THREE.InstancedMesh>(null);

  const moteCount = 22;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const moteSeeds = useMemo(() => {
    const rng = createSeededRandom(704219);
    return Array.from({length: moteCount}, () => ({
      radius: 1.8 + rng() * 7.2,
      height: 1.0 + rng() * 4.4,
      speed: 0.35 + rng() * 0.5,
      phase: rng() * Math.PI * 2,
      scale: 0.07 + rng() * 0.06,
    }));
  }, []);

  const signTex = useMemo(() => {
    if (unlocked) {
      return createSignTex(
        'ANCIENT MYSTERY RUINS',
        'EXPLORE THE STARLIGHT SANCTUARY',
        '#0f2942',
        '#38bdf8',
        '#e0f2fe',
        '#fde047',
      );
    }
    if (playerLevel >= LEVEL_UNLOCKS.mysterySite) {
      return createSignTex(
        'MYSTERY RUINS: SEALED',
        `UNLOCK: ${MYSTERY_UNLOCK_COST.toLocaleString()} COINS`,
        '#2e1065',
        '#38bdf8',
        '#e0f2fe',
        '#fde047',
      );
    }
    return createSignTex(
      'MYSTERY RUINS: LOCKED',
      `LV.${LEVEL_UNLOCKS.mysterySite}+ & ${MYSTERY_UNLOCK_COST.toLocaleString()} COINS`,
      '#1e1b4b',
      '#a855f7',
      '#f3e8ff',
      '#fde047',
    );
  }, [unlocked, playerLevel, createSignTex]);

  useEffect(() => {
    return () => signTex.dispose();
  }, [signTex]);

  // 14 curved stone enclosure wall segments forming an organic ancient ring leaving East archway open (angle ~ 0)
  const wallSegments = useMemo(() => {
    const segs: {
      x: number;
      z: number;
      rotY: number;
      h: number;
      hasPillar: boolean;
    }[] = [];
    const total = 14;
    const r = MYSTERY_OUTER_RADIUS - 0.6;
    for (let i = 0; i < total; i++) {
      const ang = (i / total) * Math.PI * 2;
      // Leave wide open East archway gap near angle 0 (i === 0)
      if (i === 0) continue;
      segs.push({
        x: Math.cos(ang) * r,
        z: Math.sin(ang) * r,
        rotY: -ang + Math.PI / 2,
        h: i % 2 === 0 ? 2.8 : 2.25,
        hasPillar: i % 2 === 1,
      });
    }
    return segs;
  }, []);

  useFrame(({clock}, delta) => {
    const ng = atmosphereRef.current.nightGlow;
    const t = clock.getElapsedTime();

    if (centerLightRef.current) {
      const baseGlow = unlocked ? 16 : 8;
      centerLightRef.current.intensity =
        baseGlow + ng * (unlocked ? 26 : 16) + Math.sin(t * 2.2) * 2.2;
    }
    if (barrierMatRef.current) {
      barrierMatRef.current.opacity = 0.42 + Math.sin(t * 3.1) * 0.12;
      barrierMatRef.current.emissiveIntensity = 1.15 + ng * 1.1;
    }
    if (paused) return;

    const dt = Math.min(delta, 0.05);
    if (crystalRef.current) {
      crystalRef.current.rotation.y += dt * (unlocked ? 0.95 : 0.45);
      crystalRef.current.position.y =
        4.35 + Math.sin(t * 1.9) * (unlocked ? 0.36 : 0.2);
    }
    if (innerRingRef.current) {
      innerRingRef.current.rotation.z -= dt * (unlocked ? 0.55 : 0.25);
    }

    if (moteMeshRef.current) {
      for (let i = 0; i < moteCount; i++) {
        const m = moteSeeds[i];
        const a = t * m.speed + m.phase;
        dummy.position.set(
          Math.cos(a) * m.radius,
          m.height + Math.sin(t * 1.7 + m.phase) * 0.45,
          Math.sin(a) * m.radius,
        );
        dummy.scale.setScalar(m.scale * (unlocked ? 1.2 : 0.9));
        dummy.updateMatrix();
        moteMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      moteMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Weathered Cobblestone Approach Path Leading Straight East Into the Meadow */}
      <mesh
        position={[MYSTERY_SITE_CENTER.x + 19.5, 0.028, MYSTERY_SITE_CENTER.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[17, 4.4]} />
        <meshStandardMaterial color="#8c8a80" roughness={0.93} />
      </mesh>
      {/* Ancient Stepping Stones Along the Approach */}
      {[-59, -56, -53, -50, -47.5].map((sx, idx) => (
        <mesh
          key={idx}
          position={[sx, 0.04, MYSTERY_SITE_CENTER.z + (idx % 2 === 0 ? 0.35 : -0.35)]}
          rotation={[-Math.PI / 2, 0, idx * 0.5]}>
          <circleGeometry args={[0.85, 7]} />
          <meshStandardMaterial color="#a8a59b" roughness={0.9} />
        </mesh>
      ))}

      <group position={[MYSTERY_SITE_CENTER.x, 0, MYSTERY_SITE_CENTER.z]}>
        {/* Circular Stepped Ancient Slate-Stone Plaza Floor */}
        <mesh position={[0, 0.06, 0]} receiveShadow>
          <cylinderGeometry args={[MYSTERY_OUTER_RADIUS, MYSTERY_OUTER_RADIUS + 0.55, 0.12, 28]} />
          <meshStandardMaterial color="#5c6268" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[MYSTERY_OUTER_RADIUS - 0.8, 28]} />
          <meshStandardMaterial color="#6e747a" roughness={0.9} />
        </mesh>

        {/* Glowing Concentric Starlight Rune Rings Inlaid Into the Courtyard Floor */}
        <mesh position={[0, 0.145, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[5.4, 5.72, 32]} />
          <meshBasicMaterial
            color={unlocked ? '#38bdf8' : '#a855f7'}
            transparent
            opacity={0.72}
          />
        </mesh>
        <mesh
          ref={innerRingRef}
          position={[0, 0.15, 0]}
          rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[3.1, 3.45, 8]} />
          <meshBasicMaterial
            color={unlocked ? '#fde047' : '#38bdf8'}
            transparent
            opacity={0.78}
          />
        </mesh>

        {/* === SOLID ANCIENT RUIN PERIMETER WALLS, MONOLITH PILLARS & EAST ARCHWAY === */}
        <RigidBody type="fixed" colliders={false} name="mystery-sanctuary-walls">
          {/* 13 Surrounding Ancient Stone Wall Segments */}
          {wallSegments.map((seg, idx) => (
            <group key={idx} position={[seg.x, 0, seg.z]} rotation={[0, seg.rotY, 0]}>
              <CuboidCollider args={[2.55, 2.5, 0.55]} position={[0, 2.5, 0]} />
              <mesh position={[0, seg.h * 0.5, 0]} castShadow receiveShadow>
                <boxGeometry args={[4.95, seg.h, 0.88]} />
                <meshStandardMaterial color="#646a70" roughness={0.92} />
              </mesh>
              {/* Mossy weathered capstone ledge */}
              <mesh position={[0, seg.h + 0.12, 0]} receiveShadow>
                <boxGeometry args={[5.15, 0.24, 1.04]} />
                <meshStandardMaterial color="#4b7038" roughness={0.94} />
              </mesh>
              {seg.hasPillar && (
                <group position={[0, 0, 0]}>
                  <mesh position={[0, 2.4, 0]} castShadow>
                    <boxGeometry args={[0.92, 4.8, 0.92]} />
                    <meshStandardMaterial color="#757c82" roughness={0.9} />
                  </mesh>
                  {/* Subtle glowing cyan rune band on tall monoliths */}
                  <mesh position={[0, 3.6, 0]}>
                    <boxGeometry args={[0.96, 0.22, 0.96]} />
                    <meshStandardMaterial
                      color="#38bdf8"
                      emissive="#0284c7"
                      emissiveIntensity={unlocked ? 1.8 : 0.9}
                    />
                  </mesh>
                </group>
              )}
            </group>
          ))}

          {/* Grand East Entrance Archway Pillars (+X) */}
          <CuboidCollider args={[0.7, 2.8, 0.7]} position={[11.4, 2.8, -2.8]} />
          <CuboidCollider args={[0.7, 2.8, 0.7]} position={[11.4, 2.8, 2.8]} />
          {/* Solid Sealed Energy Gate Collider while Locked */}
          {!unlocked && (
            <CuboidCollider args={[0.75, 2.8, 2.9]} position={[11.4, 2.6, 0]} />
          )}

          {/* Central Pedestal Solid Base */}
          <CylinderCollider args={[1.1, 2.15]} position={[0, 1.1, 0]} />
        </RigidBody>

        {/* Visual Grand East Stone Archway Portal & Signboard */}
        <group position={[11.4, 0, 0]}>
          {[-2.8, 2.8].map((pz, idx) => (
            <group key={idx} position={[0, 0, pz]}>
              <mesh position={[0, 2.5, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.15, 5.0, 1.15]} />
                <meshStandardMaterial color="#787f86" roughness={0.88} />
              </mesh>
              <mesh position={[0, 5.18, 0]} castShadow>
                <boxGeometry args={[1.38, 0.36, 1.38]} />
                <meshStandardMaterial color="#575d63" roughness={0.9} />
              </mesh>
              {/* Glowing capstone crystal orb */}
              <mesh position={[0, 5.62, 0]}>
                <dodecahedronGeometry args={[0.32, 0]} />
                <meshStandardMaterial
                  color={unlocked ? '#38bdf8' : '#c084fc'}
                  emissive={unlocked ? '#0ea5e9' : '#9333ea'}
                  emissiveIntensity={1.8}
                />
              </mesh>
            </group>
          ))}
          {/* Carved Archway Stone Lintel */}
          <mesh position={[0, 4.85, 0]} castShadow>
            <boxGeometry args={[1.25, 0.72, 7.0]} />
            <meshStandardMaterial color="#676e75" roughness={0.9} />
          </mesh>

          {/* Lock Signboard, Shimmering Energy Seal Barrier & Ring — completely removed once Mystery Ruins are unlocked! */}
          {!unlocked && (
            <group>
              <mesh position={[0.64, 5.75, 0]} castShadow>
                <boxGeometry args={[0.16, 1.42, 4.9]} />
                <meshStandardMaterial color="#1e1b4b" />
              </mesh>
              <mesh position={[0.74, 5.75, 0]} rotation={[0, Math.PI / 2, 0]}>
                <planeGeometry args={[4.74, 1.28]} />
                <meshBasicMaterial map={signTex} />
              </mesh>
              <mesh position={[0.54, 5.75, 0]} rotation={[0, -Math.PI / 2, 0]}>
                <planeGeometry args={[4.74, 1.28]} />
                <meshBasicMaterial map={signTex} />
              </mesh>
              <mesh position={[0, 2.25, 0]}>
                <boxGeometry args={[0.16, 4.3, 4.5]} />
                <meshStandardMaterial
                  ref={barrierMatRef}
                  color="#c084fc"
                  emissive="#7e22ce"
                  emissiveIntensity={1.4}
                  transparent
                  opacity={0.46}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[1.8, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1.2, 1.6, 24]} />
                <meshBasicMaterial
                  color={playerLevel >= LEVEL_UNLOCKS.mysterySite ? '#38bdf8' : '#a855f7'}
                  transparent
                  opacity={0.88}
                />
              </mesh>
            </group>
          )}
        </group>

        {/* === CENTRAL ANCIENT STARLIGHT OBELISK & LEVITATING MYSTIC CRYSTAL === */}
        <group position={[0, 0.12, 0]}>
          {/* Stepped octagonal stone altar pedestal */}
          <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[2.1, 2.45, 0.56, 8]} />
            <meshStandardMaterial color="#585f66" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.35, 1.65, 0.5, 8]} />
            <meshStandardMaterial color="#6e757d" roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.68, 0]} castShadow>
            <cylinderGeometry args={[0.68, 0.96, 1.35, 8]} />
            <meshStandardMaterial color="#7d858c" roughness={0.86} />
          </mesh>
          {/* Floating Rotating Luminous Starlight Crystal */}
          <group ref={crystalRef} position={[0, 4.35, 0]}>
            <mesh scale={[0.75, 1.55, 0.75]} castShadow>
              <octahedronGeometry args={[0.92, 0]} />
              <meshStandardMaterial
                color={unlocked ? '#7dd3fc' : '#d8b4fe'}
                emissive={unlocked ? '#0ea5e9' : '#9333ea'}
                emissiveIntensity={unlocked ? 2.2 : 1.3}
                roughness={0.18}
                metalness={0.35}
              />
            </mesh>
            {/* Orbiting golden astrolabe ring */}
            <mesh rotation={[0.55, 0, 0.35]}>
              <torusGeometry args={[1.42, 0.06, 8, 24]} />
              <meshStandardMaterial
                color="#facc15"
                emissive="#f59e0b"
                emissiveIntensity={unlocked ? 1.2 : 0.5}
                metalness={0.7}
                roughness={0.28}
              />
            </mesh>
          </group>
        </group>

        {/* Four Corner Glowing Mystic Brazier Pillars inside the Sanctuary */}
        {[
          [-5.2, -5.2],
          [5.2, -5.2],
          [-5.2, 5.2],
          [5.2, 5.2],
        ].map(([bx, bz], idx) => (
          <group key={idx} position={[bx, 0.12, bz]}>
            <mesh position={[0, 0.9, 0]} castShadow>
              <cylinderGeometry args={[0.38, 0.52, 1.8, 8]} />
              <meshStandardMaterial color="#6c7278" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.9, 0]}>
              <cylinderGeometry args={[0.56, 0.36, 0.28, 8]} />
              <meshStandardMaterial color="#44403c" roughness={0.85} />
            </mesh>
            <mesh position={[0, 2.22, 0]}>
              <octahedronGeometry args={[0.34, 0]} />
              <meshStandardMaterial
                color={unlocked ? '#fde047' : '#38bdf8'}
                emissive={unlocked ? '#f59e0b' : '#0284c7'}
                emissiveIntensity={1.9}
              />
            </mesh>
          </group>
        ))}

        {/* Ancient Ornate Golden Relic Chest resting behind the Obelisk (West interior) */}
        <group position={[-6.8, 0.12, 0]} rotation={[0, Math.PI / 2, 0]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[1.65, 0.78, 1.05]} />
            <meshStandardMaterial color="#5c3518" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.88, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.52, 0.52, 1.65, 10, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#6e401e" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.56, 0.54]}>
            <boxGeometry args={[0.34, 0.28, 0.08]} />
            <meshStandardMaterial
              color="#facc15"
              emissive="#eab308"
              emissiveIntensity={0.6}
              metalness={0.75}
              roughness={0.25}
            />
          </mesh>
        </group>

        {/* Orbiting Ethereal Starlight Motes */}
        <instancedMesh
          ref={moteMeshRef}
          args={[undefined, undefined, moteCount]}
          frustumCulled={false}>
          <octahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color={unlocked ? '#7dd3fc' : '#d8b4fe'} />
        </instancedMesh>

        {/* Soft Ethereal Center PointLight */}
        <pointLight
          ref={centerLightRef}
          position={[0, 4.8, 0]}
          color={unlocked ? '#38bdf8' : '#c084fc'}
          intensity={10}
          distance={30}
          decay={2}
        />
      </group>
    </group>
  );
}
