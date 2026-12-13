import type {
  AnimalHomeId,
  AnimalHomeStage,
  AnimalHomeState,
  BeginnerGuideProgress,
  CropPlotData,
  FarmInventory,
  FarmTool,
  FieldId,
  FieldProgressState,
  FruitTreeData,
  FruitTreeStage,
  GuardCatState,
  GuardCatStates,
  LevelTaskStats,
  MountMode,
  PlotStage,
  ProduceItemId,
} from '../types';

export const FARM_SAVE_KEY = 'desi_harvest_autosave_v1';
export const FARM_SAVE_HASH_PREFIX = 'dhsave=';
export const FARM_SAVE_WIN_PREFIX = '__DESI_HARVEST_SAVE_V1__:';
export const FARM_SAVE_VERSION = 1;
const IDB_NAME = 'desi_harvest_save_db';
const IDB_STORE = 'estate_saves';
const IDB_KEY = 'primary_estate_v1';

export interface SavedPlotEntry {
  id: number;
  stage: PlotStage;
  growProgress: number;
  wasHarvested?: boolean;
}

export interface SavedFruitTreeEntry {
  id: number;
  stage: FruitTreeStage;
  growProgress: number;
}

export interface SavedAnimalHomeEntry {
  stage: AnimalHomeStage;
  progress: number;
}

export interface SavedWorldSnapshot {
  farmerPos: [number, number, number];
  farmerRotY: number;
  tractorPos: [number, number, number];
  tractorRotY: number;
  mountMode: MountMode;
  cameraYaw: number;
  cameraPitch: number;
  waterLevel: number;
  harvestedCount: number;
  dayNumber: number;
  cycleElapsed: number;
  isRaining: boolean;
  weatherTimer: number;
  villagerRescued: boolean;
  plots: SavedPlotEntry[];
  fruitTrees: SavedFruitTreeEntry[];
  animalHomes: Record<AnimalHomeId, SavedAnimalHomeEntry>;
}

export interface FarmSaveData {
  version: number;
  savedAt: number;
  level: number;
  score: number;
  coins: number;
  farmerXp: number;
  activeTool: FarmTool;
  mysteryUnlocked: boolean;
  guardCatStates: GuardCatStates;
  /** Legacy single-cat field kept optional for seamless save migration. */
  guardCatState?: GuardCatState;
  celebratedMaster: boolean;
  inventory: FarmInventory;
  fields: Record<FieldId, FieldProgressState>;
  guide: BeginnerGuideProgress;
  levelTasks: LevelTaskStats;
  world: SavedWorldSnapshot;
}

const INVENTORY_KEYS: readonly ProduceItemId[] = [
  'vegetables',
  'wheat',
  'apple',
  'mango',
  'banana',
  'orange',
  'milk',
  'eggs',
  'fish',
  'ore',
  'flour',
  'mangoJuice',
  'butter',
  'fruitJam',
  'corn',
  'sugarcane',
];

const TASK_KEYS: readonly (keyof LevelTaskStats)[] = [
  'plowed',
  'sowed',
  'watered',
  'harvested',
  'sold',
  'waterRefills',
  'milkCollected',
  'eggsCollected',
  'sheepCared',
  'fruitsPicked',
  'slept',
  'mountedVehicle',
  'fishCaught',
  'crafted',
  'ratsScared',
  'oreMined',
];

export function createEmptyLevelTasks(): LevelTaskStats {
  return {
    plowed: 0,
    sowed: 0,
    watered: 0,
    harvested: 0,
    sold: 0,
    waterRefills: 0,
    milkCollected: 0,
    eggsCollected: 0,
    sheepCared: 0,
    fruitsPicked: 0,
    slept: 0,
    mountedVehicle: 0,
    fishCaught: 0,
    crafted: 0,
    ratsScared: 0,
    oreMined: 0,
  };
}

