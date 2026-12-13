import {useFrame} from '@react-three/fiber';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import type {FarmTool, FruitTreeKind} from '../types';
import {
  getFabricMaps,
  getFruitSkinMaps,
  getFurMaps,
  getWoodMaps,
  getWoolMaps,
} from '../utils/proceduralTextures';

export interface HorseVisualAnim {
  gallopPhase: number;
  speedRatio: number;
}

/**
 * High-craft Natural Anatomical 3D Farmer / Villager humanoid authored strictly facing -Z
 * with woven khaddar fabric textures, layered attire, sculpted facial depth, footwear resting
 * cleanly at local Y = 0, and a soft grounded contact shadow.
 */
export type CharacterHeldProp = FarmTool | 'basket' | 'fishingRod' | 'none';

export function SmoothFarmerModel({
  state,
  equippedTool = 'none',
  skinColor = '#d2976b',
  kurtaColor = '#c97b14',
  pantsColor = '#2d3748',
  capColor = '#f5e8cc',
  scarfColor = '#9c4a14',
  scale = 1,
  isHero = false,
}: {
  state: 'idle' | 'walk' | 'run' | 'action' | 'swim' | 'jump';
  equippedTool?: CharacterHeldProp;
  skinColor?: string;
  kurtaColor?: string;
  pantsColor?: string;
  capColor?: string;
  scarfColor?: string;
  scale?: number;
  isHero?: boolean;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const heroRingRef = useRef<THREE.Group>(null);

  const fabric = useMemo(() => getFabricMaps(), []);
  const wood = useMemo(() => getWoodMaps(), []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    if (heroRingRef.current) {
      const pulse = 1 + Math.sin(t * 3.2) * 0.055;
      heroRingRef.current.scale.set(pulse, 1, pulse);
    }
    let legSwing = 0;
    let armSwing = 0;
    let bodyBob = 0;
    let rightArmPitch = 0;
    let torsoLean = 0;

    if (state === 'walk') {
      legSwing = Math.sin(t * 7.5) * 0.48;
      armSwing = Math.sin(t * 7.5) * 0.42;
      bodyBob = Math.abs(Math.sin(t * 7.5)) * 0.045;
      torsoLean = 0.04;
    } else if (state === 'run') {
      legSwing = Math.sin(t * 11.5) * 0.72;
      armSwing = Math.sin(t * 11.5) * 0.65;
      bodyBob = Math.abs(Math.sin(t * 11.5)) * 0.075;
      torsoLean = 0.1;
    } else if (state === 'swim') {
      legSwing = Math.sin(t * 9.5) * 0.42;
      armSwing = Math.sin(t * 6.5) * 0.95;
      bodyBob = Math.sin(t * 3.8) * 0.03;
    } else if (state === 'jump') {
      legSwing = 0.35;
      armSwing = 0.85;
      bodyBob = 0.05;
      torsoLean = 0.08;
    } else if (state === 'action') {
      rightArmPitch = 0.95 + Math.sin(t * 18) * 0.85;
      torsoLean = 0.16;
    } else {
      bodyBob = Math.sin(t * 2.1) * 0.014;
    }

    if (torsoRef.current) {
      torsoRef.current.position.y = 0.96 + bodyBob;
      torsoRef.current.rotation.x = torsoLean;
    }
    if (headRef.current) {
      headRef.current.rotation.y =
        state === 'idle' ? Math.sin(t * 1.1) * 0.14 : 0;
    }
    if (leftLegRef.current) leftLegRef.current.rotation.x = legSwing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -legSwing;

    if (leftArmRef.current) {
      leftArmRef.current.rotation.x =
        state === 'swim'
          ? 1.45 + armSwing
          : state === 'jump'
            ? 0.95
            : -armSwing;
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x =
        state === 'action'
          ? rightArmPitch
          : state === 'swim'
            ? 1.45 - armSwing
            : state === 'jump'
              ? 0.95
              : armSwing;
    }
  });

  return (
    <group ref={rootRef} scale={[scale, scale, scale]}>
      {/* Soft grounded ambient occlusion disc */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Subtle Hero Player Marker Ring + Forward Chevron (ONLY on main character Tariq, never on NPCs!) */}
      {isHero && (
        <group ref={heroRingRef} position={[0, 0.03, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.46, 0.56, 24]} />
            <meshBasicMaterial
              color="#34d399"
              transparent
              opacity={0.76}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.005, -0.62]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.12, 0.2, 3]} />
            <meshBasicMaterial
              color="#fde047"
              transparent
              opacity={0.88}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}

      {/* === TAILORED SHALWAR / TROUSERS + LEATHER DESI KHUSAS / BOOTS (Resting cleanly at Y = 0) === */}
      {[
        {ref: leftLegRef, x: -0.135},
        {ref: rightLegRef, x: 0.135},
      ].map((leg, idx) => (
        <group key={idx} ref={leg.ref} position={[leg.x, 0.82, 0]}>
          {/* Draped thigh */}
          <mesh position={[0, -0.2, 0]} castShadow receiveShadow>
            <capsuleGeometry args={[0.11, 0.25, 8, 14]} />
            <meshStandardMaterial
              color={pantsColor}
              map={fabric.map}
              bumpMap={fabric.bumpMap}
              bumpScale={0.014}
              roughness={0.88}
            />
          </mesh>
          {/* Tapered calf + ankle cuff fold */}
          <mesh position={[0, -0.5, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.09, 0.066, 0.36, 12]} />
            <meshStandardMaterial
              color={pantsColor}
              map={fabric.map}
              bumpMap={fabric.bumpMap}
              bumpScale={0.014}
              roughness={0.88}
            />
          </mesh>
          <mesh position={[0, -0.66, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.066, 0.016, 6, 12]} />
            <meshStandardMaterial color={pantsColor} roughness={0.9} />
          </mesh>
          {/* Layered Leather Shoe (Upper + Dark Sole resting at Y = -0.82 -> World Y = 0) */}
          <mesh position={[0, -0.745, -0.045]} scale={[1.0, 0.58, 1.48]} castShadow>
            <sphereGeometry args={[0.102, 12, 10]} />
            <meshStandardMaterial color="#4a230b" roughness={0.68} />
          </mesh>
          <mesh position={[0, -0.795, -0.04]} scale={[1.04, 0.22, 1.54]}>
            <sphereGeometry args={[0.102, 10, 8]} />
            <meshStandardMaterial color="#1f1610" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {/* === UPPER BODY & WOVEN TRADITIONAL DESI KURTA === */}
      <group ref={torsoRef} position={[0, 0.96, 0]}>
        {/* Sculpted chest & waist */}
        <mesh position={[0, 0.24, 0]} scale={[1.05, 1, 0.88]} castShadow receiveShadow>
          <capsuleGeometry args={[0.215, 0.34, 10, 16]} />
          <meshStandardMaterial
            color={kurtaColor}
            map={fabric.map}
            bumpMap={fabric.bumpMap}
            bumpScale={0.016}
            roughness={0.86}
          />
        </mesh>
        {/* Draped lower kurta tunic skirt with subtle hem trim */}
        <mesh position={[0, -0.09, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.205, 0.27, 0.38, 16]} />
          <meshStandardMaterial
            color={kurtaColor}
            map={fabric.map}
            bumpMap={fabric.bumpMap}
            bumpScale={0.016}
            roughness={0.88}
          />
        </mesh>
        <mesh position={[0, -0.27, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.268, 0.014, 6, 18]} />
          <meshStandardMaterial color={scarfColor} roughness={0.82} />
        </mesh>
        {/* Embroidered mandarin collar, front buttoned placket & waist sash */}
        <mesh position={[0, 0.465, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.105, 0.025, 8, 16]} />
          <meshStandardMaterial color={scarfColor} roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.28, -0.186]}>
          <capsuleGeometry args={[0.024, 0.24, 6, 8]} />
          <meshStandardMaterial color={scarfColor} roughness={0.78} />
        </mesh>
        {[0.36, 0.29, 0.22].map((by, bi) => (
          <mesh key={bi} position={[0, by, -0.206]}>
            <sphereGeometry args={[0.012, 6, 6]} />
            <meshStandardMaterial color="#e5c07b" metalness={0.45} roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.218, 0.04, 10, 18]} />
          <meshStandardMaterial color={isHero ? '#4a2511' : scarfColor} roughness={0.76} />
        </mesh>

        {/* Distinct Hero Attire ONLY for Tariq: Royal Deep-Emerald Woven Waistcoat, Gold Piping, Brass Buckle & Shoulder Shawl */}
        {isHero && (
          <group>
            <mesh position={[-0.125, 0.24, -0.03]} scale={[0.62, 1.0, 0.92]} castShadow>
              <capsuleGeometry args={[0.172, 0.3, 8, 12]} />
              <meshStandardMaterial
                color="#06523d"
                map={fabric.map}
                bumpMap={fabric.bumpMap}
                bumpScale={0.018}
                roughness={0.78}
              />
            </mesh>
            <mesh position={[0.125, 0.24, -0.03]} scale={[0.62, 1.0, 0.92]} castShadow>
              <capsuleGeometry args={[0.172, 0.3, 8, 12]} />
              <meshStandardMaterial
                color="#06523d"
                map={fabric.map}
                bumpMap={fabric.bumpMap}
                bumpScale={0.018}
                roughness={0.78}
              />
            </mesh>
            <mesh position={[0, 0.24, 0.09]} scale={[1.04, 1.0, 0.56]} castShadow>
              <capsuleGeometry args={[0.202, 0.3, 8, 12]} />
              <meshStandardMaterial
                color="#06523d"
                map={fabric.map}
                bumpMap={fabric.bumpMap}
                bumpScale={0.018}
                roughness={0.78}
              />
            </mesh>
            {/* Embroidered golden waistcoat lapel piping */}
            <mesh position={[-0.068, 0.25, -0.185]}>
              <capsuleGeometry args={[0.011, 0.32, 4, 6]} />
              <meshStandardMaterial color="#e5b84b" metalness={0.45} roughness={0.42} />
            </mesh>
            <mesh position={[0.068, 0.25, -0.185]}>
              <capsuleGeometry args={[0.011, 0.32, 4, 6]} />
              <meshStandardMaterial color="#e5b84b" metalness={0.45} roughness={0.42} />
            </mesh>
            {/* Crafted brass belt buckle */}
            <mesh position={[0, 0.065, -0.215]}>
              <boxGeometry args={[0.11, 0.075, 0.04]} />
              <meshStandardMaterial color="#d9a52c" metalness={0.78} roughness={0.26} />
            </mesh>
            {/* Folded woven shoulder chadar / shawl */}
            <mesh position={[-0.195, 0.34, 0.04]} rotation={[0.18, 0, 0.22]} castShadow>
              <capsuleGeometry args={[0.058, 0.38, 6, 8]} />
              <meshStandardMaterial
                color="#c7781c"
                map={fabric.map}
                bumpMap={fabric.bumpMap}
                bumpScale={0.018}
                roughness={0.82}
              />
            </mesh>
          </group>
        )}

        {/* Sculpted rounded shoulders */}
        <mesh position={[-0.245, 0.41, 0]} castShadow>
          <sphereGeometry args={[0.102, 12, 10]} />
          <meshStandardMaterial color={kurtaColor} map={fabric.map} roughness={0.86} />
        </mesh>
        <mesh position={[0.245, 0.41, 0]} castShadow>
          <sphereGeometry args={[0.102, 12, 10]} />
          <meshStandardMaterial color={kurtaColor} map={fabric.map} roughness={0.86} />
        </mesh>

        {/* Smooth Neck */}
        <mesh position={[0, 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.072, 0.088, 0.16, 12]} />
          <meshStandardMaterial color={skinColor} roughness={0.72} />
        </mesh>

        {/* === SCULPTED NATURAL HEAD (facing -Z) === */}
        <group ref={headRef} position={[0, 0.77, 0]}>
          {/* Natural cranial + jawline proportion */}
          <mesh scale={[0.93, 1.07, 0.98]} castShadow>
            <sphereGeometry args={[0.204, 18, 16]} />
            <meshStandardMaterial color={skinColor} roughness={0.7} />
          </mesh>
          {/* Ears with subtle inner hollow */}
          <mesh position={[-0.194, -0.005, 0.01]} scale={[0.42, 0.85, 0.64]}>
            <sphereGeometry args={[0.06, 10, 8]} />
            <meshStandardMaterial color={skinColor} roughness={0.74} />
          </mesh>
          <mesh position={[0.194, -0.005, 0.01]} scale={[0.42, 0.85, 0.64]}>
            <sphereGeometry args={[0.06, 10, 8]} />
            <meshStandardMaterial color={skinColor} roughness={0.74} />
          </mesh>
          {/* Natural Expressive Eyes + Sculpted Brow Ridge (-Z front face) */}
          {[-0.068, 0.068].map((ex, idx) => (
            <group key={idx} position={[ex, 0.028, -0.178]}>
              <mesh scale={[1.08, 0.82, 0.62]}>
                <sphereGeometry args={[0.027, 10, 8]} />
                <meshStandardMaterial color="#f5f3ee" roughness={0.28} />
              </mesh>
              <mesh position={[0, 0, -0.014]}>
                <sphereGeometry args={[0.016, 8, 8]} />
                <meshStandardMaterial color="#2b1e16" roughness={0.18} />
              </mesh>
              <mesh position={[0.005, 0.005, -0.027]}>
                <sphereGeometry args={[0.0048, 6, 6]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
              <mesh
                position={[0, 0.04, -0.006]}
                rotation={[0, 0, idx === 0 ? 0.09 : -0.09]}
                scale={[1.45, 0.28, 0.45]}>
                <sphereGeometry args={[0.026, 6, 6]} />
                <meshStandardMaterial color="#211812" roughness={0.92} />
              </mesh>
            </group>
          ))}
          {/* Sculpted natural nose bridge */}
          <mesh position={[0, -0.016, -0.204]} rotation={[0.18, 0, 0]} scale={[0.62, 1.12, 0.86]}>
            <sphereGeometry args={[0.024, 10, 8]} />
            <meshStandardMaterial color={skinColor} roughness={0.72} />
          </mesh>
          {/* Subtle traditional mustache ONLY on village NPCs — Tariq (isHero) stays cleanly shaven! */}
          {!isHero && (
            <>
              <mesh position={[-0.024, -0.056, -0.192]} rotation={[0, 0, 0.16]} scale={[1.3, 0.4, 0.5]}>
                <sphereGeometry args={[0.024, 8, 6]} />
                <meshStandardMaterial color="#231a14" roughness={0.92} />
              </mesh>
              <mesh position={[0.024, -0.056, -0.192]} rotation={[0, 0, -0.16]} scale={[1.3, 0.4, 0.5]}>
                <sphereGeometry args={[0.024, 8, 6]} />
                <meshStandardMaterial color="#231a14" roughness={0.92} />
              </mesh>
            </>
          )}
          <mesh position={[0, -0.078, -0.188]} scale={[1.28, 0.28, 0.36]}>
            <sphereGeometry args={[0.026, 8, 6]} />
            <meshStandardMaterial color="#9c5a44" roughness={0.7} />
          </mesh>
          {/* Natural dark hair back & sideburns */}
          <mesh position={[0, 0.055, 0.036]}>
            <sphereGeometry args={[0.198, 16, 14]} />
            <meshStandardMaterial color="#1f1a17" roughness={0.9} />
          </mesh>
          {/* Woven Layered Pagri / Turban Wrap */}
          <mesh position={[0, 0.145, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.18, 0.066, 12, 20]} />
            <meshStandardMaterial
              color={capColor}
              map={fabric.map}
              bumpMap={fabric.bumpMap}
              bumpScale={0.018}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 0.196, 0]} scale={[1, 0.56, 1]} castShadow>
            <sphereGeometry args={[0.184, 16, 12]} />
            <meshStandardMaterial
              color={capColor}
              map={fabric.map}
              bumpMap={fabric.bumpMap}
              bumpScale={0.018}
              roughness={0.86}
            />
          </mesh>
          {/* Diagonal woven pagri wrap fold */}
          <mesh position={[0, 0.165, -0.02]} rotation={[Math.PI / 2 - 0.16, 0.22, 0]}>
            <torusGeometry args={[0.186, 0.03, 8, 18]} />
            <meshStandardMaterial color={capColor} map={fabric.map} roughness={0.88} />
          </mesh>
          {isHero && (
            <>
              <mesh position={[0, 0.148, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.205, 0.021, 8, 18]} />
                <meshStandardMaterial color="#eab308" metalness={0.62} roughness={0.32} />
              </mesh>
              <mesh
                position={[0.02, 0.26, -0.11]}
                rotation={[-0.25, 0, 0.1]}
                scale={[0.7, 1.15, 0.5]}>
                <sphereGeometry args={[0.065, 8, 8]} />
                <meshStandardMaterial color="#047857" map={fabric.map} roughness={0.7} />
              </mesh>
            </>
          )}
        </group>

        {/* === LEFT ARM WITH SLEEVE CUFF & SCULPTED HAND === */}
        <group ref={leftArmRef} position={[-0.28, 0.41, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <capsuleGeometry args={[0.072, 0.29, 8, 12]} />
            <meshStandardMaterial
              color={kurtaColor}
              map={fabric.map}
              bumpMap={fabric.bumpMap}
              bumpScale={0.014}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, -0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.066, 0.016, 6, 12]} />
            <meshStandardMaterial color={scarfColor} roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.44, 0]} castShadow>
            <sphereGeometry args={[0.063, 12, 10]} />
            <meshStandardMaterial color={skinColor} roughness={0.74} />
          </mesh>
        </group>

        {/* === RIGHT ARM + CRAFTED 3D FARMING TOOL === */}
        <group ref={rightArmRef} position={[0.28, 0.41, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <capsuleGeometry args={[0.072, 0.29, 8, 12]} />
            <meshStandardMaterial
              color={kurtaColor}
              map={fabric.map}
              bumpMap={fabric.bumpMap}
              bumpScale={0.014}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, -0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.066, 0.016, 6, 12]} />
            <meshStandardMaterial color={scarfColor} roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.44, 0]} castShadow>
            <sphereGeometry args={[0.063, 12, 10]} />
            <meshStandardMaterial color={skinColor} roughness={0.74} />
          </mesh>

          {equippedTool === 'hoe' && (
            <group position={[0, -0.44, -0.22]} rotation={[0.85, 0, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.024, 0.028, 1.08, 10]} />
                <meshStandardMaterial color="#784b26" map={wood.map} bumpMap={wood.bumpMap} bumpScale={0.015} roughness={0.86} />
              </mesh>
              <mesh position={[0, -0.44, -0.02]}>
                <cylinderGeometry args={[0.04, 0.04, 0.1, 8]} />
                <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.35} />
              </mesh>
              <mesh position={[0, -0.5, -0.14]} rotation={[0.45, 0, 0]} castShadow>
                <boxGeometry args={[0.24, 0.22, 0.032]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.28} metalness={0.82} />
              </mesh>
            </group>
          )}

          {equippedTool === 'seeds' && (
            <group position={[0, -0.5, -0.06]}>
              <mesh scale={[1, 1.22, 0.92]} castShadow>
                <sphereGeometry args={[0.145, 14, 12]} />
                <meshStandardMaterial color="#b88b52" map={fabric.map} bumpMap={fabric.bumpMap} bumpScale={0.025} roughness={0.92} />
              </mesh>
              <mesh position={[0, 0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.068, 0.022, 8, 12]} />
                <meshStandardMaterial color="#5c361a" roughness={0.88} />
              </mesh>
              <mesh position={[0, 0.16, 0]}>
                <sphereGeometry args={[0.052, 8, 8]} />
                <meshStandardMaterial color="#d49b24" roughness={0.75} />
              </mesh>
            </group>
          )}

          {equippedTool === 'water' && (
            <group position={[0, -0.56, -0.06]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.155, 0.115, 0.27, 14]} />
                <meshStandardMaterial color="#64748b" roughness={0.32} metalness={0.72} />
              </mesh>
              <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.15, 0.012, 6, 16]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.105, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.138, 14]} />
                <meshStandardMaterial color="#38bdf8" roughness={0.14} metalness={0.2} />
              </mesh>
              <mesh position={[0, 0.14, 0]}>
                <torusGeometry args={[0.145, 0.015, 8, 14, Math.PI]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.78} roughness={0.26} />
              </mesh>
            </group>
          )}

          {equippedTool === 'sickle' && (
            <group position={[0, -0.44, -0.18]} rotation={[1.2, 0, 0]}>
              <mesh>
                <cylinderGeometry args={[0.025, 0.03, 0.26, 10]} />
                <meshStandardMaterial color="#704322" map={wood.map} roughness={0.86} />
              </mesh>
              <mesh position={[0, -0.12, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 0.05, 8]} />
                <meshStandardMaterial color="#b45309" metalness={0.65} roughness={0.35} />
              </mesh>
              <mesh position={[0, -0.24, -0.06]} rotation={[0, Math.PI / 2, 0.4]}>
                <torusGeometry args={[0.19, 0.022, 8, 18, Math.PI * 1.18]} />
                <meshStandardMaterial color="#e2e8f0" roughness={0.2} metalness={0.88} />
              </mesh>
            </group>
          )}

          {equippedTool === 'basket' && (
            <group position={[0.04, -0.56, -0.08]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.2, 0.14, 0.24, 12]} />
                <meshStandardMaterial color="#a6773c" map={fabric.map} bumpMap={fabric.bumpMap} bumpScale={0.03} roughness={0.92} />
              </mesh>
              <mesh position={[0, 0.13, 0]}>
                <torusGeometry args={[0.19, 0.02, 6, 12, Math.PI]} />
                <meshStandardMaterial color="#7c5222" roughness={0.9} />
              </mesh>
              <mesh position={[-0.06, 0.12, 0.03]}>
                <sphereGeometry args={[0.075, 8, 8]} />
                <meshStandardMaterial color="#e08e16" roughness={0.45} />
              </mesh>
              <mesh position={[0.07, 0.12, -0.02]}>
                <sphereGeometry args={[0.07, 8, 8]} />
                <meshStandardMaterial color="#c92a2a" roughness={0.42} />
              </mesh>
              <mesh position={[0, 0.14, -0.06]}>
                <sphereGeometry args={[0.065, 8, 8]} />
                <meshStandardMaterial color="#2f7d32" roughness={0.62} />
              </mesh>
            </group>
          )}

          {equippedTool === 'fishingRod' && (
            <group position={[0, -0.42, -0.14]} rotation={[1.05, 0, 0]}>
              <mesh position={[0, -0.85, 0]} castShadow>
                <cylinderGeometry args={[0.011, 0.026, 2.05, 8]} />
                <meshStandardMaterial color="#784824" map={wood.map} roughness={0.8} />
              </mesh>
              <mesh position={[0, -0.15, 0.04]}>
                <cylinderGeometry args={[0.046, 0.046, 0.045, 10]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.28} />
              </mesh>
            </group>
          )}
        </group>
      </group>
    </group>
  );
}

