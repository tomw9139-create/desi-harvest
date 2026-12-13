import {useFrame} from '@react-three/fiber';
import type {MutableRefObject} from 'react';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {getFurMaps} from '../utils/proceduralTextures';
import type {
  CropPlotData,
  FieldId,
  FieldProgressState,
  GuardCatState,
  GuardCatStates,
} from '../types';
import {gameAudio} from '../utils/helper';
import {getGroundElevation, getRiverEastEdge, getRiverWestEdge} from './FarmWorld';
import {SmoothCatModel} from './SmoothModels';

export interface GuardCatSpec {
  id: 0 | 1;
  name: string;
  shortTag: string;
  homeX: number;
  homeZ: number;
  coatColor: string;
  stripeColor: string;
  collarColor: string;
  followOffsetX: number;
  followOffsetZ: number;
  patrolPoints: readonly [number, number][];
}

/** Two distinct Forest Guard Cats spawning EXCLUSIVELY at Level 3+ in the northern forest. */
export const GUARD_CAT_SPECS: readonly GuardCatSpec[] = [
  {
    id: 0,
    name: 'Ginger Cat (Sheru)',
    shortTag: 'C1',
    homeX: -31,
    homeZ: -56,
    coatColor: '#ea8a2e',
    stripeColor: '#b45309',
    collarColor: '#dc2626',
    followOffsetX: -1.5,
    followOffsetZ: 1.8,
    patrolPoints: [
      [-18.0, 10.2],
      [-10.5, 10.2],
      [-7.2, 18.2],
      [-17.2, 18.2],
    ],
  },
  {
    id: 1,
    name: 'Tuxedo Cat (Mitu)',
    shortTag: 'C2',
    homeX: -54,
    homeZ: -62,
    coatColor: '#52525b',
    stripeColor: '#18181b',
    collarColor: '#0284c7',
    followOffsetX: 1.5,
    followOffsetZ: 1.8,
    patrolPoints: [
      [-2.5, 10.0],
      [5.4, 10.0],
      [5.4, 21.5],
      [-2.5, 21.5],
    ],
  },
];

export interface LiveCatEntry {
  id: 0 | 1;
  name: string;
  shortTag: string;
  x: number;
  z: number;
  state: GuardCatState;
  targetRatId: number | null;
}

/** Pre-allocated live registry for the 2 Farm Guard Cats (active exclusively from Level 3+). */
export const CAT_LIVE_LIST: LiveCatEntry[] = GUARD_CAT_SPECS.map((c) => ({
  id: c.id,
  name: c.name,
  shortTag: c.shortTag,
  x: c.homeX,
  z: c.homeZ,
  state: 'wild',
  targetRatId: null,
}));

