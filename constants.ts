import type {FieldId, ProduceItemId} from './types';
import {MusicTrack} from './utils/helper';

/** Milestone Farmer Level for celebration (progression continues endlessly past 20+). */
export const MILESTONE_MASTER_LEVEL = 20;

/** Full real-time Day/Night cycle length: 9 minutes = 540s (5 min Day + 4 min Night). */
export const DAY_DURATION_SEC = 300; // 5 minutes
export const NIGHT_DURATION_SEC = 240; // 4 minutes
export const DAY_NIGHT_CYCLE_SEC = DAY_DURATION_SEC + NIGHT_DURATION_SEC; // 540s
export const DAY_FRACTION = DAY_DURATION_SEC / DAY_NIGHT_CYCLE_SEC; // 5/9 (~0.5556)

/** Unlock price (virtual Farm Coins) for the Ancient Mystery Ruins (after Level 20). */
export const MYSTERY_UNLOCK_COST = 20000;

/** Exact step-by-step feature unlock levels (1 -> 2 -> 3 ... -> 20+). */
export const LEVEL_UNLOCKS = {
  field2: 2,
  cow: 3,
  sleep: 4,
  chicken: 5,
  orchard: 6,
  sheep: 7,
  tractor: 8,
  field3: 9,
  beachAndFishing: 10,
  processingMill: 14,
  royalGarden: 15,
  circularBagh: 16,
  mountainMine: 18,
  desiBazaar: 20,
  mysterySite: 20,
} as const;

/** Clear milestone rewards & unlocks across Levels 1 to 20. */
export const LEVEL_MILESTONES: Record<number, string> = {
  1: 'Farmhouse & Field 1 (Vegetables)',
  2: 'Field 2 (Wheat / Gandum) Available',
  3: 'Cow Shed & 2 Forest Guard Cats Mission Unlocked!',
  4: 'Farmhouse Sleep Unlocked (Skip to Dawn)',
  5: 'Chicken Coop Unlocked (Eggs / Ande!)',
  6: 'Scenic Orchard / Baagh Unlocked (Fruit Trees!)',
  7: 'Sheep Pen Unlocked',
  8: 'Red Farm Tractor Driving Unlocked!',
  9: 'Field 3 (Corn & Sugarcane) Available',
  10: 'Beach, Bandargah Pier & Fishing Unlocked!',
  11: 'Fertile Valley Bonus (+Yield)',
  12: 'Master Angler Fishing Bonus',
  13: 'Orchard Harvest Mastery',
  14: 'Desi Chakki Processing Mill Unlocked!',
  15: 'Royal Mango, Flower & Lake Garden Unlocked!',
  16: 'Circular Fruit Bagh Unlocked!',
  17: 'Valley Prosperity Milestone',
  18: 'Mountain Mining Tunnel Unlocked!',
  19: 'Grand Zamindar Final Trial',
  20: 'Desi Bazaar & Full Valley Freedom Unlocked!',
};

/** Progressively harder step-by-step XP curve from Level 1 (approachable) to Level 20+ (challenging). */
export function getXpForNextLevel(level: number): number {
  const lv = Math.max(1, level);
  const lateBoost = lv > 5 ? (lv - 5) * (lv - 5) * 9 : 0;
  return 125 + (lv - 1) * 90 + lateBoost;
}

/** Cinematic camera viewpoints for Level-Up & Feature Unlock Cutscenes. */
export interface LevelCutscenePreset {
  title: string;
  subtitle: string;
  cameraPos: [number, number, number] | null;
  lookAt: [number, number, number] | null;
  celebratePos: [number, number, number] | null;
}

