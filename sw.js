/* StoreScope offline helper. Pages and scripts are fetched fresh when online and kept for when the shop has no internet.
   Your sales data is never stored here, only the app's own files. */
const CACHE = 'storescope-shell-v10';
const SHELL = ['./', 'index.html', 'styles.css', 'theme.js', 'i18n.js', 'app.js', 'auth.js', 'config.js', 'lib/supabase.js', 'lib/papaparse.min.js', 'lib/chart.umd.js', 'lib/read-excel-file.min.js', 'lib/qrcode.js', 'data/sample_retail.js', 'data/sample_retail.csv', 'data/sample_retail.xlsx', 'data/sample_feedback.csv', 'fx.js', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'fonts/NotoSansDevanagari.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/.netlify/')) return;
  e.respondWith(fetch(e.request).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
