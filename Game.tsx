import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {
  CapsuleCollider,
  CuboidCollider,
  Physics,
  type RapierRigidBody,
  RigidBody,
} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
import React, {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import {
  ANIMAL_LIVE_LIST,
  CropPlotsField,
  FarmAnimals,
  FarmVillagerNPCs,
  FruitOrchard,
  ParticleBurstSystem,
  TractorModel,
  createInitialAnimalHomes,
  createInitialCropPlots,
  createInitialFruitTrees,
  type ParticleBurstHandle,
  type TractorVisualAnim,
} from './components/FarmEntities';
import {
  ANIMAL_HOME_LOCATIONS,
  DESI_GODAM_POS,
  FarmWorld,
  JUNGLE_RESCUE_POS,
  MOUNTAIN_MINE_POS,
  MYSTERY_SITE_CENTER,
  SHORELINE_Z,
  WATERFALL_Z,
  WORLD_MAX_X,
  WORLD_MAX_Z,
  WORLD_MIN_X,
  WORLD_MIN_Z,
  findNearbyAnimalHome,
  getGroundElevation,
  getRiverCenterX,
  getRiverEastEdge,
  getRiverWaterY,
  getRiverWestEdge,
  isInRiverChannel,
  isInsideBazaarInterior,
  isInsideCircularBagh,
  isInsideEstateHouse,
  isInsideFarmhouse,
  isInsideMountainMine,
  isInsideMysteryRuins,
  isNearBazaarGate,
  isNearBazaarShop,
  isNearCircularBaghGate,
  isNearFarmhouseSleep,
  isNearFishingSpot,
  isNearHarborShop,
  isNearJungleRescue,
  isNearMarketStall,
  isNearMountainMine,
  isNearMysteryGate,
  isNearProcessingMill,
  isNearRoyalGardenGate,
  isNearWaterSource,
  isOnBridge,
  isOnHarborPier,
  type AtmosphereState,
} from './components/FarmWorld';
// TEMPORARY TRAILER DRONE CAM import (remove when trailer recording is finished)
import {DroneCamController} from './components/DroneCam';
import {
  Level1TutorialBeacon3D,
  type Level1TutorialStep,
  getLevel1TutorialStep,
} from './components/Level1TutorialGuide';
import {
  type IntroMode,
  type OpeningCutsceneCaption,
  OpeningCutsceneController,
} from './components/OpeningCutscene';
import {
  CAT_LIVE_LIST,
  MeadowRabbitsAndCropRats,
  RAT_LIVE_LIST,
  findNearestWildCat,
  isNearCropFieldsForCat,
} from './components/RabbitsAndRats';
import {SmoothFarmerModel} from './components/SmoothModels';
import {approach, shapeAxis, shapeStick} from './components/TouchControls';
import type {PlayerMapPose} from './components/ValleyMinimap';
import {
  DAY_DURATION_SEC,
  DAY_FRACTION,
  FIELD_DEFINITIONS,
  LEVEL_UNLOCKS,
  MARKET_CATALOG,
  MYSTERY_UNLOCK_COST,
  NIGHT_DURATION_SEC,
  THEME,
  getConfig,
} from './constants';
import {type InputSnapshot, useInput} from './input';
import type {
  AnimalHomeId,
  AnimalHomeState,
  CropPlotData,
  DayPhaseLabel,
  FarmHudState,
  FarmTool,
  FieldId,
  FieldProgressState,
  FruitTreeData,
  GuardCatStates,
  LevelTaskStats,
  MountMode,
  NearbyPrompt,
  ProduceItemId,
  TouchState,
  UnlockCutsceneState,
} from './types';
import {isBodyAlive, toQuat, toVec3} from './utils';
import {
  type SavedWorldSnapshot,
  hydrateAnimalHomes,
  hydrateCropPlots,
  hydrateFruitTrees,
} from './utils/farmSave';
import {type GameState, gameAudio} from './utils/helper';

// Pre-allocated allocation-free scratch variables for useFrame
const camDesired = new THREE.Vector3();
const camLookAt = new THREE.Vector3();
const cutsceneCamTarget = new THREE.Vector3();
const cutsceneLookTarget = new THREE.Vector3();
const cutsceneLookCurrent = new THREE.Vector3();
const sunFocus = new THREE.Vector3();
const sunForward = new THREE.Vector3();
const vehicleQuat = new THREE.Quaternion();
const vehicleEuler = new THREE.Euler(0, 0, 0, 'YXZ');
// Module-scope plain JS scratch objects for zero-GC Rapier physics updates
const rapierVelScratch = {x: 0, y: 0, z: 0};
const rapierPosScratch = {x: 0, y: 0, z: 0};
const rapierQuatScratch = {x: 0, y: 0, z: 0, w: 1};

// Scratch colors for gradual Day -> Golden Hour -> Sunset -> Starry Night -> Dawn interpolation
const SKY_DAY = new THREE.Color('#b9e2ff');
const SKY_SUNSET = new THREE.Color('#f09c67');
const SKY_NIGHT = new THREE.Color('#131e3a');
const SKY_RAIN_DAY = new THREE.Color('#73899e');
const SKY_RAIN_NIGHT = new THREE.Color('#0e1729');

const FOG_DAY = new THREE.Color('#cce9ff');
const FOG_SUNSET = new THREE.Color('#efb189');
const FOG_NIGHT = new THREE.Color('#19274a');
const FOG_RAIN_DAY = new THREE.Color('#8096ab');
const FOG_RAIN_NIGHT = new THREE.Color('#142038');

const SUN_DAY_COLOR = new THREE.Color('#fff3d4');
const SUN_SUNSET_COLOR = new THREE.Color('#ff944d');
const MOON_NIGHT_COLOR = new THREE.Color('#a8c7fa');

const AMB_DAY_COLOR = new THREE.Color('#fff2d6');
const AMB_NIGHT_COLOR = new THREE.Color('#7492cf');

const HEMI_SKY_DAY = new THREE.Color('#78c6fa');
const HEMI_SKY_NIGHT = new THREE.Color('#34508a');
const HEMI_GND_DAY = new THREE.Color('#4d692c');
const HEMI_GND_NIGHT = new THREE.Color('#1c273b');

const tmpSkyColor = new THREE.Color();
const tmpFogColor = new THREE.Color();
const tmpSunColor = new THREE.Color();
const tmpAmbColor = new THREE.Color();
const tmpHemiSky = new THREE.Color();
const tmpHemiGnd = new THREE.Color();

const FARMER_SPAWN_POS: [number, number, number] = [-10, 0.2, -6];
const TRACTOR_SPAWN_POS: [number, number, number] = [4.5, 0.2, -6];
const SUN_SHADOW_EXTENT = 42;
const SUN_FOCUS_DISTANCE = 12;
const SHADOW_MAP_RES: [number, number] =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(pointer: coarse)').matches
    ? [1536, 1536]
    : [2048, 2048];

interface CameraOrbitState {
  yaw: number;
  pitch: number;
  isDragging: boolean;
}

export interface SceneCommandBridge {
  unlockFieldAndCelebrate: (fieldId: FieldId) => void;
  unlockMysteryAndCelebrate: () => void;
  interactAnimalHome: (homeId: AnimalHomeId) => void;
  sleepUntilMorning: () => void;
  castFishingLine: () => void;
  mineMountainOre: () => void;
  rescueJungleVillager: () => void;
  catchJungleCat: (catId?: number) => void;
  releaseGuardCat: () => void;
  scareNearbyRat: () => void;
  captureSnapshotNow: () => void;
}

interface SceneProps {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  inputRef: MutableRefObject<InputSnapshot>;
  touchRef: MutableRefObject<TouchState>;
  orbitRef: MutableRefObject<CameraOrbitState>;
  atmosphereRef: MutableRefObject<AtmosphereState>;
  activeTool: FarmTool;
  activeToolRef: MutableRefObject<FarmTool>;
  batchFarmModeRef: MutableRefObject<boolean>;
  onToggleBatchMode: () => void;
  assistOnRef: MutableRefObject<boolean>;
  fields: Record<FieldId, FieldProgressState>;
  fieldsRef: MutableRefObject<Record<FieldId, FieldProgressState>>;
  mysteryUnlocked: boolean;
  mysteryUnlockedRef: MutableRefObject<boolean>;
  guardCatStates: GuardCatStates;
  guardCatStatesRef: MutableRefObject<GuardCatStates>;
  onGuardCatStatesChange: (next: GuardCatStates) => void;
  levelTasks: LevelTaskStats;
  onTutorialStepSync: (step: Level1TutorialStep | null) => void;
  commandBridgeRef: MutableRefObject<SceneCommandBridge | null>;
  isPaused: boolean;
  droneCamActive: boolean;
  introMode: IntroMode;
  activeCutscene: UnlockCutsceneState | null;
  initialWorldSnapshot: SavedWorldSnapshot | null;
  worldSnapshotRef: MutableRefObject<SavedWorldSnapshot | null>;
  playerPoseRef: MutableRefObject<PlayerMapPose>;
  playerPos3DRef: MutableRefObject<{x: number; y: number; z: number}>;
  onHudSync: (hud: FarmHudState) => void;
  onToolSync: (tool: FarmTool) => void;
  onAddInventory: (item: ProduceItemId, qty: number) => void;
  onAddXp: (xp: number) => void;
  onBonusCoins: (amount: number) => void;
  onGuideStep: (step: 'plowed' | 'sowed' | 'watered' | 'harvested') => void;
  onRecordTask: (task: keyof LevelTaskStats, amount?: number) => void;
  onVillagerRescuedChange: (rescued: boolean) => void;
  onWorldStateDirty: () => void;
  onAttemptUnlockField: (fieldId: FieldId) => boolean;
  onAttemptUnlockMystery: () => boolean;
  onAdvanceFieldProgress: (fieldId: FieldId) => number;
  onOpenMarket: (location?: 'farm' | 'harbor' | 'bazaar') => void;
  onOpenMill: () => void;
  gameStateRef: MutableRefObject<GameState>;
}

/**
 * Ultra-Smooth 5-Minute Day/Night + Rain Sky, Fog, and 3-Point Lighting Rig.
 * Uses smoothstep curves so lighting, sky, haze, stars, and lanterns transition
 * gradually and organically without any sudden jump.
 */
function DynamicAtmosphereRig({
  atmosphereRef,
  paused,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
  paused: boolean;
}) {
  const {scene, camera} = useThree();
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const rimFillRef = useRef<THREE.DirectionalLight>(null);
  const ambRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const fogRef = useRef<THREE.Fog>(null);

  useFrame((_, delta) => {
    const atm = atmosphereRef.current;
    const dt = paused ? 0 : Math.min(delta, 0.05);
    atm.rainBlend = approach(atm.rainBlend, atm.isRaining ? 1 : 0, 0.55, dt);
    atm.lightningFlash = Math.max(0, atm.lightningFlash - dt * 2.8);

    // Smooth continuous 7-Minute Day + 5-Minute Night elevation curve across t in [0..1]:
    // 0.00..DAY_FRACTION (7/12 = 7 min): Sun rises Dawn -> High Noon -> Sunset
    // DAY_FRACTION..1.00 (5/12 = 5 min): Moonlit Starry Night -> Pre-Dawn
    const t = atm.cycleT;
    const sunElev =
      t < DAY_FRACTION
        ? Math.sin((t / DAY_FRACTION) * Math.PI)
        : -Math.sin(((t - DAY_FRACTION) / (1 - DAY_FRACTION)) * Math.PI);
    const dayAmount = THREE.MathUtils.smoothstep(sunElev, -0.22, 0.34);
    // Warm golden glow peaks smoothly around dawn & sunset when sun is near the horizon
    const sunsetAmount = Math.exp(-Math.pow((sunElev - 0.02) / 0.24, 2));

    atm.dayFactor = dayAmount;
    // Lanterns & warm windows glow up smoothly as daylight dims
    atm.nightGlow = THREE.MathUtils.smoothstep(0.68, 0.18, dayAmount);
    // Stars & moon fade in gracefully once twilight settles
    atm.starOpacity = THREE.MathUtils.smoothstep(0.4, 0.08, dayAmount) * (1 - atm.rainBlend * 0.65);

    const r = atm.rainBlend;
    const flash = atm.lightningFlash * 0.42;

    // Sky & Fog colors (soft damp overcast mood during occasional light rain — never harsh dark storm)
    tmpSkyColor.copy(SKY_NIGHT).lerp(SKY_DAY, dayAmount);
    if (sunsetAmount > 0.01) tmpSkyColor.lerp(SKY_SUNSET, sunsetAmount * 0.68);
    tmpSkyColor.lerp(dayAmount > 0.38 ? SKY_RAIN_DAY : SKY_RAIN_NIGHT, r * 0.48);
    if (flash > 0.01) tmpSkyColor.lerp(SKY_DAY, flash * 0.25);

    tmpFogColor.copy(FOG_NIGHT).lerp(FOG_DAY, dayAmount);
    if (sunsetAmount > 0.01) tmpFogColor.lerp(FOG_SUNSET, sunsetAmount * 0.6);
    tmpFogColor.lerp(dayAmount > 0.38 ? FOG_RAIN_DAY : FOG_RAIN_NIGHT, r * 0.48);
    if (flash > 0.01) tmpFogColor.lerp(FOG_DAY, flash * 0.2);
    atm.fogColor.copy(tmpFogColor);

    if (scene.background instanceof THREE.Color) {
      scene.background.copy(tmpSkyColor);
    } else {
      scene.background = tmpSkyColor.clone();
    }
    if (fogRef.current) {
      fogRef.current.color.copy(tmpFogColor);
      fogRef.current.near = THREE.MathUtils.lerp(135, 58, r);
      fogRef.current.far = THREE.MathUtils.lerp(440, 230, r);
    }

    // Lighting intensities (daylight strictly >= 1.5 ambient / >= 3.0 sun; gradual twilight/night dimming)
    const baseAmb = getConfig('ambientIntensity');
    const baseSun = getConfig('sunIntensity');
    const baseHemi = getConfig('hemiIntensity');

    if (ambRef.current) {
      tmpAmbColor.copy(AMB_NIGHT_COLOR).lerp(AMB_DAY_COLOR, dayAmount);
      ambRef.current.color.copy(tmpAmbColor);
      const dayAmb = baseAmb * (1 - r * 0.15);
      const nightAmb = 0.88 * (1 - r * 0.12);
      ambRef.current.intensity =
        THREE.MathUtils.lerp(nightAmb, dayAmb, dayAmount) + flash * 1.4;
    }

    if (hemiRef.current) {
      tmpHemiSky.copy(HEMI_SKY_NIGHT).lerp(HEMI_SKY_DAY, dayAmount);
      tmpHemiGnd.copy(HEMI_GND_NIGHT).lerp(HEMI_GND_DAY, dayAmount);
      hemiRef.current.color.copy(tmpHemiSky);
      hemiRef.current.groundColor.copy(tmpHemiGnd);
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        0.78,
        baseHemi * (1.06 - r * 0.2),
        dayAmount,
      );
    }

    if (sunRef.current) {
      camera.getWorldDirection(sunForward);
      sunFocus
        .copy(camera.position)
        .addScaledVector(sunForward, SUN_FOCUS_DISTANCE);
      sunFocus.y = 0;

      // Smooth continuous overhead arc aligned to 7-min day & 5-min night
      const halfProgress =
        t < DAY_FRACTION
          ? t / DAY_FRACTION
          : (t - DAY_FRACTION) / (1 - DAY_FRACTION);
      const arcAngle = Math.PI * 0.14 + halfProgress * Math.PI * 0.72;
      const ox = Math.cos(arcAngle) * 28;
      const oy = Math.max(15, Math.sin(arcAngle) * 34);
      const oz = 14;

      sunRef.current.position.set(
        sunFocus.x + ox,
        sunFocus.y + oy,
        sunFocus.z + oz,
      );
      sunRef.current.target.position.copy(sunFocus);
      sunRef.current.target.updateMatrixWorld();

      tmpSunColor.copy(MOON_NIGHT_COLOR).lerp(SUN_DAY_COLOR, dayAmount);
      if (sunsetAmount > 0.01) {
        tmpSunColor.lerp(SUN_SUNSET_COLOR, sunsetAmount * 0.75);
      }
      sunRef.current.color.copy(tmpSunColor);
      const daySun = baseSun * (1.08 - r * 0.36);
      const nightMoon = 1.32 * (1 - r * 0.2);
      sunRef.current.intensity = THREE.MathUtils.lerp(
        nightMoon,
        daySun,
        dayAmount,
      );

      // Subtle cool sky opposing Rim/Fill light for natural 3-point outdoor sculpting (no shadow overhead!)
      if (rimFillRef.current) {
        rimFillRef.current.position.set(
          sunFocus.x - ox * 0.85,
          Math.max(12, oy * 0.72),
          sunFocus.z - oz * 0.9,
        );
        rimFillRef.current.intensity = THREE.MathUtils.lerp(
          0.32,
          0.95 * (1 - r * 0.25),
          dayAmount,
        );
      }
    }
  });

  return (
    <>
      <fog ref={fogRef} attach="fog" args={[THEME.fogHex, 135, 440]} />
      <ambientLight
        ref={ambRef}
        color={getConfig('ambientColor')}
        intensity={getConfig('ambientIntensity')}
      />
      <directionalLight
        ref={sunRef}
        intensity={getConfig('sunIntensity')}
        color={getConfig('sunColor')}
        castShadow
        shadow-mapSize={SHADOW_MAP_RES}
        shadow-camera-near={1}
        shadow-camera-far={125}
        shadow-camera-left={-SUN_SHADOW_EXTENT}
        shadow-camera-right={SUN_SHADOW_EXTENT}
        shadow-camera-top={SUN_SHADOW_EXTENT}
        shadow-camera-bottom={-SUN_SHADOW_EXTENT}
        shadow-bias={-0.00035}
        shadow-normalBias={0.032}
        shadow-radius={3}
      />
      {/* Cool-sky opposing rim/fill light adding depth & sculptural edge contrast at 0 shadow cost */}
      <directionalLight
        ref={rimFillRef}
        position={[-22, 18, -14]}
        color="#b8dcff"
        intensity={0.9}
      />
      <hemisphereLight
        ref={hemiRef}
        color={getConfig('hemiSkyColor')}
        groundColor={getConfig('hemiGroundColor')}
        intensity={getConfig('hemiIntensity')}
      />
    </>
  );
}

/**
 * Natural Perspective FOV controller.
 * Avoids extreme vertical fisheye stretching on tall portrait phones (caps FOV gently at 60 deg)
 * while letting the camera pullback frame the farm spaciously with zero black bars.
 */
function ResponsiveCameraRig() {
  const {camera, gl, size} = useThree();

  useEffect(() => {
    const syncViewport = () => {
      try {
        const parent = gl?.domElement?.parentElement;
        const rect = parent?.getBoundingClientRect();
        const w = Math.max(
          1,
          Math.round(rect?.width || window.innerWidth || size.width || 1),
        );
        const h = Math.max(
          1,
          Math.round(
            rect?.height ||
              window.visualViewport?.height ||
              window.innerHeight ||
              size.height ||
              1,
          ),
        );
        gl.setSize(w, h, false);
        if (camera instanceof THREE.PerspectiveCamera) {
          const aspect = w / h;
          const baseFov = getConfig('fov');
          const nextFov =
            aspect < 1
              ? Math.min(60, baseFov + (1 - Math.max(aspect, 0.45)) * 14)
              : baseFov;
          camera.aspect = aspect;
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }
      } catch {
        // Keep viewport sync non-fatal during context loss or teardown
      }
    };

    syncViewport();
    const rafId = window.requestAnimationFrame(syncViewport);
    const ro =
      typeof ResizeObserver !== 'undefined' && gl.domElement.parentElement
        ? new ResizeObserver(syncViewport)
        : null;
    if (ro && gl.domElement.parentElement) {
      ro.observe(gl.domElement.parentElement);
    }
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
    };
  }, [camera, gl, size.width, size.height]);

  return null;
}

const FRUIT_PARTICLE_COLORS: Record<FruitTreeData['kind'], string> = {
  apple: '#ef4444',
  mango: '#f59e0b',
  banana: '#fde047',
  orange: '#f97316',
};

const FRUIT_LABELS: Record<FruitTreeData['kind'], string> = {
  apple: 'Apples',
  mango: 'Mangoes',
  banana: 'Bananas',
  orange: 'Oranges',
};

