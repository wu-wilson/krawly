import React from 'react';

import { TEXT_LINK } from '../UI/styles';
import { COLUMN, INSET } from './layout';

export const SiteFooter: React.FC = () => (
  <footer
    className={`${COLUMN} ${INSET} relative z-1 mt-24 flex min-h-16.25 flex-wrap items-center justify-between gap-x-6 gap-y-2
      border-t border-line pb-[calc(--spacing(4.5)+env(safe-area-inset-bottom))] pt-4.5 text-12.5 text-ink-3`}
  >
    <span>Krawly fetches each page through its own proxy, so any public site can be mapped from your browser.</span>
    <a
      href="https://github.com/wu-wilson/krawly"
      target="_blank"
      rel="noopener noreferrer"
      className={`tap-area font-medium ${TEXT_LINK}`}
    >
      Source on GitHub
    </a>
  </footer>
);
