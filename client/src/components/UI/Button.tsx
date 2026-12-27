import React from 'react';

import { Icon } from './Icon';
import { FOCUS_RING, HOVER_TRANSITION } from './styles';

import type { IconName } from './Icon';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg' | 'xl' | 'touch';

interface ButtonLook {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  trailingIcon?: IconName;
  iconSize?: number;
  iconOnlyBelowLg?: boolean;
}

interface ButtonProps extends ButtonLook, React.ComponentProps<'button'> {}

interface ButtonLinkProps extends ButtonLook, React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-surface hover:bg-ink-hover forced-colors:border',
  secondary: 'bg-surface text-ink border border-line-strong hover:border-ink-3',
  ghost: 'text-ink-2 hover:bg-wash-hover hover:text-ink',
};

const SIZES: Record<ButtonSize, { box: string; square: string; icon: number }> = {
  sm: { box: 'h-[26px] gap-1.5 rounded-md text-xs', square: 'w-[26px]', icon: 12 },
  md: { box: 'tap-area h-7 gap-1.5 rounded-md text-[13px] coarse:h-8', square: 'w-7 coarse:w-8', icon: 13 },
  lg: { box: 'h-8 gap-1.5 rounded-md text-[13px]', square: 'w-8', icon: 13 },
  xl: { box: 'h-[38px] gap-2 rounded-[5px] text-sm', square: 'w-[38px]', icon: 16 },
  touch: { box: 'h-11 gap-2 rounded-lg text-sm', square: 'w-11', icon: 18 },
};

const PADDING: Record<ButtonSize, Record<ButtonVariant, string>> = {
  sm: { primary: 'px-2.5', secondary: 'px-2.5', ghost: 'px-2' },
  md: { primary: 'px-[11px]', secondary: 'px-3', ghost: 'px-2' },
  lg: { primary: 'px-3', secondary: 'px-3', ghost: 'px-2.5' },
  xl: { primary: 'px-3.5', secondary: 'px-3.5', ghost: 'px-3' },
  touch: { primary: 'px-3', secondary: 'px-3', ghost: 'px-3' },
};

const ICON_ONLY_BELOW_LG = 'max-lg:w-7 max-lg:px-0 coarse:max-lg:w-9';

export const Button: React.FC<ButtonProps> = ({
  variant,
  size,
  icon,
  trailingIcon,
  iconSize,
  iconOnlyBelowLg,
  className = '',
  type = 'button',
  children,
  ...rest
}) => (
  <button type={type} className={lookClasses({ variant, size, iconOnlyBelowLg }, children, className)} {...rest}>
    <LookContent look={{ size, icon, trailingIcon, iconSize, iconOnlyBelowLg }}>{children}</LookContent>
  </button>
);

export const ButtonLink: React.FC<ButtonLinkProps> = ({ variant, size, icon, trailingIcon, iconSize, className = '', children, ...rest }) => (
  <a className={lookClasses({ variant, size }, children, className)} {...rest}>
    <LookContent look={{ size, icon, trailingIcon, iconSize }}>{children}</LookContent>
  </a>
);

const lookClasses = ({ variant = 'primary', size = 'md', iconOnlyBelowLg }: ButtonLook, children: React.ReactNode, className: string): string => {
  const spec = SIZES[size];
  const iconOnly = children === undefined || children === null || children === false;
  return `inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium ${VARIANTS[variant]} ${spec.box}
    ${iconOnly ? spec.square : PADDING[size][variant]} ${iconOnlyBelowLg ? ICON_ONLY_BELOW_LG : ''} ${HOVER_TRANSITION} ${FOCUS_RING} ${className}`;
};

interface LookContentProps {
  look: ButtonLook;
  children: React.ReactNode;
}

const LookContent: React.FC<LookContentProps> = ({ look: { size = 'md', icon, trailingIcon, iconSize, iconOnlyBelowLg }, children }) => {
  const glyph = iconSize ?? SIZES[size].icon;
  return (
    <>
      {icon && <Icon name={icon} size={glyph} />}
      {iconOnlyBelowLg ? <span className="max-lg:sr-only">{children}</span> : children}
      {trailingIcon && <Icon name={trailingIcon} size={glyph} />}
    </>
  );
};
