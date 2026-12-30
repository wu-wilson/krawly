import React from 'react';

import { NoMatches } from '../App/NoMatches';
import { DOT_GRID } from '../UI/styles';
import { ZoomControls } from './ZoomControls';

import { useCrawlHosts } from '../../hooks/useCrawlHosts';
import { useCrawlMap } from '../../hooks/useCrawlMap';
import { TOUCH_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { usePageZoomed } from '../../hooks/usePageZoomed';
import { selectNoMatches, useCrawlStore } from '../../store/crawlStore';

import { mapSummary } from '../../engine/statusText';
import { sheetCover } from '../../graph/viewMath';

interface GraphViewProps {
  insetRight: number;
  insetBottom: number;
  active: boolean;
}

export const GraphView: React.FC<GraphViewProps> = ({ insetRight, insetBottom, active }) => {
  const { host, scopeHost } = useCrawlHosts();
  const stats = useCrawlStore((s) => s.stats);
  const noMatches = useCrawlStore(selectNoMatches);
  const touch = useMediaQuery(TOUCH_QUERY);
  const pageZoomed = usePageZoomed();
  const map = useCrawlMap({ insetRight, insetBottom, scopeHost, active: active && !noMatches });
  const covered = insetBottom > 0 ? sheetCover(insetBottom) : '0px';
  const bottom = insetBottom > 0 ? `calc(${covered} + 16px)` : 'max(16px, env(safe-area-inset-bottom))';

  return (
    <div ref={map.containerRef} className="relative h-full overflow-hidden bg-canvas">
      <canvas
        ref={map.canvasRef}
        role="img"
        aria-label={mapSummary(host, stats)}
        data-slow-double-tap
        {...map.pointerHandlers}
        onContextMenu={(e) => e.preventDefault()}
        className={`absolute inset-0 h-full w-full ${pageZoomed ? 'touch-manipulation' : 'touch-none'} select-none [-webkit-touch-callout:none]
          ${map.hovering ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
      />
      {noMatches ? (
        <div className="absolute inset-0" style={{ right: insetRight, bottom: covered }}>
          <NoMatches className={DOT_GRID} />
        </div>
      ) : (
        <ZoomControls
          ref={map.controlsRef}
          onZoomOut={map.zoomOut}
          onZoomIn={map.zoomIn}
          onFit={map.fit}
          size={touch ? 'touch' : 'sm'}
          className="absolute right-4 transition-[bottom,transform] duration-300 ease-quart"
          style={{ bottom, transform: `translateX(${-insetRight}px)` }}
        />
      )}
    </div>
  );
};
