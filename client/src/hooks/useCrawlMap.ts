import { useCallback, useEffect, useRef, useState } from 'react';

import { useCanvasSurface } from './useCanvasSurface';
import { useMapGestures } from './useMapGestures';
import { useCrawlStore } from '../store/crawlStore';
import { filterNodes, isFilterActive } from '../store/filters';

import { displayPath, shortPath } from '../engine/statusText';
import { MAX_STRETCH, stretchFor } from '../graph/layout';
import { createMapScene } from '../graph/mapScene';
import { MAX_SHEET_SHARE, centerOn, clearCorner, fitView, isInView, middleOf, screenToMap, zoomAround } from '../graph/viewMath';
import { createViewMotion } from '../graph/viewMotion';
import { drawFrame } from '../render/drawFrame';
import { MAX_STEP_MS, NODE_R, prefersReducedMotion } from '../render/motion';
import { SLOW_DOUBLE_TAP, isSecondTap } from '../utils/doubleTap';

import type { CrawlNode } from '../engine/types';
import type { SceneFocus } from '../graph/mapScene';
import type { ViewArea } from '../graph/viewMath';
import type { ViewTransform } from '../render/frame';
import type { CanvasSize } from './useCanvasSurface';
import type { FilterState } from '../store/filters';

interface UseCrawlMapOptions {
  insetRight: number;
  insetBottom: number;
  scopeHost: string;
  active: boolean;
}

interface UseCrawlMapReturn {
  containerRef: React.RefObject<HTMLDivElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  controlsRef: React.RefObject<HTMLDivElement | null>;
  hovering: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
  pointerHandlers: ReturnType<typeof useMapGestures>;
}

const VIEW_MS = 450;
const ZOOM_MS = 250;
const ZOOM_STEP = 1.3;
const LABEL_PX = 11.5;
const HIT_PX = 8;
const TOUCH_HIT_PX = 18;
const DOUBLE_CLICK = { ...SLOW_DOUBLE_TAP, px: 6 };

