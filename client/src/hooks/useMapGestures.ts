import { useEffect, useRef } from 'react';

import { isPageZoomed } from './usePageZoomed';

import { clampZoom, screenToMap, zoomAround } from '../graph/viewMath';

import type { ViewTransform } from '../render/frame';

interface MapGestureCallbacks {
  getView: () => ViewTransform;
  moveView: (view: ViewTransform) => void;
  catchCoasting: () => boolean;
  onFling: (vx: number, vy: number) => void;
  onTap: (tap: PointerEvent) => void;
  onHover: (point: { clientX: number; clientY: number } | null) => void;
}

interface MapGestureHandlers {
  onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  onPointerUp: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  onPointerCancel: (e: React.PointerEvent<HTMLCanvasElement>) => void;
  onPointerLeave: () => void;
}

interface Gesture {
  pointers: Map<number, { x: number; y: number }>;
  start: { x: number; y: number };
  anchor: { x: number; y: number };
  movesPage: boolean;
  dragging: boolean;
  pinched: boolean;
  pinchFocus: { x: number; y: number };
  pinchDist: number;
  pinchK: number;
  velocity: { x: number; y: number };
  lastMove: number;
}

const TAP_SLOP_PX = 6;
const FLING_WINDOW_MS = 50;
const WHEEL_SENSITIVITY = 0.0015;
const WHEEL_LINE_PX = 16;
const PINCH_WHEEL_BOOST = 10;
const MAX_WHEEL_LOG_STEP = 0.25;
const PINCH_WHEEL_OVERLAP_MS = 100;