export const LEVEL_CUTSCENE_PRESETS: Record<number, LevelCutscenePreset> = {
  2: {
    title: 'Field 2 (Wheat / Gandum) Available!',
    subtitle: 'Unlock the Wheat Field beside Field 1 to expand your harvests.',
    cameraPos: [12, 10.5, 22],
    lookAt: [2, 0.8, 14],
    celebratePos: [2.2, 1.5, 5.2],
  },
  3: {
    title: 'Cow Shed & 2 Forest Guard Cats Unlocked!',
    subtitle: 'Feed cows for Milk & catch 2 Forest Cats (marked on your map) to release onto your fields and guard crops from rats!',
    cameraPos: [-22, 8.5, -10],
    lookAt: [-34, 1.5, -18],
    celebratePos: [-30.6, 1.8, -18],
  },
  4: {
    title: 'Farmhouse Sleep Unlocked!',
    subtitle: 'Step inside your Farmhouse bed or verandah cot to rest until morning.',
    cameraPos: [-5, 7.5, -4],
    lookAt: [-14, 2.2, -13],
    celebratePos: [-14, 2.0, -9.5],
  },
  5: {
    title: 'Chicken Coop & Eggs Unlocked!',
    subtitle: 'Follow the north dirt path behind the courtyard to feed hens and gather Fresh Eggs (Ande).',
    cameraPos: [-9, 8.5, -24],
    lookAt: [-17, 1.5, -35],
    celebratePos: [-17, 1.8, -30.5],
  },
  6: {
    title: 'Scenic Orchard (Baagh) Unlocked!',
    subtitle: 'Water & pick sweet Apples, Mangoes, Bananas & Oranges!',
    cameraPos: [21, 9.5, -8],
    lookAt: [11.5, 2.4, -16.5],
    celebratePos: [11.5, 2.5, -16.5],
  },
  7: {
    title: 'Sheep Pen Unlocked!',
    subtitle: 'Walk along the north pasture path to care for your woolly sheep flock.',
    cameraPos: [8, 8.5, -25],
    lookAt: [-1, 1.4, -35.5],
    celebratePos: [-1, 1.6, -31.0],
  },
  8: {
    title: 'Red Farm Tractor Unlocked!',
    subtitle: 'Press E / DRIVE beside the red Tractor to plow & harvest across the valley!',
    cameraPos: [12, 8.5, 3],
    lookAt: [4.5, 1.4, -6],
    celebratePos: [4.5, 2.0, -6],
  },
  9: {
    title: 'Field 3 (Corn & Sugarcane) Available!',
    subtitle: 'Cross the arched river bridge to unlock fertile Golden Corn (Makai) & Sugarcane (Ganna) plots.',
    cameraPos: [36, 11.5, 16],
    lookAt: [49, 1.0, 4],
    celebratePos: [44.5, 1.6, 4.6],
  },
  10: {
    title: 'Beach, Bandargah Pier & Fishing Unlocked!',
    subtitle: 'The south gate is open! Catch Fresh Fish & trade with harbor boats (+15%).',
    cameraPos: [-4, 12.5, 72],
    lookAt: [12, -1.0, 95],
    celebratePos: [12, 0.5, 93],
  },
  14: {
    title: 'Riverbank Desi Chakki Mill Unlocked!',
    subtitle: 'Visit the stone watermill on the farm-side riverbank (with its waterwheel spinning in the river!) to craft Flour, Mango Juice, Ghee & Jam!',
    cameraPos: [15.5, 9.0, 38.5],
    lookAt: [26.8, 2.2, 26.0],
    celebratePos: [21.6, 2.2, 26.0],
  },
  15: {
    title: 'Royal Garden & Giant Ferris Wheel Unlocked!',
    subtitle: 'The leafy-hedged Mango, Flower, Lake & Ferris Wheel Garden is now open!',
    cameraPos: [67, 14.5, 14],
    lookAt: [94, 5.5, 0],
    celebratePos: [74, 2.5, 0],
  },
  16: {
    title: 'Circular Fruit Bagh Unlocked!',
    subtitle: 'The single gate to the mountain-side Circular Fruit Bagh is open — enter and harvest Mangoes, Apples, Bananas & Oranges!',
    cameraPos: [56, 14.5, -69],
    lookAt: [86, 2.8, -84],
    celebratePos: [67.8, 2.8, -84],
  },
  18: {
    title: 'Mountain Mining Tunnel Unlocked!',
    subtitle: 'Head north to the mountain tunnel to mine valuable Mountain Ore alongside active miners!',
    cameraPos: [48, 12.5, -116],
    lookAt: [62, 3.2, -142],
    celebratePos: [62, 2.6, -138],
  },
  20: {
    title: 'Grand Desi Bazaar & Full Freedom Unlocked!',
    subtitle: 'All gates are open! Trade at +25% bonus & explore the entire 5x valley freely!',
    cameraPos: [-48, 13.5, 14],
    lookAt: [-82, 2.5, 0],
    celebratePos: [-62, 2.8, 0],
  },
};

export interface LevelObjectiveStep {
  label: string;
  done: boolean;
}

export interface LevelObjectiveInfo {
  title: string;
  briefing: string;
  steps: LevelObjectiveStep[];
  nextStepHint: string;
  allComplete: boolean;
}

/**
 * Computes clear, meaningful level objectives and actionable level-start briefing guidance for every level 1..20+.
 * Requires completing level tasks alongside XP so progression feels steady and rewarding.
 */
