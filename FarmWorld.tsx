import {useFrame} from '@react-three/fiber';
import {
  CuboidCollider,
  CylinderCollider,
  RigidBody,
} from '@react-three/rapier';
import type {MutableRefObject} from 'react';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {LEVEL_UNLOCKS, THEME} from '../constants';
import type {AnimalHomeId, AnimalHomeState, DayPhaseLabel} from '../types';
import {createSeededRandom} from '../utils';
import {
  getBarkMaps,
  getFarmSoilMaps,
  getFoliageMaps,
  getMeadowGrassMaps,
  getRockMaps,
  getWoodMaps,
} from '../utils/proceduralTextures';
import {
  BeachLevelGate,
  COAST_SLOPE_START_Z,
  CoastalBeachAndBandargah,
  HARBOR_PIER_X,
  NorthernMountainsAndWaterfall,
  OCEAN_BED_Y,
  OCEAN_WATER_Y,
  SHORELINE_Z,
  WATERFALL_Z,
  WORLD_MAX_X,
  WORLD_MAX_Z,
  WORLD_MIN_X,
  WORLD_MIN_Z,
  WestAndEastNaturalBorders,
  getGroundElevation,
  getRiverWaterY,
  isInOceanWater,
  isNearFishingSpot,
  isNearHarborShop,
  isOnHarborPier,
} from './CoastalHarborAndWaterfall';
import {
  BAZAAR_MAX_X,
  BAZAAR_MAX_Z,
  BAZAAR_MIN_X,
  BAZAAR_MIN_Z,
  CelestialSunAndMoon,
  DHABA_MAX_X,
  DHABA_MAX_Z,
  DHABA_MIN_X,
  DHABA_MIN_Z,
  DesiBazaarDistrict,
  isInsideBazaarInterior,
  isNearBazaarGate,
  isNearBazaarShop,
} from './DesiBazaarAndCelestial';
import {
  CAMP_CENTER,
  CAMP_OBSTACLE_ZONES,
  ForestCampingZone,
  isInCampClearingOrTrail,
} from './ForestCampingZone';
import {
  CIRCULAR_BAGH_CENTER,
  CIRCULAR_BAGH_OBSTACLES,
  CircularFruitBaghAndMeadow,
  isInCircularBaghOrActivity,
  isInsideCircularBagh,
  isNearCircularBaghGate,
} from './CircularFruitBagh';
import {
  JUNGLE_RESCUE_POS,
  JungleLakeAndWildlife,
  MURKY_LAKE_2_CENTER,
  MURKY_LAKE_CENTER,
  getMurkyLakeBasinDepth,
  isInMurkyLakeBasin,
  isNearJungleRescue,
} from './JungleLakeAndWildlife';
import {
  createRiverWaterTextures,
  syncStandardWaterMood,
} from './RealisticWater';
import {
  MOUNTAIN_MINE_POS,
  MountainMiningTunnel,
  isInMineClearingOrTrail,
  isInsideMountainMine,
  isNearMountainMine,
} from './MountainMineTunnel';
import {
  MYSTERY_SITE_CENTER,
  MysterySanctuary,
  isInMysterySiteClearing,
  isInsideMysteryRuins,
  isNearMysteryGate,
} from './MysterySanctuary';
import {
  DesiProcessingMill,
  OceanDolphins,
  PROCESSING_MILL_POS,
  ROYAL_GARDEN_MAX_X,
  ROYAL_GARDEN_MAX_Z,
  ROYAL_GARDEN_MIN_X,
  ROYAL_GARDEN_MIN_Z,
  RoyalMangoFlowerGarden,
  SkyBirdsFlock,
  isNearProcessingMill,
  isNearRoyalGardenGate,
} from './RoyalGardenAndWildlife';

export {
  CIRCULAR_BAGH_CENTER,
  COAST_SLOPE_START_Z,
  HARBOR_PIER_X,
  JUNGLE_RESCUE_POS,
  MOUNTAIN_MINE_POS,
  MYSTERY_SITE_CENTER,
  MURKY_LAKE_2_CENTER,
  OCEAN_WATER_Y,
  SHORELINE_Z,
  WATERFALL_Z,
  WORLD_MAX_X,
  WORLD_MAX_Z,
  WORLD_MIN_X,
  WORLD_MIN_Z,
  getGroundElevation,
  getRiverWaterY,
  isInOceanWater,
  isInsideBazaarInterior,
  isInsideCircularBagh,
  isInsideMountainMine,
  isInsideMysteryRuins,
  isNearBazaarGate,
  isNearBazaarShop,
  isNearCircularBaghGate,
  isNearFishingSpot,
  isNearHarborShop,
  isNearJungleRescue,
  isNearMountainMine,
  isNearMysteryGate,
  isNearProcessingMill,
  isNearRoyalGardenGate,
  isOnHarborPier,
};

/** World playfield constants shared with Game.tsx and FarmEntities.tsx (5x expanded open valley). */
export const WORLD_HALF_EXTENT = 158;
export const RIVER_BASE_CENTER_X = 31.0;
export const RIVER_HALF_WIDTH = 7.8; // Wider, chunkier natural valley river (15.6m wide!)
export const RIVER_MIN_X = RIVER_BASE_CENTER_X - RIVER_HALF_WIDTH;
export const RIVER_MAX_X = RIVER_BASE_CENTER_X + RIVER_HALF_WIDTH;
export const RIVER_CENTER_X = RIVER_BASE_CENTER_X;
export const RIVER_WATER_Y = -0.82;
export const RIVER_BED_Y = -2.05;
export const BRIDGE_MIN_Z = -3.4;
export const BRIDGE_MAX_Z = 3.4;

/**
 * Natural winding (terha-merha) S-curve centerline of the wider valley river.
 * Passes squarely under the wooden bridge at z = 0 (x = 31.0) and meanders smoothly north & south.
 */
export function getRiverCenterX(z: number): number {
  const bridgeBlend = THREE.MathUtils.smoothstep(Math.abs(z), 3.0, 10.5);
  const wave = Math.sin(z * 0.074) * 4.2 + Math.sin(z * 0.032 + 0.55) * 1.45;
  return RIVER_BASE_CENTER_X + wave * bridgeBlend;
}

export function getRiverWestEdge(z: number): number {
  return getRiverCenterX(z) - RIVER_HALF_WIDTH;
}

export function getRiverEastEdge(z: number): number {
  return getRiverCenterX(z) + RIVER_HALF_WIDTH;
}

/** Farm Market Stall world position & front interaction spot. */
export const MARKET_STALL_POS = {x: 11.5, z: -5.8} as const;
export const MARKET_INTERACT_POS = {x: 11.5, z: -3.0} as const;

/** Authentic Desi / Pakistani Rural Godam (Barn & Dairy Farm) shifted back West with clear front pathway. */
export const DESI_GODAM_POS = {x: -33.5, z: 13.5} as const;

/** Separate Animal Home positions & interaction spots (Cow Shed in place; Chicken Coop & Sheep Pen shifted slightly back for open walkable access). */
export const ANIMAL_HOME_LOCATIONS: Record<
  AnimalHomeId,
  {center: [number, number]; interact: [number, number]; name: string}
> = {
  cowShed: {
    center: [-36, -18],
    interact: [-30.6, -18],
    name: 'Cow Shed',
  },
  chickenCoop: {
    center: [-17, -35.0],
    interact: [-17, -30.5],
    name: 'Chicken Coop',
  },
  sheepPen: {
    center: [-1, -35.5],
    interact: [-1, -31.0],
    name: 'Sheep Pen',
  },
};

/** Continuous smooth atmosphere state shared by ref across lighting, sky, lanterns & ground. */
export interface AtmosphereState {
  cycleT: number;
  dayFactor: number;
  nightGlow: number;
  starOpacity: number;
  rainBlend: number;
  lightningFlash: number;
  isRaining: boolean;
  isNight: boolean;
  dayPhase: DayPhaseLabel;
  dayNumber: number;
  fogColor: THREE.Color;
}

/** Helper to check if a world (x, z) point lies on the wooden river bridge. */
export function isOnBridge(x: number, z: number): boolean {
  const cx = getRiverCenterX(0);
  return (
    x >= cx - RIVER_HALF_WIDTH - 4.2 &&
    x <= cx + RIVER_HALF_WIDTH + 4.2 &&
    z >= BRIDGE_MIN_Z &&
    z <= BRIDGE_MAX_Z
  );
}

/** Helper to check if a world (x, z) point is inside the curved open river channel (off bridge). */
export function isInRiverChannel(x: number, z: number): boolean {
  if (z < WATERFALL_Z + 1 || z > SHORELINE_Z - 2.0) return false;
  const cx = getRiverCenterX(z);
  return (
    Math.abs(x - cx) <= RIVER_HALF_WIDTH - 0.65 && !isOnBridge(x, z)
  );
}

/** Helper to check if a world (x, z) point is inside the swimmable river (ocean entry is blocked). */
export function isInSwimmableWater(x: number, z: number): boolean {
  return isInRiverChannel(x, z);
}

/** Helper to check if a world (x, z) point is near fresh river water or the courtyard well. */
export function isNearWaterSource(x: number, z: number): boolean {
  const cx = getRiverCenterX(z);
  const nearRiver =
    z >= WATERFALL_Z && z <= SHORELINE_Z && Math.abs(x - cx) <= RIVER_HALF_WIDTH + 4.6;
  const wellDist = Math.hypot(x - -5.5, z - -7.5);
  return nearRiver || wellDist <= 3.8;
}

/** Helper to check if the farmer is standing in front of the Farm Market Stall. */
export function isNearMarketStall(x: number, z: number): boolean {
  return Math.hypot(x - MARKET_INTERACT_POS.x, z - MARKET_INTERACT_POS.z) <= 3.4;
}

/** Checks if the player is currently inside the enterable Farmhouse interior room. */
export function isInsideFarmhouse(x: number, z: number): boolean {
  return x >= -18.1 && x <= -9.9 && z >= -17.1 && z <= -10.7;
}

/** Checks if the player is currently inside the walkable Desi / Pakistani Godam (Animal & Dairy Barn). */
export function isInsideEstateHouse(x: number, z: number): boolean {
  return (
    x >= DESI_GODAM_POS.x - 4.7 &&
    x <= DESI_GODAM_POS.x + 4.7 &&
    z >= DESI_GODAM_POS.z - 5.4 &&
    z <= DESI_GODAM_POS.z + 5.4
  );
}

/** Checks if player is near the Farmhouse interior bed or verandah sleep cot (Lv.4 Sleep). */
export function isNearFarmhouseSleep(x: number, z: number): boolean {
  return (
    Math.hypot(x - -11.6, z - -9.8) <= 2.4 ||
    Math.hypot(x - -16.2, z - -15.0) <= 2.6
  );
}

/** Finds which separated animal home (Cow Shed, Chicken Coop, Sheep Pen) the player is near. */
export function findNearbyAnimalHome(x: number, z: number): AnimalHomeId | null {
  for (const id of ['cowShed', 'chickenCoop', 'sheepPen'] as const) {
    const loc = ANIMAL_HOME_LOCATIONS[id];
    const dInteract = Math.hypot(x - loc.interact[0], z - loc.interact[1]);
    const dCenter = Math.hypot(x - loc.center[0], z - loc.center[1]);
    if (dInteract <= 3.8 || dCenter <= 4.6) {
      return id;
    }
  }
  return null;
}

/** Procedural wooden signboard texture helper. */
export function createSignTexture(
  title: string,
  subtitle: string,
  bgColor = '#3b2412',
  borderColor = '#f59e0b',
  titleColor = '#fef3c7',
  subtitleColor = '#fde047',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 172);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = titleColor;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(title, 256, 68, 464);

    ctx.fillStyle = subtitleColor;
    ctx.font = 'bold 27px sans-serif';
    ctx.fillText(subtitle, 256, 130, 464);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Solid obstacle circles used by animal & NPC steering. */
export interface ObstacleZone {
  x: number;
  z: number;
  radius: number;
}

interface TreePlacement {
  id: number;
  x: number;
  z: number;
  scale: number;
  kind: 'broadleaf' | 'pine';
  tint: string;
  yaw: number;
}

interface BoulderPlacement {
  id: number;
  x: number;
  z: number;
  radius: number;
  color: string;
  yaw: number;
}

function createProceduralTexture(
  generator: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  size = 256,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    generator(ctx, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildWorldLayout() {
  const rng = createSeededRandom(20261207);

  const isClear = (x: number, z: number): boolean => {
    // Keep shade trees strictly on the elevated farmland plateau (z <= 54) and inside X bounds
    if (x < WORLD_MIN_X + 6 || x > WORLD_MAX_X - 6 || z < WORLD_MIN_Z + 12 || z > COAST_SLOPE_START_Z - 3) {
      return false;
    }
    // Winding river channel + generous banks
    if (Math.abs(x - getRiverCenterX(z)) < RIVER_HALF_WIDTH + 4.2) return false;
    // Coastal road down to Bandargah harbor (x = 12, z > 0)
    if (z > 0 && Math.abs(x - HARBOR_PIER_X) < 5.5) return false;
    // Farmhouse + courtyard + market + north orchard
    if (x > -27 && x < 19.5 && z > -25 && z < 4) return false;
    // Cow Shed, shifted Chicken Coop & Sheep Pen animal homes + open front/between access paths
    if (x > -43 && x < -22 && z > -25 && z < -11) return false;
    if (x > -25 && x < 7 && z > -43 && z < -22) return false;
    // West crop fields + south orchard
    if (x > -24 && x < 17 && z > 3 && z < 30) return false;
    // East field (Field 3) + wide obstacle-free zone around the Farm-Side Riverbank Chakki Watermill & its West approach path
    if (x > 41 && x < 60 && z > -16 && z < 20) return false;
    if (Math.hypot(x - PROCESSING_MILL_POS.x, z - PROCESSING_MILL_POS.z) < 12.8) {
      return false;
    }
    if (x > 11.5 && x < 31.0 && z > 20.0 && z < 32.5) return false;
    // Across-the-river Royal Mango, Flower & Lake Garden (Lv.15)
    if (
      x > ROYAL_GARDEN_MIN_X - 3 &&
      x < ROYAL_GARDEN_MAX_X + 4 &&
      z > ROYAL_GARDEN_MIN_Z - 3 &&
      z < ROYAL_GARDEN_MAX_Z + 3
    ) {
      return false;
    }
    // West Desi Bazaar plaza + Left Chai Dhaba / Chaupal / Produce Corner + clear connecting Bazaar Road
    if (
      x > DHABA_MIN_X - 4 &&
      x < BAZAAR_MAX_X + 4 &&
      z > Math.min(BAZAAR_MIN_Z, DHABA_MIN_Z) - 4 &&
      z < Math.max(BAZAAR_MAX_Z, DHABA_MAX_Z) + 4
    ) {
      return false;
    }
    if (Math.abs(z) < 6.5 && x > BAZAAR_MAX_X - 2 && x < 74) return false;
    // Shifted Desi / Pakistani Godam (Animal & Dairy Farm) + wide open front walkway
    if (x > -42.5 && x < -18.5 && z > 3.5 && z < 23.0) return false;
    // Strictly keep Forest Camping, Mountain Mine, Circular Fruit Bagh & Grazing Camp, Mystery Ruins, Murky Lakes & Jungle Rescue clear of wild trees!
    if (isInCampClearingOrTrail(x, z)) return false;
    if (isInMineClearingOrTrail(x, z)) return false;
    if (isInCircularBaghOrActivity(x, z, 2.6)) return false;
    if (isInMysterySiteClearing(x, z, 3.4)) return false;
    if (isInMurkyLakeBasin(x, z, 3.2)) return false;
    if (Math.hypot(x - JUNGLE_RESCUE_POS.x, z - JUNGLE_RESCUE_POS.z) < 6.2) {
      return false;
    }
    return true;
  };

  const trees: TreePlacement[] = [];
  const treeTints = ['#37752a', '#458a32', '#2f6928', '#528f2e', '#3d7a36'];
  let attempts = 0;
  // Expanded 5x open countryside tree coverage (lightweight & well-spaced)
  while (trees.length < 76 && attempts < 1400) {
    attempts++;
    const x = WORLD_MIN_X + 9 + rng() * (WORLD_MAX_X - WORLD_MIN_X - 18);
    const z = WORLD_MIN_Z + 14 + rng() * (COAST_SLOPE_START_Z - WORLD_MIN_Z - 18);
    if (!isClear(x, z)) continue;
    let tooClose = false;
    for (const t of trees) {
      if (Math.hypot(t.x - x, t.z - z) < 11.0) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    trees.push({
      id: trees.length,
      x,
      z,
      scale: 0.9 + rng() * 0.45,
      kind: z < -68 && rng() > 0.35 ? 'pine' : 'broadleaf',
      tint: treeTints[Math.floor(rng() * treeTints.length)],
      yaw: rng() * Math.PI * 2,
    });
  }

  trees.push(
    {id: 100, x: -24, z: -20, scale: 1.25, kind: 'broadleaf', tint: '#357428', yaw: 0.5},
    {id: 101, x: -28, z: 24, scale: 1.15, kind: 'broadleaf', tint: '#42832e', yaw: 1.8},
    {id: 103, x: 46, z: -22, scale: 1.2, kind: 'broadleaf', tint: '#4a8b34', yaw: 3.1},
    {id: 104, x: 46, z: 24, scale: 1.15, kind: 'broadleaf', tint: '#367229', yaw: 0.9},
  );

  // Solid natural landmark boulders nestled along the extended 5x winding riverbanks & waterfall canyon
  const boulders: BoulderPlacement[] = [];
  const boulderColors = ['#78716c', '#6b7280', '#8b8378', '#64748b'];
  const bankZs = [
    -132, -112, -92, -74, -56, -38, -20, 12, 28, 44, -124, -102, -84, -64, -46,
    -26, 16, 36, 52,
  ];
  bankZs.forEach((bz, idx) => {
    const eastSide = idx >= 10;
    const bx = eastSide
      ? getRiverEastEdge(bz) + 1.6 + (idx % 3) * 0.65
      : getRiverWestEdge(bz) - 1.6 - (idx % 3) * 0.65;
    if (Math.abs(bz) < 7) return;
    if (!eastSide && bx < 17.2 && bz < -8 && bz > -22) return;
    if (Math.hypot(bx - PROCESSING_MILL_POS.x, bz - PROCESSING_MILL_POS.z) < 12.0) {
      return;
    }
    boulders.push({
      id: idx,
      x: bx,
      z: bz,
      radius: 0.95 + (idx % 3) * 0.32,
      color: boulderColors[idx % boulderColors.length],
      yaw: idx * 1.1,
    });
  });

  // Natural clustered grove trees (145+ additional multi-layered trees rendered via 4 instanced draw calls for 60 FPS!)
  const groveTrees: TreePlacement[] = [];
  const grovePalette = [
    '#2f6e26',
    '#3c822d',
    '#4a9334',
    '#347528',
    '#529b38',
    '#286122',
  ];

  const canPlaceGroveTree = (x: number, z: number, minGap = 4.6): boolean => {
    if (!isClear(x, z)) return false;
    for (let i = 0; i < trees.length; i++) {
      if (Math.hypot(trees[i].x - x, trees[i].z - z) < minGap + 1.5) {
        return false;
      }
    }
    for (let i = 0; i < groveTrees.length; i++) {
      if (Math.hypot(groveTrees[i].x - x, groveTrees[i].z - z) < minGap) {
        return false;
      }
    }
    return true;
  };

  // Curated natural grove cluster anchors: foothills, riverbanks, field borders, south meadows & outer countryside
  const clusterAnchors: {
    cx: number;
    cz: number;
    radius: number;
    count: number;
    pineBias: number;
  }[] = [
    // Northern mountain foothill pine & broadleaf groves
    {cx: -110, cz: -118, radius: 22, count: 10, pineBias: 0.78},
    {cx: -55, cz: -112, radius: 22, count: 10, pineBias: 0.75},
    {cx: -6, cz: -108, radius: 20, count: 9, pineBias: 0.72},
    {cx: 74, cz: -114, radius: 22, count: 10, pineBias: 0.76},
    {cx: 122, cz: -108, radius: 22, count: 10, pineBias: 0.8},
    // Winding riverbank shade groves (West & East)
    {cx: 12, cz: -66, radius: 13, count: 7, pineBias: 0.25},
    {cx: 48, cz: -66, radius: 13, count: 7, pineBias: 0.25},
    {cx: 14, cz: 38, radius: 12, count: 6, pineBias: 0.1},
    {cx: 50, cz: 36, radius: 14, count: 7, pineBias: 0.1},
    // Field borders & South-West lush meadows
    {cx: -36, cz: 36, radius: 16, count: 8, pineBias: 0.1},
    {cx: -78, cz: 36, radius: 18, count: 9, pineBias: 0.15},
    {cx: -124, cz: 36, radius: 18, count: 9, pineBias: 0.2},
    // Open West countryside north of Bazaar & Dhaba
    {cx: -78, cz: -46, radius: 18, count: 9, pineBias: 0.3},
    {cx: -124, cz: -52, radius: 20, count: 10, pineBias: 0.35},
    // Open East countryside beyond Royal Garden
    {cx: 122, cz: -38, radius: 20, count: 10, pineBias: 0.3},
    {cx: 122, cz: 22, radius: 20, count: 10, pineBias: 0.15},
    {cx: 82, cz: 40, radius: 14, count: 6, pineBias: 0.1},
    // Extra natural groves across remaining open spaces of the 5x map
    {cx: 84, cz: -72, radius: 20, count: 11, pineBias: 0.45},
    {cx: 128, cz: -74, radius: 18, count: 10, pineBias: 0.55},
    {cx: -88, cz: -84, radius: 20, count: 11, pineBias: 0.65},
    {cx: -130, cz: -86, radius: 18, count: 10, pineBias: 0.7},
    {cx: 118, cz: 42, radius: 16, count: 8, pineBias: 0.15},
  ];

  let nextGroveId = 500;

  // Rich Natural Forest Ring tightly encircling the Forest Camping Clearing (strictly outside 20.5m radius!)
  for (let i = 0; i < 34; i++) {
    const ang = (i / 34) * Math.PI * 2 + (rng() - 0.5) * 0.08;
    const rad = 21.0 + (i % 2) * 5.5 + rng() * 5.5;
    const gx = CAMP_CENTER.x + Math.cos(ang) * rad;
    const gz = CAMP_CENTER.z + Math.sin(ang) * rad;
    if (!canPlaceGroveTree(gx, gz, 4.4)) continue;
    groveTrees.push({
      id: nextGroveId++,
      x: gx,
      z: gz,
      scale: 0.95 + rng() * 0.52,
      kind: rng() < 0.72 ? 'pine' : 'broadleaf',
      tint: grovePalette[Math.floor(rng() * grovePalette.length)],
      yaw: rng() * Math.PI * 2,
    });
  }

  for (const anchor of clusterAnchors) {
    let added = 0;
    let tries = 0;
    while (added < anchor.count && tries < anchor.count * 12) {
      tries++;
      const ang = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng()) * anchor.radius;
      const gx = anchor.cx + Math.cos(ang) * dist;
      const gz = anchor.cz + Math.sin(ang) * dist;
      if (!canPlaceGroveTree(gx, gz, 5.2)) continue;
      groveTrees.push({
        id: nextGroveId++,
        x: gx,
        z: gz,
        scale: 0.88 + rng() * 0.56,
        kind: rng() < anchor.pineBias ? 'pine' : 'broadleaf',
        tint: grovePalette[Math.floor(rng() * grovePalette.length)],
        yaw: rng() * Math.PI * 2,
      });
      added++;
    }
  }

  const obstacles: ObstacleZone[] = [
    {x: -14, z: -14, radius: 6.5},
    {x: DESI_GODAM_POS.x, z: DESI_GODAM_POS.z, radius: 6.4}, // Shifted Desi Godam (Animal & Dairy Barn)
    {x: -36, z: -18, radius: 4.6},
    {x: -17, z: -35.0, radius: 4.2},
    {x: -1, z: -35.5, radius: 4.4},
    {x: -5.5, z: -7.5, radius: 2.1},
    {x: -21, z: -8, radius: 2.3},
    {x: MARKET_STALL_POS.x, z: MARKET_STALL_POS.z, radius: 3.4},
    {x: PROCESSING_MILL_POS.x, z: PROCESSING_MILL_POS.z, radius: 4.8},
    {x: -115, z: -11.5, radius: 4.5}, // Desi Chai Dhaba
    {x: -131, z: 0, radius: 4.6}, // Village Chaupal
    {x: -115, z: 11.5, radius: 4.5}, // Produce & Grain Corner
    {x: 101.2, z: 0, radius: 5.2}, // Shifted Royal Garden Ferris Wheel base
    {x: MURKY_LAKE_CENTER.x, z: MURKY_LAKE_CENTER.z, radius: 13.5}, // Murky Sunken Lake #1
    {x: MURKY_LAKE_2_CENTER.x, z: MURKY_LAKE_2_CENTER.z, radius: 14.5}, // Murky Sunken Lake #2
    {x: JUNGLE_RESCUE_POS.x, z: JUNGLE_RESCUE_POS.z, radius: 2.2}, // Jungle rescue villager spot
    {x: MOUNTAIN_MINE_POS.x, z: MOUNTAIN_MINE_POS.z, radius: 8.5}, // Northern Mountain Mining Tunnel
    {x: MYSTERY_SITE_CENTER.x, z: MYSTERY_SITE_CENTER.z, radius: 13.5}, // Ancient Mystery Ruins
    ...CIRCULAR_BAGH_OBSTACLES,
    ...CAMP_OBSTACLE_ZONES,
    {x: 7.5, z: -13.5, radius: 1.3},
    {x: 15.5, z: -13.5, radius: 1.3},
    {x: 7.5, z: -19.5, radius: 1.3},
    {x: 15.5, z: -19.5, radius: 1.3},
    {x: 11.5, z: -16.5, radius: 1.3},
    {x: -17.0, z: 23.5, radius: 1.3},
    {x: -11.5, z: 23.5, radius: 1.3},
    {x: -6.0, z: 23.5, radius: 1.3},
    ...boulders.map((b) => ({x: b.x, z: b.z, radius: b.radius + 0.4})),
    ...trees.map((t) => ({x: t.x, z: t.z, radius: 1.4 * t.scale})),
    ...groveTrees.map((t) => ({x: t.x, z: t.z, radius: 1.35 * t.scale})),
  ];

  return {trees, groveTrees, boulders, obstacles};
}

export const WORLD_LAYOUT = buildWorldLayout();

/** Builds a curved horizontal ribbon BufferGeometry following getRiverCenterX(z). */
function createCurvedRibbonGeometry(
  zMin: number,
  zMax: number,
  segments: number,
  getLeftX: (z: number) => number,
  getRightX: (z: number) => number,
  getLeftY: (z: number) => number,
  getRightY: (z: number) => number,
  uvRepeatY = 14,
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = zMin + (zMax - zMin) * t;
    const lx = getLeftX(z);
    const rx = getRightX(z);
    const ly = getLeftY(z);
    const ry = getRightY(z);

    positions.push(lx, ly, z, rx, ry, z);
    uvs.push(0, t * uvRepeatY, 1, t * uvRepeatY);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Smoothly fading rural lantern driven directly by continuous atmosphereRef.nightGlow. */
function WarmLantern({
  position,
  atmosphereRef,
}: {
  position: [number, number, number];
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(() => {
    if (!matRef.current) return;
    matRef.current.emissiveIntensity = atmosphereRef.current.nightGlow * 2.4;
  });

  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.25, 6]} />
        <meshStandardMaterial color="#292524" roughness={0.7} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.14, 0.12, 0.28, 8]} />
        <meshStandardMaterial
          ref={matRef}
          color="#fef3c7"
          emissive="#fb923c"
          emissiveIntensity={0}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[0, 0.16, 0]}>
        <coneGeometry args={[0.2, 0.12, 8]} />
        <meshStandardMaterial color="#44403c" roughness={0.8} />
      </mesh>
    </group>
  );
}

