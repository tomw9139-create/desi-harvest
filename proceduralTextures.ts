import * as THREE from 'three';
import {createSeededRandom} from '../utils';
import type {FruitTreeKind} from '../types';

export interface TexturedMaterialMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function makeCanvasTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const cache: Record<string, TexturedMaterialMaps> = {};

function getCached(
  key: string,
  builder: () => TexturedMaterialMaps,
): TexturedMaterialMaps {
  if (!cache[key]) {
    cache[key] = builder();
  }
  return cache[key];
}

/** Rich furrowed natural tree bark (color + bump) shared across all valley & orchard trunks. */
export function getBarkMaps(): TexturedMaterialMaps {
  return getCached('bark', () => {
    const map = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#533822';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(101201);
        // Deep vertical bark ridges & warm sunlit wood grooves
        for (let i = 0; i < 95; i++) {
          const x = rng() * s;
          const w = 2 + rng() * 6;
          ctx.fillStyle =
            i % 3 === 0
              ? 'rgba(34, 21, 12, 0.55)'
              : i % 3 === 1
                ? 'rgba(104, 74, 46, 0.42)'
                : 'rgba(62, 42, 24, 0.45)';
          ctx.fillRect(x, 0, w, s);
        }
        // Horizontal bark knots, lichen speckles & subtle base moss
        for (let i = 0; i < 240; i++) {
          const x = rng() * s;
          const y = rng() * s;
          ctx.fillStyle =
            i % 9 === 0
              ? 'rgba(74, 102, 46, 0.28)'
              : i % 2 === 0
                ? 'rgba(26, 15, 8, 0.35)'
                : 'rgba(130, 96, 62, 0.25)';
          ctx.fillRect(x, y, 2 + rng() * 5, 8 + rng() * 24);
        }
      },
      2,
      2,
      true,
    );

    const bumpMap = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(101202);
        for (let i = 0; i < 110; i++) {
          const x = rng() * s;
          const w = 2 + rng() * 5;
          ctx.fillStyle = i % 2 === 0 ? '#2b2b2b' : '#cfcfcf';
          ctx.fillRect(x, 0, w, s);
        }
        for (let i = 0; i < 180; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#404040' : '#b8b8b8';
          ctx.fillRect(rng() * s, rng() * s, 3 + rng() * 4, 10 + rng() * 18);
        }
      },
      2,
      2,
      false,
    );

    return {map, bumpMap};
  });
}

/** Dappled organic leaf-cluster texture (neutral bright white-to-mid shade so vertex/material tinting shines naturally). */
export function getFoliageMaps(): TexturedMaterialMaps {
  return getCached('foliage', () => {
    const map = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#b4b8ad';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(202301);
        // Overlapping organic leaf silhouettes with shadow crevices & sunlit rims
        for (let i = 0; i < 360; i++) {
          const cx = rng() * s;
          const cy = rng() * s;
          const rx = 5 + rng() * 11;
          const ry = 3 + rng() * 6;
          const ang = rng() * Math.PI * 2;
          const roll = rng();
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.fillStyle =
            roll < 0.34
              ? 'rgba(72, 82, 66, 0.52)'
              : roll < 0.72
                ? 'rgba(218, 224, 206, 0.55)'
                : 'rgba(255, 255, 240, 0.45)';
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      },
      2,
      2,
      true,
    );

    const bumpMap = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#707070';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(202302);
        for (let i = 0; i < 320; i++) {
          const cx = rng() * s;
          const cy = rng() * s;
          const rx = 5 + rng() * 10;
          const ry = 3 + rng() * 5;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rng() * Math.PI * 2);
          ctx.fillStyle = i % 2 === 0 ? '#dcdcdc' : '#3a3a3a';
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      },
      2,
      2,
      false,
    );

    return {map, bumpMap};
  });
}

