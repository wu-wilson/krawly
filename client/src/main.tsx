import React from 'react';
import ReactDOM from 'react-dom/client';

import { App } from './App';
import { ErrorBoundary } from './components/App/ErrorBoundary';

import { ignoreSecondTapsOnSomethingNew } from './utils/doubleTap';
import { ignoreRepeatsThatActAgain } from './utils/heldKey';

import './index.css';

ignoreRepeatsThatActAgain();
ignoreSecondTapsOnSomethingNew();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
