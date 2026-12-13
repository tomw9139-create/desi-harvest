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
import type {AtmosphereState} from './FarmWorld';

/**
 * Separate Forest Camping Zone located in the deep North-Central / North-West forest,
 * completely away from both the East Royal Garden and the West Desi Bazaar.
 */
export const CAMP_CENTER = {x: -36, z: -84} as const;
/** Strict tree-free clearing radius so zero trees can ever overlap tents or campfire. */
export const CAMP_CLEARING_RADIUS = 19.5;

/** Checks if a world (x, z) point lies inside the Forest Camping clearing or its approach trail. */
export function isInCampClearingOrTrail(x: number, z: number): boolean {
  if (Math.hypot(x - CAMP_CENTER.x, z - CAMP_CENTER.z) < CAMP_CLEARING_RADIUS) {
    return true;
  }
  // Clear dirt trail connecting from North animal pens (-26, -34) up to the camp clearing (-36, -66)
  if (z >= -68 && z <= -32) {
    const t = (z - -32) / (-68 - -32);
    const trailX = -26 + (-36 - -26) * t;
    if (Math.abs(x - trailX) < 4.5) return true;
  }
  return false;
}

/** Obstacle zones for roaming animals & NPCs around the tents and central campfire. */
export const CAMP_OBSTACLE_ZONES: readonly {
  x: number;
  z: number;
  radius: number;
}[] = [
  {x: CAMP_CENTER.x, z: CAMP_CENTER.z, radius: 3.4}, // Campfire + log benches
  {x: CAMP_CENTER.x - 7.8, z: CAMP_CENTER.z - 5.2, radius: 3.0}, // Tent 1
  {x: CAMP_CENTER.x + 7.8, z: CAMP_CENTER.z - 5.2, radius: 3.0}, // Tent 2
  {x: CAMP_CENTER.x - 8.2, z: CAMP_CENTER.z + 5.6, radius: 3.0}, // Tent 3
  {x: CAMP_CENTER.x + 8.2, z: CAMP_CENTER.z + 5.6, radius: 3.0}, // Tent 4
];

/** Compact Seated Camper NPC sitting comfortably on a log bench facing -Z. */
export function SeatedNpcFigure({
  skinColor = '#d69e72',
  kurtaColor = '#0f766e',
  pantsColor = '#334155',
  capColor = '#fef3c7',
  scarfColor = '#f59e0b',
  phase = 0,
  scale = 0.96,
}: {
  skinColor?: string;
  kurtaColor?: string;
  pantsColor?: string;
  capColor?: string;
  scarfColor?: string;
  phase?: number;
  scale?: number;
}) {
  const headRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime() + phase;
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.9) * 0.18;
      headRef.current.rotation.x = Math.sin(t * 1.4) * 0.05;
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.x = 0.05 + Math.sin(t * 1.8) * 0.025;
    }
  });

  return (
    <group scale={[scale, scale, scale]}>
      {/* Seated thighs extending forward (-Z) & shins resting down toward ground */}
      {[-0.13, 0.13].map((lx, idx) => (
        <group key={idx} position={[lx, 0.08, 0]}>
          <mesh position={[0, 0, -0.18]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.095, 0.24, 6, 8]} />
            <meshStandardMaterial color={pantsColor} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.22, -0.34]}>
            <capsuleGeometry args={[0.08, 0.28, 6, 8]} />
            <meshStandardMaterial color={pantsColor} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.4, -0.38]} scale={[1, 0.65, 1.4]}>
            <sphereGeometry args={[0.09, 8, 6]} />
            <meshStandardMaterial color="#451a03" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Upper torso, arms & sculpted head */}
      <group ref={torsoRef} position={[0, 0.14, 0.02]}>
        <mesh position={[0, 0.28, 0]} scale={[1.04, 1, 0.88]} castShadow>
          <capsuleGeometry args={[0.2, 0.32, 8, 12]} />
          <meshStandardMaterial color={kurtaColor} roughness={0.84} />
        </mesh>
        <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.2, 0.036, 6, 12]} />
          <meshStandardMaterial color={scarfColor} roughness={0.82} />
        </mesh>
        {/* Relaxed arms resting forward toward lap / warmth */}
        <mesh position={[-0.24, 0.26, -0.14]} rotation={[1.05, 0, 0.14]}>
          <capsuleGeometry args={[0.065, 0.28, 6, 8]} />
          <meshStandardMaterial color={kurtaColor} roughness={0.84} />
        </mesh>
        <mesh position={[0.24, 0.26, -0.14]} rotation={[1.05, 0, -0.14]}>
          <capsuleGeometry args={[0.065, 0.28, 6, 8]} />
          <meshStandardMaterial color={kurtaColor} roughness={0.84} />
        </mesh>
        {/* Head */}
        <group ref={headRef} position={[0, 0.68, 0]}>
          <mesh scale={[0.95, 1.04, 0.96]} castShadow>
            <sphereGeometry args={[0.19, 12, 10]} />
            <meshStandardMaterial color={skinColor} roughness={0.78} />
          </mesh>
          <mesh position={[-0.065, 0.025, -0.17]}>
            <sphereGeometry args={[0.02, 6, 6]} />
            <meshStandardMaterial color="#1c1917" />
          </mesh>
          <mesh position={[0.065, 0.025, -0.17]}>
            <sphereGeometry args={[0.02, 6, 6]} />
            <meshStandardMaterial color="#1c1917" />
          </mesh>
          <mesh position={[0, 0.125, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.17, 0.058, 8, 14]} />
            <meshStandardMaterial color={capColor} roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.17, 0]} scale={[1, 0.56, 1]}>
            <sphereGeometry args={[0.175, 10, 8]} />
            <meshStandardMaterial color={capColor} roughness={0.88} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Detailed 3D Canvas Camping Tent (A-frame or Dome style) with open flap, sleeping roll & solid collider. */