/** High-detail natural meadow grass (512x512 color + bump) with clover variation, warm sunlit blades & soil undertones. */
export function getMeadowGrassMaps(): TexturedMaterialMaps {
  return getCached('meadow-grass', () => {
    const map = makeCanvasTex(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#538639';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(303401);
        // Broad organic sunlit meadow patches, rich clover pockets & subtle soil warmth
        for (let i = 0; i < 120; i++) {
          const cx = rng() * s;
          const cy = rng() * s;
          const rad = 18 + rng() * 52;
          const roll = rng();
          ctx.fillStyle =
            roll < 0.34
              ? 'rgba(54, 102, 34, 0.24)'
              : roll < 0.68
                ? 'rgba(116, 162, 62, 0.22)'
                : roll < 0.88
                  ? 'rgba(92, 128, 48, 0.2)'
                  : 'rgba(128, 106, 64, 0.16)';
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        // Dense fine directional grass blades & organic soil flecks
        for (let i = 0; i < 22000; i++) {
          const x = rng() * s;
          const y = rng() * s;
          const r = rng();
          ctx.fillStyle =
            r < 0.28
              ? '#3a6b24'
              : r < 0.58
                ? '#5c933a'
                : r < 0.82
                  ? '#78ac49'
                  : r < 0.93
                    ? '#93be58'
                    : 'rgba(112, 86, 52, 0.38)';
          ctx.fillRect(x, y, 1 + rng() * 1.6, 2.2 + rng() * 3.8);
        }
      },
      26,
      26,
      true,
    );

    const bumpMap = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#787878';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(303402);
        for (let i = 0; i < 9500; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#4a4a4a';
          ctx.fillRect(rng() * s, rng() * s, 1.5, 3 + rng() * 2.5);
        }
      },
      26,
      26,
      false,
    );

    return {map, bumpMap};
  });
}

/** Rich tilled agricultural soil (color + bump) for crop beds and furrows. */
export function getFarmSoilMaps(): TexturedMaterialMaps {
  return getCached('farm-soil', () => {
    const map = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#b0a292';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(404501);
        // Subtle plowed ridge light/shadow striations
        for (let y = 0; y < s; y += 16) {
          ctx.fillStyle = 'rgba(65, 52, 40, 0.22)';
          ctx.fillRect(0, y, s, 5);
          ctx.fillStyle = 'rgba(218, 204, 186, 0.16)';
          ctx.fillRect(0, y + 6, s, 4);
        }
        // Soil clods, humus flecks & tiny pale mineral grains
        for (let i = 0; i < 4800; i++) {
          const r = rng();
          ctx.fillStyle =
            r < 0.4
              ? 'rgba(55, 42, 30, 0.38)'
              : r < 0.8
                ? 'rgba(155, 134, 112, 0.32)'
                : 'rgba(210, 198, 178, 0.28)';
          const sz = 1.5 + rng() * 3.2;
          ctx.fillRect(rng() * s, rng() * s, sz, sz);
        }
      },
      2,
      2,
      true,
    );

    const bumpMap = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(404502);
        for (let y = 0; y < s; y += 16) {
          ctx.fillStyle = '#484848';
          ctx.fillRect(0, y, s, 6);
          ctx.fillStyle = '#c2c2c2';
          ctx.fillRect(0, y + 6, s, 5);
        }
        for (let i = 0; i < 3600; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#363636' : '#d2d2d2';
          const sz = 1.5 + rng() * 3;
          ctx.fillRect(rng() * s, rng() * s, sz, sz);
        }
      },
      2,
      2,
      false,
    );

    return {map, bumpMap};
  });
}

