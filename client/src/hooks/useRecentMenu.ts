import { useEffect, useId, useRef, useState } from 'react';

import { ignoreSecondTapOnSomethingNew, TAP_END } from '../utils/doubleTap';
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
  onFocusMovedToCell: (cell: RecentCell) => void;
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
  const [openRequested, setOpenRequested] = useState(false);
  const [active, setActive] = useState<RecentCell | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const open = openRequested && crawls.length > 0;

  const closeMenu = () => setOpenRequested(false);
  const returnFocusToField = () => fieldRef.current?.focus({ preventScroll: true });

  useEffect(() => {
    if (!open) return;
    const handleTapOutside = (e: PointerEvent) => {
      if (e.target instanceof Node && !wrapRef.current?.contains(e.target)) setOpenRequested(false);
    };
    document.addEventListener(TAP_END, handleTapOutside);
    return () => document.removeEventListener(TAP_END, handleTapOutside);
  }, [open]);

  const openIfFieldEmpty = (startAt: RecentCell | null): boolean => {
    if (fieldRef.current?.value !== '') return false;
    const saved = readRecentCrawls();
    setCrawls(saved);
    setActive(startAt);
    setOpenRequested(true);
    return saved.length > 0;
  };

  const press = ({ row, column }: RecentCell) => {
    if (row === HEADER_ROW) {
      returnFocusToField();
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
    returnFocusToField();
    forgetCrawl(crawl);
    const remaining = crawls.filter((other) => other !== crawl);
    const rowNowInItsPlace = Math.min(row, remaining.length - 1);
    setCrawls(remaining);
    setActive(active?.row === row ? { row: rowNowInItsPlace, column } : null);
  };

  const handlePress = (cell: RecentCell, e: React.MouseEvent) => {
    const pressedWithPointer = e.detail > 0;
    if (pressedWithPointer) ignoreSecondTapOnSomethingNew(e.nativeEvent);
    press(cell);
  };

  const handleFieldClick = (e: React.MouseEvent) => {
    if (openIfFieldEmpty(null)) ignoreSecondTapOnSomethingNew(e.nativeEvent);
  };

  const handleFieldKeyUp = (e: React.KeyboardEvent) => {
    const switchedBrowserTab = e.ctrlKey;
    const movedIntoField = e.key === 'Tab' && !switchedBrowserTab;
    if (movedIntoField) openIfFieldEmpty(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' && openIfFieldEmpty(FIRST_CELL)) e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      returnFocusToField();
      closeMenu();
      return;
    }
    if (active && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      const keyHeldDown = e.repeat;
      if (!keyHeldDown) press(active);
      return;
    }
    const target = cellInDirection(e.key, active, crawls.length);
    if (!target) return;
    e.preventDefault();
    returnFocusToField();
    if (target === 'field') {
      setActive(null);
      fieldRef.current?.scrollIntoView({ block: 'nearest' });
      return;
    }
    setActive(target);
  };

  const handleBlur = (e: React.FocusEvent) => {
    const movedTo = e.relatedTarget;
    const stillInFieldOrMenu = movedTo === fieldRef.current || menuRef.current?.contains(movedTo);
    if (!stillInFieldOrMenu) closeMenu();
  };

  return {
    menu: open ? { id, ref: menuRef, crawls, active, onFocusMovedToCell: setActive, onPress: handlePress, onKeyDown: handleKeyDown } : null,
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

const cellInDirection = (key: string, from: RecentCell | null, rowCount: number): RecentCell | 'field' | undefined => {
  if (!from) return key === 'ArrowDown' ? FIRST_CELL : undefined;
  const { row, column } = from;
  const topRow = column === 'action' ? HEADER_ROW : 0;
  switch (key) {
    case 'ArrowDown':
      return { row: Math.min(row + 1, rowCount - 1), column };
    case 'ArrowUp':
      return row > topRow ? { row: row - 1, column } : 'field';
    case 'ArrowRight':
      return { row, column: 'action' };
    case 'ArrowLeft':
      return row === HEADER_ROW ? from : { row, column: 'address' };
    default:
      return undefined;
  }
};
