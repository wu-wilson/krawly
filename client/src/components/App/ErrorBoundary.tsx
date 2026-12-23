import React from 'react';

import { EmptyState } from './EmptyState';

import { useCrawlStore } from '../../store/crawlStore';

interface ErrorBoundaryProps {
  /** What to guard */
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  failed: boolean;
}

/**
 * A way back, instead of a blank page, when a component throws while rendering. A class, since React has no hook for it.
 * @param props - What to guard
 * @returns The guarded components, or the error page once one has thrown
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  // The crawl runs outside React, so it would carry on behind the error page.
  componentDidCatch(): void {
    useCrawlStore.getState().stopCrawl();
  }

  render(): React.ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <main tabIndex={-1} className="relative h-svh outline-none">
        <EmptyState
          title="Something went wrong"
          body="Krawly hit an error and had to stop. Reload the page to try again, or start over with a new address."
          actions={[
            { label: 'Reload', variant: 'primary', icon: 'refresh', onClick: () => window.location.reload() },
            { label: 'Start over', variant: 'secondary', onClick: () => window.location.assign('/') },
          ]}
        />
      </main>
    );
  }
}
