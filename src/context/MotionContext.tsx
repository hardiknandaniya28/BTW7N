import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { clamp } from '../utils/math';
import {
  isValidOrientationSample,
  normalizeTiltDegrees,
  remapTiltToViewport,
  shortestAngleDelta,
} from '../utils/motion';

export type MotionStatus =
  | 'needs-permission'
  | 'active'
  | 'denied'
  | 'disabled'
  | 'unsupported'
  | 'reduced-motion';

export interface MotionFrameState {
  /** Smoothed combined normalized horizontal shift in [-1..1]. */
  x: number;
  /** Smoothed combined normalized vertical shift in [-1..1]. */
  y: number;
  /** Smoothed gyroscope-only horizontal shift in [-1..1]. */
  gyroX: number;
  /** Smoothed gyroscope-only vertical shift in [-1..1]. */
  gyroY: number;
  /** Smoothed desktop pointer-only horizontal shift in [-1..1]. */
  pointerX: number;
  /** Smoothed desktop pointer-only vertical shift in [-1..1]. */
  pointerY: number;
  /** Active input source driving current motion. */
  source: 'gyro' | 'pointer' | 'none';
}

export interface MotionContextValue {
  motionRef: RefObject<MotionFrameState>;
  supported: boolean;
  requiresPermission: boolean;
  status: MotionStatus;
  hasGyroSignal: boolean;
  isTouchCapable: boolean;
  sensitivity: number;
  setSensitivity: (value: number) => void;
  requestPermissionAndEnable: () => Promise<boolean>;
  disableMotion: () => void;
  recalibrate: () => void;
}

interface DeviceOrientationEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

const DISABLED_STORAGE_KEY = 'btw7n_motion_disabled';
const DENIED_SESSION_KEY = 'btw7n_motion_denied';

function safeStorageGet(storage: 'local' | 'session', key: string): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return storage === 'local'
      ? window.localStorage.getItem(key)
      : window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(storage: 'local' | 'session', key: string, value: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    const store = storage === 'local' ? window.localStorage : window.sessionStorage;
    if (value === null) {
      store.removeItem(key);
    } else {
      store.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

function detectGyroSupport(): { supported: boolean; requiresPermission: boolean } {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
    return { supported: false, requiresPermission: false };
  }
  const ctor = window.DeviceOrientationEvent as unknown as
    | DeviceOrientationEventWithPermission
    | undefined;
  const requiresPermission = typeof ctor?.requestPermission === 'function';
  return { supported: true, requiresPermission };
}

function detectTouchCapability(isMobile: boolean): boolean {
  if (isMobile) return true;
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  );
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  if (typeof window.screen?.orientation?.angle === 'number') {
    return window.screen.orientation.angle;
  }
  const legacyOrientation = (window as Window & { orientation?: number }).orientation;
  return typeof legacyOrientation === 'number' ? legacyOrientation : 0;
}

function resolveInitialStatus(
  prefersReducedMotion: boolean,
  supported: boolean,
): MotionStatus {
  if (prefersReducedMotion) return 'reduced-motion';
  if (!supported) return 'unsupported';
  if (safeStorageGet('session', DENIED_SESSION_KEY) === '1') return 'denied';
  return 'active';
}

const MotionContext = createContext<MotionContextValue | null>(null);

interface MotionProviderProps {
  isMobile: boolean;
  prefersReducedMotion: boolean;
  defaultSensitivity?: number;
  children: ReactNode;
}

