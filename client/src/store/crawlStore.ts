import { create } from 'zustand';
import { shallow } from 'zustand/shallow';

import { DEFAULT_FILTER, EMPTY_STATS, computeStats, filterNodes, recheckProgress } from './filters';

import { crawlScope } from '../engine/scope';
import { URL_PARAMS, readUrlState } from '../utils/urlState';

import type { CrawlEdge, CrawlNode, CrawlStatus, RecheckProgress } from '../engine/types';
import type { CrawlStats, FilterState } from './filters';

export type AppView = 'graph' | 'report';

export const DEFAULT_VIEW: AppView = 'graph';

export type EndReason = 'finished' | 'stopped';

interface CrawlState {
  status: CrawlStatus;
  nodes: Map<string, CrawlNode>;
  edges: Map<string, CrawlEdge>;
  stats: CrawlStats;
  selectedNodeId: string | null;
  filter: FilterState;
  view: AppView;
  startUrl: string | null;
  rootId: string | null;
  startTime: number | null;
  endTime: number | null;
  pausedMs: number;
  pausedAt: number | null;
  endReason: EndReason | null;
  crawlEndReason: EndReason | null;
  firstLeftOutUrl: string | null;
  recheckIds: string[] | null;
}

interface CrawlActions {
  beginCrawl: (url: string) => void;
  beginRecheck: (ids: string[]) => void;
  pauseCrawl: () => void;
  resumeCrawl: () => void;
  stopCrawl: () => void;
  completeCrawl: () => void;
  resetCrawl: () => void;
  addNode: (node: CrawlNode) => void;
  updateNode: (id: string, updates: Partial<CrawlNode>) => void;
  addEdge: (edge: CrawlEdge) => void;
  selectNode: (id: string | null) => void;
  setFilter: (filter: Partial<FilterState>) => void;
  clearFilters: () => void;
  setView: (view: AppView) => void;
  setFirstLeftOut: (url: string) => void;
}

type CrawlStore = CrawlState & CrawlActions;

export const edgeKey = (source: string, target: string): string => `${source}->${target}`;

export const selectRoot = (state: CrawlStore): CrawlNode | undefined =>
  state.rootId ? state.nodes.get(state.rootId) : undefined;

export const selectRootFailed = (state: CrawlStore): boolean => {
  const rootStatus = selectRoot(state)?.status;
  return state.status === 'complete' && (rootStatus === 'broken' || rootStatus === 'blocked');
};

export const selectScopeUrl = (state: CrawlStore): string => {
  const root = selectRoot(state);
  return root ? crawlScope(root) : '';
};

export const selectRecheck = (state: CrawlStore): RecheckProgress | null =>
  state.recheckIds && recheckProgress(state.nodes, state.recheckIds);

export const selectNoMatches = (state: CrawlStore): boolean =>
  state.nodes.size > 0 && filterNodes(state.nodes, state.filter).length === 0;

export const selectUrlSearch = (state: CrawlStore): string => {
  if (!state.startUrl) return '';
  const { view, filter } = state;
  const params = new URLSearchParams({ [URL_PARAMS.startUrl]: state.startUrl });
  if (view !== DEFAULT_VIEW) params.set(URL_PARAMS.view, view);
  if (filter.statusFilter !== DEFAULT_FILTER.statusFilter) params.set(URL_PARAMS.status, filter.statusFilter);
  if (filter.typeFilter !== DEFAULT_FILTER.typeFilter) params.set(URL_PARAMS.type, filter.typeFilter);
  if (filter.search.trim()) params.set(URL_PARAMS.search, filter.search.trim());
  return params.toString();
};

const initialUrlState = readUrlState();

const idleCrawl = (): Omit<CrawlState, 'filter' | 'view'> => ({
  status: 'idle',
  nodes: new Map(),
  edges: new Map(),
  stats: EMPTY_STATS,
  selectedNodeId: null,
  startUrl: null,
  rootId: null,
  startTime: null,
  endTime: null,
  pausedMs: 0,
  pausedAt: null,
  endReason: null,
  crawlEndReason: null,
  firstLeftOutUrl: null,
  recheckIds: null,
});

export const useCrawlStore = create<CrawlStore>((set, get) => {
  let pendingFlush = false;

  const scheduleFlush = () => {
    if (pendingFlush) return;
    pendingFlush = true;
    queueMicrotask(() => {
      pendingFlush = false;
      const state = get();
      const nodes = new Map(state.nodes);
      const stats = computeStats(nodes);
      set({ nodes, stats: shallow(stats, state.stats) ? state.stats : stats });
    });
  };

  const closePause = (state: CrawlStore, now: number): Pick<CrawlStore, 'pausedMs' | 'pausedAt'> => ({
    pausedMs: state.pausedMs + (state.pausedAt !== null ? now - state.pausedAt : 0),
    pausedAt: null,
  });

  const endCrawl = (reason: EndReason) => {
    const state = get();
    if (state.status !== 'crawling' && state.status !== 'paused') return;
    const now = Date.now();
    const crawlEndReason = state.crawlEndReason ?? reason;
    set({ status: 'complete', endTime: now, endReason: reason, crawlEndReason, ...closePause(state, now) });
  };

  const resetCrawl = () => set(idleCrawl());

  const dropPreviousAnswers = (ids: string[]) => {
    for (const id of ids) get().updateNode(id, { recheck: undefined });
  };

  return {
    ...idleCrawl(),
    filter: { ...DEFAULT_FILTER, ...initialUrlState.filter },
    view: initialUrlState.view ?? DEFAULT_VIEW,

    beginCrawl: (url: string) => {
      resetCrawl();
      set({ status: 'crawling', startUrl: url, startTime: Date.now() });
    },

    beginRecheck: (ids: string[]) => {
      dropPreviousAnswers(ids);
      set({ status: 'crawling', recheckIds: ids });
    },

    pauseCrawl: () => {
      if (get().status !== 'crawling') return;
      set({ status: 'paused', pausedAt: Date.now() });
    },

    resumeCrawl: () => {
      const state = get();
      if (state.status !== 'paused') return;
      set({ status: 'crawling', ...closePause(state, Date.now()) });
    },

    stopCrawl: () => endCrawl('stopped'),

    completeCrawl: () => endCrawl('finished'),

    resetCrawl,

    addNode: (node: CrawlNode) => {
      get().nodes.set(node.id, node);
      if (node.parentId === null) set({ rootId: node.id });
      scheduleFlush();
    },

    updateNode: (id: string, updates: Partial<CrawlNode>) => {
      const nodes = get().nodes;
      const existing = nodes.get(id);
      if (!existing) return;
      nodes.set(id, { ...existing, ...updates });
      scheduleFlush();
    },

    addEdge: (edge: CrawlEdge) => {
      const { nodes, edges, updateNode } = get();
      const target = nodes.get(edge.target);
      const key = edgeKey(edge.source, edge.target);
      if (!target || edges.has(key)) return;
      edges.set(key, edge);
      updateNode(edge.target, { inbound: [...target.inbound, edge.source] });
    },

    selectNode: (id: string | null) => set({ selectedNodeId: id }),

    setFilter: (filter: Partial<FilterState>) => set((state) => ({ filter: { ...state.filter, ...filter } })),

    clearFilters: () => set({ filter: DEFAULT_FILTER }),

    setView: (view: AppView) => set({ view }),

    setFirstLeftOut: (url: string) => set({ firstLeftOutUrl: url }),
  };
});