/** Smoothly fading village night point lights (zero sudden pop at sunset/sunrise). */
function SmoothVillageNightLights({
  atmosphereRef,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const houseLightRef = useRef<THREE.PointLight>(null);
  const marketLightRef = useRef<THREE.PointLight>(null);
  const bridgeLightRef = useRef<THREE.PointLight>(null);
  const godamLightRef = useRef<THREE.PointLight>(null);

  useFrame(() => {
    const g = atmosphereRef.current.nightGlow;
    if (houseLightRef.current) houseLightRef.current.intensity = g * 24;
    if (marketLightRef.current) marketLightRef.current.intensity = g * 16;
    if (bridgeLightRef.current) bridgeLightRef.current.intensity = g * 15;
    if (godamLightRef.current) godamLightRef.current.intensity = g * 16;
  });

  return (
    <group>
      <pointLight
        ref={houseLightRef}
        position={[-14, 4.0, -8.5]}
        color="#ffb74d"
        intensity={0}
        distance={26}
        decay={2}
      />
      <pointLight
        ref={marketLightRef}
        position={[MARKET_STALL_POS.x, 2.8, MARKET_STALL_POS.z + 1.6]}
        color="#fbbf24"
        intensity={0}
        distance={16}
        decay={2}
      />
      <pointLight
        ref={bridgeLightRef}
        position={[RIVER_CENTER_X, 3.2, 0]}
        color="#fbbf24"
        intensity={0}
        distance={22}
        decay={2}
      />
      <pointLight
        ref={godamLightRef}
        position={[DESI_GODAM_POS.x + 6.2, 3.4, DESI_GODAM_POS.z]}
        color="#fbbf24"
        intensity={0}
        distance={18}
        decay={2}
      />
    </group>
  );
}

/** Smoothly fading Starry Night Sky + Glowing Moon. */
function StarryNightSky({
  atmosphereRef,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const starCount = 120;
  const starRef = useRef<THREE.InstancedMesh>(null);
  const starMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const groupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    if (!starRef.current) return;
    const rng = createSeededRandom(551199);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = 0.22 + rng() * 0.95;
      const r = 112;
      dummy.position.set(
        Math.cos(theta) * Math.cos(phi) * r,
        Math.sin(phi) * r + 14,
        Math.sin(theta) * Math.cos(phi) * r,
      );
      dummy.scale.setScalar(0.35 + rng() * 0.45);
      dummy.updateMatrix();
      starRef.current.setMatrixAt(i, dummy.matrix);
    }
    starRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame(() => {
    const op = atmosphereRef.current.starOpacity;
    if (groupRef.current) groupRef.current.visible = op > 0.01;
    if (starMatRef.current) starMatRef.current.opacity = op;
  });

  return (
    <group ref={groupRef} visible={false}>
      <instancedMesh
        ref={starRef}
        args={[undefined, undefined, starCount]}
        frustumCulled={false}>
        <sphereGeometry args={[0.85, 6, 6]} />
        <meshBasicMaterial
          ref={starMatRef}
          color="#fefce8"
          transparent
          opacity={0}
          fog={false}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

/** Gentle Occasional Light-to-Moderate Instanced Rain Droplets (never heavy storm rain). */
function RainWeatherSystem({
  atmosphereRef,
  paused,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
  paused: boolean;
}) {
  const count = 112;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const drops = useMemo(() => {
    const rng = createSeededRandom(884422);
    return Array.from({length: count}, () => ({
      ox: (rng() - 0.5) * 44,
      oy: rng() * 22,
      oz: (rng() - 0.5) * 44,
      spd: 15.5 + rng() * 5.5,
    }));
  }, []);

  useFrame(({camera}, delta) => {
    const rb = atmosphereRef.current.rainBlend;
    if (meshRef.current) meshRef.current.visible = rb > 0.02;
    if (matRef.current) matRef.current.opacity = rb * 0.36;
    if (rb <= 0.02 || paused || !meshRef.current) return;

    const dt = Math.min(delta, 0.05);
    const cx = camera.position.x;
    const cz = camera.position.z;
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      d.oy -= d.spd * dt;
      if (d.oy < 0.2) d.oy += 22;
      dummy.position.set(cx + d.ox, d.oy, cz + d.oz);
      dummy.rotation.set(0, 0, 0.06);
      dummy.scale.set(0.024, 0.72, 0.024);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, count]}
      visible={false}
      frustumCulled={false}>
      <cylinderGeometry args={[0.5, 0.5, 1, 5]} />
      <meshBasicMaterial
        ref={matRef}
        color="#d8f0fe"
        transparent
        opacity={0}
        depthWrite={false}
      />
    </instancedMesh>
  );
}

/** Atmospheric horizon haze band smoothly mirroring atmosphereRef.fogColor every frame. */
function HazeWall({
  atmosphereRef,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      const gr = ctx.createLinearGradient(0, 128, 0, 0);
      gr.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      gr.addColorStop(0.55, 'rgba(255, 255, 255, 0.15)');
      gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, 16, 128);
    }
    return new THREE.CanvasTexture(c);
  }, []);

  useEffect(() => {
    return () => texture.dispose();
  }, [texture]);

  useFrame(() => {
    if (matRef.current) {
      matRef.current.color.copy(atmosphereRef.current.fogColor);
    }
  });

  return (
    <mesh position={[0, 26, 0]}>
      <cylinderGeometry args={[320, 320, 68, 36, 1, true]} />
      <meshBasicMaterial
        ref={matRef}
        map={texture}
        color={THEME.fogHex}
        transparent
        side={THREE.DoubleSide}
        fog={false}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Builds a fuller natural 4-blade splayed wild grass tuft BufferGeometry (zero raw single-cone look). */
function createNaturalGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const blades = [
    {yaw: 0.1, lean: 0.16, h: 0.68, w: 0.085},
    {yaw: 1.65, lean: 0.2, h: 0.58, w: 0.08},
    {yaw: 3.25, lean: 0.18, h: 0.64, w: 0.08},
    {yaw: 4.8, lean: 0.22, h: 0.52, w: 0.075},
  ];
  for (const b of blades) {
    const c = Math.cos(b.yaw);
    const s = Math.sin(b.yaw);
    const px = -s * b.w;
    const pz = c * b.w;
    const tipX = c * b.lean;
    const tipZ = s * b.lean;
    // Left base, right base, tapered tip
    positions.push(
      -px, 0, -pz,
      px, 0, pz,
      tipX, b.h, tipZ,
    );
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sculpted 5-petal wildflower bloom BufferGeometry (replaces bare single-sphere dots). */
function createWildflowerBlossomGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const petals = 5;
  const rInner = 0.03;
  const rOuter = 0.16;
  const yCup = 0.05;
  for (let i = 0; i < petals; i++) {
    const a0 = (i / petals) * Math.PI * 2;
    const aMid = ((i + 0.5) / petals) * Math.PI * 2;
    const a1 = ((i + 0.82) / petals) * Math.PI * 2;
    const a2 = ((i + 0.18) / petals) * Math.PI * 2;
    // Two triangles per curved upward-cupped petal
    positions.push(
      Math.cos(a0) * rInner, 0, Math.sin(a0) * rInner,
      Math.cos(a2) * rOuter * 0.75, yCup * 0.85, Math.sin(a2) * rOuter * 0.75,
      Math.cos(aMid) * rOuter, yCup, Math.sin(aMid) * rOuter,

      Math.cos(a0) * rInner, 0, Math.sin(a0) * rInner,
      Math.cos(aMid) * rOuter, yCup, Math.sin(aMid) * rOuter,
      Math.cos(a1) * rOuter * 0.75, yCup * 0.85, Math.sin(a1) * rOuter * 0.75,
    );
    for (let k = 0; k < 6; k++) normals.push(0, 1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-FPS Instanced Clustered Tree Groves (~145 multi-layered broadleaf & foothill pine trees
 * rendered in just 4 instanced draw calls with solid trunk colliders).
 */
function InstancedClusteredGroves() {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const lowerCanopyRef = useRef<THREE.InstancedMesh>(null);
  const upperCanopyRef = useRef<THREE.InstancedMesh>(null);
  const pineBoughsRef = useRef<THREE.InstancedMesh>(null);
  const bark = useMemo(() => getBarkMaps(), []);
  const foliage = useMemo(() => getFoliageMaps(), []);

  const {broadleafs, pines} = useMemo(() => {
    const b: TreePlacement[] = [];
    const p: TreePlacement[] = [];
    for (const t of WORLD_LAYOUT.groveTrees) {
      if (t.kind === 'pine') p.push(t);
      else b.push(t);
    }
    return {broadleafs: b, pines: p};
  }, []);

  const totalTrees = WORLD_LAYOUT.groveTrees.length;
  const lowerCanopyCount = broadleafs.length * 3;
  const upperCanopyCount = broadleafs.length * 2;
  const pineBoughCount = pines.length * 3;

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (trunkRef.current) {
      WORLD_LAYOUT.groveTrees.forEach((tr, i) => {
        const s = tr.scale;
        dummy.position.set(tr.x, 1.75 * s, tr.z);
        dummy.rotation.set(0, tr.yaw, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, dummy.matrix);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
    }

    if (lowerCanopyRef.current && upperCanopyRef.current) {
      let lowIdx = 0;
      let upIdx = 0;
      broadleafs.forEach((tr) => {
        const s = tr.scale;
        const cos = Math.cos(tr.yaw);
        const sin = Math.sin(tr.yaw);

        // 3 lush asymmetric lower-crown lobes
        const lowOffsets: [number, number, number, number, string][] = [
          [0, 4.05, 0, 1.52, tr.tint],
          [-1.12, 3.72, 0.42, 1.16, '#2b6723'],
          [1.15, 3.78, -0.38, 1.18, '#3f862d'],
        ];
        for (const [ox, oy, oz, rad, tint] of lowOffsets) {
          const rx = ox * cos - oz * sin;
          const rz = ox * sin + oz * cos;
          dummy.position.set(tr.x + rx * s, oy * s, tr.z + rz * s);
          dummy.rotation.set(0, tr.yaw + lowIdx * 0.5, 0);
          dummy.scale.set(rad * s * 1.12, rad * s * 0.84, rad * s * 1.05);
          dummy.updateMatrix();
          lowerCanopyRef.current!.setMatrixAt(lowIdx, dummy.matrix);
          color.set(tint);
          lowerCanopyRef.current!.setColorAt(lowIdx, color);
          lowIdx++;
        }

        // 2 bright sunlit upper-crown foliage puffs
        const upOffsets: [number, number, number, number, string][] = [
          [-0.28, 4.82, 0.22, 1.02, '#549c37'],
          [0.44, 4.72, -0.25, 0.94, '#62ab3f'],
        ];
        for (const [ox, oy, oz, rad, tint] of upOffsets) {
          const rx = ox * cos - oz * sin;
          const rz = ox * sin + oz * cos;
          dummy.position.set(tr.x + rx * s, oy * s, tr.z + rz * s);
          dummy.rotation.set(0.15, tr.yaw + upIdx * 0.8, 0);
          dummy.scale.set(rad * s * 1.08, rad * s * 0.82, rad * s);
          dummy.updateMatrix();
          upperCanopyRef.current!.setMatrixAt(upIdx, dummy.matrix);
          color.set(tint);
          upperCanopyRef.current!.setColorAt(upIdx, color);
          upIdx++;
        }
      });

      lowerCanopyRef.current.instanceMatrix.needsUpdate = true;
      if (lowerCanopyRef.current.instanceColor) {
        lowerCanopyRef.current.instanceColor.needsUpdate = true;
      }
      upperCanopyRef.current.instanceMatrix.needsUpdate = true;
      if (upperCanopyRef.current.instanceColor) {
        upperCanopyRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (pineBoughsRef.current) {
      let pIdx = 0;
      const pineTiers: [number, number, number, string][] = [
        [2.75, 1.55, 0.95, '#225428'],
        [4.05, 1.2, 0.9, '#2b6831'],
        [5.2, 0.8, 0.92, '#39803f'],
      ];
      pines.forEach((tr) => {
        const s = tr.scale;
        for (const [ty, rad, sy, tint] of pineTiers) {
          dummy.position.set(tr.x, ty * s, tr.z);
          dummy.rotation.set(0, tr.yaw + pIdx * 0.65, 0);
          dummy.scale.set(rad * s, sy * s, rad * s);
          dummy.updateMatrix();
          pineBoughsRef.current!.setMatrixAt(pIdx, dummy.matrix);
          color.set(tint);
          pineBoughsRef.current!.setColorAt(pIdx, color);
          pIdx++;
        }
      });
      pineBoughsRef.current.instanceMatrix.needsUpdate = true;
      if (pineBoughsRef.current.instanceColor) {
        pineBoughsRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [broadleafs, pines]);

  if (totalTrees === 0) return null;

  return (
    <group>
      {/* Solid trunk colliders for all clustered grove trees */}
      <RigidBody type="fixed" colliders={false} name="clustered-grove-colliders">
        {WORLD_LAYOUT.groveTrees.map((t) => (
          <CylinderCollider
            key={t.id}
            args={[2.1 * t.scale, 0.4 * t.scale]}
            position={[t.x, 2.1 * t.scale, t.z]}
          />
        ))}
      </RigidBody>

      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, totalTrees]}
        castShadow
        receiveShadow
        frustumCulled={false}>
        <cylinderGeometry args={[0.2, 0.44, 3.5, 8]} />
        <meshStandardMaterial
          color="#78583b"
          map={bark.map}
          bumpMap={bark.bumpMap}
          bumpScale={0.055}
          roughness={0.94}
        />
      </instancedMesh>

      {lowerCanopyCount > 0 && (
        <instancedMesh
          ref={lowerCanopyRef}
          args={[undefined, undefined, lowerCanopyCount]}
          castShadow
          receiveShadow
          frustumCulled={false}>
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#ffffff"
            map={foliage.map}
            bumpMap={foliage.bumpMap}
            bumpScale={0.06}
            roughness={0.86}
          />
        </instancedMesh>
      )}

      {upperCanopyCount > 0 && (
        <instancedMesh
          ref={upperCanopyRef}
          args={[undefined, undefined, upperCanopyCount]}
          receiveShadow
          frustumCulled={false}>
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#ffffff"
            map={foliage.map}
            bumpMap={foliage.bumpMap}
            bumpScale={0.055}
            roughness={0.82}
          />
        </instancedMesh>
      )}

      {pineBoughCount > 0 && (
        <instancedMesh
          ref={pineBoughsRef}
          args={[undefined, undefined, pineBoughCount]}
          castShadow
          receiveShadow
          frustumCulled={false}>
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#ffffff"
            map={foliage.map}
            bumpMap={foliage.bumpMap}
            bumpScale={0.06}
            roughness={0.86}
          />
        </instancedMesh>
      )}
    </group>
  );
}

/** Lush Instanced 3-blade grass tufts, 5-petal wildflowers, multi-lobe bushes & sculpted river stones. */
function InstancedFloraAndStones() {
  const grassRef = useRef<THREE.InstancedMesh>(null);
  const flowerRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);
  const stoneRef = useRef<THREE.InstancedMesh>(null);

  const grassGeo = useMemo(() => createNaturalGrassTuftGeometry(), []);
  const flowerGeo = useMemo(() => createWildflowerBlossomGeometry(), []);
  const foliage = useMemo(() => getFoliageMaps(), []);
  const rock = useMemo(() => getRockMaps(), []);
  useEffect(() => {
    return () => {
      grassGeo.dispose();
      flowerGeo.dispose();
    };
  }, [grassGeo, flowerGeo]);

  const grassCount = 2400; // Richer dense meadow & border grass tufts (1 single instanced draw call)
  const flowerCount = 820; // Vibrant 5-petal wildflowers across meadows, field edges & garden outskirts
  const shrubClusterCount = 480; // ~160 lush 3-lobe multi-cluster organic bushes
  const stoneCount = 340;

  useEffect(() => {
    const rng = createSeededRandom(994411);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const validSpot = (x: number, z: number, allowGardenEdge = false): boolean => {
      if (z < WORLD_MIN_Z + 8 || z > COAST_SLOPE_START_Z - 1) return false;
      if (Math.abs(x - getRiverCenterX(z)) < RIVER_HALF_WIDTH + 1.4) return false;
      if (z > 0 && Math.abs(x - HARBOR_PIER_X) < 3.6) return false;
      if (x > -21 && x < -7 && z > -20 && z < -8) return false;
      if (x > -42 && x < -22 && z > -24 && z < -12) return false;
      if (x > -24 && x < 7 && z > -42 && z < -22) return false;
      if (x > -41 && x < -20 && z > 4.0 && z < 21.5) return false;
      if (x > 5 && x < 18 && z > -22 && z < -2) return false;
      if (x > -20 && x < 14 && z > 5.5 && z < 26.5) return false;
      if (x > 42 && x < 60 && z > -15 && z < 18) return false;
      if (Math.hypot(x - PROCESSING_MILL_POS.x, z - PROCESSING_MILL_POS.z) < 10.5) {
        return false;
      }
      if (x > 12.0 && x < 30.0 && z > 21.5 && z < 30.5) return false;
      if (
        !allowGardenEdge &&
        x > ROYAL_GARDEN_MIN_X - 2 &&
        x < ROYAL_GARDEN_MAX_X + 2 &&
        z > ROYAL_GARDEN_MIN_Z - 2 &&
        z < ROYAL_GARDEN_MAX_Z + 2
      ) {
        return false;
      }
      if (
        x > DHABA_MIN_X - 2 &&
        x < BAZAAR_MAX_X + 2 &&
        z > Math.min(BAZAAR_MIN_Z, DHABA_MIN_Z) - 2 &&
        z < Math.max(BAZAAR_MAX_Z, DHABA_MAX_Z) + 2
      ) {
        return false;
      }
      if (Math.abs(z) < 4.8 && x > BAZAAR_MAX_X - 2 && x < 74) return false;
      if (isInCampClearingOrTrail(x, z)) return false;
      if (isInMineClearingOrTrail(x, z)) return false;
      if (isInCircularBaghOrActivity(x, z, 0.8)) return false;
      if (isInMysterySiteClearing(x, z, 2.0)) return false;
      if (isInMurkyLakeBasin(x, z, 2.2)) return false;
      return true;
    };

    // Rich meadow grass palette (emerald, sunlit clover, deep shade green, warm golden grass)
    const grassPalette = [
      '#4f9134',
      '#5fa33d',
      '#72b247',
      '#427f2c',
      '#84b84c',
      '#589937',
    ];

    if (grassRef.current) {
      let placed = 0;

      const addGrass = (x: number, z: number, scaleBoost = 1) => {
        if (placed >= grassCount) return;
        const s = (0.78 + rng() * 0.82) * scaleBoost;
        dummy.position.set(x, 0.0, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
        dummy.scale.set(s, 0.72 + rng() * 0.9, s);
        dummy.updateMatrix();
        grassRef.current!.setMatrixAt(placed, dummy.matrix);
        color
          .set(grassPalette[Math.floor(rng() * grassPalette.length)])
          .offsetHSL((rng() - 0.5) * 0.03, 0.03, (rng() - 0.5) * 0.06);
        grassRef.current!.setColorAt(placed, color);
        placed++;
      };

      // 1) Concentrated lush grass patches right around the visible farmstead, field borders & riverbanks
      const focusZones: [number, number, number, number, number][] = [
        [-22, 22, 26, 48, 220], // South farm meadow & field edges
        [-58, -22, 18, 48, 160], // South-West pasture
        [-56, 20, -64, -24, 210], // North farm & animal pen pasture
        [38, 118, 22, 50, 170], // South-East meadow near Field 3 & Royal Garden
        [75, 106, -34, 26, 110], // Lush grassy accents inside shifted Royal Garden lawns (avoiding paths/ponds)
      ];
      for (const [x0, x1, z0, z1, target] of focusZones) {
        let local = 0;
        let tries = 0;
        const inGarden = x0 >= 74;
        while (local < target && tries < target * 4 && placed < grassCount) {
          tries++;
          const x = x0 + rng() * (x1 - x0);
          const z = z0 + rng() * (z1 - z0);
          if (inGarden) {
            if (Math.abs(z) < 3.6 || Math.abs(x - 88) < 6.4) continue;
          } else if (!validSpot(x, z)) {
            continue;
          }
          addGrass(x, z, inGarden ? 0.85 : 1.0);
          local++;
        }
      }

      // 2) Wide 5x valley organic grass clusters (natural clumps of 3-4 tufts each)
      let tries = 0;
      while (placed < grassCount && tries < 3200) {
        tries++;
        const cx = WORLD_MIN_X + 6 + rng() * (WORLD_MAX_X - WORLD_MIN_X - 12);
        const cz = WORLD_MIN_Z + 10 + rng() * (COAST_SLOPE_START_Z - WORLD_MIN_Z - 12);
        if (!validSpot(cx, cz)) continue;
        const clumpSize = 2 + Math.floor(rng() * 3);
        for (let k = 0; k < clumpSize && placed < grassCount; k++) {
          const ox = cx + (rng() - 0.5) * 2.4;
          const oz = cz + (rng() - 0.5) * 2.4;
          if (!validSpot(ox, oz)) continue;
          addGrass(ox, oz, 1.0);
        }
      }

      grassRef.current.count = placed;
      grassRef.current.instanceMatrix.needsUpdate = true;
      if (grassRef.current.instanceColor) {
        grassRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (flowerRef.current) {
      const palette = [
        '#fbbf24', // Golden mustard
        '#f97316', // Marigold orange
        '#fde047', // Buttercup yellow
        '#f43f5e', // Hibiscus rose
        '#fffbeb', // Jasmine cream
        '#c084fc', // Wild lavender
        '#38bdf8', // Sky bluebell
      ];
      let placed = 0;

      const addFlowerCluster = (cx: number, cz: number, count: number, colorHex: string) => {
        for (let k = 0; k < count && placed < flowerCount; k++) {
          const x = cx + (rng() - 0.5) * 1.9;
          const z = cz + (rng() - 0.5) * 1.9;
          const s = 0.85 + rng() * 0.72;
          dummy.position.set(x, 0.14 + rng() * 0.14, z);
          dummy.rotation.set(
            (rng() - 0.5) * 0.25,
            rng() * Math.PI * 2,
            (rng() - 0.5) * 0.25,
          );
          dummy.scale.set(s, s, s);
          dummy.updateMatrix();
          flowerRef.current!.setMatrixAt(placed, dummy.matrix);
          color.set(colorHex).offsetHSL((rng() - 0.5) * 0.025, 0, (rng() - 0.5) * 0.05);
          flowerRef.current!.setColorAt(placed, color);
          placed++;
        }
      };

      // 1) Vibrant wildflower patches framing field borders, orchard edges, Royal Garden & riverbanks
      const flowerAnchorSpots: [number, number][] = [
        [-21.5, 11],
        [-21.5, 18],
        [-14, 27.5],
        [-3, 27.5],
        [15.5, 12],
        [15.5, 22],
        [18, -11],
        [18, -19],
        [43, 18],
        [56, -12],
        [76, -18],
        [76, 16],
        [100, -16],
        [100, 16],
        [-24, -4],
        [-5, -24],
        [-28, -24],
        [-52, 8],
        [-54, -10],
        [17, 34],
        [48, 32],
        [-16, 36],
        [-38, 30],
      ];
      flowerAnchorSpots.forEach(([fx, fz], idx) => {
        addFlowerCluster(fx, fz, 7, palette[idx % palette.length]);
      });

      // 2) Natural wildflower patches scattered across the 5x sunlit valley meadows
      let tries = 0;
      while (placed < flowerCount && tries < 2400) {
        tries++;
        const x = WORLD_MIN_X + 8 + rng() * (WORLD_MAX_X - WORLD_MIN_X - 16);
        const z = WORLD_MIN_Z + 12 + rng() * (COAST_SLOPE_START_Z - WORLD_MIN_Z - 14);
        if (!validSpot(x, z)) continue;
        const patchColor = palette[Math.floor(rng() * palette.length)];
        addFlowerCluster(x, z, 3 + Math.floor(rng() * 3), patchColor);
      }

      flowerRef.current.count = placed;
      flowerRef.current.instanceMatrix.needsUpdate = true;
      if (flowerRef.current.instanceColor) {
        flowerRef.current.instanceColor.needsUpdate = true;
      }
    }

    // Natural multi-lobe 3D leafy bushes (3 smooth overlapping foliage lobes per bush)
    if (shrubRef.current) {
      let placed = 0;
      let tries = 0;
      while (placed + 3 <= shrubClusterCount && tries < 2200) {
        tries++;
        const x = WORLD_MIN_X + 8 + rng() * (WORLD_MAX_X - WORLD_MIN_X - 16);
        const z = WORLD_MIN_Z + 12 + rng() * (COAST_SLOPE_START_Z - WORLD_MIN_Z - 14);
        if (!validSpot(x, z)) continue;
        if (Math.hypot(x - 4, z + 6) < 6) continue;
        const s = 0.64 + rng() * 0.56;
        const baseYaw = rng() * Math.PI * 2;
        const lobeSpecs: [number, number, number, number, string][] = [
          [0, 0.38 * s, 0, 1.0, '#367827'],
          [Math.cos(baseYaw) * 0.42 * s, 0.31 * s, Math.sin(baseYaw) * 0.42 * s, 0.8, '#4a9234'],
          [Math.cos(baseYaw + 2.2) * 0.38 * s, 0.28 * s, Math.sin(baseYaw + 2.2) * 0.38 * s, 0.74, '#2a6420'],
        ];
        for (const [ox, oy, oz, rMul, tint] of lobeSpecs) {
          dummy.position.set(x + ox, oy, z + oz);
          dummy.rotation.set(rng() * 0.3, rng() * Math.PI * 2, rng() * 0.3);
          dummy.scale.set(s * rMul * 1.12, s * rMul * 0.85, s * rMul * 1.05);
          dummy.updateMatrix();
          shrubRef.current.setMatrixAt(placed, dummy.matrix);
          color.set(tint).offsetHSL((rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.05);
          shrubRef.current.setColorAt(placed, color);
          placed++;
        }
      }
      shrubRef.current.count = placed;
      shrubRef.current.instanceMatrix.needsUpdate = true;
      if (shrubRef.current.instanceColor) {
        shrubRef.current.instanceColor.needsUpdate = true;
      }
    }

    // Natural smooth rounded river stones & pebbles along curved banks, farm paths, and field edges
    if (stoneRef.current) {
      const rockPalette = ['#78716c', '#8c857b', '#6b7280', '#9ca3af', '#7c7265'];
      let placed = 0;

      // 1) Winding riverbank stones (from northern waterfall down to sandy beach shoreline)
      for (let i = 0; i < 175 && placed < stoneCount; i++) {
        const z = WATERFALL_Z + 4 + rng() * (SHORELINE_Z - WATERFALL_Z - 6);
        if (Math.abs(z) < 4.5) continue;
        const east = i % 2 === 0;
        const edgeX = east ? getRiverEastEdge(z) : getRiverWestEdge(z);
        const offset = (east ? 1 : -1) * (-0.3 + rng() * 2.5);
        const x = edgeX + offset;
        // Keep the Farm-Side Riverbank Chakki Mill & its rotating waterwheel 100% clear of riverbank rocks!
        if (Math.hypot(x - PROCESSING_MILL_POS.x, z - PROCESSING_MILL_POS.z) < 11.2) {
          continue;
        }
        const sx = 0.28 + rng() * 0.45;
        const sy = 0.16 + rng() * 0.24;
        const sz = 0.26 + rng() * 0.42;
        const gy = getGroundElevation(z);
        dummy.position.set(x, gy + sy * 0.65 - (offset * (east ? 1 : -1) < 0 ? 0.12 : 0), z);
        dummy.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        stoneRef.current.setMatrixAt(placed, dummy.matrix);
        color.set(rockPalette[placed % rockPalette.length]);
        stoneRef.current.setColorAt(placed, color);
        placed++;
      }

      // 2) Dirt road edges & field border stepping stones
      const pathSpots: [number, number][] = [];
      for (let px = -58; px <= 54; px += 3.8) {
        if (Math.abs(px - getRiverCenterX(0)) < RIVER_HALF_WIDTH + 2) continue;
        pathSpots.push([px + (rng() - 0.5) * 1.3, -3.3 - rng() * 0.9]);
        pathSpots.push([px + (rng() - 0.5) * 1.3, 3.3 + rng() * 0.9]);
      }
      // Field perimeter stones
      for (let i = 0; i < 22; i++) {
        pathSpots.push([-19.2 + rng() * 1.2, 7 + rng() * 12]);
        pathSpots.push([12.2 + rng() * 1.4, 7 + rng() * 16]);
      }

      for (const [sxPos, szPos] of pathSpots) {
        if (placed >= stoneCount) break;
        const rx = 0.2 + rng() * 0.28;
        const ry = 0.11 + rng() * 0.14;
        const rz = 0.18 + rng() * 0.26;
        dummy.position.set(sxPos, ry * 0.5, szPos);
        dummy.rotation.set(rng() * 0.3, rng() * Math.PI * 2, rng() * 0.3);
        dummy.scale.set(rx, ry, rz);
        dummy.updateMatrix();
        stoneRef.current.setMatrixAt(placed, dummy.matrix);
        color.set(rockPalette[placed % rockPalette.length]);
        stoneRef.current.setColorAt(placed, color);
        placed++;
      }

      stoneRef.current.count = placed;
      stoneRef.current.instanceMatrix.needsUpdate = true;
      if (stoneRef.current.instanceColor) {
        stoneRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, []);

  return (
    <group>
      {/* Natural 3-blade splayed grass tufts (frustumCulled={false} prevents any popping) */}
      <instancedMesh
        ref={grassRef}
        args={[grassGeo, undefined, grassCount]}
        frustumCulled={false}>
        <meshStandardMaterial color="#ffffff" roughness={0.86} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh
        ref={flowerRef}
        args={[flowerGeo, undefined, flowerCount]}
        frustumCulled={false}>
        <meshStandardMaterial
          color="#ffffff"
          roughness={0.58}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
      <instancedMesh
        ref={shrubRef}
        args={[undefined, undefined, shrubClusterCount]}
        castShadow
        receiveShadow
        frustumCulled={false}>
        <dodecahedronGeometry args={[0.6, 1]} />
        <meshStandardMaterial
          color="#ffffff"
          map={foliage.map}
          bumpMap={foliage.bumpMap}
          bumpScale={0.05}
          roughness={0.86}
        />
      </instancedMesh>
      <instancedMesh
        ref={stoneRef}
        args={[undefined, undefined, stoneCount]}
        receiveShadow
        frustumCulled={false}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          color="#ffffff"
          map={rock.map}
          bumpMap={rock.bumpMap}
          bumpScale={0.08}
          roughness={0.88}
        />
      </instancedMesh>
    </group>
  );
}

/** Sunlit pollen by day, warm glowing fireflies by night. */
function AmbientMotes({
  paused,
  atmosphereRef,
}: {
  paused: boolean;
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const count = 48;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const seeds = useMemo(() => {
    const rng = createSeededRandom(334455);
    return Array.from({length: count}, () => ({
      ox: (rng() - 0.5) * 44,
      oy: 0.8 + rng() * 6.5,
      oz: (rng() - 0.5) * 44,
      speed: 0.4 + rng() * 0.6,
      phase: rng() * Math.PI * 2,
    }));
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({clock, camera}) => {
    if (paused || !meshRef.current) return;
    const t = clock.getElapsedTime();
    const g = atmosphereRef.current.nightGlow;
    if (matRef.current) {
      matRef.current.opacity = THREE.MathUtils.lerp(0.55, 0.9, g);
    }
    const cx = camera.position.x;
    const cz = camera.position.z;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const wx = cx + ((((s.ox + t * s.speed - cx) % 44) + 66) % 44) - 22;
      const wz =
        cz +
        ((((s.oz + Math.sin(t * 0.4 + s.phase) * 1.5 - cz) % 44) + 66) % 44) -
        22;
      const wy = s.oy + Math.sin(t * 1.3 + s.phase) * 0.45;
      dummy.position.set(wx, wy, wz);
      dummy.scale.setScalar(
        THREE.MathUtils.lerp(0.055, 0.095, g) + Math.sin(t * 3 + s.phase) * 0.02,
      );
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, count]}
      frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial ref={matRef} color="#fef08a" transparent opacity={0.6} />
    </instancedMesh>
  );
}

/** Reliable, Realistic PBR Winding Valley River with Animated Ripple Speculars, Depth Tint, Bank Foam & Earth Banks. */
function WindingRiver({
  paused,
  atmosphereRef,
}: {
  paused: boolean;
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const bankSoilBump = useMemo(() => getFarmSoilMaps().bumpMap, []);
  const riverWater = useMemo(() => createRiverWaterTextures(), []);
  const waterMatRef = useRef<THREE.MeshStandardMaterial>(null);

  // Rich natural earth/soil (mitti) riverbank texture: grassy rim -> warm dry soil -> damp clay waterline -> pebbly mud
  const soilBankTex = useMemo(() => {
    return createProceduralTexture(
      (ctx, w, h) => {
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, '#5f873f'); // Grassy top rim
        grad.addColorStop(0.14, '#8c6540'); // Exposed warm sunlit soil (mitti)
        grad.addColorStop(0.42, '#785231'); // Rich natural river earth
        grad.addColorStop(0.68, '#593a20'); // Damp waterline mud band
        grad.addColorStop(1, '#4a331d'); // Submerged riverbed soil
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        const rng = createSeededRandom(515199);
        for (let i = 0; i < 3200; i++) {
          const x = rng() * w;
          const y = rng() * h;
          const sz = 1 + rng() * 3;
          ctx.fillStyle =
            i % 3 === 0
              ? 'rgba(168, 130, 88, 0.25)'
              : i % 3 === 1
                ? 'rgba(66, 42, 22, 0.28)'
                : 'rgba(120, 113, 108, 0.22)';
          ctx.fillRect(x, y, sz, sz);
        }
      },
      256,
      1,
      18,
    );
  }, []);

  const {waterGeo, foamGeo, bedGeo, westBankGeo, eastBankGeo} = useMemo(() => {
    const segs = 112;
    const zStart = WATERFALL_Z + 1;
    const zEnd = SHORELINE_Z + 5;
    return {
      // Lowered river water ribbon sits cleanly inside the sloped earth/soil banks so ~1.7m of natural mitti bank shows on both sides!
      waterGeo: createCurvedRibbonGeometry(
        zStart,
        zEnd,
        segs,
        (z) => getRiverWestEdge(z) + 1.12,
        (z) => getRiverEastEdge(z) - 1.12,
        (z) => getRiverWaterY(z),
        (z) => getRiverWaterY(z),
        1,
      ),
      foamGeo: createCurvedRibbonGeometry(
        zStart,
        zEnd,
        segs,
        (z) => getRiverWestEdge(z) + 1.22,
        (z) => getRiverEastEdge(z) - 1.22,
        (z) => getRiverWaterY(z) + 0.035,
        (z) => getRiverWaterY(z) + 0.035,
        1,
      ),
      bedGeo: createCurvedRibbonGeometry(
        zStart,
        zEnd,
        segs,
        (z) => getRiverWestEdge(z) + 1.8,
        (z) => getRiverEastEdge(z) - 1.8,
        (z) => getRiverWaterY(z) - 1.22,
        (z) => getRiverWaterY(z) - 1.22,
        16,
      ),
      // Wide exposed sloped natural earth/soil (mitti) banks descending from grass rim to riverbed
      westBankGeo: createCurvedRibbonGeometry(
        zStart,
        zEnd,
        segs,
        (z) => getRiverWestEdge(z) - 0.55,
        (z) => getRiverWestEdge(z) + 3.0,
        (z) => getGroundElevation(z) + 0.03,
        (z) => getRiverWaterY(z) - 1.22,
        18,
      ),
      eastBankGeo: createCurvedRibbonGeometry(
        zStart,
        zEnd,
        segs,
        (z) => getRiverEastEdge(z) + 0.55,
        (z) => getRiverEastEdge(z) - 3.0,
        (z) => getGroundElevation(z) + 0.03,
        (z) => getRiverWaterY(z) - 1.22,
        18,
      ),
    };
  }, []);

  useEffect(() => {
    return () => {
      riverWater.colorMap.dispose();
      riverWater.bumpMap.dispose();
      riverWater.foamMap?.dispose();
      soilBankTex.dispose();
      waterGeo.dispose();
      foamGeo.dispose();
      bedGeo.dispose();
      westBankGeo.dispose();
      eastBankGeo.dispose();
    };
  }, [
    riverWater,
    soilBankTex,
    waterGeo,
    foamGeo,
    bedGeo,
    westBankGeo,
    eastBankGeo,
  ]);

  useFrame(({clock}, delta) => {
    syncStandardWaterMood(waterMatRef.current, atmosphereRef.current, false);
    if (paused) return;
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    // Natural flowing downstream river current + sparkling cross-ripple bump motion
    riverWater.colorMap.offset.y -= dt * 0.4;
    riverWater.bumpMap.offset.y -= dt * 0.58;
    riverWater.bumpMap.offset.x = Math.sin(t * 0.65) * 0.04;
    if (riverWater.foamMap) {
      riverWater.foamMap.offset.y -= dt * 0.68;
      riverWater.foamMap.offset.x = Math.sin(t * 0.9) * 0.015;
    }
  });

  return (
    <group>
      <mesh geometry={bedGeo} receiveShadow>
        <meshStandardMaterial
          color="#594630"
          bumpMap={bankSoilBump}
          bumpScale={0.12}
          roughness={0.95}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Exposed Natural Earth / Soil (Mitti) Riverbanks showing above the lowered river waterline */}
      <mesh geometry={westBankGeo} receiveShadow>
        <meshStandardMaterial
          map={soilBankTex}
          bumpMap={bankSoilBump}
          bumpScale={0.14}
          roughness={0.93}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={eastBankGeo} receiveShadow>
        <meshStandardMaterial
          map={soilBankTex}
          bumpMap={bankSoilBump}
          bumpScale={0.14}
          roughness={0.93}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Always-Visible Standard PBR Flowing River Surface (rich depth + animated ripple bump speculars) */}
      <mesh geometry={waterGeo} receiveShadow>
        <meshStandardMaterial
          ref={waterMatRef}
          map={riverWater.colorMap}
          bumpMap={riverWater.bumpMap}
          bumpScale={0.075}
          color="#cceeff"
          roughness={0.12}
          metalness={0.24}
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Animated surface current, bank foam & whitewater shimmer layer */}
      {riverWater.foamMap && (
        <mesh geometry={foamGeo}>
          <meshBasicMaterial
            map={riverWater.foamMap}
            transparent
            opacity={0.76}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

/** Three Clearly Separated, Solid, Signed Animal Homes with Step-by-Step Level Unlocks. */
function SeparateAnimalHomes({
  animalHomes,
  playerLevel,
  atmosphereRef,
}: {
  animalHomes: Record<AnimalHomeId, AnimalHomeState>;
  playerLevel: number;
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const cowUnlocked = playerLevel >= LEVEL_UNLOCKS.cow;
  const coopUnlocked = playerLevel >= LEVEL_UNLOCKS.chicken;
  const sheepUnlocked = playerLevel >= LEVEL_UNLOCKS.sheep;

  const cowTex = useMemo(
    () =>
      createSignTexture(
        cowUnlocked ? 'COW SHED' : 'COW SHED: LOCKED',
        !cowUnlocked
          ? `UNLOCK AT LEVEL ${LEVEL_UNLOCKS.cow}`
          : animalHomes.cowShed.stage === 2
            ? 'MILK READY! COLLECT'
            : animalHomes.cowShed.stage === 1
              ? 'COWS FED • PRODUCING'
              : 'FEED COWS FOR MILK',
        cowUnlocked ? '#1e3a5f' : '#451a03',
        cowUnlocked ? '#38bdf8' : '#f59e0b',
        '#f0f9ff',
        '#fde047',
      ),
    [animalHomes.cowShed.stage, cowUnlocked],
  );

  const coopTex = useMemo(
    () =>
      createSignTexture(
        coopUnlocked ? 'CHICKEN COOP' : 'CHICKEN COOP: LOCKED',
        !coopUnlocked
          ? `UNLOCK AT LEVEL ${LEVEL_UNLOCKS.chicken}`
          : animalHomes.chickenCoop.stage === 2
            ? 'EGGS (ANDE) READY!'
            : animalHomes.chickenCoop.stage === 1
              ? 'HENS FED • LAYING'
              : 'FEED HENS FOR EGGS',
        coopUnlocked ? '#5c2d0c' : '#451a03',
        coopUnlocked ? '#fbbf24' : '#f59e0b',
        '#fef3c7',
        '#fde047',
      ),
    [animalHomes.chickenCoop.stage, coopUnlocked],
  );

  const sheepTex = useMemo(
    () =>
      createSignTexture(
        sheepUnlocked ? 'SHEEP PEN' : 'SHEEP PEN: LOCKED',
        !sheepUnlocked
          ? `UNLOCK AT LEVEL ${LEVEL_UNLOCKS.sheep}`
          : animalHomes.sheepPen.stage === 2
            ? 'FLOCK HAPPY! COLLECT'
            : animalHomes.sheepPen.stage === 1
              ? 'SHEEP FED • GRAZING'
              : 'FEED SHEEP FLOCK',
        sheepUnlocked ? '#14532d' : '#451a03',
        sheepUnlocked ? '#86efac' : '#f59e0b',
        '#f0fdf4',
        '#fef08a',
      ),
    [animalHomes.sheepPen.stage, sheepUnlocked],
  );

  useEffect(() => {
    return () => {
      cowTex.dispose();
      coopTex.dispose();
      sheepTex.dispose();
    };
  }, [cowTex, coopTex, sheepTex]);

  const cowStage = animalHomes.cowShed.stage;
  const coopStage = animalHomes.chickenCoop.stage;
  const sheepStage = animalHomes.sheepPen.stage;

  return (
    <group>
      {/* === 1. COW SHED & GRAZING PEN (x: -36, z: -18, opens East) === */}
      <group position={[-36, 0, -18]}>
        <mesh position={[1.2, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[10.5, 9.5]} />
          <meshStandardMaterial color="#b89862" roughness={0.95} />
        </mesh>
        <RigidBody type="fixed" colliders={false} name="cow-shed">
          <CuboidCollider args={[0.25, 1.8, 3.8]} position={[-3.2, 1.8, 0]} />
          <CuboidCollider args={[3.2, 1.8, 0.25]} position={[0, 1.8, -3.7]} />
          <CuboidCollider args={[3.2, 1.8, 0.25]} position={[0, 1.8, 3.7]} />
          {/* Timber shelter walls & pitched roof */}
          <mesh position={[-3.2, 1.65, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.3, 3.3, 7.4]} />
            <meshStandardMaterial color="#6e4423" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.65, -3.65]} castShadow receiveShadow>
            <boxGeometry args={[6.4, 3.3, 0.28]} />
            <meshStandardMaterial color="#7a4c28" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.65, 3.65]} castShadow receiveShadow>
            <boxGeometry args={[6.4, 3.3, 0.28]} />
            <meshStandardMaterial color="#7a4c28" roughness={0.9} />
          </mesh>
          <mesh position={[0.2, 3.45, 0]} rotation={[0, 0, -0.14]} castShadow>
            <boxGeometry args={[7.4, 0.26, 8.2]} />
            <meshStandardMaterial color="#8c3b20" roughness={0.85} />
          </mesh>
          {/* Hay Feed Trough */}
          <mesh position={[-2.1, 0.45, 0]} castShadow>
            <boxGeometry args={[1.0, 0.65, 4.4]} />
            <meshStandardMaterial color="#59351c" roughness={0.9} />
          </mesh>
          <mesh position={[-2.1, 0.82, 0]}>
            <boxGeometry args={[0.82, 0.24, 4.0]} />
            <meshStandardMaterial
              color={cowStage > 0 ? '#eab308' : '#786240'}
              roughness={0.95}
            />
          </mesh>
          {/* Traditional Silver Milk Cans (appear brimming when Milk is ready!) */}
          {cowStage === 2 &&
            [-0.9, 0.9].map((mz, idx) => (
              <group key={idx} position={[3.3, 0, mz]}>
                <mesh position={[0, 0.36, 0]} castShadow>
                  <cylinderGeometry args={[0.22, 0.26, 0.72, 12]} />
                  <meshStandardMaterial
                    color="#e2e8f0"
                    metalness={0.6}
                    roughness={0.28}
                  />
                </mesh>
                <mesh position={[0, 0.78, 0]}>
                  <cylinderGeometry args={[0.16, 0.22, 0.16, 12]} />
                  <meshStandardMaterial color="#ffffff" emissive="#bae6fd" emissiveIntensity={0.4} />
                </mesh>
              </group>
            ))}
          <WarmLantern position={[3.2, 2.75, 3.2]} atmosphereRef={atmosphereRef} />
        </RigidBody>

        {/* Lock board (completely removed once Cow Shed unlocks at Level 3!) */}
        {!cowUnlocked && (
          <group position={[4.2, 0, 4.3]} rotation={[0, 0.5, 0]}>
            <mesh position={[0, 0.9, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.1, 1.8, 8]} />
              <meshStandardMaterial color="#59351c" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.7, 0]} castShadow>
              <boxGeometry args={[2.7, 1.0, 0.12]} />
              <meshStandardMaterial color="#3b2412" />
            </mesh>
            <mesh position={[0, 1.7, 0.07]}>
              <planeGeometry args={[2.56, 0.9]} />
              <meshBasicMaterial map={cowTex} />
            </mesh>
            <mesh position={[0, 1.7, -0.07]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[2.56, 0.9]} />
              <meshBasicMaterial map={cowTex} />
            </mesh>
          </group>
        )}

        {/* Ground Interaction Ring */}
        <mesh position={[5.4, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.05, 1.4, 24]} />
          <meshBasicMaterial
            color={cowStage === 2 ? '#38bdf8' : cowStage === 1 ? '#fde047' : '#f59e0b'}
            transparent
            opacity={0.85}
          />
        </mesh>
      </group>

      {/* === 2. CHICKEN COOP & EGG NEST YARD (shifted slightly back North to x: -17, z: -35.0 for clear front & side access path!) === */}
      <group position={[-17, 0, -35.0]}>
        <mesh position={[0, 0.025, 0.8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[8.5, 7.6]} />
          <meshStandardMaterial color="#c4a66a" roughness={0.95} />
        </mesh>
        <RigidBody type="fixed" colliders={false} name="chicken-coop">
          <CuboidCollider args={[2.2, 1.5, 1.6]} position={[0, 1.5, -1.2]} />
          {/* Raised wooden coop cabin */}
          {[
            [-1.9, -2.4],
            [1.9, -2.4],
            [-1.9, 0.0],
            [1.9, 0.0],
          ].map(([px, pz], idx) => (
            <mesh key={idx} position={[px, 0.35, pz]} castShadow>
              <cylinderGeometry args={[0.1, 0.11, 0.7, 8]} />
              <meshStandardMaterial color="#59351c" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0, 1.45, -1.2]} castShadow receiveShadow>
            <boxGeometry args={[4.2, 1.8, 2.8]} />
            <meshStandardMaterial color="#a65b2a" roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.85, -1.2]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[3.5, 1.35, 4]} />
            <meshStandardMaterial color="#b84a2a" roughness={0.82} />
          </mesh>
          {/* Wooden chicken ramp */}
          <mesh position={[0, 0.42, 0.75]} rotation={[0.45, 0, 0]} castShadow>
            <boxGeometry args={[0.95, 0.1, 1.5]} />
            <meshStandardMaterial color="#875b34" roughness={0.9} />
          </mesh>
          {/* Straw Egg Nests with visible 3D White Eggs (Ande) when Ready! */}
          {[-1.5, 1.5].map((nx, idx) => (
            <group key={idx} position={[nx, 0.18, 1.25]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.52, 0.16, 8, 14]} />
                <meshStandardMaterial color="#eab308" roughness={0.95} />
              </mesh>
              <mesh position={[0, -0.04, 0]}>
                <cylinderGeometry args={[0.48, 0.52, 0.14, 12]} />
                <meshStandardMaterial color="#ca8a04" roughness={0.95} />
              </mesh>
              {coopStage === 2 &&
                [
                  [-0.16, 0.12, -0.08],
                  [0.16, 0.12, -0.06],
                  [0, 0.14, 0.15],
                ].map(([ex, ey, ez], eIdx) => (
                  <mesh
                    key={eIdx}
                    position={[ex, ey, ez]}
                    scale={[0.85, 1.22, 0.85]}
                    castShadow>
                    <sphereGeometry args={[0.13, 10, 10]} />
                    <meshStandardMaterial
                      color="#fffbeb"
                      emissive="#fef08a"
                      emissiveIntensity={0.35}
                      roughness={0.3}
                    />
                  </mesh>
                ))}
            </group>
          ))}
        </RigidBody>

        {/* Fenced Coop Side Walls */}
        <FenceSegment x={-4.2} z={0.8} length={7.4} rotY={Math.PI / 2} />
        <FenceSegment x={4.2} z={0.8} length={7.4} rotY={Math.PI / 2} />
        <FenceSegment x={0} z={-2.9} length={8.4} rotY={0} />

        {/* Lock board (completely removed once Chicken Coop unlocks at Level 5!) */}
        {!coopUnlocked && (
          <group position={[3.6, 0, 3.6]}>
            <mesh position={[0, 0.9, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.1, 1.8, 8]} />
              <meshStandardMaterial color="#59351c" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.7, 0]} castShadow>
              <boxGeometry args={[2.7, 1.0, 0.12]} />
              <meshStandardMaterial color="#3b2412" />
            </mesh>
            <mesh position={[0, 1.7, 0.07]}>
              <planeGeometry args={[2.56, 0.9]} />
              <meshBasicMaterial map={coopTex} />
            </mesh>
            <mesh position={[0, 1.7, -0.07]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[2.56, 0.9]} />
              <meshBasicMaterial map={coopTex} />
            </mesh>
          </group>
        )}

        <mesh position={[0, 0.04, 4.3]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.05, 1.4, 24]} />
          <meshBasicMaterial
            color={coopStage === 2 ? '#fef08a' : coopStage === 1 ? '#4ade80' : '#f59e0b'}
            transparent
            opacity={0.88}
          />
        </mesh>
      </group>

      {/* === 3. SHEEP PEN & SHELTER (shifted slightly back North to x: -1, z: -35.5 for clear front & side access path!) === */}
      <group position={[-1, 0, -35.5]}>
        <mesh position={[0, 0.025, 0.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[9.0, 8.2]} />
          <meshStandardMaterial color="#6e9644" roughness={0.95} />
        </mesh>
        <RigidBody type="fixed" colliders={false} name="sheep-pen-shelter">
          <CuboidCollider args={[2.6, 1.4, 1.4]} position={[0, 1.4, -2.4]} />
          <mesh position={[-2.2, 1.25, -2.4]} castShadow>
            <cylinderGeometry args={[0.12, 0.14, 2.5, 8]} />
            <meshStandardMaterial color="#5c3a1e" roughness={0.9} />
          </mesh>
          <mesh position={[2.2, 1.25, -2.4]} castShadow>
            <cylinderGeometry args={[0.12, 0.14, 2.5, 8]} />
            <meshStandardMaterial color="#5c3a1e" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.55, -2.4]} rotation={[0.18, 0, 0]} castShadow>
            <boxGeometry args={[5.4, 0.22, 3.2]} />
            <meshStandardMaterial color="#875b34" roughness={0.88} />
          </mesh>
          {/* Hay rack */}
          <mesh position={[0, 0.55, -2.4]} castShadow>
            <boxGeometry args={[3.2, 0.55, 0.85]} />
            <meshStandardMaterial color="#5c3a1e" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.88, -2.4]}>
            <boxGeometry args={[2.9, 0.22, 0.68]} />
            <meshStandardMaterial
              color={sheepStage > 0 ? '#eab308' : '#786240'}
              roughness={0.95}
            />
          </mesh>
        </RigidBody>

        <FenceSegment x={-4.5} z={0.6} length={8.0} rotY={Math.PI / 2} />
        <FenceSegment x={4.5} z={0.6} length={8.0} rotY={Math.PI / 2} />
        <FenceSegment x={0} z={-3.4} length={9.0} rotY={0} />

        {/* Lock board (completely removed once Sheep Pen unlocks at Level 7!) */}
        {!sheepUnlocked && (
          <group position={[3.8, 0, 3.8]}>
            <mesh position={[0, 0.9, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.1, 1.8, 8]} />
              <meshStandardMaterial color="#59351c" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.7, 0]} castShadow>
              <boxGeometry args={[2.7, 1.0, 0.12]} />
              <meshStandardMaterial color="#3b2412" />
            </mesh>
            <mesh position={[0, 1.7, 0.07]}>
              <planeGeometry args={[2.56, 0.9]} />
              <meshBasicMaterial map={sheepTex} />
            </mesh>
            <mesh position={[0, 1.7, -0.07]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[2.56, 0.9]} />
              <meshBasicMaterial map={sheepTex} />
            </mesh>
          </group>
        )}

        <mesh position={[0, 0.04, 4.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.05, 1.4, 24]} />
          <meshBasicMaterial
            color={sheepStage === 2 ? '#4ade80' : sheepStage === 1 ? '#fde047' : '#f59e0b'}
            transparent
            opacity={0.85}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Solid Farm Market Stall. */
function FarmMarketStall({
  atmosphereRef,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const signTex = useMemo(
    () =>
      createSignTexture(
        'FARM MARKET',
        'SELL CROPS, FRUIT, MILK & EGGS',
        '#14532d',
        '#fbbf24',
        '#fef9c3',
        '#86efac',
      ),
    [],
  );

  useEffect(() => {
    return () => signTex.dispose();
  }, [signTex]);

  return (
    <group position={[MARKET_STALL_POS.x, 0, MARKET_STALL_POS.z]}>
      <RigidBody type="fixed" colliders={false} name="farm-market-stall">
        <CuboidCollider args={[2.5, 1.5, 1.35]} position={[0, 1.5, 0]} />

        <mesh position={[0, 0.1, 0]} receiveShadow>
          <boxGeometry args={[5.2, 0.2, 2.8]} />
          <meshStandardMaterial color="#785230" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.65, 0.3]} castShadow receiveShadow>
          <boxGeometry args={[4.6, 1.0, 1.4]} />
          <meshStandardMaterial color="#9c6638" roughness={0.88} />
        </mesh>
        {[
          [-2.2, -1.0],
          [2.2, -1.0],
          [-2.2, 1.0],
          [2.2, 1.0],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px, 1.5, pz]} castShadow>
            <boxGeometry args={[0.2, 2.9, 0.2]} />
            <meshStandardMaterial color="#59381d" roughness={0.9} />
          </mesh>
        ))}

        {[-1.8, -0.9, 0, 0.9, 1.8].map((sx, idx) => (
          <group key={idx} position={[sx, 2.95, 0.05]}>
            <mesh rotation={[0.22, 0, 0]} castShadow>
              <boxGeometry args={[0.92, 0.14, 3.2]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? '#dc2626' : '#fef3c7'}
                roughness={0.74}
              />
            </mesh>
            {/* Scalloped decorative front awning valance */}
            <mesh position={[0, -0.35, 1.56]} scale={[1.05, 0.72, 0.25]}>
              <sphereGeometry args={[0.42, 10, 8]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? '#dc2626' : '#fef3c7'}
                roughness={0.76}
              />
            </mesh>
          </group>
        ))}

        {[
          {x: -1.65, color: '#22c55e'},
          {x: -1.0, color: '#eab308'},
          {x: -0.35, color: '#ef4444'},
          {x: 0.35, color: '#f59e0b'},
          {x: 1.0, color: '#e0f2fe'},
          {x: 1.65, color: '#fef3c7'},
        ].map((crate, idx) => (
          <group key={idx} position={[crate.x, 1.24, 0.35]}>
            <mesh castShadow>
              <boxGeometry args={[0.56, 0.24, 0.68]} />
              <meshStandardMaterial color="#6b4423" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <sphereGeometry args={[0.2, 10, 8]} />
              <meshStandardMaterial color={crate.color} roughness={0.5} />
            </mesh>
          </group>
        ))}

        <mesh position={[0, 3.65, 1.05]} castShadow>
          <boxGeometry args={[3.8, 1.25, 0.14]} />
          <meshStandardMaterial color="#451a03" roughness={0.85} />
        </mesh>
        <mesh position={[0, 3.65, 1.14]}>
          <planeGeometry args={[3.65, 1.15]} />
          <meshBasicMaterial map={signTex} />
        </mesh>

        <WarmLantern position={[-2.1, 2.35, 1.15]} atmosphereRef={atmosphereRef} />
        <WarmLantern position={[2.1, 2.35, 1.15]} atmosphereRef={atmosphereRef} />
      </RigidBody>

      <mesh position={[0, 0.04, 2.75]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.15, 1.55, 24]} />
        <meshBasicMaterial color="#34d399" transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, 0.035, 2.75]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.15, 24]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.28} />
      </mesh>
    </group>
  );
}

