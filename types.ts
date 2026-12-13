// tslint:disable
/* eslint-disable */
/** 3D Vector. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** 3D Position as a tuple. */
export type Position3D = [number, number, number];

/** Represents an object in the 3D scene. */
export interface Entity3D {
  id: string | number;
  type?: string;
  position: Vec3 | Position3D;
  rotation?: Vec3 | Position3D;
  scale?: Vec3 | Position3D;
  velocity?: Vec3;
  active?: boolean;
  [key: string]: any;
}

/** Represents a particle in a particle system. */
export interface Particle {
  id: string | number;
  position: Vec3 | Position3D;
  velocity?: Vec3 | Position3D;
  life: number;
  maxLife: number;
  color?: string;
  size?: number;
  [key: string]: any;
}

/** Equipped farming tool identifier. */
export type FarmTool = 'hoe' | 'seeds' | 'water' | 'sickle';

/** Growth stage of a single farmland plot: 0 untilled/harvested, 1 plowed, 2 seeded, 3 watered/growing, 4 ripe. */
export type PlotStage = 0 | 1 | 2 | 3 | 4;

/** Field identifier for the 3 separate farming fields. */
export type FieldId = 1 | 2 | 3;

/** All harvestable produce, livestock, fishing, mining & crafted items sold in the Farm Market / Bandargah / Bazaar. */
export type ProduceItemId =
  | 'vegetables'
  | 'wheat'
  | 'corn'
  | 'sugarcane'
  | 'apple'
  | 'mango'
  | 'banana'
  | 'orange'
  | 'milk'
  | 'eggs'
  | 'fish'
  | 'ore'
  | 'flour'
  | 'mangoJuice'
  | 'butter'
  | 'fruitJam';

/** Player's harvested produce & livestock inventory counts. */
export type FarmInventory = Record<ProduceItemId, number>;

/** Crop type assigned to a farmland plot across distinct fields. */
export type FieldCropKind = 'vegetables' | 'wheat' | 'corn' | 'sugarcane';

/** Single interactive crop plot descriptor belonging to one of the 3 fields. */
export interface CropPlotData {
  id: number;
  fieldId: FieldId;
  x: number;
  z: number;
  cropKind: FieldCropKind;
  stage: PlotStage;
  growProgress: number;
  /** Tracks whether this plot was already cultivated once so re-watering regrows it smoothly. */
  wasHarvested?: boolean;
}

/** Per-field unlock status and dedicated crop/level progression. */
export interface FieldProgressState {
  id: FieldId;
  name: string;
  cropLabel: string;
  unlocked: boolean;
  unlockCost: number;
  level: number;
  harvestsInLevel: number;
  harvestsPerLevel: number;
}

/** Fruit tree species in the orchard. */
export type FruitTreeKind = 'apple' | 'mango' | 'banana' | 'orange';

/** Growth stage of an interactive fruit tree: 0 thirsty, 1 watered/growing, 2 fruiting/ready. */
export type FruitTreeStage = 0 | 1 | 2;

/** Interactive orchard fruit tree descriptor. */
export interface FruitTreeData {
  id: number;
  kind: FruitTreeKind;
  x: number;
  z: number;
  stage: FruitTreeStage;
  growProgress: number;
}

/** Separate animal home identifiers for feeding and collecting Milk & Eggs. */
export type AnimalHomeId = 'cowShed' | 'chickenCoop' | 'sheepPen';

/** Animal home stage: 0 hungry (needs feed), 1 fed/producing, 2 ready to collect. */
export type AnimalHomeStage = 0 | 1 | 2;

/** Interactive animal home state. */
export interface AnimalHomeState {
  id: AnimalHomeId;
  name: string;
  stage: AnimalHomeStage;
  progress: number;
}

/** Current vehicle mount mode. */
export type MountMode = 'foot' | 'tractor';

/** Progression state of each of the 2 Farm Guard Cats captured in the forest starting at Level 3. */
export type GuardCatState = 'wild' | 'following' | 'guarding';

/** Tuple of states for the 2 independent Farm Guard Cats (exclusive to Level 3+). */
export type GuardCatStates = [GuardCatState, GuardCatState];

/** Time-of-day label for the 5-minute real-time Day/Night cycle. */
export type DayPhaseLabel = 'Day' | 'Sunset' | 'Night' | 'Dawn';

/** Beginner tutorial progress checklist shown during Level 1. */
export interface BeginnerGuideProgress {
  plowed: boolean;
  sowed: boolean;
  watered: boolean;
  harvested: boolean;
  sold: boolean;
}

/** Per-level meaningful task progress counters required alongside XP to advance Levels 1..20. */
export interface LevelTaskStats {
  plowed: number;
  sowed: number;
  watered: number;
  harvested: number;
  sold: number;
  waterRefills: number;
  milkCollected: number;
  eggsCollected: number;
  sheepCared: number;
  fruitsPicked: number;
  slept: number;
  mountedVehicle: number;
  fishCaught: number;
  crafted: number;
  ratsScared: number;
  oreMined: number;
}

/** Brief cinematic unlock cutscene descriptor when reaching a new level or unlocking a landmark. */
export interface UnlockCutsceneState {
  level: number;
  title: string;
  subtitle: string;
  cameraPos: [number, number, number] | null;
  lookAt: [number, number, number] | null;
  celebratePos: [number, number, number] | null;
  triggerVictoryAfter?: boolean;
}

/** Nearby contextual interaction target for clear on-screen prompts. */
export type NearbyPrompt =
  | {kind: 'none'}
  | {kind: 'market'}
  | {kind: 'harborShop'}
  | {kind: 'bazaarShop'}
  | {kind: 'rescueVillager'}
  | {kind: 'catchCat'; catId: number; catName: string; levelReady: boolean}
  | {kind: 'releaseCat'; countFollowing: number}
  | {kind: 'scareRat'}
  | {kind: 'mountainMine'; unlocked: boolean}
  | {kind: 'unlockMystery'; cost: number; levelReady: boolean}
  | {kind: 'processingMill'; unlocked: boolean}
  | {kind: 'sleep'; unlocked: boolean}
  | {kind: 'fishing'}
  | {kind: 'lockedFeature'; label: string; requiredLevel: number}
  | {kind: 'unlockField'; fieldId: FieldId; fieldName: string; cost: number}
  | {
      kind: 'fruitTree';
      treeId: number;
      treeKind: FruitTreeKind;
      stage: FruitTreeStage;
      remSec?: number;
    }
  | {
      kind: 'animalHome';
      homeId: AnimalHomeId;
      name: string;
      stage: AnimalHomeStage;
      remSec?: number;
    };

/** Live HUD telemetry synced cleanly on discrete state changes. */
export interface FarmHudState {
  activeTool: FarmTool;
  waterLevel: number;
  maxWater: number;
  mountMode: MountMode;
  nearTractor: boolean;
  inRiver: boolean;
  nearWater: boolean;
  actionHint: string;
  toastText: string;
  toastTone: 'info' | 'good' | 'warn';
  harvestedCount: number;
  nearbyPrompt: NearbyPrompt;
  dayPhase: DayPhaseLabel;
  dayNumber: number;
  phaseTimeText: string;
  isRaining: boolean;
  isSleepingSunrise?: boolean;
  tutorialTargetReady?: boolean;
}

/** Multi-touch input state shared via mutable ref between App.tsx and Game.tsx. */
export interface TouchState {
  stickX: number;
  stickY: number;
  stickActive: boolean;
  held: Record<string, boolean>;
  taps: Record<string, number>;
  usingTouch: boolean;
}
