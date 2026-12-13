import {Html} from '@react-three/drei';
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
import {FIELD_DEFINITIONS, LEVEL_UNLOCKS, THEME, getConfig} from '../constants';
import type {
  AnimalHomeId,
  AnimalHomeState,
  CropPlotData,
  FarmTool,
  FieldId,
  FieldProgressState,
  FruitTreeData,
} from '../types';
import {isBodyAlive, toVec3} from '../utils';
import {
  getBarkMaps,
  getFarmSoilMaps,
  getFoliageMaps,
  getWoodMaps,
} from '../utils/proceduralTextures';
import {CIRCULAR_BAGH_TREE_SPECS} from './CircularFruitBagh';
import {
  SHORELINE_Z,
  WORLD_HALF_EXTENT,
  WORLD_LAYOUT,
  createSignTexture,
  getGroundElevation,
  getRiverCenterX,
  getRiverEastEdge,
  getRiverWestEdge,
  isInRiverChannel,
} from './FarmWorld';
import {
  RealisticFruitItem,
  SmoothBuffaloModel,
  SmoothCowModel,
  SmoothDogModel,
  SmoothFarmerModel,
  SmoothGoatModel,
  SmoothHenModel,
  SmoothSheepModel,
  type CharacterHeldProp,
} from './SmoothModels';

/** Zero-allocation live animal position registry for accurate animal proximity SFX. */
export interface LiveAnimalPos {
  id: string;
  kind: 'chicken' | 'dog' | 'cow' | 'buffalo' | 'goat' | 'sheep';
  x: number;
  z: number;
  lastCallTime: number;
}

export const ANIMAL_LIVE_POSITIONS: Record<string, LiveAnimalPos> = {};
/** Pre-allocated live animal list so Game.tsx never calls Object.values() inside useFrame. */
export const ANIMAL_LIVE_LIST: LiveAnimalPos[] = [];

// Pre-allocated plain JS objects for Rapier calls (zero per-frame GC churn)
const entityVelScratch = {x: 0, y: 0, z: 0};
const entityPosScratch = {x: 0, y: 0, z: 0};

function formatCountdown(remSec: number): string {
  const s = Math.max(0, Math.ceil(remSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

const PIN_STYLES: Record<
  'crop' | 'cow' | 'chicken' | 'sheep' | 'tree',
  {border: string; dot: string; bar: string; text: string}
> = {
  crop: {
    border: 'border-lime-400/80',
    dot: 'bg-lime-400',
    bar: 'bg-lime-400',
    text: 'text-lime-100',
  },
  cow: {
    border: 'border-sky-300/85',
    dot: 'bg-sky-300',
    bar: 'bg-sky-400',
    text: 'text-sky-100',
  },
  chicken: {
    border: 'border-amber-300/85',
    dot: 'bg-amber-300',
    bar: 'bg-amber-400',
    text: 'text-amber-100',
  },
  sheep: {
    border: 'border-emerald-300/85',
    dot: 'bg-emerald-300',
    bar: 'bg-emerald-400',
    text: 'text-emerald-100',
  },
  tree: {
    border: 'border-orange-300/85',
    dot: 'bg-orange-400',
    bar: 'bg-orange-400',
    text: 'text-orange-100',
  },
};

/**
 * Proximity-only zero-re-render floating 3D countdown pin displayed above active growing crops,
 * fruit trees, and producing cows, sheep & chickens. Hidden cleanly when Tariq is far away
 * and shown only when Tariq walks close/nearby (also unmounts in menus & cutscenes).
 */
function FloatingTimerPin({
  position,
  label,
  accent,
  playerPosRef,
  getWorldXZ,
  maxDist = 8.8,
  getState,
}: {
  position: [number, number, number];
  label: string;
  accent: 'crop' | 'cow' | 'chicken' | 'sheep' | 'tree';
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  getWorldXZ: () => {x: number; z: number};
  maxDist?: number;
  getState: () => {progress: number; durationSec: number};
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const timeTextRef = useRef<HTMLSpanElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const accumRef = useRef(0.2);

  const st = PIN_STYLES[accent];
  const initial = getState();
  const initRem = Math.max(
    1,
    Math.ceil(
      (1 - Math.min(1, Math.max(0, initial.progress))) * initial.durationSec,
    ),
  );
  const initPct = Math.min(100, Math.max(2, Math.round(initial.progress * 100)));
  const initPos = getWorldXZ();
  const initPlayer = playerPosRef.current;
  const initNear =
    Math.hypot(initPos.x - initPlayer.x, initPos.z - initPlayer.z) <= maxDist;

  useFrame((_, delta) => {
    accumRef.current += Math.min(delta, 0.05);
    if (accumRef.current < 0.2) return;
    accumRef.current = 0;

    const p = playerPosRef.current;
    const w = getWorldXZ();
    const isNear = Math.hypot(w.x - p.x, w.z - p.z) <= maxDist;

    if (wrapRef.current) {
      wrapRef.current.style.opacity = isNear ? '1' : '0';
      wrapRef.current.style.visibility = isNear ? 'visible' : 'hidden';
    }
    if (!isNear) return;

    const {progress, durationSec} = getState();
    const clampedP = Math.min(1, Math.max(0, progress));
    const remSec = Math.max(0, (1 - clampedP) * durationSec);

    if (timeTextRef.current) {
      timeTextRef.current.textContent = formatCountdown(remSec);
    }
    if (barRef.current) {
      barRef.current.style.width = `${Math.min(100, Math.max(2, Math.round(clampedP * 100)))}%`;
    }
  });

  return (
    <Html
      position={position}
      center
      zIndexRange={[10, 0]}
      style={{pointerEvents: 'none'}}>
      <div
        ref={wrapRef}
        style={{
          opacity: initNear ? 1 : 0,
          visibility: initNear ? 'visible' : 'hidden',
          transition: 'opacity 160ms ease',
        }}
        className={`pointer-events-none select-none flex flex-col items-center gap-0.5 px-2 py-0.5 rounded-lg bg-stone-950/85 border ${st.border} shadow-[0_3px_10px_rgba(0,0,0,0.65)] whitespace-nowrap`}>
        <div className="flex items-center gap-1 text-[10px] font-extrabold leading-none">
          <span className={`inline-block w-1.5 h-1.5 rounded-full ${st.dot}`} />
          <span className={st.text}>{label}</span>
          <span ref={timeTextRef} className="text-white tabular-nums">
            {formatCountdown(initRem)}
          </span>
        </div>
        <div className="w-12 h-1 rounded-full bg-stone-800 overflow-hidden">
          <div
            ref={barRef}
            className={`h-full ${st.bar}`}
            style={{width: `${initPct}%`}}
          />
        </div>
      </div>
    </Html>
  );
}

/** Creates initial state for the 3 separated animal homes (Cow Shed, Chicken Coop, Sheep Pen). */
export function createInitialAnimalHomes(): Record<
  AnimalHomeId,
  AnimalHomeState
> {
  return {
    cowShed: {id: 'cowShed', name: 'Cow Shed', stage: 2, progress: 1},
    chickenCoop: {
      id: 'chickenCoop',
      name: 'Chicken Coop',
      stage: 2,
      progress: 1,
    },
    sheepPen: {id: 'sheepPen', name: 'Sheep Pen', stage: 0, progress: 0},
  };
}

/** Creates initial unlock & level state for the 3 separate farming fields. */
export function createInitialFieldProgress(): Record<
  FieldId,
  FieldProgressState
> {
  return {
    1: {
      id: 1,
      name: FIELD_DEFINITIONS[1].name,
      cropLabel: FIELD_DEFINITIONS[1].cropLabel,
      unlocked: true,
      unlockCost: 0,
      level: 1,
      harvestsInLevel: 0,
      harvestsPerLevel: 4,
    },
    2: {
      id: 2,
      name: FIELD_DEFINITIONS[2].name,
      cropLabel: FIELD_DEFINITIONS[2].cropLabel,
      unlocked: false,
      unlockCost: FIELD_DEFINITIONS[2].unlockCost,
      level: 1,
      harvestsInLevel: 0,
      harvestsPerLevel: 4,
    },
    3: {
      id: 3,
      name: FIELD_DEFINITIONS[3].name,
      cropLabel: FIELD_DEFINITIONS[3].cropLabel,
      unlocked: false,
      unlockCost: FIELD_DEFINITIONS[3].unlockCost,
      level: 1,
      harvestsInLevel: 0,
      harvestsPerLevel: 4,
    },
  };
}

/** Creates 18 farmland plots grouped across 3 distinct farming fields (6 plots each). */
export function createInitialCropPlots(): CropPlotData[] {
  const plots: CropPlotData[] = [];
  let id = 0;

  // Field 1 (Unlocked from start — shifted slightly back West so Beach Path at x=12 is wide open!): Vegetable Patch
  const f1Xs = [-17.5, -12.3, -7.1];
  const f1Zs = [9.5, 15.5];
  for (let r = 0; r < f1Zs.length; r++) {
    for (let c = 0; c < f1Xs.length; c++) {
      const starterReady = r === 0 && (c === 1 || c === 2);
      const starterTilled = r === 0 && c === 0;
      plots.push({
        id: id++,
        fieldId: 1,
        x: f1Xs[c],
        z: f1Zs[r],
        cropKind: 'vegetables',
        stage: starterReady ? 4 : starterTilled ? 1 : 0,
        growProgress: starterReady ? 1 : 0,
      });
    }
  }

  // Field 2 (Locked at start — shifted West well clear of the Beach Path at x=12): Wheat (Gandum)
  const f2Xs = [-0.5, 4.7];
  const f2Zs = [9.5, 15.5, 21.5];
  for (let r = 0; r < f2Zs.length; r++) {
    for (let c = 0; c < f2Xs.length; c++) {
      plots.push({
        id: id++,
        fieldId: 2,
        x: f2Xs[c],
        z: f2Zs[r],
        cropKind: 'wheat',
        stage: 0,
        growProgress: 0,
      });
    }
  }

  // Field 3 (Locked at start — Unlock for 650 Coins): Distinct Riverside Golden Corn (Makai) & Sugarcane (Ganna)
  const f3Xs = [47, 53];
  const f3Zs = [-10, 8, 14];
  for (let r = 0; r < f3Zs.length; r++) {
    for (let c = 0; c < f3Xs.length; c++) {
      plots.push({
        id: id++,
        fieldId: 3,
        x: f3Xs[c],
        z: f3Zs[r],
        cropKind: (r + c) % 2 === 0 ? 'corn' : 'sugarcane',
        stage: 0,
        growProgress: 0,
      });
    }
  }

  return plots;
}

/** Creates interactive orchard fruit trees: 8 farm orchard trees (Lv.6) + 18 Circular Fruit Bagh trees (Lv.16). */
export function createInitialFruitTrees(): FruitTreeData[] {
  return [
    {id: 0, kind: 'apple', x: 7.5, z: -13.5, stage: 2, growProgress: 1},
    {id: 1, kind: 'apple', x: 15.5, z: -13.5, stage: 0, growProgress: 0},
    {id: 2, kind: 'mango', x: 7.5, z: -19.5, stage: 2, growProgress: 1},
    {id: 3, kind: 'mango', x: 15.5, z: -19.5, stage: 0, growProgress: 0},
    {id: 4, kind: 'orange', x: 11.5, z: -16.5, stage: 2, growProgress: 1},
    {id: 5, kind: 'banana', x: -17.0, z: 23.5, stage: 2, growProgress: 1},
    {id: 6, kind: 'banana', x: -11.5, z: 23.5, stage: 0, growProgress: 0},
    {id: 7, kind: 'orange', x: -6.0, z: 23.5, stage: 0, growProgress: 0},
    ...CIRCULAR_BAGH_TREE_SPECS.map((t) => ({...t})),
  ];
}

/** Shared imperative animation handle for the farm tractor wheels and steering. */
export interface TractorVisualAnim {
  wheelSpin: number;
  steerAngle: number;
  speedRatio: number;
}

/**
 * Low-poly Desi Farm Tractor authored strictly facing -Z.
 * Bottom of both rear (r=0.78) and front (r=0.48) tires rest exactly at local Y = 0.
 */
export function TractorModel({
  hasDriver,
  animRef,
}: {
  hasDriver: boolean;
  animRef: React.MutableRefObject<TractorVisualAnim>;
}) {
  const rearLeftRef = useRef<THREE.Mesh>(null);
  const rearRightRef = useRef<THREE.Mesh>(null);
  const frontLeftPivotRef = useRef<THREE.Group>(null);
  const frontRightPivotRef = useRef<THREE.Group>(null);
  const frontLeftWheelRef = useRef<THREE.Mesh>(null);
  const frontRightWheelRef = useRef<THREE.Mesh>(null);
  const chassisRef = useRef<THREE.Group>(null);

  useFrame(({clock}) => {
    const a = animRef.current;
    if (rearLeftRef.current) rearLeftRef.current.rotation.x = a.wheelSpin;
    if (rearRightRef.current) rearRightRef.current.rotation.x = a.wheelSpin;
    if (frontLeftPivotRef.current) {
      frontLeftPivotRef.current.rotation.y = a.steerAngle;
    }
    if (frontRightPivotRef.current) {
      frontRightPivotRef.current.rotation.y = a.steerAngle;
    }
    if (frontLeftWheelRef.current) {
      frontLeftWheelRef.current.rotation.x = a.wheelSpin * 1.6;
    }
    if (frontRightWheelRef.current) {
      frontRightWheelRef.current.rotation.x = a.wheelSpin * 1.6;
    }
    if (chassisRef.current) {
      const rumble = hasDriver
        ? Math.sin(clock.getElapsedTime() * 34) * (0.012 + a.speedRatio * 0.014)
        : 0;
      chassisRef.current.position.y = rumble;
      chassisRef.current.rotation.z = -a.steerAngle * a.speedRatio * 0.12;
    }
  });

  return (
    <group>
      <group ref={chassisRef}>
        <mesh position={[0, 0.72, -0.05]} castShadow receiveShadow>
          <boxGeometry args={[1.3, 0.36, 3.1]} />
          <meshStandardMaterial color="#2c3036" roughness={0.68} metalness={0.32} />
        </mesh>

        {/* Rounded Tractor Engine Hood (facing -Z) */}
        <mesh position={[0, 1.22, -0.62]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[0.56, 1.25, 10, 16]} />
          <meshStandardMaterial
            color={THEME.tractorPrimary}
            roughness={0.38}
            metalness={0.18}
          />
        </mesh>
        <mesh position={[-0.56, 1.26, -0.62]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.045, 1.45, 6, 10]} />
          <meshStandardMaterial color={THEME.tractorAccent} roughness={0.36} />
        </mesh>
        <mesh position={[0.56, 1.26, -0.62]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.045, 1.45, 6, 10]} />
          <meshStandardMaterial color={THEME.tractorAccent} roughness={0.36} />
        </mesh>

        {/* Rounded Front Grille & Headlights (-Z) */}
        <mesh position={[0, 1.22, -1.68]} scale={[0.92, 0.85, 0.4]} castShadow>
          <sphereGeometry args={[0.52, 14, 12]} />
          <meshStandardMaterial color="#1f2428" roughness={0.55} metalness={0.45} />
        </mesh>
        <mesh position={[-0.44, 1.28, -1.72]}>
          <sphereGeometry args={[0.13, 12, 10]} />
          <meshStandardMaterial
            color="#fef9c3"
            emissive="#fde047"
            emissiveIntensity={hasDriver ? 1.15 : 0.2}
          />
        </mesh>
        <mesh position={[0.44, 1.28, -1.72]}>
          <sphereGeometry args={[0.13, 12, 10]} />
          <meshStandardMaterial
            color="#fef9c3"
            emissive="#fde047"
            emissiveIntensity={hasDriver ? 1.15 : 0.2}
          />
        </mesh>

        <mesh position={[0.48, 2.02, -1.05]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, 1.1, 10]} />
          <meshStandardMaterial color="#27272a" roughness={0.6} metalness={0.5} />
        </mesh>

        {/* Curved Rear Wheel Fenders */}
        <mesh position={[-1.06, 0.8, 0.92]} rotation={[0, Math.PI / 2, 0.55]} castShadow>
          <torusGeometry args={[0.88, 0.14, 10, 18, Math.PI * 0.65]} />
          <meshStandardMaterial color={THEME.tractorPrimary} roughness={0.45} />
        </mesh>
        <mesh position={[1.06, 0.8, 0.92]} rotation={[0, Math.PI / 2, 0.55]} castShadow>
          <torusGeometry args={[0.88, 0.14, 10, 18, Math.PI * 0.65]} />
          <meshStandardMaterial color={THEME.tractorPrimary} roughness={0.45} />
        </mesh>

        {/* Contoured Driver Seat (+Z) */}
        <mesh position={[0, 1.22, 0.85]} scale={[1.15, 0.4, 1.05]} castShadow>
          <sphereGeometry args={[0.38, 12, 10]} />
          <meshStandardMaterial color="#292524" roughness={0.82} />
        </mesh>
        <mesh position={[0, 1.52, 1.16]} scale={[1.1, 0.85, 0.35]} castShadow>
          <sphereGeometry args={[0.36, 12, 10]} />
          <meshStandardMaterial color="#292524" roughness={0.82} />
        </mesh>

        <mesh position={[0, 1.56, 0.34]} rotation={[-0.45, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.65, 8]} />
          <meshStandardMaterial color="#1f2937" roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.82, 0.48]} rotation={[1.15, 0, 0]}>
          <torusGeometry args={[0.24, 0.04, 8, 14]} />
          <meshStandardMaterial color="#18181b" roughness={0.7} />
        </mesh>

        <mesh position={[-0.64, 2.15, 1.22]} castShadow>
          <boxGeometry args={[0.1, 1.5, 0.1]} />
          <meshStandardMaterial color="#1f2937" roughness={0.7} />
        </mesh>
        <mesh position={[0.64, 2.15, 1.22]} castShadow>
          <boxGeometry args={[0.1, 1.5, 0.1]} />
          <meshStandardMaterial color="#1f2937" roughness={0.7} />
        </mesh>
        <mesh position={[0, 2.9, 0.86]} castShadow>
          <boxGeometry args={[1.55, 0.12, 1.25]} />
          <meshStandardMaterial color={THEME.tractorAccent} roughness={0.55} />
        </mesh>

        <mesh position={[0, 0.55, 1.78]} castShadow>
          <boxGeometry args={[1.9, 0.14, 0.24]} />
          <meshStandardMaterial color="#475569" roughness={0.6} metalness={0.4} />
        </mesh>
        {[-0.7, -0.24, 0.24, 0.7].map((tx, idx) => (
          <mesh key={idx} position={[tx, 0.34, 1.84]} rotation={[0.3, 0, 0]}>
            <boxGeometry args={[0.1, 0.42, 0.08]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.4} metalness={0.6} />
          </mesh>
        ))}

        {/* Smooth Rounded Seated Driver */}
        {hasDriver && (
          <group position={[0, 1.28, 0.82]}>
            <mesh position={[0, 0.38, 0]} castShadow>
              <capsuleGeometry args={[0.22, 0.36, 8, 12]} />
              <meshStandardMaterial color="#d97706" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.86, 0]} castShadow>
              <sphereGeometry args={[0.21, 14, 12]} />
              <meshStandardMaterial color="#d69e72" roughness={0.8} />
            </mesh>
            <mesh position={[0, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.18, 0.06, 8, 14]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.04, 0]} scale={[1, 0.55, 1]}>
              <sphereGeometry args={[0.18, 12, 10]} />
              <meshStandardMaterial color="#fef3c7" roughness={0.9} />
            </mesh>
            <mesh position={[-0.25, 0.5, -0.2]} rotation={[1.25, 0, 0.15]}>
              <capsuleGeometry args={[0.06, 0.38, 6, 8]} />
              <meshStandardMaterial color="#d97706" />
            </mesh>
            <mesh position={[0.25, 0.5, -0.2]} rotation={[1.25, 0, -0.15]}>
              <capsuleGeometry args={[0.06, 0.38, 6, 8]} />
              <meshStandardMaterial color="#d97706" />
            </mesh>
          </group>
        )}
      </group>

      <mesh
        ref={rearLeftRef}
        position={[-1.08, 0.78, 0.92]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow>
        <cylinderGeometry args={[0.78, 0.78, 0.44, 16]} />
        <meshStandardMaterial color="#1c1917" roughness={0.92} />
      </mesh>
      <mesh position={[-1.31, 0.78, 0.92]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.38, 0.38, 0.04, 12]} />
        <meshStandardMaterial color={THEME.tractorAccent} roughness={0.45} />
      </mesh>
      <mesh
        ref={rearRightRef}
        position={[1.08, 0.78, 0.92]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow>
        <cylinderGeometry args={[0.78, 0.78, 0.44, 16]} />
        <meshStandardMaterial color="#1c1917" roughness={0.92} />
      </mesh>
      <mesh position={[1.31, 0.78, 0.92]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.38, 0.38, 0.04, 12]} />
        <meshStandardMaterial color={THEME.tractorAccent} roughness={0.45} />
      </mesh>

      <group ref={frontLeftPivotRef} position={[-0.92, 0.48, -1.24]}>
        <mesh
          ref={frontLeftWheelRef}
          rotation={[0, 0, Math.PI / 2]}
          castShadow>
          <cylinderGeometry args={[0.48, 0.48, 0.3, 14]} />
          <meshStandardMaterial color="#1c1917" roughness={0.92} />
        </mesh>
        <mesh position={[-0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 0.04, 10]} />
          <meshStandardMaterial color={THEME.tractorAccent} roughness={0.45} />
        </mesh>
      </group>
      <group ref={frontRightPivotRef} position={[0.92, 0.48, -1.24]}>
        <mesh
          ref={frontRightWheelRef}
          rotation={[0, 0, Math.PI / 2]}
          castShadow>
          <cylinderGeometry args={[0.48, 0.48, 0.3, 14]} />
          <meshStandardMaterial color="#1c1917" roughness={0.92} />
        </mesh>
        <mesh position={[0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.22, 0.22, 0.04, 10]} />
          <meshStandardMaterial color={THEME.tractorAccent} roughness={0.45} />
        </mesh>
      </group>
    </group>
  );
}