/** Core interactive 3D Desi Harvest gameplay scene. */
function Scene({
  gameState,
  inputRef,
  touchRef,
  orbitRef,
  atmosphereRef,
  activeTool,
  activeToolRef,
  batchFarmModeRef,
  onToggleBatchMode,
  assistOnRef,
  fields,
  fieldsRef,
  mysteryUnlocked,
  mysteryUnlockedRef,
  guardCatStates,
  guardCatStatesRef,
  onGuardCatStatesChange,
  levelTasks,
  onTutorialStepSync,
  commandBridgeRef,
  isPaused,
  droneCamActive,
  introMode,
  activeCutscene,
  initialWorldSnapshot,
  worldSnapshotRef,
  playerPoseRef,
  playerPos3DRef,
  onHudSync,
  onToolSync,
  onAddInventory,
  onAddXp,
  onBonusCoins,
  onGuideStep,
  onRecordTask,
  onVillagerRescuedChange,
  onWorldStateDirty,
  onAttemptUnlockField,
  onAttemptUnlockMystery,
  onAdvanceFieldProgress,
  onOpenMarket,
  onOpenMill,
  gameStateRef,
}: SceneProps) {
  const {camera, size} = useThree();

  const farmerBodyRef = useRef<RapierRigidBody>(null);
  const farmerVisualRef = useRef<THREE.Group>(null);
  const farmerSwimPivotRef = useRef<THREE.Group>(null);
  const tractorBodyRef = useRef<RapierRigidBody>(null);
  const tractorVisualRef = useRef<THREE.Group>(null);
  const particleRef = useRef<ParticleBurstHandle | null>(null);

  const tractorAnimRef = useRef<TractorVisualAnim>({
    wheelSpin: 0,
    steerAngle: 0,
    speedRatio: 0,
  });

  // Discrete React state hydrated from saved snapshot if resuming an existing estate
  const [plots, setPlots] = useState<CropPlotData[]>(() =>
    hydrateCropPlots(createInitialCropPlots(), initialWorldSnapshot?.plots),
  );
  const plotsRef = useRef<CropPlotData[]>(plots);
  plotsRef.current = plots;

  const [fruitTrees, setFruitTrees] = useState<FruitTreeData[]>(() =>
    hydrateFruitTrees(
      createInitialFruitTrees(),
      initialWorldSnapshot?.fruitTrees,
    ),
  );
  const fruitTreesRef = useRef<FruitTreeData[]>(fruitTrees);
  fruitTreesRef.current = fruitTrees;

  const [animalHomes, setAnimalHomes] = useState<
    Record<AnimalHomeId, AnimalHomeState>
  >(() =>
    hydrateAnimalHomes(
      createInitialAnimalHomes(),
      initialWorldSnapshot?.animalHomes,
    ),
  );
  const animalHomesRef = useRef(animalHomes);
  animalHomesRef.current = animalHomes;

  const [villagerRescued, setVillagerRescued] = useState<boolean>(
    () => Boolean(initialWorldSnapshot?.villagerRescued),
  );
  const villagerRescuedRef = useRef(villagerRescued);
  villagerRescuedRef.current = villagerRescued;

  const [highlightedPlotIds, setHighlightedPlotIds] = useState<number[]>([]);
  const highlightedPlotKeyRef = useRef<string>('');

  const [highlightedTreeId, setHighlightedTreeId] = useState<number | null>(null);
  const highlightedTreeIdRef = useRef<number | null>(null);

  const [farmerAnim, setFarmerAnim] = useState<
    'idle' | 'walk' | 'run' | 'action' | 'swim' | 'jump'
  >('idle');
  const farmerAnimRef = useRef<
    'idle' | 'walk' | 'run' | 'action' | 'swim' | 'jump'
  >('idle');

  const rawInitFarmerPos = initialWorldSnapshot?.farmerPos ?? FARMER_SPAWN_POS;
  const safeInitFarmerY = isInRiverChannel(
    rawInitFarmerPos[0],
    rawInitFarmerPos[2],
  )
    ? rawInitFarmerPos[1]
    : Math.max(
        rawInitFarmerPos[1],
        getGroundElevation(rawInitFarmerPos[2]) + 0.18,
      );
  const initFarmerPos: [number, number, number] = [
    rawInitFarmerPos[0],
    safeInitFarmerY,
    rawInitFarmerPos[2],
  ];
  const initTractorPos = initialWorldSnapshot?.tractorPos ?? TRACTOR_SPAWN_POS;
  const initMountMode: MountMode = initialWorldSnapshot?.mountMode ?? 'foot';

  const [mountModeState, setMountModeState] = useState<MountMode>(initMountMode);

  const sim = useRef({
    farmerPos: new THREE.Vector3(...initFarmerPos),
    farmerRotY: initialWorldSnapshot?.farmerRotY ?? 0,
    tractorPos: new THREE.Vector3(...initTractorPos),
    tractorRotY: initialWorldSnapshot?.tractorRotY ?? 0,
    tractorSpeed: 0,
    tractorSteer: 0,
    mountMode: initMountMode,
    inRiver: false,
    swimSurgeTimer: 0,
    swimSplashAccum: 0,
    exhaustAccum: 0,
    tractorSfxAccum: 0,
    footstepSfxAccum: 0,
    actionAnimTimer: 0,
    waterLevel:
      initialWorldSnapshot?.waterLevel ?? getConfig('bucketCapacity'),
    harvestedCount: initialWorldSnapshot?.harvestedCount ?? 0,
    // Exact 9-Minute Real-Time Cycle (5 min / 300s Day + 4 min / 240s Night)
    cycleElapsed:
      initialWorldSnapshot?.cycleElapsed ?? getConfig('dayNightCycleSec') * 0.08,
    dayNumber: initialWorldSnapshot?.dayNumber ?? 1,
    lastNightAnnounced: false,
    // Occasional gentle light-to-moderate rain (5.5 to 8 minutes clear between gentle showers)
    weatherTimer: initialWorldSnapshot?.weatherTimer ?? 340,
    rainWaterAccum: 0,
    rainSfxAccum: 0,
    thunderRemaining: 0,
    thunderCooldown: 0,
    // Morning rooster crow & animal proximity SFX timers
    morningRoosterPlayed: Boolean(initialWorldSnapshot),
    globalProximitySfxCooldown: 0,
    ambientWindTimer: 11.5,
    ambientWaterTimer: 2.8,
    ambientBirdTimer: 8.5,
    fishingCooldown: 0,
    miningCooldown: 0,
    jumpCooldown: 0,
    rescueStepTimer: 0,
    toastText: initialWorldSnapshot
      ? `Welcome back ${THEME.heroName}! Resumed Day ${initialWorldSnapshot.dayNumber} right where you left off.`
      : 'Welcome Tariq! Plow, Sow, Water & Harvest Field 1, then sell at Farm Market!',
    toastTone: 'info' as 'info' | 'good' | 'warn',
    toastTimer: 4.5,
    prevConfirm: false,
    prevRideKey: false,
    prevJumpKey: false,
    prevMarketKey: false,
    prevBatchKey: false,
    prevToolKeys: [false, false, false, false],
    hudSyncAccum: 0,
    saveSnapshotAccum: 0,
    lastHudKey: '',
    tractorAutoWorkCooldown: 0,
    // Smooth Sunrise Time-Lapse state when sleeping at the Farmhouse (Lv.4+)
    sleepAnimActive: false,
    sleepAnimElapsed: 0,
    sleepAnimDuration: 2.9,
    sleepStartCycle: 0,
    sleepDeltaCycle: 0,
    sleepRoosterPlayed: false,
  });

  // Wall-clock reference ensuring the 5m Day / 4m Night clock ticks strictly in 1:1 real-world seconds
  const lastWallClockMsRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : Date.now(),
  );

  // Level 1 Interactive Guided Tutorial step (strictly active ONLY on Level 1; null from Level 2+)
  const lv1TutorialStep = useMemo<Level1TutorialStep | null>(() => {
    if (gameState.level !== 1) return null;
    const p = playerPos3DRef.current;
    return getLevel1TutorialStep(
      levelTasks,
      plots,
      sim.current.waterLevel,
      p.x,
      p.z,
    );
  }, [gameState.level, levelTasks, plots, playerPos3DRef]);

  const lv1TutorialStepRef = useRef<Level1TutorialStep | null>(lv1TutorialStep);
  lv1TutorialStepRef.current = lv1TutorialStep;

  useEffect(() => {
    onTutorialStepSync(lv1TutorialStep);
  }, [lv1TutorialStep, onTutorialStepSync]);

  // Cutscene animation state tracker (celebration bursts + smooth orbit on EVERY level!)
  const cutsceneTrackerRef = useRef<{
    lastLevel: number | null;
    elapsed: number;
    burstAccum: number;
  }>({lastLevel: null, elapsed: 0, burstAccum: 0});

  // Apply exact saved rotations & facing on initial mount (and sync villagerRescued to App)
  useEffect(() => {
    const s = sim.current;
    if (farmerVisualRef.current) {
      farmerVisualRef.current.rotation.y = s.farmerRotY;
    }
    const tBody = tractorBodyRef.current;
    if (tBody && isBodyAlive(tBody)) {
      vehicleEuler.set(0, s.tractorRotY, 0);
      vehicleQuat.setFromEuler(vehicleEuler);
      tBody.setRotation(toQuat(vehicleQuat), true);
    }
    if (initialWorldSnapshot) {
      atmosphereRef.current.isRaining = initialWorldSnapshot.isRaining;
      atmosphereRef.current.rainBlend = initialWorldSnapshot.isRaining ? 1 : 0;
      atmosphereRef.current.dayNumber = initialWorldSnapshot.dayNumber;
      onVillagerRescuedChange(Boolean(initialWorldSnapshot.villagerRescued));
    }
  }, [atmosphereRef, initialWorldSnapshot, onVillagerRescuedChange]);

  // Keep worldSnapshotRef up to date immediately whenever discrete world states change
  const writeSnapshotToRef = useCallback(() => {
    const s = sim.current;
    worldSnapshotRef.current = {
      farmerPos: [s.farmerPos.x, s.farmerPos.y, s.farmerPos.z],
      farmerRotY: s.farmerRotY,
      tractorPos: [s.tractorPos.x, s.tractorPos.y, s.tractorPos.z],
      tractorRotY: s.tractorRotY,
      mountMode: s.mountMode,
      cameraYaw: orbitRef.current.yaw,
      cameraPitch: orbitRef.current.pitch,
      waterLevel: s.waterLevel,
      harvestedCount: s.harvestedCount,
      dayNumber: s.dayNumber,
      cycleElapsed: s.cycleElapsed,
      isRaining: atmosphereRef.current.isRaining,
      weatherTimer: s.weatherTimer,
      villagerRescued: villagerRescuedRef.current,
      plots: plotsRef.current.map((p) => ({
        id: p.id,
        stage: p.stage,
        growProgress: p.growProgress,
        wasHarvested: p.wasHarvested,
      })),
      fruitTrees: fruitTreesRef.current.map((t) => ({
        id: t.id,
        stage: t.stage,
        growProgress: t.growProgress,
      })),
      animalHomes: {
        cowShed: {
          stage: animalHomesRef.current.cowShed.stage,
          progress: animalHomesRef.current.cowShed.progress,
        },
        chickenCoop: {
          stage: animalHomesRef.current.chickenCoop.stage,
          progress: animalHomesRef.current.chickenCoop.progress,
        },
        sheepPen: {
          stage: animalHomesRef.current.sheepPen.stage,
          progress: animalHomesRef.current.sheepPen.progress,
        },
      },
    };
  }, [atmosphereRef, orbitRef, worldSnapshotRef]);

  useEffect(() => {
    // Refresh in-memory snapshot only; automatic persistence triggers strictly on level pass/complete (plus manual Save & exit)
    void onWorldStateDirty;
    writeSnapshotToRef();
  }, [plots, fruitTrees, animalHomes, villagerRescued, mountModeState, writeSnapshotToRef, onWorldStateDirty]);

  const showToast = useCallback(
    (text: string, tone: 'info' | 'good' | 'warn' = 'info') => {
      sim.current.toastText = text;
      sim.current.toastTone = tone;
      sim.current.toastTimer = 2.8;
    },
    [],
  );

  const celebrateFieldUnlock = useCallback(
    (fieldId: FieldId) => {
      const def = FIELD_DEFINITIONS[fieldId];
      particleRef.current?.spawn(
        def.signPos[0],
        1.5,
        def.signPos[2],
        'harvest',
        20,
      );
      let bonusCount = 0;
      setPlots((prev) =>
        prev.map((p) => {
          if (p.fieldId === fieldId && bonusCount < 2) {
            bonusCount++;
            return {...p, stage: 4, growProgress: 1};
          }
          return p;
        }),
      );
      onAddXp(fieldId === 2 ? 90 : 130);
      showToast(`${def.name} unlocked! +XP & 2 bonus plots ready!`, 'good');
    },
    [onAddXp, showToast],
  );

  const celebrateMysteryUnlock = useCallback(() => {
    particleRef.current?.spawn(
      MYSTERY_SITE_CENTER.x,
      3.5,
      MYSTERY_SITE_CENTER.z,
      'harvest',
      30,
      '#38bdf8',
    );
    gameAudio.playPowerupChime();
    showToast(
      'Ancient Mystery Ruins unlocked! Step inside to explore the Starlight Sanctuary!',
      'good',
    );
  }, [showToast]);

  const interactAnimalHome = useCallback(
    (homeId: AnimalHomeId) => {
      const lvl = gameStateRef.current.level;
      const reqLvl =
        homeId === 'cowShed'
          ? LEVEL_UNLOCKS.cow
          : homeId === 'chickenCoop'
            ? LEVEL_UNLOCKS.chicken
            : LEVEL_UNLOCKS.sheep;
      if (lvl < reqLvl) {
        gameAudio.playErrorBuzz();
        showToast(
          `${ANIMAL_HOME_LOCATIONS[homeId].name} unlocks at Level ${reqLvl}!`,
          'warn',
        );
        return;
      }

      const home = animalHomesRef.current[homeId];
      const loc = ANIMAL_HOME_LOCATIONS[homeId];
      if (!home) return;

      if (home.stage === 0) {
        setAnimalHomes((prev) => ({
          ...prev,
          [homeId]: {...prev[homeId], stage: 1, progress: 0},
        }));
        particleRef.current?.spawn(
          loc.interact[0],
          0.9,
          loc.interact[1],
          'seed',
          14,
          '#facc15',
        );
        if (homeId === 'cowShed') {
          gameAudio.playCowMoo(false);
          showToast('Cows fed! Fresh Milk will be ready in 1m 30s.', 'good');
        } else if (homeId === 'chickenCoop') {
          gameAudio.playHenCluck();
          showToast('Hens fed! Fresh Eggs (Ande) will be ready in 1m 30s.', 'good');
        } else {
          gameAudio.playSheepBaa();
          showToast('Sheep flock fed! Grazing (1m 30s to finish).', 'good');
        }
        return;
      }

      if (home.stage === 2) {
        setAnimalHomes((prev) => ({
          ...prev,
          [homeId]: {...prev[homeId], stage: 0, progress: 0},
        }));
        if (homeId === 'cowShed') {
          onAddInventory('milk', 3);
          onRecordTask('milkCollected', 1);
          onAddXp(22);
          sim.current.harvestedCount += 3;
          particleRef.current?.spawn(
            loc.interact[0],
            1.1,
            loc.interact[1],
            'harvest',
            16,
            '#e0f2fe',
          );
          gameAudio.playCoinPickup();
          showToast('Collected +3 Fresh Milk! Sell at Farm Market.', 'good');
        } else if (homeId === 'chickenCoop') {
          onAddInventory('eggs', 4);
          onRecordTask('eggsCollected', 1);
          onAddXp(22);
          sim.current.harvestedCount += 4;
          particleRef.current?.spawn(
            loc.interact[0],
            1.0,
            loc.interact[1],
            'harvest',
            16,
            '#fef3c7',
          );
          gameAudio.playCoinPickup();
          showToast('Collected +4 Eggs (Ande)! Sell at Farm Market.', 'good');
        } else {
          onBonusCoins(40);
          onRecordTask('sheepCared', 1);
          onAddXp(20);
          particleRef.current?.spawn(
            loc.interact[0],
            1.1,
            loc.interact[1],
            'harvest',
            14,
            '#86efac',
          );
          gameAudio.playPowerupChime();
          showToast(`Sheep cared for! +40 ${THEME.currencyUnit} & +25 XP!`, 'good');
        }
        return;
      }

      const pct = Math.min(99, Math.round(home.progress * 100));
      const cowDur =
        getConfig('cowProcessSeconds') * (assistOnRef.current ? 0.75 : 1);
      const remSec = Math.max(1, Math.ceil((1 - home.progress) * cowDur));
      const mins = Math.floor(remSec / 60);
      const secs = remSec % 60;
      const timeLabel =
        mins > 0 ? `${mins}m ${secs < 10 ? '0' : ''}${secs}s` : `${secs}s`;
      gameAudio.playCrispClick();
      showToast(
        `${home.name}: ${pct}% processed (${timeLabel} left).`,
        'info',
      );
    },
    [gameStateRef, onAddInventory, onAddXp, onBonusCoins, onRecordTask, showToast],
  );

  /** Level 4+: Rest at the Farmhouse bed or verandah cot — plays a smooth fast sunrise time-lapse into morning! */
  const sleepUntilMorning = useCallback(() => {
    const lvl = gameStateRef.current.level;
    if (lvl < LEVEL_UNLOCKS.sleep) {
      gameAudio.playErrorBuzz();
      showToast(`Sleep unlocks at Level ${LEVEL_UNLOCKS.sleep}!`, 'warn');
      return;
    }
    const s = sim.current;
    if (s.sleepAnimActive) return;

    const cycleDuration = Math.max(120, getConfig('dayNightCycleSec'));
    const targetMorning = cycleDuration * 0.065; // Bright golden sunrise morning
    const cur = ((s.cycleElapsed % cycleDuration) + cycleDuration) % cycleDuration;
    let deltaToDawn = targetMorning - cur;
    if (deltaToDawn <= cycleDuration * 0.14) {
      deltaToDawn += cycleDuration;
    }

    s.sleepAnimActive = true;
    s.sleepAnimElapsed = 0;
    s.sleepAnimDuration = 2.9;
    s.sleepStartCycle = cur;
    s.sleepDeltaCycle = deltaToDawn;
    s.sleepRoosterPlayed = false;
    cutsceneLookCurrent.set(s.farmerPos.x, s.farmerPos.y + 1.5, s.farmerPos.z);
    gameAudio.playConfirmSelect();
    showToast('Resting through the night until sunrise...', 'info');
  }, [gameStateRef, showToast]);

  /** Help & Rescue the Jungle Villager: Tariq steps forward boldly to scare the lion away! */
  const rescueJungleVillager = useCallback(() => {
    if (villagerRescuedRef.current) return;
    villagerRescuedRef.current = true;
    setVillagerRescued(true);

    const s = sim.current;
    // Turn Tariq directly toward the lion & villager and animate a bold step-forward drive-away
    const dx = JUNGLE_RESCUE_POS.x - s.farmerPos.x;
    const dz = JUNGLE_RESCUE_POS.z - s.farmerPos.z;
    if (Math.hypot(dx, dz) > 0.1) {
      s.farmerRotY = Math.atan2(dx, dz) + Math.PI;
    }
    s.actionAnimTimer = 0.72;
    s.rescueStepTimer = s.mountMode === 'foot' ? 0.52 : 0;

    // Celebratory sparkles & scare-away dust burst
    particleRef.current?.spawn(
      JUNGLE_RESCUE_POS.x,
      1.4,
      JUNGLE_RESCUE_POS.z,
      'harvest',
      24,
      '#fde047',
    );
    particleRef.current?.spawn(
      (s.farmerPos.x + JUNGLE_RESCUE_POS.x) * 0.5,
      0.7,
      (s.farmerPos.z + JUNGLE_RESCUE_POS.z) * 0.5,
      'soil',
      14,
      '#fed7aa',
    );
    gameAudio.playLionRoar();
    gameAudio.playPowerupChime();
    gameAudio.playCoinPickup();
    onVillagerRescuedChange(true);
    onBonusCoins(120);
    onAddXp(65);
    s.toastText = `Villager: "Thank you ${THEME.heroName}! You saved me!" (+120 ${THEME.currencyUnit}, +65 XP)`;
    s.toastTone = 'good';
    s.toastTimer = 5.0;
  }, [onAddXp, onBonusCoins, onVillagerRescuedChange]);

  /** Level 3+: Catch one of the 2 wild Forest Cats in the jungle so it follows Tariq back to the fields! */
  const catchJungleCat = useCallback(
    (requestedCatId?: number) => {
      if (gameStateRef.current.level < LEVEL_UNLOCKS.cow) {
        return;
      }
      const curStates = guardCatStatesRef.current;
      const focus =
        sim.current.mountMode === 'tractor'
          ? sim.current.tractorPos
          : sim.current.farmerPos;
      const targetCat =
        typeof requestedCatId === 'number' &&
        requestedCatId >= 0 &&
        requestedCatId < 2 &&
        curStates[requestedCatId] === 'wild'
          ? CAT_LIVE_LIST[requestedCatId]
          : findNearestWildCat(
              focus.x,
              focus.z,
              curStates,
              gameStateRef.current.level,
              6.2,
            );
      if (!targetCat) return;

      const nextStates: GuardCatStates = [curStates[0], curStates[1]];
      nextStates[targetCat.id] = 'following';
      sim.current.actionAnimTimer = 0.42;
      onGuardCatStatesChange(nextStates);

      particleRef.current?.spawn(
        targetCat.x,
        0.8,
        targetCat.z,
        'harvest',
        18,
        '#fde047',
      );
      gameAudio.playCatMeow();
      gameAudio.playConfirmSelect();

      const remainingWild = nextStates.filter((st) => st === 'wild').length;
      const followingCount = nextStates.filter((st) => st === 'following').length;
      showToast(
        remainingWild > 0
          ? `${targetCat.name} caught! Catch the 2nd forest cat or release on fields!`
          : `Both Forest Cats caught! Lead all ${followingCount} back to your fields & tap RELEASE!`,
        'good',
      );
    },
    [gameStateRef, guardCatStatesRef, onGuardCatStatesChange, showToast],
  );

  /** Level 3+: Release all following Forest Cats onto the crop fields to guard independently against rats! */
  const releaseGuardCat = useCallback(() => {
    const curStates = guardCatStatesRef.current;
    const releasingIds: number[] = [];
    const nextStates: GuardCatStates = [curStates[0], curStates[1]];
    for (let i = 0; i < 2; i++) {
      if (nextStates[i] === 'following') {
        nextStates[i] = 'guarding';
        releasingIds.push(i);
      }
    }
    if (releasingIds.length === 0) return;

    sim.current.actionAnimTimer = 0.42;
    onGuardCatStatesChange(nextStates);

    for (const cid of releasingIds) {
      const c = CAT_LIVE_LIST[cid];
      if (c) {
        particleRef.current?.spawn(c.x, 0.9, c.z, 'harvest', 18, '#34d399');
      }
    }
    gameAudio.playCatMeow();
    gameAudio.playPowerupChime();

    const reward = releasingIds.length * 25;
    onBonusCoins(reward);
    onAddXp(releasingIds.length * 30);

    const totalGuarding = nextStates.filter((st) => st === 'guarding').length;
    showToast(
      totalGuarding >= 2
        ? `Both Guard Cats released! They now patrol your fields & catch rats independently! (+${reward} ${THEME.currencyUnit})`
        : `Released 1 Guard Cat! (${totalGuarding}/2 guarding fields · +${reward} ${THEME.currencyUnit})`,
      'good',
    );
  }, [
    guardCatStatesRef,
    onAddXp,
    onBonusCoins,
    onGuardCatStatesChange,
    showToast,
  ]);

  /** Callback fired when Tariq OR a Farm Guard Cat scares/chases a crop-damaging rat away (strictly 3 to 5 Coins). */
  const handleRatScared = useCallback(
    (rx: number, rz: number, byCat = false) => {
      if (!byCat) sim.current.actionAnimTimer = 0.35;
      particleRef.current?.spawn(
        rx,
        0.35,
        rz,
        'soil',
        14,
        byCat ? '#86efac' : '#fde68a',
      );
      const coinReward = 3 + Math.floor(Math.random() * 3); // Strictly 3 to 5 coins
      onBonusCoins(coinReward);
      onRecordTask('ratsScared', 1);
      onAddXp(byCat ? 8 : 12);
      showToast(
        byCat
          ? `Guard Cat chased a rat away! (+${coinReward} ${THEME.currencyUnit})`
          : `Chased crop rat away! (+${coinReward} ${THEME.currencyUnit})`,
        'good',
      );
    },
    [onAddXp, onBonusCoins, onRecordTask, showToast],
  );

  /** Callback fired when an undisturbed rat finishes nibbling a crop plot. */
  const handleRatDamagePlot = useCallback(
    (plotId: number, px: number, pz: number) => {
      setPlots((prev) =>
        prev.map((p) => {
          if (p.id !== plotId || p.stage < 2) return p;
          const nextStage = Math.max(1, p.stage - 1) as 1 | 2 | 3;
          return {
            ...p,
            stage: nextStage,
            growProgress: nextStage === 3 ? 0.35 : 0,
          };
        }),
      );
      particleRef.current?.spawn(px, 0.35, pz, 'soil', 12, '#a16207');
      gameAudio.playErrorBuzz();
      showToast(
        'A field rat damaged a crop! Run near or tap Action to chase rats away!',
        'warn',
      );
    },
    [showToast],
  );

  /** Finds and scares the closest active field rat within 6.2m of Tariq. */
  const scareNearbyRat = useCallback((): boolean => {
    const focus =
      sim.current.mountMode === 'tractor'
        ? sim.current.tractorPos
        : sim.current.farmerPos;
    let closest: (typeof RAT_LIVE_LIST)[number] | null = null;
    let bestD = 6.2;
    for (let i = 0; i < RAT_LIVE_LIST.length; i++) {
      const r = RAT_LIVE_LIST[i];
      if (r.state === 'fleeing' || r.state === 'cooldown') continue;
      const d = Math.hypot(r.x - focus.x, r.z - focus.z);
      if (d < bestD) {
        bestD = d;
        closest = r;
      }
    }
    if (closest) {
      return closest.scareNow();
    }
    return false;
  }, []);

  /** Level 10+: Cast fishing line at the sandy beach or Bandargah pier to catch Fresh Fish! */
  const castFishingLine = useCallback(() => {
    const lvl = gameStateRef.current.level;
    if (lvl < LEVEL_UNLOCKS.beachAndFishing) {
      gameAudio.playErrorBuzz();
      showToast(
        `Beach & Fishing unlock at Level ${LEVEL_UNLOCKS.beachAndFishing}!`,
        'warn',
      );
      return;
    }
    const s = sim.current;
    if (s.fishingCooldown > 0) {
      showToast('Reeling line ready in a moment...', 'info');
      return;
    }
    s.fishingCooldown = 1.6;
    s.actionAnimTimer = 0.42;
    const catchQty = lvl >= 12 ? 2 : 1;
    onAddInventory('fish', catchQty);
    onRecordTask('fishCaught', 1);
    onAddXp(24);
    sim.current.harvestedCount += catchQty;
    const fx = s.farmerPos.x;
    const fz = s.farmerPos.z + 2.2;
    particleRef.current?.spawn(fx, -2.2, fz, 'water', 16, '#7dd3fc');
    gameAudio.playFishingCatch();
    showToast(
      `Caught +${catchQty} Fresh Fish! Sell at Bandargah Boat Shop for +15% bonus!`,
      'good',
    );
  }, [gameStateRef, onAddInventory, onAddXp, onRecordTask, showToast]);

  /** Level 18+: Mine gleaming Mountain Ore inside the Northern Mountain Mining Tunnel! */
  const mineMountainOre = useCallback(() => {
    const lvl = gameStateRef.current.level;
    if (lvl < LEVEL_UNLOCKS.mountainMine) {
      gameAudio.playErrorBuzz();
      showToast(
        `Mountain Mining Tunnel unlocks at Level ${LEVEL_UNLOCKS.mountainMine}!`,
        'warn',
      );
      return;
    }
    const s = sim.current;
    if (s.miningCooldown > 0) {
      showToast('Swinging pickaxe ready in a moment...', 'info');
      return;
    }
    s.miningCooldown = 1.8;
    s.actionAnimTimer = 0.48;
    const oreQty = lvl >= 20 ? 2 : 1;
    onAddInventory('ore', oreQty);
    onRecordTask('oreMined', 1);
    onAddXp(36);
    sim.current.harvestedCount += oreQty;
    particleRef.current?.spawn(
      MOUNTAIN_MINE_POS.x,
      1.6,
      MOUNTAIN_MINE_POS.z - 1.2,
      'harvest',
      18,
      '#818cf8',
    );
    gameAudio.playMinePickaxe();
    showToast(
      `Mined +${oreQty} Mountain Ore! Sell at Market or Bazaar for big profit!`,
      'good',
    );
  }, [gameStateRef, onAddInventory, onAddXp, onRecordTask, showToast]);

  useEffect(() => {
    commandBridgeRef.current = {
      unlockFieldAndCelebrate: (fieldId: FieldId) => {
        const reqLvl =
          fieldId === 2 ? LEVEL_UNLOCKS.field2 : LEVEL_UNLOCKS.field3;
        if (gameStateRef.current.level < reqLvl) {
          gameAudio.playErrorBuzz();
          showToast(`Field ${fieldId} unlocks at Level ${reqLvl}!`, 'warn');
          return;
        }
        if (onAttemptUnlockField(fieldId)) {
          celebrateFieldUnlock(fieldId);
        } else {
          const cost = FIELD_DEFINITIONS[fieldId].unlockCost;
          gameAudio.playErrorBuzz();
          showToast(
            `Need ${cost} ${THEME.currencyUnit} to unlock Field ${fieldId}!`,
            'warn',
          );
        }
      },
      unlockMysteryAndCelebrate: () => {
        if (gameStateRef.current.level < LEVEL_UNLOCKS.mysterySite) {
          gameAudio.playErrorBuzz();
          showToast(
            `Ancient Mystery Ruins require Level ${LEVEL_UNLOCKS.mysterySite}+ & ${MYSTERY_UNLOCK_COST.toLocaleString()} ${THEME.currencyUnit}!`,
            'warn',
          );
          return;
        }
        if (onAttemptUnlockMystery()) {
          celebrateMysteryUnlock();
        } else {
          gameAudio.playErrorBuzz();
          showToast(
            `Need ${MYSTERY_UNLOCK_COST.toLocaleString()} ${THEME.currencyUnit} to unlock the Ancient Mystery Ruins!`,
            'warn',
          );
        }
      },
      interactAnimalHome,
      sleepUntilMorning,
      castFishingLine,
      mineMountainOre,
      rescueJungleVillager,
      catchJungleCat,
      releaseGuardCat,
      scareNearbyRat,
      captureSnapshotNow: writeSnapshotToRef,
    };
    return () => {
      commandBridgeRef.current = null;
    };
  }, [
    commandBridgeRef,
    gameStateRef,
    onAttemptUnlockField,
    onAttemptUnlockMystery,
    celebrateFieldUnlock,
    celebrateMysteryUnlock,
    interactAnimalHome,
    sleepUntilMorning,
    castFishingLine,
    mineMountainOre,
    rescueJungleVillager,
    catchJungleCat,
    releaseGuardCat,
    scareNearbyRat,
    writeSnapshotToRef,
    showToast,
  ]);

  const findNearestPlot = (
    x: number,
    z: number,
    maxRange: number,
  ): CropPlotData | null => {
    let best: CropPlotData | null = null;
    let bestDist = maxRange;
    const list = plotsRef.current;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  };

  /**
   * Level 2+ Batch/Multi-Plot target resolver: returns all eligible nearby plots in the same unlocked field
   * matching the active farming tool (capped by remaining water for Water tool).
   */
  const collectBatchPlots = useCallback(
    (primary: CropPlotData, tool: FarmTool, availWater: number): CropPlotData[] => {
      const isEligible = (p: CropPlotData): boolean => {
        if (tool === 'hoe') return p.stage === 0;
        if (tool === 'seeds') return p.stage === 1;
        if (tool === 'water') {
          return p.stage === 2 || (p.stage === 0 && Boolean(p.wasHarvested));
        }
        return p.stage === 4;
      };

      const batchActive =
        gameStateRef.current.level >= 2 && batchFarmModeRef.current;
      if (!batchActive) {
        return isEligible(primary) ? [primary] : [];
      }

      const candidates = plotsRef.current
        .filter(
          (p) =>
            p.fieldId === primary.fieldId &&
            Boolean(fieldsRef.current[p.fieldId]?.unlocked) &&
            isEligible(p) &&
            Math.hypot(p.x - primary.x, p.z - primary.z) <= 12.5,
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - primary.x, a.z - primary.z) -
            Math.hypot(b.x - primary.x, b.z - primary.z),
        );

      if (tool === 'water') {
        return candidates.slice(0, Math.max(0, availWater));
      }
      return candidates;
    },
    [batchFarmModeRef, fieldsRef, gameStateRef],
  );

  const findNearestFruitTree = (
    x: number,
    z: number,
    maxRange: number,
  ): FruitTreeData | null => {
    let best: FruitTreeData | null = null;
    let bestDist = maxRange;
    const list = fruitTreesRef.current;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      const d = Math.hypot(t.x - x, t.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  };

  const findNearestLockedField = (x: number, z: number): FieldId | null => {
    const fMap = fieldsRef.current;
    for (const id of [2, 3] as const) {
      if (!fMap?.[id] || fMap[id].unlocked) continue;
      const def = FIELD_DEFINITIONS[id];
      const signDist = Math.hypot(x - def.signPos[0], z - def.signPos[2]);
      const inZone =
        x >= def.bounds.minX - 2.2 &&
        x <= def.bounds.maxX + 2.2 &&
        z >= def.bounds.minZ - 2.2 &&
        z <= def.bounds.maxZ + 2.2;
      if (signDist <= 4.2 || inZone) {
        return id;
      }
    }
    return null;
  };

  const harvestCropPlot = useCallback(
    (plot: CropPlotData) => {
      const fieldState = fieldsRef.current[plot.fieldId];
      // Balanced 1-unit harvest per plot so every regular crop sells cleanly for 50 Coins & wheat for 60 Coins (no coin spikes)
      const qty = 1;
      const item: ProduceItemId = plot.cropKind;
      sim.current.harvestedCount += qty;

      onAddInventory(item, qty);
      onRecordTask('harvested', 1);
      onAddXp(22);
      onGuideStep('harvested');
      const newLevel = onAdvanceFieldProgress(plot.fieldId);

      const color =
        item === 'vegetables'
          ? '#4ade80'
          : item === 'sugarcane'
            ? '#a3e635'
            : '#fde047';
      particleRef.current?.spawn(plot.x, 0.9, plot.z, 'harvest', 16, color);
      gameAudio.playSickleHarvest();

      const itemMeta = MARKET_CATALOG.find((m) => m.id === item);
      const label = itemMeta ? itemMeta.name : item;
      if (newLevel > fieldState.level) {
        gameAudio.playPowerupChime();
        showToast(
          `+${qty} ${label}! Field ${plot.fieldId} reached Lv.${newLevel}!`,
          'good',
        );
      } else {
        showToast(`Harvested +${qty} ${label}! Ready to replant anytime.`, 'good');
      }
    },
    [
      fieldsRef,
      gameStateRef,
      onAddInventory,
      onAddXp,
      onGuideStep,
      onRecordTask,
      onAdvanceFieldProgress,
      showToast,
    ],
  );

  const performFarmerAction = useCallback(() => {
    const s = sim.current;
    const fx = s.farmerPos.x;
    const fz = s.farmerPos.z;
    const tool = activeToolRef.current;
    const maxWater = getConfig('bucketCapacity');
    const assistBonus = assistOnRef.current ? 1.1 : 0;
    const reach = 3.5 + assistBonus;

    s.actionAnimTimer = 0.36;

    // 0. Jungle Villager Rescue (Drive stalking Forest Lion back!)
    if (!villagerRescuedRef.current && isNearJungleRescue(fx, fz)) {
      rescueJungleVillager();
      return;
    }

    // 0a. Level 3+ Farm Guard Cats Capture (2 cats exclusively at Lv.3+) & Release (on Crop Fields)
    const wildCatNearby = findNearestWildCat(
      fx,
      fz,
      guardCatStatesRef.current,
      gameStateRef.current.level,
    );
    if (wildCatNearby) {
      catchJungleCat(wildCatNearby.id);
      return;
    }
    if (
      guardCatStatesRef.current.includes('following') &&
      isNearCropFieldsForCat(fx, fz)
    ) {
      releaseGuardCat();
      return;
    }

    // 0b. Scare/Chase Nearby Crop-Damaging Field Rat!
    if (scareNearbyRat()) {
      return;
    }

    // 1. Farm Market Stall, Bandargah Boat Shop, Grand Desi Bazaar Shop, or Desi Chakki Mill
    if (isNearMarketStall(fx, fz)) {
      onOpenMarket('farm');
      return;
    }
    if (isNearHarborShop(fx, fz)) {
      onOpenMarket('harbor');
      return;
    }
    if (
      gameStateRef.current.level >= LEVEL_UNLOCKS.desiBazaar &&
      isNearBazaarShop(fx, fz)
    ) {
      onOpenMarket('bazaar');
      return;
    }
    if (isNearProcessingMill(fx, fz)) {
      if (gameStateRef.current.level < LEVEL_UNLOCKS.processingMill) {
        gameAudio.playErrorBuzz();
        showToast(
          `Desi Chakki Mill unlocks at Level ${LEVEL_UNLOCKS.processingMill}!`,
          'warn',
        );
      } else {
        onOpenMill();
      }
      return;
    }

    // 1a. Farmhouse Verandah / Interior Sleep Spot (Unlocks at Level 4)
    if (isNearFarmhouseSleep(fx, fz)) {
      sleepUntilMorning();
      return;
    }

    // 1b. Fishing at Sandy Beach / Bandargah Pier (Unlocks at Level 10)
    if (
      gameStateRef.current.level >= LEVEL_UNLOCKS.beachAndFishing &&
      isNearFishingSpot(fx, fz)
    ) {
      castFishingLine();
      return;
    }

    // 1b2. Northern Mountain Mining Tunnel (Unlocks at Level 18)
    if (isNearMountainMine(fx, fz) || isInsideMountainMine(fx, fz)) {
      mineMountainOre();
      return;
    }

    // 1c. Separated Animal Homes (Cow Shed Lv.3, Chicken Coop Lv.5, Sheep Pen Lv.7)
    const nearHomeId = findNearbyAnimalHome(fx, fz);
    if (nearHomeId) {
      interactAnimalHome(nearHomeId);
      return;
    }

    // 1d. Locked Ancient Mystery Ruins Unlock (Requires Level 20+ & 20,000 Coins)
    if (!mysteryUnlockedRef.current && isNearMysteryGate(fx, fz)) {
      if (gameStateRef.current.level < LEVEL_UNLOCKS.mysterySite) {
        gameAudio.playErrorBuzz();
        showToast(
          `Ancient Mystery Ruins unlock after Level ${LEVEL_UNLOCKS.mysterySite} (${MYSTERY_UNLOCK_COST.toLocaleString()} ${THEME.currencyUnit})!`,
          'warn',
        );
        return;
      }
      if (onAttemptUnlockMystery()) {
        celebrateMysteryUnlock();
      } else {
        gameAudio.playErrorBuzz();
        showToast(
          `Need ${MYSTERY_UNLOCK_COST.toLocaleString()} ${THEME.currencyUnit} to break the Ancient Mystery Ruins seal!`,
          'warn',
        );
      }
      return;
    }

    // 3. Locked Field Signpost / Boundary Unlock (Field 2: Lv.2, Field 3: Lv.9)
    const lockedFieldId = findNearestLockedField(fx, fz);
    if (lockedFieldId !== null) {
      const reqLvl =
        lockedFieldId === 2 ? LEVEL_UNLOCKS.field2 : LEVEL_UNLOCKS.field3;
      if (gameStateRef.current.level < reqLvl) {
        gameAudio.playErrorBuzz();
        showToast(`Field ${lockedFieldId} unlocks at Level ${reqLvl}!`, 'warn');
        return;
      }
      if (onAttemptUnlockField(lockedFieldId)) {
        celebrateFieldUnlock(lockedFieldId);
      } else {
        const cost = FIELD_DEFINITIONS[lockedFieldId].unlockCost;
        gameAudio.playErrorBuzz();
        showToast(
          `Need ${cost} ${THEME.currencyUnit} to unlock Field ${lockedFieldId}! Sell produce at Market.`,
          'warn',
        );
      }
      return;
    }

    // 4. River & Well water scoop (capacity 12, always works cleanly near riverbanks or well)
    const nearWater = isNearWaterSource(fx, fz);
    if (nearWater && (tool === 'water' || s.inRiver || s.waterLevel < maxWater)) {
      const wasLow = s.waterLevel < maxWater;
      s.waterLevel = maxWater;
      if (wasLow) onRecordTask('waterRefills', 1);
      particleRef.current?.spawn(
        fx,
        s.inRiver ? getRiverWaterY(fz) + 0.2 : getGroundElevation(fz) + 0.6,
        fz,
        'water',
        14,
      );
      gameAudio.playWaterSplash(false);
      showToast(`River Water Bucket refilled (${maxWater}/${maxWater})!`, 'good');
      return;
    }

    // 5. Unlimited Repeatable Interactive Fruit Orchard Trees (Farm Orchard: Lv.6, Circular Fruit Bagh: Lv.16)
    const nearTree = findNearestFruitTree(fx, fz, reach + 0.4);
    if (nearTree) {
      const treeReqLvl =
        nearTree.id >= 8 ? LEVEL_UNLOCKS.circularBagh : LEVEL_UNLOCKS.orchard;
      if (gameStateRef.current.level < treeReqLvl) {
        gameAudio.playErrorBuzz();
        showToast(
          nearTree.id >= 8
            ? `Circular Fruit Bagh unlocks at Level ${LEVEL_UNLOCKS.circularBagh}!`
            : `Orchard (Baagh) fruit trees unlock at Level ${LEVEL_UNLOCKS.orchard}!`,
          'warn',
        );
        return;
      }
      if (nearTree.stage === 2) {
        // Balanced 1-unit harvest per fruit tree -> clean 70 Coins per fruit (prevents coin spikes)
        const qty = 1;
        sim.current.harvestedCount += qty;
        setFruitTrees((prev) =>
          prev.map((t) =>
            t.id === nearTree.id ? {...t, stage: 0, growProgress: 0} : t,
          ),
        );
        onAddInventory(nearTree.kind, qty);
        onRecordTask('fruitsPicked', 1);
        onAddXp(20);
        particleRef.current?.spawn(
          nearTree.x,
          2.6,
          nearTree.z,
          'fruit',
          16,
          FRUIT_PARTICLE_COLORS[nearTree.kind],
        );
        gameAudio.playCoinPickup();
        showToast(
          `Picked +${qty} ${FRUIT_LABELS[nearTree.kind]}! Water again to regrow.`,
          'good',
        );
        return;
      }
      if (nearTree.stage === 0) {
        if (tool !== 'water') {
          gameAudio.playErrorBuzz();
          showToast(
            `Equip Water Bucket to irrigate this ${nearTree.kind} tree!`,
            'warn',
          );
          return;
        }
        if (s.waterLevel <= 0) {
          gameAudio.playErrorBuzz();
          showToast('Bucket empty! Collect water from the river or well.', 'warn');
          return;
        }
        s.waterLevel = Math.max(0, s.waterLevel - 1);
        setFruitTrees((prev) =>
          prev.map((t) =>
            t.id === nearTree.id ? {...t, stage: 1, growProgress: 0} : t,
          ),
        );
        particleRef.current?.spawn(nearTree.x, 0.8, nearTree.z, 'water', 14);
        gameAudio.playWaterPour();
        showToast(
          `Watered ${nearTree.kind} tree — fruits will ripen in 2m 00s!`,
          'good',
        );
        return;
      }
      const pct = Math.min(99, Math.round(nearTree.growProgress * 100));
      const treeDur =
        getConfig('treeGrowthSeconds') * (assistOnRef.current ? 0.75 : 1);
      const remSec = Math.max(1, Math.ceil((1 - nearTree.growProgress) * treeDur));
      const mins = Math.floor(remSec / 60);
      const secs = remSec % 60;
      const timeLabel =
        mins > 0 ? `${mins}m ${secs < 10 ? '0' : ''}${secs}s` : `${secs}s`;
      gameAudio.playCrispClick();
      showToast(
        `${FRUIT_LABELS[nearTree.kind]} ripening (${pct}% · ${timeLabel} left).`,
        'info',
      );
      return;
    }

    // 6. Unlimited Repeatable Crop Plots (Unlocked Fields)
    const target = findNearestPlot(fx, fz, reach);
    if (!target) {
      if (nearWater) {
        s.waterLevel = maxWater;
        particleRef.current?.spawn(fx, 0.6, fz, 'water', 12);
        gameAudio.playWaterSplash(false);
        showToast('Refilled water bucket!', 'good');
      } else {
        gameAudio.playCrispClick();
        showToast(
          'Step near a crop plot, fruit tree, river, Animal Pen, or Market.',
          'info',
        );
      }
      return;
    }

    if (!fieldsRef.current[target.fieldId]?.unlocked) {
      const cost = FIELD_DEFINITIONS[target.fieldId].unlockCost;
      gameAudio.playErrorBuzz();
      showToast(
        `Field ${target.fieldId} is locked (${cost} ${THEME.currencyUnit})!`,
        'warn',
      );
      return;
    }

    const batchTargets = collectBatchPlots(target, tool, s.waterLevel);
    const batchIdSet = new Set(batchTargets.map((p) => p.id));

    if (tool === 'hoe') {
      if (batchTargets.length > 0) {
        setPlots((prev) =>
          prev.map((p) =>
            batchIdSet.has(p.id) ? {...p, stage: 1, growProgress: 0} : p,
          ),
        );
        onRecordTask('plowed', batchTargets.length);
        onAddXp(6 * batchTargets.length);
        onGuideStep('plowed');
        for (const p of batchTargets) {
          particleRef.current?.spawn(p.x, 0.35, p.z, 'soil', 10);
        }
        gameAudio.playHoePlow();
        showToast(
          batchTargets.length > 1
            ? `Batch plowed ${batchTargets.length} plots! Switch to Seeds next.`
            : 'Soil plowed! Switch to Seeds next.',
          'good',
        );
      } else {
        gameAudio.playErrorBuzz();
        showToast('Already plowed — plant Seeds or Water!', 'warn');
      }
    } else if (tool === 'seeds') {
      if (batchTargets.length > 0) {
        setPlots((prev) =>
          prev.map((p) =>
            batchIdSet.has(p.id) ? {...p, stage: 2, growProgress: 0} : p,
          ),
        );
        onRecordTask('sowed', batchTargets.length);
        onAddXp(6 * batchTargets.length);
        onGuideStep('sowed');
        for (const p of batchTargets) {
          particleRef.current?.spawn(p.x, 0.4, p.z, 'seed', 10);
        }
        gameAudio.playSeedSow();
        const cropName =
          target.cropKind === 'wheat'
            ? 'Wheat (Gandum)'
            : target.cropKind === 'corn'
              ? 'Golden Corn (Makai)'
              : target.cropKind === 'sugarcane'
                ? 'Sugarcane (Ganna)'
                : 'Vegetables';
        showToast(
          batchTargets.length > 1
            ? `Batch sowed ${batchTargets.length} ${cropName} plots! Water to grow.`
            : `${cropName} sown! Water to grow.`,
          'good',
        );
      } else if (target.stage === 0) {
        gameAudio.playErrorBuzz();
        showToast('Plow soil with the Hoe (or Tractor) first!', 'warn');
      } else {
        gameAudio.playErrorBuzz();
        showToast('Already planted here!', 'warn');
      }
    } else if (tool === 'water') {
      const anyNeedsWater =
        target.stage === 2 ||
        (target.stage === 0 && Boolean(target.wasHarvested)) ||
        (gameStateRef.current.level >= 2 &&
          batchFarmModeRef.current &&
          collectBatchPlots(target, 'water', maxWater).length > 0);
      if (anyNeedsWater) {
        if (s.waterLevel <= 0) {
          gameAudio.playErrorBuzz();
          showToast(
            'Bucket empty! Collect water from the river or well.',
            'warn',
          );
          return;
        }
        const wateredCount = batchTargets.length;
        if (wateredCount > 0) {
          s.waterLevel = Math.max(0, s.waterLevel - wateredCount);
          setPlots((prev) =>
            prev.map((p) =>
              batchIdSet.has(p.id) ? {...p, stage: 3, growProgress: 0} : p,
            ),
          );
          onRecordTask('watered', wateredCount);
          onAddXp(6 * wateredCount);
          onGuideStep('watered');
          for (const p of batchTargets) {
            particleRef.current?.spawn(p.x, 0.45, p.z, 'water', 11);
          }
          gameAudio.playWaterPour();
          showToast(
            wateredCount > 1
              ? `Batch watered ${wateredCount} plots (${s.waterLevel}/${maxWater} water left · 45s)!`
              : target.stage === 0
                ? 'Plot re-watered — new crop growing (45s)!'
                : 'Crop watered — growing steadily (45s)!',
            'good',
          );
        }
      } else {
        const pct = Math.min(99, Math.round(target.growProgress * 100));
        const cropDur =
          getConfig('cropGrowthSeconds') * (assistOnRef.current ? 0.75 : 1);
        const remSec = Math.max(
          1,
          Math.ceil((1 - target.growProgress) * cropDur),
        );
        gameAudio.playErrorBuzz();
        showToast(
          target.stage < 2
            ? 'Plow and plant seeds first (or re-water after harvest).'
            : target.stage === 4
              ? 'Ready to harvest with Sickle or Tractor!'
              : `Crop growing (${pct}% · ${remSec}s left)!`,
          'warn',
        );
      }
    } else if (tool === 'sickle') {
      if (batchTargets.length > 0) {
        setPlots((prev) =>
          prev.map((p) =>
            batchIdSet.has(p.id)
              ? {...p, stage: 0, growProgress: 0, wasHarvested: true}
              : p,
          ),
        );
        if (batchTargets.length === 1) {
          harvestCropPlot(batchTargets[0]);
        } else {
          const harvestedByKind: Record<
            'vegetables' | 'wheat' | 'corn' | 'sugarcane',
            number
          > = {vegetables: 0, wheat: 0, corn: 0, sugarcane: 0};
          let leveledField = false;
          for (const p of batchTargets) {
            sim.current.harvestedCount += 1;
            harvestedByKind[p.cropKind] += 1;
            const prevLv = fieldsRef.current[p.fieldId]?.level ?? 1;
            const nextLv = onAdvanceFieldProgress(p.fieldId);
            if (nextLv > prevLv) leveledField = true;
            particleRef.current?.spawn(
              p.x,
              0.9,
              p.z,
              'harvest',
              12,
              p.cropKind === 'vegetables'
                ? '#4ade80'
                : p.cropKind === 'sugarcane'
                  ? '#a3e635'
                  : '#fde047',
            );
          }
          for (const kind of [
            'vegetables',
            'wheat',
            'corn',
            'sugarcane',
          ] as const) {
            if (harvestedByKind[kind] > 0) {
              onAddInventory(kind, harvestedByKind[kind]);
            }
          }
          onRecordTask('harvested', batchTargets.length);
          onAddXp(22 * batchTargets.length);
          onGuideStep('harvested');
          gameAudio.playSickleHarvest();
          if (leveledField) gameAudio.playPowerupChime();
          showToast(
            `Batch harvested ${batchTargets.length} plots! Ready to replant anytime.`,
            'good',
          );
        }
      } else {
        const pct = Math.min(99, Math.round(target.growProgress * 100));
        const cropDur =
          getConfig('cropGrowthSeconds') * (assistOnRef.current ? 0.75 : 1);
        const remSec = Math.max(
          1,
          Math.ceil((1 - target.growProgress) * cropDur),
        );
        gameAudio.playErrorBuzz();
        showToast(
          target.stage === 3
            ? `Still ripening (${pct}% · ${remSec}s left)!`
            : 'No ripe crops here yet.',
          'warn',
        );
      }
    }
  }, [
    activeToolRef,
    assistOnRef,
    batchFarmModeRef,
    celebrateFieldUnlock,
    celebrateMysteryUnlock,
    collectBatchPlots,
    fieldsRef,
    castFishingLine,
    catchJungleCat,
    releaseGuardCat,
    guardCatStatesRef,
    mineMountainOre,
    gameStateRef,
    harvestCropPlot,
    mysteryUnlockedRef,
    interactAnimalHome,
    onAddInventory,
    onAddXp,
    onAdvanceFieldProgress,
    onGuideStep,
    onRecordTask,
    onAttemptUnlockField,
    onAttemptUnlockMystery,
    onOpenMarket,
    onOpenMill,
    rescueJungleVillager,
    scareNearbyRat,
    showToast,
    sleepUntilMorning,
  ]);

  const toggleRideMount = useCallback(() => {
    const s = sim.current;
    const fBody = farmerBodyRef.current;
    const tBody = tractorBodyRef.current;
    if (!fBody || !tBody) return;
    if (!isBodyAlive(fBody) || !isBodyAlive(tBody)) return;

    if (s.mountMode === 'foot') {
      const distTractor = Math.hypot(
        s.farmerPos.x - s.tractorPos.x,
        s.farmerPos.z - s.tractorPos.z,
      );

      if (distTractor <= 4.6) {
        if (gameStateRef.current.level < LEVEL_UNLOCKS.tractor) {
          gameAudio.playErrorBuzz();
          showToast(
            `Tractor driving unlocks at Level ${LEVEL_UNLOCKS.tractor}! Keep leveling up!`,
            'warn',
          );
          return;
        }
        s.mountMode = 'tractor';
        s.inRiver = false;
        setMountModeState('tractor');
        fBody.setLinvel(toVec3({x: 0, y: 0, z: 0}), true);
        fBody.setTranslation(
          toVec3({x: s.tractorPos.x, y: 18, z: s.tractorPos.z}),
          true,
        );
        onRecordTask('mountedVehicle', 1);
        gameAudio.playPowerupChime();
        showToast(
          'Driving Tractor! Drive over unlocked fields to plow & harvest.',
          'good',
        );
        return;
      }

      gameAudio.playErrorBuzz();
      showToast('Walk closer to the red Tractor to drive.', 'warn');
    } else {
      const mountPos = s.tractorPos;
      const mountRot = s.tractorRotY;
      const sideSign = mountPos.x < WORLD_MIN_X + 6 ? 1 : -1;
      const offsetDist = 2.4;
      const sideX = Math.cos(mountRot) * offsetDist * sideSign;
      const sideZ = -Math.sin(mountRot) * offsetDist * sideSign;
      const exitX = THREE.MathUtils.clamp(
        mountPos.x + sideX,
        WORLD_MIN_X + 3,
        WORLD_MAX_X - 3,
      );
      const exitZ = THREE.MathUtils.clamp(
        mountPos.z + sideZ,
        WORLD_MIN_Z + 4,
        WORLD_MAX_Z - 4,
      );
      const exitY = getGroundElevation(exitZ) + 0.28;

      s.mountMode = 'foot';
      s.tractorSpeed = 0;
      setMountModeState('foot');
      tBody.setLinvel(toVec3({x: 0, y: 0, z: 0}), true);
      fBody.setLinvel(toVec3({x: 0, y: 0, z: 0}), true);
      fBody.setTranslation(toVec3({x: exitX, y: exitY, z: exitZ}), true);
      s.farmerPos.set(exitX, exitY, exitZ);
      s.farmerRotY = mountRot;
      gameAudio.playConfirmSelect();
      showToast('Stepped off the tractor.', 'info');
    }
  }, [gameStateRef, onRecordTask, showToast]);

  // Main per-frame simulation loop (physics dt clamped at 0.05s; true 1:1 real-time wall clock via performance.now)
  useFrame((state, delta) => {
    const nowWallMs =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rawRealDt = (nowWallMs - lastWallClockMsRef.current) / 1000;
    lastWallClockMsRef.current = nowWallMs;
    const realDt = Number.isFinite(rawRealDt)
      ? Math.min(0.5, Math.max(0, rawRealDt))
      : Math.min(delta, 0.05);

    const dt = Math.min(delta, 0.05);
    const s = sim.current;
    const fBody = farmerBodyRef.current;
    const tBody = tractorBodyRef.current;

    const isPlaying = gameStateRef.current.status === 'PLAYING' && !isPaused;
    if (!isPlaying) {
      if (gameStateRef.current.status === 'START') {
        const t = state.clock.getElapsedTime() * 0.12;
        camera.position.set(
          Math.sin(t) * 22 - 2,
          12.5,
          Math.cos(t) * 22 + 4,
        );
        camera.lookAt(-2, 1.5, -2);
      }
      return;
    }

    const input = inputRef.current;
    const touch = touchRef.current;
    const actions = input?.actions;

    // 1. True Real-Time 1:1 Clock (5 min = 300s Day + 4 min = 240s Night) & Fast Sunrise Sleep Transition
    const cycleDuration = Math.max(
      120,
      Number.isFinite(getConfig('dayNightCycleSec'))
        ? getConfig('dayNightCycleSec')
        : 540,
    );
    if (!Number.isFinite(s.cycleElapsed) || s.cycleElapsed < 0) {
      s.cycleElapsed = cycleDuration * 0.08;
    }
    if (s.sleepAnimActive) {
      s.sleepAnimElapsed += realDt;
      const frac = Math.min(1, s.sleepAnimElapsed / s.sleepAnimDuration);
      const ease = frac * frac * (3 - 2 * frac);
      s.cycleElapsed = (s.sleepStartCycle + s.sleepDeltaCycle * ease) % cycleDuration;

      // Play crisp dawn rooster crow right as the sun crests the horizon (~74% through)
      if (!s.sleepRoosterPlayed && frac >= 0.74) {
        s.sleepRoosterPlayed = true;
        gameAudio.playRoosterCrow();
      }
      if (frac >= 1) {
        s.sleepAnimActive = false;
        s.dayNumber += 1;
        s.cycleElapsed = cycleDuration * 0.065;
        s.morningRoosterPlayed = true;
        s.waterLevel = getConfig('bucketCapacity');
        setPlots((prev) =>
          prev.map((p) => (p.stage === 3 ? {...p, stage: 4, growProgress: 1} : p)),
        );
        setFruitTrees((prev) =>
          prev.map((t) => (t.stage === 1 ? {...t, stage: 2, growProgress: 1} : t)),
        );
        onRecordTask('slept', 1);
        onAddXp(24);
        showToast(
          `Good morning! Day ${s.dayNumber} sunrise — crops & energy refreshed!`,
          'good',
        );
      }
    } else if (introMode === 'off') {
      // Strictly 1:1 real-world seconds (never ticks slower than real time!)
      s.cycleElapsed += realDt;
      if (s.cycleElapsed >= cycleDuration) {
        s.cycleElapsed -= cycleDuration;
        s.dayNumber += 1;
        s.morningRoosterPlayed = false;
        showToast(`Day ${s.dayNumber} Morning Sunrise!`, 'info');
      }
    }
    const cycleT = s.cycleElapsed / cycleDuration;
    const isNightNow = cycleT >= DAY_FRACTION && cycleT < 0.95;
    const dayPhaseNow: DayPhaseLabel =
      cycleT < 0.055 || cycleT >= 0.95
        ? 'Dawn'
        : cycleT < DAY_FRACTION - 0.075
          ? 'Day'
          : cycleT < DAY_FRACTION + 0.02
            ? 'Sunset'
            : 'Night';

    atmosphereRef.current.cycleT = cycleT;
    atmosphereRef.current.isNight = isNightNow;
    atmosphereRef.current.dayPhase = dayPhaseNow;
    atmosphereRef.current.dayNumber = s.dayNumber;

    // Play realistic village rooster crow reliably whenever morning / dawn begins
    if (!s.morningRoosterPlayed && (cycleT >= 0.95 || cycleT < 0.2)) {
      s.morningRoosterPlayed = true;
      gameAudio.playRoosterCrow();
    }
    if (s.morningRoosterPlayed && cycleT >= 0.45 && cycleT < 0.92) {
      s.morningRoosterPlayed = false;
    }

    if (isNightNow && !s.lastNightAnnounced) {
      s.lastNightAnnounced = true;
      showToast('Starry night — farmhouse, harbor & village lanterns glow!', 'info');
    } else if (!isNightNow && s.lastNightAnnounced) {
      s.lastNightAnnounced = false;
    }

    // 2. Occasional Light-to-Moderate Rain Cycle (~5.5 to 8 minutes clear between gentle showers, never heavy storm)
    s.weatherTimer -= dt;
    if (s.weatherTimer <= 0) {
      const nextRain = !atmosphereRef.current.isRaining;
      atmosphereRef.current.isRaining = nextRain;
      s.weatherTimer = nextRain ? 38 + Math.random() * 10 : 340 + Math.random() * 140;
      if (nextRain) {
        s.thunderRemaining = 1 + Math.floor(Math.random() * 2); // Only 1-2 gentle distant rumbles
        s.thunderCooldown = 9.0 + Math.random() * 6.0;
        gameAudio.playRainPatter();
        showToast(
          'Light rain shower started — gently watering crops & trees!',
          'good',
        );
      } else {
        s.thunderRemaining = 0;
        showToast('Light rain clearing — skies brightening across the valley.', 'info');
      }
    }

    if (atmosphereRef.current.isRaining) {
      s.rainSfxAccum += dt;
      if (s.rainSfxAccum >= 1.15) {
        s.rainSfxAccum = 0;
        gameAudio.playRainPatter();
      }
      if (s.thunderRemaining > 0) {
        s.thunderCooldown -= dt;
        if (s.thunderCooldown <= 0) {
          s.thunderRemaining -= 1;
          s.thunderCooldown = 14.0 + Math.random() * 6.0;
          gameAudio.playRealisticThunder();
        }
      }
      s.rainWaterAccum += dt;
      if (s.rainWaterAccum >= 2.2) {
        s.rainWaterAccum = 0;
        const seededPlot = plotsRef.current.find(
          (p) =>
            Boolean(fieldsRef.current[p.fieldId]?.unlocked) &&
            (p.stage === 2 || (p.stage === 0 && p.wasHarvested)),
        );
        if (seededPlot) {
          setPlots((prev) =>
            prev.map((p) =>
              p.id === seededPlot.id ? {...p, stage: 3, growProgress: 0} : p,
            ),
          );
          particleRef.current?.spawn(
            seededPlot.x,
            0.45,
            seededPlot.z,
            'water',
            8,
          );
        }
        const thirstyTree = fruitTreesRef.current.find((t) => t.stage === 0);
        if (thirstyTree) {
          setFruitTrees((prev) =>
            prev.map((t) =>
              t.id === thirstyTree.id ? {...t, stage: 1, growProgress: 0} : t,
            ),
          );
          particleRef.current?.spawn(
            thirstyTree.x,
            0.9,
            thirstyTree.z,
            'water',
            8,
          );
        }
      }
    }

    // 3. Realistic Animal Proximity SFX + Natural Environment Audio (active even when Music/Song is OFF!)
    const activeFocus =
      s.mountMode === 'tractor' ? s.tractorPos : s.farmerPos;

    const nowSec = state.clock.getElapsedTime();
    s.globalProximitySfxCooldown = Math.max(0, s.globalProximitySfxCooldown - dt);
    s.fishingCooldown = Math.max(0, s.fishingCooldown - dt);
    s.miningCooldown = Math.max(0, s.miningCooldown - dt);
    s.jumpCooldown = Math.max(0, s.jumpCooldown - dt);

    if (s.globalProximitySfxCooldown <= 0) {
      const curLvl = gameStateRef.current.level;
      let closestAnimal: (typeof ANIMAL_LIVE_LIST)[number] | null = null;
      let closestDist = 9.2;
      for (let i = 0; i < ANIMAL_LIVE_LIST.length; i++) {
        const a = ANIMAL_LIVE_LIST[i];
        // Only trigger proximity audio for animals currently unlocked at player's level
        if ((a.kind === 'cow' || a.kind === 'buffalo' || a.kind === 'goat') && curLvl < LEVEL_UNLOCKS.cow) continue;
        if (a.kind === 'chicken' && curLvl < LEVEL_UNLOCKS.chicken) continue;
        if (a.kind === 'sheep' && curLvl < LEVEL_UNLOCKS.sheep) continue;
        if (nowSec - a.lastCallTime < 5.0) continue;
        const d = Math.hypot(activeFocus.x - a.x, activeFocus.z - a.z);
        if (d < closestDist) {
          closestDist = d;
          closestAnimal = a;
        }
      }

      if (closestAnimal) {
        closestAnimal.lastCallTime = nowSec;
        s.globalProximitySfxCooldown = 1.5;
        if (closestAnimal.kind === 'cow') gameAudio.playCowMoo(false);
        else if (closestAnimal.kind === 'buffalo') gameAudio.playCowMoo(true);
        else if (closestAnimal.kind === 'goat') gameAudio.playGoatBleat();
        else if (closestAnimal.kind === 'sheep') gameAudio.playSheepBaa();
        else if (closestAnimal.kind === 'chicken') gameAudio.playHenCluck();
        else if (closestAnimal.kind === 'dog') gameAudio.playDogBark();
      }
    }

    // Pleasant daytime birds & valley breeze
    s.ambientBirdTimer -= dt;
    if (s.ambientBirdTimer <= 0) {
      s.ambientBirdTimer = 7.5 + Math.random() * 6.5;
      if (!isNightNow && !atmosphereRef.current.isRaining) {
        gameAudio.playBirdChirp();
      }
    }

    s.ambientWindTimer -= dt;
    if (s.ambientWindTimer <= 0) {
      s.ambientWindTimer = 9.5 + Math.random() * 7.5;
      gameAudio.playWindBreeze();
    }

    // Positional water soundscapes: Northern Waterfall roar, Southern Ocean waves, or Winding River flow
    s.ambientWaterTimer -= dt;
    if (s.ambientWaterTimer <= 0) {
      const distWaterfall = Math.hypot(
        activeFocus.x - getRiverCenterX(WATERFALL_Z),
        activeFocus.z - WATERFALL_Z,
      );
      if (distWaterfall < 26) {
        s.ambientWaterTimer = 1.05;
        gameAudio.playWaterfallRoar();
      } else if (activeFocus.z > 64) {
        s.ambientWaterTimer = 1.85;
        gameAudio.playOceanWaves();
      } else if (Math.abs(activeFocus.x - getRiverCenterX(activeFocus.z)) < 14) {
        s.ambientWaterTimer = 2.4 + Math.random() * 1.2;
        gameAudio.playWaterSplash(true);
      } else {
        s.ambientWaterTimer = 1.2;
      }
    }

    // 4. Keyboard camera yaw (Q/R), Market (M) & Tools (1-4)
    if (actions?.camLeft) orbitRef.current.yaw += 1.9 * dt;
    if (actions?.camRight) orbitRef.current.yaw -= 1.9 * dt;

    // Sync Tariq's exact live pose ref for the circular minimap, expanded map & opening cutscene
    const liveFocusPos =
      s.mountMode === 'tractor' ? s.tractorPos : s.farmerPos;
    const liveFocusRot =
      s.mountMode === 'tractor' ? s.tractorRotY : s.farmerRotY;
    playerPoseRef.current.x = liveFocusPos.x;
    playerPoseRef.current.z = liveFocusPos.z;
    playerPoseRef.current.rotY = liveFocusRot;
    playerPoseRef.current.cameraYaw = orbitRef.current.yaw;
    playerPos3DRef.current.x = liveFocusPos.x;
    playerPos3DRef.current.y = liveFocusPos.y;
    playerPos3DRef.current.z = liveFocusPos.z;

    // TEMPORARY TRAILER DRONE CAM or AERIAL OPENING/CONTINUE INTRO: Keep Tariq/vehicles gently parked while aerial camera flies
    if (droneCamActive || introMode !== 'off') {
      if (fBody && isBodyAlive(fBody)) {
        rapierVelScratch.x = 0;
        rapierVelScratch.y = fBody.linvel().y;
        rapierVelScratch.z = 0;
        fBody.setLinvel(rapierVelScratch, true);
      }
      if (tBody && isBodyAlive(tBody)) {
        rapierVelScratch.x = 0;
        rapierVelScratch.y = tBody.linvel().y;
        rapierVelScratch.z = 0;
        tBody.setLinvel(rapierVelScratch, true);
      }
      return;
    }

    // SLEEP SUNRISE TIME-LAPSE CINEMATIC CAMERA (sweeps smoothly over the Farmhouse watching dawn break!)
    if (s.sleepAnimActive) {
      if (fBody && isBodyAlive(fBody)) {
        rapierVelScratch.x = 0;
        rapierVelScratch.y = fBody.linvel().y;
        rapierVelScratch.z = 0;
        fBody.setLinvel(rapierVelScratch, true);
      }
      const frac = Math.min(1, s.sleepAnimElapsed / s.sleepAnimDuration);
      cutsceneCamTarget.set(
        -10 + Math.sin(frac * Math.PI * 0.5) * 4.5,
        6.2 + Math.sin(frac * Math.PI) * 2.4,
        -1.5,
      );
      cutsceneLookTarget.set(22, 10 + frac * 14, -42);
      camera.position.lerp(cutsceneCamTarget, Math.min(1, dt * 3.5));
      cutsceneLookCurrent.lerp(cutsceneLookTarget, Math.min(1, dt * 3.5));
      camera.lookAt(cutsceneLookCurrent);
      if (s.lastHudKey !== '__SLEEP_SUNRISE__') {
        s.lastHudKey = '__SLEEP_SUNRISE__';
        onHudSync({
          activeTool: activeToolRef.current,
          waterLevel: s.waterLevel,
          maxWater: getConfig('bucketCapacity'),
          mountMode: s.mountMode,
          nearTractor: false,
          inRiver: false,
          nearWater: false,
          actionHint: 'SLEEP',
          toastText: '',
          toastTone: 'info',
          harvestedCount: s.harvestedCount,
          nearbyPrompt: {kind: 'none'},
          dayPhase: dayPhaseNow,
          dayNumber: s.dayNumber,
          phaseTimeText: '0:00',
          isRaining: atmosphereRef.current.isRaining,
          isSleepingSunrise: true,
          tutorialTargetReady: false,
        });
      }
      return;
    }

    // LEVEL-UP & FEATURE UNLOCK CUTSCENE CAMERA (runs on EVERY level — landmark pan OR vibrant 360° Tariq celebration!)
    if (activeCutscene) {
      if (fBody && isBodyAlive(fBody)) {
        rapierVelScratch.x = 0;
        rapierVelScratch.y = fBody.linvel().y;
        rapierVelScratch.z = 0;
        fBody.setLinvel(rapierVelScratch, true);
      }
      if (tBody && isBodyAlive(tBody)) {
        rapierVelScratch.x = 0;
        rapierVelScratch.y = tBody.linvel().y;
        rapierVelScratch.z = 0;
        tBody.setLinvel(rapierVelScratch, true);
      }

      const tracker = cutsceneTrackerRef.current;
      if (tracker.lastLevel !== activeCutscene.level) {
        tracker.lastLevel = activeCutscene.level;
        tracker.elapsed = 0;
        tracker.burstAccum = 0;
        s.actionAnimTimer = 1.2;
        cutsceneLookCurrent.copy(s.farmerPos);
        cutsceneLookCurrent.y += 1.4;
        const burstPos = activeCutscene.celebratePos ?? [
          s.farmerPos.x,
          s.farmerPos.y + 1.8,
          s.farmerPos.z,
        ];
        particleRef.current?.spawn(
          burstPos[0],
          burstPos[1],
          burstPos[2],
          'harvest',
          28,
          '#fde047',
        );
      }
      tracker.elapsed += dt;
      tracker.burstAccum += dt;
      if (tracker.burstAccum >= 0.75) {
        tracker.burstAccum = 0;
        const bp = activeCutscene.celebratePos ?? [
          s.farmerPos.x,
          s.farmerPos.y + 2.0,
          s.farmerPos.z,
        ];
        particleRef.current?.spawn(
          bp[0],
          bp[1],
          bp[2],
          'harvest',
          16,
          tracker.elapsed % 1.5 > 0.75 ? '#34d399' : '#fde047',
        );
      }

      if (activeCutscene.cameraPos && activeCutscene.lookAt) {
        const panOffset = Math.sin(tracker.elapsed * 0.9) * 2.8;
        cutsceneCamTarget.set(
          activeCutscene.cameraPos[0] + panOffset,
          activeCutscene.cameraPos[1] + Math.sin(tracker.elapsed * 0.7) * 0.8,
          activeCutscene.cameraPos[2],
        );
        cutsceneLookTarget.set(
          activeCutscene.lookAt[0],
          activeCutscene.lookAt[1],
          activeCutscene.lookAt[2],
        );
      } else {
        // Vibrant celebratory sweeping arc around Tariq on levels without a new zone unlock!
        const orbitAng = s.farmerRotY + tracker.elapsed * 1.45;
        const sweepDist = 6.2 - Math.sin(tracker.elapsed * 1.2) * 0.9;
        cutsceneCamTarget.set(
          s.farmerPos.x + Math.sin(orbitAng) * sweepDist,
          s.farmerPos.y + 2.8 + Math.sin(tracker.elapsed * 1.6) * 0.65,
          s.farmerPos.z + Math.cos(orbitAng) * sweepDist,
        );
        cutsceneLookTarget.set(
          s.farmerPos.x,
          s.farmerPos.y + 1.45,
          s.farmerPos.z,
        );
      }

      camera.position.lerp(cutsceneCamTarget, Math.min(1, dt * 3.4));
      cutsceneLookCurrent.lerp(cutsceneLookTarget, Math.min(1, dt * 4.0));
      camera.lookAt(cutsceneLookCurrent);
      return;
    } else if (cutsceneTrackerRef.current.lastLevel !== null) {
      cutsceneTrackerRef.current.lastLevel = null;
      cutsceneTrackerRef.current.elapsed = 0;
      cutsceneTrackerRef.current.burstAccum = 0;
    }

    const marketKeyNow = Boolean(actions?.market);
    if (marketKeyNow && !s.prevMarketKey) {
      onOpenMarket();
    }
    s.prevMarketKey = marketKeyNow;

    const batchKeyNow = Boolean(actions?.batchToggle);
    if (batchKeyNow && !s.prevBatchKey && gameStateRef.current.level >= 2) {
      onToggleBatchMode();
    }
    s.prevBatchKey = batchKeyNow;

    const toolKeys: boolean[] = [
      Boolean(actions?.tool1),
      Boolean(actions?.tool2),
      Boolean(actions?.tool3),
      Boolean(actions?.tool4),
    ];
    const toolOrder: FarmTool[] = ['hoe', 'seeds', 'water', 'sickle'];
    for (let i = 0; i < 4; i++) {
      if (toolKeys[i] && !s.prevToolKeys[i]) {
        activeToolRef.current = toolOrder[i];
        onToolSync(toolOrder[i]);
        gameAudio.playCrispClick();
      }
      s.prevToolKeys[i] = toolKeys[i];
    }

    // Edge-triggered Action & Ride/Drive buttons
    const confirmNow = Boolean(actions?.confirm);
    const touchActTap = (touch.taps.action ?? 0) > 0;
    if (touchActTap) touch.taps.action = 0;
    if ((confirmNow && !s.prevConfirm) || touchActTap) {
      if (s.mountMode === 'tractor') {
        if (
          !villagerRescuedRef.current &&
          isNearJungleRescue(s.tractorPos.x, s.tractorPos.z)
        ) {
          rescueJungleVillager();
        } else if (
          findNearestWildCat(
            s.tractorPos.x,
            s.tractorPos.z,
            guardCatStatesRef.current,
            gameStateRef.current.level,
          )
        ) {
          catchJungleCat();
        } else if (
          guardCatStatesRef.current.includes('following') &&
          isNearCropFieldsForCat(s.tractorPos.x, s.tractorPos.z)
        ) {
          releaseGuardCat();
        } else if (isNearMarketStall(s.tractorPos.x, s.tractorPos.z)) {
          onOpenMarket('farm');
        } else if (isNearHarborShop(s.tractorPos.x, s.tractorPos.z)) {
          onOpenMarket('harbor');
        } else if (
          gameStateRef.current.level >= LEVEL_UNLOCKS.desiBazaar &&
          isNearBazaarShop(s.tractorPos.x, s.tractorPos.z)
        ) {
          onOpenMarket('bazaar');
        } else {
          const lockedId = findNearestLockedField(s.tractorPos.x, s.tractorPos.z);
          if (lockedId !== null) {
            if (onAttemptUnlockField(lockedId)) {
              celebrateFieldUnlock(lockedId);
            } else {
              const cost = FIELD_DEFINITIONS[lockedId].unlockCost;
              gameAudio.playErrorBuzz();
              showToast(
                `Need ${cost} ${THEME.currencyUnit} to unlock Field ${lockedId}!`,
                'warn',
              );
            }
          } else {
            const nearby = findNearestPlot(s.tractorPos.x, s.tractorPos.z, 4.6);
            if (
              nearby &&
              fieldsRef.current[nearby.fieldId].unlocked &&
              nearby.stage === 0
            ) {
              setPlots((prev) =>
                prev.map((p) =>
                  p.id === nearby.id ? {...p, stage: 1, growProgress: 0} : p,
                ),
              );
              particleRef.current?.spawn(nearby.x, 0.4, nearby.z, 'soil', 14);
              gameAudio.playHoePlow();
              showToast('Tractor plowed the plot!', 'good');
            } else if (
              nearby &&
              fieldsRef.current[nearby.fieldId].unlocked &&
              nearby.stage === 4
            ) {
              setPlots((prev) =>
                prev.map((p) =>
                  p.id === nearby.id
                    ? {...p, stage: 0, growProgress: 0, wasHarvested: true}
                    : p,
                ),
              );
              harvestCropPlot(nearby);
            } else {
              gameAudio.playConfirmSelect();
              showToast(
                'Drive over unlocked fields to auto-plow or harvest!',
                'info',
              );
            }
          }
        }
      } else {
        performFarmerAction();
      }
    }
    s.prevConfirm = confirmNow;

    const rideKeyNow = Boolean(actions?.tractor);
    const touchRideTap = (touch.taps.tractor ?? 0) > 0;
    if (touchRideTap) touch.taps.tractor = 0;
    if ((rideKeyNow && !s.prevRideKey) || touchRideTap) {
      toggleRideMount();
    }
    s.prevRideKey = rideKeyNow;

    // Unified directional analog/keyboard input (-1..1)
    let rawX = 0;
    let rawY = 0;
    if (actions?.left) rawX -= 1;
    if (actions?.right) rawX += 1;
    if (actions?.up) rawY -= 1;
    if (actions?.down) rawY += 1;

    if (touch.stickActive) {
      const shaped = shapeStick(
        touch.stickX,
        touch.stickY,
        getConfig('touchDeadZone'),
        getConfig('touchSteerExpo'),
      );
      rawX = shaped.x;
      rawY = shaped.y;
    } else if (rawX !== 0 && rawY !== 0) {
      const inv = 1 / Math.hypot(rawX, rawY);
      rawX *= inv;
      rawY *= inv;
    }

    // 5. Exact Timers: 45s Crops, 90s (1.5m) Cow/Dairy Processing, 120s (2m) Fruit Trees
    const assistMul = assistOnRef.current ? 0.75 : 1;
    const cropDur = getConfig('cropGrowthSeconds') * assistMul;
    const cowDur = getConfig('cowProcessSeconds') * assistMul;
    const treeDur = getConfig('treeGrowthSeconds') * assistMul;

    let maturedPlots = false;
    const currentPlots = plotsRef.current;
    for (let i = 0; i < currentPlots.length; i++) {
      const p = currentPlots[i];
      if (p.stage === 3) {
        p.growProgress += realDt / Math.max(1, cropDur);
        if (p.growProgress >= 1) {
          p.growProgress = 1;
          maturedPlots = true;
        }
      }
    }
    if (maturedPlots) {
      setPlots((prev) =>
        prev.map((p) =>
          p.stage === 3 && p.growProgress >= 1
            ? {...p, stage: 4, growProgress: 1}
            : p,
        ),
      );
      gameAudio.playPowerupChime();
      showToast('Crops ripened — ready to harvest!', 'good');
    }

    let maturedTrees = false;
    const currentTrees = fruitTreesRef.current;
    for (let i = 0; i < currentTrees.length; i++) {
      const t = currentTrees[i];
      if (t.stage === 1) {
        t.growProgress += realDt / Math.max(1, treeDur);
        if (t.growProgress >= 1) {
          t.growProgress = 1;
          maturedTrees = true;
        }
      }
    }
    if (maturedTrees) {
      setFruitTrees((prev) =>
        prev.map((t) =>
          t.stage === 1 && t.growProgress >= 1
            ? {...t, stage: 2, growProgress: 1}
            : t,
        ),
      );
      gameAudio.playPowerupChime();
      showToast('Orchard fruit trees are ripe for picking!', 'good');
    }

    // Cow & Animal Home Processing Progression (1.5 min / 90s true real-time seconds)
    let readyHome = false;
    const homesObj = animalHomesRef.current;
    for (const hid of ['cowShed', 'chickenCoop', 'sheepPen'] as const) {
      const h = homesObj[hid];
      if (h.stage === 1) {
        h.progress += realDt / Math.max(1, cowDur);
        if (h.progress >= 1) {
          h.progress = 1;
          readyHome = true;
        }
      }
    }
    if (readyHome) {
      setAnimalHomes((prev) => {
        const next = {...prev};
        for (const hid of ['cowShed', 'chickenCoop', 'sheepPen'] as const) {
          if (next[hid].stage === 1 && next[hid].progress >= 1) {
            next[hid] = {...next[hid], stage: 2, progress: 1};
          }
        }
        return next;
      });
      gameAudio.playPowerupChime();
      showToast('Animal pens ready — collect fresh Milk & Eggs (Ande)!', 'good');
    }

    // 6. Movement & Solid Physics (Tractor vs Farmer on Foot)
    if (s.mountMode === 'tractor' && tBody && isBodyAlive(tBody)) {
      if (fBody && isBodyAlive(fBody)) {
        rapierVelScratch.x = 0;
        rapierVelScratch.y = 0;
        rapierVelScratch.z = 0;
        fBody.setLinvel(rapierVelScratch, true);
        rapierPosScratch.x = s.tractorPos.x;
        rapierPosScratch.y = 18;
        rapierPosScratch.z = s.tractorPos.z;
        fBody.setTranslation(rapierPosScratch, true);
      }

      const steerInput = touch.stickActive
        ? shapeAxis(
            touch.stickX,
            getConfig('touchDeadZone'),
            getConfig('touchSteerExpo'),
          )
        : rawX;
      const throttleInput = -rawY;
      const maxSpd = getConfig('tractorMaxSpeed');
      const turnRate = getConfig('tractorTurnRate');

      s.tractorSteer = approach(
        s.tractorSteer,
        steerInput,
        steerInput === 0 ? getConfig('steerReturnRate') : getConfig('steerRate'),
        dt,
      );

      const targetSpeed =
        throttleInput >= 0
          ? throttleInput * maxSpd
          : throttleInput * (maxSpd * 0.55);
      s.tractorSpeed = approach(
        s.tractorSpeed,
        targetSpeed,
        Math.abs(throttleInput) > 0.05 ? 4.5 : 6.0,
        dt,
      );

      const moveSign = s.tractorSpeed < -0.3 ? -1 : 1;
      const speedFactor = Math.min(1, Math.abs(s.tractorSpeed) / 3.5);
      const speedDamp =
        1 - 0.35 * Math.min(1, Math.abs(s.tractorSpeed) / maxSpd);
      s.tractorRotY -=
        s.tractorSteer * turnRate * speedFactor * speedDamp * moveSign * dt;

      const curT = tBody.translation();
      let vx = -Math.sin(s.tractorRotY) * s.tractorSpeed;
      let vz = -Math.cos(s.tractorRotY) * s.tractorSpeed;
      const nextX = curT.x + vx * dt * 2.5;
      const nextZ = curT.z + vz * dt * 2.5;
      const nextWest = getRiverWestEdge(nextZ);
      const nextEast = getRiverEastEdge(nextZ);
      if (
        !isOnBridge(nextX, nextZ) &&
        nextX > nextWest - 1.2 &&
        nextX < nextEast + 1.2
      ) {
        const curCenter = getRiverCenterX(curT.z);
        if ((curT.x < curCenter && vx > 0) || (curT.x > curCenter && vx < 0)) {
          vx = 0;
          s.tractorSpeed *= 0.25;
          if (s.toastTimer <= 0.5) {
            showToast('Cross the winding river over the wooden bridge!', 'warn');
          }
        }
      }
      // Keep tractor safely on the golden beach shoreline (don't drive into deep sea)
      if (nextZ > SHORELINE_Z - 2.0 && vz > 0) {
        vz = 0;
        s.tractorSpeed *= 0.3;
        if (s.toastTimer <= 0.5) {
          showToast('Park on the sandy beach & walk onto Bandargah pier!', 'info');
        }
      }
      // Strictly block tractor from entering sealed Desi Bazaar from ANY side until Level 20
      if (
        gameStateRef.current.level < LEVEL_UNLOCKS.desiBazaar &&
        isInsideBazaarInterior(nextX, nextZ)
      ) {
        vx = 0;
        vz = 0;
        s.tractorSpeed = 0;
        if (s.toastTimer <= 0.5) {
          showToast(
            `Desi Bazaar is sealed until Level ${LEVEL_UNLOCKS.desiBazaar}!`,
            'warn',
          );
        }
      }
      if (
        gameStateRef.current.level < LEVEL_UNLOCKS.circularBagh &&
        isInsideCircularBagh(nextX, nextZ)
      ) {
        vx = 0;
        vz = 0;
        s.tractorSpeed = 0;
        if (s.toastTimer <= 0.5) {
          showToast(
            `Circular Fruit Bagh unlocks at Level ${LEVEL_UNLOCKS.circularBagh}!`,
            'warn',
          );
        }
      }
      if (!mysteryUnlockedRef.current && isInsideMysteryRuins(nextX, nextZ)) {
        vx = 0;
        vz = 0;
        s.tractorSpeed = 0;
        if (s.toastTimer <= 0.5) {
          showToast(
            `Ancient Mystery Ruins sealed (Lv.${LEVEL_UNLOCKS.mysterySite}+ & ${MYSTERY_UNLOCK_COST.toLocaleString()} ${THEME.currencyUnit})!`,
            'warn',
          );
        }
      }

      const vel = tBody.linvel();
      rapierVelScratch.x = vx;
      rapierVelScratch.y = vel.y;
      rapierVelScratch.z = vz;
      tBody.setLinvel(rapierVelScratch, true);
      vehicleEuler.set(0, s.tractorRotY, 0);
      vehicleQuat.setFromEuler(vehicleEuler);
      rapierQuatScratch.x = vehicleQuat.x;
      rapierQuatScratch.y = vehicleQuat.y;
      rapierQuatScratch.z = vehicleQuat.z;
      rapierQuatScratch.w = vehicleQuat.w;
      tBody.setRotation(rapierQuatScratch, true);

      const updatedT = tBody.translation();
      s.tractorPos.set(updatedT.x, updatedT.y, updatedT.z);
      s.farmerPos.copy(s.tractorPos);

      const speedRatio = Math.min(1, Math.abs(s.tractorSpeed) / maxSpd);
      tractorAnimRef.current.wheelSpin -= s.tractorSpeed * dt * 1.15;
      tractorAnimRef.current.steerAngle = -s.tractorSteer * 0.48;
      tractorAnimRef.current.speedRatio = speedRatio;

      s.tractorSfxAccum += dt;
      if (s.tractorSfxAccum > 0.22 - speedRatio * 0.08) {
        s.tractorSfxAccum = 0;
        gameAudio.playTractorChug(speedRatio);
      }

      s.exhaustAccum += dt;
      if (s.exhaustAccum > (Math.abs(s.tractorSpeed) > 1 ? 0.16 : 0.42)) {
        s.exhaustAccum = 0;
        const ex =
          s.tractorPos.x +
          Math.cos(s.tractorRotY) * 0.48 +
          Math.sin(s.tractorRotY) * 1.05;
        const ez =
          s.tractorPos.z -
          Math.sin(s.tractorRotY) * 0.48 +
          Math.cos(s.tractorRotY) * 1.05;
        particleRef.current?.spawn(ex, s.tractorPos.y + 2.6, ez, 'smoke', 1);
      }

      s.tractorAutoWorkCooldown = Math.max(0, s.tractorAutoWorkCooldown - dt);
      if (Math.abs(s.tractorSpeed) > 1.2 && s.tractorAutoWorkCooldown <= 0) {
        const hitPlot = findNearestPlot(s.tractorPos.x, s.tractorPos.z, 3.2);
        if (hitPlot && fieldsRef.current[hitPlot.fieldId].unlocked) {
          if (hitPlot.stage === 0) {
            s.tractorAutoWorkCooldown = 0.28;
            setPlots((prev) =>
              prev.map((p) =>
                p.id === hitPlot.id ? {...p, stage: 1, growProgress: 0} : p,
              ),
            );
            particleRef.current?.spawn(hitPlot.x, 0.35, hitPlot.z, 'soil', 10);
            gameAudio.playHoePlow();
          } else if (hitPlot.stage === 4) {
            s.tractorAutoWorkCooldown = 0.28;
            setPlots((prev) =>
              prev.map((p) =>
                p.id === hitPlot.id
                  ? {...p, stage: 0, growProgress: 0, wasHarvested: true}
                  : p,
              ),
            );
            harvestCropPlot(hitPlot);
          }
        }
      }

      if (!orbitRef.current.isDragging && Math.abs(s.tractorSpeed) > 1.5) {
        const yawDiff =
          THREE.MathUtils.euclideanModulo(
            s.tractorRotY - orbitRef.current.yaw + Math.PI,
            Math.PI * 2,
          ) - Math.PI;
        orbitRef.current.yaw += yawDiff * Math.min(1, 1.8 * dt);
      }
    } else if (fBody && isBodyAlive(fBody)) {
      if (tBody && isBodyAlive(tBody)) {
        rapierVelScratch.x = 0;
        rapierVelScratch.y = tBody.linvel().y;
        rapierVelScratch.z = 0;
        tBody.setLinvel(rapierVelScratch, true);
        const tt = tBody.translation();
        s.tractorPos.set(tt.x, tt.y, tt.z);
        tractorAnimRef.current.speedRatio = 0;
      }

      const curF = fBody.translation();
      const waterSurfaceY = getRiverWaterY(curF.z);
      const inRiverNow =
        isInRiverChannel(curF.x, curF.z) && curF.y < waterSurfaceY + 0.28;
      if (inRiverNow && !s.inRiver) {
        particleRef.current?.spawn(
          curF.x,
          waterSurfaceY + 0.15,
          curF.z,
          'water',
          14,
        );
        gameAudio.playWaterSplash(false);
        showToast(
          'In the shallow river — tap Action to refill your Water Bucket!',
          'info',
        );
      }
      s.inRiver = inRiverNow;

      const moveMag = Math.hypot(rawX, rawY);
      const isMoving = moveMag > 0.04;
      const yaw = orbitRef.current.yaw;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const worldMoveX = rawX * cosY + rawY * sinY;
      const worldMoveZ = -rawX * sinY + rawY * cosY;

      if (isMoving) {
        const targetRotY = Math.atan2(worldMoveX, worldMoveZ) + Math.PI;
        const turn =
          THREE.MathUtils.euclideanModulo(
            targetRotY - s.farmerRotY + Math.PI,
            Math.PI * 2,
          ) - Math.PI;
        s.farmerRotY += THREE.MathUtils.clamp(turn, -9 * dt, 9 * dt);
      }

      s.swimSurgeTimer = Math.max(0, s.swimSurgeTimer - dt);
      const baseSpeed = s.inRiver
        ? getConfig('swimSpeed') * (s.swimSurgeTimer > 0 ? 1.55 : 1)
        : getConfig('playerSpeed');

      const curVel = fBody.linvel();
      let nextVy = curVel.y;

      // Responsive Jump (on-screen Jump TapButton or keyboard Shift / J)
      const jumpKeyNow = Boolean(actions?.jump);
      const touchJumpTap = (touch.taps.jump ?? 0) > 0;
      if (touchJumpTap) touch.taps.jump = 0;
      const wantJump = (jumpKeyNow && !s.prevJumpKey) || touchJumpTap;
      s.prevJumpKey = jumpKeyNow;

      const surfaceY = isOnHarborPier(curF.x, curF.z)
        ? -1.55
        : isOnBridge(curF.x, curF.z)
          ? 0.96
          : isInsideFarmhouse(curF.x, curF.z) || isInsideEstateHouse(curF.x, curF.z)
            ? 0.34
            : getGroundElevation(curF.z);
      const isGrounded =
        !s.inRiver && curF.y <= surfaceY + 0.34 && Math.abs(curVel.y) < 1.35;

      if (wantJump && isGrounded && s.jumpCooldown <= 0) {
        nextVy = 8.4;
        s.jumpCooldown = 0.42;
        gameAudio.playJumpLandingThud();
      }

      if (s.inRiver) {
        const targetWaterY =
          waterSurfaceY -
          0.72 +
          Math.sin(state.clock.getElapsedTime() * 3.8) * 0.07;
        nextVy = THREE.MathUtils.clamp((targetWaterY - curF.y) * 7.5, -3.5, 4.5);

        if (isMoving || s.swimSurgeTimer > 0) {
          s.swimSplashAccum += dt;
          if (s.swimSplashAccum > 0.34) {
            s.swimSplashAccum = 0;
            particleRef.current?.spawn(
              curF.x,
              waterSurfaceY + 0.08,
              curF.z,
              'water',
              4,
            );
            gameAudio.playWaterSplash(false);
          }
        }
      }

      let vx = isMoving ? worldMoveX * baseSpeed : 0;
      let vz = isMoving ? worldMoveZ * baseSpeed : 0;

      // Smooth step-forward animation when Tariq helps/rescues the jungle villager (never traps input!)
      if (s.rescueStepTimer > 0) {
        s.rescueStepTimer = Math.max(0, s.rescueStepTimer - dt);
        if (isMoving) {
          // Player movement immediately cancels auto-step so character never feels stuck
          s.rescueStepTimer = 0;
        } else {
          const rdx = JUNGLE_RESCUE_POS.x - curF.x;
          const rdz = JUNGLE_RESCUE_POS.z - curF.z;
          const rDist = Math.hypot(rdx, rdz);
          // Stop safely 2.6m away so Tariq never clips into the villager collider
          if (rDist > 2.6) {
            const stepSpd = Math.min(4.6, (rDist - 2.4) * 4.0);
            vx = (rdx / rDist) * stepSpd;
            vz = (rdz / rDist) * stepSpd;
            s.farmerRotY = Math.atan2(rdx, rdz) + Math.PI;
          } else {
            s.rescueStepTimer = 0;
          }
        }
      }

      // Strictly block farmer from entering or swimming in the ocean (pier deck remains freely walkable)
      const nextFX = curF.x + vx * dt * 2.2;
      const nextFZ = curF.z + vz * dt * 2.2;
      if (!isOnHarborPier(nextFX, nextFZ) && nextFZ > SHORELINE_Z - 1.9 && vz > 0) {
        vz = 0;
        if (s.toastTimer <= 0.4) {
          showToast(
            'Stay on the sandy beach or walk onto the wooden Bandargah pier!',
            'info',
          );
        }
      }

      // Strictly seal Desi Bazaar from ALL 4 sides until Level 20 (zero jump-over or gap bypass)
      if (
        gameStateRef.current.level < LEVEL_UNLOCKS.desiBazaar &&
        isInsideBazaarInterior(nextFX, nextFZ)
      ) {
        vx = 0;
        vz = 0;
        if (s.toastTimer <= 0.4) {
          showToast(
            `Grand Desi Bazaar unlocks at Level ${LEVEL_UNLOCKS.desiBazaar}!`,
            'warn',
          );
        }
      }

      // Strictly seal Circular Fruit Bagh interior until Level 16
      if (
        gameStateRef.current.level < LEVEL_UNLOCKS.circularBagh &&
        isInsideCircularBagh(nextFX, nextFZ)
      ) {
        vx = 0;
        vz = 0;
        if (s.toastTimer <= 0.4) {
          showToast(
            `Circular Fruit Bagh unlocks at Level ${LEVEL_UNLOCKS.circularBagh}!`,
            'warn',
          );
        }
      }

      // Strictly lock Northern Mountain Mining Tunnel interior until Level 18
      if (
        gameStateRef.current.level < LEVEL_UNLOCKS.mountainMine &&
        isInsideMountainMine(nextFX, nextFZ)
      ) {
        vx = 0;
        vz = 0;
        if (s.toastTimer <= 0.4) {
          showToast(
            `Mountain Mining Tunnel unlocks at Level ${LEVEL_UNLOCKS.mountainMine}!`,
            'warn',
          );
        }
      }

      // Strictly seal Ancient Mystery Ruins interior until Level 20+ & 20,000 Coins paid
      if (!mysteryUnlockedRef.current && isInsideMysteryRuins(nextFX, nextFZ)) {
        vx = 0;
        vz = 0;
        if (s.toastTimer <= 0.4) {
          showToast(
            `Ancient Mystery Ruins sealed — Lv.${LEVEL_UNLOCKS.mysterySite}+ & ${MYSTERY_UNLOCK_COST.toLocaleString()} ${THEME.currencyUnit}!`,
            'warn',
          );
        }
      }

      rapierVelScratch.x = vx;
      rapierVelScratch.y = nextVy;
      rapierVelScratch.z = vz;
      fBody.setLinvel(rapierVelScratch, true);
      const updatedF = fBody.translation();
      s.farmerPos.set(updatedF.x, updatedF.y, updatedF.z);

      if (farmerVisualRef.current) {
        farmerVisualRef.current.rotation.y = s.farmerRotY;
      }
      if (farmerSwimPivotRef.current) {
        const targetPitch = s.inRiver ? -0.95 : 0;
        farmerSwimPivotRef.current.rotation.x = approach(
          farmerSwimPivotRef.current.rotation.x,
          targetPitch,
          8,
          dt,
        );
        farmerSwimPivotRef.current.position.y = approach(
          farmerSwimPivotRef.current.position.y,
          s.inRiver ? 0.44 : 0,
          8,
          dt,
        );
      }

      s.actionAnimTimer = Math.max(0, s.actionAnimTimer - dt);
      const isAirborne = !s.inRiver && curF.y > surfaceY + 0.38;
      const nextAnim: 'idle' | 'walk' | 'run' | 'action' | 'swim' | 'jump' =
        s.actionAnimTimer > 0
          ? 'action'
          : s.inRiver
            ? 'swim'
            : isAirborne
              ? 'jump'
              : isMoving
                ? moveMag > 0.72
                  ? 'run'
                  : 'walk'
                : 'idle';
      if (nextAnim !== farmerAnimRef.current) {
        farmerAnimRef.current = nextAnim;
        setFarmerAnim(nextAnim);
      }

      // Surface-aware realistic footsteps synced to Tariq's walking / running stride
      if (isGrounded && isMoving && !s.inRiver) {
        const stepInterval = moveMag > 0.72 ? 0.31 : 0.44;
        s.footstepSfxAccum += dt;
        if (s.footstepSfxAccum >= stepInterval) {
          s.footstepSfxAccum = 0;
          const surf: 'grass' | 'dirt' | 'wood' | 'sand' | 'stone' =
            isOnBridge(updatedF.x, updatedF.z) ||
            isOnHarborPier(updatedF.x, updatedF.z) ||
            isInsideFarmhouse(updatedF.x, updatedF.z) ||
            isInsideEstateHouse(updatedF.x, updatedF.z)
              ? 'wood'
              : updatedF.z > 61
                ? 'sand'
                : isInsideMountainMine(updatedF.x, updatedF.z) ||
                    isInsideMysteryRuins(updatedF.x, updatedF.z)
                  ? 'stone'
                  : Math.abs(updatedF.z) < 3.4 ||
                      (updatedF.x > -23 &&
                        updatedF.x < 10 &&
                        updatedF.z > -22 &&
                        updatedF.z < 26)
                    ? 'dirt'
                    : 'grass';
          gameAudio.playFootstep(surf);
        }
      } else {
        s.footstepSfxAccum = 0.24;
      }
    }

    // 7. Third-Person Orbit Follow Camera (pulls smoothly inside BOTH enterable Farmhouse & Desi Godam!)
    const focusPos =
      s.mountMode === 'tractor' ? s.tractorPos : s.farmerPos;
    const inFarmhouse =
      s.mountMode === 'foot' && isInsideFarmhouse(focusPos.x, focusPos.z);
    const inEstateHouse =
      s.mountMode === 'foot' && isInsideEstateHouse(focusPos.x, focusPos.z);
    const inMineTunnel =
      s.mountMode === 'foot' && isInsideMountainMine(focusPos.x, focusPos.z);
    const indoors = inFarmhouse || inEstateHouse || inMineTunnel;
    const aspect = size.width / Math.max(1, size.height);
    const portraitScale =
      aspect < 1 ? Math.min(1.32, 1 + (1 - Math.max(aspect, 0.45)) * 0.58) : 1;
    const dist = indoors
      ? 3.4
      : (s.mountMode === 'tractor' ? 13.5 : 10.5) * portraitScale;
    const pitch = indoors
      ? 0.22
      : THREE.MathUtils.clamp(
          orbitRef.current.pitch - (aspect < 1 ? 0.05 : 0),
          0.18,
          1.02,
        );
    const yaw = orbitRef.current.yaw;
    const horizDist = Math.cos(pitch) * dist;
    const camY = indoors
      ? Math.min(3.3, focusPos.y + 1.95)
      : Math.max(1.8, focusPos.y + Math.sin(pitch) * dist + 1.25);

    const rawCamX = focusPos.x + Math.sin(yaw) * horizDist;
    const rawCamZ = focusPos.z + Math.cos(yaw) * horizDist;
    camDesired.set(
      inFarmhouse
        ? THREE.MathUtils.clamp(rawCamX, -17.6, -10.4)
        : inEstateHouse
          ? THREE.MathUtils.clamp(
              rawCamX,
              DESI_GODAM_POS.x - 4.1,
              DESI_GODAM_POS.x + 4.1,
            )
          : inMineTunnel
            ? THREE.MathUtils.clamp(rawCamX, MOUNTAIN_MINE_POS.x - 3.0, MOUNTAIN_MINE_POS.x + 3.0)
            : rawCamX,
      camY,
      inFarmhouse
        ? THREE.MathUtils.clamp(rawCamZ, -16.6, -11.2)
        : inEstateHouse
          ? THREE.MathUtils.clamp(
              rawCamZ,
              DESI_GODAM_POS.z - 4.8,
              DESI_GODAM_POS.z + 4.8,
            )
          : inMineTunnel
            ? THREE.MathUtils.clamp(rawCamZ, MOUNTAIN_MINE_POS.z - 7.8, MOUNTAIN_MINE_POS.z + 2.5)
            : rawCamZ,
    );
    camera.position.lerp(camDesired, Math.min(1, 7.5 * dt));
    camLookAt.set(
      focusPos.x,
      focusPos.y + (s.mountMode === 'foot' ? 1.35 : 1.75),
      focusPos.z,
    );
    camera.lookAt(camLookAt);

    // 8. Highlight nearest plot (or full Level 2+ batch cluster!) and fruit tree
    const nearPlot = findNearestPlot(
      focusPos.x,
      focusPos.z,
      s.mountMode === 'tractor'
        ? 4.4
        : 3.5 + (assistOnRef.current ? 1.0 : 0),
    );
    let nextHighlightedIds: number[] = [];
    if (nearPlot && fieldsRef.current[nearPlot.fieldId]?.unlocked) {
      if (
        s.mountMode === 'foot' &&
        gameStateRef.current.level >= 2 &&
        batchFarmModeRef.current
      ) {
        const batchPreview = collectBatchPlots(
          nearPlot,
          activeToolRef.current,
          s.waterLevel,
        );
        nextHighlightedIds =
          batchPreview.length > 0
            ? batchPreview.map((p) => p.id)
            : [nearPlot.id];
      } else {
        nextHighlightedIds = [nearPlot.id];
      }
    }
    const nextHighlightKey = nextHighlightedIds.join(',');
    if (nextHighlightKey !== highlightedPlotKeyRef.current) {
      highlightedPlotKeyRef.current = nextHighlightKey;
      setHighlightedPlotIds(nextHighlightedIds);
    }

    const nearTree =
      s.mountMode === 'foot'
        ? findNearestFruitTree(
            focusPos.x,
            focusPos.z,
            3.9 + (assistOnRef.current ? 0.8 : 0),
          )
        : null;
    const nextTreeId = nearTree ? nearTree.id : null;
    if (nextTreeId !== highlightedTreeIdRef.current) {
      highlightedTreeIdRef.current = nextTreeId;
      setHighlightedTreeId(nextTreeId);
    }

    if (s.toastTimer > 0) {
      s.toastTimer = Math.max(0, s.toastTimer - dt);
    }

    // 8b. Keep continuous auto-save spatial snapshot refreshed every 0.45s (zero React re-renders)
    s.saveSnapshotAccum += dt;
    if (s.saveSnapshotAccum >= 0.45) {
      s.saveSnapshotAccum = 0;
      writeSnapshotToRef();
    }

    // 9. Throttled HUD telemetry sync
    s.hudSyncAccum += dt;
    if (s.hudSyncAccum >= 0.14) {
      s.hudSyncAccum = 0;
      const nearTractor =
        s.mountMode === 'tractor' ||
        Math.hypot(
          s.farmerPos.x - s.tractorPos.x,
          s.farmerPos.z - s.tractorPos.z,
        ) <= 4.6;
      const nearWater =
        s.mountMode === 'foot' &&
        isNearWaterSource(s.farmerPos.x, s.farmerPos.z);
      const curLvl = gameStateRef.current.level;
      const nearRescue =
        !villagerRescuedRef.current &&
        isNearJungleRescue(focusPos.x, focusPos.z);
      const nearWildCat = findNearestWildCat(
        focusPos.x,
        focusPos.z,
        guardCatStatesRef.current,
        curLvl,
      );
      const followingCatCount = guardCatStatesRef.current.filter(
        (st) => st === 'following',
      ).length;
      const canReleaseCatHere =
        followingCatCount > 0 && isNearCropFieldsForCat(focusPos.x, focusPos.z);
      let nearActiveRat = false;
      for (let i = 0; i < RAT_LIVE_LIST.length; i++) {
        const r = RAT_LIVE_LIST[i];
        if (r.state === 'fleeing' || r.state === 'cooldown') continue;
        if (Math.hypot(r.x - focusPos.x, r.z - focusPos.z) < 6.0) {
          nearActiveRat = true;
          break;
        }
      }
      const nearMarket = isNearMarketStall(focusPos.x, focusPos.z);
      const nearHarbor = isNearHarborShop(focusPos.x, focusPos.z);
      const nearBazaar =
        curLvl >= LEVEL_UNLOCKS.desiBazaar &&
        isNearBazaarShop(focusPos.x, focusPos.z);
      const nearLockedBazaar =
        curLvl < LEVEL_UNLOCKS.desiBazaar &&
        isNearBazaarGate(focusPos.x, focusPos.z);
      const nearMine =
        isNearMountainMine(focusPos.x, focusPos.z) ||
        isInsideMountainMine(focusPos.x, focusPos.z);
      const nearMill = isNearProcessingMill(focusPos.x, focusPos.z);
      const nearSleep =
        s.mountMode === 'foot' &&
        isNearFarmhouseSleep(focusPos.x, focusPos.z);
      const nearFishing =
        s.mountMode === 'foot' &&
        curLvl >= LEVEL_UNLOCKS.beachAndFishing &&
        isNearFishingSpot(focusPos.x, focusPos.z);
      const lockedFieldId = findNearestLockedField(focusPos.x, focusPos.z);
      const nearLockedGarden =
        curLvl < LEVEL_UNLOCKS.royalGarden &&
        isNearRoyalGardenGate(focusPos.x, focusPos.z);
      const nearLockedCircularBagh =
        curLvl < LEVEL_UNLOCKS.circularBagh &&
        isNearCircularBaghGate(focusPos.x, focusPos.z);
      const nearLockedMystery =
        !mysteryUnlockedRef.current &&
        isNearMysteryGate(focusPos.x, focusPos.z);
      const nearLockedTractor =
        s.mountMode === 'foot' &&
        curLvl < LEVEL_UNLOCKS.tractor &&
        nearTractor;
      const nearHomeId =
        s.mountMode === 'foot'
          ? findNearbyAnimalHome(focusPos.x, focusPos.z)
          : null;
      const nearHome = nearHomeId ? animalHomesRef.current[nearHomeId] : null;
      const tool = activeToolRef.current;

      let nearbyPrompt: NearbyPrompt = {kind: 'none'};
      if (nearRescue) {
        nearbyPrompt = {kind: 'rescueVillager'};
      } else if (nearWildCat) {
        nearbyPrompt = {
          kind: 'catchCat',
          catId: nearWildCat.id,
          catName: nearWildCat.name,
          levelReady: curLvl >= LEVEL_UNLOCKS.cow,
        };
      } else if (canReleaseCatHere) {
        nearbyPrompt = {
          kind: 'releaseCat',
          countFollowing: followingCatCount,
        };
      } else if (nearActiveRat) {
        nearbyPrompt = {kind: 'scareRat'};
      } else if (nearBazaar) {
        nearbyPrompt = {kind: 'bazaarShop'};
      } else if (nearHarbor) {
        nearbyPrompt = {kind: 'harborShop'};
      } else if (nearMarket) {
        nearbyPrompt = {kind: 'market'};
      } else if (nearMine) {
        nearbyPrompt = {
          kind: 'mountainMine',
          unlocked: curLvl >= LEVEL_UNLOCKS.mountainMine,
        };
      } else if (nearMill) {
        nearbyPrompt = {
          kind: 'processingMill',
          unlocked: curLvl >= LEVEL_UNLOCKS.processingMill,
        };
      } else if (nearSleep) {
        nearbyPrompt = {
          kind: 'sleep',
          unlocked: curLvl >= LEVEL_UNLOCKS.sleep,
        };
      } else if (nearFishing) {
        nearbyPrompt = {kind: 'fishing'};
      } else if (nearLockedMystery) {
        nearbyPrompt = {
          kind: 'unlockMystery',
          cost: MYSTERY_UNLOCK_COST,
          levelReady: curLvl >= LEVEL_UNLOCKS.mysterySite,
        };
      } else if (nearLockedBazaar) {
        nearbyPrompt = {
          kind: 'lockedFeature',
          label: 'Grand Desi Bazaar',
          requiredLevel: LEVEL_UNLOCKS.desiBazaar,
        };
      } else if (nearLockedCircularBagh) {
        nearbyPrompt = {
          kind: 'lockedFeature',
          label: 'Circular Fruit Bagh',
          requiredLevel: LEVEL_UNLOCKS.circularBagh,
        };
      } else if (nearLockedGarden) {
        nearbyPrompt = {
          kind: 'lockedFeature',
          label: 'Royal Mango & Lake Garden',
          requiredLevel: LEVEL_UNLOCKS.royalGarden,
        };
      } else if (nearHome) {
        const reqLvl =
          nearHome.id === 'cowShed'
            ? LEVEL_UNLOCKS.cow
            : nearHome.id === 'chickenCoop'
              ? LEVEL_UNLOCKS.chicken
              : LEVEL_UNLOCKS.sheep;
        nearbyPrompt =
          curLvl >= reqLvl
            ? {
                kind: 'animalHome',
                homeId: nearHome.id,
                name: nearHome.name,
                stage: nearHome.stage,
                remSec:
                  nearHome.stage === 1
                    ? Math.max(1, Math.ceil((1 - nearHome.progress) * cowDur))
                    : undefined,
              }
            : {
                kind: 'lockedFeature',
                label: nearHome.name,
                requiredLevel: reqLvl,
              };
      } else if (nearLockedTractor) {
        nearbyPrompt = {
          kind: 'lockedFeature',
          label: 'Farm Tractor',
          requiredLevel: LEVEL_UNLOCKS.tractor,
        };
      } else if (lockedFieldId !== null) {
        const reqLvl =
          lockedFieldId === 2 ? LEVEL_UNLOCKS.field2 : LEVEL_UNLOCKS.field3;
        const def = FIELD_DEFINITIONS[lockedFieldId];
        nearbyPrompt =
          curLvl >= reqLvl
            ? {
                kind: 'unlockField',
                fieldId: lockedFieldId,
                fieldName: def.name,
                cost: def.unlockCost,
              }
            : {
                kind: 'lockedFeature',
                label: `Field ${lockedFieldId}`,
                requiredLevel: reqLvl,
              };
      } else if (nearTree) {
        const treeReqLvl =
          nearTree.id >= 8 ? LEVEL_UNLOCKS.circularBagh : LEVEL_UNLOCKS.orchard;
        nearbyPrompt =
          curLvl >= treeReqLvl
            ? {
                kind: 'fruitTree',
                treeId: nearTree.id,
                treeKind: nearTree.kind,
                stage: nearTree.stage,
                remSec:
                  nearTree.stage === 1
                    ? Math.max(1, Math.ceil((1 - nearTree.growProgress) * treeDur))
                    : undefined,
              }
            : {
                kind: 'lockedFeature',
                label:
                  nearTree.id >= 8 ? 'Circular Fruit Bagh' : 'Orchard (Baagh)',
                requiredLevel: treeReqLvl,
              };
      }

      let actionHint = 'ACT';
      if (nearRescue) {
        actionHint = 'HELP NPC';
      } else if (nearWildCat && curLvl >= LEVEL_UNLOCKS.cow) {
        actionHint = 'CATCH';
      } else if (canReleaseCatHere) {
        actionHint = 'RELEASE';
      } else if (nearActiveRat) {
        actionHint = 'SCARE';
      } else if (nearBazaar || nearHarbor || nearMarket) {
        actionHint = 'SELL';
      } else if (nearMine && curLvl >= LEVEL_UNLOCKS.mountainMine) {
        actionHint = 'MINE';
      } else if (nearMill && curLvl >= LEVEL_UNLOCKS.processingMill) {
        actionHint = 'CRAFT';
      } else if (nearSleep && curLvl >= LEVEL_UNLOCKS.sleep) {
        actionHint = 'SLEEP';
      } else if (nearFishing) {
        actionHint = 'FISH';
      } else if (nearHome && nearbyPrompt.kind === 'animalHome') {
        actionHint =
          nearHome.stage === 2
            ? nearHome.id === 'cowShed'
              ? 'MILK'
              : nearHome.id === 'chickenCoop'
                ? 'EGGS'
                : 'COLLECT'
            : nearHome.stage === 0
              ? 'FEED'
              : 'WAIT';
      } else if (
        nearbyPrompt.kind === 'unlockField' ||
        (nearbyPrompt.kind === 'unlockMystery' && nearbyPrompt.levelReady)
      ) {
        actionHint = 'UNLOCK';
      } else if (s.mountMode === 'tractor') {
        actionHint =
          nearPlot &&
          fieldsRef.current[nearPlot.fieldId].unlocked &&
          nearPlot.stage === 4
            ? 'HARVEST'
            : 'PLOW';
      } else if (nearWater && tool === 'water') {
        actionHint = 'SCOOP';
      } else if (s.inRiver) {
        actionHint = 'SCOOP';
      } else if (
        nearTree &&
        curLvl >=
          (nearTree.id >= 8
            ? LEVEL_UNLOCKS.circularBagh
            : LEVEL_UNLOCKS.orchard)
      ) {
        actionHint =
          nearTree.stage === 2
            ? 'PICK'
            : nearTree.stage === 0
              ? 'WATER'
              : 'WAIT';
      } else {
        const batchSuffix =
          curLvl >= 2 &&
          batchFarmModeRef.current &&
          nextHighlightedIds.length > 1
            ? ` ×${nextHighlightedIds.length}`
            : '';
        if (tool === 'hoe') {
          actionHint = `PLOW${batchSuffix}`;
        } else if (tool === 'seeds') {
          actionHint = `SOW${batchSuffix}`;
        } else if (tool === 'water') {
          actionHint = batchSuffix ? `WTR${batchSuffix}` : 'WATER';
        } else {
          actionHint = `CUT${batchSuffix}`;
        }
      }

      // Exact remaining mm:ss timer in current 7-minute Day (420s) or 5-minute Night (300s) phase
      const dayLenSec = cycleDuration * DAY_FRACTION;
      const remSec =
        s.cycleElapsed < dayLenSec
          ? Math.max(0, Math.ceil(dayLenSec - s.cycleElapsed))
          : Math.max(0, Math.ceil(cycleDuration - s.cycleElapsed));
      const remMin = Math.floor(remSec / 60);
      const remS = remSec % 60;
      const phaseTimeText = `${remMin}:${remS < 10 ? '0' : ''}${remS}`;

      const activeToast = s.toastTimer > 0 ? s.toastText : '';
      const promptKey =
        nearbyPrompt.kind === 'unlockField'
          ? `u-${nearbyPrompt.fieldId}`
          : nearbyPrompt.kind === 'fruitTree'
            ? `t-${nearbyPrompt.treeId}-${nearbyPrompt.stage}-${nearbyPrompt.remSec ?? 0}`
            : nearbyPrompt.kind === 'animalHome'
              ? `a-${nearbyPrompt.homeId}-${nearbyPrompt.stage}-${nearbyPrompt.remSec ?? 0}`
              : nearbyPrompt.kind === 'lockedFeature'
                ? `lk-${nearbyPrompt.label}-${nearbyPrompt.requiredLevel}`
                : nearbyPrompt.kind === 'sleep'
                  ? `sl-${nearbyPrompt.unlocked}`
                  : nearbyPrompt.kind === 'processingMill'
                    ? `pm-${nearbyPrompt.unlocked}`
                    : nearbyPrompt.kind === 'mountainMine'
                      ? `mm-${nearbyPrompt.unlocked}`
                      : nearbyPrompt.kind === 'unlockMystery'
                        ? `um-${nearbyPrompt.levelReady}`
                        : nearbyPrompt.kind === 'catchCat'
                          ? `cc-${nearbyPrompt.catId}-${nearbyPrompt.levelReady}`
                          : nearbyPrompt.kind === 'releaseCat'
                            ? `rc-${nearbyPrompt.countFollowing}`
                            : nearbyPrompt.kind;
      const tutStep = lv1TutorialStepRef.current;
      const tutorialTargetReady =
        curLvl === 1 &&
        Boolean(
          tutStep?.targetXZ &&
            Math.hypot(
              focusPos.x - tutStep.targetXZ[0],
              focusPos.z - tutStep.targetXZ[1],
            ) <= 4.2 &&
            (!tutStep.requiredTool || tool === tutStep.requiredTool),
        );

      const hudKey = `${tool}|${s.waterLevel}|${s.mountMode}|${nearTractor}|${s.inRiver}|${nearWater}|${actionHint}|${activeToast}|${s.harvestedCount}|${promptKey}|${dayPhaseNow}|${s.dayNumber}|${phaseTimeText}|${atmosphereRef.current.isRaining}|${s.sleepAnimActive}|${tutorialTargetReady}`;
      if (hudKey !== s.lastHudKey) {
        s.lastHudKey = hudKey;
        onHudSync({
          activeTool: tool,
          waterLevel: s.waterLevel,
          maxWater: getConfig('bucketCapacity'),
          mountMode: s.mountMode,
          nearTractor,
          inRiver: s.inRiver,
          nearWater,
          actionHint,
          toastText: activeToast,
          toastTone: s.toastTone,
          harvestedCount: s.harvestedCount,
          nearbyPrompt,
          dayPhase: dayPhaseNow,
          dayNumber: s.dayNumber,
          phaseTimeText,
          isRaining: atmosphereRef.current.isRaining,
          isSleepingSunrise: s.sleepAnimActive,
          tutorialTargetReady,
        });
      }
    }
  });

  const showFloatingPins =
    gameState.status === 'PLAYING' &&
    !isPaused &&
    !droneCamActive &&
    introMode === 'off' &&
    activeCutscene === null;

  return (
    <group>
      {/* Bounded Open-World Valley Environment with Forest/Cliff Borders & Beach Lv.10 Gate */}
      <FarmWorld
        paused={isPaused}
        atmosphereRef={atmosphereRef}
        mysteryUnlocked={mysteryUnlocked}
        animalHomes={animalHomes}
        playerLevel={gameState.level}
        villagerRescued={villagerRescued}
      />

      {/* Interactive Level 1 Guided Tutorial 3D Target Beacon & Ground Pointer (Strictly Level 1 ONLY!) */}
      {gameState.level === 1 && showFloatingPins && lv1TutorialStep?.targetXZ && (
        <Level1TutorialBeacon3D
          targetXZ={lv1TutorialStep.targetXZ}
          playerPosRef={playerPos3DRef}
          paused={isPaused}
        />
      )}

      {/* 3 Separate Farming Fields with Proximity-Only Floating 45s Growth Countdown Pins */}
      <CropPlotsField
        plots={plots}
        plotsRef={plotsRef}
        fields={fields}
        highlightedPlotIds={highlightedPlotIds}
        assistOnRef={assistOnRef}
        playerPosRef={playerPos3DRef}
        showFloatingPins={showFloatingPins}
      />

      {/* Scenic Fruit Orchard / Baagh (Lv.6) + Circular Fruit Bagh (Lv.16) with Proximity-Only 2m Pins */}
      <FruitOrchard
        trees={fruitTrees}
        fruitTreesRef={fruitTreesRef}
        assistOnRef={assistOnRef}
        playerPosRef={playerPos3DRef}
        showFloatingPins={showFloatingPins}
        highlightedTreeId={highlightedTreeId}
        unlocked={gameState.level >= LEVEL_UNLOCKS.orchard}
        circularBaghUnlocked={gameState.level >= LEVEL_UNLOCKS.circularBagh}
      />

      {/* Solid Smooth Roaming Farm Animals with Proximity-Only 1m 30s Production Pins above Cows, Chickens & Sheep */}
      <FarmAnimals
        paused={isPaused}
        playerLevel={gameState.level}
        animalHomes={animalHomes}
        animalHomesRef={animalHomesRef}
        assistOnRef={assistOnRef}
        playerPosRef={playerPos3DRef}
        showFloatingPins={showFloatingPins}
      />

      {/* Random Hopping Meadow Rabbits, Crop-Damaging Field Rats & 3 Independent Farm Guard Cats */}
      <MeadowRabbitsAndCropRats
        paused={isPaused}
        plotsRef={plotsRef}
        fieldsRef={fieldsRef}
        playerPosRef={playerPos3DRef}
        guardCatStates={guardCatStates}
        playerLevel={gameState.level}
        onRatScared={handleRatScared}
        onRatDamagePlot={handleRatDamagePlot}
      />

      {/* Friendly Village & Collaborative Field-Working Farmhand NPCs */}
      <FarmVillagerNPCs
        paused={isPaused}
        plotsRef={plotsRef}
        fieldsRef={fieldsRef}
        particleRef={particleRef}
        playerLevel={gameState.level}
      />

      {/* Zero-Allocation Particle Pool */}
      <ParticleBurstSystem handleRef={particleRef} paused={isPaused} />

      {/* === SOLID DRIVABLE FARM TRACTOR RIG === */}
      <RigidBody
        ref={tractorBodyRef}
        type="dynamic"
        position={initTractorPos}
        colliders={false}
        mass={8}
        lockRotations
        linearDamping={0}
        ccd
        name="tractor">
        <CuboidCollider
          args={[1.25, 0.9, 1.85]}
          position={[0, 0.92, 0]}
          friction={0}
        />
        <group ref={tractorVisualRef}>
          <TractorModel
            hasDriver={mountModeState === 'tractor'}
            animRef={tractorAnimRef}
          />
        </group>
      </RigidBody>

      {/* === SMOOTH ANATOMICAL FARMER PLAYER CHARACTER RIG === */}
      <RigidBody
        ref={farmerBodyRef}
        type="dynamic"
        position={
          initMountMode === 'foot'
            ? initFarmerPos
            : [initFarmerPos[0], 18, initFarmerPos[2]]
        }
        colliders={false}
        mass={1}
        lockRotations
        linearDamping={0}
        ccd
        name="farmer">
        <CapsuleCollider
          args={[0.45, 0.38]}
          position={[0, 0.83, 0]}
          friction={0}
        />
        <group ref={farmerVisualRef} visible={mountModeState === 'foot'}>
          <group ref={farmerSwimPivotRef}>
            {/* Main Character Tariq — strictly distinct hero waistcoat, gold-trimmed pagri & emerald player ring */}
            <SmoothFarmerModel
              isHero
              state={farmerAnim}
              equippedTool={farmerAnim === 'swim' ? 'none' : activeTool}
              skinColor="#d69e72"
              kurtaColor="#e08e16"
              pantsColor="#1e293b"
              capColor="#fef3c7"
              scarfColor="#059669"
            />
          </group>
        </group>
      </RigidBody>
    </group>
  );
}