/** Finds the nearest catchable wild Forest Cat within reach of Tariq (strictly disabled on Levels 1-2!). */
export function findNearestWildCat(
  x: number,
  z: number,
  catStates: readonly GuardCatState[],
  playerLevel: number,
  maxRange = 5.8,
): LiveCatEntry | null {
  if (playerLevel < 3) return null;
  let best: LiveCatEntry | null = null;
  let bestDist = maxRange;
  for (let i = 0; i < CAT_LIVE_LIST.length; i++) {
    if (catStates[i] !== 'wild') continue;
    const c = CAT_LIVE_LIST[i];
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

/** Checks if Tariq is standing in or immediately beside the crop fields to release following Guard Cats. */
export function isNearCropFieldsForCat(x: number, z: number): boolean {
  const nearMainFields = x >= -22.5 && x <= 10.5 && z >= 3.5 && z <= 27.5;
  const nearField3 = x >= 42 && x <= 59 && z >= -15 && z <= 20;
  return nearMainFields || nearField3;
}

/** Live zero-allocation crop rat registry read by Game.tsx & the Farm Guard Cat. */
export interface LiveRatEntry {
  id: number;
  x: number;
  z: number;
  state: 'seeking' | 'nibbling' | 'fleeing' | 'cooldown';
  targetPlotId: number | null;
  scareNow: (byCat?: boolean) => boolean;
}

export const RAT_LIVE_LIST: LiveRatEntry[] = [];

/** Cute Smooth 3D Wild Rabbit authored facing -Z with paws at Y = 0. */
function SmoothRabbitModel({
  coatColor,
  earInner = '#e6a0b8',
}: {
  coatColor: string;
  earInner?: string;
}) {
  const fur = useMemo(() => getFurMaps(), []);
  return (
    <group>
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.28, 12]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.16} depthWrite={false} />
      </mesh>
      {/* Plump textured bunny body */}
      <mesh position={[0, 0.24, 0.04]} scale={[0.92, 0.88, 1.24]} castShadow receiveShadow>
        <sphereGeometry args={[0.22, 12, 10]} />
        <meshStandardMaterial color={coatColor} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.018} roughness={0.86} />
      </mesh>
      {/* Rounded head (-Z forward) */}
      <mesh position={[0, 0.38, -0.22]} scale={[0.95, 0.92, 1.05]} castShadow>
        <sphereGeometry args={[0.15, 12, 10]} />
        <meshStandardMaterial color={coatColor} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.016} roughness={0.86} />
      </mesh>
      {/* Tiny dark eyes & pink button nose */}
      <mesh position={[-0.085, 0.41, -0.33]}>
        <sphereGeometry args={[0.022, 6, 6]} />
        <meshStandardMaterial color="#18181b" roughness={0.2} />
      </mesh>
      <mesh position={[0.085, 0.41, -0.33]}>
        <sphereGeometry args={[0.022, 6, 6]} />
        <meshStandardMaterial color="#18181b" roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.36, -0.37]}>
        <sphereGeometry args={[0.026, 6, 6]} />
        <meshStandardMaterial color="#f472b6" roughness={0.5} />
      </mesh>
      {/* Twin tall upright bunny ears */}
      {[-0.065, 0.065].map((ex, idx) => (
        <group
          key={idx}
          position={[ex, 0.56, -0.2]}
          rotation={[0.16, 0, idx === 0 ? 0.14 : -0.14]}>
          <mesh scale={[0.52, 1.5, 0.38]}>
            <capsuleGeometry args={[0.065, 0.14, 5, 8]} />
            <meshStandardMaterial color={coatColor} roughness={0.86} />
          </mesh>
          <mesh position={[0, 0, -0.02]} scale={[0.3, 1.2, 0.2]}>
            <capsuleGeometry args={[0.055, 0.12, 4, 6]} />
            <meshStandardMaterial color={earInner} roughness={0.78} />
          </mesh>
        </group>
      ))}
      {/* Fluffy white cotton puff tail (+Z) */}
      <mesh position={[0, 0.25, 0.3]}>
        <sphereGeometry args={[0.095, 8, 8]} />
        <meshStandardMaterial color="#ffffff" roughness={0.92} />
      </mesh>
      {/* Four compact paws resting cleanly at Y = 0 */}
      {[
        [-0.12, 0.06, -0.1],
        [0.12, 0.06, -0.1],
        [-0.14, 0.07, 0.15],
        [0.14, 0.07, 0.15],
      ].map(([px, py, pz], idx) => (
        <mesh key={idx} position={[px, py, pz]} scale={[0.85, 0.65, 1.25]}>
          <sphereGeometry args={[0.075, 8, 6]} />
          <meshStandardMaterial color={coatColor} roughness={0.88} />
        </mesh>
      ))}
    </group>
  );
}

interface RabbitSpec {
  id: number;
  homeX: number;
  homeZ: number;
  radius: number;
  color: string;
  phase: number;
}

const RABBIT_SPECS: readonly RabbitSpec[] = [
  {id: 0, homeX: -24, homeZ: 28, radius: 9, color: '#f5f5f4', phase: 0.2},
  {id: 1, homeX: -6, homeZ: 32, radius: 9, color: '#d6c3a5', phase: 1.4},
  {id: 2, homeX: 16, homeZ: 30, radius: 8, color: '#e7e5e4', phase: 2.7},
  {id: 3, homeX: -48, homeZ: 22, radius: 10, color: '#c4a484', phase: 3.9},
  {id: 4, homeX: -24, homeZ: -38, radius: 9, color: '#fafaf9', phase: 5.1},
  {id: 5, homeX: 8, homeZ: -34, radius: 8, color: '#d4b895', phase: 0.8},
  {id: 6, homeX: 48, homeZ: 26, radius: 9, color: '#f5f5f4', phase: 2.1},
  {id: 7, homeX: 66, homeZ: -28, radius: 8, color: '#e2d1b8', phase: 4.4},
];

