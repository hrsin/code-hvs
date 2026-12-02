/**
 * Look input for the camera rig: mouse position, touch drag + idle drift, optional gyroscope.
 * Produces a target `Look`; the rig damps toward it. Under reduced motion no listener is added
 * and the target stays centred (a static camera).
 */
import { hasFinePointer } from '@core/utils/media';
import { dragLook, gyroToLook, idleDrift, pointerToLook, type Look } from './cameraMath';

/** Seconds without touch input before the idle drift takes over. */
const TOUCH_IDLE = 3;

export interface LookInput {
  /** Target look for this frame (`elapsed` in seconds, from the engine clock). */
  target(elapsed: number): Look;
  dispose(): void;
}

export interface LookInputOptions {
  reducedMotion: boolean;
  /** `gyro` feature flag. Gyro also needs a touch device, a user gesture and permission. */
  gyro: boolean;
  win?: Window;
}

type OrientationCtor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

export function createLookInput(opts: LookInputOptions): LookInput {
  const centre: Look = { x: 0, y: 0 };
  if (opts.reducedMotion) return { target: () => centre, dispose: () => {} };

  const win = opts.win ?? window;
  const touchDevice = !hasFinePointer();
  const cleanups: Array<() => void> = [];
  const listen = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => {
    win.addEventListener(type, fn, { passive: true });
    cleanups.push(() => win.removeEventListener(type, fn));
  };

  let look: Look = { ...centre };
  let lastTouch = -Infinity; // engine-clock seconds; set lazily from the next target() call
  let touchedSinceFrame = false;
  let drag: { x: number; y: number } | null = null;
  let gyro: { beta0: number; gamma0: number; look: Look } | null = null;

  listen('pointermove', (e) => {
    if (e.pointerType === 'touch') {
      if (!drag) return;
      look = dragLook(
        look,
        e.clientX - drag.x,
        e.clientY - drag.y,
        win.innerWidth,
        win.innerHeight,
      );
      drag = { x: e.clientX, y: e.clientY };
      touchedSinceFrame = true;
    } else {
      look = pointerToLook(e.clientX, e.clientY, win.innerWidth, win.innerHeight);
    }
  });
  listen('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    drag = { x: e.clientX, y: e.clientY };
    touchedSinceFrame = true;
  });
  const endDrag = () => {
    drag = null;
  };
  listen('pointerup', endDrag);
  listen('pointercancel', endDrag);
  // Mouse left the window: ease back to centre.
  listen('pointerout', (e) => {
    if (e.pointerType !== 'touch' && !e.relatedTarget) look = { ...centre };
  });

  const Orientation = (win as Window & { DeviceOrientationEvent?: OrientationCtor })
    .DeviceOrientationEvent;
  if (opts.gyro && touchDevice && Orientation) {
    // Permission prompts (iOS) must come from a user gesture: ask on the first tap.
    const ask = () => {
      win.removeEventListener('pointerup', ask);
      const request = Orientation.requestPermission?.() ?? Promise.resolve('granted' as const);
      void request
        .then((state) => {
          if (state !== 'granted') return;
          listen('deviceorientation', (e) => {
            if (e.beta == null || e.gamma == null) return;
            gyro ??= { beta0: e.beta, gamma0: e.gamma, look: { ...centre } };
            gyro.look = gyroToLook(e.beta, e.gamma, gyro.beta0, gyro.gamma0);
          });
        })
        .catch(() => {});
    };
    win.addEventListener('pointerup', ask);
    cleanups.push(() => win.removeEventListener('pointerup', ask));
  }

  return {
    target(elapsed) {
      if (touchedSinceFrame) {
        lastTouch = elapsed;
        touchedSinceFrame = false;
      }
      if (gyro) return gyro.look;
      if (touchDevice && !drag && elapsed - lastTouch > TOUCH_IDLE) return idleDrift(elapsed);
      return look;
    },
    dispose() {
      for (const fn of cleanups.splice(0)) fn();
    },
  };
}
