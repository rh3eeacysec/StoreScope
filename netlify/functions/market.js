// StoreScope live market helper. Runs on Netlify (server side), so keys never reach the browser.
// Free sources: Open-Meteo (weather, no key), Google News RSS (headlines, no key),
// data.gov.in mandi prices (optional, needs a free key in the DATA_GOV_API_KEY environment variable).
// Only a city name and a business type come from the browser. No sales data is ever sent here.

const MAX_BODY = 1000, RATE_WINDOW_MS = 60000, RATE_MAX = 10, CACHE_MS = 10 * 60 * 1000, TIMEOUT_MS = 6000, MAX_TEXT = 300000;
const ALLOWED_HOSTS = new Set(['geocoding-api.open-meteo.com', 'api.open-meteo.com', 'news.google.com', 'api.data.gov.in', 'generativelanguage.googleapis.com']);
const NEWS_QUERY = { retail: 'retail shop India', grocery: 'grocery kirana India', restaurant: 'restaurant cafe India', pharmacy: 'pharmacy medical store India', bakery: 'bakery sweet shop India', clothing: 'clothing fashion retail India', electronics: 'mobile electronics shop India', salon: 'salon beauty parlour India', other: 'small business India' };
const hits = new Map(), cache = new Map();

// Optional AI price check: Gemini reads published price pages through Google Search and lists what it found with its sources.
// These figures are read by AI from the web, not calculated or verified by StoreScope, so the app labels them clearly.
async function aiPrices(city, items) {
  const k = process.env.GEMINI_API_KEY;
  if (!k) return { note: 'AI price check is not set up (needs GEMINI_API_KEY on the server).' };
  const model = /^[a-z0-9.-]{3,40}$/.test(process.env.GEMINI_GROUND_MODEL || '') ? process.env.GEMINI_GROUND_MODEL : 'gemini-2.5-flash';
  const prompt = 'Using Google Search, find the latest published wholesale or mandi prices in India for: ' + items.join(', ') + ', for the market nearest to ' + city + '. '
    + 'Reply with one short line per item in this form: Item: lowest to highest price in rupees per quintal or per kg (market, date, source name). '
    + 'Only report a price that a real page shows. If you cannot find one, write: Item: not found. Never guess or estimate. Then add one line: Check the source pages before relying on these prices.';
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8500);
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0, maxOutputTokens: 500 } }),
    });
    if (!res.ok) throw new Error('status ' + res.status);
    const j = await res.json(), cand = j.candidates && j.candidates[0];
    const text = ((cand && cand.content && cand.content.parts) || []).map((x) => x.text || '').join('').replace(/\*\*/g, '').trim().slice(0, 1500);
    const chunks = (cand && cand.groundingMetadata && cand.groundingMetadata.groundingChunks) || [];
    const sources = [];
    for (const c of chunks) { const w = c.web; if (w && /^https:\/\//.test(w.uri || '') && sources.length < 5) sources.push({ title: String(w.title || 'Source').slice(0, 80), url: String(w.uri).slice(0, 600) }); }
    if (!text) return { note: 'The AI could not find prices right now.' };
    if (!sources.length) return { note: 'The AI found no source pages for these prices, so nothing is shown. Try again later.' };
    return { text, sources };
  } catch (e) { console.error('ai prices failed', e && e.message); return { note: 'AI price check is not available right now.' }; }
  finally { clearTimeout(timer); }
}

const json = (status, obj) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  body: JSON.stringify(obj),
});
function rateLimited(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now); hits.set(ip, list);
  if (hits.size > 500) { for (const [k, v] of hits) if (!v.some((t) => now - t < RATE_WINDOW_MS)) hits.delete(k); }
  return list.length > RATE_MAX;
}
function sameOrigin(h) {
  const origin = h.origin || h.Origin, host = h.host || h.Host;
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch (e) { return false; }
}

// Only our own fixed list of hosts can ever be contacted, over https.
async function getText(url) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !ALLOWED_HOSTS.has(u.hostname)) throw new Error('blocked host');
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(u.href, { signal: ctl.signal, headers: { 'User-Agent': 'StoreScope/0.5 (+decision support for small shops)' } });
    if (!res.ok) throw new Error('status ' + res.status);
    return (await res.text()).slice(0, MAX_TEXT);
  } finally { clearTimeout(timer); }
}