/** Single Hopping Meadow Rabbit that roams open grassy meadows & hops away playfully if approached. */
function RoamingRabbit({
  spec,
  paused,
  playerPosRef,
}: {
  spec: RabbitSpec;
  paused: boolean;
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  [key: string]: any;
}) {
  const grpRef = useRef<THREE.Group>(null);
  const ai = useRef({
    x: spec.homeX,
    z: spec.homeZ,
    tx: spec.homeX + 3,
    tz: spec.homeZ + 2,
    rotY: spec.phase,
    wait: 0.6 + (spec.id % 3) * 0.8,
    hopPhase: spec.phase,
    scaredTimer: 0,
  });

  useFrame((_, delta) => {
    if (paused || !grpRef.current) return;
    const dt = Math.min(delta, 0.05);
    const s = ai.current;

    const p = playerPosRef.current;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return;
    const pdx = s.x - p.x;
    const pdz = s.z - p.z;
    const pDist = Math.hypot(pdx, pdz);

    if (pDist < 4.5 && s.scaredTimer <= 0) {
      s.scaredTimer = 2.0;
      s.wait = 0;
      const fleeLen = Math.max(0.01, pDist);
      s.tx = THREE.MathUtils.clamp(
        s.x + (pdx / fleeLen) * 9.5,
        spec.homeX - spec.radius - 4,
        spec.homeX + spec.radius + 4,
      );
      s.tz = THREE.MathUtils.clamp(
        s.z + (pdz / fleeLen) * 9.5,
        Math.max(-96, spec.homeZ - spec.radius - 4),
        Math.min(50, spec.homeZ + spec.radius + 4),
      );
    }
    if (s.scaredTimer > 0) s.scaredTimer = Math.max(0, s.scaredTimer - dt);

    if (s.wait > 0) {
      s.wait -= dt;
      grpRef.current.position.set(s.x, 0, s.z);
      grpRef.current.rotation.set(0, s.rotY, 0);
      if (s.wait <= 0) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 2.5 + Math.random() * spec.radius;
        let nx = spec.homeX + Math.cos(ang) * dist;
        let nz = THREE.MathUtils.clamp(spec.homeZ + Math.sin(ang) * dist, -96, 50);
        // Keep rabbits safely on their own side of the winding river
        if (spec.homeX < 28) nx = Math.min(nx, getRiverWestEdge(nz) - 2.6);
        else nx = Math.max(nx, getRiverEastEdge(nz) + 2.6);
        s.tx = nx;
        s.tz = nz;
      }
      return;
    }

    const dx = s.tx - s.x;
    const dz = s.tz - s.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.55) {
      s.wait = 1.4 + Math.random() * 2.6;
      grpRef.current.position.y = 0;
      return;
    }

    const spd = s.scaredTimer > 0 ? 5.2 : 2.35;
    const step = Math.min(dist, spd * dt);
    s.x += (dx / dist) * step;
    s.z += (dz / dist) * step;

    const targetRotY = Math.atan2(dx, dz) + Math.PI;
    const turn =
      THREE.MathUtils.euclideanModulo(
        targetRotY - s.rotY + Math.PI,
        Math.PI * 2,
      ) - Math.PI;
    s.rotY += THREE.MathUtils.clamp(turn, -7.5 * dt, 7.5 * dt);

    s.hopPhase += dt * (s.scaredTimer > 0 ? 14 : 9.5);
    const hopY = Math.abs(Math.sin(s.hopPhase)) * (s.scaredTimer > 0 ? 0.44 : 0.28);
    const hopPitch = Math.cos(s.hopPhase) * 0.22;

    grpRef.current.position.set(s.x, hopY, s.z);
    grpRef.current.rotation.set(hopPitch, s.rotY, 0);
  });

  return (
    <group ref={grpRef} position={[spec.homeX, 0, spec.homeZ]}>
      <SmoothRabbitModel coatColor={spec.color} />
    </group>
  );
}

/** Distinct 3D Field Rat authored facing -Z with pointed snout, round ears & curved tail. */
function FieldRatModel({nibbling}: {nibbling: boolean}) {
  const ringRef = useRef<THREE.Mesh>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const furMaps = useMemo(() => getFurMaps(), []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    if (bodyRef.current) {
      bodyRef.current.position.y = nibbling
        ? Math.abs(Math.sin(t * 14)) * 0.04
        : 0;
    }
    if (ringRef.current) {
      const pulse = 1 + Math.sin(t * 7.5) * 0.14;
      ringRef.current.scale.setScalar(pulse);
    }
  });

  const fur = '#57534e';
  const darkFur = '#3f3f46';

  return (
    <group>
      {/* Clear warning ring beneath crop rats so Tariq spots & chases them easily */}
      <mesh
        ref={ringRef}
        position={[0, 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.62, 16]} />
        <meshBasicMaterial
          color={nibbling ? '#ef4444' : '#f59e0b'}
          transparent
          opacity={nibbling ? 0.92 : 0.62}
          depthWrite={false}
        />
      </mesh>

      <group ref={bodyRef} scale={[1.28, 1.28, 1.28]}>
        {/* Tapered textured scurrying body */}
        <mesh position={[0, 0.14, 0.04]} rotation={[Math.PI / 2, 0, 0]} scale={[0.92, 1.15, 0.85]} castShadow>
          <capsuleGeometry args={[0.14, 0.26, 8, 12]} />
          <meshStandardMaterial color={fur} map={furMaps.map} bumpMap={furMaps.bumpMap} bumpScale={0.018} roughness={0.86} />
        </mesh>
        {/* Pointed rodent snout (-Z) */}
        <mesh position={[0, 0.14, -0.26]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.11, 0.24, 10]} />
          <meshStandardMaterial color={darkFur} map={furMaps.map} roughness={0.84} />
        </mesh>
        <mesh position={[0, 0.14, -0.39]}>
          <sphereGeometry args={[0.025, 6, 6]} />
          <meshStandardMaterial color="#f472b6" roughness={0.5} />
        </mesh>
        {/* Beady dark eyes */}
        <mesh position={[-0.06, 0.18, -0.23]}>
          <sphereGeometry args={[0.02, 6, 6]} />
          <meshStandardMaterial color="#09090b" />
        </mesh>
        <mesh position={[0.06, 0.18, -0.23]}>
          <sphereGeometry args={[0.02, 6, 6]} />
          <meshStandardMaterial color="#09090b" />
        </mesh>
        {/* Twin round rodent ears */}
        <mesh position={[-0.095, 0.24, -0.14]} scale={[0.9, 0.95, 0.35]}>
          <sphereGeometry args={[0.062, 8, 6]} />
          <meshStandardMaterial color="#d6a5a5" roughness={0.82} />
        </mesh>
        <mesh position={[0.095, 0.24, -0.14]} scale={[0.9, 0.95, 0.35]}>
          <sphereGeometry args={[0.062, 8, 6]} />
          <meshStandardMaterial color="#d6a5a5" roughness={0.82} />
        </mesh>
        {/* Long pink-brown rat tail (+Z) */}
        <mesh position={[0, 0.11, 0.44]} rotation={[Math.PI / 2 - 0.12, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.026, 0.56, 6]} />
          <meshStandardMaterial color="#c99a9a" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
}

