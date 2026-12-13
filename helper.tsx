// tslint:disable
/* eslint-disable */
import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from 'react';

/**  --- Overlay component ---
 * A full-screen UI overlay component used to display game states
 * such as Start Menus, Pause Screens, Game Over, and Victory screens.
 * It renders a semi-transparent background with a title, optional description,
 * and a primary action button.
 */

export type OverlayTone = 'neutral' | 'danger' | 'victory';

export interface OverlayProps {
  title: string;
  description?: string;
  actionLabel: string;
  onAction: () => void;
  icon?: React.ReactNode;
  tone?: OverlayTone;
  autoFocus?: boolean;
  children?: React.ReactNode;
}

const TONE_CLASS: Record<OverlayTone, string> = {
  neutral: 'bg-black/70',
  danger: 'bg-red-900/80',
  victory: 'bg-emerald-900/80',
};

const BUTTON_CLASS: Record<OverlayTone, string> = {
  neutral: 'hover:bg-yellow-400',
  danger: 'hover:bg-red-400',
  victory: 'hover:bg-emerald-400',
};

/**
 * @param title - The main, large heading text to display (e.g., "GAME OVER").
 * @param description - Optional subtitle text to display below the title (e.g., "Final Score: 42").
 * @param actionLabel - The text to display inside the primary action button (e.g., "PLAY AGAIN").
 * @param onAction - Callback function executed when the user clicks the primary action button.
 * @param icon - Optional React node (like a Lucide icon) rendered inside the action button next to the label.
 * @param tone - The visual theme of the overlay which dictates background and hover colors. Defaults to 'neutral'. ('neutral' | 'danger' | 'victory')
 */
/** Focuses the referenced element on mount to ensure Enter works. */
export function useAutoFocus<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    // Only focus if enabled is true
    if (enabled && ref.current) {
      ref.current.focus();
    }
  }, [enabled]);
  return ref;
}

function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  const style = window.getComputedStyle(el);
  return (
    style.visibility !== 'hidden' &&
    style.display !== 'none' &&
    !el.closest('[inert]')
  );
}

function getActiveTvScope(): HTMLElement | null {
  const scopes = Array.from(
    document.querySelectorAll<HTMLElement>('[data-tv-scope]'),
  ).filter(isVisible);
  return scopes.length ? scopes[scopes.length - 1] : null;
}

/**
 * Auto-focuses the primary action button inside an overlay on mount and enables
 * D-pad arrow key focus navigation across focusable controls while cooperating
 * with `tv.tsx` (`useTvFocusRover`, `useTvModalStack`, and `TvScrollArea`).
 */
export function useOverlayFocusNavigation(
  containerRef: RefObject<HTMLElement>,
  autoFocus = true,
): void {
  useEffect(() => {
    const container = containerRef.current;
    if (autoFocus && container) {
      const activeScope = getActiveTvScope();
      const isBlockedByExternalScope =
        activeScope != null &&
        !container.contains(activeScope) &&
        !activeScope.contains(container);
      const active = document.activeElement;
      const alreadyFocusedInside =
        active instanceof HTMLElement &&
        active !== document.body &&
        container.contains(active);
      if (!isBlockedByExternalScope && !alreadyFocusedInside) {
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [data-tv-focusable]',
          ),
        );
        const target =
          container.querySelector<HTMLElement>(
            '[data-testid="start-button"]',
          ) ??
          focusables.find(isVisible) ??
          focusables[0];
        target?.focus();
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const currentContainer = containerRef.current;
      if (!currentContainer) return;
      const isDown = e.key === 'ArrowDown' || e.code === 'ArrowDown';
      const isUp = e.key === 'ArrowUp' || e.code === 'ArrowUp';
      const isRight = e.key === 'ArrowRight' || e.code === 'ArrowRight';
      const isLeft = e.key === 'ArrowLeft' || e.code === 'ArrowLeft';
      if (!isDown && !isUp && !isRight && !isLeft) return;

      const activeScope = getActiveTvScope();
      if (
        activeScope != null &&
        !currentContainer.contains(activeScope) &&
        !activeScope.contains(currentContainer)
      ) {
        return;
      }
      const active = document.activeElement;
      if (
        active &&
        active !== document.body &&
        !(active instanceof HTMLCanvasElement) &&
        !currentContainer.contains(active)
      ) {
        return;
      }

      const scopeRoot =
        activeScope != null && currentContainer.contains(activeScope)
          ? activeScope
          : currentContainer;
      const items = Array.from(
        scopeRoot.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [data-tv-focusable]',
        ),
      ).filter(isVisible);
      if (!items.length) return;

      const isRtl =
        typeof window.getComputedStyle === 'function'
          ? window.getComputedStyle(scopeRoot).direction === 'rtl'
          : (document.documentElement?.dir || '').toLowerCase() === 'rtl';
      const isNext = isDown || (isRtl ? isLeft : isRight);
      const index = active instanceof HTMLElement ? items.indexOf(active) : -1;
      const step = isNext ? 1 : -1;
      const next =
        index < 0
          ? items[0]
          : items[(index + step + items.length) % items.length];
      e.preventDefault();
      next.focus();
      next.scrollIntoView({block: 'nearest'});
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [containerRef, autoFocus]);
}

/**
 * Opens the referenced `<dialog>` element as a top-layer modal (`showModal()`)
 * and keeps it open while mounted.
 *
 * Sets `closedby="none"` (Chrome 134+, including Android TV WebView) so the
 * browser's `CloseWatcher` does not consume `Escape` / Android TV Back keys or
 * close the dialog on `START` screens, while keeping `cancel` / `close`
 * fallback listeners for engines without `closedby`.
 */
export function useModalDialog(dialogRef: RefObject<HTMLDialogElement>): void {
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let mounted = true;
    dialog.setAttribute('closedby', 'none');
    const openModal = () => {
      if (!mounted || !dialog.isConnected) return;
      if (typeof dialog.showModal === 'function') {
        const isNativeModal =
          typeof dialog.matches === 'function' && dialog.matches(':modal');
        if (dialog.open && !isNativeModal) {
          dialog.removeAttribute('open');
        }
        if (!dialog.open) {
          try {
            dialog.showModal();
          } catch {
            dialog.setAttribute('open', '');
          }
        }
      } else if (!dialog.open) {
        dialog.setAttribute('open', '');
      }
    };
    const handleCancel = (e: Event) => {
      e.preventDefault();
    };
    const handleClose = () => {
      if (mounted && dialog.isConnected && !dialog.open) {
        openModal();
      }
    };
    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    openModal();
    return () => {
      mounted = false;
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      if (dialog.open) {
        if (typeof dialog.close === 'function') {
          dialog.close();
        } else {
          dialog.removeAttribute('open');
        }
      }
    };
  }, [dialogRef]);
}

/**
 * Full-screen terminal state modal (Start Menu, Pause Screen, Game Over, Victory).
 *
 * Renders a native `<dialog>` opened via `showModal()` in the browser top layer
 * so background canvas and HUD elements are automatically marked `inert`.
 * Because `showModal()` places `<dialog>` in the top layer above all CSS
 * `z-index` stacking contexts, pass any secondary buttons or panels (such as a
 * "Quit to Menu" or "How to Play" button) as `children` inside `<Overlay>`—or
 * use `MenuOverlay`—rather than rendering sibling `z-index` elements outside it.
 */
export function Overlay({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  tone = 'neutral',
  autoFocus = true,
  children,
}: OverlayProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useModalDialog(dialogRef);
  useOverlayFocusNavigation(dialogRef, autoFocus);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-overlay-container=""
      data-playground-modal="true"
      className={`fixed inset-0 z-50 m-0 p-0 max-w-none max-h-none w-full h-full border-0 text-inherit backdrop:bg-transparent ${TONE_CLASS[tone]} overflow-y-auto touch-auto`}>
      <div className="min-h-full flex flex-col items-center p-4">
        <div className="m-auto flex flex-col items-center w-full max-w-md">
          <h1
            id={titleId}
            className="text-3xl md:text-5xl font-black mb-4 text-yellow-400 text-center">
            {title}
          </h1>
          {description && (
            <p className="text-lg md:text-2xl mb-8 text-center">
              {description}
            </p>
          )}
          <button
            autoFocus={autoFocus}
            onClick={onAction}
            data-testid="start-button"
            className={`bg-white text-black px-6 md:px-8 py-2 md:py-3 rounded-full font-bold text-lg md:text-xl transition-colors flex items-center gap-2 ${BUTTON_CLASS[tone]}`}>
            {icon}
            {actionLabel}
          </button>
          {children}
        </div>
      </div>
    </dialog>
  );
}