export function MotionProvider({
  isMobile,
  prefersReducedMotion,
  defaultSensitivity = 0.72,
  children,
}: MotionProviderProps) {
  const [{ supported, requiresPermission }] = useState(detectGyroSupport);
  const [sensitivity, setSensitivityState] = useState(() =>
    clamp(defaultSensitivity, 0.1, 2),
  );
  const [status, setStatus] = useState<MotionStatus>(() =>
    resolveInitialStatus(prefersReducedMotion, supported),
  );
  const [hasGyroSignal, setHasGyroSignal] = useState(false);

  const isTouchCapable = detectTouchCapability(isMobile);

  // Mutable high-frequency animation state (no React re-renders per sensor frame)
  const motionRef = useRef<MotionFrameState>({
    x: 0,
    y: 0,
    gyroX: 0,
    gyroY: 0,
    pointerX: 0,
    pointerY: 0,
    source: 'none',
  });

  const targetGyroRef = useRef({ x: 0, y: 0 });
  const targetPointerRef = useRef({ x: 0, y: 0 });
  const baselineRef = useRef<{ beta: number; gamma: number } | null>(null);
  const sensitivityRef = useRef(sensitivity);
  sensitivityRef.current = sensitivity;

  const hasGyroSignalRef = useRef(hasGyroSignal);
  hasGyroSignalRef.current = hasGyroSignal;

  const lastCssRef = useRef({ x: 0, y: 0 });
  const rafIdRef = useRef<number | null>(null);

  const writeCssVars = useCallback((x: number, y: number) => {
    if (typeof document === 'undefined') return;
    if (
      Math.abs(x - lastCssRef.current.x) >= 0.0005 ||
      Math.abs(y - lastCssRef.current.y) >= 0.0005
    ) {
      lastCssRef.current = { x, y };
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--motion-x', x.toFixed(4));
      rootStyle.setProperty('--motion-y', y.toFixed(4));
    }
  }, []);

  const ensureLoop = useCallback(() => {
    if (typeof window === 'undefined' || rafIdRef.current !== null) return;

    const tick = () => {
      const state = motionRef.current;
      const tGyro = targetGyroRef.current;
      const tPtr = targetPointerRef.current;

      // Calm damping rates for organic spatial response & smooth return to neutral
      state.gyroX += (tGyro.x - state.gyroX) * 0.085;
      state.gyroY += (tGyro.y - state.gyroY) * 0.085;
      state.pointerX += (tPtr.x - state.pointerX) * 0.065;
      state.pointerY += (tPtr.y - state.pointerY) * 0.065;

      const snapZero = (val: number, target: number) =>
        target === 0 && Math.abs(val) < 0.0012 ? 0 : val;

      const syncCombined = () => {
        const gyroMag = Math.abs(state.gyroX) + Math.abs(state.gyroY);
        const ptrMag = Math.abs(state.pointerX) + Math.abs(state.pointerY);
        if (hasGyroSignalRef.current && gyroMag > 0.0005) {
          state.x = clamp(state.gyroX + state.pointerX * 0.45, -1, 1);
          state.y = clamp(state.gyroY + state.pointerY * 0.45, -1, 1);
          state.source = 'gyro';
        } else if (ptrMag > 0.0005) {
          state.x = state.pointerX;
          state.y = state.pointerY;
          state.source = 'pointer';
        } else {
          state.x = 0;
          state.y = 0;
          state.source = 'none';
        }
      };

      state.gyroX = snapZero(state.gyroX, tGyro.x);
      state.gyroY = snapZero(state.gyroY, tGyro.y);
      state.pointerX = snapZero(state.pointerX, tPtr.x);
      state.pointerY = snapZero(state.pointerY, tPtr.y);
      syncCombined();

      writeCssVars(state.x, state.y);

      const settled =
        Math.abs(tGyro.x - state.gyroX) < 0.0012 &&
        Math.abs(tGyro.y - state.gyroY) < 0.0012 &&
        Math.abs(tPtr.x - state.pointerX) < 0.0012 &&
        Math.abs(tPtr.y - state.pointerY) < 0.0012;

      if (!settled && !document.hidden) {
        rafIdRef.current = window.requestAnimationFrame(tick);
      } else {
        if (settled) {
          state.gyroX = tGyro.x;
          state.gyroY = tGyro.y;
          state.pointerX = tPtr.x;
          state.pointerY = tPtr.y;
          syncCombined();
          writeCssVars(state.x, state.y);
        }
        rafIdRef.current = null;
      }
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
  }, [writeCssVars]);

  // Synchronize status when OS prefers-reduced-motion changes dynamically
  useEffect(() => {
    if (prefersReducedMotion) {
      setStatus('reduced-motion');
      targetGyroRef.current = { x: 0, y: 0 };
      targetPointerRef.current = { x: 0, y: 0 };
      baselineRef.current = null;
      motionRef.current = {
        x: 0,
        y: 0,
        gyroX: 0,
        gyroY: 0,
        pointerX: 0,
        pointerY: 0,
        source: 'none',
      };
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      writeCssVars(0, 0);
      return;
    }

    setStatus((prev) =>
      prev === 'reduced-motion'
        ? resolveInitialStatus(false, supported)
        : prev,
    );
  }, [prefersReducedMotion, supported, writeCssVars]);

  // Centralized single DeviceOrientationEvent listener
  useEffect(() => {
    if (prefersReducedMotion || !supported || status !== 'active') {
      targetGyroRef.current = { x: 0, y: 0 };
      baselineRef.current = null;
      if (!prefersReducedMotion) ensureLoop();
      return;
    }

    const onDeviceOrientation = (ev: DeviceOrientationEvent) => {
      if (document.hidden) return;
      if (!isValidOrientationSample(ev.beta, ev.gamma)) {
        return;
      }

      const beta = ev.beta;
      const gamma = ev.gamma as number;

      if (!hasGyroSignalRef.current) {
        hasGyroSignalRef.current = true;
        setHasGyroSignal(true);
      }

      if (!baselineRef.current) {
        baselineRef.current = { beta, gamma };
        return;
      }

      const dBeta = shortestAngleDelta(beta, baselineRef.current.beta, 360);
      const dGamma = shortestAngleDelta(gamma, baselineRef.current.gamma, 180);
      const { xDeg, yDeg } = remapTiltToViewport(
        dBeta,
        dGamma,
        getScreenOrientationAngle(),
      );

      const normalized = normalizeTiltDegrees(xDeg, yDeg, {
        sensitivity: sensitivityRef.current,
      });

      targetGyroRef.current = normalized;
      ensureLoop();
    };

    const onOrientationOrVisibilityReset = () => {
      baselineRef.current = null;
      if (document.hidden) {
        targetGyroRef.current = { x: 0, y: 0 };
        ensureLoop();
      }
    };

    window.addEventListener('deviceorientation', onDeviceOrientation, {
      passive: true,
    });
    window.addEventListener('orientationchange', onOrientationOrVisibilityReset, {
      passive: true,
    });
    document.addEventListener('visibilitychange', onOrientationOrVisibilityReset);

    const screenOrientation = window.screen?.orientation;
    screenOrientation?.addEventListener?.('change', onOrientationOrVisibilityReset);

    return () => {
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      window.removeEventListener('orientationchange', onOrientationOrVisibilityReset);
      document.removeEventListener('visibilitychange', onOrientationOrVisibilityReset);
      screenOrientation?.removeEventListener?.('change', onOrientationOrVisibilityReset);
    };
  }, [prefersReducedMotion, supported, status, ensureLoop]);

  // On permission-gated browsers (e.g. iOS Safari) where gyro hasn't arrived yet,
  // unlock DeviceOrientationEvent silently on the first genuine user gesture without any extra button UI.
  useEffect(() => {
    if (
      prefersReducedMotion ||
      !supported ||
      !requiresPermission ||
      status !== 'active' ||
      hasGyroSignal ||
      !isTouchCapable
    ) {
      return;
    }

    let attempted = false;
    const ctor = window.DeviceOrientationEvent as unknown as
      | DeviceOrientationEventWithPermission
      | undefined;

    const cleanup = () => {
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('touchend', onFirstGesture, true);
      window.removeEventListener('click', onFirstGesture, true);
    };

    const onFirstGesture = () => {
      if (attempted || hasGyroSignalRef.current) {
        cleanup();
        return;
      }
      attempted = true;
      cleanup();
      void ctor
        ?.requestPermission?.()
        .then((result) => {
          if (result === 'granted') {
            baselineRef.current = null;
            safeStorageSet('session', DENIED_SESSION_KEY, null);
          } else {
            safeStorageSet('session', DENIED_SESSION_KEY, '1');
            setStatus('denied');
          }
        })
        .catch(() => {
          // Ignore non-gesture / unsupported rejection quietly without blocking site interaction
        });
    };

    window.addEventListener('pointerdown', onFirstGesture, { passive: true, capture: true });
    window.addEventListener('touchend', onFirstGesture, { passive: true, capture: true });
    window.addEventListener('click', onFirstGesture, { passive: true, capture: true });

    return cleanup;
  }, [
    prefersReducedMotion,
    supported,
    requiresPermission,
    status,
    hasGyroSignal,
    isTouchCapable,
  ]);

  // Desktop fine-pointer parallax fallback inside the same unified controller
  useEffect(() => {
    const pointerEnabled =
      !prefersReducedMotion && status !== 'disabled' && status !== 'reduced-motion';

    if (!pointerEnabled || typeof window === 'undefined') {
      targetPointerRef.current = { x: 0, y: 0 };
      if (!prefersReducedMotion) ensureLoop();
      return;
    }

    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (!finePointer) return;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || document.hidden) return;
      const sens = sensitivityRef.current;
      targetPointerRef.current = {
        x: clamp(((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1) * sens * 1.15, -1, 1),
        y: clamp(((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1) * sens * 1.15, -1, 1),
      };
      ensureLoop();
    };

    const onPointerLeave = () => {
      targetPointerRef.current = { x: 0, y: 0 };
      ensureLoop();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
    };
  }, [prefersReducedMotion, status, ensureLoop]);

  // Cleanup CSS vars and pending animation frame on unmount
  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
      if (typeof document !== 'undefined') {
        document.documentElement.style.removeProperty('--motion-x');
        document.documentElement.style.removeProperty('--motion-y');
      }
    };
  }, []);

  const requestPermissionAndEnable = useCallback(async (): Promise<boolean> => {
    if (prefersReducedMotion || !supported) {
      return false;
    }

    safeStorageSet('local', DISABLED_STORAGE_KEY, null);
    baselineRef.current = null;

    if (requiresPermission) {
      const ctor = window.DeviceOrientationEvent as unknown as
        | DeviceOrientationEventWithPermission
        | undefined;
      try {
        const result = await ctor?.requestPermission?.();
        if (result === 'granted') {
          safeStorageSet('session', DENIED_SESSION_KEY, null);
          setStatus('active');
          return true;
        }
        safeStorageSet('session', DENIED_SESSION_KEY, '1');
        setStatus('denied');
        return false;
      } catch {
        safeStorageSet('session', DENIED_SESSION_KEY, '1');
        setStatus('denied');
        return false;
      }
    }

    setStatus('active');
    return true;
  }, [prefersReducedMotion, supported, requiresPermission]);

  const disableMotion = useCallback(() => {
    safeStorageSet('local', DISABLED_STORAGE_KEY, '1');
    baselineRef.current = null;
    targetGyroRef.current = { x: 0, y: 0 };
    targetPointerRef.current = { x: 0, y: 0 };
    setStatus('disabled');
    ensureLoop();
  }, [ensureLoop]);

  const recalibrate = useCallback(() => {
    baselineRef.current = null;
    targetGyroRef.current = { x: 0, y: 0 };
    ensureLoop();
  }, [ensureLoop]);

  const setSensitivity = useCallback((value: number) => {
    setSensitivityState(clamp(value, 0.1, 2));
  }, []);

  const value = useMemo<MotionContextValue>(
    () => ({
      motionRef,
      supported,
      requiresPermission,
      status,
      hasGyroSignal,
      isTouchCapable,
      sensitivity,
      setSensitivity,
      requestPermissionAndEnable,
      disableMotion,
      recalibrate,
    }),
    [
      supported,
      requiresPermission,
      status,
      hasGyroSignal,
      isTouchCapable,
      sensitivity,
      setSensitivity,
      requestPermissionAndEnable,
      disableMotion,
      recalibrate,
    ],
  );

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export function useMotion(): MotionContextValue {
  const ctx = useContext(MotionContext);
  if (!ctx) {
    throw new Error('useMotion must be used within a MotionProvider');
  }
  return ctx;
}
