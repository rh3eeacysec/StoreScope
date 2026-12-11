/* StoreScope login and team (Supabase).
   Only the public URL and the public "anon" key are used here (see config.js). The database is protected by
   row-level security rules in supabase/schema.sql, so the key alone cannot read anyone's data.
   If config.js is empty, login is switched off and everything else keeps working on the device. */
(function () {
  'use strict';
  const cfg = window.STORESCOPE_CONFIG || {};
  const hi = () => document.documentElement.lang === 'hi';
  const tr = (en, h) => (hi() ? h : en);
  const $ = (s) => document.querySelector(s);

  // A secret key in a public file would hand your whole database to every visitor. Refuse to start if one is found.
  function keyProblem(key) {
    if (typeof key !== 'string' || !/^[A-Za-z0-9._\-]{20,2000}$/.test(key)) return 'bad';
    if (/^sb_secret_/.test(key)) return 'secret';
    const parts = key.split('.');
    if (parts.length === 3) {
      try {
        const p = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
        if (p && p.role && p.role !== 'anon') return 'secret';
      } catch (e) { return 'bad'; }
    }
    return '';
  }
  const urlOk = /^https:\/\/[a-z0-9]{8,40}\.supabase\.co$/.test(String(cfg.SUPABASE_URL || ''));
  const keyIssue = cfg.SUPABASE_ANON_KEY ? keyProblem(cfg.SUPABASE_ANON_KEY) : 'empty';
  const libOk = !!(window.supabase && typeof window.supabase.createClient === 'function');
  const enabled = urlOk && keyIssue === '' && libOk;
  if (cfg.SUPABASE_ANON_KEY && keyIssue === 'secret') console.error('StoreScope: config.js contains a SECRET key. Login is off. Replace it with the public anon key and rotate the secret key in Supabase.');

  let client = null, session = null, shop = null, members = [];
  const listeners = [];
  const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { /* a listener failed */ } });

  const friendly = (e) => {
    const m = String((e && e.message) || '').toLowerCase();
    if (/invalid login|invalid credentials|email not confirmed/.test(m)) return tr('Email or password is wrong, or the email is not confirmed yet.', 'ईमेल या पासवर्ड ग़लत है, या ईमेल अभी कन्फ़र्म नहीं हुआ।');
    if (/already registered|already been registered/.test(m)) return tr('An account with this email may already exist. Try signing in.', 'इस ईमेल से अकाउंट पहले से हो सकता है। साइन इन करके देखें।');
    if (/rate limit|too many/.test(m)) return tr('Too many tries. Please wait a few minutes.', 'बहुत बार कोशिश हो गई। कुछ मिनट रुकें।');
    if (/password/.test(m)) return tr('Use a stronger password (8 or more characters).', 'ज़्यादा मज़बूत पासवर्ड रखें (8 या ज़्यादा अक्षर)।');
    if (/duplicate|unique/.test(m)) return tr('That email is already in the team.', 'यह ईमेल पहले से टीम में है।');
    if (/at most 10/.test(m)) return tr('A shop can have at most 10 team members.', 'एक दुकान में ज़्यादा से ज़्यादा 10 टीम सदस्य हो सकते हैं।');
    if (/network|fetch|failed/.test(m)) return tr('Could not reach the server. Check your internet and try again.', 'सर्वर तक नहीं पहुँच पाए। इंटरनेट देखें और फिर कोशिश करें।');
    return tr('Something went wrong. Please try again.', 'कुछ गड़बड़ हुई। फिर से कोशिश करें।');
  };
  const goodEmail = (v) => /^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/.test(v) && v.length <= 120;

  async function loadShop() {
    shop = null; members = [];
    if (!session) return;
    const r = await client.from('shops').select('*').limit(1);
    if (r.error) throw r.error;
    shop = (r.data && r.data[0]) || null;
    if (shop) {
      const m = await client.from('members').select('id,email,role,added_at').eq('shop_id', shop.id).order('added_at');
      if (m.error) throw m.error;
      members = m.data || [];
    }
  }

  async function init() {
    if (!enabled) return;
    client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    const s = await client.auth.getSession();
    session = (s.data && s.data.session) || null;
    try { await loadShop(); } catch (e) { /* signed in but the tables are not set up yet */ }
    client.auth.onAuthStateChange((ev, sess) => {
      session = sess || null;
      if (ev === 'SIGNED_IN' && required) { const d = $('#authDialog'); if (d && d.open) d.close(); }
      if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') loadShop().catch(() => {}).then(() => { refreshUi(); emit(); });
    });
    refreshUi(); emit();
  }

  /* ---------- account dialog + header button ---------- */
  let mode = 'in';
  const required = enabled && cfg.REQUIRE_LOGIN !== false;
  // Guests may try the sample shop. Analysing their own file needs sign-in.
  function gate() {
    const need = required && !session;
    document.body.classList.toggle('needlogin', need);
    const w = $('#welcomeSignIn'); if (w) { w.hidden = !need; w.textContent = tr('Sign in to use your own file', 'अपनी फ़ाइल के लिए साइन इन करें'); }
    const n = $('#dropLock'); if (n) { n.hidden = !need; n.textContent = tr('🔒 Sign in first to analyse your own file. The sample shop is free to try.', '🔒 अपनी फ़ाइल जाँचने के लिए पहले साइन इन करें। नमूना दुकान बिना साइन इन आज़माएँ।'); }
  }
  function openDialog(msg) {
    const d = $('#authDialog'); if (!d) return;
    if (typeof d.showModal === 'function' && !d.open) { try { d.showModal(); } catch (e) { /* ignore */ } }
    const m = $('#authMsg'); if (m && msg) { m.textContent = msg; m.hidden = false; }
  }
  function refreshUi() {
    const b = $('#accountBtn'); if (!b) return;
    b.hidden = !enabled;
    if (!enabled) return;
    b.textContent = session ? '👤 ' + String(session.user.email || '').split('@')[0].slice(0, 14) : tr('Sign in', 'साइन इन');
    b.title = session ? tr('Your account', 'आपका अकाउंट') : tr('Sign in or create an account', 'साइन इन करें या अकाउंट बनाएँ');
    const d = $('#authDialog'); if (!d) return;
    $('#authTitle').textContent = session ? tr('Your account', 'आपका अकाउंट') : mode === 'in' ? tr('Sign in', 'साइन इन') : tr('Create your account', 'अपना अकाउंट बनाएँ');
    $('#authForm').hidden = !!session;
    $('#authSigned').hidden = !session;
    $('#authWho').textContent = session ? session.user.email : '';
    $('#authSubmit').textContent = mode === 'in' ? tr('Sign in', 'साइन इन') : tr('Create account', 'अकाउंट बनाएँ');
    $('#authSwitch').textContent = mode === 'in' ? tr('New here? Create an account', 'नए हैं? अकाउंट बनाएँ') : tr('Already have an account? Sign in', 'अकाउंट है? साइन इन करें');
    $('#authForgot').hidden = mode !== 'in';
    $('#authPass').autocomplete = mode === 'in' ? 'current-password' : 'new-password';
    $('#authClose').textContent = tr('Close', 'बंद करें');
    $('#authOut').textContent = tr('Sign out', 'साइन आउट');
    $('#authForgot').textContent = tr('Forgot password?', 'पासवर्ड भूल गए?');
    const lbl = document.querySelectorAll('#authForm label span'); if (lbl[0]) lbl[0].textContent = tr('Email', 'ईमेल'); if (lbl[1]) lbl[1].textContent = tr('Password (8+ characters)', 'पासवर्ड (8+ अक्षर)');
    gate();
    $('#authNote').textContent = tr('Your sales files are never uploaded. Login only saves your shop profile and team list.', 'आपकी बिक्री की फ़ाइलें कभी अपलोड नहीं होतीं। लॉगिन सिर्फ़ दुकान की प्रोफ़ाइल और टीम की लिस्ट सेव करता है।');
  }
  const say = (txt, bad) => { const m = $('#authMsg'); m.textContent = txt; m.className = 'authmsg ' + (bad ? 'bad' : 'ok'); m.hidden = !txt; };

  function wire() {
    const b = $('#accountBtn'); if (!b) return;
    const wb = $('#welcomeSignIn'); if (wb) wb.addEventListener('click', () => openDialog());
    b.addEventListener('click', () => { say(''); refreshUi(); const d = $('#authDialog'); if (typeof d.showModal === 'function') d.showModal(); });
    $('#authClose').addEventListener('click', () => $('#authDialog').close());
    $('#authSwitch').addEventListener('click', () => { mode = mode === 'in' ? 'up' : 'in'; say(''); refreshUi(); });
    $('#authOut').addEventListener('click', async () => { await api.signOut(); $('#authDialog').close(); refreshUi(); });
    $('#authForgot').addEventListener('click', async () => {
      const email = $('#authEmail').value.trim().toLowerCase();
      if (!goodEmail(email)) return say(tr('Type your email above first.', 'पहले ऊपर अपना ईमेल लिखें।'), true);
      try { await api.resetPassword(email); say(tr('If this email has an account, a reset link is on its way.', 'अगर इस ईमेल का अकाउंट है, तो रीसेट लिंक भेजा जा रहा है।')); } catch (e) { say(friendly(e), true); }
    });
    $('#authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = $('#authEmail').value.trim().toLowerCase(), pw = $('#authPass').value;
      if (!goodEmail(email)) return say(tr('Please type a valid email.', 'सही ईमेल लिखें।'), true);
      if (pw.length < 8 || pw.length > 72) return say(tr('Password must be 8 to 72 characters.', 'पासवर्ड 8 से 72 अक्षर का होना चाहिए।'), true);
      $('#authSubmit').disabled = true; say(tr('Please wait…', 'कृपया रुकें…'));
      try {
        if (mode === 'in') { await api.signIn(email, pw); say(''); $('#authDialog').close(); }
        else {
          const r = await api.signUp(email, pw);
          say(r.needsConfirm ? tr('Almost done. Open the email we sent and click the link, then sign in.', 'लगभग हो गया। हमारा भेजा ईमेल खोलें, लिंक दबाएँ, फिर साइन इन करें।') : tr('Account created.', 'अकाउंट बन गया।'));
          if (!r.needsConfirm) $('#authDialog').close();
        }
        $('#authPass').value = '';
      } catch (er) { say(friendly(er), true); }
      $('#authSubmit').disabled = false;
    });
  }

  /* ---------- public API ---------- */
  const api = {
    enabled, required, needLogin: () => required && !session, openDialog, friendly, goodEmail, refreshUi,
    user: () => (session ? { id: session.user.id, email: session.user.email } : null),
    shop: () => shop, members: () => members.slice(),
    token: () => (session ? session.access_token : null),
    onChange: (f) => listeners.push(f),
    async signIn(email, pw) { const r = await client.auth.signInWithPassword({ email, password: pw }); if (r.error) throw r.error; },
    async signUp(email, pw) {
      const r = await client.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + '/' } });
      if (r.error) throw r.error;
      return { needsConfirm: !(r.data && r.data.session) };
    },
    async signOut() { await client.auth.signOut(); },
    async resetPassword(email) { const r = await client.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' }); if (r.error) throw r.error; },
    // Create or update the signed-in owner's shop row. Only whitelisted fields are sent.
    async saveShop(p) {
      if (!session) throw new Error('not signed in');
      const row = { name: String(p.name || '').trim().slice(0, 80), gstin: p.gstin || null, city: p.city ? String(p.city).slice(0, 60) : null, phone: p.phone || null, address: p.address ? String(p.address).slice(0, 200) : null, biz_type: p.biz_type || null, upi_id: p.upi_id || null };
      if (!row.name) throw new Error('Shop name is needed');
      const r = shop
        ? await client.from('shops').update(row).eq('id', shop.id).select().single()
        : await client.from('shops').insert(Object.assign({ owner_id: session.user.id }, row)).select().single();
      if (r.error) throw r.error;
      shop = r.data; emit(); return shop;
    },
    async addMember(email, role) {
      if (!shop) throw new Error('Save your shop first');
      email = String(email || '').trim().toLowerCase();
      if (!goodEmail(email)) throw new Error('Please type a valid email.');
      const r = await client.from('members').insert({ shop_id: shop.id, email, role: role === 'manager' ? 'manager' : 'staff' }).select('id,email,role,added_at').single();
      if (r.error) throw r.error;
      members.push(r.data); emit(); return r.data;
    },
    async removeMember(id) {
      const r = await client.from('members').delete().eq('id', id);
      if (r.error) throw r.error;
      members = members.filter((m) => m.id !== id); emit();
    },
    // Deletes the owner's online shop profile and its team list (the team rows are removed with it). The sign-in account itself cannot be deleted from the browser.
    async deleteShop() {
      if (!session || !shop) throw new Error('nothing to delete');
      const r = await client.from('shops').delete().eq('id', shop.id);
      if (r.error) throw r.error;
      shop = null; members = []; emit();
    },
    isOwner: () => !!(shop && session && shop.owner_id === session.user.id),
  };
  window.SSAuth = api;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { wire(); init(); });
  else { wire(); init(); }
})();
