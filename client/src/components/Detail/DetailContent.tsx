import React from 'react';

import { Disclosure } from '../UI/Disclosure';
import { FOCUS_RING_INSET } from '../UI/styles';
import { DetailActions } from './DetailActions';
import { DetailHeader } from './DetailHeader';
import { LinkRows } from './LinkRows';
import { PathTrail } from './PathTrail';
import { RedirectChain } from './RedirectChain';

import { COARSE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';

import { clicksFromStart, plural, typeLabel } from '../../engine/statusText';

import type { CrawlNode } from '../../engine/types';

export type DetailLayout = 'panel' | 'sheet';

interface DetailContentProps {
  node: CrawlNode;
  scopeHost: string;
  layout: DetailLayout;
  detailsRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  onCheckAgain: (pages: CrawlNode[]) => void;
}

export const DetailContent = React.memo<DetailContentProps>(({ node, scopeHost, layout, detailsRef, onClose, onCheckAgain }) => {
  const coarsePointer = useMediaQuery(COARSE_QUERY);
  const sheet = layout === 'sheet';
  const touch = sheet || coarsePointer;

  const rows: Array<[string, string]> = [['Type', typeLabel(node.resourceType)], ['Depth', clicksFromStart(node.depth)]];
  if (node.contentType) rows.push(['Content type', node.contentType.split(';')[0]]);

  return (
    <div className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${FOCUS_RING_INSET}`}>
      <div className={`min-h-24 flex-1 scroll-py-1 overflow-y-auto ${FOCUS_RING_INSET}`}>
        <DetailHeader node={node} scopeHost={scopeHost} layout={layout} touch={touch} onClose={onClose} />

        <div className={sheet ? 'px-4 pb-3 pt-0.5' : 'px-5 pb-5 pt-1'}>
          <dl>
            {rows.map(([label, value], i) => (
              <div
                key={label}
                className={`flex min-h-9 items-center justify-between gap-x-4 max-xs:flex-wrap ${sheet ? 'text-13' : 'text-12.5'} ${i < rows.length - 1 ? 'border-b border-line-soft' : ''}`}
              >
                <dt className="flex-none text-ink-3">{label}</dt>
                <dd className="truncate tabular-nums text-ink">{value}</dd>
              </div>
            ))}
          </dl>

          {node.redirects.length > 0 && (
            <Section title="Redirects">
              <RedirectChain node={node} scopeHost={scopeHost} />
            </Section>
          )}

          {node.depth > 0 && (
            <Section title="Path from your start page">
              <PathTrail node={node} scopeHost={scopeHost} touch={touch} />
            </Section>
          )}

          {node.inbound.length > 0 && (
            <Section title={`Linked from ${plural(node.inbound.length, 'page')}`}>
              <LinkRows ids={node.inbound} scopeHost={scopeHost} wordsTo={node.status === 'broken' ? node.id : undefined} />
            </Section>
          )}

          <div className="mt-3.5">
            {node.outbound.length > 0 && (
              <Disclosure title={`Links on this page (${node.outbound.length})`}>
                <LinkRows ids={node.outbound} scopeHost={scopeHost} />
              </Disclosure>
            )}
            {node.headers && Object.keys(node.headers).length > 0 && (
              <Disclosure title="Response headers">
                <dl className="flex flex-col gap-1.5 pb-1">
                  {Object.entries(node.headers).map(([key, value]) => (
                    <div key={key} className="text-12 leading-snug">
                      <dt className="text-ink-3">{key}</dt>
                      <dd className="break-all text-ink-2">{value}</dd>
                    </div>
                  ))}
                </dl>
              </Disclosure>
            )}
          </div>
        </div>
      </div>

      <DetailActions node={node} layout={layout} touch={touch} detailsRef={detailsRef} onCheckAgain={onCheckAgain} />
    </div>
  );
});

DetailContent.displayName = 'DetailContent';

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

const Section: React.FC<SectionProps> = ({ title, children }) => (
  <section>
    <h3 className="mb-1.5 mt-4.5 text-12 font-medium text-ink-3">{title}</h3>
    {children}
  </section>
);