export interface MenuOverlayProps {
  children: React.ReactNode;
  tone?: OverlayTone;
  zIndex?: number;
  autoFocus?: boolean;
}

/**
 * A highly resilient menu wrapper that statically decouples scrolling from flexbox alignment.
 * It strictly avoids the clipping bug on mobile by preventing flex justify-center from being assigned
 * to the overflow-y-auto boundary. Plugs seamlessly into the AI's generation workflows.
 * The inner children should provide their own box styling (e.g., w-full max-w-md bg-slate-900 rounded).
 *
 * Kept as a `zIndex`-positioned `<div role="dialog" aria-modal="true" data-playground-modal="true">`
 * (backed by the host modal containment runtime) rather than a top-layer `showModal()` `<dialog>`,
 * so custom settings panels, confirmation `div`s, or toasts with a higher `zIndex` can still stack
 * above `MenuOverlay` without being trapped underneath the browser top layer.
 */
export function MenuOverlay({
  children,
  tone = 'neutral',
  zIndex = 40,
  autoFocus = true,
}: MenuOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fallbackTitleId = useId();
  const [titleId, setTitleId] = useState<string | undefined>(undefined);
  useOverlayFocusNavigation(containerRef, autoFocus);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const heading = container.querySelector<HTMLElement>(
      'h1, h2, h3, [role="heading"]',
    );
    if (heading && heading.textContent?.trim()) {
      if (!heading.id) {
        heading.id = fallbackTitleId;
      }
      setTitleId(heading.id);
    } else {
      setTitleId(undefined);
    }
  }, [children, fallbackTitleId]);

  useLayoutEffect(() => {
    const previousActive =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null;
    return () => {
      if (previousActive && previousActive.isConnected) {
        previousActive.focus();
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-label={titleId ? undefined : 'Game menu'}
      data-overlay-container=""
      data-playground-modal="true"
      className={`absolute inset-0 ${TONE_CLASS[tone]} overflow-y-auto touch-auto`}
      style={{zIndex}}>
      <div className="min-h-full flex flex-col items-center p-4">
        <div className="m-auto w-full max-w-md flex flex-col items-center">
          {children}
        </div>
      </div>
    </div>
  );
}

/** Actions that can be triggered by the user. */
export type InputAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'confirm'
  | 'cancel'
  | 'tap';

/** Represents the state of the pointer (mouse or touch). */
export interface PointerState {
  /** The X coordinate of the pointer. */
  x: number;
  /** The Y coordinate of the pointer. */
  y: number;
  /** Whether the pointer is currently pressed down. */
  down: boolean;
}

/** A snapshot of the input state at a specific frame. */
export interface InputSnapshot {
  /** Map of actions to their active state. */
  actions: Record<InputAction, boolean>;
  /** The current state of the pointer. */
  pointer: PointerState;
}

interface LogicalSize {
  width: number;
  height: number;
}

interface AndroidTvWindow extends Window {
  /** Injected by Android TV WebView when the host handles the Back key. */
  canHandleBackKey?: boolean;
}

const ACTION_KEYS: Record<string, InputAction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  a: 'left',
  A: 'left',
  KeyA: 'left',
  d: 'right',
  D: 'right',
  KeyD: 'right',
  w: 'up',
  W: 'up',
  KeyW: 'up',
  s: 'down',
  S: 'down',
  KeyS: 'down',
  Enter: 'confirm',
  ' ': 'confirm',
  Space: 'confirm',
  Escape: 'cancel',
};

/**
 * Initializes all input actions to a default 'false' state.
 */
const createEmptyActions = (): Record<InputAction, boolean> => ({
  left: false,
  right: false,
  up: false,
  down: false,
  confirm: false,
  cancel: false,
  tap: false,
});

/**
 * Calculates the pointer's logical X/Y coordinates on the canvas.
 */
const getPointerPosition = (
  event: PointerEvent,
  canvas: HTMLCanvasElement,
  logicalSize?: LogicalSize,
): {x: number; y: number} => {
  const rect = canvas.getBoundingClientRect();
  const width = logicalSize?.width ?? rect.width;
  const height = logicalSize?.height ?? rect.height;
  const x = (event.clientX - rect.left) * (width / rect.width);
  const y = (event.clientY - rect.top) * (height / rect.height);
  return {x, y};
};

/**
 * Hook to capture and manage user input (keyboard and pointer).
 * @param canvasRef Reference to the game canvas element.
 * @param enabled Whether input capture is enabled.
 * @param logicalSize Optional logical size of the canvas for coordinate scaling.
 * @returns A mutable ref containing the current input snapshot.
 */
export const useInput = (
  canvasRef: RefObject<HTMLCanvasElement>,
  enabled = true,
  logicalSize?: LogicalSize,
): MutableRefObject<InputSnapshot> => {
  const inputRef = useRef<InputSnapshot>({
    actions: createEmptyActions(),
    pointer: {x: 0, y: 0, down: false},
  });

  useEffect(() => {
    if (!enabled) {
      inputRef.current.actions = createEmptyActions();
      inputRef.current.pointer = {x: 0, y: 0, down: false};
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const action = ACTION_KEYS[event.key] ?? ACTION_KEYS[event.code];
      if (!action) return;
      const isArrowOrSpace =
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(
          event.key,
        ) ||
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          event.code,
        );
      const isEscapeWithHandshake =
        (event.key === 'Escape' || event.code === 'Escape') &&
        Boolean((window as AndroidTvWindow).canHandleBackKey);
      if (isEscapeWithHandshake) {
        event.preventDefault();
      } else if (isArrowOrSpace) {
        const active = document.activeElement;
        const isUiControlFocused =
          active instanceof HTMLElement &&
          active.matches(
            'button:not([disabled]), [data-tv-focusable], input, select, textarea',
          );
        const hasVisibleOverlayOrModal = Array.from(
          document.querySelectorAll<HTMLElement>(
            '[data-overlay-container], [data-tv-scope]',
          ),
        ).some(isVisible);
        if (!isUiControlFocused && !hasVisibleOverlayOrModal) {
          event.preventDefault();
        }
      }
      inputRef.current.actions[action] = true;
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const action = ACTION_KEYS[event.key] ?? ACTION_KEYS[event.code];
      if (!action) return;
      inputRef.current.actions[action] = false;
    };

    const canvas = canvasRef.current;
    const handlePointerDown = (event: PointerEvent) => {
      if (!canvas) return;
      try {
        if (
          canvas.isConnected &&
          typeof canvas.setPointerCapture === 'function'
        ) {
          canvas.setPointerCapture(event.pointerId);
        }
      } catch {
        // Ignore InvalidStateError from synthetic or stale pointerIds.
      }
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: true,
      };
      inputRef.current.actions.tap = true;
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!canvas) return;
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: inputRef.current.pointer.down,
      };
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!canvas) return;
      try {
        if (
          typeof canvas.releasePointerCapture === 'function' &&
          canvas.hasPointerCapture(event.pointerId)
        ) {
          canvas.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore InvalidStateError when pointer capture was already lost.
      }
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: false,
      };
      inputRef.current.actions.tap = false;
    };

    const handleBlur = () => {
      inputRef.current.actions = createEmptyActions();
      if (inputRef.current.pointer) {
        inputRef.current.pointer.down = false;
      }
      inputRef.current.actions.tap = false;
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBlur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (canvas) {
      canvas.addEventListener('pointerdown', handlePointerDown);
      canvas.addEventListener('pointermove', handlePointerMove);
      canvas.addEventListener('pointerup', handlePointerUp);
      canvas.addEventListener('pointercancel', handlePointerUp);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);

      if (canvas) {
        canvas.removeEventListener('pointerdown', handlePointerDown);
        canvas.removeEventListener('pointermove', handlePointerMove);
        canvas.removeEventListener('pointerup', handlePointerUp);
        canvas.removeEventListener('pointercancel', handlePointerUp);
      }
    };
  }, [canvasRef, enabled]);

  return inputRef;
};

