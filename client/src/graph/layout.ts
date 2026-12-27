interface LayoutNode {
  id: string;
  parentId: string | null;
}

interface LayoutPoint {
  x: number;
  y: number;
  angle: number;
  depth: number;
}

export interface MapLayout {
  points: Map<string, LayoutPoint>;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

export const BASE_RINGS = [0, 125, 210, 282];

export const MAX_STRETCH = 1.75;

const MIN_RING_GAP = 60;
const MIN_NODE_GAP = 12;

export const stretchFor = (width: number, height: number): number =>
  height > 0 ? Math.max(1, Math.min(MAX_STRETCH, (width / height) * 0.93)) : 1;

export const layoutRadialTree = (nodes: Iterable<LayoutNode>, stretchX: number): MapLayout => {
  let rootId: string | null = null;
  const children = new Map<string, string[]>();
  for (const { id, parentId } of nodes) {
    if (parentId === null) {
      rootId = id;
      continue;
    }
    const siblings = children.get(parentId);
    if (siblings) siblings.push(id);
    else children.set(parentId, [id]);
  }

  const points = new Map<string, LayoutPoint>();
  const bounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  if (rootId === null) return { points, bounds };

  const leafCount = new Map<string, number>();
  const countLeaves = (id: string): number => {
    const kids = children.get(id) ?? [];
    const total = kids.length === 0 ? 1 : kids.reduce((sum, kid) => sum + countLeaves(kid), 0);
    leafCount.set(id, total);
    return total;
  };
  const leafAngle = (Math.PI * 2) / countLeaves(rootId);

  const angles = new Map<string, { angle: number; depth: number }>();
  const assign = (id: string, start: number, depth: number): void => {
    angles.set(id, { angle: start + ((leafCount.get(id) ?? 1) * leafAngle) / 2, depth });
    let cursor = start;
    for (const kid of children.get(id) ?? []) {
      assign(kid, cursor, depth + 1);
      cursor += (leafCount.get(kid) ?? 1) * leafAngle;
    }
  };
  const firstBranch = children.get(rootId)?.[0];
  assign(rootId, firstBranch ? -((leafCount.get(firstBranch) ?? 1) * leafAngle) / 2 : 0, 0);
  angles.set(rootId, { angle: 0, depth: 0 });

  const byDepth = new Map<number, number[]>();
  for (const { angle, depth } of angles.values()) {
    if (depth === 0) continue;
    const ring = byDepth.get(depth) ?? [];
    ring.push(angle);
    byDepth.set(depth, ring);
  }
  const maxDepth = Math.max(0, ...byDepth.keys());
  const radii = [0];
  for (let depth = 1; depth <= maxDepth; depth++) {
    const base = BASE_RINGS[depth] ?? 0;
    const ring = (byDepth.get(depth) ?? []).sort((a, b) => a - b);
    let needed = 0;
    if (ring.length > 1) {
      let tightest = Math.PI * 2;
      for (let i = 0; i < ring.length; i++) {
        const next = i === ring.length - 1 ? ring[0] + Math.PI * 2 : ring[i + 1];
        tightest = Math.min(tightest, next - ring[i]);
      }
      needed = MIN_NODE_GAP / tightest;
    }
    radii.push(Math.max(base, needed, radii[depth - 1] + MIN_RING_GAP));
  }

  for (const [id, { angle, depth }] of angles) {
    const r = radii[depth];
    const x = Math.cos(angle) * r * stretchX;
    const y = Math.sin(angle) * r;
    points.set(id, { x, y, angle, depth });
    bounds.minX = Math.min(bounds.minX, x);
    bounds.maxX = Math.max(bounds.maxX, x);
    bounds.minY = Math.min(bounds.minY, y);
    bounds.maxY = Math.max(bounds.maxY, y);
  }
  return { points, bounds };
};
