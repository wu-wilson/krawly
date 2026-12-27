import { useEffect, useId, useRef, useState } from 'react';

import { ignoreSecondTap } from '../utils/doubleTap';
import { forgetAllCrawls, forgetCrawl, readRecentCrawls } from '../utils/recentCrawls';

import type { RecentCrawl } from '../utils/recentCrawls';

export interface RecentCell {
  row: number;
  column: 'address' | 'action';
}

export interface RecentMenu {
  id: string;
  ref: React.RefObject<HTMLDivElement | null>;
  crawls: RecentCrawl[];
  active: RecentCell | null;
  onFocusCell: (cell: RecentCell) => void;
  onPress: (cell: RecentCell, e: React.MouseEvent) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}

interface UseRecentMenuReturn {
  menu: RecentMenu | null;
  closeMenu: () => void;
  wrapProps: Pick<React.ComponentProps<'div'>, 'ref' | 'onBlur'>;
  fieldProps: React.ComponentProps<'input'>;
}

export const HEADER_ROW = -1;

const FIRST_CELL: RecentCell = { row: 0, column: 'address' };

export const recentCellId = (menuId: string, { row, column }: RecentCell): string => `${menuId}-${row}-${column}`;

export const useRecentMenu = (
  fieldRef: React.RefObject<HTMLInputElement | null>,
  onChoose: (url: string) => void,
): UseRecentMenuReturn => {
  const [crawls, setCrawls] = useState(readRecentCrawls);
  const [opened, setOpened] = useState(false);
  const [active, setActive] = useState<RecentCell | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const open = opened && crawls.length > 0;

  const closeMenu = () => setOpened(false);
  const focusField = () => fieldRef.current?.focus({ preventScroll: true });

  useEffect(() => {
    if (!open) return;
    const handlePointerUp = (e: PointerEvent) => {
      if (e.target instanceof Node && !wrapRef.current?.contains(e.target)) setOpened(false);
    };
    document.addEventListener('pointerup', handlePointerUp);
    return () => document.removeEventListener('pointerup', handlePointerUp);
  }, [open]);

  const openIfFieldEmpty = (startAt: RecentCell | null): boolean => {
    if (fieldRef.current?.value !== '') return false;
    const saved = readRecentCrawls();
    setCrawls(saved);
    setActive(startAt);
    setOpened(true);
    return saved.length > 0;
  };

  const press = ({ row, column }: RecentCell) => {
    if (row === HEADER_ROW) {
      focusField();
      forgetAllCrawls();
      setCrawls([]);
      return;
    }
    const crawl = crawls[row];
    if (column === 'address') {
      closeMenu();
      onChoose(crawl.url);
      return;
    }
    focusField();
    forgetCrawl(crawl);
    setCrawls(crawls.filter((other) => other !== crawl));
    setActive(active?.row === row ? { row: Math.min(row, crawls.length - 2), column } : null);
  };

  const handlePress = (cell: RecentCell, e: React.MouseEvent) => {
    if (e.detail > 0) ignoreSecondTap(e.nativeEvent);
    press(cell);
  };

  const handleFieldClick = (e: React.MouseEvent) => {
    if (openIfFieldEmpty(null)) ignoreSecondTap(e.nativeEvent);
  };

  const handleFieldKeyUp = (e: React.KeyboardEvent) => {
    const movedIntoField = e.key === 'Tab' && !e.ctrlKey;
    if (movedIntoField) openIfFieldEmpty(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' && openIfFieldEmpty(FIRST_CELL)) e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      focusField();
      closeMenu();
      return;
    }
    if (active && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      if (!e.repeat) press(active);
      return;
    }
    const target = cellInDirection(e.key, active, crawls.length);
    if (target === undefined) return;
    e.preventDefault();
    focusField();
    setActive(target);
    if (!target) fieldRef.current?.scrollIntoView({ block: 'nearest' });
  };

  const handleBlur = (e: React.FocusEvent) => {
    const movedTo = e.relatedTarget;
    if (movedTo !== fieldRef.current && !menuRef.current?.contains(movedTo)) closeMenu();
  };

  return {
    menu: open ? { id, ref: menuRef, crawls, active, onFocusCell: setActive, onPress: handlePress, onKeyDown: handleKeyDown } : null,
    closeMenu,
    wrapProps: { ref: wrapRef, onBlur: handleBlur },
    fieldProps: {
      ...(crawls.length > 0 && {
        role: 'combobox',
        'aria-haspopup': 'grid',
        'aria-expanded': open,
        'aria-controls': open ? id : undefined,
        'aria-activedescendant': open && active ? recentCellId(id, active) : undefined,
      }),
      onClick: handleFieldClick,
      onKeyDown: handleKeyDown,
      onKeyUp: handleFieldKeyUp,
    },
  };
};

const cellInDirection = (key: string, from: RecentCell | null, rowCount: number): RecentCell | null | undefined => {
  if (!from) return key === 'ArrowDown' ? FIRST_CELL : undefined;
  const { row, column } = from;
  const topRow = column === 'action' ? HEADER_ROW : 0;
  switch (key) {
    case 'ArrowDown':
      return { row: Math.min(row + 1, rowCount - 1), column };
    case 'ArrowUp':
      return row > topRow ? { row: row - 1, column } : null;
    case 'ArrowRight':
      return { row, column: 'action' };
    case 'ArrowLeft':
      return row === HEADER_ROW ? from : { row, column: 'address' };
    default:
      return undefined;
  }
};
