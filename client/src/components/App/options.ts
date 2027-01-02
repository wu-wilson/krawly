import type { FilterTab } from '../UI/FilterTabs';
import type { CrawlStats, FilterState } from '../../store/filters';
import type { AppView } from '../../store/urlState';

export const VIEW_OPTIONS: Array<{ value: AppView; label: string }> = [
  { value: 'graph', label: 'Graph' },
  { value: 'report', label: 'Report' },
];

export const STATUS_OPTIONS: Array<{ value: FilterState['statusFilter']; label: string; count: keyof CrawlStats }> = [
  { value: 'all', label: 'All', count: 'total' },
  { value: 'broken', label: 'Broken', count: 'broken' },
  { value: 'redirects', label: 'Redirects', count: 'redirects' },
  { value: 'slow', label: 'Slow', count: 'slow' },
];

export const statusTabs = (stats: CrawlStats): FilterTab<FilterState['statusFilter']>[] =>
  STATUS_OPTIONS.map(({ value, label, count }) => ({ value, label, count: stats[count], alarm: value === 'broken' }));

export const TYPE_NOUNS: Record<FilterState['typeFilter'], string> = {
  all: 'pages',
  pages: 'pages',
  scripts: 'scripts',
  styles: 'stylesheets',
  images: 'images',
  other: 'other files',
};

export const TYPE_OPTIONS: Array<{ value: FilterState['typeFilter']; label: string }> = [
  { value: 'all', label: 'All types' },
  { value: 'pages', label: 'Pages' },
  { value: 'scripts', label: 'Scripts' },
  { value: 'styles', label: 'Stylesheets' },
  { value: 'images', label: 'Images' },
  { value: 'other', label: 'Other' },
];