/**
 * Natural Athletic Rideable Valley Horse authored strictly facing -Z
 * with textured glossy chestnut-bay coat, detailed leather tack, hooves resting at Y = 0, and soft grounded shadow.
 */
export function SmoothRideableHorseModel({
  hasRider,
  unlocked,
  animRef,
}: {
  hasRider: boolean;
  unlocked: boolean;
  animRef: React.MutableRefObject<HorseVisualAnim>;
}) {
  const flRef = useRef<THREE.Group>(null);
  const frRef = useRef<THREE.Group>(null);
  const blRef = useRef<THREE.Group>(null);
  const brRef = useRef<THREE.Group>(null);
  const bodyGroupRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);

  const fur = useMemo(() => getFurMaps(), []);
  const fabric = useMemo(() => getFabricMaps(), []);

  useFrame(({clock}) => {
    const a = animRef.current;
    const t = clock.getElapsedTime();
    const moving = a.speedRatio > 0.05;
    const swing = moving
      ? Math.sin(a.gallopPhase) * (0.35 + a.speedRatio * 0.48)
      : 0;
    const rearSwing = moving
      ? Math.sin(a.gallopPhase + 1.1) * (0.35 + a.speedRatio * 0.48)
      : 0;

    if (flRef.current) flRef.current.rotation.x = swing;
    if (frRef.current) frRef.current.rotation.x = -swing * 0.85;
    if (blRef.current) blRef.current.rotation.x = -rearSwing;
    if (brRef.current) brRef.current.rotation.x = rearSwing * 0.85;

    if (bodyGroupRef.current) {
      bodyGroupRef.current.position.y = moving
        ? Math.abs(Math.sin(a.gallopPhase)) * 0.1 * a.speedRatio
        : Math.sin(t * 2.1) * 0.015;
    }
    if (headGroupRef.current) {
      headGroupRef.current.rotation.x = moving
        ? Math.sin(a.gallopPhase) * 0.12
        : Math.sin(t * 1.4) * 0.055;
    }
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * (moving ? 9 : 2.4)) * 0.18;
    }
  });

  const coat = '#7c3d16';
  const coatDeep = '#5b2a0d';
  const mane = '#1a0e07';

  return (
    <group>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.18, 18]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      <group ref={bodyGroupRef}>
        {/* Athletic Sculpted Equine Barrel with glossy textured bay hide */}
        <mesh position={[0, 1.32, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[0.92, 1.0, 0.96]} castShadow receiveShadow>
          <capsuleGeometry args={[0.35, 1.06, 12, 18]} />
          <meshStandardMaterial color={coat} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.014} roughness={0.56} />
        </mesh>
        {/* Muscular chest, shoulder definition & sloped withers */}
        <mesh position={[0, 1.34, -0.58]} scale={[0.96, 1.08, 1.08]} castShadow receiveShadow>
          <sphereGeometry args={[0.37, 16, 14]} />
          <meshStandardMaterial color={coat} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.014} roughness={0.56} />
        </mesh>
        <mesh position={[0, 1.56, -0.46]} scale={[0.72, 0.65, 1.1]} castShadow>
          <sphereGeometry args={[0.28, 12, 10]} />
          <meshStandardMaterial color={coatDeep} map={fur.map} roughness={0.6} />
        </mesh>
        {/* Muscular rounded croup / hindquarters */}
        <mesh position={[0, 1.36, 0.6]} scale={[0.98, 1.12, 1.12]} castShadow receiveShadow>
          <sphereGeometry args={[0.38, 16, 14]} />
          <meshStandardMaterial color={coat} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.014} roughness={0.56} />
        </mesh>

        {/* Contoured Embroidered Saddlecloth + Embossed Leather Saddle & Girth */}
        <mesh position={[0, 1.54, 0.04]} rotation={[Math.PI / 2, 0, 0]} scale={[0.98, 1.0, 0.9]} castShadow>
          <capsuleGeometry args={[0.352, 0.42, 10, 16]} />
          <meshStandardMaterial
            color={unlocked ? '#9b1c1c' : '#6b645c'}
            map={fabric.map}
            bumpMap={fabric.bumpMap}
            bumpScale={0.02}
            roughness={0.82}
          />
        </mesh>
        <mesh position={[0, 1.52, 0.04]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.358, 0.022, 6, 18]} />
          <meshStandardMaterial color="#e5b84b" metalness={0.45} roughness={0.4} />
        </mesh>
        {/* Leather girth strap wrapping around barrel */}
        <mesh position={[0, 1.32, -0.06]} scale={[1.02, 1.06, 0.14]}>
          <torusGeometry args={[0.34, 0.026, 6, 18]} />
          <meshStandardMaterial color="#2e1508" roughness={0.65} />
        </mesh>
        {/* Leather saddle seat, front pommel & raised rear cantle */}
        <mesh position={[0, 1.69, 0.04]} scale={[0.96, 0.38, 1.15]} castShadow>
          <sphereGeometry args={[0.31, 14, 12]} />
          <meshStandardMaterial color="#3b1808" roughness={0.52} />
        </mesh>
        <mesh position={[0, 1.78, -0.18]} scale={[0.72, 0.65, 0.55]}>
          <sphereGeometry args={[0.16, 10, 8]} />
          <meshStandardMaterial color="#2f1205" roughness={0.54} />
        </mesh>
        <mesh position={[0, 1.8, 0.24]} scale={[0.85, 0.68, 0.55]}>
          <sphereGeometry args={[0.18, 10, 8]} />
          <meshStandardMaterial color="#2f1205" roughness={0.54} />
        </mesh>
        {/* Hanging leather stirrup straps & steel stirrup irons */}
        {[-0.36, 0.36].map((sx, idx) => (
          <group key={idx} position={[sx, 1.38, 0.02]}>
            <mesh position={[0, -0.16, 0]}>
              <boxGeometry args={[0.03, 0.42, 0.05]} />
              <meshStandardMaterial color="#2f1205" roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.4, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.07, 0.016, 6, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.82} roughness={0.24} />
            </mesh>
          </group>
        ))}

        {/* Graceful Arched Equine Neck, Flowing Crest Mane & Detailed Sculpted Horse Head (-Z forward) */}
        <group ref={headGroupRef} position={[0, 1.5, -0.7]}>
          <mesh position={[0, 0.38, -0.22]} rotation={[0.52, 0, 0]} scale={[0.82, 1.0, 1.1]} castShadow>
            <cylinderGeometry args={[0.145, 0.28, 0.98, 14]} />
            <meshStandardMaterial color={coat} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.014} roughness={0.58} />
          </mesh>
          {[
            {y: 0.14, z: 0.02, r: 0.115},
            {y: 0.32, z: -0.09, r: 0.11},
            {y: 0.5, z: -0.2, r: 0.105},
            {y: 0.68, z: -0.31, r: 0.098},
            {y: 0.84, z: -0.4, r: 0.09},
          ].map((m, idx) => (
            <mesh
              key={idx}
              position={[0.02, m.y, m.z]}
              rotation={[0.45, 0, 0]}
              scale={[0.55, 1.15, 1.35]}>
              <sphereGeometry args={[m.r, 10, 8]} />
              <meshStandardMaterial color={mane} map={fur.map} roughness={0.88} />
            </mesh>
          ))}
          <mesh position={[0, 0.91, -0.52]} rotation={[0.6, 0, 0]} scale={[0.65, 1.25, 0.65]}>
            <coneGeometry args={[0.07, 0.22, 8]} />
            <meshStandardMaterial color={mane} roughness={0.9} />
          </mesh>

          <mesh position={[0, 0.82, -0.46]} scale={[0.88, 0.96, 1.08]} castShadow>
            <sphereGeometry args={[0.185, 14, 12]} />
            <meshStandardMaterial color={coat} map={fur.map} roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.72, -0.44]} scale={[0.92, 0.84, 0.88]}>
            <sphereGeometry args={[0.145, 12, 10]} />
            <meshStandardMaterial color={coatDeep} map={fur.map} roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.67, -0.68]} rotation={[1.18, 0, 0]} scale={[0.82, 1.0, 0.9]} castShadow>
            <cylinderGeometry args={[0.105, 0.16, 0.54, 14]} />
            <meshStandardMaterial color={coat} map={fur.map} roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.76, -0.68]} rotation={[1.18, 0, 0]} scale={[0.38, 1.35, 0.22]}>
            <sphereGeometry args={[0.11, 10, 8]} />
            <meshStandardMaterial color="#f5ebd6" map={fur.map} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.54, -0.92]} scale={[0.9, 0.82, 1.02]} castShadow>
            <sphereGeometry args={[0.122, 14, 12]} />
            <meshStandardMaterial color="#351b0e" roughness={0.7} />
          </mesh>
          <mesh position={[-0.058, 0.57, -1.01]}>
            <sphereGeometry args={[0.022, 6, 6]} />
            <meshStandardMaterial color="#141416" roughness={0.45} />
          </mesh>
          <mesh position={[0.058, 0.57, -1.01]}>
            <sphereGeometry args={[0.022, 6, 6]} />
            <meshStandardMaterial color="#141416" roughness={0.45} />
          </mesh>

          {/* Leather Bridle: Noseband, Browband, Brass Bit Rings & Reins */}
          <mesh position={[0, 0.6, -0.82]} rotation={[0.42, 0, 0]}>
            <torusGeometry args={[0.125, 0.017, 6, 14]} />
            <meshStandardMaterial color="#241106" roughness={0.58} />
          </mesh>
          <mesh position={[0, 0.86, -0.52]} rotation={[0.4, 0, 0]}>
            <torusGeometry args={[0.155, 0.016, 6, 14]} />
            <meshStandardMaterial color="#241106" roughness={0.58} />
          </mesh>
          {[-0.125, 0.125].map((bx, idx) => (
            <group key={idx}>
              <mesh position={[bx, 0.55, -0.85]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.036, 0.009, 6, 10]} />
                <meshStandardMaterial color="#eab308" metalness={0.82} roughness={0.22} />
              </mesh>
              <mesh
                position={[bx * 1.45, 0.48, -0.34]}
                rotation={[1.42, bx < 0 ? -0.08 : 0.08, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 1.05, 6]} />
                <meshStandardMaterial color="#241106" roughness={0.68} />
              </mesh>
            </group>
          ))}

          {[-0.14, 0.14].map((ex, idx) => (
            <group key={idx} position={[ex, 0.83, -0.54]}>
              <mesh>
                <sphereGeometry args={[0.034, 10, 8]} />
                <meshStandardMaterial color="#18120e" roughness={0.12} />
              </mesh>
              <mesh position={[ex < 0 ? -0.014 : 0.014, 0.012, -0.022]}>
                <sphereGeometry args={[0.0085, 6, 6]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </group>
          ))}

          {[-0.115, 0.115].map((ex, idx) => (
            <group
              key={idx}
              position={[ex, 1.02, -0.4]}
              rotation={[-0.18, idx === 0 ? 0.18 : -0.18, idx === 0 ? 0.14 : -0.14]}>
              <mesh castShadow>
                <coneGeometry args={[0.056, 0.27, 10]} />
                <meshStandardMaterial color={coat} map={fur.map} roughness={0.68} />
              </mesh>
              <mesh position={[0, -0.02, -0.022]} scale={[0.58, 0.72, 0.5]}>
                <coneGeometry args={[0.044, 0.2, 8]} />
                <meshStandardMaterial color="#c49488" roughness={0.82} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Full Flowing Multi-Strand Arched Equine Tail (+Z) */}
        <group ref={tailRef} position={[0, 1.48, 0.94]}>
          <mesh position={[0, -0.12, 0.12]} rotation={[0.78, 0, 0]} castShadow>
            <capsuleGeometry args={[0.07, 0.24, 8, 10]} />
            <meshStandardMaterial color={mane} map={fur.map} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.48, 0.24]} rotation={[0.16, 0, 0]} scale={[1.05, 1.0, 0.9]} castShadow>
            <capsuleGeometry args={[0.095, 0.62, 8, 12]} />
            <meshStandardMaterial color={mane} map={fur.map} roughness={0.88} />
          </mesh>
          <mesh position={[0, -0.82, 0.28]} rotation={[0.08, 0, 0]}>
            <coneGeometry args={[0.085, 0.28, 8]} />
            <meshStandardMaterial color={mane} roughness={0.9} />
          </mesh>
        </group>

        {/* Smooth Seated Hero Rider (Tariq in matching emerald waistcoat & gold-trimmed pagri) */}
        {hasRider && (
          <group position={[0, 1.72, 0.04]}>
            <mesh position={[0, 0.36, 0]} castShadow>
              <capsuleGeometry args={[0.21, 0.34, 10, 14]} />
              <meshStandardMaterial color="#06523d" map={fabric.map} roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.82, 0]} castShadow>
              <sphereGeometry args={[0.2, 16, 14]} />
              <meshStandardMaterial color="#d2976b" roughness={0.72} />
            </mesh>
            <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.18, 0.06, 10, 16]} />
              <meshStandardMaterial color="#f5e8cc" map={fabric.map} roughness={0.86} />
            </mesh>
            <mesh position={[0, 1.0, 0]} scale={[1, 0.55, 1]}>
              <sphereGeometry args={[0.18, 14, 10]} />
              <meshStandardMaterial color="#f5e8cc" map={fabric.map} roughness={0.86} />
            </mesh>
            <mesh position={[-0.24, 0.44, -0.22]} rotation={[1.2, 0, 0.15]}>
              <capsuleGeometry args={[0.06, 0.34, 8, 10]} />
              <meshStandardMaterial color="#c97b14" map={fabric.map} roughness={0.84} />
            </mesh>
            <mesh position={[0.24, 0.44, -0.22]} rotation={[1.2, 0, -0.15]}>
              <capsuleGeometry args={[0.06, 0.34, 8, 10]} />
              <meshStandardMaterial color="#c97b14" map={fabric.map} roughness={0.84} />
            </mesh>
            <mesh position={[-0.36, -0.14, 0]} rotation={[0.15, 0, 0.2]}>
              <capsuleGeometry args={[0.075, 0.42, 8, 10]} />
              <meshStandardMaterial color="#2d3748" map={fabric.map} roughness={0.86} />
            </mesh>
            <mesh position={[0.36, -0.14, 0]} rotation={[0.15, 0, -0.2]}>
              <capsuleGeometry args={[0.075, 0.42, 8, 10]} />
              <meshStandardMaterial color="#2d3748" map={fabric.map} roughness={0.86} />
            </mesh>
          </group>
        )}

        {/* 4 Articulated Muscular Equine Legs with bay dark lower points & dark hooves at Y = 0 */}
        {[
          {ref: flRef, x: -0.23, z: -0.6, hind: false},
          {ref: frRef, x: 0.23, z: -0.6, hind: false},
          {ref: blRef, x: -0.24, z: 0.62, hind: true},
          {ref: brRef, x: 0.24, z: 0.62, hind: true},
        ].map((leg, i) => (
          <group key={i} ref={leg.ref} position={[leg.x, 1.0, leg.z]}>
            <mesh
              position={[0, -0.18, leg.hind ? 0.04 : 0]}
              rotation={[leg.hind ? -0.14 : 0.05, 0, 0]}
              castShadow>
              <cylinderGeometry args={[leg.hind ? 0.135 : 0.11, 0.078, 0.44, 12]} />
              <meshStandardMaterial color={coat} map={fur.map} roughness={0.62} />
            </mesh>
            <mesh position={[0, -0.41, leg.hind ? 0.07 : 0]}>
              <sphereGeometry args={[0.074, 10, 8]} />
              <meshStandardMaterial color={coatDeep} roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.62, leg.hind ? 0.03 : 0]} castShadow>
              <cylinderGeometry args={[0.062, 0.054, 0.4, 10]} />
              <meshStandardMaterial color={coatDeep} map={fur.map} roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.82, 0]}>
              <cylinderGeometry args={[0.058, 0.064, 0.14, 10]} />
              <meshStandardMaterial color="#efe5cf" map={fur.map} roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.94, -0.015]}>
              <cylinderGeometry args={[0.068, 0.088, 0.12, 12]} />
              <meshStandardMaterial color="#181512" roughness={0.74} />
            </mesh>
          </group>
        ))}
      </group>

      {!unlocked && (
        <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.05, 1.32, 24]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.82} />
        </mesh>
      )}
    </group>
  );
}

