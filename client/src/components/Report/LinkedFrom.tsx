import React from 'react';

import type { InboundDescription } from '../../engine/statusText';

interface LinkedFromProps {
  text: InboundDescription;
}

export const LinkedFrom: React.FC<LinkedFromProps> = ({ text }) => (
  <span className="flex text-[12.5px] tabular-nums text-ink-3">
    <span className="truncate">{text.first}</span>
    {text.others !== null && <span className="flex-none whitespace-pre"> {text.others}</span>}
  </span>
);