export const useCrawlMap = ({ insetRight, insetBottom, scopeHost, active }: UseCrawlMapOptions): UseCrawlMapReturn => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const [scene] = useState(createMapScene);
  const [motion] = useState(createViewMotion);
  const sizeRef = useRef<CanvasSize>({ width: 0, height: 0, dpr: 1 });
  const autoFitRef = useRef(true);
  const stretchRef = useRef<number>(MAX_STRETCH);
  const insetsRef = useRef({ insetRight, insetBottom });
  const hostRef = useRef(scopeHost);
  const activeRef = useRef(active);
  const focusRef = useRef<Pick<SceneFocus, 'selectedId' | 'hoveredId' | 'matching'>>({
    selectedId: null,
    hoveredId: null,
    matching: null,
  });
  const rafRef = useRef(0);
  const lastFrameRef = useRef(0);
  const afterInsetsRafRef = useRef(0);
  const [hovering, setHovering] = useState(false);
  const mouseRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const lastSelectionRef = useRef<{ tap: PointerEvent; view: ViewTransform } | null>(null);

  const area = useCallback((): ViewArea => {
    const { width, height } = sizeRef.current;
    const { insetRight, insetBottom } = insetsRef.current;
    return { width: width - insetRight, height: height - Math.min(insetBottom, height * MAX_SHEET_SHARE) };
  }, []);

  const draw = useCallback(
    (now: number) => {
      const ctx = canvasRef.current?.getContext('2d');
      const { width, dpr } = sizeRef.current;
      if (!ctx || width === 0) return;
      const view = motion.current();
      const host = hostRef.current;
      const frame = scene.frame(now, {
        ...focusRef.current,
        labelFor: (node: CrawlNode) => shortPath(displayPath(node.url, host)),
        labelSize: LABEL_PX / view.k,
      });
      drawFrame(ctx, frame, view, dpr, area());
    },
    [scene, motion, area],
  );

  const hitAt = useCallback(
    (view: ViewTransform, clientX: number, clientY: number, slopPx: number): string | null => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const at = screenToMap(view, clientX - (rect?.left ?? 0), clientY - (rect?.top ?? 0));
      return scene.hitTest(at.x, at.y, NODE_R + slopPx / view.k, performance.now());
    },
    [scene],
  );

  const syncHover = useCallback((): boolean => {
    const point = mouseRef.current;
    const id = point ? hitAt(motion.current(), point.clientX, point.clientY, HIT_PX) : null;
    if (focusRef.current.hoveredId === id) return false;
    focusRef.current.hoveredId = id;
    setHovering(id !== null);
    return true;
  }, [motion, hitAt]);

  const requestDraw = useCallback(() => {
    if (rafRef.current || !activeRef.current) return;
    const loop = () => {
      rafRef.current = 0;
      const now = performance.now();
      const step = lastFrameRef.current ? Math.min(now - lastFrameRef.current, MAX_STEP_MS) : 16;
      lastFrameRef.current = now;
      const moving = motion.step(now, step);
      syncHover();
      draw(now);
      if (moving || scene.isAnimating(now)) requestDraw();
      else lastFrameRef.current = 0;
    };
    rafRef.current = requestAnimationFrame(loop);
  }, [draw, scene, motion, syncHover]);

  const animateTo = useCallback(
    (to: ViewTransform, duration = VIEW_MS) => {
      if (activeRef.current && !prefersReducedMotion()) motion.animateTo(to, duration, performance.now());
      else motion.jumpTo(to);
      requestDraw();
    },
    [motion, requestDraw],
  );

  const selectedPosition = useCallback(() => {
    const id = focusRef.current.selectedId;
    return id ? scene.restingPositionOf(id) : null;
  }, [scene]);

  const refit = useCallback(
    (animate: boolean) => {
      const at = selectedPosition();
      const controls = controlsRef.current;
      const fitted = fitView(scene.bounds(), area(), at);
      const target = at && controls ? clearCorner(fitted, at, area(), cornerUnder(controls, sizeRef.current.width)) : fitted;
      if (animate) animateTo(target);
      else motion.jumpTo(target);
    },
    [scene, motion, animateTo, area, selectedPosition],
  );

  const revealSelection = useCallback(() => {
    const at = selectedPosition();
    const view = motion.target();
    if (at && !isInView(view, at.x, at.y, area())) animateTo(centerOn(view, at.x, at.y, area()));
  }, [motion, animateTo, area, selectedPosition]);

  useEffect(() => {
    const syncNodes = (nodes: Map<string, CrawlNode>, forceLayout: boolean) => {
      const now = performance.now();
      if (scene.sync(nodes, now) || forceLayout) {
        scene.relayout(stretchRef.current, now);
        if (autoFitRef.current) refit(true);
      }
      requestDraw();
    };

    const syncMatching = (nodes: Map<string, CrawlNode>, filter: FilterState) => {
      focusRef.current.matching = isFilterActive(filter) ? new Set(filterNodes(nodes, filter).map((node) => node.id)) : null;
    };

    const initial = useCrawlStore.getState();
    focusRef.current.selectedId = initial.selectedNodeId;
    syncMatching(initial.nodes, initial.filter);
    syncNodes(initial.nodes, true);

    const unsubscribe = useCrawlStore.subscribe((state, prev) => {
      if (state.nodes !== prev.nodes || state.filter !== prev.filter) syncMatching(state.nodes, state.filter);
      if (state.selectedNodeId !== prev.selectedNodeId) {
        focusRef.current.selectedId = state.selectedNodeId;
        cancelAnimationFrame(afterInsetsRafRef.current);
        afterInsetsRafRef.current = requestAnimationFrame(() => (autoFitRef.current ? refit(true) : revealSelection()));
      }
      if (state.nodes !== prev.nodes) syncNodes(state.nodes, false);
      else requestDraw();
    });

    return () => {
      unsubscribe();
      cancelAnimationFrame(afterInsetsRafRef.current);
      afterInsetsRafRef.current = 0;
    };
  }, [scene, refit, requestDraw, revealSelection]);

  const handleResize = (size: CanvasSize) => {
    const previous = sizeRef.current;
    const lookingAt = middleOf(motion.target(), area());
    sizeRef.current = size;
    const now = performance.now();
    if (size.width !== previous.width || size.height !== previous.height) {
      const stretch = stretchFor(size.width, size.height);
      if (Math.abs(stretch - stretchRef.current) > 0.02) {
        lookingAt.x *= stretch / stretchRef.current;
        stretchRef.current = stretch;
        scene.relayout(stretch, now);
      }
      const held = centerOn(motion.target(), lookingAt.x, lookingAt.y, area());
      const pages = Array.from(useCrawlStore.getState().nodes.keys(), scene.restingPositionOf);
      autoFitRef.current ||= !pages.some((at) => at && isInView(held, at.x, at.y, area(), 0));
      if (autoFitRef.current) refit(false);
      else motion.jumpTo(held);
    }
    if (activeRef.current) draw(now);
    requestDraw();
  };

  useCanvasSurface(containerRef, canvasRef, handleResize);

  useEffect(() => {
    insetsRef.current = { insetRight, insetBottom };
    if (autoFitRef.current) refit(true);
    else revealSelection();
  }, [insetRight, insetBottom, refit, revealSelection]);

  useEffect(() => {
    hostRef.current = scopeHost;
    requestDraw();
  }, [scopeHost, requestDraw]);

  useEffect(() => {
    activeRef.current = active;
    if (active) {
      draw(performance.now());
      requestDraw();
    } else {
      motion.jumpTo(motion.target());
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      lastFrameRef.current = 0;
    }
  }, [active, draw, requestDraw, motion]);

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    },
    [],
  );

  const pointerHandlers = useMapGestures(canvasRef, {
    getView: () => motion.current(),
    moveView: (view) => {
      autoFitRef.current = false;
      motion.jumpTo(view);
      requestDraw();
    },
    catchCoasting: () => motion.catchCoasting(),
    onFling: (vx, vy) => {
      if (!activeRef.current || prefersReducedMotion()) return;
      motion.fling(vx, vy);
      requestDraw();
    },
    onTap: (tap) => {
      if (!activeRef.current) return;
      const mouse = tap.pointerType === 'mouse';
      const hitIn = (view: ViewTransform) => hitAt(view, tap.clientX, tap.clientY, mouse ? HIT_PX : TOUCH_HIT_PX);
      const view = motion.current();
      const hit = hitIn(view);
      const last = lastSelectionRef.current;
      if (last && isSecondTap(last.tap, tap, mouse ? DOUBLE_CLICK : SLOW_DOUBLE_TAP)) {
        const pageStayedPut = hit !== null && hit === hitIn(last.view);
        if (!pageStayedPut) return;
      }
      const { selectedNodeId, selectNode } = useCrawlStore.getState();
      if (hit === selectedNodeId) return;
      lastSelectionRef.current = { tap, view };
      selectNode(hit);
    },
    onHover: (point) => {
      mouseRef.current = point;
      if (syncHover()) requestDraw();
    },
  });

  const zoomBy = (factor: number) => {
    autoFitRef.current = false;
    const { width, height } = area();
    animateTo(zoomAround(motion.target(), factor, width / 2, height / 2), ZOOM_MS);
  };

  return {
    containerRef,
    canvasRef,
    controlsRef,
    hovering,
    zoomIn: () => zoomBy(ZOOM_STEP),
    zoomOut: () => zoomBy(1 / ZOOM_STEP),
    fit: () => {
      autoFitRef.current = true;
      refit(true);
    },
    pointerHandlers,
  };
};

const cornerUnder = (controls: HTMLElement, mapWidth: number): ViewArea => {
  const gap = mapWidth - controls.offsetLeft - controls.offsetWidth;
  return { width: controls.offsetWidth + gap, height: controls.offsetHeight + gap };
};