function clampCoord(
  v: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeVec3(
  raw: unknown,
  fallback: [number, number, number],
): [number, number, number] {
  if (!Array.isArray(raw) || raw.length < 3) return [...fallback];
  return [
    clampCoord(raw[0], -154, 154, fallback[0]),
    clampCoord(raw[1], -4, 24, fallback[1]),
    clampCoord(raw[2], -148, 106, fallback[2]),
  ];
}

function safeInt(v: unknown, fallback = 0, min = 0): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.floor(v));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function createDefaultFieldsMap(): Record<FieldId, FieldProgressState> {
  return {
    1: {
      id: 1,
      name: 'Field 1: Vegetable Patch',
      cropLabel: 'Vegetables',
      unlocked: true,
      unlockCost: 0,
      level: 1,
      harvestsInLevel: 0,
      harvestsPerLevel: 4,
    },
    2: {
      id: 2,
      name: 'Field 2: Golden Wheat (Gandum)',
      cropLabel: 'Wheat (Gandum)',
      unlocked: false,
      unlockCost: 350,
      level: 1,
      harvestsInLevel: 0,
      harvestsPerLevel: 5,
    },
    3: {
      id: 3,
      name: 'Field 3: Corn & Sugarcane',
      cropLabel: 'Corn (Makai) & Sugarcane',
      unlocked: false,
      unlockCost: 650,
      level: 1,
      harvestsInLevel: 0,
      harvestsPerLevel: 6,
    },
  };
}

function sanitizeFarmSave(parsed: Partial<FarmSaveData>): FarmSaveData | null {
  if (!parsed || parsed.version !== FARM_SAVE_VERSION || !parsed.world) {
    return null;
  }

  const w = parsed.world;
  const validTools: FarmTool[] = ['hoe', 'seeds', 'water', 'sickle'];
  const activeTool: FarmTool = validTools.includes(
    parsed.activeTool as FarmTool,
  )
    ? (parsed.activeTool as FarmTool)
    : 'hoe';
  const validMounts: MountMode[] = ['foot', 'tractor'];
  const mountMode: MountMode = validMounts.includes(w.mountMode)
    ? w.mountMode
    : 'foot';

  const baseTasks = createEmptyLevelTasks();
  if (parsed.levelTasks && typeof parsed.levelTasks === 'object') {
    for (const k of TASK_KEYS) {
      baseTasks[k] = safeInt(parsed.levelTasks[k], 0, 0);
    }
  }

  const defaultInv: FarmInventory = {
    vegetables: 0,
    wheat: 0,
    corn: 0,
    sugarcane: 0,
    apple: 0,
    mango: 0,
    banana: 0,
    orange: 0,
    milk: 0,
    eggs: 0,
    fish: 0,
    ore: 0,
    flour: 0,
    mangoJuice: 0,
    butter: 0,
    fruitJam: 0,
  };
  if (parsed.inventory && typeof parsed.inventory === 'object') {
    for (const k of INVENTORY_KEYS) {
      defaultInv[k] = safeInt(parsed.inventory[k], 0, 0);
    }
  }

  const defaultFields = createDefaultFieldsMap();
  if (parsed.fields && typeof parsed.fields === 'object') {
    for (const fid of [1, 2, 3] as const) {
      const f = parsed.fields[fid];
      if (f) {
        defaultFields[fid] = {
          ...defaultFields[fid],
          unlocked: fid === 1 ? true : Boolean(f.unlocked),
          level: safeInt(f.level, 1, 1),
          harvestsInLevel: safeInt(f.harvestsInLevel, 0, 0),
        };
      }
    }
  }

  const sanitizedWorld: SavedWorldSnapshot = {
    farmerPos: sanitizeVec3(w.farmerPos, [-10, 0.2, -6]),
    farmerRotY:
      typeof w.farmerRotY === 'number' && Number.isFinite(w.farmerRotY)
        ? w.farmerRotY
        : 0,
    tractorPos: sanitizeVec3(w.tractorPos, [4.5, 0.2, -6]),
    tractorRotY:
      typeof w.tractorRotY === 'number' && Number.isFinite(w.tractorRotY)
        ? w.tractorRotY
        : 0,
    mountMode,
    cameraYaw:
      typeof w.cameraYaw === 'number' && Number.isFinite(w.cameraYaw)
        ? w.cameraYaw
        : 0,
    cameraPitch: clampCoord(w.cameraPitch, 0.18, 1.05, 0.42),
    waterLevel: clampCoord(w.waterLevel, 0, 20, 12),
    harvestedCount: safeInt(w.harvestedCount, 0, 0),
    dayNumber: safeInt(w.dayNumber, 1, 1),
    cycleElapsed: clampCoord(w.cycleElapsed, 0, 1200, 43.2),
    isRaining: Boolean(w.isRaining),
    weatherTimer: clampCoord(w.weatherTimer, 5, 600, 340),
    villagerRescued: Boolean(w.villagerRescued),
    plots: Array.isArray(w.plots) ? w.plots : [],
    fruitTrees: Array.isArray(w.fruitTrees) ? w.fruitTrees : [],
    animalHomes:
      w.animalHomes && typeof w.animalHomes === 'object'
        ? w.animalHomes
        : {
            cowShed: {stage: 2, progress: 1},
            chickenCoop: {stage: 2, progress: 1},
            sheepPen: {stage: 0, progress: 0},
          },
  };

  return {
    version: FARM_SAVE_VERSION,
    savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    level: safeInt(parsed.level, 1, 1),
    score: safeInt(parsed.score, 0, 0),
    coins: safeInt(parsed.coins, 60, 0),
    farmerXp: safeInt(parsed.farmerXp, 0, 0),
    activeTool,
    mysteryUnlocked: Boolean(parsed.mysteryUnlocked),
    guardCatStates: (() => {
      const normalize = (v: unknown): GuardCatState =>
        v === 'following' || v === 'guarding' ? v : 'wild';
      if (
        Array.isArray(parsed.guardCatStates) &&
        parsed.guardCatStates.length >= 2
      ) {
        return [
          normalize(parsed.guardCatStates[0]),
          normalize(parsed.guardCatStates[1]),
        ] as GuardCatStates;
      }
      const legacy = normalize(parsed.guardCatState);
      return [legacy, 'wild'] as GuardCatStates;
    })(),
    celebratedMaster: Boolean(parsed.celebratedMaster),
    inventory: defaultInv,
    fields: defaultFields,
    guide: {
      plowed: Boolean(parsed.guide?.plowed),
      sowed: Boolean(parsed.guide?.sowed),
      watered: Boolean(parsed.guide?.watered),
      harvested: Boolean(parsed.guide?.harvested),
      sold: Boolean(parsed.guide?.sold),
    },
    levelTasks: baseTasks,
    world: sanitizedWorld,
  };
}