function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 1;
    probeCanvas.height = 1;
    const gl =
      probeCanvas.getContext('webgl2') ?? probeCanvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    probeCanvas.width = 0;
    probeCanvas.height = 0;
    return true;
  } catch {
    return false;
  }
}

function WebGlUnavailableFallback({onRetry}: {onRetry?: () => void}) {
  return (
    <div
      role="alert"
      className="w-full h-full flex flex-col items-center justify-center gap-3 bg-stone-950 text-amber-200 p-6 text-center text-sm">
      <p>3D scene paused or recovering graphics context.</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 rounded-xl bg-amber-400 text-stone-950 font-extrabold text-xs shadow">
          Reload 3D View
        </button>
      )}
    </div>
  );
}

interface CanvasErrorBoundaryProps {
  readonly children: React.ReactNode;
  readonly onRecover?: () => void;
  readonly onErrorFallback?: () => void;
}
interface CanvasErrorBoundaryState {
  readonly error: Error | null;
}

/**
 * Containment boundary for the 3D WebGL scene: catches ANY 3D/physics/render error
 * cleanly so HUD, minimap, joystick, tool bar & Game Menu NEVER disappear on error.
 */
class CanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  CanvasErrorBoundaryState
> {
  state: CanvasErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): CanvasErrorBoundaryState {
    return {error};
  }

  componentDidCatch(error: Error): void {
    console.warn('[DesiHarvest 3D] Recoverable scene error caught:', error);
    this.props.onErrorFallback?.();
  }

  render(): React.ReactNode {
    const {error} = this.state;
    if (error) {
      return (
        <WebGlUnavailableFallback
          onRetry={() => {
            this.setState({error: null});
            this.props.onRecover?.();
          }}
        />
      );
    }
    return this.props.children;
  }
}

