import {useFrame, useThree} from '@react-three/fiber';
import {
  CuboidCollider,
  CylinderCollider,
  RigidBody,
} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {DAY_FRACTION, LEVEL_UNLOCKS} from '../constants';
import type {AtmosphereState} from './FarmWorld';
import {SmoothFarmerModel} from './SmoothModels';

/** Khali (West) Side Desi Bazaar coordinates (unlocks at Level 20). */
export const BAZAAR_GATE_X = -62;
export const BAZAAR_MIN_X = -104;
export const BAZAAR_MAX_X = -62;
export const BAZAAR_MIN_Z = -20;
export const BAZAAR_MAX_Z = 20;
export const BAZAAR_SHOP_POS = {x: -82, z: -12.5} as const;
export const BAZAAR_SHOP_INTERACT = {x: -82, z: -8.6} as const;

/** Cozy Chai Dhaba, Chaupal & Produce Corner directly West (left) of the Desi Bazaar. */
export const DHABA_MIN_X = -142;
export const DHABA_MAX_X = -102;
export const DHABA_MIN_Z = -20;
export const DHABA_MAX_Z = 20;

/** Checks if Tariq is approaching ANY side (East, West, North, or South) of the locked Desi Bazaar perimeter. */
export function isNearBazaarGate(x: number, z: number): boolean {
  const nearOuterBox =
    x >= BAZAAR_MIN_X - 3.6 &&
    x <= BAZAAR_MAX_X + 4.2 &&
    z >= BAZAAR_MIN_Z - 3.6 &&
    z <= BAZAAR_MAX_Z + 3.6;
  const strictlyInside =
    x > BAZAAR_MIN_X + 2.2 &&
    x < BAZAAR_MAX_X - 2.2 &&
    z > BAZAAR_MIN_Z + 2.2 &&
    z < BAZAAR_MAX_Z - 2.2;
  return nearOuterBox && !strictlyInside;
}

/** Checks if a position falls inside the sealed Desi Bazaar interior footprint (used to block entry < Lv.20). */
export function isInsideBazaarInterior(x: number, z: number): boolean {
  return x > -101.6 && x < -62.4 && z > -18.6 && z < 18.6;
}

/** Checks if Tariq is standing in front of the Grand Desi Bazaar Trade Stall. */
export function isNearBazaarShop(x: number, z: number): boolean {
  return (
    Math.hypot(x - BAZAAR_SHOP_INTERACT.x, z - BAZAAR_SHOP_INTERACT.z) <= 4.2 ||
    Math.hypot(x - BAZAAR_SHOP_POS.x, z - BAZAAR_SHOP_POS.z) <= 4.8
  );
}

/** Smoothly glowing decorative lantern used throughout the Desi Bazaar & Chai Dhaba. */
function BazaarGlowLantern({
  position,
  atmosphereRef,
  scale = 1,
}: {
  position: [number, number, number];
  atmosphereRef: MutableRefObject<AtmosphereState>;
  scale?: number;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    if (!matRef.current) return;
    const g = atmosphereRef.current.nightGlow;
    matRef.current.emissiveIntensity = 0.25 + g * 2.8;
  });

  return (
    <group position={position} scale={[scale, scale, scale]}>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.26, 6]} />
        <meshStandardMaterial color="#292524" roughness={0.7} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.14, 0.11, 0.28, 10]} />
        <meshStandardMaterial
          ref={matRef}
          color="#fef3c7"
          emissive="#fb923c"
          emissiveIntensity={0.25}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0, 0.17, 0]}>
        <coneGeometry args={[0.21, 0.13, 10]} />
        <meshStandardMaterial color="#44403c" roughness={0.75} />
      </mesh>
      <mesh position={[0, -0.16, 0]}>
        <sphereGeometry args={[0.06, 8, 6]} />
        <meshStandardMaterial color="#78350f" roughness={0.8} />
      </mesh>
    </group>
  );
}

/** Ornate Bazaar Lamp Post with carved base, curved arm, and warm night globe. */
function BazaarLampPost({
  position,
  atmosphereRef,
}: {
  position: [number, number, number];
  atmosphereRef: MutableRefObject<AtmosphereState>;
  [key: string]: any;
}) {
  const globeRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    if (!globeRef.current) return;
    globeRef.current.emissiveIntensity = 0.2 + atmosphereRef.current.nightGlow * 3.0;
  });

  return (
    <group position={position}>
      {/* Carved sandstone pedestal base */}
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.34, 0.48, 10]} />
        <meshStandardMaterial color="#c4b299" roughness={0.88} />
      </mesh>
      {/* Wrought-iron lamp pole */}
      <mesh position={[0, 1.95, 0]} castShadow>
        <cylinderGeometry args={[0.065, 0.095, 3.2, 10]} />
        <meshStandardMaterial color="#27272a" roughness={0.55} metalness={0.45} />
      </mesh>
      {/* Decorative collar & brass cap */}
      <mesh position={[0, 3.55, 0]}>
        <torusGeometry args={[0.14, 0.035, 8, 14]} />
        <meshStandardMaterial color="#b45309" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Warm glowing glass lantern globe */}
      <mesh position={[0, 3.78, 0]}>
        <sphereGeometry args={[0.24, 12, 10]} />
        <meshStandardMaterial
          ref={globeRef}
          color="#fef9c3"
          emissive="#fb923c"
          emissiveIntensity={0.2}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0, 4.06, 0]}>
        <coneGeometry args={[0.28, 0.18, 10]} />
        <meshStandardMaterial color="#27272a" roughness={0.6} metalness={0.4} />
      </mesh>
    </group>
  );
}

/**
 * Dynamic Sun (7-Minute Day) & Moon (5-Minute Night) moving across the sky in real time
 * according to `atmosphereRef.current.cycleT`, anchored smoothly above the active camera.
 */