/** Lightweight compact payload for URL hash fallback persistence across iframe/preview reloads. */
interface CompactHashPayload {
  v: number;
  t: number;
  lv: number;
  sc: number;
  c: number;
  xp: number;
  tl: number;
  mu?: number;
  gc?: number;
  gcs?: number[];
  cm: number;
  inv: number[];
  fl: [number, number, number][];
  g: number;
  tk: number[];
  fp: [number, number, number, number];
  tp: [number, number, number, number];
  m: number;
  cy: [number, number];
  w: [number, number, number, number, number, number, number];
  pl: [number, number, number, number][];
  ft: [number, number, number][];
  ah: [number, number][];
}

const TOOL_ORDER: readonly FarmTool[] = ['hoe', 'seeds', 'water', 'sickle'];
const MOUNT_ORDER: readonly MountMode[] = ['foot', 'tractor'];
const CAT_STATE_ORDER: readonly GuardCatState[] = [
  'wild',
  'following',
  'guarding',
];

function encodeCompactHash(data: FarmSaveData): string {
  const gBits =
    (data.guide.plowed ? 1 : 0) |
    (data.guide.sowed ? 2 : 0) |
    (data.guide.watered ? 4 : 0) |
    (data.guide.harvested ? 8 : 0) |
    (data.guide.sold ? 16 : 0);

  const w = data.world;
  const payload: CompactHashPayload = {
    v: FARM_SAVE_VERSION,
    t: Math.floor(data.savedAt / 1000),
    lv: data.level,
    sc: data.score,
    c: data.coins,
    xp: data.farmerXp,
    tl: Math.max(0, TOOL_ORDER.indexOf(data.activeTool)),
    mu: data.mysteryUnlocked ? 1 : 0,
    gcs: [
      Math.max(0, CAT_STATE_ORDER.indexOf(data.guardCatStates[0])),
      Math.max(0, CAT_STATE_ORDER.indexOf(data.guardCatStates[1])),
    ],
    cm: data.celebratedMaster ? 1 : 0,
    inv: INVENTORY_KEYS.map((k) => data.inventory[k] ?? 0),
    fl: ([1, 2, 3] as const).map((fid) => [
      data.fields[fid]?.unlocked ? 1 : 0,
      data.fields[fid]?.level ?? 1,
      data.fields[fid]?.harvestsInLevel ?? 0,
    ]),
    g: gBits,
    tk: TASK_KEYS.map((k) => data.levelTasks[k] ?? 0),
    fp: [
      round1(w.farmerPos[0]),
      round1(w.farmerPos[1]),
      round1(w.farmerPos[2]),
      round2(w.farmerRotY),
    ],
    tp: [
      round1(w.tractorPos[0]),
      round1(w.tractorPos[1]),
      round1(w.tractorPos[2]),
      round2(w.tractorRotY),
    ],
    m: Math.max(0, MOUNT_ORDER.indexOf(w.mountMode)),
    cy: [round2(w.cameraYaw), round2(w.cameraPitch)],
    w: [
      Math.round(w.waterLevel),
      w.harvestedCount,
      w.dayNumber,
      Math.round(w.cycleElapsed),
      w.isRaining ? 1 : 0,
      Math.round(w.weatherTimer),
      w.villagerRescued ? 1 : 0,
    ],
    pl: w.plots.map((p) => [
      p.id,
      p.stage,
      Math.round(p.growProgress * 100),
      p.wasHarvested ? 1 : 0,
    ]),
    ft: w.fruitTrees.map((ft) => [
      ft.id,
      ft.stage,
      Math.round(ft.growProgress * 100),
    ]),
    ah: (['cowShed', 'chickenCoop', 'sheepPen'] as const).map((hid) => [
      w.animalHomes[hid]?.stage ?? 0,
      Math.round((w.animalHomes[hid]?.progress ?? 0) * 100),
    ]),
  };

  const json = JSON.stringify(payload);
  const b64 = window
    .btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  return b64;
}

