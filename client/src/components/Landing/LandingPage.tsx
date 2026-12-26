import React from 'react';

import { DemoWindow } from './DemoWindow';
import { Hero } from './Hero';
import { COLUMN } from './layout';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { SpecList } from './SpecList';

interface LandingPageProps {
  onStartCrawl: (url: string) => void;
  isTransitioning: boolean;
  initialAddress: string | undefined;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onStartCrawl, isTransitioning, initialAddress }) => (
  <div
    className={`min-h-dvh overflow-hidden pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]
      transition-opacity duration-200 ease-quart ${isTransitioning ? 'opacity-0' : 'opacity-100'}`}
  >
    <SiteHeader />
    <main className="@container">
      <div className={`${COLUMN} relative z-1 pt-20`}>
        <Hero onStartCrawl={onStartCrawl} initialAddress={initialAddress} />
        <DemoWindow />
      </div>
      <SpecList />
    </main>
    <SiteFooter />
  </div>
);
