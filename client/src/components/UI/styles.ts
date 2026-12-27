export const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export const FOCUS_RING_INSET = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent';

export const HOVER_TRANSITION = 'transition-[color,background-color,border-color,text-decoration-color] duration-200 ease-quart';

export const MENU_SURFACE = 'absolute top-full z-50 mt-1.5 animate-menu-in rounded-lg border border-line bg-surface p-1 shadow-menu';

export const BLEED_ROW = '-mx-2 w-[calc(100%+16px)] rounded-[5px] px-2 hover:bg-wash-row';

export const TEXT_LINK = `rounded-xs text-ink-2 underline decoration-line-strong underline-offset-[3px] hover:text-ink hover:decoration-ink
  ${HOVER_TRANSITION} ${FOCUS_RING}`;

export const rowBackground = (selected: boolean): string => (selected ? 'bg-accent/6' : 'hover:bg-wash-row');

export const DIVIDER = 'h-[18px] w-px flex-none bg-line';

export const DOT_GRID = 'bg-canvas bg-[radial-gradient(var(--graph-grid)_1px,transparent_1.2px)] bg-[length:22px_22px]';