export function CelestialSunAndMoon({
  atmosphereRef,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const {camera} = useThree();
  const sunGroupRef = useRef<THREE.Group>(null);
  const sunCoreMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const sunHaloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const moonGroupRef = useRef<THREE.Group>(null);
  const moonCoreMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const moonHaloMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const daySunColor = useMemo(() => new THREE.Color('#fff7c2'), []);
  const horizonSunColor = useMemo(() => new THREE.Color('#ff8c42'), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const atm = atmosphereRef.current;
    const t = atm.cycleT;
    const rainDim = 1 - atm.rainBlend * 0.68;
    const orbitRadius = 155;

    if (sunGroupRef.current) {
      const isDayArc = t < DAY_FRACTION + 0.03;
      const dayProg = THREE.MathUtils.clamp(t / DAY_FRACTION, 0, 1);
      const sunAngle = dayProg * Math.PI;
      const sunX = Math.cos(sunAngle) * orbitRadius;
      const sunY = Math.sin(sunAngle) * 112 - 6;
      const sunZ = -68;
      const visible = isDayArc && sunY > -10;
      sunGroupRef.current.visible = visible;
      if (visible) {
        sunGroupRef.current.position.set(
          camera.position.x + sunX,
          sunY,
          camera.position.z + sunZ,
        );
        const lowHorizon = THREE.MathUtils.smoothstep(28, 2, sunY);
        tmpColor.copy(daySunColor).lerp(horizonSunColor, lowHorizon);
        if (sunCoreMatRef.current) {
          sunCoreMatRef.current.color.copy(tmpColor);
          sunCoreMatRef.current.opacity =
            THREE.MathUtils.smoothstep(sunY, -8, 6) * rainDim;
        }
        if (sunHaloMatRef.current) {
          sunHaloMatRef.current.color.copy(tmpColor);
          sunHaloMatRef.current.opacity =
            THREE.MathUtils.smoothstep(sunY, -4, 12) * 0.34 * rainDim;
        }
      }
    }

    if (moonGroupRef.current) {
      const isNightArc = t >= DAY_FRACTION - 0.02;
      const nightProg = THREE.MathUtils.clamp(
        (t - DAY_FRACTION) / (1 - DAY_FRACTION),
        0,
        1,
      );
      const moonAngle = nightProg * Math.PI;
      const moonX = Math.cos(moonAngle) * orbitRadius;
      const moonY = Math.sin(moonAngle) * 106 - 6;
      const moonZ = -72;
      const visible = isNightArc && moonY > -10;
      moonGroupRef.current.visible = visible;
      if (visible) {
        moonGroupRef.current.position.set(
          camera.position.x + moonX,
          moonY,
          camera.position.z + moonZ,
        );
        const fade = THREE.MathUtils.smoothstep(moonY, -6, 10) * rainDim;
        if (moonCoreMatRef.current) moonCoreMatRef.current.opacity = fade;
        if (moonHaloMatRef.current) moonHaloMatRef.current.opacity = fade * 0.28;
      }
    }
  });

  return (
    <group>
      <group ref={sunGroupRef}>
        <mesh>
          <sphereGeometry args={[7.2, 20, 16]} />
          <meshBasicMaterial
            ref={sunCoreMatRef}
            color="#fff7c2"
            transparent
            opacity={1}
            fog={false}
            depthWrite={false}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[12.5, 18, 14]} />
          <meshBasicMaterial
            ref={sunHaloMatRef}
            color="#fde047"
            transparent
            opacity={0.32}
            fog={false}
            depthWrite={false}
          />
        </mesh>
      </group>

      <group ref={moonGroupRef} visible={false}>
        <mesh>
          <sphereGeometry args={[5.8, 20, 16]} />
          <meshBasicMaterial
            ref={moonCoreMatRef}
            color="#fefce8"
            transparent
            opacity={0}
            fog={false}
            depthWrite={false}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[9.8, 16, 12]} />
          <meshBasicMaterial
            ref={moonHaloMatRef}
            color="#bae6fd"
            transparent
            opacity={0}
            fog={false}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}

interface BazaarStallSpec {
  x: number;
  z: number;
  rotY: number;
  stripeColor: string;
  goodsColors: readonly string[];
  shopkeeperKurta: string;
  shopkeeperCap: string;
  kind: 'spices' | 'pottery' | 'fabrics' | 'sweets' | 'fruits';
}

const BAZAAR_STALLS: readonly BazaarStallSpec[] = [
  {
    x: -72,
    z: -12.5,
    rotY: 0,
    stripeColor: '#ea580c',
    goodsColors: ['#facc15', '#dc2626', '#65a30d', '#f97316'],
    shopkeeperKurta: '#0f766e',
    shopkeeperCap: '#fef3c7',
    kind: 'spices',
  },
  {
    x: -92,
    z: -12.5,
    rotY: 0,
    stripeColor: '#9333ea',
    goodsColors: ['#ec4899', '#38bdf8', '#facc15', '#a855f7'],
    shopkeeperKurta: '#b91c1c',
    shopkeeperCap: '#fde68a',
    kind: 'fabrics',
  },
  {
    x: -72,
    z: 12.5,
    rotY: Math.PI,
    stripeColor: '#16a34a',
    goodsColors: ['#f59e0b', '#ef4444', '#f97316', '#fde047'],
    shopkeeperKurta: '#1d4ed8',
    shopkeeperCap: '#ffffff',
    kind: 'fruits',
  },
  {
    x: -82,
    z: 12.5,
    rotY: Math.PI,
    stripeColor: '#d97706',
    goodsColors: ['#b45309', '#c2410c', '#9a3412', '#d97706'],
    shopkeeperKurta: '#7c2d12',
    shopkeeperCap: '#fef3c7',
    kind: 'pottery',
  },
  {
    x: -92,
    z: 12.5,
    rotY: Math.PI,
    stripeColor: '#e11d48',
    goodsColors: ['#fef08a', '#fbbf24', '#f472b6', '#e0f2fe'],
    shopkeeperKurta: '#047857',
    shopkeeperCap: '#fde047',
    kind: 'sweets',
  },
];