/** Craggy natural granite & sedimentary rock (color + bump) for cliffs, mountains, boulders & stones. */
export function getRockMaps(): TexturedMaterialMaps {
  return getCached('natural-rock', () => {
    const map = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#a4a09a';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(505601);
        // Stratified mineral rock bands
        for (let i = 0; i < 36; i++) {
          const y = rng() * s;
          const h = 4 + rng() * 14;
          ctx.fillStyle =
            i % 3 === 0
              ? 'rgba(72, 68, 64, 0.28)'
              : i % 3 === 1
                ? 'rgba(182, 175, 165, 0.26)'
                : 'rgba(104, 96, 86, 0.22)';
          ctx.fillRect(0, y, s, h);
        }
        // Angular rock facets & hairline cracks
        for (let i = 0; i < 90; i++) {
          const x = rng() * s;
          const y = rng() * s;
          ctx.fillStyle =
            i % 2 === 0 ? 'rgba(54, 52, 50, 0.3)' : 'rgba(210, 206, 198, 0.24)';
          ctx.beginPath();
          ctx.arc(x, y, 4 + rng() * 14, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let i = 0; i < 3200; i++) {
          ctx.fillStyle =
            i % 2 === 0 ? 'rgba(42, 40, 38, 0.34)' : 'rgba(220, 218, 210, 0.26)';
          ctx.fillRect(rng() * s, rng() * s, 2, 2);
        }
      },
      2,
      2,
      true,
    );

    const bumpMap = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(505602);
        for (let i = 0; i < 60; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#323232' : '#d6d6d6';
          ctx.fillRect(0, rng() * s, s, 3 + rng() * 8);
        }
        for (let i = 0; i < 2400; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#242424' : '#e0e0e0';
          ctx.fillRect(rng() * s, rng() * s, 2 + rng() * 3, 2 + rng() * 3);
        }
      },
      2,
      2,
      false,
    );

    return {map, bumpMap};
  });
}

/** High-detail golden wind-rippled beach sand (512x512 color + bump). */
export function getBeachSandMaps(): TexturedMaterialMaps {
  return getCached('beach-sand', () => {
    const map = makeCanvasTex(
      512,
      (ctx, s) => {
        const grad = ctx.createLinearGradient(0, 0, 0, s);
        grad.addColorStop(0, '#e3c78d');
        grad.addColorStop(0.55, '#d9b571');
        grad.addColorStop(1, '#c39a55');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, s, s);

        // Soft wind-blown sand wave ripples
        for (let r = 0; r < 28; r++) {
          const baseY = (r / 28) * s;
          ctx.strokeStyle =
            r % 2 === 0
              ? 'rgba(255, 246, 224, 0.24)'
              : 'rgba(156, 118, 60, 0.18)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let x = 0; x <= s; x += 16) {
            const wy = baseY + Math.sin((x / s) * Math.PI * 4 + r) * 3.5;
            if (x === 0) ctx.moveTo(x, wy);
            else ctx.lineTo(x, wy);
          }
          ctx.stroke();
        }
        const rng = createSeededRandom(606701);
        for (let i = 0; i < 14000; i++) {
          const roll = rng();
          ctx.fillStyle =
            roll < 0.34
              ? '#c49b56'
              : roll < 0.72
                ? '#f2dea8'
                : roll < 0.94
                  ? '#a87f40'
                  : '#fffbeb';
          ctx.fillRect(rng() * s, rng() * s, 1.8, 1.8);
        }
      },
      22,
      5,
      true,
    );

    const bumpMap = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        for (let r = 0; r < 24; r++) {
          const y = (r / 24) * s;
          ctx.fillStyle = r % 2 === 0 ? '#a8a8a8' : '#5e5e5e';
          ctx.fillRect(0, y, s, 4);
        }
        const rng = createSeededRandom(606702);
        for (let i = 0; i < 4000; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#b8b8b8' : '#555555';
          ctx.fillRect(rng() * s, rng() * s, 2, 2);
        }
      },
      22,
      5,
      false,
    );

    return {map, bumpMap};
  });
}

