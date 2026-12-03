import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { SITE_CONFIG } from '../config/site';

interface UseDesktopHorizontalScrollOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  enabled: boolean;
  onUserScrollActivity?: () => void;
  onStepNode?: (delta: -1 | 1) => void;
}

export interface DesktopHorizontalScrollControls {
  scrollToLeft: (target: number, behavior?: ScrollBehavior) => void;
}

const LINE_DELTA_PX = 40;
const DAMPING = 0.18;

function normalizeWheelDelta(delta: number, deltaMode: number): number {
  if (deltaMode === 1) return delta * LINE_DELTA_PX;
  if (deltaMode === 2) return delta * window.innerHeight;
  return delta;
}

export function useDesktopHorizontalScroll({
  containerRef,
  enabled,
  onUserScrollActivity,
  onStepNode,
}: UseDesktopHorizontalScrollOptions): DesktopHorizontalScrollControls {
  const targetLeftRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);
  const isAnimatingRef = useRef<boolean>(false);

  const activityCbRef = useRef(onUserScrollActivity);
  const stepCbRef = useRef(onStepNode);

  useEffect(() => {
    activityCbRef.current = onUserScrollActivity;
  }, [onUserScrollActivity]);

  useEffect(() => {
    stepCbRef.current = onStepNode;
  }, [onStepNode]);

  const stopAnimation = useCallback(() => {
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    isAnimatingRef.current = false;
  }, []);

  const clampTarget = useCallback(
    (value: number): number => {
      const el = containerRef.current;
      if (!el) return 0;
      const maxLeft = Math.max(0, el.scrollWidth - el.clientWidth);
      return Math.min(maxLeft, Math.max(0, value));
    },
    [containerRef],
  );

  const startAnimation = useCallback(() => {
    if (isAnimatingRef.current) return;
    isAnimatingRef.current = true;

    const tick = () => {
      const el = containerRef.current;
      if (!el) {
        stopAnimation();
        return;
      }

      const current = el.scrollLeft;
      const target = clampTarget(targetLeftRef.current);
      targetLeftRef.current = target;
      const diff = target - current;

      if (Math.abs(diff) <= 0.6) {
        el.scrollLeft = target;
        stopAnimation();
        return;
      }

      el.scrollLeft = current + diff * DAMPING;
      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
  }, [clampTarget, containerRef, stopAnimation]);

  const scrollToLeft = useCallback(
    (target: number, behavior: ScrollBehavior = 'smooth') => {
      const el = containerRef.current;
      if (!el) return;
      const clamped = clampTarget(target);
      targetLeftRef.current = clamped;

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (behavior === 'auto' || behavior === 'instant' || prefersReduced) {
        stopAnimation();
        el.scrollLeft = clamped;
      } else {
        startAnimation();
      }
    },
    [clampTarget, containerRef, startAnimation, stopAnimation],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!enabled || !el) {
      stopAnimation();
      return;
    }

    targetLeftRef.current = el.scrollLeft;

    // 1. Wheel listener: normalize Firefox deltaMode & preserve native trackpad horizontal deltaX
    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) return;

      const dx = normalizeWheelDelta(event.deltaX, event.deltaMode);
      const dy = normalizeWheelDelta(event.deltaY, event.deltaMode);
      if (dx === 0 && dy === 0) return;

      event.preventDefault();

      const primaryDelta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      const base = isAnimatingRef.current ? targetLeftRef.current : el.scrollLeft;
      targetLeftRef.current = clampTarget(base + primaryDelta * 1.15);

      activityCbRef.current?.();
      startAnimation();
    };

    // 2. Pointer drag panning with >6px drag threshold & capture-phase click suppression
    let isPointerDown = false;
    let isDragging = false;
    let pointerId: number | null = null;
    let startX = 0;
    let startScrollLeft = 0;
    let suppressTimer: number | null = null;

    const suppressNextClick = (clickEvent: MouseEvent) => {
      clickEvent.preventDefault();
      clickEvent.stopPropagation();
      el.removeEventListener('click', suppressNextClick, true);
      if (suppressTimer !== null) {
        window.clearTimeout(suppressTimer);
        suppressTimer = null;
      }
    };

    const endDrag = () => {
      if (!isPointerDown) return;
      const wasDragging = isDragging;
      if (pointerId !== null && el.hasPointerCapture(pointerId)) {
        try {
          el.releasePointerCapture(pointerId);
        } catch {
          // Ignore if already released
        }
      }
      isPointerDown = false;
      isDragging = false;
      pointerId = null;
      el.style.cursor = '';
      el.style.userSelect = '';

      if (wasDragging) {
        el.addEventListener('click', suppressNextClick, true);
        suppressTimer = window.setTimeout(() => {
          el.removeEventListener('click', suppressNextClick, true);
          suppressTimer = null;
        }, 120);
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || event.pointerType === 'touch') return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [data-no-drag="true"]')) {
        return;
      }

      stopAnimation();
      isPointerDown = true;
      isDragging = false;
      pointerId = event.pointerId;
      startX = event.clientX;
      startScrollLeft = el.scrollLeft;
      targetLeftRef.current = el.scrollLeft;
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!isPointerDown || event.pointerId !== pointerId) return;
      const dx = event.clientX - startX;

      if (!isDragging && Math.abs(dx) > SITE_CONFIG.breakpoints.dragThresholdPx) {
        isDragging = true;
        el.style.cursor = 'grabbing';
        el.style.userSelect = 'none';
        try {
          el.setPointerCapture(event.pointerId);
        } catch {
          // Ignore capture failures
        }
      }

      if (isDragging) {
        event.preventDefault();
        const nextLeft = clampTarget(startScrollLeft - dx);
        el.scrollLeft = nextLeft;
        targetLeftRef.current = nextLeft;
        activityCbRef.current?.();
      }
    };

    // 3. Keyboard left/right node stepping
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        activityCbRef.current?.();
        stepCbRef.current?.(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        activityCbRef.current?.();
        stepCbRef.current?.(-1);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('blur', endDrag);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      stopAnimation();
      endDrag();
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('blur', endDrag);
      window.removeEventListener('keydown', handleKeyDown);
      el.removeEventListener('click', suppressNextClick, true);
      if (suppressTimer !== null) {
        window.clearTimeout(suppressTimer);
      }
    };
  }, [clampTarget, containerRef, enabled, startAnimation, stopAnimation]);

  return { scrollToLeft };
}
