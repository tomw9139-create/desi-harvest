import {useFrame} from '@react-three/fiber';
import {CuboidCollider, RigidBody} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {LEVEL_UNLOCKS} from '../constants';
import type {AtmosphereState} from './FarmWorld';
import {SmoothFarmerModel} from './SmoothModels';

/** Northern Mountain Mining Tunnel coordinates (east of waterfall, carved cleanly into the north cliffs). */
export const MOUNTAIN_MINE_POS = {x: 62, z: -140} as const;
export const MOUNTAIN_MINE_INTERACT = {x: 62, z: -135.5} as const;

/** Checks if (x, z) lies inside the Mountain Mining Tunnel clearing or its north approach trail. */
export function isInMineClearingOrTrail(x: number, z: number): boolean {
  if (Math.hypot(x - MOUNTAIN_MINE_POS.x, z - MOUNTAIN_MINE_POS.z) < 16.5) {
    return true;
  }
  // Clear dirt/gravel mining road heading straight North from the main east road (x=62, z=0..-138)
  if (z >= -138 && z <= 0 && Math.abs(x - MOUNTAIN_MINE_POS.x) < 4.4) {
    return true;
  }
  return false;
}

/** Checks if Tariq is standing at the Mountain Mining Tunnel entrance or ore vein. */
export function isNearMountainMine(x: number, z: number): boolean {
  return (
    Math.hypot(x - MOUNTAIN_MINE_INTERACT.x, z - MOUNTAIN_MINE_INTERACT.z) <= 5.2 ||
    Math.hypot(x - MOUNTAIN_MINE_POS.x, z - MOUNTAIN_MINE_POS.z) <= 5.6
  );
}

/** Checks if Tariq is currently inside the walkable lit Mountain Mining Tunnel mouth (Lv.18+). */
export function isInsideMountainMine(x: number, z: number): boolean {
  return (
    x >= MOUNTAIN_MINE_POS.x - 3.6 &&
    x <= MOUNTAIN_MINE_POS.x + 3.6 &&
    z >= MOUNTAIN_MINE_POS.z - 8.5 &&
    z <= MOUNTAIN_MINE_POS.z + 1.2
  );
}

/** Animated Active Miner NPC working with a pickaxe or inspecting the ore cart outside/inside the tunnel. */
function WorkingMinerNpc({
  position,
  rotY,
  kurtaColor,
  capColor,
  phase,
  paused,
}: {
  position: [number, number, number];
  rotY: number;
  kurtaColor: string;
  capColor: string;
  phase: number;
  paused: boolean;
}) {
  const grpRef = useRef<THREE.Group>(null);

  useFrame(({clock}) => {
    if (paused || !grpRef.current) return;
    const t = clock.getElapsedTime() + phase;
    grpRef.current.rotation.y = rotY + Math.sin(t * 0.9) * 0.14;
  });

  return (
    <group ref={grpRef} position={position} rotation={[0, rotY, 0]}>
      <SmoothFarmerModel
        state="action"
        equippedTool="hoe"
        skinColor="#c98e63"
        kurtaColor={kurtaColor}
        pantsColor="#334155"
        capColor={capColor}
        scarfColor="#f59e0b"
        scale={0.98}
      />
    </group>
  );
}

/**
 * Northern Mountain Mining Tunnel (Unlocks at Level 18):
 * - Massive stepped rocky cliff portal with timber shoring frames & dark recessed shaft
 * - Iron minecart rails & loaded wooden ore cart brimming with gleaming gold/amethyst/emerald ore
 * - Glowing warm mine lanterns + 2 active working Miner NPCs
 * - Strictly barricaded with crossed timber beams & solid collider until Level 18, then opens automatically!
 */
