import { MAP_COLORS } from './colors';
import { cutCubic } from './cubic';
import { NODE_R, SELECTION_HALO_R, START_RING_R } from './motion';

import type { FrameLabel, FrameNode, GraphFrame, NodeGlyph, ViewTransform } from './frame';

const ARROW = 5;
const PULSE_R = 2.2;
const PULSE_HALO_R = 5;
const GRID_SPACING = 22;
const GRID_MIN_SPACING = 14;
const LABEL_FONT = '"Instrument Sans", system-ui, -apple-system, sans-serif';

const PAINT_ORDER: Record<NodeGlyph, number> = { skipped: 0, queued: 1, fetching: 2, healthy: 3, redirect: 4, broken: 5 };

let cachedGridTile: { canvas: HTMLCanvasElement; size: number; radius: number } | null = null;

export const drawFrame = (
  ctx: CanvasRenderingContext2D,
  frame: GraphFrame,
  view: ViewTransform,
  dpr: number,
  uncovered: { width: number; height: number },
): void => {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (frame.grid) drawGrid(ctx, view, dpr);
  if (frame.alpha <= 0) return;

  ctx.setTransform(dpr * view.k, 0, 0, dpr * view.k, dpr * view.x, dpr * view.y);
  ctx.lineJoin = 'miter';

  drawEdges(ctx, frame);

  ctx.fillStyle = MAP_COLORS.accent;
  for (const p of frame.pulses) {
    const alpha = frame.alpha * (p.alpha ?? 1);
    ctx.globalAlpha = alpha * 0.16;
    fillCircle(ctx, p.x, p.y, PULSE_HALO_R);
    ctx.globalAlpha = alpha;
    fillCircle(ctx, p.x, p.y, PULSE_R);
  }

  ctx.lineWidth = 1;
  for (const ripple of frame.ripples) {
    ctx.globalAlpha = frame.alpha * ripple.alpha;
    ctx.strokeStyle = ripple.tone === 'broken' ? MAP_COLORS.broken : MAP_COLORS.redirect;
    strokeCircle(ctx, ripple.x, ripple.y, ripple.r);
  }

  if (frame.startRing && frame.startRing.alpha > 0) {
    ctx.globalAlpha = frame.alpha * frame.startRing.alpha * 0.22;
    ctx.strokeStyle = MAP_COLORS.ink;
    strokeCircle(ctx, frame.startRing.x, frame.startRing.y, START_RING_R);
  }

  const nodes = [...frame.nodes].sort((a, b) => PAINT_ORDER[a.glyph] - PAINT_ORDER[b.glyph]);
  for (const node of nodes) drawNode(ctx, node, frame.alpha);

  ctx.strokeStyle = MAP_COLORS.accent;
  for (const { x, y, alpha } of frame.selectionRings) {
    ctx.globalAlpha = frame.alpha * alpha;
    ctx.lineWidth = 1.5;
    strokeCircle(ctx, x, y, NODE_R + 5);
    ctx.globalAlpha = frame.alpha * alpha * 0.22;
    ctx.lineWidth = 1;
    strokeCircle(ctx, x, y, SELECTION_HALO_R);
  }

  const { k, x, y } = view;
  drawLabels(ctx, frame, [-x / k, -y / k, (uncovered.width - x) / k, (uncovered.height - y) / k]);
  ctx.globalAlpha = 1;
};

