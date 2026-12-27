import React, { useCallback, useEffect, useRef, useState } from 'react';

import { useFrameLoop } from '../../hooks/useFrameLoop';
import { useMediaQuery } from '../../hooks/useMediaQuery';

import { REDUCED_MOTION_QUERY } from '../../render/motion';
import { silkPaths } from './silkPaths';

import type { SilkPaths } from './silkPaths';

const SILK_FRAME_MS = 33;
const SILK_REACH = '340px';

export const Silk: React.FC = () => {
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [initial] = useState(() => silkPaths(0));
  const upperMain = useRef<SVGPathElement>(null);
  const upperBack = useRef<SVGPathElement>(null);
  const lowerMain = useRef<SVGPathElement>(null);
  const lowerBack = useRef<SVGPathElement>(null);
  const elapsedRef = useRef(0);

  const handleFrame = useCallback((stepMs: number) => {
    elapsedRef.current += stepMs;
    const paths = silkPaths(elapsedRef.current / 1000);
    upperMain.current?.setAttribute('d', paths.upperMain);
    upperBack.current?.setAttribute('d', paths.upperBack);
    lowerMain.current?.setAttribute('d', paths.lowerMain);
    lowerBack.current?.setAttribute('d', paths.lowerBack);
  }, []);

  useFrameLoop(wrapRef, handleFrame, { enabled: !reducedMotion, minFrameMs: SILK_FRAME_MS, rootMargin: SILK_REACH });

  useEffect(() => {
    if (!reducedMotion) return;
    elapsedRef.current = 0;
    handleFrame(0);
  }, [reducedMotion, handleFrame]);

  return (
    <div ref={wrapRef} aria-hidden="true" className="pointer-events-none absolute inset-0">
      <SilkHalf half="upper" pathRefs={[upperMain, upperBack]} initial={initial} />
      <SilkHalf half="lower" pathRefs={[lowerMain, lowerBack]} initial={initial} />
    </div>
  );
};

interface SilkHalfProps {
  half: 'upper' | 'lower';
  pathRefs: [React.RefObject<SVGPathElement | null>, React.RefObject<SVGPathElement | null>];
  initial: SilkPaths;
}

const SilkHalf: React.FC<SilkHalfProps> = ({ half, pathRefs, initial }) => {
  const upper = half === 'upper';
  const id = `silk-${half}`;

  return (
    <svg
      viewBox={upper ? '-1140 -340 1460 740' : '-320 -400 1460 740'}
      width="1460"
      height="740"
      className={`absolute -z-1 ${upper ? 'silk-upper -right-[320px] -top-[340px]' : 'silk-lower -bottom-[340px] -left-[320px]'}`}
    >
      <defs>
        <linearGradient id={`${id}-color`} gradientUnits="userSpaceOnUse" x1={upper ? -760 : 760} y1="0" x2={upper ? 120 : -120} y2="0">
          <stop offset="0" stopColor="var(--silk-1)" />
          <stop offset="0.38" stopColor="var(--silk-2)" />
          <stop offset="0.7" stopColor="var(--silk-3)" />
          <stop offset="1" stopColor="var(--silk-4)" />
        </linearGradient>
        <linearGradient id={`${id}-fade`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={upper ? 240 : -240} y2="0">
          <stop offset="0" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x={upper ? -1140 : -320} y={upper ? -340 : -400} width="1460" height="740">
          <rect x={upper ? -1140 : -320} y={upper ? -340 : -400} width="1460" height="740" fill={`url(#${id}-fade)`} />
        </mask>
      </defs>
      <g mask={`url(#${id}-mask)`} fill="none" stroke={`url(#${id}-color)`} strokeWidth="1">
        <path ref={pathRefs[1]} d={upper ? initial.upperBack : initial.lowerBack} opacity="0.4" />
        <path ref={pathRefs[0]} d={upper ? initial.upperMain : initial.lowerMain} opacity="0.85" />
      </g>
    </svg>
  );
};