interface RatHomeSpec {
  id: number;
  denX: number;
  denZ: number;
  patrolX: number;
  patrolZ: number;
  fieldIds: readonly FieldId[];
}

const RAT_SPECS: readonly RatHomeSpec[] = [
  {id: 0, denX: -22.2, denZ: 12.5, patrolX: -16.5, patrolZ: 12.5, fieldIds: [1]},
  {id: 1, denX: -10.5, denZ: 27.8, patrolX: -11.0, patrolZ: 16.5, fieldIds: [1, 2]},
  {id: 2, denX: 9.8, denZ: 13.5, patrolX: 3.5, patrolZ: 13.5, fieldIds: [2, 1]},
  {id: 3, denX: 58.2, denZ: 10.5, patrolX: 50.0, patrolZ: 10.5, fieldIds: [3, 1]},
];

/** Single Crop-Damaging Field Rat that scurries into planted plots, nibbles over time & flees when Tariq chases it! */
function CropFieldRat({
  spec,
  paused,
  plotsRef,
  fieldsRef,
  playerPosRef,
  onRatScared,
  onRatDamagePlot,
}: {
  spec: RatHomeSpec;
  paused: boolean;
  plotsRef: MutableRefObject<CropPlotData[]>;
  fieldsRef: MutableRefObject<Record<FieldId, FieldProgressState>>;
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  onRatScared: (x: number, z: number, byCat?: boolean) => void;
  onRatDamagePlot: (plotId: number, x: number, z: number) => void;
  [key: string]: any;
}) {
  const grpRef = useRef<THREE.Group>(null);
  const [nibblingVisual, setNibblingVisual] = React.useState(false);

  const ai = useRef({
    x: spec.patrolX,
    z: spec.patrolZ,
    tx: spec.patrolX,
    tz: spec.patrolZ,
    rotY: 0,
    state: 'seeking' as 'seeking' | 'nibbling' | 'fleeing' | 'cooldown',
    targetPlotId: null as number | null,
    nibbleTimer: 0,
    cooldownTimer: 0,
    caughtByCat: false,
    retargetTimer: 0.8 + spec.id * 0.4,
    scurryPhase: spec.id * 1.5,
  });

  const triggerScare = React.useCallback(
    (byCat = false): boolean => {
      const s = ai.current;
      if (s.state === 'fleeing' || s.state === 'cooldown') return false;
      s.state = 'fleeing';
      s.targetPlotId = null;
      s.nibbleTimer = 0;
      s.caughtByCat = byCat;
      s.tx = spec.denX;
      s.tz = spec.denZ;
      setNibblingVisual(false);
      gameAudio.playRatSqueak();
      onRatScared(s.x, s.z, byCat);
      return true;
    },
    [onRatScared, spec.denX, spec.denZ],
  );

  // Register once in pre-allocated RAT_LIVE_LIST
  useEffect(() => {
    const entry: LiveRatEntry = {
      id: spec.id,
      x: ai.current.x,
      z: ai.current.z,
      state: ai.current.state,
      targetPlotId: null,
      scareNow: triggerScare,
    };
    const existingIdx = RAT_LIVE_LIST.findIndex((r) => r.id === spec.id);
    if (existingIdx >= 0) RAT_LIVE_LIST[existingIdx] = entry;
    else RAT_LIVE_LIST.push(entry);

    return () => {
      const idx = RAT_LIVE_LIST.findIndex((r) => r.id === spec.id);
      if (idx >= 0) RAT_LIVE_LIST.splice(idx, 1);
    };
  }, [spec.id, triggerScare]);

  useFrame((_, delta) => {
    if (paused || !grpRef.current) return;
    const dt = Math.min(delta, 0.05);
    const s = ai.current;

    // Sync live registry slot (zero allocations)
    for (let i = 0; i < RAT_LIVE_LIST.length; i++) {
      if (RAT_LIVE_LIST[i].id === spec.id) {
        RAT_LIVE_LIST[i].x = s.x;
        RAT_LIVE_LIST[i].z = s.z;
        RAT_LIVE_LIST[i].state = s.state;
        RAT_LIVE_LIST[i].targetPlotId = s.targetPlotId;
        break;
      }
    }

    // Cooldown hidden in outer grass den after being chased away
    if (s.state === 'cooldown') {
      grpRef.current.visible = false;
      s.cooldownTimer -= dt;
      if (s.cooldownTimer <= 0) {
        s.state = 'seeking';
        s.x = spec.denX;
        s.z = spec.denZ;
        s.retargetTimer = 0;
        grpRef.current.visible = true;
      }
      return;
    }

    grpRef.current.visible = true;

    // Automatic chase-away when Tariq runs/rides close within 3.0m of an active rat!
    const p = playerPosRef.current;
    if (
      (s.state === 'seeking' || s.state === 'nibbling') &&
      Math.hypot(p.x - s.x, p.z - s.z) < 3.0
    ) {
      triggerScare();
      return;
    }

    if (s.state === 'fleeing') {
      const dx = s.tx - s.x;
      const dz = s.tz - s.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.9 || s.caughtByCat) {
        // Rats caught by a Guard Cat disappear cleanly on the spot for an extended cooldown
        s.state = 'cooldown';
        s.cooldownTimer = s.caughtByCat
          ? 28 + Math.random() * 12
          : 16 + Math.random() * 10;
        s.caughtByCat = false;
        return;
      }
      const spd = 7.4;
      s.x += (dx / dist) * Math.min(dist, spd * dt);
      s.z += (dz / dist) * Math.min(dist, spd * dt);
      s.rotY = Math.atan2(dx, dz) + Math.PI;
      s.scurryPhase += dt * 18;
      grpRef.current.position.set(
        s.x,
        Math.abs(Math.sin(s.scurryPhase)) * 0.14,
        s.z,
      );
      grpRef.current.rotation.y = s.rotY;
      return;
    }

    // Find an active planted/growing/ripe plot on unlocked fields to raid
    s.retargetTimer -= dt;
    if (s.state === 'seeking' && s.retargetTimer <= 0) {
      s.retargetTimer = 2.6;
      const plots = plotsRef.current;
      const fields = fieldsRef.current;
      let bestPlot: CropPlotData | null = null;
      let bestDist = Infinity;

      for (let i = 0; i < plots.length; i++) {
        const pl = plots[i];
        if (!fields[pl.fieldId]?.unlocked) continue;
        if (pl.stage < 2) continue;
        // Prefer plots matching this rat's home fields
        const preferred = spec.fieldIds.includes(pl.fieldId);
        const d = Math.hypot(pl.x - s.x, pl.z - s.z) * (preferred ? 0.5 : 1.0);
        if (d < bestDist) {
          bestDist = d;
          bestPlot = pl;
        }
      }

      if (bestPlot) {
        s.targetPlotId = bestPlot.id;
        s.tx = bestPlot.x + ((spec.id % 2) * 2 - 1) * 0.65;
        s.tz = bestPlot.z + (spec.id < 2 ? 0.55 : -0.55);
      } else {
        // Patrol near Field 1/2 borders even when no crops are planted so Scare Rat missions are NEVER stuck!
        s.targetPlotId = null;
        s.tx = spec.patrolX + (Math.random() - 0.5) * 6;
        s.tz = spec.patrolZ + (Math.random() - 0.5) * 5;
      }
    }

    if (s.state === 'nibbling') {
      // Verify the plot still has a planted crop
      const plot = plotsRef.current.find((pl) => pl.id === s.targetPlotId);
      if (!plot || plot.stage < 2) {
        s.state = 'seeking';
        s.targetPlotId = null;
        s.nibbleTimer = 0;
        setNibblingVisual(false);
        return;
      }

      s.nibbleTimer += dt;
      s.scurryPhase += dt * 10;
      grpRef.current.position.set(s.x, 0, s.z);
      grpRef.current.rotation.y = s.rotY + Math.sin(s.scurryPhase) * 0.14;

      // After 14 seconds of undisturbed nibbling, damage the crop by 1 stage!
      if (s.nibbleTimer >= 14.0) {
        s.nibbleTimer = 0;
        onRatDamagePlot(plot.id, plot.x, plot.z);
        // Scurry briefly to a neighboring spot after damaging
        s.state = 'seeking';
        s.targetPlotId = null;
        s.retargetTimer = 1.0;
        setNibblingVisual(false);
      }
      return;
    }

    // Seeking movement
    const dx = s.tx - s.x;
    const dz = s.tz - s.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.55) {
      if (s.targetPlotId !== null) {
        s.state = 'nibbling';
        s.nibbleTimer = 0;
        setNibblingVisual(true);
      } else {
        s.retargetTimer = 0;
      }
      return;
    }

    const spd = 2.65;
    s.x += (dx / dist) * Math.min(dist, spd * dt);
    s.z += (dz / dist) * Math.min(dist, spd * dt);
    const targetRotY = Math.atan2(dx, dz) + Math.PI;
    const turn =
      THREE.MathUtils.euclideanModulo(
        targetRotY - s.rotY + Math.PI,
        Math.PI * 2,
      ) - Math.PI;
    s.rotY += THREE.MathUtils.clamp(turn, -6.5 * dt, 6.5 * dt);
    s.scurryPhase += dt * 12;

    grpRef.current.position.set(
      s.x,
      Math.abs(Math.sin(s.scurryPhase)) * 0.05,
      s.z,
    );
    grpRef.current.rotation.y = s.rotY;
  });

  return (
    <group ref={grpRef} position={[spec.patrolX, 0, spec.patrolZ]}>
      <FieldRatModel nibbling={nibblingVisual} />
    </group>
  );
}

