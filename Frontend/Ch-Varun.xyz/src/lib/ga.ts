// Google Analytics 4, loaded only when VITE_GA_MEASUREMENT_ID is set and the
// visitor has accepted the cookie banner. Called from trackPageView, which is
// itself replayed on Accept, so there is no separate start-up hook.
import { getConsent } from './analytics';

const ID = (import.meta.env.VITE_GA_MEASUREMENT_ID ?? '').trim();

type GtagWindow = Window & { dataLayer?: unknown[] };
let loaded = false;

// gtag.js requires the `arguments` object itself on dataLayer, not an array.
/* eslint-disable prefer-rest-params, @typescript-eslint/no-unused-vars */
function gtag(_cmd: string, ..._rest: unknown[]) {
  const w = window as GtagWindow;
  (w.dataLayer = w.dataLayer || []).push(arguments);
}
/* eslint-enable prefer-rest-params, @typescript-eslint/no-unused-vars */

function load() {
  if (loaded) return;
  loaded = true;
  gtag('js', new Date());
  gtag('config', ID, { send_page_view: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`;
  document.head.appendChild(s);
}

export function gaPageView(path: string) {
  if (!ID || getConsent() !== 'granted' || path.startsWith('/admin')) return;
  load();
  const page_location = location.href;
  // Route effects run before the page sets its <title>; read it a moment later.
  setTimeout(() => gtag('event', 'page_view', { page_location, page_path: path, page_title: document.title }), 300);
}