function CampingTent({
  position,
  rotY,
  primaryColor,
  trimColor,
  style,
}: {
  position: [number, number, number];
  rotY: number;
  primaryColor: string;
  trimColor: string;
  style: 'aframe' | 'dome';
}) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <RigidBody type="fixed" colliders={false} name={`camp-tent-${style}`}>
        <CuboidCollider args={[1.65, 1.25, 1.9]} position={[0, 1.25, 0]} />

        {/* Groundsheet mat */}
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[3.4, 0.06, 3.9]} />
          <meshStandardMaterial color="#3f3f46" roughness={0.92} />
        </mesh>

        {style === 'aframe' ? (
          <group>
            {/* Classic Pitched A-Frame Canvas Tent */}
            <mesh
              position={[0, 1.2, 0]}
              rotation={[Math.PI / 2, Math.PI / 6, 0]}
              scale={[1.22, 1, 1.05]}
              castShadow
              receiveShadow>
              <cylinderGeometry args={[1.62, 1.62, 3.6, 3]} />
              <meshStandardMaterial color={primaryColor} roughness={0.88} />
            </mesh>
            {/* Dark interior opening triangle on front (+Z) */}
            <mesh position={[0, 0.85, 1.82]}>
              <coneGeometry args={[0.92, 1.65, 3]} />
              <meshStandardMaterial color="#1c1917" roughness={0.95} />
            </mesh>
            {/* Rolled-back trim flaps */}
            <mesh position={[-0.74, 0.92, 1.84]} rotation={[0, 0, -0.35]}>
              <capsuleGeometry args={[0.14, 1.35, 6, 8]} />
              <meshStandardMaterial color={trimColor} roughness={0.86} />
            </mesh>
            <mesh position={[0.74, 0.92, 1.84]} rotation={[0, 0, 0.35]}>
              <capsuleGeometry args={[0.14, 1.35, 6, 8]} />
              <meshStandardMaterial color={trimColor} roughness={0.86} />
            </mesh>
            {/* Timber ridge pole */}
            <mesh position={[0, 2.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.055, 0.055, 3.95, 8]} />
              <meshStandardMaterial color="#784824" roughness={0.9} />
            </mesh>
          </group>
        ) : (
          <group>
            {/* Rounded Expedition Dome Tent */}
            <mesh
              position={[0, 0.05, 0]}
              scale={[1.1, 1.05, 1.25]}
              castShadow
              receiveShadow>
              <sphereGeometry
                args={[1.75, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52]}
              />
              <meshStandardMaterial color={primaryColor} roughness={0.84} />
            </mesh>
            {/* Contrasting rainfly cap */}
            <mesh
              position={[0, 0.14, 0]}
              scale={[1.14, 1.05, 1.28]}>
              <sphereGeometry
                args={[1.72, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.28]}
              />
              <meshStandardMaterial color={trimColor} roughness={0.82} />
            </mesh>
            {/* Arched dark entrance vestibule (+Z) */}
            <mesh position={[0, 0.72, 1.82]} scale={[0.95, 1.05, 0.55]}>
              <sphereGeometry args={[0.82, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
              <meshStandardMaterial color="#1c1917" roughness={0.95} />
            </mesh>
          </group>
        )}

        {/* Cozy rolled sleeping pad & backpack beside entrance */}
        <mesh position={[-1.15, 0.22, 1.65]} rotation={[0, 0.3, Math.PI / 2]}>
          <cylinderGeometry args={[0.18, 0.18, 0.85, 10]} />
          <meshStandardMaterial color="#dc2626" roughness={0.88} />
        </mesh>
        <mesh position={[1.25, 0.32, 1.55]} scale={[0.85, 1.1, 0.7]}>
          <sphereGeometry args={[0.32, 10, 8]} />
          <meshStandardMaterial color="#854d27" roughness={0.9} />
        </mesh>
      </RigidBody>
    </group>
  );
}