/** Diegetic 3D Field Signboard displaying unlock cost or Field Level & Crop. */
function FieldSignpost({
  field,
  position,
  rotY = 0,
}: {
  field: FieldProgressState;
  position: [number, number, number];
  rotY?: number;
}) {
  const tex = useMemo(() => {
    if (!field.unlocked) {
      return createSignTexture(
        `FIELD ${field.id}: LOCKED`,
        `UNLOCK: ${field.unlockCost} COINS`,
        '#451a03',
        '#f59e0b',
        '#fde68a',
        '#ffffff',
      );
    }
    return createSignTexture(
      `FIELD ${field.id} • LV.${field.level}`,
      field.cropLabel.toUpperCase(),
      '#14532d',
      '#4ade80',
      '#dcfce7',
      '#fef08a',
    );
  }, [field.id, field.unlocked, field.unlockCost, field.level, field.cropLabel]);

  useEffect(() => {
    return () => tex.dispose();
  }, [tex]);

  // Completely remove lock boards once a field is unlocked!
  if (field.unlocked) return null;

  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[-1.1, 0.85, 0]} castShadow>
        <boxGeometry args={[0.16, 1.7, 0.16]} />
        <meshStandardMaterial color="#59351c" roughness={0.9} />
      </mesh>
      <mesh position={[1.1, 0.85, 0]} castShadow>
        <boxGeometry args={[0.16, 1.7, 0.16]} />
        <meshStandardMaterial color="#59351c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.62, 0]} castShadow>
        <boxGeometry args={[2.9, 1.1, 0.14]} />
        <meshStandardMaterial color="#3b2412" roughness={0.88} />
      </mesh>
      <mesh position={[0, 1.62, 0.08]}>
        <planeGeometry args={[2.75, 0.98]} />
        <meshBasicMaterial map={tex} />
      </mesh>
      <mesh position={[0, 1.62, -0.08]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.75, 0.98]} />
        <meshBasicMaterial map={tex} />
      </mesh>
      {!field.unlocked && (
        <mesh position={[0, 0.04, 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.95, 1.3, 20]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} />
        </mesh>
      )}
    </group>
  );
}

