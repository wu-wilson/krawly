import { describeStatus, responseMs } from '../engine/statusText';

import type { CrawlEdge, CrawlNode } from '../engine/types';

const UTF8_BOM_FOR_SPREADSHEETS = '\uFEFF';

const triggerDownload = (filename: string, content: string, mimeType: string): void => {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  const revokeOnceDownloadStarts = () => URL.revokeObjectURL(url);
  setTimeout(revokeOnceDownloadStarts, 0);
};

const escapeCsvValue = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

export const exportCsv = (nodes: CrawlNode[]): void => {
  const headers = ['URL', 'Status', 'HTTP Code', 'Reason', 'Response Time (ms)', 'Type', 'Depth', 'Links Found', 'Redirects', 'Error'];
  const rows = nodes.map((node) => {
    const status = describeStatus(node);
    return [
      escapeCsvValue(node.url),
      node.status,
      status.code ?? '',
      escapeCsvValue(status.reason),
      responseMs(node) ?? '',
      node.resourceType,
      node.depth,
      node.outbound.length,
      escapeCsvValue(node.redirects.map((hop) => `${hop.status} ${hop.url}`).join(' | ')),
      escapeCsvValue(node.error ?? ''),
    ];
  });

  const csv = [headers, ...rows].map((row) => row.join(',')).join('\r\n');
  triggerDownload('krawly-export.csv', `${UTF8_BOM_FOR_SPREADSHEETS}${csv}`, 'text/csv;charset=utf-8');
};

export const exportJson = (nodes: CrawlNode[], edges: CrawlEdge[]): void => {
  const data = { nodes, edges, exportedAt: new Date().toISOString() };
  triggerDownload('krawly-export.json', JSON.stringify(data, null, 2), 'application/json');
};