const drawGrid = (ctx: CanvasRenderingContext2D, view: ViewTransform, dpr: number): void => {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = MAP_COLORS.canvas;
  ctx.fillRect(0, 0, width, height);

  let spacing = GRID_SPACING * view.k * dpr;
  while (spacing < GRID_MIN_SPACING * dpr) spacing *= 2;
  const radius = Math.max(0.6, Math.min(1.4, view.k)) * dpr;

  const wholePixelTileSize = Math.max(1, Math.round(spacing));
  const tileToSpacingScale = spacing / wholePixelTileSize;
  const tileRadius = Math.round((radius / tileToSpacingScale) * 20) / 20;
  if (!cachedGridTile || cachedGridTile.size !== wholePixelTileSize || cachedGridTile.radius !== tileRadius) {
    const canvas = document.createElement('canvas');
    canvas.width = wholePixelTileSize;
    canvas.height = wholePixelTileSize;
    canvas.addEventListener('contextlost', () => {
      cachedGridTile = null;
    });
    const tile = canvas.getContext('2d');
    if (!tile) return;
    tile.fillStyle = MAP_COLORS.grid;
    tile.beginPath();
    tile.arc(wholePixelTileSize / 2, wholePixelTileSize / 2, tileRadius, 0, Math.PI * 2);
    tile.fill();
    cachedGridTile = { canvas, size: wholePixelTileSize, radius: tileRadius };
  }

  const pattern = ctx.createPattern(cachedGridTile.canvas, 'repeat');
  if (!pattern) return;
  const offsetX = (((view.x * dpr) % spacing) + spacing) % spacing;
  const offsetY = (((view.y * dpr) % spacing) + spacing) % spacing;
  pattern.setTransform(new DOMMatrix([tileToSpacingScale, 0, 0, tileToSpacingScale, offsetX - spacing / 2, offsetY - spacing / 2]));
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
};

const drawEdges = (ctx: CanvasRenderingContext2D, frame: GraphFrame): void => {
  const trailLast = frame.edges.some((edge) => edge.trail) ? [...frame.edges].sort((a, b) => (a.trail ?? 0) - (b.trail ?? 0)) : frame.edges;
  for (const edge of trailLast) {
    if (edge.grow <= 0) continue;
    const { head, tangent } = cutCubic(edge.curve, edge.grow * edge.childEdgeAt);
    const [ux, uy] = tangent;
    const endX = head[6];
    const endY = head[7];
    const grown = edge.grow >= 1;
    const lineX = grown ? endX - ux * ARROW * 0.75 : endX;
    const lineY = grown ? endY - uy * ARROW * 0.75 : endY;
    const alpha = frame.alpha * (edge.alpha ?? 1);
    const trail = edge.trail ?? 0;

    const strokeLine = (color: string, width: number, opacity: number) => {
      ctx.globalAlpha = opacity;
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(head[0], head[1]);
      ctx.bezierCurveTo(head[2], head[3], head[4], head[5], lineX, lineY);
      ctx.stroke();
    };
    const fillArrow = (color: string, opacity: number) => {
      ctx.globalAlpha = opacity;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(endX - ux * ARROW + uy * ARROW * 0.45, endY - uy * ARROW - ux * ARROW * 0.45);
      ctx.lineTo(endX - ux * ARROW - uy * ARROW * 0.45, endY - uy * ARROW + ux * ARROW * 0.45);
      ctx.closePath();
      ctx.fill();
    };

    if (trail < 1) strokeLine(MAP_COLORS.edge, 1, alpha);
    if (trail > 0) strokeLine(MAP_COLORS.accent, 1.5, alpha * trail);
    if (!grown) continue;
    if (trail < 1) fillArrow(MAP_COLORS.arrow, alpha);
    if (trail > 0) fillArrow(MAP_COLORS.accent, alpha * trail);
  }
};

const drawNode = (ctx: CanvasRenderingContext2D, node: FrameNode, frameAlpha: number): void => {
  if (node.r <= 0) return;
  ctx.globalAlpha = frameAlpha * (node.alpha ?? 1);
  switch (node.glyph) {
    case 'healthy':
      ctx.fillStyle = MAP_COLORS.node;
      fillCircle(ctx, node.x, node.y, node.r);
      return;
    case 'broken':
      ctx.fillStyle = MAP_COLORS.broken;
      fillCircle(ctx, node.x, node.y, node.r);
      return;
    case 'redirect':
      ringCircle(ctx, node, MAP_COLORS.redirect, 1.6);
      return;
    case 'fetching':
      ringCircle(ctx, node, MAP_COLORS.accent, 1.4);
      return;
    case 'queued':
    case 'skipped':
      ringCircle(ctx, node, MAP_COLORS.queued, 1.2);
  }
};