const decode = (s) => String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
function parseNews(xml) {
  const out = [];
  const items = String(xml).match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const it of items.slice(0, 10)) {
    const pick = (tag) => { const m = it.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>')); return m ? decode(m[1]) : ''; };
    const link = pick('link'), title = pick('title');
    if (!title || !/^https:\/\//.test(link)) continue;
    out.push({ title: title.slice(0, 200), link: link.slice(0, 500), source: pick('source').slice(0, 60), date: pick('pubDate').slice(5, 16) });
  }
  return out;
}
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);
function parseWeather(j, place) {
  const d = (j && j.daily) || {}, t = d.time || [];
  const days = t.slice(0, 7).map((date, i) => ({ date: String(date).slice(0, 10), tmax: num((d.temperature_2m_max || [])[i]), tmin: num((d.temperature_2m_min || [])[i]), rain: num((d.precipitation_sum || [])[i]) || 0 }))
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.date) && x.tmax !== null && x.tmin !== null);
  return { city: place, days };
}
function parseMandi(j) {
  const recs = (j && Array.isArray(j.records) ? j.records : []).slice(0, 15);
  return recs.map((r) => ({ commodity: String(r.commodity || '').slice(0, 40), market: String(r.market || '').slice(0, 40), min: String(r.min_price ?? r.Min_Price ?? '').slice(0, 10), modal: String(r.modal_price ?? r.Modal_Price ?? '').slice(0, 10), max: String(r.max_price ?? r.Max_Price ?? '').slice(0, 10), date: String(r.arrival_date || r.Arrival_Date || '').slice(0, 12) })).filter((r) => r.commodity);
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' });
  const h = event.headers || {};
  if (!sameOrigin(h)) return json(403, { error: 'Not allowed' });
  if (!String(h['content-type'] || '').toLowerCase().startsWith('application/json')) return json(415, { error: 'Unsupported type' });
  const ip = String(h['x-nf-client-connection-ip'] || h['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  if (rateLimited(ip)) return json(429, { error: 'Too many requests. Please wait a minute.' });
  if (!event.body || event.body.length > MAX_BODY) return json(413, { error: 'Request too large' });
  let body; try { body = JSON.parse(event.body); } catch (e) { return json(400, { error: 'Bad request' }); }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return json(400, { error: 'Bad request' });

  const city = String(body.city || '').trim().replace(/\s+/g, ' ');
  if (!/^[\p{L} .'-]{2,40}$/u.test(city)) return json(400, { error: 'Please send a city name.' });
  if (body.prices === true) {
    const items = (Array.isArray(body.items) ? body.items : []).map((x) => String(x).trim().toLowerCase().replace(/\s+/g, ' ')).filter((x) => /^[a-z ]{2,24}$/.test(x)).slice(0, 5);
    if (!items.length) return json(400, { error: 'Please send item names.' });
    const pk = 'p|' + city.toLowerCase() + '|' + items.join(','), t0 = Date.now(), pc = cache.get(pk);
    if (pc && t0 - pc.t < 3 * CACHE_MS) return json(200, pc.v);
    const v = { city, items, ...(await aiPrices(city, items)) };
    if (v.text) { if (cache.size > 200) cache.clear(); cache.set(pk, { t: t0, v }); }
    return json(200, v);
  }
  const type = Object.prototype.hasOwnProperty.call(NEWS_QUERY, body.type) ? body.type : 'retail';
  const key = city.toLowerCase() + '|' + type, now = Date.now(), c = cache.get(key);
  if (c && now - c.t < CACHE_MS) return json(200, c.v);

  const out = { weather: null, news: [], mandi: null, priceNews: [], mandiNote: '', fetchedAt: new Date().toISOString() };
  let state = '';
  try {
    const g = JSON.parse(await getText('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(city) + '&count=1&language=en&format=json&countryCode=IN'));
    const place = g && g.results && g.results[0];
    if (place && Number.isFinite(place.latitude) && Number.isFinite(place.longitude)) {
      state = String(place.admin1 || '');
      const w = JSON.parse(await getText('https://api.open-meteo.com/v1/forecast?latitude=' + place.latitude.toFixed(3) + '&longitude=' + place.longitude.toFixed(3) + '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=7'));
      out.weather = parseWeather(w, [place.name, state].filter(Boolean).join(', '));
    }
  } catch (e) { console.error('weather failed', e && e.message); }
  const tasks = [(async () => { try { out.news = parseNews(await getText('https://news.google.com/rss/search?q=' + encodeURIComponent(NEWS_QUERY[type] + ' when:7d') + '&hl=en-IN&gl=IN&ceid=IN:en')); } catch (e) { console.error('news failed', e && e.message); } })()];
  if (type === 'grocery' || type === 'restaurant') {
    // Works with no key: real recent price headlines (links to the original news sites).
    tasks.push((async () => { try { out.priceNews = parseNews(await getText('https://news.google.com/rss/search?q=' + encodeURIComponent('mandi price vegetables onion tomato wholesale India when:7d') + '&hl=en-IN&gl=IN&ceid=IN:en')).slice(0, 6); } catch (e) { console.error('price news failed', e && e.message); } })());
    const k = process.env.DATA_GOV_API_KEY;
    if (!k) out.mandiNote = 'Exact mandi price tables need a free data.gov.in key (DATA_GOV_API_KEY). Price headlines below work without it.';
    else tasks.push((async () => { try { out.mandi = parseMandi(JSON.parse(await getText('https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key=' + encodeURIComponent(k) + '&format=json&limit=15' + (state ? '&filters%5Bstate%5D=' + encodeURIComponent(state) : '')))); } catch (e) { console.error('mandi failed', e && e.message); out.mandiNote = 'Mandi prices are not available right now.'; } })());
  }
  await Promise.all(tasks);
  if (!out.weather && !out.news.length && !out.mandi && !out.priceNews.length) return json(502, { error: 'Live sources unreachable' });
  if (cache.size > 200) cache.clear();
  cache.set(key, { t: now, v: out });
  return json(200, out);
};
exports._parse = { parseNews, parseWeather, parseMandi };
