import {useFrame, useThree} from '@react-three/fiber';
import type {MutableRefObject} from 'react';
import React, {useRef} from 'react';
import * as THREE from 'three';
import {THEME} from '../constants';

/** Full first-time / New Game aerial intro duration (~25s). */
export const OPENING_CUTSCENE_DURATION = 25.0;
/** Quick smooth aerial-to-Tariq glide duration when continuing an existing saved game (~2.8s). */
export const CONTINUE_GLIDE_DURATION = 2.8;

export type IntroMode = 'off' | 'full' | 'continueGlide';

export interface OpeningCutsceneCaption {
  title: string;
  subtitle: string;
  progress: number;
  mode: 'full' | 'continueGlide';
}

interface AerialKeyframe {
  t: number; // Normalized 0..1
  pos: [number, number, number];
  look: [number, number, number];
  title: string;
  subtitle: string;
}

const AERIAL_KEYFRAMES: readonly AerialKeyframe[] = [
  {
    t: 0.0,
    pos: [74, 23, 22],
    look: [96, 6.0, 0],
    title: 'Royal Garden & Giant Ferris Wheel',
    subtitle:
      'Mango groves, lotus ponds & festive lantern-lit horizons await across the river.',
  },
  {
    t: 0.22,
    pos: [34, 21, 66],
    look: [12, -1.0, 92],
    title: 'Sandy Palm Beach & Bandargah Harbor',
    subtitle:
      'Golden coastal sands, swaying palms, ocean dolphins & arriving trade boats.',
  },
  {
    t: 0.44,
    pos: [16, 17, 26],
    look: [31, 1.5, 0],
    title: 'Winding River & Arched Bridge',
    subtitle:
      'Cool flowing water descending from the northern mountain waterfall.',
  },
  {
    t: 0.66,
    pos: [6, 15, 22],
    look: [-10, 1.8, -6],
    title: 'Sunlit Fields & Desi Farmhouse',
    subtitle:
      'Fertile vegetable & wheat fields, fruit orchards, and your village home.',
  },
  {
    t: 0.84,
    pos: [-6, 8.5, 9],
    look: [-10, 1.5, -6],
    title: 'Meet Tariq',
    subtitle: 'Your valley harvest adventure begins now.',
  },
];

// Pre-allocated scratch vectors for zero-allocation useFrame animation
const introPosA = new THREE.Vector3();
const introPosB = new THREE.Vector3();
const introLookA = new THREE.Vector3();
const introLookB = new THREE.Vector3();
const introDesiredPos = new THREE.Vector3();
const introDesiredLook = new THREE.Vector3();
const introSmoothedLook = new THREE.Vector3(-10, 1.5, -6);

/**
 * Dual-mode Opening Camera Controller:
 * - `'full'`: Plays the full ~25s aerial tour over the valley into Tariq (first-time play / New Game / Watch Intro).
 * - `'continueGlide'`: Skips the full tour and smoothly glides down from high above the map directly onto Tariq's exact saved position!
 */