/** Single lively Desi Bazaar Market Stall with hanging warm night lanterns, goods & shopkeeper NPC. */
function BazaarMarketStall({
  spec,
  atmosphereRef,
}: {
  spec: BazaarStallSpec;
  atmosphereRef: MutableRefObject<AtmosphereState>;
  [key: string]: any;
}) {
  return (
    <group position={[spec.x, 0, spec.z]} rotation={[0, spec.rotY, 0]}>
      <RigidBody type="fixed" colliders={false} name={`bazaar-stall-${spec.kind}`}>
        <CuboidCollider args={[2.6, 1.5, 1.4]} position={[0, 1.5, 0]} />

        <mesh position={[0, 0.1, 0]} receiveShadow>
          <boxGeometry args={[5.4, 0.2, 2.9]} />
          <meshStandardMaterial color="#785230" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.65, 0.4]} castShadow receiveShadow>
          <boxGeometry args={[4.8, 0.98, 1.25]} />
          <meshStandardMaterial color="#9c6638" roughness={0.86} />
        </mesh>

        {[
          [-2.3, -1.0],
          [2.3, -1.0],
          [-2.3, 1.0],
          [2.3, 1.0],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px, 1.5, pz]} castShadow>
            <cylinderGeometry args={[0.1, 0.12, 2.9, 10]} />
            <meshStandardMaterial color="#59351c" roughness={0.9} />
          </mesh>
        ))}

        {[-1.8, -0.9, 0, 0.9, 1.8].map((sx, idx) => (
          <group key={idx} position={[sx, 2.95, 0.05]}>
            <mesh rotation={[0.2, 0, 0]} castShadow>
              <boxGeometry args={[0.92, 0.14, 3.2]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? spec.stripeColor : '#fef3c7'}
                roughness={0.74}
              />
            </mesh>
            {/* Scalloped decorative front awning valance */}
            <mesh position={[0, -0.34, 1.56]} scale={[1.05, 0.72, 0.25]}>
              <sphereGeometry args={[0.42, 10, 8]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? spec.stripeColor : '#fef3c7'}
                roughness={0.76}
              />
            </mesh>
          </group>
        ))}

        {/* Warm hanging stall lanterns on left & right front eaves */}
        <BazaarGlowLantern position={[-2.15, 2.42, 1.15]} atmosphereRef={atmosphereRef} />
        <BazaarGlowLantern position={[2.15, 2.42, 1.15]} atmosphereRef={atmosphereRef} />

        {spec.goodsColors.map((col, idx) => {
          const gx = -1.5 + idx * 1.0;
          if (spec.kind === 'pottery') {
            return (
              <group key={idx} position={[gx, 1.15, 0.45]}>
                <mesh position={[0, 0.22, 0]}>
                  <sphereGeometry args={[0.24, 12, 10]} />
                  <meshStandardMaterial color={col} roughness={0.74} />
                </mesh>
                <mesh position={[0, 0.44, 0]}>
                  <torusGeometry args={[0.1, 0.028, 6, 12]} />
                  <meshStandardMaterial color="#7c2d12" />
                </mesh>
              </group>
            );
          }
          if (spec.kind === 'fabrics') {
            return (
              <mesh
                key={idx}
                position={[gx, 1.28, 0.45]}
                rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.16, 0.16, 0.72, 10]} />
                <meshStandardMaterial color={col} roughness={0.82} />
              </mesh>
            );
          }
          return (
            <group key={idx} position={[gx, 1.2, 0.45]}>
              <mesh>
                <cylinderGeometry args={[0.3, 0.22, 0.16, 10]} />
                <meshStandardMaterial color="#6b4423" roughness={0.9} />
              </mesh>
              <mesh position={[0, 0.14, 0]}>
                <sphereGeometry args={[0.24, 10, 8]} />
                <meshStandardMaterial color={col} roughness={0.58} />
              </mesh>
            </group>
          );
        })}
      </RigidBody>

      <group position={[0, 0.2, -0.58]} rotation={[0, Math.PI, 0]}>
        <SmoothFarmerModel
          state="idle"
          equippedTool="none"
          skinColor="#c98e63"
          kurtaColor={spec.shopkeeperKurta}
          pantsColor="#f5f5f4"
          capColor={spec.shopkeeperCap}
          scarfColor="#f59e0b"
          scale={0.96}
        />
      </group>
    </group>
  );
}