export const useMapGestures = (
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  callbacks: MapGestureCallbacks,
): MapGestureHandlers => {
  const callbacksRef = useRef(callbacks);
  const gestureRef = useRef<Gesture>({
    pointers: new Map(),
    start: { x: 0, y: 0 },
    anchor: { x: 0, y: 0 },
    movesPage: false,
    dragging: false,
    pinched: false,
    pinchFocus: { x: 0, y: 0 },
    pinchDist: 1,
    pinchK: 1,
    velocity: { x: 0, y: 0 },
    lastMove: 0,
  });

  useEffect(() => {
    callbacksRef.current = callbacks;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let wheelMovesPage = false;
    let safariPinchMovesPage = false;
    let pinchWheelAt = -Infinity;
    let gestureScale = 1;

    const handleWheel = (e: WheelEvent) => {
      wheelMovesPage = isPageZoomed() || (wheelMovesPage && !e.cancelable);
      if (wheelMovesPage) return;
      e.preventDefault();
      if (e.ctrlKey) pinchWheelAt = e.timeStamp;
      const mostlySideways = Math.abs(e.deltaY) <= Math.abs(e.deltaX);
      if (mostlySideways) return;
      const rect = canvas.getBoundingClientRect();
      const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE_PX : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? rect.height : 1;
      const step = -e.deltaY * unit * WHEEL_SENSITIVITY * (e.ctrlKey ? PINCH_WHEEL_BOOST : 1);
      const factor = Math.exp(Math.max(-MAX_WHEEL_LOG_STEP, Math.min(MAX_WHEEL_LOG_STEP, step)));
      const { getView, moveView } = callbacksRef.current;
      moveView(zoomAround(getView(), factor, e.clientX - rect.left, e.clientY - rect.top));
    };

    const handleSafariPinch = (e: Event) => {
      if (e.type === 'gesturestart') safariPinchMovesPage = isPageZoomed();
      if (safariPinchMovesPage || gestureRef.current.movesPage) return;
      e.preventDefault();
      const scale = 'scale' in e && typeof e.scale === 'number' ? e.scale : 1;
      const previous = gestureScale;
      gestureScale = scale;
      const handledByPointers = gestureRef.current.pointers.size > 0;
      const handledByCtrlWheel = e.timeStamp - pinchWheelAt < PINCH_WHEEL_OVERLAP_MS;
      if (e.type === 'gesturestart' || handledByPointers || handledByCtrlWheel) return;
      const rect = canvas.getBoundingClientRect();
      const x = 'clientX' in e && typeof e.clientX === 'number' ? e.clientX - rect.left : rect.width / 2;
      const y = 'clientY' in e && typeof e.clientY === 'number' ? e.clientY - rect.top : rect.height / 2;
      const { getView, moveView } = callbacksRef.current;
      moveView(zoomAround(getView(), scale / previous, x, y));
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    canvas.addEventListener('gesturestart', handleSafariPinch, { passive: false });
    canvas.addEventListener('gesturechange', handleSafariPinch, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', handleWheel);
      canvas.removeEventListener('gesturestart', handleSafariPinch);
      canvas.removeEventListener('gesturechange', handleSafariPinch);
    };
  }, [canvasRef]);

  const startDrag = () => {
    gestureRef.current.dragging = true;
    callbacksRef.current.onHover(null);
  };

  const stopViewAnimation = () => {
    const { getView, moveView } = callbacksRef.current;
    moveView(getView());
  };

  const startPinch = (canvas: HTMLCanvasElement) => {
    stopViewAnimation();
    const gesture = gestureRef.current;
    const [a, b] = Array.from(gesture.pointers.values());
    const rect = canvas.getBoundingClientRect();
    const view = callbacksRef.current.getView();
    gesture.pinched = true;
    gesture.pinchDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    gesture.pinchK = view.k;
    gesture.pinchFocus = screenToMap(view, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
  };

  const continueWithRemainingPointers = (canvas: HTMLCanvasElement) => {
    const gesture = gestureRef.current;
    if (gesture.pointers.size >= 2) {
      startPinch(canvas);
    } else if (gesture.pointers.size === 1) {
      const [rest] = Array.from(gesture.pointers.values());
      gesture.anchor = rest;
      gesture.dragging = true;
    }
  };

  return {
    onPointerDown: (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const gesture = gestureRef.current;
      e.currentTarget.setPointerCapture(e.pointerId);
      gesture.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      gesture.velocity = { x: 0, y: 0 };
      gesture.lastMove = e.timeStamp;
      const caught = callbacksRef.current.catchCoasting();
      if (gesture.pointers.size === 1) {
        gesture.start = { x: e.clientX, y: e.clientY };
        gesture.anchor = gesture.start;
        gesture.movesPage = e.pointerType !== 'mouse' && isPageZoomed();
        gesture.dragging = false;
        gesture.pinched = false;
        if (caught) startDrag();
      } else if (gesture.pointers.size === 2 && !gesture.movesPage) {
        startPinch(e.currentTarget);
      }
    },

    onPointerMove: (e) => {
      const gesture = gestureRef.current;
      if (!gesture.pointers.has(e.pointerId)) {
        if (e.pointerType === 'mouse') callbacksRef.current.onHover({ clientX: e.clientX, clientY: e.clientY });
        return;
      }
      if (gesture.movesPage) return;
      gesture.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const { moveView, getView } = callbacksRef.current;

      if (gesture.pointers.size >= 2) {
        const [a, b] = Array.from(gesture.pointers.values());
        const rect = e.currentTarget.getBoundingClientRect();
        const k = clampZoom((gesture.pinchK * Math.hypot(a.x - b.x, a.y - b.y)) / gesture.pinchDist);
        moveView({
          k,
          x: (a.x + b.x) / 2 - rect.left - gesture.pinchFocus.x * k,
          y: (a.y + b.y) / 2 - rect.top - gesture.pinchFocus.y * k,
        });
        return;
      }

      if (!gesture.dragging) {
        if (Math.hypot(e.clientX - gesture.start.x, e.clientY - gesture.start.y) < TAP_SLOP_PX) return;
        startDrag();
      }
      const dx = e.clientX - gesture.anchor.x;
      const dy = e.clientY - gesture.anchor.y;
      const dt = Math.max(1, e.timeStamp - gesture.lastMove);
      gesture.anchor = { x: e.clientX, y: e.clientY };
      gesture.velocity = { x: dx / dt, y: dy / dt };
      gesture.lastMove = e.timeStamp;
      const view = getView();
      moveView({ ...view, x: view.x + dx, y: view.y + dy });
    },

    onPointerUp: (e) => {
      const gesture = gestureRef.current;
      if (!gesture.pointers.delete(e.pointerId)) return;
      if (gesture.pointers.size > 0) {
        continueWithRemainingPointers(e.currentTarget);
        return;
      }
      if (!gesture.dragging && !gesture.pinched) {
        callbacksRef.current.onTap(e.nativeEvent);
        return;
      }
      if (gesture.dragging && !gesture.pinched && e.timeStamp - gesture.lastMove < FLING_WINDOW_MS) {
        callbacksRef.current.onFling(gesture.velocity.x, gesture.velocity.y);
      }
    },

    onPointerCancel: (e) => {
      const gesture = gestureRef.current;
      gesture.pointers.delete(e.pointerId);
      gesture.velocity = { x: 0, y: 0 };
      continueWithRemainingPointers(e.currentTarget);
    },

    onPointerLeave: () => callbacksRef.current.onHover(null),
  };
};