export function getLevelObjectiveInfo(
  level: number,
  tasks: {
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
  },
  waterLevel: number,
  villagerRescued: boolean,
  guardCatStates: readonly ('wild' | 'following' | 'guarding')[] = [
    'wild',
    'wild',
  ],
): LevelObjectiveInfo {
  const guardingCats = guardCatStates.filter((s) => s === 'guarding').length;
  const followingCats = guardCatStates.filter((s) => s === 'following').length;
  const lowWaterStep: LevelObjectiveStep[] =
    waterLevel <= 3
      ? [{label: 'Refill Water at River', done: false}]
      : [];

  let title = `Lv.${level} Mission`;
  let briefing =
    'Complete the steps below and earn XP to advance your valley estate.';
  let steps: LevelObjectiveStep[] = [];

  switch (level) {
    case 1:
      title = 'Lv.1 Farm Basics';
      briefing =
        'Walk south to Field 1: use Hoe (1) to plow, Seeds (2) to sow, Water (3) to irrigate (45s grow), Sickle (4) to harvest, then sell at the Farm Market!';
      steps = [
        {label: `Plow (${Math.min(tasks.plowed, 2)}/2)`, done: tasks.plowed >= 2},
        {label: `Sow (${Math.min(tasks.sowed, 2)}/2)`, done: tasks.sowed >= 2},
        {label: `Water (${Math.min(tasks.watered, 2)}/2)`, done: tasks.watered >= 2},
        {label: `Harvest (${Math.min(tasks.harvested, 2)}/2)`, done: tasks.harvested >= 2},
        {label: `Sell (${Math.min(tasks.sold, 1)}/1)`, done: tasks.sold >= 1},
      ];
      break;
    case 2:
      title = 'Lv.2 Guard & Grow';
      briefing =
        'Protect your fields by chasing away crop rats, harvest 4 ripe plots (unlock Field 2 Wheat for 350 Coins when ready!), and sell twice at the Farm Market.';
      steps = [
        {label: `Harvest (${Math.min(tasks.harvested, 4)}/4)`, done: tasks.harvested >= 4},
        {label: `Chase Rats (${Math.min(tasks.ratsScared, 1)}/1)`, done: tasks.ratsScared >= 1},
        {label: `Sell (${Math.min(tasks.sold, 2)}/2)`, done: tasks.sold >= 2},
      ];
      break;
    case 3:
      title = 'Lv.3 Dairy & 2 Guard Cats';
      briefing =
        'Follow the 2 orange Cat markers on your minimap north into the forest to catch both cats, bring them back and release them onto your fields so they guard crops from rats independently, and collect Fresh Milk at the Cow Shed (1m 30s)!';
      steps = [
        {
          label:
            guardingCats >= 2
              ? 'Guard Cats (2/2)'
              : followingCats > 0
                ? `Release Cats on Fields (${guardingCats}/2)`
                : `Catch Forest Cats (${guardingCats}/2)`,
          done: guardingCats >= 2,
        },
        {label: `Collect Milk (${Math.min(tasks.milkCollected, 1)}/1)`, done: tasks.milkCollected >= 1},
        {label: `Harvest (${Math.min(tasks.harvested, 4)}/4)`, done: tasks.harvested >= 4},
        {label: `Sell (${Math.min(tasks.sold, 2)}/2)`, done: tasks.sold >= 2},
      ];
      break;
    case 4:
      title = 'Lv.4 Farmhouse Rest';
      briefing =
        'Step inside your Farmhouse (Home) to Sleep until Dawn (instantly ripening watered crops!), then harvest 6 plots and sell twice at the Market.';
      steps = [
        {label: `Sleep at House (${Math.min(tasks.slept, 1)}/1)`, done: tasks.slept >= 1},
        {label: `Harvest (${Math.min(tasks.harvested, 6)}/6)`, done: tasks.harvested >= 6},
        {label: `Sell (${Math.min(tasks.sold, 2)}/2)`, done: tasks.sold >= 2},
      ];
      break;
    case 5:
      title = 'Lv.5 Chicken Coop';
      briefing =
        'Head north of your Farmhouse to feed hens at the Chicken Coop (1m 30s) and collect Fresh Eggs (Ande), plus harvest and sell produce.';
      steps = [
        {label: `Collect Eggs (${Math.min(tasks.eggsCollected, 1)}/1)`, done: tasks.eggsCollected >= 1},
        {label: `Harvest (${Math.min(tasks.harvested, 6)}/6)`, done: tasks.harvested >= 6},
        {label: `Sell (${Math.min(tasks.sold, 2)}/2)`, done: tasks.sold >= 2},
      ];
      break;
    case 6:
      title = 'Lv.6 Orchard (Baagh)';
      briefing =
        'Visit the Orchard (Baagh) east of your courtyard to pick ripe Apples, Mangoes, Bananas & Oranges (re-water trees to regrow in 2m) and sell your goods.';
      steps = [
        {label: `Pick Fruit (${Math.min(tasks.fruitsPicked, 2)}/2)`, done: tasks.fruitsPicked >= 2},
        {label: `Harvest (${Math.min(tasks.harvested, 6)}/6)`, done: tasks.harvested >= 6},
        {label: `Sell (${Math.min(tasks.sold, 2)}/2)`, done: tasks.sold >= 2},
      ];
      break;
    case 7:
      title = 'Lv.7 Sheep & Pest Watch';
      briefing =
        'Feed and care for the woolly flock at the North Sheep Pen (1m 30s), keep fields safe from rats (your Guard Cat helps!), and harvest 7 crops.';
      steps = [
        {label: `Care Sheep (${Math.min(tasks.sheepCared, 1)}/1)`, done: tasks.sheepCared >= 1},
        {label: `Chase Rats (${Math.min(tasks.ratsScared, 2)}/2)`, done: tasks.ratsScared >= 2},
        {label: `Harvest (${Math.min(tasks.harvested, 7)}/7)`, done: tasks.harvested >= 7},
      ];
      break;
    case 8:
      title = 'Lv.8 Farm Tractor';
      briefing =
        'Press E / DRIVE beside the red Farm Tractor to plow & harvest fields fast — then harvest 8 crops and sell twice at the Farm Market!';
      steps = [
        {label: `Drive Tractor (${Math.min(tasks.mountedVehicle, 1)}/1)`, done: tasks.mountedVehicle >= 1},
        {label: `Harvest (${Math.min(tasks.harvested, 8)}/8)`, done: tasks.harvested >= 8},
        {label: `Sell (${Math.min(tasks.sold, 2)}/2)`, done: tasks.sold >= 2},
      ];
      break;
    case 9:
      title = 'Lv.9 Riverside Corn & Cane';
      briefing =
        'Cross the arched river bridge east to unlock Field 3 for Golden Corn (Makai) & Sugarcane (Ganna), gather 9 harvests and 2 orchard fruits, and sell 3 times at the Market.';
      steps = [
        {label: `Harvest (${Math.min(tasks.harvested, 9)}/9)`, done: tasks.harvested >= 9},
        {label: `Pick Fruit (${Math.min(tasks.fruitsPicked, 2)}/2)`, done: tasks.fruitsPicked >= 2},
        {label: `Sell (${Math.min(tasks.sold, 3)}/3)`, done: tasks.sold >= 3},
      ];
      break;
    case 10:
      title = 'Lv.10 Beach & Fishing';
      briefing =
        'Follow the open south path down to the Sandy Beach & Bandargah Pier! Cast your line to catch 3 Fresh Fish and sell at the Boat Shop for +15% bonus.';
      steps = [
        {label: `Catch Fish (${Math.min(tasks.fishCaught, 3)}/3)`, done: tasks.fishCaught >= 3},
        {label: `Harvest (${Math.min(tasks.harvested, 8)}/8)`, done: tasks.harvested >= 8},
        {label: `Sell (${Math.min(tasks.sold, 3)}/3)`, done: tasks.sold >= 3},
      ];
      break;
    case 11:
      title = 'Lv.11 Field Defense';
      briefing =
        'Keep your expanding fields thriving — let your Guard Cat or Tariq chase 3 rats, harvest 10 crops, and pick 3 orchard fruits.';
      steps = [
        {label: `Chase Rats (${Math.min(tasks.ratsScared, 3)}/3)`, done: tasks.ratsScared >= 3},
        {label: `Harvest (${Math.min(tasks.harvested, 10)}/10)`, done: tasks.harvested >= 10},
        {label: `Pick Fruit (${Math.min(tasks.fruitsPicked, 3)}/3)`, done: tasks.fruitsPicked >= 3},
      ];
      break;
    case 12:
      title = 'Lv.12 Master Angler';
      briefing =
        'Catch 4 Fresh Fish at Bandargah Pier, collect Fresh Milk & Eggs from your animal pens, and trade 3 times to build your estate wealth.';
      steps = [
        {label: `Catch Fish (${Math.min(tasks.fishCaught, 4)}/4)`, done: tasks.fishCaught >= 4},
        {label: `Milk/Eggs (${Math.min(tasks.milkCollected + tasks.eggsCollected, 2)}/2)`, done: tasks.milkCollected + tasks.eggsCollected >= 2},
        {label: `Sell (${Math.min(tasks.sold, 3)}/3)`, done: tasks.sold >= 3},
      ];
      break;
    case 13:
      title = 'Lv.13 Jungle Rescue';
      briefing =
        'Venture north past the Forest Campground toward the Murky Lakes to rescue the villager from the stalking lion (tap HELP NPC!), plus harvest & sell.';
      steps = [
        {
          label: villagerRescued ? 'Villager Rescued' : 'Rescue Jungle NPC',
          done: villagerRescued,
        },
        {label: `Harvest (${Math.min(tasks.harvested, 10)}/10)`, done: tasks.harvested >= 10},
        {label: `Sell (${Math.min(tasks.sold, 3)}/3)`, done: tasks.sold >= 3},
      ];
      break;
    case 14:
      title = 'Lv.14 Chakki Mill Craft';
      briefing =
        'Head south along the farm-side riverbank beside the beach path to the Stone Watermill (Chakki) to craft 2 premium goods (Flour, Mango Juice, Desi Ghee or Jam), harvest 10 plots, and sell 3 times.';
      steps = [
        {label: `Craft Goods (${Math.min(tasks.crafted, 2)}/2)`, done: tasks.crafted >= 2},
        {label: `Harvest (${Math.min(tasks.harvested, 10)}/10)`, done: tasks.harvested >= 10},
        {label: `Sell (${Math.min(tasks.sold, 3)}/3)`, done: tasks.sold >= 3},
      ];
      break;
    case 15:
      title = 'Lv.15 Royal Garden';
      briefing =
        'The East Royal Garden & Giant Ferris Wheel are open! Pick 4 orchard fruits, craft 3 goods at the Chakki Mill, and sell 4 times.';
      steps = [
        {label: `Pick Fruit (${Math.min(tasks.fruitsPicked, 4)}/4)`, done: tasks.fruitsPicked >= 4},
        {label: `Craft (${Math.min(tasks.crafted, 3)}/3)`, done: tasks.crafted >= 3},
        {label: `Sell (${Math.min(tasks.sold, 4)}/4)`, done: tasks.sold >= 4},
      ];
      break;
    case 16:
      title = 'Lv.16 Circular Fruit Bagh';
      briefing =
        'Enter the newly unlocked Circular Fruit Bagh near the northern mountains through its single gate to pick 5 fruits, harvest 12 crops, chase 3 rats, and sell 4 times!';
      steps = [
        {label: `Pick Fruit (${Math.min(tasks.fruitsPicked, 5)}/5)`, done: tasks.fruitsPicked >= 5},
        {label: `Harvest (${Math.min(tasks.harvested, 12)}/12)`, done: tasks.harvested >= 12},
        {label: `Chase Rats (${Math.min(tasks.ratsScared, 3)}/3)`, done: tasks.ratsScared >= 3},
        {label: `Sell (${Math.min(tasks.sold, 4)}/4)`, done: tasks.sold >= 4},
      ];
      break;
    case 17:
      title = 'Lv.17 Road to Mountain Mine';
      briefing =
        'Prepare to unlock the Northern Mountain Mining Tunnel: gather 14 harvests, craft 4 goods at the Chakki Mill, catch 4 fish, and sell 4 times.';
      steps = [
        {label: `Harvest (${Math.min(tasks.harvested, 14)}/14)`, done: tasks.harvested >= 14},
        {label: `Craft (${Math.min(tasks.crafted, 4)}/4)`, done: tasks.crafted >= 4},
        {label: `Catch Fish (${Math.min(tasks.fishCaught, 4)}/4)`, done: tasks.fishCaught >= 4},
        {label: `Sell (${Math.min(tasks.sold, 4)}/4)`, done: tasks.sold >= 4},
      ];
      break;
    case 18:
      title = 'Lv.18 Mountain Mining Tunnel';
      briefing =
        'Head north along the gravel mining trail to the unlocked Mountain Mining Tunnel to mine 3 valuable Mountain Ore, pick 5 fruits, collect 3 Milk/Eggs, and sell 4 times!';
      steps = [
        {label: `Mine Ore (${Math.min(tasks.oreMined, 3)}/3)`, done: tasks.oreMined >= 3},
        {label: `Pick Fruit (${Math.min(tasks.fruitsPicked, 5)}/5)`, done: tasks.fruitsPicked >= 5},
        {label: `Milk/Eggs (${Math.min(tasks.milkCollected + tasks.eggsCollected, 3)}/3)`, done: tasks.milkCollected + tasks.eggsCollected >= 3},
        {label: `Sell (${Math.min(tasks.sold, 4)}/4)`, done: tasks.sold >= 4},
      ];
      break;
    case 19:
      title = 'Lv.19 Final Trial to Bazaar';
      briefing =
        'One last milestone before the West Grand Desi Bazaar opens! Mine 4 Mountain Ore, harvest 16 crops, chase 4 rats, craft 4 goods, and sell 5 times.';
      steps = [
        {label: `Mine Ore (${Math.min(tasks.oreMined, 4)}/4)`, done: tasks.oreMined >= 4},
        {label: `Harvest (${Math.min(tasks.harvested, 16)}/16)`, done: tasks.harvested >= 16},
        {label: `Chase Rats (${Math.min(tasks.ratsScared, 4)}/4)`, done: tasks.ratsScared >= 4},
        {label: `Craft (${Math.min(tasks.crafted, 4)}/4)`, done: tasks.crafted >= 4},
        {label: `Sell (${Math.min(tasks.sold, 5)}/5)`, done: tasks.sold >= 5},
      ];
      break;
    default:
      title = 'Lv.20+ Master Estate';
      briefing =
        'The Grand Desi Bazaar (+25% bonus) & full valley are open! Save 20,000 Coins to unseal the Ancient Mystery Ruins in the South-West meadow.';
      steps = [
        {label: 'Grand Desi Bazaar & Full Valley Freedom Open!', done: true},
      ];
      break;
  }

  const allComplete = steps.every((s) => s.done);
  const combinedSteps = [...lowWaterStep, ...steps];
  const firstPending = combinedSteps.find((s) => !s.done);
  const nextStepHint = firstPending ? firstPending.label : 'Earn XP to level up!';

  return {
    title,
    briefing,
    steps: combinedSteps,
    nextStepHint,
    allComplete,
  };
}

