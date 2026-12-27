import React from 'react';

import type { StatusTone } from '../../engine/statusText';

interface StatusCodeProps {
  code: number | null;
  reason: string;
  tone: StatusTone;
  ms: number | null;
  size: 'lg' | 'md';
}

export const TONE_CLASS: Record<StatusTone, string> = {
  broken: 'text-broken',
  redirect: 'text-redirect',
  ok: 'text-ink',
  muted: 'text-ink-3',
};

export const StatusCode: React.FC<StatusCodeProps> = ({ code, reason, tone, ms, size }) => (
  <div className="flex items-baseline gap-2.5">
    {code !== null ? (
      <>
        <span className={`font-medium leading-none tracking-[-0.02em] tabular-nums ${TONE_CLASS[tone]} ${size === 'lg' ? 'text-[26px]' : 'text-2xl'}`}>
          {code}
        </span>
        <span className="text-[13.5px] font-medium text-ink">{reason}</span>
      </>
    ) : (
      <span className={`text-[15px] font-semibold tracking-[-0.01em] ${TONE_CLASS[tone]}`}>{reason}</span>
    )}
    {ms !== null && (
      <span className="ml-auto whitespace-nowrap text-[12.5px] tabular-nums text-ink-3">{ms} ms</span>
    )}
  </div>
);