/** Main Desi Farmhouse, Courtyard, Clear Dirt Paths, Animal Homes, Market, Desi Godam (Barn) & Wooden Bridge. */
function FarmhouseEstate({
  atmosphereRef,
  animalHomes,
  playerLevel,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
  animalHomes: Record<AnimalHomeId, AnimalHomeState>;
  playerLevel: number;
}) {
  const courtyardMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const laneMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const bridgeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const windowLeftMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const windowRightMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const wellWaterRef = useRef<THREE.MeshStandardMaterial>(null);
  const interiorLampRef = useRef<THREE.PointLight>(null);

  const wallTex = useMemo(() => {
    return createProceduralTexture(
      (ctx, w, h) => {
        ctx.fillStyle = THEME.farmhousePlaster;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 2400; i++) {
          ctx.fillStyle =
            i % 2 === 0 ? 'rgba(180,145,105,0.14)' : 'rgba(255,250,240,0.16)';
          ctx.fillRect(
            (i * 53) % w,
            (i * 97) % h,
            2 + (i % 3),
            2 + (i % 2),
          );
        }
        ctx.fillStyle = THEME.farmhouseTrim;
        ctx.fillRect(0, h - 26, w, 26);
      },
      128,
      2,
      1,
    );
  }, []);

  const wellBrickTex = useMemo(() => {
    return createProceduralTexture(
      (ctx, w, h) => {
        // Warm mortar background
        ctx.fillStyle = '#a89b89';
        ctx.fillRect(0, 0, w, h);
        const rows = 8;
        const cols = 6;
        const rh = h / rows;
        const cw = w / cols;
        const brickColors = ['#9c5a3c', '#8c4e32', '#7c6e62', '#8f5d42', '#70655b'];
        for (let r = 0; r < rows; r++) {
          const offset = (r % 2) * (cw * 0.5);
          for (let c = -1; c <= cols; c++) {
            ctx.fillStyle = brickColors[(r * 3 + c + 12) % brickColors.length];
            ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
          }
        }
      },
      128,
      3,
      2,
    );
  }, []);

  const dirtPathTex = useMemo(() => {
    return createProceduralTexture(
      (ctx, w, h) => {
        ctx.fillStyle = '#c2a376';
        ctx.fillRect(0, 0, w, h);
        const rng = createSeededRandom(448822);
        // Subtle sunlit earth patches & compacted cart track warmth
        for (let i = 0; i < 36; i++) {
          const rx = rng() * w;
          const ry = rng() * h;
          const rad = 12 + rng() * 26;
          ctx.fillStyle =
            i % 2 === 0
              ? 'rgba(155, 118, 72, 0.16)'
              : 'rgba(222, 196, 152, 0.18)';
          ctx.beginPath();
          ctx.arc(rx, ry, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        // Fine sand grain & tiny embedded gravel specks
        for (let i = 0; i < 3800; i++) {
          const r = rng();
          ctx.fillStyle =
            r < 0.35
              ? 'rgba(130, 96, 56, 0.32)'
              : r < 0.72
                ? 'rgba(232, 206, 165, 0.3)'
                : 'rgba(120, 113, 108, 0.25)';
          ctx.fillRect(rng() * w, rng() * h, 1.5 + rng() * 1.8, 1.5 + rng() * 1.8);
        }
      },
      256,
      8,
      2,
    );
  }, []);

  const dairyFarmSignTex = useMemo(
    () =>
      createSignTexture(
        'DESI GODAM & DAIRY',
        'WALK INSIDE • GRAIN, FEED & DAIRY',
        '#4a1d0d',
        '#fbbf24',
        '#fef3c7',
        '#86efac',
      ),
    [],
  );

  useEffect(() => {
    return () => {
      wallTex.dispose();
      wellBrickTex.dispose();
      dirtPathTex.dispose();
      dairyFarmSignTex.dispose();
    };
  }, [wallTex, wellBrickTex, dirtPathTex, dairyFarmSignTex]);

  useFrame(() => {
    const rb = atmosphereRef.current.rainBlend;
    const ng = atmosphereRef.current.nightGlow;
    if (courtyardMatRef.current) {
      courtyardMatRef.current.roughness = THREE.MathUtils.lerp(0.95, 0.32, rb);
      courtyardMatRef.current.metalness = THREE.MathUtils.lerp(0, 0.18, rb);
    }
    if (laneMatRef.current) {
      laneMatRef.current.roughness = THREE.MathUtils.lerp(0.94, 0.32, rb);
      laneMatRef.current.metalness = THREE.MathUtils.lerp(0, 0.18, rb);
    }
    if (bridgeMatRef.current) {
      bridgeMatRef.current.roughness = THREE.MathUtils.lerp(0.88, 0.36, rb);
    }
    const winEmit = THREE.MathUtils.lerp(0.2, 1.75, ng);
    if (windowLeftMatRef.current) windowLeftMatRef.current.emissiveIntensity = winEmit;
    if (windowRightMatRef.current) windowRightMatRef.current.emissiveIntensity = winEmit;
    if (interiorLampRef.current) {
      interiorLampRef.current.intensity = THREE.MathUtils.lerp(7, 16, ng);
    }
    if (wellWaterRef.current) {
      wellWaterRef.current.emissiveIntensity = 0.14 + Math.sin(performance.now() * 0.003) * 0.05;
    }
  });

  return (
    <group>
      {/* Warm packed-earth Farmhouse Courtyard */}
      <mesh
        position={[-11, 0.02, -12]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[24, 20]} />
        <meshStandardMaterial
          ref={courtyardMatRef}
          map={dirtPathTex}
          color="#dcc096"
          roughness={0.92}
        />
      </mesh>

      {/* === CLEAR NATURAL DIRT PATHWAYS IN FRONT OF FARMHOUSE & CONNECTING EVERY KEY AREA === */}
      {/* 1) Main East-West Valley Dirt Road (Bazaar <-> Farmhouse <-> Market <-> Bridge <-> Royal Garden) */}
      <mesh
        position={[17, 0.025, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[74, 5.4]} />
        <meshStandardMaterial
          ref={laneMatRef}
          map={dirtPathTex}
          color="#d2b488"
          roughness={0.92}
        />
      </mesh>

      {/* 2) Clear Front Farmhouse Walkway right out of the verandah steps -> South Courtyard Gate -> Main Road -> Field 1 Entryway */}
      <mesh
        position={[-11.4, 0.028, -4.6]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[5.4, 9.6]} />
        <meshStandardMaterial map={dirtPathTex} color="#cfa979" roughness={0.92} />
      </mesh>
      <mesh
        position={[-12.2, 0.026, 4.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[4.0, 7.6]} />
        <meshStandardMaterial map={dirtPathTex} color="#d2b488" roughness={0.92} />
      </mesh>

      {/* 3) Field 2 North Entryway Dirt Spur + Farm Market & Orchard (Baagh) North Dirt Path */}
      <mesh
        position={[1.8, 0.026, 4.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[3.8, 7.6]} />
        <meshStandardMaterial map={dirtPathTex} color="#d2b488" roughness={0.92} />
      </mesh>
      <mesh
        position={[11.5, 0.026, -8.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[4.2, 13.5]} />
        <meshStandardMaterial map={dirtPathTex} color="#d2b488" roughness={0.92} />
      </mesh>

      {/* 4) Direct Courtyard Dirt Path West to the Cow Shed (open gateway in West fence!) */}
      <mesh
        position={[-26.2, 0.026, -18.0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[10.5, 3.8]} />
        <meshStandardMaterial map={dirtPathTex} color="#d2b488" roughness={0.92} />
      </mesh>

      {/* 5) Clear North Pasture Dirt Path from Farmhouse Courtyard -> Wide Access Lane along Shifted Chicken Coop & Sheep Pen */}
      <mesh
        position={[-9.5, 0.026, -26.0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[4.0, 10.2]} />
        <meshStandardMaterial map={dirtPathTex} color="#d2b488" roughness={0.92} />
      </mesh>
      <mesh
        position={[-9.2, 0.026, -29.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[21.5, 3.8]} />
        <meshStandardMaterial map={dirtPathTex} color="#d2b488" roughness={0.92} />
      </mesh>

      {/* 6) Clear Front Walkway in front of the Shifted Desi Godam (Barn) connecting Main Road, Godam & Field 1 West Gate */}
      <mesh
        position={[-24.8, 0.026, 10.0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[4.4, 18.0]} />
        <meshStandardMaterial map={dirtPathTex} color="#d2b488" roughness={0.92} />
      </mesh>
      <mesh
        position={[-28.2, 0.026, 14.0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[9.5, 4.4]} />
        <meshStandardMaterial map={dirtPathTex} color="#d4b68c" roughness={0.92} />
      </mesh>
      <mesh
        position={[-33.5, 0.026, 4.5]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[3.8, 8.2]} />
        <meshStandardMaterial map={dirtPathTex} color="#d2b488" roughness={0.92} />
      </mesh>

      {/* 7) Scenic dirt farm trail leading South from the Market/Bridge lane straight to the Bandargah Beach & Pier */}
      <mesh
        position={[HARBOR_PIER_X, 0.024, 30]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[4.4, 54]} />
        <meshStandardMaterial map={dirtPathTex} color="#d2b488" roughness={0.92} />
      </mesh>

      {/* === ENTERABLE MAIN DESI FARMHOUSE (Hollow Solid Walls + Walkable Doorway + Furnished Interior Room) === */}
      <RigidBody
        type="fixed"
        position={[-14, 0, -14]}
        colliders={false}
        name="farmhouse">
        {/* Walkable plinth floor + gentle front entry ramp */}
        <CuboidCollider args={[4.7, 0.16, 4.4]} position={[0, 0.16, 0.8]} friction={0.85} />
        <CuboidCollider
          args={[1.6, 0.14, 0.8]}
          position={[0, 0.1, 5.5]}
          rotation={[0.22, 0, 0]}
          friction={0.85}
        />
        {/* Hollow solid outer walls leaving a wide 2.2m open front doorway at x in [-1.1..1.1], z = +3.25 */}
        <CuboidCollider args={[4.3, 2.0, 0.22]} position={[0, 2.2, -3.2]} />
        <CuboidCollider args={[0.22, 2.0, 3.3]} position={[-4.2, 2.2, 0]} />
        <CuboidCollider args={[0.22, 2.0, 3.3]} position={[4.2, 2.2, 0]} />
        <CuboidCollider args={[1.55, 2.0, 0.22]} position={[-2.75, 2.2, 3.25]} />
        <CuboidCollider args={[1.55, 2.0, 0.22]} position={[2.75, 2.2, 3.25]} />
        <CuboidCollider args={[0.24, 1.8, 0.24]} position={[-3.8, 1.8, 4.7]} />
        <CuboidCollider args={[0.24, 1.8, 0.24]} position={[3.8, 1.8, 4.7]} />

        {/* Raised stone plinth + entry doorstep */}
        <mesh position={[0, 0.16, 0.8]} castShadow receiveShadow>
          <boxGeometry args={[9.4, 0.32, 8.8]} />
          <meshStandardMaterial color="#8c7a6b" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.08, 5.5]} receiveShadow>
          <boxGeometry args={[2.8, 0.16, 1.0]} />
          <meshStandardMaterial color="#9c8978" roughness={0.92} />
        </mesh>

        {/* Interior Terracotta Floor & Woven Desi Carpet Rug */}
        <mesh position={[0, 0.33, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[8.2, 6.2]} />
          <meshStandardMaterial color="#b56541" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.34, 0.15]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[3.4, 2.6]} />
          <meshStandardMaterial color="#991b1b" roughness={0.94} />
        </mesh>
        <mesh position={[0, 0.345, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.8, 2.0]} />
          <meshStandardMaterial color="#d97706" roughness={0.94} />
        </mesh>

        {/* Hollow Mud-Plaster Exterior & Interior Walls */}
        {/* Back wall */}
        <mesh position={[0, 2.22, -3.2]} castShadow receiveShadow>
          <boxGeometry args={[8.6, 3.8, 0.34]} />
          <meshStandardMaterial map={wallTex} roughness={0.88} />
        </mesh>
        {/* Left & Right walls */}
        <mesh position={[-4.18, 2.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.34, 3.8, 6.6]} />
          <meshStandardMaterial map={wallTex} roughness={0.88} />
        </mesh>
        <mesh position={[4.18, 2.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.34, 3.8, 6.6]} />
          <meshStandardMaterial map={wallTex} roughness={0.88} />
        </mesh>
        {/* Front-Left, Front-Right & Doorway Header Walls */}
        <mesh position={[-2.7, 2.22, 3.22]} castShadow receiveShadow>
          <boxGeometry args={[3.18, 3.8, 0.34]} />
          <meshStandardMaterial map={wallTex} roughness={0.88} />
        </mesh>
        <mesh position={[2.7, 2.22, 3.22]} castShadow receiveShadow>
          <boxGeometry args={[3.18, 3.8, 0.34]} />
          <meshStandardMaterial map={wallTex} roughness={0.88} />
        </mesh>
        <mesh position={[0, 3.45, 3.22]} castShadow receiveShadow>
          <boxGeometry args={[2.24, 1.35, 0.34]} />
          <meshStandardMaterial map={wallTex} roughness={0.88} />
        </mesh>
        {/* Carved Wooden Doorway Frame + Open Door Panel swung inward */}
        <mesh position={[-1.12, 1.56, 3.24]}>
          <boxGeometry args={[0.16, 2.5, 0.42]} />
          <meshStandardMaterial color="#59351e" roughness={0.85} />
        </mesh>
        <mesh position={[1.12, 1.56, 3.24]}>
          <boxGeometry args={[0.16, 2.5, 0.42]} />
          <meshStandardMaterial color="#59351e" roughness={0.85} />
        </mesh>
        <mesh position={[0, 2.8, 3.24]}>
          <boxGeometry args={[2.42, 0.16, 0.42]} />
          <meshStandardMaterial color="#59351e" roughness={0.85} />
        </mesh>
        <mesh position={[-1.55, 1.52, 2.55]} rotation={[0, 1.05, 0]} castShadow>
          <boxGeometry args={[1.3, 2.4, 0.1]} />
          <meshStandardMaterial color="#6e4124" roughness={0.85} />
        </mesh>

        {/* === COZY FURNISHED FARMHOUSE INTERIOR ROOM === */}
        {/* Interior Wooden Bed / Charpai with warm quilt & pillow (Back-Left corner; usable for Lv.4 Sleep!) */}
        <group position={[-2.4, 0.32, -1.6]}>
          <mesh position={[0, 0.34, 0]} castShadow>
            <boxGeometry args={[2.4, 0.24, 1.55]} />
            <meshStandardMaterial color="#784824" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.52, 0]} castShadow>
            <boxGeometry args={[2.25, 0.18, 1.4]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.92} />
          </mesh>
          <mesh position={[0.32, 0.56, 0]}>
            <boxGeometry args={[1.52, 0.16, 1.42]} />
            <meshStandardMaterial color="#b91c1c" roughness={0.9} />
          </mesh>
          <mesh position={[-0.82, 0.66, 0]} scale={[0.7, 0.45, 1.15]}>
            <sphereGeometry args={[0.38, 10, 8]} />
            <meshStandardMaterial color="#fde68a" roughness={0.9} />
          </mesh>
        </group>

        {/* Interior Wooden Dining Table + Brass Pitcher & Fruit Bowl (Back-Right) */}
        <group position={[2.2, 0.32, -1.4]}>
          <mesh position={[0, 0.78, 0]} castShadow>
            <boxGeometry args={[1.8, 0.12, 1.15]} />
            <meshStandardMaterial color="#6b4223" roughness={0.85} />
          </mesh>
          {[
            [-0.75, -0.45],
            [0.75, -0.45],
            [-0.75, 0.45],
            [0.75, 0.45],
          ].map(([lx, lz], idx) => (
            <mesh key={idx} position={[lx, 0.38, lz]}>
              <cylinderGeometry args={[0.055, 0.055, 0.76, 8]} />
              <meshStandardMaterial color="#59351c" />
            </mesh>
          ))}
          {/* Brass pitcher & fruit bowl on table */}
          <mesh position={[-0.35, 1.0, 0]}>
            <sphereGeometry args={[0.16, 10, 8]} />
            <meshStandardMaterial color="#eab308" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0.38, 0.92, 0.05]}>
            <cylinderGeometry args={[0.24, 0.15, 0.14, 10]} />
            <meshStandardMaterial color="#9a4a2a" roughness={0.82} />
          </mesh>
          <mesh position={[0.38, 1.02, 0.05]}>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshStandardMaterial color="#f59e0b" />
          </mesh>
        </group>

        {/* Clay Storage Jars & Wall Shelf on Back Wall */}
        <mesh position={[0.1, 0.68, -2.55]} castShadow>
          <sphereGeometry args={[0.32, 12, 10]} />
          <meshStandardMaterial color="#b45309" roughness={0.82} />
        </mesh>
        <mesh position={[0.1, 2.25, -2.92]}>
          <boxGeometry args={[2.2, 0.1, 0.34]} />
          <meshStandardMaterial color="#59351c" roughness={0.88} />
        </mesh>

        {/* Warm Interior Ceiling Lantern */}
        <mesh position={[0, 3.25, 0]}>
          <sphereGeometry args={[0.2, 10, 8]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#fb923c"
            emissiveIntensity={1.6}
          />
        </mesh>
        <pointLight
          ref={interiorLampRef}
          position={[0, 2.95, 0]}
          color="#ffd080"
          intensity={8}
          distance={12}
          decay={2}
        />

        {/* Pitched Terracotta Roof & Verandah */}
        <mesh
          position={[0, 5.15, 0.35]}
          rotation={[0, Math.PI / 4, 0]}
          castShadow>
          <coneGeometry args={[7.4, 2.5, 4]} />
          <meshStandardMaterial
            color={THEME.terracottaRoof}
            roughness={0.82}
            flatShading
          />
        </mesh>
        <mesh position={[0, 3.45, 4.0]} rotation={[0.2, 0, 0]} castShadow>
          <boxGeometry args={[9.2, 0.24, 2.5]} />
          <meshStandardMaterial color="#9e3e22" roughness={0.85} />
        </mesh>
        {/* Sculpted Verandah Timber Columns with Stone Footings & Arch Corbels */}
        {[-3.8, -1.5, 1.5, 3.8].map((px, idx) => (
          <group key={idx} position={[px, 0.32, 4.7]}>
            <mesh position={[0, 0.14, 0]} castShadow>
              <cylinderGeometry args={[0.2, 0.24, 0.28, 10]} />
              <meshStandardMaterial color="#9c8a78" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.54, 0]} castShadow>
              <cylinderGeometry args={[0.13, 0.16, 2.85, 10]} />
              <meshStandardMaterial color={THEME.woodTimber} roughness={0.88} />
            </mesh>
            <mesh position={[0, 2.88, 0]}>
              <boxGeometry args={[0.38, 0.18, 0.38]} />
              <meshStandardMaterial color="#5c391e" roughness={0.86} />
            </mesh>
          </group>
        ))}
        {/* Detailed Front Windows with Wooden Sills & Cross-Mullions */}
        <group position={[-2.6, 2.2, 3.42]}>
          <mesh>
            <boxGeometry args={[1.38, 1.18, 0.12]} />
            <meshStandardMaterial color="#1d5b68" roughness={0.74} />
          </mesh>
          <mesh position={[0, 0, 0.05]}>
            <boxGeometry args={[0.96, 0.86, 0.06]} />
            <meshStandardMaterial
              ref={windowLeftMatRef}
              color="#fef08a"
              emissive="#fb923c"
              emissiveIntensity={0.2}
            />
          </mesh>
          <mesh position={[0, 0, 0.09]}>
            <boxGeometry args={[0.07, 0.88, 0.04]} />
            <meshStandardMaterial color="#59351e" />
          </mesh>
          <mesh position={[0, 0, 0.09]}>
            <boxGeometry args={[0.98, 0.07, 0.04]} />
            <meshStandardMaterial color="#59351e" />
          </mesh>
          <mesh position={[0, -0.62, 0.1]} castShadow>
            <boxGeometry args={[1.52, 0.12, 0.24]} />
            <meshStandardMaterial color="#8c7a6b" roughness={0.9} />
          </mesh>
        </group>
        <group position={[2.6, 2.2, 3.42]}>
          <mesh>
            <boxGeometry args={[1.38, 1.18, 0.12]} />
            <meshStandardMaterial color="#1d5b68" roughness={0.74} />
          </mesh>
          <mesh position={[0, 0, 0.05]}>
            <boxGeometry args={[0.96, 0.86, 0.06]} />
            <meshStandardMaterial
              ref={windowRightMatRef}
              color="#fef08a"
              emissive="#fb923c"
              emissiveIntensity={0.2}
            />
          </mesh>
          <mesh position={[0, 0, 0.09]}>
            <boxGeometry args={[0.07, 0.88, 0.04]} />
            <meshStandardMaterial color="#59351e" />
          </mesh>
          <mesh position={[0, 0, 0.09]}>
            <boxGeometry args={[0.98, 0.07, 0.04]} />
            <meshStandardMaterial color="#59351e" />
          </mesh>
          <mesh position={[0, -0.62, 0.1]} castShadow>
            <boxGeometry args={[1.52, 0.12, 0.24]} />
            <meshStandardMaterial color="#8c7a6b" roughness={0.9} />
          </mesh>
        </group>
        <mesh position={[2.6, 5.4, -1.4]} castShadow>
          <boxGeometry args={[0.9, 2.2, 0.9]} />
          <meshStandardMaterial color="#9a4a33" roughness={0.9} />
        </mesh>
        <group position={[2.4, 0.62, 3.9]}>
          <mesh castShadow>
            <boxGeometry args={[1.6, 0.14, 0.95]} />
            <meshStandardMaterial color="#d4a359" roughness={0.9} />
          </mesh>
        </group>
        <group position={[-2.6, 0.34, 4.15]}>
          <mesh position={[0, 0.28, 0]} castShadow>
            <sphereGeometry args={[0.26, 14, 12]} />
            <meshStandardMaterial color="#b45309" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.52, 0]}>
            <torusGeometry args={[0.11, 0.03, 8, 14]} />
            <meshStandardMaterial color="#9a3412" roughness={0.85} />
          </mesh>
          <mesh position={[0.48, 0.22, -0.15]} castShadow>
            <sphereGeometry args={[0.21, 12, 10]} />
            <meshStandardMaterial color="#c2410c" roughness={0.82} />
          </mesh>
        </group>

        <WarmLantern position={[-3.8, 2.85, 4.85]} atmosphereRef={atmosphereRef} />
        <WarmLantern position={[3.8, 2.85, 4.85]} atmosphereRef={atmosphereRef} />
      </RigidBody>

      <SmoothVillageNightLights atmosphereRef={atmosphereRef} />
      <FarmMarketStall atmosphereRef={atmosphereRef} />
      <SeparateAnimalHomes
        animalHomes={animalHomes}
        playerLevel={playerLevel}
        atmosphereRef={atmosphereRef}
      />

      {/* Courtyard fences (with wide open North passage to Chicken Coop/Sheep Pen, open West gate to Cow Shed, & open South gate!) */}
      <FenceSegment x={-19.5} z={-22} length={7} rotY={0} />
      <FenceSegment x={-1.5} z={-22} length={5} rotY={0} />
      {/* West courtyard fence split cleanly around z = -18 so dirt path leads straight to Cow Shed */}
      <FenceSegment x={-23} z={-21.0} length={2.2} rotY={Math.PI / 2} />
      <FenceSegment x={-23} z={-8.8} length={13.6} rotY={Math.PI / 2} />
      <FenceSegment x={-18.5} z={-2} length={9} rotY={0} />
      <FenceSegment x={-2.5} z={-2} length={7} rotY={0} />
      <FenceSegment x={1} z={-16.5} length={11} rotY={Math.PI / 2} />

      {/* === WOODEN PERIMETER FENCE AROUND SHIFTED FIELDS 1 & 2 (Beach Path at x=12 is 100% OPEN & CLEAR!) === */}
      {/* North edge (z = 5.4, x = -20.8..8.4) with wide open gates into Field 1 & Field 2 */}
      <FenceSegment x={-17.4} z={5.4} length={6.8} rotY={0} />
      <FenceSegment x={-5.6} z={5.4} length={8.0} rotY={0} />
      <FenceSegment x={5.7} z={5.4} length={5.4} rotY={0} />
      {/* West edge (x = -20.8) with wide open West entryway (z = 11.4..16.4) directly facing Animal & Dairy Farm */}
      <FenceSegment x={-20.8} z={8.4} length={6.0} rotY={Math.PI / 2} />
      <FenceSegment x={-20.8} z={21.3} length={9.8} rotY={Math.PI / 2} />
      {/* East edge (x = 8.4, well west of Beach Road x=9.8..14.2!) with wide open East entryway onto Beach Path */}
      <FenceSegment x={8.4} z={8.4} length={6.0} rotY={Math.PI / 2} />
      <FenceSegment x={8.4} z={21.3} length={9.8} rotY={Math.PI / 2} />
      {/* South edge (z = 26.2) with wide open South entryways */}
      <FenceSegment x={-16.0} z={26.2} length={9.6} rotY={0} />
      <FenceSegment x={-2.0} z={26.2} length={8.4} rotY={0} />

      {/* === WOODEN PERIMETER FENCE AROUND RIVERSIDE FIELD 3 (With Open Entryways on All 4 Sides) === */}
      <FenceSegment x={46.2} z={-13.6} length={5.0} rotY={0} />
      <FenceSegment x={54.4} z={-13.6} length={5.0} rotY={0} />
      <FenceSegment x={46.2} z={17.6} length={5.0} rotY={0} />
      <FenceSegment x={54.4} z={17.6} length={5.0} rotY={0} />
      <FenceSegment x={43.7} z={-9.5} length={8.2} rotY={Math.PI / 2} />
      <FenceSegment x={43.7} z={11.5} length={12.2} rotY={Math.PI / 2} />
      <FenceSegment x={56.9} z={-9.5} length={8.2} rotY={Math.PI / 2} />
      <FenceSegment x={56.9} z={11.5} length={12.2} rotY={Math.PI / 2} />

      {/* === REALISTIC STONE & BRICK DESI WELL (KUWAN) WITH CLEARLY VISIBLE SHIMMERING WATER === */}
      <RigidBody
        type="fixed"
        position={[-5.5, 0, -7.5]}
        colliders={false}
        name="well">
        <CylinderCollider args={[1.25, 1.45]} position={[0, 1.25, 0]} />
        {/* Stone apron paving ring around well base */}
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <cylinderGeometry args={[1.75, 1.85, 0.1, 18]} />
          <meshStandardMaterial color="#a69885" roughness={0.94} />
        </mesh>
        {/* Hollow Brick & Stone Outer Masonry Parapet (open-ended so water is clearly visible inside!) */}
        <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.26, 1.36, 1.12, 18, 1, true]} />
          <meshStandardMaterial
            map={wellBrickTex}
            roughness={0.9}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Inner stone shaft wall */}
        <mesh position={[0, 0.52, 0]}>
          <cylinderGeometry args={[1.02, 1.02, 1.02, 18, 1, true]} />
          <meshStandardMaterial
            color="#4a3e33"
            roughness={0.95}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Thick carved coping stones capping the rim */}
        {Array.from({length: 12}, (_, i) => {
          const ang = (i / 12) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * 1.15, 1.18, Math.sin(ang) * 1.15]}
              rotation={[0, -ang, 0]}
              castShadow
              receiveShadow>
              <boxGeometry args={[0.34, 0.16, 0.56]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? '#b8aa98' : '#a89986'}
                roughness={0.88}
              />
            </mesh>
          );
        })}
        {/* Clearly Visible Shimmering Reflective Well Water Surface */}
        <mesh position={[0, 0.88, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.03, 20]} />
          <meshStandardMaterial
            ref={wellWaterRef}
            color="#29b6f6"
            emissive="#0284c7"
            emissiveIntensity={0.18}
            roughness={0.12}
            metalness={0.22}
          />
        </mesh>
        <mesh position={[0, 0.895, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.72, 18]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.42} />
        </mesh>
        {/* Timber Support Posts, Windlass Axle, Crank Handle, Rope & Hanging Wooden Bucket */}
        <mesh position={[-1.12, 1.75, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.12, 2.35, 10]} />
          <meshStandardMaterial color={THEME.woodTimber} roughness={0.9} />
        </mesh>
        <mesh position={[1.12, 1.75, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.12, 2.35, 10]} />
          <meshStandardMaterial color={THEME.woodTimber} roughness={0.9} />
        </mesh>
        {/* Horizontal pulley roller with coiled rope */}
        <mesh position={[0, 2.08, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 2.4, 10]} />
          <meshStandardMaterial color="#6b4423" roughness={0.88} />
        </mesh>
        <mesh position={[0, 2.08, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.13, 0.13, 0.45, 10]} />
          <meshStandardMaterial color="#d4b483" roughness={0.95} />
        </mesh>
        {/* Iron crank handle on right post */}
        <mesh position={[1.28, 2.08, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.34, 6]} />
          <meshStandardMaterial color="#3f3f46" metalness={0.6} roughness={0.4} />
        </mesh>
        {/* Rope & Hanging Wooden Water Bucket poised above the water */}
        <mesh position={[0, 1.68, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.75, 6]} />
          <meshStandardMaterial color="#d4b483" roughness={0.95} />
        </mesh>
        <mesh position={[0, 1.24, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.14, 0.28, 12]} />
          <meshStandardMaterial color="#7c4e2a" roughness={0.88} />
        </mesh>
        <mesh position={[0, 1.34, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.16, 12]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.18} />
        </mesh>
        {/* Pitched Terracotta Well Canopy Roof */}
        <mesh
          position={[0, 3.05, 0]}
          rotation={[0, Math.PI / 4, 0]}
          castShadow>
          <coneGeometry args={[1.9, 1.0, 4]} />
          <meshStandardMaterial color={THEME.terracottaRoof} roughness={0.84} />
        </mesh>
      </RigidBody>

      {/* === AUTHENTIC DESI / PAKISTANI RURAL GODAM & DAIRY FARM (Shifted Back to [-33.5, 13.5] with Clear Front Path!) === */}
      {/* Features traditional flat chhat roof with kiln-brick parapet (munder), sun-baked mud-plaster & pucca brick masonry,
          East shaded timber verandah (baraamda) with brick-base pillars & scalloped arch brackets, and full walkable dairy/grain interior! */}
      <RigidBody
        type="fixed"
        position={[DESI_GODAM_POS.x, 0, DESI_GODAM_POS.z]}
        colliders={false}
        name="barn">
        {/* Walkable stone plinth floor + front East Baraamda verandah deck + gentle ramps */}
        <CuboidCollider args={[5.9, 0.16, 5.5]} position={[1.1, 0.16, 0]} friction={0.85} />
        <CuboidCollider
          args={[1.6, 0.12, 0.8]}
          position={[0, 0.1, -5.8]}
          rotation={[-0.2, 0, 0]}
          friction={0.85}
        />
        <CuboidCollider
          args={[0.8, 0.12, 2.2]}
          position={[7.2, 0.1, 0.6]}
          rotation={[0, 0, -0.2]}
          friction={0.85}
        />

        {/* Hollow solid outer walls leaving wide open walkable entrances on North (-Z) & East (+X) */}
        <CuboidCollider args={[4.8, 2.3, 0.24]} position={[0, 2.4, 5.4]} />
        <CuboidCollider args={[0.24, 2.3, 5.4]} position={[-4.75, 2.4, 0]} />
        {/* North wall left & right of 2.8m open North doorway */}
        <CuboidCollider args={[1.65, 2.3, 0.24]} position={[-3.15, 2.4, -5.4]} />
        <CuboidCollider args={[1.65, 2.3, 0.24]} position={[3.15, 2.4, -5.4]} />
        {/* East wall north & south of 2.9m open East doorway (centered at z=+0.6) */}
        <CuboidCollider args={[0.24, 2.3, 2.3]} position={[4.75, 2.4, -3.1]} />
        <CuboidCollider args={[0.24, 2.3, 1.7]} position={[4.75, 2.4, 3.7]} />
        {/* Verandah outer brick-base pillar colliders */}
        <CuboidCollider args={[0.28, 1.9, 0.28]} position={[6.7, 1.9, -4.9]} />
        <CuboidCollider args={[0.28, 1.9, 0.28]} position={[6.7, 1.9, 4.9]} />

        {/* Raised stone & kiln-brick plinth extending under the shaded East Baraamda verandah */}
        <mesh position={[1.1, 0.16, 0]} castShadow receiveShadow>
          <boxGeometry args={[12.2, 0.32, 11.2]} />
          <meshStandardMaterial color="#8c7a6b" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.08, -5.9]} receiveShadow>
          <boxGeometry args={[3.2, 0.16, 1.0]} />
          <meshStandardMaterial color="#9c8978" roughness={0.92} />
        </mesh>
        <mesh position={[7.4, 0.08, 0.6]} receiveShadow>
          <boxGeometry args={[1.0, 0.16, 4.2]} />
          <meshStandardMaterial color="#9c8978" roughness={0.92} />
        </mesh>

        {/* Traditional Terracotta-Tile & Swept Brick Interior Godam Floor */}
        <mesh position={[0, 0.33, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[9.2, 10.5]} />
          <meshStandardMaterial color="#b38864" roughness={0.88} />
        </mesh>
        <mesh position={[5.8, 0.33, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[2.2, 10.6]} />
          <meshStandardMaterial color="#a67c58" roughness={0.9} />
        </mesh>
        <mesh position={[0.5, 0.34, 0.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[8.4, 2.6]} />
          <meshStandardMaterial color="#917356" roughness={0.9} />
        </mesh>

        {/* Hollow Warm Sun-Baked Mud-Plaster (Mitti/Choona) Walls with Red Kiln-Brick Lower Dado */}
        <mesh position={[0, 2.38, 5.4]} castShadow receiveShadow>
          <boxGeometry args={[9.8, 4.15, 0.38]} />
          <meshStandardMaterial map={wallTex} color="#edd8b4" roughness={0.88} />
        </mesh>
        <mesh position={[-4.75, 2.38, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.38, 4.15, 11.1]} />
          <meshStandardMaterial map={wallTex} color="#edd8b4" roughness={0.88} />
        </mesh>
        {/* North wall with wide open doorway + Desi arch header */}
        <mesh position={[-3.15, 2.38, -5.4]} castShadow receiveShadow>
          <boxGeometry args={[3.5, 4.15, 0.38]} />
          <meshStandardMaterial map={wallTex} color="#edd8b4" roughness={0.88} />
        </mesh>
        <mesh position={[3.15, 2.38, -5.4]} castShadow receiveShadow>
          <boxGeometry args={[3.5, 4.15, 0.38]} />
          <meshStandardMaterial map={wallTex} color="#edd8b4" roughness={0.88} />
        </mesh>
        <mesh position={[0, 3.72, -5.4]} castShadow receiveShadow>
          <boxGeometry args={[2.9, 1.48, 0.38]} />
          <meshStandardMaterial map={wallTex} color="#edd8b4" roughness={0.88} />
        </mesh>
        {/* East front wall facing the clear front path with wide open archway doorway (z = +0.6) */}
        <mesh position={[4.75, 2.38, -3.1]} castShadow receiveShadow>
          <boxGeometry args={[0.38, 4.15, 4.7]} />
          <meshStandardMaterial map={wallTex} color="#edd8b4" roughness={0.88} />
        </mesh>
        <mesh position={[4.75, 2.38, 3.75]} castShadow receiveShadow>
          <boxGeometry args={[0.38, 4.15, 3.45]} />
          <meshStandardMaterial map={wallTex} color="#edd8b4" roughness={0.88} />
        </mesh>
        <mesh position={[4.75, 3.72, 0.6]} castShadow receiveShadow>
          <boxGeometry args={[0.38, 1.48, 3.0]} />
          <meshStandardMaterial map={wallTex} color="#edd8b4" roughness={0.88} />
        </mesh>

        {/* Authentic Pakistani Pucca Kiln-Brick Lower Masonry Dado & Corner Pilasters */}
        <mesh position={[0, 0.74, 5.42]}>
          <boxGeometry args={[9.88, 0.86, 0.42]} />
          <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
        </mesh>
        <mesh position={[-4.77, 0.74, 0]}>
          <boxGeometry args={[0.42, 0.86, 11.18]} />
          <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
        </mesh>
        <mesh position={[-3.15, 0.74, -5.42]}>
          <boxGeometry args={[3.56, 0.86, 0.42]} />
          <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
        </mesh>
        <mesh position={[3.15, 0.74, -5.42]}>
          <boxGeometry args={[3.56, 0.86, 0.42]} />
          <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
        </mesh>
        <mesh position={[4.77, 0.74, -3.1]}>
          <boxGeometry args={[0.42, 0.86, 4.76]} />
          <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
        </mesh>
        <mesh position={[4.77, 0.74, 3.75]}>
          <boxGeometry args={[0.42, 0.86, 3.5]} />
          <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
        </mesh>
        {/* Four dressed red-brick corner pilasters */}
        {[
          [-4.82, -5.44],
          [4.82, -5.44],
          [-4.82, 5.44],
          [4.82, 5.44],
        ].map(([cx, cz], idx) => (
          <mesh key={idx} position={[cx, 2.48, cz]} castShadow>
            <boxGeometry args={[0.52, 4.55, 0.52]} />
            <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
          </mesh>
        ))}

        {/* Carved Shisham Wood Door Frames & Traditional Desi Arch Corbels on North & East Entrances */}
        {[
          {x: -1.42, z: -5.4, w: 0.2, d: 0.48},
          {x: 1.42, z: -5.4, w: 0.2, d: 0.48},
          {x: 4.75, z: -0.82, w: 0.48, d: 0.2},
          {x: 4.75, z: 2.02, w: 0.48, d: 0.2},
        ].map((post, idx) => (
          <mesh key={idx} position={[post.x, 1.66, post.z]}>
            <boxGeometry args={[post.w, 2.75, post.d]} />
            <meshStandardMaterial color="#59351e" roughness={0.84} />
          </mesh>
        ))}
        {/* Carved wooden arch lintels */}
        <mesh position={[0, 3.04, -5.4]}>
          <boxGeometry args={[3.15, 0.22, 0.52]} />
          <meshStandardMaterial color="#59351e" roughness={0.84} />
        </mesh>
        <mesh position={[4.75, 3.04, 0.6]}>
          <boxGeometry args={[0.52, 0.22, 3.15]} />
          <meshStandardMaterial color="#59351e" roughness={0.84} />
        </mesh>

        {/* Traditional Pakistani Brick-and-Wood Ventilated Jali Windows on West & South Walls */}
        {[-2.4, 2.4].map((wz, idx) => (
          <group key={idx} position={[-4.96, 2.65, wz]}>
            <mesh>
              <boxGeometry args={[0.12, 1.12, 1.48]} />
              <meshStandardMaterial color="#1d5b68" roughness={0.76} />
            </mesh>
            <mesh position={[-0.04, 0, 0]}>
              <boxGeometry args={[0.06, 0.86, 1.22]} />
              <meshStandardMaterial color="#fef08a" emissive="#fb923c" emissiveIntensity={0.35} />
            </mesh>
            {[-0.36, 0, 0.36].map((sl, sIdx) => (
              <mesh key={sIdx} position={[-0.07, 0, sl]}>
                <boxGeometry args={[0.04, 0.9, 0.08]} />
                <meshStandardMaterial color="#59351e" />
              </mesh>
            ))}
          </group>
        ))}

        {/* === TRADITIONAL DESI SHADED EAST VERANDAH (BARAAMDA) FACING THE CLEAR FRONT PATH === */}
        {[-4.9, -1.6, 2.4, 4.9].map((pz, idx) => (
          <group key={idx} position={[6.7, 0.32, pz]}>
            {/* Red-brick pillar base */}
            <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.52, 0.68, 0.52]} />
              <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
            </mesh>
            {/* Turned shisham timber column */}
            <mesh position={[0, 1.88, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.17, 2.45, 10]} />
              <meshStandardMaterial color="#6b3f1e" roughness={0.86} />
            </mesh>
            {/* Decorative carved Desi capital bracket */}
            <mesh position={[0, 3.05, 0]}>
              <boxGeometry args={[0.44, 0.22, 0.62]} />
              <meshStandardMaterial color="#8c4422" roughness={0.84} />
            </mesh>
          </group>
        ))}
        {/* Sloped Wooden-Beam & Terracotta-Tile Verandah Chhappar Awning */}
        <mesh position={[5.95, 3.58, 0]} rotation={[0, 0, -0.18]} castShadow>
          <boxGeometry args={[2.9, 0.22, 11.4]} />
          <meshStandardMaterial color="#a64324" roughness={0.84} />
        </mesh>
        {/* Clay water matkas & stacked wheat sacks resting neatly under the shaded Baraamda */}
        <mesh position={[5.65, 0.64, -3.5]} castShadow>
          <sphereGeometry args={[0.3, 12, 10]} />
          <meshStandardMaterial color="#b45309" roughness={0.82} />
        </mesh>
        <mesh position={[5.85, 0.56, -2.95]} castShadow>
          <sphereGeometry args={[0.24, 10, 8]} />
          <meshStandardMaterial color="#c2410c" roughness={0.84} />
        </mesh>
        <mesh position={[5.65, 0.68, 3.6]} scale={[1, 1.2, 0.9]} castShadow>
          <sphereGeometry args={[0.36, 10, 8]} />
          <meshStandardMaterial color="#dfd0b2" roughness={0.92} />
        </mesh>

        {/* === REALISTIC ANIMAL & DAIRY FARM INTERIOR GEAR (Cleanly placed along walls so walkways stay open!) === */}
        {/* Exposed Heavy Timber Roof Beams (Shatir / Karri) */}
        {[-3.6, -1.2, 1.2, 3.6].map((bz, idx) => (
          <mesh key={idx} position={[0, 4.25, bz]}>
            <boxGeometry args={[9.2, 0.24, 0.24]} />
            <meshStandardMaterial color="#59351e" roughness={0.9} />
          </mesh>
        ))}

        {/* 1) Stainless-Steel Dairy Milk Cooling Vat & Churning Tank (South-East Corner) */}
        <group position={[2.6, 0.32, 3.85]}>
          <mesh position={[0, 0.65, 0]} castShadow>
            <cylinderGeometry args={[1.05, 1.1, 1.15, 16]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.72} roughness={0.24} />
          </mesh>
          <mesh position={[0, 1.25, 0]}>
            <cylinderGeometry args={[1.08, 1.08, 0.12, 16]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.22} />
          </mesh>
          <mesh position={[-0.95, 0.42, -0.5]} rotation={[0, 0.5, Math.PI / 2]}>
            <cylinderGeometry args={[0.06, 0.06, 0.38, 8]} />
            <meshStandardMaterial color="#eab308" metalness={0.65} roughness={0.3} />
          </mesh>
          {[-1.65, -2.25, -2.85].map((mx, idx) => (
            <group key={idx} position={[mx, 0, 0.2]}>
              <mesh position={[0, 0.38, 0]} castShadow>
                <cylinderGeometry args={[0.22, 0.26, 0.76, 12]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.68} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.82, 0]}>
                <cylinderGeometry args={[0.16, 0.22, 0.16, 12]} />
                <meshStandardMaterial color="#f8fafc" metalness={0.5} roughness={0.3} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 2) Dairy Butter-Churning & Feed-Weighing Workbench (South-West Wall) */}
        <group position={[-2.4, 0.32, 3.95]}>
          <mesh position={[0, 0.84, 0]} castShadow>
            <boxGeometry args={[3.4, 0.14, 1.3]} />
            <meshStandardMaterial color="#6b4223" roughness={0.86} />
          </mesh>
          {[
            [-1.5, -0.5],
            [1.5, -0.5],
            [-1.5, 0.5],
            [1.5, 0.5],
          ].map(([lx, lz], idx) => (
            <mesh key={idx} position={[lx, 0.42, lz]}>
              <cylinderGeometry args={[0.06, 0.06, 0.84, 8]} />
              <meshStandardMaterial color="#59351c" />
            </mesh>
          ))}
          <mesh position={[-0.95, 1.15, 0]}>
            <sphereGeometry args={[0.28, 12, 10]} />
            <meshStandardMaterial color="#b45309" roughness={0.82} />
          </mesh>
          <mesh position={[-0.95, 1.56, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.72, 6]} />
            <meshStandardMaterial color="#784824" />
          </mesh>
          <mesh position={[0.15, 1.08, 0.1]}>
            <cylinderGeometry args={[0.14, 0.18, 0.36, 10]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.22} />
          </mesh>
          <mesh position={[0.9, 1.02, -0.05]}>
            <cylinderGeometry args={[0.28, 0.28, 0.22, 12]} />
            <meshStandardMaterial color="#fde047" roughness={0.62} />
          </mesh>
        </group>

        {/* 3) Stacked Golden Bhusa/Hay Bales & Grain Sacks (North-West Corner) */}
        <group position={[-3.0, 0.32, -3.8]}>
          <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.85, 0.84, 1.25]} />
            <meshStandardMaterial color="#eab308" roughness={0.95} />
          </mesh>
          <mesh position={[0.1, 1.24, -0.05]} rotation={[0, 0.12, 0]} castShadow>
            <boxGeometry args={[1.75, 0.8, 1.18]} />
            <meshStandardMaterial color="#facc15" roughness={0.95} />
          </mesh>
          {[
            [1.35, 0.46, -0.2],
            [1.35, 0.46, 0.55],
            [1.35, 1.04, 0.18],
          ].map(([sx, sy, sz], idx) => (
            <mesh key={idx} position={[sx, sy, sz]} scale={[1.0, 1.2, 0.9]} castShadow>
              <sphereGeometry args={[0.4, 10, 8]} />
              <meshStandardMaterial color={idx % 2 === 0 ? '#d9be8c' : '#c9aa73'} roughness={0.92} />
            </mesh>
          ))}
        </group>

        {/* 4) Animal Supplies & Feed Corner (North-East Corner) */}
        <group position={[3.05, 0.32, -3.7]}>
          <mesh position={[0, 0.48, 0]} castShadow>
            <boxGeometry args={[1.9, 0.72, 1.1]} />
            <meshStandardMaterial color="#6b4223" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.88, 0]}>
            <boxGeometry args={[1.65, 0.18, 0.88]} />
            <meshStandardMaterial color="#d97706" roughness={0.94} />
          </mesh>
          {[-0.5, 0.55].map((bx, idx) => (
            <mesh key={idx} position={[bx, 0.28, 1.1]} castShadow>
              <cylinderGeometry args={[0.24, 0.18, 0.46, 10]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.55} roughness={0.35} />
            </mesh>
          ))}
        </group>

        {/* Warm Interior Overhead Godam Lamps */}
        <mesh position={[0, 3.85, -1.2]}>
          <sphereGeometry args={[0.24, 10, 8]} />
          <meshStandardMaterial color="#fef08a" emissive="#fb923c" emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[0, 3.85, 2.2]}>
          <sphereGeometry args={[0.24, 10, 8]} />
          <meshStandardMaterial color="#fef08a" emissive="#fb923c" emissiveIntensity={1.6} />
        </mesh>
        <pointLight
          position={[0, 3.4, 0.5]}
          color="#ffd080"
          intensity={12}
          distance={16}
          decay={2}
        />

        {/* === AUTHENTIC PAKISTANI FLAT ROOF (CHHAT) WITH KILN-BRICK PARAPET (MUNDER) & TERRACOTTA TRIM === */}
        {/* Solid mud-brick flat roof slab */}
        <mesh position={[0, 4.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[10.3, 0.36, 11.6]} />
          <meshStandardMaterial color="#c9ad85" roughness={0.9} />
        </mesh>
        {/* Decorative terracotta roof cornice molding */}
        <mesh position={[0, 4.42, 0]}>
          <boxGeometry args={[10.55, 0.14, 11.85]} />
          <meshStandardMaterial color="#9c3f22" roughness={0.86} />
        </mesh>
        {/* Traditional Kiln-Brick & Plaster Rooftop Parapet Walls (Munder) */}
        <mesh position={[0, 5.12, -5.58]} castShadow>
          <boxGeometry args={[10.2, 0.82, 0.32]} />
          <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
        </mesh>
        <mesh position={[0, 5.12, 5.58]} castShadow>
          <boxGeometry args={[10.2, 0.82, 0.32]} />
          <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
        </mesh>
        <mesh position={[-4.94, 5.12, 0]} castShadow>
          <boxGeometry args={[0.32, 0.82, 11.4]} />
          <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
        </mesh>
        <mesh position={[4.94, 5.12, 0]} castShadow>
          <boxGeometry args={[0.32, 0.82, 11.4]} />
          <meshStandardMaterial map={wellBrickTex} roughness={0.9} />
        </mesh>
        {/* Traditional corner parapet finials (Guldasta turrets) */}
        {[
          [-4.94, -5.58],
          [4.94, -5.58],
          [-4.94, 5.58],
          [4.94, 5.58],
        ].map(([px, pz], idx) => (
          <group key={idx} position={[px, 5.65, pz]}>
            <mesh castShadow>
              <boxGeometry args={[0.56, 0.45, 0.56]} />
              <meshStandardMaterial color="#e6cfa8" roughness={0.86} />
            </mesh>
            <mesh position={[0, 0.36, 0]} castShadow>
              <sphereGeometry args={[0.24, 10, 8]} />
              <meshStandardMaterial color="#9c3f22" roughness={0.8} />
            </mesh>
          </group>
        ))}
        {/* Traditional Pakistani Rooftop Stairwell Mumty (small roof access room) & Sun-Drying Grain Mat */}
        <group position={[-2.2, 4.74, 2.2]}>
          <mesh position={[0, 0.9, 0]} castShadow>
            <boxGeometry args={[2.8, 1.8, 2.8]} />
            <meshStandardMaterial map={wallTex} color="#edd8b4" roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.88, 0]} castShadow>
            <boxGeometry args={[3.1, 0.22, 3.1]} />
            <meshStandardMaterial color="#9c3f22" roughness={0.84} />
          </mesh>
        </group>
        {/* Rooftop drying golden wheat/bhusa charpai & clay grain bin */}
        <mesh position={[2.0, 4.86, -2.0]} castShadow>
          <boxGeometry args={[2.4, 0.24, 1.8]} />
          <meshStandardMaterial color="#eab308" roughness={0.95} />
        </mesh>

        {/* Clear Desi Godam & Dairy Signboards above North & East Front Verandah Entrances */}
        <mesh position={[0, 4.95, -5.78]} castShadow>
          <boxGeometry args={[4.4, 1.25, 0.14]} />
          <meshStandardMaterial color="#451a03" />
        </mesh>
        <mesh position={[0, 4.95, -5.87]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[4.24, 1.12]} />
          <meshBasicMaterial map={dairyFarmSignTex} />
        </mesh>
        <mesh position={[5.15, 4.95, 0.6]} castShadow>
          <boxGeometry args={[0.14, 1.25, 4.4]} />
          <meshStandardMaterial color="#451a03" />
        </mesh>
        <mesh position={[5.24, 4.95, 0.6]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[4.24, 1.12]} />
          <meshBasicMaterial map={dairyFarmSignTex} />
        </mesh>

        <WarmLantern position={[6.8, 3.05, -1.6]} atmosphereRef={atmosphereRef} />
        <WarmLantern position={[6.8, 3.05, 2.4]} atmosphereRef={atmosphereRef} />
        <WarmLantern position={[0, 3.25, -5.7]} atmosphereRef={atmosphereRef} />
      </RigidBody>

      <RigidBody
        type="fixed"
        position={[-21, 0, -8]}
        colliders={false}
        name="haystack">
        <CylinderCollider args={[1.3, 1.75]} position={[0, 1.3, 0]} />
        <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.2, 1.7, 1.8, 12]} />
          <meshStandardMaterial color="#eab308" roughness={0.95} />
        </mesh>
        <mesh position={[0, 2.25, 0]} castShadow>
          <coneGeometry args={[1.25, 1.1, 12]} />
          <meshStandardMaterial color="#facc15" roughness={0.95} />
        </mesh>
      </RigidBody>

      {/* === STYLISH UPGRADED ARCHED STONE & TIMBER RIVER BRIDGE === */}
      <RigidBody
        type="fixed"
        position={[RIVER_CENTER_X, 0, 0]}
        colliders={false}
        name="bridge">
        {/* Smooth 3-segment gently arched drivable/walkable deck colliders (West ramp, Crown, East ramp) */}
        <CuboidCollider
          args={[4.6, 0.24, 3.3]}
          position={[-8.8, 0.34, 0]}
          rotation={[0, 0, 0.088]}
          friction={0.85}
        />
        <CuboidCollider
          args={[4.8, 0.24, 3.3]}
          position={[0, 0.72, 0]}
          friction={0.85}
        />
        <CuboidCollider
          args={[4.6, 0.24, 3.3]}
          position={[8.8, 0.34, 0]}
          rotation={[0, 0, -0.088]}
          friction={0.85}
        />
        {/* Solid protective bridge side parapet colliders */}
        <CuboidCollider args={[12.8, 1.3, 0.32]} position={[0, 1.55, -3.32]} />
        <CuboidCollider args={[12.8, 1.3, 0.32]} position={[0, 1.55, 3.32]} />

        {/* Graceful Arched Bridge Planks (11 smoothly pitched timber segments) */}
        {Array.from({length: 11}, (_, i) => {
          const u = (i - 5) / 5; // -1 .. +1
          const px = u * 11.8;
          const archY = Math.cos(u * Math.PI * 0.5) * 0.92;
          const slopeAngle = -Math.sin(u * Math.PI * 0.5) * 0.115;
          return (
            <group key={i} position={[px, archY, 0]} rotation={[0, 0, slopeAngle]}>
              {/* Timber roadway plank slab */}
              <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
                <boxGeometry args={[2.55, 0.28, 6.2]} />
                <meshStandardMaterial
                  ref={i === 5 ? bridgeMatRef : undefined}
                  color={i % 2 === 0 ? '#8c5c33' : '#7d502b'}
                  roughness={0.86}
                />
              </mesh>
              {/* Dressed stone side curb molding */}
              <mesh position={[0, 0.14, -3.12]} castShadow>
                <boxGeometry args={[2.58, 0.3, 0.38]} />
                <meshStandardMaterial color="#d4c4aa" roughness={0.88} />
              </mesh>
              <mesh position={[0, 0.14, 3.12]} castShadow>
                <boxGeometry args={[2.58, 0.3, 0.38]} />
                <meshStandardMaterial color="#d4c4aa" roughness={0.88} />
              </mesh>
              {/* Decorative curved handrail segments & turned wooden balusters */}
              {[-3.12, 3.12].map((rz, rIdx) => (
                <group key={rIdx} position={[0, 0, rz]}>
                  <mesh position={[0, 1.05, 0]} castShadow>
                    <boxGeometry args={[2.58, 0.14, 0.22]} />
                    <meshStandardMaterial color="#5e391c" roughness={0.84} />
                  </mesh>
                  <mesh position={[0, 0.64, 0]} castShadow>
                    <boxGeometry args={[2.58, 0.1, 0.14]} />
                    <meshStandardMaterial color="#734826" roughness={0.88} />
                  </mesh>
                  {[-0.75, 0, 0.75].map((bx, bIdx) => (
                    <mesh key={bIdx} position={[bx, 0.64, 0]} castShadow>
                      <cylinderGeometry args={[0.055, 0.065, 0.8, 7]} />
                      <meshStandardMaterial color="#c4b299" roughness={0.86} />
                    </mesh>
                  ))}
                </group>
              ))}
            </group>
          );
        })}

        {/* Sculpted Stone Arch Underside Ribs & Riverbed Masonry Support Pillars */}
        {[-3.0, 3.0].map((az, idx) => (
          <mesh
            key={idx}
            position={[0, -5.6, az]}
            scale={[1, 0.56, 1]}
            castShadow>
            <torusGeometry args={[11.2, 0.38, 10, 28, Math.PI]} />
            <meshStandardMaterial color="#b8a890" roughness={0.9} />
          </mesh>
        ))}

        {/* Four Grand Dressed Stone Riverbed Support Piers */}
        {[-6.2, 6.2].map((px) =>
          [-2.8, 2.8].map((pz, idx) => (
            <group key={`${px}-${idx}`} position={[px, -1.1, pz]}>
              <mesh castShadow receiveShadow>
                <cylinderGeometry args={[0.56, 0.72, 3.6, 10]} />
                <meshStandardMaterial color="#a69882" roughness={0.92} />
              </mesh>
              <mesh position={[0, -1.45, 0]}>
                <cylinderGeometry args={[0.82, 0.92, 0.6, 10]} />
                <meshStandardMaterial color="#877a68" roughness={0.94} />
              </mesh>
            </group>
          )),
        )}

        {/* Ornate Entrance & Crown Stone Bollard Posts Topped with Warm Glowing Lanterns */}
        {[
          {x: -12.4, y: 0.08},
          {x: 0, y: 0.96},
          {x: 12.4, y: 0.08},
        ].map((post, pIdx) =>
          [-3.18, 3.18].map((pz, sIdx) => (
            <group key={`${pIdx}-${sIdx}`} position={[post.x, post.y, pz]}>
              <mesh position={[0, 0.72, 0]} castShadow>
                <boxGeometry args={[0.56, 1.44, 0.56]} />
                <meshStandardMaterial color="#d4c4aa" roughness={0.86} />
              </mesh>
              <mesh position={[0, 1.5, 0]} castShadow>
                <boxGeometry args={[0.68, 0.16, 0.68]} />
                <meshStandardMaterial color="#9c3f22" roughness={0.82} />
              </mesh>
              {/* Decorative arched lantern post */}
              <mesh position={[0, 1.98, 0]} castShadow>
                <cylinderGeometry args={[0.055, 0.07, 0.85, 8]} />
                <meshStandardMaterial color="#292524" roughness={0.7} />
              </mesh>
              <WarmLantern position={[0, 2.35, 0]} atmosphereRef={atmosphereRef} />
            </group>
          )),
        )}
      </RigidBody>
    </group>
  );
}