const STATIC_CAMERA_CONFIG = {
  fov: getConfig('fov'),
  near: 0.2,
  far: 540,
  position: [
    getConfig('cameraX'),
    getConfig('cameraY'),
    getConfig('cameraZ'),
  ] as [number, number, number],
};

const STATIC_DPR: [number, number] = [1, 1.5];

/** Main 3D Game wrapper with DPR <= 1.5, WebGL context-loss recovery, and drag-to-look. */
export function Game({
  gameState,
  setGameState,
  gameStateRef,
  externalInputRef,
  touchRef,
  activeTool,
  activeToolRef,
  batchFarmModeRef,
  onToggleBatchMode,
  assistOnRef,
  fields,
  fieldsRef,
  mysteryUnlocked,
  mysteryUnlockedRef,
  guardCatStates,
  guardCatStatesRef,
  onGuardCatStatesChange,
  levelTasks,
  onTutorialStepSync,
  commandBridgeRef,
  isPaused,
  droneCamActive,
  droneAutoTour,
  droneWaypointJumpRef,
  introMode,
  onOpeningCaption,
  onOpeningComplete,
  activeCutscene,
  initialWorldSnapshot,
  worldSnapshotRef,
  playerPoseRef,
  onHudSync,
  onToolSync,
  onAddInventory,
  onAddXp,
  onBonusCoins,
  onGuideStep,
  onRecordTask,
  onVillagerRescuedChange,
  onWorldStateDirty,
  onAttemptUnlockField,
  onAttemptUnlockMystery,
  onAdvanceFieldProgress,
  onOpenMarket,
  onOpenMill,
}: {
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  gameStateRef: MutableRefObject<GameState>;
  externalInputRef: MutableRefObject<InputSnapshot>;
  touchRef: MutableRefObject<TouchState>;
  activeTool: FarmTool;
  activeToolRef: MutableRefObject<FarmTool>;
  batchFarmModeRef: MutableRefObject<boolean>;
  onToggleBatchMode: () => void;
  assistOnRef: MutableRefObject<boolean>;
  fields: Record<FieldId, FieldProgressState>;
  fieldsRef: MutableRefObject<Record<FieldId, FieldProgressState>>;
  mysteryUnlocked: boolean;
  mysteryUnlockedRef: MutableRefObject<boolean>;
  guardCatStates: GuardCatStates;
  guardCatStatesRef: MutableRefObject<GuardCatStates>;
  onGuardCatStatesChange: (next: GuardCatStates) => void;
  levelTasks: LevelTaskStats;
  onTutorialStepSync: (step: Level1TutorialStep | null) => void;
  commandBridgeRef: MutableRefObject<SceneCommandBridge | null>;
  isPaused: boolean;
  droneCamActive: boolean;
  droneAutoTour: boolean;
  droneWaypointJumpRef: MutableRefObject<number>;
  introMode: IntroMode;
  onOpeningCaption: (caption: OpeningCutsceneCaption) => void;
  onOpeningComplete: () => void;
  activeCutscene: UnlockCutsceneState | null;
  initialWorldSnapshot: SavedWorldSnapshot | null;
  worldSnapshotRef: MutableRefObject<SavedWorldSnapshot | null>;
  playerPoseRef: MutableRefObject<PlayerMapPose>;
  onHudSync: (hud: FarmHudState) => void;
  onToolSync: (tool: FarmTool) => void;
  onAddInventory: (item: ProduceItemId, qty: number) => void;
  onAddXp: (xp: number) => void;
  onBonusCoins: (amount: number) => void;
  onGuideStep: (step: 'plowed' | 'sowed' | 'watered' | 'harvested') => void;
  onRecordTask: (task: keyof LevelTaskStats, amount?: number) => void;
  onVillagerRescuedChange: (rescued: boolean) => void;
  onWorldStateDirty: () => void;
  onAttemptUnlockField: (fieldId: FieldId) => boolean;
  onAttemptUnlockMystery: () => boolean;
  onAdvanceFieldProgress: (fieldId: FieldId) => number;
  onOpenMarket: (location?: 'farm' | 'harbor' | 'bazaar') => void;
  onOpenMill: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useInput(containerRef, {enabled: true, externalInputRef});

  const orbitRef = useRef<CameraOrbitState>({
    yaw: initialWorldSnapshot?.cameraYaw ?? 0,
    pitch: initialWorldSnapshot?.cameraPitch ?? 0.42,
    isDragging: false,
  });

  const initActiveMountPos =
    initialWorldSnapshot?.mountMode === 'tractor'
      ? initialWorldSnapshot.tractorPos
      : (initialWorldSnapshot?.farmerPos ?? FARMER_SPAWN_POS);

  const playerPos3DRef = useRef<{x: number; y: number; z: number}>({
    x: initActiveMountPos[0],
    y: initActiveMountPos[1],
    z: initActiveMountPos[2],
  });

  const cycleTotal = Math.max(120, DAY_DURATION_SEC + NIGHT_DURATION_SEC);
  const initCycleT = initialWorldSnapshot
    ? (initialWorldSnapshot.cycleElapsed % cycleTotal) / cycleTotal
    : 0.08;

  const atmosphereRef = useRef<AtmosphereState>({
    cycleT: initCycleT,
    dayFactor: initCycleT < DAY_FRACTION ? 1 : 0,
    nightGlow: initCycleT < DAY_FRACTION ? 0 : 1,
    starOpacity: initCycleT < DAY_FRACTION ? 0 : 0.85,
    rainBlend: initialWorldSnapshot?.isRaining ? 1 : 0,
    lightningFlash: 0,
    isRaining: Boolean(initialWorldSnapshot?.isRaining),
    isNight: initCycleT >= DAY_FRACTION,
    dayPhase: initCycleT >= DAY_FRACTION ? 'Night' : 'Day',
    dayNumber: initialWorldSnapshot?.dayNumber ?? 1,
    fogColor: new THREE.Color(THEME.fogHex),
  });

  const [webGlAvailable, setWebGlAvailable] = useState(canCreateWebGLContext);
  const [contextLost, setContextLost] = useState(false);
  const [canvasRecoveryKey, setCanvasRecoveryKey] = useState(0);
  const recoveryTimerRef = useRef<number | null>(null);
  const cleanupContextListenersRef = useRef<(() => void) | null>(null);
  const onOpeningCompleteRef = useRef(onOpeningComplete);
  onOpeningCompleteRef.current = onOpeningComplete;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let dragPointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      gameAudio.resume();
      if (gameStateRef.current.status !== 'PLAYING') return;
      if (dragPointerId !== null) return;
      dragPointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      orbitRef.current.isDragging = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== dragPointerId) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      const sens = getConfig('cameraDragSensitivity');
      orbitRef.current.yaw -= dx * sens;
      orbitRef.current.pitch = THREE.MathUtils.clamp(
        orbitRef.current.pitch + dy * sens * 0.78,
        0.2,
        1.05,
      );
    };

    const onPointerEnd = (e: PointerEvent) => {
      if (e.pointerId !== dragPointerId) return;
      dragPointerId = null;
      orbitRef.current.isDragging = false;
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
    };
  }, [gameStateRef]);

  useEffect(() => {
    return () => {
      cleanupContextListenersRef.current?.();
      if (recoveryTimerRef.current !== null) {
        window.clearTimeout(recoveryTimerRef.current);
      }
    };
  }, []);

  const createGlRenderer = useCallback(
    (defaultProps: Record<string, unknown>) => {
      try {
        const canvasEl =
          defaultProps.canvas instanceof HTMLCanvasElement
            ? defaultProps.canvas
            : null;
        const context =
          !defaultProps.context && canvasEl
            ? (canvasEl.getContext('webgl2', {
                alpha: false,
                antialias: true,
                powerPreference: 'high-performance',
                preserveDrawingBuffer: false,
              }) ?? undefined)
            : undefined;
        const renderer = new THREE.WebGLRenderer({
          ...defaultProps,
          ...(context ? {context} : {}),
          alpha: false,
          antialias: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.06;

        cleanupContextListenersRef.current?.();
        const dom = renderer.domElement;
        const handleContextLost = (event: Event) => {
          event.preventDefault();
          setContextLost(true);
          if (recoveryTimerRef.current !== null) {
            window.clearTimeout(recoveryTimerRef.current);
          }
          recoveryTimerRef.current = window.setTimeout(() => {
            setContextLost(false);
            setCanvasRecoveryKey((k) => k + 1);
          }, 1800);
        };
        const handleContextRestored = () => {
          if (recoveryTimerRef.current !== null) {
            window.clearTimeout(recoveryTimerRef.current);
            recoveryTimerRef.current = null;
          }
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
          renderer.shadowMap.enabled = true;
          renderer.shadowMap.type = THREE.PCFSoftShadowMap;
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.06;
          setContextLost(false);
        };
        dom.addEventListener('webglcontextlost', handleContextLost, false);
        dom.addEventListener(
          'webglcontextrestored',
          handleContextRestored,
          false,
        );
        cleanupContextListenersRef.current = () => {
          dom.removeEventListener('webglcontextlost', handleContextLost, false);
          dom.removeEventListener(
            'webglcontextrestored',
            handleContextRestored,
            false,
          );
        };

        return renderer;
      } catch (err) {
        console.warn('[DesiHarvest] WebGL init fallback triggered:', err);
        setWebGlAvailable(false);
        onOpeningCompleteRef.current();
        return new Promise<never>(() => {});
      }
    },
    [],
  );

  // If WebGL is unavailable, ensure any intro mode clears immediately so HUD & Menu stay accessible
  useEffect(() => {
    if (!webGlAvailable && introMode !== 'off') {
      onOpeningComplete();
    }
  }, [webGlAvailable, introMode, onOpeningComplete]);

  const effectivePaused =
    gameState.status !== 'PLAYING' || isPaused || contextLost;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 canvas-wrapper touch-none select-none"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        margin: 0,
        padding: 0,
        overflow: 'hidden',
      }}>
      {webGlAvailable ? (
        <CanvasErrorBoundary
          onRecover={() => setCanvasRecoveryKey((k) => k + 1)}
          onErrorFallback={onOpeningComplete}>
          <Canvas
            key={canvasRecoveryKey}
            shadows
            dpr={STATIC_DPR}
            camera={STATIC_CAMERA_CONFIG}
            gl={createGlRenderer}
            style={{
              position: 'fixed',
              inset: 0,
              width: '100%',
              height: '100%',
              display: 'block',
            }}>
            <color attach="background" args={[getConfig('backgroundColor')]} />
            {/* Camera, atmosphere, opening cutscene & drone cam run OUTSIDE Physics Suspense so they never stall on WASM load */}
            <ResponsiveCameraRig />
            <DynamicAtmosphereRig
              atmosphereRef={atmosphereRef}
              paused={effectivePaused}
            />
            <OpeningCutsceneController
              mode={droneCamActive || effectivePaused ? 'off' : introMode}
              paused={effectivePaused}
              playerPosRef={playerPos3DRef}
              orbitRef={orbitRef}
              onCaptionUpdate={onOpeningCaption}
              onComplete={onOpeningComplete}
            />
            <DroneCamController
              enabled={droneCamActive && !effectivePaused}
              autoTour={droneAutoTour}
              waypointJumpRef={droneWaypointJumpRef}
              inputRef={inputRef}
              orbitRef={orbitRef}
            />

            <Suspense fallback={null}>
              <Physics
                gravity={[0, getConfig('gravity'), 0]}
                paused={effectivePaused}
                timeStep={1 / 60}
                interpolate={false}>
                <Scene
                  gameState={gameState}
                  setGameState={setGameState}
                  inputRef={inputRef}
                  touchRef={touchRef}
                  orbitRef={orbitRef}
                  atmosphereRef={atmosphereRef}
                  activeTool={activeTool}
                  activeToolRef={activeToolRef}
                  batchFarmModeRef={batchFarmModeRef}
                  onToggleBatchMode={onToggleBatchMode}
                  assistOnRef={assistOnRef}
                  fields={fields}
                  fieldsRef={fieldsRef}
                  mysteryUnlocked={mysteryUnlocked}
                  mysteryUnlockedRef={mysteryUnlockedRef}
                  guardCatStates={guardCatStates}
                  guardCatStatesRef={guardCatStatesRef}
                  onGuardCatStatesChange={onGuardCatStatesChange}
                  levelTasks={levelTasks}
                  onTutorialStepSync={onTutorialStepSync}
                  commandBridgeRef={commandBridgeRef}
                  isPaused={effectivePaused}
                  droneCamActive={droneCamActive}
                  introMode={introMode}
                  activeCutscene={activeCutscene}
                  initialWorldSnapshot={initialWorldSnapshot}
                  worldSnapshotRef={worldSnapshotRef}
                  playerPoseRef={playerPoseRef}
                  playerPos3DRef={playerPos3DRef}
                  onHudSync={onHudSync}
                  onToolSync={onToolSync}
                  onAddInventory={onAddInventory}
                  onAddXp={onAddXp}
                  onBonusCoins={onBonusCoins}
                  onGuideStep={onGuideStep}
                  onRecordTask={onRecordTask}
                  onVillagerRescuedChange={onVillagerRescuedChange}
                  onWorldStateDirty={onWorldStateDirty}
                  onAttemptUnlockField={onAttemptUnlockField}
                  onAttemptUnlockMystery={onAttemptUnlockMystery}
                  onAdvanceFieldProgress={onAdvanceFieldProgress}
                  onOpenMarket={onOpenMarket}
                  onOpenMill={onOpenMill}
                  gameStateRef={gameStateRef}
                />
              </Physics>
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        <WebGlUnavailableFallback
          onRetry={() => {
            setWebGlAvailable(true);
            setCanvasRecoveryKey((k) => k + 1);
          }}
        />
      )}

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-stone-950/85 text-amber-200 text-sm font-semibold">
          Restoring 3D graphics context...
        </div>
      )}
    </div>
  );
}