function decodeCompactHash(encoded: string): FarmSaveData | null {
  try {
    let b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const json = decodeURIComponent(escape(window.atob(b64)));
    const p = JSON.parse(json) as Partial<CompactHashPayload>;
    if (!p || p.v !== FARM_SAVE_VERSION || !Array.isArray(p.fp)) return null;

    const inv = {} as FarmInventory;
    INVENTORY_KEYS.forEach((k, i) => {
      inv[k] = safeInt(p.inv?.[i], 0, 0);
    });

    const tasks = createEmptyLevelTasks();
    TASK_KEYS.forEach((k, i) => {
      tasks[k] = safeInt(p.tk?.[i], 0, 0);
    });

    const fields = createDefaultFieldsMap();
    ([1, 2, 3] as const).forEach((fid, idx) => {
      const f = p.fl?.[idx];
      if (Array.isArray(f)) {
        fields[fid] = {
          ...fields[fid],
          unlocked: fid === 1 ? true : Boolean(f[0]),
          level: safeInt(f[1], 1, 1),
          harvestsInLevel: safeInt(f[2], 0, 0),
        };
      }
    });

    const gBits = safeInt(p.g, 0, 0);
    const wArr = Array.isArray(p.w) ? p.w : [12, 0, 1, 43, 0, 340, 0];

    const rawSave: Partial<FarmSaveData> = {
      version: FARM_SAVE_VERSION,
      savedAt: safeInt(p.t, Math.floor(Date.now() / 1000), 1) * 1000,
      level: safeInt(p.lv, 1, 1),
      score: safeInt(p.sc, 0, 0),
      coins: safeInt(p.c, 60, 0),
      farmerXp: safeInt(p.xp, 0, 0),
      activeTool: TOOL_ORDER[safeInt(p.tl, 0, 0)] ?? 'hoe',
      mysteryUnlocked: Boolean(p.mu),
      guardCatStates: Array.isArray(p.gcs)
        ? ([
            CAT_STATE_ORDER[safeInt(p.gcs[0], 0, 0)] ?? 'wild',
            CAT_STATE_ORDER[safeInt(p.gcs[1], 0, 0)] ?? 'wild',
          ] as GuardCatStates)
        : ([
            CAT_STATE_ORDER[safeInt(p.gc, 0, 0)] ?? 'wild',
            'wild',
          ] as GuardCatStates),
      celebratedMaster: Boolean(p.cm),
      inventory: inv,
      fields,
      guide: {
        plowed: Boolean(gBits & 1),
        sowed: Boolean(gBits & 2),
        watered: Boolean(gBits & 4),
        harvested: Boolean(gBits & 8),
        sold: Boolean(gBits & 16),
      },
      levelTasks: tasks,
      world: {
        farmerPos: [p.fp[0], p.fp[1], p.fp[2]],
        farmerRotY: p.fp[3] ?? 0,
        tractorPos: Array.isArray(p.tp)
          ? [p.tp[0], p.tp[1], p.tp[2]]
          : [4.5, 0.2, -6],
        tractorRotY: Array.isArray(p.tp) ? (p.tp[3] ?? 0) : 0,
        mountMode: MOUNT_ORDER[safeInt(p.m, 0, 0)] ?? 'foot',
        cameraYaw: Array.isArray(p.cy) ? (p.cy[0] ?? 0) : 0,
        cameraPitch: Array.isArray(p.cy) ? (p.cy[1] ?? 0.42) : 0.42,
        waterLevel: wArr[0] ?? 12,
        harvestedCount: wArr[1] ?? 0,
        dayNumber: wArr[2] ?? 1,
        cycleElapsed: wArr[3] ?? 43,
        isRaining: Boolean(wArr[4]),
        weatherTimer: wArr[5] ?? 340,
        villagerRescued: Boolean(wArr[6]),
        plots: Array.isArray(p.pl)
          ? p.pl.map((e) => ({
              id: e[0],
              stage: e[1] as PlotStage,
              growProgress: (e[2] ?? 0) / 100,
              wasHarvested: Boolean(e[3]),
            }))
          : [],
        fruitTrees: Array.isArray(p.ft)
          ? p.ft.map((e) => ({
              id: e[0],
              stage: e[1] as FruitTreeStage,
              growProgress: (e[2] ?? 0) / 100,
            }))
          : [],
        animalHomes: {
          cowShed: {
            stage: (p.ah?.[0]?.[0] ?? 2) as AnimalHomeStage,
            progress: (p.ah?.[0]?.[1] ?? 100) / 100,
          },
          chickenCoop: {
            stage: (p.ah?.[1]?.[0] ?? 2) as AnimalHomeStage,
            progress: (p.ah?.[1]?.[1] ?? 100) / 100,
          },
          sheepPen: {
            stage: (p.ah?.[2]?.[0] ?? 0) as AnimalHomeStage,
            progress: (p.ah?.[2]?.[1] ?? 0) / 100,
          },
        },
      },
    };
    return sanitizeFarmSave(rawSave);
  } catch {
    return null;
  }
}

