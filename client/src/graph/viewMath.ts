import type { ViewTransform } from '../render/frame';
import type { MapLayout } from './layout';

export interface ViewArea {
  width: number;
  height: number;
  insetRight: number;
  insetBottom: number;
}

export const MAX_SHEET_SHARE = 0.6;

export const sheetCover = (height: number): string => `min(${height}px, ${MAX_SHEET_SHARE * 100}%)`;

export const FIT_FLOOR = 0.68;

const FIT_MAX = 1.1;
const ZOOM_MIN = 0.2;
const ZOOM_MAX = 4;
const PAD = 28;
const LABEL_MARGIN_X = 70;
const LABEL_MARGIN_Y = 30;
const IN_VIEW_MARGIN = 40;

export const fitView = (bounds: MapLayout['bounds'], area: ViewArea): ViewTransform => {
  const availW = Math.max(1, area.width - area.insetRight - PAD * 2);
  const availH = Math.max(1, area.height - area.insetBottom - PAD * 2);
  const w = bounds.maxX - bounds.minX + LABEL_MARGIN_X * 2;
  const h = bounds.maxY - bounds.minY + LABEL_MARGIN_Y * 2;
  const fit = Math.min(availW / w, availH / h, FIT_MAX);
  const k = Math.max(fit, FIT_FLOOR);
  const cx = fit >= FIT_FLOOR ? (bounds.minX + bounds.maxX) / 2 : 0;
  const cy = fit >= FIT_FLOOR ? (bounds.minY + bounds.maxY) / 2 : 0;
  return { k, x: PAD + availW / 2 - cx * k, y: PAD + availH / 2 - cy * k };
};

export const clampZoom = (k: number): number => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, k));

export const zoomAround = (view: ViewTransform, factor: number, px: number, py: number): ViewTransform => {
  const k = clampZoom(view.k * factor);
  const ratio = k / view.k;
  return { k, x: px - ratio * (px - view.x), y: py - ratio * (py - view.y) };
};

export const screenToMap = (view: ViewTransform, x: number, y: number): { x: number; y: number } => ({
  x: (x - view.x) / view.k,
  y: (y - view.y) / view.k,
});

export const middleOf = (area: ViewArea): { x: number; y: number } => ({
  x: (area.width - area.insetRight) / 2,
  y: (area.height - area.insetBottom) / 2,
});

export const centerOn = (view: ViewTransform, x: number, y: number, area: ViewArea): ViewTransform => {
  const middle = middleOf(area);
  return { k: view.k, x: middle.x - x * view.k, y: middle.y - y * view.k };
};

export const mapMiddle = (view: ViewTransform, area: ViewArea): { x: number; y: number } => {
  const middle = middleOf(area);
  return screenToMap(view, middle.x, middle.y);
};

export const isInView = (view: ViewTransform, x: number, y: number, area: ViewArea, margin = IN_VIEW_MARGIN): boolean => {
  const sx = x * view.k + view.x;
  const sy = y * view.k + view.y;
  return (
    sx > margin &&
    sy > margin &&
    sx < area.width - area.insetRight - margin &&
    sy < area.height - area.insetBottom - margin
  );
};

export const blendViews = (a: ViewTransform, b: ViewTransform, p: number): ViewTransform => ({
  k: a.k + (b.k - a.k) * p,
  x: a.x + (b.x - a.x) * p,
  y: a.y + (b.y - a.y) * p,
});