/** Catalog of all 6 harvestable produce items with unit Farm Coin market values. */
export interface MarketItemMeta {
  id: ProduceItemId;
  name: string;
  subtitle: string;
  unitValue: number;
  badgeBg: string;
  accentHex: string;
}

export const MARKET_CATALOG: readonly MarketItemMeta[] = [
  {
    id: 'vegetables',
    name: 'Vegetables',
    subtitle: 'Fresh Carrots, Cabbage & Tomatoes',
    unitValue: 50,
    badgeBg: 'bg-emerald-600/30 border-emerald-400/50 text-emerald-200',
    accentHex: '#22c55e',
  },
  {
    id: 'wheat',
    name: 'Wheat (Gandum)',
    subtitle: 'Golden Valley Grain',
    unitValue: 60,
    badgeBg: 'bg-amber-500/30 border-amber-400/50 text-amber-200',
    accentHex: '#eab308',
  },
  {
    id: 'corn',
    name: 'Golden Corn (Makai)',
    subtitle: 'Sweet Riverside Corn Cobs',
    unitValue: 65,
    badgeBg: 'bg-yellow-500/30 border-yellow-400/55 text-yellow-100',
    accentHex: '#facc15',
  },
  {
    id: 'sugarcane',
    name: 'Sugarcane (Ganna)',
    subtitle: 'Fresh Sweet Riverside Cane',
    unitValue: 65,
    badgeBg: 'bg-lime-600/30 border-lime-400/55 text-lime-100',
    accentHex: '#84cc16',
  },
  {
    id: 'apple',
    name: 'Apples',
    subtitle: 'Crisp Orchard Fruit',
    unitValue: 70,
    badgeBg: 'bg-rose-500/30 border-rose-400/50 text-rose-200',
    accentHex: '#ef4444',
  },
  {
    id: 'mango',
    name: 'Mangoes',
    subtitle: 'Sweet Golden Mangoes',
    unitValue: 70,
    badgeBg: 'bg-yellow-500/30 border-yellow-300/50 text-yellow-100',
    accentHex: '#f59e0b',
  },
  {
    id: 'banana',
    name: 'Bananas',
    subtitle: 'Sun-Ripened Bunches',
    unitValue: 70,
    badgeBg: 'bg-lime-500/30 border-lime-300/50 text-lime-100',
    accentHex: '#fde047',
  },
  {
    id: 'orange',
    name: 'Oranges',
    subtitle: 'Juicy Citrus Harvest',
    unitValue: 70,
    badgeBg: 'bg-orange-500/30 border-orange-400/50 text-orange-100',
    accentHex: '#f97316',
  },
  {
    id: 'milk',
    name: 'Fresh Milk',
    subtitle: 'Pure Cow Shed Dairy',
    unitValue: 85,
    badgeBg: 'bg-sky-400/30 border-sky-200/60 text-sky-100',
    accentHex: '#e0f2fe',
  },
  {
    id: 'eggs',
    name: 'Eggs (Ande)',
    subtitle: 'Fresh Chicken Coop Nests',
    unitValue: 60,
    badgeBg: 'bg-amber-200/25 border-amber-200/60 text-amber-50',
    accentHex: '#fef3c7',
  },
  {
    id: 'fish',
    name: 'Fresh Fish',
    subtitle: 'Coastal & River Catch',
    unitValue: 95,
    badgeBg: 'bg-cyan-500/30 border-cyan-300/60 text-cyan-100',
    accentHex: '#22d3ee',
  },
  {
    id: 'ore',
    name: 'Mountain Ore',
    subtitle: 'Mined Northern Tunnel Gems',
    unitValue: 160,
    badgeBg: 'bg-indigo-500/30 border-indigo-300/60 text-indigo-100',
    accentHex: '#818cf8',
  },
  {
    id: 'flour',
    name: 'Chakki Flour (Atta)',
    subtitle: 'Stone-Milled Wheat',
    unitValue: 165,
    badgeBg: 'bg-amber-300/25 border-amber-300/60 text-amber-100',
    accentHex: '#fde68a',
  },
  {
    id: 'mangoJuice',
    name: 'Mango Juice',
    subtitle: 'Fresh Pressed Orchard Nectar',
    unitValue: 190,
    badgeBg: 'bg-orange-400/30 border-orange-300/60 text-orange-100',
    accentHex: '#fb923c',
  },
  {
    id: 'butter',
    name: 'Desi Ghee / Butter',
    subtitle: 'Churned Farm Dairy',
    unitValue: 200,
    badgeBg: 'bg-yellow-300/30 border-yellow-200/60 text-yellow-50',
    accentHex: '#fef08a',
  },
  {
    id: 'fruitJam',
    name: 'Orchard Fruit Jam',
    subtitle: 'Sweet Apple & Orange Preserve',
    unitValue: 185,
    badgeBg: 'bg-rose-400/30 border-rose-300/60 text-rose-100',
    accentHex: '#fb7185',
  },
];