function parseJsonSave(raw: string | null | undefined): FarmSaveData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<FarmSaveData>;
    return sanitizeFarmSave(parsed);
  } catch {
    return null;
  }
}

function loadFromLocalStorage(): FarmSaveData | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    return parseJsonSave(window.localStorage.getItem(FARM_SAVE_KEY));
  } catch {
    return null;
  }
}

function loadFromSessionStorage(): FarmSaveData | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    return parseJsonSave(window.sessionStorage.getItem(FARM_SAVE_KEY));
  } catch {
    return null;
  }
}

function loadFromWindowName(): FarmSaveData | null {
  if (typeof window === 'undefined') return null;
  try {
    const wn = window.name;
    if (typeof wn === 'string' && wn.startsWith(FARM_SAVE_WIN_PREFIX)) {
      return parseJsonSave(wn.slice(FARM_SAVE_WIN_PREFIX.length));
    }
    return null;
  } catch {
    return null;
  }
}

function loadFromUrlHash(): FarmSaveData | null {
  if (typeof window === 'undefined') return null;
  try {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return null;
    const parts = hash.split('&');
    for (const part of parts) {
      if (part.startsWith(FARM_SAVE_HASH_PREFIX)) {
        const token = part.slice(FARM_SAVE_HASH_PREFIX.length);
        if (token) return decodeCompactHash(token);
      }
    }
    return null;
  } catch {
    return null;
  }
}

