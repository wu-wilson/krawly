import { NODE_R, SELECTION_HALO_R } from '../render/motion';

import type { ViewTransform } from '../render/frame';
import type { MapLayout } from './layout';

export interface ViewArea {
  width: number;
  height: number;
}

interface MapPoint {
  x: number;
  y: number;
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

const START_PAGE: MapPoint = { x: 0, y: 0 };

export const fitView = (bounds: MapLayout['bounds'], area: ViewArea, selected: MapPoint | null): ViewTransform => {
  const availW = Math.max(1, area.width - PAD * 2);
  const availH = Math.max(1, area.height - PAD * 2);
  const w = bounds.maxX - bounds.minX + LABEL_MARGIN_X * 2;
  const h = bounds.maxY - bounds.minY + LABEL_MARGIN_Y * 2;
  const fit = Math.min(availW / w, availH / h, FIT_MAX);
  const k = Math.max(fit, FIT_FLOOR);
  const spareX = (area.width / k - (bounds.maxX - bounds.minX)) / 2;
  const spareY = (area.height / k - (bounds.maxY - bounds.minY)) / 2;
  const outOfView = (at: number, size: number, spare: number): boolean =>
    spare < NODE_R && Math.abs(at) * k > size / 2 - IN_VIEW_MARGIN;
  const recenter = selected && (outOfView(selected.x, area.width, spareX) || outOfView(selected.y, area.height, spareY));
  const middle = recenter ? selected : START_PAGE;
  const center = (min: number, max: number, size: number, spare: number, fallback: number): number => {
    if (fit >= FIT_FLOOR) return (min + max) / 2;
    if (spare < NODE_R) return fallback;
    const reach = size / 2 / k - Math.min(spare, SELECTION_HALO_R);
    return Math.max(max - reach, Math.min(0, min + reach));
  };
  const cx = center(bounds.minX, bounds.maxX, area.width, spareX, middle.x);
  const cy = center(bounds.minY, bounds.maxY, area.height, spareY, middle.y);
  return { k, x: PAD + availW / 2 - cx * k, y: PAD + availH / 2 - cy * k };
};

export const clearCorner = (view: ViewTransform, page: MapPoint, area: ViewArea, corner: ViewArea): ViewTransform => {
  const ringR = SELECTION_HALO_R * view.k;
  const beside = page.x * view.k + view.x + ringR <= area.width - corner.width;
  const overlap = page.y * view.k + view.y + ringR - (area.height - corner.height);
  return beside || overlap <= 0 ? view : { ...view, y: view.y - overlap };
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

export const middleOf = (view: ViewTransform, area: ViewArea): { x: number; y: number } =>
  screenToMap(view, area.width / 2, area.height / 2);

export const centerOn = (view: ViewTransform, x: number, y: number, area: ViewArea): ViewTransform => ({
  k: view.k,
  x: area.width / 2 - x * view.k,
  y: area.height / 2 - y * view.k,
});

export const isInView = (view: ViewTransform, x: number, y: number, area: ViewArea, margin = IN_VIEW_MARGIN): boolean => {
  const sx = x * view.k + view.x;
  const sy = y * view.k + view.y;
  return sx > margin && sy > margin && sx < area.width - margin && sy < area.height - margin;
};

export const blendViews = (a: ViewTransform, b: ViewTransform, p: number): ViewTransform => ({
  k: a.k + (b.k - a.k) * p,
  x: a.x + (b.x - a.x) * p,
  y: a.y + (b.y - a.y) * p,
});