/** Interactive 3D crop plots across 3 distinct fields (Vegetables & Wheat / Gandum). */
export const CropPlotsField = React.memo(function CropPlotsField({
  plots,
  plotsRef,
  fields,
  highlightedPlotIds,
  assistOnRef,
  playerPosRef,
  showFloatingPins,
}: {
  plots: CropPlotData[];
  plotsRef: MutableRefObject<CropPlotData[]>;
  fields: Record<FieldId, FieldProgressState>;
  highlightedPlotIds: number[];
  assistOnRef: MutableRefObject<boolean>;
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  showFloatingPins: boolean;
}) {
  const soilMaps = useMemo(() => getFarmSoilMaps(), []);
  const woodMaps = useMemo(() => getWoodMaps(), []);
  const foliageMaps = useMemo(() => getFoliageMaps(), []);

  return (
    <group>
      <FieldSignpost field={fields[1]} position={FIELD_DEFINITIONS[1].signPos} />
      <FieldSignpost field={fields[2]} position={FIELD_DEFINITIONS[2].signPos} />
      <FieldSignpost
        field={fields[3]}
        position={FIELD_DEFINITIONS[3].signPos}
        rotY={-Math.PI / 2}
      />

      {plots.map((plot) => {
        const field = fields[plot.fieldId];
        const locked = !field.unlocked;
        const isHighlighted = !locked && highlightedPlotIds.includes(plot.id);
        const soilColor = locked
          ? THEME.soilLocked
          : plot.stage === 0
            ? THEME.soilUntilled
            : plot.stage === 1 || plot.stage === 2
              ? THEME.soilTilled
              : THEME.soilWatered;

        return (
          <group key={plot.id} position={[plot.x, 0, plot.z]}>
            <mesh position={[0, 0.04, 0]} receiveShadow>
              <boxGeometry args={[4.42, 0.09, 4.42]} />
              <meshStandardMaterial
                color={
                  locked
                    ? '#6b5f52'
                    : isHighlighted
                      ? '#facc15'
                      : plot.stage === 4
                        ? '#d98a22'
                        : '#6c4d30'
                }
                map={woodMaps.map}
                bumpMap={woodMaps.bumpMap}
                bumpScale={0.025}
                emissive={
                  !locked && isHighlighted
                    ? '#eab308'
                    : !locked && plot.stage === 4
                      ? '#b45309'
                      : '#000000'
                }
                emissiveIntensity={
                  isHighlighted ? 0.38 : plot.stage === 4 ? 0.14 : 0
                }
                roughness={0.88}
              />
            </mesh>
            <mesh position={[0, 0.085, 0]} receiveShadow>
              <boxGeometry args={[4.06, 0.08, 4.06]} />
              <meshStandardMaterial
                color={soilColor}
                map={soilMaps.map}
                bumpMap={soilMaps.bumpMap}
                bumpScale={plot.stage >= 1 ? 0.08 : 0.045}
                roughness={plot.stage >= 3 ? 0.78 : 0.94}
              />
            </mesh>

            {locked &&
              [
                [-1.95, -1.95],
                [1.95, -1.95],
                [-1.95, 1.95],
                [1.95, 1.95],
              ].map(([sx, sz], idx) => (
                <mesh key={idx} position={[sx, 0.35, sz]} castShadow>
                  <cylinderGeometry args={[0.07, 0.08, 0.7, 8]} />
                  <meshStandardMaterial color="#6e4828" map={woodMaps.map} roughness={0.9} />
                </mesh>
              ))}

            {!locked &&
              plot.stage >= 1 &&
              [-1.2, -0.4, 0.4, 1.2].map((rz, idx) => (
                <mesh
                  key={idx}
                  position={[0, 0.145, rz]}
                  rotation={[0, 0, Math.PI / 2]}
                  receiveShadow>
                  <capsuleGeometry args={[0.145, 3.45, 6, 8]} />
                  <meshStandardMaterial
                    color={soilColor}
                    map={soilMaps.map}
                    bumpMap={soilMaps.bumpMap}
                    bumpScale={0.085}
                    roughness={plot.stage >= 3 ? 0.74 : 0.94}
                  />
                </mesh>
              ))}

            {/* Stage 2: Distinct Seedlings (Wheat shoots, Corn spires, Sugarcane cane shoots & Vegetable twin-leaves) */}
            {!locked &&
              plot.stage === 2 &&
              [-1.1, 0, 1.1].map((cx) =>
                [-1.1, 0, 1.1].map((cz) => (
                  <group key={`${cx}-${cz}`} position={[cx, 0.16, cz]}>
                    {plot.cropKind === 'wheat' ? (
                      <>
                        {[-0.08, 0, 0.08].map((ox, bIdx) => (
                          <mesh
                            key={bIdx}
                            position={[ox, 0.14, (bIdx - 1) * 0.04]}
                            rotation={[(bIdx - 1) * 0.12, 0, -ox * 1.6]}>
                            <cylinderGeometry args={[0.015, 0.026, 0.28, 5]} />
                            <meshStandardMaterial color="#84cc16" roughness={0.78} />
                          </mesh>
                        ))}
                      </>
                    ) : plot.cropKind === 'corn' ? (
                      <>
                        <mesh position={[0, 0.18, 0]}>
                          <cylinderGeometry args={[0.028, 0.042, 0.36, 6]} />
                          <meshStandardMaterial color="#3f8f29" roughness={0.78} />
                        </mesh>
                        <mesh position={[-0.1, 0.22, 0]} rotation={[0, 0, 0.72]} scale={[1.6, 0.24, 0.5]}>
                          <sphereGeometry args={[0.085, 6, 5]} />
                          <meshStandardMaterial color="#4ca632" roughness={0.76} />
                        </mesh>
                        <mesh position={[0.1, 0.24, 0]} rotation={[0, 0, -0.72]} scale={[1.6, 0.24, 0.5]}>
                          <sphereGeometry args={[0.085, 6, 5]} />
                          <meshStandardMaterial color="#357d24" roughness={0.76} />
                        </mesh>
                      </>
                    ) : plot.cropKind === 'sugarcane' ? (
                      <>
                        {[-0.07, 0.07].map((ox, cIdx) => (
                          <mesh key={cIdx} position={[ox, 0.2, cIdx === 0 ? -0.04 : 0.04]}>
                            <cylinderGeometry args={[0.032, 0.04, 0.4, 7]} />
                            <meshStandardMaterial color="#82b838" roughness={0.68} />
                          </mesh>
                        ))}
                      </>
                    ) : (
                      <>
                        <mesh position={[0, 0.08, 0]}>
                          <cylinderGeometry args={[0.026, 0.034, 0.16, 6]} />
                          <meshStandardMaterial color="#15803d" roughness={0.82} />
                        </mesh>
                        <mesh
                          position={[-0.09, 0.17, 0]}
                          rotation={[0.2, 0, 0.55]}
                          scale={[1.45, 0.32, 0.9]}>
                          <sphereGeometry args={[0.08, 8, 6]} />
                          <meshStandardMaterial color="#22c55e" roughness={0.74} />
                        </mesh>
                        <mesh
                          position={[0.09, 0.17, 0]}
                          rotation={[-0.2, 0, -0.55]}
                          scale={[1.45, 0.32, 0.9]}>
                          <sphereGeometry args={[0.08, 8, 6]} />
                          <meshStandardMaterial color="#16a34a" roughness={0.74} />
                        </mesh>
                      </>
                    )}
                  </group>
                )),
              )}

            {/* Stage 3: Distinct Growing Crops (Wheat, Corn, Sugarcane & Vegetables) */}
            {!locked &&
              plot.stage === 3 &&
              [-1.2, 0, 1.2].map((cx, ix) =>
                [-1.2, 0, 1.2].map((cz, iz) => (
                  <group key={`${cx}-${cz}`} position={[cx, 0.16, cz]}>
                    {plot.cropKind === 'wheat' ? (
                      <>
                        {[
                          {ox: -0.12, oz: -0.05, rz: 0.18, rx: -0.06},
                          {ox: 0.12, oz: -0.04, rz: -0.18, rx: -0.05},
                          {ox: 0.0, oz: 0.1, rz: 0.02, rx: 0.16},
                          {ox: 0.0, oz: -0.11, rz: -0.03, rx: -0.15},
                        ].map((st, sIdx) => (
                          <group
                            key={sIdx}
                            position={[st.ox, 0, st.oz]}
                            rotation={[st.rx, sIdx * 0.9, st.rz]}>
                            <mesh position={[0, 0.36, 0]}>
                              <cylinderGeometry args={[0.026, 0.046, 0.72, 6]} />
                              <meshStandardMaterial color="#65a30d" roughness={0.78} />
                            </mesh>
                            <mesh position={[0, 0.76, 0]} scale={[0.6, 1.35, 0.6]}>
                              <sphereGeometry args={[0.09, 6, 6]} />
                              <meshStandardMaterial color="#a3e635" roughness={0.74} />
                            </mesh>
                          </group>
                        ))}
                      </>
                    ) : plot.cropKind === 'corn' ? (
                      <>
                        <mesh position={[0, 0.48, 0]}>
                          <cylinderGeometry args={[0.042, 0.06, 0.96, 7]} />
                          <meshStandardMaterial color="#2f7a26" roughness={0.78} />
                        </mesh>
                        {[0, 1, 2, 3].map((li) => {
                          const ang = (li / 4) * Math.PI * 2 + 0.4;
                          return (
                            <mesh
                              key={li}
                              position={[
                                Math.cos(ang) * 0.2,
                                0.35 + (li % 2) * 0.28,
                                Math.sin(ang) * 0.2,
                              ]}
                              rotation={[Math.sin(ang) * 0.72, ang, -Math.cos(ang) * 0.72]}
                              scale={[1.55, 0.2, 0.46]}>
                              <sphereGeometry args={[0.17, 6, 5]} />
                              <meshStandardMaterial color="#3c8f2f" roughness={0.78} />
                            </mesh>
                          );
                        })}
                      </>
                    ) : plot.cropKind === 'sugarcane' ? (
                      <>
                        {[-0.12, 0, 0.12].map((ox, cIdx) => (
                          <group key={cIdx} position={[ox, 0, (cIdx - 1) * 0.08]}>
                            <mesh position={[0, 0.52, 0]}>
                              <cylinderGeometry args={[0.04, 0.048, 1.04, 7]} />
                              <meshStandardMaterial color="#6fa628" roughness={0.62} />
                            </mesh>
                            <mesh position={[0, 1.06, 0]} scale={[0.8, 1.2, 0.8]}>
                              <coneGeometry args={[0.16, 0.38, 6]} />
                              <meshStandardMaterial color="#3b8229" roughness={0.78} />
                            </mesh>
                          </group>
                        ))}
                      </>
                    ) : (
                      <>
                        {[0, 1, 2, 3, 4].map((li) => {
                          const ang = (li / 5) * Math.PI * 2 + 0.3;
                          return (
                            <mesh
                              key={li}
                              position={[
                                Math.cos(ang) * 0.18,
                                0.22,
                                Math.sin(ang) * 0.18,
                              ]}
                              rotation={[Math.sin(ang) * 0.45, ang, -Math.cos(ang) * 0.45]}
                              scale={[1.15, 0.34, 0.8]}>
                              <sphereGeometry args={[0.19, 8, 6]} />
                              <meshStandardMaterial color="#15803d" roughness={0.78} />
                            </mesh>
                          );
                        })}
                        {(ix + iz) % 3 === 2 && (
                          <mesh position={[0, 0.38, 0]}>
                            <cylinderGeometry args={[0.026, 0.03, 0.76, 6]} />
                            <meshStandardMaterial color="#784824" roughness={0.9} />
                          </mesh>
                        )}
                        <mesh position={[0, 0.28, 0]}>
                          <sphereGeometry args={[0.15, 8, 6]} />
                          <meshStandardMaterial color="#4ade80" roughness={0.74} />
                        </mesh>
                      </>
                    )}
                  </group>
                )),
              )}

            {/* Stage 4: Instantly Recognizable Ripe Vegetables (Tapered Carrots, Layered Cabbages & Staked Red Tomatoes) */}
            {!locked &&
              plot.stage === 4 &&
              plot.cropKind === 'vegetables' &&
              [-1.25, 0, 1.25].map((cx, ix) =>
                [-1.25, 0, 1.25].map((cz, iz) => {
                  const variety = (ix + iz) % 3; // 0 = Carrot, 1 = Cabbage, 2 = Staked Tomato Bush
                  return (
                    <group key={`${cx}-${cz}`} position={[cx, 0.14, cz]}>
                      {variety === 0 ? (
                        /* Natural Tapered Orange Carrot emerging from dark loam with feathery botanical fronds */
                        <>
                          <mesh position={[0, 0.14, 0]} rotation={[Math.PI, 0, 0]} castShadow>
                            <coneGeometry args={[0.175, 0.34, 10]} />
                            <meshStandardMaterial
                              color="#e06014"
                              bumpMap={soilMaps.bumpMap}
                              bumpScale={0.014}
                              roughness={0.56}
                            />
                          </mesh>
                          <mesh position={[0, 0.29, 0]} scale={[1.04, 0.46, 1.04]}>
                            <sphereGeometry args={[0.17, 10, 8]} />
                            <meshStandardMaterial color="#d45610" roughness={0.58} />
                          </mesh>
                          <mesh position={[0, 0.34, 0]} scale={[0.7, 0.3, 0.7]}>
                            <sphereGeometry args={[0.11, 8, 6]} />
                            <meshStandardMaterial color="#4a7c26" roughness={0.82} />
                          </mesh>
                          {[0, 1, 2, 3, 4].map((fi) => {
                            const ang = (fi / 5) * Math.PI * 2 + 0.35;
                            return (
                              <mesh
                                key={fi}
                                position={[
                                  Math.cos(ang) * 0.12,
                                  0.52,
                                  Math.sin(ang) * 0.12,
                                ]}
                                rotation={[
                                  Math.sin(ang) * 0.5,
                                  ang,
                                  -Math.cos(ang) * 0.5,
                                ]}
                                scale={[0.42, 1.55, 0.34]}
                                castShadow>
                                <sphereGeometry args={[0.16, 8, 6]} />
                                <meshStandardMaterial
                                  color={fi % 2 === 0 ? '#2e7d2b' : '#3d8f34'}
                                  map={foliageMaps.map}
                                  roughness={0.78}
                                />
                              </mesh>
                            );
                          })}
                        </>
                      ) : variety === 1 ? (
                        /* Natural Layered Cupped Cabbage with veined sage-emerald wrapper leaves & pale ribbed head */
                        <>
                          {[0, 1, 2, 3, 4, 5].map((li) => {
                            const ang = (li / 6) * Math.PI * 2;
                            return (
                              <mesh
                                key={li}
                                position={[
                                  Math.cos(ang) * 0.25,
                                  0.18,
                                  Math.sin(ang) * 0.25,
                                ]}
                                rotation={[
                                  Math.sin(ang) * 0.54,
                                  ang,
                                  -Math.cos(ang) * 0.54,
                                ]}
                                scale={[1.15, 0.34, 0.9]}
                                castShadow>
                                <sphereGeometry args={[0.21, 8, 6]} />
                                <meshStandardMaterial
                                  color={li % 2 === 0 ? '#246b32' : '#2e7d3c'}
                                  map={foliageMaps.map}
                                  bumpMap={foliageMaps.bumpMap}
                                  bumpScale={0.018}
                                  roughness={0.76}
                                />
                              </mesh>
                            );
                          })}
                          <mesh position={[0, 0.28, 0]} scale={[1.1, 0.9, 1.1]} castShadow>
                            <sphereGeometry args={[0.255, 12, 10]} />
                            <meshStandardMaterial
                              color="#7ec478"
                              map={foliageMaps.map}
                              bumpMap={foliageMaps.bumpMap}
                              bumpScale={0.02}
                              roughness={0.66}
                            />
                          </mesh>
                          <mesh position={[0, 0.37, 0]} scale={[0.88, 0.52, 0.88]}>
                            <sphereGeometry args={[0.16, 10, 8]} />
                            <meshStandardMaterial color="#c4e6b8" roughness={0.64} />
                          </mesh>
                        </>
                      ) : (
                        /* Natural Staked Tomato Vine Bush with textured foliage & glossy vine-ripened red tomatoes */
                        <>
                          <mesh position={[0, 0.46, 0]} castShadow>
                            <cylinderGeometry args={[0.026, 0.034, 0.92, 6]} />
                            <meshStandardMaterial color="#6e4422" map={woodMaps.map} roughness={0.9} />
                          </mesh>
                          <mesh position={[0, 0.42, 0]} scale={[1.12, 0.94, 1.12]} castShadow>
                            <dodecahedronGeometry args={[0.29, 1]} />
                            <meshStandardMaterial
                              color="#1e5c28"
                              map={foliageMaps.map}
                              bumpMap={foliageMaps.bumpMap}
                              bumpScale={0.03}
                              roughness={0.82}
                            />
                          </mesh>
                          {[
                            [-0.22, 0.38, 0.16, '#c92a2a'],
                            [0.22, 0.48, 0.14, '#d93626'],
                            [0.04, 0.62, -0.18, '#dc2626'],
                            [-0.14, 0.28, -0.18, '#e04826'],
                          ].map(([tx, ty, tz, tc], tIdx) => (
                            <group
                              key={tIdx}
                              position={[tx as number, ty as number, tz as number]}>
                              <mesh scale={[1.06, 0.92, 1.06]}>
                                <sphereGeometry args={[0.11, 10, 8]} />
                                <meshStandardMaterial
                                  color={tc as string}
                                  emissive="#7f1d1d"
                                  emissiveIntensity={0.08}
                                  roughness={0.24}
                                />
                              </mesh>
                              <mesh position={[0, 0.098, 0]} scale={[1.2, 0.3, 1.2]}>
                                <sphereGeometry args={[0.036, 6, 6]} />
                                <meshStandardMaterial color="#256322" roughness={0.78} />
                              </mesh>
                            </group>
                          ))}
                        </>
                      )}
                    </group>
                  );
                }),
              )}

            {/* Proximity-only Floating Countdown Timer Pin directly above actively growing crops (45s cycle) */}
            {!locked && plot.stage === 3 && showFloatingPins && (
              <FloatingTimerPin
                position={[0, 1.48, 0]}
                label={
                  plot.cropKind === 'wheat'
                    ? 'Wheat'
                    : plot.cropKind === 'corn'
                      ? 'Corn'
                      : plot.cropKind === 'sugarcane'
                        ? 'Ganna'
                        : 'Crop'
                }
                accent="crop"
                playerPosRef={playerPosRef}
                getWorldXZ={() => ({x: plot.x, z: plot.z})}
                maxDist={8.5}
                getState={() => {
                  const live = plotsRef.current.find((p) => p.id === plot.id);
                  const dur =
                    getConfig('cropGrowthSeconds') *
                    (assistOnRef.current ? 0.75 : 1);
                  return {
                    progress: live ? live.growProgress : plot.growProgress,
                    durationSec: dur,
                  };
                }}
              />
            )}

            {/* Stage 4: Tall Unmistakable Golden Wheat (Gandum) Sheaves with Arched Stalks, Segmented Ears & Awn Tips */}
            {!locked &&
              plot.stage === 4 &&
              plot.cropKind === 'wheat' &&
              [-1.25, 0, 1.25].map((cx) =>
                [-1.25, 0, 1.25].map((cz) => (
                  <group key={`${cx}-${cz}`} position={[cx, 0.15, cz]}>
                    {/* Golden straw waist tie band */}
                    <mesh position={[0, 0.36, 0]} rotation={[Math.PI / 2, 0, 0]}>
                      <torusGeometry args={[0.16, 0.026, 5, 10]} />
                      <meshStandardMaterial color="#b45309" roughness={0.85} />
                    </mesh>
                    {[
                      {ox: -0.15, oz: -0.06, rz: 0.18, rx: -0.08},
                      {ox: 0.15, oz: -0.05, rz: -0.18, rx: -0.06},
                      {ox: 0.0, oz: 0.14, rz: 0.03, rx: 0.18},
                      {ox: 0.0, oz: -0.14, rz: -0.03, rx: -0.18},
                    ].map((st, sIdx) => (
                      <group
                        key={sIdx}
                        position={[st.ox, 0, st.oz]}
                        rotation={[st.rx, sIdx * 1.1, st.rz]}>
                        <mesh position={[0, 0.48, 0]} castShadow>
                          <cylinderGeometry args={[0.034, 0.054, 0.96, 6]} />
                          <meshStandardMaterial color="#b88418" roughness={0.82} />
                        </mesh>
                        {/* Slender arching wheat flag leaf */}
                        <mesh position={[0.09, 0.56, 0]} rotation={[0, 0, -0.78]} scale={[0.35, 1.4, 0.16]}>
                          <sphereGeometry args={[0.12, 6, 5]} />
                          <meshStandardMaterial color="#a38224" roughness={0.82} />
                        </mesh>
                        {/* Textured plump golden wheat ear head */}
                        <mesh position={[0, 1.04, 0]} scale={[0.64, 1.68, 0.64]} castShadow>
                          <sphereGeometry args={[0.152, 8, 8]} />
                          <meshStandardMaterial
                            color="#e0a928"
                            map={foliageMaps.map}
                            bumpMap={foliageMaps.bumpMap}
                            bumpScale={0.028}
                            emissive="#b47b08"
                            emissiveIntensity={0.09}
                            roughness={0.64}
                          />
                        </mesh>
                        {/* Fine golden wheat awn crown tip */}
                        <mesh position={[0, 1.33, 0]}>
                          <coneGeometry args={[0.058, 0.28, 6]} />
                          <meshStandardMaterial color="#f5d97e" roughness={0.6} />
                        </mesh>
                      </group>
                    ))}
                  </group>
                )),
              )}

            {/* Stage 4 (Field 3): Unmistakable Tall Golden Corn (Makai) Stalks with Plump Golden Cobs, Green Husks & Tassels */}
            {!locked &&
              plot.stage === 4 &&
              plot.cropKind === 'corn' &&
              [-1.25, 0, 1.25].map((cx, ix) =>
                [-1.25, 0, 1.25].map((cz, iz) => (
                  <group
                    key={`${cx}-${cz}`}
                    position={[cx, 0.14, cz]}
                    rotation={[0, (ix * 2 + iz) * 0.9, 0]}>
                    {/* Sturdy tall green maize stalk */}
                    <mesh position={[0, 0.72, 0]} castShadow>
                      <cylinderGeometry args={[0.048, 0.072, 1.44, 8]} />
                      <meshStandardMaterial color="#2b6e24" roughness={0.82} />
                    </mesh>
                    {/* Arching broad ribbon corn leaves */}
                    {[0, 1, 2, 3].map((li) => {
                      const ang = (li / 4) * Math.PI * 2 + 0.35;
                      return (
                        <mesh
                          key={li}
                          position={[
                            Math.cos(ang) * 0.24,
                            0.42 + (li % 2) * 0.42,
                            Math.sin(ang) * 0.24,
                          ]}
                          rotation={[Math.sin(ang) * 0.78, ang, -Math.cos(ang) * 0.78]}
                          scale={[1.75, 0.18, 0.48]}
                          castShadow>
                          <sphereGeometry args={[0.2, 6, 5]} />
                          <meshStandardMaterial
                            color={li % 2 === 0 ? '#36802b' : '#429134'}
                            map={foliageMaps.map}
                            roughness={0.78}
                          />
                        </mesh>
                      );
                    })}
                    {/* 2 Plump Bright Golden Corn Cobs peeking from cupped green husks */}
                    {[
                      {side: 1, y: 0.68, rz: -0.44},
                      {side: -1, y: 0.96, rz: 0.42},
                    ].map((cob, cIdx) => (
                      <group
                        key={cIdx}
                        position={[cob.side * 0.14, cob.y, 0.04 * cob.side]}
                        rotation={[0.1, 0, cob.rz]}>
                        <mesh position={[0, -0.06, 0]} scale={[1.15, 0.72, 1.15]}>
                          <coneGeometry args={[0.105, 0.24, 8]} />
                          <meshStandardMaterial color="#4a9430" roughness={0.8} />
                        </mesh>
                        <mesh position={[0, 0.06, 0]} castShadow>
                          <capsuleGeometry args={[0.078, 0.22, 6, 10]} />
                          <meshStandardMaterial
                            color="#f5c224"
                            map={foliageMaps.map}
                            bumpMap={foliageMaps.bumpMap}
                            bumpScale={0.025}
                            emissive="#b47b08"
                            emissiveIntensity={0.12}
                            roughness={0.46}
                          />
                        </mesh>
                        {/* Fine golden-amber corn silk tuft at tip */}
                        <mesh position={[0, 0.22, 0]}>
                          <coneGeometry args={[0.036, 0.11, 6]} />
                          <meshStandardMaterial color="#d97706" roughness={0.86} />
                        </mesh>
                      </group>
                    ))}
                    {/* Feathery golden-brown maize crown tassel */}
                    <mesh position={[0, 1.54, 0]}>
                      <coneGeometry args={[0.085, 0.28, 6]} />
                      <meshStandardMaterial color="#d4a442" roughness={0.76} />
                    </mesh>
                  </group>
                )),
              )}

            {/* Stage 4 (Field 3): Lush Tall Segmented Sugarcane (Ganna) Clusters with Nodal Rings & Feathery Top Plumes */}
            {!locked &&
              plot.stage === 4 &&
              plot.cropKind === 'sugarcane' &&
              [-1.25, 0, 1.25].map((cx, ix) =>
                [-1.25, 0, 1.25].map((cz, iz) => (
                  <group
                    key={`${cx}-${cz}`}
                    position={[cx, 0.14, cz]}
                    rotation={[0, (ix + iz * 2) * 0.8, 0]}>
                    {[
                      {ox: -0.13, oz: -0.06, rz: 0.08, h: 1.62, col: '#84b830'},
                      {ox: 0.13, oz: -0.05, rz: -0.09, h: 1.54, col: '#95c43a'},
                      {ox: 0.0, oz: 0.13, rz: 0.04, h: 1.72, col: '#77ab29'},
                    ].map((cane, cIdx) => (
                      <group
                        key={cIdx}
                        position={[cane.ox, 0, cane.oz]}
                        rotation={[0.04 * (cIdx - 1), cIdx * 1.1, cane.rz]}>
                        {/* Glossy segmented bamboo-like sugar cane stalk */}
                        <mesh position={[0, cane.h * 0.5, 0]} castShadow>
                          <cylinderGeometry args={[0.048, 0.058, cane.h, 8]} />
                          <meshStandardMaterial
                            color={cane.col}
                            roughness={0.42}
                            metalness={0.06}
                          />
                        </mesh>
                        {/* Distinct dark bamboo-style cane growth node rings */}
                        {[0.34, 0.72, 1.1, 1.42].map((ny, nIdx) => (
                          <mesh
                            key={nIdx}
                            position={[0, ny, 0]}
                            rotation={[Math.PI / 2, 0, 0]}>
                            <torusGeometry args={[0.055, 0.012, 5, 10]} />
                            <meshStandardMaterial color="#466918" roughness={0.78} />
                          </mesh>
                        ))}
                        {/* Sweeping sword-like emerald crown leaves */}
                        {[0, 1, 2, 3].map((li) => {
                          const ang = (li / 4) * Math.PI * 2 + cIdx * 0.5;
                          return (
                            <mesh
                              key={li}
                              position={[
                                Math.cos(ang) * 0.22,
                                cane.h + 0.05,
                                Math.sin(ang) * 0.22,
                              ]}
                              rotation={[Math.sin(ang) * 0.72, ang, -Math.cos(ang) * 0.72]}
                              scale={[1.85, 0.15, 0.36]}>
                              <sphereGeometry args={[0.18, 6, 5]} />
                              <meshStandardMaterial
                                color={li % 2 === 0 ? '#2f7a26' : '#409132'}
                                map={foliageMaps.map}
                                roughness={0.76}
                              />
                            </mesh>
                          );
                        })}
                      </group>
                    ))}
                  </group>
                )),
              )}
          </group>
        );
      })}
    </group>
  );
});

