import React from 'react';

import { Icon } from '../UI/Icon';
import { FOCUS_RING_INSET, HOVER_TRANSITION } from '../UI/styles';

import type { IconName } from '../UI/Icon';

interface ZoomControlsProps {
  ref?: React.Ref<HTMLDivElement>;
  onZoomOut?: () => void;
  onZoomIn?: () => void;
  onFit?: () => void;
  size?: 'sm' | 'touch';
  className: string;
  style?: React.CSSProperties;
}

const SIZES = {
  sm: { group: 'rounded-[5px]', button: 'h-[26px] w-7', icon: 12 },
  touch: { group: 'rounded-lg', button: 'h-11 w-11', icon: 16 },
} as const;

export const ZoomControls: React.FC<ZoomControlsProps> = ({ ref, onZoomOut, onZoomIn, onFit, size = 'sm', className, style }) => {
  const spec = SIZES[size];
  const buttons: Array<{ label: string; icon: IconName; onClick?: () => void }> = [
    { label: 'Zoom out', icon: 'minus', onClick: onZoomOut },
    { label: 'Zoom in', icon: 'plus', onClick: onZoomIn },
    { label: 'Fit to view', icon: 'fit', onClick: onFit },
  ];

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Zoom"
      data-repeats-while-held
      style={style}
      className={`flex overflow-hidden border border-line ${spec.group} ${className}`}
    >
      {buttons.map((button) => (
        <button
          key={button.label}
          type="button"
          aria-label={button.label}
          onClick={button.onClick}
          className={`grid place-items-center border-line bg-surface text-ink-2 not-first:border-l hover:bg-wash-hover hover:text-ink ${spec.button}
            ${HOVER_TRANSITION} ${FOCUS_RING_INSET}`}
        >
          <Icon name={button.icon} size={spec.icon} />
        </button>
      ))}
    </div>
  );
};
