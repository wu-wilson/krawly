import React, { useId } from 'react';

import { Icon } from '../UI/Icon';
import { HOVER_TRANSITION, MENU_SURFACE } from '../UI/styles';

import { HEADER_ROW, recentCellId } from '../../hooks/useRecentMenu';

import { shortAddress } from '../../engine/urlUtils';
import { crawlAge } from '../../utils/crawlAge';

import type { RecentCell, RecentMenu } from '../../hooks/useRecentMenu';

interface RecentCrawlsProps {
  menu: RecentMenu;
}

const ROW_HEIGHT = 'min-h-9 max-sm:min-h-11 coarse:min-h-11';
const ACTIVE_RING = 'outline-2 -outline-offset-2 outline-accent';

export const RecentCrawls: React.FC<RecentCrawlsProps> = ({ menu }) => {
  const headingId = useId();

  return (
    <div
      ref={menu.ref}
      id={menu.id}
      role="grid"
      aria-labelledby={headingId}
      onMouseDown={(e) => e.preventDefault()}
      onKeyDown={menu.onKeyDown}
      className={`inset-x-0 ${MENU_SURFACE}`}
    >
      <div role="row" className="flex items-center justify-between pl-2.5 pt-0.5 text-12.5 text-ink-3">
        <span role="columnheader" id={headingId}>
          Recent crawls
        </span>
        <span role="gridcell">
          <CellButton
            menu={menu}
            cell={{ row: HEADER_ROW, column: 'action' }}
            className="h-6.5 px-2.5 hover:bg-wash-hover hover:text-ink max-sm:h-11 coarse:h-11"
          >
            Clear all
          </CellButton>
        </span>
      </div>
      {menu.crawls.map((crawl, row) => {
        const address = shortAddress(crawl.url);
        const activeColumn = menu.active?.row === row ? menu.active.column : null;
        const addressActive = activeColumn === 'address';
        return (
          <div
            key={crawl.url}
            role="row"
            className={`group relative flex rounded-[5px] hover:bg-wash-hover ${activeColumn ? 'bg-wash-hover' : ''}
              ${addressActive ? ACTIVE_RING : ''} ${HOVER_TRANSITION}`}
          >
            <span role="gridcell" aria-selected={addressActive || undefined} className="min-w-0 flex-1">
              <CellButton menu={menu} cell={{ row, column: 'address' }} className={`w-full pl-2.5 pr-1 ${ROW_HEIGHT}`}>
                <span className="flex items-baseline justify-between gap-x-3 max-xs:grid max-xs:text-left">
                  <span title={crawl.url} className="truncate text-14 text-ink">
                    {address}
                  </span>
                  <span
                    className={`flex-none text-12.5 tabular-nums group-hover:text-ink-2 ${activeColumn ? 'text-ink-2' : 'text-ink-3'}
                      ${HOVER_TRANSITION}`}
                  >
                    {crawlAge(crawl.startedAt)}
                  </span>
                </span>
              </CellButton>
            </span>
            <span role="gridcell">
              <CellButton
                menu={menu}
                cell={{ row, column: 'action' }}
                aria-label={`Remove ${address}`}
                className={`grid w-8 place-items-center text-ink-3 hover:text-ink max-sm:w-12 coarse:w-12 ${ROW_HEIGHT}`}
              >
                <Icon name="close" size={14} />
              </CellButton>
            </span>
          </div>
        );
      })}
    </div>
  );
};

interface CellButtonProps extends React.ComponentProps<'button'> {
  menu: RecentMenu;
  cell: RecentCell;
}

const CellButton: React.FC<CellButtonProps> = ({ menu, cell, className, ...rest }) => {
  const active = menu.active?.row === cell.row && menu.active.column === cell.column;
  return (
    <button
      ref={active ? scrollIntoView : undefined}
      id={recentCellId(menu.id, cell)}
      type="button"
      tabIndex={-1}
      onClick={() => menu.onPress(cell)}
      onFocus={() => menu.onFocusMovedToCell(cell)}
      className={`rounded-[5px] ${active && cell.column === 'action' ? ACTIVE_RING : 'outline-none'} ${HOVER_TRANSITION} ${className}`}
      {...rest}
    />
  );
};

const scrollIntoView = (element: HTMLElement | null): void => element?.scrollIntoView({ block: 'nearest' });