const FRUIT_CANOPY_COLORS = {
  apple: {canopy: '#2b6e27', blossom: '#fecdd3'},
  mango: {canopy: '#235e28', blossom: '#fef08a'},
  banana: {canopy: '#438a2a', blossom: '#d9f99d'},
  orange: {canopy: '#2f7228', blossom: '#fff7ed'},
} as const;

/** Outer-canopy hanging fruit positions so vibrant Mangoes, Apples & Oranges stand out clearly from every angle. */
const FRUIT_OFFSETS: readonly [number, number, number][] = [
  [-1.36, 2.68, 0.98],
  [1.36, 2.82, 0.94],
  [-1.28, 3.02, -1.04],
  [1.3, 2.74, -1.02],
  [0.0, 2.58, 1.56],
  [0.0, 2.66, -1.52],
  [-1.58, 3.18, 0.04],
  [1.58, 3.24, -0.05],
  [-0.62, 3.92, 0.76],
  [0.64, 3.96, -0.72],
];

/** Single solid interactive Fruit Tree with natural branching limbs & realistic fruit models. */
function InteractiveFruitTree({
  tree,
  fruitTreesRef,
  assistOnRef,
  playerPosRef,
  showFloatingPins,
  highlighted,
}: {
  tree: FruitTreeData;
  fruitTreesRef: MutableRefObject<FruitTreeData[]>;
  assistOnRef: MutableRefObject<boolean>;
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  showFloatingPins: boolean;
  highlighted: boolean;
  [key: string]: any;
}) {
  const meta = FRUIT_CANOPY_COLORS[tree.kind];
  const bark = useMemo(() => getBarkMaps(), []);
  const foliage = useMemo(() => getFoliageMaps(), []);
  const soilMaps = useMemo(() => getFarmSoilMaps(), []);
  const ringColor = highlighted
    ? '#fde047'
    : tree.stage === 2
      ? '#4ade80'
      : tree.stage === 1
        ? '#38bdf8'
        : '#d97706';

  return (
    <RigidBody
      type="fixed"
      position={[tree.x, 0, tree.z]}
      colliders={false}
      name={`fruit-tree-${tree.id}`}>
      <CylinderCollider args={[1.8, 0.44]} position={[0, 1.8, 0]} />

      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.15, 1.5, 24]} />
        <meshBasicMaterial
          color={ringColor}
          transparent
          opacity={highlighted ? 0.95 : 0.65}
        />
      </mesh>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.15, 20]} />
        <meshStandardMaterial
          color={tree.stage === 0 ? '#8c6a48' : '#4a2e16'}
          map={soilMaps.map}
          bumpMap={soilMaps.bumpMap}
          bumpScale={0.05}
          roughness={0.94}
        />
      </mesh>

      {tree.kind === 'banana' ? (
        /* Natural Tropical Banana Tree with textured ribbed pseudostem, curved arching fronds & hanging banana bunches */
        <group>
          <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.2, 0.36, 3.1, 10]} />
            <meshStandardMaterial
              color="#667a32"
              map={bark.map}
              bumpMap={bark.bumpMap}
              bumpScale={0.035}
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0, 0.2, 0]} receiveShadow>
            <cylinderGeometry args={[0.32, 0.52, 0.42, 10]} />
            <meshStandardMaterial color="#516124" map={bark.map} roughness={0.92} />
          </mesh>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const ang = (i / 7) * Math.PI * 2;
            return (
              <group key={i} position={[0, 3.05, 0]} rotation={[0, ang, 0]}>
                <mesh
                  position={[0, 0.28, -0.7]}
                  rotation={[0.35, 0, 0]}
                  scale={[1, 0.14, 1.85]}
                  castShadow>
                  <sphereGeometry args={[0.45, 10, 8]} />
                  <meshStandardMaterial
                    color={meta.canopy}
                    map={foliage.map}
                    bumpMap={foliage.bumpMap}
                    bumpScale={0.025}
                    roughness={0.76}
                  />
                </mesh>
                <mesh
                  position={[0, 0.12, -1.65]}
                  rotation={[-0.35, 0, 0]}
                  scale={[0.85, 0.12, 1.65]}
                  castShadow>
                  <sphereGeometry args={[0.4, 10, 8]} />
                  <meshStandardMaterial
                    color="#4e9430"
                    map={foliage.map}
                    bumpMap={foliage.bumpMap}
                    bumpScale={0.025}
                    roughness={0.76}
                  />
                </mesh>
              </group>
            );
          })}
          {tree.stage === 1 && (
            <mesh position={[0.42, 2.55, 0.35]}>
              <sphereGeometry args={[0.2, 10, 8]} />
              <meshStandardMaterial color={meta.blossom} />
            </mesh>
          )}
          {tree.stage === 2 &&
            [
              [-0.64, 2.42, 0.56] as [number, number, number],
              [0.64, 2.42, 0.52] as [number, number, number],
              [-0.58, 2.38, -0.56] as [number, number, number],
              [0.58, 2.4, -0.54] as [number, number, number],
            ].map((pos, idx) => (
              <RealisticFruitItem key={idx} kind="banana" position={pos} />
            ))}
        </group>
      ) : (
        /* Natural Branching Orchard Tree with Furrowed Bark & Dappled Leaf-Cluster Canopy */
        <group>
          <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.2, 0.38, 3.0, 10]} />
            <meshStandardMaterial
              color="#7a5a3c"
              map={bark.map}
              bumpMap={bark.bumpMap}
              bumpScale={0.055}
              roughness={0.94}
            />
          </mesh>
          <mesh position={[0, 0.22, 0]} receiveShadow>
            <cylinderGeometry args={[0.34, 0.56, 0.44, 10]} />
            <meshStandardMaterial color="#664a30" map={bark.map} bumpMap={bark.bumpMap} bumpScale={0.05} roughness={0.95} />
          </mesh>
          {/* Visible spreading furrowed wooden branches */}
          <mesh position={[-0.55, 2.7, 0.2]} rotation={[0.18, 0, 0.65]}>
            <cylinderGeometry args={[0.075, 0.14, 1.25, 8]} />
            <meshStandardMaterial color="#7a5a3c" map={bark.map} roughness={0.92} />
          </mesh>
          <mesh position={[0.55, 2.75, -0.2]} rotation={[-0.18, 0, -0.65]}>
            <cylinderGeometry args={[0.075, 0.14, 1.25, 8]} />
            <meshStandardMaterial color="#7a5a3c" map={bark.map} roughness={0.92} />
          </mesh>
          <mesh position={[0.05, 2.75, 0.52]} rotation={[0.55, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.12, 1.15, 8]} />
            <meshStandardMaterial color="#7a5a3c" map={bark.map} roughness={0.92} />
          </mesh>

          {/* Multi-Cluster Dappled Leafy Orchard Canopy (textured foliage + bump + deep underside shade) */}
          <group position={[0, 3.35, 0]}>
            <mesh scale={[1.14, 0.88, 1.14]} castShadow receiveShadow>
              <dodecahedronGeometry args={[1.4, 2]} />
              <meshStandardMaterial
                color={meta.canopy}
                map={foliage.map}
                bumpMap={foliage.bumpMap}
                bumpScale={0.055}
                roughness={0.86}
              />
            </mesh>
            <mesh position={[-0.95, -0.28, 0.4]} receiveShadow>
              <dodecahedronGeometry args={[1.04, 1]} />
              <meshStandardMaterial
                color="#20521e"
                map={foliage.map}
                bumpMap={foliage.bumpMap}
                bumpScale={0.05}
                roughness={0.88}
              />
            </mesh>
            <mesh position={[0.95, -0.22, -0.35]} receiveShadow>
              <dodecahedronGeometry args={[1.08, 1]} />
              <meshStandardMaterial
                color="#33782a"
                map={foliage.map}
                bumpMap={foliage.bumpMap}
                bumpScale={0.05}
                roughness={0.86}
              />
            </mesh>
            <mesh position={[0, 0.58, 0]}>
              <dodecahedronGeometry args={[0.95, 1]} />
              <meshStandardMaterial
                color="#468c34"
                map={foliage.map}
                bumpMap={foliage.bumpMap}
                bumpScale={0.05}
                roughness={0.84}
              />
            </mesh>
            {[
              [-1.32, 0.16, -0.45],
              [1.34, 0.14, 0.48],
              [0.35, 0.88, -0.28],
              [-0.45, -0.34, 1.12],
            ].map(([lx, ly, lz], idx) => (
              <mesh key={idx} position={[lx, ly, lz]}>
                <dodecahedronGeometry args={[0.56, 1]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? '#478f34' : meta.canopy}
                  map={foliage.map}
                  bumpMap={foliage.bumpMap}
                  bumpScale={0.045}
                  roughness={0.86}
                />
              </mesh>
            ))}
          </group>

          {tree.stage === 1 &&
            FRUIT_OFFSETS.slice(0, 4).map(([fx, fy, fz], idx) => (
              <mesh key={idx} position={[fx, fy, fz]}>
                <sphereGeometry args={[0.13, 8, 8]} />
                <meshStandardMaterial color={meta.blossom} />
              </mesh>
            ))}

          {tree.stage === 2 &&
            FRUIT_OFFSETS.map((pos, idx) => (
              <RealisticFruitItem key={idx} kind={tree.kind} position={pos} />
            ))}
        </group>
      )}

      {/* Proximity-only Floating Countdown Timer Pin above watering/regrowing Fruit Trees (2m / 120s cycle) */}
      {tree.stage === 1 && showFloatingPins && (
        <FloatingTimerPin
          position={[0, 4.85, 0]}
          label={tree.kind.charAt(0).toUpperCase() + tree.kind.slice(1)}
          accent="tree"
          playerPosRef={playerPosRef}
          getWorldXZ={() => ({x: tree.x, z: tree.z})}
          maxDist={9.2}
          getState={() => {
            const live = fruitTreesRef.current.find((t) => t.id === tree.id);
            const dur =
              getConfig('treeGrowthSeconds') * (assistOnRef.current ? 0.75 : 1);
            return {
              progress: live ? live.growProgress : tree.growProgress,
              durationSec: dur,
            };
          }}
        />
      )}
    </RigidBody>
  );
}

