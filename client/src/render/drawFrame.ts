import { MAP_COLORS } from './colors';
import { cutCubic } from './cubic';
import { NODE_R, START_RING_R } from './motion';

import type { FrameLabel, FrameNode, GraphFrame, NodeGlyph, ViewTransform } from './frame';

const ARROW = 5;
const PULSE_R = 2.2;
const PULSE_HALO_R = 5;
const GRID_SPACING = 22;
// Below this many pixels apart the grid would crowd into a texture, so it thins to every other dot.
const GRID_MIN_SPACING = 14;
const LABEL_FONT = '"Instrument Sans", system-ui, -apple-system, sans-serif';

// Problems paint last so they're never covered by a neighbour.
const GLYPH_ORDER: Record<NodeGlyph, number> = { skipped: 0, queued: 1, fetching: 2, healthy: 3, redirect: 4, broken: 5 };

// One grid dot, drawn once and repeated as a pattern. Rebuilt only when the dot's size changes.
let gridTile: { canvas: HTMLCanvasElement; size: number; radius: number } | null = null;

/**
 * Draw one frame of a crawl map. Clears the canvas, then paints the dot grid when `frame.grid` is set and leaves
 * it transparent otherwise, so a caller's own backdrop shows through.
 * @param ctx - 2D context of the target canvas
 * @param frame - What to draw
 * @param view - Map-to-screen transform in CSS pixels
 * @param dpr - Device pixel ratio the canvas backing store was sized for
 * @param uncovered - Size of the canvas left uncovered by the details, in CSS pixels; the start label stays inside it
 */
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

  const nodes = [...frame.nodes].sort((a, b) => GLYPH_ORDER[a.glyph] - GLYPH_ORDER[b.glyph]);
  for (const node of nodes) drawNode(ctx, node, frame.alpha);

  ctx.strokeStyle = MAP_COLORS.accent;
  for (const { x, y, alpha } of frame.selectionRings) {
    ctx.globalAlpha = frame.alpha * alpha;
    ctx.lineWidth = 1.5;
    strokeCircle(ctx, x, y, NODE_R + 5);
    ctx.globalAlpha = frame.alpha * alpha * 0.22;
    ctx.lineWidth = 1;
    strokeCircle(ctx, x, y, NODE_R + 11);
  }

  const { k, x, y } = view;
  drawLabels(ctx, frame, [-x / k, -y / k, (uncovered.width - x) / k, (uncovered.height - y) / k]);
  ctx.globalAlpha = 1;
};

/**
 * Paint the canvas color and a dot grid fixed to map positions, so the backdrop pans and zooms with the map. Drawn
 * in device pixels as one repeating pattern.
 * @param ctx - Canvas context, in device pixels
 * @param view - Map-to-screen transform in CSS pixels
 * @param dpr - Device pixel ratio
 */
const drawGrid = (ctx: CanvasRenderingContext2D, view: ViewTransform, dpr: number): void => {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = MAP_COLORS.canvas;
  ctx.fillRect(0, 0, width, height);

  let spacing = GRID_SPACING * view.k * dpr;
  while (spacing < GRID_MIN_SPACING * dpr) spacing *= 2;
  const radius = Math.max(0.6, Math.min(1.4, view.k)) * dpr;

  // The tile is a whole number of pixels; the pattern's scale makes up the fraction so dots stay on the grid.
  const size = Math.max(1, Math.round(spacing));
  const scale = spacing / size;
  const tileRadius = Math.round((radius / scale) * 20) / 20;
  if (!gridTile || gridTile.size !== size || gridTile.radius !== tileRadius) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const tile = canvas.getContext('2d');
    if (!tile) return;
    tile.fillStyle = MAP_COLORS.grid;
    tile.beginPath();
    tile.arc(size / 2, size / 2, tileRadius, 0, Math.PI * 2);
    tile.fill();
    gridTile = { canvas, size, radius: tileRadius };
  }

  const pattern = ctx.createPattern(gridTile.canvas, 'repeat');
  if (!pattern) return;
  const offsetX = (((view.x * dpr) % spacing) + spacing) % spacing;
  const offsetY = (((view.y * dpr) % spacing) + spacing) % spacing;
  pattern.setTransform(new DOMMatrix([scale, 0, 0, scale, offsetX - spacing / 2, offsetY - spacing / 2]));
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
};

/**
 * Draw links growing from their parents, each finished with a solid arrowhead it stops under. A link on the
 * selected page's path fades the accent in over its plain colors.
 * @param ctx - Canvas context, in map units
 * @param frame - Frame to draw
 */
const drawEdges = (ctx: CanvasRenderingContext2D, frame: GraphFrame): void => {
  // Trail lines go last so the selected path sits on top of everything it crosses.
  const ordered = frame.edges.some((edge) => edge.trail) ? [...frame.edges].sort((a, b) => (a.trail ?? 0) - (b.trail ?? 0)) : frame.edges;
  for (const edge of ordered) {
    if (edge.grow <= 0) continue;
    const { head, tangent } = cutCubic(edge.curve, edge.grow * edge.stop);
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

    // The wider accent line covers the plain one, so the plain one only shows while the accent fades.
    if (trail < 1) strokeLine(MAP_COLORS.edge, 1, alpha);
    if (trail > 0) strokeLine(MAP_COLORS.accent, 1.5, alpha * trail);
    if (!grown) continue;
    if (trail < 1) fillArrow(MAP_COLORS.arrow, alpha);
    if (trail > 0) fillArrow(MAP_COLORS.accent, alpha * trail);
  }
};

