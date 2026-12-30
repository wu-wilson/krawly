import { STATUS_FILTERS, TYPE_FILTERS } from '../store/filters';

import { toCrawlUrl } from '../engine/urlUtils';

import type { AppView } from '../store/crawlStore';
import type { FilterState } from '../store/filters';

export const URL_PARAMS = { startUrl: 'u', view: 'view', status: 'status', type: 'type', search: 'q' } as const;

interface UrlState {
  startUrl: string | null;
  rejectedAddress?: string;
  view?: AppView;
  filter: Partial<FilterState>;
}

const VIEWS: readonly AppView[] = ['graph', 'report'];

const pick = <T extends string>(options: readonly T[], value: string | null): T | undefined =>
  options.find((option) => option === value);

export const readUrlState = (): UrlState => {
  const params = new URLSearchParams(window.location.search);
  const address = params.get(URL_PARAMS.startUrl)?.trim();
  const startUrl = address ? toCrawlUrl(address) : null;
  if (!startUrl) return { startUrl: null, rejectedAddress: address, filter: {} };

  const filter: Partial<FilterState> = {};

  const statusFilter = pick(STATUS_FILTERS, params.get(URL_PARAMS.status));
  if (statusFilter) filter.statusFilter = statusFilter;
  const typeFilter = pick(TYPE_FILTERS, params.get(URL_PARAMS.type));
  if (typeFilter) filter.typeFilter = typeFilter;
  const search = params.get(URL_PARAMS.search);
  if (search) filter.search = search;

  return { startUrl, view: pick(VIEWS, params.get(URL_PARAMS.view)), filter };
};