export function OpeningCutsceneController({
  mode,
  paused,
  playerPosRef,
  orbitRef,
  onCaptionUpdate,
  onComplete,
}: {
  mode: IntroMode;
  paused: boolean;
  playerPosRef: MutableRefObject<{x: number; y: number; z: number}>;
  orbitRef: MutableRefObject<{yaw: number; pitch: number; isDragging: boolean}>;
  onCaptionUpdate: (caption: OpeningCutsceneCaption) => void;
  onComplete: () => void;
}) {
  const {camera, size} = useThree();
  const elapsedRef = useRef(0);
  const activeModeRef = useRef<IntroMode>('off');
  const completedRef = useRef(false);
  const captionSyncRef = useRef(0);
  const glideStartPosRef = useRef(new THREE.Vector3(-10, 32, 16));

  useFrame((_, delta) => {
    if (mode === 'off') {
      activeModeRef.current = 'off';
      completedRef.current = false;
      elapsedRef.current = 0;
      return;
    }
    if (paused) return;

    const dt = Math.min(delta, 0.05);
    const p = playerPosRef.current;

    // Exact target gameplay camera behind Tariq so transition into active play is 100% seamless
    const aspect = size.width / Math.max(1, size.height);
    const portraitScale =
      aspect < 1 ? Math.min(1.32, 1 + (1 - Math.max(aspect, 0.45)) * 0.58) : 1;
    const finalDist = 10.5 * portraitScale;
    const finalPitch = THREE.MathUtils.clamp(
      orbitRef.current.pitch - (aspect < 1 ? 0.05 : 0),
      0.18,
      1.02,
    );
    const finalYaw = orbitRef.current.yaw;
    const horizDist = Math.cos(finalPitch) * finalDist;
    const finalCamX = p.x + Math.sin(finalYaw) * horizDist;
    const finalCamY = Math.max(
      1.8,
      p.y + Math.sin(finalPitch) * finalDist + 1.25,
    );
    const finalCamZ = p.z + Math.cos(finalYaw) * horizDist;

    // One-time initialization when entering 'full' or 'continueGlide'
    if (activeModeRef.current !== mode) {
      activeModeRef.current = mode;
      completedRef.current = false;
      elapsedRef.current = 0;
      captionSyncRef.current = 0;

      if (mode === 'full') {
        const k0 = AERIAL_KEYFRAMES[0];
        camera.position.set(k0.pos[0], k0.pos[1], k0.pos[2]);
        introSmoothedLook.set(k0.look[0], k0.look[1], k0.look[2]);
        camera.lookAt(introSmoothedLook);
        onCaptionUpdate({
          title: k0.title,
          subtitle: k0.subtitle,
          progress: 0,
          mode: 'full',
        });
      } else {
        // Start high above Tariq's exact saved coordinates and glide smoothly down
        glideStartPosRef.current.set(
          p.x + Math.sin(finalYaw) * (horizDist + 16),
          p.y + 28,
          p.z + Math.cos(finalYaw) * (horizDist + 16),
        );
        camera.position.copy(glideStartPosRef.current);
        introSmoothedLook.set(p.x, p.y + 1.4, p.z);
        camera.lookAt(introSmoothedLook);
        onCaptionUpdate({
          title: `Welcome Back, ${THEME.heroName}`,
          subtitle: 'Descending to your saved valley estate...',
          progress: 0,
          mode: 'continueGlide',
        });
      }
    }

    elapsedRef.current += dt;

    if (mode === 'continueGlide') {
      const progress = Math.min(1, elapsedRef.current / CONTINUE_GLIDE_DURATION);
      // Cubic ease-out for a silky helicopter-to-shoulder arrival
      const ease = 1 - Math.pow(1 - progress, 3);

      introPosB.set(finalCamX, finalCamY, finalCamZ);
      introDesiredPos.lerpVectors(glideStartPosRef.current, introPosB, ease);
      introDesiredLook.set(p.x, p.y + 1.35, p.z);

      camera.position.copy(introDesiredPos);
      introSmoothedLook.lerp(introDesiredLook, Math.min(1, dt * 8));
      camera.lookAt(introSmoothedLook);

      if (progress >= 1 && !completedRef.current) {
        completedRef.current = true;
        onComplete();
      }
      return;
    }

    // === FULL ~25-SECOND AERIAL DRONE OPENING TOUR ===
    const progress = Math.min(1, elapsedRef.current / OPENING_CUTSCENE_DURATION);
    let activeCaption = AERIAL_KEYFRAMES[AERIAL_KEYFRAMES.length - 1];

    if (progress < 0.84) {
      let segIdx = 0;
      for (let i = 0; i < AERIAL_KEYFRAMES.length - 1; i++) {
        if (progress >= AERIAL_KEYFRAMES[i].t) segIdx = i;
      }
      const kA = AERIAL_KEYFRAMES[segIdx];
      const kB = AERIAL_KEYFRAMES[segIdx + 1];
      activeCaption = kA;

      const segFrac = THREE.MathUtils.clamp(
        (progress - kA.t) / Math.max(0.001, kB.t - kA.t),
        0,
        1,
      );
      const ease = segFrac * segFrac * (3 - 2 * segFrac);

      introPosA.set(kA.pos[0], kA.pos[1], kA.pos[2]);
      introPosB.set(kB.pos[0], kB.pos[1], kB.pos[2]);
      introLookA.set(kA.look[0], kA.look[1], kA.look[2]);
      introLookB.set(kB.look[0], kB.look[1], kB.look[2]);

      introDesiredPos.lerpVectors(introPosA, introPosB, ease);
      introDesiredPos.y += Math.sin(segFrac * Math.PI) * 1.6;
      introDesiredLook.lerpVectors(introLookA, introLookB, ease);
    } else {
      const lastK = AERIAL_KEYFRAMES[AERIAL_KEYFRAMES.length - 1];
      activeCaption = lastK;
      const glideFrac = THREE.MathUtils.clamp((progress - 0.84) / 0.16, 0, 1);
      const ease = glideFrac * glideFrac * (3 - 2 * glideFrac);

      introPosA.set(lastK.pos[0], lastK.pos[1], lastK.pos[2]);
      introPosB.set(finalCamX, finalCamY, finalCamZ);
      introLookA.set(lastK.look[0], lastK.look[1], lastK.look[2]);
      introLookB.set(p.x, p.y + 1.35, p.z);

      introDesiredPos.lerpVectors(introPosA, introPosB, ease);
      introDesiredLook.lerpVectors(introLookA, introLookB, ease);
    }

    camera.position.lerp(introDesiredPos, Math.min(1, dt * 3.4));
    introSmoothedLook.lerp(introDesiredLook, Math.min(1, dt * 4.2));
    camera.lookAt(introSmoothedLook);

    captionSyncRef.current += dt;
    if (captionSyncRef.current >= 0.15) {
      captionSyncRef.current = 0;
      onCaptionUpdate({
        title: activeCaption.title,
        subtitle: activeCaption.subtitle,
        progress,
        mode: 'full',
      });
    }

    if (progress >= 1 && !completedRef.current) {
      completedRef.current = true;
      onComplete();
    }
  });

  return null;
}