function FenceSegment({
  x,
  z,
  length,
  rotY,
}: {
  x: number;
  z: number;
  length: number;
  rotY: number;
}) {
  const wood = useMemo(() => getWoodMaps(), []);
  const postCount = Math.max(2, Math.round(length / 2.5) + 1);
  const posts = useMemo(() => {
    return Array.from({length: postCount}, (_, i) => {
      const t = postCount === 1 ? 0 : i / (postCount - 1);
      return -length / 2 + t * length;
    });
  }, [length, postCount]);

  return (
    <RigidBody
      type="fixed"
      position={[x, 0, z]}
      rotation={[0, rotY, 0]}
      colliders={false}
      name="fence">
      <CuboidCollider args={[length / 2, 0.9, 0.24]} position={[0, 0.9, 0]} />
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.16, 0.14]} />
        <meshStandardMaterial color="#875b34" map={wood.map} bumpMap={wood.bumpMap} bumpScale={0.025} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.16, 0.14]} />
        <meshStandardMaterial color="#7a502c" map={wood.map} bumpMap={wood.bumpMap} bumpScale={0.025} roughness={0.9} />
      </mesh>
      {posts.map((px, i) => (
        <group key={i} position={[px, 0, 0]}>
          <mesh position={[0, 0.12, 0]} receiveShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.24, 8]} />
            <meshStandardMaterial color="#8f8373" roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.76, 0]} castShadow>
            <cylinderGeometry args={[0.115, 0.135, 1.38, 8]} />
            <meshStandardMaterial color="#664224" map={wood.map} bumpMap={wood.bumpMap} bumpScale={0.03} roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.48, 0]}>
            <sphereGeometry args={[0.135, 8, 6]} />
            <meshStandardMaterial color="#734a28" map={wood.map} roughness={0.86} />
          </mesh>
        </group>
      ))}
    </RigidBody>
  );
}

