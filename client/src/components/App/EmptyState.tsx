import React, { useLayoutEffect, useRef } from 'react';

import { Button } from '../UI/Button';
import { FOCUS_RING_INSET } from '../UI/styles';

import { TOUCH_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';

import { ignoreSecondTapOnSomethingNew } from '../../utils/doubleTap';

import type { IconName } from '../UI/Icon';

export interface EmptyStateAction {
  label: string;
  variant: 'primary' | 'secondary';
  icon?: IconName;
  onClick: () => void;
}

interface EmptyStateProps {
  title: string;
  body: string;
  actions: EmptyStateAction[];
  className?: string;
}

const FIRST_ACTION_ABOVE_THE_REST = 'max-sm:w-full max-sm:max-w-80 max-sm:*:grow max-sm:*:first:basis-full';

export const EmptyState: React.FC<EmptyStateProps> = ({ title, body, actions, className = '' }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const touch = useMediaQuery(TOUCH_QUERY);
  const fitOneRowOnPhones = actions.length <= 2;

  useLayoutEffect(() => {
    const root = rootRef.current;
    const main = root?.closest<HTMLElement>('main');
    if (document.activeElement === document.body) main?.focus({ preventScroll: true });
    return () => {
      if (root?.contains(document.activeElement)) main?.focus({ preventScroll: true });
    };
  }, []);

  const handlePress = (e: React.MouseEvent, onClick: () => void) => {
    const pressedWithPointer = e.detail > 0;
    if (pressedWithPointer) ignoreSecondTapOnSomethingNew(e.nativeEvent);
    onClick();
  };

  return (
    <div ref={rootRef} className={`absolute inset-0 z-10 flex overflow-y-auto p-6 text-center ${FOCUS_RING_INSET} ${className}`}>
      <div className="m-auto flex flex-col items-center gap-2">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink wrap-anywhere">{title}</h2>
        <p className="max-w-[38ch] text-pretty text-[13px] text-ink-2 wrap-anywhere">{body}</p>
        <div className={`mt-2 flex flex-wrap justify-center gap-2 ${fitOneRowOnPhones ? '' : FIRST_ACTION_ABOVE_THE_REST}`}>
          {actions.map(({ label, onClick, ...look }) => (
            <Button key={label} size={touch ? 'touch' : 'lg'} onClick={(e) => handlePress(e, onClick)} {...look}>
              {label}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
};