export function MountainMiningTunnel({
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
  const tunnelLightRef = useRef<THREE.PointLight>(null);
  const cartRef = useRef<THREE.Group>(null);
  const gemMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const signTex = useMemo(
    () =>
      createSignTex(
        unlocked ? 'MOUNTAIN MINE' : 'MOUNTAIN MINE: LOCKED',
        unlocked
          ? 'MINE VALUABLE ORE (+185 COINS)'
          : `UNLOCK AT LEVEL ${LEVEL_UNLOCKS.mountainMine}`,
        unlocked ? '#1e1b4b' : '#451a03',
        unlocked ? '#818cf8' : '#f59e0b',
        '#fef3c7',
        unlocked ? '#a5f3fc' : '#fde047',
      ),
    [unlocked, createSignTex],
  );

  useEffect(() => {
    return () => signTex.dispose();
  }, [signTex]);

  useFrame(({clock}) => {
    const ng = atmosphereRef.current.nightGlow;
    if (tunnelLightRef.current) {
      tunnelLightRef.current.intensity = 10 + ng * 22;
    }
    if (gemMatRef.current) {
      gemMatRef.current.emissiveIntensity =
        0.55 + Math.sin(clock.getElapsedTime() * 3.0) * 0.22;
    }
    if (!paused && cartRef.current) {
      // Gentle loaded cart rolling shimmer along the track when unlocked
      cartRef.current.position.z = unlocked
        ? 3.8 + Math.sin(clock.getElapsedTime() * 0.55) * 1.4
        : 4.4;
    }
  });

  return (
    <group>
      {/* Clear compacted gravel mining road connecting cleanly from the main east road (z=0) straight up to the Mountain Tunnel */}
      <mesh
        position={[MOUNTAIN_MINE_POS.x, 0.024, -70]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[4.4, 138]} />
        <meshStandardMaterial color="#a89882" roughness={0.94} />
      </mesh>

      <group position={[MOUNTAIN_MINE_POS.x, 0, MOUNTAIN_MINE_POS.z]}>
        {/* Gravel quarry forecourt apron */}
        <mesh position={[0, 0.03, 4.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[11.2, 24]} />
          <meshStandardMaterial color="#8f8374" roughness={0.95} />
        </mesh>

        {/* === SOLID ROCKY MOUNTAIN CLIFF PORTAL & TUNNEL WALLS === */}
        <RigidBody type="fixed" colliders={false} name="mountain-mine-tunnel">
          {/* Left & right massive rock portal walls */}
          <CuboidCollider args={[3.8, 6.0, 6.2]} position={[-7.2, 5.5, -3.5]} />
          <CuboidCollider args={[3.8, 6.0, 6.2]} position={[7.2, 5.5, -3.5]} />
          {/* Deep back end wall inside the walkable lit tunnel chamber (z = -8.6) */}
          <CuboidCollider args={[4.5, 4.2, 0.8]} position={[0, 3.6, -8.8]} />
          {/* Solid barrier sealing the tunnel mouth while playerLevel < 18 */}
          {!unlocked && (
            <CuboidCollider args={[4.2, 3.2, 0.9]} position={[0, 2.5, 1.4]} />
          )}

          {/* Towering sculpted rocky cliff boulders framing the mine mouth */}
          <mesh position={[-7.6, 5.8, -3.2]} scale={[1.2, 1.35, 1.15]} castShadow receiveShadow>
            <dodecahedronGeometry args={[6.2, 1]} />
            <meshStandardMaterial color="#5b656e" roughness={0.94} flatShading />
          </mesh>
          <mesh position={[7.6, 5.8, -3.2]} scale={[1.2, 1.35, 1.15]} castShadow receiveShadow>
            <dodecahedronGeometry args={[6.2, 1]} />
            <meshStandardMaterial color="#556069" roughness={0.94} flatShading />
          </mesh>
          <mesh position={[0, 9.2, -4.4]} scale={[1.8, 0.95, 1.25]} castShadow receiveShadow>
            <dodecahedronGeometry args={[6.4, 1]} />
            <meshStandardMaterial color="#64707a" roughness={0.94} flatShading />
          </mesh>
          <mesh position={[0, 5.2, -9.8]} scale={[1.5, 1.3, 0.85]}>
            <dodecahedronGeometry args={[6.8, 1]} />
            <meshStandardMaterial color="#3f4750" roughness={0.95} flatShading />
          </mesh>

          {/* Dark Recessed Walkable Tunnel Interior Floor, Walls & Ceiling */}
          <mesh position={[0, 0.04, -3.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[7.2, 11.2]} />
            <meshStandardMaterial color="#4a443d" roughness={0.95} />
          </mesh>
          <mesh position={[-3.6, 2.6, -3.6]}>
            <boxGeometry args={[0.45, 5.2, 10.6]} />
            <meshStandardMaterial color="#373c42" roughness={0.96} />
          </mesh>
          <mesh position={[3.6, 2.6, -3.6]}>
            <boxGeometry args={[0.45, 5.2, 10.6]} />
            <meshStandardMaterial color="#373c42" roughness={0.96} />
          </mesh>
          <mesh position={[0, 5.1, -3.6]}>
            <boxGeometry args={[7.6, 0.55, 10.6]} />
            <meshStandardMaterial color="#2f343a" roughness={0.96} />
          </mesh>
          <mesh position={[0, 2.6, -8.5]}>
            <boxGeometry args={[7.4, 5.2, 0.45]} />
            <meshStandardMaterial color="#1f2328" roughness={0.98} />
          </mesh>

          {/* Heavy Timber Mine-Shaft Shoring Frames (Entrance + 2 Interior Ribs) */}
          {[1.1, -2.4, -6.0].map((fz, idx) => (
            <group key={idx} position={[0, 0, fz]}>
              <mesh position={[-3.25, 2.4, 0]} castShadow>
                <boxGeometry args={[0.42, 4.8, 0.42]} />
                <meshStandardMaterial color="#59351c" roughness={0.92} />
              </mesh>
              <mesh position={[3.25, 2.4, 0]} castShadow>
                <boxGeometry args={[0.42, 4.8, 0.42]} />
                <meshStandardMaterial color="#59351c" roughness={0.92} />
              </mesh>
              <mesh position={[0, 4.7, 0]} castShadow>
                <boxGeometry args={[7.2, 0.48, 0.48]} />
                <meshStandardMaterial color="#4e2e18" roughness={0.92} />
              </mesh>
              {/* Diagonal corner braces */}
              <mesh position={[-2.55, 4.0, 0]} rotation={[0, 0, -0.78]}>
                <boxGeometry args={[1.45, 0.24, 0.24]} />
                <meshStandardMaterial color="#6b4123" roughness={0.9} />
              </mesh>
              <mesh position={[2.55, 4.0, 0]} rotation={[0, 0, 0.78]}>
                <boxGeometry args={[1.45, 0.24, 0.24]} />
                <meshStandardMaterial color="#6b4123" roughness={0.9} />
              </mesh>
            </group>
          ))}

          {/* Gleaming Crystal & Gold Mineral Ore Veins Embedded Inside the Tunnel Walls */}
          {[
            [-3.15, 1.8, -4.4, '#facc15'],
            [-3.15, 2.4, -7.0, '#818cf8'],
            [3.15, 1.9, -4.8, '#34d399'],
            [3.15, 2.3, -7.2, '#facc15'],
            [0.0, 1.9, -8.1, '#818cf8'],
          ].map(([gx, gy, gz, col], idx) => (
            <mesh
              key={idx}
              position={[gx as number, gy as number, gz as number]}
              rotation={[idx * 0.5, idx * 0.8, 0]}>
              <dodecahedronGeometry args={[0.46, 0]} />
              <meshStandardMaterial
                ref={idx === 0 ? gemMatRef : undefined}
                color={col as string}
                emissive={col as string}
                emissiveIntensity={0.65}
                roughness={0.25}
                metalness={0.55}
              />
            </mesh>
          ))}

          {/* Steel Minecart Track Rails & Wooden Ties Extending Out Into Forecourt */}
          {[-0.68, 0.68].map((rx, idx) => (
            <mesh key={idx} position={[rx, 0.08, 0.4]}>
              <boxGeometry args={[0.1, 0.08, 17.0]} />
              <meshStandardMaterial color="#52525b" metalness={0.75} roughness={0.35} />
            </mesh>
          ))}
          {Array.from({length: 13}, (_, i) => (
            <mesh key={i} position={[0, 0.05, -7.4 + i * 1.3]}>
              <boxGeometry args={[1.95, 0.06, 0.22]} />
              <meshStandardMaterial color="#4a2f1a" roughness={0.94} />
            </mesh>
          ))}

          {/* Lock Signboard — completely removed once Mountain Mining Tunnel unlocks at Level 18! */}
          {!unlocked && (
            <group>
              <mesh position={[0, 5.55, 1.35]} castShadow>
                <boxGeometry args={[4.8, 1.38, 0.16]} />
                <meshStandardMaterial color="#2e1d10" />
              </mesh>
              <mesh position={[0, 5.55, 1.45]}>
                <planeGeometry args={[4.64, 1.24]} />
                <meshBasicMaterial map={signTex} />
              </mesh>
              <mesh position={[0, 5.55, 1.25]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[4.64, 1.24]} />
                <meshBasicMaterial map={signTex} />
              </mesh>
            </group>
          )}

          {/* Warm Hanging Mine Lanterns on Portal Posts */}
          {[-3.05, 3.05].map((lx, idx) => (
            <group key={idx} position={[lx, 3.45, 1.48]}>
              <mesh>
                <cylinderGeometry args={[0.15, 0.12, 0.3, 8]} />
                <meshStandardMaterial
                  color="#fef08a"
                  emissive="#fb923c"
                  emissiveIntensity={2.0}
                />
              </mesh>
              <mesh position={[0, 0.18, 0]}>
                <coneGeometry args={[0.22, 0.14, 8]} />
                <meshStandardMaterial color="#27272a" />
              </mesh>
            </group>
          ))}

          {/* Stacked Wooden Ore Crates & Quarry Supplies Beside Portal */}
          <mesh position={[-4.8, 0.5, 3.2]} castShadow>
            <boxGeometry args={[1.1, 0.9, 1.1]} />
            <meshStandardMaterial color="#784824" roughness={0.9} />
          </mesh>
          <mesh position={[4.8, 0.5, 3.2]} castShadow>
            <boxGeometry args={[1.1, 0.9, 1.1]} />
            <meshStandardMaterial color="#784824" roughness={0.9} />
          </mesh>

          {/* Visible Crossed Timber Lock Barricade while playerLevel < 18 */}
          {!unlocked && (
            <group position={[0, 0, 1.42]}>
              <mesh position={[0, 1.25, 0]} castShadow>
                <boxGeometry args={[6.4, 0.28, 0.18]} />
                <meshStandardMaterial color="#92400e" roughness={0.88} />
              </mesh>
              <mesh position={[0, 2.25, 0]} castShadow>
                <boxGeometry args={[6.4, 0.28, 0.18]} />
                <meshStandardMaterial color="#92400e" roughness={0.88} />
              </mesh>
              <mesh position={[0, 1.75, 0.08]} rotation={[0, 0, 0.32]} castShadow>
                <boxGeometry args={[6.6, 0.24, 0.16]} />
                <meshStandardMaterial color="#b45309" roughness={0.88} />
              </mesh>
              <mesh position={[0, 1.75, 0.08]} rotation={[0, 0, -0.32]} castShadow>
                <boxGeometry args={[6.6, 0.24, 0.16]} />
                <meshStandardMaterial color="#b45309" roughness={0.88} />
              </mesh>
            </group>
          )}
        </RigidBody>

        {/* Loaded Wooden & Iron Minecart Brimming With Gleaming Mineral Ore */}
        <group ref={cartRef} position={[0, 0.1, 4.4]}>
          <mesh position={[0, 0.62, 0]} castShadow>
            <boxGeometry args={[1.38, 0.78, 1.95]} />
            <meshStandardMaterial color="#52525b" roughness={0.6} metalness={0.45} />
          </mesh>
          {/* Ore pile inside cart */}
          <mesh position={[-0.22, 1.08, -0.2]} scale={[1.1, 0.72, 1.1]}>
            <dodecahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#facc15" metalness={0.5} roughness={0.32} />
          </mesh>
          <mesh position={[0.25, 1.06, 0.25]} scale={[1.0, 0.75, 1.0]}>
            <dodecahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial color="#818cf8" emissive="#4f46e5" emissiveIntensity={0.35} />
          </mesh>
          <mesh position={[0.0, 1.12, -0.48]} scale={[0.9, 0.65, 0.9]}>
            <dodecahedronGeometry args={[0.34, 0]} />
            <meshStandardMaterial color="#34d399" roughness={0.32} />
          </mesh>
          {/* 4 Iron Cart Wheels */}
          {[
            [-0.72, 0.22, -0.58],
            [0.72, 0.22, -0.58],
            [-0.72, 0.22, 0.58],
            [0.72, 0.22, 0.58],
          ].map(([wx, wy, wz], idx) => (
            <mesh key={idx} position={[wx, wy, wz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.22, 0.22, 0.12, 10]} />
              <meshStandardMaterial color="#27272a" metalness={0.7} roughness={0.35} />
            </mesh>
          ))}
        </group>

        {/* === 2 ACTIVE WORKING MINER NPCs AT THE TUNNEL ENTRANCE === */}
        <WorkingMinerNpc
          position={[-4.2, 0, 5.2]}
          rotY={0.95}
          kurtaColor="#b45309"
          capColor="#facc15"
          phase={0.3}
          paused={paused}
        />
        <WorkingMinerNpc
          position={[4.2, 0, 5.4]}
          rotY={-0.95}
          kurtaColor="#1e40af"
          capColor="#fde047"
          phase={2.1}
          paused={paused}
        />

        {/* Glowing Mining Interaction Ring at the Tunnel Mouth */}
        <mesh position={[0, 0.05, 4.5]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.35, 1.75, 24]} />
          <meshBasicMaterial
            color={unlocked ? '#818cf8' : '#f59e0b'}
            transparent
            opacity={0.86}
          />
        </mesh>

        {/* Warm Tunnel Interior & Portal Lighting */}
        <pointLight
          ref={tunnelLightRef}
          position={[0, 3.8, -0.5]}
          color="#ffb74d"
          intensity={14}
          distance={26}
          decay={2}
        />
      </group>
    </group>
  );
}
