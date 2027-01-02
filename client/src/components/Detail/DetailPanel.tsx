import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { DetailContent } from './DetailContent';

import { useCrawlHosts } from '../../hooks/useCrawlHosts';
import { WIDE_QUERY } from '../../hooks/useMediaQuery';
import { isPageZoomed } from '../../hooks/usePageZoomed';
import { useCrawlStore } from '../../store/crawlStore';

import { sheetCover } from '../../graph/viewMath';
import { remToPx } from '../../utils/remToPx';

import type { DetailLayout } from './DetailContent';
import type { CrawlNode } from '../../engine/types';

interface DetailPanelProps {
  layout: DetailLayout;
  focusRequest: number;
  onCheckAgain: (pages: CrawlNode[]) => void;
}

interface SheetDrag {
  startY: number;
  offset: number;
}

export const PANEL_QUERY = `${WIDE_QUERY}, (width >= 33.75rem) and (height < 40rem)`;
export const SHEET_HEIGHT_REM = 21.5;
export const PANEL_WIDTH_REM = 21.25;

const SLIDE_MS = 300;
const FOCUS_AFTER_SLIDE_STARTS_MS = 150;
const DISMISS_DRAG_PX = 80;

export const DetailPanel: React.FC<DetailPanelProps> = ({ layout, focusRequest, onCheckAgain }) => {
  const selectedId = useCrawlStore((s) => s.selectedNodeId);
  const [shownId, setShownId] = useState(selectedId);
  if (selectedId && shownId !== selectedId) setShownId(selectedId);
  const shown = useCrawlStore((s) => (shownId ? s.nodes.get(shownId) : undefined));
  const selectNode = useCrawlStore((s) => s.selectNode);
  const graphShown = useCrawlStore((s) => s.view === 'graph');
  const { scopeHost } = useCrawlHosts();
  const containerRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const sheet = layout === 'sheet';
  const [drag, setDrag] = useState<SheetDrag | null>(null);
  if (drag && !(sheet && selectedId)) setDrag(null);

  useLayoutEffect(() => {
    containerRef.current?.getBoundingClientRect();
    setOpen(selectedId !== null);
    if (selectedId) return;
    const timer = setTimeout(() => setShownId(null), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) {
      returnFocusRef.current = null;
      return;
    }
    returnFocusRef.current = focusedOutside(containerRef.current) ?? returnFocusRef.current;
    const timer = setTimeout(() => {
      containerRef.current?.focus({ preventScroll: true });
      if (!isPageZoomed()) containerRef.current?.closest('main')?.scrollIntoView({ block: 'end' });
    }, FOCUS_AFTER_SLIDE_STARTS_MS);
    return () => clearTimeout(timer);
  }, [selectedId, focusRequest]);

  const handleClose = useCallback(() => {
    const panel = containerRef.current;
    if (!focusedOutside(panel)) returnFocusRef.current?.focus({ preventScroll: true });
    if (!focusedOutside(panel)) panel?.closest('main')?.focus({ preventScroll: true });
    selectNode(null);
  }, [selectNode]);

  useEffect(() => {
    if (!open || !graphShown) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) handleClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, graphShown, handleClose]);

  if (!shown) return null;

  const endDrag = (dismiss: boolean) => {
    setDrag(null);
    if (dismiss) handleClose();
  };

  return (
    <section
      ref={containerRef}
      tabIndex={-1}
      aria-label="Page details"
      style={
        sheet
          ? { height: sheetCover(remToPx(SHEET_HEIGHT_REM)), transform: open ? `translateY(${drag?.offset ?? 0}px)` : 'translateY(100%)' }
          : { width: `${PANEL_WIDTH_REM}rem` }
      }
      className={`absolute z-20 flex flex-col border-line bg-surface outline-none ${
        sheet
          ? `inset-x-0 bottom-0 rounded-t-xl border-t shadow-sheet ${drag ? '' : 'transition-transform duration-300 ease-quart'}`
          : `inset-y-0 right-0 border-l shadow-panel transition-transform duration-300 ease-quart ${open ? 'translate-x-0' : 'translate-x-full'}`
      }`}
    >
      {sheet && (
        <div
          aria-hidden="true"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            setDrag({ startY: e.clientY, offset: 0 });
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (drag) setDrag({ ...drag, offset: Math.max(0, e.clientY - drag.startY) });
          }}
          onPointerUp={(e) => endDrag(drag !== null && e.clientY - drag.startY > DISMISS_DRAG_PX)}
          onPointerCancel={() => endDrag(false)}
          className="flex h-6 flex-none cursor-grab touch-none items-center justify-center"
        >
          <span className="h-1 w-9 rounded-xs bg-line-strong" />
        </div>
      )}
      <DetailContent
        key={shown.id}
        node={shown}
        scopeHost={scopeHost}
        layout={layout}
        detailsRef={containerRef}
        onClose={handleClose}
        onCheckAgain={onCheckAgain}
      />
    </section>
  );
};

const focusedOutside = (panel: HTMLElement | null): HTMLElement | null => {
  const focused = document.activeElement;
  const focusWasLost = focused === document.body;
  return focused instanceof HTMLElement && !focusWasLost && !panel?.contains(focused) ? focused : null;
};
