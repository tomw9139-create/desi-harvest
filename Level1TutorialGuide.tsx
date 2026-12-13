import {useFrame} from '@react-three/fiber';
import type {MutableRefObject} from 'react';
import React, {useRef} from 'react';
import * as THREE from 'three';
import type {CropPlotData, FarmTool, LevelTaskStats} from '../types';
import {MARKET_INTERACT_POS} from './FarmWorld';

export interface Level1TutorialStep {
  stepNum: number;
  totalSteps: number;
  title: string;
  prompt: string;
  requiredTool: FarmTool | null;
  targetKind: 'plow' | 'sow' | 'water' | 'refill' | 'harvest' | 'waitGrow' | 'sell' | 'done';
  targetXZ: [number, number] | null;
}

/**
 * Computes the single active interactive tutorial step for Level 1.
 * Guides new players hands-on one step at a time: Plow -> Sow -> Water -> Harvest -> Sell!
 */
export function getLevel1TutorialStep(
  tasks: LevelTaskStats,
  plots: readonly CropPlotData[],
  waterLevel: number,
  playerX: number,
  playerZ: number,
): Level1TutorialStep {
  const f1Plots = plots.filter((p) => p.fieldId === 1);

  const findClosestPlot = (
    predicate: (p: CropPlotData) => boolean,
  ): CropPlotData | null => {
    let best: CropPlotData | null = null;
    let bestD = Infinity;
    for (let i = 0; i < f1Plots.length; i++) {
      const p = f1Plots[i];
      if (!predicate(p)) continue;
      const d = Math.hypot(p.x - playerX, p.z - playerZ);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  };

  // Step 1: Plow 2 plots with Hoe (1)
  if (tasks.plowed < 2) {
    const target =
      findClosestPlot((p) => p.stage === 0) ?? {x: -17.5, z: 15.5};
    return {
      stepNum: 1,
      totalSteps: 5,
      title: `Step 1/5 · Plow Soil (${tasks.plowed}/2)`,
      prompt:
        'Select Hoe (1), walk to the glowing golden marker in Field 1, and tap PLOW!',
      requiredTool: 'hoe',
      targetKind: 'plow',
      targetXZ: [target.x, target.z],
    };
  }

  // Step 2: Sow 2 plots with Seeds (2)
  if (tasks.sowed < 2) {
    const tilled = findClosestPlot((p) => p.stage === 1);
    if (tilled) {
      return {
        stepNum: 2,
        totalSteps: 5,
        title: `Step 2/5 · Sow Seeds (${tasks.sowed}/2)`,
        prompt:
          'Select Seeds (2), step onto the glowing plowed plot, and tap SOW!',
        requiredTool: 'seeds',
        targetKind: 'sow',
        targetXZ: [tilled.x, tilled.z],
      };
    }
    const untilled =
      findClosestPlot((p) => p.stage === 0) ?? {x: -17.5, z: 15.5};
    return {
      stepNum: 2,
      totalSteps: 5,
      title: `Step 2/5 · Plow & Sow (${tasks.sowed}/2)`,
      prompt: 'Plow an empty plot with Hoe (1) first, then switch to Seeds (2)!',
      requiredTool: 'hoe',
      targetKind: 'plow',
      targetXZ: [untilled.x, untilled.z],
    };
  }

  // Step 3: Water 2 seeded plots with Water (3) (or refill at Well/River if empty)
  if (tasks.watered < 2) {
    if (waterLevel <= 0) {
      return {
        stepNum: 3,
        totalSteps: 5,
        title: 'Step 3/5 · Refill Water Bucket',
        prompt:
          'Your bucket is empty! Follow the arrow to the Courtyard Well or River & tap Action to refill!',
        requiredTool: 'water',
        targetKind: 'refill',
        targetXZ: [-5.5, -7.5],
      };
    }
    const seeded = findClosestPlot((p) => p.stage === 2);
    if (seeded) {
      return {
        stepNum: 3,
        totalSteps: 5,
        title: `Step 3/5 · Water Crops (${tasks.watered}/2)`,
        prompt:
          'Select Water (3), walk to the glowing seeded plot, and tap WATER!',
        requiredTool: 'water',
        targetKind: 'water',
        targetXZ: [seeded.x, seeded.z],
      };
    }
  }

  // Step 4: Harvest 2 ripe vegetable plots with Sickle (4)
  if (tasks.harvested < 2) {
    const ripe = findClosestPlot((p) => p.stage === 4);
    if (ripe) {
      return {
        stepNum: 4,
        totalSteps: 5,
        title: `Step 4/5 · Harvest Crops (${tasks.harvested}/2)`,
        prompt:
          'Select Sickle (4), step up to the glowing ripe vegetables, and tap CUT!',
        requiredTool: 'sickle',
        targetKind: 'harvest',
        targetXZ: [ripe.x, ripe.z],
      };
    }
    const growing = findClosestPlot((p) => p.stage === 3);
    if (growing) {
      return {
        stepNum: 4,
        totalSteps: 5,
        title: `Step 4/5 · Wait for Crops (${tasks.harvested}/2)`,
        prompt:
          'Your watered crop is ripening (45s)! Stand close to watch the countdown, then harvest with Sickle (4).',
        requiredTool: 'sickle',
        targetKind: 'waitGrow',
        targetXZ: [growing.x, growing.z],
      };
    }
  }

  // Step 5: Sell harvested vegetables at the Farm Market Stall
  if (tasks.sold < 1) {
    return {
      stepNum: 5,
      totalSteps: 5,
      title: 'Step 5/5 · Sell at Farm Market (0/1)',
      prompt:
        'Follow the golden arrow to the Farm Market Stall & tap SELL to earn Coins and reach Level 2!',
      requiredTool: null,
      targetKind: 'sell',
      targetXZ: [MARKET_INTERACT_POS.x, MARKET_INTERACT_POS.z],
    };
  }

  return {
    stepNum: 5,
    totalSteps: 5,
    title: 'Level 1 Tasks Complete!',
    prompt: 'Keep harvesting or selling for a little more XP to advance to Level 2!',
    requiredTool: null,
    targetKind: 'done',
    targetXZ: null,
  };
}

/**
 * 3D Level 1 Interactive Tutorial Visuals (Strictly rendered ONLY in Level 1; unmounted from Level 2+!):
 * - Pulsing golden target ring + vertical light beam + bouncing downward arrow directly above the active target
 * - Smooth directional golden pointer chevron orbiting near Tariq pointing directly toward the active target
 */
export function Level1TutorialBeacon3D({
  targetXZ,
  playerPosRef,
  paused,
}: {
  targetXZ: [number, number] | null;
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  paused: boolean;
}) {
  const arrowRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const pointerRef = useRef<THREE.Group>(null);

  useFrame(({clock}) => {
    if (paused || !targetXZ) return;
    const t = clock.getElapsedTime();

    if (arrowRef.current) {
      arrowRef.current.position.y = 2.45 + Math.sin(t * 4.8) * 0.34;
      arrowRef.current.rotation.y = t * 2.2;
    }
    if (ringRef.current) {
      const pulse = 1 + Math.sin(t * 5.0) * 0.14;
      ringRef.current.scale.setScalar(pulse);
    }

    if (pointerRef.current) {
      const p = playerPosRef.current;
      const dx = targetXZ[0] - p.x;
      const dz = targetXZ[1] - p.z;
      const dist = Math.hypot(dx, dz);
      // Hide directional chevron once Tariq arrives right at the target
      if (dist < 2.6) {
        pointerRef.current.visible = false;
      } else {
        pointerRef.current.visible = true;
        const nx = dx / dist;
        const nz = dz / dist;
        const orbitR = 1.65 + Math.sin(t * 5.2) * 0.14;
        pointerRef.current.position.set(
          p.x + nx * orbitR,
          p.y + 0.16,
          p.z + nz * orbitR,
        );
        // Cone lies along -Z forward -> align with (dx, dz)
        pointerRef.current.rotation.y = Math.atan2(dx, dz) + Math.PI;
      }
    }
  });

  if (!targetXZ) return null;

  return (
    <group>
      {/* Active Target Marker at Field 1 Plot / Well / Farm Market */}
      <group position={[targetXZ[0], 0, targetXZ[1]]}>
        {/* Pulsing Golden Ground Ring */}
        <mesh
          ref={ringRef}
          position={[0, 0.11, 0]}
          rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.65, 2.25, 28]} />
          <meshBasicMaterial
            color="#fde047"
            transparent
            opacity={0.92}
            depthWrite={false}
          />
        </mesh>

        {/* Soft Translucent Golden Guide Pillar */}
        <mesh position={[0, 1.5, 0]}>
          <cylinderGeometry args={[0.38, 0.65, 2.9, 14, 1, true]} />
          <meshBasicMaterial
            color="#facc15"
            transparent
            opacity={0.22}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Bouncing 3D Downward Golden Arrow */}
        <group ref={arrowRef} position={[0, 2.45, 0]}>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.52, 8]} />
            <meshStandardMaterial
              color="#fde047"
              emissive="#f59e0b"
              emissiveIntensity={1.4}
            />
          </mesh>
          <mesh position={[0, -0.02, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.42, 0.56, 8]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>
      </group>

      {/* Directional Ground Pointer Chevron Orbiting Tariq toward Active Target */}
      <group ref={pointerRef} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.32, 0.64, 3]} />
          <meshBasicMaterial
            color="#fde047"
            transparent
            opacity={0.94}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}