/** Scenic Orchard / Baagh grove (Lv.6) + Circular Fruit Bagh pure fruit trees (Lv.16). */
export const FruitOrchard = React.memo(function FruitOrchard({
  trees,
  fruitTreesRef,
  assistOnRef,
  playerPosRef,
  showFloatingPins,
  highlightedTreeId,
  unlocked,
  circularBaghUnlocked = false,
}: {
  trees: FruitTreeData[];
  fruitTreesRef: MutableRefObject<FruitTreeData[]>;
  assistOnRef: MutableRefObject<boolean>;
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  showFloatingPins: boolean;
  highlightedTreeId: number | null;
  unlocked: boolean;
  circularBaghUnlocked?: boolean;
}) {
  const baaghSignTex = useMemo(
    () =>
      createSignTexture(
        unlocked ? 'ORCHARD (BAAGH)' : 'ORCHARD (BAAGH): LOCKED',
        unlocked
          ? 'WATER & PICK FRESH FRUITS'
          : `UNLOCK AT LEVEL ${LEVEL_UNLOCKS.orchard}`,
        unlocked ? '#14532d' : '#451a03',
        unlocked ? '#4ade80' : '#f59e0b',
        '#fef3c7',
        '#fde047',
      ),
    [unlocked],
  );

  useEffect(() => {
    return () => baaghSignTex.dispose();
  }, [baaghSignTex]);

  return (
    <group>
      {/* Orchard / Baagh lock board — completely removed once unlocked at Level 6! */}
      {!unlocked && (
        <group position={[5.6, 0, -10.5]} rotation={[0, 0.35, 0]}>
          <mesh position={[0, 0.88, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.1, 1.76, 8]} />
            <meshStandardMaterial color="#59351c" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.65, 0]} castShadow>
            <boxGeometry args={[2.9, 1.05, 0.14]} />
            <meshStandardMaterial color="#3b2412" />
          </mesh>
          <mesh position={[0, 1.65, 0.08]}>
            <planeGeometry args={[2.76, 0.94]} />
            <meshBasicMaterial map={baaghSignTex} />
          </mesh>
          <mesh position={[0, 1.65, -0.08]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.76, 0.94]} />
            <meshBasicMaterial map={baaghSignTex} />
          </mesh>
        </group>
      )}

      {trees.map((tree) => {
        const isCircularTree = tree.id >= 8;
        const canUse = isCircularTree ? circularBaghUnlocked : unlocked;
        return (
          <InteractiveFruitTree
            key={tree.id}
            tree={
              isCircularTree
                ? tree
                : unlocked
                  ? tree
                  : {...tree, stage: 0}
            }
            fruitTreesRef={fruitTreesRef}
            assistOnRef={assistOnRef}
            playerPosRef={playerPosRef}
            showFloatingPins={showFloatingPins && canUse}
            highlighted={canUse && tree.id === highlightedTreeId}
          />
        );
      })}
    </group>
  );
});