/** Craggy Natural Textured Mossy Riverside Boulder Cluster. */
function SolidBoulder({boulder}: {boulder: BoulderPlacement; [key: string]: any}) {
  const r = boulder.radius;
  const rock = useMemo(() => getRockMaps(), []);
  const foliage = useMemo(() => getFoliageMaps(), []);
  return (
    <RigidBody
      type="fixed"
      position={[boulder.x, 0, boulder.z]}
      colliders={false}
      name={`boulder-${boulder.id}`}>
      <CylinderCollider args={[r * 0.65, r * 0.92]} position={[0, r * 0.65, 0]} />
      <group rotation={[0, boulder.yaw, 0]}>
        <mesh position={[0, r * 0.45, 0]} scale={[1.18, 0.78, 0.96]} castShadow receiveShadow>
          <dodecahedronGeometry args={[r, 2]} />
          <meshStandardMaterial color={boulder.color} map={rock.map} bumpMap={rock.bumpMap} bumpScale={0.1} roughness={0.9} />
        </mesh>
        <mesh position={[r * 0.58, r * 0.28, r * 0.34]} scale={[0.72, 0.56, 0.66]} castShadow receiveShadow>
          <dodecahedronGeometry args={[r * 0.72, 1]} />
          <meshStandardMaterial color="#8c857b" map={rock.map} bumpMap={rock.bumpMap} bumpScale={0.09} roughness={0.9} />
        </mesh>
        <mesh position={[-r * 0.45, r * 0.22, -r * 0.35]} scale={[0.55, 0.42, 0.55]} receiveShadow>
          <dodecahedronGeometry args={[r * 0.65, 1]} />
          <meshStandardMaterial color="#6b7280" map={rock.map} roughness={0.92} />
        </mesh>
        {/* Natural soft moss patch resting on the upper rock shoulder */}
        <mesh position={[0.05, r * 0.88, -0.04]} scale={[0.75, 0.24, 0.62]} receiveShadow>
          <sphereGeometry args={[r * 0.7, 10, 8]} />
          <meshStandardMaterial color="#45752d" map={foliage.map} bumpMap={foliage.bumpMap} bumpScale={0.04} roughness={0.92} />
        </mesh>
      </group>
    </RigidBody>
  );
}