/** Weathered natural wood plank texture (color + bump) for barns, fences, pier, bridge & tools. */
export function getWoodMaps(): TexturedMaterialMaps {
  return getCached('wood-grain', () => {
    const map = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#c4b4a0';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(707801);
        for (let i = 0; i < 140; i++) {
          const y = rng() * s;
          ctx.fillStyle =
            i % 2 === 0 ? 'rgba(92, 68, 46, 0.24)' : 'rgba(232, 220, 202, 0.2)';
          ctx.fillRect(0, y, s, 1.5 + rng() * 3.5);
        }
        // Subtle plank joints
        for (let p = 1; p < 4; p++) {
          ctx.fillStyle = 'rgba(42, 28, 16, 0.35)';
          ctx.fillRect(0, (p * s) / 4, s, 2);
        }
      },
      2,
      1,
      true,
    );

    const bumpMap = makeCanvasTex(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(707802);
        for (let i = 0; i < 120; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#555555' : '#aeaeae';
          ctx.fillRect(0, rng() * s, s, 2);
        }
      },
      2,
      1,
      false,
    );

    return {map, bumpMap};
  });
}

/** Subtle woven cotton / khaddar fabric texture (neutral white-base so any kurta/waistcoat/pagri tint looks rich). */
export function getFabricMaps(): TexturedMaterialMaps {
  return getCached('woven-fabric', () => {
    const map = makeCanvasTex(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#e8e4dc';
        ctx.fillRect(0, 0, s, s);
        for (let y = 0; y < s; y += 4) {
          ctx.fillStyle = 'rgba(130, 120, 108, 0.14)';
          ctx.fillRect(0, y, s, 1);
        }
        for (let x = 0; x < s; x += 4) {
          ctx.fillStyle = 'rgba(255, 255, 250, 0.14)';
          ctx.fillRect(x, 0, 1, s);
        }
        const rng = createSeededRandom(808901);
        for (let i = 0; i < 800; i++) {
          ctx.fillStyle =
            i % 2 === 0 ? 'rgba(90, 82, 74, 0.12)' : 'rgba(255, 255, 255, 0.12)';
          ctx.fillRect(rng() * s, rng() * s, 2, 2);
        }
      },
      3,
      3,
      true,
    );

    const bumpMap = makeCanvasTex(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        for (let y = 0; y < s; y += 4) {
          ctx.fillStyle = '#626262';
          ctx.fillRect(0, y, s, 1);
        }
        for (let x = 0; x < s; x += 4) {
          ctx.fillStyle = '#a0a0a0';
          ctx.fillRect(x, 0, 1, s);
        }
      },
      3,
      3,
      false,
    );

    return {map, bumpMap};
  });
}

/** Natural animal coat / fur grain texture (neutral base, tinted cleanly by each animal's coat color). */
export function getFurMaps(): TexturedMaterialMaps {
  return getCached('animal-fur', () => {
    const map = makeCanvasTex(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#dcd7cf';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(909101);
        for (let i = 0; i < 1800; i++) {
          ctx.fillStyle =
            i % 3 === 0
              ? 'rgba(85, 76, 66, 0.22)'
              : i % 3 === 1
                ? 'rgba(255, 252, 246, 0.22)'
                : 'rgba(130, 118, 104, 0.16)';
          ctx.fillRect(rng() * s, rng() * s, 1.2, 4 + rng() * 5);
        }
      },
      2,
      2,
      true,
    );

    const bumpMap = makeCanvasTex(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(909102);
        for (let i = 0; i < 1500; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#505050' : '#b4b4b4';
          ctx.fillRect(rng() * s, rng() * s, 1.2, 4 + rng() * 4);
        }
      },
      2,
      2,
      false,
    );

    return {map, bumpMap};
  });
}

