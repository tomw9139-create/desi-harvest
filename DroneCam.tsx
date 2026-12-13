/**
 * TEMPORARY TRAILER DRONE CAMERA MODULE (Easy to remove after trailer recording).
 * To remove later: delete this file and remove its 3 labeled integration points in App.tsx & Game.tsx.
 */
import {useFrame, useThree} from '@react-three/fiber';
import type {MutableRefObject} from 'react';
import React, {useRef} from 'react';
import * as THREE from 'three';
import type {InputSnapshot} from '../input';

export interface DroneCamState {
  active: boolean;
  tourPaused: boolean;
  waypointIndex: number;
}

interface DroneWaypoint {
  label: string;
  pos: [number, number, number];
  lookAt: [number, number, number];
}

/** Curated high-altitude aerial trailer waypoints spanning the entire 5x Desi Harvest valley. */
export const DRONE_WAYPOINTS: readonly DroneWaypoint[] = [
  {
    label: 'Farmstead & Fields',
    pos: [-26, 26, 28],
    lookAt: [-8, 1.5, -2],
  },
  {
    label: 'Arched Bridge & River',
    pos: [12, 22, 26],
    lookAt: [31, 1.0, 0],
  },
  {
    label: 'Royal Garden & Giant Ferris Wheel',
    pos: [68, 22, 18],
    lookAt: [96, 7.5, 0],
  },
  {
    label: 'Circular Fruit Bagh, Flowers & Butterflies',
    pos: [55, 21, -61],
    lookAt: [88, 2.4, -84],
  },
  {
    label: 'Forest Camping Clearing & Fire',
    pos: [-20, 18, -62],
    lookAt: [-36, 1.5, -84],
  },
  {
    label: 'Murky Forest Lakes, Crocodile & Lion Rescue',
    pos: [-16, 20, -96],
    lookAt: [-42, 0.2, -120],
  },
  {
    label: 'Second Murky Forest Lagoon',
    pos: [-66, 20, -98],
    lookAt: [-88, -0.4, -118],
  },
  {
    label: 'Northern Waterfall & Mountain Mine',
    pos: [34, 28, -94],
    lookAt: [56, 6.0, -140],
  },
  {
    label: 'Sandy Beach, Bandargah & Dolphins',
    pos: [-18, 24, 62],
    lookAt: [14, -1.5, 96],
  },
  {
    label: 'Grand Desi Bazaar & Chai Dhaba',
    pos: [-52, 27, 28],
    lookAt: [-96, 1.5, -2],
  },
  {
    label: 'Ancient Mystery Ruins',
    pos: [-48, 18, 48],
    lookAt: [-74, 3.0, 38],
  },
  {
    label: 'Full 5x Valley Panorama',
    pos: [-34, 48, 56],
    lookAt: [10, 0, -18],
  },
];

// Pre-allocated scratch vectors for allocation-free useFrame
const droneTargetPos = new THREE.Vector3();
const droneTargetLook = new THREE.Vector3();
const droneCurrentLook = new THREE.Vector3(0, 1.5, 0);
const droneForward = new THREE.Vector3();
const droneRight = new THREE.Vector3();
const droneUp = new THREE.Vector3(0, 1, 0);

/**
 * R3F Scene Controller taking over the Three.js camera smoothly when Drone Cam is active.
 * Supports cinematic Auto Tour across all 5x map landmarks plus manual WASD/Arrow free-flight.
 */
