import React, {useCallback, useEffect, useRef, useState} from 'react';
import {DESI_GODAM_POS, getRiverCenterX} from './FarmWorld';
import {MURKY_LAKE_2_CENTER, MURKY_LAKE_CENTER} from './JungleLakeAndWildlife';
import {
  CIRCULAR_BAGH_CENTER,
  CIRCULAR_BAGH_RADIUS,
  HILLSIDE_ACTIVITY_CENTER,
} from './CircularFruitBagh';
import {MOUNTAIN_MINE_POS} from './MountainMineTunnel';
import {MYSTERY_SITE_CENTER} from './MysterySanctuary';
import {CAMP_CENTER} from './ForestCampingZone';
import {HARBOR_PIER_X, SHORELINE_Z} from './CoastalHarborAndWaterfall';
import {PROCESSING_MILL_POS} from './RoyalGardenAndWildlife';
import {CAT_LIVE_LIST} from './RabbitsAndRats';
import type {GuardCatStates} from '../types';

/** Live player pose ref mutated directly inside Game.tsx useFrame (zero React re-renders). */
export interface PlayerMapPose {
  x: number;
  z: number;
  rotY: number;
  cameraYaw: number;
}

export interface ValleyLandmark {
  id: string;
  shortLabel: string;
  fullLabel: string;
  x: number;
  z: number;
  color: string;
  unlockLevel?: number;
}

/** Accurate landmark coordinates reflecting the real 5x Desi Harvest 3D world layout. */
export const VALLEY_LANDMARKS: readonly ValleyLandmark[] = [
  {
    id: 'home',
    shortLabel: 'Home',
    fullLabel: 'Farmhouse (Home)',
    x: -14,
    z: -14,
    color: '#fbbf24',
  },
  {
    id: 'fields',
    shortLabel: 'Fields',
    fullLabel: 'Crop Fields (1 & 2)',
    x: -7,
    z: 14,
    color: '#84cc16',
  },
  {
    id: 'mine',
    shortLabel: 'Mine',
    fullLabel: 'Mountain Mining Tunnel',
    x: MOUNTAIN_MINE_POS.x,
    z: MOUNTAIN_MINE_POS.z,
    color: '#818cf8',
    unlockLevel: 18,
  },
  {
    id: 'market',
    shortLabel: 'Market',
    fullLabel: 'Farm Market Stall',
    x: 11.5,
    z: -6.5,
    color: '#34d399',
  },
  {
    id: 'bridge',
    shortLabel: 'Bridge',
    fullLabel: 'River & Arched Bridge',
    x: 31,
    z: 0,
    color: '#38bdf8',
  },
  {
    id: 'chakki',
    shortLabel: 'Mill',
    fullLabel: 'Riverbank Chakki Mill',
    x: PROCESSING_MILL_POS.x,
    z: PROCESSING_MILL_POS.z,
    color: '#f59e0b',
    unlockLevel: 14,
  },
  {
    id: 'garden',
    shortLabel: 'Garden',
    fullLabel: 'Royal Garden & Ferris Wheel',
    x: 90,
    z: 0,
    color: '#f472b6',
    unlockLevel: 15,
  },
  {
    id: 'circularBagh',
    shortLabel: 'Bagh',
    fullLabel: 'Circular Fruit Bagh',
    x: CIRCULAR_BAGH_CENTER.x,
    z: CIRCULAR_BAGH_CENTER.z,
    color: '#84cc16',
    unlockLevel: 16,
  },
  {
    id: 'beach',
    shortLabel: 'Beach',
    fullLabel: 'Beach & Bandargah Harbor',
    x: HARBOR_PIER_X,
    z: 88,
    color: '#22d3ee',
    unlockLevel: 10,
  },
  {
    id: 'forest',
    shortLabel: 'Forest',
    fullLabel: 'Forest Camp & Murky Lakes',
    x: CAMP_CENTER.x,
    z: -98,
    color: '#fb923c',
  },
  {
    id: 'bazaar',
    shortLabel: 'Bazaar',
    fullLabel: 'Grand Desi Bazaar',
    x: -82,
    z: 0,
    color: '#c084fc',
    unlockLevel: 20,
  },
  {
    id: 'mystery',
    shortLabel: 'Mystery',
    fullLabel: 'Ancient Mystery Ruins',
    x: MYSTERY_SITE_CENTER.x,
    z: MYSTERY_SITE_CENTER.z,
    color: '#38bdf8',
    unlockLevel: 20,
  },
];