/**
 * audio.ts — procedural sound effects via the Web Audio API.
 *
 * No asset files, no network: every sound is synthesized on the fly. Import the
 * shared `gameAudio` singleton, insert required SFX methods, and call them:
 *
 *   import { gameAudio } from './utils/helper';
 *
 *   // After inserting playArcadeLaser:
 *   gameAudio.playArcadeLaser();         // on shoot
 *
 * Autoplay: browsers block audio until the first user gesture. This module
 * unlocks itself on the first pointer/key/touch event, and every play call also
 * resumes the context — so it is safe to call any method at any time; calls made
 * before the first interaction simply no-op instead of throwing.
 *
 * Volume & mute are global (master): gameAudio.setVolume(0.4),
 * gameAudio.toggleMute().
 */

interface Beat {
  ctx: AudioContext;
  out: GainNode;
  now: number;
}

class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxMaster: GainNode | null = null;
  private muted = false; // SFX muted
  private volume = 0.6; // master volume, 0..1

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('playground-mute', (e: Event) => {
        const customEvent = e as CustomEvent<{muted?: boolean}>;
        if (typeof customEvent.detail?.muted === 'boolean') {
          this.setMuted(customEvent.detail.muted);
        }
      });
    }
  }

  // --- Context lifecycle -----------------------------------------------------

  /**
   * Lazily create the AudioContext + master gain on first use. Returns null when
   * Web Audio is unavailable (e.g. during SSR), in which case all play calls
   * become no-ops.
   */
  private ensure(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'closed') {
        this.ctx = null;
        this.master = null;
        this.sfxMaster = null;
      } else {
        return this.ctx;
      }
    }
    if (typeof window === 'undefined') return null;

    const Ctor =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext})
        .webkitAudioContext;
    if (!Ctor) {
      return null;
    }

    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      const sfxMaster = ctx.createGain();
      const now = Number.isFinite(ctx.currentTime)
        ? Math.max(0, ctx.currentTime)
        : 0;
      master.gain.setValueAtTime(this.volume, now);
      sfxMaster.gain.setValueAtTime(this.muted ? 0 : 1, now);
      sfxMaster.connect(master);
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      this.sfxMaster = sfxMaster;
      this.attachUnlock();
      return ctx;
    } catch {
      this.ctx = null;
      this.master = null;
      this.sfxMaster = null;
      return null;
    }
  }

  /** Safe wrapper so a Web Audio exception in any browser never throws into the game loop. */
  private safeRun(fn: (b: Beat) => void) {
    try {
      const b = this.begin();
      if (!b) return;
      fn(b);
    } catch {
      // Ignore Web Audio scheduling errors gracefully
    }
  }

  /** Resume the context on the first user gesture (one-shot). */
  private attachUnlock() {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      try {
        void this.ctx?.resume().catch(() => {});
      } catch {
        // Ignore resume errors
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', unlock);
  }

  /** Manually resume the context — call from a click handler if needed. */
  resume() {
    try {
      const ctx = this.ensure();
      if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => {});
    } catch {
      // Ignore audio resume failures
    }
  }

  /** Prepare to play a one-shot. Returns null when muted or unavailable. */
  private begin(): Beat | null {
    try {
      const ctx = this.ensure();
      const out = this.sfxMaster;
      if (!ctx || !out || this.muted || ctx.state === 'closed') return null;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = Number.isFinite(ctx.currentTime)
        ? Math.max(0, ctx.currentTime)
        : 0;
      return {ctx, out, now};
    } catch {
      return null;
    }
  }

  // --- Master controls -------------------------------------------------------

  /** Set master volume (0..1). Affects SFX. */
  setVolume(v: number) {
    if (!Number.isFinite(v)) return;
    this.volume = Math.max(0, Math.min(1, v));
    if (
      this.master &&
      this.ctx &&
      !this.muted &&
      Number.isFinite(this.ctx.currentTime)
    ) {
      this.master.gain.setValueAtTime(
        this.volume,
        Math.max(0, this.ctx.currentTime),
      );
    }
  }

  /** Toggle global SFX mute. Returns the new muted state. */
  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.sfxMaster && this.ctx && Number.isFinite(this.ctx.currentTime)) {
      this.sfxMaster.gain.setValueAtTime(
        muted ? 0 : 1,
        Math.max(0, this.ctx.currentTime),
      );
    }
  }

  getMuteState(): boolean {
    return this.muted;
  }

  // --- Synthesis helpers -----------------------------------------------------

  /** Schedule one enveloped oscillator. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private blip(
    b: Beat,
    at: number,
    o: {
      freq: number;
      freqTo?: number;
      dur: number;
      type?: OscillatorType;
      gain?: number;
      glide?: 'exp' | 'lin';
    },
  ) {
    if (
      !Number.isFinite(at) ||
      !Number.isFinite(o.freq) ||
      !Number.isFinite(o.dur) ||
      o.dur <= 0
    ) {
      return;
    }
    try {
    const {ctx, out} = b;
    const startAt = Math.max(0, at);
    const dur = o.dur;
    const isLinear = (o.glide ?? 'exp') === 'lin';
    const startFreq = isLinear ? o.freq : Math.max(1, o.freq);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = o.type ?? 'square';
    osc.frequency.setValueAtTime(startFreq, startAt);
    if (o.freqTo !== undefined && Number.isFinite(o.freqTo)) {
      if (isLinear) {
        osc.frequency.linearRampToValueAtTime(o.freqTo, startAt + dur);
      } else {
        // Exponential ramps cannot target <= 0.
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(1, o.freqTo),
          startAt + dur,
        );
      }
    }

    const peak =
      o.gain !== undefined && Number.isFinite(o.gain)
        ? Math.max(0.0001, o.gain)
        : 0.15;
    g.gain.setValueAtTime(peak, startAt);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

    osc.connect(g);
    g.connect(out);
    osc.start(startAt);
    osc.stop(startAt + dur + 0.02);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  /** Schedule a filtered white-noise burst (impacts, explosions). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private noiseBurst(
    b: Beat,
    at: number,
    o: {dur: number; gain?: number; from?: number; to?: number},
  ) {
    if (!Number.isFinite(at) || !Number.isFinite(o.dur) || o.dur <= 0) {
      return;
    }
    try {
    const {ctx, out} = b;
    const startAt = Math.max(0, at);
    const dur = o.dur;
    const sampleRate =
      Number.isFinite(ctx.sampleRate) && ctx.sampleRate > 0
        ? ctx.sampleRate
        : 44100;
    const len = Math.max(1, Math.floor(sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const fromFreq =
      o.from !== undefined && Number.isFinite(o.from)
        ? Math.max(1, o.from)
        : 1000;
    const toFreq =
      o.to !== undefined && Number.isFinite(o.to) ? Math.max(1, o.to) : 80;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(fromFreq, startAt);
    filter.frequency.exponentialRampToValueAtTime(toFreq, startAt + dur);

    const peak =
      o.gain !== undefined && Number.isFinite(o.gain)
        ? Math.max(0.0001, o.gain)
        : 0.18;
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, startAt);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(startAt);
    src.stop(startAt + dur);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  /** Small random multiplier so rapid-fire sounds don't feel robotic. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private vary(amount = 0.05): number {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  // --- Sound effects ---------------------------------------------------------

  /** Generic one-shot tone — escape hatch for custom blips. */
  playTone(o: {
    type?: OscillatorType;
    freq: number;
    freqTo?: number;
    dur?: number;
    gain?: number;
  }) {
    const b = this.begin();
    if (!b) return;
    this.blip(b, b.now, {
      type: o.type,
      freq: o.freq,
      freqTo: o.freqTo,
      dur: o.dur ?? 0.15,
      gain: o.gain,
    });
  }

  // INSERT_SFX_HERE

  playCrispClick() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, {type: 'sine', freq: 1200 * v, dur: 0.015, gain: 0.1});
  }

  playConfirmSelect() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, {type: 'sine', freq: 523.25 * v, dur: 0.1, gain: 0.08});
    this.blip(b, b.now + 0.08, {
      type: 'sine',
      freq: 783.99 * v,
      dur: 0.15,
      gain: 0.1,
    });
  }

  playJumpLandingThud() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, {
      type: 'sine',
      freq: 140 * v,
      freqTo: 35 * v,
      dur: 0.16,
      gain: 0.15,
    });
    this.noiseBurst(b, b.now, {dur: 0.12, gain: 0.08, from: 300, to: 60});
  }

  playPotionGulp() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, {
      type: 'sine',
      freq: 320 * v,
      freqTo: 140 * v,
      dur: 0.15,
      gain: 0.1,
    });
    this.blip(b, b.now + 0.12, {
      type: 'sine',
      freq: 280 * v,
      freqTo: 120 * v,
      dur: 0.18,
      gain: 0.08,
    });
  }

  /** Realistic clinking brass/gold farm coins (layered metallic partials instead of harsh square waves). */
  playCoinPickup() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.04);
      const clinks = [
        {t: 0, f1: 2140, f2: 3320, dur: 0.16, g: 0.08},
        {t: 0.065, f1: 2680, f2: 4160, dur: 0.24, g: 0.095},
      ];
      clinks.forEach((c) => {
        [c.f1, c.f2, c.f1 * 1.49].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq * v, now + c.t);
          const g = ctx.createGain();
          const peak = c.g * (idx === 0 ? 1 : idx === 1 ? 0.55 : 0.3);
          g.gain.setValueAtTime(0.0001, now + c.t);
          g.gain.linearRampToValueAtTime(peak, now + c.t + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0001, now + c.t + c.dur);
          osc.connect(g);
          g.connect(out);
          osc.start(now + c.t);
          osc.stop(now + c.t + c.dur + 0.02);
        });
      });
    });
  }

  /** Surface-aware natural footstep SFX (grass, dirt, wood, sand, stone). */
  playFootstep(
    surface: 'grass' | 'dirt' | 'wood' | 'sand' | 'stone' = 'grass',
  ) {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.14);
      if (surface === 'wood') {
        // Warm hollow timber plank thump (bridge, pier, farmhouse)
        this.blip(b, now, {
          type: 'triangle',
          freq: 158 * v,
          freqTo: 76 * v,
          dur: 0.065,
          gain: 0.055,
        });
        this.noiseBurst(b, now, {
          dur: 0.045,
          gain: 0.028,
          from: 780 * v,
          to: 220,
        });
      } else if (surface === 'sand') {
        // Soft granular coastal beach sand swish
        const dur = 0.085;
        const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const env = Math.sin((i / len) * Math.PI);
          data[i] = (Math.random() * 2 - 1) * env;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1850 * v;
        bp.Q.value = 0.9;
        const g = ctx.createGain();
        g.gain.value = 0.036;
        src.connect(bp);
        bp.connect(g);
        g.connect(out);
        src.start(now);
      } else if (surface === 'stone') {
        // Crisp mineral stone step inside mountain mine / ruins
        this.blip(b, now, {
          type: 'triangle',
          freq: 310 * v,
          freqTo: 130 * v,
          dur: 0.04,
          gain: 0.04,
        });
        this.noiseBurst(b, now, {
          dur: 0.04,
          gain: 0.038,
          from: 2400 * v,
          to: 540,
        });
      } else if (surface === 'dirt') {
        // Earthy packed dirt & fine gravel crunch
        this.blip(b, now, {
          type: 'sine',
          freq: 108 * v,
          freqTo: 52 * v,
          dur: 0.055,
          gain: 0.038,
        });
        this.noiseBurst(b, now, {
          dur: 0.068,
          gain: 0.036,
          from: 1320 * v,
          to: 320,
        });
      } else {
        // Soft meadow grass heel-toe brush
        this.blip(b, now, {
          type: 'sine',
          freq: 92 * v,
          freqTo: 48 * v,
          dur: 0.05,
          gain: 0.028,
        });
        this.noiseBurst(b, now, {
          dur: 0.075,
          gain: 0.032,
          from: 1650 * v,
          to: 480,
        });
      }
    });
  }

  /** Realistic Hoe Plowing SFX: earthy thud + turned soil clods + forged steel bite. */
  playHoePlow() {
    this.safeRun((b) => {
      const {now} = b;
      const v = this.vary(0.08);
      // Deep earthy impact thump
      this.blip(b, now, {
        type: 'sine',
        freq: 132 * v,
        freqTo: 44 * v,
        dur: 0.14,
        gain: 0.14,
      });
      // Subtle steel hoe blade ring into gravel/loam
      this.blip(b, now + 0.01, {
        type: 'triangle',
        freq: 890 * v,
        freqTo: 420 * v,
        dur: 0.055,
        gain: 0.045,
      });
      // Turning rich soil rustle & falling dirt clods
      this.noiseBurst(b, now + 0.015, {
        dur: 0.19,
        gain: 0.095,
        from: 1250 * v,
        to: 210,
      });
      this.noiseBurst(b, now + 0.11, {
        dur: 0.14,
        gain: 0.05,
        from: 920 * v,
        to: 180,
      });
    });
  }

  /** Realistic Seed Sowing SFX: soft cloth pouch rustle + delicate scattering grain seeds. */
  playSeedSow() {
    this.safeRun((b) => {
      const {now} = b;
      const v = this.vary(0.08);
      // Soft burlap hand-scoop rustle
      this.noiseBurst(b, now, {
        dur: 0.11,
        gain: 0.048,
        from: 1900 * v,
        to: 780,
      });
      // Delicate scattered seed droplets pattering onto soil
      for (let i = 0; i < 6; i++) {
        const dt = 0.045 + i * 0.032 + Math.random() * 0.012;
        this.blip(b, now + dt, {
          type: 'triangle',
          freq: (1450 + i * 190) * this.vary(0.15),
          freqTo: 720,
          dur: 0.022,
          gain: 0.034,
        });
      }
    });
  }

  /** Realistic Watering Can / Bucket Pour SFX: silky splash & bubbly earth soak. */
  playWaterPour() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.08);
      const dur = 0.42;
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const w = Math.random() * 2 - 1;
        lp = 0.78 * lp + 0.22 * w;
        const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
        data[i] = lp * env * 1.4;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450 * v, now);
      bp.frequency.exponentialRampToValueAtTime(640 * v, now + dur);
      bp.Q.value = 1.1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + dur + 0.02);

      // Gentle resonant water droplet plops
      [0.06, 0.15, 0.25].forEach((offset, idx) => {
        this.blip(b, now + offset, {
          type: 'sine',
          freq: (460 + idx * 120) * v,
          freqTo: (780 + idx * 140) * v,
          dur: 0.065,
          gain: 0.036,
        });
      });
    });
  }

  /** Realistic Sickle Crop Harvest SFX: crisp curved-blade swish + rustling stalks + soft harvest chime. */
  playSickleHarvest() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.07);
      // Sharp curved steel sickle air-swish & dry stalk snip
      const dur = 0.18;
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800 * v, now);
      bp.frequency.exponentialRampToValueAtTime(980 * v, now + dur);
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.12, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + dur + 0.02);

      // Metallic sickle edge shimmer + warm woody basket drop
      this.blip(b, now + 0.015, {
        type: 'sine',
        freq: 3150 * v,
        freqTo: 2450 * v,
        dur: 0.07,
        gain: 0.028,
      });
      this.blip(b, now + 0.11, {
        type: 'sine',
        freq: 660 * v,
        dur: 0.12,
        gain: 0.055,
      });
      this.blip(b, now + 0.17, {
        type: 'sine',
        freq: 880 * v,
        dur: 0.16,
        gain: 0.06,
      });
    });
  }

  playPowerupChime() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.06, {
        type: 'sine',
        freq: freq * v,
        dur: 0.15,
        gain: 0.06,
      });
    });
  }

  playLevelUpStinger() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.07, {
        type: 'sine',
        freq: freq * v,
        dur: 0.25,
        gain: 0.06,
      });
    });
    const tailTime = notes.length * 0.07;
    this.noiseBurst(b, b.now + tailTime, {
      dur: 0.8,
      gain: 0.05,
      from: 3000,
      to: 6000,
    });
    for (let i = 0; i < 5; i++) {
      this.blip(b, b.now + tailTime + i * 0.1, {
        type: 'sine',
        freq: (2000 + i * 500) * this.vary(0.1),
        dur: 0.2,
        gain: 0.03,
      });
    }
  }

  playVictoryFanfare() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [261.63, 329.63, 392.0, 523.25];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.1, {
        type: 'sawtooth',
        freq: freq * v,
        dur: 0.4,
        gain: 0.06,
      });
      this.blip(b, b.now + i * 0.1, {
        type: 'sine',
        freq: freq * v,
        dur: 0.4,
        gain: 0.04,
      });
    });
    const chordTime = notes.length * 0.1;
    notes.forEach((freq) => {
      this.blip(b, b.now + chordTime, {
        type: 'triangle',
        freq: freq * v,
        dur: 0.8,
        gain: 0.06,
      });
    });
  }

  playDefeatMotif() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [311.13, 261.63, 246.94, 196.0];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.15, {
        type: 'sawtooth',
        freq: freq * v,
        dur: 0.3,
        gain: 0.08,
      });
      this.blip(b, b.now + i * 0.15, {
        type: 'sine',
        freq: freq * 0.5 * v,
        dur: 0.35,
        gain: 0.06,
      });
    });
  }

  playErrorBuzz() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, {
      type: 'triangle',
      freq: 175 * v,
      freqTo: 135 * v,
      dur: 0.16,
      gain: 0.09,
    });
    this.blip(b, b.now + 0.02, {
      type: 'sine',
      freq: 142 * v,
      freqTo: 112 * v,
      dur: 0.16,
      gain: 0.07,
    });
  }

  /** Rich natural cow / buffalo moo (parallel F1+F2 nasal vocal-tract formants + soft breath exhale). */
  playCowMoo(deep = false) {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.05);
      const dur = deep ? 1.4 : 1.15;
      const base = (deep ? 84 : 122) * v;

      const glottal = ctx.createOscillator();
      const sub = ctx.createOscillator();
      glottal.type = 'sawtooth';
      sub.type = 'triangle';

      glottal.frequency.setValueAtTime(base * 0.88, now);
      glottal.frequency.linearRampToValueAtTime(base * 1.14, now + dur * 0.32);
      glottal.frequency.linearRampToValueAtTime(base * 1.04, now + dur * 0.62);
      glottal.frequency.exponentialRampToValueAtTime(base * 0.74, now + dur);

      sub.frequency.setValueAtTime(base * 0.88, now);
      sub.frequency.linearRampToValueAtTime(base * 1.14, now + dur * 0.32);
      sub.frequency.exponentialRampToValueAtTime(base * 0.74, now + dur);

      // Natural slow organic vocal pitch drift
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = deep ? 4.2 : 5.4;
      lfoG.gain.value = deep ? 2.5 : 3.5;
      lfo.connect(lfoG);
      lfoG.connect(glottal.frequency);

      // Parallel vocal tract formants F1 (chest/mouth) + F2 (nasal cavity)
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(deep ? 240 : 340, now);
      f1.frequency.linearRampToValueAtTime(deep ? 320 : 460, now + dur * 0.36);
      f1.frequency.exponentialRampToValueAtTime(deep ? 190 : 270, now + dur);
      f1.Q.value = 3.2;

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(deep ? 620 : 860, now);
      f2.frequency.linearRampToValueAtTime(deep ? 760 : 1040, now + dur * 0.36);
      f2.frequency.exponentialRampToValueAtTime(deep ? 480 : 650, now + dur);
      f2.Q.value = 4.2;

      const f2Gain = ctx.createGain();
      f2Gain.gain.value = 0.55;

      const subGain = ctx.createGain();
      subGain.gain.value = 0.35;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(deep ? 0.25 : 0.21, now + 0.16);
      env.gain.setValueAtTime(deep ? 0.21 : 0.17, now + dur * 0.58);
      env.gain.exponentialRampToValueAtTime(0.001, now + dur);

      glottal.connect(f1);
      glottal.connect(f2);
      sub.connect(subGain);
      subGain.connect(f1);
      f1.connect(env);
      f2.connect(f2Gain);
      f2Gain.connect(env);
      env.connect(out);

      glottal.start(now);
      sub.start(now);
      lfo.start(now);
      glottal.stop(now + dur + 0.05);
      sub.stop(now + dur + 0.05);
      lfo.stop(now + dur + 0.05);

      // Soft breathy nostril air release
      this.noiseBurst(b, now + 0.08, {
        dur: dur * 0.65,
        gain: 0.018,
        from: deep ? 420 : 620,
        to: 190,
      });
    });
  }

  /** Realistic nasal vibrato goat bleat with parallel formants & breathy attack. */
  playGoatBleat() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.07);
      const dur = 0.68;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(295 * v, now);
      osc.frequency.linearRampToValueAtTime(345 * v, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(248 * v, now + dur);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 16.5;
      lfoGain.gain.value = 24;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(720, now);
      f1.Q.value = 3.0;

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(1620, now);
      f2.Q.value = 4.2;
      const f2Gain = ctx.createGain();
      f2Gain.gain.value = 0.45;

      const warmLP = ctx.createBiquadFilter();
      warmLP.type = 'lowpass';
      warmLP.frequency.value = 1850;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.055);
      gain.gain.setValueAtTime(0.15, now + dur * 0.55);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(f1);
      osc.connect(f2);
      f1.connect(warmLP);
      f2.connect(f2Gain);
      f2Gain.connect(warmLP);
      warmLP.connect(gain);
      gain.connect(out);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.04);
      lfo.stop(now + dur + 0.04);
      this.noiseBurst(b, now, {dur: 0.14, gain: 0.022, from: 1500, to: 620});
    });
  }

  /** Realistic percussive farm hen clucking ("buk-buk-ba-gawk") with woody formant & feather brush. */
  playHenCluck() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.08);
      const notes = [
        {t: 0, f0: 490, f1: 310, dur: 0.075, g: 0.13},
        {t: 0.115, f0: 535, f1: 335, dur: 0.075, g: 0.135},
        {t: 0.24, f0: 760, f1: 365, dur: 0.185, g: 0.165},
      ];
      notes.forEach((n) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.f0 * v, now + n.t);
        osc.frequency.exponentialRampToValueAtTime(n.f1 * v, now + n.t + n.dur);

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1050, now + n.t);
        bp.frequency.exponentialRampToValueAtTime(680, now + n.t + n.dur);
        bp.Q.value = 2.6;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now + n.t);
        gain.gain.linearRampToValueAtTime(n.g, now + n.t + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.dur);

        osc.connect(bp);
        bp.connect(gain);
        gain.connect(out);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.dur + 0.02);
      });
      this.noiseBurst(b, now + 0.02, {dur: 0.12, gain: 0.018, from: 2100, to: 850});
    });
  }

  /** Realistic varied outdoor valley songbird calls (bulbul / sparrow / koel melodic trills). */
  playBirdChirp() {
    this.safeRun((b) => {
      const {now} = b;
      const v = this.vary(0.1);
      const species = Math.floor(Math.random() * 3);
      if (species === 0) {
        // Bulbul cheerful rising-falling trill
        const notes = [
          {t: 0, f0: 2150, f1: 2920, dur: 0.068, g: 0.032},
          {t: 0.088, f0: 2880, f1: 2360, dur: 0.072, g: 0.028},
          {t: 0.19, f0: 2440, f1: 3260, dur: 0.095, g: 0.035},
        ];
        notes.forEach((n) =>
          this.blip(b, now + n.t, {
            type: 'sine',
            freq: n.f0 * v,
            freqTo: n.f1 * v,
            dur: n.dur,
            gain: n.g,
          }),
        );
      } else if (species === 1) {
        // Warm Desi Koel distant melodic double-flute ("koo-oo")
        this.blip(b, now, {
          type: 'sine',
          freq: 1120 * v,
          freqTo: 1380 * v,
          dur: 0.16,
          gain: 0.032,
        });
        this.blip(b, now + 0.21, {
          type: 'sine',
          freq: 1460 * v,
          freqTo: 1160 * v,
          dur: 0.24,
          gain: 0.036,
        });
      } else {
        // Crisp sparrow pair chirps
        [0, 0.12, 0.29].forEach((offset, i) => {
          this.blip(b, now + offset, {
            type: 'sine',
            freq: (3100 + i * 160) * v,
            freqTo: 2420 * v,
            dur: 0.055,
            gain: 0.028,
          });
        });
      }
    });
  }

  /** Rich expressive natural horse whinny / neigh with nostril snort & resonant harmonics. */
  playHorseNeigh() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.05);
      const dur = 0.96;

      // Soft breathy snort onset
      this.noiseBurst(b, now, {dur: 0.12, gain: 0.032, from: 1350, to: 520});

      const osc = ctx.createOscillator();
      const h2 = ctx.createOscillator();
      osc.type = 'sawtooth';
      h2.type = 'triangle';
      osc.frequency.setValueAtTime(480 * v, now + 0.04);
      osc.frequency.linearRampToValueAtTime(880 * v, now + 0.22);
      osc.frequency.exponentialRampToValueAtTime(280 * v, now + dur);

      h2.frequency.setValueAtTime(960 * v, now + 0.04);
      h2.frequency.linearRampToValueAtTime(1760 * v, now + 0.22);
      h2.frequency.exponentialRampToValueAtTime(560 * v, now + dur);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 13.5;
      lfoGain.gain.value = 38;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(1180, now + 0.04);
      formant.frequency.exponentialRampToValueAtTime(490, now + dur);
      formant.Q.value = 2.3;

      const h2Gain = ctx.createGain();
      h2Gain.gain.value = 0.25;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + 0.04);
      gain.gain.linearRampToValueAtTime(0.21, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(formant);
      h2.connect(h2Gain);
      h2Gain.connect(formant);
      formant.connect(gain);
      gain.connect(out);
      osc.start(now + 0.04);
      h2.start(now + 0.04);
      lfo.start(now + 0.04);
      osc.stop(now + dur + 0.04);
      h2.stop(now + dur + 0.04);
      lfo.stop(now + dur + 0.04);
      this.noiseBurst(b, now + 0.14, {dur: 0.55, gain: 0.028, from: 980, to: 340});
    });
  }

  /** Realistic rhythmic twin-beat horse hoof clip-clop on packed earth. */
  playHoofStep() {
    this.safeRun((b) => {
      const {now} = b;
      const v = this.vary(0.1);
      // Front hoof ("clip") + subtle trailing hind hoof ("clop")
      [
        {t: 0, pitch: 225, gain: 0.048},
        {t: 0.075, pitch: 175, gain: 0.036},
      ].forEach((step) => {
        this.noiseBurst(b, now + step.t, {
          dur: 0.042,
          gain: step.gain,
          from: 920 * v,
          to: 190,
        });
        this.blip(b, now + step.t + 0.006, {
          type: 'triangle',
          freq: step.pitch * v,
          freqTo: step.pitch * 0.48 * v,
          dur: 0.04,
          gain: step.gain,
        });
      });
    });
  }

  /** Soft gentle outdoor valley wind / air breeze (natural pink-filtered swell). */
  playWindBreeze() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const dur = 2.6;
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        const t = i / len;
        const swell = Math.sin(t * Math.PI);
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2) * 1.45)) * swell;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(240, now);
      bp.frequency.linearRampToValueAtTime(410, now + dur * 0.48);
      bp.frequency.linearRampToValueAtTime(210, now + dur);
      bp.Q.value = 0.85;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + dur * 0.45);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(out);
      src.start(now);
      src.stop(now + dur + 0.04);
    });
  }

  /** Soft natural rain shower ambient layer (pink-filtered droplets, warm & non-harsh). */
  playRainPatter() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const dur = 1.15;
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let p = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        p = 0.92 * p + 0.08 * white;
        const t = i / len;
        const env = Math.sin(t * Math.PI);
        const drop = Math.random() < 0.0045 ? (Math.random() - 0.5) * 0.72 : 0;
        data[i] = Math.max(-1, Math.min(1, p * 2.2 + drop)) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 1420;
      lp.Q.value = 0.55;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.072, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      src.start(now);
      src.stop(now + dur + 0.04);
    });
  }

  /** Realistic river stream flow or layered bubbling water splash. */
  playWaterSplash(gentle = false) {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.1);
      const dur = gentle ? 1.15 : 0.34;
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const white = Math.random() * 2 - 1;
        lp = 0.84 * lp + 0.16 * white;
        const env = gentle
          ? Math.sin(t * Math.PI)
          : Math.sin(Math.pow(t, 0.55) * Math.PI);
        data[i] = lp * env * 1.65;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((gentle ? 760 : 1480) * v, now);
      bp.frequency.exponentialRampToValueAtTime((gentle ? 480 : 340) * v, now + dur);
      bp.Q.value = gentle ? 0.7 : 1.0;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gentle ? 0.036 : 0.09, now + (gentle ? 0.25 : 0.025));
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(out);
      src.start(now);
      src.stop(now + dur + 0.03);

      if (!gentle) {
        // Bubbling water plops
        this.blip(b, now + 0.04, {
          type: 'sine',
          freq: 420 * v,
          freqTo: 790 * v,
          dur: 0.07,
          gain: 0.042,
        });
        this.blip(b, now + 0.11, {
          type: 'sine',
          freq: 540 * v,
          freqTo: 920 * v,
          dur: 0.06,
          gain: 0.032,
        });
      }
    });
  }

  /** Authentic warm diesel farm tractor engine chug pulse while driving. */
  playTractorChug(speedRatio = 0.5) {
    this.safeRun((b) => {
      const {now} = b;
      const v = this.vary(0.04);
      const freq = (52 + speedRatio * 34) * v;
      this.blip(b, now, {
        type: 'triangle',
        freq,
        freqTo: freq * 0.82,
        dur: 0.09,
        gain: 0.048,
      });
      this.noiseBurst(b, now + 0.005, {
        dur: 0.065,
        gain: 0.026,
        from: 240 + speedRatio * 140,
        to: 90,
      });
    });
  }

  /**
   * Deep, natural rolling distant thunderclap (stochastic multi-burst atmospheric rumble,
   * zero periodic sine wobble). Played strictly 1-2 times per rare light rain shower.
   */
  playRealisticThunder() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const dur = 4.2;
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);

      const peaks = [
        {center: 0.07, width: 0.045, amp: 1.0},
        {center: 0.21 + Math.random() * 0.06, width: 0.085, amp: 0.78},
        {center: 0.42 + Math.random() * 0.09, width: 0.13, amp: 0.58},
        {center: 0.68 + Math.random() * 0.08, width: 0.17, amp: 0.34},
      ];

      let brown = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        brown = (brown + 0.04 * white) / 1.04;
        const t = i / len;
        let env = 0;
        for (let p = 0; p < peaks.length; p++) {
          const pk = peaks[p];
          const d = (t - pk.center) / pk.width;
          env += pk.amp * Math.exp(-d * d);
        }
        const tailFade = Math.pow(1 - t, 1.35);
        const crackle = t < 0.09 ? white * 0.15 * (1 - t / 0.09) : 0;
        data[i] = Math.max(-1, Math.min(1, (brown * 5.2 + crackle) * env * tailFade));
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(320, now);
      lowpass.frequency.exponentialRampToValueAtTime(110, now + 0.75);
      lowpass.frequency.exponentialRampToValueAtTime(48, now + dur);
      lowpass.Q.value = 0.65;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.35, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(lowpass);
      lowpass.connect(gain);
      gain.connect(out);
      src.start(now);
      src.stop(now + dur + 0.06);

      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(46, now + 0.04);
      sub.frequency.exponentialRampToValueAtTime(24, now + 1.4);
      subGain.gain.setValueAtTime(0.001, now + 0.04);
      subGain.gain.linearRampToValueAtTime(0.17, now + 0.22);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
      sub.connect(subGain);
      subGain.connect(out);
      sub.start(now + 0.04);
      sub.stop(now + 1.6);
    });
  }

  /** Realistic multi-formant village rooster crow ("Kuk-roo-koooo!") at morning dawn. */
  playRoosterCrow() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.035);

      const syllables = [
        {t: 0.0, f0: 580, f1: 840, dur: 0.14, g: 0.13},
        {t: 0.16, f0: 710, f1: 940, dur: 0.13, g: 0.135},
        {t: 0.31, f0: 860, f1: 1120, dur: 0.16, g: 0.15},
        {t: 0.49, f0: 1080, f1: 560, dur: 0.82, g: 0.165, vibrato: true},
      ];

      syllables.forEach((s) => {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc1.frequency.setValueAtTime(s.f0 * v, now + s.t);
        osc1.frequency.linearRampToValueAtTime(s.f1 * v, now + s.t + s.dur);
        osc2.frequency.setValueAtTime(s.f0 * 2.0 * v, now + s.t);
        osc2.frequency.linearRampToValueAtTime(s.f1 * 2.0 * v, now + s.t + s.dur);

        if (s.vibrato) {
          const lfo = ctx.createOscillator();
          const lfoG = ctx.createGain();
          lfo.frequency.value = 18;
          lfoG.gain.value = 22;
          lfo.connect(lfoG);
          lfoG.connect(osc1.frequency);
          lfo.start(now + s.t);
          lfo.stop(now + s.t + s.dur + 0.04);
        }

        const h2Gain = ctx.createGain();
        h2Gain.gain.value = 0.28;

        const formant = ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(1450, now + s.t);
        formant.frequency.linearRampToValueAtTime(1020, now + s.t + s.dur);
        formant.Q.value = 2.1;

        const warmLp = ctx.createBiquadFilter();
        warmLp.type = 'lowpass';
        warmLp.frequency.value = 2400;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now + s.t);
        gain.gain.linearRampToValueAtTime(s.g, now + s.t + 0.03);
        gain.gain.setValueAtTime(s.g * 0.85, now + s.t + s.dur * 0.55);
        gain.gain.exponentialRampToValueAtTime(0.001, now + s.t + s.dur);

        osc1.connect(formant);
        osc2.connect(h2Gain);
        h2Gain.connect(formant);
        formant.connect(warmLp);
        warmLp.connect(gain);
        gain.connect(out);

        osc1.start(now + s.t);
        osc2.start(now + s.t);
        osc1.stop(now + s.t + s.dur + 0.04);
        osc2.stop(now + s.t + s.dur + 0.04);
      });
      this.noiseBurst(b, now + 0.48, {dur: 0.45, gain: 0.022, from: 2200, to: 850});
    });
  }

  /** Warm resonant dual-formant sheep baa ("baaaa") with gentle tremolo. */
  playSheepBaa() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.06);
      const dur = 0.78;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(215 * v, now);
      osc.frequency.linearRampToValueAtTime(244 * v, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(182 * v, now + dur);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 11.2;
      lfoGain.gain.value = 16;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.value = 540;
      f1.Q.value = 2.6;

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.value = 1220;
      f2.Q.value = 3.6;
      const f2G = ctx.createGain();
      f2G.gain.value = 0.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.075);
      gain.gain.setValueAtTime(0.14, now + dur * 0.55);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(f1);
      osc.connect(f2);
      f1.connect(gain);
      f2.connect(f2G);
      f2G.connect(gain);
      gain.connect(out);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.04);
      lfo.stop(now + dur + 0.04);
    });
  }

  /** Realistic chesty friendly farm dog double bark ("woof-woof") with breathy ruff. */
  playDogBark() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.07);
      [
        {offset: 0, pitch: 330, dur: 0.145, g: 0.2},
        {offset: 0.21, pitch: 355, dur: 0.135, g: 0.18},
      ].forEach((bk) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bk.pitch * v, now + bk.offset);
        osc.frequency.exponentialRampToValueAtTime(142 * v, now + bk.offset + bk.dur);

        const throat = ctx.createBiquadFilter();
        throat.type = 'bandpass';
        throat.frequency.setValueAtTime(640, now + bk.offset);
        throat.frequency.exponentialRampToValueAtTime(360, now + bk.offset + bk.dur);
        throat.Q.value = 1.9;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now + bk.offset);
        gain.gain.linearRampToValueAtTime(bk.g, now + bk.offset + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.001, now + bk.offset + bk.dur);

        osc.connect(throat);
        throat.connect(gain);
        gain.connect(out);
        osc.start(now + bk.offset);
        osc.stop(now + bk.offset + bk.dur + 0.03);

        // Chest punch & breathy ruff
        this.noiseBurst(b, now + bk.offset, {
          dur: 0.09,
          gain: 0.042,
          from: 980 * v,
          to: 280,
        });
      });
    });
  }

  /** Crisp fishing line cast + water splash + reel-in chime. */
  playFishingCatch() {
    this.safeRun((b) => {
      this.playWaterSplash(false);
      this.blip(b, b.now + 0.16, {
        type: 'sine',
        freq: 620,
        freqTo: 930,
        dur: 0.14,
        gain: 0.075,
      });
      this.blip(b, b.now + 0.28, {
        type: 'sine',
        freq: 930,
        freqTo: 1240,
        dur: 0.18,
        gain: 0.08,
      });
    });
  }

  /** Realistic slow rolling coastal ocean surf swelling in and receding gently across wet sand. */
  playOceanWaves() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const dur = 2.4;
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.992 * b0 + white * 0.045;
        b1 = 0.94 * b1 + white * 0.06;
        const t = i / len;
        // Asymmetric swell: gentle build, foamy crest at 42%, soft receding beach hiss
        const swell =
          t < 0.42
            ? Math.pow(t / 0.42, 1.4)
            : Math.pow(1 - (t - 0.42) / 0.58, 1.25);
        data[i] = Math.max(-1, Math.min(1, (b0 * 1.8 + b1 * 1.2) * swell));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(320, now);
      lp.frequency.linearRampToValueAtTime(940, now + dur * 0.42);
      lp.frequency.exponentialRampToValueAtTime(240, now + dur);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.068, now + dur * 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      src.start(now);
      src.stop(now + dur + 0.04);
    });
  }

  /** Rich full-spectrum rushing mountain waterfall cascade roar with misty high-end. */
  playWaterfallRoar() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const dur = 1.35;
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let p = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        p = 0.95 * p + 0.05 * w;
        const env = Math.sin((i / len) * Math.PI);
        data[i] = Math.max(-1, Math.min(1, (p * 3.1 + w * 0.25) * env));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1480;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      src.start(now);
      src.stop(now + dur + 0.04);
    });
  }

  /** Deep natural forest lion growl / roar when approaching the lion behind camp. */
  playLionRoar() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const dur = 1.55;
      const v = this.vary(0.06);

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(118 * v, now);
      osc.frequency.linearRampToValueAtTime(90 * v, now + 0.38);
      osc.frequency.exponentialRampToValueAtTime(50 * v, now + dur);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 25;
      lfoGain.gain.value = 18;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(440, now);
      lp.frequency.exponentialRampToValueAtTime(155, now + dur);
      lp.Q.value = 2.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.25, now + 0.15);
      gain.gain.setValueAtTime(0.21, now + 0.68);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.04);
      lfo.stop(now + dur + 0.04);

      this.noiseBurst(b, now + 0.05, {dur: 1.15, gain: 0.052, from: 560, to: 160});
    });
  }

  /** Soft natural sibilant snake hiss when approaching a forest snake. */
  playSnakeHiss() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const dur = 0.65;
      const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.sin(t * Math.PI) * (0.85 + 0.15 * Math.sin(t * 28));
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(4200, now);
      hp.frequency.linearRampToValueAtTime(3100, now + dur);
      hp.Q.value = 1.8;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(out);
      src.start(now);
      src.stop(now + dur + 0.04);
    });
  }

  /** Crisp startled field rat squeak when Tariq chases/scares a crop rat away. */
  playRatSqueak() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.1);
    this.blip(b, b.now, {
      type: 'sine',
      freq: 2400 * v,
      freqTo: 3500 * v,
      dur: 0.065,
      gain: 0.075,
    });
    this.blip(b, b.now + 0.075, {
      type: 'sine',
      freq: 3100 * v,
      freqTo: 1850 * v,
      dur: 0.085,
      gain: 0.068,
    });
  }

  /** Metallic pickaxe strike & tumbling rock gravel when mining Mountain Ore. */
  playMinePickaxe() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.08);
    this.blip(b, b.now, {
      type: 'triangle',
      freq: 1480 * v,
      freqTo: 720 * v,
      dur: 0.14,
      gain: 0.12,
    });
    this.blip(b, b.now + 0.012, {
      type: 'sine',
      freq: 2340 * v,
      freqTo: 1620 * v,
      dur: 0.18,
      gain: 0.085,
    });
    this.noiseBurst(b, b.now + 0.03, {
      dur: 0.22,
      gain: 0.075,
      from: 1350,
      to: 240,
    });
  }

  /** Realistic sweeping vowel-formant feline meow ("m-ee-aa-ow") for the Farm Guard Cats. */
  playCatMeow() {
    this.safeRun((b) => {
      const {ctx, out, now} = b;
      const v = this.vary(0.06);
      const dur = 0.48;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(480 * v, now);
      osc.frequency.exponentialRampToValueAtTime(780 * v, now + 0.15);
      osc.frequency.exponentialRampToValueAtTime(410 * v, now + dur);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(860, now);
      f1.frequency.linearRampToValueAtTime(1450, now + 0.16);
      f1.frequency.exponentialRampToValueAtTime(760, now + dur);
      f1.Q.value = 3.2;

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(2100, now);
      f2.frequency.linearRampToValueAtTime(2650, now + 0.16);
      f2.frequency.exponentialRampToValueAtTime(1600, now + dur);
      f2.Q.value = 4.2;
      const f2G = ctx.createGain();
      f2G.gain.value = 0.38;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.055);
      gain.gain.setValueAtTime(0.12, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(f1);
      osc.connect(f2);
      f1.connect(gain);
      f2.connect(f2G);
      f2G.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    });
  }
}