/** Natural Branching Tree with Furrowed Bark, Flared Roots, Spreading Limbs & Dappled Leafy Canopies. */
function SolidTree({tree}: {tree: TreePlacement; [key: string]: any}) {
  const s = tree.scale;
  const bark = useMemo(() => getBarkMaps(), []);
  const foliage = useMemo(() => getFoliageMaps(), []);
  return (
    <RigidBody
      type="fixed"
      position={[tree.x, 0, tree.z]}
      colliders={false}
      name={`tree-${tree.id}`}>
      <CylinderCollider args={[2.2 * s, 0.42 * s]} position={[0, 2.2 * s, 0]} />
      <group rotation={[0, tree.yaw, 0]} scale={[s, s, s]}>
        <mesh position={[0, 1.75, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.2, 0.42, 3.5, 12]} />
          <meshStandardMaterial color="#7a5a3c" map={bark.map} bumpMap={bark.bumpMap} bumpScale={0.06} roughness={0.94} />
        </mesh>
        {/* Sculpted organic flared root buttresses */}
        <mesh position={[0, 0.22, 0]} receiveShadow>
          <cylinderGeometry args={[0.36, 0.58, 0.44, 12]} />
          <meshStandardMaterial color="#694c31" map={bark.map} bumpMap={bark.bumpMap} bumpScale={0.06} roughness={0.95} />
        </mesh>
        {[0, 1, 2, 3].map((ri) => {
          const ang = (ri / 4) * Math.PI * 2 + 0.35;
          return (
            <mesh
              key={ri}
              position={[Math.cos(ang) * 0.38, 0.16, Math.sin(ang) * 0.38]}
              rotation={[0, -ang, 0.72]}
              receiveShadow>
              <capsuleGeometry args={[0.1, 0.4, 5, 8]} />
              <meshStandardMaterial color="#61462d" map={bark.map} roughness={0.95} />
            </mesh>
          );
        })}

        {tree.kind === 'broadleaf' ? (
          <group>
            {/* Multi-forked natural limbs */}
            <mesh position={[-0.68, 3.15, 0.25]} rotation={[0.2, 0, 0.68]}>
              <cylinderGeometry args={[0.085, 0.17, 1.6, 8]} />
              <meshStandardMaterial color="#7a5a3c" map={bark.map} roughness={0.94} />
            </mesh>
            <mesh position={[0.7, 3.25, -0.22]} rotation={[-0.18, 0, -0.65]}>
              <cylinderGeometry args={[0.085, 0.16, 1.55, 8]} />
              <meshStandardMaterial color="#7a5a3c" map={bark.map} roughness={0.94} />
            </mesh>
            <mesh position={[0.1, 3.3, 0.64]} rotation={[0.6, 0, -0.08]}>
              <cylinderGeometry args={[0.075, 0.14, 1.45, 8]} />
              <meshStandardMaterial color="#7a5a3c" map={bark.map} roughness={0.94} />
            </mesh>
            <mesh position={[-0.12, 3.28, -0.62]} rotation={[-0.58, 0, 0.1]}>
              <cylinderGeometry args={[0.075, 0.14, 1.4, 8]} />
              <meshStandardMaterial color="#7a5a3c" map={bark.map} roughness={0.94} />
            </mesh>

            {/* Organic Asymmetric Textured Leafy Bough Crown */}
            <group position={[0, 4.2, 0]}>
              <mesh scale={[1.22, 0.86, 1.16]} castShadow receiveShadow>
                <dodecahedronGeometry args={[1.52, 2]} />
                <meshStandardMaterial color={tree.tint} map={foliage.map} bumpMap={foliage.bumpMap} bumpScale={0.065} roughness={0.86} />
              </mesh>
              <mesh position={[-1.25, -0.35, 0.45]} scale={[1.1, 0.85, 1.0]} receiveShadow>
                <dodecahedronGeometry args={[1.16, 1]} />
                <meshStandardMaterial color="#255a1e" map={foliage.map} bumpMap={foliage.bumpMap} bumpScale={0.06} roughness={0.88} />
              </mesh>
              <mesh position={[1.28, -0.28, -0.38]} scale={[1.05, 0.88, 1.1]} receiveShadow>
                <dodecahedronGeometry args={[1.2, 1]} />
                <meshStandardMaterial color="#3c7d28" map={foliage.map} bumpMap={foliage.bumpMap} bumpScale={0.06} roughness={0.86} />
              </mesh>
              <mesh position={[0.18, -0.22, 1.18]} scale={[1.1, 0.82, 0.95]}>
                <dodecahedronGeometry args={[1.05, 1]} />
                <meshStandardMaterial color="#347026" map={foliage.map} bumpMap={foliage.bumpMap} bumpScale={0.06} roughness={0.86} />
              </mesh>
              <mesh position={[-0.25, -0.25, -1.15]} scale={[1.05, 0.84, 1.0]}>
                <dodecahedronGeometry args={[1.05, 1]} />
                <meshStandardMaterial color="#2a6221" map={foliage.map} bumpMap={foliage.bumpMap} bumpScale={0.06} roughness={0.88} />
              </mesh>
              <mesh position={[-0.35, 0.72, 0.2]} scale={[1.1, 0.82, 1.0]}>
                <dodecahedronGeometry args={[1.02, 1]} />
                <meshStandardMaterial color="#4e9133" map={foliage.map} bumpMap={foliage.bumpMap} bumpScale={0.055} roughness={0.82} />
              </mesh>
              <mesh position={[0.45, 0.64, -0.25]} scale={[0.95, 0.8, 1.0]}>
                <dodecahedronGeometry args={[0.92, 1]} />
                <meshStandardMaterial color="#599e3b" map={foliage.map} bumpMap={foliage.bumpMap} bumpScale={0.055} roughness={0.82} />
              </mesh>
              {[
                [-1.55, 0.15, -0.55],
                [1.58, 0.12, 0.55],
                [0.65, -0.42, 1.4],
                [-0.65, -0.35, -1.42],
                [0.0, 1.18, 0.15],
                [-1.1, 0.62, 0.95],
              ].map(([lx, ly, lz], idx) => (
                <mesh
                  key={idx}
                  position={[lx, ly, lz]}
                  rotation={[idx * 0.5, idx * 0.9, 0]}>
                  <dodecahedronGeometry args={[0.64, 1]} />
                  <meshStandardMaterial
                    color={idx % 2 === 0 ? '#478b2f' : '#337025'}
                    map={foliage.map}
                    bumpMap={foliage.bumpMap}
                    bumpScale={0.055}
                    roughness={0.84}
                  />
                </mesh>
              ))}
            </group>
          </group>
        ) : (
          /* Layered Multi-Tier Textured Pine Boughs */
          <group position={[0, 2.55, 0]}>
            {[
              {y: 0.0, r: 1.45, color: '#1d4723'},
              {y: 1.05, r: 1.18, color: '#24572a'},
              {y: 2.0, r: 0.88, color: '#2d6934'},
              {y: 2.85, r: 0.56, color: '#377a3e'},
            ].map((tier, tIdx) => (
              <group key={tIdx} position={[0, tier.y, 0]} rotation={[0, tIdx * 0.75, 0]}>
                {[0, 1, 2, 3, 4].map((bi) => {
                  const ang = (bi / 5) * Math.PI * 2;
                  return (
                    <mesh
                      key={bi}
                      position={[
                        Math.cos(ang) * tier.r * 0.45,
                        -0.1,
                        Math.sin(ang) * tier.r * 0.45,
                      ]}
                      rotation={[
                        Math.sin(ang) * 0.35,
                        ang,
                        -Math.cos(ang) * 0.35,
                      ]}
                      scale={[1.05, 0.55, 0.92]}
                      castShadow={tIdx === 0}
                      receiveShadow>
                      <dodecahedronGeometry args={[tier.r * 0.58, 1]} />
                      <meshStandardMaterial
                        color={tier.color}
                        map={foliage.map}
                        bumpMap={foliage.bumpMap}
                        bumpScale={0.06}
                        roughness={0.86}
                      />
                    </mesh>
                  );
                })}
              </group>
            ))}
            <mesh position={[0, 3.35, 0]} scale={[0.7, 1.25, 0.7]}>
              <dodecahedronGeometry args={[0.45, 1]} />
              <meshStandardMaterial color="#3f8545" map={foliage.map} roughness={0.84} />
            </mesh>
          </group>
        )}
      </group>
    </RigidBody>
  );
}