/** Animated Glowing Campfire with Stone Ring, Crossed Logs, Flickering Flames, Rising Embers & Warm Light. */
function GlowingCampfire({
  position,
  atmosphereRef,
  paused,
}: {
  position: [number, number, number];
  atmosphereRef: MutableRefObject<AtmosphereState>;
  paused: boolean;
}) {
  const outerFlameRef = useRef<THREE.Mesh>(null);
  const innerFlameRef = useRef<THREE.Mesh>(null);
  const sideFlameRef = useRef<THREE.Mesh>(null);
  const fireLightRef = useRef<THREE.PointLight>(null);
  const emberMeshRef = useRef<THREE.InstancedMesh>(null);

  const emberCount = 24;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const emberSeeds = useMemo(() => {
    const rng = createSeededRandom(735711);
    return Array.from({length: emberCount}, () => ({
      ox: (rng() - 0.5) * 0.9,
      oz: (rng() - 0.5) * 0.9,
      speed: 0.45 + rng() * 0.55,
      phase: rng() * Math.PI * 2,
      maxH: 2.2 + rng() * 2.4,
    }));
  }, []);

  useFrame(({clock}) => {
    if (paused) return;
    const t = clock.getElapsedTime();
    const ng = atmosphereRef.current.nightGlow;
    const flicker =
      Math.sin(t * 11.5) * 0.12 + Math.sin(t * 19.3) * 0.06;

    if (outerFlameRef.current) {
      outerFlameRef.current.scale.set(
        1 + flicker * 0.45,
        1 + flicker * 1.15,
        1 - flicker * 0.4,
      );
      outerFlameRef.current.rotation.y = t * 1.2;
    }
    if (innerFlameRef.current) {
      innerFlameRef.current.scale.set(
        1 - flicker * 0.4,
        1 + Math.cos(t * 14.2) * 0.18,
        1 + flicker * 0.4,
      );
    }
    if (sideFlameRef.current) {
      sideFlameRef.current.scale.set(
        0.95 + flicker * 0.4,
        0.95 - flicker * 0.9,
        0.95 + flicker * 0.4,
      );
    }
    if (fireLightRef.current) {
      // Cozy warm light by day, rich radiant campfire glow illuminating the whole clearing at night!
      const baseIntensity = THREE.MathUtils.lerp(12, 34, ng);
      fireLightRef.current.intensity = baseIntensity + flicker * 10;
    }

    if (emberMeshRef.current) {
      for (let i = 0; i < emberCount; i++) {
        const e = emberSeeds[i];
        const cycle = (t * e.speed + e.phase) % 1;
        const swirl = t * 1.8 + e.phase;
        dummy.position.set(
          e.ox * (0.4 + cycle * 0.9) + Math.cos(swirl) * 0.25 * cycle,
          0.45 + cycle * e.maxH,
          e.oz * (0.4 + cycle * 0.9) + Math.sin(swirl) * 0.25 * cycle,
        );
        const sc = Math.sin(cycle * Math.PI) * 0.065;
        dummy.scale.setScalar(Math.max(0.008, sc));
        dummy.updateMatrix();
        emberMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      emberMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={position}>
      <RigidBody type="fixed" colliders={false} name="camp-fire-pit">
        <CylinderCollider args={[0.9, 1.45]} position={[0, 0.9, 0]} />

        {/* Circular stone fire-pit ring */}
        {Array.from({length: 12}, (_, i) => {
          const ang = (i / 12) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * 1.15, 0.2, Math.sin(ang) * 1.15]}
              scale={[1.15, 0.72, 0.95]}
              receiveShadow>
              <dodecahedronGeometry args={[0.3, 1]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? '#78716c' : '#64748b'}
                roughness={0.92}
              />
            </mesh>
          );
        })}

        {/* Glowing charcoal & ember bed */}
        <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.0, 14]} />
          <meshStandardMaterial
            color="#451a03"
            emissive="#ea580c"
            emissiveIntensity={1.6}
            roughness={0.9}
          />
        </mesh>

        {/* Crossed firewood logs */}
        {[0, 0.95, 1.9, 2.75].map((rot, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(rot) * 0.16, 0.26, Math.sin(rot) * 0.16]}
            rotation={[0.28, rot, Math.PI / 2 - 0.22]}>
            <cylinderGeometry args={[0.1, 0.12, 1.55, 8]} />
            <meshStandardMaterial color="#4a2c16" roughness={0.95} />
          </mesh>
        ))}

        {/* Camp tripod & hanging tea kettle */}
        {[0, 1, 2].map((ti) => {
          const ang = (ti / 3) * Math.PI * 2 + 0.5;
          return (
            <mesh
              key={ti}
              position={[Math.cos(ang) * 0.65, 1.05, Math.sin(ang) * 0.65]}
              rotation={[Math.sin(ang) * 0.3, 0, -Math.cos(ang) * 0.3]}>
              <cylinderGeometry args={[0.04, 0.05, 2.25, 6]} />
              <meshStandardMaterial color="#59351c" roughness={0.9} />
            </mesh>
          );
        })}
        <mesh position={[0, 1.48, 0]}>
          <sphereGeometry args={[0.22, 10, 8]} />
          <meshStandardMaterial color="#3f3f46" metalness={0.6} roughness={0.4} />
        </mesh>
      </RigidBody>

      {/* Multi-layered Animated Flickering Flames */}
      <mesh ref={outerFlameRef} position={[0, 0.72, 0]}>
        <coneGeometry args={[0.56, 1.28, 8]} />
        <meshStandardMaterial
          color="#fb923c"
          emissive="#f97316"
          emissiveIntensity={2.6}
          transparent
          opacity={0.9}
        />
      </mesh>
      <mesh ref={innerFlameRef} position={[0, 0.62, 0]}>
        <coneGeometry args={[0.32, 0.92, 8]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#facc15"
          emissiveIntensity={3.2}
        />
      </mesh>
      <mesh ref={sideFlameRef} position={[0.24, 0.56, 0.14]} rotation={[0.12, 0, -0.18]}>
        <coneGeometry args={[0.28, 0.78, 7]} />
        <meshStandardMaterial
          color="#fb923c"
          emissive="#ea580c"
          emissiveIntensity={2.4}
          transparent
          opacity={0.85}
        />
      </mesh>

      {/* Rising Glowing Ember Sparks */}
      <instancedMesh
        ref={emberMeshRef}
        args={[undefined, undefined, emberCount]}
        frustumCulled={false}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color="#fde047" />
      </instancedMesh>

      {/* Warm Flickering Campfire PointLight */}
      <pointLight
        ref={fireLightRef}
        position={[0, 1.8, 0]}
        color="#ff9e44"
        intensity={14}
        distance={28}
        decay={2}
      />
    </group>
  );
}

