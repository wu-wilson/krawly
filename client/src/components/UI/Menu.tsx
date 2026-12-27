import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

import { Button } from './Button';
import { FOCUS_RING_INSET, HOVER_TRANSITION, MENU_SURFACE } from './styles';

import type { IconName } from './Icon';

export interface MenuItem {
  label: string;
  onSelect: () => void;
}

interface MenuProps {
  trigger: {
    label?: string;
    icon: IconName;
    ariaLabel?: string;
    size?: 'md' | 'touch';
    iconOnlyBelowLg?: boolean;
  };
  items: MenuItem[];
  className?: string;
}

export const Menu: React.FC<MenuProps> = ({ trigger, items, className = '' }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listId = useId();
  const triggerId = useId();

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[0]?.focus();
    const handlePointer = (e: PointerEvent) => {
      if (e.target instanceof Node && !wrapRef.current?.contains(e.target)) close(false);
    };
    document.addEventListener('pointerdown', handlePointer);
    return () => document.removeEventListener('pointerdown', handlePointer);
  }, [open, close]);

  const itemsKey = items.map((item) => item.label).join('\n');
  const itemsKeyRef = useRef(itemsKey);
  useEffect(() => {
    if (itemsKeyRef.current === itemsKey) return;
    itemsKeyRef.current = itemsKey;
    if (open) close(true);
  }, [itemsKey, open, close]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Tab') return close(false);
    if (e.key === 'Escape') {
      e.preventDefault();
      return close(true);
    }
    const current = itemRefs.current.findIndex((item) => item === document.activeElement);
    const targets: Partial<Record<string, number>> = { ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: items.length - 1 };
    const target = targets[e.key];
    if (target === undefined) return;
    e.preventDefault();
    itemRefs.current[(target + items.length) % items.length]?.focus();
  };

  return (
    <div
      ref={wrapRef}
      // Safari doesn't focus a button when it's pressed (https://bugs.webkit.org/show_bug.cgi?id=22261), so without this
      // the open menu would lose focus and close before the click lands.
      onMouseDown={(e) => {
        if (open) e.preventDefault();
      }}
      onBlur={(e) => {
        if (open && !e.currentTarget.contains(e.relatedTarget)) close(false);
      }}
      className={`relative ${className}`}
    >
      <Button
        ref={triggerRef}
        id={triggerId}
        variant="ghost"
        size={trigger.size ?? 'md'}
        icon={trigger.icon}
        iconOnlyBelowLg={trigger.iconOnlyBelowLg}
        title={trigger.iconOnlyBelowLg ? trigger.label : undefined}
        aria-label={trigger.ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close(true) : setOpen(true))}
      >
        {trigger.label}
      </Button>
      {open && (
        <div
          id={listId}
          role="menu"
          aria-labelledby={triggerId}
          onKeyDown={handleKeyDown}
          className={`right-0 min-w-[168px] ${MENU_SURFACE}`}
        >
          {items.map((item, i) => (
            <button
              key={item.label}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                close(true);
                item.onSelect();
              }}
              className={`flex h-8 w-full items-center whitespace-nowrap rounded-[5px] px-2.5 text-[13px] text-ink-2 max-sm:h-11 coarse:h-11
                hover:bg-wash-hover hover:text-ink focus-visible:bg-wash-hover ${HOVER_TRANSITION} ${FOCUS_RING_INSET}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