export interface CraftingRecipe {
  id: string;
  outputId: ProduceItemId;
  outputName: string;
  outputQty: number;
  inputs: readonly {itemId: ProduceItemId; qty: number; label: string}[];
  xpReward: number;
  accentHex: string;
}

/** Desi Chakki & Processing Mill recipes (unlocks at Level 14 for bonus trade value). */
export const CRAFTING_RECIPES: readonly CraftingRecipe[] = [
  {
    id: 'craft-flour',
    outputId: 'flour',
    outputName: 'Chakki Flour (Atta)',
    outputQty: 1,
    inputs: [{itemId: 'wheat', qty: 2, label: '2 Wheat'}],
    xpReward: 40,
    accentHex: '#fde68a',
  },
  {
    id: 'craft-mango-juice',
    outputId: 'mangoJuice',
    outputName: 'Mango Juice',
    outputQty: 1,
    inputs: [{itemId: 'mango', qty: 2, label: '2 Mangoes'}],
    xpReward: 48,
    accentHex: '#fb923c',
  },
  {
    id: 'craft-butter',
    outputId: 'butter',
    outputName: 'Desi Ghee / Butter',
    outputQty: 1,
    inputs: [{itemId: 'milk', qty: 2, label: '2 Fresh Milk'}],
    xpReward: 46,
    accentHex: '#fef08a',
  },
  {
    id: 'craft-fruit-jam',
    outputId: 'fruitJam',
    outputName: 'Orchard Fruit Jam',
    outputQty: 1,
    inputs: [
      {itemId: 'apple', qty: 1, label: '1 Apple'},
      {itemId: 'orange', qty: 1, label: '1 Orange'},
    ],
    xpReward: 44,
    accentHex: '#fb7185',
  },
];