/**
 * Sleek Cinematic Intro Overlay:
 * - In `'full'` mode: Displays the stylish "Desi Harvest" title banner at top + bottom landmark caption & Skip Intro.
 * - In `'continueGlide'` mode: Shows a subtle floating "Resuming Tariq's Estate" pill while gliding down.
 */
export function OpeningCutsceneOverlay({
  caption,
  onSkip,
}: {
  caption: OpeningCutsceneCaption;
  onSkip: () => void;
}) {
  if (caption.mode === 'continueGlide') {
    return (
      <div
        data-testid="continue-glide-overlay"
        className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-3 pointer-events-none">
        <button
          type="button"
          onClick={onSkip}
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto px-4 py-1.5 rounded-full bg-stone-950/78 hover:bg-stone-900/90 backdrop-blur-md border border-amber-400/55 text-amber-100 font-extrabold text-xs sm:text-sm shadow-xl">
          {caption.title} · {caption.subtitle}
        </button>
      </div>
    );
  }

  const pct = Math.min(100, Math.max(0, Math.round(caption.progress * 100)));

  return (
    <div
      data-testid="opening-cutscene-overlay"
      className="fixed inset-0 z-40 flex flex-col justify-between items-center pointer-events-none px-3"
      style={{
        paddingTop: 'max(22px, calc(16px + env(safe-area-inset-top, 0px)))',
        paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
      }}>
      {/* Stylish Top "Desi Harvest" Title Crest during First-Time / New Game Aerial Intro */}
      <div className="flex flex-col items-center text-center drop-shadow-[0_4px_16px_rgba(0,0,0,0.75)]">
        <span className="px-3 py-0.5 rounded-full bg-stone-950/60 backdrop-blur-md border border-amber-400/50 text-[10px] sm:text-xs font-extrabold tracking-[0.22em] uppercase text-amber-300">
          {THEME.studioName} Presents
        </span>
        <h1
          className="mt-1 text-3xl sm:text-5xl [@media(max-height:450px)]:text-2xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500"
          style={{fontFamily: THEME.displayFontFamily}}>
          {THEME.gameTitle}
        </h1>
      </div>

      {/* Bottom Landmark Caption & Skip Intro Bar */}
      <div className="pointer-events-auto w-full max-w-xl rounded-2xl bg-stone-950/78 backdrop-blur-md border border-amber-400/55 px-4 py-3 shadow-[0_12px_36px_rgba(0,0,0,0.65)] flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold tracking-widest uppercase text-amber-300">
              {THEME.gameTitle} · Valley Tour
            </div>
            <div className="text-sm sm:text-lg font-extrabold text-white leading-tight truncate">
              {caption.title}
            </div>
            <div className="text-[11px] sm:text-xs text-amber-100/85 line-clamp-1">
              {caption.subtitle}
            </div>
          </div>
          <button
            type="button"
            onClick={onSkip}
            onPointerDown={(e) => e.stopPropagation()}
            data-testid="skip-intro-btn"
            className="shrink-0 px-3.5 py-2 min-h-[38px] rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs shadow">
            Skip Intro
          </button>
        </div>
        <div className="w-full h-1.5 rounded-full bg-stone-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-150"
            style={{width: `${pct}%`}}
          />
        </div>
      </div>
    </div>
  );
}