/** Curly natural wool fleece texture (color + bump) for farm & meadow sheep. */
export function getWoolMaps(): TexturedMaterialMaps {
  return getCached('sheep-wool', () => {
    const map = makeCanvasTex(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#e9e4d9';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(919201);
        for (let i = 0; i < 240; i++) {
          const cx = rng() * s;
          const cy = rng() * s;
          const r = 3 + rng() * 5;
          ctx.strokeStyle =
            i % 2 === 0 ? 'rgba(135, 126, 112, 0.32)' : 'rgba(255, 255, 252, 0.5)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 1.65);
          ctx.stroke();
        }
      },
      2,
      2,
      true,
    );

    const bumpMap = makeCanvasTex(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#757575';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(919202);
        for (let i = 0; i < 220; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#dcdcdc' : '#404040';
          ctx.beginPath();
          ctx.arc(rng() * s, rng() * s, 3 + rng() * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      2,
      2,
      false,
    );

    return {map, bumpMap};
  });
}

/** Realistic organic fruit skin textures (mottled apple, blush Chaunsa mango, dimpled orange, speckled banana). */
export function getFruitSkinMaps(kind: FruitTreeKind): TexturedMaterialMaps {
  return getCached(`fruit-${kind}`, () => {
    const map = makeCanvasTex(
      128,
      (ctx, s) => {
        const rng = createSeededRandom(
          kind === 'apple'
            ? 111
            : kind === 'mango'
              ? 222
              : kind === 'orange'
                ? 333
                : 444,
        );
        if (kind === 'apple') {
          const g = ctx.createLinearGradient(0, 0, 0, s);
          g.addColorStop(0, '#991b1b');
          g.addColorStop(0.45, '#dc2626');
          g.addColorStop(0.85, '#b91c1c');
          g.addColorStop(1, '#ca8a04');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, s, s);
          // Subtle orchard apple vertical striations & pale lenticel flecks
          for (let i = 0; i < 42; i++) {
            ctx.fillStyle = 'rgba(254, 240, 138, 0.16)';
            ctx.fillRect(rng() * s, 0, 2, s);
          }
          for (let i = 0; i < 160; i++) {
            ctx.fillStyle = 'rgba(254, 243, 199, 0.35)';
            ctx.fillRect(rng() * s, rng() * s, 1.5, 1.5);
          }
        } else if (kind === 'mango') {
          const g = ctx.createLinearGradient(0, 0, s, s);
          g.addColorStop(0, '#dc2626');
          g.addColorStop(0.32, '#f59e0b');
          g.addColorStop(0.75, '#facc15');
          g.addColorStop(1, '#84cc16');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, s, s);
          for (let i = 0; i < 140; i++) {
            ctx.fillStyle = 'rgba(120, 53, 15, 0.18)';
            ctx.fillRect(rng() * s, rng() * s, 1.5, 1.5);
          }
        } else if (kind === 'orange') {
          ctx.fillStyle = '#ea580c';
          ctx.fillRect(0, 0, s, s);
          for (let i = 0; i < 650; i++) {
            ctx.fillStyle =
              i % 2 === 0 ? 'rgba(251, 146, 60, 0.4)' : 'rgba(154, 52, 18, 0.25)';
            ctx.beginPath();
            ctx.arc(rng() * s, rng() * s, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const g = ctx.createLinearGradient(0, 0, s, 0);
          g.addColorStop(0, '#a3e635');
          g.addColorStop(0.2, '#facc15');
          g.addColorStop(0.85, '#eab308');
          g.addColorStop(1, '#713f12');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, s, s);
          for (let i = 0; i < 120; i++) {
            ctx.fillStyle = 'rgba(113, 63, 18, 0.28)';
            ctx.fillRect(rng() * s, rng() * s, 1.5, 1.5);
          }
        }
      },
      1,
      1,
      true,
    );

    const bumpMap = makeCanvasTex(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, s, s);
        const rng = createSeededRandom(kind === 'orange' ? 334 : 555);
        const dots = kind === 'orange' ? 750 : 180;
        for (let i = 0; i < dots; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#505050' : '#b8b8b8';
          ctx.beginPath();
          ctx.arc(rng() * s, rng() * s, kind === 'orange' ? 1.5 : 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      1,
      1,
      false,
    );

    return {map, bumpMap};
  });
}