/** Warm Festive Overhead String Lights + Pennant Cables across the Desi Bazaar. */
function BazaarOverheadStringLights({
  atmosphereRef,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const bulbMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    if (!bulbMatRef.current) return;
    bulbMatRef.current.emissiveIntensity =
      0.3 + atmosphereRef.current.nightGlow * 3.4;
  });

  return (
    <group>
      {/* Shared glowing fairy-bulb material across all 3 festive string lines */}
      {[-72, -82, -92].map((bx, idx) => (
        <group key={idx} position={[bx, 4.35, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 22, 6]} />
            <meshStandardMaterial color="#59351c" />
          </mesh>
          {[-9, -6, -3, 0, 3, 6, 9].map((pz, pIdx) => (
            <group key={pIdx} position={[0, 0, pz]}>
              <mesh position={[0, -0.22, 0]}>
                <coneGeometry args={[0.28, 0.44, 4]} />
                <meshStandardMaterial
                  color={
                    ['#f43f5e', '#facc15', '#38bdf8', '#22c55e', '#fb923c'][
                      (idx + pIdx) % 5
                    ]
                  }
                />
              </mesh>
              <mesh position={[0, -0.14, 1.35]}>
                <sphereGeometry args={[0.13, 8, 6]} />
                <meshStandardMaterial
                  ref={idx === 0 && pIdx === 0 ? bulbMatRef : undefined}
                  color="#fef9c3"
                  emissive="#fbbf24"
                  emissiveIntensity={0.9}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Cozy Desi Chai Dhaba, Shaded Village Chaupal & Produce/Grain Corner
 * filling the West (left) side directly beside the Desi Bazaar (x: -138..-103, z: -18..18).
 */
function DesiChaiDhabaAndChaupal({
  createSignTex,
  atmosphereRef,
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
}) {
  const dhabaLightRef = useRef<THREE.PointLight>(null);
  const chaupalLightRef = useRef<THREE.PointLight>(null);
  const grainLightRef = useRef<THREE.PointLight>(null);
  const emberMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const dhabaSignTex = useMemo(
    () =>
      createSignTex(
        'DESI CHAI DHABA',
        'GARAM CHAI & VILLAGE CHAUPAL',
        '#7c2d12',
        '#fbbf24',
        '#fef3c7',
        '#fde047',
      ),
    [createSignTex],
  );

  const grainSignTex = useMemo(
    () =>
      createSignTex(
        'GRAIN & PRODUCE YARD',
        'FRESH WHEAT, RICE & FRUITS',
        '#14532d',
        '#fbbf24',
        '#fef9c3',
        '#86efac',
      ),
    [createSignTex],
  );

  useEffect(() => {
    return () => {
      dhabaSignTex.dispose();
      grainSignTex.dispose();
    };
  }, [dhabaSignTex, grainSignTex]);

  useFrame(({clock}) => {
    const g = atmosphereRef.current.nightGlow;
    if (dhabaLightRef.current) dhabaLightRef.current.intensity = 4 + g * 22;
    if (chaupalLightRef.current) chaupalLightRef.current.intensity = g * 20;
    if (grainLightRef.current) grainLightRef.current.intensity = g * 18;
    if (emberMatRef.current) {
      emberMatRef.current.emissiveIntensity =
        1.1 + Math.sin(clock.getElapsedTime() * 6.5) * 0.35;
    }
  });

  return (
    <group>
      {/* Warm packed-earth & sandstone courtyard pad connecting cleanly to the Bazaar's West Arch */}
      <mesh
        position={[-121, 0.025, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[38, 36]} />
        <meshStandardMaterial color="#cfb589" roughness={0.93} />
      </mesh>
      {/* Connecting sandstone path straight West through the Bazaar West Arch to the Chaupal */}
      <mesh
        position={[-116, 0.035, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[28, 4.8]} />
        <meshStandardMaterial color="#e0cfa9" roughness={0.9} />
      </mesh>

      {/* === 1. COZY DESI CHAI DHABA (North-West side: x = -115, z = -11.5) === */}
      <group position={[-115, 0, -11.5]}>
        <RigidBody type="fixed" colliders={false} name="desi-chai-dhaba">
          <CuboidCollider args={[3.4, 1.6, 1.8]} position={[0, 1.6, -0.6]} />

          {/* Raised timber dhaba floor */}
          <mesh position={[0, 0.12, 0]} receiveShadow>
            <boxGeometry args={[7.4, 0.24, 4.2]} />
            <meshStandardMaterial color="#875b34" roughness={0.9} />
          </mesh>
          {/* Back mud-plaster half-wall + side timber posts */}
          <mesh position={[0, 1.45, -1.9]} castShadow receiveShadow>
            <boxGeometry args={[7.2, 2.5, 0.28]} />
            <meshStandardMaterial color="#eedbc0" roughness={0.9} />
          </mesh>
          {[
            [-3.4, -1.8],
            [3.4, -1.8],
            [-3.4, 1.8],
            [0, 1.8],
            [3.4, 1.8],
          ].map(([px, pz], idx) => (
            <mesh key={idx} position={[px, 1.7, pz]} castShadow>
              <cylinderGeometry args={[0.12, 0.14, 3.2, 10]} />
              <meshStandardMaterial color="#59351c" roughness={0.9} />
            </mesh>
          ))}
          {/* Thatched / terracotta shaded dhaba roof */}
          <mesh position={[0, 3.45, 0.1]} rotation={[0.16, 0, 0]} castShadow>
            <boxGeometry args={[8.0, 0.26, 5.0]} />
            <meshStandardMaterial color="#b45309" roughness={0.86} />
          </mesh>

          {/* Clay Tandoor / Tea Hearth Counter with Glowing Embers & Brass Samovar Kettle */}
          <mesh position={[-1.4, 0.72, -0.3]} castShadow receiveShadow>
            <boxGeometry args={[3.2, 1.0, 1.25]} />
            <meshStandardMaterial color="#9c6638" roughness={0.86} />
          </mesh>
          {/* Clay stove with glowing coal embers */}
          <mesh position={[-2.2, 1.32, -0.3]} castShadow>
            <cylinderGeometry args={[0.38, 0.44, 0.36, 12]} />
            <meshStandardMaterial color="#8c4a2b" roughness={0.92} />
          </mesh>
          <mesh position={[-2.2, 1.51, -0.3]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.28, 12]} />
            <meshStandardMaterial
              ref={emberMatRef}
              color="#fb923c"
              emissive="#ea580c"
              emissiveIntensity={1.2}
            />
          </mesh>
          {/* Detailed Brass Samovar Tea Kettle with Curved Spout, Handle & Lid Finial */}
          <group position={[-2.2, 1.72, -0.3]}>
            <mesh castShadow>
              <sphereGeometry args={[0.24, 14, 12]} />
              <meshStandardMaterial color="#eab308" metalness={0.68} roughness={0.26} />
            </mesh>
            <mesh position={[0, 0.24, 0]}>
              <sphereGeometry args={[0.08, 10, 8]} />
              <meshStandardMaterial color="#ca8a04" metalness={0.7} roughness={0.28} />
            </mesh>
            <mesh position={[0.26, 0.06, 0]} rotation={[0, 0, -0.7]}>
              <cylinderGeometry args={[0.025, 0.055, 0.28, 8]} />
              <meshStandardMaterial color="#eab308" metalness={0.68} roughness={0.28} />
            </mesh>
            <mesh position={[-0.22, 0.04, 0]} rotation={[0, 0, Math.PI * 0.5]}>
              <torusGeometry args={[0.14, 0.026, 8, 12, Math.PI]} />
              <meshStandardMaterial color="#92400e" roughness={0.72} />
            </mesh>
          </group>
          {/* Brass Serving Tray with Terracotta Kulhad Chai Cups & Stacked Samosas */}
          <mesh position={[-0.95, 1.24, -0.15]} receiveShadow>
            <cylinderGeometry args={[0.52, 0.48, 0.04, 14]} />
            <meshStandardMaterial color="#d97706" metalness={0.55} roughness={0.35} />
          </mesh>
          {[-1.22, -0.95, -0.68].map((cx, idx) => (
            <group key={idx} position={[cx, 1.33, -0.15]}>
              <mesh>
                <cylinderGeometry args={[0.072, 0.052, 0.14, 10]} />
                <meshStandardMaterial color="#c2643a" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.062, 10]} />
                <meshStandardMaterial color="#b47842" roughness={0.3} />
              </mesh>
            </group>
          ))}

          {/* Signboard */}
          <mesh position={[0, 4.1, 2.0]} castShadow>
            <boxGeometry args={[4.4, 1.28, 0.14]} />
            <meshStandardMaterial color="#451a03" />
          </mesh>
          <mesh position={[0, 4.1, 2.09]}>
            <planeGeometry args={[4.25, 1.16]} />
            <meshBasicMaterial map={dhabaSignTex} />
          </mesh>

          <BazaarGlowLantern position={[-3.2, 2.85, 1.85]} atmosphereRef={atmosphereRef} />
          <BazaarGlowLantern position={[0, 2.85, 1.85]} atmosphereRef={atmosphereRef} />
          <BazaarGlowLantern position={[3.2, 2.85, 1.85]} atmosphereRef={atmosphereRef} />
        </RigidBody>

        {/* Cheerful Chaiwala NPC serving hot tea */}
        <group position={[-1.4, 0.24, -1.25]} rotation={[0, Math.PI, 0]}>
          <SmoothFarmerModel
            state="idle"
            equippedTool="none"
            skinColor="#c98e63"
            kurtaColor="#d97706"
            pantsColor="#f5f5f4"
            capColor="#ffffff"
            scarfColor="#dc2626"
            scale={0.98}
          />
        </group>

        {/* Shaded Outdoor Seating: Woven Charpais + Low Tea Tables with Cups */}
        {[-2.4, 2.2].map((cx, idx) => (
          <group key={idx} position={[cx, 0, 4.2]}>
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.1, 0.16, 1.25]} />
              <meshStandardMaterial color="#c99a54" roughness={0.92} />
            </mesh>
            {[
              [-0.95, -0.52],
              [0.95, -0.52],
              [-0.95, 0.52],
              [0.95, 0.52],
            ].map(([lx, lz], lIdx) => (
              <mesh key={lIdx} position={[lx, 0.21, lz]}>
                <cylinderGeometry args={[0.05, 0.055, 0.42, 8]} />
                <meshStandardMaterial color="#59351c" />
              </mesh>
            ))}
            {/* Colorful round bolster cushions (gao-takia) */}
            <mesh
              position={[-0.75, 0.62, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow>
              <capsuleGeometry args={[0.14, 0.68, 8, 10]} />
              <meshStandardMaterial
                color={idx === 0 ? '#dc2626' : '#0284c7'}
                roughness={0.85}
              />
            </mesh>
          </group>
        ))}

        {/* Small Wooden Tea Table between Charpais */}
        <group position={[-0.1, 0, 4.2]}>
          <mesh position={[0, 0.52, 0]} castShadow>
            <cylinderGeometry args={[0.58, 0.58, 0.08, 14]} />
            <meshStandardMaterial color="#784824" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.26, 0]}>
            <cylinderGeometry args={[0.12, 0.22, 0.52, 10]} />
            <meshStandardMaterial color="#59351c" />
          </mesh>
          <mesh position={[-0.18, 0.63, 0.08]}>
            <cylinderGeometry args={[0.06, 0.05, 0.12, 8]} />
            <meshStandardMaterial color="#fef3c7" />
          </mesh>
          <mesh position={[0.16, 0.63, -0.06]}>
            <cylinderGeometry args={[0.06, 0.05, 0.12, 8]} />
            <meshStandardMaterial color="#fef3c7" />
          </mesh>
        </group>

        <pointLight
          ref={dhabaLightRef}
          position={[0, 3.0, 2.2]}
          color="#ffb74d"
          intensity={4}
          distance={22}
          decay={2}
        />
      </group>

      {/* === 2. SHADED VILLAGE CHAUPAL (West Center: x = -131, z = 0) === */}
      <group position={[-131, 0, 0]}>
        <RigidBody type="fixed" colliders={false} name="village-chaupal">
          <CylinderCollider args={[1.0, 3.6]} position={[0, 1.0, 0]} />
          {/* Circular stepped sandstone Chaupal platform */}
          <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[4.4, 4.8, 0.48, 18]} />
            <meshStandardMaterial color="#d4c0a1" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.52, 0]} receiveShadow>
            <cylinderGeometry args={[3.6, 3.8, 0.18, 18]} />
            <meshStandardMaterial color="#e0cfa9" roughness={0.88} />
          </mesh>
          {/* Grand Shade Banyan / Neem Tree rising from the Chaupal center */}
          <mesh position={[0, 2.6, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.45, 0.82, 4.4, 12]} />
            <meshStandardMaterial color="#573a24" roughness={0.94} />
          </mesh>
          {[0, 1, 2, 3].map((bi) => {
            const ang = (bi / 4) * Math.PI * 2 + 0.4;
            return (
              <mesh
                key={bi}
                position={[Math.cos(ang) * 1.15, 4.4, Math.sin(ang) * 1.15]}
                rotation={[Math.sin(ang) * 0.55, 0, -Math.cos(ang) * 0.55]}
                castShadow>
                <cylinderGeometry args={[0.16, 0.28, 2.4, 8]} />
                <meshStandardMaterial color="#573a24" roughness={0.92} />
              </mesh>
            );
          })}
          {/* Lush multi-layered leafy Chaupal shade canopy */}
          <group position={[0, 5.7, 0]}>
            <mesh scale={[1.35, 0.78, 1.35]} castShadow>
              <sphereGeometry args={[2.75, 16, 12]} />
              <meshStandardMaterial color="#2f7529" roughness={0.84} />
            </mesh>
            {[
              [-2.2, -0.4, 1.1],
              [2.2, -0.35, -1.0],
              [0.9, -0.3, 2.1],
              [-1.0, -0.35, -2.1],
              [0, 1.1, 0],
            ].map(([cx, cy, cz], idx) => (
              <mesh key={idx} position={[cx, cy, cz]} castShadow>
                <dodecahedronGeometry args={[1.65, 1]} />
                <meshStandardMaterial
                  color={idx % 2 === 0 ? '#3b8730' : '#4a9838'}
                  roughness={0.82}
                />
              </mesh>
            ))}
          </group>
          {/* Hanging warm Chaupal tree lanterns */}
          <BazaarGlowLantern position={[2.2, 3.8, 1.2]} atmosphereRef={atmosphereRef} />
          <BazaarGlowLantern position={[-2.1, 3.8, -1.2]} atmosphereRef={atmosphereRef} />
        </RigidBody>

        {/* Friendly Village Elder NPC relaxing beside the Chaupal */}
        <group position={[4.6, 0, -1.4]} rotation={[0, -1.2, 0]}>
          <SmoothFarmerModel
            state="idle"
            equippedTool="none"
            skinColor="#bd8358"
            kurtaColor="#f5f5f4"
            pantsColor="#e7e5e4"
            capColor="#fde68a"
            scarfColor="#b45309"
            scale={0.98}
          />
        </group>

        <pointLight
          ref={chaupalLightRef}
          position={[0, 4.0, 0]}
          color="#ffb74d"
          intensity={0}
          distance={24}
          decay={2}
        />
      </group>

      {/* === 3. PRODUCE & GRAIN CORNER (South-West side: x = -115, z = 11.5) === */}
      <group position={[-115, 0, 11.5]}>
        <RigidBody type="fixed" colliders={false} name="produce-grain-corner">
          <CuboidCollider args={[3.4, 1.6, 1.8]} position={[0, 1.6, 0.5]} />
          <mesh position={[0, 0.12, 0]} receiveShadow>
            <boxGeometry args={[7.4, 0.24, 4.2]} />
            <meshStandardMaterial color="#875b34" roughness={0.9} />
          </mesh>
          {[
            [-3.4, -1.8],
            [3.4, -1.8],
            [-3.4, 1.8],
            [3.4, 1.8],
          ].map(([px, pz], idx) => (
            <mesh key={idx} position={[px, 1.65, pz]} castShadow>
              <cylinderGeometry args={[0.12, 0.14, 3.1, 10]} />
              <meshStandardMaterial color="#59351c" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, 3.35, -0.1]} rotation={[-0.14, 0, 0]} castShadow>
            <boxGeometry args={[8.0, 0.24, 4.8]} />
            <meshStandardMaterial color="#15803d" roughness={0.84} />
          </mesh>

          {/* Plump Stacked Burlap Wheat & Rice Grain Sacks */}
          {[
            [-2.4, 0.56, 0.4],
            [-1.7, 0.56, 0.5],
            [-2.05, 1.15, 0.45],
            [-1.0, 0.56, 0.4],
          ].map(([sx, sy, sz], idx) => (
            <mesh
              key={idx}
              position={[sx, sy, sz]}
              scale={[1.0, 1.18, 0.88]}
              castShadow>
              <sphereGeometry args={[0.42, 12, 10]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? '#d9be8c' : '#c9aa73'}
                roughness={0.92}
              />
            </mesh>
          ))}

          {/* Wooden Produce Crates overflowing with Golden Mangoes, Apples & Greens */}
          {[
            {x: 0.4, c: '#f59e0b'},
            {x: 1.4, c: '#ef4444'},
            {x: 2.4, c: '#22c55e'},
          ].map((cr, idx) => (
            <group key={idx} position={[cr.x, 0.46, 0.4]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[0.85, 0.46, 0.85]} />
                <meshStandardMaterial color="#7c4e2a" roughness={0.9} />
              </mesh>
              <mesh position={[0, 0.3, 0]} castShadow>
                <sphereGeometry args={[0.32, 12, 10]} />
                <meshStandardMaterial color={cr.c} roughness={0.55} />
              </mesh>
            </group>
          ))}

          {/* Wooden Produce Handcart (Thela) parked beside the depot */}
          <group position={[-4.9, 0, -2.0]} rotation={[0, 0.45, 0]}>
            <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.1, 0.16, 1.35]} />
              <meshStandardMaterial color="#8c5c33" roughness={0.88} />
            </mesh>
            {[-0.75, 0.75].map((wx, wIdx) => (
              <mesh
                key={wIdx}
                position={[wx, 0.34, 0.72]}
                rotation={[Math.PI / 2, 0, 0]}
                castShadow>
                <cylinderGeometry args={[0.34, 0.34, 0.1, 14]} />
                <meshStandardMaterial color="#451a03" roughness={0.9} />
              </mesh>
            ))}
            {[-0.75, 0.75].map((wx, wIdx) => (
              <mesh
                key={wIdx}
                position={[wx, 0.34, -0.72]}
                rotation={[Math.PI / 2, 0, 0]}
                castShadow>
                <cylinderGeometry args={[0.34, 0.34, 0.1, 14]} />
                <meshStandardMaterial color="#451a03" roughness={0.9} />
              </mesh>
            ))}
            <mesh position={[-0.45, 0.92, 0]} castShadow>
              <sphereGeometry args={[0.3, 10, 8]} />
              <meshStandardMaterial color="#eab308" roughness={0.6} />
            </mesh>
            <mesh position={[0.45, 0.9, 0.05]} castShadow>
              <sphereGeometry args={[0.28, 10, 8]} />
              <meshStandardMaterial color="#f97316" roughness={0.55} />
            </mesh>
          </group>

          {/* Signboard facing North (-Z) */}
          <mesh position={[0, 4.0, -2.0]} castShadow>
            <boxGeometry args={[4.4, 1.25, 0.14]} />
            <meshStandardMaterial color="#14532d" />
          </mesh>
          <mesh position={[0, 4.0, -2.09]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[4.25, 1.14]} />
            <meshBasicMaterial map={grainSignTex} />
          </mesh>

          <BazaarGlowLantern position={[-3.2, 2.75, -1.85]} atmosphereRef={atmosphereRef} />
          <BazaarGlowLantern position={[3.2, 2.75, -1.85]} atmosphereRef={atmosphereRef} />
        </RigidBody>

        {/* Grain Merchant NPC */}
        <group position={[1.4, 0.24, -0.8]}>
          <SmoothFarmerModel
            state="idle"
            equippedTool="none"
            skinColor="#d49a6e"
            kurtaColor="#15803d"
            pantsColor="#fef3c7"
            capColor="#f59e0b"
            scarfColor="#4ade80"
            scale={0.97}
          />
        </group>

        <pointLight
          ref={grainLightRef}
          position={[0, 3.0, -2.2]}
          color="#fbbf24"
          intensity={0}
          distance={20}
          decay={2}
        />
      </group>

      {/* Ornamental Lamp Posts framing the Dhaba & Chaupal Walkway */}
      <BazaarLampPost position={[-106, 0, -4.2]} atmosphereRef={atmosphereRef} />
      <BazaarLampPost position={[-106, 0, 4.2]} atmosphereRef={atmosphereRef} />
      <BazaarLampPost position={[-122, 0, -4.2]} atmosphereRef={atmosphereRef} />
      <BazaarLampPost position={[-122, 0, 4.2]} atmosphereRef={atmosphereRef} />
    </group>
  );
}