function writeUrlHash(data: FarmSaveData): void {
  if (typeof window === 'undefined') return;
  try {
    const encoded = encodeCompactHash(data);
    const existingParts = window.location.hash
      .replace(/^#/, '')
      .split('&')
      .filter((p) => p.length > 0 && !p.startsWith(FARM_SAVE_HASH_PREFIX));
    existingParts.push(`${FARM_SAVE_HASH_PREFIX}${encoded}`);
    const nextHash = `#${existingParts.join('&')}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}${nextHash}`,
      );
    }
  } catch {
    // Ignore history API restrictions in sandboxed environments
  }
}

function clearUrlHash(): void {
  if (typeof window === 'undefined') return;
  try {
    const existingParts = window.location.hash
      .replace(/^#/, '')
      .split('&')
      .filter((p) => p.length > 0 && !p.startsWith(FARM_SAVE_HASH_PREFIX));
    const nextHash =
      existingParts.length > 0 ? `#${existingParts.join('&')}` : '';
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}${nextHash}`,
    );
  } catch {
    // Ignore history API restrictions
  }
}

/** IndexedDB resilient persistence helper (survives strict storage/iframe refreshes). */
function openSaveDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeIndexedDbSave(json: string): void {
  void openSaveDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(json, IDB_KEY);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      try {
        db.close();
      } catch {
        // Ignore close errors
      }
    }
  });
}

function clearIndexedDbSave(): void {
  void openSaveDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
    } catch {
      try {
        db.close();
      } catch {
        // Ignore close errors
      }
    }
  });
}

function readIndexedDbSave(): Promise<FarmSaveData | null> {
  return openSaveDb().then((db) => {
    if (!db) return null;
    return new Promise<FarmSaveData | null>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
        req.onsuccess = () => {
          const val = req.result;
          db.close();
          resolve(typeof val === 'string' ? parseJsonSave(val) : null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      } catch {
        try {
          db.close();
        } catch {
          // Ignore close errors
        }
        resolve(null);
      }
    });
  });
}

/** In-memory mirror of the latest saved estate so in-session Continue always sees it instantly. */
let inMemorySaveMirror: FarmSaveData | null = null;

function pickFreshestSave(
  candidates: readonly (FarmSaveData | null)[],
): FarmSaveData | null {
  let best: FarmSaveData | null = null;
  for (const c of candidates) {
    if (!c) continue;
    if (!best || c.savedAt > best.savedAt) {
      best = c;
    }
  }
  return best;
}

/**
 * Reads and sanitizes the persisted save across localStorage, sessionStorage, window.name,
 * URL hash, and in-memory mirror, selecting the freshest valid snapshot so reloads ALWAYS resume reliably.
 */
export function loadFarmSave(): FarmSaveData | null {
  try {
    const best = pickFreshestSave([
      inMemorySaveMirror,
      loadFromLocalStorage(),
      loadFromSessionStorage(),
      loadFromWindowName(),
      loadFromUrlHash(),
    ]);
    if (best) inMemorySaveMirror = best;
    return best;
  } catch {
    return inMemorySaveMirror;
  }
}

/**
 * Asynchronous boot loader that also checks IndexedDB (in case localStorage/URL hash were isolated),
 * re-hydrating sync storage layers when IndexedDB holds a fresher saved estate.
 */
export async function loadFarmSaveAsync(): Promise<FarmSaveData | null> {
  const syncBest = loadFarmSave();
  try {
    const idbSave = await readIndexedDbSave();
    const best = pickFreshestSave([syncBest, idbSave]);
    if (best && (!syncBest || best.savedAt > syncBest.savedAt)) {
      // Mirror restored IndexedDB save back to fast sync layers
      writeFarmSave(best, true);
    }
    return best;
  } catch {
    return syncBest;
  }
}

/** Persists the complete estate snapshot across localStorage, sessionStorage, window.name, IndexedDB & URL hash. */
export function writeFarmSave(
  data: FarmSaveData,
  syncHash = true,
): boolean {
  const sanitized = sanitizeFarmSave(data) ?? data;
  inMemorySaveMirror = sanitized;
  const json = JSON.stringify(sanitized);
  let savedOk = false;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(FARM_SAVE_KEY, json);
      savedOk = true;
    } catch {
      // Continue to fallback layers
    }
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(FARM_SAVE_KEY, json);
      savedOk = true;
    } catch {
      // Continue to fallback layers
    }
  }
  if (typeof window !== 'undefined') {
    try {
      if (
        !window.name ||
        window.name.startsWith(FARM_SAVE_WIN_PREFIX)
      ) {
        window.name = `${FARM_SAVE_WIN_PREFIX}${json}`;
        savedOk = true;
      }
    } catch {
      // Ignore window.name restrictions
    }
  }
  writeIndexedDbSave(json);
  if (syncHash) {
    writeUrlHash(sanitized);
    savedOk = true;
  }
  return savedOk;
}

/** Clears ALL estate save layers ONLY when the player explicitly chooses & confirms New Game. */
export function clearFarmSave(): void {
  inMemorySaveMirror = null;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(FARM_SAVE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem(FARM_SAVE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }
  if (typeof window !== 'undefined') {
    try {
      if (window.name && window.name.startsWith(FARM_SAVE_WIN_PREFIX)) {
        window.name = '';
      }
    } catch {
      // Ignore window.name restrictions
    }
  }
  clearIndexedDbSave();
  clearUrlHash();
}

/** Merges saved plot progress onto the default initial crop plot layout. */
export function hydrateCropPlots(
  defaults: CropPlotData[],
  saved: SavedPlotEntry[] | undefined,
): CropPlotData[] {
  if (!Array.isArray(saved) || saved.length === 0) return defaults;
  const byId = new Map<number, SavedPlotEntry>();
  for (const s of saved) {
    if (s && typeof s.id === 'number') byId.set(s.id, s);
  }
  return defaults.map((p) => {
    const found = byId.get(p.id);
    if (!found) return p;
    const rawStage =
      typeof found.stage === 'number' && Number.isFinite(found.stage)
        ? Math.floor(found.stage)
        : p.stage;
    const stage = Math.max(0, Math.min(4, rawStage)) as PlotStage;
    return {
      ...p,
      stage,
      growProgress: clampCoord(found.growProgress, 0, 1, p.growProgress),
      wasHarvested: Boolean(found.wasHarvested),
    };
  });
}

/** Merges saved fruit tree progress onto the default initial fruit orchard layout. */
export function hydrateFruitTrees(
  defaults: FruitTreeData[],
  saved: SavedFruitTreeEntry[] | undefined,
): FruitTreeData[] {
  if (!Array.isArray(saved) || saved.length === 0) return defaults;
  const byId = new Map<number, SavedFruitTreeEntry>();
  for (const s of saved) {
    if (s && typeof s.id === 'number') byId.set(s.id, s);
  }
  return defaults.map((t) => {
    const found = byId.get(t.id);
    if (!found) return t;
    const rawStage =
      typeof found.stage === 'number' && Number.isFinite(found.stage)
        ? Math.floor(found.stage)
        : t.stage;
    const stage = Math.max(0, Math.min(2, rawStage)) as FruitTreeStage;
    return {
      ...t,
      stage,
      growProgress: clampCoord(found.growProgress, 0, 1, t.growProgress),
    };
  });
}

/** Merges saved animal home production state onto default initial homes. */
export function hydrateAnimalHomes(
  defaults: Record<AnimalHomeId, AnimalHomeState>,
  saved: Record<AnimalHomeId, SavedAnimalHomeEntry> | undefined,
): Record<AnimalHomeId, AnimalHomeState> {
  if (!saved || typeof saved !== 'object') return defaults;
  const result: Record<AnimalHomeId, AnimalHomeState> = {
    cowShed: {...defaults.cowShed},
    chickenCoop: {...defaults.chickenCoop},
    sheepPen: {...defaults.sheepPen},
  };
  for (const id of ['cowShed', 'chickenCoop', 'sheepPen'] as const) {
    const entry = saved[id];
    if (entry && typeof entry === 'object') {
      const rawStage =
        typeof entry.stage === 'number' && Number.isFinite(entry.stage)
          ? Math.floor(entry.stage)
          : result[id].stage;
      result[id] = {
        ...result[id],
        stage: Math.max(0, Math.min(2, rawStage)) as AnimalHomeStage,
        progress: clampCoord(entry.progress, 0, 1, result[id].progress),
      };
    }
  }
  return result;
}