/** Natural Textured Desi Dairy Cow facing -Z with shoulder hump, dewlap, brass cowbell & hooves at Y = 0. */
export function SmoothCowModel({
  spotColor,
  moving,
}: {
  spotColor: string;
  moving: boolean;
}) {
  const fl = useRef<THREE.Group>(null);
  const fr = useRef<THREE.Group>(null);
  const bl = useRef<THREE.Group>(null);
  const br = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const fur = useMemo(() => getFurMaps(), []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const swing = moving ? Math.sin(t * 7.2) * 0.3 : 0;
    if (fl.current) fl.current.rotation.x = swing;
    if (br.current) br.current.rotation.x = swing;
    if (fr.current) fr.current.rotation.x = -swing;
    if (bl.current) bl.current.rotation.x = -swing;
    if (head.current) {
      head.current.rotation.x = moving ? 0.05 : 0.18 + Math.sin(t * 1.4) * 0.14;
    }
    if (tail.current) tail.current.rotation.z = Math.sin(t * 3.2) * 0.25;
  });

  return (
    <group>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.85, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.2} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.02, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.38, 0.76, 12, 18]} />
        <meshStandardMaterial color="#ece6db" map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.016} roughness={0.82} />
      </mesh>
      {/* Subtle authentic Desi Zebu shoulder hump & neck dewlap */}
      <mesh position={[0, 1.38, -0.34]} scale={[0.78, 0.72, 1.05]} castShadow>
        <sphereGeometry args={[0.24, 12, 10]} />
        <meshStandardMaterial color="#e5ded0" map={fur.map} roughness={0.84} />
      </mesh>
      <mesh position={[0, 0.88, -0.58]} scale={[0.42, 0.9, 0.85]}>
        <sphereGeometry args={[0.22, 10, 8]} />
        <meshStandardMaterial color="#e5ded0" map={fur.map} roughness={0.84} />
      </mesh>
      {/* Natural hide coat patches */}
      <mesh position={[-0.31, 1.1, -0.14]} scale={[0.45, 0.85, 1.1]}>
        <sphereGeometry args={[0.24, 12, 10]} />
        <meshStandardMaterial color={spotColor} map={fur.map} roughness={0.85} />
      </mesh>
      <mesh position={[0.31, 1.04, 0.22]} scale={[0.45, 0.8, 1.05]}>
        <sphereGeometry args={[0.22, 12, 10]} />
        <meshStandardMaterial color={spotColor} map={fur.map} roughness={0.85} />
      </mesh>
      <mesh position={[0.05, 1.24, 0.34]} scale={[0.85, 0.4, 0.95]}>
        <sphereGeometry args={[0.2, 10, 8]} />
        <meshStandardMaterial color={spotColor} map={fur.map} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.68, 0.26]} scale={[1, 0.72, 1]}>
        <sphereGeometry args={[0.17, 12, 10]} />
        <meshStandardMaterial color="#e8a4bc" roughness={0.76} />
      </mesh>

      <group ref={head} position={[0, 1.16, -0.68]}>
        <mesh position={[0, 0.06, -0.12]} rotation={[0.55, 0, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.26, 0.42, 14]} />
          <meshStandardMaterial color="#ece6db" map={fur.map} roughness={0.82} />
        </mesh>
        <mesh position={[0, -0.02, -0.06]} rotation={[0.6, 0, 0]}>
          <torusGeometry args={[0.22, 0.025, 6, 14]} />
          <meshStandardMaterial color="#7f1d1d" roughness={0.72} />
        </mesh>
        <mesh position={[0, -0.24, -0.14]}>
          <coneGeometry args={[0.065, 0.11, 8]} />
          <meshStandardMaterial color="#d4a017" metalness={0.74} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.14, -0.36]} scale={[0.92, 0.88, 1.15]} castShadow>
          <sphereGeometry args={[0.23, 16, 14]} />
          <meshStandardMaterial color="#ece6db" map={fur.map} roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.04, -0.58]} scale={[1.15, 0.78, 0.8]} castShadow>
          <sphereGeometry args={[0.14, 14, 12]} />
          <meshStandardMaterial color="#d994a8" roughness={0.62} />
        </mesh>
        <mesh position={[-0.06, 0.05, -0.68]}>
          <sphereGeometry args={[0.022, 8, 6]} />
          <meshStandardMaterial color="#5c2135" roughness={0.5} />
        </mesh>
        <mesh position={[0.06, 0.05, -0.68]}>
          <sphereGeometry args={[0.022, 8, 6]} />
          <meshStandardMaterial color="#5c2135" roughness={0.5} />
        </mesh>
        {[-0.17, 0.17].map((ex, idx) => (
          <group key={idx} position={[ex, 0.2, -0.44]}>
            <mesh>
              <sphereGeometry args={[0.032, 10, 8]} />
              <meshStandardMaterial color="#181512" roughness={0.14} />
            </mesh>
            <mesh position={[ex < 0 ? -0.012 : 0.012, 0.01, -0.022]}>
              <sphereGeometry args={[0.0085, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
        <mesh position={[-0.25, 0.24, -0.3]} rotation={[0, 0, 0.4]} scale={[1.3, 0.55, 0.65]}>
          <sphereGeometry args={[0.09, 10, 8]} />
          <meshStandardMaterial color={spotColor} map={fur.map} roughness={0.84} />
        </mesh>
        <mesh position={[0.25, 0.24, -0.3]} rotation={[0, 0, -0.4]} scale={[1.3, 0.55, 0.65]}>
          <sphereGeometry args={[0.09, 10, 8]} />
          <meshStandardMaterial color={spotColor} map={fur.map} roughness={0.84} />
        </mesh>
        <mesh position={[-0.16, 0.36, -0.3]} rotation={[0.2, 0, 0.55]}>
          <coneGeometry args={[0.042, 0.24, 10]} />
          <meshStandardMaterial color="#c4bcb0" roughness={0.65} />
        </mesh>
        <mesh position={[0.16, 0.36, -0.3]} rotation={[0.2, 0, -0.55]}>
          <coneGeometry args={[0.042, 0.24, 10]} />
          <meshStandardMaterial color="#c4bcb0" roughness={0.65} />
        </mesh>
      </group>

      <group ref={tail} position={[0, 1.18, 0.72]}>
        <mesh position={[0, -0.28, 0.08]} rotation={[0.25, 0, 0]}>
          <cylinderGeometry args={[0.032, 0.022, 0.54, 10]} />
          <meshStandardMaterial color="#ddd6c9" map={fur.map} roughness={0.86} />
        </mesh>
        <mesh position={[0, -0.56, 0.14]} scale={[0.8, 1.3, 0.8]}>
          <sphereGeometry args={[0.06, 10, 8]} />
          <meshStandardMaterial color={spotColor} map={fur.map} roughness={0.88} />
        </mesh>
      </group>

      {[
        {ref: fl, x: -0.23, z: -0.45},
        {ref: fr, x: 0.23, z: -0.45},
        {ref: bl, x: -0.23, z: 0.45},
        {ref: br, x: 0.23, z: 0.45},
      ].map((leg, i) => (
        <group key={i} ref={leg.ref} position={[leg.x, 0.72, leg.z]}>
          <mesh position={[0, -0.31, 0]} castShadow>
            <cylinderGeometry args={[0.085, 0.062, 0.62, 12]} />
            <meshStandardMaterial color="#e8e2d6" map={fur.map} roughness={0.84} />
          </mesh>
          <mesh position={[0, -0.38, 0]}>
            <sphereGeometry args={[0.072, 8, 6]} />
            <meshStandardMaterial color="#ddd6c9" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.67, 0]}>
            <cylinderGeometry args={[0.064, 0.072, 0.1, 12]} />
            <meshStandardMaterial color="#24201c" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Natural Textured Desi Water Buffalo facing -Z with muscular shoulders, swept ridged horns & hooves at Y = 0. */
export function SmoothBuffaloModel({moving}: {moving: boolean}) {
  const fl = useRef<THREE.Group>(null);
  const fr = useRef<THREE.Group>(null);
  const bl = useRef<THREE.Group>(null);
  const br = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const fur = useMemo(() => getFurMaps(), []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const swing = moving ? Math.sin(t * 6.4) * 0.28 : 0;
    if (fl.current) fl.current.rotation.x = swing;
    if (br.current) br.current.rotation.x = swing;
    if (fr.current) fr.current.rotation.x = -swing;
    if (bl.current) bl.current.rotation.x = -swing;
    if (head.current) {
      head.current.rotation.x = moving ? 0.04 : 0.14 + Math.sin(t * 1.1) * 0.1;
    }
  });

  const hide = '#2a2b30';
  return (
    <group>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.95, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.06, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.44, 0.78, 12, 18]} />
        <meshStandardMaterial color={hide} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.02} roughness={0.7} />
      </mesh>
      <mesh position={[0, 1.38, -0.32]} scale={[1.05, 0.72, 1.15]} castShadow>
        <sphereGeometry args={[0.34, 14, 12]} />
        <meshStandardMaterial color="#202126" map={fur.map} roughness={0.74} />
      </mesh>

      <group ref={head} position={[0, 1.14, -0.74]}>
        <mesh position={[0, 0.04, -0.14]} rotation={[0.5, 0, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.32, 0.44, 14]} />
          <meshStandardMaterial color={hide} map={fur.map} roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.08, -0.4]} scale={[0.95, 0.88, 1.2]} castShadow>
          <sphereGeometry args={[0.26, 16, 14]} />
          <meshStandardMaterial color={hide} map={fur.map} roughness={0.72} />
        </mesh>
        <mesh position={[0, -0.02, -0.66]} scale={[1.15, 0.75, 0.8]}>
          <sphereGeometry args={[0.15, 12, 10]} />
          <meshStandardMaterial color="#18181b" roughness={0.52} />
        </mesh>
        {[-0.17, 0.17].map((ex, idx) => (
          <mesh key={idx} position={[ex, 0.14, -0.48]}>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshStandardMaterial color="#101012" roughness={0.14} />
          </mesh>
        ))}
        <mesh position={[-0.22, 0.24, -0.24]} rotation={[0.6, 0.5, 1.1]} castShadow>
          <torusGeometry args={[0.28, 0.052, 10, 16, Math.PI * 0.95]} />
          <meshStandardMaterial color="#52525b" bumpMap={fur.bumpMap} bumpScale={0.022} roughness={0.62} />
        </mesh>
        <mesh position={[0.22, 0.24, -0.24]} rotation={[0.6, -0.5, -1.1]} castShadow>
          <torusGeometry args={[0.28, 0.052, 10, 16, Math.PI * 0.95]} />
          <meshStandardMaterial color="#52525b" bumpMap={fur.bumpMap} bumpScale={0.022} roughness={0.62} />
        </mesh>
        <mesh position={[-0.28, 0.14, -0.34]} rotation={[0, 0, 0.35]} scale={[1.25, 0.5, 0.6]}>
          <sphereGeometry args={[0.095, 10, 8]} />
          <meshStandardMaterial color="#1c1c21" roughness={0.82} />
        </mesh>
        <mesh position={[0.28, 0.14, -0.34]} rotation={[0, 0, -0.35]} scale={[1.25, 0.5, 0.6]}>
          <sphereGeometry args={[0.095, 10, 8]} />
          <meshStandardMaterial color="#1c1c21" roughness={0.82} />
        </mesh>
      </group>

      <mesh position={[0, 0.94, 0.84]} rotation={[0.28, 0, 0]}>
        <capsuleGeometry args={[0.04, 0.48, 8, 10]} />
        <meshStandardMaterial color="#18181b" roughness={0.84} />
      </mesh>

      {[
        {ref: fl, x: -0.27, z: -0.5},
        {ref: fr, x: 0.27, z: -0.5},
        {ref: bl, x: -0.27, z: 0.5},
        {ref: br, x: 0.27, z: 0.5},
      ].map((leg, i) => (
        <group key={i} ref={leg.ref} position={[leg.x, 0.72, leg.z]}>
          <mesh position={[0, -0.31, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.075, 0.62, 12]} />
            <meshStandardMaterial color="#222328" map={fur.map} roughness={0.78} />
          </mesh>
          <mesh position={[0, -0.67, 0]}>
            <cylinderGeometry args={[0.078, 0.086, 0.1, 12]} />
            <meshStandardMaterial color="#09090b" roughness={0.82} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Natural Textured Desi Goat facing -Z with curved horns, beard & hooves at Y = 0. */
export function SmoothGoatModel({
  color,
  moving,
}: {
  color: string;
  moving: boolean;
}) {
  const fl = useRef<THREE.Group>(null);
  const fr = useRef<THREE.Group>(null);
  const bl = useRef<THREE.Group>(null);
  const br = useRef<THREE.Group>(null);
  const fur = useMemo(() => getFurMaps(), []);

  useFrame(({clock}) => {
    const swing = moving ? Math.sin(clock.getElapsedTime() * 10) * 0.36 : 0;
    if (fl.current) fl.current.rotation.x = swing;
    if (br.current) br.current.rotation.x = swing;
    if (fr.current) fr.current.rotation.x = -swing;
    if (bl.current) bl.current.rotation.x = -swing;
  });

  return (
    <group>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.48, 14]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.68, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.21, 0.44, 10, 16]} />
        <meshStandardMaterial color={color} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.016} roughness={0.84} />
      </mesh>
      <mesh position={[0, 0.92, -0.38]} rotation={[0.42, 0, 0]} castShadow>
        <cylinderGeometry args={[0.095, 0.14, 0.36, 12]} />
        <meshStandardMaterial color={color} map={fur.map} roughness={0.84} />
      </mesh>
      <mesh position={[0, 1.09, -0.55]} rotation={[1.25, 0, 0]} castShadow>
        <capsuleGeometry args={[0.105, 0.22, 10, 12]} />
        <meshStandardMaterial color={color} map={fur.map} roughness={0.84} />
      </mesh>
      <mesh position={[-0.095, 1.13, -0.58]}>
        <sphereGeometry args={[0.022, 8, 8]} />
        <meshStandardMaterial color="#18181b" roughness={0.16} />
      </mesh>
      <mesh position={[0.095, 1.13, -0.58]}>
        <sphereGeometry args={[0.022, 8, 8]} />
        <meshStandardMaterial color="#18181b" roughness={0.16} />
      </mesh>
      <mesh position={[0, 0.95, -0.66]} rotation={[0.2, 0, 0]}>
        <coneGeometry args={[0.045, 0.15, 8]} />
        <meshStandardMaterial color="#cec8be" map={fur.map} roughness={0.9} />
      </mesh>
      <mesh position={[-0.14, 1.08, -0.46]} rotation={[0.2, 0, 0.7]} scale={[0.5, 1.35, 0.65]}>
        <sphereGeometry args={[0.072, 10, 8]} />
        <meshStandardMaterial color={color} map={fur.map} roughness={0.84} />
      </mesh>
      <mesh position={[0.14, 1.08, -0.46]} rotation={[0.2, 0, -0.7]} scale={[0.5, 1.35, 0.65]}>
        <sphereGeometry args={[0.072, 10, 8]} />
        <meshStandardMaterial color={color} map={fur.map} roughness={0.84} />
      </mesh>
      <mesh position={[-0.075, 1.24, -0.45]} rotation={[-0.55, 0, 0.18]}>
        <coneGeometry args={[0.032, 0.23, 8]} />
        <meshStandardMaterial color="#57534e" roughness={0.68} />
      </mesh>
      <mesh position={[0.075, 1.24, -0.45]} rotation={[-0.55, 0, -0.18]}>
        <coneGeometry args={[0.032, 0.23, 8]} />
        <meshStandardMaterial color="#57534e" roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.84, 0.44]} rotation={[0.45, 0, 0]}>
        <capsuleGeometry args={[0.04, 0.14, 8, 10]} />
        <meshStandardMaterial color={color} map={fur.map} roughness={0.86} />
      </mesh>
      {[
        {ref: fl, x: -0.13, z: -0.25},
        {ref: fr, x: 0.13, z: -0.25},
        {ref: bl, x: -0.13, z: 0.25},
        {ref: br, x: 0.13, z: 0.25},
      ].map((leg, i) => (
        <group key={i} ref={leg.ref} position={[leg.x, 0.5, leg.z]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.038, 0.44, 10]} />
            <meshStandardMaterial color={color} map={fur.map} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.47, 0]}>
            <cylinderGeometry args={[0.04, 0.045, 0.06, 10]} />
            <meshStandardMaterial color="#24201c" roughness={0.82} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Curly-Fleece Natural Wool Sheep facing -Z with hooves at Y = 0. */
export function SmoothSheepModel({moving}: {moving: boolean}) {
  const fl = useRef<THREE.Group>(null);
  const fr = useRef<THREE.Group>(null);
  const bl = useRef<THREE.Group>(null);
  const br = useRef<THREE.Group>(null);
  const wool = useMemo(() => getWoolMaps(), []);

  useFrame(({clock}) => {
    const swing = moving ? Math.sin(clock.getElapsedTime() * 9.5) * 0.34 : 0;
    if (fl.current) fl.current.rotation.x = swing;
    if (br.current) br.current.rotation.x = swing;
    if (fr.current) fr.current.rotation.x = -swing;
    if (bl.current) bl.current.rotation.x = -swing;
  });

  return (
    <group>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.52, 14]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.68, 0]} scale={[1.05, 0.95, 1.25]} castShadow receiveShadow>
        <sphereGeometry args={[0.4, 16, 14]} />
        <meshStandardMaterial color="#f2ede2" map={wool.map} bumpMap={wool.bumpMap} bumpScale={0.03} roughness={0.94} />
      </mesh>
      <mesh position={[-0.22, 0.72, -0.14]} castShadow>
        <sphereGeometry args={[0.25, 12, 10]} />
        <meshStandardMaterial color="#ebe4d7" map={wool.map} bumpMap={wool.bumpMap} bumpScale={0.03} roughness={0.94} />
      </mesh>
      <mesh position={[0.22, 0.72, 0.14]} castShadow>
        <sphereGeometry args={[0.25, 12, 10]} />
        <meshStandardMaterial color="#ebe4d7" map={wool.map} bumpMap={wool.bumpMap} bumpScale={0.03} roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.74, 0.34]} castShadow>
        <sphereGeometry args={[0.28, 12, 10]} />
        <meshStandardMaterial color="#f2ede2" map={wool.map} bumpMap={wool.bumpMap} bumpScale={0.03} roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.76, -0.52]} rotation={[1.2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.13, 0.16, 10, 14]} />
        <meshStandardMaterial color="#3a393f" roughness={0.82} />
      </mesh>
      <mesh position={[-0.1, 0.8, -0.58]}>
        <sphereGeometry args={[0.024, 8, 8]} />
        <meshStandardMaterial color="#09090b" roughness={0.16} />
      </mesh>
      <mesh position={[0.1, 0.8, -0.58]}>
        <sphereGeometry args={[0.024, 8, 8]} />
        <meshStandardMaterial color="#09090b" roughness={0.16} />
      </mesh>
      <mesh position={[0, 0.9, -0.45]}>
        <sphereGeometry args={[0.13, 12, 10]} />
        <meshStandardMaterial color="#f2ede2" map={wool.map} bumpMap={wool.bumpMap} bumpScale={0.028} roughness={0.94} />
      </mesh>
      <mesh position={[-0.17, 0.78, -0.46]} rotation={[0, 0, 0.55]} scale={[1.2, 0.48, 0.65]}>
        <sphereGeometry args={[0.075, 10, 8]} />
        <meshStandardMaterial color="#3a393f" roughness={0.84} />
      </mesh>
      <mesh position={[0.17, 0.78, -0.46]} rotation={[0, 0, -0.55]} scale={[1.2, 0.48, 0.65]}>
        <sphereGeometry args={[0.075, 10, 8]} />
        <meshStandardMaterial color="#3a393f" roughness={0.84} />
      </mesh>
      <mesh position={[0, 0.68, 0.56]}>
        <sphereGeometry args={[0.1, 10, 8]} />
        <meshStandardMaterial color="#f2ede2" map={wool.map} roughness={0.94} />
      </mesh>
      {[
        {ref: fl, x: -0.15, z: -0.2},
        {ref: fr, x: 0.15, z: -0.2},
        {ref: bl, x: -0.15, z: 0.24},
        {ref: br, x: 0.15, z: 0.24},
      ].map((leg, i) => (
        <group key={i} ref={leg.ref} position={[leg.x, 0.42, leg.z]}>
          <mesh position={[0, -0.21, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.04, 0.42, 10]} />
            <meshStandardMaterial color="#3a393f" roughness={0.86} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Detailed Layered-Plumage Desi Hen facing -Z with feet strictly at Y = 0. */
export function SmoothHenModel({
  color,
  moving,
}: {
  color: string;
  moving: boolean;
}) {
  const bodyRef = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const fur = useMemo(() => getFurMaps(), []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const swing = moving ? Math.sin(t * 14) * 0.45 : 0;
    if (leftLeg.current) leftLeg.current.rotation.x = swing;
    if (rightLeg.current) rightLeg.current.rotation.x = -swing;
    if (bodyRef.current) {
      bodyRef.current.rotation.x = moving
        ? Math.sin(t * 14) * 0.08
        : Math.max(0, Math.sin(t * 2.2)) * 0.16;
    }
  });

  return (
    <group>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.25, 12]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <group ref={bodyRef} position={[0, 0.34, 0]}>
        <mesh scale={[0.92, 0.9, 1.25]} castShadow receiveShadow>
          <sphereGeometry args={[0.21, 16, 14]} />
          <meshStandardMaterial color={color} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.015} roughness={0.82} />
        </mesh>
        <mesh position={[-0.18, 0.02, 0.02]} scale={[0.42, 0.72, 1.1]} castShadow>
          <sphereGeometry args={[0.145, 12, 10]} />
          <meshStandardMaterial color={color} map={fur.map} roughness={0.84} />
        </mesh>
        <mesh position={[0.18, 0.02, 0.02]} scale={[0.42, 0.72, 1.1]} castShadow>
          <sphereGeometry args={[0.145, 12, 10]} />
          <meshStandardMaterial color={color} map={fur.map} roughness={0.84} />
        </mesh>
        <mesh position={[0, 0.21, -0.2]} castShadow>
          <sphereGeometry args={[0.115, 14, 12]} />
          <meshStandardMaterial color={color} map={fur.map} roughness={0.82} />
        </mesh>
        {[-0.088, 0.088].map((ex, idx) => (
          <mesh key={idx} position={[ex, 0.24, -0.24]}>
            <sphereGeometry args={[0.018, 6, 6]} />
            <meshStandardMaterial color="#18181b" roughness={0.15} />
          </mesh>
        ))}
        <mesh position={[0, 0.2, -0.34]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.04, 0.12, 10]} />
          <meshStandardMaterial color="#d98916" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.33, -0.2]} scale={[0.42, 0.85, 1.15]}>
          <sphereGeometry args={[0.055, 10, 8]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.62} />
        </mesh>
        <mesh position={[0, 0.13, -0.28]}>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.62} />
        </mesh>
        <mesh position={[0, 0.15, 0.26]} rotation={[0.55, 0, 0]} scale={[0.72, 1.15, 0.45]}>
          <sphereGeometry args={[0.145, 12, 10]} />
          <meshStandardMaterial color={color} map={fur.map} roughness={0.86} />
        </mesh>
      </group>
      {[
        {ref: leftLeg, x: -0.075},
        {ref: rightLeg, x: 0.075},
      ].map((leg, i) => (
        <group key={i} ref={leg.ref} position={[leg.x, 0.2, 0]}>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.02, 0.018, 0.2, 8]} />
            <meshStandardMaterial color="#d98916" roughness={0.72} />
          </mesh>
          <mesh position={[0, -0.19, -0.03]} scale={[1.2, 0.3, 1.8]}>
            <sphereGeometry args={[0.032, 6, 6]} />
            <meshStandardMaterial color="#c47a12" roughness={0.78} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Natural Textured Friendly Village Farm Dog facing -Z with paws at Y = 0. */
export function SmoothDogModel({
  color,
  moving,
}: {
  color: string;
  moving: boolean;
}) {
  const fl = useRef<THREE.Group>(null);
  const fr = useRef<THREE.Group>(null);
  const bl = useRef<THREE.Group>(null);
  const br = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const fur = useMemo(() => getFurMaps(), []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const swing = moving ? Math.sin(t * 11) * 0.42 : 0;
    if (fl.current) fl.current.rotation.x = swing;
    if (br.current) br.current.rotation.x = swing;
    if (fr.current) fr.current.rotation.x = -swing;
    if (bl.current) bl.current.rotation.x = -swing;
    if (tail.current) tail.current.rotation.z = Math.sin(t * 8) * 0.4;
  });

  return (
    <group>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.44, 14]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.19, 0.46, 10, 16]} />
        <meshStandardMaterial color={color} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.018} roughness={0.82} />
      </mesh>
      {/* Lighter warm chest ruff */}
      <mesh position={[0, 0.52, -0.24]} scale={[0.88, 0.9, 0.72]}>
        <sphereGeometry args={[0.165, 10, 8]} />
        <meshStandardMaterial color="#e6cfa8" map={fur.map} roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.67, -0.3]} rotation={[0.6, 0, 0]}>
        <torusGeometry args={[0.145, 0.03, 10, 16]} />
        <meshStandardMaterial color="#991b1b" roughness={0.52} />
      </mesh>
      <mesh position={[0, 0.82, -0.44]} castShadow>
        <sphereGeometry args={[0.17, 14, 14]} />
        <meshStandardMaterial color={color} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.016} roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.77, -0.61]} scale={[0.85, 0.75, 1.1]}>
        <sphereGeometry args={[0.1, 12, 10]} />
        <meshStandardMaterial color="#592910" map={fur.map} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.79, -0.71]}>
        <sphereGeometry args={[0.036, 10, 8]} />
        <meshStandardMaterial color="#18181b" roughness={0.2} />
      </mesh>
      {[-0.085, 0.085].map((ex, idx) => (
        <group key={idx} position={[ex, 0.87, -0.57]}>
          <mesh>
            <sphereGeometry args={[0.025, 8, 8]} />
            <meshStandardMaterial color="#18181b" roughness={0.14} />
          </mesh>
          <mesh position={[0.007, 0.008, -0.018]}>
            <sphereGeometry args={[0.007, 6, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.56, -0.37]}>
        <cylinderGeometry args={[0.034, 0.034, 0.014, 10]} />
        <meshStandardMaterial color="#d4a017" metalness={0.78} roughness={0.24} />
      </mesh>
      <mesh position={[-0.16, 0.82, -0.4]} rotation={[0.1, 0, 0.3]} scale={[0.45, 1.25, 0.7]}>
        <sphereGeometry args={[0.085, 10, 8]} />
        <meshStandardMaterial color="#592910" map={fur.map} roughness={0.84} />
      </mesh>
      <mesh position={[0.16, 0.82, -0.4]} rotation={[0.1, 0, -0.3]} scale={[0.45, 1.25, 0.7]}>
        <sphereGeometry args={[0.085, 10, 8]} />
        <meshStandardMaterial color="#592910" map={fur.map} roughness={0.84} />
      </mesh>
      <group ref={tail} position={[0, 0.66, 0.4]}>
        <mesh position={[0, 0.14, 0.1]} rotation={[0.7, 0, 0]}>
          <capsuleGeometry args={[0.038, 0.25, 8, 10]} />
          <meshStandardMaterial color={color} map={fur.map} roughness={0.84} />
        </mesh>
      </group>
      {[
        {ref: fl, x: -0.12, z: -0.24},
        {ref: fr, x: 0.12, z: -0.24},
        {ref: bl, x: -0.12, z: 0.24},
        {ref: br, x: 0.12, z: 0.24},
      ].map((leg, i) => (
        <group key={i} ref={leg.ref} position={[leg.x, 0.42, leg.z]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <cylinderGeometry args={[0.052, 0.04, 0.4, 10]} />
            <meshStandardMaterial color={color} map={fur.map} roughness={0.84} />
          </mesh>
          <mesh position={[0, -0.39, -0.02]} scale={[1.0, 0.6, 1.35]}>
            <sphereGeometry args={[0.048, 8, 6]} />
            <meshStandardMaterial color="#e6cfa8" roughness={0.86} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Natural Textured Agile Farm Guard Cat authored facing -Z with paws strictly at Y = 0.
 * Features fur texture, pointed feline ears, emerald cat eyes, white bib/paws, dorsal tabby stripes,
 * leather bell collar when tamed, and a graceful curved upright tail.
 */
export function SmoothCatModel({
  moving,
  sprinting = false,
  collared = false,
  coatColor = '#d97a26',
  stripeColor = '#8c420b',
  collarColor = '#b91c1c',
}: {
  moving: boolean;
  sprinting?: boolean;
  collared?: boolean;
  coatColor?: string;
  stripeColor?: string;
  collarColor?: string;
}) {
  const fl = useRef<THREE.Group>(null);
  const fr = useRef<THREE.Group>(null);
  const bl = useRef<THREE.Group>(null);
  const br = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const fur = useMemo(() => getFurMaps(), []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const freq = sprinting ? 17 : 11;
    const amp = sprinting ? 0.56 : 0.36;
    const swing = moving ? Math.sin(t * freq) * amp : 0;
    if (fl.current) fl.current.rotation.x = swing;
    if (br.current) br.current.rotation.x = swing;
    if (fr.current) fr.current.rotation.x = -swing;
    if (bl.current) bl.current.rotation.x = -swing;
    if (tail.current) {
      tail.current.rotation.z = Math.sin(t * (sprinting ? 9.5 : 3.6)) * 0.28;
      tail.current.rotation.x = sprinting ? -0.3 : 0.08;
    }
    if (head.current) {
      head.current.rotation.y = moving ? 0 : Math.sin(t * 1.4) * 0.22;
    }
  });

  const furCol = coatColor;
  const stripe = stripeColor;

  return (
    <group scale={[1.12, 1.12, 1.12]}>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.38, 14]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.18} depthWrite={false} />
      </mesh>

      <mesh position={[0, 0.42, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.92, 1.0, 0.92]} castShadow receiveShadow>
        <capsuleGeometry args={[0.145, 0.42, 10, 14]} />
        <meshStandardMaterial color={furCol} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.016} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.4, -0.22]} scale={[0.82, 0.9, 0.72]}>
        <sphereGeometry args={[0.135, 10, 8]} />
        <meshStandardMaterial color="#f5efe2" map={fur.map} roughness={0.84} />
      </mesh>
      {[-0.1, 0.04, 0.18].map((sz, idx) => (
        <mesh key={idx} position={[0, 0.51, sz]} scale={[1.05, 0.35, 0.36]}>
          <sphereGeometry args={[0.135, 8, 6]} />
          <meshStandardMaterial color={stripe} map={fur.map} roughness={0.82} />
        </mesh>
      ))}

      {collared && (
        <group position={[0, 0.52, -0.26]} rotation={[0.55, 0, 0]}>
          <mesh>
            <torusGeometry args={[0.115, 0.024, 8, 14]} />
            <meshStandardMaterial color={collarColor} roughness={0.48} />
          </mesh>
          <mesh position={[0, -0.12, -0.02]}>
            <sphereGeometry args={[0.036, 8, 8]} />
            <meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.22} />
          </mesh>
        </group>
      )}

      <group ref={head} position={[0, 0.62, -0.34]}>
        <mesh scale={[1.04, 0.96, 0.96]} castShadow>
          <sphereGeometry args={[0.155, 14, 12]} />
          <meshStandardMaterial color={furCol} map={fur.map} bumpMap={fur.bumpMap} bumpScale={0.016} roughness={0.76} />
        </mesh>
        <mesh position={[-0.042, -0.04, -0.135]} scale={[1.0, 0.85, 0.75]}>
          <sphereGeometry args={[0.052, 8, 8]} />
          <meshStandardMaterial color="#f5efe2" map={fur.map} roughness={0.84} />
        </mesh>
        <mesh position={[0.042, -0.04, -0.135]} scale={[1.0, 0.85, 0.75]}>
          <sphereGeometry args={[0.052, 8, 8]} />
          <meshStandardMaterial color="#f5efe2" map={fur.map} roughness={0.84} />
        </mesh>
        <mesh position={[0, -0.015, -0.165]}>
          <sphereGeometry args={[0.026, 8, 6]} />
          <meshStandardMaterial color="#e07a9c" roughness={0.42} />
        </mesh>
        {[-0.068, 0.068].map((ex, idx) => (
          <group key={idx} position={[ex, 0.032, -0.132]}>
            <mesh>
              <sphereGeometry args={[0.03, 10, 8]} />
              <meshStandardMaterial
                color="#2ea874"
                emissive="#0f6b46"
                emissiveIntensity={0.28}
                roughness={0.14}
              />
            </mesh>
            <mesh position={[0, 0, -0.02]} scale={[0.46, 1.0, 0.5]}>
              <sphereGeometry args={[0.018, 6, 6]} />
              <meshStandardMaterial color="#09090b" />
            </mesh>
          </group>
        ))}
        {[-0.095, 0.095].map((ex, idx) => (
          <group
            key={idx}
            position={[ex, 0.16, -0.01]}
            rotation={[0.08, 0, idx === 0 ? 0.24 : -0.24]}>
            <mesh castShadow>
              <coneGeometry args={[0.062, 0.165, 4]} />
              <meshStandardMaterial color={furCol} map={fur.map} roughness={0.78} />
            </mesh>
            <mesh position={[0, -0.01, -0.022]} scale={[0.6, 0.7, 0.5]}>
              <coneGeometry args={[0.05, 0.13, 4]} />
              <meshStandardMaterial color="#e6a3b8" roughness={0.76} />
            </mesh>
          </group>
        ))}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.11, -0.035, -0.12]}>
            <mesh rotation={[0, 0, side * 0.08]}>
              <boxGeometry args={[0.14, 0.008, 0.008]} />
              <meshBasicMaterial color="#f5f5f4" />
            </mesh>
            <mesh position={[0, -0.024, 0]} rotation={[0, 0, -side * 0.14]}>
              <boxGeometry args={[0.13, 0.008, 0.008]} />
              <meshBasicMaterial color="#f5f5f4" />
            </mesh>
          </group>
        ))}
      </group>

      <group ref={tail} position={[0, 0.48, 0.34]}>
        <mesh position={[0, 0.18, 0.12]} rotation={[0.48, 0, 0]}>
          <capsuleGeometry args={[0.034, 0.32, 6, 8]} />
          <meshStandardMaterial color={furCol} map={fur.map} roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.36, 0.24]} rotation={[0.1, 0, 0]}>
          <capsuleGeometry args={[0.03, 0.2, 6, 8]} />
          <meshStandardMaterial color={stripe} map={fur.map} roughness={0.82} />
        </mesh>
      </group>

      {[
        {ref: fl, x: -0.095, z: -0.2},
        {ref: fr, x: 0.095, z: -0.2},
        {ref: bl, x: -0.095, z: 0.2},
        {ref: br, x: 0.095, z: 0.2},
      ].map((leg, i) => (
        <group key={i} ref={leg.ref} position={[leg.x, 0.32, leg.z]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <cylinderGeometry args={[0.042, 0.034, 0.28, 10]} />
            <meshStandardMaterial color={furCol} map={fur.map} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.29, -0.015]} scale={[1.0, 0.65, 1.3]}>
            <sphereGeometry args={[0.042, 8, 6]} />
            <meshStandardMaterial color="#f5efe2" roughness={0.84} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Natural Textured Individually Sculpted Fruit Models (Apple, Chaunsa Mango, Dimpled Orange & Banana Bunch). */
export function RealisticFruitItem({
  kind,
  position,
}: {
  kind: FruitTreeKind;
  position: [number, number, number];
}) {
  const skin = useMemo(() => getFruitSkinMaps(kind), [kind]);

  if (kind === 'apple') {
    return (
      <group position={position} scale={[1.24, 1.24, 1.24]}>
        <mesh scale={[1.05, 0.92, 1.05]}>
          <sphereGeometry args={[0.2, 14, 12]} />
          <meshStandardMaterial
            map={skin.map}
            bumpMap={skin.bumpMap}
            bumpScale={0.012}
            emissive="#7f1d1d"
            emissiveIntensity={0.08}
            roughness={0.28}
          />
        </mesh>
        {/* Subtle bottom blossom calyx */}
        <mesh position={[0, -0.175, 0]}>
          <cylinderGeometry args={[0.025, 0.015, 0.03, 6]} />
          <meshStandardMaterial color="#422006" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.19, 0]} rotation={[0.08, 0, 0.1]}>
          <cylinderGeometry args={[0.013, 0.018, 0.095, 8]} />
          <meshStandardMaterial color="#4a2e16" roughness={0.9} />
        </mesh>
        <mesh position={[0.072, 0.21, 0]} rotation={[0.15, 0, -0.45]} scale={[1.55, 0.28, 0.72]}>
          <sphereGeometry args={[0.05, 8, 6]} />
          <meshStandardMaterial color="#2f7d32" roughness={0.65} />
        </mesh>
      </group>
    );
  }

  if (kind === 'mango') {
    return (
      <group position={position} rotation={[0.12, 0, 0.24]} scale={[1.26, 1.26, 1.26]}>
        <mesh scale={[0.84, 1.34, 0.78]}>
          <sphereGeometry args={[0.21, 14, 12]} />
          <meshStandardMaterial
            map={skin.map}
            bumpMap={skin.bumpMap}
            bumpScale={0.01}
            emissive="#92400e"
            emissiveIntensity={0.08}
            roughness={0.32}
          />
        </mesh>
        <mesh position={[0.036, -0.175, 0.02]} scale={[0.66, 0.92, 0.64]}>
          <sphereGeometry args={[0.145, 12, 10]} />
          <meshStandardMaterial map={skin.map} roughness={0.34} />
        </mesh>
        <mesh position={[0, 0.28, 0]}>
          <cylinderGeometry args={[0.014, 0.018, 0.11, 8]} />
          <meshStandardMaterial color="#4a2e16" roughness={0.9} />
        </mesh>
        <mesh position={[-0.068, 0.27, 0]} rotation={[0, 0, 0.45]} scale={[1.6, 0.22, 0.6]}>
          <sphereGeometry args={[0.048, 8, 6]} />
          <meshStandardMaterial color="#286826" roughness={0.72} />
        </mesh>
      </group>
    );
  }

  if (kind === 'orange') {
    return (
      <group position={position} scale={[1.24, 1.24, 1.24]}>
        <mesh>
          <sphereGeometry args={[0.2, 14, 12]} />
          <meshStandardMaterial
            map={skin.map}
            bumpMap={skin.bumpMap}
            bumpScale={0.024}
            emissive="#9a3412"
            emissiveIntensity={0.08}
            roughness={0.44}
          />
        </mesh>
        <mesh position={[0, 0.19, 0]} scale={[1.2, 0.35, 1.2]}>
          <sphereGeometry args={[0.044, 8, 6]} />
          <meshStandardMaterial color="#1f6127" roughness={0.75} />
        </mesh>
        <mesh position={[0.072, 0.2, 0]} rotation={[0.12, 0, -0.4]} scale={[1.55, 0.26, 0.72]}>
          <sphereGeometry args={[0.05, 8, 6]} />
          <meshStandardMaterial color="#2f7d32" roughness={0.68} />
        </mesh>
      </group>
    );
  }

  // Banana: natural curved hand of textured golden bananas hanging from a green pedicel stalk
  return (
    <group position={position} scale={[1.26, 1.26, 1.26]}>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.036, 0.048, 0.34, 8]} />
        <meshStandardMaterial color="#486b1a" roughness={0.82} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const ang = (i / 6) * Math.PI * 2;
        return (
          <group key={i} rotation={[0, ang, 0]}>
            <mesh position={[0.12, -0.05, 0]} rotation={[0, 0, 0.55]}>
              <torusGeometry args={[0.15, 0.048, 8, 12, Math.PI * 0.82]} />
              <meshStandardMaterial
                map={skin.map}
                bumpMap={skin.bumpMap}
                bumpScale={0.012}
                emissive="#854d0e"
                emissiveIntensity={0.08}
                roughness={0.42}
              />
            </mesh>
            <mesh position={[0.165, -0.185, 0]}>
              <sphereGeometry args={[0.026, 6, 6]} />
              <meshStandardMaterial color="#3b1d08" roughness={0.9} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