/** Shared singleton — import and use anywhere. */
export const gameAudio = new GameAudio();

// ============================================================================
// GENERAL UTILITIES & MATH HELPERS
// ============================================================================

export const clamp = (value: number, min: number, max: number): number => {
  return Math.max(min, Math.min(max, value));
};

export const shuffle = <T,>(items: T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export const formatTime = (seconds: number): string => {
  const clamped = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(clamped / 60);
  const remaining = clamped % 60;
  return `${minutes}:${remaining.toString().padStart(2, '0')}`;
};

export const prepareCanvas = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void => {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const displayWidth = Math.floor(width * scale);
  const displayHeight = Math.floor(height * scale);

  if (
    ctx.canvas.width !== displayWidth ||
    ctx.canvas.height !== displayHeight
  ) {
    ctx.canvas.width = displayWidth;
    ctx.canvas.height = displayHeight;
  }

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
};

export const createFixedStepper = (stepMs: number, maxSubSteps = 5) => {
  let lastTime = 0;
  let accumulator = 0;

  return (time: number, onStep: (deltaSeconds: number) => void): void => {
    if (lastTime === 0) {
      lastTime = time;
      return;
    }

    const frameMs = Math.min(time - lastTime, stepMs * maxSubSteps);
    lastTime = time;
    accumulator += frameMs;

    let steps = 0;
    while (accumulator >= stepMs && steps < maxSubSteps) {
      onStep(stepMs / 1000);
      accumulator -= stepMs;
      steps += 1;
    }
  };
};

/**
 * A 2D coordinate representing a position in the game world.
 */
export interface Position {
  x: number;
  y: number;
}

/**
 * An entity within the game.
 */
export interface Entity extends Position {
  id: string;
  type: string;
  width: number;
  height: number;
  vx: number;
  vy: number;
  [key: string]: any; // Allow flexible properties
}

/**
 * The current phase of the game.
 */
export type GamePhase =
  | 'START'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER'
  | 'VICTORY'
  | 'LEVEL_COMPLETE';

/**
 * The overall state of the game.
 */
export interface GameState {
  status: GamePhase;
  score: number;
  level: number;
  timer?: number;
  moves?: number;
  lives?: number;
  [key: string]: any; // Allow flexible properties
}

/**
 * The music track to be used in the game.
 */
export interface MusicTrack {
  name: string;
  url: string;
  description: string;
}

declare global {
  interface Window {
    PlaygroundSDK: any;
  }
}

/**
 * Configuration for a sprite sheet.
 */
export interface SpriteConfig {
  url: string;
  frameWidth?: number;
  frameHeight?: number;
  frameCount?: number;
}

/**
 * Preloads all assets defined in the manifest.
 * Returns a dictionary of loaded images (keyed by manifest ID) and a loading state.
 *
 * WARNING: Generated sprites already have transparent backgrounds removed server-side.
 * Do not run client-side `ctx.getImageData()` loops to strip backgrounds. If you ever
 * call `ctx.getImageData()`, wrap it in `try / catch` and fall back to raw `ctx.drawImage()`
 * in case an external asset fell back to `no-cors` loading.
 */
export function useAssets(manifest: Record<string, string>) {
  const [assets, setAssets] = useState<Record<string, HTMLImageElement | null>>(
    {},
  );
  const [isReady, setIsReady] = useState(false);

  // Stringify the manifest to prevent infinite re-renders if an inline object is passed
  const manifestStr = JSON.stringify(manifest);

  useEffect(() => {
    const currentManifest = JSON.parse(manifestStr) as Record<string, string>;
    const urls = Object.entries(currentManifest);
    if (urls.length === 0) {
      setIsReady(true);
      return;
    }

    let loadedCount = 0;
    const loadedAssets: Record<string, HTMLImageElement | null> = {};

    urls.forEach(([id, url]) => {
      const img = new Image();
      let retriedWithoutCors = false;
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        loadedAssets[id] = img; // Keyed by manifest ID for easy lookup
        loadedCount++;
        if (loadedCount === urls.length) {
          setAssets(loadedAssets);
          setIsReady(true);
        }
      };
      img.onerror = () => {
        if (!retriedWithoutCors) {
          retriedWithoutCors = true;
          img.removeAttribute('crossorigin');
          img.src = url;
          return;
        }
        console.warn(`[AssetPreloader] Failed to load asset: ${id} at ${url}`);
        loadedAssets[id] = null;
        loadedCount++;
        if (loadedCount === urls.length) {
          setAssets(loadedAssets);
          setIsReady(true);
        }
      };
      img.src = url;
    });
  }, [manifestStr]);

  return {assets, isReady};
}

