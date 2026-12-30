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

interface Span {
  min: number;
  max: number;
  room: number;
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

const fits = ({ min, max, room }: Span): boolean => max - min + NODE_R * 2 <= room;

const isPushedOut = (span: Span, at: number): boolean =>
  !fits(span) && Math.abs(at) > span.room / 2 - IN_VIEW_MARGIN / FIT_FLOOR;

const centerNearStart = ({ min, max, room }: Span): number => {
  const spare = (room - (max - min)) / 2;
  const reach = room / 2 - Math.min(spare, SELECTION_HALO_R);
  return Math.max(max - reach, Math.min(0, min + reach));
};

export const fitView = (bounds: MapLayout['bounds'], area: ViewArea, selected: MapPoint | null): ViewTransform => {
  const { minX, maxX, minY, maxY } = bounds;
  const fitX = (area.width - PAD * 2) / (maxX - minX + LABEL_MARGIN_X * 2);
  const fitY = (area.height - PAD * 2) / (maxY - minY + LABEL_MARGIN_Y * 2);
  const k = Math.min(fitX, fitY, FIT_MAX);
  if (k >= FIT_FLOOR) return centerOn({ k }, (minX + maxX) / 2, (minY + maxY) / 2, area);

  const across: Span = { min: minX, max: maxX, room: area.width / FIT_FLOOR };
  const down: Span = { min: minY, max: maxY, room: area.height / FIT_FLOOR };
  const pushedOut = selected && (isPushedOut(across, selected.x) || isPushedOut(down, selected.y));
  const { x, y } = pushedOut ? selected : START_PAGE;
  const centerX = fits(across) ? centerNearStart(across) : x;
  const centerY = fits(down) ? centerNearStart(down) : y;
  return centerOn({ k: FIT_FLOOR }, centerX, centerY, area);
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

export const centerOn = ({ k }: Pick<ViewTransform, 'k'>, x: number, y: number, area: ViewArea): ViewTransform => ({
  k,
  x: area.width / 2 - x * k,
  y: area.height / 2 - y * k,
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