export function DroneCamController({
  enabled,
  autoTour,
  waypointJumpRef,
  inputRef,
  orbitRef,
}: {
  enabled: boolean;
  autoTour: boolean;
  waypointJumpRef: MutableRefObject<number>;
  inputRef: MutableRefObject<InputSnapshot>;
  orbitRef: MutableRefObject<{yaw: number; pitch: number; isDragging: boolean}>;
}) {
  const {camera} = useThree();
  const tourTimeRef = useRef(0);
  const lastJumpSeqRef = useRef(0);
  const manualPosRef = useRef(new THREE.Vector3(-26, 28, 28));
  const initializedRef = useRef(false);

  useFrame((_, delta) => {
    if (!enabled) {
      initializedRef.current = false;
      return;
    }

    const dt = Math.min(delta, 0.05);

    // Sync initial drone position smoothly on activation
    if (!initializedRef.current) {
      initializedRef.current = true;
      const wp0 = DRONE_WAYPOINTS[0];
      manualPosRef.current.set(...wp0.pos);
      droneCurrentLook.set(...wp0.lookAt);
      tourTimeRef.current = 0;
    }

    // Handle manual "Next Shot" waypoint skip clicks
    if (waypointJumpRef.current !== lastJumpSeqRef.current) {
      lastJumpSeqRef.current = waypointJumpRef.current;
      const segLen = 9.0;
      const nextIdx =
        (Math.floor(tourTimeRef.current / segLen) + 1) % DRONE_WAYPOINTS.length;
      tourTimeRef.current = nextIdx * segLen;
      const wp = DRONE_WAYPOINTS[nextIdx];
      manualPosRef.current.set(...wp.pos);
    }

    const actions = inputRef.current?.actions;
    const hasMoveKeys = Boolean(
      actions?.up || actions?.down || actions?.left || actions?.right,
    );

    if (autoTour && !hasMoveKeys && !orbitRef.current.isDragging) {
      const segDuration = 9.0;
      const totalDuration = segDuration * DRONE_WAYPOINTS.length;
      tourTimeRef.current = (tourTimeRef.current + dt) % totalDuration;

      const rawIdx = tourTimeRef.current / segDuration;
      const i0 = Math.floor(rawIdx) % DRONE_WAYPOINTS.length;
      const i1 = (i0 + 1) % DRONE_WAYPOINTS.length;
      const frac = rawIdx - Math.floor(rawIdx);
      // Smoothstep easing between scenic aerial viewpoints
      const smooth = frac * frac * (3 - 2 * frac);

      const a = DRONE_WAYPOINTS[i0];
      const b = DRONE_WAYPOINTS[i1];

      droneTargetPos.set(
        THREE.MathUtils.lerp(a.pos[0], b.pos[0], smooth),
        THREE.MathUtils.lerp(a.pos[1], b.pos[1], smooth),
        THREE.MathUtils.lerp(a.pos[2], b.pos[2], smooth),
      );
      droneTargetLook.set(
        THREE.MathUtils.lerp(a.lookAt[0], b.lookAt[0], smooth),
        THREE.MathUtils.lerp(a.lookAt[1], b.lookAt[1], smooth),
        THREE.MathUtils.lerp(a.lookAt[2], b.lookAt[2], smooth),
      );

      camera.position.lerp(droneTargetPos, Math.min(1, dt * 2.4));
      manualPosRef.current.copy(camera.position);
      droneCurrentLook.lerp(droneTargetLook, Math.min(1, dt * 2.6));
      camera.lookAt(droneCurrentLook);
    } else {
      // Smooth Free-Fly Aerial Drone Controls (WASD/Arrows + drag-to-look + Shift/Space altitude)
      const yaw = orbitRef.current.yaw;
      const pitch = THREE.MathUtils.clamp(orbitRef.current.pitch, 0.12, 1.2);
      const flySpeed = 28;

      droneForward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      droneRight.crossVectors(droneForward, droneUp).normalize();

      if (actions?.up) {
        manualPosRef.current.addScaledVector(droneForward, flySpeed * dt);
      }
      if (actions?.down) {
        manualPosRef.current.addScaledVector(droneForward, -flySpeed * dt);
      }
      if (actions?.right) {
        manualPosRef.current.addScaledVector(droneRight, flySpeed * dt);
      }
      if (actions?.left) {
        manualPosRef.current.addScaledVector(droneRight, -flySpeed * dt);
      }
      if (actions?.jump) {
        manualPosRef.current.y = Math.min(72, manualPosRef.current.y + 18 * dt);
      }
      if (actions?.confirm) {
        manualPosRef.current.y = Math.max(8, manualPosRef.current.y - 18 * dt);
      }

      manualPosRef.current.x = THREE.MathUtils.clamp(
        manualPosRef.current.x,
        -152,
        152,
      );
      manualPosRef.current.z = THREE.MathUtils.clamp(
        manualPosRef.current.z,
        -148,
        132,
      );

      camera.position.lerp(manualPosRef.current, Math.min(1, dt * 6));
      droneTargetLook.set(
        camera.position.x - Math.sin(yaw) * Math.cos(pitch) * 28,
        camera.position.y - Math.sin(pitch) * 28,
        camera.position.z - Math.cos(yaw) * Math.cos(pitch) * 28,
      );
      droneCurrentLook.lerp(droneTargetLook, Math.min(1, dt * 8));
      camera.lookAt(droneCurrentLook);
    }
  });

  return null;
}

/**
 * Minimal, unobtrusive floating controls shown ONLY while Drone Cam is active
 * so trailer recordings stay clean while offering instant one-tap exit.
 */
export function DroneCamOverlay({
  autoTour,
  onToggleAutoTour,
  onNextShot,
  onExit,
}: {
  autoTour: boolean;
  onToggleAutoTour: () => void;
  onNextShot: () => void;
  onExit: () => void;
}) {
  return (
    <div
      data-testid="drone-cam-overlay"
      className="fixed bottom-4 right-4 z-40 flex items-center gap-1.5 pointer-events-auto"
      style={{
        bottom: 'calc(14px + env(safe-area-inset-bottom, 0px))',
        right: 'max(14px, env(safe-area-inset-right, 14px))',
      }}
      onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={onNextShot}
        className="px-2.5 py-1.5 min-h-[34px] rounded-full bg-stone-950/60 hover:bg-stone-900/80 backdrop-blur-md border border-white/25 text-amber-100 font-bold text-[11px] shadow-md transition-colors">
        Next View
      </button>
      <button
        type="button"
        onClick={onToggleAutoTour}
        className="px-2.5 py-1.5 min-h-[34px] rounded-full bg-stone-950/60 hover:bg-stone-900/80 backdrop-blur-md border border-white/25 text-sky-200 font-bold text-[11px] shadow-md transition-colors">
        {autoTour ? 'Auto Tour' : 'Free Fly'}
      </button>
      <button
        type="button"
        onClick={onExit}
        data-testid="exit-drone-cam-btn"
        className="px-3 py-1.5 min-h-[34px] rounded-full bg-amber-400/90 hover:bg-amber-300 text-stone-950 border border-white/70 font-extrabold text-[11px] shadow-lg transition-colors">
        Exit Drone
      </button>
    </div>
  );
}
