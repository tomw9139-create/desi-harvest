// tslint:disable
/* eslint-disable */
import {
  Gamepad,
  Home,
  Info,
  Play,
  RotateCw,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
// TEMPORARY TRAILER DRONE CAM overlay (remove along with components/DroneCam.tsx after recording)
import {DroneCamOverlay} from './components/DroneCam';
import {createInitialFieldProgress} from './components/FarmEntities';
import type {Level1TutorialStep} from './components/Level1TutorialGuide';
import {
  type IntroMode,
  type OpeningCutsceneCaption,
  OpeningCutsceneOverlay,
} from './components/OpeningCutscene';
import {
  CircularValleyMinimap,
  ExpandedValleyMapModal,
  type PlayerMapPose,
} from './components/ValleyMinimap';
import {
  FloatingStick,
  TapButton,
  createTouchState,
  useTouchMode,
  useTouchReset,
} from './components/TouchControls';
import {
  CRAFTING_RECIPES,
  LEVEL_CUTSCENE_PRESETS,
  LEVEL_MILESTONES,
  LEVEL_UNLOCKS,
  MARKET_CATALOG,
  MARKET_VALUE_MAP,
  MILESTONE_MASTER_LEVEL,
  MYSTERY_UNLOCK_COST,
  THEME,
  getConfig,
  getLevelObjectiveInfo,
  getXpForNextLevel,
  type CraftingRecipe,
} from './constants';
import {MYSTERY_SITE_CENTER} from './components/MysterySanctuary';
import {Game, type SceneCommandBridge} from './Game';
import {createInitialInputSnapshot, type InputSnapshot} from './input';
import type {
  BeginnerGuideProgress,
  FarmHudState,
  FarmInventory,
  FarmTool,
  FieldId,
  FieldProgressState,
  GuardCatStates,
  LevelTaskStats,
  ProduceItemId,
  UnlockCutsceneState,
} from './types';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  type FarmSaveData,
  type SavedWorldSnapshot,
  clearFarmSave,
  createEmptyLevelTasks,
  loadFarmSave,
  loadFarmSaveAsync,
  writeFarmSave,
} from './utils/farmSave';
import {
  type GameState,
  MenuOverlay,
  gameAudio,
  useIsMobile,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
} from './utils/usePlayground';

const TOOL_LIST: readonly {
  id: FarmTool;
  keyNum: string;
  label: string;
  actionTag: string;
}[] = [
  {id: 'hoe', keyNum: '1', label: 'Hoe', actionTag: 'Plow'},
  {id: 'seeds', keyNum: '2', label: 'Seeds', actionTag: 'Sow'},
  {id: 'water', keyNum: '3', label: 'Water', actionTag: 'Water'},
  {id: 'sickle', keyNum: '4', label: 'Sickle', actionTag: 'Cut'},
];

function createEmptySelection(): Record<ProduceItemId, boolean> {
  return {
    vegetables: false,
    wheat: false,
    corn: false,
    sugarcane: false,
    apple: false,
    mango: false,
    banana: false,
    orange: false,
    milk: false,
    eggs: false,
    fish: false,
    ore: false,
    flour: false,
    mangoJuice: false,
    butter: false,
    fruitJam: false,
  };
}

