import * as THREE from 'three';
import {createSeededRandom} from '../utils';
import type {AtmosphereState} from './FarmWorld';

/**
 * 100% Mobile-Safe Procedural PBR Water Textures (Zero custom GLSL shaders!).
 * Uses standard Three.js MeshStandardMaterial maps + animated ripple bump maps
 * so the River, Sunken Lakes, and Ocean NEVER disappear or fail shader linking
 * on any mobile GPU, while still delivering realistic depth, ripples, sky/sun
 * specular sheen, and shoreline foam at ~60 FPS.
 */

export interface WaterTextureBundle {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  foamMap?: THREE.CanvasTexture;
}

/** Generates a seamless organic water-ripple height/bump map for realistic sun/moon specular reflections. */
function createWaterRippleBumpMap(
  seed: number,
  repeatX: number,
  repeatY: number,
  elongateY = 1.0,
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    const rng = createSeededRandom(seed);
    // Layered organic wave crests & troughs (tiled seamlessly by drawing wrapped copies)
    for (let i = 0; i < 190; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const rx = 6 + rng() * 18;
      const ry = (4 + rng() * 14) * elongateY;
      const bright = i % 2 === 0;
      const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, Math.max(rx, ry));
      grad.addColorStop(
        0,
        bright ? 'rgba(245, 245, 245, 0.34)' : 'rgba(20, 20, 20, 0.34)',
      );
      grad.addColorStop(1, 'rgba(128, 128, 128, 0)');
      ctx.fillStyle = grad;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          ctx.beginPath();
          ctx.ellipse(cx + ox, cy + oy, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Rich depth-graded winding River water textures (shallow banks -> deep turquoise/cobalt midstream + foam). */
export function createRiverWaterTextures(): WaterTextureBundle {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Shallow clear turquoise along the earth banks -> deep sapphire/cobalt in the river center
    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0.0, '#a8e4f0');
    grad.addColorStop(0.08, '#46bdd4');
    grad.addColorStop(0.24, '#158ec2');
    grad.addColorStop(0.5, '#0b699e');
    grad.addColorStop(0.76, '#158ec2');
    grad.addColorStop(0.92, '#46bdd4');
    grad.addColorStop(1.0, '#a8e4f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const rng = createSeededRandom(319201);
    // Subtle organic submerged depth mottling & sunlit caustic veins
    for (let i = 0; i < 64; i++) {
      const x = 18 + rng() * (size - 36);
      const y = rng() * size;
      const rx = 6 + rng() * 14;
      const ry = 18 + rng() * 34;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(165, 243, 252, 0.2)'
          : i % 3 === 1
            ? 'rgba(7, 89, 133, 0.24)'
            : 'rgba(56, 189, 248, 0.18)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Natural flowing downstream current ribbons
    for (let i = 0; i < 90; i++) {
      const x = 14 + rng() * (size - 28);
      const y = rng() * size;
      const len = 20 + rng() * 44;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(240, 249, 255, 0.34)'
          : i % 3 === 1
            ? 'rgba(186, 230, 253, 0.24)'
            : 'rgba(8, 72, 114, 0.22)';
      ctx.fillRect(x, y, 2.5 + rng() * 3.5, len);
    }
  }
  const colorMap = new THREE.CanvasTexture(c);
  colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(1, 18);
  colorMap.colorSpace = THREE.SRGBColorSpace;

  // Secondary translucent animated foam & shoreline eddy shimmer layer
  const fc = document.createElement('canvas');
  fc.width = fc.height = size;
  const fctx = fc.getContext('2d');
  if (fctx) {
    fctx.clearRect(0, 0, size, size);
    const rng = createSeededRandom(319209);
    // Natural irregular bank foam ribbons hugging both soil banks
    for (let y = 0; y < size; y += 6) {
      const wL = 6 + Math.sin(y * 0.12) * 3.5 + rng() * 4;
      const wR = 6 + Math.cos(y * 0.11) * 3.5 + rng() * 4;
      fctx.fillStyle = 'rgba(240, 249, 255, 0.44)';
      fctx.fillRect(0, y, wL, 6);
      fctx.fillRect(size - wR, y, wR, 6);
    }
    // Sparkling midstream V-ripples & whitewater glints
    for (let i = 0; i < 65; i++) {
      const x = 20 + rng() * (size - 40);
      const y = rng() * size;
      fctx.fillStyle = 'rgba(240, 249, 255, 0.34)';
      fctx.fillRect(x, y, 2.5, 16 + rng() * 24);
      fctx.fillRect(x - 5, y + 6, 12, 2);
    }
  }
  const foamMap = new THREE.CanvasTexture(fc);
  foamMap.wrapS = foamMap.wrapT = THREE.RepeatWrapping;
  foamMap.repeat.set(1, 20);
  foamMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = createWaterRippleBumpMap(319215, 2, 24, 1.85);
  return {colorMap, bumpMap, foamMap};
}

/** Rich coastal Ocean textures (crystal shallow turquoise at shoreline -> deep rich sapphire offshore + lacy surf). */
export function createOceanWaterTextures(): WaterTextureBundle {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0.0, '#4dd0e1'); // Shallow sunlit turquoise near sandy beach
    grad.addColorStop(0.18, '#1fa6cc');
    grad.addColorStop(0.5, '#0c74ad');
    grad.addColorStop(1.0, '#074f82'); // Deep open ocean blue
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const rng = createSeededRandom(442101);
    for (let i = 0; i < 85; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const w = 26 + rng() * 54;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(224, 247, 250, 0.24)'
          : i % 3 === 1
            ? 'rgba(12, 74, 110, 0.22)'
            : 'rgba(56, 189, 248, 0.18)';
      ctx.fillRect(x, y, w, 2.5 + rng() * 3);
    }
  }
  const colorMap = new THREE.CanvasTexture(c);
  colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(16, 10);
  colorMap.colorSpace = THREE.SRGBColorSpace;

  // Lacy organic shoreline surf foam ribbon texture
  const fc = document.createElement('canvas');
  fc.width = 256;
  fc.height = 64;
  const fctx = fc.getContext('2d');
  if (fctx) {
    fctx.clearRect(0, 0, 256, 64);
    const rng = createSeededRandom(442109);
    const grad = fctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0.0, 'rgba(240, 249, 255, 0)');
    grad.addColorStop(0.35, 'rgba(240, 249, 255, 0.72)');
    grad.addColorStop(0.65, 'rgba(224, 242, 254, 0.6)');
    grad.addColorStop(1.0, 'rgba(224, 242, 254, 0)');
    fctx.fillStyle = grad;
    fctx.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 95; i++) {
      fctx.fillStyle =
        i % 2 === 0 ? 'rgba(255, 255, 255, 0.55)' : 'rgba(186, 230, 253, 0.25)';
      fctx.beginPath();
      fctx.ellipse(rng() * 256, 14 + rng() * 36, 4 + rng() * 14, 2 + rng() * 4, 0, 0, Math.PI * 2);
      fctx.fill();
    }
  }
  const foamMap = new THREE.CanvasTexture(fc);
  foamMap.wrapS = THREE.RepeatWrapping;
  foamMap.wrapT = THREE.ClampToEdgeWrapping;
  foamMap.repeat.set(28, 1);
  foamMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = createWaterRippleBumpMap(442118, 22, 14, 0.65);
  return {colorMap, bumpMap, foamMap};
}