/**
 * Individual Farm Guard Cat (one of 3 independent cats):
 * - 'wild': Roams peacefully in its forest/jungle glade (highlighted on Lv.3+ to catch!).
 * - 'following': Trots right behind Tariq in formation until Tariq releases all following cats onto the fields.
 * - 'guarding': Stays strictly inside the crop fields area, claiming and chasing rats independently
 *   so all 3 cats divide and handle approaching crop rats smoothly!
 */
function FarmGuardCat({
  spec,
  catState,
  playerLevel,
  paused,
  playerPosRef,
}: {
  spec: GuardCatSpec;
  catState: GuardCatState;
  playerLevel: number;
  paused: boolean;
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  [key: string]: any;
}) {
  const grpRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const [moving, setMoving] = React.useState(false);
  const [sprinting, setSprinting] = React.useState(false);
  const prevCatStateRef = useRef<GuardCatState>(catState);

  const defaultPatrol = spec.patrolPoints[0];
  const initX =
    catState === 'guarding'
      ? defaultPatrol[0]
      : catState === 'following' && Number.isFinite(playerPosRef.current?.x)
        ? playerPosRef.current.x + spec.followOffsetX
        : spec.homeX;
  const initZ =
    catState === 'guarding'
      ? defaultPatrol[1]
      : catState === 'following' && Number.isFinite(playerPosRef.current?.z)
        ? playerPosRef.current.z + spec.followOffsetZ
        : spec.homeZ;
  const ai = useRef({
    x: initX,
    z: initZ,
    tx: catState === 'guarding' ? spec.patrolPoints[1][0] : initX + 2.0,
    tz: catState === 'guarding' ? spec.patrolPoints[1][1] : initZ + 1.6,
    rotY: spec.id * 1.1,
    wait: 0.5 + spec.id * 0.4,
    patrolIdx: 0,
    moving: false,
    sprinting: false,
    pounceCooldown: 0,
    targetRatId: null as number | null,
  });

  // Sync live registry & position smoothly when transitioning states or starting fresh
  useEffect(() => {
    const s = ai.current;
    const slot = CAT_LIVE_LIST[spec.id];
    if (slot) slot.state = catState;

    if (prevCatStateRef.current !== catState) {
      prevCatStateRef.current = catState;
      s.targetRatId = null;
      if (slot) slot.targetRatId = null;
      if (catState === 'wild') {
        s.x = spec.homeX;
        s.z = spec.homeZ;
        s.tx = spec.homeX + 2;
        s.tz = spec.homeZ + 2;
      } else if (catState === 'guarding') {
        s.wait = 0;
        s.patrolIdx = 0;
        if (!isNearCropFieldsForCat(s.x, s.z)) {
          s.x = defaultPatrol[0];
          s.z = defaultPatrol[1];
        }
        s.tx = spec.patrolPoints[1][0];
        s.tz = spec.patrolPoints[1][1];
      }
      if (slot) {
        slot.x = s.x;
        slot.z = s.z;
      }
    }
  }, [catState, defaultPatrol, spec]);

  useFrame(({clock}, delta) => {
    if (paused || !grpRef.current) return;
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const s = ai.current;
    const slot = CAT_LIVE_LIST[spec.id];
    s.pounceCooldown = Math.max(0, s.pounceCooldown - dt);

    if (beaconRef.current) {
      beaconRef.current.position.y = 1.45 + Math.sin(t * 4.2 + spec.id) * 0.14;
      beaconRef.current.rotation.y = t * 1.9 + spec.id;
    }
    if (ringRef.current) {
      const pulse = 1 + Math.sin(t * 4.5 + spec.id) * 0.1;
      ringRef.current.scale.setScalar(pulse);
    }

    let nextMoving = false;
    let nextSprinting = false;

    if (catState === 'wild') {
      s.targetRatId = null;
      if (s.wait > 0) {
        s.wait -= dt;
        if (s.wait <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 1.8 + Math.random() * 4.8;
          s.tx = spec.homeX + Math.cos(ang) * dist;
          s.tz = spec.homeZ + Math.sin(ang) * dist;
        }
      } else {
        const dx = s.tx - s.x;
        const dz = s.tz - s.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.55) {
          s.wait = 1.5 + Math.random() * 2.2;
        } else {
          const spd = 2.15;
          s.x += (dx / dist) * Math.min(dist, spd * dt);
          s.z += (dz / dist) * Math.min(dist, spd * dt);
          const targetRotY = Math.atan2(dx, dz) + Math.PI;
          const turn =
            THREE.MathUtils.euclideanModulo(
              targetRotY - s.rotY + Math.PI,
              Math.PI * 2,
            ) - Math.PI;
          s.rotY += THREE.MathUtils.clamp(turn, -6.5 * dt, 6.5 * dt);
          nextMoving = true;
        }
      }
    } else if (catState === 'following') {
      s.targetRatId = null;
      const p = playerPosRef.current;
      if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) {
        const desiredX = p.x + spec.followOffsetX;
        const desiredZ = p.z + spec.followOffsetZ;
        const dx = desiredX - s.x;
        const dz = desiredZ - s.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 28) {
          s.x = desiredX;
          s.z = desiredZ;
        } else if (dist > 1.2) {
          const spd = dist > 6.5 ? 8.6 : 5.6;
          s.x += (dx / dist) * Math.min(dist - 0.85, spd * dt);
          s.z += (dz / dist) * Math.min(dist - 0.85, spd * dt);
          const targetRotY = Math.atan2(dx, dz) + Math.PI;
          const turn =
            THREE.MathUtils.euclideanModulo(
              targetRotY - s.rotY + Math.PI,
              Math.PI * 2,
            ) - Math.PI;
          s.rotY += THREE.MathUtils.clamp(turn, -8.5 * dt, 8.5 * dt);
          nextMoving = true;
          nextSprinting = dist > 5.0;
        }
      }
    } else {
      // === GUARDING FIELDS: Independent target selection so all 3 cats divide & catch/chase rats! ===
      let chosenRat: LiveRatEntry | null = null;
      let bestScore = Infinity;

      for (let i = 0; i < RAT_LIVE_LIST.length; i++) {
        const r = RAT_LIVE_LIST[i];
        if (r.state !== 'seeking' && r.state !== 'nibbling') continue;
        // Keep guard cats focused inside the main crop field compound (x <= 16)
        if (r.x > 16) continue;

        // Check if another guarding cat is already chasing this specific rat
        let claimedByOther = false;
        for (let cIdx = 0; cIdx < CAT_LIVE_LIST.length; cIdx++) {
          const other = CAT_LIVE_LIST[cIdx];
          if (other.id !== spec.id && other.state === 'guarding' && other.targetRatId === r.id) {
            claimedByOther = true;
            break;
          }
        }

        const d = Math.hypot(r.x - s.x, r.z - s.z);
        if (d > 34) continue;
        // Strongly prefer unclaimed rats so each of the 3 cats handles a different rat independently!
        const score = d + (claimedByOther ? 36 : 0);
        if (score < bestScore) {
          bestScore = score;
          chosenRat = r;
        }
      }

      if (chosenRat) {
        s.targetRatId = chosenRat.id;
        const dx = chosenRat.x - s.x;
        const dz = chosenRat.z - s.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 2.15 && s.pounceCooldown <= 0) {
          s.pounceCooldown = 1.1;
          s.targetRatId = null;
          chosenRat.scareNow(true);
          gameAudio.playCatMeow();
        } else if (dist > 0.2) {
          const chaseSpd = 7.6;
          s.x += (dx / dist) * Math.min(dist, chaseSpd * dt);
          s.z += (dz / dist) * Math.min(dist, chaseSpd * dt);
          const targetRotY = Math.atan2(dx, dz) + Math.PI;
          const turn =
            THREE.MathUtils.euclideanModulo(
              targetRotY - s.rotY + Math.PI,
              Math.PI * 2,
            ) - Math.PI;
          s.rotY += THREE.MathUtils.clamp(turn, -9.5 * dt, 9.5 * dt);
          nextMoving = true;
          nextSprinting = true;
        }
      } else {
        s.targetRatId = null;
        // Stay cleanly patrolling inside this cat's dedicated crop field zone
        if (s.wait > 0) {
          s.wait -= dt;
          if (s.wait <= 0) {
            s.patrolIdx = (s.patrolIdx + 1) % spec.patrolPoints.length;
            const [px, pz] = spec.patrolPoints[s.patrolIdx];
            s.tx = px;
            s.tz = pz;
          }
        } else {
          const dx = s.tx - s.x;
          const dz = s.tz - s.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.7) {
            s.wait = 1.3 + Math.random() * 1.8;
          } else {
            const patrolSpd = 2.95;
            s.x += (dx / dist) * Math.min(dist, patrolSpd * dt);
            s.z += (dz / dist) * Math.min(dist, patrolSpd * dt);
            const targetRotY = Math.atan2(dx, dz) + Math.PI;
            const turn =
              THREE.MathUtils.euclideanModulo(
                targetRotY - s.rotY + Math.PI,
                Math.PI * 2,
              ) - Math.PI;
            s.rotY += THREE.MathUtils.clamp(turn, -6.5 * dt, 6.5 * dt);
            nextMoving = true;
          }
        }
      }

      // Keep guarding cats strictly inside the crop fields area so they never wander off!
      s.x = THREE.MathUtils.clamp(s.x, -21.5, 9.2);
      s.z = THREE.MathUtils.clamp(s.z, 5.2, 26.8);
    }

    if (slot) {
      slot.x = s.x;
      slot.z = s.z;
      slot.state = catState;
      slot.targetRatId = s.targetRatId;
    }

    const gy = getGroundElevation(s.z);
    const pounceHop = nextSprinting ? Math.abs(Math.sin(t * 16 + spec.id)) * 0.14 : 0;
    grpRef.current.position.set(s.x, gy + pounceHop, s.z);
    grpRef.current.rotation.y = s.rotY;

    if (nextMoving !== s.moving) {
      s.moving = nextMoving;
      setMoving(nextMoving);
    }
    if (nextSprinting !== s.sprinting) {
      s.sprinting = nextSprinting;
      setSprinting(nextSprinting);
    }
  });

  const showQuestBeacon = catState === 'wild' && playerLevel >= 3;

  return (
    <group ref={grpRef} position={[spec.homeX, 0, spec.homeZ]}>
      <SmoothCatModel
        moving={moving}
        sprinting={sprinting}
        collared={catState !== 'wild'}
        coatColor={spec.coatColor}
        stripeColor={spec.stripeColor}
        collarColor={spec.collarColor}
      />

      {/* Pulsing Quest Ring & Floating Star Beacon in Forest when Lv.3 Cat Mission is Active */}
      {showQuestBeacon && (
        <>
          <mesh
            ref={ringRef}
            position={[0, 0.05, 0]}
            rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.95, 1.32, 24]} />
            <meshBasicMaterial color="#fbbf24" transparent opacity={0.88} />
          </mesh>
          <group ref={beaconRef} position={[0, 1.45, 0]}>
            <mesh>
              <octahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial
                color="#fde047"
                emissive="#f59e0b"
                emissiveIntensity={1.6}
              />
            </mesh>
          </group>
        </>
      )}

      {/* Subtle Emerald Guard Ring beneath each cat while actively guarding fields */}
      {catState === 'guarding' && (
        <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.48, 0.58, 18]} />
          <meshBasicMaterial
            color="#34d399"
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