/** Far 5x open-world boundary containment walls. */
function OpenWorldBoundaries() {
  return (
    <RigidBody type="fixed" colliders={false} name="world-bounds">
      <CuboidCollider args={[180, 18, 2]} position={[0, 10, WORLD_MIN_Z + 1]} />
      <CuboidCollider args={[180, 18, 2]} position={[0, 10, WORLD_MAX_Z]} />
      <CuboidCollider args={[2, 18, 180]} position={[WORLD_MIN_X, 10, 0]} />
      <CuboidCollider args={[2, 18, 180]} position={[WORLD_MAX_X, 10, 0]} />
    </RigidBody>
  );
}

const DRY_GRASS_TINT = new THREE.Color('#ffffff');
const WET_GRASS_TINT = new THREE.Color('#88b07b');

/** Main bounded valley floor cleanly sculpted around the winding river channel. */
function ValleyGround({
  atmosphereRef,
}: {
  atmosphereRef: MutableRefObject<AtmosphereState>;
}) {
  const westMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const eastMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const grassMaps = useMemo(() => getMeadowGrassMaps(), []);

  // Curved West & East 5x elevated farmland meadows (West mesh subdivided in X so the Murky Forest Lake carves a true sunken basin!)
  const {westGroundGeo, eastGroundGeo, colliderSlices} = useMemo(() => {
    const segs = 112;
    const xSegs = 68;
    const zMin = -168;
    const zMax = 62;

    const westGeo = new THREE.BufferGeometry();
    const wPos: number[] = [];
    const wUvs: number[] = [];
    const wIdx: number[] = [];
    const rowStride = xSegs + 1;
    for (let iz = 0; iz <= segs; iz++) {
      const tz = iz / segs;
      const z = zMin + (zMax - zMin) * tz;
      const leftX = -188;
      const rightX = getRiverWestEdge(z);
      const baseY = getGroundElevation(z);
      for (let ix = 0; ix <= xSegs; ix++) {
        const tx = ix / xSegs;
        const x = leftX + (rightX - leftX) * tx;
        const basinDep = getMurkyLakeBasinDepth(x, z);
        wPos.push(x, baseY + basinDep, z);
        wUvs.push(tx, tz);
      }
    }
    for (let iz = 0; iz < segs; iz++) {
      for (let ix = 0; ix < xSegs; ix++) {
        const a = iz * rowStride + ix;
        const b = a + 1;
        const c = a + rowStride;
        const d = c + 1;
        wIdx.push(a, c, b, b, c, d);
      }
    }
    westGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    westGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wUvs, 2));
    westGeo.setIndex(wIdx);
    westGeo.computeVertexNormals();

    const eastGeo = createCurvedRibbonGeometry(
      zMin,
      zMax,
      segs,
      (z) => getRiverEastEdge(z),
      () => 188,
      (z) => getGroundElevation(z),
      (z) => getGroundElevation(z),
      1,
    );

    // 38 contiguous physics collider slices spanning the full 5x valley length
    const slices: {
      zCenter: number;
      halfZ: number;
      westCenter: number;
      westHalfW: number;
      eastCenter: number;
      eastHalfW: number;
      westEdge: number;
      eastEdge: number;
      groundY: number;
      riverBedY: number;
      pitchX: number;
    }[] = [];
    const sliceCount = 38;
    const physStart = -154;
    const physEnd = 86;
    const step = (physEnd - physStart) / sliceCount;
    for (let i = 0; i < sliceCount; i++) {
      const z0 = physStart + step * i;
      const z1 = z0 + step;
      const zCenter = (z0 + z1) * 0.5;
      const y0 = getGroundElevation(z0);
      const y1 = getGroundElevation(z1);
      const groundY = (y0 + y1) * 0.5;
      const pitchX = Math.atan2(y0 - y1, step);
      const westEdge = getRiverWestEdge(zCenter);
      const eastEdge = getRiverEastEdge(zCenter);
      const westHalfW = (westEdge + 166) / 2;
      const westCenter = (-166 + westEdge) / 2;
      const eastHalfW = (166 - eastEdge) / 2;
      const eastCenter = (eastEdge + 166) / 2;
      slices.push({
        zCenter,
        halfZ: step / 2 + 0.18,
        westCenter,
        westHalfW,
        eastCenter,
        eastHalfW,
        westEdge,
        eastEdge,
        groundY,
        riverBedY: getRiverWaterY(zCenter) - 1.24,
        pitchX,
      });
    }

    return {
      westGroundGeo: westGeo,
      eastGroundGeo: eastGeo,
      colliderSlices: slices,
    };
  }, []);

  useEffect(() => {
    return () => {
      westGroundGeo.dispose();
      eastGroundGeo.dispose();
    };
  }, [westGroundGeo, eastGroundGeo]);

  useFrame(() => {
    const rb = atmosphereRef.current.rainBlend;
    const rough = THREE.MathUtils.lerp(0.92, 0.34, rb);
    const metal = THREE.MathUtils.lerp(0, 0.16, rb);
    if (westMatRef.current) {
      westMatRef.current.roughness = rough;
      westMatRef.current.metalness = metal;
      westMatRef.current.color.copy(DRY_GRASS_TINT).lerp(WET_GRASS_TINT, rb);
    }
    if (eastMatRef.current) {
      eastMatRef.current.roughness = rough;
      eastMatRef.current.metalness = metal;
      eastMatRef.current.color.copy(DRY_GRASS_TINT).lerp(WET_GRASS_TINT, rb);
    }
  });

  return (
    <group>
      <RigidBody type="fixed" colliders={false} name="valley-ground">
        {/* Continuous southern ocean seabed floor across 5x width */}
        <CuboidCollider
          args={[180, 0.75, 48]}
          position={[0, OCEAN_BED_Y - 0.75, 118]}
          friction={0.7}
        />

        {/* Contiguous West & East slabs + winding riverbed + smooth wade ramps */}
        {colliderSlices.map((sl, i) => (
          <React.Fragment key={i}>
            <CuboidCollider
              args={[sl.westHalfW, 0.75, sl.halfZ]}
              position={[sl.westCenter, sl.groundY - 0.75, sl.zCenter]}
              rotation={[sl.pitchX, 0, 0]}
              friction={0.85}
            />
            <CuboidCollider
              args={[sl.eastHalfW, 0.75, sl.halfZ]}
              position={[sl.eastCenter, sl.groundY - 0.75, sl.zCenter]}
              rotation={[sl.pitchX, 0, 0]}
              friction={0.85}
            />
            <CuboidCollider
              args={[14, 0.75, sl.halfZ]}
              position={[RIVER_BASE_CENTER_X, sl.riverBedY - 0.75, sl.zCenter]}
              friction={0.7}
            />
            {Math.abs(sl.zCenter) > 4.2 && sl.zCenter < SHORELINE_Z - 2 && (
              <>
                <CuboidCollider
                  args={[2.1, 0.25, sl.halfZ]}
                  position={[sl.westEdge + 1.2, sl.groundY - 1.0, sl.zCenter]}
                  rotation={[0, 0, -0.52]}
                />
                <CuboidCollider
                  args={[2.1, 0.25, sl.halfZ]}
                  position={[sl.eastEdge - 1.2, sl.groundY - 1.0, sl.zCenter]}
                  rotation={[0, 0, 0.52]}
                />
              </>
            )}
          </React.Fragment>
        ))}
      </RigidBody>

      <mesh geometry={westGroundGeo} receiveShadow>
        <meshStandardMaterial
          ref={westMatRef}
          map={grassMaps.map}
          bumpMap={grassMaps.bumpMap}
          bumpScale={0.14}
          roughness={0.92}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh geometry={eastGroundGeo} receiveShadow>
        <meshStandardMaterial
          ref={eastMatRef}
          map={grassMaps.map}
          bumpMap={grassMaps.bumpMap}
          bumpScale={0.14}
          roughness={0.92}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Open West & East distant rolling meadow extensions beyond forest borders */}
      <mesh position={[-230, -0.35, -45]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[100, 260]} />
        <meshStandardMaterial color="#52833a" roughness={0.95} />
      </mesh>
      <mesh position={[230, -0.35, -45]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[100, 260]} />
        <meshStandardMaterial color="#52833a" roughness={0.95} />
      </mesh>
    </group>
  );
}