/**
 * Scenic Forest Camping Zone with 4 camping tents, glowing central campfire,
 * log seating, camping NPCs, firewood stacks & trail signpost — strictly free of overlapping trees.
 */
export function ForestCampingZone({
  createSignTex,
  atmosphereRef,
  paused,
}: {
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
  const signTex = useMemo(
    () =>
      createSignTex(
        'FOREST CAMPGROUND',
        'CAMPFIRE, TENTS & WOODLAND TRAILS',
        '#14532d',
        '#fbbf24',
        '#fef3c7',
        '#86efac',
      ),
    [createSignTex],
  );

  useEffect(() => {
    return () => signTex.dispose();
  }, [signTex]);

  return (
    <group>
      {/* Clear curving dirt trail connecting North farm pasture up to the Forest Clearing */}
      <mesh
        position={[-31, 0.024, -50]}
        rotation={[-Math.PI / 2, 0, 0.27]}
        receiveShadow>
        <planeGeometry args={[4.2, 38]} />
        <meshStandardMaterial color="#b89868" roughness={0.94} />
      </mesh>

      <group position={[CAMP_CENTER.x, 0, CAMP_CENTER.z]}>
        {/* Natural forest clearing earth & pine-needle circular floor pad */}
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[14.8, 28]} />
          <meshStandardMaterial color="#9e825a" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[6.4, 24]} />
          <meshStandardMaterial color="#876d49" roughness={0.95} />
        </mesh>

        {/* Wooden Forest Campground Signpost at South entrance to clearing */}
        <group position={[3.6, 0, 13.8]} rotation={[0, -0.25, 0]}>
          <mesh position={[0, 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 1.8, 8]} />
            <meshStandardMaterial color="#59351c" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.72, 0]} castShadow>
            <boxGeometry args={[3.2, 1.08, 0.14]} />
            <meshStandardMaterial color="#3b2412" />
          </mesh>
          <mesh position={[0, 1.72, 0.08]}>
            <planeGeometry args={[3.05, 0.96]} />
            <meshBasicMaterial map={signTex} />
          </mesh>
          <mesh position={[0, 1.72, -0.08]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[3.05, 0.96]} />
            <meshBasicMaterial map={signTex} />
          </mesh>
        </group>

        {/* === CENTRAL GLOWING CAMPFIRE === */}
        <GlowingCampfire
          position={[0, 0, 0]}
          atmosphereRef={atmosphereRef}
          paused={paused}
        />

        {/* === 4 CAMPING TENTS IN A NATURAL CLEARING AROUND THE FIRE === */}
        <CampingTent
          position={[-7.8, 0, -5.2]}
          rotY={0.95}
          primaryColor="#3f6212"
          trimColor="#fde047"
          style="aframe"
        />
        <CampingTent
          position={[7.8, 0, -5.2]}
          rotY={-0.95}
          primaryColor="#c2410c"
          trimColor="#fef3c7"
          style="dome"
        />
        <CampingTent
          position={[-8.2, 0, 5.6]}
          rotY={2.15}
          primaryColor="#ca8a04"
          trimColor="#7c2d12"
          style="aframe"
        />
        <CampingTent
          position={[8.2, 0, 5.6]}
          rotY={-2.15}
          primaryColor="#0f766e"
          trimColor="#e0f2fe"
          style="dome"
        />

        {/* === RUSTIC LOG BENCHES & SEATED CAMPING NPCs AROUND THE FIRE === */}
        {[
          {
            pos: [-2.8, 0, -2.5] as [number, number, number],
            rotY: -2.35,
            campers: [
              {ox: -0.65, kurta: '#b91c1c', cap: '#fef3c7', scarf: '#fbbf24', phase: 0.4},
              {ox: 0.65, kurta: '#1d4ed8', cap: '#fde68a', scarf: '#38bdf8', phase: 1.8},
            ],
          },
          {
            pos: [3.1, 0, -2.2] as [number, number, number],
            rotY: 2.25,
            campers: [
              {ox: 0, kurta: '#15803d', cap: '#ffffff', scarf: '#f59e0b', phase: 3.1},
            ],
          },
          {
            pos: [0.0, 0, 3.6] as [number, number, number],
            rotY: 0.0,
            campers: [
              {ox: -0.6, kurta: '#9333ea', cap: '#fde68a', scarf: '#f472b6', phase: 4.5},
              {ox: 0.65, kurta: '#c2410c', cap: '#fef3c7', scarf: '#fde047', phase: 5.7},
            ],
          },
        ].map((bench, bIdx) => (
          <group key={bIdx} position={bench.pos} rotation={[0, bench.rotY, 0]}>
            <RigidBody type="fixed" colliders={false} name={`camp-log-bench-${bIdx}`}>
              <CuboidCollider args={[1.45, 0.4, 0.35]} position={[0, 0.35, 0]} />
              <mesh position={[0, 0.3, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
                <cylinderGeometry args={[0.26, 0.28, 2.9, 10]} />
                <meshStandardMaterial color="#6b4423" roughness={0.94} />
              </mesh>
            </RigidBody>
            {bench.campers.map((c, cIdx) => (
              <group key={cIdx} position={[c.ox, 0.48, 0.02]}>
                <SeatedNpcFigure
                  kurtaColor={c.kurta}
                  capColor={c.cap}
                  scarfColor={c.scarf}
                  phase={c.phase}
                />
              </group>
            ))}
          </group>
        ))}

        {/* Stacked Firewood Pile & Wooden Supply Crate */}
        <group position={[0, 0, -5.6]}>
          {[-0.45, 0, 0.45].map((lx, idx) => (
            <mesh key={idx} position={[lx, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.14, 0.15, 1.3, 8]} />
              <meshStandardMaterial color="#5c3a1e" roughness={0.95} />
            </mesh>
          ))}
          {[-0.22, 0.22].map((lx, idx) => (
            <mesh key={idx} position={[lx, 0.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 1.3, 8]} />
              <meshStandardMaterial color="#6e4423" roughness={0.95} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