export const MARKET_VALUE_MAP: Record<ProduceItemId, number> = {
  vegetables: 50,
  wheat: 60,
  corn: 65,
  sugarcane: 65,
  apple: 70,
  mango: 70,
  banana: 70,
  orange: 70,
  milk: 85,
  eggs: 60,
  fish: 95,
  ore: 160,
  flour: 165,
  mangoJuice: 190,
  butter: 200,
  fruitJam: 185,
};

/** Metadata for the 3 separate farming fields (shifted slightly back West so the Beach Path at x=12 is wide open!). */
export const FIELD_DEFINITIONS: Record<
  FieldId,
  {
    name: string;
    cropLabel: string;
    unlockCost: number;
    signPos: [number, number, number];
    bounds: {minX: number; maxX: number; minZ: number; maxZ: number};
  }
> = {
  1: {
    name: 'Field 1: Vegetable Patch',
    cropLabel: 'Vegetables',
    unlockCost: 0,
    signPos: [-12.5, 0, 5.2],
    bounds: {minX: -20, maxX: -4.8, minZ: 7, maxZ: 21},
  },
  2: {
    name: 'Field 2: Wheat (Gandum)',
    cropLabel: 'Wheat (Gandum)',
    unlockCost: 350,
    signPos: [2.2, 0, 5.2],
    bounds: {minX: -3, maxX: 7.4, minZ: 7, maxZ: 25},
  },
  3: {
    name: 'Field 3: Corn & Sugarcane',
    cropLabel: 'Corn (Makai) & Sugarcane',
    unlockCost: 650,
    signPos: [44.5, 0, 4.6],
    bounds: {minX: 44, maxX: 57, minZ: -13, maxZ: 18},
  },
};

