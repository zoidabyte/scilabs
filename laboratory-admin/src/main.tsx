import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import './index.css';

// Students scan a QR code that opens /student. Each side loads only its own code, so a
// phone never downloads the admin app (or its Firebase files) just to request apparatus.
const isStudentRoute = /^\/student(\/|$)/.test(window.location.pathname);

const Root = lazy(async () => (isStudentRoute ? await import('./student/StudentApp') : await import('./App')));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Suspense
      fallback={
        <p role="status" className="py-24 text-center text-sm text-slate-600 dark:text-slate-400">
          Loading…
        </p>
      }
    >
      <Root />
    </Suspense>
    <Analytics />
  </React.StrictMode>,
);