const DIMMED_LABEL_ALPHA = 0.5;

type Box = [left: number, top: number, right: number, bottom: number];

const overlaps = (a: Box, b: Box): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

const distanceTo = (box: Box, x: number, y: number): number =>
  Math.hypot(Math.max(box[0] - x, 0, x - box[2]), Math.max(box[1] - y, 0, y - box[3]));

const inside = (inner: Box, outer: Box): boolean =>
  inner[0] >= outer[0] && inner[1] >= outer[1] && inner[2] <= outer[2] && inner[3] <= outer[3];

const fitText = (ctx: CanvasRenderingContext2D, text: string, room: number): string => {
  if (ctx.measureText(text).width <= room) return text;
  const wholeCharacters = Array.from(text);
  let end = wholeCharacters.length - 1;
  while (end > 1 && ctx.measureText(`${wholeCharacters.slice(0, end).join('')}…`).width > room) end--;
  return `${wholeCharacters.slice(0, end).join('')}…`;
};

const drawLabels = (ctx: CanvasRenderingContext2D, frame: GraphFrame, visible: Box): void => {
  const size = frame.labelSize;
  const halo = size * 0.18;
  ctx.lineJoin = 'round';
  ctx.lineWidth = halo * 2;
  const drawPriority = (label: FrameLabel) => {
    if (label.hovered) return 102;
    if (label.isStartLabel && label.alpha >= DIMMED_LABEL_ALPHA) return 101;
    return Math.round(label.alpha * 100);
  };
  const ordered = [...frame.labels].sort((a, b) => drawPriority(b) - drawPriority(a));
  const pages = frame.nodes.map(({ x, y, r, labelClearance = r }) => ({ x, y, r: labelClearance }));
  const pagesUnder = (box: Box) => pages.filter(({ x, y, r }) => distanceTo(box, x, y) < r + halo);
  const placed: Box[] = [];
  for (const label of ordered) {
    if (label.alpha <= 0) continue;
    ctx.font = `${label.isStartLabel ? 600 : 500} ${size}px ${LABEL_FONT}`;
    const top = label.y - size * 0.75;
    const bottom = label.y + size * 0.2;
    let text = label.text;
    if (label.isStartLabel) {
      const inWay = label.overPageAlpha ? [] : pagesUnder([label.x, top, label.x + ctx.measureText(text).width, bottom]);
      const end = Math.min(visible[2], ...inWay.map(({ x, r }) => x - r));
      text = fitText(ctx, text, end - label.x - size * 0.6);
    }
    const width = ctx.measureText(text).width;
    const left = label.anchor === 'end' ? label.x - width : label.x;
    const inkBox: Box = [left - size * 0.2, top, left + width + size * 0.2, bottom];
    if (label.isStartLabel && !inside(inkBox, visible)) continue;
    const alpha = pagesUnder([left, top, left + width, bottom]).length > 0 ? (label.overPageAlpha ?? 0) : label.alpha;
    if (alpha <= 0 || placed.some((p) => overlaps(inkBox, p))) continue;
    placed.push(inkBox);

    ctx.globalAlpha = frame.alpha * alpha;
    ctx.textAlign = label.anchor === 'end' ? 'right' : 'left';
    ctx.strokeStyle = MAP_COLORS.canvas;
    ctx.strokeText(text, label.x, label.y);
    ctx.fillStyle = label.isStartLabel ? MAP_COLORS.ink : MAP_COLORS.label;
    ctx.fillText(text, label.x, label.y);
  }
};

const fillCircle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

const strokeCircle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
};

const ringCircle = (ctx: CanvasRenderingContext2D, node: FrameNode, color: string, width: number): void => {
  ctx.fillStyle = MAP_COLORS.white;
  fillCircle(ctx, node.x, node.y, node.r);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  strokeCircle(ctx, node.x, node.y, node.r);
};