/**
 * Draw a node: healthy and broken pages are solid; redirects, unresolved, and skipped pages are white with a colored ring.
 * @param ctx - Canvas context, in map units
 * @param node - Node to draw
 * @param frameAlpha - The whole frame's opacity
 */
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

// Once a filter dims the start page's label below this, it gives way to brighter labels.
const DIMMED_LABEL_ALPHA = 0.5;

// An extent in map units: left, top, right, bottom.
type Box = [number, number, number, number];

/**
 * Check whether two boxes overlap.
 * @param a - One box
 * @param b - The other box
 * @returns True when they share any area
 */
const overlaps = (a: Box, b: Box): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/**
 * Check whether one box lies wholly inside another.
 * @param inner - The box that should fit
 * @param outer - The box it should fit in
 * @returns True when no edge of `inner` passes `outer`
 */
const inside = (inner: Box, outer: Box): boolean =>
  inner[0] >= outer[0] && inner[1] >= outer[1] && inner[2] <= outer[2] && inner[3] <= outer[3];

/**
 * Shorten text with an ellipsis until it fits.
 * @param ctx - Canvas context, with the label's font set
 * @param text - Label text
 * @param room - Width available, in map units
 * @returns The text, or as much of it as fits followed by "…"
 */
const fitText = (ctx: CanvasRenderingContext2D, text: string, room: number): string => {
  if (ctx.measureText(text).width <= room) return text;
  // Cut between whole characters, since one such as an emoji takes two code units.
  const chars = Array.from(text);
  let end = chars.length - 1;
  while (end > 1 && ctx.measureText(`${chars.slice(0, end).join('')}…`).width > room) end--;
  return `${chars.slice(0, end).join('')}…`;
};

/**
 * Draw labels on a halo of the canvas color, so they stay legible where they cross a line.
 * @param ctx - Canvas context, in map units
 * @param frame - Frame whose labels to draw
 * @param visible - The visible map, in map units
 */
const drawLabels = (ctx: CanvasRenderingContext2D, frame: GraphFrame, visible: Box): void => {
  const size = frame.labelSize;
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.36;
  // A hovered label draws first, then the start page's unless it's dimmed, then the rest, brightest first (ranked 0 to
  // 100). A label that would overlap one already drawn is left out, and the stable sort keeps equal ranks in order.
  const rank = (label: FrameLabel) => {
    if (label.hovered) return 102;
    if (label.emphasis && label.alpha >= DIMMED_LABEL_ALPHA) return 101;
    return Math.round(label.alpha * 100);
  };
  const ordered = [...frame.labels].sort((a, b) => rank(b) - rank(a));
  const pages = frame.nodes.map(({ x, y, r }): Box => [x - r, y - r, x + r, y + r]);
  const placed: Box[] = [];
  for (const label of ordered) {
    if (label.alpha <= 0) continue;
    ctx.font = `${label.emphasis ? 600 : 500} ${size}px ${LABEL_FONT}`;
    const top = label.y - size * 0.75;
    const bottom = label.y + size * 0.2;
    let text = label.text;
    if (label.emphasis) {
      // The start page's label sits to its right, so it's cut short of the visible map's right edge, or of the first page
      // in its way unless it may cover one.
      const inWay = label.overPageAlpha ? [] : pages.filter((page) => overlaps(page, [label.x, top, visible[2], bottom]));
      const end = Math.min(visible[2], ...inWay.map((page) => page[0]));
      text = fitText(ctx, text, end - label.x - size * 0.6);
    }
    const width = ctx.measureText(text).width;
    const left = label.anchor === 'end' ? label.x - width : label.x;
    // Roughly the label's ink; the halo pads it sideways.
    const box: Box = [left - size * 0.2, top, left + width + size * 0.2, bottom];
    // The start page's label draws whole or not at all, so one the view has pushed past an edge is left out.
    if (label.emphasis && !inside(box, visible)) continue;
    // A label over a page would hide it, so there it shows only as much as `overPageAlpha` allows.
    const alpha = pages.some((page) => overlaps(box, page)) ? (label.overPageAlpha ?? 0) : label.alpha;
    if (alpha <= 0 || placed.some((p) => overlaps(box, p))) continue;
    placed.push(box);

    ctx.globalAlpha = frame.alpha * alpha;
    ctx.textAlign = label.anchor === 'end' ? 'right' : 'left';
    ctx.strokeStyle = MAP_COLORS.canvas;
    ctx.strokeText(text, label.x, label.y);
    ctx.fillStyle = label.emphasis ? MAP_COLORS.ink : MAP_COLORS.label;
    ctx.fillText(text, label.x, label.y);
  }
};

// Circle primitives for the glyphs. A ringed node is a white disc with a colored stroke.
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
