import React from 'react';

import { KrawlyLogo } from '../Brand/KrawlyLogo';
import { FOCUS_RING, HOVER_TRANSITION } from '../UI/styles';
import { COLUMN, INSET } from './layout';

export const SiteHeader: React.FC = () => (
  <header className="relative z-2 border-b border-line pt-[env(safe-area-inset-top)]">
    <div className={`${COLUMN} ${INSET} flex h-16 items-center`}>
      <a
        href="/"
        onClick={handleHomeClick}
        aria-label="Krawly home"
        className={`-ml-[3px] flex h-11 items-center rounded-xs text-ink hover:text-ink-2 ${HOVER_TRANSITION} ${FOCUS_RING}`}
      >
        <KrawlyLogo />
      </a>
    </div>
  </header>
);

const handleHomeClick = (e: React.MouseEvent<HTMLAnchorElement>): void => {
  const opensElsewhere = e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
  if (opensElsewhere) return;
  e.preventDefault();
  window.scrollTo({ top: 0 });
};
