export type CrawlStatus = 'idle' | 'crawling' | 'paused' | 'complete';

export type NodeStatus =
  | 'queued'
  | 'pending'
  | 'healthy'
  | 'redirect'
  | 'broken'
  | 'blocked'
  | 'skipped';

export type ResourceType = 'page' | 'script' | 'stylesheet' | 'image' | 'media' | 'font' | 'other';

interface RedirectHop {
  url: string;
  status: number;
}

export interface CrawlNode {
  id: string;
  url: string;
  status: NodeStatus;
  httpStatus: number | null;
  responseTime: number | null;
  contentType: string | null;
  resourceType: ResourceType;
  depth: number;
  inbound: string[];
  outbound: string[];
  redirects: RedirectHop[];
  finalUrl: string | null;
  error: string | null;
  headers: Record<string, string> | null;
  parentId: string | null;
  recheck?: 'checking' | 'answered' | 'failed';
  keptEarlierResult?: boolean;
}

export interface RunControls {
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

export interface RecheckProgress {
  pages: number;
  answered: number;
  fixed: number;
  couldntCheck: number;
}

export interface CrawlEdge {
  source: string;
  target: string;
  sourceElement: string;
  words: string | null;
  linkCount: number;
}

export interface ProxyResponse {
  status: number;
  headers: Record<string, string>;
  responseTime: number;
  body: string | null;
  finalUrl: string | null;
  redirects: RedirectHop[];
  error?: string;
}
