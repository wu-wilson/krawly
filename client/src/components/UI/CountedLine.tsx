import React from 'react';

import type { FirstAndOthers } from '../../engine/statusText';

interface CountedLineProps {
  text: FirstAndOthers;
}

export const CountedLine: React.FC<CountedLineProps> = ({ text }) => (
  <span className="flex text-[12.5px] tabular-nums text-ink-3">
    <span dir="auto" className="truncate">
      {text.first}
    </span>
    {text.others !== null && <span className="flex-none whitespace-pre"> {text.others}</span>}
  </span>
);