interface AnimalSpec {
  id: string;
  kind: 'chicken' | 'dog' | 'cow' | 'buffalo' | 'goat' | 'sheep';
  homeX: number;
  homeZ: number;
  roamRadius: number;
  color: string;
  speed: number;
}

const ANIMAL_SPECS: readonly AnimalSpec[] = [
  // Hens residing in & around the shifted Chicken Coop (-17, -35.0) + Courtyard
  {id: 'hen-1', kind: 'chicken', homeX: -17.8, homeZ: -33.0, roamRadius: 2.3, color: '#fff7ed', speed: 1.45},
  {id: 'hen-2', kind: 'chicken', homeX: -15.8, homeZ: -33.3, roamRadius: 2.3, color: '#d97706', speed: 1.55},
  {id: 'hen-3', kind: 'chicken', homeX: -12.5, homeZ: -5.5, roamRadius: 4.5, color: '#fef3c7', speed: 1.4},
  // Friendly roaming village, meadow & forest trail dogs
  {id: 'dog-1', kind: 'dog', homeX: -7, homeZ: -10, roamRadius: 6.5, color: '#b45309', speed: 2.2},
  {id: 'dog-2', kind: 'dog', homeX: 2.5, homeZ: -9.5, roamRadius: 6.0, color: '#d97706', speed: 2.3},
  {id: 'dog-3', kind: 'dog', homeX: -28, homeZ: 27, roamRadius: 8.0, color: '#78350f', speed: 2.15},
  {id: 'dog-4', kind: 'dog', homeX: 45, homeZ: 25, roamRadius: 7.5, color: '#a16207', speed: 2.25},
  {id: 'dog-5', kind: 'dog', homeX: -24, homeZ: -52, roamRadius: 8.5, color: '#92400e', speed: 2.3},
  {id: 'dog-6', kind: 'dog', homeX: -52, homeZ: -74, roamRadius: 7.0, color: '#57534e', speed: 2.2},
  {id: 'dog-7', kind: 'dog', homeX: -62, homeZ: 24, roamRadius: 7.5, color: '#c27834', speed: 2.15},
  // Cows residing at the Cow Shed & east pasture
  {id: 'cow-1', kind: 'cow', homeX: -32.2, homeZ: -16.8, roamRadius: 3.4, color: '#7c2d12', speed: 1.35},
  {id: 'cow-2', kind: 'cow', homeX: -31.8, homeZ: -19.8, roamRadius: 3.4, color: '#292524', speed: 1.3},
  {id: 'cow-3', kind: 'cow', homeX: 48, homeZ: -20, roamRadius: 8, color: '#7c2d12', speed: 1.45},
  // Water Buffaloes
  {id: 'buffalo-1', kind: 'buffalo', homeX: 15, homeZ: 14, roamRadius: 4.5, color: '#27272a', speed: 1.3},
  {id: 'buffalo-2', kind: 'buffalo', homeX: -38, homeZ: 23, roamRadius: 8, color: '#27272a', speed: 1.3},
  // Goats
  {id: 'goat-1', kind: 'goat', homeX: 15, homeZ: 6.5, roamRadius: 4.5, color: '#f5f5f4', speed: 1.75},
  {id: 'goat-2', kind: 'goat', homeX: 48, homeZ: 22, roamRadius: 7, color: '#d6d3d1', speed: 1.7},
  // Woolly Sheep residing in & around the shifted Sheep Pen (-1, -35.5)
  {id: 'sheep-1', kind: 'sheep', homeX: -2.2, homeZ: -34.1, roamRadius: 2.5, color: '#fafaf9', speed: 1.45},
  {id: 'sheep-2', kind: 'sheep', homeX: 0.4, homeZ: -34.3, roamRadius: 2.5, color: '#fafaf9', speed: 1.4},
];