/**
 * Safely draws an entire image asset on the canvas. If the asset failed to load,
 * falls back to rendering a primitive geometric shape to prevent crashing.
 *
 * Note: Draws from top-left (consistent with standard Canvas drawImage).
 *
 * WARNING: This draws the WHOLE source image (5-arg drawImage) and does not support
 * frame extraction. For animated spritesheets, use the `html-sprite-renderer` skill
 * (`SpriteRenderer` class) instead.
 */
export function drawAsset(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  fallbackDraw: (ctx: CanvasRenderingContext2D) => void,
) {
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, x, y, w, h);
  } else {
    fallbackDraw(ctx);
  }
}

/**
 * Robust background drawing function.
 * If a background image is provided, it draws it covering the full canvas width and height.
 * If camera coordinates are provided, it can optionally do parallax scrolling.
 * If the image fails to load, it falls back to a solid color.
 */
export function drawBackground(
  ctx: CanvasRenderingContext2D,
  bgImg: HTMLImageElement | null | undefined,
  canvasWidth: number,
  canvasHeight: number,
  fallbackColor = '#222222',
  camX = 0,
  camY = 0,
) {
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    // Parallax logic: scroll the background slightly slower than the camera
    const parallaxFactor = 0.5;
    const bgX = (camX * parallaxFactor) % canvasWidth;
    const bgY = (camY * parallaxFactor) % canvasHeight;

    // Draw a 2x2 grid of the background image to ensure the whole screen is covered during scrolling
    ctx.drawImage(bgImg, -bgX, -bgY, canvasWidth, canvasHeight);
    ctx.drawImage(bgImg, -bgX + canvasWidth, -bgY, canvasWidth, canvasHeight);
    ctx.drawImage(bgImg, -bgX, -bgY + canvasHeight, canvasWidth, canvasHeight);
    ctx.drawImage(
      bgImg,
      -bgX + canvasWidth,
      -bgY + canvasHeight,
      canvasWidth,
      canvasHeight,
    );
  } else {
    // Fallback to solid color
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }
}

const MOBILE_MAX_WIDTH_PX = 768;
const MOBILE_LANDSCAPE_MAX_WIDTH_PX = 960;
const MOBILE_LANDSCAPE_MAX_HEIGHT_PX = 540;

function computeIsMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const ua =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );
  const isIpadOs =
    /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const hasTouch =
    (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window;
  const touchPhoneLandscape =
    hasTouch &&
    window.innerWidth <= MOBILE_LANDSCAPE_MAX_WIDTH_PX &&
    window.innerHeight <= MOBILE_LANDSCAPE_MAX_HEIGHT_PX;
  const small = window.innerWidth < MOBILE_MAX_WIDTH_PX;
  return ua || isIpadOs || coarsePointer || touchPhoneLandscape || small;
}

/**
 * Detects mobile/touch devices, including landscape phone viewports in
 * Chrome DevTools touch emulation without activating on full-size touch
 * laptops. Reacts to viewport resize, orientation changes, and DevTools
 * touch-emulation media query changes.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(computeIsMobile);

  useEffect(() => {
    const update = () => {
      setIsMobile(computeIsMobile());
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    mql?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      mql?.removeEventListener?.('change', update);
    };
  }, []);

  return isMobile;
}