/** Resolves Tariq's live 3D (x, z) position into a clear, readable current valley location name. */
export function getValleyLocationName(x: number, z: number): string {
  if (Math.hypot(x - MYSTERY_SITE_CENTER.x, z - MYSTERY_SITE_CENTER.z) <= 14.5) {
    return 'Ancient Mystery Ruins';
  }
  if (x >= -22 && x <= -6 && z >= -21 && z <= -7) return 'Farmhouse (Home)';
  if (x >= -104 && x <= -61 && z >= -21 && z <= 21) return 'Grand Desi Bazaar';
  if (x >= -144 && x < -104 && z >= -22 && z <= 22) return 'Chai Dhaba & Chaupal';
  if (
    Math.hypot(x - CIRCULAR_BAGH_CENTER.x, z - CIRCULAR_BAGH_CENTER.z) <=
    CIRCULAR_BAGH_RADIUS + 2
  ) {
    return 'Circular Fruit Bagh';
  }
  if (
    Math.hypot(x - HILLSIDE_ACTIVITY_CENTER.x, z - HILLSIDE_ACTIVITY_CENTER.z) <=
    14
  ) {
    return 'Hillside Grazing Camp';
  }
  if (x >= 72 && x <= 110 && z >= -38 && z <= 30) return 'Royal Garden';
  if (Math.hypot(x - PROCESSING_MILL_POS.x, z - PROCESSING_MILL_POS.z) <= 10.5) {
    return 'Riverbank Chakki Mill';
  }
  if (Math.hypot(x - CAMP_CENTER.x, z - CAMP_CENTER.z) <= 21) {
    return 'Forest Campground';
  }
  if (
    Math.hypot(x - MURKY_LAKE_CENTER.x, z - MURKY_LAKE_CENTER.z) <= 16 ||
    Math.hypot(x - MURKY_LAKE_2_CENTER.x, z - MURKY_LAKE_2_CENTER.z) <= 17
  ) {
    return 'Forest Murky Lakes';
  }
  if (Math.hypot(x - MOUNTAIN_MINE_POS.x, z - MOUNTAIN_MINE_POS.z) <= 18) {
    return 'Mountain Mining Tunnel';
  }
  if (z < -102 && Math.abs(x - getRiverCenterX(z)) < 24) {
    return 'Northern Waterfall';
  }
  if (z < -100) return 'Deep Forest';
  if (z >= 75 && Math.abs(x - HARBOR_PIER_X) <= 8) return 'Bandargah Harbor';
  if (z >= 62) return 'Sandy Palm Beach';
  if (Math.abs(z) <= 5.5 && Math.abs(x - 31) <= 13) return 'Arched Bridge';
  if (Math.abs(x - getRiverCenterX(z)) <= 10) return 'Winding River';
  if (
    x >= DESI_GODAM_POS.x - 5.5 &&
    x <= DESI_GODAM_POS.x + 7.5 &&
    z >= DESI_GODAM_POS.z - 6.5 &&
    z <= DESI_GODAM_POS.z + 6.5
  ) {
    return 'Desi Godam & Dairy';
  }
  if (x >= -20.5 && x <= -4.5 && z >= 6 && z <= 22) return 'Field 1: Vegetables';
  if (x >= -3.5 && x <= 8.2 && z >= 6 && z <= 25) return 'Field 2: Wheat';
  if (x >= 42 && x <= 59 && z >= -15 && z <= 19) return 'Field 3: Corn & Sugarcane';
  if (x >= 4 && x <= 19 && z >= -23 && z <= -10) return 'Orchard (Baagh)';
  if (x >= 6 && x <= 17 && z >= -10 && z <= -2) return 'Farm Market';
  if (x >= -43 && x <= -28 && z >= -25 && z <= -11) return 'Cow Shed';
  if (x >= -23 && x <= -11 && z >= -41 && z <= -29) return 'Chicken Coop';
  if (x >= -7 && x <= 6 && z >= -42 && z <= -29) return 'Sheep Pen';
  return 'Sunlit Valley';
}

interface MapRenderOptions {
  centerX: number;
  centerZ: number;
  scalePxPerMeter: number;
  playerPose: PlayerMapPose;
  playerLevel: number;
  guardCatStates?: GuardCatStates;
  expanded: boolean;
}

