import { useCallback, useEffect, useRef, useState } from 'react';

import { useCanvasSurface } from './useCanvasSurface';
import { useMapGestures } from './useMapGestures';
import { useCrawlStore } from '../store/crawlStore';
import { filterNodes, isFilterActive } from '../store/filters';

import { displayPath, shortPath } from '../engine/statusText';
import { MAX_STRETCH, stretchFor } from '../graph/layout';
import { createMapScene } from '../graph/mapScene';
import { MAX_SHEET_SHARE, centerOn, fitView, isInView, mapMiddle, middleOf, screenToMap, zoomAround } from '../graph/viewMath';
import { createViewMotion } from '../graph/viewMotion';
import { drawFrame } from '../render/drawFrame';
import { MAX_STEP_MS, NODE_R, prefersReducedMotion } from '../render/motion';
import { ignoreSecondTapOnSomethingNew, isSecondTap } from '../utils/doubleTap';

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

interface ResizeAnchor {
  view: ViewTransform;
  unstretchedMiddle: { x: number; y: number };
  openPage: string | null;
  nearestPage: string | null;
  leftAt: ViewTransform;
}

interface UseCrawlMapReturn {
  containerRef: React.RefObject<HTMLDivElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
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
const DOUBLE_CLICK = { ms: 500, px: 6 };
export const DOUBLE_TAP = { ms: 500, px: 24 };

export const useCrawlMap = ({ insetRight, insetBottom, scopeHost, active }: UseCrawlMapOptions): UseCrawlMapReturn => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [scene] = useState(createMapScene);
  const [motion] = useState(createViewMotion);
  const sizeRef = useRef<CanvasSize>({ width: 0, height: 0, dpr: 1 });
  const autoFitRef = useRef(true);
  const stretchRef = useRef<number>(MAX_STRETCH);
  const insetsRef = useRef({ insetRight, insetBottom });
  const resizeAnchorRef = useRef<ResizeAnchor | null>(null);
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
    return { width, height, insetRight, insetBottom: Math.min(insetBottom, height * MAX_SHEET_SHARE) };
  }, []);

  const draw = useCallback(
    (now: number) => {
      const ctx = canvasRef.current?.getContext('2d');
      const { width, height, dpr } = sizeRef.current;
      if (!ctx || width === 0) return;
      const view = motion.current();
      const host = hostRef.current;
      const frame = scene.frame(now, {
        ...focusRef.current,
        labelFor: (node: CrawlNode) => shortPath(displayPath(node.url, host)),
        labelSize: LABEL_PX / view.k,
      });
      const { insetRight, insetBottom } = area();
      drawFrame(ctx, frame, view, dpr, { width: width - insetRight, height: height - insetBottom });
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

  const showingPage = useCallback(
    (view: ViewTransform, id: string | null): ViewTransform => {
      const at = id ? scene.restingPositionOf(id) : null;
      return at && !isInView(view, at.x, at.y, area()) ? centerOn(view, at.x, at.y, area()) : view;
    },
    [scene, area],
  );

  const refit = useCallback(
    (animate: boolean) => {
      const target = showingPage(fitView(scene.bounds(), area()), focusRef.current.selectedId);
      if (animate) animateTo(target);
      else motion.jumpTo(target);
    },
    [scene, motion, animateTo, area, showingPage],
  );

  const revealSelection = useCallback(() => {
    const view = motion.target();
    const showing = showingPage(view, focusRef.current.selectedId);
    if (showing !== view) animateTo(showing);
  }, [motion, animateTo, showingPage]);

  const isOnScreen = useCallback(
    (view: ViewTransform, id: string): boolean => {
      const at = scene.restingPositionOf(id);
      return at !== null && isInView(view, at.x, at.y, area(), 0);
    },
    [scene, area],
  );

  const anchorResize = useCallback((): ResizeAnchor => {
    const view = motion.target();
    if (resizeAnchorRef.current?.leftAt === view) return resizeAnchorRef.current;
    const { selectedId } = focusRef.current;
    const middle = mapMiddle(view, area());
    return {
      view,
      unstretchedMiddle: { x: middle.x / stretchRef.current, y: middle.y },
      openPage: selectedId && isOnScreen(view, selectedId) ? selectedId : null,
      nearestPage: scene.hitTest(middle.x, middle.y, Infinity, performance.now()),
      leftAt: view,
    };
  }, [scene, motion, area, isOnScreen]);

  const resize = useCallback(
    (size: CanvasSize, insets: Pick<ViewArea, 'insetRight' | 'insetBottom'>) => {
      const anchor = anchorResize();
      const drawnMiddle = mapMiddle(motion.current(), area());
      sizeRef.current = size;
      insetsRef.current = insets;
      const stretch = stretchFor(size.width, size.height);
      if (Math.abs(stretch - stretchRef.current) > 0.02) {
        stretchRef.current = stretch;
        scene.relayout(stretch, performance.now());
      }
      if (autoFitRef.current) {
        refit(false);
        return;
      }

      const { view, unstretchedMiddle, openPage, nearestPage } = anchor;
      const held = centerOn(view, unstretchedMiddle.x * stretchRef.current, unstretchedMiddle.y, area());
      const pagesToKeep = openPage ? [openPage] : Array.from(useCrawlStore.getState().nodes.keys());
      const kept = pagesToKeep.some((id) => isOnScreen(held, id));
      const leftAt = kept ? held : showingPage(held, openPage ?? nearestPage);
      resizeAnchorRef.current = { ...anchor, leftAt };
      motion.jumpTo(centerOn(motion.current(), drawnMiddle.x, drawnMiddle.y, area()));
      animateTo(leftAt);
    },
    [scene, motion, animateTo, area, refit, showingPage, isOnScreen, anchorResize],
  );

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
        resizeAnchorRef.current = null;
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
    if (size.width !== sizeRef.current.width || size.height !== sizeRef.current.height) resize(size, insetsRef.current);
    sizeRef.current = size;
    if (activeRef.current) draw(performance.now());
    requestDraw();
  };

  useCanvasSurface(containerRef, canvasRef, handleResize);

  useEffect(() => {
    const detailsSwitchedSides = insetRight !== insetsRef.current.insetRight && insetBottom !== insetsRef.current.insetBottom;
    if (detailsSwitchedSides && !autoFitRef.current) {
      resize(sizeRef.current, { insetRight, insetBottom });
      return;
    }
    insetsRef.current = { insetRight, insetBottom };
    if (autoFitRef.current) refit(true);
    else revealSelection();
  }, [insetRight, insetBottom, resize, refit, revealSelection]);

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
      const doubleTap = mouse ? DOUBLE_CLICK : DOUBLE_TAP;
      const hitIn = (view: ViewTransform) => hitAt(view, tap.clientX, tap.clientY, mouse ? HIT_PX : TOUCH_HIT_PX);
      const view = motion.current();
      const hit = hitIn(view);
      const last = lastSelectionRef.current;
      if (last && isSecondTap(last.tap, tap, doubleTap)) {
        const pageStayedPut = hit !== null && hit === hitIn(last.view);
        if (!pageStayedPut) return;
      }
      const { selectedNodeId, selectNode } = useCrawlStore.getState();
      if (hit === selectedNodeId) return;
      lastSelectionRef.current = { tap, view };
      ignoreSecondTapOnSomethingNew(tap, doubleTap);
      selectNode(hit);
    },
    onHover: (point) => {
      mouseRef.current = point;
      if (syncHover()) requestDraw();
    },
  });

  const zoomBy = (factor: number) => {
    autoFitRef.current = false;
    const middle = middleOf(area());
    animateTo(zoomAround(motion.target(), factor, middle.x, middle.y), ZOOM_MS);
  };

  return {
    containerRef,
    canvasRef,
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
