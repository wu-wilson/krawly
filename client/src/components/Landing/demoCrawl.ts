import { EMPTY_STATS } from '../../store/filters';

import { CRAWL_LIMITS, SLOW_RESPONSE_MS } from '../../engine/limits';
import { BASE_RINGS, MAX_STRETCH } from '../../graph/layout';
import { bowedLink, pointOnCubic } from '../../render/cubic';
import { labelPlacement, startLabelPlacement } from '../../render/labels';
import { MOTION, clamp01, easeInOutQuad, edgeGrow, edgeStop, labelFade, nodeRadius, rippleAt } from '../../render/motion';

import type { Cubic, FrameEdge, FrameLabel, FrameNode, FramePulse, FrameRipple, GraphFrame } from '../../render/frame';
import type { CrawlStats } from '../../store/filters';

type DemoStatus = 'healthy' | 'broken' | 'redirect';

interface DemoNode {
  x: number;
  y: number;
  status: DemoStatus;
  paceMs: number;
  responseMs: number;
  children: DemoNode[];
  inEdge: DemoEdge | null;
  appearAtMs: number;
  fetchAtMs: number;
  resolveAtMs: number;
}

interface DemoEdge {
  curve: Cubic;
  childEdgeAt: number;
  child: DemoNode;
}

interface DemoLabel {
  text: string;
  node: DemoNode;
  angle: number | null;
}

interface DemoCrawl {
  nodes: DemoNode[];
  edges: DemoEdge[];
  labels: DemoLabel[];
  root: DemoNode;
  extent: { width: number; height: number };
  endMs: number;
  loopMs: number;
  restFromMs: number;
  restUntilMs: number;
}

export interface DemoSnapshot {
  frame: GraphFrame;
  stats: CrawlStats;
  crawling: boolean;
  crawlSeconds: number;
  loaderOpacity: number;
}

export const DEMO_HOST = 'example.com';

export const DEMO_VIEW = { width: 1200, height: 640, cx: 600, cy: 320 } as const;

const COMPACT_EXTENT = 480;

const HOLD_MS = 7000;
const FADE_MS = 700;
const LOADER_FADE_MS = 600;

const HUBS: Array<{ key: string; pages: Array<{ status?: DemoStatus; leaves: DemoStatus[] }> }> = [
  {
    key: 'changelog',
    pages: [
      { status: 'redirect', leaves: ['healthy', 'healthy'] },
      { leaves: [] },
      { leaves: ['healthy'] },
    ],
  },
  {
    key: 'api',
    pages: [
      { leaves: ['healthy'] },
      { leaves: ['healthy', 'healthy'] },
      { leaves: ['healthy'] },
      { status: 'broken', leaves: [] },
    ],
  },
  {
    key: 'pricing',
    pages: [
      { status: 'redirect', leaves: ['healthy'] },
      { leaves: ['healthy'] },
    ],
  },
  {
    key: 'about',
    pages: [
      { leaves: [] },
      { leaves: ['healthy'] },
      { leaves: ['healthy'] },
    ],
  },
  {
    key: 'docs',
    pages: [
      { leaves: ['healthy', 'healthy'] },
      { leaves: ['healthy'] },
      { leaves: ['healthy', 'broken'] },
      { leaves: ['healthy'] },
    ],
  },
  {
    key: 'blog',
    pages: [
      { leaves: ['healthy'] },
      { leaves: ['healthy', 'healthy'] },
      { status: 'broken', leaves: [] },
    ],
  },
];

const PAGE_GAP_DEG = 14;
const LEAF_GAP_DEG = 6;

