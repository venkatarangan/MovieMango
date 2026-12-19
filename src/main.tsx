import '@fontsource-variable/inter';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import './styles/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { pruneCache } from './db';
import { migrateStreamSeen, pruneStreaming } from './db/streaming';
import { incomingRoute } from './lib/shared';
import { startSync } from './sync/sync';

// Search links such as https://watch.mangoidiots.com/?q=dune (or localhost:5173/?q=dune) open the Search page,
// and the Android Share menu opens /?mm_share_*=… (the manifest's share_target), which goes to the Shared page.
try {
  const route = incomingRoute(location.search, location.pathname);
  if (route) history.replaceState(null, '', route);
} catch {
  /* an odd address must never stop the app from starting */
}

registerSW({ immediate: true });
void pruneCache();
void migrateStreamSeen()
  .then(() => pruneStreaming())
  .catch(() => undefined);
void startSync();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