/** Single physics-backed roaming farm animal using smooth anatomical 3D models. */
function RoamingAnimal({
  spec,
  paused,
  producingHomeId,
  animalHomesRef,
  assistOnRef,
  playerPosRef,
  showFloatingPins,
}: {
  spec: AnimalSpec;
  paused: boolean;
  producingHomeId: AnimalHomeId | null;
  animalHomesRef: MutableRefObject<Record<AnimalHomeId, AnimalHomeState>>;
  assistOnRef: MutableRefObject<boolean>;
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  showFloatingPins: boolean;
  [key: string]: any;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const visualRef = useRef<THREE.Group>(null);
  const ai = useRef({
    rotY: Math.random() * Math.PI * 2,
    waitTimer: 1 + Math.random() * 2,
    walkTimer: 0,
    targetX: spec.homeX,
    targetZ: spec.homeZ,
    moving: false,
  });
  const [isWalking, setIsWalking] = useState(false);

  useFrame((_, delta) => {
    if (paused) return;
    const body = bodyRef.current;
    const vis = visualRef.current;
    if (!body || !vis || !isBodyAlive(body)) return;

    const dt = Math.min(delta, 0.05);
    const t = body.translation();
    // Update live position registry (zero allocation) for proximity animal sounds
    const entry = ANIMAL_LIVE_POSITIONS[spec.id];
    if (entry) {
      entry.x = t.x;
      entry.z = t.z;
    } else {
      const created: LiveAnimalPos = {
        id: spec.id,
        kind: spec.kind,
        x: t.x,
        z: t.z,
        lastCallTime: -10,
      };
      ANIMAL_LIVE_POSITIONS[spec.id] = created;
      ANIMAL_LIVE_LIST.push(created);
    }

    const state = ai.current;

    if (state.waitTimer > 0) {
      state.waitTimer -= dt;
      const vel = body.linvel();
      entityVelScratch.x = 0;
      entityVelScratch.y = vel.y;
      entityVelScratch.z = 0;
      body.setLinvel(entityVelScratch, true);
      if (state.moving) {
        state.moving = false;
        setIsWalking(false);
      }
      if (state.waitTimer <= 0) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 2 + Math.random() * spec.roamRadius;
        let tx = spec.homeX + Math.cos(ang) * dist;
        let tz = spec.homeZ + Math.sin(ang) * dist;
        const westLimit = getRiverWestEdge(tz) - 2.4;
        const eastLimit = getRiverEastEdge(tz) + 2.4;
        if (spec.homeX < 29.5) {
          tx = Math.min(tx, westLimit);
        } else {
          tx = Math.max(tx, eastLimit);
        }
        tx = THREE.MathUtils.clamp(
          tx,
          -(WORLD_HALF_EXTENT - 6),
          WORLD_HALF_EXTENT - 6,
        );
        tz = THREE.MathUtils.clamp(tz, -96, 50);
        state.targetX = tx;
        state.targetZ = tz;
        state.walkTimer = 3.5 + Math.random() * 3;
      }
      return;
    }

    state.walkTimer -= dt;
    let dx = state.targetX - t.x;
    let dz = state.targetZ - t.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.7 || state.walkTimer <= 0) {
      state.waitTimer = 1.8 + Math.random() * 2.8;
      return;
    }

    dx /= dist;
    dz /= dist;

    for (let i = 0; i < WORLD_LAYOUT.obstacles.length; i++) {
      const obs = WORLD_LAYOUT.obstacles[i];
      const ox = t.x - obs.x;
      const oz = t.z - obs.z;
      const od = Math.hypot(ox, oz);
      if (od < obs.radius + 1.4 && od > 0.01) {
        dx += (ox / od) * 1.3;
        dz += (oz / od) * 1.3;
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
    state.rotY += THREE.MathUtils.clamp(turn, -4 * dt, 4 * dt);

    const vel = body.linvel();
    entityVelScratch.x = dx * spec.speed;
    entityVelScratch.y = vel.y;
    entityVelScratch.z = dz * spec.speed;
    body.setLinvel(entityVelScratch, true);
    vis.rotation.y = state.rotY;

    if (!state.moving) {
      state.moving = true;
      setIsWalking(true);
    }
  });

  const isLarge = spec.kind === 'cow' || spec.kind === 'buffalo';
  const colRadius = isLarge ? 0.56 : spec.kind === 'chicken' ? 0.25 : 0.38;
  const colHalfH = isLarge ? 0.52 : spec.kind === 'chicken' ? 0.22 : 0.34;

  return (
    <RigidBody
      ref={bodyRef}
      type="dynamic"
      position={[spec.homeX, 0.1, spec.homeZ]}
      colliders={false}
      mass={isLarge ? 4.5 : 1.2}
      lockRotations
      linearDamping={0.4}
      name={spec.id}>
      <CapsuleCollider
        args={[colHalfH, colRadius]}
        position={[0, colHalfH + colRadius, 0]}
        friction={0}
      />
      <group ref={visualRef}>
        {spec.kind === 'cow' ? (
          <SmoothCowModel spotColor={spec.color} moving={isWalking} />
        ) : spec.kind === 'buffalo' ? (
          <SmoothBuffaloModel moving={isWalking} />
        ) : spec.kind === 'sheep' ? (
          <SmoothSheepModel moving={isWalking} />
        ) : spec.kind === 'goat' ? (
          <SmoothGoatModel color={spec.color} moving={isWalking} />
        ) : spec.kind === 'dog' ? (
          <SmoothDogModel color={spec.color} moving={isWalking} />
        ) : (
          <SmoothHenModel color={spec.color} moving={isWalking} />
        )}
      </group>

      {/* Proximity-only Floating Countdown Timer Pin directly above Cows, Chickens & Sheep while actively processing (1m 30s) */}
      {producingHomeId && showFloatingPins && (
        <FloatingTimerPin
          position={[
            0,
            spec.kind === 'cow' ? 2.25 : spec.kind === 'sheep' ? 1.55 : 1.12,
            0,
          ]}
          label={
            producingHomeId === 'cowShed'
              ? 'Milk'
              : producingHomeId === 'chickenCoop'
                ? 'Eggs'
                : 'Sheep'
          }
          accent={
            producingHomeId === 'cowShed'
              ? 'cow'
              : producingHomeId === 'chickenCoop'
                ? 'chicken'
                : 'sheep'
          }
          playerPosRef={playerPosRef}
          getWorldXZ={() => {
            const livePos = ANIMAL_LIVE_POSITIONS[spec.id];
            return livePos
              ? {x: livePos.x, z: livePos.z}
              : {x: spec.homeX, z: spec.homeZ};
          }}
          maxDist={9.5}
          getState={() => {
            const live = animalHomesRef.current[producingHomeId];
            const dur =
              getConfig('cowProcessSeconds') * (assistOnRef.current ? 0.75 : 1);
            return {
              progress: live ? live.progress : 0,
              durationSec: dur,
            };
          }}
        />
      )}
    </RigidBody>
  );
}

/** Collection of roaming solid farm animals unlocked progressively by Farmer Level. */
export const FarmAnimals = React.memo(function FarmAnimals({
  paused,
  playerLevel,
  animalHomes,
  animalHomesRef,
  assistOnRef,
  playerPosRef,
  showFloatingPins,
}: {
  paused: boolean;
  playerLevel: number;
  animalHomes: Record<AnimalHomeId, AnimalHomeState>;
  animalHomesRef: MutableRefObject<Record<AnimalHomeId, AnimalHomeState>>;
  assistOnRef: MutableRefObject<boolean>;
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  showFloatingPins: boolean;
}) {
  const visibleSpecs = useMemo(
    () =>
      ANIMAL_SPECS.filter((spec) => {
        if (spec.kind === 'cow') return playerLevel >= LEVEL_UNLOCKS.cow;
        if (spec.kind === 'chicken') return playerLevel >= LEVEL_UNLOCKS.chicken;
        if (spec.kind === 'sheep') return playerLevel >= LEVEL_UNLOCKS.sheep;
        if (spec.kind === 'buffalo' || spec.kind === 'goat') {
          return playerLevel >= LEVEL_UNLOCKS.cow;
        }
        return true; // Friendly farm dog is always in the courtyard
      }),
    [playerLevel],
  );

  return (
    <group>
      {visibleSpecs.map((spec) => {
        // Tie pen cows (cow-1/2), coop hens (hen-1/2), and pen sheep (sheep-1/2) to live production countdown pins
        let producingHomeId: AnimalHomeId | null = null;
        if (
          (spec.id === 'cow-1' || spec.id === 'cow-2') &&
          animalHomes.cowShed.stage === 1
        ) {
          producingHomeId = 'cowShed';
        } else if (
          (spec.id === 'hen-1' || spec.id === 'hen-2') &&
          animalHomes.chickenCoop.stage === 1
        ) {
          producingHomeId = 'chickenCoop';
        } else if (
          (spec.id === 'sheep-1' || spec.id === 'sheep-2') &&
          animalHomes.sheepPen.stage === 1
        ) {
          producingHomeId = 'sheepPen';
        }
        return (
          <RoamingAnimal
            key={spec.id}
            spec={spec}
            paused={paused}
            producingHomeId={producingHomeId}
            animalHomesRef={animalHomesRef}
            assistOnRef={assistOnRef}
            playerPosRef={playerPosRef}
            showFloatingPins={showFloatingPins}
          />
        );
      })}
    </group>
  );
});

interface VillagerSpec {
  id: string;
  waypoints: readonly [number, number][];
  skinColor: string;
  kurtaColor: string;
  pantsColor: string;
  capColor: string;
  scarfColor: string;
  tool: CharacterHeldProp;
  scale: number;
  speed: number;
  /** Optional assigned farming field so this farmhand actively faces & tends crops with particle feedback. */
  farmFieldId?: FieldId;
}

const VILLAGER_SPECS: readonly VillagerSpec[] = [
  // Collaborative Field 1 Farmhand A: hoeing & tending the West vegetable rows alongside Tariq
  {
    id: 'npc-field1',
    waypoints: [
      [-19.2, 9.5],
      [-19.2, 15.5],
      [-12.3, 18.4],
      [-7.1, 18.4],
    ],
    skinColor: '#c98e63',
    kurtaColor: '#0f766e',
    pantsColor: '#f5f5f4',
    capColor: '#fde68a',
    scarfColor: '#f59e0b',
    tool: 'hoe',
    scale: 0.98,
    speed: 1.95,
    farmFieldId: 1,
  },
  // Collaborative Field 1 Farmhand B: watering & caring for vegetables along the north/center lane
  {
    id: 'npc-field1-waterer',
    waypoints: [
      [-17.2, 6.8],
      [-12.3, 6.8],
      [-7.1, 6.8],
      [-9.7, 12.5],
    ],
    skinColor: '#d49a6e',
    kurtaColor: '#1e6b43',
    pantsColor: '#f5efe2',
    capColor: '#fef3c7',
    scarfColor: '#38bdf8',
    tool: 'water',
    scale: 0.95,
    speed: 1.85,
    farmFieldId: 1,
  },
  // Collaborative Field 2 Farmhand: tending Golden Wheat rows between Field 1 & Field 2
  {
    id: 'npc-field2-helper',
    waypoints: [
      [-3.4, 9.5],
      [-3.4, 15.5],
      [-3.4, 21.5],
      [2.1, 12.5],
      [6.8, 15.5],
      [6.8, 9.5],
    ],
    skinColor: '#c4895e',
    kurtaColor: '#a16207',
    pantsColor: '#f1f5f9',
    capColor: '#fde68a',
    scarfColor: '#4ade80',
    tool: 'seeds',
    scale: 0.99,
    speed: 1.9,
    farmFieldId: 2,
  },
  // Orchard caretaker walking & tending around Apple/Mango/Orange trees
  {
    id: 'npc-orchard',
    waypoints: [
      [5.2, -13.5],
      [11.5, -13.2],
      [14.2, -16.5],
      [9.5, -19.0],
    ],
    skinColor: '#d9a47c',
    kurtaColor: '#b91c1c',
    pantsColor: '#e7e5e4',
    capColor: '#fef3c7',
    scarfColor: '#fbbf24',
    tool: 'water',
    scale: 0.94,
    speed: 1.8,
  },
  // Market & Farm Path Villager carrying woven produce basket
  {
    id: 'npc-market-basket',
    waypoints: [
      [8.2, -2.6],
      [14.5, -2.6],
      [12.0, 7.5],
      [-2.0, 1.8],
    ],
    skinColor: '#bd8358',
    kurtaColor: '#1d4ed8',
    pantsColor: '#f1f5f9',
    capColor: '#ffffff',
    scarfColor: '#38bdf8',
    tool: 'basket',
    scale: 1.02,
    speed: 2.0,
  },
  // Farmhouse lane stroller carrying fresh fruit basket
  {
    id: 'npc-lane-stroller',
    waypoints: [
      [-6.0, 1.2],
      [4.0, 1.2],
      [12.0, 16.0],
      [12.0, 34.0],
    ],
    skinColor: '#d8a27a',
    kurtaColor: '#9333ea',
    pantsColor: '#fef3c7',
    capColor: '#fde68a',
    scarfColor: '#f472b6',
    tool: 'basket',
    scale: 0.95,
    speed: 1.85,
  },
  // South Banana/Orange orchard helper (open meadow path south of the wooden field fence)
  {
    id: 'npc-south-trees',
    waypoints: [
      [-16.5, 28.0],
      [-9.5, 28.0],
      [-2.5, 28.0],
      [-9.5, 31.2],
    ],
    skinColor: '#d49a6e',
    kurtaColor: '#15803d',
    pantsColor: '#fef3c7',
    capColor: '#f59e0b',
    scarfColor: '#4ade80',
    tool: 'sickle',
    scale: 0.96,
    speed: 1.85,
  },
  // East Riverside Field 3 Farmhand A: tending riverside crops & soil rows
  {
    id: 'npc-east-field',
    waypoints: [
      [44.5, -10.0],
      [44.5, 8.0],
      [44.5, 14.0],
      [50.0, 11.0],
      [55.4, 8.0],
    ],
    skinColor: '#c4895e',
    kurtaColor: '#7c2d12',
    pantsColor: '#f5f5f4',
    capColor: '#fde047',
    scarfColor: '#ea580c',
    tool: 'hoe',
    scale: 1.0,
    speed: 1.9,
    farmFieldId: 3,
  },
  // East Riverside Field 3 Farmhand B: carrying sickle & tending east harvest border
  {
    id: 'npc-east-field-harvester',
    waypoints: [
      [55.4, -10.0],
      [50.0, -7.2],
      [55.4, 14.0],
      [50.0, 16.5],
    ],
    skinColor: '#d2976b',
    kurtaColor: '#0369a1',
    pantsColor: '#fef3c7',
    capColor: '#ffffff',
    scarfColor: '#f59e0b',
    tool: 'sickle',
    scale: 0.96,
    speed: 1.85,
    farmFieldId: 3,
  },
  // Royal Garden Flower Gardener tending beds & strolling by lotus ponds (shifted +12m East with Royal Garden)
  {
    id: 'npc-garden-flowers',
    waypoints: [
      [81.0, -1.2],
      [86.0, -8.5],
      [95.5, -1.2],
      [86.0, 8.5],
    ],
    skinColor: '#d69c70',
    kurtaColor: '#be185d',
    pantsColor: '#fdf2f8',
    capColor: '#fef3c7',
    scarfColor: '#fbbf24',
    tool: 'water',
    scale: 0.95,
    speed: 1.75,
  },
  // Royal Garden Mango Collector carrying woven mango basket (shifted +12m East with Royal Garden)
  {
    id: 'npc-garden-mangoes',
    waypoints: [
      [80.0, -21.0],
      [98.0, -21.0],
      [98.0, 19.0],
      [80.0, 19.0],
    ],
    skinColor: '#c08458',
    kurtaColor: '#047857',
    pantsColor: '#f5f5f4',
    capColor: '#fde047',
    scarfColor: '#f59e0b',
    tool: 'basket',
    scale: 1.0,
    speed: 1.8,
  },
  // Coastal Beach Fisherman strolling along open dry golden sand west of Bandargah pier (clear of rocks & water)
  {
    id: 'npc-beach-angler',
    waypoints: [
      [-10.0, 71.5],
      [2.0, 71.5],
      [2.0, 74.8],
      [-10.0, 74.8],
    ],
    skinColor: '#b97e52',
    kurtaColor: '#0369a1',
    pantsColor: '#f1f5f9',
    capColor: '#fef3c7',
    scarfColor: '#38bdf8',
    tool: 'fishingRod',
    scale: 1.0,
    speed: 1.5,
  },
  // Beach Stroller walking on open golden sand well EAST of the winding river & well clear of shoreline rocks/water
  {
    id: 'npc-beach-stroller',
    waypoints: [
      [48.0, 69.5],
      [64.0, 69.5],
      [64.0, 74.8],
      [48.0, 74.8],
    ],
    skinColor: '#d9a47c',
    kurtaColor: '#ea580c',
    pantsColor: '#fffbeb',
    capColor: '#fde68a',
    scarfColor: '#facc15',
    tool: 'basket',
    scale: 0.96,
    speed: 1.7,
  },
  // Desi Bazaar Visitor strolling between spice, fruit & pottery stalls
  {
    id: 'npc-bazaar-shopper1',
    waypoints: [
      [-69.0, -5.5],
      [-94.0, -5.5],
      [-94.0, 6.0],
      [-69.0, 6.0],
    ],
    skinColor: '#c98e63',
    kurtaColor: '#0284c7',
    pantsColor: '#fef3c7',
    capColor: '#ffffff',
    scarfColor: '#f59e0b',
    tool: 'basket',
    scale: 0.97,
    speed: 1.75,
  },
  // Desi Bazaar Visitor strolling around the fountain & sweet stalls
  {
    id: 'npc-bazaar-shopper2',
    waypoints: [
      [-93.0, 5.2],
      [-71.0, 5.2],
      [-71.0, -5.2],
      [-93.0, -5.2],
    ],
    skinColor: '#d8a27a',
    kurtaColor: '#be185d',
    pantsColor: '#f5f5f4',
    capColor: '#fde68a',
    scarfColor: '#facc15',
    tool: 'basket',
    scale: 0.94,
    speed: 1.65,
  },
  // Chai Dhaba & Chaupal Villager carrying fresh produce between Bazaar & Dhaba
  {
    id: 'npc-dhaba-guest',
    waypoints: [
      [-105.0, -2.0],
      [-115.0, -4.5],
      [-124.0, -2.5],
      [-124.0, 4.5],
    ],
    skinColor: '#c98e63',
    kurtaColor: '#0f766e',
    pantsColor: '#fef3c7',
    capColor: '#fde68a',
    scarfColor: '#fb923c',
    tool: 'basket',
    scale: 0.98,
    speed: 1.7,
  },
  // Grain & Produce Yard Helper walking between the Produce Corner & Chaupal
  {
    id: 'npc-grain-helper',
    waypoints: [
      [-108.0, 7.2],
      [-122.0, 7.2],
      [-123.5, 2.0],
      [-108.0, 2.0],
    ],
    skinColor: '#bd8358',
    kurtaColor: '#b45309',
    pantsColor: '#f1f5f9',
    capColor: '#ffffff',
    scarfColor: '#22c55e',
    tool: 'seeds',
    scale: 1.0,
    speed: 1.65,
  },
];

/** Single solid friendly village/farming NPC walking, facing plots & actively tending crops alongside Tariq. */
function FriendlyVillagerNPC({
  spec,
  paused,
  plotsRef,
  fieldsRef,
  particleRef,
  playerLevel,
}: {
  spec: VillagerSpec;
  paused: boolean;
  plotsRef?: MutableRefObject<CropPlotData[]>;
  fieldsRef?: MutableRefObject<Record<FieldId, FieldProgressState>>;
  particleRef?: MutableRefObject<ParticleBurstHandle | null>;
  playerLevel?: number;
  [key: string]: any;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const visualRef = useRef<THREE.Group>(null);
  const ai = useRef({
    wpIdx: 0,
    rotY: 0,
    workTimer: 2.0 + Math.random() * 2.5,
    workPuffAccum: 0.6,
    mode: 'action' as 'idle' | 'walk' | 'action',
    lastX: spec.waypoints[0][0],
    lastZ: spec.waypoints[0][1],
    stuckTimer: 0,
  });
  const [animState, setAnimState] = useState<'idle' | 'walk' | 'action'>(
    'action',
  );

  useFrame((_, delta) => {
    if (paused) return;
    const body = bodyRef.current;
    const vis = visualRef.current;
    if (!body || !vis || !isBodyAlive(body)) return;

    const dt = Math.min(delta, 0.05);
    const t = body.translation();
    const state = ai.current;

    // Walkable-ground safety guard: if an NPC is ever nudged into river water, ocean edge, or below terrain, recover smoothly onto safe path!
    const groundY = getGroundElevation(t.z);
    const inHazard =
      isInRiverChannel(t.x, t.z) ||
      t.z > SHORELINE_Z - 3.6 ||
      t.y < groundY - 0.65 ||
      Math.abs(t.x) > WORLD_HALF_EXTENT - 4;
    if (inHazard) {
      const [safeX, safeZ] = spec.waypoints[state.wpIdx];
      entityPosScratch.x = safeX;
      entityPosScratch.y = getGroundElevation(safeZ) + 0.18;
      entityPosScratch.z = safeZ;
      body.setTranslation(entityPosScratch, true);
      entityVelScratch.x = 0;
      entityVelScratch.y = 0;
      entityVelScratch.z = 0;
      body.setLinvel(entityVelScratch, true);
      state.lastX = safeX;
      state.lastZ = safeZ;
      state.stuckTimer = 0;
      return;
    }

    if (state.workTimer > 0) {
      state.workTimer -= dt;
      const vel = body.linvel();
      entityVelScratch.x = 0;
      entityVelScratch.y = vel.y;
      entityVelScratch.z = 0;
      body.setLinvel(entityVelScratch, true);

      // Collaborative field farmhands face the closest crop plot, emit work puffs & gently nurture growing crops (Lv.2+)!
      if (spec.farmFieldId && state.mode === 'action' && plotsRef) {
        let nearPlot: CropPlotData | null = null;
        let bestD = 5.5;
        const list = plotsRef.current;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (p.fieldId !== spec.farmFieldId) continue;
          const d = Math.hypot(p.x - t.x, p.z - t.z);
          if (d < bestD) {
            bestD = d;
            nearPlot = p;
          }
        }
        if (nearPlot) {
          const fdx = nearPlot.x - t.x;
          const fdz = nearPlot.z - t.z;
          if (Math.hypot(fdx, fdz) > 0.1) {
            const targetRotY = Math.atan2(fdx, fdz) + Math.PI;
            const turn =
              THREE.MathUtils.euclideanModulo(
                targetRotY - state.rotY + Math.PI,
                Math.PI * 2,
              ) - Math.PI;
            state.rotY += THREE.MathUtils.clamp(turn, -4.5 * dt, 4.5 * dt);
            vis.rotation.y = state.rotY;
          }
          state.workPuffAccum -= dt;
          if (state.workPuffAccum <= 0) {
            state.workPuffAccum = 1.45;
            const fieldOpen = fieldsRef?.current?.[spec.farmFieldId]?.unlocked;
            const burstKind: BurstKind =
              spec.tool === 'water'
                ? 'water'
                : spec.tool === 'seeds'
                  ? 'seed'
                  : spec.tool === 'sickle'
                    ? 'harvest'
                    : 'soil';
            particleRef?.current?.spawn(
              nearPlot.x + (Math.random() - 0.5) * 1.1,
              0.35,
              nearPlot.z + (Math.random() - 0.5) * 1.1,
              burstKind,
              4,
            );
            // Collaborative nurturing on Lv.2+: gently accelerates growing stage-3 plots without disrupting Lv.1 tutorial!
            if (
              (playerLevel ?? 1) >= 2 &&
              fieldOpen &&
              nearPlot.stage === 3 &&
              nearPlot.growProgress < 0.96
            ) {
              nearPlot.growProgress = Math.min(0.98, nearPlot.growProgress + 0.035);
            }
          }
        }
      }

      if (state.workTimer <= 0) {
        state.wpIdx = (state.wpIdx + 1) % spec.waypoints.length;
        state.mode = 'walk';
        state.stuckTimer = 0;
        state.lastX = t.x;
        state.lastZ = t.z;
        setAnimState('walk');
      }
      return;
    }

    const [tx, tz] = spec.waypoints[state.wpIdx];
    let dx = tx - t.x;
    let dz = tz - t.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.75) {
      state.workTimer = spec.farmFieldId
        ? 3.2 + Math.random() * 2.4
        : 2.6 + Math.random() * 2.6;
      const nextMode = spec.farmFieldId
        ? 'action'
        : Math.random() > 0.35
          ? 'action'
          : 'idle';
      state.mode = nextMode;
      state.workPuffAccum = 0.55;
      state.stuckTimer = 0;
      setAnimState(nextMode);
      return;
    }

    // Stuck-recovery check: if wedged against a rock or post for >3.2s, smoothly step back to open path & advance waypoint
    const movedSinceCheck = Math.hypot(t.x - state.lastX, t.z - state.lastZ);
    if (movedSinceCheck < 0.25) {
      state.stuckTimer += dt;
      if (state.stuckTimer > 3.2) {
        state.wpIdx = (state.wpIdx + 1) % spec.waypoints.length;
        const [rx, rz] = spec.waypoints[state.wpIdx];
        entityPosScratch.x = rx;
        entityPosScratch.y = getGroundElevation(rz) + 0.18;
        entityPosScratch.z = rz;
        body.setTranslation(entityPosScratch, true);
        state.lastX = rx;
        state.lastZ = rz;
        state.stuckTimer = 0;
        return;
      }
    } else {
      state.lastX = t.x;
      state.lastZ = t.z;
      state.stuckTimer = 0;
    }

    dx /= dist;
    dz /= dist;

    // Keep NPCs strictly off riverbanks & ocean shoreline edges
    const riverCx = getRiverCenterX(t.z);
    const westSafe = getRiverWestEdge(t.z) - 2.4;
    const eastSafe = getRiverEastEdge(t.z) + 2.4;
    if (t.x > westSafe && t.x < eastSafe && Math.abs(t.z) > 4.2) {
      dx += t.x < riverCx ? -1.8 : 1.8;
    }
    if (t.z > SHORELINE_Z - 5.2) {
      dz -= 1.6;
    }

    // Gentle obstacle avoidance around trunks, boulders & structures
    for (let i = 0; i < WORLD_LAYOUT.obstacles.length; i++) {
      const obs = WORLD_LAYOUT.obstacles[i];
      const ox = t.x - obs.x;
      const oz = t.z - obs.z;
      const od = Math.hypot(ox, oz);
      if (od < obs.radius + 1.35 && od > 0.01) {
        dx += (ox / od) * 1.25;
        dz += (oz / od) * 1.25;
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
    state.rotY += THREE.MathUtils.clamp(turn, -4.5 * dt, 4.5 * dt);

    const vel = body.linvel();
    entityVelScratch.x = dx * spec.speed;
    entityVelScratch.y = vel.y;
    entityVelScratch.z = dz * spec.speed;
    body.setLinvel(entityVelScratch, true);
    vis.rotation.y = state.rotY;
  });

  const [startX, startZ] = spec.waypoints[0];
  const startY = getGroundElevation(startZ) + 0.15;
  return (
    <RigidBody
      ref={bodyRef}
      type="dynamic"
      position={[startX, startY, startZ]}
      colliders={false}
      mass={1.5}
      lockRotations
      linearDamping={0.4}
      name={spec.id}>
      <CapsuleCollider args={[0.45, 0.35]} position={[0, 0.8, 0]} friction={0} />
      <group ref={visualRef}>
        <SmoothFarmerModel
          state={animState}
          equippedTool={spec.tool}
          skinColor={spec.skinColor}
          kurtaColor={spec.kurtaColor}
          pantsColor={spec.pantsColor}
          capColor={spec.capColor}
          scarfColor={spec.scarfColor}
          scale={spec.scale}
        />
      </group>
    </RigidBody>
  );
}

/** Collection of friendly village & collaborative field-working farmhand NPCs. */
export const FarmVillagerNPCs = React.memo(function FarmVillagerNPCs({
  paused,
  plotsRef,
  fieldsRef,
  particleRef,
  playerLevel,
}: {
  paused: boolean;
  plotsRef?: MutableRefObject<CropPlotData[]>;
  fieldsRef?: MutableRefObject<Record<FieldId, FieldProgressState>>;
  particleRef?: MutableRefObject<ParticleBurstHandle | null>;
  playerLevel?: number;
}) {
  return (
    <group>
      {VILLAGER_SPECS.map((spec) => (
        <FriendlyVillagerNPC
          key={spec.id}
          spec={spec}
          paused={paused}
          plotsRef={plotsRef}
          fieldsRef={fieldsRef}
          particleRef={particleRef}
          playerLevel={playerLevel}
        />
      ))}
    </group>
  );
});

/** Zero-allocation instanced particle burst system. */
export type BurstKind = 'soil' | 'seed' | 'water' | 'harvest' | 'fruit' | 'smoke';

export interface ParticleBurstHandle {
  spawn: (
    x: number,
    y: number,
    z: number,
    kind: BurstKind,
    count?: number,
    customHex?: string,
  ) => void;
}

interface LiveParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const PARTICLE_POOL_SIZE = 96;

export function ParticleBurstSystem({
  handleRef,
  paused,
}: {
  handleRef: React.MutableRefObject<ParticleBurstHandle | null>;
  paused: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pool = useMemo<LiveParticle[]>(() => {
    return Array.from({length: PARTICLE_POOL_SIZE}, () => ({
      active: false,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      scale: 0.1,
      color: new THREE.Color('#ffffff'),
    }));
  }, []);

  React.useEffect(() => {
    handleRef.current = {
      spawn: (x, y, z, kind, count = 10, customHex) => {
        let spawned = 0;
        for (let i = 0; i < PARTICLE_POOL_SIZE && spawned < count; i++) {
          const p = pool[i];
          if (p.active) continue;
          p.active = true;
          p.x = x + (Math.random() - 0.5) * 0.6;
          p.y = y + Math.random() * 0.25;
          p.z = z + (Math.random() - 0.5) * 0.6;
          const ang = Math.random() * Math.PI * 2;
          const spd =
            kind === 'smoke'
              ? 0.4 + Math.random() * 0.4
              : 1.5 + Math.random() * 2.5;
          p.vx = Math.cos(ang) * spd;
          p.vz = Math.sin(ang) * spd;
          p.vy =
            kind === 'smoke'
              ? 1.8 + Math.random() * 0.8
              : kind === 'harvest' || kind === 'fruit'
                ? 3.8 + Math.random() * 2.4
                : 2.2 + Math.random() * 1.8;
          p.life = 0;
          p.maxLife = kind === 'smoke' ? 0.75 : 0.65 + Math.random() * 0.35;
          p.scale =
            kind === 'smoke'
              ? 0.22
              : kind === 'harvest' || kind === 'fruit'
                ? 0.19
                : 0.14;
          if (customHex) p.color.set(customHex);
          else if (kind === 'soil') p.color.set('#6b4423');
          else if (kind === 'seed') p.color.set('#a3e635');
          else if (kind === 'water') p.color.set('#7dd3fc');
          else if (kind === 'harvest') p.color.set('#fde047');
          else if (kind === 'fruit') p.color.set('#f97316');
          else p.color.set('#d4d4d8');
          spawned++;
        }
      },
    };
    return () => {
      handleRef.current = null;
    };
  }, [handleRef, pool]);

  const hadActiveRef = useRef(true);

  useFrame((_, delta) => {
    if (paused || !meshRef.current) return;
    let anyActive = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      if (pool[i].active) {
        anyActive = true;
        break;
      }
    }
    if (!anyActive && !hadActiveRef.current) return;

    const dt = Math.min(delta, 0.05);
    let dirtyColor = false;
    let stillActive = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = pool[i];
      if (!p.active) {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);
        continue;
      }
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);
        continue;
      }
      stillActive = true;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.scale < 0.2) {
        p.vy -= 9.5 * dt;
      }
      const fade = 1 - p.life / p.maxLife;
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(Math.max(0.01, p.scale * fade));
      dummy.rotation.set(p.life * 4, p.life * 3, 0);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
      meshRef.current.setColorAt(i, p.color);
      dirtyColor = true;
    }
    hadActiveRef.current = stillActive;
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (dirtyColor && meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, PARTICLE_POOL_SIZE]}
      frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial color="#ffffff" roughness={0.65} />
    </instancedMesh>
  );
}