/** Thematic visual palette & typography for Desi Harvest by Aon Games. */
export const THEME = {
  studioName: 'Aon Games',
  gameTitle: 'Desi Harvest',
  heroName: 'Tariq',
  currencyUnit: 'Coins',
  fontFamily: "'Fredoka', 'Outfit', system-ui, sans-serif",
  displayFontFamily: "'Baloo 2', 'Fredoka', system-ui, sans-serif",
  skyHex: '#b9e2ff',
  fogHex: '#cce9ff',
  grassBase: '#5d9341',
  grassRich: '#4a7d31',
  soilUntilled: '#9c7853',
  soilTilled: '#664226',
  soilWatered: '#422814',
  soilLocked: '#8b7e6d',
  riverWater: '#2b9dc9',
  riverDeep: '#1d7aa3',
  farmhousePlaster: '#f0dec2',
  farmhouseTrim: '#a65432',
  terracottaRoof: '#b84a2a',
  woodTimber: '#7a5230',
  tractorPrimary: '#d12f2f',
  tractorAccent: '#f5b82e',
  mountainRock: '#6d7882',
  mountainPeak: '#8f9ba6',
  cropGold: '#f2be35',
  cropGreen: '#5cb83b',
  uiSurface: '#1c1917',
  uiBorder: '#d97706',
  uiAccent: '#f59e0b',
} as const;