export const buildDemoCrawl = (compact: boolean): DemoCrawl => {
  const stretch = compact ? 1 : MAX_STRETCH;
  let seed = 20261005;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const randomMs = (): number => Math.round(40 + Math.pow(rnd(), 2.2) * 880);
  const rad = (deg: number): number => (deg * Math.PI) / 180;
  const polar = (deg: number, depth: number): { x: number; y: number } => ({
    x: DEMO_VIEW.cx + Math.cos(rad(deg)) * BASE_RINGS[depth] * stretch,
    y: DEMO_VIEW.cy + Math.sin(rad(deg)) * BASE_RINGS[depth],
  });

  const nodes: DemoNode[] = [];
  const edges: DemoEdge[] = [];
  const add = (x: number, y: number, status: DemoStatus, paceMs: number): DemoNode => {
    const node: DemoNode = { x, y, status, paceMs, responseMs: paceMs * 2, children: [], inEdge: null, appearAtMs: 0, fetchAtMs: 0, resolveAtMs: 0 };
    nodes.push(node);
    return node;
  };
  const link = (a: DemoNode, b: DemoNode): void => {
    const edge: DemoEdge = { curve: bowedLink(a.x, a.y, b.x, b.y), childEdgeAt: edgeStop(Math.hypot(b.x - a.x, b.y - a.y)), child: b };
    edges.push(edge);
    b.inEdge = edge;
    a.children.push(b);
  };

  const root = add(DEMO_VIEW.cx, DEMO_VIEW.cy, 'healthy', 182);
  const labels: DemoLabel[] = [{ text: DEMO_HOST, node: root, angle: null }];

  HUBS.forEach((hub, i) => {
    const hubDeg = i * 60;
    const hp = polar(hubDeg, 1);
    const hubNode = add(hp.x, hp.y, 'healthy', randomMs());
    link(root, hubNode);
    labels.push({ text: `/${hub.key}`, node: hubNode, angle: rad(hubDeg) });

    hub.pages.forEach((page, j) => {
      const pageDeg = hubDeg + (j - (hub.pages.length - 1) / 2) * PAGE_GAP_DEG;
      const pp = polar(pageDeg, 2);
      const pageNode = add(pp.x, pp.y, page.status ?? 'healthy', randomMs());
      link(hubNode, pageNode);
      if (compact) return;
      page.leaves.forEach((leafStatus, k) => {
        const lp = polar(pageDeg + (k - (page.leaves.length - 1) / 2) * LEAF_GAP_DEG, 3);
        link(pageNode, add(lp.x, lp.y, leafStatus, randomMs()));
      });
    });
  });

  root.appearAtMs = 150;
  const waiting: Array<{ node: DemoNode; ready: number }> = [{ node: root, ready: root.appearAtMs }];
  const lanes: number[] = new Array(CRAWL_LIMITS.maxConcurrent).fill(0);
  while (waiting.length > 0) {
    waiting.sort((a, b) => a.ready - b.ready);
    const next = waiting.shift();
    if (!next) break;
    lanes.sort((a, b) => a - b);
    const node = next.node;
    node.fetchAtMs = Math.max(lanes[0], next.ready);
    node.resolveAtMs = node.fetchAtMs + 260 + node.paceMs * 0.35;
    lanes[0] = node.resolveAtMs;
    node.children.forEach((child, k) => {
      child.appearAtMs = node.resolveAtMs + 40 + k * 60;
      waiting.push({ node: child, ready: child.appearAtMs + MOTION.grow });
    });
  }

  const endMs = nodes.reduce((latest, node) => Math.max(latest, node.resolveAtMs), 0);
  const loopMs = endMs + HOLD_MS;
  const restFromMs = endMs + Math.max(MOTION.ripple, MOTION.settle, MOTION.labelFade, LOADER_FADE_MS);
  const extent = compact ? { width: COMPACT_EXTENT, height: COMPACT_EXTENT } : { width: DEMO_VIEW.width, height: DEMO_VIEW.height };
  return { nodes, edges, labels, root, extent, endMs, loopMs, restFromMs, restUntilMs: loopMs - FADE_MS };
};

export const snapshotAt = (crawl: DemoCrawl, t: number, labelSize: number): DemoSnapshot => {
  const edges: FrameEdge[] = [];
  for (const edge of crawl.edges) {
    if (t >= edge.child.appearAtMs) edges.push({ curve: edge.curve, childEdgeAt: edge.childEdgeAt, grow: edgeGrow(t - edge.child.appearAtMs) });
  }

  const nodes: FrameNode[] = [];
  const pulses: FramePulse[] = [];
  const ripples: FrameRipple[] = [];
  const stats: CrawlStats = { ...EMPTY_STATS };

  for (const node of crawl.nodes) {
    if (t < node.appearAtMs) continue;
    stats.total += 1;

    if (t < node.resolveAtMs) {
      const fetching = t >= node.fetchAtMs;
      nodes.push({ x: node.x, y: node.y, r: nodeRadius(t - node.appearAtMs, null), glyph: fetching ? 'fetching' : 'queued' });
      if (fetching && node.inEdge) {
        const progress = easeInOutQuad(clamp01((t - node.fetchAtMs) / (node.resolveAtMs - node.fetchAtMs)));
        const [x, y] = pointOnCubic(node.inEdge.curve, progress * node.inEdge.childEdgeAt);
        pulses.push({ x, y });
      }
      continue;
    }

    if (node.responseMs >= SLOW_RESPONSE_MS) stats.slow += 1;
    if (node.status === 'broken') stats.broken += 1;
    if (node.status === 'redirect') stats.redirects += 1;
    nodes.push({ x: node.x, y: node.y, r: nodeRadius(t - node.appearAtMs, t - node.resolveAtMs), glyph: node.status });
    if (node.status !== 'healthy') {
      const ripple = rippleAt(node.x, node.y, t - node.resolveAtMs, node.status);
      if (ripple) ripples.push(ripple);
    }
  }

  const labels: FrameLabel[] = crawl.labels.map(({ text, node, angle }) => ({
    ...(angle === null ? startLabelPlacement(node.x, node.y, labelSize) : labelPlacement(node.x, node.y, angle, labelSize)),
    text,
    isStartLabel: angle === null,
    alpha: labelFade(t - node.resolveAtMs),
  }));

  const crawling = t < crawl.endMs;
  const alpha = t > crawl.restUntilMs ? (crawl.loopMs - t) / FADE_MS : 1;

  return {
    frame: {
      edges,
      nodes,
      pulses,
      ripples,
      labels,
      startRing: { x: crawl.root.x, y: crawl.root.y, alpha: labelFade(t - crawl.root.resolveAtMs) },
      selectionRings: [],
      grid: false,
      labelSize,
      alpha,
    },
    stats,
    crawling,
    crawlSeconds: crawl.endMs / 1000,
    loaderOpacity: (crawling ? 1 : 1 - clamp01((t - crawl.endMs) / LOADER_FADE_MS)) * 0.85,
  };
};