/** Shared crisp vector map renderer used by both the circular minimap and the zoomable expanded map. */
function drawValleyMap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: MapRenderOptions,
) {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
  const centerX = Number.isFinite(opts.centerX) ? opts.centerX : 0;
  const centerZ = Number.isFinite(opts.centerZ) ? opts.centerZ : 0;
  const scalePxPerMeter =
    Number.isFinite(opts.scalePxPerMeter) && opts.scalePxPerMeter > 0
      ? opts.scalePxPerMeter
      : 0.6;
  const playerPose = {
    x: Number.isFinite(opts.playerPose?.x) ? opts.playerPose.x : -10,
    z: Number.isFinite(opts.playerPose?.z) ? opts.playerPose.z : -6,
    rotY: Number.isFinite(opts.playerPose?.rotY) ? opts.playerPose.rotY : 0,
    cameraYaw: Number.isFinite(opts.playerPose?.cameraYaw)
      ? opts.playerPose.cameraYaw
      : 0,
  };
  const playerLevel = Number.isFinite(opts.playerLevel) ? opts.playerLevel : 1;
  const expanded = opts.expanded;
  const cx = w * 0.5;
  const cy = h * 0.5;

  const toX = (wx: number) => cx + (wx - centerX) * scalePxPerMeter;
  const toY = (wz: number) => cy + (wz - centerZ) * scalePxPerMeter;

  ctx.save();

  // 1. Base sunlit valley meadow
  ctx.fillStyle = '#3d6e2e';
  ctx.fillRect(0, 0, w, h);

  // Subtle forest woodland tint along West, East & far North edges
  ctx.fillStyle = '#2b5322';
  ctx.fillRect(toX(-164), toY(-154), 328 * scalePxPerMeter, 46 * scalePxPerMeter);
  ctx.fillRect(toX(-164), toY(-154), 22 * scalePxPerMeter, 224 * scalePxPerMeter);
  ctx.fillRect(toX(142), toY(-154), 22 * scalePxPerMeter, 224 * scalePxPerMeter);

  // 2. Northern mountain ridge strip
  ctx.fillStyle = '#64748b';
  ctx.fillRect(toX(-168), toY(-165), 336 * scalePxPerMeter, 20 * scalePxPerMeter);

  // 3. Southern Golden Sandy Beach & Deep Blue Ocean
  ctx.fillStyle = '#d9b574';
  ctx.fillRect(
    toX(-168),
    toY(60),
    336 * scalePxPerMeter,
    (SHORELINE_Z - 60) * scalePxPerMeter,
  );
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(toX(-168), toY(SHORELINE_Z), 336 * scalePxPerMeter, 95 * scalePxPerMeter);

  // 4. Winding S-Curve River (from Northern Waterfall down to Ocean)
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(2.5, 14.2 * scalePxPerMeter);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let z = -146; z <= SHORELINE_Z + 4; z += 6) {
    const rx = toX(getRiverCenterX(z));
    const ry = toY(z);
    if (z === -146) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.stroke();

  // 5. Two Murky Sunken Forest Lakes
  for (const lk of [
    {x: MURKY_LAKE_CENTER.x, z: MURKY_LAKE_CENTER.z, r: 9.8},
    {x: MURKY_LAKE_2_CENTER.x, z: MURKY_LAKE_2_CENTER.z, r: 10.6},
  ]) {
    ctx.fillStyle = '#47542d';
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = Math.max(1, 1.4 * scalePxPerMeter);
    ctx.beginPath();
    ctx.arc(toX(lk.x), toY(lk.z), Math.max(2, lk.r * scalePxPerMeter), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 6. Forest Campground Clearing & Campfire dot
  ctx.fillStyle = '#9e825a';
  ctx.beginPath();
  ctx.arc(
    toX(CAMP_CENTER.x),
    toY(CAMP_CENTER.z),
    Math.max(2, 14 * scalePxPerMeter),
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(
    toX(CAMP_CENTER.x),
    toY(CAMP_CENTER.z),
    Math.max(1.8, 2.6 * scalePxPerMeter),
    0,
    Math.PI * 2,
  );
  ctx.fill();

  // 7. Connecting Roads & Courtyard
  ctx.fillStyle = '#c9ab80';
  // Main East-West road (Chai Dhaba -> Bazaar -> Farm -> Bridge -> shifted Royal Garden)
  ctx.fillRect(
    toX(-132),
    toY(-2.8),
    238 * scalePxPerMeter,
    5.6 * scalePxPerMeter,
  );
  // South Coastal Trail to Bandargah Pier (completely clear of shifted Fields 1 & 2!)
  ctx.fillRect(
    toX(HARBOR_PIER_X - 2.2),
    toY(0),
    4.4 * scalePxPerMeter,
    78 * scalePxPerMeter,
  );
  // North Mining Trail from main east road (z=0) straight up to Mountain Mining Tunnel
  ctx.fillRect(
    toX(MOUNTAIN_MINE_POS.x - 2.2),
    toY(-138),
    4.4 * scalePxPerMeter,
    138 * scalePxPerMeter,
  );
  // Dirt branch East from Mining Trail directly to the Circular Fruit Bagh Single West Gate
  ctx.fillRect(
    toX(62),
    toY(CIRCULAR_BAGH_CENTER.z - 2.1),
    7.5 * scalePxPerMeter,
    4.2 * scalePxPerMeter,
  );
  // Farmhouse courtyard & clear connecting farm dirt pathways (Front -> Fields, Cow Shed, Shifted Coop/Sheep & Godam)
  ctx.fillRect(
    toX(-23),
    toY(-22),
    24 * scalePxPerMeter,
    20 * scalePxPerMeter,
  );
  // Farmhouse front door -> Main Road -> Field 1 & Field 2
  ctx.fillRect(toX(-14.2), toY(-9.4), 5.4 * scalePxPerMeter, 17.5 * scalePxPerMeter);
  ctx.fillRect(toX(-0.1), toY(0), 3.8 * scalePxPerMeter, 8.0 * scalePxPerMeter);
  // Market & Orchard path
  ctx.fillRect(toX(9.4), toY(-15), 4.2 * scalePxPerMeter, 15 * scalePxPerMeter);
  // Cow Shed West path & North Chicken Coop / Sheep Pen access lane
  ctx.fillRect(toX(-31.5), toY(-19.9), 10.5 * scalePxPerMeter, 3.8 * scalePxPerMeter);
  ctx.fillRect(toX(-11.5), toY(-31.1), 4.0 * scalePxPerMeter, 10.2 * scalePxPerMeter);
  ctx.fillRect(toX(-20.0), toY(-31.1), 21.5 * scalePxPerMeter, 3.8 * scalePxPerMeter);
  // Shifted Desi Godam front walkway & connecting road
  ctx.fillRect(toX(-27.0), toY(0), 4.4 * scalePxPerMeter, 19.0 * scalePxPerMeter);
  ctx.fillRect(toX(-35.4), toY(0), 3.8 * scalePxPerMeter, 9.0 * scalePxPerMeter);

  // 8. Bandargah Wooden Pier & Arched Bridge
  ctx.fillStyle = '#925e34';
  ctx.fillRect(
    toX(HARBOR_PIER_X - 4.2),
    toY(78),
    8.4 * scalePxPerMeter,
    26 * scalePxPerMeter,
  );
  ctx.fillRect(toX(19), toY(-3.4), 24 * scalePxPerMeter, 6.8 * scalePxPerMeter);

  // 9. Major Districts & Structures
  // Grand Desi Bazaar (West) + Chai Dhaba
  ctx.fillStyle = playerLevel >= 20 ? '#a855f7' : '#78350f';
  ctx.fillRect(toX(-102), toY(-19), 40 * scalePxPerMeter, 38 * scalePxPerMeter);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(toX(-138), toY(-16), 34 * scalePxPerMeter, 32 * scalePxPerMeter);

  // Distinct Circular Fruit Bagh (Unlocks at Lv.16, single West gate)
  ctx.fillStyle = playerLevel >= 16 ? '#3f8a2e' : '#365e24';
  ctx.strokeStyle = playerLevel >= 16 ? '#84cc16' : '#f59e0b';
  ctx.lineWidth = Math.max(1.2, 1.8 * scalePxPerMeter);
  ctx.beginPath();
  ctx.arc(
    toX(CIRCULAR_BAGH_CENTER.x),
    toY(CIRCULAR_BAGH_CENTER.z),
    Math.max(3, CIRCULAR_BAGH_RADIUS * scalePxPerMeter),
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.stroke();

  // Nearby Lively Hillside Grazing Meadow & Cozy Camp beside the Circular Bagh
  ctx.fillStyle = '#a88b5e';
  ctx.beginPath();
  ctx.arc(
    toX(HILLSIDE_ACTIVITY_CENTER.x),
    toY(HILLSIDE_ACTIVITY_CENTER.z),
    Math.max(2, 6.5 * scalePxPerMeter),
    0,
    Math.PI * 2,
  );
  ctx.fill();

  // Shifted Royal Mango, Flower & Ferris Wheel Garden (East, +12m back for open field view)
  ctx.fillStyle = playerLevel >= 15 ? '#22c55e' : '#3f6212';
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = Math.max(1, 1.5 * scalePxPerMeter);
  ctx.fillRect(toX(73), toY(-36), 35 * scalePxPerMeter, 64 * scalePxPerMeter);
  ctx.strokeRect(toX(73), toY(-36), 35 * scalePxPerMeter, 64 * scalePxPerMeter);
  // Royal Garden Ponds
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(toX(88), toY(-14.5), Math.max(1.5, 4.8 * scalePxPerMeter), 0, Math.PI * 2);
  ctx.arc(toX(88), toY(14.5), Math.max(1.5, 4.8 * scalePxPerMeter), 0, Math.PI * 2);
  ctx.fill();

  // 3 Farming Fields (shifted back West with open Beach Path at x=12)
  ctx.fillStyle = '#65a30d';
  ctx.fillRect(toX(-19.8), toY(7), 14.8 * scalePxPerMeter, 11.5 * scalePxPerMeter);
  ctx.fillStyle = '#ca8a04';
  ctx.fillRect(toX(-3), toY(7), 10.2 * scalePxPerMeter, 17 * scalePxPerMeter);
  ctx.fillStyle = '#84cc16';
  ctx.fillRect(toX(44), toY(-13), 13 * scalePxPerMeter, 30 * scalePxPerMeter);

  // Shifted Desi / Pakistani Godam & Dairy Roof (flat plaster roof + brick munder trim)
  ctx.fillStyle = '#c9ad85';
  ctx.strokeStyle = '#9c3f22';
  ctx.lineWidth = Math.max(1, 1.4 * scalePxPerMeter);
  ctx.fillRect(
    toX(DESI_GODAM_POS.x - 4.9),
    toY(DESI_GODAM_POS.z - 5.6),
    9.8 * scalePxPerMeter,
    11.2 * scalePxPerMeter,
  );
  ctx.strokeRect(
    toX(DESI_GODAM_POS.x - 4.9),
    toY(DESI_GODAM_POS.z - 5.6),
    9.8 * scalePxPerMeter,
    11.2 * scalePxPerMeter,
  );

  // Relocated Farm-Side Riverbank Desi Chakki Watermill footprint + clear West path to beach road
  ctx.fillStyle = '#c9ab80';
  ctx.fillRect(
    toX(HARBOR_PIER_X + 1.5),
    toY(PROCESSING_MILL_POS.z - 1.8),
    (PROCESSING_MILL_POS.x - HARBOR_PIER_X - 4.0) * scalePxPerMeter,
    3.6 * scalePxPerMeter,
  );
  ctx.fillStyle = '#a64324';
  ctx.fillRect(
    toX(PROCESSING_MILL_POS.x - 3.6),
    toY(PROCESSING_MILL_POS.z - 3.3),
    7.2 * scalePxPerMeter,
    6.6 * scalePxPerMeter,
  );

  // Farmhouse terracotta roof
  ctx.fillStyle = '#c2410c';
  ctx.fillRect(toX(-18.5), toY(-17.5), 9 * scalePxPerMeter, 7.2 * scalePxPerMeter);

  // Ancient Mystery Ruins circular stone ring (South-West Open Meadow)
  ctx.fillStyle = '#4c1d95';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = Math.max(1.2, 1.8 * scalePxPerMeter);
  ctx.beginPath();
  ctx.arc(
    toX(MYSTERY_SITE_CENTER.x),
    toY(MYSTERY_SITE_CENTER.z),
    Math.max(2.5, 11.5 * scalePxPerMeter),
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.stroke();

  // 10. Clean Landmark Pins & Compact Labels (kept clear of Tariq's marker!)
  const px = toX(playerPose.x);
  const py = toY(playerPose.z);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const lm of VALLEY_LANDMARKS) {
    const lx = toX(lm.x);
    const ly = toY(lm.z);
    if (lx < -32 || lx > w + 32 || ly < -24 || ly > h + 24) continue;

    // On compact minimap, hide overlapping text labels right on top of Tariq's arrow
    const distToPlayer = Math.hypot(lx - px, ly - py);

    // Pin circle
    const pinR = expanded ? 5.2 : 3.2;
    ctx.fillStyle = lm.color;
    ctx.strokeStyle = '#0c0a09';
    ctx.lineWidth = expanded ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.arc(lx, ly, Math.max(0, pinR), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (expanded || distToPlayer > 17) {
      const label = expanded
        ? lm.unlockLevel && playerLevel < lm.unlockLevel
          ? `${lm.fullLabel} (Lv.${lm.unlockLevel})`
          : lm.fullLabel
        : lm.shortLabel;
      ctx.font = expanded
        ? '700 11px system-ui, -apple-system, sans-serif'
        : '700 8px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(label).width;
      const padX = expanded ? 5 : 3;
      const boxH = expanded ? 16 : 11;
      const labelY = ly - (expanded ? 14 : 9);

      ctx.fillStyle = 'rgba(12, 10, 9, 0.72)';
      ctx.fillRect(lx - tw * 0.5 - padX, labelY - boxH * 0.5, tw + padX * 2, boxH);

      ctx.fillStyle = '#fef3c7';
      ctx.fillText(label, lx, labelY + 0.5);
    }
  }

  // 10b. Live Location Markers for the 2 Forest / Guard Cats (EXCLUSIVELY starting at Level 3 — ZERO in Levels 1-2!)
  const catStates = opts.guardCatStates ?? ['wild', 'wild'];
  const pulseWave = 0.5 + 0.5 * Math.sin(Date.now() * 0.006);
  const isLv3Mission = playerLevel >= 3;

  if (playerLevel >= 3) for (let i = 0; i < CAT_LIVE_LIST.length; i++) {
    const cat = CAT_LIVE_LIST[i];
    const cState = catStates[i] ?? 'wild';
    const rawCatX = toX(cat.x);
    const rawCatY = toY(cat.z);

    if (cState === 'wild') {
      if (!expanded) {
        const dxC = rawCatX - cx;
        const dyC = rawCatY - cy;
        const distC = Math.hypot(dxC, dyC);
        const maxRim = Math.min(w, h) * 0.5 - 8.5;
        const clamped = distC > maxRim && distC > 0.01;
        const drawX = clamped ? cx + (dxC / distC) * maxRim : rawCatX;
        const drawY = clamped ? cy + (dyC / distC) * maxRim : rawCatY;

        ctx.fillStyle = isLv3Mission
          ? `rgba(251, 146, 60, ${0.28 + pulseWave * 0.25})`
          : 'rgba(251, 191, 36, 0.22)';
        ctx.beginPath();
        ctx.arc(drawX, drawY, Math.max(0, 5.4 + pulseWave * 2.0), 0, Math.PI * 2);
        ctx.fill();

        if (clamped) {
          const ang = Math.atan2(dyC, dxC);
          ctx.save();
          ctx.translate(drawX, drawY);
          ctx.rotate(ang);
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(6.8, 0);
          ctx.lineTo(2.2, -3.1);
          ctx.lineTo(2.2, 3.1);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(drawX, drawY, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const label = cat.shortTag;
        ctx.font = '800 7.5px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(label).width;
        const lx = clamped ? cx + (dxC / distC) * (maxRim - 11.5) : drawX;
        const ly = clamped ? cy + (dyC / distC) * (maxRim - 11.5) : drawY - 9;
        ctx.fillStyle = 'rgba(124, 45, 18, 0.9)';
        ctx.fillRect(lx - tw * 0.5 - 2.5, ly - 5, tw + 5, 10);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(label, lx, ly + 0.5);
      } else if (
        rawCatX >= -28 &&
        rawCatX <= w + 28 &&
        rawCatY >= -28 &&
        rawCatY <= h + 28
      ) {
        ctx.fillStyle = isLv3Mission
          ? `rgba(251, 146, 60, ${0.28 + pulseWave * 0.24})`
          : 'rgba(251, 191, 36, 0.24)';
        ctx.beginPath();
        ctx.arc(rawCatX, rawCatY, Math.max(0, 10 + pulseWave * 2.8), 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(rawCatX, rawCatY, 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const catLabel = isLv3Mission
          ? `Cat ${i + 1} (Catch!)`
          : `Forest Cat ${i + 1} (Lv.3)`;
        ctx.font = '800 10px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(catLabel).width;
        const ly = rawCatY - 15;
        ctx.fillStyle = 'rgba(124, 45, 18, 0.92)';
        ctx.fillRect(rawCatX - tw * 0.5 - 5, ly - 8, tw + 10, 16);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1;
        ctx.strokeRect(rawCatX - tw * 0.5 - 5, ly - 8, tw + 10, 16);
        ctx.fillStyle = '#fef08a';
        ctx.fillText(catLabel, rawCatX, ly + 0.5);
      }
    } else if (cState === 'guarding') {
      if (rawCatX >= -20 && rawCatX <= w + 20 && rawCatY >= -20 && rawCatY <= h + 20) {
        ctx.fillStyle = '#34d399';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = expanded ? 1.6 : 1.1;
        ctx.beginPath();
        ctx.arc(rawCatX, rawCatY, expanded ? 4.4 : 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (expanded) {
          const gLabel = `Guard ${cat.shortTag}`;
          ctx.font = '700 9.5px system-ui, -apple-system, sans-serif';
          const tw = ctx.measureText(gLabel).width;
          ctx.fillStyle = 'rgba(6, 78, 59, 0.88)';
          ctx.fillRect(rawCatX - tw * 0.5 - 4, rawCatY - 18, tw + 8, 13);
          ctx.fillStyle = '#a7f3d0';
          ctx.fillText(gLabel, rawCatX, rawCatY - 11);
        }
      }
    }
  }

  // 11. Tariq's Crisp Directional Hero Marker (always on top, rotates live with Tariq's facing!)
  ctx.save();
  ctx.translate(px, py);
  // Subtle hero pulse halo
  ctx.fillStyle = 'rgba(52, 211, 153, 0.28)';
  ctx.beginPath();
  ctx.arc(0, 0, expanded ? 12 : 8.5, 0, Math.PI * 2);
  ctx.fill();

  // In world space: rotY = 0 faces -Z (North = canvas UP = -Y).
  // Rotating clockwise in canvas (+angle) corresponds to -rotY.
  ctx.rotate(-playerPose.rotY);

  const sz = expanded ? 8.5 : 6.2;
  ctx.fillStyle = '#34d399';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = expanded ? 2 : 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -sz * 1.25); // Sharp nose pointing forward
  ctx.lineTo(sz * 0.88, sz * 0.9);
  ctx.lineTo(0, sz * 0.45);
  ctx.lineTo(-sz * 0.88, sz * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Compact Circular Radar Minimap anchored neatly in the top-left HUD area,
 * showing live world layout, landmarks, Tariq's facing arrow, and current location label.
 * Tapping opens the interactive zoomable Expanded Valley Map!
 */
export function CircularValleyMinimap({
  playerPoseRef,
  playerLevel,
  guardCatStates = ['wild', 'wild'],
  onOpenExpandedMap,
}: {
  playerPoseRef: React.MutableRefObject<PlayerMapPose>;
  playerLevel: number;
  guardCatStates?: GuardCatStates;
  onOpenExpandedMap: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoneName, setZoneName] = useState('Farmhouse (Home)');
  const lastZoneRef = useRef('Farmhouse (Home)');

  useEffect(() => {
    let rafId = 0;
    let lastDraw = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < 50) return; // Smooth ~20 FPS radar draw (ultra-light CPU/GPU)
      lastDraw = now;

      try {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const pose = playerPoseRef.current ?? {x: -10, z: -6, rotY: 0, cameraYaw: 0};
        const safeX = Number.isFinite(pose.x) ? pose.x : -10;
        const safeZ = Number.isFinite(pose.z) ? pose.z : -6;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssW = Math.max(32, canvas.clientWidth || 88);
        const cssH = Math.max(32, canvas.clientHeight || 88);
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        drawValleyMap(ctx, cssW, cssH, {
          centerX: safeX,
          centerZ: safeZ,
          scalePxPerMeter: cssW / 128,
          playerPose: pose,
          playerLevel,
          guardCatStates,
          expanded: false,
        });
        ctx.restore();

        const nextZone = getValleyLocationName(safeX, safeZ);
        if (nextZone !== lastZoneRef.current) {
          lastZoneRef.current = nextZone;
          setZoneName(nextZone);
        }
      } catch {
        // Keep minimap non-fatal on transient canvas errors
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playerPoseRef, playerLevel, guardCatStates]);

  return (
    <button
      type="button"
      onClick={onOpenExpandedMap}
      onPointerDown={(e) => e.stopPropagation()}
      data-testid="circular-minimap-btn"
      aria-label="Open Expanded Valley Map"
      className="pointer-events-auto group flex flex-col items-center gap-1 focus:outline-none">
      <div className="relative w-[84px] h-[84px] sm:w-[100px] sm:h-[100px] [@media(max-height:450px)]:w-[74px] [@media(max-height:450px)]:h-[74px] rounded-full border-2 border-amber-300/85 bg-stone-950/80 shadow-[0_6px_20px_rgba(0,0,0,0.55)] overflow-hidden ring-2 ring-stone-950/60 group-hover:border-white transition-colors">
        <canvas
          ref={canvasRef}
          className="w-full h-full block rounded-full"
        />
        {/* Crisp North Compass Badge */}
        <span className="absolute top-0.5 left-1/2 -translate-x-1/2 px-1 rounded-full bg-stone-950/80 text-[8px] font-black text-amber-300 leading-tight pointer-events-none">
          N
        </span>
      </div>
      {/* Live Current Location Pill */}
      <span
        data-testid="minimap-location-label"
        className="max-w-[122px] truncate px-2 py-0.5 rounded-full bg-stone-950/75 backdrop-blur-md border border-amber-400/45 text-[9px] sm:text-[10px] font-bold text-amber-100 shadow">
        {zoneName}
      </span>
    </button>
  );
}

/**
 * Expanded Interactive Valley Map Modal with Zoom In / Zoom Out, Center on Tariq,
 * drag-to-pan, and full readable landmark labels across the entire 5x valley.
 */
export function ExpandedValleyMapModal({
  playerPoseRef,
  playerLevel,
  guardCatStates = ['wild', 'wild'],
  onClose,
}: {
  playerPoseRef: React.MutableRefObject<PlayerMapPose>;
  playerLevel: number;
  guardCatStates?: GuardCatStates;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1.0);
  const catCycleIdxRef = useRef(0);
  const [pan, setPan] = useState<{x: number; z: number}>(() => ({
    x: playerPoseRef.current.x * 0.35,
    z: playerPoseRef.current.z * 0.35,
  }));
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    lastX: number;
    lastY: number;
  }>({active: false, pointerId: null, lastX: 0, lastY: 0});

  const pose = playerPoseRef.current;
  const currentLoc = getValleyLocationName(pose.x, pose.z);

  const handleZoomIn = useCallback(() => {
    setZoom((z) => Math.min(3.2, Math.round((z + 0.35) * 100) / 100));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((z) => Math.max(0.75, Math.round((z - 0.35) * 100) / 100));
  }, []);

  const handleCenterOnTariq = useCallback(() => {
    const p = playerPoseRef.current;
    setPan({x: p.x, z: p.z});
    setZoom(1.5);
  }, [playerPoseRef]);

  const wildCatIndices =
    playerLevel >= 3
      ? guardCatStates
          .map((st, idx) => (st === 'wild' ? idx : -1))
          .filter((idx) => idx >= 0)
      : [];

  const handleCenterOnCat = useCallback(() => {
    if (wildCatIndices.length === 0) return;
    const pickIdx =
      wildCatIndices[catCycleIdxRef.current % wildCatIndices.length];
    catCycleIdxRef.current += 1;
    const cat = CAT_LIVE_LIST[pickIdx];
    if (cat) {
      setPan({x: cat.x, z: cat.z});
      setZoom(1.55);
    }
  }, [wildCatIndices]);

  const handleResetView = useCallback(() => {
    setPan({x: 0, z: -16});
    setZoom(1.0);
  }, []);

  useEffect(() => {
    try {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(120, canvas.clientWidth || 520);
      const cssH = Math.max(120, canvas.clientHeight || 340);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);

      ctx.save();
      ctx.scale(dpr, dpr);
      const baseScale = Math.min(cssW / 320, cssH / 260);
      drawValleyMap(ctx, cssW, cssH, {
        centerX: pan.x,
        centerZ: pan.z,
        scalePxPerMeter: baseScale * zoom,
        playerPose: playerPoseRef.current,
        playerLevel,
        guardCatStates,
        expanded: true,
      });
      ctx.restore();
    } catch {
      // Keep expanded map non-fatal on canvas errors
    }
  }, [zoom, pan, playerPoseRef, playerLevel, guardCatStates]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 overflow-y-auto touch-auto"
      role="dialog"
      aria-modal="true"
      data-playground-modal="true"
      data-testid="expanded-map-modal"
      onPointerDown={(e) => e.stopPropagation()}>
      <div className="min-h-full flex flex-col items-center p-2 sm:p-4">
        <div className="m-auto w-full max-w-2xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-stone-900 border-2 border-amber-400/75 rounded-2xl p-3 sm:p-4 flex flex-col gap-2.5 shadow-2xl">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-700 pb-2">
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-extrabold text-amber-300 leading-tight">
                Desi Harvest Valley Map
              </h2>
              <p className="text-[11px] sm:text-xs text-amber-100/85">
                Tariq&apos;s Location:{' '}
                <strong className="text-emerald-300">{currentLoc}</strong> ·{' '}
                Zoom {zoom.toFixed(1)}x
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              data-testid="close-expanded-map-btn"
              className="px-3.5 py-1.5 min-h-[36px] rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-500 text-amber-100 font-bold text-xs">
              Close
            </button>
          </div>

          {/* Interactive Draggable 5x Valley Map Canvas */}
          <div className="relative w-full h-[230px] sm:h-[320px] [@media(max-height:450px)]:h-[180px] rounded-xl overflow-hidden border border-amber-400/40 bg-stone-950 touch-none">
            <canvas
              ref={canvasRef}
              className="w-full h-full block cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = {
                  active: true,
                  pointerId: e.pointerId,
                  lastX: e.clientX,
                  lastY: e.clientY,
                };
              }}
              onPointerMove={(e) => {
                if (
                  !dragRef.current.active ||
                  dragRef.current.pointerId !== e.pointerId
                ) {
                  return;
                }
                const dx = e.clientX - dragRef.current.lastX;
                const dy = e.clientY - dragRef.current.lastY;
                dragRef.current.lastX = e.clientX;
                dragRef.current.lastY = e.clientY;
                const canvas = canvasRef.current;
                const baseScale = canvas
                  ? Math.min(canvas.clientWidth / 320, canvas.clientHeight / 260)
                  : 1.2;
                const worldPerPx = 1 / Math.max(0.2, baseScale * zoom);
                setPan((prev) => ({
                  x: Math.max(-145, Math.min(145, prev.x - dx * worldPerPx)),
                  z: Math.max(-140, Math.min(115, prev.z - dy * worldPerPx)),
                }));
              }}
              onPointerUp={(e) => {
                if (dragRef.current.pointerId === e.pointerId) {
                  dragRef.current.active = false;
                  dragRef.current.pointerId = null;
                }
              }}
              onPointerCancel={() => {
                dragRef.current.active = false;
                dragRef.current.pointerId = null;
              }}
            />

            {/* Floating Compass Indicator */}
            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-stone-950/80 border border-amber-400/50 text-[10px] font-black text-amber-300 pointer-events-none">
              N &#9650;
            </span>
          </div>

          {/* Zoom In / Zoom Out & Navigation Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleZoomIn}
                data-testid="map-zoom-in-btn"
                className="px-3.5 py-2 min-h-[38px] rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs sm:text-sm shadow">
                Zoom In +
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                data-testid="map-zoom-out-btn"
                className="px-3.5 py-2 min-h-[38px] rounded-xl bg-stone-800 hover:bg-stone-700 border border-amber-400/50 text-amber-100 font-extrabold text-xs sm:text-sm">
                Zoom Out -
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {wildCatIndices.length > 0 && (
                <button
                  type="button"
                  onClick={handleCenterOnCat}
                  data-testid="map-find-cat-btn"
                  className="px-3 py-2 min-h-[38px] rounded-xl bg-orange-500/35 hover:bg-orange-500/55 border border-amber-300/75 text-amber-100 font-extrabold text-xs shadow">
                  Find Cat ({wildCatIndices.length})
                </button>
              )}
              <button
                type="button"
                onClick={handleCenterOnTariq}
                className="px-3 py-2 min-h-[38px] rounded-xl bg-emerald-600/35 hover:bg-emerald-600/50 border border-emerald-400/60 text-emerald-100 font-bold text-xs">
                Find Tariq
              </button>
              <button
                type="button"
                onClick={handleResetView}
                className="px-3 py-2 min-h-[38px] rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-stone-200 font-bold text-xs">
                Full Valley
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