/** Game configuration schema. */
export const CONFIG = {
  // --- Game ---
  title: {
    value: 'Desi Harvest',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  baseCanvasWidth: {
    value: 1280,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 720,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // --- Rules ---
  startingCoins: {
    value: 60,
    type: 'number',
    label: 'Starting Farm Coins',
    group: 'Rules',
    min: 0,
    max: 1000,
    step: 10,
  },
  dayNightCycleSec: {
    value: 540,
    type: 'number',
    label: 'Day/Night Cycle (sec)',
    group: 'Rules',
    min: 240,
    max: 1200,
    step: 60,
  },
  cropGrowthSeconds: {
    value: 45,
    type: 'number',
    label: 'Crop Growth Time (sec)',
    group: 'Rules',
    min: 15,
    max: 180,
    step: 5,
  },
  cowProcessSeconds: {
    value: 90,
    type: 'number',
    label: 'Cow & Dairy Processing (sec)',
    group: 'Rules',
    min: 30,
    max: 180,
    step: 10,
  },
  treeGrowthSeconds: {
    value: 120,
    type: 'number',
    label: 'Fruit Tree Regrowth (sec)',
    group: 'Rules',
    min: 30,
    max: 240,
    step: 10,
  },
  bucketCapacity: {
    value: 12,
    type: 'number',
    label: 'Water Bucket Capacity',
    group: 'Rules',
    min: 6,
    max: 20,
    step: 2,
  },

  // --- Movement & Vehicles ---
  playerSpeed: {
    value: 7.8,
    type: 'number',
    label: 'Farmer Walk Speed',
    group: 'Physics',
    min: 4,
    max: 12,
    step: 0.5,
  },
  swimSpeed: {
    value: 5.4,
    type: 'number',
    label: 'Swimming Speed',
    group: 'Physics',
    min: 3,
    max: 9,
    step: 0.5,
  },
  tractorMaxSpeed: {
    value: 13.5,
    type: 'number',
    label: 'Tractor Top Speed',
    group: 'Physics',
    min: 8,
    max: 20,
    step: 0.5,
  },
  tractorTurnRate: {
    value: 2.3,
    type: 'number',
    label: 'Tractor Turn Rate',
    group: 'Physics',
    min: 1.2,
    max: 3.6,
    step: 0.1,
  },
  gravity: {
    value: -18,
    type: 'number',
    label: 'Gravity',
    group: 'Physics',
    min: -30,
    max: -5,
    step: 1,
  },

  // --- Controls (Touch & Camera) ---
  touchDeadZone: {
    value: 0.14,
    type: 'number',
    label: 'Touch Stick Dead Zone',
    group: 'CONTROLS',
    min: 0.05,
    max: 0.3,
    step: 0.01,
  },
  touchSteerExpo: {
    value: 1.55,
    type: 'number',
    label: 'Touch Stick Curve',
    group: 'CONTROLS',
    min: 1.0,
    max: 2.2,
    step: 0.05,
  },
  steerRate: {
    value: 11,
    type: 'number',
    label: 'Steer Response Rate',
    group: 'CONTROLS',
    min: 4,
    max: 20,
    step: 1,
  },
  steerReturnRate: {
    value: 16,
    type: 'number',
    label: 'Steer Return Rate',
    group: 'CONTROLS',
    min: 6,
    max: 25,
    step: 1,
  },
  stickRadiusPx: {
    value: 52,
    type: 'number',
    label: 'Stick Travel Radius (px)',
    group: 'CONTROLS',
    min: 44,
    max: 72,
    step: 2,
  },
  cameraDragSensitivity: {
    value: 0.0062,
    type: 'number',
    label: 'Camera Drag Sensitivity',
    group: 'CONTROLS',
    min: 0.002,
    max: 0.012,
    step: 0.0005,
  },

  // --- Camera ---
  fov: {
    value: 52,
    type: 'number',
    label: 'Field of View',
    group: 'Camera',
    min: 35,
    max: 85,
    step: 2,
  },
  cameraX: {
    value: 0,
    type: 'number',
    label: 'Camera X',
    group: 'Camera',
  },
  cameraY: {
    value: 7.5,
    type: 'number',
    label: 'Camera Y',
    group: 'Camera',
  },
  cameraZ: {
    value: 11.5,
    type: 'number',
    label: 'Camera Z',
    group: 'Camera',
  },

  // --- Visuals & Theme ---
  backgroundColor: {
    value: '#b9e2ff',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#f59e0b',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: "'Fredoka', system-ui, sans-serif",
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },
  ambientColor: {
    value: '#fff3dc',
    type: 'color',
    label: 'Ambient Light Color',
    group: 'Visuals',
  },
  ambientIntensity: {
    value: 1.5,
    type: 'number',
    label: 'Ambient Intensity',
    group: 'Visuals',
    min: 1.5,
    max: 3.5,
    step: 0.1,
  },
  sunColor: {
    value: '#fff2d1',
    type: 'color',
    label: 'Sun Color',
    group: 'Visuals',
  },
  sunIntensity: {
    value: 4.2,
    type: 'number',
    label: 'Sun Intensity',
    group: 'Visuals',
    min: 3.0,
    max: 7.0,
    step: 0.2,
  },
  hemiSkyColor: {
    value: '#74c0fc',
    type: 'color',
    label: 'Hemisphere Sky Color',
    group: 'Visuals',
  },
  hemiGroundColor: {
    value: '#4a5d29',
    type: 'color',
    label: 'Hemisphere Ground Color',
    group: 'Visuals',
  },
  hemiIntensity: {
    value: 1.35,
    type: 'number',
    label: 'Hemisphere Intensity',
    group: 'Visuals',
    min: 0.5,
    max: 2.0,
    step: 0.1,
  },

  // --- System ---
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // --- Audio ---
  defaultMusicVolume: {
    value: 0.2,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
    min: 0,
    max: 1,
    step: 0.05,
  },
  defaultSfxVolume: {
    value: 0.65,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
    min: 0,
    max: 1,
    step: 0.05,
  },
  backgroundMusicUrl: {
    value:
      'https://storage.googleapis.com/assets-gen-playground/musiclibrary/meadow_morning.mp3',
    type: 'string',
    label: 'Background Music URL',
    group: 'Audio',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

/** Type helper for reading values in game code. */
export type ConfigKey = keyof typeof CONFIG;

/**
 * Gets a configuration value by key.
 * @param key The configuration key.
 * @return The configuration value.
 */
export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

/** Optional presets for the game. */
export const PRESETS = {};

/** Background music tracks available for the game to use. */
export const AVAILABLE_MUSIC_TRACKS: readonly MusicTrack[] = [
  {
    name: 'meadow_morning',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/meadow_morning.mp3',
    description:
      'Cozy acoustic folk with guitar, ukulele and glockenspiel. Use this for farming, life sim or crafting games.',
  },
  {
    name: 'verdant_bloom',
    url: 'https://storage.googleapis.com/assets-gen-playground/musiclibrary/verdant_bloom.mp3',
    description:
      'A relaxing, nature-inspired track with a calm and peaceful atmosphere.',
  },
];
