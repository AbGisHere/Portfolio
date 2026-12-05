'use client';

import { useEffect } from 'react';
import ErrorScreen, { actionClass } from '@/components/ErrorScreen';
import { fontVariables } from './fonts';
import './globals.css';

// Last resort: the root layout itself failed, so this replaces it and brings
// its own <html>, fonts and styles. The renderers stay off — they may be
// what broke — and the scene falls back to the opening's sky as a still.
export default function GlobalError({ error }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // The layout's theme script is gone with the layout, so this <html> never
  // got `data-theme`: read the visitor's choice here, as that script does.
  useEffect(() => {
    try {
      const t = localStorage.getItem('abg-theme');
      if (t === 'day' || t === 'night') document.documentElement.dataset.theme = t;
    } catch {}
  }, []);

  return (
    <html lang="en" className={fontVariables}>
      <body>
        <ErrorScreen
          live={false}
          title="Lost the trail."
          message="Something broke while loading the site."
        >
          {/* A full reload: the app shell is what failed, so re-rendering or
              refetching inside it can't recover. */}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className={actionClass}
          >
            Try again
          </button>
          {/* Likewise a full navigation, not a client-side one. */}
          <a href="/" className={actionClass}>
            Back to the start
          </a>
        </ErrorScreen>
      </body>
    </html>
  );
}