/** Rich organic sunken murky forest lake textures (deep peat center, olive-mossy rim & subtle ripple bump). */
export function createMurkyLakeWaterTextures(seed: number): WaterTextureBundle {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 138);
    grad.addColorStop(0, '#22301b');
    grad.addColorStop(0.5, '#344525');
    grad.addColorStop(0.84, '#4b4728');
    grad.addColorStop(1, '#3b341f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const rng = createSeededRandom(seed + 101);
    for (let i = 0; i < 52; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const rad = 10 + rng() * 24;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(84, 112, 47, 0.3)'
          : i % 3 === 1
            ? 'rgba(68, 54, 28, 0.34)'
            : 'rgba(116, 130, 66, 0.24)';
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(38, 44, 24, 0.3)' : 'rgba(136, 132, 82, 0.22)';
      ctx.fillRect(rng() * size, rng() * size, 2, 2);
    }
  }
  const colorMap = new THREE.CanvasTexture(c);
  colorMap.wrapS = colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(2, 2);
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = createWaterRippleBumpMap(seed + 211, 4, 4, 1.0);
  return {colorMap, bumpMap};
}

// Pre-allocated scratch colors so atmospheric water tinting uses ZERO per-frame allocations
const DAY_WATER_TINT = new THREE.Color('#cceeff');
const SUNSET_WATER_TINT = new THREE.Color('#ffd3a8');
const NIGHT_WATER_TINT = new THREE.Color('#4a6e9c');
const RAIN_WATER_TINT = new THREE.Color('#84a4bc');
const LAKE_DAY_TINT = new THREE.Color('#86995d');
const LAKE_NIGHT_TINT = new THREE.Color('#3b4a30');

/** Smoothly adjusts a standard PBR water material's tint & gloss to match Day/Sunset/Night/Rain. */
export function syncStandardWaterMood(
  mat: THREE.MeshStandardMaterial | null,
  atm: AtmosphereState,
  isMurkyLake = false,
): void {
  if (!mat) return;
  if (isMurkyLake) {
    mat.color.copy(LAKE_NIGHT_TINT).lerp(LAKE_DAY_TINT, atm.dayFactor);
    mat.roughness = THREE.MathUtils.lerp(0.24, 0.36, atm.rainBlend);
    return;
  }
  const sunsetAmt =
    atm.dayPhase === 'Sunset' || atm.dayPhase === 'Dawn' ? 0.45 : 0;
  mat.color.copy(NIGHT_WATER_TINT).lerp(DAY_WATER_TINT, atm.dayFactor);
  if (sunsetAmt > 0.01) mat.color.lerp(SUNSET_WATER_TINT, sunsetAmt);
  if (atm.rainBlend > 0.01) mat.color.lerp(RAIN_WATER_TINT, atm.rainBlend * 0.45);
  mat.roughness = THREE.MathUtils.lerp(0.11, 0.24, atm.rainBlend);
}
