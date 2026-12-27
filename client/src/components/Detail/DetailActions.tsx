import React, { useEffect, useRef } from 'react';

import { Button, ButtonLink } from '../UI/Button';

import { useCopy } from '../../hooks/useCopy';
import { useCrawlStore } from '../../store/crawlStore';

import { ignoreSecondTapOnSomethingNew } from '../../utils/doubleTap';

import type { DetailLayout } from './DetailContent';
import type { CrawlNode } from '../../engine/types';

interface DetailActionsProps {
  node: CrawlNode;
  layout: DetailLayout;
  touch: boolean;
  detailsRef: React.RefObject<HTMLElement | null>;
  onCheckAgain: (pages: CrawlNode[]) => void;
}

const COPY_LABELS = { idle: 'Copy URL', copied: 'Copied', failed: 'Couldn’t copy' } as const;

const TIGHT_ROW = '@max-xs:gap-1';
const TIGHT_BUTTON = '@max-xs:gap-1.5 @max-xs:px-2';

const COPY_FAILED_NOTE =
  'absolute bottom-full right-0 mb-2 rounded-md border border-line bg-surface px-2.5 py-1 text-xs text-broken shadow-menu';

export const DetailActions: React.FC<DetailActionsProps> = ({ node, layout, touch, detailsRef, onCheckAgain }) => {
  const canCheckAgain = useCrawlStore((s) => s.status === 'complete') && node.status === 'broken';
  const { copy, state: copyState } = useCopy();
  const checkRef = useRef<HTMLButtonElement>(null);
  const focusedWhileCheckingRef = useRef<HTMLElement | null>(null);
  const sheet = layout === 'sheet';
  const size = touch ? 'touch' : 'lg';
  const threeTouchButtons = canCheckAgain && touch;
  const tightButton = threeTouchButtons ? TIGHT_BUTTON : '';
  const mainButton = sheet ? 'flex-1' : '';
  const copyLabel = COPY_LABELS[copyState];

  useEffect(() => {
    if (!canCheckAgain) return;
    const focusStayedOnDetails = document.activeElement === focusedWhileCheckingRef.current;
    focusedWhileCheckingRef.current = null;
    if (focusStayedOnDetails) checkRef.current?.focus({ preventScroll: true });
  }, [canCheckAgain]);

  const handleCheckAgain = (e: React.MouseEvent) => {
    const pressedWithPointer = e.detail > 0;
    if (pressedWithPointer) ignoreSecondTapOnSomethingNew(e.nativeEvent);
    detailsRef.current?.focus({ preventScroll: true });
    focusedWhileCheckingRef.current = detailsRef.current;
    onCheckAgain([node]);
  };

  return (
    <div
      className={`border-t border-line @container ${sheet ? 'px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3' : 'px-5 pb-[calc(14px+env(safe-area-inset-bottom))] pt-3.5'}`}
    >
      <div className={`relative flex flex-wrap gap-2 ${threeTouchButtons ? TIGHT_ROW : ''}`}>
        {canCheckAgain && (
          <Button
            ref={checkRef}
            variant="secondary"
            size={size}
            icon="refresh"
            className={`${mainButton} ${tightButton}`}
            onClick={handleCheckAgain}
          >
            Check again
          </Button>
        )}
        <ButtonLink
          href={node.finalUrl ?? node.url}
          target="_blank"
          rel="noopener noreferrer"
          variant={canCheckAgain ? 'ghost' : 'secondary'}
          size={size}
          icon="external"
          className={canCheckAgain ? tightButton : mainButton}
        >
          Open page
        </ButtonLink>
        <Button
          variant="ghost"
          size={size}
          icon={copyState === 'copied' ? 'check' : 'copy'}
          aria-label={copyLabel}
          title={canCheckAgain ? copyLabel : undefined}
          className={canCheckAgain ? 'ml-auto' : ''}
          onClick={() => copy(node.url)}
        >
          {!canCheckAgain && copyLabel}
        </Button>
        <span role="status" className={canCheckAgain && copyState === 'failed' ? COPY_FAILED_NOTE : 'sr-only'}>
          {copyState === 'idle' ? '' : copyLabel}
        </span>
      </div>
    </div>
  );
};