/** Complete bounded Desi Harvest 3D valley environment with winding river, rocks & animal homes. */
export const FarmWorld = React.memo(function FarmWorld({
  paused,
  atmosphereRef,
  mysteryUnlocked,
  animalHomes,
  playerLevel,
  villagerRescued,
}: {
  paused: boolean;
  atmosphereRef: MutableRefObject<AtmosphereState>;
  mysteryUnlocked: boolean;
  animalHomes: Record<AnimalHomeId, AnimalHomeState>;
  playerLevel: number;
  villagerRescued: boolean;
}) {
  return (
    <group>
      <ValleyGround atmosphereRef={atmosphereRef} />
      <WindingRiver paused={paused} atmosphereRef={atmosphereRef} />
      <FarmhouseEstate
        atmosphereRef={atmosphereRef}
        animalHomes={animalHomes}
        playerLevel={playerLevel}
      />
      <InstancedFloraAndStones />
      <InstancedClusteredGroves />
      {WORLD_LAYOUT.boulders.map((b) => (
        <SolidBoulder key={b.id} boulder={b} />
      ))}
      {WORLD_LAYOUT.trees.map((tree) => (
        <SolidTree key={tree.id} tree={tree} />
      ))}
      <OpenWorldBoundaries />
      <WestAndEastNaturalBorders />
      <BeachLevelGate
        unlocked={playerLevel >= LEVEL_UNLOCKS.beachAndFishing}
        createSignTex={createSignTexture}
      />
      <NorthernMountainsAndWaterfall
        waterfallX={getRiverCenterX(WATERFALL_Z)}
        paused={paused}
      />
      <MountainMiningTunnel
        unlocked={playerLevel >= LEVEL_UNLOCKS.mountainMine}
        createSignTex={createSignTexture}
        atmosphereRef={atmosphereRef}
        paused={paused}
      />
      <CoastalBeachAndBandargah
        getRiverCenterX={getRiverCenterX}
        createSignTex={createSignTexture}
        atmosphereRef={atmosphereRef}
        paused={paused}
      />
      <DesiProcessingMill
        unlocked={playerLevel >= LEVEL_UNLOCKS.processingMill}
        createSignTex={createSignTexture}
        atmosphereRef={atmosphereRef}
        paused={paused}
      />
      <CircularFruitBaghAndMeadow
        unlocked={playerLevel >= LEVEL_UNLOCKS.circularBagh}
        createSignTex={createSignTexture}
        atmosphereRef={atmosphereRef}
        paused={paused}
      />
      <RoyalMangoFlowerGarden
        unlocked={playerLevel >= LEVEL_UNLOCKS.royalGarden}
        createSignTex={createSignTexture}
        atmosphereRef={atmosphereRef}
        paused={paused}
      />
      <ForestCampingZone
        createSignTex={createSignTexture}
        atmosphereRef={atmosphereRef}
        paused={paused}
      />
      <JungleLakeAndWildlife
        paused={paused}
        atmosphereRef={atmosphereRef}
        villagerRescued={villagerRescued}
      />
      <DesiBazaarDistrict
        unlocked={playerLevel >= LEVEL_UNLOCKS.desiBazaar}
        createSignTex={createSignTexture}
        atmosphereRef={atmosphereRef}
      />
      <MysterySanctuary
        unlocked={mysteryUnlocked}
        playerLevel={playerLevel}
        createSignTex={createSignTexture}
        atmosphereRef={atmosphereRef}
        paused={paused}
      />
      <OceanDolphins paused={paused} />
      <SkyBirdsFlock paused={paused} />
      <HazeWall atmosphereRef={atmosphereRef} />
      <CelestialSunAndMoon atmosphereRef={atmosphereRef} />
      <StarryNightSky atmosphereRef={atmosphereRef} />
      <RainWeatherSystem atmosphereRef={atmosphereRef} paused={paused} />
      <AmbientMotes paused={paused} atmosphereRef={atmosphereRef} />
    </group>
  );
});