/**
 * Lively Desi Bazaar built on the West side of the 5x map with full Night Illumination
 * (stall lanterns, wrought-iron lamp posts, overhead fairy string lights) plus the cozy
 * Desi Chai Dhaba, Village Chaupal & Produce/Grain Corner directly to its left!
 */
export function DesiBazaarDistrict({
  unlocked,
  createSignTex,
  atmosphereRef,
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
}) {
  const plazaLight1 = useRef<THREE.PointLight>(null);
  const plazaLight2 = useRef<THREE.PointLight>(null);
  const plazaLight3 = useRef<THREE.PointLight>(null);
  const plazaLight4 = useRef<THREE.PointLight>(null);

  const gateTex = useMemo(
    () =>
      createSignTex(
        unlocked ? 'GRAND DESI BAZAAR' : 'DESI BAZAAR: LOCKED',
        unlocked
          ? 'WELCOME! +25% TRADE BONUS'
          : `UNLOCK AT LEVEL ${LEVEL_UNLOCKS.desiBazaar}`,
        unlocked ? '#581c87' : '#451a03',
        '#fbbf24',
        '#fef3c7',
        unlocked ? '#86efac' : '#fde047',
      ),
    [unlocked, createSignTex],
  );

  const mainShopTex = useMemo(
    () =>
      createSignTex(
        'BAZAAR GRAND TRADER',
        'SELL ALL GOODS (+25% BONUS)',
        '#14532d',
        '#fbbf24',
        '#fef9c3',
        '#86efac',
      ),
    [createSignTex],
  );

  useEffect(() => {
    return () => {
      gateTex.dispose();
      mainShopTex.dispose();
    };
  }, [gateTex, mainShopTex]);

  useFrame(() => {
    const g = atmosphereRef.current.nightGlow;
    if (plazaLight1.current) plazaLight1.current.intensity = g * 28;
    if (plazaLight2.current) plazaLight2.current.intensity = g * 28;
    if (plazaLight3.current) plazaLight3.current.intensity = g * 22;
    if (plazaLight4.current) plazaLight4.current.intensity = g * 22;
  });

  return (
    <group>
      {/* === CLEAR CONNECTING ROAD FROM FARM LANE STRAIGHT WEST TO DESI BAZAAR === */}
      <mesh
        position={[-41, 0.028, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[46, 5.6]} />
        <meshStandardMaterial color="#cbb082" roughness={0.92} />
      </mesh>
      {/* Smooth carved roadside stone bollards guiding Tariq clearly to the Bazaar */}
      {[-58, -50, -42, -34, -26].map((rx, idx) => (
        <React.Fragment key={idx}>
          <mesh position={[rx, 0.24, -3.25]}>
            <capsuleGeometry args={[0.16, 0.28, 6, 8]} />
            <meshStandardMaterial color="#c4b299" roughness={0.86} />
          </mesh>
          <mesh position={[rx, 0.24, 3.25]}>
            <capsuleGeometry args={[0.16, 0.28, 6, 8]} />
            <meshStandardMaterial color="#c4b299" roughness={0.86} />
          </mesh>
        </React.Fragment>
      ))}

      {/* === PAVED SANDSTONE DESI BAZAAR PLAZA (x: -102..-62, z: -19..19) === */}
      <mesh
        position={[-82, 0.03, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[40, 38]} />
        <meshStandardMaterial color="#d8c39e" roughness={0.9} />
      </mesh>
      <mesh
        position={[-82, 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <circleGeometry args={[6.4, 20]} />
        <meshStandardMaterial color="#b85a3a" roughness={0.86} />
      </mesh>
      <mesh position={[-82, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[4.4, 20]} />
        <meshStandardMaterial color="#e8d4ad" roughness={0.86} />
      </mesh>

      {/* Central Stone Bazaar Fountain */}
      <group position={[-82, 0, 0]}>
        <RigidBody type="fixed" colliders={false} name="bazaar-fountain">
          <CuboidCollider args={[1.9, 1.0, 1.9]} position={[0, 1.0, 0]} />
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[2.1, 2.25, 0.7, 18]} />
            <meshStandardMaterial color="#d6c5a9" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.85, 18]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.14} metalness={0.2} />
          </mesh>
          <mesh position={[0, 1.15, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.44, 1.2, 12]} />
            <meshStandardMaterial color="#c9b89c" roughness={0.86} />
          </mesh>
          <mesh position={[0, 1.75, 0]} castShadow>
            <cylinderGeometry args={[0.92, 0.36, 0.34, 14]} />
            <meshStandardMaterial color="#d6c5a9" roughness={0.86} />
          </mesh>
          <mesh position={[0, 2.05, 0]}>
            <sphereGeometry args={[0.24, 12, 10]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.82} />
          </mesh>
        </RigidBody>
      </group>

      {/* Four Ornate Bazaar Lamp Posts framing the Central Fountain Plaza */}
      {[
        [-75.5, 0, -6.2],
        [-75.5, 0, 6.2],
        [-88.5, 0, -6.2],
        [-88.5, 0, 6.2],
      ].map(([lx, ly, lz], idx) => (
        <BazaarLampPost
          key={idx}
          position={[lx, ly, lz]}
          atmosphereRef={atmosphereRef}
        />
      ))}

      {/* === GRAND BAZAAR MASTER TRADER STALL (Interactive +25% Sell Bonus) === */}
      <group position={[BAZAAR_SHOP_POS.x, 0, BAZAAR_SHOP_POS.z]}>
        <RigidBody type="fixed" colliders={false} name="bazaar-grand-trader">
          <CuboidCollider args={[3.2, 1.8, 1.5]} position={[0, 1.8, 0]} />
          <mesh position={[0, 0.12, 0]} receiveShadow>
            <boxGeometry args={[6.6, 0.24, 3.2]} />
            <meshStandardMaterial color="#785230" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.68, 0.45]} castShadow receiveShadow>
            <boxGeometry args={[5.8, 1.0, 1.3]} />
            <meshStandardMaterial color="#9c6638" roughness={0.86} />
          </mesh>
          {[
            [-2.9, -1.1],
            [2.9, -1.1],
            [-2.9, 1.1],
            [2.9, 1.1],
          ].map(([px, pz], idx) => (
            <mesh key={idx} position={[px, 1.65, pz]} castShadow>
              <cylinderGeometry args={[0.12, 0.14, 3.2, 10]} />
              <meshStandardMaterial color="#59351c" roughness={0.9} />
            </mesh>
          ))}
          {[-2.4, -1.44, -0.48, 0.48, 1.44, 2.4].map((sx, idx) => (
            <mesh
              key={idx}
              position={[sx, 3.25, 0.05]}
              rotation={[0.2, 0, 0]}
              castShadow>
              <boxGeometry args={[0.98, 0.18, 3.5]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? '#7e22ce' : '#fde047'}
                roughness={0.74}
              />
            </mesh>
          ))}
          <mesh position={[0, 4.05, 1.15]} castShadow>
            <boxGeometry args={[4.4, 1.3, 0.14]} />
            <meshStandardMaterial color="#3b0764" />
          </mesh>
          <mesh position={[0, 4.05, 1.24]}>
            <planeGeometry args={[4.25, 1.18]} />
            <meshBasicMaterial map={mainShopTex} />
          </mesh>

          {/* Hanging Grand Trader Lanterns */}
          <BazaarGlowLantern position={[-2.75, 2.7, 1.22]} atmosphereRef={atmosphereRef} scale={1.15} />
          <BazaarGlowLantern position={[2.75, 2.7, 1.22]} atmosphereRef={atmosphereRef} scale={1.15} />
        </RigidBody>

        <group position={[0, 0.24, -0.62]} rotation={[0, Math.PI, 0]}>
          <SmoothFarmerModel
            state="idle"
            equippedTool="none"
            skinColor="#c98e63"
            kurtaColor="#7e22ce"
            pantsColor="#fef3c7"
            capColor="#fde047"
            scarfColor="#f59e0b"
            scale={1.02}
          />
        </group>

        <mesh position={[0, 0.05, 3.6]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.25, 1.68, 24]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0.045, 3.6]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.25, 24]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.28} />
        </mesh>
      </group>

      {/* 5 Additional Colorful Bazaar Stalls with Lanterns & Shopkeepers */}
      {BAZAAR_STALLS.map((spec, idx) => (
        <BazaarMarketStall
          key={idx}
          spec={spec}
          atmosphereRef={atmosphereRef}
        />
      ))}

      {/* Festive Overhead String Lights & Pennant Cables */}
      <BazaarOverheadStringLights atmosphereRef={atmosphereRef} />

      {/* 4 Warm Night Point Lights bathing the entire Desi Bazaar cleanly at night */}
      <pointLight
        ref={plazaLight1}
        position={[-72, 4.8, -5]}
        color="#ffb74d"
        intensity={0}
        distance={30}
        decay={2}
      />
      <pointLight
        ref={plazaLight2}
        position={[-92, 4.8, -5]}
        color="#ffb74d"
        intensity={0}
        distance={30}
        decay={2}
      />
      <pointLight
        ref={plazaLight3}
        position={[-72, 4.8, 7]}
        color="#fbbf24"
        intensity={0}
        distance={28}
        decay={2}
      />
      <pointLight
        ref={plazaLight4}
        position={[-92, 4.8, 7]}
        color="#fbbf24"
        intensity={0}
        distance={28}
        decay={2}
      />

      {/* === COMPLETELY SEALED BAZAAR PERIMETER WALLS UNTIL LEVEL 20 (All 4 sides + both gateways blocked!) === */}
      <RigidBody type="fixed" colliders={false} name="desi-bazaar-walls">
        {/* Tall jump-proof North & South continuous walls */}
        <CuboidCollider args={[20.6, 2.8, 0.7]} position={[-82, 2.6, -19]} />
        <CuboidCollider args={[20.6, 2.8, 0.7]} position={[-82, 2.6, 19]} />
        {/* West Bazaar wall flanking the West Archway */}
        <CuboidCollider args={[0.7, 2.8, 7.7]} position={[-102, 2.6, -11.4]} />
        <CuboidCollider args={[0.7, 2.8, 7.7]} position={[-102, 2.6, 11.4]} />
        {/* East wall flanking the East Grand Gateway */}
        <CuboidCollider args={[0.7, 2.8, 7.7]} position={[BAZAAR_GATE_X, 2.6, -11.4]} />
        <CuboidCollider args={[0.7, 2.8, 7.7]} position={[BAZAAR_GATE_X, 2.6, 11.4]} />
        {/* Lock BOTH East AND West gateways solidly while playerLevel < 20 (automatically opens at Lv.20!) */}
        {!unlocked && (
          <>
            <CuboidCollider args={[0.85, 2.8, 4.1]} position={[BAZAAR_GATE_X, 2.6, 0]} />
            <CuboidCollider args={[0.85, 2.8, 4.1]} position={[-102, 2.6, 0]} />
          </>
        )}
      </RigidBody>

      {/* Visual Warm Plaster Bazaar Perimeter Walls */}
      <mesh position={[-82, 1.0, -19]} castShadow receiveShadow>
        <boxGeometry args={[40, 2.0, 0.7]} />
        <meshStandardMaterial color="#e8d5b5" roughness={0.9} />
      </mesh>
      <mesh position={[-82, 1.0, 19]} castShadow receiveShadow>
        <boxGeometry args={[40, 2.0, 0.7]} />
        <meshStandardMaterial color="#e8d5b5" roughness={0.9} />
      </mesh>
      <mesh position={[-102, 1.0, -11.4]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 2.0, 15.2]} />
        <meshStandardMaterial color="#e8d5b5" roughness={0.9} />
      </mesh>
      <mesh position={[-102, 1.0, 11.4]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 2.0, 15.2]} />
        <meshStandardMaterial color="#e8d5b5" roughness={0.9} />
      </mesh>
      <mesh position={[BAZAAR_GATE_X, 1.0, -11.4]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 2.0, 15.2]} />
        <meshStandardMaterial color="#e8d5b5" roughness={0.9} />
      </mesh>
      <mesh position={[BAZAAR_GATE_X, 1.0, 11.4]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 2.0, 15.2]} />
        <meshStandardMaterial color="#e8d5b5" roughness={0.9} />
      </mesh>

      {/* West Bazaar Archway connecting to the Desi Chai Dhaba & Chaupal (strictly sealed with bars & Lv.20 sign until Level 20!) */}
      <group position={[-102, 0, 0]}>
        {[-3.8, 3.8].map((pz, idx) => (
          <group key={idx} position={[0, 0, pz]}>
            <mesh position={[0, 2.2, 0]} castShadow>
              <cylinderGeometry args={[0.42, 0.5, 4.4, 10]} />
              <meshStandardMaterial color="#e0cfa9" roughness={0.86} />
            </mesh>
            <BazaarGlowLantern
              position={[-0.4, 3.3, 0]}
              atmosphereRef={atmosphereRef}
            />
          </group>
        ))}
        <mesh position={[0, 4.25, 0]} castShadow>
          <boxGeometry args={[0.8, 0.55, 8.2]} />
          <meshStandardMaterial color="#b45309" roughness={0.84} />
        </mesh>
        {/* Lock signboard & solid timber bars on West Archway — completely removed once Level 20 unlocks! */}
        {!unlocked && (
          <group>
            <mesh position={[-0.42, 5.05, 0]} castShadow>
              <boxGeometry args={[0.16, 1.32, 4.6]} />
              <meshStandardMaterial color="#3b2412" />
            </mesh>
            <mesh position={[-0.52, 5.05, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[4.45, 1.2]} />
              <meshBasicMaterial map={gateTex} />
            </mesh>
            <mesh position={[-0.32, 5.05, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[4.45, 1.2]} />
              <meshBasicMaterial map={gateTex} />
            </mesh>
            <mesh position={[0, 2.1, 0]} castShadow>
              <boxGeometry args={[0.2, 0.24, 7.0]} />
              <meshStandardMaterial color="#784824" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.35, 0]} castShadow>
              <boxGeometry args={[0.2, 0.24, 7.0]} />
              <meshStandardMaterial color="#784824" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.62, 0]} castShadow>
              <boxGeometry args={[0.2, 0.24, 7.0]} />
              <meshStandardMaterial color="#784824" roughness={0.9} />
            </mesh>
            <mesh position={[-1.5, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.15, 1.5, 24]} />
              <meshBasicMaterial color="#f59e0b" transparent opacity={0.88} />
            </mesh>
          </group>
        )}
      </group>

      {/* Grand Arched Desi Bazaar Entrance Pillars & Signboard (facing East toward the farm) */}
      <group position={[BAZAAR_GATE_X, 0, 0]}>
        {[-3.8, 3.8].map((pz, idx) => (
          <group key={idx} position={[0, 0, pz]}>
            <mesh position={[0, 2.3, 0]} castShadow>
              <cylinderGeometry args={[0.46, 0.56, 4.6, 12]} />
              <meshStandardMaterial color="#e0cfa9" roughness={0.86} />
            </mesh>
            <mesh position={[0, 4.75, 0]} castShadow>
              <sphereGeometry args={[0.6, 12, 8]} />
              <meshStandardMaterial color="#9333ea" roughness={0.75} />
            </mesh>
            <BazaarGlowLantern
              position={[0.55, 3.3, 0]}
              atmosphereRef={atmosphereRef}
              scale={1.1}
            />
          </group>
        ))}
        <mesh position={[0, 4.45, 0]} castShadow>
          <boxGeometry args={[0.85, 0.62, 8.4]} />
          <meshStandardMaterial color="#a64324" roughness={0.82} />
        </mesh>
        {/* Lock signboard & solid timber bars on East Grand Gateway — completely removed once Level 20 unlocks! */}
        {!unlocked && (
          <group>
            <mesh position={[0.42, 5.3, 0]} castShadow>
              <boxGeometry args={[0.16, 1.38, 4.8]} />
              <meshStandardMaterial color="#3b2412" />
            </mesh>
            <mesh position={[0.52, 5.3, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[4.65, 1.24]} />
              <meshBasicMaterial map={gateTex} />
            </mesh>
            <mesh position={[0.32, 5.3, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[4.65, 1.24]} />
              <meshBasicMaterial map={gateTex} />
            </mesh>
            <mesh position={[0, 2.15, 0]} castShadow>
              <boxGeometry args={[0.2, 0.24, 7.0]} />
              <meshStandardMaterial color="#784824" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.4, 0]} castShadow>
              <boxGeometry args={[0.2, 0.24, 7.0]} />
              <meshStandardMaterial color="#784824" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.68, 0]} castShadow>
              <boxGeometry args={[0.2, 0.24, 7.0]} />
              <meshStandardMaterial color="#784824" roughness={0.9} />
            </mesh>
            <mesh position={[1.5, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.15, 1.5, 24]} />
              <meshBasicMaterial color="#f59e0b" transparent opacity={0.88} />
            </mesh>
          </group>
        )}
      </group>

      {/* === POPULATED LEFT SIDE OF THE BAZAAR: CHAI DHABA, CHAUPAL & PRODUCE/GRAIN CORNER === */}
      <DesiChaiDhabaAndChaupal
        createSignTex={createSignTex}
        atmosphereRef={atmosphereRef}
      />
    </group>
  );
}