function createEmptyInventory(): FarmInventory {
  return {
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
}

function createInitialGuide(): BeginnerGuideProgress {
  return {
    plowed: false,
    sowed: false,
    watered: false,
    harvested: false,
    sold: false,
  };
}

/** Lightweight isolation boundary so an error in an optional UI/audio widget never hides the HUD or controls. */
class SafeWidgetBoundary extends Component<
  {readonly children: React.ReactNode; readonly fallback?: React.ReactNode},
  {readonly hasError: boolean}
> {
  state = {hasError: false};

  static getDerivedStateFromError(): {hasError: boolean} {
    return {hasError: true};
  }

  componentDidCatch(error: Error): void {
    console.warn('[DesiHarvest UI] Isolated widget error recovered:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.fallback ?? null;
    }
    return this.props.children;
  }
}

/** Stylized SVG Farming Valley Artwork Banner for the Aon Games Loading Screen. */
function FarmingBannerArt() {
  return (
    <svg
      viewBox="0 0 640 220"
      className="w-full h-36 sm:h-44 [@media(max-height:450px)]:h-24 rounded-xl border border-amber-400/40 shadow-inner"
      role="img"
      aria-label="Desi Harvest sunlit farming valley illustration">
      <defs>
        <linearGradient id="dhSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="65%" stopColor="#bae6fd" />
          <stop offset="100%" stopColor="#fef3c7" />
        </linearGradient>
        <linearGradient id="dhSun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id="dhRiver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <rect width="640" height="220" fill="url(#dhSky)" />
      <circle cx="515" cy="54" r="30" fill="url(#dhSun)" />
      <circle cx="515" cy="54" r="42" fill="#fde047" opacity="0.25" />
      <polygon points="0,145 85,58 175,145" fill="#64748b" />
      <polygon points="115,145 215,44 315,145" fill="#475569" />
      <polygon points="240,145 355,62 475,145" fill="#64748b" />
      <polygon points="405,145 520,52 640,145" fill="#52606d" />
      <polygon points="215,44 196,64 234,64" fill="#f8fafc" opacity="0.85" />
      <polygon points="520,52 503,69 537,69" fill="#f8fafc" opacity="0.8" />
      <path d="M0,145 Q170,115 360,142 T640,136 L640,220 L0,220 Z" fill="#4d8a35" />
      <polygon points="20,220 265,220 230,152 65,152" fill="#eab308" />
      <line x1="88" y1="152" x2="62" y2="220" stroke="#ca8a04" strokeWidth="3" />
      <line x1="138" y1="152" x2="128" y2="220" stroke="#ca8a04" strokeWidth="3" />
      <line x1="188" y1="152" x2="196" y2="220" stroke="#ca8a04" strokeWidth="3" />
      <path d="M435,140 Q470,175 410,220 L520,220 Q560,178 498,140 Z" fill="url(#dhRiver)" />
      <rect x="78" y="106" width="76" height="40" fill="#f5e6cc" stroke="#9a4a2a" strokeWidth="2" />
      <polygon points="68,108 116,74 164,108" fill="#b84a2a" />
      <rect x="108" y="122" width="16" height="24" fill="#5c361e" />
      <rect x="88" y="118" width="12" height="12" fill="#fde68a" />
      <rect x="132" y="118" width="12" height="12" fill="#fde68a" />
      <g transform="translate(290, 144)">
        <rect x="12" y="10" width="42" height="20" rx="3" fill="#d12f2f" />
        <rect x="0" y="2" width="24" height="26" rx="2" fill="#d12f2f" />
        <rect x="-2" y="-12" width="28" height="4" fill="#f5b82e" />
        <rect x="2" y="-10" width="3" height="14" fill="#1e293b" />
        <rect x="44" y="-2" width="4" height="14" fill="#27272a" />
        <circle cx="10" cy="34" r="14" fill="#1c1917" stroke="#f5b82e" strokeWidth="4" />
        <circle cx="48" cy="39" r="9" fill="#1c1917" stroke="#f5b82e" strokeWidth="3" />
      </g>
    </svg>
  );
}

export default function App() {
  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const isMobile = useIsMobile();
  const sharedInputRef = useRef<InputSnapshot>(createInitialInputSnapshot());
  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);
  const commandBridgeRef = useRef<SceneCommandBridge | null>(null);

  const isAutoplayUrl =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('autoplay');

  // --- AON GAMES LOADING SCREEN ---
  const [loadProgress, setLoadProgress] = useState(isAutoplayUrl ? 100 : 0);
  const [isLoaded, setIsLoaded] = useState(isAutoplayUrl);

  useEffect(() => {
    if (isLoaded) return;
    const start = performance.now();
    const durationMs = 1150;
    let rafId = 0;
    const tick = (now: number) => {
      const pct = Math.min(100, Math.round(((now - start) / durationMs) * 100));
      setLoadProgress(pct);
      if (pct >= 100) {
        setIsLoaded(true);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    // Wall-clock failsafe in case rAF is throttled during tab load
    const failsafe = window.setTimeout(() => {
      setLoadProgress(100);
      setIsLoaded(true);
    }, durationMs + 500);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(failsafe);
    };
  }, [isLoaded]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!document.getElementById('desi-harvest-fonts')) {
      const link = document.createElement('link');
      link.id = 'desi-harvest-fonts';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Baloo+2:wght@700;800&family=Fredoka:wght@500;600;700&display=swap';
      document.head.appendChild(link);
    }
    if (!document.getElementById('desi-harvest-fullbleed-css')) {
      const style = document.createElement('style');
      style.id = 'desi-harvest-fullbleed-css';
      style.textContent = `
        html, body, #root {
          width: 100% !important;
          height: 100% !important;
          min-height: 100dvh !important;
          position: fixed !important;
          inset: 0 !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
          overscroll-behavior: none !important;
          background: #b9e2ff !important;
        }
        #root > div {
          width: 100% !important;
          height: 100% !important;
          position: fixed !important;
          inset: 0 !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
        }
        .canvas-wrapper, .canvas-wrapper > div, .canvas-wrapper canvas {
          width: 100% !important;
          height: 100% !important;
          display: block !important;
          margin: 0 !important;
          padding: 0 !important;
        }
      `;
      document.head.appendChild(style);
    }
  }, []);

  // Read persisted estate save across all fast sync layers on mount for exact resume
  const savedBootRef = useRef<ReturnType<typeof loadFarmSave> | undefined>(
    undefined,
  );
  if (savedBootRef.current === undefined) {
    savedBootRef.current = loadFarmSave();
  }
  const initialSave = savedBootRef.current;
  const [saveHydrated, setSaveHydrated] = useState(false);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady: isLoaded && saveHydrated,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.max(1, initialSave?.level ?? initialLevel);
  const startScore = initialSave?.score ?? initialScore;

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);
  const celebratedMasterRef = useRef(
    Boolean(initialSave?.celebratedMaster) ||
      startLevel >= MILESTONE_MASTER_LEVEL,
  );

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const [gameKey, setGameKey] = useState(0);
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [confirmNewGame, setConfirmNewGame] = useState(false);
  const [saveConfirmText, setSaveConfirmText] = useState('');
  const [autoSaveBadge, setAutoSaveBadge] = useState(false);
  const autoSaveBadgeTimerRef = useRef<number | null>(null);
  const lastAutoSaveFlashRef = useRef(0);
  const [isExpandedMapOpen, setIsExpandedMapOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [howToPlaySource, setHowToPlaySource] = useState<'start' | 'pause'>('start');
  const [isMarketOpen, setIsMarketOpen] = useState(false);
  const [isMillOpen, setIsMillOpen] = useState(false);
  const [millBanner, setMillBanner] = useState('');
  const [marketLocation, setMarketLocation] = useState<
    'farm' | 'harbor' | 'bazaar'
  >('farm');
  const [marketBanner, setMarketBanner] = useState('');
  const [selectedMarketItems, setSelectedMarketItems] = useState<
    Record<ProduceItemId, boolean>
  >(createEmptySelection);
  const [levelUpBanner, setLevelUpBanner] = useState('');
  const [activeCutscene, setActiveCutscene] =
    useState<UnlockCutsceneState | null>(null);
  const cutsceneTimerRef = useRef<number | null>(null);
  // Clear Level-Start Briefing Card shown cleanly at the start of each level (and tappable from top HUD pill)
  const [levelBriefingOpen, setLevelBriefingOpen] = useState(false);
  const lastBriefedLevelRef = useRef<number | null>(null);
  const briefingAutoHideRef = useRef<number | null>(null);

  // Dual-mode Opening Camera: 'full' (25s Desi Harvest title tour on first start / New Game) vs 'continueGlide' (smooth drop-in on Continue)
  const [introMode, setIntroMode] = useState<IntroMode>('off');
  const [openingCaption, setOpeningCaption] = useState<OpeningCutsceneCaption>({
    title: 'Royal Garden & Giant Ferris Wheel',
    subtitle: 'Sweeping across the 5x Desi Harvest valley...',
    progress: 0,
    mode: 'full',
  });

  // Live player pose ref for circular minimap & expanded valley map (zero per-frame React re-renders)
  const playerPoseRef = useRef<PlayerMapPose>({
    x: initialSave?.world?.farmerPos[0] ?? -10,
    z: initialSave?.world?.farmerPos[2] ?? -6,
    rotY: initialSave?.world?.farmerRotY ?? 0,
    cameraYaw: initialSave?.world?.cameraYaw ?? 0,
  });

  // Saved world snapshot hydrated into <Game /> on resume & refreshed continuously by Game.tsx
  const [initialWorldSnapshot, setInitialWorldSnapshot] =
    useState<SavedWorldSnapshot | null>(() => initialSave?.world ?? null);
  const worldSnapshotRef = useRef<SavedWorldSnapshot | null>(
    initialSave?.world ?? null,
  );
  const [hasSavedEstate, setHasSavedEstate] = useState<boolean>(
    () => Boolean(initialSave) || startLevel > 1,
  );

  // Farm Coins virtual balance (starts at 500), XP (Levels 1..20+), Inventory, Fields & Horse
  const [coins, setCoins] = useState<number>(
    () => initialSave?.coins ?? getConfig('startingCoins'),
  );
  const coinsRef = useRef(coins);
  coinsRef.current = coins;

  const [farmerXp, setFarmerXp] = useState<number>(
    () => initialSave?.farmerXp ?? 0,
  );
  const farmerXpRef = useRef(farmerXp);
  farmerXpRef.current = farmerXp;

  const [inventory, setInventory] = useState<FarmInventory>(
    () => initialSave?.inventory ?? createEmptyInventory(),
  );
  const inventoryRef = useRef(inventory);
  inventoryRef.current = inventory;

  const [fields, setFields] = useState<Record<FieldId, FieldProgressState>>(
    () => initialSave?.fields ?? createInitialFieldProgress(),
  );
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;

  const [mysteryUnlocked, setMysteryUnlocked] = useState<boolean>(
    () => Boolean(initialSave?.mysteryUnlocked),
  );
  const mysteryUnlockedRef = useRef(mysteryUnlocked);
  mysteryUnlockedRef.current = mysteryUnlocked;

  const [guardCatStates, setGuardCatStates] = useState<GuardCatStates>(
    () => initialSave?.guardCatStates ?? ['wild', 'wild'],
  );
  const guardCatStatesRef = useRef<GuardCatStates>(guardCatStates);
  guardCatStatesRef.current = guardCatStates;

  const [lv1TutorialStep, setLv1TutorialStep] =
    useState<Level1TutorialStep | null>(null);

  const [villagerRescuedState, setVillagerRescuedState] = useState<boolean>(
    () => Boolean(initialSave?.world?.villagerRescued),
  );
  const villagerRescuedStateRef = useRef(villagerRescuedState);
  villagerRescuedStateRef.current = villagerRescuedState;

  const [guide, setGuide] = useState<BeginnerGuideProgress>(
    () => initialSave?.guide ?? createInitialGuide(),
  );
  const guideRef = useRef(guide);
  guideRef.current = guide;

  const [levelTasks, setLevelTasks] = useState<LevelTaskStats>(
    () => initialSave?.levelTasks ?? createEmptyLevelTasks(),
  );
  const levelTasksRef = useRef(levelTasks);
  levelTasksRef.current = levelTasks;

  const handleGuideStep = useCallback(
    (step: keyof BeginnerGuideProgress) => {
      setGuide((prev) => (prev[step] ? prev : {...prev, [step]: true}));
    },
    [],
  );

  // Separate Audio Settings: Background Music / Song vs. Realistic Game & Environment SFX
  const [sfxMuted, setSfxMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [assistOn, setAssistOn] = useState(false);
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  // TEMPORARY TRAILER DRONE CAM state (easy to remove after trailer recording)
  const [droneCamActive, setDroneCamActive] = useState(false);
  const [droneAutoTour, setDroneAutoTour] = useState(true);
  const droneWaypointJumpRef = useRef(0);

  // Equipped Tool, Level 2+ Multi-Plot Batch Farming Mode & Live HUD Telemetry
  const [activeTool, setActiveTool] = useState<FarmTool>(
    () => initialSave?.activeTool ?? 'hoe',
  );
  const activeToolRef = useRef<FarmTool>(activeTool);
  const [batchFarmMode, setBatchFarmMode] = useState<boolean>(true);
  const batchFarmModeRef = useRef<boolean>(batchFarmMode);
  batchFarmModeRef.current = batchFarmMode;
  const handleToggleBatchMode = useCallback(() => {
    setBatchFarmMode((prev) => {
      const next = !prev;
      batchFarmModeRef.current = next;
      return next;
    });
    gameAudio.playConfirmSelect();
  }, []);
  const [hud, setHud] = useState<FarmHudState>(() => ({
    activeTool: initialSave?.activeTool ?? 'hoe',
    waterLevel: initialSave?.world?.waterLevel ?? getConfig('bucketCapacity'),
    maxWater: getConfig('bucketCapacity'),
    mountMode: initialSave?.world?.mountMode ?? 'foot',
    nearTractor: false,
    inRiver: false,
    nearWater: false,
    actionHint: 'PLOW',
    toastText: '',
    toastTone: 'info',
    harvestedCount: initialSave?.world?.harvestedCount ?? 0,
    nearbyPrompt: {kind: 'none'},
    dayPhase: 'Day',
    dayNumber: initialSave?.world?.dayNumber ?? 1,
    phaseTimeText: '4:36',
    isRaining: Boolean(initialSave?.world?.isRaining),
  }));

  useTouchReset(
    touchRef,
    gameState.status,
    showTouchControls,
    isGameMenuOpen ||
      isMarketOpen ||
      isMillOpen ||
      isExpandedMapOpen ||
      introMode !== 'off',
  );

  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume'));
  }, []);

  // Hydrate resilient IndexedDB backup on boot before Continue / AutoStart so reloads NEVER reset progress
  useEffect(() => {
    let active = true;
    const failsafe = window.setTimeout(() => {
      if (active) setSaveHydrated(true);
    }, 350);

    void loadFarmSaveAsync()
      .then((asyncSave) => {
        if (!active) return;
        const currentSync = savedBootRef.current;
        if (
          asyncSave &&
          gameStateRef.current.status === 'START' &&
          (!currentSync || asyncSave.savedAt > currentSync.savedAt)
        ) {
          savedBootRef.current = asyncSave;
          levelStartScoreRef.current = asyncSave.score;
          prevLevelRef.current = asyncSave.level;
          celebratedMasterRef.current =
            Boolean(asyncSave.celebratedMaster) ||
            asyncSave.level >= MILESTONE_MASTER_LEVEL;
          setGameState((prev) =>
            prev.status === 'START'
              ? {...prev, level: asyncSave.level, score: asyncSave.score}
              : prev,
          );
          coinsRef.current = asyncSave.coins;
          setCoins(asyncSave.coins);
          farmerXpRef.current = asyncSave.farmerXp;
          setFarmerXp(asyncSave.farmerXp);
          activeToolRef.current = asyncSave.activeTool;
          setActiveTool(asyncSave.activeTool);
          inventoryRef.current = asyncSave.inventory;
          setInventory(asyncSave.inventory);
          fieldsRef.current = asyncSave.fields;
          setFields(asyncSave.fields);
          mysteryUnlockedRef.current = asyncSave.mysteryUnlocked;
          setMysteryUnlocked(asyncSave.mysteryUnlocked);
          guardCatStatesRef.current = asyncSave.guardCatStates;
          setGuardCatStates(asyncSave.guardCatStates);
          villagerRescuedStateRef.current = Boolean(
            asyncSave.world?.villagerRescued,
          );
          setVillagerRescuedState(Boolean(asyncSave.world?.villagerRescued));
          guideRef.current = asyncSave.guide;
          setGuide(asyncSave.guide);
          levelTasksRef.current = asyncSave.levelTasks;
          setLevelTasks(asyncSave.levelTasks);
          worldSnapshotRef.current = asyncSave.world;
          setInitialWorldSnapshot(asyncSave.world);
          playerPoseRef.current = {
            x: asyncSave.world.farmerPos[0],
            z: asyncSave.world.farmerPos[2],
            rotY: asyncSave.world.farmerRotY,
            cameraYaw: asyncSave.world.cameraYaw,
          };
          setHasSavedEstate(true);
        }
      })
      .finally(() => {
        window.clearTimeout(failsafe);
        if (active) setSaveHydrated(true);
      });

    return () => {
      active = false;
      window.clearTimeout(failsafe);
    };
  }, []);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  useEffect(() => {
    if (gameState.status === 'GAME_OVER') gameAudio.playDefeatMotif();
    else if (gameState.status === 'VICTORY') gameAudio.playVictoryFanfare();
    else if (gameState.status === 'LEVEL_COMPLETE') gameAudio.playLevelUpStinger();
  }, [gameState.status]);

  // Auto-hide transient Level Up celebration pill
  useEffect(() => {
    if (!levelUpBanner) return;
    const t = window.setTimeout(() => setLevelUpBanner(''), 3200);
    return () => window.clearTimeout(t);
  }, [levelUpBanner]);

  // Wall-clock failsafe for opening intro / continue glide so HUD, minimap & controls ALWAYS appear reliably
  useEffect(() => {
    if (introMode === 'off') return;
    const maxMs = introMode === 'continueGlide' ? 3400 : 27000;
    const t = window.setTimeout(() => {
      setIntroMode('off');
    }, maxMs);
    return () => window.clearTimeout(t);
  }, [introMode]);

  // Show a crisp, non-blocking Level Start Briefing on Level 2+ (Level 1 uses the interactive step-by-step tutorial)
  useEffect(() => {
    if (
      gameState.status !== 'PLAYING' ||
      !isLoaded ||
      introMode !== 'off' ||
      activeCutscene !== null ||
      droneCamActive ||
      isAutoplayUrl
    ) {
      return;
    }
    if (gameState.level <= 1) {
      lastBriefedLevelRef.current = 1;
      setLevelBriefingOpen(false);
      return;
    }
    if (lastBriefedLevelRef.current !== gameState.level) {
      lastBriefedLevelRef.current = gameState.level;
      setLevelBriefingOpen(true);
      if (briefingAutoHideRef.current !== null) {
        window.clearTimeout(briefingAutoHideRef.current);
      }
      briefingAutoHideRef.current = window.setTimeout(() => {
        setLevelBriefingOpen(false);
      }, 9500);
    }
  }, [
    gameState.status,
    gameState.level,
    isLoaded,
    introMode,
    activeCutscene,
    droneCamActive,
    isAutoplayUrl,
  ]);

  useEffect(() => {
    return () => {
      if (briefingAutoHideRef.current !== null) {
        window.clearTimeout(briefingAutoHideRef.current);
      }
    };
  }, []);

  // Finish or skip active level-up unlock cutscene smoothly
  const finishActiveCutscene = useCallback(() => {
    if (cutsceneTimerRef.current !== null) {
      window.clearTimeout(cutsceneTimerRef.current);
      cutsceneTimerRef.current = null;
    }
    setActiveCutscene((cur) => {
      if (cur?.triggerVictoryAfter) {
        setGameState((prev) =>
          prev.status === 'PLAYING' ? {...prev, status: 'VICTORY'} : prev,
        );
      }
      return null;
    });
  }, []);

  const triggerUnlockCutscene = useCallback(
    (newLevel: number, triggerVictoryAfter = false) => {
      if (cutsceneTimerRef.current !== null) {
        window.clearTimeout(cutsceneTimerRef.current);
      }
      const preset = LEVEL_CUTSCENE_PRESETS[newLevel];
      const fallbackTitle =
        LEVEL_MILESTONES[newLevel] ?? `Farmer Level ${newLevel} Reached!`;
      setIsMarketOpen(false);
      setIsMillOpen(false);
      setIsGameMenuOpen(false);
      setDroneCamActive(false);
      setActiveCutscene({
        level: newLevel,
        title: preset?.title ?? fallbackTitle,
        subtitle:
          preset?.subtitle ??
          `${THEME.heroName}'s valley estate grows stronger — keep cultivating toward Lv.20!`,
        cameraPos: preset?.cameraPos ?? null,
        lookAt: preset?.lookAt ?? null,
        celebratePos: preset?.celebratePos ?? null,
        triggerVictoryAfter,
      });
      cutsceneTimerRef.current = window.setTimeout(() => {
        finishActiveCutscene();
      }, 3700);
    },
    [finishActiveCutscene],
  );

  useEffect(() => {
    return () => {
      if (cutsceneTimerRef.current !== null) {
        window.clearTimeout(cutsceneTimerRef.current);
      }
    };
  }, []);

  const flashAutoSaveBadge = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastAutoSaveFlashRef.current < 8500) return;
    lastAutoSaveFlashRef.current = now;
    setAutoSaveBadge(true);
    if (autoSaveBadgeTimerRef.current !== null) {
      window.clearTimeout(autoSaveBadgeTimerRef.current);
    }
    autoSaveBadgeTimerRef.current = window.setTimeout(() => {
      setAutoSaveBadge(false);
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (autoSaveBadgeTimerRef.current !== null) {
        window.clearTimeout(autoSaveBadgeTimerRef.current);
      }
    };
  }, []);

  // --- Reliable Multi-Layer Save Persistence (localStorage + sessionStorage + window.name + IndexedDB + URL hash) ---
  // Auto-save fires ONLY when passing/completing a level (showIndicator=true), plus manual Save Game & clean page exit flush.
  const persistCurrentEstate = useCallback(
    (
      syncHash = true,
      showIndicator = false,
      overrides?: Partial<FarmSaveData>,
    ): boolean => {
      if (gameStateRef.current.status === 'START' && !overrides) return false;
      commandBridgeRef.current?.captureSnapshotNow();
      const pose = playerPoseRef.current;
      const world: SavedWorldSnapshot = worldSnapshotRef.current ?? {
        farmerPos: [pose.x, 0.2, pose.z],
        farmerRotY: pose.rotY,
        tractorPos: [4.5, 0.2, -6],
        tractorRotY: 0,
        mountMode: 'foot',
        cameraYaw: pose.cameraYaw,
        cameraPitch: 0.42,
        waterLevel: getConfig('bucketCapacity'),
        harvestedCount: 0,
        dayNumber: 1,
        cycleElapsed: getConfig('dayNightCycleSec') * 0.08,
        isRaining: false,
        weatherTimer: 340,
        villagerRescued: villagerRescuedStateRef.current,
        plots: [],
        fruitTrees: [],
        animalHomes: {
          cowShed: {stage: 2, progress: 1},
          chickenCoop: {stage: 2, progress: 1},
          sheepPen: {stage: 0, progress: 0},
        },
      };
      const ok = writeFarmSave(
        {
          version: 1,
          savedAt: Date.now(),
          level: overrides?.level ?? gameStateRef.current.level,
          score: overrides?.score ?? gameStateRef.current.score,
          coins: overrides?.coins ?? coinsRef.current,
          farmerXp: overrides?.farmerXp ?? farmerXpRef.current,
          activeTool: overrides?.activeTool ?? activeToolRef.current,
          mysteryUnlocked:
            overrides?.mysteryUnlocked ?? mysteryUnlockedRef.current,
          guardCatStates:
            overrides?.guardCatStates ?? guardCatStatesRef.current,
          celebratedMaster:
            overrides?.celebratedMaster ?? celebratedMasterRef.current,
          inventory: overrides?.inventory ?? inventoryRef.current,
          fields: overrides?.fields ?? fieldsRef.current,
          guide: overrides?.guide ?? guideRef.current,
          levelTasks: overrides?.levelTasks ?? levelTasksRef.current,
          world: overrides?.world ?? world,
        },
        syncHash,
      );
      if (ok) {
        setHasSavedEstate(true);
        if (showIndicator) flashAutoSaveBadge(true);
      }
      return ok;
    },
    [flashAutoSaveBadge],
  );

  const handleManualSaveGame = useCallback(() => {
    const ok = persistCurrentEstate(true, false);
    if (ok) {
      gameAudio.playConfirmSelect();
      const nowStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setSaveConfirmText(`Game Saved · ${nowStr}`);
    } else {
      gameAudio.playErrorBuzz();
      setSaveConfirmText('Unable to save right now');
    }
  }, [persistCurrentEstate]);

  useEffect(() => {
    if (!saveConfirmText) return;
    const t = window.setTimeout(() => setSaveConfirmText(''), 4000);
    return () => window.clearTimeout(t);
  }, [saveConfirmText]);

  // Silent exit flush ONLY when the browser/tab actually closes or hides so exiting never loses progress
  // (Zero periodic intervals or minor-action auto-saves during gameplay!)
  useEffect(() => {
    if (gameState.status !== 'PLAYING' && gameState.status !== 'VICTORY') {
      return;
    }
    const onExitSave = () => {
      persistCurrentEstate(true, false);
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') {
        persistCurrentEstate(true, false);
      }
    };
    window.addEventListener('pagehide', onExitSave);
    window.addEventListener('beforeunload', onExitSave);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('pagehide', onExitSave);
      window.removeEventListener('beforeunload', onExitSave);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [gameState.status, persistCurrentEstate]);

  const handleWorldStateNoop = useCallback(() => {
    // Auto-save runs strictly on passing/completing a level (and manual Save Game / clean exit)
  }, []);

  // Android TV / host back key handshake
  useEffect(() => {
    const canHandleBackKey =
      ['PLAYING', 'PAUSED'].includes(gameState.status) ||
      isGameMenuOpen ||
      isMarketOpen ||
      isMillOpen ||
      isExpandedMapOpen;
    (window as unknown as Record<string, unknown>).canHandleBackKey =
      canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [
    gameState.status,
    isGameMenuOpen,
    isMarketOpen,
    isMillOpen,
    isExpandedMapOpen,
  ]);

  // Escape skips Intro/Cutscene / exits Drone Cam / closes Map / Mill / Market / How to Play / toggles Menu
  useEffect(() => {
    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.code !== 'Escape') return;
      if (introMode !== 'off') {
        e.preventDefault();
        setIntroMode('off');
        return;
      }
      if (activeCutscene) {
        e.preventDefault();
        finishActiveCutscene();
        return;
      }
      if (levelBriefingOpen) {
        e.preventDefault();
        setLevelBriefingOpen(false);
        return;
      }
      if (droneCamActive) {
        e.preventDefault();
        setDroneCamActive(false);
        return;
      }
      if (isExpandedMapOpen) {
        e.preventDefault();
        setIsExpandedMapOpen(false);
        return;
      }
      if (isHowToPlayOpen) {
        e.preventDefault();
        setIsHowToPlayOpen(false);
        return;
      }
      if (isMillOpen) {
        e.preventDefault();
        setIsMillOpen(false);
        return;
      }
      if (isMarketOpen) {
        e.preventDefault();
        setIsMarketOpen(false);
        return;
      }
      if (gameStateRef.current.status === 'PLAYING') {
        e.preventDefault();
        setIsGameMenuOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [
    introMode,
    activeCutscene,
    finishActiveCutscene,
    levelBriefingOpen,
    droneCamActive,
    isExpandedMapOpen,
    isHowToPlayOpen,
    isMarketOpen,
    isMillOpen,
  ]);

  // --- Slower Step-by-Step Level 1..20+ Progression (Requires BOTH XP AND Current Level Objectives!) ---
  const evaluateLevelUp = useCallback(
    (
      candidateXp: number,
      candidateTasks: LevelTaskStats,
      rescuedFlag: boolean,
      catFlags: GuardCatStates = guardCatStatesRef.current,
    ) => {
      const curLevel = gameStateRef.current.level;
      const needed = getXpForNextLevel(curLevel);
      const obj = getLevelObjectiveInfo(
        curLevel,
        candidateTasks,
        12,
        rescuedFlag,
        catFlags,
      );

      // Advance cleanly 1 level at a time only when BOTH XP and current level objectives are satisfied
      if (candidateXp >= needed && obj.allComplete) {
        const carryXp = Math.min(
          Math.floor((candidateXp - needed) * 0.5),
          getXpForNextLevel(curLevel + 1) - 1,
        );
        const nextLevel = curLevel + 1;

        farmerXpRef.current = carryXp;
        setFarmerXp(carryXp);

        const freshTasks = createEmptyLevelTasks();
        levelTasksRef.current = freshTasks;
        setLevelTasks(freshTasks);

        // Balanced level-up milestone bonus (steady progression without huge coin spikes)
        const rewardCoins = 50 + nextLevel * 5;
        const updatedCoins = coinsRef.current + rewardCoins;
        coinsRef.current = updatedCoins;
        setCoins(updatedCoins);
        gameAudio.playLevelUpStinger();

        const unlockText = LEVEL_MILESTONES[nextLevel];
        setLevelUpBanner(
          unlockText
            ? `${THEME.heroName} Lv.${nextLevel}! ${unlockText} (+${rewardCoins} ${THEME.currencyUnit})`
            : `${THEME.heroName} Lv.${nextLevel}! (+${rewardCoins} ${THEME.currencyUnit})`,
        );

        let shouldCelebrateMaster = false;
        // Level 20 Full Valley Freedom: unlock Desi Bazaar AND open all remaining fields automatically!
        if (nextLevel >= MILESTONE_MASTER_LEVEL) {
          const allOpenFields: Record<FieldId, FieldProgressState> = {
            1: {...fieldsRef.current[1], unlocked: true},
            2: {...fieldsRef.current[2], unlocked: true},
            3: {...fieldsRef.current[3], unlocked: true},
          };
          fieldsRef.current = allOpenFields;
          setFields(allOpenFields);
          if (!celebratedMasterRef.current) {
            celebratedMasterRef.current = true;
            shouldCelebrateMaster = true;
          }
        }

        const nextScore = gameStateRef.current.score + rewardCoins;
        gameStateRef.current = {
          ...gameStateRef.current,
          level: nextLevel,
          score: nextScore,
        };
        setGameState((prev) =>
          prev.status === 'PLAYING'
            ? {
                ...prev,
                level: nextLevel,
                score: nextScore,
              }
            : prev,
        );

        // AUTO-SAVE STRICTLY ON LEVEL COMPLETION + display top Auto-Saved indicator right now!
        persistCurrentEstate(true, true, {
          level: nextLevel,
          score: nextScore,
          coins: updatedCoins,
          farmerXp: carryXp,
          levelTasks: freshTasks,
          fields: fieldsRef.current,
          celebratedMaster: celebratedMasterRef.current,
        });

        // Launch brief cinematic unlock cutscene showcasing the newly unlocked feature / Tariq!
        triggerUnlockCutscene(nextLevel, shouldCelebrateMaster);
      } else {
        // Cap displayed XP at the threshold while awaiting the final objective step
        const clampedXp = obj.allComplete
          ? candidateXp
          : Math.min(candidateXp, needed);
        farmerXpRef.current = clampedXp;
        setFarmerXp(clampedXp);
      }
    },
    [persistCurrentEstate, triggerUnlockCutscene],
  );

  const handleAddXp = useCallback(
    (xpGain: number) => {
      if (xpGain <= 0) return;
      evaluateLevelUp(
        farmerXpRef.current + xpGain,
        levelTasksRef.current,
        villagerRescuedStateRef.current,
      );
    },
    [evaluateLevelUp],
  );

  const handleRecordTask = useCallback(
    (task: keyof LevelTaskStats, amount = 1) => {
      if (amount <= 0) return;
      const nextTasks: LevelTaskStats = {
        ...levelTasksRef.current,
        [task]: (levelTasksRef.current[task] ?? 0) + amount,
      };
      levelTasksRef.current = nextTasks;
      setLevelTasks(nextTasks);
      evaluateLevelUp(
        farmerXpRef.current,
        nextTasks,
        villagerRescuedStateRef.current,
      );
    },
    [evaluateLevelUp],
  );

  const handleVillagerRescuedChange = useCallback(
    (rescued: boolean) => {
      villagerRescuedStateRef.current = rescued;
      setVillagerRescuedState(rescued);
      if (rescued) {
        evaluateLevelUp(
          farmerXpRef.current,
          levelTasksRef.current,
          true,
          guardCatStatesRef.current,
        );
      }
    },
    [evaluateLevelUp],
  );

  const handleGuardCatStatesChange = useCallback(
    (next: GuardCatStates) => {
      guardCatStatesRef.current = next;
      setGuardCatStates(next);
      if (next.every((st) => st === 'guarding')) {
        evaluateLevelUp(
          farmerXpRef.current,
          levelTasksRef.current,
          villagerRescuedStateRef.current,
          next,
        );
      }
    },
    [evaluateLevelUp],
  );

  // --- Economy, Inventory, Field Unlock, Horse Unlock & Market Handlers ---
  const handleAddInventory = useCallback((item: ProduceItemId, qty: number) => {
    setInventory((prev) => ({...prev, [item]: (prev[item] ?? 0) + qty}));
  }, []);

  const handleBonusCoins = useCallback((amount: number) => {
    if (amount <= 0) return;
    const nextCoins = coinsRef.current + amount;
    coinsRef.current = nextCoins;
    setCoins(nextCoins);
    setGameState((prev) =>
      prev.status === 'PLAYING' ? {...prev, score: prev.score + amount} : prev,
    );
  }, []);

  const handleAttemptUnlockField = useCallback((fieldId: FieldId): boolean => {
    const target = fieldsRef.current[fieldId];
    if (!target || target.unlocked) return false;
    if (coinsRef.current < target.unlockCost) return false;

    const nextCoins = coinsRef.current - target.unlockCost;
    coinsRef.current = nextCoins;
    setCoins(nextCoins);

    const updated: Record<FieldId, FieldProgressState> = {
      ...fieldsRef.current,
      [fieldId]: {...target, unlocked: true},
    };
    fieldsRef.current = updated;
    setFields(updated);
    gameAudio.playLevelUpStinger();
    return true;
  }, []);

  const handleAttemptUnlockMystery = useCallback((): boolean => {
    if (mysteryUnlockedRef.current) return false;
    if (gameStateRef.current.level < LEVEL_UNLOCKS.mysterySite) return false;
    if (coinsRef.current < MYSTERY_UNLOCK_COST) return false;

    const nextCoins = coinsRef.current - MYSTERY_UNLOCK_COST;
    coinsRef.current = nextCoins;
    setCoins(nextCoins);
    mysteryUnlockedRef.current = true;
    setMysteryUnlocked(true);
    gameAudio.playLevelUpStinger();

    // Launch dedicated Mystery Ruins unlock cutscene showcasing the unsealed Starlight Sanctuary!
    if (cutsceneTimerRef.current !== null) {
      window.clearTimeout(cutsceneTimerRef.current);
    }
    setIsMarketOpen(false);
    setIsMillOpen(false);
    setIsGameMenuOpen(false);
    setDroneCamActive(false);
    setActiveCutscene({
      level: gameStateRef.current.level,
      title: 'Ancient Mystery Ruins Unsealed!',
      subtitle:
        'The starlight barrier fades — walk inside to explore the ancient sanctuary & floating crystal!',
      cameraPos: [MYSTERY_SITE_CENTER.x + 21, 13.5, MYSTERY_SITE_CENTER.z + 12],
      lookAt: [MYSTERY_SITE_CENTER.x, 3.2, MYSTERY_SITE_CENTER.z],
      celebratePos: [MYSTERY_SITE_CENTER.x, 4.2, MYSTERY_SITE_CENTER.z],
      triggerVictoryAfter: false,
    });
    cutsceneTimerRef.current = window.setTimeout(() => {
      finishActiveCutscene();
    }, 4200);
    return true;
  }, [finishActiveCutscene, flashAutoSaveBadge]);

  const handleAdvanceFieldProgress = useCallback((fieldId: FieldId): number => {
    const cur = fieldsRef.current[fieldId];
    if (!cur) return 1;
    let nextHarvests = cur.harvestsInLevel + 1;
    let nextLevel = cur.level;
    if (nextHarvests >= cur.harvestsPerLevel && nextLevel < 5) {
      nextHarvests = 0;
      nextLevel += 1;
    }
    const updated: Record<FieldId, FieldProgressState> = {
      ...fieldsRef.current,
      [fieldId]: {
        ...cur,
        level: nextLevel,
        harvestsInLevel: nextHarvests,
      },
    };
    fieldsRef.current = updated;
    setFields(updated);
    return nextLevel;
  }, []);

  const handleOpenMarket = useCallback(
    (location: 'farm' | 'harbor' | 'bazaar' = 'farm') => {
      if (gameStateRef.current.status !== 'PLAYING') return;
      setMarketLocation(location);
      setMarketBanner('');
      setSelectedMarketItems({
        vegetables: inventory.vegetables > 0,
        wheat: inventory.wheat > 0,
        corn: inventory.corn > 0,
        sugarcane: inventory.sugarcane > 0,
        apple: inventory.apple > 0,
        mango: inventory.mango > 0,
        banana: inventory.banana > 0,
        orange: inventory.orange > 0,
        milk: inventory.milk > 0,
        eggs: inventory.eggs > 0,
        fish: inventory.fish > 0,
        ore: inventory.ore > 0,
        flour: inventory.flour > 0,
        mangoJuice: inventory.mangoJuice > 0,
        butter: inventory.butter > 0,
        fruitJam: inventory.fruitJam > 0,
      });
      setIsGameMenuOpen(false);
      setIsMillOpen(false);
      setIsMarketOpen(true);
      gameAudio.playConfirmSelect();
    },
    [inventory],
  );

  const handleOpenMill = useCallback(() => {
    if (gameStateRef.current.status !== 'PLAYING') return;
    setMillBanner('');
    setIsGameMenuOpen(false);
    setIsMarketOpen(false);
    setIsMillOpen(true);
    gameAudio.playConfirmSelect();
  }, []);

  const handleCraftRecipe = useCallback(
    (recipe: CraftingRecipe) => {
      const canCraft = recipe.inputs.every(
        (inp) => inventory[inp.itemId] >= inp.qty,
      );
      if (!canCraft) {
        gameAudio.playErrorBuzz();
        setMillBanner(`Need ${recipe.inputs.map((i) => i.label).join(' + ')}!`);
        return;
      }
      setInventory((prev) => {
        const next = {...prev};
        for (const inp of recipe.inputs) {
          next[inp.itemId] = Math.max(0, next[inp.itemId] - inp.qty);
        }
        next[recipe.outputId] = next[recipe.outputId] + recipe.outputQty;
        return next;
      });
      handleRecordTask('crafted', 1);
      handleAddXp(Math.round(recipe.xpReward * 0.75));
      gameAudio.playPowerupChime();
      setMillBanner(
        `Crafted +${recipe.outputQty} ${recipe.outputName}! Sell at Market or Bandargah for extra value!`,
      );
    },
    [inventory, handleAddXp, handleRecordTask],
  );

  const creditMarketSale = useCallback(
    (earnedCoins: number) => {
      if (earnedCoins <= 0) return;
      const nextCoins = coinsRef.current + earnedCoins;
      coinsRef.current = nextCoins;
      setCoins(nextCoins);

      handleGuideStep('sold');
      handleRecordTask('sold', 1);
      setGameState((prev) =>
        prev.status === 'PLAYING'
          ? {...prev, score: prev.score + earnedCoins}
          : prev,
      );
      // Slower, meaningful sale XP so players cultivate and trade across multiple harvests
      handleAddXp(Math.max(12, Math.min(55, Math.round(earnedCoins * 0.16))));
    },
    [handleAddXp, handleGuideStep, handleRecordTask],
  );

  const getActiveUnitValue = useCallback(
    (itemId: ProduceItemId) => {
      const base = MARKET_VALUE_MAP[itemId];
      if (marketLocation === 'bazaar') return Math.round(base * 1.25);
      if (marketLocation === 'harbor') return Math.round(base * 1.15);
      return base;
    },
    [marketLocation],
  );

  const handleSellItem = useCallback(
    (itemId: ProduceItemId, qtyToSell: number) => {
      const available = inventory[itemId];
      const count = Math.min(available, qtyToSell);
      if (count <= 0) {
        gameAudio.playErrorBuzz();
        return;
      }
      const earned = count * getActiveUnitValue(itemId);
      const meta = MARKET_CATALOG.find((m) => m.id === itemId);
      setInventory((prev) => ({
        ...prev,
        [itemId]: Math.max(0, prev[itemId] - count),
      }));
      gameAudio.playCoinPickup();
      setMarketBanner(
        marketLocation === 'bazaar'
          ? `Sold ${count} ${meta?.name ?? itemId} at Desi Bazaar for +${earned} ${THEME.currencyUnit}!`
          : marketLocation === 'harbor'
            ? `Loaded ${count} ${meta?.name ?? itemId} onto boat for +${earned} ${THEME.currencyUnit}!`
            : `Sold ${count} ${meta?.name ?? itemId} for +${earned} ${THEME.currencyUnit}!`,
      );
      creditMarketSale(earned);
    },
    [inventory, getActiveUnitValue, marketLocation, creditMarketSale],
  );

  const handleToggleMarketItem = useCallback((itemId: ProduceItemId) => {
    gameAudio.playCrispClick();
    setSelectedMarketItems((prev) => ({...prev, [itemId]: !prev[itemId]}));
  }, []);

  const handleSellSelectedItems = useCallback(() => {
    let totalEarned = 0;
    let totalUnits = 0;
    const nextInv = {...inventory};
    const nextSel = {...selectedMarketItems};
    for (const meta of MARKET_CATALOG) {
      if (selectedMarketItems[meta.id] && inventory[meta.id] > 0) {
        const q = inventory[meta.id];
        totalUnits += q;
        totalEarned += q * getActiveUnitValue(meta.id);
        nextInv[meta.id] = 0;
        nextSel[meta.id] = false;
      }
    }
    if (totalUnits <= 0) {
      gameAudio.playErrorBuzz();
      setMarketBanner('Select at least one stocked item to sell!');
      return;
    }
    setInventory(nextInv);
    setSelectedMarketItems(nextSel);
    gameAudio.playPowerupChime();
    setMarketBanner(
      marketLocation === 'bazaar'
        ? `Sold ${totalUnits} selected items at Desi Bazaar for +${totalEarned} ${THEME.currencyUnit}!`
        : marketLocation === 'harbor'
          ? `Exported ${totalUnits} selected items by boat for +${totalEarned} ${THEME.currencyUnit}!`
          : `Sold ${totalUnits} selected items for +${totalEarned} ${THEME.currencyUnit}!`,
    );
    creditMarketSale(totalEarned);
  }, [
    inventory,
    selectedMarketItems,
    getActiveUnitValue,
    marketLocation,
    creditMarketSale,
  ]);

  const handleSellAllInventory = useCallback(() => {
    let totalEarned = 0;
    let totalUnits = 0;
    for (const meta of MARKET_CATALOG) {
      const q = inventory[meta.id];
      if (q > 0) {
        totalUnits += q;
        totalEarned += q * getActiveUnitValue(meta.id);
      }
    }
    if (totalUnits <= 0) {
      gameAudio.playErrorBuzz();
      setMarketBanner(
        'Your harvest bag is empty — harvest crops, fruits, milk or eggs first!',
      );
      return;
    }
    setInventory(createEmptyInventory());
    setSelectedMarketItems(createEmptySelection());
    gameAudio.playPowerupChime();
    setMarketBanner(
      marketLocation === 'bazaar'
        ? `Sold ${totalUnits} items at Desi Bazaar for +${totalEarned} ${THEME.currencyUnit}!`
        : marketLocation === 'harbor'
          ? `Exported ${totalUnits} items onto harbor boat for +${totalEarned} ${THEME.currencyUnit}!`
          : `Sold ${totalUnits} items for +${totalEarned} ${THEME.currencyUnit}!`,
    );
    creditMarketSale(totalEarned);
  }, [inventory, getActiveUnitValue, marketLocation, creditMarketSale]);

  // --- Game Init / Run Control (Supports exact localStorage resume AND intentional fresh Reset Estate) ---
  const startRun = useCallback(
    (level: number, score: number, forceFresh = false) => {
      const saved = !forceFresh ? loadFarmSave() : null;
      if (forceFresh) {
        clearFarmSave();
        setHasSavedEstate(false);
      }

      const safeLevel = Math.max(1, saved ? saved.level : level);
      const safeScore = saved ? saved.score : score;
      const isResumingExisting =
        !forceFresh && (Boolean(saved) || safeLevel > 1);
      if (isResumingExisting) {
        setHasSavedEstate(true);
      }
      levelStartScoreRef.current = safeScore;
      prevLevelRef.current = safeLevel;
      runWonRef.current = false;
      celebratedMasterRef.current =
        Boolean(saved?.celebratedMaster) ||
        safeLevel >= MILESTONE_MASTER_LEVEL;
      Object.assign(sharedInputRef.current, createInitialInputSnapshot());
      if (cutsceneTimerRef.current !== null) {
        window.clearTimeout(cutsceneTimerRef.current);
        cutsceneTimerRef.current = null;
      }
      setActiveCutscene(null);
      setLevelBriefingOpen(false);
      lastBriefedLevelRef.current = null;
      if (briefingAutoHideRef.current !== null) {
        window.clearTimeout(briefingAutoHideRef.current);
        briefingAutoHideRef.current = null;
      }
      setIsGameMenuOpen(false);
      setConfirmNewGame(false);
      setSaveConfirmText('');
      setIsExpandedMapOpen(false);
      setIsHowToPlayOpen(false);
      setIsMarketOpen(false);
      setIsMillOpen(false);
      setDroneCamActive(false);
      setLevelUpBanner('');
      // First-time / Confirmed New Game -> full ~25s "Desi Harvest" aerial tour;
      // Continuing ANY saved/resumed progress -> smooth high-to-Tariq camera glide!
      const nextIntroMode: IntroMode = isAutoplayUrl
        ? 'off'
        : isResumingExisting
          ? 'continueGlide'
          : 'full';
      setOpeningCaption(
        nextIntroMode === 'continueGlide'
          ? {
              title: `Welcome Back, ${THEME.heroName}`,
              subtitle: `Descending to your saved Level ${safeLevel} estate...`,
              progress: 0,
              mode: 'continueGlide',
            }
          : {
              title: 'Royal Garden & Giant Ferris Wheel',
              subtitle: 'Sweeping across the 5x Desi Harvest valley...',
              progress: 0,
              mode: 'full',
            },
      );
      setIntroMode(nextIntroMode);

      const nextTool: FarmTool = saved?.activeTool ?? 'hoe';
      activeToolRef.current = nextTool;
      setActiveTool(nextTool);

      const startBal = saved
        ? saved.coins
        : isResumingExisting
          ? Math.max(getConfig('startingCoins'), safeScore)
          : getConfig('startingCoins');
      coinsRef.current = startBal;
      setCoins(startBal);

      const startXp = saved ? saved.farmerXp : 0;
      farmerXpRef.current = startXp;
      setFarmerXp(startXp);

      const nextInv = saved ? saved.inventory : createEmptyInventory();
      inventoryRef.current = nextInv;
      setInventory(nextInv);

      const baseFields = createInitialFieldProgress();
      const nextFields = saved
        ? saved.fields
        : isResumingExisting
          ? {
              1: baseFields[1],
              2: {...baseFields[2], unlocked: safeLevel >= 3},
              3: {...baseFields[3], unlocked: safeLevel >= 10},
            }
          : baseFields;
      fieldsRef.current = nextFields;
      setFields(nextFields);

      const nextMystery = saved ? saved.mysteryUnlocked : false;
      mysteryUnlockedRef.current = nextMystery;
      setMysteryUnlocked(nextMystery);

      const nextCats: GuardCatStates = saved?.guardCatStates
        ? saved.guardCatStates
        : isResumingExisting && safeLevel >= 4
          ? ['guarding', 'guarding']
          : ['wild', 'wild'];
      guardCatStatesRef.current = nextCats;
      setGuardCatStates(nextCats);
      setLv1TutorialStep(null);

      const nextRescued = saved
        ? Boolean(saved.world?.villagerRescued)
        : isResumingExisting && safeLevel >= 14;
      villagerRescuedStateRef.current = nextRescued;
      setVillagerRescuedState(nextRescued);

      const nextGuide = saved ? saved.guide : createInitialGuide();
      guideRef.current = nextGuide;
      setGuide(nextGuide);

      const nextTasks = saved ? saved.levelTasks : createEmptyLevelTasks();
      levelTasksRef.current = nextTasks;
      setLevelTasks(nextTasks);

      const nextWorld = saved?.world ?? null;
      worldSnapshotRef.current = nextWorld;
      setInitialWorldSnapshot(nextWorld);
      const activeResumePos =
        nextWorld?.mountMode === 'tractor'
          ? nextWorld.tractorPos
          : nextWorld?.farmerPos;
      playerPoseRef.current = {
        x: activeResumePos?.[0] ?? -10,
        z: activeResumePos?.[2] ?? -6,
        rotY: nextWorld?.farmerRotY ?? 0,
        cameraYaw: nextWorld?.cameraYaw ?? 0,
      };

      setHud({
        activeTool: nextTool,
        waterLevel: nextWorld?.waterLevel ?? getConfig('bucketCapacity'),
        maxWater: getConfig('bucketCapacity'),
        mountMode: nextWorld?.mountMode ?? 'foot',
        nearTractor: false,
        inRiver: false,
        nearWater: false,
        actionHint: 'PLOW',
        toastText: '',
        toastTone: 'info',
        harvestedCount: nextWorld?.harvestedCount ?? 0,
        nearbyPrompt: {kind: 'none'},
        dayPhase: 'Day',
        dayNumber: nextWorld?.dayNumber ?? 1,
        phaseTimeText: '4:36',
        isRaining: Boolean(nextWorld?.isRaining),
      });
      setGameState((prev) => ({
        ...prev,
        status: 'PLAYING',
        level: safeLevel,
        score: safeScore,
      }));
      setGameKey((prev) => prev + 1);

      if (sdk) {
        sdk.startGame();
      }
    },
    [sdk, isAutoplayUrl],
  );

  const initGame = useCallback(() => {
    gameAudio.resume();
    gameAudio.playConfirmSelect();
    const existingSave = loadFarmSave();
    if (existingSave) {
      startRun(existingSave.level, existingSave.score, false);
    } else if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current, false);
    } else if (gameStateRef.current.level > 1) {
      startRun(gameStateRef.current.level, gameStateRef.current.score, false);
    } else {
      startRun(1, 0, false);
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    gameAudio.resume();
    gameAudio.playConfirmSelect();
    startRun(1, 0, true);
  }, [startRun]);

  const handleSelectTool = useCallback((tool: FarmTool) => {
    activeToolRef.current = tool;
    setActiveTool(tool);
    gameAudio.playCrispClick();
  }, []);

  const handleOpeningComplete = useCallback(() => {
    setIntroMode('off');
  }, []);

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (!hasAutoplayed.current && isAutoplayUrl && isLoaded) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame, isAutoplayUrl, isLoaded]);

  // Background Music / Song stops completely whenever musicMuted is true
  const isMusicPlaying =
    ['PLAYING', 'PAUSED', 'LEVEL_COMPLETE'].includes(gameState.status) &&
    isLoaded &&
    !musicMuted;

  const isScenePaused =
    isGameMenuOpen ||
    isHowToPlayOpen ||
    isMarketOpen ||
    isMillOpen ||
    isExpandedMapOpen;

  const totalBagItems = useMemo(
    () =>
      Object.values(inventory).reduce(
        (sum, count) => sum + (Number.isFinite(count) ? count : 0),
        0,
      ),
    [inventory],
  );

  const totalBagValue = useMemo(
    () =>
      MARKET_CATALOG.reduce(
        (sum, item) =>
          sum + (inventory[item.id] ?? 0) * getActiveUnitValue(item.id),
        0,
      ),
    [inventory, getActiveUnitValue],
  );

  const selectedValue = useMemo(
    () =>
      MARKET_CATALOG.reduce(
        (sum, item) =>
          selectedMarketItems[item.id]
            ? sum + (inventory[item.id] ?? 0) * getActiveUnitValue(item.id)
            : sum,
        0,
      ),
    [inventory, selectedMarketItems, getActiveUnitValue],
  );

  const xpNeeded = getXpForNextLevel(gameState.level);
  const xpPct = Math.min(100, Math.round((farmerXp / Math.max(1, xpNeeded)) * 100));
  const currentObjective = useMemo(
    () =>
      getLevelObjectiveInfo(
        gameState.level,
        levelTasks,
        hud.waterLevel,
        villagerRescuedState,
        guardCatStates,
      ),
    [
      gameState.level,
      levelTasks,
      hud.waterLevel,
      villagerRescuedState,
      guardCatStates,
    ],
  );
  const hideGameplayHud =
    droneCamActive ||
    activeCutscene !== null ||
    introMode !== 'off' ||
    Boolean(hud.isSleepingSunrise);

  const tutorialActionReady =
    gameState.level === 1 &&
    Boolean(hud.tutorialTargetReady) &&
    (!lv1TutorialStep?.requiredTool ||
      lv1TutorialStep.requiredTool === activeTool);

  const rideButtonTopLabel =
    hud.mountMode === 'tractor'
      ? 'EXIT'
      : gameState.level < LEVEL_UNLOCKS.tractor
        ? `LV.${LEVEL_UNLOCKS.tractor}`
        : 'DRIVE';
  const rideButtonSubLabel = 'TRAC';

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none text-white select-none"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        margin: 0,
        padding: 0,
        overflow: 'hidden',
        backgroundColor: THEME.skyHex,
        fontFamily: THEME.fontFamily,
      }}>
      <SafeWidgetBoundary>
        <BackgroundMusic
          url={getConfig('backgroundMusicUrl')}
          isPlaying={isMusicPlaying}
          isMuted={musicMuted}
          volume={getConfig('defaultMusicVolume')}
        />
      </SafeWidgetBoundary>

      {/* === 100% FULL-BLEED 3D VIEWPORT (Edge-to-edge fit in both portrait & landscape, zero dark gaps) === */}
      <div
        className="fixed inset-0 overflow-hidden"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          margin: 0,
          padding: 0,
        }}>
        <SafeWidgetBoundary>
          <Game
            key={gameKey}
            gameState={gameState}
            setGameState={setGameState}
            gameStateRef={gameStateRef}
            externalInputRef={sharedInputRef}
            touchRef={touchRef}
            activeTool={activeTool}
            activeToolRef={activeToolRef}
            batchFarmModeRef={batchFarmModeRef}
            onToggleBatchMode={handleToggleBatchMode}
            assistOnRef={assistOnRef}
            fields={fields}
            fieldsRef={fieldsRef}
            mysteryUnlocked={mysteryUnlocked}
            mysteryUnlockedRef={mysteryUnlockedRef}
            guardCatStates={guardCatStates}
            guardCatStatesRef={guardCatStatesRef}
            onGuardCatStatesChange={handleGuardCatStatesChange}
            levelTasks={levelTasks}
            onTutorialStepSync={setLv1TutorialStep}
            commandBridgeRef={commandBridgeRef}
            isPaused={isScenePaused}
            droneCamActive={droneCamActive}
            droneAutoTour={droneAutoTour}
            droneWaypointJumpRef={droneWaypointJumpRef}
            introMode={introMode}
            onOpeningCaption={setOpeningCaption}
            onOpeningComplete={handleOpeningComplete}
            activeCutscene={activeCutscene}
            initialWorldSnapshot={initialWorldSnapshot}
            worldSnapshotRef={worldSnapshotRef}
            playerPoseRef={playerPoseRef}
            onHudSync={setHud}
            onToolSync={setActiveTool}
            onAddInventory={handleAddInventory}
            onAddXp={handleAddXp}
            onBonusCoins={handleBonusCoins}
            onGuideStep={handleGuideStep}
            onRecordTask={handleRecordTask}
            onVillagerRescuedChange={handleVillagerRescuedChange}
            onWorldStateDirty={handleWorldStateNoop}
            onAttemptUnlockField={handleAttemptUnlockField}
            onAttemptUnlockMystery={handleAttemptUnlockMystery}
            onAdvanceFieldProgress={handleAdvanceFieldProgress}
            onOpenMarket={handleOpenMarket}
            onOpenMill={handleOpenMill}
          />
        </SafeWidgetBoundary>
      </div>

      {/* === FIRST-TIME AERIAL INTRO ("DESI HARVEST") OR CONTINUE CAMERA GLIDE OVERLAY === */}
      {gameState.status === 'PLAYING' &&
        isLoaded &&
        introMode !== 'off' &&
        !droneCamActive &&
        !isScenePaused && (
          <OpeningCutsceneOverlay
            caption={openingCaption}
            onSkip={() => {
              gameAudio.playConfirmSelect();
              setIntroMode('off');
            }}
          />
        )}

      {/* === FARMHOUSE SLEEP SUNRISE TIME-LAPSE BANNER === */}
      {gameState.status === 'PLAYING' &&
        isLoaded &&
        hud.isSleepingSunrise &&
        !isScenePaused && (
          <div
            data-testid="sunrise-sleep-banner"
            className="fixed inset-x-0 bottom-6 z-40 flex flex-col items-center px-3 pointer-events-none"
            style={{
              bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
            }}>
            <div className="w-full max-w-md rounded-2xl bg-stone-950/78 backdrop-blur-md border-2 border-amber-300/80 px-4 py-2.5 shadow-[0_10px_32px_rgba(0,0,0,0.6)] text-center">
              <div className="text-[10px] sm:text-xs font-extrabold tracking-widest uppercase text-amber-300">
                Farmhouse Rest · Sunrise
              </div>
              <div
                className="text-base sm:text-lg font-extrabold text-white leading-tight"
                style={{fontFamily: THEME.displayFontFamily}}>
                Night Passes Into Golden Morning...
              </div>
            </div>
          </div>
        )}

      {/* === LEVEL-UP & FEATURE UNLOCK CUTSCENE BANNER === */}
      {gameState.status === 'PLAYING' && isLoaded && activeCutscene && (
        <div
          data-testid="unlock-cutscene-banner"
          className="fixed inset-x-0 bottom-5 z-40 flex flex-col items-center px-3 pointer-events-none"
          style={{
            bottom: 'calc(18px + env(safe-area-inset-bottom, 0px))',
          }}>
          <div className="pointer-events-auto w-full max-w-lg rounded-2xl bg-stone-950/85 backdrop-blur-md border-2 border-amber-400/85 px-4 py-3 shadow-[0_12px_36px_rgba(0,0,0,0.65)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] sm:text-xs font-extrabold tracking-widest uppercase text-amber-300">
                Level {activeCutscene.level} Unlocked!
              </div>
              <div
                className="text-base sm:text-xl font-extrabold text-white leading-tight truncate"
                style={{fontFamily: THEME.displayFontFamily}}>
                {activeCutscene.title}
              </div>
              <div className="text-[11px] sm:text-xs text-amber-100/85 line-clamp-2 mt-0.5">
                {activeCutscene.subtitle}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                finishActiveCutscene();
              }}
              onPointerDown={(e) => e.stopPropagation()}
              data-testid="skip-cutscene-btn"
              className="shrink-0 px-3.5 py-2 min-h-[38px] rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs shadow">
              Skip
            </button>
          </div>
        </div>
      )}

      {/* === SLEEK FLOATING MODERN MOBILE TOP STACK (Hidden cleanly during Trailer Drone Cam & Cutscenes) === */}
      {gameState.status === 'PLAYING' && isLoaded && !hideGameplayHud && (
        <div
          className="fixed top-0 left-0 right-0 w-full max-w-full flex flex-col items-center gap-2 z-30 pointer-events-none bg-gradient-to-b from-stone-950/40 via-stone-950/10 to-transparent pb-3 pt-[max(14px,env(safe-area-inset-top,14px))] [@media(max-height:450px)]:pt-[max(12px,env(safe-area-inset-top,12px))] [@media(min-width:640px)_and_(min-height:451px)]:pt-[max(34px,calc(26px+env(safe-area-inset-top,0px)))] [@media(min-width:900px)_and_(min-height:540px)]:pt-[max(44px,calc(34px+env(safe-area-inset-top,0px)))]">
          <header
            className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 pointer-events-none"
            style={{
              paddingLeft: 'max(14px, env(safe-area-inset-left, 14px))',
              paddingRight: 'max(72px, calc(64px + env(safe-area-inset-right, 0px)))',
            }}>
            {/* Sleek Translucent Mobile Status Pills (Left / Center-Left) */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0 flex-1 pointer-events-none">
              <span className="px-2.5 py-0.5 rounded-full bg-stone-950/70 backdrop-blur-md border border-amber-400/65 text-amber-200 font-extrabold text-[11px] sm:text-xs whitespace-nowrap shadow-[0_2px_10px_rgba(0,0,0,0.4)]">
                {coins} {THEME.currencyUnit}
              </span>

              <span
                data-testid="level-badge"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-stone-950/65 backdrop-blur-md border border-emerald-400/55 text-emerald-200 font-bold text-[11px] sm:text-xs whitespace-nowrap shadow-[0_2px_10px_rgba(0,0,0,0.4)]">
                <span>
                  <span className="max-[400px]:hidden">{THEME.heroName} </span>
                  Lv.{gameState.level}
                </span>
                <span className="max-[460px]:hidden inline-block w-10 h-1.5 rounded-full bg-stone-800/90 overflow-hidden border border-white/10">
                  <span
                    className="block h-full bg-emerald-400 transition-all duration-200"
                    style={{width: `${xpPct}%`}}
                  />
                </span>
              </span>

              <span
                className={`px-2.5 py-0.5 rounded-full backdrop-blur-md border font-bold text-[11px] sm:text-xs whitespace-nowrap shadow-[0_2px_10px_rgba(0,0,0,0.4)] ${
                  hud.isRaining
                    ? 'bg-sky-950/75 border-sky-300/60 text-sky-100'
                    : hud.dayPhase === 'Night'
                      ? 'bg-indigo-950/75 border-indigo-400/55 text-indigo-100'
                      : hud.dayPhase === 'Sunset' || hud.dayPhase === 'Dawn'
                        ? 'bg-orange-950/70 border-orange-300/60 text-orange-100'
                        : 'bg-stone-950/60 border-white/25 text-amber-100'
                }`}>
                D{hud.dayNumber} · {hud.isRaining ? 'Light Rain' : hud.dayPhase}{' '}
                <span className="max-[370px]:hidden opacity-85 font-semibold">
                  {hud.phaseTimeText}
                </span>
              </span>

              <span className="px-2.5 py-0.5 rounded-full bg-stone-950/60 backdrop-blur-md border border-sky-400/50 text-sky-200 font-semibold text-[11px] sm:text-xs whitespace-nowrap shadow-[0_2px_10px_rgba(0,0,0,0.4)]">
                {hud.mountMode === 'tractor'
                  ? 'Tractor'
                  : `Wtr ${hud.waterLevel}/${hud.maxWater}`}
              </span>

              <span className="px-2.5 py-0.5 rounded-full bg-stone-950/60 backdrop-blur-md border border-lime-400/50 text-lime-200 font-semibold text-[11px] sm:text-xs whitespace-nowrap shadow-[0_2px_10px_rgba(0,0,0,0.4)]">
                Bag {totalBagItems}
              </span>

              {/* Clear Top Auto-Save Status Pill whenever progress auto-saves */}
              {autoSaveBadge && (
                <span
                  data-testid="autosave-indicator"
                  className="px-2 py-0.5 rounded-full bg-emerald-950/80 backdrop-blur-md border border-emerald-400/70 text-emerald-200 font-bold text-[10px] sm:text-xs whitespace-nowrap shadow-[0_2px_10px_rgba(16,185,129,0.35)]">
                  &#10003; Auto-Saved
                </span>
              )}
            </div>

            {/* Sleek Translucent Top-Right Menu Button (Clear of top toolbar & browser fullscreen icon) */}
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(true);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              data-testid="menu-button"
              className="shrink-0 pointer-events-auto inline-flex items-center gap-1 px-3 py-1 min-h-[34px] rounded-full bg-amber-400/95 hover:bg-amber-300 active:bg-amber-500 text-stone-950 border border-white/70 font-extrabold text-[11px] sm:text-xs shadow-[0_3px_14px_rgba(0,0,0,0.45)] transition-colors">
              <Settings size={13} />
              <span>Menu</span>
            </button>
          </header>

          {/* Top Sub-Row: Left Circular Minimap + Top-Center Objective / Banner / Action Pill (maximizes open center viewport!) */}
          <div
            className="w-full flex items-start gap-2 pointer-events-none"
            style={{
              paddingLeft: 'max(12px, env(safe-area-inset-left, 12px))',
              paddingRight: 'max(12px, env(safe-area-inset-right, 12px))',
            }}>
            {!isScenePaused && (
              <div className="shrink-0 pointer-events-none">
                <SafeWidgetBoundary>
                  <CircularValleyMinimap
                    playerPoseRef={playerPoseRef}
                    playerLevel={gameState.level}
                    guardCatStates={guardCatStates}
                    onOpenExpandedMap={() => {
                      gameAudio.playCrispClick();
                      setIsExpandedMapOpen(true);
                    }}
                  />
                </SafeWidgetBoundary>
              </div>
            )}

            <div className="flex-1 min-w-0 flex flex-col items-center gap-1.5 pointer-events-none">
              {/* Level 1 Active Step-by-Step Interactive Guided Tutorial Banner (Level 1 ONLY; Level 2+ uses checklist below) */}
              {!isScenePaused &&
                !levelUpBanner &&
                gameState.level === 1 &&
                lv1TutorialStep && (
                  <div
                    data-testid="lv1-tutorial-banner"
                    className="pointer-events-none w-full max-w-lg rounded-2xl bg-stone-950/82 backdrop-blur-md border-2 border-amber-300/85 px-3 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.55)] flex flex-col items-center gap-1 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-stone-950 font-black text-[9px] sm:text-[10px] tracking-wider uppercase">
                        Guided Tutorial
                      </span>
                      <span className="text-amber-200 font-extrabold text-[11px] sm:text-xs">
                        {lv1TutorialStep.title}
                      </span>
                    </div>
                    <div className="text-[10px] sm:text-xs text-white/95 font-semibold leading-snug">
                      {lv1TutorialStep.prompt}
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5 [@media(max-height:420px)]:hidden">
                      {(
                        [
                          {n: 1, label: 'Plow'},
                          {n: 2, label: 'Sow'},
                          {n: 3, label: 'Water'},
                          {n: 4, label: 'Harvest'},
                          {n: 5, label: 'Sell'},
                        ] as const
                      ).map((s) => {
                        const isDone =
                          lv1TutorialStep.targetKind === 'done' ||
                          s.n < lv1TutorialStep.stepNum;
                        const isCur =
                          lv1TutorialStep.targetKind !== 'done' &&
                          s.n === lv1TutorialStep.stepNum;
                        return (
                          <span
                            key={s.n}
                            className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${
                              isDone
                                ? 'bg-emerald-950/85 border-emerald-400/60 text-emerald-300 line-through'
                                : isCur
                                  ? 'bg-amber-400/25 border-amber-300 text-amber-100 font-extrabold'
                                  : 'bg-stone-900/75 border-white/15 text-stone-400'
                            }`}>
                            {isDone ? '✓ ' : `${s.n}. `}
                            {s.label}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* Compact Tappable Live Level Objective Pill for Level 2+ (self-play checklist; tap to view full Level Briefing!) */}
              {!isScenePaused &&
                !levelUpBanner &&
                gameState.level >= 2 &&
                hud.nearbyPrompt.kind === 'none' && (
                  <button
                    type="button"
                    data-testid="beginner-guide"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      if (briefingAutoHideRef.current !== null) {
                        window.clearTimeout(briefingAutoHideRef.current);
                        briefingAutoHideRef.current = null;
                      }
                      setLevelBriefingOpen((open) => !open);
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="pointer-events-auto max-w-full px-2.5 py-0.5 rounded-full bg-stone-950/70 hover:bg-stone-900/85 backdrop-blur-md border border-amber-400/50 text-[10px] sm:text-[11px] font-semibold text-amber-100 shadow-md flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 transition-colors">
                    <span className="text-amber-300 font-extrabold">
                      {currentObjective.title}:
                    </span>
                    {currentObjective.steps.map((st, idx) => {
                      const isNextStep =
                        !st.done &&
                        currentObjective.steps.findIndex((x) => !x.done) === idx;
                      return (
                        <span
                          key={idx}
                          className={
                            st.done
                              ? 'line-through text-emerald-300/85'
                              : st.label.includes('River')
                                ? 'text-sky-300 font-bold'
                                : isNextStep
                                  ? 'px-1.5 rounded bg-amber-400/25 text-amber-200 font-extrabold'
                                  : 'text-white/90'
                          }>
                          {isNextStep ? `▶ ${st.label}` : st.label}
                        </span>
                      );
                    })}
                    {farmerXp >= xpNeeded && !currentObjective.allComplete && (
                      <span className="text-amber-300 font-extrabold">
                        · Finish mission to Lv.{gameState.level + 1}!
                      </span>
                    )}
                    {currentObjective.allComplete &&
                      farmerXp < xpNeeded &&
                      gameState.level < 20 && (
                        <span className="text-emerald-300 font-extrabold">
                          · XP {farmerXp}/{xpNeeded} to Lv.{gameState.level + 1}
                        </span>
                      )}
                  </button>
                )}

              {/* Clear Non-Blocking Level-Start Briefing Card (guides Tariq at the start of every level!) */}
              {!isScenePaused && levelBriefingOpen && (
                <div
                  data-testid="level-briefing-card"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="pointer-events-auto w-full max-w-md rounded-2xl bg-stone-950/88 backdrop-blur-md border-2 border-amber-400/75 px-3.5 py-2.5 [@media(max-height:450px)]:py-1.5 shadow-[0_10px_28px_rgba(0,0,0,0.65)] flex flex-col gap-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-extrabold tracking-widest uppercase text-amber-300">
                        Level {gameState.level} Briefing ·{' '}
                        {LEVEL_MILESTONES[gameState.level] ?? currentObjective.title}
                      </div>
                      <p className="text-[11px] sm:text-xs text-amber-50/95 leading-snug mt-0.5">
                        {currentObjective.briefing}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="dismiss-level-briefing-btn"
                      onClick={() => {
                        gameAudio.playCrispClick();
                        if (briefingAutoHideRef.current !== null) {
                          window.clearTimeout(briefingAutoHideRef.current);
                          briefingAutoHideRef.current = null;
                        }
                        setLevelBriefingOpen(false);
                      }}
                      className="shrink-0 px-2.5 py-1 min-h-[30px] rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-[11px] shadow">
                      Got It
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                    {currentObjective.steps.map((st, idx) => (
                      <span
                        key={idx}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          st.done
                            ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-300 line-through'
                            : 'bg-stone-900/90 border-amber-400/45 text-amber-100'
                        }`}>
                        {st.done ? '✓ ' : `${idx + 1}. `}
                        {st.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Level-Up Celebration Banner */}
              {!isScenePaused && levelUpBanner && (
                <div className="pointer-events-none max-w-full">
                  <div className="px-3.5 py-1 rounded-full bg-amber-400/95 text-stone-950 border-2 border-white font-extrabold text-[11px] sm:text-xs shadow-xl text-center">
                    {levelUpBanner}
                  </div>
                </div>
              )}

              {/* Contextual Proximity Action Pill */}
              {!isScenePaused && hud.nearbyPrompt.kind !== 'none' && (
                <div
                  className="pointer-events-auto"
                  onPointerDown={(e) => e.stopPropagation()}>
              {hud.nearbyPrompt.kind === 'rescueVillager' && (
                <button
                  type="button"
                  onClick={() => {
                    commandBridgeRef.current?.rescueJungleVillager();
                  }}
                  data-testid="rescue-villager-prompt"
                  className="px-5 py-2 min-h-[42px] rounded-full bg-gradient-to-r from-rose-600 via-red-500 to-amber-500 hover:from-rose-500 hover:to-amber-400 active:scale-95 text-white font-extrabold text-xs sm:text-sm shadow-[0_6px_24px_rgba(239,68,68,0.55)] border-2 border-amber-100 whitespace-nowrap animate-pulse transition-transform">
                  HELP NPC · Scare Lion Away (+120 {THEME.currencyUnit})
                </button>
              )}
              {hud.nearbyPrompt.kind === 'catchCat' && (
                <button
                  type="button"
                  onClick={() => {
                    if (hud.nearbyPrompt.kind === 'catchCat') {
                      commandBridgeRef.current?.catchJungleCat(
                        hud.nearbyPrompt.catId,
                      );
                    }
                  }}
                  data-testid="catch-cat-prompt"
                  className={`px-4 py-1.5 min-h-[38px] rounded-full font-extrabold text-xs sm:text-sm shadow-xl border-2 whitespace-nowrap ${
                    hud.nearbyPrompt.levelReady
                      ? 'bg-amber-400 hover:bg-amber-300 text-stone-950 border-white animate-pulse'
                      : 'bg-stone-900/90 text-amber-200 border-amber-500/60'
                  }`}>
                  {hud.nearbyPrompt.levelReady
                    ? `Catch ${hud.nearbyPrompt.catName} (${guardCatStates.filter((s) => s !== 'wild').length}/2)`
                    : `Forest Guard Cats • Unlocks at Level ${LEVEL_UNLOCKS.cow}`}
                </button>
              )}
              {hud.nearbyPrompt.kind === 'releaseCat' && (
                <button
                  type="button"
                  onClick={() => {
                    commandBridgeRef.current?.releaseGuardCat();
                  }}
                  data-testid="release-cat-prompt"
                  className="px-4 py-1.5 min-h-[38px] rounded-full bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-extrabold text-xs sm:text-sm shadow-xl border-2 border-white whitespace-nowrap animate-pulse">
                  Release {hud.nearbyPrompt.countFollowing} Guard Cat
                  {hud.nearbyPrompt.countFollowing > 1 ? 's' : ''} onto Fields! (+
                  {hud.nearbyPrompt.countFollowing * 25} {THEME.currencyUnit})
                </button>
              )}
              {hud.nearbyPrompt.kind === 'scareRat' && (
                <button
                  type="button"
                  onClick={() => {
                    commandBridgeRef.current?.scareNearbyRat();
                  }}
                  data-testid="scare-rat-prompt"
                  className="px-4 py-1.5 min-h-[38px] rounded-full bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 font-extrabold text-xs sm:text-sm shadow-xl border-2 border-white whitespace-nowrap animate-pulse">
                  Chase Crop Rat Away! (+3–5 {THEME.currencyUnit})
                </button>
              )}
              {hud.nearbyPrompt.kind === 'bazaarShop' && (
                <button
                  type="button"
                  onClick={() => handleOpenMarket('bazaar')}
                  data-testid="open-bazaar-shop-prompt"
                  className="px-4 py-1.5 min-h-[36px] rounded-full bg-purple-400 hover:bg-purple-300 text-stone-950 font-extrabold text-xs sm:text-sm shadow-lg border-2 border-white whitespace-nowrap">
                  Grand Desi Bazaar (+25% Bonus · {totalBagItems} items)
                </button>
              )}
              {hud.nearbyPrompt.kind === 'harborShop' && (
                <button
                  type="button"
                  onClick={() => handleOpenMarket('harbor')}
                  data-testid="open-harbor-shop-prompt"
                  className="px-4 py-1.5 min-h-[36px] rounded-full bg-sky-400 hover:bg-sky-300 text-stone-950 font-extrabold text-xs sm:text-sm shadow-lg border-2 border-white whitespace-nowrap">
                  Bandargah Boat Shop (+15% Bonus · {totalBagItems} items)
                </button>
              )}
              {hud.nearbyPrompt.kind === 'market' && (
                <button
                  type="button"
                  onClick={() => handleOpenMarket('farm')}
                  data-testid="open-market-prompt"
                  className="px-4 py-1.5 min-h-[36px] rounded-full bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-extrabold text-xs sm:text-sm shadow-lg border-2 border-emerald-200 whitespace-nowrap">
                  Open Farm Market ({totalBagItems} items)
                </button>
              )}
              {hud.nearbyPrompt.kind === 'mountainMine' && (
                <button
                  type="button"
                  onClick={() => {
                    commandBridgeRef.current?.mineMountainOre();
                  }}
                  data-testid="mountain-mine-prompt"
                  className={`px-4 py-1.5 min-h-[36px] rounded-full font-extrabold text-xs sm:text-sm shadow-lg border-2 whitespace-nowrap ${
                    hud.nearbyPrompt.unlocked
                      ? 'bg-indigo-400 hover:bg-indigo-300 text-stone-950 border-white'
                      : 'bg-stone-900/90 text-amber-200 border-amber-500/60'
                  }`}>
                  {hud.nearbyPrompt.unlocked
                    ? `Mine Mountain Ore (+185 ${THEME.currencyUnit})`
                    : `Mountain Mining Tunnel • Unlocks at Level ${LEVEL_UNLOCKS.mountainMine}`}
                </button>
              )}
              {hud.nearbyPrompt.kind === 'processingMill' && (
                <button
                  type="button"
                  onClick={() => {
                    if (
                      hud.nearbyPrompt.kind === 'processingMill' &&
                      hud.nearbyPrompt.unlocked
                    ) {
                      handleOpenMill();
                    } else {
                      gameAudio.playErrorBuzz();
                    }
                  }}
                  data-testid="open-mill-prompt"
                  className={`px-4 py-1.5 min-h-[36px] rounded-full font-extrabold text-xs sm:text-sm shadow-lg border-2 whitespace-nowrap ${
                    hud.nearbyPrompt.unlocked
                      ? 'bg-amber-400 hover:bg-amber-300 text-stone-950 border-white'
                      : 'bg-stone-900/90 text-amber-200 border-amber-500/60'
                  }`}>
                  {hud.nearbyPrompt.unlocked
                    ? 'Open Desi Chakki Processing Mill'
                    : `Desi Chakki Mill • Unlocks at Level ${LEVEL_UNLOCKS.processingMill}`}
                </button>
              )}
              {hud.nearbyPrompt.kind === 'sleep' && (
                <button
                  type="button"
                  onClick={() => {
                    commandBridgeRef.current?.sleepUntilMorning();
                  }}
                  data-testid="sleep-prompt"
                  className={`px-4 py-1.5 min-h-[36px] rounded-full font-extrabold text-xs sm:text-sm shadow-lg border-2 whitespace-nowrap ${
                    hud.nearbyPrompt.unlocked
                      ? 'bg-indigo-400 hover:bg-indigo-300 text-stone-950 border-white'
                      : 'bg-stone-900/90 text-amber-200 border-amber-500/60'
                  }`}>
                  {hud.nearbyPrompt.unlocked
                    ? 'Sleep Until Morning (Dawn)'
                    : `Farmhouse Sleep • Unlock at Level ${LEVEL_UNLOCKS.sleep}`}
                </button>
              )}
              {hud.nearbyPrompt.kind === 'fishing' && (
                <button
                  type="button"
                  onClick={() => {
                    commandBridgeRef.current?.castFishingLine();
                  }}
                  data-testid="fishing-prompt"
                  className="px-4 py-1.5 min-h-[36px] rounded-full bg-cyan-400 hover:bg-cyan-300 text-stone-950 font-extrabold text-xs sm:text-sm shadow-lg border-2 border-white whitespace-nowrap">
                  Cast Fishing Line (Catch Fish)
                </button>
              )}
              {hud.nearbyPrompt.kind === 'lockedFeature' && (
                <div className="px-3.5 py-1.5 rounded-full bg-stone-950/85 backdrop-blur-md border border-amber-400/60 text-amber-200 font-bold text-xs shadow-lg whitespace-nowrap pointer-events-none">
                  {hud.nearbyPrompt.label} • Unlocks at Level{' '}
                  {hud.nearbyPrompt.requiredLevel}
                </div>
              )}
              {hud.nearbyPrompt.kind === 'animalHome' && (
                <button
                  type="button"
                  onClick={() => {
                    if (hud.nearbyPrompt.kind === 'animalHome') {
                      commandBridgeRef.current?.interactAnimalHome(
                        hud.nearbyPrompt.homeId,
                      );
                    }
                  }}
                  data-testid="animal-home-prompt"
                  className={`px-4 py-1.5 min-h-[36px] rounded-full font-extrabold text-xs sm:text-sm shadow-lg border-2 whitespace-nowrap ${
                    hud.nearbyPrompt.stage === 2
                      ? 'bg-sky-400 hover:bg-sky-300 text-stone-950 border-white'
                      : hud.nearbyPrompt.stage === 0
                        ? 'bg-amber-400 hover:bg-amber-300 text-stone-950 border-white'
                        : 'bg-stone-900/90 text-amber-100 border-amber-400/50'
                  }`}>
                  {hud.nearbyPrompt.stage === 2
                    ? hud.nearbyPrompt.homeId === 'cowShed'
                      ? 'Collect Fresh Milk (+3)'
                      : hud.nearbyPrompt.homeId === 'chickenCoop'
                        ? 'Collect Eggs / Ande (+4)'
                        : `Collect Sheep Care (+40 ${THEME.currencyUnit})`
                    : hud.nearbyPrompt.stage === 0
                      ? `Feed ${hud.nearbyPrompt.name}`
                      : `${hud.nearbyPrompt.name}: ${
                          hud.nearbyPrompt.remSec
                            ? `${Math.floor(hud.nearbyPrompt.remSec / 60)}:${String(hud.nearbyPrompt.remSec % 60).padStart(2, '0')} left`
                            : 'Producing...'
                        }`}
                </button>
              )}
              {hud.nearbyPrompt.kind === 'unlockMystery' && (
                <button
                  type="button"
                  onClick={() => {
                    commandBridgeRef.current?.unlockMysteryAndCelebrate();
                  }}
                  data-testid="unlock-mystery-prompt"
                  className={`px-4 py-1.5 min-h-[38px] rounded-full font-extrabold text-xs sm:text-sm shadow-xl border-2 whitespace-nowrap ${
                    hud.nearbyPrompt.levelReady &&
                    coins >= hud.nearbyPrompt.cost
                      ? 'bg-gradient-to-r from-sky-400 to-indigo-400 hover:from-sky-300 hover:to-indigo-300 text-stone-950 border-white animate-pulse'
                      : 'bg-stone-950/90 text-sky-200 border-purple-400/65'
                  }`}>
                  {hud.nearbyPrompt.levelReady
                    ? `Unlock Mystery Ruins • ${hud.nearbyPrompt.cost.toLocaleString()} ${THEME.currencyUnit}`
                    : `Ancient Mystery Ruins • Lv.${LEVEL_UNLOCKS.mysterySite}+ & ${hud.nearbyPrompt.cost.toLocaleString()} ${THEME.currencyUnit}`}
                </button>
              )}
              {hud.nearbyPrompt.kind === 'unlockField' && (
                <button
                  type="button"
                  onClick={() => {
                    if (hud.nearbyPrompt.kind === 'unlockField') {
                      commandBridgeRef.current?.unlockFieldAndCelebrate(
                        hud.nearbyPrompt.fieldId,
                      );
                    }
                  }}
                  data-testid="unlock-field-prompt"
                  className={`px-4 py-1.5 min-h-[36px] rounded-full font-extrabold text-xs sm:text-sm shadow-lg border-2 whitespace-nowrap ${
                    coins >= hud.nearbyPrompt.cost
                      ? 'bg-amber-400 hover:bg-amber-300 text-stone-950 border-white'
                      : 'bg-stone-900/90 text-amber-200 border-amber-500/60'
                  }`}>
                  Unlock Field {hud.nearbyPrompt.fieldId} •{' '}
                  {hud.nearbyPrompt.cost} {THEME.currencyUnit}
                </button>
              )}
              {hud.nearbyPrompt.kind === 'fruitTree' && (
                <div className="px-3 py-1 rounded-full bg-stone-950/75 backdrop-blur-md border border-lime-400/50 text-lime-200 text-xs font-bold shadow whitespace-nowrap pointer-events-none">
                  {hud.nearbyPrompt.treeKind.toUpperCase()} TREE:{' '}
                  {hud.nearbyPrompt.stage === 2
                    ? 'Ripe! Tap Action to Pick'
                    : hud.nearbyPrompt.stage === 0
                      ? 'Thirsty — Use Water Bucket'
                      : hud.nearbyPrompt.remSec
                        ? `Ripening (${Math.floor(hud.nearbyPrompt.remSec / 60)}:${String(hud.nearbyPrompt.remSec % 60).padStart(2, '0')} left)`
                        : 'Growing Fruit...'}
                </div>
              )}
            </div>
          )}

              {/* Slim transient action feedback & NPC thank-you toast (always visible for rescued/good messages even on Lv.1) */}
              {!isScenePaused &&
                hud.toastText &&
                (gameState.level > 1 || hud.toastTone === 'good') &&
                hud.nearbyPrompt.kind === 'none' && (
                  <div className="pointer-events-none max-w-full">
                    <div
                      className={`px-3 py-1 rounded-full backdrop-blur-md text-[10px] sm:text-xs font-semibold shadow-md border text-center ${
                        hud.toastTone === 'good'
                          ? 'bg-emerald-950/85 border-emerald-400/65 text-emerald-100'
                          : hud.toastTone === 'warn'
                            ? 'bg-amber-950/80 border-amber-400/60 text-amber-100'
                            : 'bg-stone-950/65 border-white/20 text-stone-100'
                      }`}>
                      {hud.toastText}
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>
      )}

      {/* === TEMPORARY TRAILER DRONE CAM EXIT OVERLAY (Minimal corner controls for clean recording) === */}
      {gameState.status === 'PLAYING' &&
        isLoaded &&
        droneCamActive &&
        !isScenePaused && (
          <DroneCamOverlay
            autoTour={droneAutoTour}
            onToggleAutoTour={() => {
              gameAudio.playCrispClick();
              setDroneAutoTour((v) => !v);
            }}
            onNextShot={() => {
              gameAudio.playCrispClick();
              setDroneAutoTour(true);
              droneWaypointJumpRef.current += 1;
            }}
            onExit={() => {
              gameAudio.playConfirmSelect();
              setDroneCamActive(false);
            }}
          />
        )}

      {/* === FLOATING BOTTOM CONTROLS LAYER (Hidden cleanly during Trailer Drone Cam & Cutscenes) === */}
      {!hideGameplayHud && (
      <div
        className="fixed inset-0 pointer-events-none z-20 overflow-hidden"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
        }}>
        {/* === SLEEK BOTTOM-CENTER TOOL SELECTOR (Compact frosted glass pill; responsive in portrait & short-landscape) === */}
        {gameState.status === 'PLAYING' &&
          !isScenePaused &&
          hud.mountMode === 'foot' && (
            <div
              data-testid="tool-bar"
              className={`absolute left-1/2 -translate-x-1/2 z-30 pointer-events-auto max-w-[calc(100%-24px)] flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 py-1 rounded-2xl bg-stone-950/55 border border-white/20 backdrop-blur-md shadow-[0_6px_22px_rgba(0,0,0,0.45)] ${
                showTouchControls
                  ? 'max-[560px]:bottom-[calc(168px+env(safe-area-inset-bottom,0px))] bottom-[calc(10px+env(safe-area-inset-bottom,0px))]'
                  : 'bottom-[calc(10px+env(safe-area-inset-bottom,0px))]'
              }`}
              onPointerDown={(e) => e.stopPropagation()}>
              {TOOL_LIST.map((tool) => {
                const selected = activeTool === tool.id;
                const tutorialHighlightTool =
                  gameState.level === 1 &&
                  lv1TutorialStep?.requiredTool === tool.id &&
                  !selected;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => handleSelectTool(tool.id)}
                    onPointerDown={(e) => e.stopPropagation()}
                    className={`min-w-[48px] sm:min-w-[56px] h-[40px] sm:h-[44px] [@media(max-height:450px)]:h-[38px] px-1.5 sm:px-2 py-0.5 rounded-xl font-bold text-[10px] sm:text-xs flex flex-col items-center justify-center border transition-all touch-none select-none ${
                      selected
                        ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-stone-950 border-white shadow-[0_2px_10px_rgba(245,158,11,0.5)] scale-[1.03]'
                        : tutorialHighlightTool
                          ? 'bg-amber-400/35 text-amber-50 border-amber-200 ring-2 ring-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.8)] animate-pulse scale-[1.04]'
                          : 'bg-stone-900/70 text-amber-50/90 border-white/15 hover:bg-stone-800/85'
                    }`}>
                    <span className="leading-tight">
                      {tutorialHighlightTool ? `▶ ${tool.label}` : tool.label}
                    </span>
                    <span className="text-[9px] opacity-85 leading-none">
                      {tutorialHighlightTool
                        ? showTouchControls
                          ? 'TAP'
                          : `PRESS ${tool.keyNum}`
                        : showTouchControls
                          ? tool.actionTag
                          : `[${tool.keyNum}] ${tool.actionTag}`}
                    </span>
                  </button>
                );
              })}

              {/* Level 2+ Multi-Plot Batch Farming Mode Toggle (Plow / Sow / Water / Harvest multiple field plots smoothly!) */}
              {gameState.level >= 2 && (
                <button
                  type="button"
                  data-testid="batch-farm-toggle"
                  onClick={handleToggleBatchMode}
                  onPointerDown={(e) => e.stopPropagation()}
                  className={`min-w-[46px] sm:min-w-[54px] h-[40px] sm:h-[44px] [@media(max-height:450px)]:h-[38px] px-1.5 sm:px-2 py-0.5 rounded-xl font-extrabold text-[10px] sm:text-xs flex flex-col items-center justify-center border transition-all touch-none select-none ${
                    batchFarmMode
                      ? 'bg-emerald-500/90 text-stone-950 border-emerald-200 shadow-[0_2px_10px_rgba(16,185,129,0.5)]'
                      : 'bg-stone-900/75 text-stone-200 border-white/20 hover:bg-stone-800/85'
                  }`}>
                  <span className="leading-tight">
                    {batchFarmMode ? 'Multi' : '1x Plot'}
                  </span>
                  <span className="text-[9px] opacity-85 leading-none">
                    {showTouchControls
                      ? batchFarmMode
                        ? 'Batch ON'
                        : 'Single'
                      : batchFarmMode
                        ? '[B] Field'
                        : '[B] 1x'}
                  </span>
                </button>
              )}
            </div>
          )}

        {/* === MODERN MOBILE TWO-THUMB TOUCH CONTROLS (Gated strictly on useTouchMode) === */}
        {showTouchControls &&
          gameState.status === 'PLAYING' &&
          !isScenePaused && (
            <div className="absolute inset-0 z-30 pointer-events-none">
              {/* Bottom-Left: Responsive Floating Analog Joystick (>= 32px left-8 safe zone) */}
              <FloatingStick
                touch={touchRef}
                radius={getConfig('stickRadiusPx')}
                axis="xy"
                className="left-8 w-[calc(34%-32px)] max-w-[144px] h-[36%] max-h-[144px] min-h-[112px] [@media(max-height:450px)]:max-h-[124px]"
                style={{
                  bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
                }}
              />

              {/* Bottom-Right: Ergonomic Action Cluster (Jump, Tractor/Horse, Action — scales cleanly in portrait & landscape) */}
              <div
                className="absolute right-8 flex flex-col items-end gap-2 [@media(max-height:450px)]:gap-1.5"
                style={{
                  bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
                }}>
                {hud.mountMode === 'foot' && (
                  <TapButton
                    touch={touchRef}
                    name="jump"
                    ariaLabel="Jump"
                    testId="touch-jump-btn"
                    className="w-[48px] h-[48px] sm:w-[54px] sm:h-[54px] [@media(max-height:450px)]:w-[46px] [@media(max-height:450px)]:h-[46px] rounded-full border-2 border-sky-200/90 bg-sky-600/80 backdrop-blur-sm text-white font-extrabold text-[10px] leading-tight flex flex-col items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.45)] shrink-0">
                    <span className="text-xs leading-none">&#9650;</span>
                    <span>JUMP</span>
                  </TapButton>
                )}

                <div className="flex flex-nowrap justify-end items-end gap-2.5 sm:gap-3">
                  <TapButton
                    touch={touchRef}
                    name="tractor"
                    ariaLabel={
                      hud.mountMode !== 'foot'
                        ? 'Exit Tractor'
                        : 'Enter Tractor'
                    }
                    testId="touch-tractor-btn"
                    className={`w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] [@media(max-height:450px)]:w-[48px] [@media(max-height:450px)]:h-[48px] rounded-full border-2 backdrop-blur-sm font-extrabold text-[10px] leading-tight flex flex-col items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.45)] shrink-0 ${
                      hud.mountMode !== 'foot'
                        ? 'bg-rose-600/85 border-rose-200 text-white'
                        : hud.nearTractor
                          ? 'bg-amber-400/90 border-white text-stone-950'
                          : 'bg-stone-900/75 border-white/40 text-amber-100'
                    }`}>
                    <Gamepad size={12} className="mb-0.5 opacity-90" />
                    <span className="leading-none">{rideButtonTopLabel}</span>
                    <span className="text-[8px] opacity-90 leading-tight">
                      {rideButtonSubLabel}
                    </span>
                  </TapButton>

                  <TapButton
                    touch={touchRef}
                    name="action"
                    ariaLabel={
                      hud.nearbyPrompt.kind === 'rescueVillager'
                        ? 'Help NPC'
                        : 'Farm Action'
                    }
                    testId="touch-action-btn"
                    className={`w-[64px] h-[64px] sm:w-[72px] sm:h-[72px] [@media(max-height:450px)]:w-[58px] [@media(max-height:450px)]:h-[58px] rounded-full border-2 backdrop-blur-sm font-extrabold text-[10px] sm:text-[11px] leading-tight flex flex-col items-center justify-center text-center px-1 shrink-0 ${
                      hud.nearbyPrompt.kind === 'rescueVillager'
                        ? 'text-white border-amber-100 bg-gradient-to-b from-rose-500 to-red-700 shadow-[0_8px_24px_rgba(239,68,68,0.65)] animate-pulse'
                        : tutorialActionReady
                          ? 'text-stone-950 border-white ring-4 ring-amber-300/90 bg-gradient-to-b from-amber-300 to-emerald-400 shadow-[0_0_26px_rgba(250,204,21,0.9)] animate-pulse'
                          : 'text-white border-emerald-200 bg-gradient-to-b from-emerald-500/90 to-emerald-700/90 shadow-[0_8px_24px_rgba(0,0,0,0.5)]'
                    }`}>
                    <Zap size={16} />
                    <span>{hud.actionHint}</span>
                  </TapButton>
                </div>
              </div>
            </div>
          )}

        {/* Desktop Jump Button + Guided Tutorial Action CTA + Non-blocking Shortcut Strip (hidden when touch controls active) */}
        {gameState.status === 'PLAYING' &&
          !isScenePaused &&
          !showTouchControls && (
            <>
              {tutorialActionReady && (
                <button
                  type="button"
                  data-testid="desktop-tutorial-action-btn"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    touchRef.current.taps.action =
                      (touchRef.current.taps.action ?? 0) + 1;
                  }}
                  className="pointer-events-auto absolute bottom-16 right-4 z-30 px-4 py-2 min-h-[44px] rounded-full bg-gradient-to-r from-amber-300 to-emerald-400 hover:from-amber-200 hover:to-emerald-300 text-stone-950 font-extrabold text-xs sm:text-sm border-2 border-white ring-4 ring-amber-300/80 shadow-[0_0_22px_rgba(250,204,21,0.85)] animate-pulse">
                  PRESS SPACE · {hud.actionHint}
                </button>
              )}
              {hud.mountMode === 'foot' && (
                <button
                  type="button"
                  data-testid="desktop-jump-btn"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    touchRef.current.taps.jump =
                      (touchRef.current.taps.jump ?? 0) + 1;
                  }}
                  className="pointer-events-auto absolute bottom-3 right-4 z-30 px-4 py-2 min-h-[42px] rounded-full bg-sky-600/85 hover:bg-sky-500 active:bg-sky-700 backdrop-blur-md border-2 border-sky-200/90 text-white font-extrabold text-xs shadow-lg transition-colors">
                  &#9650; JUMP [Shift]
                </button>
              )}
              <div className="absolute bottom-2.5 left-3 z-20 pointer-events-none hidden lg:block">
                <div className="px-3 py-1 rounded-full bg-stone-950/55 backdrop-blur-md border border-white/15 text-[11px] text-amber-100/90 shadow">
                  WASD Move · Shift Jump · Drag Look · Space {hud.actionHint} · E{' '}
                  {hud.mountMode !== 'foot' ? 'Exit Tractor' : 'Tractor'} · M
                  Market
                </div>
              </div>
            </>
          )}
      </div>
      )}

      {/* === AON GAMES BRANDED LOADING SCREEN === */}
      {!isLoaded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-stone-950 via-stone-900 to-amber-950 p-4"
          data-testid="loading-screen">
          <div className="w-full max-w-lg bg-stone-900/95 border-2 border-amber-500/60 rounded-2xl p-5 [@media(max-height:450px)]:p-3 shadow-2xl flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-2">
            <div className="px-3 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-bold tracking-widest uppercase">
              {THEME.studioName}
            </div>
            <FarmingBannerArt />
            <h1
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-extrabold text-amber-300 tracking-wide text-center leading-tight"
              style={{fontFamily: THEME.displayFontFamily}}>
              {THEME.gameTitle}
            </h1>
            <div className="w-full flex flex-col gap-1">
              <div className="w-full h-3 rounded-full bg-stone-800 border border-amber-500/40 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-100"
                  style={{width: `${loadProgress}%`}}
                />
              </div>
              <div className="flex justify-between text-[11px] text-amber-200/80 font-semibold">
                <span>Preparing valley fields, godam, orchards &amp; weather...</span>
                <span>{loadProgress}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === EXPANDED INTERACTIVE VALLEY MAP MODAL (Zoom In / Zoom Out / Find Tariq) === */}
      {isExpandedMapOpen && gameState.status === 'PLAYING' && (
        <SafeWidgetBoundary>
          <ExpandedValleyMapModal
            playerPoseRef={playerPoseRef}
            playerLevel={gameState.level}
            guardCatStates={guardCatStates}
            onClose={() => {
              gameAudio.playCrispClick();
              setIsExpandedMapOpen(false);
            }}
          />
        </SafeWidgetBoundary>
      )}

      {/* === DESI CHAKKI PROCESSING MILL MODAL (Unlocks at Level 14) === */}
      {isMillOpen && gameState.status === 'PLAYING' && (
        <div
          className="fixed inset-0 z-50 bg-black/85 overflow-y-auto touch-auto"
          role="dialog"
          aria-modal="true"
          data-playground-modal="true"
          data-testid="processing-mill-modal">
          <div className="min-h-full flex flex-col items-center p-2 sm:p-4">
            <div className="m-auto w-full max-w-xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-stone-900 border-2 border-amber-400/75 rounded-2xl p-3.5 sm:p-5 [@media(max-height:450px)]:p-3 flex flex-col gap-2.5 sm:gap-3 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-700 pb-2">
                <div>
                  <h2
                    className="text-xl sm:text-2xl font-extrabold text-amber-300 leading-tight"
                    style={{fontFamily: THEME.displayFontFamily}}>
                    Desi Chakki Processing Mill
                  </h2>
                  <p className="text-[11px] sm:text-xs text-amber-100/80 [@media(max-height:450px)]:hidden">
                    Turn raw harvests &amp; milk into premium processed goods for
                    higher market value!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsMillOpen(false);
                  }}
                  className="px-3 py-1.5 min-h-[36px] rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-xs">
                  Close
                </button>
              </div>

              {millBanner && (
                <div className="px-3 py-1.5 rounded-lg bg-emerald-950/90 border border-emerald-400/50 text-emerald-200 text-xs font-semibold text-center">
                  {millBanner}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CRAFTING_RECIPES.map((recipe) => {
                  const canCraft = recipe.inputs.every(
                    (inp) => inventory[inp.itemId] >= inp.qty,
                  );
                  const ownedOut = inventory[recipe.outputId];
                  const sellVal = MARKET_VALUE_MAP[recipe.outputId];
                  return (
                    <div
                      key={recipe.id}
                      className="flex flex-col justify-between gap-2 p-2.5 rounded-xl bg-stone-800/90 border border-stone-700">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                              style={{backgroundColor: recipe.accentHex}}
                            />
                            <span className="font-bold text-xs sm:text-sm text-amber-50 truncate">
                              {recipe.outputName}
                            </span>
                          </div>
                          <span className="text-[11px] font-bold text-emerald-300 shrink-0">
                            {sellVal} {THEME.currencyUnit}
                          </span>
                        </div>
                        <div className="text-[11px] text-amber-200/85 mt-1">
                          Needs:{' '}
                          {recipe.inputs.map((inp, idx) => (
                            <span key={inp.itemId}>
                              {idx > 0 ? ' + ' : ''}
                              <strong
                                className={
                                  inventory[inp.itemId] >= inp.qty
                                    ? 'text-emerald-300'
                                    : 'text-rose-300'
                                }>
                                {inp.label} ({inventory[inp.itemId]})
                              </strong>
                            </span>
                          ))}
                        </div>
                        <div className="text-[10px] text-stone-300 mt-0.5">
                          In Bag: <strong className="text-white">{ownedOut}</strong> · +
                          {recipe.xpReward} XP
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canCraft}
                        onClick={() => handleCraftRecipe(recipe)}
                        className={`w-full min-h-[38px] px-3 py-1.5 rounded-lg font-extrabold text-xs transition-colors ${
                          canCraft
                            ? 'bg-amber-400 hover:bg-amber-300 text-stone-950 shadow'
                            : 'bg-stone-700/60 text-stone-500 cursor-not-allowed'
                        }`}>
                        Craft +{recipe.outputQty}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === FARM MARKET SELECTIVE SELL MODAL === */}
      {isMarketOpen && gameState.status === 'PLAYING' && (
        <div
          className="fixed inset-0 z-50 bg-black/85 overflow-y-auto touch-auto"
          role="dialog"
          aria-modal="true"
          data-playground-modal="true"
          data-testid="farm-market-modal">
          <div className="min-h-full flex flex-col items-center p-2 sm:p-4">
            <div className="m-auto w-full max-w-2xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-stone-900 border-2 border-amber-400/75 rounded-2xl p-3.5 sm:p-5 [@media(max-height:450px)]:p-3 flex flex-col gap-2.5 sm:gap-3 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-700 pb-2">
                <div>
                  <h2
                    className="text-xl sm:text-2xl font-extrabold text-amber-300 leading-tight"
                    style={{fontFamily: THEME.displayFontFamily}}>
                    {marketLocation === 'bazaar'
                      ? 'Grand Desi Bazaar (+25% Bonus)'
                      : marketLocation === 'harbor'
                        ? 'Bandargah Boat Shop (+15% Bonus)'
                        : 'Farm Market Stall'}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-amber-100/80 [@media(max-height:450px)]:hidden">
                    {marketLocation === 'bazaar'
                      ? `Sell harvests, fruits, dairy, fish & crafted goods in the Grand Desi Bazaar for +25% bonus ${THEME.currencyUnit}!`
                      : marketLocation === 'harbor'
                        ? `Sell harvests, fruits, milk & eggs directly to arriving harbor boats for +15% bonus ${THEME.currencyUnit}!`
                        : `Select any harvested crop, fruit, milk, eggs, fish, or crafted goods to sell for ${THEME.currencyUnit}.`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/25 border border-amber-400/50 text-amber-200 font-extrabold text-xs sm:text-sm">
                    {coins} {THEME.currencyUnit}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setIsMarketOpen(false);
                    }}
                    className="px-3 py-1.5 min-h-[36px] rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-xs">
                    Close
                  </button>
                </div>
              </div>

              {marketBanner && (
                <div className="px-3 py-1.5 rounded-lg bg-emerald-950/90 border border-emerald-400/50 text-emerald-200 text-xs font-semibold text-center">
                  {marketBanner}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {MARKET_CATALOG.map((item) => {
                  const qty = inventory[item.id];
                  const unitPrice = getActiveUnitValue(item.id);
                  const rowTotal = qty * unitPrice;
                  const isChecked = selectedMarketItems[item.id] && qty > 0;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                        isChecked
                          ? 'bg-emerald-950/55 border-emerald-400/70'
                          : 'bg-stone-800/90 border-stone-700'
                      }`}>
                      <button
                        type="button"
                        disabled={qty <= 0}
                        onClick={() => handleToggleMarketItem(item.id)}
                        className="flex items-start gap-2 min-w-0 text-left disabled:opacity-60">
                        <span
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center text-[10px] font-black shrink-0 ${
                            isChecked
                              ? 'bg-emerald-400 border-emerald-200 text-stone-950'
                              : 'bg-stone-900 border-stone-500 text-transparent'
                          }`}>
                          ✓
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                              style={{backgroundColor: item.accentHex}}
                            />
                            <span className="font-bold text-xs sm:text-sm text-amber-50 truncate">
                              {item.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-amber-200/85 mt-0.5">
                            Qty: <strong className="text-white">{qty}</strong> ·{' '}
                            {unitPrice} {THEME.currencyUnit}/ea · Total:{' '}
                            <strong className="text-emerald-300">
                              {rowTotal}
                            </strong>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={qty <= 0}
                          onClick={() => handleSellItem(item.id, 1)}
                          className={`px-2 py-1.5 min-h-[36px] rounded-lg font-bold text-[11px] transition-colors ${
                            qty > 0
                              ? 'bg-amber-400 hover:bg-amber-300 text-stone-950'
                              : 'bg-stone-700/60 text-stone-500 cursor-not-allowed'
                          }`}>
                          Sell 1
                        </button>
                        <button
                          type="button"
                          disabled={qty <= 0}
                          onClick={() => handleSellItem(item.id, qty)}
                          className={`px-2 py-1.5 min-h-[36px] rounded-lg font-bold text-[11px] transition-colors ${
                            qty > 0
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                              : 'bg-stone-700/60 text-stone-500 cursor-not-allowed'
                          }`}>
                          All
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-700">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-100/85">
                  {([1, 2, 3] as const).map((fid) => {
                    const f = fields[fid];
                    return (
                      <span
                        key={fid}
                        className={`px-2 py-0.5 rounded-md border ${
                          f.unlocked
                            ? 'bg-emerald-900/50 border-emerald-500/40 text-emerald-200'
                            : 'bg-stone-800 border-amber-500/40 text-amber-300'
                        }`}>
                        F{fid}:{' '}
                        {f.unlocked ? `Lv.${f.level}` : `${f.unlockCost} Coins`}
                      </span>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={selectedValue <= 0}
                    onClick={handleSellSelectedItems}
                    className={`px-3 py-2 min-h-[40px] rounded-xl font-extrabold text-xs sm:text-sm transition-colors ${
                      selectedValue > 0
                        ? 'bg-amber-400 hover:bg-amber-300 text-stone-950 shadow'
                        : 'bg-stone-700 text-stone-400 cursor-not-allowed'
                    }`}>
                    Sell Selected (+{selectedValue})
                  </button>
                  <button
                    type="button"
                    disabled={totalBagItems <= 0}
                    onClick={handleSellAllInventory}
                    className={`px-3 py-2 min-h-[40px] rounded-xl font-extrabold text-xs sm:text-sm transition-colors ${
                      totalBagItems > 0
                        ? 'bg-emerald-400 hover:bg-emerald-300 text-stone-950 shadow'
                        : 'bg-stone-700 text-stone-400 cursor-not-allowed'
                    }`}>
                    Sell All (+{totalBagValue})
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === START OVERLAY === */}
      {isLoaded &&
        gameState.status === 'START' &&
        !autoStartPending &&
        !isHowToPlayOpen && (
          <MenuOverlay tone="neutral" zIndex={40}>
            <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-stone-900 border-2 border-amber-500/70 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold tracking-widest uppercase [@media(max-height:450px)]:hidden">
                {THEME.studioName}
              </span>
              <h1
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-extrabold text-amber-300 text-center leading-tight"
                style={{fontFamily: THEME.displayFontFamily}}>
                {getConfig('title')}
              </h1>
              <p className="text-amber-100/90 text-xs sm:text-sm text-center line-clamp-2">
                Join <strong>{THEME.heroName}</strong> in a 5x sunlit valley:
                farm 3 fields, tend orchards &amp; animals, craft at the Chakki
                Mill, fish at Bandargah &amp; unlock the Grand Desi Bazaar at
                Lv.20!
              </p>

              <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={initGame}
                  autoFocus
                  data-testid="start-button"
                  className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-stone-950 font-extrabold text-base sm:text-lg [@media(max-height:450px)]:text-sm transition-colors flex items-center justify-center gap-2 shadow-lg">
                  <Play size={20} />
                  {hasSavedEstate
                    ? `CONTINUE (LV.${gameState.level})`
                    : 'START HARVEST'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setHowToPlaySource('start');
                    setIsHowToPlayOpen(true);
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-100 border border-amber-500/40 font-bold text-sm sm:text-base [@media(max-height:450px)]:text-sm transition-colors flex items-center justify-center gap-2">
                  <Info size={18} />
                  How to Play
                </button>
              </div>
            </div>
          </MenuOverlay>
        )}

      {/* === GAME MENU / SETTINGS OVERLAY (Separate Music/Song vs. Game & Environment SFX Toggles) === */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-stone-900 border-2 border-amber-500/70 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2
              className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-extrabold text-amber-300 leading-tight"
              style={{fontFamily: THEME.displayFontFamily}}>
              Game Menu &amp; Audio
            </h2>

            {/* ONLY Resume is full-width */}
            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setConfirmNewGame(false);
                setIsGameMenuOpen(false);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-extrabold text-base [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 shadow">
              <Play size={18} />
              Resume
            </button>

            {/* Explicit Save Game confirmation toast with live timestamp */}
            {saveConfirmText && (
              <div
                data-testid="save-game-confirmation"
                className="w-full px-3 py-1.5 rounded-xl bg-emerald-950/90 border border-emerald-400/65 text-emerald-200 font-bold text-xs text-center">
                {saveConfirmText}
              </div>
            )}

            {/* ALL secondary buttons in compact grid (2-col normal, 4-col short-landscape so <= 3 rows total) */}
            <div className="w-full grid grid-cols-2 [@media(max-height:450px)]:grid-cols-4 gap-2 [@media(max-height:450px)]:gap-1.5">
              {/* Explicit Save Game button (saves immediately to localStorage + URL hash with confirmation) */}
              <button
                type="button"
                data-testid="save-game-btn"
                onClick={handleManualSaveGame}
                className="min-h-[48px] px-2.5 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/70 text-emerald-100 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow">
                <Trophy size={15} />
                <span>Save Game</span>
              </button>

              {/* Safe 2-Tap New Game button (prevents accidental save wipe, launches fresh Desi Harvest intro) */}
              <button
                type="button"
                data-testid="new-game-btn"
                onClick={() => {
                  gameAudio.playCrispClick();
                  if (!confirmNewGame) {
                    setConfirmNewGame(true);
                  } else {
                    setIsGameMenuOpen(false);
                    setConfirmNewGame(false);
                    startRun(1, 0, true);
                  }
                }}
                className={`min-h-[48px] px-2.5 py-2 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 ${
                  confirmNewGame
                    ? 'bg-rose-600 hover:bg-rose-500 border-white text-white animate-pulse'
                    : 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/50 text-amber-100'
                }`}>
                <RotateCw size={15} />
                {confirmNewGame ? 'Confirm New?' : 'New Game'}
              </button>

              {/* Replay Full 25s Aerial Valley Intro anytime */}
              <button
                type="button"
                data-testid="watch-intro-btn"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  setIsGameMenuOpen(false);
                  setConfirmNewGame(false);
                  setDroneCamActive(false);
                  setOpeningCaption({
                    title: 'Royal Garden & Giant Ferris Wheel',
                    subtitle: 'Sweeping across the 5x Desi Harvest valley...',
                    progress: 0,
                    mode: 'full',
                  });
                  setIntroMode('full');
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/60 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <Play size={15} />
                <span>Watch Intro</span>
              </button>
              {/* Toggle 1: Background Music / Song (completely stops song when OFF) */}
              <button
                type="button"
                data-testid="toggle-music-btn"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setMusicMuted((m) => !m);
                }}
                className={`min-h-[48px] px-2.5 py-2 rounded-xl border font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 text-center leading-tight ${
                  !musicMuted
                    ? 'bg-amber-500/25 border-amber-400/60 text-amber-100'
                    : 'bg-stone-800 hover:bg-stone-700 border-stone-600 text-stone-300'
                }`}>
                {musicMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>Music/Song: {musicMuted ? 'OFF' : 'ON'}</span>
              </button>

              {/* Toggle 2: Game & Environment Sounds (animals, wind, rain, river, tractor, tools) */}
              <button
                type="button"
                data-testid="toggle-sfx-btn"
                onClick={() => {
                  const nextMuted = gameAudio.toggleMute();
                  setSfxMuted(nextMuted);
                  if (!nextMuted) gameAudio.playBirdChirp();
                }}
                className={`min-h-[48px] px-2.5 py-2 rounded-xl border font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 text-center leading-tight ${
                  !sfxMuted
                    ? 'bg-emerald-600/30 border-emerald-400/60 text-emerald-100'
                    : 'bg-stone-800 hover:bg-stone-700 border-stone-600 text-stone-300'
                }`}>
                {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>World SFX: {sfxMuted ? 'OFF' : 'ON'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setHowToPlaySource('pause');
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-amber-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <Info size={15} />
                How to Play
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setAssistOn((a) => !a);
                }}
                className={`min-h-[48px] px-3 py-2 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 ${
                  assistOn
                    ? 'bg-emerald-600/35 border-emerald-400 text-emerald-100'
                    : 'bg-stone-800 hover:bg-stone-700 border-stone-600 text-amber-100'
                }`}>
                <Gamepad size={15} />
                Assist: {assistOn ? 'On' : 'Off'}
              </button>

              {/* TEMPORARY TRAILER DRONE CAM toggle (closes menu & starts clean aerial camera) */}
              <button
                type="button"
                data-testid="toggle-drone-cam-btn"
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  setDroneCamActive((prev) => {
                    const next = !prev;
                    if (next) {
                      setDroneAutoTour(true);
                      setIsGameMenuOpen(false);
                    }
                    return next;
                  });
                }}
                className={`min-h-[48px] px-2.5 py-2 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 ${
                  droneCamActive
                    ? 'bg-sky-500/35 border-sky-300 text-sky-100'
                    : 'bg-stone-800 hover:bg-stone-700 border-sky-400/50 text-sky-200'
                }`}>
                <Zap size={15} />
                Drone Cam: {droneCamActive ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  persistCurrentEstate(true, false);
                  setIsGameMenuOpen(false);
                  setConfirmNewGame(false);
                  setIsHowToPlayOpen(false);
                  setDroneCamActive(false);
                  setGameState((prev) => ({...prev, status: 'START'}));
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl bg-rose-900/70 hover:bg-rose-800 border border-rose-500/50 text-rose-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5">
                <Home size={15} />
                Save &amp; Menu
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* === HOW TO PLAY OVERLAY === */}
      {isHowToPlayOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 overflow-y-auto touch-auto"
          role="dialog"
          aria-modal="true"
          data-playground-modal="true">
          <div className="min-h-full flex flex-col items-center p-4">
            <div className="m-auto w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto bg-stone-900 border-2 border-amber-400/70 rounded-2xl p-5 [@media(max-height:450px)]:p-3 flex flex-col gap-3 [@media(max-height:450px)]:gap-2 shadow-2xl">
              <h2
                className="text-2xl [@media(max-height:450px)]:text-xl font-extrabold text-amber-300 text-center leading-tight"
                style={{fontFamily: THEME.displayFontFamily}}>
                How to Play
              </h2>
              <ul className="text-xs sm:text-sm text-amber-50/90 space-y-1.5 list-disc pl-4">
                <li>
                  <strong>Move &amp; Camera:</strong>{' '}
                  {isMobile
                    ? 'Left joystick moves/steers; drag open screen space to look around.'
                    : 'WASD / Arrows move; drag screen (or Q/R) to look around.'}
                </li>
                <li>
                  <strong>Step-by-Step Levels 1–20:</strong> Begin at{' '}
                  <strong>Level 1</strong> with your Farmhouse &amp; Field 1.
                  Unlock Field 2 at <strong>Lv.2</strong>, Cows (Milk) at{' '}
                  <strong>Lv.3</strong>, Farmhouse Sleep at{' '}
                  <strong>Lv.4</strong>, Chickens (Eggs) at{' '}
                  <strong>Lv.5</strong>, Orchard / Baagh at{' '}
                  <strong>Lv.6</strong>, Sheep at <strong>Lv.7</strong>,{' '}
                  <strong>Red Farm Tractor Driving</strong> at{' '}
                  <strong>Lv.8</strong>, Field 3 at <strong>Lv.9</strong>,
                  Beach, Bandargah Boat Shop &amp; Fishing at{' '}
                  <strong>Lv.10</strong>, the{' '}
                  <strong>Desi Chakki Processing Mill</strong> at{' '}
                  <strong>Lv.14</strong>, the leafy-hedged{' '}
                  <strong>Royal Mango, Flower &amp; Lake Garden</strong> at{' '}
                  <strong>Lv.15</strong>, the Northern{' '}
                  <strong>Mountain Mining Tunnel</strong> at{' '}
                  <strong>Lv.18</strong>, and the lantern-lit West{' '}
                  <strong>Grand Desi Bazaar (+25% bonus)</strong>,{' '}
                  <strong>Chai Dhaba</strong> &amp; <strong>Chaupal</strong> at{' '}
                  <strong>Lv.20</strong>, plus the sealed{' '}
                  <strong>Ancient Mystery Ruins</strong> after{' '}
                  <strong>Lv.20</strong> for{' '}
                  <strong>
                    {MYSTERY_UNLOCK_COST.toLocaleString()} {THEME.currencyUnit}
                  </strong>
                  !
                </li>
                <li>
                  <strong>Walkable Homes, Desi Godam &amp; Field Defense:</strong>{' '}
                  Walk inside your Farmhouse and the{' '}
                  <strong>Desi Godam &amp; Dairy Farm</strong> along the front
                  dirt path, follow the clear open paths to the Cow Shed,
                  Chicken Coop, Sheep Pen &amp; Beach, and protect your crops!
                </li>
                <li>
                  <strong>Controls &amp; Jump:</strong>{' '}
                  {isMobile
                    ? 'Move with the bottom-left joystick, Jump with JUMP, drag open screen to look around.'
                    : 'WASD to move, Shift/J or JUMP button to jump, drag screen to look around.'}
                </li>
                <li>
                  <strong>Batch Multi-Plot Farming (Lv.2+) &amp; Farmhands:</strong>{' '}
                  Starting at Level 2, toggle <strong>Multi / 1x</strong> (or
                  press <strong>B</strong>) on the tool bar to plow, sow, water,
                  or harvest multiple nearby field tiles together alongside
                  active field-working farming NPCs!
                </li>
                <li>
                  <strong>5-Min Day / 4-Min Night &amp; Light Rain:</strong>{' '}
                  Enjoy 5-minute sunlit days and 4-minute lantern-lit nights
                  with occasional light rain, morning rooster crowing, and
                  natural animal sounds even with Background Song OFF!
                </li>
                <li>
                  <strong>Levels 1–20+ &amp; Audio:</strong> Level up by
                  harvesting, selling at the Farm Market (<strong>M</strong>),
                  and unlocking upgrades. Toggle Background Song and realistic
                  World SFX independently in Menu!
                </li>
              </ul>
              <button
                type="button"
                autoFocus
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(false);
                  if (howToPlaySource === 'pause') {
                    setIsGameMenuOpen(true);
                  }
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-base shadow">
                Back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === LEVEL 20 MASTER FARMER VICTORY OVERLAY (Allows continuing endlessly to Lv.21+) === */}
      {gameState.status === 'VICTORY' && (
        <MenuOverlay tone="victory" zIndex={40}>
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-stone-900 border-2 border-amber-400/80 rounded-2xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <Trophy
              size={34}
              className="text-amber-300 [@media(max-height:450px)]:hidden"
            />
            <h2
              className="text-3xl [@media(max-height:450px)]:text-2xl font-extrabold text-amber-300 text-center leading-tight"
              style={{fontFamily: THEME.displayFontFamily}}>
              Master Farmer {THEME.heroName} — Lv.{gameState.level}!
            </h2>
            <p className="text-emerald-100 text-sm text-center">
              The <strong>Grand Desi Bazaar</strong> and full valley freedom are
              now unlocked with{' '}
              <strong>
                {gameState.score} {THEME.currencyUnit}
              </strong>{' '}
              earned! Explore freely past Lv.20+ or start fresh.
            </p>
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => {
                  gameAudio.playConfirmSelect();
                  runWonRef.current = false;
                  setGameState((prev) => ({...prev, status: 'PLAYING'}));
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg">
                <Play size={18} />
                CONTINUE (LV.20+)
              </button>
              <button
                type="button"
                onClick={resetGame}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg">
                <RotateCw size={18} />
                PLAY AGAIN
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
}