/** Combined Meadow Rabbits, Crop-Damaging Field Rats & 3 Independent Farm Guard Cats Manager. */
export const MeadowRabbitsAndCropRats = React.memo(
  function MeadowRabbitsAndCropRats({
    paused,
    plotsRef,
    fieldsRef,
    playerPosRef,
    guardCatStates,
    playerLevel,
    onRatScared,
    onRatDamagePlot,
  }: {
    paused: boolean;
    plotsRef: MutableRefObject<CropPlotData[]>;
    fieldsRef: MutableRefObject<Record<FieldId, FieldProgressState>>;
    playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
    guardCatStates: GuardCatStates;
    playerLevel: number;
    onRatScared: (x: number, z: number, byCat?: boolean) => void;
    onRatDamagePlot: (plotId: number, x: number, z: number) => void;
  }) {
    return (
      <group>
        {/* Strictly spawn the 2 Forest Guard Cats ONLY starting at Level 3 (ZERO cats in Levels 1-2!) */}
        {playerLevel >= 3 &&
          GUARD_CAT_SPECS.map((spec) => (
            <FarmGuardCat
              key={spec.id}
              spec={spec}
              catState={guardCatStates[spec.id]}
              playerLevel={playerLevel}
              paused={paused}
              playerPosRef={playerPosRef}
            />
          ))}
        {RABBIT_SPECS.map((spec) => (
          <RoamingRabbit
            key={spec.id}
            spec={spec}
            paused={paused}
            playerPosRef={playerPosRef}
          />
        ))}
        {RAT_SPECS.map((spec) => (
          <CropFieldRat
            key={spec.id}
            spec={spec}
            paused={paused}
            plotsRef={plotsRef}
            fieldsRef={fieldsRef}
            playerPosRef={playerPosRef}
            onRatScared={onRatScared}
            onRatDamagePlot={onRatDamagePlot}
          />
        ))}
      </group>
    );
  },
);
