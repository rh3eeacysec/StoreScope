/* StoreScope — every figure is calculated in code, then AI explains it in plain words. */
(function () {
  'use strict';

  /* ---------------- helpers ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const fmt = (n, d = 1) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: d });
  const signPct = (n) => (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  const pad = (n) => String(n).padStart(2, '0');
  let lang = 'en';
  try { if (localStorage.getItem('storescope.lang') === 'hi') lang = 'hi'; } catch (e) { /* storage unavailable */ }
  const T = (en, hi) => (lang === 'hi' ? hi : en); // English / simple Hindi
  const MONTHS = [['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], ['जन', 'फ़र', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल', 'अग', 'सित', 'अक्टू', 'नव', 'दिस']];
  const mon = (i) => MONTHS[lang === 'hi' ? 1 : 0][i];
  const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const WD_HI = ['सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार', 'रविवार'];
  const WD_HI_SHORT = ['सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि', 'रवि'];
  const wdn = (w) => (lang === 'hi' ? WD_HI[w.i] : w.name);
  const wds = (w) => (lang === 'hi' ? WD_HI_SHORT[w.i] : w.name.slice(0, 3));
  const dayNum = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const dayIso = (n) => { const t = new Date(n * 86400000); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); };
  const dayLabel = (n) => { const t = new Date(n * 86400000); return t.getUTCDate() + ' ' + mon(t.getUTCMonth()); };
  const pctChange = (now, before) => (before > 0 ? ((now - before) / before) * 100 : null);

  const mem = {};
  const store = {
    get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : (mem[k] || null); } catch (e) { return mem[k] || null; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable: keep in memory */ } },
  };

  /* ---------------- config ---------------- */
  const MAX_BYTES = 5 * 1024 * 1024;
  const MAX_ROWS = 10000;
  const REQUIRED = ['date', 'product', 'quantity', 'unit_price'];
  const SYN = {
    date: ['date', 'sale_date', 'order_date', 'bill_date', 'day'],
    product: ['product', 'item', 'product_name', 'item_name'],
    category: ['category', 'product_category', 'type'],
    quantity: ['quantity', 'qty', 'units', 'units_sold', 'quantity_sold'],
    unit_price: ['unit_price', 'price', 'selling_price', 'rate'],
    unit_cost: ['unit_cost', 'cost', 'cost_price', 'purchase_price'],
    stock_left: ['stock_left', 'stock', 'closing_stock', 'current_stock', 'in_stock'],
    invoice_no: ['invoice_no', 'invoice', 'bill_no', 'order_id', 'invoice_number'],
    location: ['location', 'branch', 'store', 'outlet', 'area', 'shop_location', 'store_name'],
  };
  const SYN_MAP = {};
  Object.keys(SYN).forEach((k) => SYN[k].forEach((a) => { SYN_MAP[a] = k; }));
  const normHeader = (h) => {
    const k = String(h).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    return SYN_MAP[k] || k;
  };

  // Approximate dates. Check them before relying on them. Ideas are general retail ideas to try, not predictions.
  const FESTIVALS = [
    { name: 'Christmas', hi: 'क्रिसमस', date: '2026-12-25', tags: ['gift', 'festive', 'winter', 'toy', 'light', 'decor'],
      ideas: ['Make ready-to-gift hampers (for example a gift box plus a candle) at 2 or 3 price points such as ₹199, ₹499 and ₹999.',
        'Put fairy lights and decor at the shop front, and winter items (caps, mufflers) near the counter.',
        'Start 2 to 3 weeks before. Take advance orders for bulk gifts from offices, schools and neighbours.',
        'Offer free simple gift wrapping to make buying a gift quick.'],
      ideasHi: ['तैयार गिफ़्ट हैम्पर बनाएँ (जैसे गिफ़्ट बॉक्स के साथ कैंडल), 2-3 दाम में, जैसे ₹199, ₹499 और ₹999।',
        'दुकान के आगे लाइट और सजावट लगाएँ, और सर्दी का सामान (टोपी, मफ़लर) काउंटर के पास रखें।',
        '2-3 हफ़्ते पहले शुरू करें। दफ़्तर, स्कूल और पड़ोसियों से थोक गिफ़्ट के एडवांस ऑर्डर लें।',
        'गिफ़्ट आसानी से ख़रीदा जा सके, इसलिए मुफ़्त सादी पैकिंग दें।'] },
    { name: 'New Year', hi: 'नया साल', date: '2027-01-01', tags: ['gift', 'stationery', 'diary', 'notebook', 'planner'],
      ideas: ['Create a "new year, new notebook" bundle: notebook, pen pack and sticky notes.',
        'Pitch diaries and planners to students and office staff with a small combo offer.',
        'Put greeting cards and small gifts near the billing counter for last-minute buyers.',
        'Remind regular customers by WhatsApp message about the combo a few days before.'],
      ideasHi: ['"नया साल, नई कॉपी" कॉम्बो बनाएँ: कॉपी, पेन पैक और स्टिकी नोट्स।',
        'स्टूडेंट और दफ़्तर वालों को डायरी और प्लानर छोटे कॉम्बो ऑफ़र के साथ दिखाएँ।',
        'आख़िरी समय में ख़रीदने वालों के लिए ग्रीटिंग कार्ड और छोटे गिफ़्ट बिलिंग काउंटर के पास रखें।',
        'कुछ दिन पहले पुराने ग्राहकों को WhatsApp पर कॉम्बो की याद दिलाएँ।'] },
    { name: 'Makar Sankranti / Pongal', hi: 'मकर संक्रांति / पोंगल', date: '2027-01-14', tags: ['festive', 'gift', 'sweet', 'winter', 'rangoli', 'colour', 'color'],
      ideas: ['Stock rangoli and kolam colours and decor items where people see them first.',
        'Pack small festive gift sets that are ready to hand over.',
        'Keep warm winter items visible, since the weather is still cold.',
        'Put up a simple festive window display a week before.'],
      ideasHi: ['रंगोली और कोलम के रंग और सजावट का सामान ऐसी जगह रखें जहाँ सबसे पहले नज़र पड़े।',
        'छोटे त्योहारी गिफ़्ट सेट पहले से पैक करके रखें।',
        'गर्म सर्दी का सामान सामने रखें, क्योंकि अभी ठंड है।',
        'एक हफ़्ते पहले सादी त्योहारी विंडो डिस्प्ले लगाएँ।'] },
    { name: 'Republic Day', hi: 'गणतंत्र दिवस', date: '2027-01-26', tags: ['flag', 'stationery', 'gift'],
      ideas: ['Ask nearby schools and offices what they need for their programmes: flags, badges, stationery, small prizes.',
        'Offer bulk prices for schools, with a simple quote you can send quickly.',
        'Keep drawing and craft supplies in stock for school activities.'],
      ideasHi: ['पास के स्कूल और दफ़्तरों से पूछें कि कार्यक्रम के लिए क्या चाहिए: झंडे, बैज, स्टेशनरी, छोटे इनाम।',
        'स्कूलों के लिए थोक भाव दें, और जल्दी भेजने लायक सादा कोटेशन रखें।',
        'स्कूल की गतिविधियों के लिए ड्रॉइंग और क्राफ़्ट का सामान स्टॉक में रखें।'] },
    { name: "Valentine's Day", hi: 'वैलेंटाइन डे', date: '2027-02-14', tags: ['gift', 'candle', 'frame', 'card'],
      ideas: ['Bundle photo frames with candles or cards as ready-to-gift sets.',
        'Add a small "write your own message" corner with cards and pens.',
        'Show a few budget gifts clearly priced, so shoppers decide quickly.',
        'Decorate the window a week early so people notice the shop on their way.'],
      ideasHi: ['फ़ोटो फ़्रेम के साथ कैंडल या कार्ड जोड़कर तैयार गिफ़्ट सेट बनाएँ।',
        'कार्ड और पेन के साथ "अपना संदेश खुद लिखें" का छोटा कोना बनाएँ।',
        'कम बजट के कुछ गिफ़्ट साफ़ दाम के साथ दिखाएँ, ताकि ग्राहक जल्दी तय करें।',
        'एक हफ़्ता पहले विंडो सजाएँ, ताकि आते-जाते लोगों की नज़र पड़े।'] },
    { name: 'Holi', hi: 'होली', date: '2027-03-22', tags: ['colour', 'color', 'festive', 'gift', 'rangoli'],
      ideas: ['Stock colours and water-play items early, and sell family packs.',
        'Make a "Holi kit": colours, pichkari and a gift item.',
        'Keep stock of items people need after the festival, like towels and storage boxes.',
        'Put the Holi display at the entrance two weeks before.'],
      ideasHi: ['रंग और पानी वाले खेल का सामान जल्दी मँगाएँ, और फ़ैमिली पैक बेचें।',
        '"होली किट" बनाएँ: रंग, पिचकारी और एक गिफ़्ट।',
        'त्योहार के बाद काम आने वाला सामान रखें, जैसे तौलिए और स्टोरेज बॉक्स।',
        'दो हफ़्ते पहले होली का डिस्प्ले दरवाज़े पर लगाएँ।'] },
  ];
  const fname = (f) => T(f.name, f.hi);
  const fideas = (f) => (state.biz !== 'retail' && TYPE_IDEAS[state.biz] ? TYPE_IDEAS[state.biz][lang === 'hi' ? 'hi' : 'en'] : lang === 'hi' ? f.ideasHi : f.ideas);

  /* Business types: only the rules change, the maths stays the same. */
  const BIZ = {
    retail: { en: 'Retail shop', hi: 'खुदरा दुकान', reorder: 7, slow: 60, cover: 14, extra: [] },
    grocery: { en: 'Grocery / kirana', hi: 'किराना दुकान', reorder: 5, slow: 45, cover: 10, extra: ['sweet', 'oil', 'dry', 'flour', 'atta', 'ghee', 'sugar', 'puja', 'rice', 'dal', 'masala'] },
    restaurant: { en: 'Restaurant / cafe', hi: 'रेस्टोरेंट / कैफ़े', reorder: 3, slow: 14, cover: 5, extra: ['combo', 'thali', 'sweet', 'cake', 'dessert', 'coffee', 'chai', 'pizza', 'burger'] },
    pharmacy: { en: 'Pharmacy / medical', hi: 'मेडिकल स्टोर', reorder: 10, slow: 90, cover: 30, extra: ['vitamin', 'cold', 'cough', 'sanitizer', 'mask', 'balm', 'ors'] },
    bakery: { en: 'Bakery / sweet shop', hi: 'बेकरी / मिठाई की दुकान', reorder: 2, slow: 7, cover: 3, extra: ['cake', 'sweet', 'mithai', 'cookie', 'bread', 'laddu', 'barfi', 'pastry', 'dry fruit'] },
    clothing: { en: 'Clothing / boutique', hi: 'कपड़ों की दुकान', reorder: 7, slow: 75, cover: 21, extra: ['kurta', 'saree', 'shirt', 'jeans', 'dress', 'jacket', 'sweater', 'ethnic', 'lehenga', 'dupatta'] },
    electronics: { en: 'Electronics / mobile shop', hi: 'इलेक्ट्रॉनिक्स / मोबाइल की दुकान', reorder: 7, slow: 60, cover: 14, extra: ['charger', 'earphone', 'cable', 'cover', 'speaker', 'light', 'led', 'power bank', 'phone'] },
    salon: { en: 'Salon / beauty services', hi: 'सैलून / ब्यूटी सर्विस', reorder: 10, slow: 60, cover: 21, extra: ['facial', 'hair', 'bridal', 'makeup', 'spa', 'waxing', 'cream', 'shampoo'] },
    other: { en: 'Other business', hi: 'दूसरा कारोबार', reorder: 7, slow: 60, cover: 14, extra: [] },
  };
  const TYPE_IDEAS = {
    grocery: { en: ['Pack festival hampers: dry fruits, sweets, ghee or oil in gift packs at 2 or 3 price points.', 'Stock extra puja items, sugar, flour, oil and dal 1 to 2 weeks before. Festival cooking raises demand.', 'Offer combo packs (for example atta + oil + dal) and display them near the counter.', 'Take WhatsApp orders from regular customers and offer free home delivery nearby.'],
      hi: ['त्योहारी हैम्पर बनाएँ: सूखे मेवे, मिठाई, घी या तेल के गिफ़्ट पैक, 2-3 दाम में।', 'त्योहार से 1-2 हफ़्ते पहले पूजा का सामान, चीनी, आटा, तेल और दाल ज़्यादा रखें। त्योहार में खाना ज़्यादा बनता है।', 'कॉम्बो पैक बनाएँ (जैसे आटा + तेल + दाल) और काउंटर के पास रखें।', 'पुराने ग्राहकों से WhatsApp पर ऑर्डर लें और पास में मुफ़्त होम डिलीवरी दें।'] },
    restaurant: { en: ['Make a festive special or thali and put it on a simple board at the entrance.', 'Offer family combos and pre-booking for group meals or office orders.', 'Plan stock for the special menu in advance and keep it short, so food is not wasted.', 'Tell regular customers about the special on WhatsApp 2 or 3 days before.'],
      hi: ['त्योहार की स्पेशल थाली या डिश बनाएँ और दरवाज़े पर सादे बोर्ड पर लिखें।', 'फ़ैमिली कॉम्बो दें, और ग्रुप या दफ़्तर के ऑर्डर की एडवांस बुकिंग लें।', 'स्पेशल मेन्यू का सामान पहले से सोचकर मँगाएँ और मेन्यू छोटा रखें, ताकि खाना बर्बाद न हो।', '2-3 दिन पहले पुराने ग्राहकों को WhatsApp पर स्पेशल बताएँ।'] },
    pharmacy: { en: ['Keep seasonal health items ready: cough and cold items in winter, rehydration and sunscreen in summer. Check your file to see what sold well last season.', 'Offer home delivery for senior customers and regular monthly medicines.', 'Keep a reminder list of regular customers for monthly refills (ask their permission first).', 'Check expiry dates yourself. This file has no expiry column, so StoreScope cannot warn you.'],
      hi: ['मौसम के हिसाब से सामान तैयार रखें: सर्दी में खाँसी-ज़ुकाम का सामान, गर्मी में ORS और सनस्क्रीन। अपनी फ़ाइल में देखें पिछले मौसम में क्या ज़्यादा बिका।', 'बुज़ुर्ग ग्राहकों और हर महीने की दवा लेने वालों को होम डिलीवरी दें।', 'हर महीने दवा लेने वाले ग्राहकों की रिमाइंडर लिस्ट रखें (पहले उनसे पूछ लें)।', 'एक्सपायरी तारीख़ आप ख़ुद देखें। इस फ़ाइल में एक्सपायरी का कॉलम नहीं है, इसलिए StoreScope चेतावनी नहीं दे सकता।'] },
  };
  TYPE_IDEAS.bakery = { en: ['Pre-book festival sweet boxes and cakes 1 to 2 weeks early, with a simple price list on WhatsApp.', 'Make 2 or 3 ready gift boxes at fixed prices, so buying is quick.', 'Bake or stock by recent daily sales and keep the festival range short. Fresh items cannot wait on the shelf.', 'Offer corporate and society orders with a small bulk discount that you choose.'],
    hi: ['त्योहार की मिठाई के डिब्बे और केक 1-2 हफ़्ते पहले बुक करें, WhatsApp पर सादी रेट लिस्ट के साथ।', '2-3 तैयार गिफ़्ट बॉक्स तय दाम पर रखें, ताकि ख़रीदना आसान रहे।', 'हाल की रोज़ की बिक्री के हिसाब से बनाएँ या मँगाएँ, और त्योहार की रेंज छोटी रखें। ताज़ा चीज़ें शेल्फ़ पर रुक नहीं सकतीं।', 'दफ़्तर और सोसाइटी के ऑर्डर लें, और आपकी तय की हुई छोटी थोक छूट दें।'] };
  TYPE_IDEAS.clothing = { en: ['Show festive and wedding-season outfits at the front, with a simple "new arrivals" board.', 'Offer matching sets or "buy 2" deals on slow-moving sizes and colours. You decide the offer.', 'Take WhatsApp photos of new stock to regular customers before it reaches the shelf.', 'Offer quick alterations or free fitting help to make the decision easier.'],
    hi: ['त्योहार और शादी के सीज़न के कपड़े सामने रखें, और "नया माल" का सादा बोर्ड लगाएँ।', 'धीमे बिकने वाले साइज़ और रंगों पर मैचिंग सेट या "2 लो" ऑफ़र दें। ऑफ़र आप तय करें।', 'नया माल शेल्फ़ पर आने से पहले पुराने ग्राहकों को WhatsApp पर फ़ोटो भेजें।', 'फ़ैसला आसान करने के लिए जल्दी अल्टरेशन या मुफ़्त फ़िटिंग में मदद दें।'] };
  TYPE_IDEAS.electronics = { en: ['Bundle phone cases, chargers and screen guards as a "new phone kit".', 'Feature festival gifts such as speakers, power banks and decor lights near the counter.', 'Keep fast-selling cables and chargers well stocked, since people buy them in a hurry.', 'Tell customers about warranty and service clearly. Trust brings repeat buyers.'],
    hi: ['फ़ोन कवर, चार्जर और स्क्रीन गार्ड को "नया फ़ोन किट" बनाकर दें।', 'त्योहार के गिफ़्ट जैसे स्पीकर, पावर बैंक और सजावट की लाइट काउंटर के पास रखें।', 'जल्दी बिकने वाले केबल और चार्जर का स्टॉक भरपूर रखें, क्योंकि लोग जल्दी में ख़रीदते हैं।', 'वारंटी और सर्विस साफ़ बताएँ। भरोसे से ग्राहक दोबारा आते हैं।'] };
  TYPE_IDEAS.salon = { en: ['Create festive and wedding-season packages (for example facial + hair + makeup) with a clear price.', 'Take advance bookings for busy days and share open slots on WhatsApp.', 'Keep a short list of products you use most, so you do not run out on a busy day.', 'Ask happy customers for a quick review or to bring a friend. You decide any reward.'],
    hi: ['त्योहार और शादी के सीज़न के पैकेज बनाएँ (जैसे फ़ेशियल + हेयर + मेकअप), साफ़ दाम के साथ।', 'व्यस्त दिनों की एडवांस बुकिंग लें और ख़ाली स्लॉट WhatsApp पर बताएँ।', 'जो प्रोडक्ट सबसे ज़्यादा लगते हैं उनकी छोटी लिस्ट रखें, ताकि व्यस्त दिन पर ख़त्म न हो।', 'ख़ुश ग्राहकों से छोटा रिव्यू या दोस्त को लाने को कहें। कोई इनाम देना हो तो आप तय करें।'] };
  const state = { datasets: [], active: 0, biz: 'retail' };
  try { const b = localStorage.getItem('storescope.biz'); if (b && BIZ[b]) state.biz = b; } catch (e) { /* storage unavailable */ }
  const cfg = () => BIZ[state.biz];

  /* ---------------- parsing & cleaning ---------------- */
  function parseDate(raw) {
    if (raw === null || raw === undefined) return null;
    const s = String(raw).trim();
    if (!s) return null;
    let m, y, mo, d, fixed = false;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/))) {
      y = +m[1]; mo = +m[2]; d = +m[3];
      fixed = !/^\d{4}-\d{2}-\d{2}$/.test(s);
    } else if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/))) {
      d = +m[1]; mo = +m[2]; y = +m[3]; fixed = true; // read as day-month-year (India)
    } else return null;
    const t = new Date(Date.UTC(y, mo - 1, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
    return { day: dayNum(y, mo, d), fixed };
  }
  function parseNum(v) {
    if (v === null || v === undefined) return null;
    const s = String(v).replace(/[₹,\s]/g, '').replace(/^Rs\.?/i, '');
    if (s === '') return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function cleanRows(rows, fields) {
    const hasInvoice = fields.includes('invoice_no');
    // canonical product spelling = most frequent trimmed variant per case-insensitive key
    const variants = new Map();
    rows.forEach((r) => {
      const raw = String(r.product == null ? '' : r.product).trim().replace(/\s+/g, ' ');
      if (!raw) return;
      const k = raw.toLowerCase();
      if (!variants.has(k)) variants.set(k, new Map());
      const mv = variants.get(k);
      mv.set(raw, (mv.get(raw) || 0) + 1);
    });
    const canon = new Map();
    variants.forEach((mv, k) => {
      let best = null, bc = -1;
      mv.forEach((c, name) => { if (c > bc) { best = name; bc = c; } });
      canon.set(k, best);
    });

    const used = [], excluded = [], seen = new Set(), locCanon = new Map();
    const ex = { date: [], name: [] };
    const st = { total: rows.length, duplicates: 0, dateFixed: 0, nameFixed: 0, badDate: 0, missingQty: 0, missingPrice: 0, nonPositive: 0, missingProduct: 0, cleanAsUploaded: 0, missingStock: 0 };
    const skip = (rowNo, kind, reason, r) => excluded.push({ row: rowNo, kind, reason, raw: r });

    rows.forEach((r, i) => {
      const rowNo = i + 2; // header is row 1
      const rawProd = String(r.product == null ? '' : r.product);
      const pTrim = rawProd.trim().replace(/\s+/g, ' ');
      if (!pTrim) { st.missingProduct++; skip(rowNo, 'missing', ['Product name is missing', 'प्रोडक्ट का नाम नहीं है'], r); return; }
      const prod = canon.get(pTrim.toLowerCase());
      const dp = parseDate(r.date);
      const q = parseNum(r.quantity), p = parseNum(r.unit_price);
      const c = parseNum(r.unit_cost), stock = parseNum(r.stock_left);
      const inv = r.invoice_no == null ? '' : String(r.invoice_no).trim();

      if (hasInvoice && inv) {
        const key = [inv, dp ? dp.day : String(r.date), prod.toLowerCase(), q, p].join('|');
        if (seen.has(key)) { st.duplicates++; skip(rowNo, 'duplicate', ['Duplicate of an earlier row (same invoice, date, product, quantity and price). Removed.', 'पहले वाली लाइन की नक़ल है (वही बिल, तारीख़, प्रोडक्ट, मात्रा और दाम)। हटा दी।'], r); return; }
        seen.add(key);
      }
      if (!dp) { st.badDate++; skip(rowNo, 'date', ['Date is missing or not understood', 'तारीख़ नहीं है या समझ नहीं आई'], r); return; }
      if (q === null) { st.missingQty++; skip(rowNo, 'missing', ['Quantity is missing. Not guessed, left out of the numbers.', 'मात्रा नहीं लिखी। अंदाज़ा नहीं लगाया, आँकड़ों से बाहर रखी।'], r); return; }
      if (p === null) { st.missingPrice++; skip(rowNo, 'missing', ['Price is missing. Not guessed, left out of the numbers.', 'दाम नहीं लिखा। अंदाज़ा नहीं लगाया, आँकड़ों से बाहर रखा।'], r); return; }
      if (q <= 0) { st.nonPositive++; skip(rowNo, 'invalid', ['Zero or negative quantity (maybe a return). Not counted as a sale.', 'मात्रा शून्य या माइनस है (शायद वापसी)। बिक्री में नहीं गिनी।'], r); return; }
      if (p < 0) { st.nonPositive++; skip(rowNo, 'invalid', ['Negative price. Left out.', 'दाम माइनस में है। छोड़ दिया।'], r); return; }

      const nameChanged = rawProd !== prod;
      if (dp.fixed) { st.dateFixed++; if (ex.date.length < 3) { const pr = [String(r.date).trim(), dayIso(dp.day)]; if (!ex.date.some((x) => x[0] === pr[0] && x[1] === pr[1])) ex.date.push(pr); } }
      if (nameChanged) { st.nameFixed++; if (ex.name.length < 3 && !ex.name.some((x) => x[0] === rawProd)) ex.name.push([rawProd, prod]); }
      if (!dp.fixed && !nameChanged) st.cleanAsUploaded++;
      if (stock === null && fields.includes('stock_left')) st.missingStock++;
      const locRaw = r.location == null ? '' : String(r.location).trim().replace(/\s+/g, ' ').slice(0, 40);
      let loc = '';
      if (locRaw) { const lk = locRaw.toLowerCase(); if (!locCanon.has(lk)) locCanon.set(lk, locRaw); loc = locCanon.get(lk); }
      used.push({ idx: i, day: dp.day, product: prod, category: r.category ? String(r.category).trim() : '', qty: q, price: p, cost: c, stock, invoice: inv, loc });
    });

    const unique = st.total - st.duplicates;
    return {
      used, excluded, stats: st, examples: ex,
      healthBefore: st.total ? Math.round((st.cleanAsUploaded / st.total) * 100) : 0,
      healthAfter: unique ? Math.round((used.length / unique) * 100) : 0,
      dedupeSkipped: !hasInvoice,
    };
  }

  /* ---------------- calculations ---------------- */
  function compute(rows) {
    let minDay = Infinity, maxDay = -Infinity;
    rows.forEach((r) => { if (r.day < minDay) minDay = r.day; if (r.day > maxDay) maxDay = r.day; });
    const span = maxDay - minDay + 1;
    const hasPrev = span >= 45;
    const in30 = (d) => d > maxDay - 30;
    const inPrev = (d) => d <= maxDay - 30 && d > maxDay - 60;

    const newK = () => ({ rev: 0, revC: 0, cost: 0, units: 0, orders: new Set(), lines: 0 });
    const K = { all: newK(), k30: newK(), k60: newK() };
    const add = (k, r) => {
      const rev = r.qty * r.price;
      k.rev += rev; k.units += r.qty; k.lines++;
      k.orders.add(r.invoice || 'row' + r.idx);
      if (r.cost !== null) { k.revC += rev; k.cost += r.qty * r.cost; }
    };

    const P = new Map(), C = new Map(), L = new Map();
    const daily = new Map(), weeks = new Map(), wd = Array.from({ length: 7 }, () => ({ rev: 0, days: new Set() }));
    rows.forEach((r) => {
      add(K.all, r);
      if (in30(r.day)) add(K.k30, r); else if (inPrev(r.day)) add(K.k60, r);
      let o = P.get(r.product);
      if (!o) { o = { product: r.product, category: r.category, units: 0, rev: 0, revC: 0, cost: 0, u30: 0, r30: 0, u60: 0, r60: 0, stock: null, sDay: -1, sIdx: -1, lastCost: null }; P.set(r.product, o); }
      const rev = r.qty * r.price;
      daily.set(r.day, (daily.get(r.day) || 0) + rev);
      o.units += r.qty; o.rev += rev;
      if (r.cost !== null) { o.revC += rev; o.cost += r.qty * r.cost; o.lastCost = r.cost; }
      if (in30(r.day)) { o.u30 += r.qty; o.r30 += rev; } else if (inPrev(r.day)) { o.u60 += r.qty; o.r60 += rev; }
      if (r.stock !== null && (r.day > o.sDay || (r.day === o.sDay && r.idx > o.sIdx))) { o.stock = r.stock; o.sDay = r.day; o.sIdx = r.idx; }
      if (r.loc) {
        let lo = L.get(r.loc);
        if (!lo) { lo = { name: r.loc, rev: 0, units: 0, r30: 0, r60: 0, prod: new Map() }; L.set(r.loc, lo); }
        lo.rev += rev; lo.units += r.qty; if (in30(r.day)) lo.r30 += rev; else if (inPrev(r.day)) lo.r60 += rev;
        lo.prod.set(r.product, (lo.prod.get(r.product) || 0) + rev);
      }
      const cat = r.category || 'Uncategorised';
      C.set(cat, (C.get(cat) || 0) + rev);
      const ws = r.day - ((r.day + 3) % 7);
      const w = weeks.get(ws) || { rev: 0, revC: 0, cost: 0 };
      w.rev += rev; if (r.cost !== null) { w.revC += rev; w.cost += r.qty * r.cost; }
      weeks.set(ws, w);
      const wi = (r.day + 3) % 7;
      wd[wi].rev += rev; wd[wi].days.add(r.day);
    });
    P.forEach((o) => { o.avg30 = o.u30 / 30; o.cover = o.stock !== null && o.avg30 > 0 ? o.stock / o.avg30 : null; });

    const kfin = (k) => ({ rev: k.rev, units: k.units, orders: k.orders.size, profit: k.revC - k.cost, margin: k.revC > 0 ? ((k.revC - k.cost) / k.revC) * 100 : null, hasCost: k.revC > 0, aov: k.orders.size ? k.rev / k.orders.size : 0 });
    // complete Monday–Sunday weeks only, so a part-week at either end does not look like a crash
    const weekly = Array.from(weeks.entries()).filter(([d]) => d >= minDay && d + 6 <= maxDay).sort((a, b) => a[0] - b[0]).map(([d, w]) => ({ label: dayLabel(d), rev: w.rev, profit: w.revC > 0 ? w.revC - w.cost : null }));
    const locTotal = Array.from(L.values()).reduce((a, x) => a + x.rev, 0);
    const locations = L.size >= 2 ? Array.from(L.values()).sort((a, b) => b.rev - a.rev).map((x) => { const tp = Array.from(x.prod.entries()).sort((a, b) => b[1] - a[1])[0]; return { name: x.name, rev: x.rev, units: x.units, share: locTotal > 0 ? (x.rev / locTotal) * 100 : 0, r30: x.r30, r60: x.r60, top: tp ? tp[0] : '' }; }) : null;
    const weekday = wd.map((x, i) => ({ i, name: WEEKDAYS[i], avg: x.days.size ? x.rev / x.days.size : 0, n: x.days.size }));

    return {
      minDay, maxDay, span, hasPrev, daily, products: P, categories: C, weekly, weekday, locations,
      all: kfin(K.all), k30: kfin(K.k30), k60: kfin(K.k60),
      periodLabel: dayLabel(maxDay - 29) + ' – ' + dayLabel(maxDay),
      prevLabel: dayLabel(maxDay - 59) + ' – ' + dayLabel(maxDay - 30),
      rangeLabel: dayLabel(minDay) + ' – ' + dayLabel(maxDay) + ' ' + new Date(maxDay * 86400000).getUTCFullYear(),
    };
  }

  /* ---------------- insights, festivals, actions ---------------- */
  function buildInsights(m) {
    const out = [];
    if (m.hasPrev && m.k60.rev > 0) {
      const ch = pctChange(m.k30.rev, m.k60.rev);
      out.push({
        title: T('Revenue ' + (ch >= 0 ? 'rose ' : 'fell ') + Math.abs(ch).toFixed(1) + '% in the last 30 days', 'पिछले 30 दिन में बिक्री ' + Math.abs(ch).toFixed(1) + '% ' + (ch >= 0 ? 'बढ़ी' : 'घटी')),
        body: T(inr(m.k30.rev) + ' vs ' + inr(m.k60.rev) + ' in the 30 days before.', inr(m.k30.rev) + ' रही, उससे पहले के 30 दिन में ' + inr(m.k60.rev) + ' थी।'),
        work: [T('Last 30 days (' + m.periodLabel + '): ', 'पिछले 30 दिन (' + m.periodLabel + '): ') + inr(m.k30.rev), T('Previous 30 days (' + m.prevLabel + '): ', 'उससे पहले के 30 दिन (' + m.prevLabel + '): ') + inr(m.k60.rev), T('Change = (', 'बदलाव = (') + inr(m.k30.rev) + ' − ' + inr(m.k60.rev) + ') ÷ ' + inr(m.k60.rev) + ' = ' + signPct(ch)],
        note: T('Compares two equal-length periods. A festival or a stock-out inside one period can explain a big swing.', 'दो बराबर समय की तुलना है। किसी त्योहार या स्टॉक ख़त्म होने से बड़ा फ़र्क़ आ सकता है।'),
      });
    } else {
      out.push({ title: T('Total revenue: ', 'कुल बिक्री: ') + inr(m.all.rev), body: T('Over ' + m.span + ' days. Upload at least 45 days of sales to compare periods.', m.span + ' दिन की। तुलना के लिए कम से कम 45 दिन की बिक्री डालें।'), work: [T('Sum of quantity × price for every usable row = ', 'हर इस्तेमाल हुई लाइन की मात्रा × दाम का जोड़ = ') + inr(m.all.rev)], note: '' });
    }
    const prods = Array.from(m.products.values()).sort((a, b) => b.rev - a.rev);
    if (prods.length) {
      const t = prods[0], share = (t.rev / m.all.rev) * 100;
      out.push({
        title: T(t.product + ' is your top earner (' + share.toFixed(0) + '% of revenue)', t.product + ' सबसे ज़्यादा कमाता है (कुल बिक्री का ' + share.toFixed(0) + '%)'),
        body: T(inr(t.rev) + ' from ' + fmt(t.units, 0) + ' units.', fmt(t.units, 0) + ' पीस से ' + inr(t.rev) + '।'),
        work: [T(t.product + ' revenue: ', t.product + ' की बिक्री: ') + inr(t.rev), T('All revenue: ', 'कुल बिक्री: ') + inr(m.all.rev), T('Share = ', 'हिस्सा = ') + inr(t.rev) + ' ÷ ' + inr(m.all.rev) + ' = ' + share.toFixed(1) + '%'],
        note: share > 30 ? T('One product carries a big share. A stock-out here would hurt.', 'एक ही प्रोडक्ट का हिस्सा बड़ा है। इसका स्टॉक ख़त्म हुआ तो नुक़सान होगा।') : '',
      });
    }
    const days = m.weekday.filter((x) => x.n >= 3).sort((a, b) => b.avg - a.avg);
    if (days.length >= 2) {
      const b = days[0], w = days[days.length - 1];
      out.push({
        title: T(b.name + ' is your busiest day', wdn(b) + ' आपका सबसे व्यस्त दिन है'),
        body: T('Average ' + inr(b.avg) + ' on a ' + b.name + ' vs ' + inr(w.avg) + ' on a ' + w.name + '.', wdn(b) + ' को औसत ' + inr(b.avg) + ', जबकि ' + wdn(w) + ' को ' + inr(w.avg) + '।'),
        work: [T('Average revenue per day, by weekday (all data).', 'हर वार की औसत बिक्री (पूरा डेटा)।'), wdn(b) + ': ' + inr(b.avg) + T(' across ' + b.n + ' days', ', ' + b.n + ' दिन में'), wdn(w) + ': ' + inr(w.avg) + T(' across ' + w.n + ' days', ', ' + w.n + ' दिन में')],
        note: T('Consider keeping stock and staff ready for ' + b.name + 's.', wdn(b) + ' के लिए स्टॉक और स्टाफ़ तैयार रखें।'),
      });
    }
    return out;
  }

  function upcomingFestivals(n = 3) {
    const today = Math.floor(Date.now() / 86400000);
    return FESTIVALS.map((f) => { const p = f.date.split('-').map(Number); return Object.assign({}, f, { tags: f.tags.concat(cfg().extra), day: dayNum(p[0], p[1], p[2]) }); })
      .filter((f) => f.day >= today).sort((a, b) => a.day - b.day).slice(0, n)
      .map((f) => Object.assign(f, { left: f.day - today }));
  }

  function buildActions(m) {
    const A = [];
    const prods = Array.from(m.products.values());
    const totalPrev = m.k60.rev;

    prods.filter((p) => p.stock !== null && p.avg30 > 0).forEach((p) => {
      const cover = p.stock / p.avg30;
      if (cover <= cfg().reorder) {
        const need = Math.max(1, Math.ceil(p.avg30 * cfg().cover - p.stock));
        A.push({
          id: 'reorder:' + p.product, type: 'Reorder', prio: cover <= 3 ? 3 : 2,
          title: p.stock <= 0 ? T(p.product + ' is out of stock', p.product + ' का स्टॉक ख़त्म है') : T('Reorder ' + p.product + ': about ' + fmt(cover) + ' days of stock left', p.product + ' मँगाएँ: करीब ' + fmt(cover) + ' दिन का स्टॉक बचा है'),
          why: T(fmt(p.stock, 0) + ' in stock and you sell about ' + fmt(p.avg30) + ' a day.', 'स्टॉक में ' + fmt(p.stock, 0) + ' हैं और रोज़ करीब ' + fmt(p.avg30) + ' बिकते हैं।'),
          work: [T('Units sold in the last 30 days: ', 'पिछले 30 दिन में बिके पीस: ') + fmt(p.u30, 0), T('Daily average = ', 'रोज़ का औसत = ') + fmt(p.u30, 0) + ' ÷ 30 = ' + fmt(p.avg30, 2), T('Days of stock = ', 'स्टॉक कितने दिन चलेगा = ') + fmt(p.stock, 0) + ' ÷ ' + fmt(p.avg30, 2) + ' = ' + fmt(cover), T('To cover ' + cfg().cover + ' days you need about ' + fmt(p.avg30 * cfg().cover, 0) + ' units, so order roughly ' + need + ' more.', cfg().cover + ' दिन के लिए करीब ' + fmt(p.avg30 * cfg().cover, 0) + ' पीस चाहिए, इसलिए लगभग ' + need + ' और मँगाएँ।')],
          note: T('Based on recent sales only. Check supplier lead time and any festival demand.', 'यह सिर्फ़ हाल की बिक्री पर आधारित है। सप्लायर से माल आने का समय और त्योहार की माँग भी देखें।'),
        });
      }
    });

    prods.filter((p) => p.stock !== null && p.stock >= 20 && (p.avg30 === 0 || p.stock / p.avg30 >= cfg().slow)).forEach((p) => {
      const tied = p.lastCost !== null ? p.stock * p.lastCost : null;
      A.push({
        id: 'slow:' + p.product, type: 'Slow stock', prio: 1,
        title: T('Slow stock: ' + p.product + (p.avg30 > 0 ? ' (' + fmt(p.stock / p.avg30, 0) + ' days of stock)' : ' (no sales in 30 days)'), 'धीमा बिकने वाला माल: ' + p.product + (p.avg30 > 0 ? ' (' + fmt(p.stock / p.avg30, 0) + ' दिन का स्टॉक)' : ' (30 दिन में कोई बिक्री नहीं)')),
        why: T(fmt(p.stock, 0) + ' units on the shelf' + (tied !== null ? ', about ' + inr(tied) + ' tied up at cost' : '') + '.', 'शेल्फ़ पर ' + fmt(p.stock, 0) + ' पीस' + (tied !== null ? ', लागत के हिसाब से करीब ' + inr(tied) + ' फँसे हैं' : '') + '।'),
        work: [T('Units sold in the last 30 days: ', 'पिछले 30 दिन में बिके पीस: ') + fmt(p.u30, 0), T('Stock now: ', 'अभी स्टॉक: ') + fmt(p.stock, 0), p.avg30 > 0 ? T('Days of stock = ', 'स्टॉक कितने दिन चलेगा = ') + fmt(p.stock, 0) + ' ÷ ' + fmt(p.avg30, 2) + ' = ' + fmt(p.stock / p.avg30, 0) : T('No sales in the last 30 days.', 'पिछले 30 दिन में कोई बिक्री नहीं।')].concat(tied !== null ? [T('Money tied up = ', 'फँसा हुआ पैसा = ') + fmt(p.stock, 0) + ' × ' + T('cost', 'लागत') + ' ₹' + fmt(p.lastCost, 0) + ' = ' + inr(tied)] : []),
        note: T('You could try a bundle or a small offer. Test it first, results are not guaranteed.', 'आप कॉम्बो या छोटा ऑफ़र आज़मा सकते हैं। पहले छोटे स्तर पर देखें, नतीजा पक्का नहीं है।'),
      });
    });

    if (m.hasPrev && totalPrev > 0) {
      prods.filter((p) => p.r60 > 0 && p.r60 >= totalPrev * 0.01 && pctChange(p.r30, p.r60) <= -25)
        .sort((a, b) => (b.r60 - b.r30) - (a.r60 - a.r30)).slice(0, 3).forEach((p) => {
          const ch = pctChange(p.r30, p.r60);
          A.push({
            id: 'fall:' + p.product, type: 'Sales drop', prio: 2,
            title: T(p.product + ': sales down ' + Math.abs(ch).toFixed(0) + '% vs the previous 30 days', p.product + ': बिक्री पिछले 30 दिन से ' + Math.abs(ch).toFixed(0) + '% कम'),
            why: T(inr(p.r30) + ' now vs ' + inr(p.r60) + ' before.', 'अभी ' + inr(p.r30) + ', पहले ' + inr(p.r60) + '।'),
            work: [T('Last 30 days (' + m.periodLabel + '): ' + inr(p.r30) + ' from ' + fmt(p.u30, 0) + ' units', 'पिछले 30 दिन (' + m.periodLabel + '): ' + fmt(p.u30, 0) + ' पीस से ' + inr(p.r30)), T('Previous 30 days (' + m.prevLabel + '): ' + inr(p.r60) + ' from ' + fmt(p.u60, 0) + ' units', 'उससे पहले के 30 दिन (' + m.prevLabel + '): ' + fmt(p.u60, 0) + ' पीस से ' + inr(p.r60)), T('Change = ', 'बदलाव = ') + signPct(ch)],
            note: T('This shows what changed, not why. Check for stock gaps, price changes or a festival that has just ended.', 'इससे पता चलता है क्या बदला, क्यों बदला यह नहीं। देखें कि स्टॉक ख़त्म तो नहीं हुआ, दाम तो नहीं बदले, या कोई त्योहार अभी निकला है क्या।'),
          });
        });
    }

    prods.filter((p) => p.revC > 0 && (p.revC - p.cost) / p.revC < 0.15 && p.rev / m.all.rev >= 0.05).forEach((p) => {
      const mg = ((p.revC - p.cost) / p.revC) * 100;
      A.push({
        id: 'margin:' + p.product, type: 'Thin margin', prio: 2,
        title: T(p.product + ': margin only ' + mg.toFixed(0) + '% on ' + ((p.rev / m.all.rev) * 100).toFixed(0) + '% of revenue', p.product + ': कुल बिक्री का ' + ((p.rev / m.all.rev) * 100).toFixed(0) + '% है, पर मार्जिन सिर्फ़ ' + mg.toFixed(0) + '%'),
        why: T('High sales but little profit per sale.', 'बिक्री ज़्यादा है पर हर बिक्री पर मुनाफ़ा कम।'),
        work: [T('Revenue: ', 'बिक्री: ') + inr(p.revC), T('Cost: ', 'लागत: ') + inr(p.cost), T('Margin = (', 'मार्जिन = (') + inr(p.revC) + ' − ' + inr(p.cost) + ') ÷ ' + inr(p.revC) + ' = ' + mg.toFixed(1) + '%'],
        note: T('Check supplier price or selling price.', 'सप्लायर का रेट या अपना बिक्री का दाम देखें।'),
      });
    });

    const f = upcomingFestivals(1)[0];
    if (f && f.left <= 75) {
      const hits = prods.filter((p) => f.tags.some((t) => (p.category + ' ' + p.product).toLowerCase().includes(t))).sort((a, b) => b.u30 - a.u30).slice(0, 5);
      if (hits.length) {
        A.push({
          id: 'festival:' + f.name, type: 'Festival', prio: f.left <= 14 ? 3 : 2,
          title: T('Get ready for ' + f.name + ' (' + f.left + ' days away)', fname(f) + ' की तैयारी करें (' + f.left + ' दिन बाक़ी)'),
          why: T('Review stock of: ', 'इनका स्टॉक देखें: ') + hits.map((p) => p.product).join(', ') + T('.', '।'),
          work: hits.map((p) => T(p.product + ': sold ' + fmt(p.u30, 0) + ' in the last 30 days, ' + (p.stock !== null ? fmt(p.stock, 0) + ' in stock' + (p.cover !== null ? ' (' + fmt(p.cover, 0) + ' days)' : '') : 'stock not given'), p.product + ': पिछले 30 दिन में ' + fmt(p.u30, 0) + ' बिके, ' + (p.stock !== null ? 'स्टॉक ' + fmt(p.stock, 0) + (p.cover !== null ? ' (' + fmt(p.cover, 0) + ' दिन)' : '') : 'स्टॉक की जानकारी नहीं'))),
          note: T('See the festival ideas under "Coming up". Dates are approximate and recent sales are not a forecast of festival demand.', '"आने वाले त्योहार" में त्योहार के आइडिया देखें। तारीख़ें करीब-करीब हैं, और हाल की बिक्री से त्योहार की माँग का अंदाज़ा पक्का नहीं होता।'),
        });
      }
    }
    return A.sort((a, b) => b.prio - a.prio).slice(0, 12);
  }

  /* ---------------- load / merge ---------------- */
  function showError(msg) { const e = $('#error'); e.textContent = msg; e.hidden = false; }
  function clearError() { $('#error').hidden = true; }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      if (file.size > MAX_BYTES) return reject(new Error(file.name + T(': file is larger than the 5 MB limit.', ': फ़ाइल 5 MB की सीमा से बड़ी है।')));
      if (/\.xlsx$/i.test(file.name)) {
        if (typeof window.readXlsxFile !== 'function') return reject(new Error(file.name + T(': Excel reader did not load.', ': Excel पढ़ने वाला नहीं चला।')));
        window.readXlsxFile(file).then((sheets) => {
          const sh = (Array.isArray(sheets) ? sheets : []).find((x) => x && Array.isArray(x.data) && x.data.length);
          if (!sh) throw new Error(file.name + T(' has no data.', ' में कोई डेटा नहीं है।'));
          const cell = (v) => (v instanceof Date ? v.getUTCFullYear() + '-' + pad(v.getUTCMonth() + 1) + '-' + pad(v.getUTCDate()) : v === null || v === undefined ? '' : v);
          const fields = sh.data[0].map((h) => normHeader(h === null ? '' : h));
          if (sh.data.length - 1 > MAX_ROWS + 1000) throw new Error(file.name + T(' has too many rows.', ' में बहुत ज़्यादा लाइनें हैं।'));
          const rows = sh.data.slice(1).filter((r) => r.some((v) => v !== null && v !== '')).map((r) => { const o = {}; fields.forEach((f, i) => { if (f) o[f] = cell(r[i]); }); return o; });
          resolve({ name: file.name, rows, fields: fields.filter(Boolean) });
        }).catch((e) => reject(new Error(file.name + ': ' + (e && e.message ? e.message : T('could not read this Excel file.', 'यह Excel फ़ाइल पढ़ी नहीं जा सकी।')))));
        return;
      }
      if (/\.json$/i.test(file.name)) {
        file.text().then((tx) => {
          let j = JSON.parse(tx); if (j && !Array.isArray(j)) j = j.rows || j.data || j.sales || [];
          if (!Array.isArray(j) || !j.length || typeof j[0] !== 'object') throw new Error(T('needs a list of rows like [{"date":"2026-12-01","product":"Tea",...}].', 'में लाइनों की लिस्ट चाहिए, जैसे [{"date":"2026-12-01","product":"Tea",...}]।'));
          const fields = Object.keys(j[0]).map(normHeader).filter(Boolean);
          const rows = j.map((r) => { const o = {}; Object.keys(r).forEach((k) => { o[normHeader(k)] = r[k] === null ? '' : r[k]; }); return o; });
          resolve({ name: file.name, rows, fields });
        }).catch((e) => reject(new Error(file.name + ': ' + (e && e.message ? e.message : T('could not read this JSON file.', 'यह JSON फ़ाइल पढ़ी नहीं जा सकी।')))));
        return;
      }
      if (!/\.(csv|tsv|txt)$/i.test(file.name)) return reject(new Error(file.name + T(': this file type is not supported. Use CSV, Excel (.xlsx), TSV, TXT, JSON or a clear photo (JPG/PNG). For an old .xls file, open it in Excel and choose Save As .xlsx.', ': यह फ़ाइल का प्रकार नहीं चलता। CSV, Excel (.xlsx), TSV, TXT, JSON या साफ़ फ़ोटो (JPG/PNG) इस्तेमाल करें। पुरानी .xls फ़ाइल को Excel में खोलकर .xlsx में सेव करें।')));
      Papa.parse(file, { header: true, skipEmptyLines: 'greedy', transformHeader: normHeader, complete: (r) => resolve({ name: file.name, rows: r.data, fields: r.meta.fields || [] }), error: (e) => reject(new Error(file.name + ': ' + e.message)) });
    });
  }

  /* ---------------- photo of a sheet: read the text on the device, then you check it ---------------- */
  const isImage = (f) => /\.(jpe?g|png|webp)$/i.test(f.name) || /^image\//.test(f.type || '');
  let ocrLoad = null;
  function loadOcr() {
    if (window.Tesseract) return Promise.resolve();
    if (!ocrLoad) ocrLoad = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'lib/ocr/tesseract.min.js'; sc.onload = res; sc.onerror = () => { ocrLoad = null; rej(new Error(T('The photo reader did not load. Check your connection and try again.', 'फ़ोटो पढ़ने वाला नहीं चला। कनेक्शन जाँचकर फिर कोशिश करें।'))); }; document.head.appendChild(sc); });
    return ocrLoad;
  }
  function ocrToLines(text, dateIso) {
    const dre = /\b(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})\b/;
    return String(text || '').split(/\r?\n/).map((ln) => ln.trim()).filter(Boolean).map((ln) => {
      let date = dateIso; const dm = ln.match(dre); if (dm) { date = dm[1]; ln = ln.replace(dre, ' '); }
      ln = ln.replace(/[₹|_]|Rs\.?/gi, ' ').replace(/\s+/g, ' ').trim();
      const nums = ln.match(/\d+(?:[.,]\d+)?/g) || []; if (nums.length < 2) return null;
      const first = ln.search(/\d/); const name = ln.slice(0, first).replace(/[^\p{L}\p{N} .&()-]/gu, '').trim(); /* a number glued to the name (like 2kg) is part of the name */ if (!name) return null;
      const n = nums.map((x) => x.replace(',', '.'));
      let q = n[0], pr = n[1];
      if (n.length >= 3) { const x = n.map(Number); if (Math.abs(x[0] * x[1] - x[2]) > 0.5) { q = n[n.length - 2]; pr = n[n.length - 1]; } }
      return [date, name.replace(/,/g, ' '), q, pr].join(', ');
    }).filter(Boolean);
  }
  async function shrinkPhoto(file) {
    let bmp;
    try { bmp = await createImageBitmap(file); } catch (e) { throw new Error(T('This photo type cannot be opened here. Please save it as JPG or PNG and try again.', 'यह फ़ोटो यहाँ खुल नहीं सकती। कृपया इसे JPG या PNG में सेव करके फिर कोशिश करें।')); }
    const k = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(bmp, 0, 0, cv.width, cv.height); if (bmp.close) bmp.close();
    return await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('image'))), 'image/jpeg', 0.92));
  }
  async function photoToParsed(file) {
    const dlg = $('#photoDialog'), msg = $('#photoMsg'), bar = $('#photoBar'), ta = $('#photoText'), use = $('#photoUse'), dt = $('#photoDate');
    $('#photoTitle').textContent = T('Check the text we read from your photo', 'फ़ोटो से पढ़ा गया टेक्स्ट जाँचें');
    $('#photoDateL').textContent = T('Date for lines that have no date', 'जिन लाइनों में तारीख़ नहीं है उनकी तारीख़');
    $('#photoTextL').textContent = T('One sale per line: date, product, quantity, unit_price. Fix any mistakes.', 'हर लाइन में एक बिक्री: date, product, quantity, unit_price। ग़लतियाँ ठीक करें।');
    use.textContent = T('Use these rows', 'ये लाइनें इस्तेमाल करें'); $('#photoCancel').textContent = T('Cancel', 'रद्द करें');
    dt.value = todayIso(); ta.value = ''; use.disabled = true; bar.value = 0; bar.hidden = false; ta.disabled = true;
    msg.textContent = T('Reading the photo on your device. Nothing is uploaded. The first time can take a minute.', 'फ़ोटो आपके डिवाइस पर पढ़ी जा रही है। कुछ अपलोड नहीं होता। पहली बार में एक मिनट लग सकता है।');
    const closed = new Promise((resolve) => { dlg.addEventListener('close', () => resolve(dlg.returnValue || 'cancel'), { once: true }); });
    dlg.returnValue = ''; dlg.showModal();
    let worker = null, cancelled = false; closed.then(() => { cancelled = true; });
    try {
      await loadOcr();
      worker = await window.Tesseract.createWorker('eng', 1, { workerPath: 'lib/ocr/worker.min.js', corePath: 'lib/ocr', langPath: 'lib/ocr', workerBlobURL: false, logger: (m) => { if (m && typeof m.progress === 'number' && !cancelled) bar.value = Math.round(m.progress * 100); } });
      const res = await worker.recognize(await shrinkPhoto(file));
      if (cancelled) return null;
      const lines = ocrToLines(res.data.text, dt.value);
      ta.value = lines.join('\n'); ta.disabled = false; bar.hidden = true; use.disabled = false;
      msg.textContent = lines.length ? T('We read ' + lines.length + ' line(s). Photos can be misread, so please check every number before using them.', lines.length + ' लाइनें पढ़ी गईं। फ़ोटो में ग़लत पढ़ना हो सकता है, इसलिए इस्तेमाल से पहले हर संख्या जाँचें।') : T('We could not find sale lines in this photo. Type or paste them below, or try a clearer, straight photo.', 'इस फ़ोटो में बिक्री की लाइनें नहीं मिलीं। नीचे टाइप या पेस्ट करें, या ज़्यादा साफ़, सीधी फ़ोटो लें।');
    } catch (e) { if (!cancelled) { ta.disabled = false; bar.hidden = true; use.disabled = false; msg.textContent = (e && e.message) || T('Could not read the photo.', 'फ़ोटो पढ़ी नहीं जा सकी।'); } }
    finally { if (worker) { try { await worker.terminate(); } catch (e) { /* ignore */ } } }
    const how = await closed;
    if (how !== 'use') return null;
    const csv = 'date,product,quantity,unit_price\n' + ta.value.split(/\r?\n/).filter((x) => x.trim()).join('\n');
    const r = Papa.parse(csv, { header: true, skipEmptyLines: 'greedy', transformHeader: normHeader });
    return { name: T('Photo: ', 'फ़ोटो: ') + file.name, rows: r.data, fields: r.meta.fields || [] };
  }
  function checkParsed(p) {
    if (p.rows.length > MAX_ROWS) throw new Error(p.name + T(' has ' + p.rows.length.toLocaleString('en-IN') + ' rows. The limit is ' + MAX_ROWS.toLocaleString('en-IN') + '.', ' में ' + p.rows.length.toLocaleString('en-IN') + ' लाइनें हैं। सीमा ' + MAX_ROWS.toLocaleString('en-IN') + ' है।'));
    if (!p.rows.length) throw new Error(p.name + T(' has no data rows.', ' में कोई डेटा नहीं है।'));
    const miss = REQUIRED.filter((c) => !p.fields.includes(c));
    if (miss.length) throw new Error(p.name + T(' is missing required column(s): ' + miss.join(', ') + '. Needed: date, product, quantity, unit_price.', ' में ज़रूरी कॉलम नहीं हैं: ' + miss.join(', ') + '। ये चाहिए: date, product, quantity, unit_price।'));
    return p;
  }
  const sameFields = (a, b) => a.length === b.length && a.every((f) => b.includes(f));

  function askMerge(names) {
    return new Promise((resolve) => {
      const dlg = $('#mergeDialog');
      $('#mergeFiles').textContent = names.join(', ');
      dlg.addEventListener('close', () => resolve(dlg.returnValue || 'separate'), { once: true });
      dlg.returnValue = '';
      dlg.showModal();
    });
  }

  function makeDataset(p) {
    const c = cleanRows(p.rows, p.fields);
    if (!c.used.length) throw new Error(p.name + T(': no usable rows after checking. See the file format above.', ': जाँच के बाद कोई सही लाइन नहीं बची। ऊपर फ़ाइल का फ़ॉर्मैट देखें।'));
    return { name: p.name, sample: !!p.sample, merged: p.merged || 0, fields: p.fields, clean: c, m: compute(c.used) };
  }
  const dname = (d) => (d.sample ? T('Sample shop (made-up data)', 'नमूना दुकान (बनावटी डेटा)') : d.merged ? T(d.merged + ' files merged', d.merged + ' फ़ाइलें जोड़ी गईं') : d.name);

  async function handleFiles(files) {
    if (window.SSAuth && window.SSAuth.needLogin()) { window.SSAuth.openDialog(T('Please sign in to analyse your own file. The sample shop works without signing in.', 'अपनी फ़ाइल जाँचने के लिए साइन इन करें। नमूना दुकान बिना साइन इन चलती है।')); return; }
    clearError();
    const parsed = [];
    for (const f of Array.from(files)) {
      try { if (isImage(f)) { if (f.size > 25 * 1024 * 1024) throw new Error(f.name + T(': photo is larger than 25 MB.', ': फ़ोटो 25 MB से बड़ी है।')); const pp = await photoToParsed(f); if (pp) parsed.push(checkParsed(pp)); } else parsed.push(checkParsed(await readFile(f))); } catch (e) { showError(e.message); }
    }
    if (!parsed.length) return;
    try {
      if (parsed.length === 1) return await reviewAndLoad([makeDataset(parsed[0])]);
      if (!parsed.every((p) => sameFields(p.fields, parsed[0].fields))) {
        showError(T('These files have different columns, so they were kept separate. Use the dropdown at the top to switch.', 'इन फ़ाइलों के कॉलम अलग हैं, इसलिए इन्हें अलग रखा गया। बदलने के लिए ऊपर का ड्रॉपडाउन इस्तेमाल करें।'));
        return await reviewAndLoad(parsed.map(makeDataset));
      }
      const choice = await askMerge(parsed.map((p) => p.name));
      if (choice === 'merge') {
        const rows = parsed.flatMap((p) => p.rows);
        if (rows.length > MAX_ROWS) throw new Error(T('Merged files have ' + rows.length.toLocaleString('en-IN') + ' rows. The limit is ' + MAX_ROWS.toLocaleString('en-IN') + '.', 'जुड़ी फ़ाइलों में ' + rows.length.toLocaleString('en-IN') + ' लाइनें हैं। सीमा ' + MAX_ROWS.toLocaleString('en-IN') + ' है।'));
        await reviewAndLoad([makeDataset({ name: parsed.length + ' files merged', merged: parsed.length, rows, fields: parsed[0].fields })]);
      } else await reviewAndLoad(parsed.map(makeDataset));
    } catch (e) { showError(e.message); }
  }

  function loadSample() {
    clearError();
    try {
      const r = Papa.parse(window.SAMPLE_CSV, { header: true, skipEmptyLines: 'greedy', transformHeader: normHeader });
      loadDatasets([makeDataset({ name: 'Sample shop (made-up data)', sample: true, rows: r.data, fields: r.meta.fields })]);
    } catch (e) { showError(T('Could not load the sample: ', 'नमूना नहीं खुल पाया: ') + e.message); }
  }

  function fillSelect() {
    const sel = $('#datasetSelect');
    sel.innerHTML = state.datasets.map((d, i) => '<option value="' + i + '">' + esc(dname(d)) + '</option>').join('');
    sel.value = String(state.active);
    sel.hidden = state.datasets.length < 2;
  }

  function loadDatasets(ds) {
    state.datasets = ds; state.active = 0; AG.plan = null; AG.state = {}; AG.out = {}; AG.err = '';
    $('#welcome').hidden = true; $('#app').hidden = false; $('#tabs').hidden = false; $('#chatFab').hidden = false; $('#uploadBtnTop').hidden = false; $('#printBtn').hidden = false; $('#reportPeriod').hidden = false;
    fillSelect();
    resetChat(); renderAll(); showTab('week'); window.scrollTo(0, 0);
  }

  /* ---------------- rendering ---------------- */
  let charts = [];
  const killCharts = () => { charts.forEach((c) => c.destroy()); charts = []; };
  const cur = () => state.datasets[state.active];
  const statusKey = () => 'storescope.status.v1|' + cur().name;
  const STATUSES = ['New', 'In progress', 'Done', 'Not relevant'];
  const TYPE_LABEL = { 'Reorder': ['Reorder', 'दोबारा मँगाएँ'], 'Slow stock': ['Slow stock', 'धीमा माल'], 'Sales drop': ['Sales drop', 'बिक्री घटी'], 'Thin margin': ['Thin margin', 'कम मार्जिन'], 'Festival': ['Festival', 'त्योहार'] };

  function renderAll() {
    const d = cur();
    $('#bizTitle').textContent = T(cfg().en, cfg().hi) + ' · ' + dname(d);
    $('#bizSub').textContent = d.m.rangeLabel + T(' · ' + d.clean.used.length.toLocaleString('en-IN') + ' rows used of ' + d.clean.stats.total.toLocaleString('en-IN'), ' · ' + d.clean.stats.total.toLocaleString('en-IN') + ' में से ' + d.clean.used.length.toLocaleString('en-IN') + ' लाइनें इस्तेमाल हुईं');
    reportOptions(); applyTips(); killCharts(); renderWeek(); renderFestival(); renderMarketing(); renderCalendar(); calRemind(); renderNumbers(); renderHealth(); renderOrders(); renderKhata(); renderMessages(); renderFeedback(); renderMarket(); renderProfile(); renderAbout();
  }

  const ICON = {
    trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-9"/><path d="M15 6h6v6"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  };

  const sourceLine = () => { const d = cur(); return T('Source: ' + dname(d) + ' · columns used: ' + ['date', 'product', 'quantity', 'unit_price'].concat(d.fields.includes('unit_cost') ? ['unit_cost'] : [], d.fields.includes('stock_left') ? ['stock_left'] : []).join(', ') + ' · data from ' + d.m.rangeLabel, 'स्रोत: ' + dname(d) + ' · इस्तेमाल हुए कॉलम: ' + ['date', 'product', 'quantity', 'unit_price'].concat(d.fields.includes('unit_cost') ? ['unit_cost'] : [], d.fields.includes('stock_left') ? ['stock_left'] : []).join(', ') + ' · डेटा ' + d.m.rangeLabel); };
  const workHtml = (w, note) => '<details><summary>' + T('Show your work', 'हिसाब देखें') + '</summary><ul>' + w.map((x) => '<li>' + esc(x) + '</li>').join('') + '<li class="srcli">' + esc(sourceLine()) + '</li></ul>' + (note ? '<p class="note">' + esc(note) + '</p>' : '') + '</details>';
  const daysLeft = (f) => (f.left === 0 ? T('today', 'आज') : T(f.left + ' days to go', f.left + ' दिन बाक़ी'));

  // Looks at the shop's own stock against the festival date. Evidence comes from the file; ideas are general.
  function festivalAdvice(f, m) {
    const hit = (p) => f.tags.some((t) => (p.category + ' ' + p.product).toLowerCase().includes(t));
    const prods = Array.from(m.products.values()).filter(hit).filter((p) => p.stock !== null);
    const order = [], bundle = [];
    prods.forEach((p) => {
      if (p.avg30 > 0 && p.stock / p.avg30 < f.left + 7) order.push(p);
      else if (p.avg30 === 0 || p.stock / p.avg30 >= cfg().slow) bundle.push(p);
    });
    order.sort((a, b) => a.stock / a.avg30 - b.stock / b.avg30);
    const lines = [];
    order.slice(0, 4).forEach((p) => lines.push(p.stock <= 0
      ? T(p.product + ' is out of stock. Order soon, the festival is ' + f.left + ' days away.', p.product + ' का स्टॉक ख़त्म है। जल्दी मँगाएँ, त्योहार ' + f.left + ' दिन दूर है।')
      : T(p.product + ': ' + fmt(p.stock, 0) + ' left, about ' + fmt(p.stock / p.avg30, 0) + ' days at your recent pace. The festival is ' + f.left + ' days away, so order soon.', p.product + ': ' + fmt(p.stock, 0) + ' बचे हैं, हाल की बिक्री से करीब ' + fmt(p.stock / p.avg30, 0) + ' दिन चलेंगे। त्योहार ' + f.left + ' दिन दूर है, इसलिए जल्दी मँगाएँ।')));
    bundle.slice(0, 3).forEach((p) => lines.push(T(p.product + ': ' + fmt(p.stock, 0) + ' units on the shelf' + (p.avg30 > 0 ? ' (' + fmt(p.stock / p.avg30, 0) + ' days of stock)' : ', no sales in 30 days') + '. A good one to feature in a festival bundle or offer.', p.product + ': शेल्फ़ पर ' + fmt(p.stock, 0) + ' पीस' + (p.avg30 > 0 ? ' (' + fmt(p.stock / p.avg30, 0) + ' दिन का स्टॉक)' : ', 30 दिन में कोई बिक्री नहीं') + '। त्योहार के कॉम्बो या ऑफ़र में रखने लायक है।')));
    if (!lines.length) lines.push(prods.length ? T('Stock for matching items looks fine at your recent sales pace.', 'हाल की बिक्री के हिसाब से इन चीज़ों का स्टॉक ठीक दिखता है।') : T('No matching items with stock figures found. Add a stock_left column to see shelf advice.', 'स्टॉक के साथ मेल खाने वाली कोई चीज़ नहीं मिली। शेल्फ़ की सलाह के लिए stock_left कॉलम जोड़ें।'));
    return lines;
  }

  function festivalIdeasHtml(m, fest) {
    if (!fest.length) return '';
    return '<div class="section-title"><h3>' + T('Festival ideas', 'त्योहार के आइडिया') + '</h3><span class="note-hand">' + T('ideas to try this season', 'इस सीज़न आज़माने के आइडिया') + '</span></div>' +
      fest.map((f, i) => '<details class="card fest-card"' + (i === 0 ? ' open' : '') + '><summary>' + esc(fname(f)) + ' · ' + daysLeft(f) + '</summary>' +
        '<div class="ideas"><div><h4>' + T('What you can do', 'आप क्या कर सकते हैं') + '</h4><ul>' + fideas(f).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
        '<div><h4>' + T('From your shelf', 'आपकी शेल्फ़ से') + ' <span class="small">' + T('(based on your file)', '(आपकी फ़ाइल के हिसाब से)') + '</span></h4><ul>' + festivalAdvice(f, m).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div></div></details>').join('');
  }

  function dashHtml(m) {
    const prods = Array.from(m.products.values());
    const low = prods.filter((p) => p.stock !== null && (p.stock <= 0 || (p.cover !== null && p.cover < 7))).length;
    const top = prods.slice().sort((a, b) => b.rev - a.rev)[0];
    const chg = m.hasPrev && m.k60.rev > 0 ? (m.k30.rev / m.k60.rev - 1) * 100 : null;
    const tile = (lab, val, sub, cls) => '<div class="kpi' + (cls ? ' ' + cls : '') + '"><div class="kpi-l">' + lab + '</div><div class="kpi-v">' + val + '</div><div class="kpi-s">' + sub + '</div></div>';
    return '<div class="kpis" aria-label="' + T('Shop dashboard', 'दुकान का डैशबोर्ड') + '">' +
      tile(T('Sales, last 30 days', 'बिक्री, पिछले 30 दिन'), inr(m.k30.rev), chg === null ? T('no earlier month to compare', 'तुलना के लिए पिछला महीना नहीं') : (chg >= 0 ? '▲ ' : '▼ ') + Math.abs(chg).toFixed(1) + '% ' + T('vs the 30 days before', 'पिछले 30 दिन के मुक़ाबले'), chg !== null && chg < 0 ? 'down' : 'up') +
      tile(T('Profit, last 30 days', 'मुनाफ़ा, पिछले 30 दिन'), m.k30.hasCost ? inr(m.k30.profit) : '–', m.k30.hasCost && m.k30.margin !== null ? fmt(m.k30.margin, 1) + '% ' + T('margin', 'मार्जिन') : T('add unit_cost to see profit', 'मुनाफ़ा देखने के लिए unit_cost जोड़ें')) +
      tile(T('Items to reorder', 'मँगाने वाले आइटम'), String(low), low ? T('low or out of stock', 'कम या ख़त्म स्टॉक') : T('stock looks fine, or stock not given', 'स्टॉक ठीक है, या स्टॉक नहीं दिया'), low ? 'down' : '') +
      tile(T('Top earner', 'सबसे ज़्यादा कमाई'), top ? esc(top.product) : '–', top ? inr(top.rev) + ' ' + T('in total', 'कुल') : '') + '</div>';
  }
  function renderFestival() {
    const m = cur().m, fest = upcomingFestivals(3);
    $('#panel-festival').innerHTML = aiCard('festival') +
      '<div class="section-title"><h3>' + T('Coming up', 'आने वाले त्योहार') + '</h3><span class="note-hand">' + T('dates are approximate, please check', 'तारीख़ें करीब-करीब हैं, ज़रूर जाँचें') + '</span></div>' +
      '<div class="festive">' + (fest.length ? fest.map((f) => {
        const t = new Date(f.day * 86400000);
        return '<div class="leaf"><div class="mon">' + mon(t.getUTCMonth()) + '</div><div class="dd">' + t.getUTCDate() + '</div><div class="nm">' + esc(fname(f)) + '</div><div class="left">' + (f.left === 0 ? T('today!', 'आज!') : daysLeft(f)) + '</div></div>';
      }).join('') : '<p class="small">' + T('No festivals left in the built-in calendar.', 'इस कैलेंडर में कोई त्योहार नहीं बचा।') + '</p>') + '</div>' +
      festivalIdeasHtml(m, fest);
  }
  function renderWeek() {
    const m = cur().m, ins = buildInsights(m), fest = upcomingFestivals(3), icons = ['trend', 'star', 'cal'];
    $('#panel-week').innerHTML =
      cleanBanner() + dashHtml(m) + aiCard('plan') +
      '<div id="agentBox"></div>' +
      '<div class="section-title"><h3>' + T('What your numbers say', 'आपके आँकड़े क्या कहते हैं') + '</h3><span class="note-hand">' + T('worked out by code ✓', 'कोड से निकाले ✓') + '</span></div>' +
      '<div class="grid g3">' + ins.map((i, k) => '<article class="card insight i' + k + '"><div class="stub">' + ICON[icons[k] || 'star'] + '</div><div><h4>' + esc(i.title) + '</h4><p>' + esc(i.body) + '</p>' + workHtml(i.work, i.note) + '</div></article>').join('') + '</div>' +
      '<div class="section-title"><h3>' + T('Your to-do board', 'आपकी काम की लिस्ट') + '</h3><span id="progress" class="progress"></span></div>' +
      '<div id="board" class="board"></div>' +
      '<div class="section-title"><h3>' + T('Your own notes and ideas', 'आपके अपने नोट्स और आइडिया') + '</h3><span class="note-hand">' + T('saved on this device, added to your printed report', 'इस डिवाइस पर सेव, प्रिंट रिपोर्ट में जुड़ेंगे') + '</span></div>' +
      '<div class="card notes"><textarea id="ownerNotes" maxlength="1000" placeholder="' + T('What have you noticed in your shop this week? Write it here, next to the numbers.', 'इस हफ़्ते आपने दुकान में क्या देखा? आँकड़ों के साथ यहाँ लिखें।') + '">' + esc(store.get('storescope.notes') || '') + '</textarea></div>';
    renderBoard(); renderAgent();
    $('#ownerNotes').addEventListener('input', (e) => store.set('storescope.notes', e.target.value.slice(0, 1000)));
  }

  const COLS = [['New', 'To do', 'करना है'], ['In progress', 'Doing', 'हो रहा है'], ['Done', 'Done', 'हो गया'], ['Not relevant', 'Skipped', 'छोड़ा']];
  const MOVES = {
    'New': [['In progress', ['Start', 'शुरू करें'], 'go'], ['Done', ['Done ✓', 'हो गया ✓'], ''], ['Not relevant', ['Skip', 'छोड़ें'], 'quiet']],
    'In progress': [['Done', ['Done ✓', 'हो गया ✓'], 'go'], ['New', ['Back', 'वापस'], 'quiet'], ['Not relevant', ['Skip', 'छोड़ें'], 'quiet']],
    'Done': [['New', ['Undo', 'वापस करें'], 'quiet']],
    'Not relevant': [['New', ['Undo', 'वापस करें'], 'quiet']],
  };
  const PRIO = [['', ''], ['Low priority', 'कम ज़रूरी'], ['Medium priority', 'ठीक-ठाक ज़रूरी'], ['High priority', 'बहुत ज़रूरी']];

  function renderBoard() {
    const d = cur(), actions = buildActions(d.m), saved = store.get(statusKey()) || {};
    const stat = (a) => (STATUSES.includes(saved[a.id]) ? saved[a.id] : 'New');
    const doneN = actions.filter((a) => stat(a) === 'Done').length;
    $('#progress').innerHTML = '<span>' + T(doneN + ' of ' + actions.length + ' done', actions.length + ' में से ' + doneN + ' हो गए') + '</span><span class="bar"><i style="width:' + (actions.length ? Math.round((doneN / actions.length) * 100) : 0) + '%"></i></span>';
    $('#board').innerHTML = COLS.map(([key, en, hi]) => {
      const all = actions.filter((a) => stat(a) === key), list = key === 'New' && !AB.all ? all.slice(0, 3) : all;
      const more = key === 'New' && all.length > 3 ? '<button type="button" class="btn btn-ghost btn-sm" data-showall="1">' + (AB.all ? T('Show only the top 3', 'सिर्फ़ ऊपर के 3 दिखाएँ') : T('Show all ' + all.length + ' tasks', 'सारे ' + all.length + ' काम दिखाएँ')) + '</button>' : '';
      return '<div class="col"><h4><span>' + T(en, hi) + '</span><span class="cnt">' + all.length + '</span></h4>' +
        (list.length ? list.map((a) =>
          '<article class="tagcard p' + a.prio + '"><header><span class="tag">' + esc(T(TYPE_LABEL[a.type][0], TYPE_LABEL[a.type][1])) + '</span><span class="prio">' + T(PRIO[a.prio][0], PRIO[a.prio][1]) + '</span></header>' +
          '<h4>' + esc(a.title) + '</h4><p>' + esc(a.why) + '</p>' + workHtml(a.work, a.note) +
          '<div class="acts">' + MOVES[key].map((mv) => '<button type="button" class="' + mv[2] + '" data-id="' + esc(a.id) + '" data-to="' + esc(mv[0]) + '">' + T(mv[1][0], mv[1][1]) + '</button>').join('') + '</div></article>').join('')
          : '<p class="empty">' + T('nothing here yet', 'अभी कुछ नहीं') + '</p>') + more + '</div>';
    }).join('');
    $$('#board .acts button').forEach((b) => b.addEventListener('click', () => {
      const s = store.get(statusKey()) || {};
      if (STATUSES.includes(b.dataset.to)) { s[b.dataset.id] = b.dataset.to; store.set(statusKey(), s); renderBoard(); }
    }));
  }

  function delta(n, label) {
    if (n === null) return '<span class="flat">' + label + '</span>';
    return '<span class="' + (n > 0.05 ? 'up' : n < -0.05 ? 'down' : 'flat') + '">' + (n > 0.05 ? '▲ ' : n < -0.05 ? '▼ ' : '') + signPct(n) + '</span> <span class="small">' + label + '</span>';
  }

  const AN = { v: 'normal', p: 'm' }, AB = { all: false };

  /* ---------------- AI analysis cards: the AI explains, code supplies every number ---------------- */
  const AIQ = {
    numbers: ['Analyse my sales', 'AI analysis of my sales', 'मेरी बिक्री का AI विश्लेषण', 'What happened, which products and days matter most, and what to do next.', 'क्या हुआ, कौन से प्रोडक्ट और दिन सबसे ज़रूरी हैं, और आगे क्या करें।', 'Analyse my sales: what changed in the last 30 days, which products and locations matter most, and what I should do next.'],
    predict: ['Explain my forecast', 'AI view of what may happen', 'आगे क्या हो सकता है, AI की नज़र से', 'What the estimate means and which items to order first.', 'अंदाज़े का मतलब क्या है और कौन सा माल पहले मँगाएँ।', 'Explain my next 7 days estimate and which items I should order first because stock may run out. Say that it is only an estimate.'],
    plan: ['Explain my plan', 'AI summary of this week', 'इस हफ़्ते का AI सार', 'The week in a few lines, and the most important step.', 'पूरा हफ़्ता कुछ लाइनों में, और सबसे ज़रूरी कदम।', 'Give me a short summary of my business this week using the suggested actions, and say which single step matters most.'],
    health: ['Explain my data check', 'AI check of my data quality', 'डेटा की क्वालिटी की AI जाँच', 'In simple words: how clean your file is and what to fix first.', 'आसान शब्दों में: फ़ाइल कितनी साफ़ है और पहले क्या ठीक करें।', 'Using data_quality, explain in simple words how clean my data is and what I should fix first in my file.'],
    feedback: ['Explain my feedback', 'AI view of customer feedback', 'ग्राहक की राय पर AI की नज़र', 'What customers like, what they complain about, and one fix.', 'ग्राहकों को क्या पसंद है, किसकी शिकायत है, और एक सुधार।', 'Summarise my customer feedback: what customers like, what they complain about, and one thing I should fix first.'],
    period: ['Explain this period', 'AI view of this period', 'इस अवधि पर AI की नज़र', 'What changed in this period compared with the one before, and one next step.', 'पिछली अवधि के मुक़ाबले क्या बदला, और एक अगला कदम।', 'Using period_view, explain what changed in this period compared with the period before, which products drove it, and one next step.'],
    marketing: ['Explain my outlook', 'AI view of next month', 'अगले महीने पर AI की नज़र', 'What may grow, what may slow, and which posts to make.', 'क्या बढ़ सकता है, क्या घट सकता है और कौन सी पोस्ट बनाएँ।', 'Using next_month_outlook, explain which items may grow or slow next month and what marketing posts I should make. Say it is only an estimate.'],
    festival: ['Plan my festival', 'AI festival plan', 'त्योहार की AI योजना', 'What to stock and offer for the next festival, from your own items.', 'अगले त्योहार के लिए क्या रखें और क्या ऑफ़र दें, आपके अपने आइटम से।', null]
  };
  function aiCard(kind) {
    const a = AIQ[kind]; if (!a) return '';
    return '<div class="card aicard" data-aik="' + kind + '"><div class="aihead"><div><b>✨ ' + T(a[1], a[2]) + '</b><div class="small">' + T(a[3], a[4]) + ' ' + T('Numbers come from code; the AI only explains them.', 'आँकड़े कोड से आते हैं; AI सिर्फ़ समझाता है।') + '</div></div><button type="button" class="btn btn-primary btn-sm" data-act="aian">' + T(a[0] + ' with AI', 'AI से समझें') + '</button></div><div class="aiout" aria-live="polite"></div></div>';
  }
  async function runAiCard(box) {
    const kind = box.dataset.aik, a = AIQ[kind], out = box.querySelector('.aiout'), btn = box.querySelector('[data-act="aian"]');
    let q = a[5];
    if (kind === 'festival') {
      const f = upcomingFestivals(1)[0];
      if (!f) { out.textContent = T('No upcoming festival found in the calendar.', 'कैलेंडर में कोई अगला त्योहार नहीं मिला।'); return; }
      q = 'The next festival is ' + fname(f) + ' in ' + f.left + ' days. Using my products and their stock, say what to stock and which offer to run. Keep it simple.';
    }
    btn.disabled = true; out.textContent = T('Thinking…', 'सोच रहा हूँ…');
    try {
      const hdr = { 'Content-Type': 'application/json' }, tk = window.SSAuth && window.SSAuth.token(); if (tk) hdr.Authorization = 'Bearer ' + tk;
      const res = await fetch('/.netlify/functions/chat', { method: 'POST', headers: hdr, body: JSON.stringify({ question: q, lang, deep: true, summary: summary() }) });
      if (res.status === 401) { out.textContent = T('Please sign in to use the AI helper.', 'AI हेल्पर इस्तेमाल करने के लिए साइन इन करें।'); return; }
      if (res.status === 429) { out.textContent = T('The AI helper has reached its daily limit for this prototype.', 'इस प्रोटोटाइप के लिए AI हेल्पर की आज की सीमा पूरी हो गई।'); return; }
      if (!res.ok) throw new Error('unavailable');
      const j = await res.json();
      const lines = String(j.answer || '').split(/\n+/).map((x) => x.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean);
      out.innerHTML = (lines.length > 1 ? '<ul>' + lines.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p>' + esc(lines[0] || T('I could not find that in your data.', 'यह मुझे आपके डेटा में नहीं मिला।')) + '</p>') +
        '<div class="src">' + (j.held ? T('Not answered: figures did not match your data', 'जवाब नहीं दिया: आँकड़े आपके डेटा से नहीं मिले') : T('AI explanation of your verified figures', 'आपके जाँचे हुए आँकड़ों की AI से समझाइश') + (j.checked ? ' · ' + T('every figure matched to your data ✓', 'हर आँकड़ा आपके डेटा से मिलाया ✓') : '')) + '</div>';
    } catch (e) { out.textContent = T('The AI helper is not available right now. Your numbers above are still correct.', 'AI हेल्पर अभी उपलब्ध नहीं है। ऊपर के आँकड़े सही हैं।'); }
    finally { btn.disabled = false; }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-act="aian"]'); if (b) runAiCard(b.closest('.aicard')); });

  /* ---------------- marketing: post maker (text + image), next-month outlook, posting timetable ---------------- */
  const MKT = { v: 'post', theme: 0, layout: 'burst', size: 'sq', variant: 0, f: { prod: '', offer: '', head: '', custom: '', tone: 'friendly', plat: 'instagram', city: '', fest: true, icon: '🛍️' } };
  const MKT_THEMES = [
    { n: 'Green', a: '#0F5C4D', b: '#1E8E6E', acc: '#F59E0B', txt: '#FFFFFF' },
    { n: 'Saffron', a: '#E8590C', b: '#F59E0B', acc: '#FFFFFF', txt: '#FFFFFF' },
    { n: 'Royal', a: '#1B2A5C', b: '#3B4BA8', acc: '#F59E0B', txt: '#FFFFFF' },
    { n: 'Rose', a: '#B02A5B', b: '#E0527E', acc: '#FFE08A', txt: '#FFFFFF' },
    { n: 'Cream', a: '#FFF6E0', b: '#FBE3B0', acc: '#0F5C4D', txt: '#2A1B05' }
  ];
  const slug = (s) => String(s || '').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 24);
  function mkInit(m) {
    const f = MKT.f, prods = Array.from(m.products.values()).sort((a, b) => b.rev - a.rev);
    if (!f.prod || (f.prod !== '*' && !m.products.has(f.prod))) f.prod = prods[0] ? prods[0].product : '*';
    if (!f.offer) f.offer = T('10% off this week', 'इस हफ़्ते 10% की छूट');
    if (!f.city) f.city = String(store.get('storescope.city') || '').slice(0, 40);
  }
  function mtFestText() { const x = upcomingFestivals(1)[0]; return x && x.left <= 21 ? { name: fname(x), left: x.left } : null; }
  function mtCaption() {
    const f = MKT.f, shop = shopName() || T('our shop', 'हमारी दुकान'), prod = f.prod === '*' ? T('our best items', 'हमारे बेहतरीन आइटम') : f.prod;
    const fest = f.fest ? mtFestText() : null, city = f.city ? f.city.trim() : '', cu = f.custom.trim().replace(/([^.!?।])$/, '$1.'), offer = f.offer.trim();
    const greet = fest ? T('Happy ' + fest.name + '! ', fest.name + ' की शुभकामनाएँ! ') : '';
    const visit = city ? T('Visit us in ' + city + ' or message us to order.', city + ' में आइए या ऑर्डर के लिए मैसेज करें।') : T('Visit us or message us to order.', 'दुकान पर आइए या ऑर्डर के लिए मैसेज करें।');
    const T3 = [
      () => T('✨ ' + greet + prod + ' at ' + shop + '! ' + offer + '. ' + (cu ? cu + ' ' : '') + visit + ' 🛒', '✨ ' + greet + shop + ' में ' + prod + '! ' + offer + '। ' + (cu ? cu + ' ' : '') + visit + ' 🛒'),
      () => T('🎉 ' + greet + shop + ' brings you ' + prod + ': ' + offer + '. ' + (cu ? cu + ' ' : '') + visit, '🎉 ' + greet + shop + ' लाया है ' + prod + ': ' + offer + '। ' + (cu ? cu + ' ' : '') + visit),
      () => T(prod + ' · ' + offer + ' · ' + shop + (cu ? ' · ' + cu.replace(/[.]$/, '') : ''), prod + ' · ' + offer + ' · ' + shop + (cu ? ' · ' + cu.replace(/[.]$/, '') : ''))
    ];
    let idx = f.tone === 'festive' ? 1 : f.tone === 'short' ? 2 : 0; idx = (idx + MKT.variant) % 3;
    let t = T3[idx]();
    if (f.plat === 'instagram') t += '\n\n#' + (shopName() ? slug(shop) : 'LocalShop') + (f.prod !== '*' ? ' #' + slug(prod) : '') + ' #ShopLocal' + (fest ? ' #' + slug(fest.name) : '');
    else if (f.plat === 'facebook') t += '\n\n#' + (shopName() ? slug(shop) : 'LocalShop') + (fest ? ' #' + slug(fest.name) : '');
    return t;
  }
  function mkWrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/), lines = []; let cur2 = '';
    words.forEach((w) => { const t = cur2 ? cur2 + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur2) { lines.push(cur2); cur2 = w; } else cur2 = t; });
    if (cur2) lines.push(cur2); return lines;
  }
  const MKT_LAYOUTS = [['burst', 'Burst', 'धमाका'], ['royal', 'Festive', 'त्योहारी'], ['fresh', 'Fresh', 'ताज़ा'], ['split', 'Bold', 'बोल्ड']];
  const POSTER_ICONS = ['🛍️', '🎁', '🪔', '🍬', '🥭', '👗', '📚', '✨', '🔥', '🌸'];
  function offerBig(offer) {
    const o = String(offer || ''); let m = o.match(/(\d{1,3})\s*%/); if (m) return { big: m[1] + '%', small: 'OFF', rest: o.replace(m[0], '').replace(/\boff\b/i, '').trim() };
    m = o.match(/(?:₹|rs\.?\s*)\s*(\d[\d,]*)/i); if (m) return { big: '₹' + m[1], small: 'OFF', rest: o.replace(m[0], '').replace(/\boff\b/i, '').trim() };
    m = o.match(/buy\s*(\d+)\s*get\s*(\d+)/i); if (m) return { big: 'B' + m[1] + 'G' + m[2], small: 'FREE', rest: '' };
    return null;
  }
  function drawPoster() {
    const cv = $('#mtCanvas'); if (!cv) return;
    const f = MKT.f, th = MKT_THEMES[MKT.theme] || MKT_THEMES[0], tall = MKT.size === 'story', S = tall ? 1 : 0.78, W = 1080 / S, H = (tall ? 1920 : 1080) / S, lay = MKT.layout || 'burst';
    cv.width = 1080; cv.height = tall ? 1920 : 1080; const c = cv.getContext('2d'); c.scale(S, S);
    const SANS = '"Arial Black","Segoe UI",Impact,"Noto Sans Devanagari",Arial,sans-serif', SERIF = 'Georgia,"Noto Sans Devanagari",serif';
    const shop = shopName() || 'Your Shop', prod = (f.head || '').trim() || (f.prod === '*' ? shop : f.prod);
    const fest = f.fest ? mtFestText() : null, offer = f.offer.trim(), cu = f.custom.trim(), city = f.city.trim(), icon = f.icon || '🛍️', ob = offerBig(offer);
    const light = th.txt !== '#FFFFFF', dark = light ? '#2A1B05' : '#101626', cx = W / 2, cy = tall ? H * 0.42 : H * 0.44;
    const circ = (x, y, r, col, a) => { c.globalAlpha = a == null ? 1 : a; c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.globalAlpha = 1; };
    const rrect = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    const star = (x, y, ro, ri, n, rot) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, r = i % 2 ? ri : ro; c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); } c.closePath(); };
    const shadowText = (t, x, y, col, off, sh) => { c.fillStyle = sh || 'rgba(0,0,0,.35)'; c.fillText(t, x + off, y + off); c.fillStyle = col; c.fillText(t, x, y); };
    const fit = (txt, maxW, max, min, wt, fam, maxLines) => { let s = max, ls; for (; s >= min; s -= 4) { c.font = wt + ' ' + s + 'px ' + fam; ls = mkWrap(c, txt, maxW); if (ls.length <= maxLines) break; } return { s, ls }; };
    const rng = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    const confetti = (n, cols) => { for (let i = 0; i < n; i++) { const x = rng() * W, y = rng() * H, col = cols[i % cols.length]; c.save(); c.translate(x, y); c.rotate(rng() * 6); c.globalAlpha = 0.85; c.fillStyle = col; if (i % 3 === 0) { c.beginPath(); c.arc(0, 0, 8 + rng() * 8, 0, 7); c.fill(); } else c.fillRect(-7, -14, 14, 28 * (0.5 + rng())); c.restore(); } c.globalAlpha = 1; };
    const badge = (x, y, r, fill, ink) => {
      star(x, y, r, r * 0.84, 18, 0.1); c.fillStyle = 'rgba(0,0,0,.28)'; c.save(); c.translate(7, 9); c.fill(); c.restore(); c.fillStyle = fill; star(x, y, r, r * 0.84, 18, 0.1); c.fill(); c.lineWidth = 6; c.strokeStyle = ink; c.stroke();
      c.textAlign = 'center'; c.fillStyle = ink;
      if (ob) { const bs = fit(ob.big, r * 1.5, Math.round(r * 0.66), 40, 900, SANS, 1); c.font = '900 ' + bs.s + 'px ' + SANS; c.fillText(ob.big, x, y + bs.s * 0.18); c.font = '900 ' + Math.round(r * 0.3) + 'px ' + SANS; c.fillText(ob.small, x, y + bs.s * 0.18 + r * 0.34); }
      else { const t = fit(offer, r * 1.45, Math.round(r * 0.34), 26, 900, SANS, 3); c.font = '900 ' + t.s + 'px ' + SANS; t.ls.forEach((l, i) => c.fillText(l, x, y - ((t.ls.length - 1) * t.s * 1.1) / 2 + t.s * 0.35 + i * t.s * 1.1)); }
    };
    const title = (y0, maxW, col, shcol, maxSz) => { const t = fit(prod.toUpperCase(), maxW, maxSz, 60, 900, SANS, 3); c.font = '900 ' + t.s + 'px ' + SANS; c.textAlign = 'center'; c.lineJoin = 'round'; let y = y0; t.ls.forEach((l) => { c.lineWidth = t.s * 0.14; c.strokeStyle = shcol; c.strokeText(l, cx + 6, y + 8); c.fillStyle = col; c.fillText(l, cx, y); y += t.s * 1.05; }); return y; };
    const foot = (col) => { c.textAlign = 'center'; c.fillStyle = col; c.font = '700 40px ' + SANS; c.fillText((city ? (lang === 'hi' ? city + ' में आइए' : 'VISIT US · ' + city.toUpperCase()) : (lang === 'hi' ? 'दुकान पर आइए' : 'VISIT US TODAY')), cx, H - 70); };
    const custom = (y, col) => { if (!cu) return y; c.fillStyle = col; c.textAlign = 'center'; c.font = 'italic 700 46px ' + SERIF; const ls = mkWrap(c, cu, lay === 'burst' ? W - 520 : W - 220).slice(0, 3); ls.forEach((l, i) => c.fillText(l, cx, y + i * 58)); return y + ls.length * 58; };
    const festLine = () => fest ? (lang === 'hi' ? fest.name + ' की शुभकामनाएँ' : 'Happy ' + fest.name + '!') : '';

    if (lay === 'burst') {
      const g = c.createRadialGradient(cx, cy, 40, cx, cy, H * 0.8); g.addColorStop(0, th.b); g.addColorStop(1, th.a); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.save(); c.translate(cx, cy); for (let i = 0; i < 24; i++) { c.rotate((Math.PI * 2) / 24); c.fillStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,0)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(H, -H * 0.13); c.lineTo(H, H * 0.13); c.closePath(); c.fill(); } c.restore();
      confetti(40, [th.acc, '#FFFFFF', '#FFD54A', '#FF6B8B']);
      c.fillStyle = dark; rrect(cx - 330, 60, 660, 84, 42); c.fill(); c.fillStyle = '#FFFFFF'; c.textAlign = 'center'; c.font = '800 38px ' + SANS; c.fillText(shop.toUpperCase().slice(0, 28), cx, 115);
      let y = tall ? 330 : 270; if (fest) { c.font = '700 58px ' + SERIF; shadowText(festLine(), cx, y - 60, th.acc === '#FFFFFF' ? '#FFE08A' : th.acc, 3); }
      c.font = '230px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.fillText(icon, cx, y + (tall ? 100 : 90) + 60);
      y = title(y + 330, W - 140, '#FFFFFF', dark, tall ? 150 : 150);
      y = custom(y + 20, '#FFFFFF');
      badge(W - 215, tall ? H - 520 : H - 330, tall ? 175 : 165, th.acc === '#FFFFFF' ? '#FFD54A' : th.acc, light ? '#2A1B05' : (th.acc === '#FFFFFF' ? '#5A2A00' : '#14182B'));
      foot('#FFFFFF');
    } else if (lay === 'royal') {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1A1030'); g.addColorStop(1, '#3A1459'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      const gold = '#F2C14E', gold2 = '#FFE9A8';
      for (let r = 420; r > 120; r -= 50) { c.strokeStyle = gold; c.globalAlpha = 0.12 + (420 - r) / 1800; c.lineWidth = 3; c.setLineDash([6, 14]); c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); } c.setLineDash([]); c.globalAlpha = 1;
      c.save(); c.translate(cx, cy); for (let i = 0; i < 16; i++) { c.rotate((Math.PI * 2) / 16); c.fillStyle = gold; c.globalAlpha = 0.16; c.beginPath(); c.ellipse(300, 0, 110, 26, 0, 0, 7); c.fill(); } c.restore(); c.globalAlpha = 1;
      for (let i = 0; i < 9; i++) { const x = 60 + i * ((W - 120) / 8); c.fillStyle = i % 2 ? gold : '#E4572E'; c.beginPath(); c.moveTo(x - 55, 0); c.lineTo(x + 55, 0); c.lineTo(x, 80 + (i % 2) * 26); c.closePath(); c.fill(); circ(x, 96 + (i % 2) * 26, 12, gold2); }
      c.lineWidth = 8; c.strokeStyle = gold; rrect(30, 30, W - 60, H - 60, 34); c.stroke(); c.lineWidth = 2; rrect(50, 50, W - 100, H - 100, 26); c.stroke();
      c.textAlign = 'center'; c.fillStyle = gold2; c.font = '800 40px ' + SANS; c.fillText('✦ ' + shop.toUpperCase().slice(0, 26) + ' ✦', cx, 190);
      let y = tall ? 400 : 310; if (fest) { c.font = '700 74px ' + SERIF; shadowText(festLine(), cx, y, gold, 4); y += 40; }
      c.font = '170px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.fillText(icon, cx, y + 170);
      y = title(y + 330, W - 200, gold2, '#1A1030', tall ? 140 : 140);
      if (ob) { c.fillStyle = gold; rrect(cx - 300, y + 10, 600, 150, 75); c.fill(); c.fillStyle = '#2A1250'; c.font = '900 100px ' + SANS; c.fillText(ob.big + ' ' + ob.small, cx, y + 118); y += 165; if (ob.rest) { c.fillStyle = gold2; c.font = '700 42px ' + SANS; c.fillText(ob.rest.slice(0, 40), cx, y + 50); y += 60; } }
      else if (offer) { c.fillStyle = gold; const t = fit(offer, 760, 64, 34, 900, SANS, 2); const bh = 40 + t.ls.length * t.s * 1.15; rrect(cx - 400, y + 10, 800, bh, 40); c.fill(); c.fillStyle = '#2A1250'; c.font = '900 ' + t.s + 'px ' + SANS; t.ls.forEach((l, i) => c.fillText(l, cx, y + 20 + t.s + i * t.s * 1.15)); y += bh + 10; }
      custom(y + 50, gold2); foot(gold2);
    } else if (lay === 'fresh') {
      c.fillStyle = '#FFF7E8'; c.fillRect(0, 0, W, H);
      circ(W * 0.88, H * 0.1, 300, th.a, 1); circ(W * 0.1, H * 0.92, 340, th.b, 0.9); circ(W * 0.95, H * 0.74, 130, '#FFC947', 1); circ(W * 0.06, H * 0.2, 90, '#FF7A8A', 1); circ(W * 0.7, H * 0.95, 70, th.acc === '#FFFFFF' ? '#FFC947' : th.acc, 1);
      c.fillStyle = dark; c.textAlign = 'left'; c.font = '800 42px ' + SANS; c.fillText(shop.toUpperCase().slice(0, 24), 80, 120);
      c.fillStyle = th.a; c.save(); c.translate(80, 170); c.rotate(-0.03); rrect(0, 0, 220, 12, 6); c.fill(); c.restore();
      c.textAlign = 'center'; let y = tall ? 420 : 330; if (fest) { c.font = '700 60px ' + SERIF; c.fillStyle = '#C2410C'; c.fillText(festLine(), cx, y - 70); }
      y += 30; circ(cx, y + 110, 190, '#FFFFFF', 1); c.lineWidth = 10; c.strokeStyle = th.a; c.beginPath(); c.arc(cx, y + 110, 190, 0, 7); c.stroke(); c.font = '230px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.fillStyle = '#000'; c.fillText(icon, cx, y + 195);
      y = title(y + 400, W - 160, dark, '#FFFFFF', tall ? 140 : 140);
      if (offer) { c.save(); c.translate(cx, y + 50); c.rotate(-0.04); const t = fit(ob ? ob.big + ' ' + ob.small + (ob.rest ? ' · ' + ob.rest : '') : offer, 800, 70, 34, 900, SANS, 2); const bh = 50 + t.ls.length * t.s * 1.15; c.fillStyle = '#E8590C'; rrect(-440, -30, 880, bh, 24); c.fill(); c.fillStyle = '#FFFFFF'; c.font = '900 ' + t.s + 'px ' + SANS; t.ls.forEach((l, i) => c.fillText(l, 0, 25 + t.s * 0.8 + i * t.s * 1.15)); c.restore(); y += bh + 50; }
      custom(y + 30, dark); foot(dark);
    } else {
      c.fillStyle = th.a; c.fillRect(0, 0, W, H); c.fillStyle = th.b; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, H * 0.42); c.lineTo(0, H * 0.62); c.closePath(); c.fill();
      c.fillStyle = th.acc; c.beginPath(); c.moveTo(0, H * 0.62); c.lineTo(W, H * 0.42); c.lineTo(W, H * 0.5); c.lineTo(0, H * 0.7); c.closePath(); c.fill();
      for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) circ(W - 70 - i * 34, H - 80 - j * 34, 6, '#FFFFFF', 0.45);
      c.textAlign = 'left'; c.fillStyle = '#FFFFFF'; c.font = '800 42px ' + SANS; c.fillText(shop.toUpperCase().slice(0, 24), 70, 120);
      if (fest) { c.font = '700 54px ' + SERIF; c.fillStyle = th.acc === '#FFFFFF' ? '#FFE08A' : th.acc; c.fillText(festLine(), 70, 200); }
      c.font = '260px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'right'; c.fillStyle = '#000'; c.fillText(icon, W - 70, tall ? 560 : 470);
      c.textAlign = 'left'; const t = fit(prod.toUpperCase(), W - 150, tall ? 150 : 130, 60, 900, SANS, 3); c.font = '900 ' + t.s + 'px ' + SANS; let y = (tall ? 800 : 620) + 0;
      t.ls.forEach((l) => { c.lineWidth = t.s * 0.12; c.lineJoin = 'round'; c.strokeStyle = dark; c.strokeText(l, 74, y + 6); c.fillStyle = '#FFFFFF'; c.fillText(l, 70, y); y += t.s * 1.05; });
      if (ob) { c.fillStyle = dark; rrect(70, y + 10, 520, 160, 28); c.fill(); c.fillStyle = th.acc === '#FFFFFF' ? '#FFD54A' : th.acc; c.font = '900 110px ' + SANS; c.fillText(ob.big, 100, y + 130); const w = c.measureText(ob.big).width; c.fillStyle = '#FFFFFF'; c.font = '900 50px ' + SANS; c.fillText(ob.small, 100 + w + 16, y + 130); y += 180; }
      else if (offer) { const o = fit(offer, W - 180, 64, 34, 900, SANS, 2); c.fillStyle = dark; const bh = 50 + o.ls.length * o.s * 1.15; rrect(70, y + 10, W - 140, bh, 28); c.fill(); c.fillStyle = '#FFFFFF'; c.font = '900 ' + o.s + 'px ' + SANS; o.ls.forEach((l, i) => c.fillText(l, 100, y + 20 + o.s + i * o.s * 1.15)); y += bh + 20; }
      if (cu) { c.fillStyle = '#FFFFFF'; c.font = 'italic 700 46px ' + SERIF; mkWrap(c, cu, W - 160).slice(0, 3).forEach((l, i) => c.fillText(l, 70, y + 60 + i * 58)); }
      c.textAlign = 'left'; c.fillStyle = '#FFFFFF'; c.font = '700 40px ' + SANS; c.fillText(city ? (lang === 'hi' ? city + ' में आइए' : 'VISIT US · ' + city.toUpperCase()) : (lang === 'hi' ? 'दुकान पर आइए' : 'VISIT US TODAY'), 70, H - 70);
    }
  }
  function mkOutlook(m) {
    return Array.from(m.products.values()).filter((p) => p.u30 > 0 || p.u60 > 0).map((p) => {
      const hasPrev = p.u60 > 0 || m.hasPrev; let next = p.u30;
      if (hasPrev) next = Math.max(0, Math.min(p.u30 * 1.5, p.u30 + 0.5 * (p.u30 - p.u60)));
      const ratio = p.u30 > 0 ? next / p.u30 : 1, dir = !hasPrev ? 'steady' : ratio >= 1.08 ? 'grow' : ratio <= 0.92 ? 'slow' : 'steady';
      const margin = p.revC > 0 ? (p.revC - p.cost) / p.revC : null, ppu = p.u30 > 0 ? p.r30 / p.u30 : (p.units > 0 ? p.rev / p.units : 0);
      const profitNow = margin !== null ? p.r30 * margin : null, profitNext = margin !== null ? next * ppu * margin : null;
      return { p, next, dir, hasPrev, rev30: p.r30, revNext: next * ppu, profitNow, profitNext, margin };
    }).sort((a, b) => b.revNext - a.revNext);
  }
  const DIRT = { grow: ['▲ may grow', '▲ बढ़ सकता है', 'up'], slow: ['▼ may slow down', '▼ घट सकता है', 'down'], steady: ['● about the same', '● लगभग वैसा ही', ''] };
  function mkOutlookHtml(m) {
    const rows = mkOutlook(m); if (!rows.length) return '<div class="card"><p>' + T('Not enough sales in the last 30 days to look ahead.', 'आगे देखने के लिए पिछले 30 दिन में बिक्री काफ़ी नहीं है।') + '</p></div>';
    const tot30 = rows.reduce((a, r) => a + r.rev30, 0), totN = rows.reduce((a, r) => a + r.revNext, 0), g = rows.filter((r) => r.dir === 'grow'), s = rows.filter((r) => r.dir === 'slow');
    const withP = rows.filter((r) => r.profitNext !== null).map((r) => Object.assign({ gain: r.profitNext - r.profitNow }, r)).sort((a, b) => b.gain - a.gain);
    const tile = (l, v, sub, cls) => '<div class="kpi' + (cls ? ' ' + cls : '') + '"><div class="kpi-l">' + l + '</div><div class="kpi-v">' + v + '</div><div class="kpi-s">' + sub + '</div></div>';
    const growth = withP.filter((r) => r.gain > 0).slice(0, 3);
    return '<div class="kpis">' + tile(T('Sales last 30 days', 'पिछले 30 दिन की बिक्री'), inr(tot30), T('what happened', 'जो हो चुका')) +
      tile(T('Estimated next month', 'अगले महीने का अंदाज़ा'), inr(totN), (totN >= tot30 ? '▲ ' : '▼ ') + (tot30 > 0 ? Math.abs((totN / tot30 - 1) * 100).toFixed(1) : '0') + '% ' + T('vs now (estimate)', 'अभी से (अंदाज़ा)'), totN >= tot30 ? 'up' : 'down') +
      tile(T('Items that may grow', 'बढ़ सकने वाले आइटम'), String(g.length), T('selling faster than before', 'पहले से तेज़ बिक रहे'), 'up') +
      tile(T('Items that may slow', 'घट सकने वाले आइटम'), String(s.length), T('selling slower than before', 'पहले से धीमे बिक रहे'), s.length ? 'down' : '') + '</div>' +
      '<div class="note-soft">' + T('This is an estimate from your last two months: if an item sold more this month than last month, we expect it to keep growing, but by less. It is not a promise. Festivals, weather and prices can change it.', 'यह आपके पिछले दो महीनों से लगाया गया अंदाज़ा है: जो आइटम पिछले महीने से इस महीने ज़्यादा बिका, उसके बढ़ते रहने की उम्मीद है, पर कम रफ़्तार से। यह वादा नहीं है। त्योहार, मौसम और भाव इसे बदल सकते हैं।') + '</div>' +
      (growth.length ? '<div class="card" style="margin-top:12px"><h4>' + T('What may grow your profit next month', 'अगले महीने मुनाफ़ा क्या बढ़ा सकता है') + '</h4><ul class="t">' + growth.map((r) => '<li><b>' + esc(r.p.product) + '</b>: ' + T('about ' + fmt(r.next, 0) + ' units, profit may go up by about ' + inr(r.gain) + '. Feature it in your posts and keep stock ready.', 'लगभग ' + fmt(r.next, 0) + ' पीस, मुनाफ़ा लगभग ' + inr(r.gain) + ' बढ़ सकता है। इसे अपनी पोस्ट में दिखाएँ और स्टॉक तैयार रखें।') + '</li>').join('') + '</ul></div>' : '') +
      (s.length ? '<div class="card" style="margin-top:12px"><h4>' + T('Slowing items: give them a push', 'धीमे पड़ते आइटम: इन्हें थोड़ा धक्का दें') + '</h4><ul class="t">' + s.slice(0, 4).map((r) => '<li><b>' + esc(r.p.product) + '</b>: ' + T('sold ' + fmt(r.p.u30, 0) + ' units this month, may fall to about ' + fmt(r.next, 0) + '. Try a small offer or a bundle post.', 'इस महीने ' + fmt(r.p.u30, 0) + ' पीस बिके, लगभग ' + fmt(r.next, 0) + ' तक घट सकते हैं। छोटा ऑफ़र या बंडल पोस्ट आज़माएँ।') + '</li>').join('') + '</ul></div>' : '') +
      '<div class="card tablewrap" style="margin-top:12px"><table><thead><tr><th>' + T('Product', 'प्रोडक्ट') + '</th><th>' + T('Month before', 'पिछला महीना') + '</th><th>' + T('This month', 'यह महीना') + '</th><th>' + T('Next month (est.)', 'अगला महीना (अंदाज़ा)') + '</th><th>' + T('Outlook', 'रुझान') + '</th></tr></thead><tbody>' +
      rows.slice(0, 12).map((r) => '<tr><td>' + esc(r.p.product) + '</td><td>' + fmt(r.p.u60, 0) + '</td><td>' + fmt(r.p.u30, 0) + '</td><td>' + fmt(r.next, 0) + '</td><td class="' + DIRT[r.dir][2] + '">' + T(DIRT[r.dir][0], DIRT[r.dir][1]) + '</td></tr>').join('') + '</tbody></table></div>' + aiCard('marketing');
  }
  function mkPlanData(m) {
    const best = m.weekday.filter((x) => x.n >= 3).sort((a, b) => b.avg - a.avg), top = best[0], low = best[best.length - 1] && best.length > 2 ? best[best.length - 1] : null;
    const prods = Array.from(m.products.values()).sort((a, b) => b.rev - a.rev), slow = prods.slice().filter((p) => p.u30 > 0).sort((a, b) => a.u30 - b.u30)[0], fest = mtFestText();
    const out = [], now = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), wi = (d.getDay() + 6) % 7, nxt = (wi + 1) % 7, iso = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      let txt, why;
      if (top && nxt === top.i) { txt = T('Post this week\'s offer on ' + (prods[0] ? prods[0].product : 'your best item') + ' as a reminder for tomorrow.', 'कल के लिए याद दिलाने वाली पोस्ट डालें: ' + (prods[0] ? prods[0].product : 'आपके सबसे अच्छे आइटम') + ' का ऑफ़र।'); why = T('Tomorrow (' + WEEKDAYS[nxt] + ') is your busiest day.', 'कल (' + WD_HI[nxt] + ') आपका सबसे अच्छा दिन है।'); }
      else if (low && wi === low.i) { txt = T('Run a small offer on ' + (slow ? slow.product : 'a slow item') + ' to bring people in.', (slow ? slow.product : 'धीमे आइटम') + ' पर छोटा ऑफ़र चलाएँ ताकि लोग आएँ।'); why = T(WEEKDAYS[wi] + ' is usually your quietest day.', WD_HI[wi] + ' आमतौर पर आपका सबसे शांत दिन है।'); }
      else if (fest && i === 1) { txt = T(fest.name + ' is in ' + fest.left + ' days: post a countdown and your festival offer.', fest.name + ' में ' + fest.left + ' दिन बचे: काउंटडाउन और त्योहार का ऑफ़र पोस्ट करें।'); why = T('Festival coming up.', 'त्योहार आने वाला है।'); }
      else { const rot = [T('Spotlight your top seller: ' + (prods[0] ? prods[0].product : 'best item') + '.', 'अपने सबसे ज़्यादा बिकने वाले आइटम को दिखाएँ: ' + (prods[0] ? prods[0].product : '') + '।'), T('Share a thank-you or a happy-customer message.', 'धन्यवाद या खुश ग्राहक का संदेश डालें।'), T('Show a new or slow item: ' + (slow ? slow.product : 'any item') + '.', 'कोई नया या धीमा आइटम दिखाएँ: ' + (slow ? slow.product : '') + '।'), T('Post a tip or a short story about your shop.', 'अपनी दुकान की कोई टिप या छोटी कहानी डालें।')]; txt = rot[i % rot.length]; why = T('Steady posting keeps customers remembering you.', 'लगातार पोस्ट से ग्राहक आपको याद रखते हैं।'); }
      out.push({ iso, name: T(WEEKDAYS[wi], WD_HI[wi]), date: fmtDate(iso), txt, why });
    }
    return out;
  }
  const MKT_TIMES = [['09:00–11:00', 'morning'], ['12:00–14:00', 'noon'], ['18:00–20:00', 'evening']];
  function mkPlanHtml(m) {
    const saved = store.get('storescope.mkplan') || {}, rows = mkPlanData(m);
    return '<div class="note-soft">' + T('A simple 7-day posting plan built from your busy and quiet days, your festival and your items. Change any line, pick a time, and tick the day when you have posted. Posting times are general ideas, so watch when your own customers are online.', 'आपके व्यस्त और शांत दिनों, त्योहार और आइटम से बना 7 दिन का सरल पोस्टिंग प्लान। कोई भी लाइन बदलें, समय चुनें, और पोस्ट करने पर दिन पर टिक करें। समय सिर्फ़ आम सुझाव हैं, अपने ग्राहकों के ऑनलाइन होने का समय देखते रहें।') + '</div>' +
      '<div class="tt">' + rows.map((r) => { const s = saved[r.iso] || {}; return '<div class="card ttrow' + (s.done ? ' done' : '') + '" data-iso="' + r.iso + '"><div class="ttd"><b>' + esc(r.name) + '</b><span>' + esc(r.date) + '</span></div><div class="ttm"><input class="ttt" type="text" maxlength="160" value="' + esc(s.t !== undefined ? s.t : r.txt) + '" aria-label="' + T('What to post', 'क्या पोस्ट करें') + '"><div class="small">' + esc(r.why) + '</div></div><div class="ttc"><select class="ttw" aria-label="' + T('Time', 'समय') + '">' + MKT_TIMES.map((x, i) => '<option value="' + i + '"' + ((s.w !== undefined ? s.w : 2) === i ? ' selected' : '') + '>' + x[0] + '</option>').join('') + '</select><label class="chk"><input class="ttk" type="checkbox"' + (s.done ? ' checked' : '') + '> ' + T('Posted', 'पोस्ट हुआ') + '</label></div></div>'; }).join('') + '</div>' +
      '<div class="btnrow" style="margin-top:10px"><button type="button" class="btn btn-ghost btn-sm" data-act="mkcopy">' + T('Copy timetable', 'टाइमटेबल कॉपी करें') + '</button> <button type="button" class="btn btn-ghost btn-sm" data-act="mkreset">' + T('Reset plan', 'प्लान रीसेट करें') + '</button> <button type="button" class="btn btn-ghost btn-sm" data-act="mkprint">' + T('Print', 'प्रिंट') + '</button></div>';
  }
  function mkPostHtml(m) {
    const f = MKT.f, prods = Array.from(m.products.values()).sort((a, b) => b.rev - a.rev).slice(0, 25), fest = mtFestText();
    const fld = (id, label, inner) => '<label class="fld"><span>' + label + '</span>' + inner + '</label>';
    const inp = (id, key, ph, max) => '<input id="' + id + '" type="text" maxlength="' + max + '" value="' + esc(f[key]) + '" placeholder="' + esc(ph) + '">';
    return '<div class="mkgrid"><div class="card mkform"><h4>' + T('1. Choose what to promote', '1. क्या प्रचार करना है चुनें') + '</h4>' +
      fld('mtProd', T('Product', 'प्रोडक्ट'), '<select id="mtProd"><option value="*"' + (f.prod === '*' ? ' selected' : '') + '>' + T('Whole shop', 'पूरी दुकान') + '</option>' + prods.map((p) => '<option value="' + esc(p.product) + '"' + (f.prod === p.product ? ' selected' : '') + '>' + esc(p.product) + '</option>').join('') + '</select>') +
      fld('mtOffer', T('Offer', 'ऑफ़र'), inp('mtOffer', 'offer', T('10% off this week', 'इस हफ़्ते 10% की छूट'), 60)) +
      fld('mtHead', T('Big heading on the image (optional)', 'इमेज पर बड़ा शीर्षक (वैकल्पिक)'), inp('mtHead', 'head', T('Leave empty to use the product name', 'खाली छोड़ें तो प्रोडक्ट का नाम आएगा'), 50)) +
      fld('mtCustom', T('Your own line (optional)', 'आपकी अपनी लाइन (वैकल्पिक)'), inp('mtCustom', 'custom', T('For example: Fresh stock, free delivery today', 'जैसे: ताज़ा माल, आज फ़्री डिलीवरी'), 90)) +
      fld('mtCity', T('Area or city', 'इलाक़ा या शहर'), inp('mtCity', 'city', T('For example: Andheri', 'जैसे: अंधेरी'), 40)) +
      '<div class="two-sel">' + fld('mtTone', T('Style', 'अंदाज़'), '<select id="mtTone">' + [['friendly', 'Friendly', 'दोस्ताना'], ['festive', 'Festive', 'त्योहार वाला'], ['short', 'Short', 'छोटा']].map((o) => '<option value="' + o[0] + '"' + (f.tone === o[0] ? ' selected' : '') + '>' + T(o[1], o[2]) + '</option>').join('') + '</select>') +
      fld('mtPlat', T('Where to post', 'कहाँ पोस्ट करें'), '<select id="mtPlat">' + [['instagram', 'Instagram', 'Instagram'], ['facebook', 'Facebook', 'Facebook'], ['whatsapp', 'WhatsApp status', 'WhatsApp स्टेटस']].map((o) => '<option value="' + o[0] + '"' + (f.plat === o[0] ? ' selected' : '') + '>' + T(o[1], o[2]) + '</option>').join('') + '</select>') + '</div>' +
      (fest ? '<label class="chk"><input id="mtFest" type="checkbox"' + (f.fest ? ' checked' : '') + '> ' + T('Add a ' + fest.name + ' greeting (' + fest.left + ' days away)', fest.name + ' की शुभकामना जोड़ें (' + fest.left + ' दिन दूर)') + '</label>' : '') +
      '<h4 style="margin-top:12px">' + T('2. Pick the look', '2. लुक चुनें') + '</h4><div class="layouts" role="group" aria-label="' + T('Poster style', 'पोस्टर का स्टाइल') + '">' + MKT_LAYOUTS.map((l) => '<button type="button" class="lay' + (MKT.layout === l[0] ? ' on' : '') + '" data-lay="' + l[0] + '" aria-pressed="' + (MKT.layout === l[0]) + '">' + T(l[1], l[2]) + '</button>').join('') + '</div><div class="icons" role="group" aria-label="' + T('Picture on the poster', 'पोस्टर की तस्वीर') + '">' + POSTER_ICONS.map((i) => '<button type="button" class="ico' + (f.icon === i ? ' on' : '') + '" data-ico="' + i + '" aria-pressed="' + (f.icon === i) + '">' + i + '</button>').join('') + '</div><div class="swatches">' + MKT_THEMES.map((t, i) => '<button type="button" class="sw' + (MKT.theme === i ? ' on' : '') + '" data-th="' + i + '" style="background:linear-gradient(135deg,' + t.a + ',' + t.b + ')" aria-label="' + t.n + '" aria-pressed="' + (MKT.theme === i) + '"></button>').join('') +
      '<select id="mtSize" aria-label="' + T('Image size', 'इमेज का साइज़') + '"><option value="sq"' + (MKT.size === 'sq' ? ' selected' : '') + '>' + T('Square post', 'चौकोर पोस्ट') + '</option><option value="story"' + (MKT.size === 'story' ? ' selected' : '') + '>' + T('Story', 'स्टोरी') + '</option></select></div></div>' +
      '<div class="card mkprev"><h4>' + T('Your image', 'आपकी इमेज') + '</h4><canvas id="mtCanvas" width="1080" height="1080" aria-label="' + T('Preview of your post image', 'आपकी पोस्ट इमेज का प्रीव्यू') + '"></canvas><div class="small">' + T('The image is made on your device from a template. It is not an AI picture and nothing is uploaded.', 'यह इमेज आपके डिवाइस पर टेम्पलेट से बनती है। यह AI की बनाई तस्वीर नहीं है और कुछ अपलोड नहीं होता।') + '</div><div class="btnrow"><button type="button" class="btn btn-primary btn-sm" data-act="mkdl">' + T('Download image (PNG)', 'इमेज डाउनलोड करें (PNG)') + '</button></div></div></div>' +
      '<div class="card" style="margin-top:12px"><h4>' + T('3. Your caption (you can edit it)', '3. आपका कैप्शन (आप बदल सकते हैं)') + '</h4><textarea id="mtCaption" rows="6" maxlength="700" style="width:100%">' + esc(mtCaption()) + '</textarea><div class="btnrow"><button type="button" class="btn btn-ghost btn-sm" data-act="mkagain">' + T('Write another', 'दूसरा लिखें') + '</button> <button type="button" class="btn btn-ghost btn-sm" data-act="mkai">✨ ' + T('Improve with AI', 'AI से सुधारें') + '</button> <button type="button" class="btn btn-ghost btn-sm" data-act="mkcopycap">' + T('Copy caption', 'कैप्शन कॉपी करें') + '</button> <span id="mtWa"></span></div><div class="small" id="mtAiMsg" aria-live="polite"></div></div>';
  }
  function renderMarketing() {
    const m = cur().m; mkInit(m);
    const seg = [['post', 'Post maker', 'पोस्ट बनाएँ'], ['next', 'Next month outlook', 'अगले महीने का रुझान'], ['plan', 'Posting timetable', 'पोस्टिंग टाइमटेबल']];
    $('#panel-marketing').innerHTML = '<div class="section-title"><h3>' + T('Marketing', 'मार्केटिंग') + '</h3><span class="note-hand">' + T('posts, images and a plan', 'पोस्ट, इमेज और प्लान') + '</span></div>' +
      '<div class="seg" role="group" aria-label="' + T('Marketing tools', 'मार्केटिंग टूल') + '">' + seg.map((s) => '<button type="button" data-mk="' + s[0] + '" class="' + (MKT.v === s[0] ? 'on' : '') + '" aria-pressed="' + (MKT.v === s[0]) + '">' + T(s[1], s[2]) + '</button>').join('') + '</div>' +
      (MKT.v === 'post' ? mkPostHtml(m) : MKT.v === 'next' ? mkOutlookHtml(m) : mkPlanHtml(m));
    if (MKT.v === 'post') { drawPoster(); mkWa(); }
    applyTips();
  }
  function mkWa() { const b = $('#mtCaption'), s = $('#mtWa'); if (b && s) s.innerHTML = waBtn(b.value, ''); }
  function mkLive() { const ta = $('#mtCaption'); if (ta) { ta.value = mtCaption(); mkWa(); } drawPoster(); }
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.closest || !t.closest('#panel-marketing')) return;
    const map = { mtOffer: 'offer', mtHead: 'head', mtCustom: 'custom', mtCity: 'city' };
    if (map[t.id]) { MKT.f[map[t.id]] = t.value; if (t.id === 'mtCity') store.set('storescope.city', t.value.slice(0, 40)); mkLive(); }
    else if (t.id === 'mtCaption') mkWa();
    else if (t.classList.contains('ttt')) mkSavePlan(t);
  });
  document.addEventListener('change', (e) => {
    const t = e.target; if (!t.closest || !t.closest('#panel-marketing')) return;
    if (t.id === 'mtProd') { MKT.f.prod = t.value; MKT.variant = 0; mkLive(); }
    else if (t.id === 'mtTone') { MKT.f.tone = t.value; MKT.variant = 0; mkLive(); }
    else if (t.id === 'mtPlat') { MKT.f.plat = t.value; mkLive(); }
    else if (t.id === 'mtFest') { MKT.f.fest = t.checked; mkLive(); }
    else if (t.id === 'mtSize') { MKT.size = t.value; drawPoster(); }
    else if (t.classList.contains('ttw') || t.classList.contains('ttk')) mkSavePlan(t);
  });
  function mkSavePlan(el) {
    const row = el.closest('.ttrow'); if (!row) return; const all = store.get('storescope.mkplan') || {};
    all[row.dataset.iso] = { t: row.querySelector('.ttt').value.slice(0, 160), w: +row.querySelector('.ttw').value, done: row.querySelector('.ttk').checked };
    store.set('storescope.mkplan', all); row.classList.toggle('done', row.querySelector('.ttk').checked);
  }
  document.addEventListener('click', async (e) => {
    const root = e.target.closest && e.target.closest('#panel-marketing'); if (!root) return;
    const sg = e.target.closest('[data-mk]'); if (sg) { MKT.v = sg.dataset.mk; renderMarketing(); return; }
    const ly = e.target.closest('[data-lay]'); if (ly) { MKT.layout = ly.dataset.lay; $$('#panel-marketing .lay').forEach((b) => { const on = b.dataset.lay === MKT.layout; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); drawPoster(); return; }
    const ic = e.target.closest('[data-ico]'); if (ic) { MKT.f.icon = ic.dataset.ico; $$('#panel-marketing .ico').forEach((b) => { const on = b.dataset.ico === MKT.f.icon; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); drawPoster(); return; }
    const th = e.target.closest('[data-th]'); if (th) { MKT.theme = +th.dataset.th; $$('#panel-marketing .sw').forEach((b) => { const on = +b.dataset.th === MKT.theme; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); drawPoster(); return; }
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a === 'mkdl') { $('#mtCanvas').toBlob((bl) => { const u = URL.createObjectURL(bl), l = document.createElement('a'); l.href = u; l.download = 'storescope-post-' + todayIso() + '.png'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }, 'image/png'); }
    else if (a === 'mkagain') { MKT.variant = (MKT.variant + 1) % 3; $('#mtCaption').value = mtCaption(); mkWa(); }
    else if (a === 'mkcopycap') copyText($('#mtCaption').value, b);
    else if (a === 'mkai') {
      const ta = $('#mtCaption'), msg = $('#mtAiMsg'); msg.textContent = T('Asking the AI to polish your caption…', 'AI से कैप्शन सुधरवा रहे हैं…'); b.disabled = true;
      try {
        const hdr = { 'Content-Type': 'application/json' }, tk = window.SSAuth && window.SSAuth.token(); if (tk) hdr.Authorization = 'Bearer ' + tk;
        const res = await fetch('/.netlify/functions/chat', { method: 'POST', headers: hdr, body: JSON.stringify({ task: 'rewrite', question: ta.value.slice(0, 600), lang, summary: {} }) });
        if (res.status === 401) { msg.textContent = T('Please sign in to use the AI helper.', 'AI हेल्पर इस्तेमाल करने के लिए साइन इन करें।'); return; }
        if (!res.ok) throw new Error('x'); const j = await res.json(); const t = String(j.answer || '').slice(0, 700).trim();
        if (t) { ta.value = t; mkWa(); msg.textContent = T('Done. Please read it before you post.', 'हो गया। पोस्ट करने से पहले पढ़ लें।'); } else msg.textContent = T('The AI could not improve this one. Your caption is unchanged.', 'AI इसे सुधार नहीं पाया। आपका कैप्शन वैसा ही है।');
      } catch (err) { msg.textContent = T('The AI helper is not available right now. Your caption is unchanged.', 'AI हेल्पर अभी उपलब्ध नहीं है। आपका कैप्शन वैसा ही है।'); } finally { b.disabled = false; }
    }
    else if (a === 'mkreset') { store.set('storescope.mkplan', {}); renderMarketing(); }
    else if (a === 'mkcopy') { const txt = $$('#panel-marketing .ttrow').map((r) => r.querySelector('.ttd b').textContent + ' ' + r.querySelector('.ttd span').textContent + ', ' + MKT_TIMES[+r.querySelector('.ttw').value][0] + ': ' + r.querySelector('.ttt').value).join('\n'); copyText(txt, b); }
    else if (a === 'mkprint') window.print();
  });

  /* ---------------- calendar: plan messages by date, get a reminder, review once, send ---------------- */
  const CAL = { ym: null, review: null, draftDate: '' };
  const calItems = () => (store.get('storescope.cal') || []).filter((x) => x && x.id);
  const calSave = (a) => store.set('storescope.cal', a.slice(0, 200));
  const custs = () => (store.get('storescope.custs') || []).filter((x) => x && x.id);
  const custSave = (a) => store.set('storescope.custs', a.slice(0, 500));
  const digits = (v) => { let d = String(v || '').replace(/\D/g, ''); if (d.length === 10) d = '91' + d; return d.length >= 11 && d.length <= 15 ? d : ''; };
  const calWa = (text, phone) => 'https://wa.me/' + (phone || '') + '?text=' + encodeURIComponent(text);
  const calWhen = (x) => new Date(x.date + 'T' + (x.time || '09:00') + ':00');
  const calDue = (x) => !x.sent && calWhen(x).getTime() <= Date.now();
  const icsEsc = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const icsDt = (x, addMin) => { const d = new Date(calWhen(x).getTime() + (addMin || 0) * 60000); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00'; };
  function calIcs(x) {
    const body = (x.ch === 'email' ? 'Email to ' : 'WhatsApp to ') + (x.to === 'all' ? 'my opted-in customers' : x.to) + ':\n\n' + x.msg;
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//StoreScope//EN', 'BEGIN:VEVENT', 'UID:' + x.id + '@storescope', 'DTSTAMP:' + icsDt({ date: todayIso(), time: '00:00' }), 'DTSTART:' + icsDt(x), 'DTEND:' + icsDt(x, 15), 'SUMMARY:' + icsEsc('StoreScope: ' + x.title), 'DESCRIPTION:' + icsEsc(body), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc('Review and send: ' + x.title), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }
  const calGoogle = (x) => 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('StoreScope: ' + x.title) + '&dates=' + icsDt(x) + '/' + icsDt(x, 15) + '&details=' + encodeURIComponent((x.ch === 'email' ? 'Email' : 'WhatsApp') + ' to ' + (x.to === 'all' ? 'my opted-in customers' : x.to) + ':\n\n' + x.msg);
  function calStatus(x) { if (x.sent) return ['sent', T('Sent', 'भेजा गया')]; if (calDue(x)) return ['due', T('Due now: review and send', 'अभी भेजना है: देखकर भेजें')]; return ['soon', T('Scheduled', 'तय है')]; }
  function calGrid() {
    const now = new Date(), ym = CAL.ym || (CAL.ym = [now.getFullYear(), now.getMonth()]), first = new Date(ym[0], ym[1], 1), start = (first.getDay() + 6) % 7, days = new Date(ym[0], ym[1] + 1, 0).getDate();
    const items = calItems(), mk = (d) => ym[0] + '-' + pad(ym[1] + 1) + '-' + pad(d), fest = {}; FESTIVALS.forEach((f) => { fest[f.date] = fname(f); });
    let cells = ''; for (let i = 0; i < start; i++) cells += '<div class="cd empty"></div>';
    for (let d = 1; d <= days; d++) { const iso = mk(d), its = items.filter((x) => x.date === iso), isT = iso === todayIso();
      cells += '<button type="button" class="cd' + (isT ? ' today' : '') + (its.length ? ' has' : '') + '" data-cday="' + iso + '" title="' + esc(fest[iso] || '') + '"><span>' + d + '</span>' + (fest[iso] ? '<i class="fe" title="' + esc(fest[iso]) + '">🪔</i>' : '') + (its.length ? '<i class="dot">' + its.length + '</i>' : '') + '</button>'; }
    const mn = (lang === 'hi' ? ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'] : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'])[ym[1]];
    const wk = lang === 'hi' ? WD_HI_SHORT : WEEKDAYS.map((w) => w.slice(0, 3));
    return '<div class="card calcard"><div class="calnav"><button type="button" class="btn btn-ghost btn-sm" data-cnav="-1" aria-label="' + T('Previous month', 'पिछला महीना') + '">‹</button><b>' + mn + ' ' + ym[0] + '</b><button type="button" class="btn btn-ghost btn-sm" data-cnav="1" aria-label="' + T('Next month', 'अगला महीना') + '">›</button></div><div class="calgrid">' + wk.map((w) => '<div class="cdh">' + w + '</div>').join('') + cells + '</div><div class="small">' + T('🪔 festival · numbers show how many messages you planned that day. Tap a day to plan one.', '🪔 त्योहार · अंक बताते हैं उस दिन कितने संदेश तय हैं। संदेश तय करने के लिए दिन दबाएँ।') + '</div></div>';
  }
  function calReviewHtml(x) {
    const cs = custs().filter((c) => c.optin && digits(c.phone));
    let body = '<div class="card calreview"><h4>' + T('Review, then send', 'देखिए, फिर भेजिए') + '</h4><div class="small">' + esc(x.title) + ' · ' + esc(fmtDate(x.date)) + ' ' + esc(x.time || '') + '</div><textarea id="calMsgEdit" rows="5" maxlength="900" style="width:100%">' + esc(x.msg) + '</textarea>';
    if (x.ch === 'email') {
      body += '<div class="btnrow"><a id="calMail" class="btn btn-primary btn-sm" href="#">' + T('Open in my email app', 'अपने ईमेल ऐप में खोलें') + '</a></div>';
    } else if (x.to === 'all') {
      body += '<p class="small">' + T('One message per customer who agreed to receive messages. Each button opens WhatsApp with the message ready. You press send.', 'हर उस ग्राहक के लिए एक संदेश जिसने संदेश पाने की हामी भरी है। हर बटन WhatsApp में संदेश तैयार करके खोलता है। भेजना आप दबाते हैं।') + '</p>' +
        (cs.length ? '<div class="queue">' + cs.map((c) => '<div class="qrow" data-qid="' + c.id + '"><span>' + esc(c.name) + '</span><a class="btn btn-ghost btn-sm" data-qs="' + c.id + '" target="_blank" rel="noopener noreferrer" href="#">' + T('Open WhatsApp', 'WhatsApp खोलें') + '</a><label class="chk"><input type="checkbox" class="qdone"> ' + T('Sent', 'भेजा') + '</label></div>').join('') + '</div>' : '<p class="small">' + T('No customers yet. Add customers who agreed to messages in the list below.', 'अभी कोई ग्राहक नहीं। नीचे की सूची में संदेश पाने की हामी भरने वाले ग्राहक जोड़ें।') + '</p>');
    } else {
      body += '<div class="btnrow"><a id="calWaOne" class="btn btn-primary btn-sm" target="_blank" rel="noopener noreferrer" href="#">' + T('Open in WhatsApp', 'WhatsApp में खोलें') + '</a></div>';
    }
    return body + '<div class="btnrow"><button type="button" class="btn btn-ghost btn-sm" data-cal="sent" data-id="' + x.id + '">' + T('Mark as sent', 'भेजा हुआ मानें') + '</button> <button type="button" class="btn btn-ghost btn-sm" data-cal="closerev">' + T('Close', 'बंद करें') + '</button></div></div>';
  }
  function calFixLinks() {
    const x = calItems().find((i) => i.id === CAL.review); if (!x) return; const ta = $('#calMsgEdit'); if (!ta) return; const txt = ta.value;
    const mail = $('#calMail'); if (mail) mail.href = 'mailto:' + encodeURIComponent(x.to) + '?subject=' + encodeURIComponent(x.title) + '&body=' + encodeURIComponent(txt);
    const one = $('#calWaOne'); if (one) one.href = calWa(txt, digits(x.to));
    $$('#panel-calendar [data-qs]').forEach((a) => { const c = custs().find((k) => k.id === a.dataset.qs); if (c) a.href = calWa(txt.replace(/\{name\}/g, c.name), digits(c.phone)); });
  }
  function renderCalendar() {
    const el = $('#panel-calendar'); if (!el) return; const items = calItems().sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))), cs = custs();
    const f = CAL.draft || {}, dflt = CAL.draftDate || todayIso();
    const row = (x) => { const st = calStatus(x); return '<div class="card calrow ' + st[0] + '"><div class="calwhen"><b>' + esc(fmtDate(x.date)) + '</b><span>' + esc(x.time || '') + '</span></div><div class="calmain"><b>' + esc(x.title) + '</b><div class="small">' + (x.ch === 'email' ? '✉️ ' + esc(x.to) : '💬 ' + (x.to === 'all' ? T('All customers who agreed', 'हामी भरने वाले सभी ग्राहक') : esc(x.to))) + ' · <span class="st">' + st[1] + '</span></div></div><div class="calact">' +
      (x.sent ? '' : '<button type="button" class="btn btn-primary btn-sm" data-cal="review" data-id="' + x.id + '">' + T('Review and send', 'देखकर भेजें') + '</button>') +
      '<button type="button" class="btn btn-ghost btn-sm" data-cal="ics" data-id="' + x.id + '">' + T('Add to phone calendar', 'फ़ोन कैलेंडर में जोड़ें') + '</button><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href="' + esc(calGoogle(x)) + '">Google Calendar</a><button type="button" class="btn btn-ghost btn-sm" data-cal="del" data-id="' + x.id + '" aria-label="' + T('Delete', 'हटाएँ') + '">✕</button></div></div>'; };
    const tpl = [['Festival offer', 'त्योहार का ऑफ़र'], ['Payment reminder', 'पैसे की याद'], ['Item back in stock', 'माल वापस आया']];
    el.innerHTML = '<div class="section-title"><h3>' + T('Calendar', 'कैलेंडर') + '</h3><span class="note-hand">' + T('plan it, get a reminder, review once, send', 'तय करें, याद दिलवाएँ, एक बार देखें, भेजें') + '</span></div>' +
      '<div class="note-soft">' + T('Plan a message or email for a date. On that day you get a reminder (in the app and in your own phone calendar). You read it once, see that it is right, and send it with one tap. Nothing is sent without you.', 'किसी तारीख़ के लिए संदेश या ईमेल तय करें। उस दिन आपको याद दिलाया जाता है (ऐप में और आपके फ़ोन कैलेंडर में)। आप एक बार पढ़कर देखते हैं कि सही है, और एक टैप में भेज देते हैं। आपके बिना कुछ नहीं भेजा जाता।') + '</div>' +
      '<div class="mkgrid">' + calGrid() +
      '<div class="card calform"><h4>' + T('Plan a message', 'संदेश तय करें') + '</h4>' +
      '<label class="fld"><span>' + T('Title', 'शीर्षक') + '</span><input id="calTitle" type="text" maxlength="80" placeholder="' + T('For example: Diwali offer to regulars', 'जैसे: नियमित ग्राहकों को दिवाली ऑफ़र') + '"></label>' +
      '<div class="two-sel"><label class="fld"><span>' + T('Date', 'तारीख़') + '</span><input id="calDate" type="date" value="' + dflt + '"></label><label class="fld"><span>' + T('Time', 'समय') + '</span><input id="calTime" type="time" value="09:00"></label></div>' +
      '<div class="two-sel"><label class="fld"><span>' + T('Send by', 'कैसे भेजें') + '</span><select id="calCh"><option value="wa">WhatsApp</option><option value="email">' + T('Email', 'ईमेल') + '</option></select></label><label class="fld"><span id="calToL">' + T('To', 'किसे') + '</span><input id="calTo" type="text" maxlength="80" placeholder="' + T('all, or a phone number', 'all, या फ़ोन नंबर') + '" value="all"></label></div>' +
      '<label class="fld"><span>' + T('Message (use {name} for the customer\'s name)', 'संदेश (ग्राहक के नाम के लिए {name} लिखें)') + '</span><textarea id="calMsg" rows="4" maxlength="900"></textarea></label>' +
      '<div class="btnrow">' + tpl.map((t, i) => '<button type="button" class="btn btn-ghost btn-sm" data-ctpl="' + i + '">' + T(t[0], t[1]) + '</button>').join(' ') + '</div>' +
      '<div class="btnrow"><button type="button" class="btn btn-primary" data-cal="add">' + T('Add to calendar', 'कैलेंडर में जोड़ें') + '</button> <button type="button" class="btn btn-ghost btn-sm" data-cal="notify">' + T('Turn on reminders in this browser', 'इस ब्राउज़र में रिमाइंडर चालू करें') + '</button></div><div class="small" id="calMsgNote" aria-live="polite"></div></div></div>' +
      (CAL.review && items.find((i) => i.id === CAL.review) ? calReviewHtml(items.find((i) => i.id === CAL.review)) : '') +
      '<div class="section-title" style="margin-top:16px"><h3>' + T('Planned messages', 'तय किए गए संदेश') + '</h3></div>' + (items.length ? items.map(row).join('') : '<div class="card"><p>' + T('Nothing planned yet. Add your first message above.', 'अभी कुछ तय नहीं है। ऊपर अपना पहला संदेश जोड़ें।') + '</p></div>') +
      '<div class="section-title" style="margin-top:16px"><h3>' + T('My customers who agreed to messages', 'संदेश पाने की हामी भरने वाले मेरे ग्राहक') + '</h3></div>' +
      '<div class="card"><div class="small">' + T('Only add people who agreed to hear from your shop. This list stays on this device. The AI never sees it.', 'सिर्फ़ उन्हीं को जोड़ें जिन्होंने आपकी दुकान से संदेश पाने के लिए हामी भरी है। यह सूची इसी डिवाइस पर रहती है। AI इसे कभी नहीं देखता।') + '</div>' +
      '<div class="custadd"><input id="cuName" type="text" maxlength="40" placeholder="' + T('Name', 'नाम') + '" aria-label="' + T('Name', 'नाम') + '"><input id="cuPhone" type="tel" maxlength="16" placeholder="' + T('Phone, like 98xxxxxx12', 'फ़ोन, जैसे 98xxxxxx12') + '" aria-label="' + T('Phone', 'फ़ोन') + '"><label class="chk"><input id="cuOpt" type="checkbox" checked> ' + T('Agreed to messages', 'संदेश की हामी है') + '</label><button type="button" class="btn btn-ghost btn-sm" data-cal="addcust">' + T('Add', 'जोड़ें') + '</button></div><div class="small" id="cuNote" aria-live="polite"></div>' +
      (cs.length ? '<div class="tablewrap"><table><thead><tr><th>' + T('Name', 'नाम') + '</th><th>' + T('Phone', 'फ़ोन') + '</th><th>' + T('Agreed', 'हामी') + '</th><th></th></tr></thead><tbody>' + cs.map((c) => '<tr><td>' + esc(c.name) + '</td><td>' + esc(c.phone) + '</td><td>' + (c.optin ? '✓' : '–') + '</td><td><button type="button" class="btn btn-ghost btn-sm" data-cal="delcust" data-id="' + c.id + '" aria-label="' + T('Remove', 'हटाएँ') + '">✕</button></td></tr>').join('') + '</tbody></table></div>' : '') + '</div>' +
      '<div class="card" style="margin-top:12px"><h4>' + T('What about fully automatic sending?', 'पूरी तरह अपने-आप भेजने का क्या?') + '</h4><p class="small">' + T('Messages going out by themselves to customers needs the WhatsApp Business Platform: a verified business account, pre-approved message templates, per-message charges and a server that runs in the background. We have not turned that on in this prototype. Today the app prepares each message and opens WhatsApp for you, so you stay in control and follow WhatsApp\'s rules about consent. Automatic sending is a planned next step.', 'ग्राहकों को अपने-आप संदेश जाने के लिए WhatsApp Business Platform चाहिए: सत्यापित बिज़नेस अकाउंट, पहले से मंज़ूर टेम्पलेट, हर संदेश का शुल्क और बैकग्राउंड में चलने वाला सर्वर। इस प्रोटोटाइप में हमने यह चालू नहीं किया है। आज ऐप हर संदेश तैयार करके WhatsApp खोल देता है, इसलिए नियंत्रण आपके पास रहता है और WhatsApp के सहमति नियम भी निभते हैं। अपने-आप भेजना अगला कदम है।') + '</p></div>';
    calFixLinks(); applyTips();
  }
  function calRemind() {
    const bar = $('#remindBar'); if (!bar) return; const due = calItems().filter(calDue);
    if (!due.length || $('#app').hidden) { bar.hidden = true; return; }
    bar.hidden = false; bar.innerHTML = '📅 <b>' + T(due.length + ' message(s) are due:', due.length + ' संदेश भेजने का समय हो गया:') + '</b> ' + esc(due.slice(0, 2).map((x) => x.title).join(', ')) + ' <button type="button" class="btn btn-primary btn-sm" data-cal="gorev">' + T('Review and send', 'देखकर भेजें') + '</button>';
    due.forEach((x) => { if (x.notified) return; if (window.Notification && Notification.permission === 'granted') { try { new Notification('StoreScope', { body: T('Time to review and send: ', 'देखकर भेजने का समय: ') + x.title }); } catch (e) { /* ignore */ } } const all = calItems(); const i = all.findIndex((y) => y.id === x.id); if (i >= 0) { all[i].notified = true; calSave(all); } });
  }
  setInterval(calRemind, 30000);
  document.addEventListener('input', (e) => { if (e.target.id === 'calMsgEdit') calFixLinks(); });
  document.addEventListener('click', (e) => {
    const root = e.target.closest && e.target.closest('#panel-calendar, #remindBar'); if (!root) return;
    const nav = e.target.closest('[data-cnav]'); if (nav) { const y = CAL.ym; const d = new Date(y[0], y[1] + +nav.dataset.cnav, 1); CAL.ym = [d.getFullYear(), d.getMonth()]; renderCalendar(); return; }
    const day = e.target.closest('[data-cday]'); if (day) { CAL.draftDate = day.dataset.cday; const dd = $('#calDate'); if (dd) dd.value = CAL.draftDate; return; }
    const tp = e.target.closest('[data-ctpl]'); if (tp) { const t = [0, 1, 2][+tp.dataset.ctpl]; const msg = $('#calMsg'); const names = lang === 'hi' ? 3 : 2; const list = ['Festival offer', 'Payment reminder', 'Item back in stock']; $('#calTitle').value = $('#calTitle').value || T(list[t], ['त्योहार का ऑफ़र', 'पैसे की याद', 'माल वापस आया'][t]); msg.value = calTemplates()[t]; return; }
    const b = e.target.closest('[data-cal]'); if (!b) return; const a = b.dataset.cal, id = b.dataset.id;
    if (a === 'add') {
      const x = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: $('#calTitle').value.trim().slice(0, 80), date: $('#calDate').value, time: $('#calTime').value || '09:00', ch: $('#calCh').value, to: ($('#calTo').value.trim() || 'all').slice(0, 80), msg: $('#calMsg').value.trim().slice(0, 900), sent: false }, note = $('#calMsgNote');
      if (!x.title || !x.date || !x.msg) { note.textContent = T('Please fill the title, date and message.', 'कृपया शीर्षक, तारीख़ और संदेश भरें।'); return; }
      if (x.ch === 'email' && !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(x.to)) { note.textContent = T('For email, type one email address in "To".', 'ईमेल के लिए "किसे" में एक ईमेल पता लिखें।'); return; }
      if (x.ch === 'wa' && x.to !== 'all' && !digits(x.to)) { note.textContent = T('For WhatsApp, type "all" or one phone number.', 'WhatsApp के लिए "all" या एक फ़ोन नंबर लिखें।'); return; }
      const all = calItems(); all.push(x); calSave(all); CAL.draftDate = ''; renderCalendar(); calRemind(); return;
    }
    if (a === 'notify') { const note = $('#calMsgNote'); if (!window.Notification) { note.textContent = T('This browser cannot show reminders. Use "Add to phone calendar" instead.', 'यह ब्राउज़र रिमाइंडर नहीं दिखा सकता। इसके बजाय "फ़ोन कैलेंडर में जोड़ें" इस्तेमाल करें।'); return; } Notification.requestPermission().then((p) => { note.textContent = p === 'granted' ? T('Reminders are on while StoreScope is open in this browser. For reminders when it is closed, use "Add to phone calendar".', 'StoreScope इस ब्राउज़र में खुला हो तब रिमाइंडर चालू हैं। बंद होने पर भी रिमाइंडर के लिए "फ़ोन कैलेंडर में जोड़ें" इस्तेमाल करें।') : T('Reminders were not allowed.', 'रिमाइंडर की अनुमति नहीं मिली।'); }); return; }
    if (a === 'gorev') { const d = calItems().find(calDue); showTab('calendar'); if (d) CAL.review = d.id; renderCalendar(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (a === 'review') { CAL.review = id; renderCalendar(); const r = $('.calreview'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (a === 'closerev') { CAL.review = null; renderCalendar(); return; }
    if (a === 'sent' || a === 'del') { let all = calItems(); if (a === 'del') all = all.filter((y) => y.id !== id); else all.forEach((y) => { if (y.id === id) y.sent = true; }); calSave(all); if (CAL.review === id) CAL.review = null; renderCalendar(); calRemind(); return; }
    if (a === 'ics') { const x = calItems().find((y) => y.id === id); if (!x) return; const bl = new Blob([calIcs(x)], { type: 'text/calendar' }), u = URL.createObjectURL(bl), l = document.createElement('a'); l.href = u; l.download = 'storescope-reminder.ics'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); return; }
    if (a === 'addcust') {
      const nm = $('#cuName').value.trim().slice(0, 40), ph = $('#cuPhone').value.trim(), note = $('#cuNote');
      if (!nm || !digits(ph)) { note.textContent = T('Please type a name and a valid phone number.', 'कृपया नाम और सही फ़ोन नंबर लिखें।'); return; }
      const all = custs(); all.push({ id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), name: nm, phone: ph.slice(0, 16), optin: $('#cuOpt').checked }); custSave(all); renderCalendar(); return;
    }
    if (a === 'delcust') { custSave(custs().filter((c) => c.id !== id)); renderCalendar(); }
  });
  const mkFestText = () => { try { const f = upcomingFestivals(1)[0]; return f ? { name: fname(f) } : null; } catch (e) { return null; } };
  function calTemplates() { const fx = mkFestText(), sh = shopName() || T('our shop', 'हमारी दुकान'); return [
    T('Hello {name}! ' + (fx ? fx.name + ' is coming. ' : '') + 'We have a special offer for you at ' + sh + '. Visit us or reply to order.', 'नमस्ते {name}! ' + (fx ? fx.name + ' आने वाला है। ' : '') + sh + ' पर आपके लिए ख़ास ऑफ़र है। दुकान पर आइए या जवाब देकर ऑर्डर करें।'),
    T('Hello {name}, a gentle reminder about your pending payment at ' + sh + '. Thank you!', 'नमस्ते {name}, ' + sh + ' का आपका बाक़ी पैसा याद दिलाना था। धन्यवाद!'),
    T('Hello {name}! Your favourite items are back in stock at ' + sh + '.', 'नमस्ते {name}! आपके पसंदीदा आइटम ' + sh + ' पर फिर आ गए हैं।')]; }

  function cleanBanner() {
    const c = cur().clean, st = c.stats, fixed = st.dateFixed + st.nameFixed, left = c.excluded.length - st.duplicates;
    return '<div class="cleanbar" role="status"><span>✓ <b>' + T('Your data was checked and cleaned.', 'आपका डेटा जाँचकर साफ़ किया गया।') + '</b> ' +
      T(c.used.length.toLocaleString('en-IN') + ' of ' + st.total.toLocaleString('en-IN') + ' rows are used. ' + fixed + ' fixed, ' + st.duplicates + ' duplicates removed, ' + left + ' left out.', st.total.toLocaleString('en-IN') + ' में से ' + c.used.length.toLocaleString('en-IN') + ' लाइनें इस्तेमाल हुईं। ' + fixed + ' ठीक कीं, ' + st.duplicates + ' दोहराई हटाईं, ' + left + ' छोड़ीं।') +
      '</span> <button type="button" class="btn btn-ghost btn-sm" data-goto="health">' + T('See what was cleaned', 'देखें क्या साफ़ हुआ') + '</button></div>';
  }
  function anHead() {
    return cleanBanner() + '<div class="seg" role="group" aria-label="' + T('Type of analysis', 'विश्लेषण का प्रकार') + '">' +
      '<button type="button" data-an="normal" class="' + (AN.v === 'normal' ? 'on' : '') + '" aria-pressed="' + (AN.v === 'normal') + '">' + T('Normal: what happened', 'सामान्य: क्या हुआ') + '</button>' +
      '<button type="button" data-an="predictive" class="' + (AN.v === 'predictive' ? 'on' : '') + '" aria-pressed="' + (AN.v === 'predictive') + '">' + T('Predictive: what may happen', 'आगे का अंदाज़ा: क्या हो सकता है') + '</button></div>' +
      '<p class="small" style="margin:2px 0 6px">' + (AN.v === 'normal' ? T('Looks at sales that already happened: revenue, profit, best products.', 'जो बिक्री हो चुकी है उसे देखता है: बिक्री, मुनाफ़ा, सबसे अच्छे प्रोडक्ट।') : T('Uses your past sales to estimate the next 7 days and when items will run out. These are estimates, not promises.', 'आपकी पिछली बिक्री से अगले 7 दिन और माल कब ख़त्म होगा इसका अंदाज़ा लगाता है। ये अंदाज़े हैं, वादे नहीं।')) + '</p>';
  }

  /* ---------------- daily / weekly / monthly / yearly analysis on the Hisaab tab ---------------- */
  const PER = { d: ['Day', 'दिन', 1, 14], w: ['Week', 'हफ़्ता', 7, 8], m: ['Month', 'महीना', 30, 12], y: ['Year', 'साल', 365, 12] };
  function periodData(m) {
    const rows = cur().clean.used, key = AN.p || 'm', len = PER[key][2], to = m.maxDay, from = Math.max(to - len + 1, m.minDay), pTo = from - 1, pFrom = pTo - len + 1;
    const k = rangeK(rows, from, to), p = pFrom >= m.minDay ? rangeK(rows, pFrom, pTo) : null, size = key === 'y' ? 30 : len, buckets = [];
    for (let i = 0; i < PER[key][3]; i++) { const e = to - i * size, st = e - size + 1; if (e < m.minDay) break; const x = rangeK(rows, Math.max(st, m.minDay), e); buckets.unshift({ label: size === 1 ? dayLabel(e) : dayLabel(Math.max(st, m.minDay)).split(' ').slice(0, 2).join(' '), rev: x.rev, profit: x.hasCost ? x.profit : null }); }
    return { key, len, from, to, k, p, buckets, partial: (to - from + 1) < len };
  }
  function periodHtml(m) {
    const pd = periodData(m), k = pd.k, p = pd.p, key = pd.key;
    const seg = '<div class="seg seg-sm" role="group" aria-label="' + T('Choose a period', 'अवधि चुनें') + '">' + Object.keys(PER).map((x) => '<button type="button" data-ap="' + x + '" class="' + (key === x ? 'on' : '') + '" aria-pressed="' + (key === x) + '">' + T({ d: 'Daily', w: 'Weekly', m: 'Monthly', y: 'Yearly' }[x], { d: 'रोज़', w: 'हफ़्ते', m: 'महीने', y: 'साल' }[x]) + '</button>').join('') + '</div>';
    const chg = (a, b) => (b && b > 0 ? ((a / b - 1) * 100) : null);
    const tile = (l, v, a, b, hasP) => { const c = hasP ? chg(a, b) : null; return '<div class="kpi' + (c !== null ? (c >= 0 ? ' up' : ' down') : '') + '"><div class="kpi-l">' + l + '</div><div class="kpi-v">' + v + '</div><div class="kpi-s">' + (c === null ? T('no earlier period to compare', 'तुलना के लिए पिछली अवधि नहीं') : (c >= 0 ? '▲ ' : '▼ ') + Math.abs(c).toFixed(1) + '% ' + T('vs the period before', 'पिछली अवधि से')) + '</div></div>'; };
    const ttl = { d: ['Daily analysis', 'रोज़ का विश्लेषण'], w: ['Weekly analysis', 'हफ़्ते का विश्लेषण'], m: ['Monthly analysis', 'महीने का विश्लेषण'], y: ['Yearly analysis', 'साल का विश्लेषण'] }[key];
    const pl = pd.len === 1 ? dayLabel(pd.to) : dayLabel(pd.from) + ' – ' + dayLabel(pd.to);
    return '<div class="card periodcard"><div class="aihead"><div><b>' + T(ttl[0], ttl[1]) + '</b><div class="small">' + esc(pl) + (pd.partial ? ' · ' + T('your file has less than a full ' + PER[key][0].toLowerCase(), 'आपकी फ़ाइल में पूरा ' + PER[key][1] + ' नहीं है') : '') + '</div></div>' + seg + '</div>' +
      '<div class="kpis">' + tile(T('Sales', 'बिक्री'), inr(k.rev), k.rev, p && p.rev, !!p) + tile(T('Profit', 'मुनाफ़ा'), k.hasCost ? inr(k.profit) : '–', k.profit, p && p.profit, !!p && k.hasCost) + tile(T('Orders', 'ऑर्डर'), fmt(k.orders, 0), k.orders, p && p.orders, !!p) + tile(T('Units sold', 'बिके पीस'), fmt(k.units, 0), k.units, p && p.units, !!p) + '</div>' +
      '<div class="chart-box" style="height:230px"><canvas id="chPeriod" aria-label="' + T('Sales for each ' + PER[key][0].toLowerCase() + ' in this analysis', 'इस विश्लेषण में हर ' + PER[key][1] + ' की बिक्री') + '"></canvas></div>' +
      (k.top.length ? '<div class="small" style="margin-top:6px"><b>' + T('Top products in this period: ', 'इस अवधि के सबसे ऊपर प्रोडक्ट: ') + '</b>' + k.top.slice(0, 5).map((x) => esc(x[0]) + ' (' + inr(x[1]) + ')').join(', ') + '</div>' : '') + '</div>' + aiCard('period');
  }
  function periodChart(green, saffron, grid) {
    const el = $('#chPeriod'); if (!el) return; const pd = periodData(cur().m);
    charts.push(new Chart(el, { type: 'bar', data: { labels: pd.buckets.map((b) => b.label), datasets: [{ label: T('Sales', 'बिक्री'), data: pd.buckets.map((b) => Math.round(b.rev)), backgroundColor: pd.buckets.map((_, i) => (i === pd.buckets.length - 1 ? saffron : green)), borderRadius: 8 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ticks: { callback: (v) => '₹' + Number(v).toLocaleString('en-IN') }, grid: { color: grid } }, x: { grid: { display: false } } } } }));
  }

  function predictiveHtml(m) {
    const ps = Array.from(m.products.values()).filter((p) => p.cover !== null && p.avg30 > 0).sort((a, b) => a.cover - b.cover).slice(0, 10);
    const best = m.weekday.reduce((bi, w, i, a) => (w.avg > a[bi].avg ? i : bi), 0);
    return forecastHtml(m) +
      '<div class="section-title"><h3>' + T('When will items run out?', 'माल कब ख़त्म होगा?') + '</h3><span class="note-hand">' + T('at your recent selling speed', 'आपकी हाल की बिक्री की रफ़्तार से') + '</span></div>' +
      (ps.length ? '<div class="card tablewrap"><table><thead><tr><th>' + T('Product', 'प्रोडक्ट') + '</th><th>' + T('Stock now', 'अभी स्टॉक') + '</th><th>' + T('Sells per day', 'रोज़ बिकता है') + '</th><th>' + T('Runs out in', 'ख़त्म होगा') + '</th></tr></thead><tbody>' +
        ps.map((p) => '<tr><td>' + esc(p.product) + '</td><td>' + fmt(p.stock, 0) + '</td><td>' + fmt(p.avg30) + '</td><td>' + (p.cover < 1 ? T('now', 'अभी') : T(fmt(p.cover, 0) + ' days', fmt(p.cover, 0) + ' दिन')) + '</td></tr>').join('') + '</tbody></table></div>'
        : '<div class="card"><p>' + T('Add a stock_left column to your file to see when items will run out.', 'माल कब ख़त्म होगा यह देखने के लिए फ़ाइल में stock_left कॉलम जोड़ें।') + '</p></div>') +
      '<div class="card" style="margin-top:14px"><h4>' + T('Your strongest day', 'आपका सबसे अच्छा दिन') + '</h4><p>' + T(esc(wds(m.weekday[best])) + ' is usually your best day, with about ' + inr(m.weekday[best].avg) + ' on average. Keep enough stock and help on that day.', esc(wds(m.weekday[best])) + ' आम तौर पर आपका सबसे अच्छा दिन है, औसतन लगभग ' + inr(m.weekday[best].avg) + '। उस दिन के लिए माल और मदद तैयार रखें।') + '</p></div>';
  }
  function locCard(m) {
    if (!m.locations) return '';
    const L = m.locations;
    return '<div class="section-title"><h3>' + T('Where: sales by location', 'कहाँ: जगह के हिसाब से बिक्री') + '</h3><span class="note-hand">' + T('from your location or branch column', 'आपके location या branch कॉलम से') + '</span></div>' +
      '<div class="card tablewrap"><table><thead><tr><th>' + T('Location', 'जगह') + '</th><th>' + T('Revenue', 'बिक्री') + '</th><th>' + T('Share', 'हिस्सा') + '</th>' + (m.hasPrev ? '<th>' + T('Last 30 days vs before', 'पिछले 30 दिन बनाम पहले') + '</th>' : '') + '<th>' + T('Top product', 'सबसे ऊपर प्रोडक्ट') + '</th></tr></thead><tbody>' +
      L.map((x) => { const c = pctChange(x.r30, x.r60); return '<tr><td>' + esc(x.name) + '</td><td>' + inr(x.rev) + '</td><td>' + x.share.toFixed(1) + '%</td>' + (m.hasPrev ? '<td>' + (c === null ? '—' : signPct(c)) + '</td>' : '') + '<td>' + esc(x.top) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function renderNumbers() {
    const m = cur().m, k = m.hasPrev ? m.k30 : m.all, p = m.hasPrev ? m.k60 : null;
    const lbl = m.hasPrev ? T('vs previous 30 days', 'पिछले 30 दिन से तुलना') : T('all data', 'पूरा डेटा');
    const rcpt = (label, val, ch) => '<div class="receipt"><div class="r-label">' + label + '</div><div class="r-val">' + val + '</div><div>' + ch + '</div></div>';
    const rows = Array.from(m.products.values()).sort((a, b) => b.rev - a.rev);
    const stockCell = (r) => (r.cover === null ? '—' : '<span class="meterwrap"><span class="meter ' + (r.cover <= cfg().reorder ? 'bad' : r.cover >= cfg().slow ? 'slow' : 'ok') + '"><i style="width:' + Math.max(4, Math.min(100, (r.cover / cfg().slow) * 100)).toFixed(0) + '%"></i></span><span class="' + (r.cover <= cfg().reorder ? 'low' : '') + '">' + fmt(r.cover, 0) + '</span></span>');
    $('#panel-numbers').innerHTML =
      '<p class="note-hand" style="margin-top:6px">' + (m.hasPrev ? T('last 30 days (' + esc(m.periodLabel) + ') vs the 30 days before', 'पिछले 30 दिन (' + esc(m.periodLabel) + ') और उससे पहले के 30 दिन की तुलना') : T('all data. Add 45+ days to compare periods', 'पूरा डेटा। तुलना के लिए 45+ दिन का डेटा डालें')) + '</p>' +
      '<div class="grid g4" style="margin-top:10px">' +
      rcpt(T('Revenue', 'बिक्री'), inr(k.rev), p ? delta(pctChange(k.rev, p.rev), lbl) : '<span class="small">' + lbl + '</span>') +
      rcpt(T('Profit', 'मुनाफ़ा'), k.hasCost ? inr(k.profit) : '—', p && k.hasCost ? delta(pctChange(k.profit, p.profit), lbl) : '<span class="small">' + (k.hasCost ? lbl : T('needs a unit_cost column', 'unit_cost कॉलम चाहिए')) + '</span>') +
      rcpt(T('Margin', 'मार्जिन'), k.margin !== null ? k.margin.toFixed(1) + '%' : '—', p && k.margin !== null && p.margin !== null ? '<span class="small">' + T('was ' + p.margin.toFixed(1) + '% before', 'पहले ' + p.margin.toFixed(1) + '% था') + '</span>' : '') +
      rcpt(T('Orders · avg order', 'ऑर्डर · औसत ऑर्डर'), fmt(k.orders, 0) + ' · ' + inr(k.aov), p ? delta(pctChange(k.orders, p.orders), lbl) : '') +
      '</div>' +
      '<div class="grid g2" style="margin-top:20px">' +
      '<div class="card"><h4>' + T('Weekly revenue and profit', 'हफ़्ते की बिक्री और मुनाफ़ा') + ' <span class="small">' + T('(complete weeks only)', '(सिर्फ़ पूरे हफ़्ते)') + '</span></h4><div class="chart-box"><canvas id="chWeekly" aria-label="' + T('Weekly revenue and profit line chart', 'हफ़्ते की बिक्री और मुनाफ़े का चार्ट') + '" role="img"></canvas></div></div>' +
      '<div class="card"><h4>' + T('Top products by revenue', 'सबसे ज़्यादा बिक्री वाले प्रोडक्ट') + '</h4><div class="chart-box"><canvas id="chTop" aria-label="' + T('Top products bar chart', 'टॉप प्रोडक्ट का चार्ट') + '" role="img"></canvas></div></div>' +
      '<div class="card"><h4>' + T('Average revenue by weekday', 'हर वार की औसत बिक्री') + '</h4><div class="chart-box"><canvas id="chDay" aria-label="' + T('Average revenue by weekday', 'हर वार की औसत बिक्री') + '" role="img"></canvas></div></div>' +
      '<div class="card"><h4>' + T('Revenue by category', 'कैटेगरी के हिसाब से बिक्री') + '</h4><div class="chart-box"><canvas id="chCat" aria-label="' + T('Revenue by category', 'कैटेगरी के हिसाब से बिक्री') + '" role="img"></canvas></div></div>' +
      '</div>' +
      locCard(m) +
      '<div class="section-title"><h3>' + T('Shelf check: all products', 'शेल्फ़ की जाँच: सारे प्रोडक्ट') + '</h3><span class="note-hand">' + T('days of stock = stock ÷ daily sales (last 30 days)', 'स्टॉक कितने दिन चलेगा = स्टॉक ÷ रोज़ की बिक्री (पिछले 30 दिन)') + '</span></div>' +
      '<div class="card tablewrap"><table><thead><tr><th>' + T('Product', 'प्रोडक्ट') + '</th><th>' + T('Units', 'पीस') + '</th><th>' + T('Revenue', 'बिक्री') + '</th><th>' + T('Last 30d units', 'पिछले 30 दिन के पीस') + '</th><th>' + T('Stock', 'स्टॉक') + '</th><th>' + T('Days of stock', 'कितने दिन चलेगा') + '</th></tr></thead><tbody>' +
      rows.map((r) => '<tr><td>' + esc(r.product) + '</td><td>' + fmt(r.units, 0) + '</td><td>' + inr(r.rev) + '</td><td>' + fmt(r.u30, 0) + '</td><td>' + (r.stock !== null ? fmt(r.stock, 0) : '—') + '</td><td>' + stockCell(r) + '</td></tr>').join('') +
      '</tbody></table></div>';

    if (AN.v === 'predictive') { $('#panel-numbers').innerHTML = anHead() + aiCard('predict') + predictiveHtml(m); return; }
    $('#panel-numbers').innerHTML = anHead() + periodHtml(m) + aiCard('numbers') + $('#panel-numbers').innerHTML;
    if (typeof Chart === 'undefined') return;
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    const dark = document.documentElement.getAttribute('data-theme') === 'dark', css = getComputedStyle(document.documentElement);
    Chart.defaults.color = css.getPropertyValue('--muted').trim() || '#4b5755';
    const green = dark ? '#5FCDB0' : '#0F5C4D', gold = dark ? '#F2B14F' : '#F2A93B', saffron = dark ? '#FF9D63' : '#E8782A', sand = dark ? '#4A5F57' : '#EBD9B4', grid = css.getPropertyValue('--line2').trim() || '#EFE4CB';
    const common = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } };
    const rupee = { ticks: { callback: (v) => '₹' + Number(v).toLocaleString('en-IN') }, grid: { color: grid } };
    periodChart(green, saffron, grid);
    charts.push(new Chart($('#chWeekly'), { type: 'line', data: { labels: m.weekly.map((w) => w.label), datasets: [{ label: T('Revenue', 'बिक्री'), data: m.weekly.map((w) => Math.round(w.rev)), borderColor: green, backgroundColor: green, tension: .3, pointRadius: 3, borderWidth: 3 }, { label: T('Profit', 'मुनाफ़ा'), data: m.weekly.map((w) => (w.profit === null ? null : Math.round(w.profit))), borderColor: gold, backgroundColor: gold, tension: .3, pointRadius: 3, borderWidth: 3 }] }, options: Object.assign({}, common, { plugins: { legend: { display: true, position: 'bottom' } }, scales: { y: rupee } }) }));
    const top = rows.slice(0, 8);
    charts.push(new Chart($('#chTop'), { type: 'bar', data: { labels: top.map((r) => r.product), datasets: [{ data: top.map((r) => Math.round(r.rev)), backgroundColor: top.map((_, i) => (i === 0 ? saffron : green)), borderRadius: 8 }] }, options: Object.assign({}, common, { indexAxis: 'y', scales: { x: { grid: { color: grid }, ticks: { maxTicksLimit: 4, callback: rupee.ticks.callback } } } }) }));
    const best = m.weekday.reduce((bi, w, i, a) => (w.avg > a[bi].avg ? i : bi), 0);
    charts.push(new Chart($('#chDay'), { type: 'bar', data: { labels: m.weekday.map((w) => wds(w)), datasets: [{ data: m.weekday.map((w) => Math.round(w.avg)), backgroundColor: m.weekday.map((_, i) => (i === best ? saffron : sand)), borderRadius: 8 }] }, options: Object.assign({}, common, { scales: { y: rupee } }) }));
    const cats = Array.from(m.categories.entries()).sort((a, b) => b[1] - a[1]);
    const pal = [green, saffron, gold, dark ? '#FF86A3' : '#D9486A', dark ? '#55C3A5' : '#17806A', dark ? '#C9A56B' : '#8A6A3B'];
    charts.push(new Chart($('#chCat'), { type: 'bar', data: { labels: cats.map((c) => c[0]), datasets: [{ data: cats.map((c) => Math.round(c[1])), backgroundColor: cats.map((_, i) => pal[i % pal.length]), borderRadius: 8 }] }, options: Object.assign({}, common, { scales: { y: rupee } }) }));
  }

  function renderHealth() {
    const c = cur().clean, st = c.stats;
    const sb = (label, v) => '<div class="sb"><div class="l"><span>' + label + '</span><span>' + v + '%</span></div><div class="bar"><i style="width:' + v + '%"></i></div></div>';
    const fixes = [
      [T('Dates in a different format, standardised', 'अलग फ़ॉर्मैट की तारीख़ें, एक जैसी कीं'), st.dateFixed],
      [T('Product names with different spelling or spacing, merged', 'अलग स्पेलिंग या स्पेस वाले प्रोडक्ट नाम, एक किए'), st.nameFixed],
      [T('Duplicate rows removed', 'दोहराई हुई लाइनें हटाईं'), st.duplicates],
    ];
    const leftOut = [
      [T('Quantity missing', 'मात्रा नहीं लिखी'), st.missingQty], [T('Price missing', 'दाम नहीं लिखा'), st.missingPrice],
      [T('Zero or negative quantity or price', 'मात्रा या दाम शून्य या माइनस'), st.nonPositive], [T('Date missing or not understood', 'तारीख़ नहीं है या समझ नहीं आई'), st.badDate], [T('Product name missing', 'प्रोडक्ट का नाम नहीं है'), st.missingProduct],
    ];
    const li = (a) => '<li><span>' + esc(a[0]) + '</span><strong>' + a[1] + '</strong></li>';
    const nm = c.excluded.length;
    $('#panel-health').innerHTML = aiCard('health') +
      '<div class="btnrow" style="margin:6px 0 12px"><button type="button" class="btn btn-primary btn-sm" data-act="exp">' + T('Download cleaned CSV', 'साफ़ की हुई CSV डाउनलोड करें') + '</button> <button type="button" class="btn btn-ghost btn-sm" data-act="expx">' + T('Download cleaned Excel', 'साफ़ की हुई Excel डाउनलोड करें') + '</button><button type="button" class="btn btn-ghost btn-sm" data-act="expleft">' + T('Download rows left out', 'छोड़ी गई लाइनें डाउनलोड करें') + '</button></div>' +
      '<div class="grid g2">' +
      '<div class="card"><h4>' + T('Data check result', 'डेटा जाँच का नतीजा') + '</h4><div class="stampbox"><div class="stamp"><div><b>' + c.healthAfter + '%</b><span>' + T('Data checked', 'डेटा जाँचा') + '</span></div></div>' +
      '<div class="scorebars">' + sb(T('As uploaded', 'जैसा डाला था'), c.healthBefore) + sb(T('After safe fixes', 'सुरक्षित सुधार के बाद'), c.healthAfter) + '</div></div>' +
      '<p class="small" style="margin-top:12px">' + T('As uploaded = rows that needed no fix ÷ all rows (' + st.cleanAsUploaded + ' ÷ ' + st.total + '). After = usable rows ÷ rows left once duplicates are removed (' + c.used.length + ' ÷ ' + (st.total - st.duplicates) + ').', 'जैसा डाला था = जिन लाइनों में सुधार नहीं चाहिए ÷ सारी लाइनें (' + st.cleanAsUploaded + ' ÷ ' + st.total + ')। बाद में = सही लाइनें ÷ दोहराई हटाने के बाद बची लाइनें (' + c.used.length + ' ÷ ' + (st.total - st.duplicates) + ')।') + '</p></div>' +
      '<div class="card"><h4>' + T('Fixed automatically (safe)', 'अपने-आप ठीक किया (सुरक्षित)') + '</h4><ul class="fixlist">' + fixes.map(li).join('') + '</ul>' +
      '<h4 style="margin-top:14px">' + T('Left out, never guessed', 'छोड़ दिया, अंदाज़ा नहीं लगाया') + '</h4><ul class="fixlist">' + leftOut.map(li).join('') + '</ul></div></div>' +
      (c.dedupeSkipped ? '<p class="small">' + T('No invoice_no column, so duplicate rows could not be checked safely.', 'invoice_no कॉलम नहीं है, इसलिए दोहराई लाइनें सुरक्षित तरीक़े से नहीं जाँची जा सकीं।') + '</p>' : '') +
      (st.dateFixed ? '<p class="small">' + T('Dates like 03-11-2026 are read as day-month-year (3 Nov 2026).', '03-11-2026 जैसी तारीख़ को दिन-महीना-साल माना गया है (3 नवंबर 2026)।') + '</p>' : '') +
      (st.missingStock ? '<p class="small">' + T(st.missingStock + ' used rows have no stock figure. They count as sales, and stock comes from the latest row that has one.', st.missingStock + ' लाइनों में स्टॉक नहीं लिखा। वे बिक्री में गिनी गई हैं, और स्टॉक सबसे नई उस लाइन से लिया गया है जिसमें स्टॉक लिखा है।') + '</p>' : '') +
      '<div class="section-title"><h3>' + T('Rows left out', 'छोड़ी गई लाइनें') + '</h3><span class="note-hand">' + T(nm + ' rows' + (nm > 60 ? ' (first 60 shown)' : ''), nm + ' लाइनें' + (nm > 60 ? ' (पहली 60 दिख रही हैं)' : '')) + '</span></div>' +
      '<div class="card tablewrap"><table><thead><tr><th>' + T('Row', 'लाइन') + '</th><th>' + T('Why', 'क्यों') + '</th><th>' + T('Date', 'तारीख़') + '</th><th>' + T('Product', 'प्रोडक्ट') + '</th><th>' + T('Qty', 'मात्रा') + '</th><th>' + T('Price', 'दाम') + '</th></tr></thead><tbody>' +
      c.excluded.slice(0, 60).map((x) => '<tr><td>' + x.row + '</td><td style="text-align:left;white-space:normal">' + esc(T(x.reason[0], x.reason[1])) + '</td><td>' + esc(x.raw.date == null ? '' : x.raw.date) + '</td><td>' + esc(x.raw.product == null ? '' : x.raw.product) + '</td><td>' + esc(x.raw.quantity == null ? '' : x.raw.quantity) + '</td><td>' + esc(x.raw.unit_price == null ? '' : x.raw.unit_price) + '</td></tr>').join('') +
      '</tbody></table></div>';
  }

  function closeMore() { const mm = $('#moreMenu'); if (mm && !mm.hidden) { mm.hidden = true; $('#moreBtn').setAttribute('aria-expanded', 'false'); } }
  function showTab(name) {
    $$('.tab').forEach((t) => t.classList.toggle('is-on', t.dataset.tab === name));
    const inMore = !!$('#moreMenu [data-tab="' + name + '"]');
    $('#moreBtn').classList.toggle('is-on', inMore); closeMore();
    ['week', 'festival', 'marketing', 'calendar', 'numbers', 'health', 'orders', 'khata', 'messages', 'feedback', 'market', 'profile', 'about'].forEach((n) => { $('#panel-' + n).hidden = n !== name; });
  }

  /* ---------------- chat (grounded in the data) ---------------- */
  const suggest = () => (lang === 'hi'
    ? ['कौन सा प्रोडक्ट सबसे ज़्यादा बिका?', 'इस हफ़्ते मुझे किस पर ध्यान देना चाहिए?', 'मेरा मुनाफ़ा कितना है?', 'कौन सा सामान कम बचा है?']
    : ['Which product sold the most?', 'What should I focus on this week?', 'What is my profit?', 'Which items are running low?']);
  const botMsg = (html, src) => addMsg('bot', html + (src ? '<span class="src">' + T('Based on: ', 'आधार: ') + esc(src) + '</span>' : '') + '<button type="button" class="spk" aria-label="' + T('Read aloud', 'पढ़कर सुनाएँ') + '">🔊</button>', true);
  function addMsg(who, content, html) {
    const el = document.createElement('div');
    el.className = 'msg ' + who;
    if (html) el.innerHTML = content; else el.textContent = content;
    $('#chatLog').appendChild(el); $('#chatLog').scrollTop = 1e9; return el;
  }
  function resetChat() {
    $('#chatLog').innerHTML = '';
    botMsg(T('Hi! I answer questions about <b>your uploaded data</b> only: sales, profit, stock and what to do next.', 'नमस्ते! मैं सिर्फ़ <b>आपके डाले हुए डेटा</b> के बारे में जवाब देता हूँ: बिक्री, मुनाफ़ा, स्टॉक और आगे क्या करना है।'));
    $('#chatSuggest').innerHTML = suggest().map((s) => '<button type="button">' + esc(s) + '</button>').join('');
    $$('#chatSuggest button').forEach((b) => b.addEventListener('click', () => ask(b.textContent)));
  }

  function summary() {
    const d = cur(), m = d.m;
    const prods = Array.from(m.products.values());
    return {
      business: cfg().en, data_quality: (function () { const c = d.clean, st = c.stats; return { rows_in_file: st.total, rows_used: c.used.length, dates_or_names_fixed: st.dateFixed + st.nameFixed, duplicates_removed: st.duplicates, rows_left_out: c.excluded.length - st.duplicates }; })(), feedback: feedbackSummary(), data: d.name, range: m.rangeLabel, last30: m.periodLabel,
      revenue_last30: Math.round(m.k30.rev), revenue_prev30: m.hasPrev ? Math.round(m.k60.rev) : null,
      profit_last30: m.k30.hasCost ? Math.round(m.k30.profit) : null, margin_pct_last30: m.k30.margin !== null ? +m.k30.margin.toFixed(1) : null,
      revenue_all: Math.round(m.all.rev),
      products: prods.sort((a, b) => b.rev - a.rev).slice(0, 15).map((p) => ({ name: p.product, revenue: Math.round(p.rev), units: p.units, units_last30: p.u30, stock: p.stock, days_of_stock: p.cover !== null ? +p.cover.toFixed(1) : null })),
      locations: m.locations ? m.locations.slice(0, 6).map((x) => ({ name: x.name, revenue: Math.round(x.rev), share_pct: +x.share.toFixed(1) })) : undefined,
      period_view: (function () { const pd = periodData(m), f = (x) => (x ? { sales: Math.round(x.rev), profit: x.hasCost ? Math.round(x.profit) : null, orders: x.orders, units: x.units } : null); return { period: PER[pd.key][0], from: dayIso(pd.from), to: dayIso(pd.to), this_period: f(pd.k), period_before: f(pd.p), top_products: pd.k.top.slice(0, 5).map((x) => ({ name: x[0], sales: Math.round(x[1]) })) }; })(),
      next_month_outlook: mkOutlook(m).slice(0, 10).map((o) => ({ name: o.p.product, units_this_month: o.p.u30, units_month_before: o.p.u60, estimated_units_next_month: Math.round(o.next), trend: o.dir })),
      suggested_actions: buildActions(m).map((a) => a.title + ' — ' + a.why),
      next7_estimate: (function () { const f = forecast(m); return f ? { likely_revenue: Math.round(f.mean), low: Math.round(f.lo), high: Math.round(f.hi), note: 'estimate from the average of the last 4 weeks' } : null; })(),
    };
  }

  function localAnswer(q) {
    const m = cur().m;
    const s = q.toLowerCase().normalize('NFD').replace(/़/g, ''); // Hindi: drop the nukta dot so typing variants match
    const prods = Array.from(m.products.values());
    if ((/\b(hi|hello|hey)\b/.test(s) || /नमस्ते|नमस्कार|हेलो|हैलो/.test(s)) && s.length < 20) return { html: T('Hello! Ask me about your sales, profit, stock or what to do next.', 'नमस्ते! बिक्री, मुनाफ़ा, स्टॉक या आगे क्या करना है, मुझसे पूछें।') };
    if (/(top|best|most).*(sold|sell|product|item)|best.?sell|sold the most|sells the most/.test(s) || /(सबसे ज्यादा|सबसे अच्छा).*(बिका|बिक|प्रोडक्ट|सामान)|बेस्ट.?सेल/.test(s)) {
      const byU = prods.slice().sort((a, b) => b.units - a.units)[0], byU30 = prods.slice().sort((a, b) => b.u30 - a.u30)[0], byR = prods.slice().sort((a, b) => b.rev - a.rev)[0];
      return { html: T('<b>' + esc(byU.product) + '</b> sold the most units overall (' + fmt(byU.units, 0) + '). In the last 30 days the leader is <b>' + esc(byU30.product) + '</b> (' + fmt(byU30.u30, 0) + ' units). By revenue, <b>' + esc(byR.product) + '</b> earns the most (' + inr(byR.rev) + ').', 'कुल मिलाकर सबसे ज़्यादा पीस <b>' + esc(byU.product) + '</b> के बिके (' + fmt(byU.units, 0) + ')। पिछले 30 दिन में आगे है <b>' + esc(byU30.product) + '</b> (' + fmt(byU30.u30, 0) + ' पीस)। कमाई में सबसे आगे <b>' + esc(byR.product) + '</b> है (' + inr(byR.rev) + ')।'), src: T('units and revenue per product, ' + m.rangeLabel, 'हर प्रोडक्ट के पीस और बिक्री, ' + m.rangeLabel) };
    }
    if (/next (week|7 days)|coming week|forecast|predict|expect|estimate/.test(s) || /अगले (हफ|सप्ताह|7)|अनुमान|अंदाज/.test(s)) {
      const f = forecast(m);
      if (!f) return { html: T('I need at least 4 weeks of sales in your file to estimate the next 7 days.', 'अगले 7 दिन का अंदाज़ा लगाने के लिए फ़ाइल में कम से कम 4 हफ़्ते की बिक्री चाहिए।') };
      return { html: T('Estimate for the next 7 days: about <b>' + inr(f.mean) + '</b>, likely between ' + inr(f.lo) + ' and ' + inr(f.hi) + '. This is an estimate, not a promise.', 'अगले 7 दिन का अंदाज़ा: करीब <b>' + inr(f.mean) + '</b>, यानी ' + inr(f.lo) + ' से ' + inr(f.hi) + ' के बीच। यह अंदाज़ा है, पक्का वादा नहीं।'), src: T('average of your last 4 weeks', 'आपके पिछले 4 हफ़्तों का औसत') };
    }
    if (/\bwhere\b|branch|location|outlet|which store|कहाँ|कहां|शाखा/.test(s) || /कौन सी जगह/.test(s)) {
      if (!m.locations) return { html: T('Your file has no location column, so I cannot say <b>where</b> sales happen. Add a column named <code>location</code> or <code>branch</code> (at least 2 different places) and upload again.', 'आपकी फ़ाइल में जगह का कॉलम नहीं है, इसलिए मैं नहीं बता सकता कि बिक्री <b>कहाँ</b> हो रही है। <code>location</code> या <code>branch</code> नाम का कॉलम जोड़ें (कम से कम 2 अलग जगह) और फिर अपलोड करें।') };
      const L = m.locations, top = L[0], low = L[L.length - 1];
      return { html: T('Sales by location: ', 'जगह के हिसाब से बिक्री: ') + '<ul>' + L.slice(0, 6).map((x) => '<li><b>' + esc(x.name) + '</b>: ' + inr(x.rev) + ' (' + x.share.toFixed(1) + '%), ' + T('top product ', 'सबसे ऊपर ') + esc(x.top) + '</li>').join('') + '</ul>' + T('<b>' + esc(top.name) + '</b> brings the most revenue; <b>' + esc(low.name) + '</b> the least.', '<b>' + esc(top.name) + '</b> से सबसे ज़्यादा बिक्री है; <b>' + esc(low.name) + '</b> से सबसे कम।') };
    }
    if (/profit|margin/.test(s) || /मुनाफा|फायदा|मार्जिन|प्रॉफिट/.test(s)) {
      const k = m.hasPrev ? m.k30 : m.all;
      if (!k.hasCost) return { html: T('Your file has no <code>unit_cost</code> column, so I cannot work out profit. Add it and upload again.', 'आपकी फ़ाइल में <code>unit_cost</code> कॉलम नहीं है, इसलिए मुनाफ़ा नहीं निकाल सकता। इसे जोड़कर दोबारा डालें।') };
      return { html: T('Profit ' + (m.hasPrev ? 'in the last 30 days' : 'overall') + ' is <b>' + inr(k.profit) + '</b>, a margin of <b>' + k.margin.toFixed(1) + '%</b>.' + (m.hasPrev && m.k60.hasCost ? ' The 30 days before: ' + inr(m.k60.profit) + ' (' + m.k60.margin.toFixed(1) + '%).' : ''), (m.hasPrev ? 'पिछले 30 दिन' : 'कुल') + ' का मुनाफ़ा <b>' + inr(k.profit) + '</b> है, यानी मार्जिन <b>' + k.margin.toFixed(1) + '%</b>।' + (m.hasPrev && m.k60.hasCost ? ' उससे पहले के 30 दिन: ' + inr(m.k60.profit) + ' (' + m.k60.margin.toFixed(1) + '%)।' : '')), src: T('quantity × (price − cost) for rows with a cost', 'मात्रा × (दाम − लागत), जिन लाइनों में लागत है') };
    }
    const slowQ = /slow|dead stock|not selling|overstock|excess/.test(s) || /धीमा|नहीं बिक|ज्यादा स्टॉक|डेड/.test(s);
    if ((/low|running out|reorder|restock|out of stock|stock.*(left|low)/.test(s) || /कम बचा|कम स्टॉक|खत्म|म[ंँ]गा|रीऑर्डर|स्टॉक.*(कम|बचा)/.test(s)) && !slowQ) {
      const low = prods.filter((p) => p.stock !== null && p.avg30 > 0 && p.stock / p.avg30 <= cfg().reorder).sort((a, b) => a.stock / a.avg30 - b.stock / b.avg30);
      if (!low.length) return { html: T('Nothing is below ' + cfg().reorder + ' days of stock at your recent sales pace.', 'हाल की बिक्री के हिसाब से कुछ भी ' + cfg().reorder + ' दिन से कम का नहीं बचा।'), src: T('stock ÷ average daily sales (last 30 days)', 'स्टॉक ÷ रोज़ की औसत बिक्री (पिछले 30 दिन)') };
      return { html: T('Running low:', 'कम बचा है:') + '<ul>' + low.map((p) => '<li><b>' + esc(p.product) + '</b>: ' + T(fmt(p.stock, 0) + ' left, about ' + fmt(p.stock / p.avg30) + ' days', fmt(p.stock, 0) + ' बचे, करीब ' + fmt(p.stock / p.avg30) + ' दिन') + '</li>').join('') + '</ul>', src: T('stock ÷ average daily sales (last 30 days)', 'स्टॉक ÷ रोज़ की औसत बिक्री (पिछले 30 दिन)') };
    }
    if (slowQ) {
      const slow = prods.filter((p) => p.stock !== null && p.stock >= 20 && (p.avg30 === 0 || p.stock / p.avg30 >= cfg().slow));
      if (!slow.length) return { html: T('No slow-moving stock found (' + cfg().slow + '+ days of stock).', 'धीमा बिकने वाला माल नहीं मिला (' + cfg().slow + '+ दिन का स्टॉक)।'), src: T('stock ÷ average daily sales', 'स्टॉक ÷ रोज़ की औसत बिक्री') };
      return { html: T('Slow-moving stock:', 'धीमा बिकने वाला माल:') + '<ul>' + slow.map((p) => '<li><b>' + esc(p.product) + '</b>: ' + T(fmt(p.stock, 0) + ' units' + (p.avg30 > 0 ? ' (' + fmt(p.stock / p.avg30, 0) + ' days)' : ' (no sales in 30 days)'), fmt(p.stock, 0) + ' पीस' + (p.avg30 > 0 ? ' (' + fmt(p.stock / p.avg30, 0) + ' दिन)' : ' (30 दिन में कोई बिक्री नहीं)')) + '</li>').join('') + '</ul>', src: T('stock ÷ average daily sales', 'स्टॉक ÷ रोज़ की औसत बिक्री') };
    }
    if (/focus|improve|should i|what to do|recommend|priority|action|this week/.test(s) || /ध्यान|क्या करू|सुझाव|इस हफ्ते|प्राथमिकता/.test(s)) {
      const a = buildActions(m).slice(0, 3);
      return { html: a.length ? T('Top things to look at:', 'सबसे पहले ये देखें:') + '<ul>' + a.map((x) => '<li><b>' + esc(x.title) + '</b><br>' + esc(x.why) + '</li>').join('') + '</ul>' + T('See the Action board for the full list and workings.', 'पूरी लिस्ट और हिसाब "काम की लिस्ट" में देखें।') : T('Nothing urgent stands out in this data.', 'इस डेटा में कुछ ज़रूरी नहीं दिख रहा।'), src: T('rules on stock cover, sales change and margin', 'स्टॉक, बिक्री में बदलाव और मार्जिन के नियम') };
    }
    if ((/why|fall|drop|decline|down/.test(s) && /sales|revenue|sold|fell|drop|decline/.test(s)) || (/क्यों|घटी|कम हुई|गिर/.test(s) && /बिक्री/.test(s))) {
      if (!m.hasPrev) return { html: T('I need at least 45 days of data to compare periods.', 'तुलना के लिए कम से कम 45 दिन का डेटा चाहिए।') };
      const ch = pctChange(m.k30.rev, m.k60.rev);
      const drops = prods.filter((p) => p.r60 > 0).map((p) => ({ p, d: p.r30 - p.r60 })).sort((a, b) => a.d - b.d).slice(0, 3);
      return { html: T('Revenue changed <b>' + signPct(ch) + '</b> (' + inr(m.k30.rev) + ' vs ' + inr(m.k60.rev) + '). The biggest movers down: ', 'बिक्री <b>' + signPct(ch) + '</b> बदली (' + inr(m.k30.rev) + ', पहले ' + inr(m.k60.rev) + ')। सबसे ज़्यादा घटे: ') + '<ul>' + drops.map((x) => '<li><b>' + esc(x.p.product) + '</b>: ' + inr(x.d) + '</li>').join('') + '</ul>' + T('The data shows <i>what</i> changed, not <i>why</i>. Check for stock-outs, price changes or a festival that just ended.', 'डेटा बताता है <i>क्या</i> बदला, <i>क्यों</i> नहीं। देखें कि स्टॉक ख़त्म तो नहीं हुआ, दाम तो नहीं बदले, या कोई त्योहार अभी निकला है क्या।'), src: T('last 30 days vs the 30 days before', 'पिछले 30 दिन और उससे पहले के 30 दिन') };
    }
    if (/revenue|sales|turnover|income/.test(s) || /बिक्री|कमाई|आमदनी|टर्नओवर/.test(s)) {
      return { html: T('Revenue in the last 30 days: <b>' + inr(m.k30.rev) + '</b>' + (m.hasPrev ? ' (' + signPct(pctChange(m.k30.rev, m.k60.rev)) + ' vs the 30 days before).' : '.') + ' Overall: ' + inr(m.all.rev) + '.', 'पिछले 30 दिन की बिक्री: <b>' + inr(m.k30.rev) + '</b>' + (m.hasPrev ? ' (उससे पहले के 30 दिन से ' + signPct(pctChange(m.k30.rev, m.k60.rev)) + ')।' : '।') + ' कुल: ' + inr(m.all.rev) + '।'), src: m.periodLabel };
    }
    if (/busiest|weekday|which day|best day/.test(s) || /व्यस्त|कौन सा दिन|कौन-सा दिन|सबसे अच्छा दिन/.test(s)) {
      const b = m.weekday.slice().sort((a, c) => c.avg - a.avg)[0];
      return { html: T('<b>' + b.name + '</b> is the busiest day, averaging ' + inr(b.avg) + '.', '<b>' + wdn(b) + '</b> सबसे व्यस्त दिन है, औसत ' + inr(b.avg) + '।'), src: T('average revenue per weekday', 'हर वार की औसत बिक्री') };
    }
    if (/feedback|review|complain|customer say|ग्राहक|शिकायत|राय/.test(s)) {
      const f = FB.data;
      if (!f) return { html: T('No feedback loaded yet. Open the Feedback tab and upload a CSV.', 'अभी कोई फ़ीडबैक नहीं डाला। "राय" टैब खोलकर CSV डालें।') };
      const top = f.themes.slice(0, 3);
      return { html: T('Of ' + f.n + ' feedback entries, ' + Math.round(f.neg / f.n * 100) + '% were negative and ' + Math.round(f.pos / f.n * 100) + '% positive.', f.n + ' राय में से ' + Math.round(f.neg / f.n * 100) + '% बुरी और ' + Math.round(f.pos / f.n * 100) + '% अच्छी थीं।') + (top.length ? '<ul>' + top.map((x) => '<li><b>' + esc(T(x.t.en, x.t.hi)) + '</b>: ' + T(x.n + ' mentions, ' + x.neg + ' negative', x.n + ' बार, ' + x.neg + ' बुरी') + '</li>').join('') + '</ul>' : ''), src: T('word counts in your feedback file', 'आपकी फ़ीडबैक फ़ाइल की शब्द गिनती') };
    }
    if (/festival|diwali|christmas|season|holi/.test(s) || /त्योहार|त्यौहार|दिवाली|क्रिसमस|होली/.test(s)) {
      const f = upcomingFestivals(1)[0];
      return { html: f ? T('Next in the calendar: <b>' + esc(fname(f)) + '</b> in ' + f.left + ' days (date approximate).<br><b>Ideas:</b>', 'कैलेंडर में अगला: <b>' + esc(fname(f)) + '</b>, ' + f.left + ' दिन में (तारीख़ करीब-करीब)।<br><b>आइडिया:</b>') + '<ul>' + fideas(f).slice(0, 3).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul><b>' + T('From your shelf:', 'आपकी शेल्फ़ से:') + '</b><ul>' + festivalAdvice(f, m).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : T('No upcoming festivals in the built-in calendar.', 'कैलेंडर में कोई आने वाला त्योहार नहीं है।'), src: T('your stock and recent sales, plus general retail ideas', 'आपका स्टॉक और हाल की बिक्री, साथ में आम दुकान के आइडिया') };
    }
    return null;
  }

  async function ask(q, forceAI) {
    q = q.trim(); if (!q) return;
    addMsg('me', q);
    const local = forceAI ? null : localAnswer(q);
    if (local) return botMsg(local.html, local.src);
    const thinking = addMsg('bot', T('Thinking…', 'सोच रहा हूँ…'));
    try {
      const hdr = { 'Content-Type': 'application/json' }, tk = window.SSAuth && window.SSAuth.token();
      if (tk) hdr.Authorization = 'Bearer ' + tk;
      const res = await fetch('/.netlify/functions/chat', { method: 'POST', headers: hdr, body: JSON.stringify({ question: q, lang, summary: summary() }) });
      if (res.status === 401) { thinking.textContent = T('Please sign in to use the AI helper.', 'AI हेल्पर इस्तेमाल करने के लिए साइन इन करें।'); return; }
      if (res.status === 429) { thinking.textContent = T('The AI helper has reached its daily limit for this prototype. The built-in questions still work.', 'इस प्रोटोटाइप के लिए AI हेल्पर की रोज़ की सीमा पूरी हो गई। तैयार सवाल अब भी चलते हैं।'); return; }
      if (!res.ok) throw new Error('unavailable');
      const j = await res.json();
      thinking.innerHTML = esc(j.answer || T('I could not find that in your data.', 'यह मुझे आपके डेटा में नहीं मिला।')).replace(/\n/g, '<br>') + '<span class="src">' + (j.held ? T('Not answered: figures did not match your data', 'जवाब नहीं दिया: आँकड़े आपके डेटा से नहीं मिले') : T('AI explanation of your verified figures', 'आपके जाँचे हुए आँकड़ों की AI से समझाइश') + (j.checked ? ' · ' + T('every figure matched to your data ✓', 'हर आँकड़ा आपके डेटा से मिलाया ✓') : '') + (j.via ? ' · ' + esc(String(j.via).slice(0, 20)) : '')) + '</span><button type="button" class="spk" aria-label="' + T('Read aloud', 'पढ़कर सुनाएँ') + '">🔊</button>';
      $('#chatLog').scrollTop = 1e9;
    } catch (e) {
      thinking.innerHTML = T('I can only answer questions about your uploaded business data, such as sales, profit, stock, best sellers or what to do next. Try one of the suggestions below.', 'मैं सिर्फ़ आपके डाले हुए कारोबार के डेटा के बारे में जवाब दे सकता हूँ, जैसे बिक्री, मुनाफ़ा, स्टॉक, सबसे ज़्यादा बिकने वाली चीज़ें या आगे क्या करना है। नीचे के सुझावों में से कोई आज़माएँ।');
      $('#chatLog').scrollTop = 1e9;
    }
  }

  /* ---------------- small helpers for the extra tabs ---------------- */
  const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const fmtDate = (iso) => { const p = String(iso || '').split('-'); return p.length === 3 ? +p[2] + ' ' + mon(+p[1] - 1) + ' ' + p[0] : ''; };
  const daysBetween = (a, b) => { const x = String(a).split('-').map(Number), y = String(b).split('-').map(Number); return Math.round((dayNum(y[0], y[1], y[2]) - dayNum(x[0], x[1], x[2]))); };
  const shopName = () => String(store.get('storescope.shop') || '').slice(0, 60);
  const csvCell = (v) => { let s = v === null || v === undefined ? '' : String(v); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function download(name, text, mime) {
    const url = URL.createObjectURL(new Blob(['﻿' + text], { type: mime || 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function copyText(text, btn) {
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch (e2) { /* ignore */ } t.remove();
    }
    if (btn) { const o = btn.textContent; btn.textContent = T('Copied ✓', 'कॉपी हो गया ✓'); setTimeout(() => { btn.textContent = o; }, 1500); }
  }
  const phone10 = (v) => { const d = String(v || '').replace(/\D/g, ''); const n = d.length === 12 && d.startsWith('91') ? d.slice(2) : d; return /^[6-9]\d{9}$/.test(n) ? n : ''; };
  const waLink = (text, phone) => 'https://wa.me/' + (phone ? '91' + phone : '') + '?text=' + encodeURIComponent(text);
  const goodUpi = (v) => /^[a-zA-Z0-9.\-_]{2,60}@[a-zA-Z]{2,30}$/.test(v);
  const waBtn = (text, phone) => '<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href="' + esc(waLink(text, phone)) + '">' + T('Open in WhatsApp', 'WhatsApp में खोलें') + '</a>';

  /* ---------------- supplier order list ---------------- */
  function orderRows(m) {
    return Array.from(m.products.values()).filter((p) => p.stock !== null && p.avg30 > 0 && p.stock / p.avg30 <= cfg().reorder)
      .map((p) => ({ product: p.product, stock: p.stock, cover: p.stock / p.avg30, need: Math.max(1, Math.ceil(p.avg30 * cfg().cover - p.stock)) }))
      .sort((a, b) => a.cover - b.cover);
  }
  function orderText() {
    const lines = $$('#orderTable tbody tr').filter((tr) => tr.querySelector('.ochk').checked).map((tr, i) => {
      const q = Math.max(0, Math.min(100000, Math.round(+tr.querySelector('.oqty').value || 0)));
      return q > 0 ? (i + 1) + '. ' + tr.dataset.p + ' - ' + q + T(' pcs', ' पीस') : '';
    }).filter(Boolean).map((x, i) => (i + 1) + x.slice(x.indexOf('.')));
    const shop = ($('#shopName') && $('#shopName').value.trim()) || '';
    const sup = ($('#supName') && $('#supName').value.trim()) || '';
    return (sup ? T('Hello ' + sup + ',\n', 'नमस्ते ' + sup + ',\n') : '') + T('Order list' + (shop ? ' from ' + shop : '') + ' (' + fmtDate(todayIso()) + '):\n', 'ऑर्डर लिस्ट' + (shop ? ' - ' + shop : '') + ' (' + fmtDate(todayIso()) + '):\n') + (lines.length ? lines.join('\n') : T('(nothing selected)', '(कुछ चुना नहीं)')) + T('\nPlease confirm the price and delivery date. Thank you!', '\nकृपया दाम और डिलीवरी की तारीख़ बताएँ। धन्यवाद!');
  }
  function renderOrders() {
    const m = cur().m, rows = orderRows(m);
    $('#panel-orders').innerHTML =
      '<div class="section-title"><h3>' + T('Supplier order list', 'सप्लायर को ऑर्डर लिस्ट') + '</h3><span class="note-hand">' + T('from your low-stock items', 'कम स्टॉक वाली चीज़ों से') + '</span></div>' +
      (rows.length ?
        '<div class="card"><div class="frow"><label class="field">' + T('Your shop name', 'आपकी दुकान का नाम') + '<input id="shopName" maxlength="60" value="' + esc(shopName()) + '"></label><label class="field">' + T('Supplier name (optional)', 'सप्लायर का नाम (ज़रूरी नहीं)') + '<input id="supName" maxlength="60"></label></div>' +
        '<p class="hint">' + T('Quantity is a suggestion to cover about ' + cfg().cover + ' days of recent sales. Change it as you like. Check supplier minimums and lead time.', 'मात्रा का सुझाव हाल की बिक्री के करीब ' + cfg().cover + ' दिन के हिसाब से है। अपने हिसाब से बदलें। सप्लायर की न्यूनतम मात्रा और माल आने का समय देखें।') + '</p>' +
        '<div class="tablewrap"><table id="orderTable"><thead><tr><th></th><th>' + T('Product', 'प्रोडक्ट') + '</th><th>' + T('Stock', 'स्टॉक') + '</th><th>' + T('Days left', 'कितने दिन') + '</th><th>' + T('Order qty', 'कितना मँगाएँ') + '</th></tr></thead><tbody>' +
        rows.map((r) => '<tr data-p="' + esc(r.product) + '"><td style="text-align:left"><input type="checkbox" class="ochk" checked aria-label="' + T('Include', 'शामिल करें') + '"></td><td>' + esc(r.product) + '</td><td>' + fmt(r.stock, 0) + '</td><td class="' + (r.cover <= 3 ? 'low' : '') + '">' + fmt(r.cover) + '</td><td><input type="number" class="oqty" min="0" max="100000" step="1" value="' + r.need + '" style="width:90px"></td></tr>').join('') +
        '</tbody></table></div>' +
        '<h4 style="margin-top:14px">' + T('Message to send', 'भेजने वाला संदेश') + '</h4><textarea id="orderText" readonly></textarea>' +
        '<div class="btnrow"><button type="button" class="btn btn-primary btn-sm" id="orderCopy">' + T('Copy list', 'लिस्ट कॉपी करें') + '</button><a id="orderWa" class="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href="#">' + T('Open in WhatsApp', 'WhatsApp में खोलें') + '</a><button type="button" class="btn btn-ghost btn-sm" id="orderCsv">' + T('Download CSV', 'CSV डाउनलोड') + '</button></div></div>'
        : '<div class="card"><p>' + T('Nothing needs reordering right now. Items below ' + cfg().reorder + ' days of stock appear here.', 'अभी कुछ भी मँगाने की ज़रूरत नहीं है। ' + cfg().reorder + ' दिन से कम स्टॉक वाली चीज़ें यहाँ दिखेंगी।') + '</p></div>');
    if (!rows.length) return;
    const refresh = () => { const t = orderText(); $('#orderText').value = t; $('#orderWa').href = waLink(t); };
    $('#panel-orders').oninput = (e) => { if (e.target.id === 'shopName') store.set('storescope.shop', e.target.value.slice(0, 60)); refresh(); };
    $('#panel-orders').onchange = refresh;
    $('#orderCopy').onclick = (e) => copyText($('#orderText').value, e.target);
    $('#orderCsv').onclick = () => {
      const lines = ['product,quantity'];
      $$('#orderTable tbody tr').forEach((tr) => { if (tr.querySelector('.ochk').checked) lines.push(csvCell(tr.dataset.p) + ',' + Math.max(0, Math.round(+tr.querySelector('.oqty').value || 0))); });
      download('order-list-' + todayIso() + '.csv', lines.join('\n'));
    };
    refresh();
  }

  /* ---------------- khata (credit tracker) + UPI ---------------- */
  const KH = 'storescope.khata.v1';
  /* Optional passphrase lock: khata is encrypted on this device (AES-GCM, key from PBKDF2). The passphrase is never stored or sent. */
  const KHE = 'storescope.khata.enc.v1', KC_ITER = 250000;
  const kcr = { on: false, key: null, mem: [], q: Promise.resolve(), msg: '', busy: false };
  const kcOk = !!(window.crypto && window.crypto.subtle);
  const kcRec = () => { const r = store.get(KHE); return r && r.ct && r.salt && r.iv ? r : null; };
  kcr.on = !!kcRec();
  const toB64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function kcDerive(pass, salt, iter) {
    const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function kcWrite() {
    if (!kcr.key) return;
    const rec = kcRec() || {}, iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kcr.key, new TextEncoder().encode(JSON.stringify(kcr.mem)));
    store.set(KHE, { v: 1, iter: rec.iter || KC_ITER, salt: rec.salt, iv: toB64(iv), ct: toB64(ct) });
  }
  const khList = () => { if (kcr.on) return kcr.key ? kcr.mem : []; const v = store.get(KH); return Array.isArray(v) ? v : []; };
  const khSave = (v) => { if (kcr.on) { if (!kcr.key) return; kcr.mem = v; kcr.q = kcr.q.then(kcWrite).catch(() => {}); } else store.set(KH, v); };
  async function kcEnable(pass) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), key = await kcDerive(pass, salt, KC_ITER), plain = khList().slice();
    store.set(KHE, { v: 1, iter: KC_ITER, salt: toB64(salt), iv: '', ct: '' });
    kcr.key = key; kcr.mem = plain; kcr.on = true;
    const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(plain)));
    store.set(KHE, { v: 1, iter: KC_ITER, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) });
    try { localStorage.removeItem(KH); } catch (e) { /* ignore */ } delete mem[KH];
  }
  async function kcUnlock(pass) {
    const r = kcRec(); if (!r) throw new Error('none');
    const key = await kcDerive(pass, fromB64(r.salt), r.iter || KC_ITER);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(r.iv) }, key, fromB64(r.ct));
    const v = JSON.parse(new TextDecoder().decode(pt)); kcr.key = key; kcr.mem = Array.isArray(v) ? v : [];
  }
  function kcReset() { try { localStorage.removeItem(KHE); } catch (e) { /* ignore */ } delete mem[KHE]; kcr.on = false; kcr.key = null; kcr.mem = []; kcr.msg = ''; }
  function kcCard() {
    if (!kcOk) return '';
    if (!kcr.on) return '<div class="card" style="margin-top:14px"><h4>🔒 ' + T('Lock khata with a passphrase', 'खाते को पासफ़्रेज़ से लॉक करें') + '</h4>' + (kcr.msg ? '<div class="error" role="alert">' + esc(kcr.msg) + '</div>' : '') + '<p class="hint">' + T('Optional. Your khata is encrypted on this device, so someone using this browser cannot read it. We cannot recover a forgotten passphrase.', 'ज़रूरी नहीं। आपका खाता इस डिवाइस पर एन्क्रिप्ट हो जाता है, इसलिए इस ब्राउज़र का कोई और इस्तेमाल करने वाला इसे नहीं पढ़ पाएगा। भूला हुआ पासफ़्रेज़ वापस नहीं मिल सकता।') + '</p><form id="kcOn" autocomplete="off"><div class="frow"><label class="field">' + T('Passphrase (8+ characters)', 'पासफ़्रेज़ (8+ अक्षर)') + '<input name="p" type="password" minlength="8" maxlength="100" required autocomplete="new-password"></label><button class="btn btn-ghost btn-sm" type="submit">' + T('Turn on lock', 'लॉक चालू करें') + '</button></div></form></div>';
    return '<div class="card" style="margin-top:14px"><h4>🔒 ' + T('Khata is encrypted on this device', 'खाता इस डिवाइस पर एन्क्रिप्टेड है') + '</h4><div class="rowbtns"><button class="btn btn-ghost btn-sm" type="button" data-kc="lock">' + T('Lock now', 'अभी लॉक करें') + '</button><button class="btn btn-ghost btn-sm" type="button" data-kc="off">' + T('Turn off lock', 'लॉक बंद करें') + '</button></div></div>';
  }
  function kcLocked() {
    return '<div class="section-title"><h3>🔒 ' + T('Khata is locked', 'खाता लॉक है') + '</h3></div><div class="card">' + (kcr.msg ? '<div class="error" role="alert">' + esc(kcr.msg) + '</div>' : '') + '<form id="kcUnlock" autocomplete="off"><div class="frow"><label class="field">' + T('Passphrase', 'पासफ़्रेज़') + '<input name="p" type="password" maxlength="100" required autocomplete="current-password"></label><button class="btn btn-primary btn-sm" type="submit">' + T('Unlock', 'खोलें') + '</button></div></form><p class="hint">' + T('Forgot it? It cannot be recovered. You can erase the locked khata and start again.', 'भूल गए? यह वापस नहीं मिल सकता। आप लॉक किया खाता मिटाकर नए सिरे से शुरू कर सकते हैं।') + '</p><button class="btn btn-ghost btn-sm" type="button" data-kc="erase">' + T('Erase locked khata', 'लॉक खाता मिटाएँ') + '</button></div>';
  }
  const pending = (e) => Math.max(0, Math.round((e.amount - (e.paid || 0)) * 100) / 100);
  let khQr = null, khErr = '';
  const upiId = () => String(store.get('storescope.upi') || '');
  const upiLink = (amount, note) => 'upi://pay?pa=' + encodeURIComponent(upiId()) + '&pn=' + encodeURIComponent(shopName() || 'Shop') + '&am=' + encodeURIComponent(amount.toFixed(2)) + '&cu=INR&tn=' + encodeURIComponent(note || 'Payment');
  function qrSvg(text) {
    try { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { return ''; }
  }
  function khMsg(e) {
    const shop = shopName(), p = pending(e), upi = goodUpi(upiId()) ? upiId() : '';
    return T('Hello ' + e.name + ', a gentle reminder' + (shop ? ' from ' + shop : '') + ': ' + inr(p) + ' is pending' + (e.due ? ' (due ' + fmtDate(e.due) + ')' : '') + '.' + (upi ? ' You can pay by UPI to ' + upi + '.' : '') + ' Thank you!',
      'नमस्ते ' + e.name + ', ' + (shop ? shop + ' की ओर से ' : '') + 'एक छोटी याद दिलाई: ' + inr(p) + ' बाक़ी हैं' + (e.due ? ' (आख़िरी तारीख़ ' + fmtDate(e.due) + ')' : '') + '।' + (upi ? ' आप UPI से ' + upi + ' पर दे सकते हैं।' : '') + ' धन्यवाद!');
  }
  function renderKhata() {
    if (kcr.on && !kcr.key) { $('#panel-khata').innerHTML = kcLocked(); return; }
    const list = khList(), today = todayIso();
    const open = list.filter((e) => pending(e) > 0).sort((a, b) => ((a.due && a.due < today ? 0 : 1) - (b.due && b.due < today ? 0 : 1)) || String(a.due || '9').localeCompare(String(b.due || '9')));
    const settled = list.filter((e) => pending(e) <= 0);
    const total = open.reduce((s, e) => s + pending(e), 0), late = open.filter((e) => e.due && e.due < today);
    const lateTotal = late.reduce((s, e) => s + pending(e), 0);
    const qrE = khQr ? list.find((e) => e.id === khQr) : null;
    $('#panel-khata').innerHTML =
      '<div class="section-title"><h3>' + T('Khata: who owes you', 'खाता: किसका कितना बाक़ी है') + '</h3><span class="note-hand">' + T('saved only on this device', 'सिर्फ़ इस डिवाइस पर सेव') + '</span></div>' +
      '<div class="sumrow"><div class="sum"><b>' + inr(total) + '</b><span>' + T('Total pending', 'कुल बाक़ी') + '</span></div><div class="sum ' + (late.length ? 'bad' : '') + '"><b>' + inr(lateTotal) + '</b><span>' + T('Overdue (' + late.length + ' people)', 'देरी वाले (' + late.length + ' लोग)') + '</span></div><div class="sum"><b>' + open.length + '</b><span>' + T('Open entries', 'खुली एंट्री') + '</span></div></div>' +
      '<div class="card"><h4>' + T('Add an entry', 'नई एंट्री जोड़ें') + '</h4>' + (khErr ? '<div class="error" role="alert">' + esc(khErr) + '</div>' : '') +
      '<form id="khForm" autocomplete="off"><div class="frow">' +
      '<label class="field">' + T('Customer name', 'ग्राहक का नाम') + '<input name="name" maxlength="60" required></label>' +
      '<label class="field">' + T('Phone (optional)', 'फ़ोन (ज़रूरी नहीं)') + '<input name="phone" inputmode="numeric" maxlength="14" placeholder="98XXXXXXXX"></label>' +
      '<label class="field">' + T('Amount ₹', 'रकम ₹') + '<input name="amount" type="number" min="1" max="10000000" step="0.01" required></label>' +
      '<label class="field">' + T('Date given', 'कब दिया') + '<input name="given" type="date" value="' + today + '"></label>' +
      '<label class="field">' + T('Pay by (optional)', 'कब तक देना है') + '<input name="due" type="date"></label>' +
      '<label class="field">' + T('Note (optional)', 'नोट (ज़रूरी नहीं)') + '<input name="note" maxlength="80"></label>' +
      '<button class="btn btn-primary btn-sm" type="submit">' + T('Add', 'जोड़ें') + '</button></div></form></div>' +
      '<div class="card" style="margin-top:14px"><h4>' + T('Get paid by UPI', 'UPI से पैसे लें') + '</h4><div class="explain"><b>' + T('What is this?', 'यह क्या है?') + '</b> ' + T('Type your own UPI ID once (like name@bank). Then for any customer who owes you money, press "UPI QR" in the list. A QR code with the pending amount appears. The customer scans it with any UPI app and pays you directly.', 'अपनी UPI ID (जैसे name@bank) एक बार लिखें। फिर जिस ग्राहक पर उधारी है, लिस्ट में "UPI QR" दबाएँ। बाक़ी रक़म के साथ एक QR आएगा। ग्राहक किसी भी UPI ऐप से स्कैन करके सीधे आपको पैसे देता है।') + '</div><div class="frow"><label class="field">' + T('Your UPI ID', 'आपकी UPI ID') + '<input id="upiIn" maxlength="70" placeholder="name@bank" value="' + esc(upiId()) + '"></label><label class="field">' + T('Your shop name', 'आपकी दुकान का नाम') + '<input id="shopIn" maxlength="60" value="' + esc(shopName()) + '"></label><button class="btn btn-ghost btn-sm" type="button" data-act="saveupi">' + T('Save', 'सेव करें') + '</button></div>' +
      '<p class="hint">' + T('The money goes straight from the customer to your account. StoreScope never touches it and cannot see whether a payment arrived, so mark it received yourself after you check your UPI app.', 'पैसा सीधे ग्राहक से आपके खाते में जाता है। StoreScope इसे छूता नहीं और यह नहीं देख सकता कि पैसा आया या नहीं, इसलिए अपना UPI ऐप देखकर ख़ुद "मिल गया" लिखें।') + '</p>' +
      (qrE ? '<div class="qrbox">' + (goodUpi(upiId()) ? '<div>' + qrSvg(upiLink(pending(qrE), 'Khata ' + qrE.name)) + '</div><div><b>' + esc(qrE.name) + ' · ' + inr(pending(qrE)) + '</b><p class="hint">' + T('Ask the customer to scan with any UPI app.', 'ग्राहक से किसी भी UPI ऐप से स्कैन करने को कहें।') + '</p><button class="btn btn-ghost btn-sm" type="button" data-act="closeqr">' + T('Close', 'बंद करें') + '</button></div>' : '<p class="error">' + T('Save a valid UPI ID first (like name@bank).', 'पहले सही UPI ID सेव करें (जैसे name@bank)।') + '</p>') + '</div>' : '') + '</div>' +
      '<div class="card" style="margin-top:14px"><h4>' + T('Pending entries', 'बाक़ी एंट्री') + '</h4>' +
      (open.length ? open.map((e) => {
        const isLate = e.due && e.due < today;
        return '<div class="khrow"><div><div class="nm">' + esc(e.name) + '</div><div class="small">' + esc(e.note || '') + (e.phone ? ' · ' + esc(e.phone) : '') + '</div></div>' +
          '<div><b>' + inr(pending(e)) + '</b> <span class="small">' + T('of ' + inr(e.amount), inr(e.amount) + ' में से') + '</span><br>' + (isLate ? '<span class="chipx late">' + T('Overdue ' + daysBetween(e.due, today) + ' days', daysBetween(e.due, today) + ' दिन की देरी') + '</span>' : e.due ? '<span class="chipx">' + T('Due ' + fmtDate(e.due), 'तारीख़ ' + fmtDate(e.due)) + '</span>' : '<span class="chipx">' + T('No due date', 'तारीख़ नहीं') + '</span>') + '<span class="small"> ' + T('Given ' + fmtDate(e.given), 'दिया ' + fmtDate(e.given)) + '</span></div>' +
          '<div class="rowbtns"><input type="number" min="1" step="0.01" placeholder="₹" aria-label="' + T('Amount received', 'मिली रकम') + '" id="rec-' + esc(e.id) + '"><button type="button" class="btn btn-primary btn-sm" data-act="recv" data-id="' + esc(e.id) + '">' + T('Received', 'मिल गया') + '</button><button type="button" class="btn btn-ghost btn-sm" data-act="full" data-id="' + esc(e.id) + '">' + T('Paid in full', 'पूरा मिला') + '</button><button type="button" class="btn btn-ghost btn-sm" data-act="qr" data-id="' + esc(e.id) + '">UPI QR</button><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href="' + esc(waLink(khMsg(e), phone10(e.phone))) + '">' + T('Remind', 'याद दिलाएँ') + '</a><button type="button" class="btn btn-ghost btn-sm" data-act="copy" data-id="' + esc(e.id) + '">' + T('Copy message', 'संदेश कॉपी') + '</button><button type="button" class="btn btn-ghost btn-sm" data-act="del" data-id="' + esc(e.id) + '" aria-label="' + T('Delete', 'हटाएँ') + '">🗑</button></div></div>';
      }).join('') : '<p class="hint">' + T('No pending entries. Add one above.', 'कोई बाक़ी एंट्री नहीं। ऊपर से जोड़ें।') + '</p>') + '</div>' +
      (settled.length ? '<p class="hint" style="margin-top:10px">' + T(settled.length + ' settled entries are kept.', settled.length + ' पूरी हो चुकी एंट्री रखी हैं।') + ' <button type="button" class="linkbtn" data-act="clearsettled">' + T('Remove them', 'इन्हें हटाएँ') + '</button></p>' : '');
    $('#panel-khata').insertAdjacentHTML('beforeend', kcCard());
  }
  function khataEvents() {
    const root = $('#panel-khata');
    root.addEventListener('submit', async (ev) => {
      const id = ev.target.id; if (id !== 'kcOn' && id !== 'kcUnlock') return;
      ev.preventDefault(); if (kcr.busy) return; kcr.busy = true;
      const pass = String(new FormData(ev.target).get('p') || ''); kcr.msg = '';
      try {
        if (id === 'kcOn') { if (pass.length < 8) kcr.msg = T('Use at least 8 characters.', 'कम से कम 8 अक्षर रखें।'); else await kcEnable(pass); }
        else await kcUnlock(pass);
      } catch (e) { kcr.msg = id === 'kcUnlock' ? T('Wrong passphrase.', 'पासफ़्रेज़ ग़लत है।') : T('Could not turn on the lock in this browser.', 'इस ब्राउज़र में लॉक चालू नहीं हो सका।'); }
      kcr.busy = false; renderKhata();
    });
    root.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-kc]'); if (!b) return;
      const a = b.dataset.kc; kcr.msg = '';
      if (a === 'lock') { kcr.key = null; kcr.mem = []; }
      else if (a === 'off') { if (!window.confirm(T('Turn off the lock? Your khata will be saved without encryption.', 'लॉक बंद करें? आपका खाता बिना एन्क्रिप्शन के सेव होगा।'))) return; const v = kcr.mem.slice(); kcReset(); store.set(KH, v); }
      else if (a === 'erase') { if (!window.confirm(T('This permanently erases the locked khata. Continue?', 'इससे लॉक किया खाता हमेशा के लिए मिट जाएगा। जारी रखें?'))) return; kcReset(); }
      renderKhata(); if (typeof renderBoard === 'function' && state.datasets.length) { try { renderBoard(); } catch (e) { /* ignore */ } }
    });
    root.addEventListener('submit', (ev) => {
      if (ev.target.id !== 'khForm') return;
      ev.preventDefault();
      const f = new FormData(ev.target), name = String(f.get('name') || '').trim().replace(/\s+/g, ' ').slice(0, 60), amount = Number(f.get('amount'));
      const ph = String(f.get('phone') || '').trim(), given = String(f.get('given') || todayIso()), due = String(f.get('due') || '');
      const okDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
      khErr = '';
      if (!name) khErr = T('Please enter the customer name.', 'ग्राहक का नाम लिखें।');
      else if (!(amount > 0 && amount <= 10000000)) khErr = T('Amount must be between ₹1 and ₹1,00,00,000.', 'रकम ₹1 से ₹1,00,00,000 के बीच होनी चाहिए।');
      else if (ph && !phone10(ph)) khErr = T('Phone should be a 10-digit Indian mobile number, or leave it empty.', 'फ़ोन 10 अंकों का भारतीय मोबाइल नंबर होना चाहिए, या ख़ाली छोड़ें।');
      else if (!okDate(given) || (due && !okDate(due))) khErr = T('Please check the dates.', 'तारीख़ें जाँचें।');
      else if (due && due < given) khErr = T('The pay-by date cannot be before the date given.', 'देने की तारीख़ दी गई तारीख़ से पहले नहीं हो सकती।');
      if (khErr) return renderKhata();
      const list = khList(); list.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, phone: ph ? phone10(ph) : '', amount: Math.round(amount * 100) / 100, paid: 0, given, due, note: String(f.get('note') || '').trim().slice(0, 80) });
      khSave(list.slice(-500)); renderKhata();
    });
    root.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act, list = khList(), e = list.find((x) => x.id === b.dataset.id);
      if (act === 'saveupi') {
        const u = $('#upiIn').value.trim(), s = $('#shopIn').value.trim().slice(0, 60);
        if (u && !goodUpi(u)) { khErr = T('That UPI ID does not look right. Example: name@bank', 'यह UPI ID सही नहीं लगती। उदाहरण: name@bank'); return renderKhata(); }
        khErr = ''; store.set('storescope.upi', u); store.set('storescope.shop', s); return renderKhata();
      }
      if (act === 'closeqr') { khQr = null; return renderKhata(); }
      if (act === 'clearsettled') { khSave(list.filter((x) => pending(x) > 0)); return renderKhata(); }
      if (!e) return;
      if (act === 'qr') { khQr = e.id; khErr = ''; return renderKhata(); }
      if (act === 'copy') return copyText(khMsg(e), b);
      if (act === 'full') { e.paid = e.amount; khSave(list); return renderKhata(); }
      if (act === 'recv') { const v = Number($('#rec-' + e.id).value); if (!(v > 0)) return; e.paid = Math.min(e.amount, Math.round(((e.paid || 0) + v) * 100) / 100); khSave(list); return renderKhata(); }
      if (act === 'del') { if (window.confirm(T('Delete this entry?', 'यह एंट्री हटाएँ?'))) { khSave(list.filter((x) => x.id !== e.id)); renderKhata(); } }
    });
  }

  /* ---------------- WhatsApp message drafts (+ AI suggestion you approve) ---------------- */
  const msgState = { offer: 10, slow: '', back: '' };
  const msgSel = { slow: '', back: '' };
  function msgTemplates(m) {
    const shop = shopName(), sign = shop ? '\n- ' + shop : '', prods = Array.from(m.products.values());
    const f = upcomingFestivals(1)[0];
    const top = prods.slice().sort((a, b) => b.u30 - a.u30).slice(0, 2).map((p) => p.product);
    const slowP = prods.filter((p) => p.stock !== null && p.stock >= 20 && (p.avg30 === 0 || p.stock / p.avg30 >= cfg().slow));
    const slow = msgState.slow || (slowP[0] && slowP[0].product) || (prods[0] && prods[0].product) || '';
    const back = msgState.back || (prods[0] && prods[0].product) || '';
    const off = Math.max(1, Math.min(90, Math.round(+msgState.offer || 10)));
    msgSel.slow = slow; msgSel.back = back;
    return [
      { id: 'fest', title: T('Festival offer for regular customers', 'त्योहार का ऑफ़र, पुराने ग्राहकों के लिए'),
        text: f ? T('Hello! ' + fname(f) + ' is coming on ' + dayLabel(f.day) + '. Visit us for ' + (top.length ? top.join(' and ') + ' and ' : '') + 'festive gifts. Special ' + off + '% off this week.' + sign, 'नमस्ते! ' + fname(f) + ' ' + dayLabel(f.day) + ' को है। ' + (top.length ? top.join(' और ') + ' और ' : '') + 'त्योहार के गिफ़्ट के लिए हमारी दुकान पर आएँ। इस हफ़्ते ख़ास ' + off + '% की छूट।' + sign)
          : T('Hello! Visit us this week for special offers.' + sign, 'नमस्ते! इस हफ़्ते ख़ास ऑफ़र के लिए हमारी दुकान पर आएँ।' + sign) },
      { id: 'back', title: T('Back in stock', 'सामान दोबारा आ गया'), sel: 'back',
        text: T('Good news! ' + back + ' is back in stock. Come by soon, stock is limited.' + sign, 'ख़ुशख़बरी! ' + back + ' दोबारा आ गया है। जल्दी आएँ, माल कम है।' + sign) },
      { id: 'slow', title: T('Offer on slow-moving item', 'धीमे बिकने वाले सामान पर ऑफ़र'), sel: 'slow',
        text: T('This week only: ' + off + '% off on ' + slow + '. Visit the shop or reply to this message to order.' + sign, 'सिर्फ़ इस हफ़्ते: ' + slow + ' पर ' + off + '% की छूट। दुकान पर आएँ या इस संदेश का जवाब देकर ऑर्डर करें।' + sign) },
      { id: 'thanks', title: T('Thank you + ask for feedback', 'धन्यवाद और राय माँगना'),
        text: T('Thank you for shopping with us! If you liked it, please tell a friend. If anything was not right, just reply here and we will fix it.' + sign, 'हमारी दुकान से ख़रीदने के लिए धन्यवाद! पसंद आया तो किसी दोस्त को बताएँ। कुछ ठीक न लगा हो तो इसी संदेश का जवाब दें, हम सुधार करेंगे।' + sign) },
    ];
  }
  function renderMessages() {
    const m = cur().m, prods = Array.from(m.products.values()).map((p) => p.product).sort();
    const opts = (sel) => prods.map((p) => '<option' + (p === sel ? ' selected' : '') + '>' + esc(p) + '</option>').join('');
    const tpl = msgTemplates(m);
    $('#panel-messages').innerHTML =
      '<div class="section-title"><h3>' + T('WhatsApp message drafts', 'WhatsApp संदेश के ड्राफ़्ट') + '</h3><span class="note-hand">' + T('you review and send', 'आप देखकर भेजें') + '</span></div>' +
      '<div class="card"><div class="frow"><label class="field">' + T('Your shop name', 'आपकी दुकान का नाम') + '<input id="msShop" maxlength="60" value="' + esc(shopName()) + '"></label>' +
      '<label class="field">' + T('Your offer %', 'आपका ऑफ़र %') + '<input id="msOffer" type="number" min="1" max="90" value="' + esc(msgState.offer) + '"></label>' +
      '<label class="field">' + T('Item for "back in stock"', '"दोबारा आया" वाला सामान') + '<select id="msBack">' + opts(msgSel.back) + '</select></label>' +
      '<label class="field">' + T('Item for slow-item offer', 'धीमे सामान का ऑफ़र') + '<select id="msSlow">' + opts(msgSel.slow) + '</select></label></div>' +
      '<p class="hint">' + T('Only you decide the offer. StoreScope never sends anything. You copy the text or open WhatsApp, and press send yourself. Changing a field above refreshes the drafts.', 'ऑफ़र आप ख़ुद तय करते हैं। StoreScope कुछ भेजता नहीं। आप टेक्स्ट कॉपी करें या WhatsApp खोलें, और ख़ुद भेजें। ऊपर कुछ बदलने पर ड्राफ़्ट नए बन जाते हैं।') + '</p></div>' +
      tpl.map((t) => '<div class="card msgcard" style="margin-top:14px" data-m="' + t.id + '"><h4>' + esc(t.title) + '</h4><textarea maxlength="700" aria-label="' + esc(t.title) + '">' + esc(t.text) + '</textarea>' +
        '<div class="btnrow"><button type="button" class="btn btn-primary btn-sm" data-act="copy">' + T('Copy', 'कॉपी') + '</button><a class="btn btn-ghost btn-sm wa" target="_blank" rel="noopener noreferrer" href="' + esc(waLink(t.text)) + '">' + T('Open in WhatsApp', 'WhatsApp में खोलें') + '</a><button type="button" class="btn btn-ghost btn-sm" data-act="ai">✨ ' + T('Improve with AI', 'AI से सुधारें') + '</button></div><div class="aibox"></div></div>').join('');
  }
  function messagesEvents() {
    const root = $('#panel-messages');
    root.addEventListener('change', (e) => {
      if (e.target.id === 'msShop') store.set('storescope.shop', e.target.value.slice(0, 60));
      if (e.target.id === 'msOffer') msgState.offer = Math.max(1, Math.min(90, Math.round(+e.target.value || 10)));
      if (e.target.id === 'msBack') msgState.back = e.target.value;
      if (e.target.id === 'msSlow') msgState.slow = e.target.value;
      if (/^ms/.test(e.target.id)) { renderMessages(); }
    });
    root.addEventListener('input', (e) => { if (e.target.tagName === 'TEXTAREA') { const a = e.target.closest('.msgcard').querySelector('.wa'); a.href = waLink(e.target.value); } });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const card = b.closest('.msgcard'), ta = card.querySelector('textarea');
      if (b.dataset.act === 'copy') return copyText(ta.value, b);
      if (b.dataset.act === 'use') { ta.value = b.dataset.t || card.querySelector('.aitext').textContent; ta.dispatchEvent(new Event('input', { bubbles: true })); card.querySelector('.aibox').innerHTML = ''; return; }
      if (b.dataset.act === 'drop') { card.querySelector('.aibox').innerHTML = ''; return; }
      if (b.dataset.act === 'ai') {
        const box = card.querySelector('.aibox'); box.innerHTML = '<p class="hint">' + T('Asking AI…', 'AI से पूछ रहा हूँ…') + '</p>';
        try {
          const res = await fetch('/.netlify/functions/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task: 'rewrite', question: ta.value.slice(0, 600), lang, summary: {} }) });
          if (!res.ok) throw new Error('x');
          const j = await res.json(); const t = String(j.answer || '').slice(0, 700);
          if (!t) throw new Error('x');
          const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
          if (norm(t) === norm(ta.value)) { box.innerHTML = '<p class="hint">' + T('AI read it and thinks your message is already good, so nothing to change.', 'AI ने पढ़ा और कहा आपका संदेश पहले से ठीक है, बदलने की ज़रूरत नहीं।') + '</p>'; return; }
          box.innerHTML = '<div class="quote"><span class="small">' + T('AI suggestion (not applied yet):', 'AI का सुझाव (अभी लागू नहीं):') + '</span><br><span class="aitext">' + esc(t) + '</span></div><div class="btnrow"><button type="button" class="btn btn-primary btn-sm" data-act="use">' + T('Use this', 'यह इस्तेमाल करें') + '</button><button type="button" class="btn btn-ghost btn-sm" data-act="drop">' + T('Keep mine', 'मेरा ही रखें') + '</button></div>';
        } catch (err) { box.innerHTML = '<p class="hint">' + T('AI is not available right now. Your draft is unchanged.', 'AI अभी उपलब्ध नहीं है। आपका ड्राफ़्ट वैसा ही है।') + '</p>'; }
      }
    });
  }

  /* ---------------- export cleaned data ---------------- */
  function exportCleaned() {
    const d = cur(), head = ['date', 'invoice_no', 'product', 'category', 'quantity', 'unit_price', 'unit_cost', 'stock_left'];
    const rows = d.clean.used.map((r) => [dayIso(r.day), r.invoice, r.product, r.category, r.qty, r.price, r.cost === null ? '' : r.cost, r.stock === null ? '' : r.stock].map(csvCell).join(','));
    download('storescope-cleaned-' + todayIso() + '.csv', [head.join(',')].concat(rows).join('\n'));
  }
  function crc32(u8) { let c, crc = -1; for (let i = 0; i < u8.length; i++) { c = (crc ^ u8[i]) & 255; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ -1) >>> 0; }
  function makeZip(files) {
    const enc = new TextEncoder(), chunks = [], central = []; let off = 0;
    const u16 = (n) => [n & 255, (n >> 8) & 255], u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    files.forEach(([name, text]) => {
      const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const head = Uint8Array.from([0x50, 0x4b, 3, 4, 20, 0, 0, 0, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), 0, 0]);
      chunks.push(head, nb, data);
      central.push(Uint8Array.from([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 0, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off)]), nb);
      off += head.length + nb.length + data.length;
    });
    const csize = central.reduce((a, x) => a + x.length, 0);
    const end = Uint8Array.from([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(csize), ...u32(off), 0, 0]);
    return new Blob(chunks.concat(central, [end]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function exportCleanedXlsx() {
    const d = cur(), head = ['date', 'invoice_no', 'product', 'category', 'quantity', 'unit_price', 'unit_cost', 'stock_left'];
    const x = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    const cell = (v, col, row) => { const ref = String.fromCharCode(65 + col) + row; return typeof v === 'number' && isFinite(v) ? '<c r="' + ref + '"><v>' + v + '</v></c>' : v === '' || v === null ? '' : '<c r="' + ref + '" t="inlineStr"><is><t>' + x(v) + '</t></is></c>'; };
    const data = [head].concat(d.clean.used.map((r) => [dayIso(r.day), r.invoice, r.product, r.category, r.qty, r.price, r.cost === null ? '' : r.cost, r.stock === null ? '' : r.stock]));
    const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + data.map((row, i) => '<row r="' + (i + 1) + '">' + row.map((v, j) => cell(v, j, i + 1)).join('') + '</row>').join('') + '</sheetData></worksheet>';
    const blob = makeZip([
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Cleaned data" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
      ['xl/worksheets/sheet1.xml', sheet]]);
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = 'storescope-cleaned-' + todayIso() + '.xlsx'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function exportLeftOut() {
    const d = cur(), rows = d.clean.excluded.map((x) => [x.row, x.reason[0], x.raw.date, x.raw.product, x.raw.quantity, x.raw.unit_price].map(csvCell).join(','));
    download('storescope-rows-left-out-' + todayIso() + '.csv', ['row,reason,date,product,quantity,unit_price'].concat(rows).join('\n'));
  }

  /* ---------------- printable weekly report ---------------- */
  const RP = { v: 'monthly' };
  function rangeK(rows, a, b) {
    const k = { rev: 0, revC: 0, cost: 0, units: 0, orders: new Set() }, P = new Map();
    rows.forEach((r) => {
      if (r.day < a || r.day > b) return;
      const rev = r.qty * r.price;
      k.rev += rev; k.units += r.qty; k.orders.add(r.invoice || 'row' + r.idx);
      if (r.cost !== null) { k.revC += rev; k.cost += r.qty * r.cost; }
      P.set(r.product, (P.get(r.product) || 0) + rev);
    });
    return { rev: k.rev, units: k.units, orders: k.orders.size, profit: k.revC - k.cost, margin: k.revC > 0 ? ((k.revC - k.cost) / k.revC) * 100 : null, hasCost: k.revC > 0, aov: k.orders.size ? k.rev / k.orders.size : 0, top: Array.from(P.entries()).sort((x, y) => y[1] - x[1]).slice(0, 5) };
  }
  function reportOptions() {
    const sel = $('#reportPeriod'); if (!sel) return;
    sel.innerHTML = [['daily', 'Daily report', 'रोज़ की रिपोर्ट'], ['weekly', 'Weekly report', 'हफ़्ते की रिपोर्ट'], ['monthly', 'Monthly report', 'महीने की रिपोर्ट'], ['yearly', 'Yearly report', 'साल की रिपोर्ट']].map((o) => '<option value="' + o[0] + '"' + (RP.v === o[0] ? ' selected' : '') + '>' + T(o[1], o[2]) + '</option>').join('');
  }
  function buildReport() {
    const d = cur(), m = d.m, per = RP.v, len = per === 'daily' ? 1 : per === 'weekly' ? 7 : per === 'yearly' ? 365 : 30, rows = d.clean.used;
    const to = m.maxDay, from = Math.max(to - len + 1, m.minDay), pTo = from - 1, pFrom = pTo - len + 1;
    const k = rangeK(rows, from, to), p = pFrom >= m.minDay ? rangeK(rows, pFrom, pTo) : null;
    const plabel = len === 1 ? dayLabel(to) : dayLabel(from) + ' – ' + dayLabel(to);
    const rtitle = per === 'daily' ? T('Daily report', 'रोज़ की रिपोर्ट') : per === 'weekly' ? T('Weekly report', 'हफ़्ते की रिपोर्ट') : per === 'yearly' ? T('Yearly report', 'साल की रिपोर्ट') : T('Monthly report', 'महीने की रिपोर्ट');
    const topHtml = k.top.length ? '<h2>' + T('Top products in this period', 'इस दौरान सबसे ऊपर प्रोडक्ट') + '</h2><table><tr><th>' + T('Product', 'प्रोडक्ट') + '</th><th>' + T('Revenue', 'बिक्री') + '</th></tr>' + k.top.map((x) => '<tr><td>' + esc(x[0]) + '</td><td>' + inr(x[1]) + '</td></tr>').join('') + '</table>' : '<p>' + T('No sales in this period.', 'इस दौरान कोई बिक्री नहीं।') + '</p>';
    const locHtml = m.locations ? '<h2>' + T('Sales by location (whole file)', 'जगह के हिसाब से बिक्री (पूरी फ़ाइल)') + '</h2><table><tr><th>' + T('Location', 'जगह') + '</th><th>' + T('Revenue', 'बिक्री') + '</th><th>' + T('Share', 'हिस्सा') + '</th></tr>' + m.locations.slice(0, 6).map((x) => '<tr><td>' + esc(x.name) + '</td><td>' + inr(x.rev) + '</td><td>' + x.share.toFixed(1) + '%</td></tr>').join('') + '</table>' : '';
    const acts = buildActions(m).slice(0, 8), ord = orderRows(m), kh = khList().filter((e) => pending(e) > 0), today = todayIso();
    const ch = (a, b) => (p && pctChange(a, b) !== null ? ' (' + signPct(pctChange(a, b)) + ')' : '');
    const tr = (a, b) => '<tr><td>' + a + '</td><td>' + b + '</td></tr>';
    const late = kh.filter((e) => e.due && e.due < today);
    $('#printReport').innerHTML =
      '<h1>' + esc(shopName() || 'StoreScope') + ' · ' + rtitle + '</h1><div class="pm">' + fmtDate(today) + ' · ' + esc(T(cfg().en, cfg().hi)) + ' · ' + esc(dname(d)) + ' · ' + esc(m.rangeLabel) + '</div>' +
      (function () { const pf = profile(), bits = [pf.gstin ? 'GSTIN ' + pf.gstin : '', pf.city, pf.phone ? T('Phone ', 'फ़ोन ') + pf.phone : '', pf.address].filter(Boolean); return bits.length ? '<div class="pm">' + bits.map(esc).join(' · ') + '</div>' : ''; })() +
      '<h2>' + T('Key numbers', 'मुख्य आँकड़े') + ' ' + '(' + esc(plabel) + (p ? T(', compared with the ' + (len === 1 ? 'day' : (to - from + 1) + ' days') + ' before', ', इससे पहले के ' + (len === 1 ? 'दिन' : len + ' दिन') + ' से तुलना') : '') + ')' + '</h2><table>' +
      tr(T('Revenue', 'बिक्री'), inr(k.rev) + ch(k.rev, p && p.rev)) + tr(T('Profit', 'मुनाफ़ा'), k.hasCost ? inr(k.profit) + ch(k.profit, p && p.profit) : '—') + tr(T('Margin', 'मार्जिन'), k.margin !== null ? k.margin.toFixed(1) + '%' : '—') + tr(T('Orders · average order', 'ऑर्डर · औसत ऑर्डर'), fmt(k.orders, 0) + ' · ' + inr(k.aov)) + '</table>' +
      topHtml + locHtml +
      '<h2>' + T('What to do next', 'आगे क्या करें') + '</h2>' + (acts.length ? '<table><tr><th>' + T('Priority', 'ज़रूरत') + '</th><th>' + T('Action', 'काम') + '</th></tr>' + acts.map((a) => tr(esc(T(PRIO[a.prio][0], PRIO[a.prio][1])), '<b>' + esc(a.title) + '</b><br>' + esc(a.why))).join('') + '</table>' : '<p>' + T('Nothing urgent.', 'कुछ ज़रूरी नहीं।') + '</p>') +
      (ord.length ? '<h2>' + T('Items to reorder', 'जो माल मँगाना है') + '</h2><table><tr><th>' + T('Product', 'प्रोडक्ट') + '</th><th>' + T('Stock', 'स्टॉक') + '</th><th>' + T('Days left', 'कितने दिन') + '</th><th>' + T('Suggested qty', 'सुझाई मात्रा') + '</th></tr>' + ord.map((r) => '<tr><td>' + esc(r.product) + '</td><td>' + fmt(r.stock, 0) + '</td><td>' + fmt(r.cover) + '</td><td>' + r.need + '</td></tr>').join('') + '</table>' : '') +
      (kh.length ? '<h2>' + T('Khata', 'खाता') + '</h2><p>' + T('Pending: ' + inr(kh.reduce((s, e) => s + pending(e), 0)) + ' from ' + kh.length + ' entries. Overdue: ' + late.length + '.', 'बाक़ी: ' + inr(kh.reduce((s, e) => s + pending(e), 0)) + ', ' + kh.length + ' एंट्री से। देरी वाली: ' + late.length + '।') + '</p>' : '') +
      (store.get('storescope.notes') ? '<h2>' + T('Owner notes', 'मालिक के नोट्स') + '</h2><p>' + esc(String(store.get('storescope.notes')).slice(0, 1000)).replace(/\n/g, '<br>') + '</p>' : '') +
      '<p class="pm">' + T('Figures are calculated in code from the uploaded file. Suggestions are ideas backed by your numbers; you make the final call. Data check: ' + d.clean.healthAfter + '% of rows usable.', 'आँकड़े अपलोड की फ़ाइल से कोड ने निकाले हैं। सुझाव आपके आँकड़ों पर आधारित आइडिया हैं; अंतिम फ़ैसला आपका। डेटा जाँच: ' + d.clean.healthAfter + '% लाइनें इस्तेमाल हुईं।') + '</p>';
  }
  function printReport() { buildReport(); window.print(); }
  document.addEventListener('change', (e) => { if (e.target && e.target.id === 'reportPeriod') { RP.v = e.target.value; } });

  /* ---------------- customer feedback analysis (word matching in code) ---------------- */
  const nf = (s) => String(s).toLowerCase().normalize('NFD').replace(/़/g, '');
  const POS = ['good', 'great', 'excellent', 'love', 'loved', 'nice', 'best', 'fast', 'friendly', 'helpful', 'clean', 'fresh', 'tasty', 'delicious', 'affordable', 'cheap', 'perfect', 'happy', 'quick', 'awesome', 'amazing', 'value', 'पसंद', 'अच्छा', 'अच्छी', 'बढ़िया', 'शानदार', 'बेहतरीन', 'सस्ता', 'साफ', 'ताज़ा', 'ताजा', 'स्वादिष्ट', 'खुश'].map(nf);
  const NEG = ['bad', 'poor', 'worst', 'slow', 'rude', 'expensive', 'costly', 'dirty', 'stale', 'late', 'delay', 'delayed', 'damaged', 'broken', 'cold', 'overpriced', 'refund', 'wrong', 'waste', 'disappointed', 'terrible', 'unhygienic', 'smell', 'fake', 'बेकार', 'खराब', 'महंगा', 'महँगा', 'देर', 'गंदा', 'धोखा', 'घटिया', 'बासी', 'टूटा', 'ठंडा', 'परेशान'].map(nf);
  const NOT = ['not', 'no', 'never', "isn't", "wasn't", "don't", 'नहीं', 'ना'].map(nf);
  const THEMES = [
    { id: 'price', en: 'Price', hi: 'दाम', w: ['price', 'expensive', 'cheap', 'costly', 'rate', 'discount', 'overpriced', 'value', 'महंगा', 'महँगा', 'सस्ता', 'दाम', 'कीमत', 'रेट'] },
    { id: 'quality', en: 'Quality / taste', hi: 'क्वालिटी / स्वाद', w: ['quality', 'fresh', 'stale', 'damaged', 'broken', 'taste', 'tasty', 'delicious', 'fake', 'क्वालिटी', 'ताज़ा', 'ताजा', 'बासी', 'स्वाद', 'टूटा', 'खराब'] },
    { id: 'service', en: 'Staff / service', hi: 'स्टाफ़ / व्यवहार', w: ['staff', 'service', 'rude', 'behaviour', 'behavior', 'helpful', 'friendly', 'owner', 'व्यवहार', 'स्टाफ', 'सर्विस'] },
    { id: 'wait', en: 'Speed / waiting', hi: 'तेज़ी / इंतज़ार', w: ['slow', 'late', 'wait', 'waiting', 'delay', 'fast', 'quick', 'queue', 'देर', 'इंतजार', 'इंतज़ार', 'जल्दी'] },
    { id: 'stock', en: 'Availability', hi: 'सामान मिलना', w: ['stock', 'available', 'unavailable', 'variety', 'choice', 'out of stock', 'उपलब्ध', 'स्टॉक', 'वैरायटी'] },
    { id: 'clean', en: 'Cleanliness', hi: 'सफ़ाई', w: ['clean', 'dirty', 'hygiene', 'unhygienic', 'smell', 'साफ', 'गंदा', 'सफाई'] },
    { id: 'delivery', en: 'Delivery / packing', hi: 'डिलीवरी / पैकिंग', w: ['delivery', 'deliver', 'delivered', 'packing', 'packaging', 'डिलीवरी', 'पैकिंग'] },
  ].map((t) => Object.assign(t, { w: t.w.map(nf) }));
  const FB = { data: null, error: '', q: '' };
  const FBSYN = { feedback: ['feedback', 'review', 'comment', 'comments', 'text', 'remarks', 'message', 'reviews'], rating: ['rating', 'stars', 'star', 'score'] };

  function analyseFeedback(rows, fields) {
    const col = (k) => fields.find((f) => FBSYN[k].includes(f));
    const tc = col('feedback'), rc = col('rating');
    if (!tc) throw new Error(T('No feedback column found. Name a column feedback, review or comment (and optionally rating).', 'फ़ीडबैक का कॉलम नहीं मिला। कॉलम का नाम feedback, review या comment रखें (और चाहें तो rating)।'));
    const items = rows.map((r) => ({ t: String(r[tc] == null ? '' : r[tc]).trim().slice(0, 400), r: rc ? Number(r[rc]) : NaN })).filter((x) => x.t);
    if (!items.length) throw new Error(T('The feedback column is empty.', 'फ़ीडबैक का कॉलम ख़ाली है।'));
    const has = (toks, joined, w) => (w.indexOf(' ') > -1 ? joined.includes(w) : toks.some((x) => x === w || (w.length > 3 && x.startsWith(w))));
    const out = { n: items.length, pos: 0, neu: 0, neg: 0, ratingAvg: null, themes: THEMES.map((t) => ({ t, n: 0, neg: 0, pos: 0, q: [] })), items: [] };
    let rs = 0, rn = 0;
    items.forEach((it) => {
      const s = nf(it.t), toks = s.split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean);
      let score = 0;
      toks.forEach((w, i) => {
        const neg = i > 0 && NOT.includes(toks[i - 1]) || (i > 1 && NOT.includes(toks[i - 2]));
        if (POS.some((p) => w === p || (p.length > 3 && w.startsWith(p)))) score += neg ? -1 : 1;
        else if (NEG.some((p) => w === p || (p.length > 3 && w.startsWith(p)))) score += neg ? 1 : -1;
      });
      let label = score > 0 ? 'pos' : score < 0 ? 'neg' : 'neu';
      if (Number.isFinite(it.r) && it.r >= 1 && it.r <= 5) { rs += it.r; rn++; if (it.r <= 2) label = 'neg'; else if (it.r >= 4) label = 'pos'; }
      out[label]++;
      const tm = [];
      out.themes.forEach((th) => { if (th.t.w.some((w) => has(toks, s, w))) { tm.push(th.t.id); th.n++; if (label === 'neg') th.neg++; else if (label === 'pos') th.pos++; if (label === 'neg' && th.q.length < 2) th.q.push(it.t.slice(0, 140)); } });
      out.items.push({ t: it.t, label, th: tm });
    });
    out.ratingAvg = rn ? rs / rn : null; out.rated = rn;
    out.themes = out.themes.filter((x) => x.n > 0).sort((a, b) => b.neg - a.neg || b.n - a.n);
    return out;
  }
  function readFeedbackFile(file) {
    return new Promise((resolve, reject) => {
      if (!/\.csv$/i.test(file.name)) return reject(new Error(T('Feedback must be a CSV file.', 'फ़ीडबैक CSV फ़ाइल में होना चाहिए।')));
      if (file.size > 1024 * 1024) return reject(new Error(T('Feedback file is larger than 1 MB.', 'फ़ीडबैक फ़ाइल 1 MB से बड़ी है।')));
      Papa.parse(file, { header: true, skipEmptyLines: 'greedy', transformHeader: normHeader, complete: (r) => { try { if (r.data.length > 3000) throw new Error(T('Limit is 3,000 feedback rows.', 'सीमा 3,000 फ़ीडबैक लाइनों की है।')); resolve(analyseFeedback(r.data, r.meta.fields || [])); } catch (e) { reject(e); } }, error: (e) => reject(new Error(e.message)) });
    });
  }
  function renderFeedback() {
    const d = FB.data, pc = (n) => (d.n ? Math.round((n / d.n) * 100) : 0);
    $('#panel-feedback').innerHTML = (FB.data && FB.data.n ? aiCard('feedback') : '') +
      '<div class="section-title"><h3>' + T('Customer feedback', 'ग्राहकों की राय') + '</h3><span class="note-hand">' + T('counted by code', 'कोड से गिनी गई') + '</span></div>' +
      '<div class="explain"><b>' + T('What is this?', 'यह क्या है?') + '</b> ' + T('Customers often leave reviews or comments (on Google, WhatsApp or a form). Put them in a CSV and upload it here. The app counts what customers like, what they complain about, and which topic comes up most, like price, quality or waiting time. This tab is optional.', 'ग्राहक अक्सर रिव्यू या कमेंट लिखते हैं (Google, WhatsApp या फ़ॉर्म पर)। उन्हें CSV में डालकर यहाँ अपलोड करें। ऐप गिनता है कि ग्राहकों को क्या पसंद है, किस बात की शिकायत है, और कौन सा विषय सबसे ज़्यादा आता है, जैसे दाम, क्वालिटी या इंतज़ार। यह टैब वैकल्पिक है।') + '</div>' +
      '<div class="card"><p>' + T('Upload a CSV with a column named <code>feedback</code> (or review / comment) and optionally <code>rating</code> (1 to 5). English and Hindi words work. Up to 3,000 rows, 1 MB.', 'एक CSV डालें जिसमें <code>feedback</code> (या review / comment) कॉलम हो, और चाहें तो <code>rating</code> (1 से 5)। English और हिन्दी शब्द चलते हैं। 3,000 लाइन और 1 MB तक।') + '</p>' +
      '<div class="btnrow"><label class="btn btn-primary btn-sm" for="fbFile" style="cursor:pointer">' + T('Choose feedback CSV', 'फ़ीडबैक CSV चुनें') + '</label><input id="fbFile" type="file" accept=".csv,text/csv" hidden><a class="btn btn-ghost btn-sm" href="data/sample_feedback.csv" download>' + T('Get a sample feedback CSV', 'नमूना फ़ीडबैक CSV लें') + '</a>' + (d ? '<button type="button" class="btn btn-ghost btn-sm" data-act="fbai">✨ ' + T('Explain with AI', 'AI से समझाएँ') + '</button>' : '') + '</div>' +
      (FB.error ? '<div class="error" role="alert" style="margin-top:10px">' + esc(FB.error) + '</div>' : '') + '</div>' +
      (d ? '<div class="sumrow"><div class="sum"><b>' + d.n + '</b><span>' + T('Feedback read', 'पढ़ी गई राय') + '</span></div><div class="sum"><b>' + (d.ratingAvg !== null ? d.ratingAvg.toFixed(1) + ' / 5' : '—') + '</b><span>' + T('Average rating' + (d.rated ? ' (' + d.rated + ' rated)' : ''), 'औसत रेटिंग' + (d.rated ? ' (' + d.rated + ' में)' : '')) + '</span></div></div>' +
        '<div class="card"><h4>' + T('Overall mood', 'कुल मिलाकर माहौल') + '</h4><div class="sentbar" role="img" aria-label="' + T('Positive ' + pc(d.pos) + '%, neutral ' + pc(d.neu) + '%, negative ' + pc(d.neg) + '%', 'अच्छी ' + pc(d.pos) + '%, बीच की ' + pc(d.neu) + '%, बुरी ' + pc(d.neg) + '%') + '"><i class="s-pos" style="width:' + pc(d.pos) + '%"></i><i class="s-neu" style="width:' + pc(d.neu) + '%"></i><i class="s-neg" style="width:' + pc(d.neg) + '%"></i></div><p class="small">' + T('Positive ', 'अच्छी ') + pc(d.pos) + '% · ' + T('Neutral ', 'बीच की ') + pc(d.neu) + '% · ' + T('Negative ', 'बुरी ') + pc(d.neg) + '%</p></div>' +
        learnHtml(d) +
        '<div class="section-title"><h3>' + T('What customers talk about', 'ग्राहक किस बारे में बोलते हैं') + '</h3></div><div class="themegrid">' +
        (d.themes.length ? d.themes.map((x) => '<div class="card"><h4>' + esc(T(x.t.en, x.t.hi)) + '</h4><p class="small">' + T(x.n + ' mentions · ' + x.neg + ' negative · ' + x.pos + ' positive', x.n + ' बार · ' + x.neg + ' बुरी · ' + x.pos + ' अच्छी') + '</p>' + x.q.map((q) => '<div class="quote">“' + esc(q) + '”</div>').join('') + '</div>').join('') : '<p class="hint">' + T('No common topics found.', 'कोई आम विषय नहीं मिला।') + '</p>') + '</div>' +
        '<p class="hint" style="margin-top:12px">' + T('This is simple word matching, not deep understanding. Sarcasm and mixed reviews can be missed. Read the quotes yourself before acting. Raw feedback is never sent to AI, only these counts.', 'यह सादा शब्द मिलान है, गहरी समझ नहीं। व्यंग्य या मिली-जुली राय छूट सकती है। कुछ करने से पहले राय ख़ुद पढ़ें। असली राय कभी AI को नहीं भेजी जाती, सिर्फ़ ये गिनतियाँ भेजी जाती हैं।') + '</p>' : '');
  }
  function feedbackEvents() {
    const root = $('#panel-feedback');
    root.addEventListener('change', async (e) => {
      if (e.target.id !== 'fbFile' || !e.target.files[0]) return;
      try { FB.data = await readFeedbackFile(e.target.files[0]); FB.error = ''; } catch (err) { FB.error = err.message; }
      renderFeedback();
    });
    root.addEventListener('submit', (e) => { if (e.target.id !== 'fbAsk') return; e.preventDefault(); FB.q = String(new FormData(e.target).get('q') || '').trim().slice(0, 120); renderFeedback(); });
    root.addEventListener('click', (e) => {
      const ch = e.target.closest('[data-fbq]'); if (ch) { FB.q = ch.dataset.fbq.slice(0, 120); renderFeedback(); return; }
      if (e.target.closest('[data-act="fbq-ai"]')) { $('#chat').hidden = false; $('#chatFab').setAttribute('aria-expanded', 'true'); ask(FB.q + T(' (about my customer feedback)', ' (मेरे ग्राहकों की राय के बारे में)'), true); return; }
      if (e.target.closest('[data-act="fbai"]')) { $('#chat').hidden = false; $('#chatFab').setAttribute('aria-expanded', 'true'); ask(T('Summarise my customer feedback and suggest 3 things to improve.', 'मेरे ग्राहकों की राय का सार बताओ और सुधार के 3 सुझाव दो।'), true); } });
  }
  const feedbackSummary = () => (FB.data ? { n: FB.data.n, positive: FB.data.pos, neutral: FB.data.neu, negative: FB.data.neg, rating_avg: FB.data.ratingAvg !== null ? +FB.data.ratingAvg.toFixed(2) : null, topics: FB.data.themes.map((x) => ({ topic: x.t.en, mentions: x.n, negative: x.neg, positive: x.pos })) } : null);

  /* ---------------- live market: weather, news, mandi prices (via our server function) ---------------- */
  const MK = { data: null, busy: false, error: '' };
  const MKP = { busy: false, res: [], error: '', places: '', items: '' };
  const defItems = () => (state.biz === 'grocery' || state.biz === 'restaurant' ? 'onion, tomato, potato' : 'onion, tomato, potato');
  function pricesCard() {
    const places = MKP.places || String(store.get('storescope.city') || ''), items = MKP.items || defItems();
    return '<div class="section-title"><h3>' + T('Price check for different places', 'अलग-अलग जगहों के भाव') + '</h3><span class="note-hand">' + T('read by AI from web pages', 'AI ने वेब पेज से पढ़े') + '</span></div>' +
      '<div class="card"><div class="frow"><label class="field">' + T('Places (up to 3, separated by commas)', 'जगहें (3 तक, कॉमा से अलग)') + '<input id="mpPlaces" maxlength="90" placeholder="Pune, Nashik, Mumbai" value="' + esc(places) + '"></label>' +
      '<label class="field">' + T('Items (up to 5)', 'चीज़ें (5 तक)') + '<input id="mpItems" maxlength="80" placeholder="onion, tomato, potato" value="' + esc(items) + '"></label>' +
      '<button class="btn btn-primary btn-sm" type="button" id="mpGo"' + (MKP.busy ? ' disabled' : '') + '>' + (MKP.busy ? T('Checking…', 'देख रहे हैं…') : T('Check prices with AI', 'AI से भाव देखें')) + '</button></div>' +
      '<p class="hint">' + T('The AI searches the web and lists only prices that a page shows, with links. These are not calculated or verified by StoreScope, so open the source before relying on a price. Only place and item names are sent.', 'AI वेब पर खोजता है और सिर्फ़ वही भाव बताता है जो किसी पेज पर दिखें, लिंक के साथ। StoreScope इन्हें न गिनता है न जाँचता है, इसलिए भरोसा करने से पहले स्रोत खोलें। सिर्फ़ जगह और चीज़ों के नाम जाते हैं।') + '</p>' +
      (MKP.error ? '<div class="error" role="alert">' + esc(MKP.error) + '</div>' : '') + '</div>' +
      MKP.res.map((r) => '<div class="card" style="margin-top:10px"><h4>' + esc(r.city) + '</h4>' + (r.text ? '<p style="white-space:pre-line">' + esc(r.text) + '</p>' + (Array.isArray(r.sources) && r.sources.length ? '<p class="small">' + T('Sources: ', 'स्रोत: ') + r.sources.map((x) => '<a href="' + esc(safeUrl(x.url)) + '" target="_blank" rel="noopener noreferrer">' + esc(x.title) + '</a>').join(' · ') + '</p>' : '') : '<p class="hint">' + esc(r.note || T('No prices found.', 'कोई भाव नहीं मिला।')) + '</p>') + '</div>').join('');
  }
  async function loadPrices(places, items) {
    MKP.busy = true; MKP.error = ''; MKP.res = []; renderMarket();
    try {
      for (const c of places) {
        const res = await fetch('/.netlify/functions/market', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ city: c, prices: true, items }) });
        if (res.status === 429) throw new Error(T('Too many checks. Please wait a minute.', 'बहुत ज़्यादा जाँच। एक मिनट रुकें।'));
        if (!res.ok) { MKP.res.push({ city: c, note: T('Not available right now.', 'अभी उपलब्ध नहीं।') }); continue; }
        MKP.res.push(await res.json()); renderMarket();
      }
    } catch (e) { MKP.error = e && e.message && !/^\d+$/.test(e.message) && e.message.length < 80 && !/fetch/i.test(e.message) ? e.message : T('Could not reach the server. This works only on the deployed site.', 'सर्वर नहीं मिला। यह सिर्फ़ चालू साइट पर चलता है।'); }
    MKP.busy = false; renderMarket();
  }
  const WX = {
    rain: { tags: ['umbrella', 'raincoat', 'rain', 'poncho', 'gumboot', 'waterproof'], icon: '🌧️' },
    heat: { tags: ['cold drink', 'juice', 'ice', 'cooler', 'fan', 'sunscreen', 'water', 'bottle', 'cap', 'lassi', 'ors', 'soda'], icon: '☀️' },
    cold: { tags: ['winter', 'jacket', 'muffler', 'sweater', 'heater', 'blanket', 'warm', 'soup', 'woollen', 'woolen', 'cap', 'glove'], icon: '🥶' },
  };
  function marketAlerts(w, m) {
    if (!w || !Array.isArray(w.days)) return [];
    const prods = Array.from(m.products.values()), out = [];
    const find = (tags) => prods.filter((p) => tags.some((t) => (p.category + ' ' + p.product).toLowerCase().includes(t)));
    const dn = (iso) => { const x = String(iso).split('-').map(Number); const t = new Date(Date.UTC(x[0], x[1] - 1, x[2])); return (lang === 'hi' ? WD_HI_SHORT : WEEKDAYS.map((n) => n.slice(0, 3)))[(t.getUTCDay() + 6) % 7] + ' ' + x[2] + ' ' + mon(x[1] - 1); };
    const kinds = [
      ['rain', w.days.filter((d) => d.rain >= 10), (ds) => T('Rain expected: ' + ds.map((d) => dn(d.date) + ' (' + Math.round(d.rain) + ' mm)').join(', '), 'बारिश का अनुमान: ' + ds.map((d) => dn(d.date) + ' (' + Math.round(d.rain) + ' mm)').join(', '))],
      ['heat', w.days.filter((d) => d.tmax >= 38), (ds) => T('Very hot days: ' + ds.map((d) => dn(d.date) + ' (' + Math.round(d.tmax) + '°C)').join(', '), 'बहुत गर्म दिन: ' + ds.map((d) => dn(d.date) + ' (' + Math.round(d.tmax) + '°C)').join(', '))],
      ['cold', w.days.filter((d) => d.tmin <= 12), (ds) => T('Cold nights: ' + ds.map((d) => dn(d.date) + ' (' + Math.round(d.tmin) + '°C)').join(', '), 'ठंडी रातें: ' + ds.map((d) => dn(d.date) + ' (' + Math.round(d.tmin) + '°C)').join(', '))],
    ];
    kinds.forEach(([k, ds, label]) => {
      if (!ds.length) return;
      const hit = find(WX[k].tags).slice(0, 4);
      out.push({ k, icon: WX[k].icon, title: label(ds), body: hit.length ? T('You stock: ', 'आपके पास है: ') + hit.map((p) => p.product + (p.stock !== null ? ' (' + T(fmt(p.stock, 0) + ' in stock', 'स्टॉक ' + fmt(p.stock, 0)) + ')' : '')).join(', ') + T('. Make sure there is enough stock and put it where people see it.', '। ध्यान रखें कि स्टॉक काफ़ी हो और सामने रखें।') : T('No matching product found in your file, so there is nothing to act on.', 'आपकी फ़ाइल में मेल खाता कोई प्रोडक्ट नहीं मिला, इसलिए कुछ करने की ज़रूरत नहीं।') });
    });
    return out;
  }
  async function loadMarket(city) {
    MK.busy = true; MK.error = ''; renderMarket();
    try {
      const res = await fetch('/.netlify/functions/market', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ city, type: state.biz, lang }) });
      if (!res.ok) throw new Error(String(res.status));
      MK.data = await res.json(); MK.at = new Date();
    } catch (e) { MK.error = T('Live data is not reachable right now. This works only after the site is deployed with its server function. Try again in a minute.', 'लाइव डेटा अभी नहीं मिल रहा। यह तभी चलता है जब साइट अपने सर्वर फ़ंक्शन के साथ डिप्लॉय हो। एक मिनट बाद फिर कोशिश करें।'); }
    MK.busy = false; renderMarket();
  }
  const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : '#'; } catch (e) { return '#'; } };
  function renderMarket() {
    const city = String(store.get('storescope.city') || ''), d = MK.data, m = state.datasets.length ? cur().m : null;
    const al = d && d.weather && m ? marketAlerts(d.weather, m) : [];
    $('#panel-market').innerHTML =
      '<div class="section-title"><h3>' + T('Live market and weather', 'लाइव बाज़ार और मौसम') + '</h3><span class="note-hand">' + T('real data from the internet', 'इंटरनेट से असली डेटा') + '</span></div>' +
      '<div class="card"><div class="frow"><label class="field">' + T('Your city', 'आपका शहर') + '<input id="mkCity" maxlength="40" placeholder="Pune" value="' + esc(city) + '"></label><button class="btn btn-primary btn-sm" type="button" id="mkGo"' + (MK.busy ? ' disabled' : '') + '>' + (MK.busy ? T('Loading…', 'लोड हो रहा…') : T('Get live updates', 'लाइव अपडेट लें')) + '</button></div>' +
      '<p class="hint">' + T('Weather forecast (Open-Meteo), news headlines (Google News) and, for grocery and restaurants, mandi prices (data.gov.in, needs a free key). Only the city name is sent, never your sales data. Forecasts can change.', 'मौसम का अनुमान (Open-Meteo), समाचार की हेडलाइन (Google News) और किराना व रेस्टोरेंट के लिए मंडी भाव (data.gov.in, मुफ़्त key चाहिए)। सिर्फ़ शहर का नाम जाता है, आपका बिक्री डेटा कभी नहीं। अनुमान बदल सकते हैं।') + '</p>' +
      (MK.error ? '<div class="error" role="alert">' + esc(MK.error) + '</div>' : '') + '</div>' +
      pricesCard() +
      (d ? '<p class="hint" style="margin-top:10px">' + T('Updated ', 'अपडेट ') + (MK.at ? MK.at.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '') + (d.weather && d.weather.city ? ' · ' + esc(d.weather.city) : '') + '</p>' +
        '<div class="section-title"><h3>' + T('Alerts for your shop', 'आपकी दुकान के लिए अलर्ट') + '</h3></div>' +
        (al.length ? al.map((a) => '<div class="alert ' + a.k + '"><span class="ic" aria-hidden="true">' + a.icon + '</span><div><b>' + esc(a.title) + '</b><p style="margin:.2em 0 0">' + esc(a.body) + '</p></div></div>').join('') : '<p class="hint">' + T('No rain, heat or cold alerts in the next 7 days.', 'अगले 7 दिन में बारिश, गर्मी या ठंड का कोई अलर्ट नहीं।') + '</p>') +
        (d.weather && d.weather.days ? '<div class="card" style="margin-top:12px"><h4>' + T('7-day forecast', '7 दिन का अनुमान') + '</h4><div class="tablewrap"><table><thead><tr><th>' + T('Date', 'तारीख़') + '</th><th>' + T('Max °C', 'ज़्यादा °C') + '</th><th>' + T('Min °C', 'कम °C') + '</th><th>' + T('Rain mm', 'बारिश mm') + '</th></tr></thead><tbody>' + d.weather.days.map((x) => '<tr><td>' + esc(fmtDate(String(x.date))) + '</td><td>' + esc(Math.round(x.tmax)) + '</td><td>' + esc(Math.round(x.tmin)) + '</td><td>' + esc(Math.round(x.rain)) + '</td></tr>').join('') + '</tbody></table></div></div>' : '') +
        (Array.isArray(d.mandi) && d.mandi.length ? '<div class="section-title"><h3>' + T('Mandi prices (₹ per quintal)', 'मंडी भाव (₹ प्रति क्विंटल)') + '</h3></div><div class="card tablewrap"><table><thead><tr><th>' + T('Commodity', 'वस्तु') + '</th><th>' + T('Market', 'मंडी') + '</th><th>' + T('Min', 'कम') + '</th><th>' + T('Modal', 'आम') + '</th><th>' + T('Max', 'ज़्यादा') + '</th><th>' + T('Date', 'तारीख़') + '</th></tr></thead><tbody>' + d.mandi.map((x) => '<tr><td>' + esc(x.commodity) + '</td><td>' + esc(x.market) + '</td><td>' + esc(x.min) + '</td><td>' + esc(x.modal) + '</td><td>' + esc(x.max) + '</td><td>' + esc(x.date) + '</td></tr>').join('') + '</tbody></table></div>' : (d.mandiNote ? '<p class="hint" style="margin-top:10px">' + esc(d.mandiNote) + '</p>' : '')) +
        (Array.isArray(d.priceNews) && d.priceNews.length ? '<div class="section-title"><h3>' + T('Price news (vegetables, mandi)', 'भाव की ख़बरें (सब्ज़ी, मंडी)') + '</h3></div><div class="card"><ul class="newslist">' + d.priceNews.map((n) => '<li><a href="' + esc(safeUrl(n.link)) + '" target="_blank" rel="noopener noreferrer">' + esc(n.title) + '</a><div class="small">' + esc(n.source || '') + ' ' + esc(n.date || '') + '</div></li>').join('') + '</ul><p class="small">' + T('Headlines from news sites, so read the article for exact prices.', 'यह समाचार साइटों की हेडलाइन हैं, सही भाव के लिए ख़बर पढ़ें।') + '</p></div>' : '') +
        '<div class="section-title"><h3>' + T('Headlines', 'ताज़ा ख़बरें') + '</h3></div><div class="card">' + (Array.isArray(d.news) && d.news.length ? '<ul class="newslist">' + d.news.slice(0, 8).map((n) => '<li><a href="' + esc(safeUrl(n.link)) + '" target="_blank" rel="noopener noreferrer">' + esc(n.title) + '</a><div class="small">' + esc(n.source || '') + ' ' + esc(n.date || '') + '</div></li>').join('') + '</ul>' : '<p class="hint">' + T('No headlines found.', 'कोई हेडलाइन नहीं मिली।') + '</p>') + '</div>' : '');
  }
  function marketEvents() {
    const root = $('#panel-market');
    root.addEventListener('click', (e) => {
      if (e.target.closest('#mpGo')) {
        const pl = $('#mpPlaces').value.split(',').map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean), it = $('#mpItems').value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
        MKP.places = $('#mpPlaces').value; MKP.items = $('#mpItems').value;
        if (!pl.length || pl.length > 3 || pl.some((x) => !/^[\p{L} .'-]{2,40}$/u.test(x))) { MKP.error = T('Type 1 to 3 place names (letters only), separated by commas.', '1 से 3 जगहों के नाम कॉमा से अलग लिखें (सिर्फ़ अक्षर)।'); return renderMarket(); }
        if (!it.length || it.length > 5 || it.some((x) => !/^[a-z ]{2,24}$/.test(x))) { MKP.error = T('Type 1 to 5 item names in English letters, separated by commas.', '1 से 5 चीज़ों के नाम अंग्रेज़ी अक्षरों में, कॉमा से अलग लिखें।'); return renderMarket(); }
        return loadPrices(pl, it);
      }
      if (!e.target.closest('#mkGo')) return;
      const c = $('#mkCity').value.trim().replace(/\s+/g, ' ');
      if (!/^[\p{L} .'-]{2,40}$/u.test(c)) { MK.error = T('Please type a city name (letters only).', 'शहर का नाम लिखें (सिर्फ़ अक्षर)।'); return renderMarket(); }
      store.set('storescope.city', c); loadMarket(c);
    });
  }




  /* ---------------- the AI helper button can be dragged anywhere ---------------- */
  (function fabDrag() {
    const fab = $('#chatFab'), chat = $('#chat'); if (!fab || !chat) return;
    let sx = 0, sy = 0, ox = 0, oy = 0, down = false, moved = false, justMoved = false;
    const clamp = (x, y) => { const w = fab.offsetWidth, h = fab.offsetHeight; return [Math.max(6, Math.min(window.innerWidth - w - 6, x)), Math.max(6, Math.min(window.innerHeight - h - 6, y))]; };
    const place = () => {
      if (fab.style.left === '') return; chat.style.right = 'auto'; chat.style.bottom = 'auto';
      const r = fab.getBoundingClientRect(), cw = Math.min(410, window.innerWidth - 24), ch = Math.min(540, window.innerHeight - 156);
      const x = Math.max(8, Math.min(window.innerWidth - cw - 8, r.right - cw)); let y = r.top > window.innerHeight / 2 ? r.top - ch - 10 : r.bottom + 10;
      y = Math.max(8, Math.min(window.innerHeight - ch - 8, y)); chat.style.left = x + 'px'; chat.style.top = y + 'px';
    };
    const setPos = (x, y) => { const p = clamp(x, y); fab.style.left = p[0] + 'px'; fab.style.top = p[1] + 'px'; fab.style.right = 'auto'; fab.style.bottom = 'auto'; place(); };
    const saved = store.get('storescope.fab'); if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') setTimeout(() => setPos(Math.min(saved.x, window.innerWidth - 100), Math.min(saved.y, window.innerHeight - 60)), 0);
    fab.style.touchAction = 'none'; fab.style.cursor = 'grab';
    fab.addEventListener('pointerdown', (e) => { if (e.button > 0) return; const r = fab.getBoundingClientRect(); sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; down = true; moved = false; try { fab.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
    fab.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (!moved && Math.hypot(dx, dy) < 6) return; moved = true; fab.style.cursor = 'grabbing'; setPos(ox + dx, oy + dy); });
    const end = () => { if (!down) return; down = false; fab.style.cursor = 'grab'; if (moved) { justMoved = true; setTimeout(() => { justMoved = false; }, 350); const r = fab.getBoundingClientRect(); store.set('storescope.fab', { x: Math.round(r.left), y: Math.round(r.top) }); } };
    fab.addEventListener('pointerup', end); fab.addEventListener('pointercancel', end);
    document.addEventListener('click', (e) => { if (justMoved && e.target.closest && e.target.closest('#chatFab')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    fab.addEventListener('click', () => setTimeout(place, 0));
    fab.addEventListener('keydown', (e) => { if (!e.shiftKey || !/^Arrow/.test(e.key)) return; e.preventDefault(); const r = fab.getBoundingClientRect(), d = 24; setPos(r.left + (e.key === 'ArrowRight' ? d : e.key === 'ArrowLeft' ? -d : 0), r.top + (e.key === 'ArrowDown' ? d : e.key === 'ArrowUp' ? -d : 0)); const q = fab.getBoundingClientRect(); store.set('storescope.fab', { x: Math.round(q.left), y: Math.round(q.top) }); });
    window.addEventListener('resize', () => { if (fab.style.left !== '') { const r = fab.getBoundingClientRect(); setPos(r.left, r.top); } });
  })();
  (function sizeHdr() { const set = () => { const h = document.querySelector('.shopfront'); if (h) document.documentElement.style.setProperty('--hdr', h.offsetHeight + 'px'); }; set(); window.addEventListener('resize', set); window.addEventListener('load', set); setTimeout(set, 600); document.addEventListener('click', () => setTimeout(set, 50)); })();

  /* ---------------- hover tips: what each button or tab is for ---------------- */
  const TIPS = [
    ['[data-tab="week"]', 'Our recommendations for this week: what to restock, what to push and what to do next, as a short to-do list.', 'इस हफ़्ते के सुझाव: क्या मँगाना है, क्या बेचना है और क्या करना है, छोटी काम की लिस्ट में।'],
    ['[data-tab="festival"]', 'The next festivals and ideas to sell more, matched with what is on your shelf.', 'अगले त्योहार और ज़्यादा बेचने के आइडिया, आपकी दुकान के माल के हिसाब से।'],
    ['[data-tab="calendar"]', 'Plan messages and emails by date. You get a reminder, check it once and send it with one tap.', 'तारीख़ के हिसाब से संदेश और ईमेल तय करें। रिमाइंडर आता है, एक बार देखकर एक टैप में भेजें।'],
    ['[data-ap]', 'Switch the analysis between day, week, month and year.', 'विश्लेषण को दिन, हफ़्ते, महीने या साल के हिसाब से बदलें।'],
    ['[data-tab="marketing"]', 'Make posts and images for social media, see what may sell next month, and plan what to post each day.', 'सोशल मीडिया के लिए पोस्ट और इमेज बनाएँ, देखें अगले महीने क्या बिक सकता है, और रोज़ क्या पोस्ट करना है प्लान करें।'],
    ['[data-mk="post"]', 'Write a caption and make a picture for your post. You can add your own text.', 'पोस्ट के लिए कैप्शन और तस्वीर बनाएँ। आप अपना टेक्स्ट भी जोड़ सकते हैं।'],
    ['[data-mk="next"]', 'Shows what may sell more or less next month, and what may grow your profit. An estimate, not a promise.', 'दिखाता है कि अगले महीने क्या ज़्यादा या कम बिक सकता है और मुनाफ़ा क्या बढ़ा सकता है। अंदाज़ा है, वादा नहीं।'],
    ['[data-mk="plan"]', 'A 7-day plan of what to post and when. You can edit it and tick what you posted.', '7 दिन का प्लान: क्या और कब पोस्ट करें। आप बदल सकते हैं और पोस्ट किए पर टिक कर सकते हैं।'],
    ['[data-tab="numbers"]', 'Your sales numbers and charts. Switch between what already happened and what may happen next.', 'आपकी बिक्री के आँकड़े और चार्ट। जो हो चुका और जो आगे हो सकता है, दोनों देख सकते हैं।'],
    ['[data-tab="orders"]', 'Your restock list: what to order from suppliers and how much.', 'माल मँगाने की लिस्ट: सप्लायर से क्या और कितना मँगाना है।'],
    ['[data-tab="khata"]', 'Your credit book. Note who owes you money and show a UPI QR to collect it.', 'आपकी उधारी की बही। किसने कितना देना है लिखें और पैसे लेने के लिए UPI QR दिखाएँ।'],
    ['#moreBtn', 'More sections: data cleaning, WhatsApp, customer feedback, market prices, your shop and info.', 'और हिस्से: डेटा सफ़ाई, WhatsApp, ग्राहक की राय, बाज़ार भाव, आपकी दुकान और जानकारी।'],
    ['[data-tab="health"]', 'Shows how your file was cleaned: what was fixed and what was left out. Open this to trust your numbers.', 'दिखाता है कि आपकी फ़ाइल कैसे साफ़ हुई: क्या ठीक हुआ और क्या छोड़ा गया। आँकड़ों पर भरोसा करने के लिए यहाँ देखें।'],
    ['[data-tab="messages"]', 'Ready-made WhatsApp messages for offers and payment reminders. You check and send them yourself.', 'ऑफ़र और पैसे की याद दिलाने के लिए तैयार WhatsApp संदेश। आप ख़ुद देखकर भेजते हैं।'],
    ['[data-tab="feedback"]', 'Upload customer reviews. The app shows what customers like and what they complain about.', 'ग्राहकों के रिव्यू अपलोड करें। ऐप दिखाता है कि उन्हें क्या पसंद है और किस बात की शिकायत है।'],
    ['[data-tab="market"]', 'Market price news, and an AI price check for different places.', 'बाज़ार भाव की ख़बरें, और अलग-अलग जगहों के भाव की AI जाँच।'],
    ['[data-tab="profile"]', 'Your shop details, team members and data settings. You can delete your online profile here.', 'आपकी दुकान की जानकारी, टीम के सदस्य और डेटा की सेटिंग। यहाँ से आप अपनी ऑनलाइन प्रोफ़ाइल हटा सकते हैं।'],
    ['[data-tab="about"]', 'Questions and answers about StoreScope, security, and how it compares with other apps.', 'StoreScope के बारे में सवाल-जवाब, सुरक्षा, और दूसरे ऐप से तुलना।'],
    ['#langEn', 'Show the app in English.', 'ऐप अंग्रेज़ी में दिखाएँ।'], ['#langHi', 'Show the app in Hindi.', 'ऐप हिंदी में दिखाएँ।'],
    ['#bizType', 'Choose your type of shop. Tips and ideas change to match it.', 'अपनी दुकान का प्रकार चुनें। सुझाव और आइडिया उसी के हिसाब से बदलते हैं।'],
    ['#themeBtn', 'Switch between light and dark look.', 'हल्का और गहरा रंग बदलें।'],
    ['#accountBtn', 'Sign in or out. You need to sign in to use your own file and the AI helper.', 'साइन इन या साइन आउट। अपनी फ़ाइल और AI हेल्पर के लिए साइन इन चाहिए।'],
    ['#reportPeriod', 'Choose a daily, weekly, monthly or yearly report.', 'रोज़, हफ़्ते, महीने या साल की रिपोर्ट चुनें।'],
    ['#printBtn', 'Opens the report you chose so you can print it or save it as a PDF.', 'चुनी हुई रिपोर्ट खोलता है ताकि आप प्रिंट करें या PDF बना लें।'],
    ['#uploadBtnTop', 'Go back and upload a different sales file.', 'वापस जाकर दूसरी बिक्री की फ़ाइल डालें।'],
    ['#listenBtn', 'Reads this page aloud.', 'यह पेज बोलकर सुनाता है।'],
    ['#chatFab', 'Ask a question about your shop. It answers only from your own data.', 'अपनी दुकान के बारे में सवाल पूछें। जवाब सिर्फ़ आपके अपने डेटा से आते हैं।'],
    ['#sampleBtn', 'Opens a made-up shop so you can see how the app works. No sign-in needed.', 'एक बनावटी दुकान खोलता है ताकि आप ऐप देख सकें। साइन इन नहीं चाहिए।'],
    ['#welcomeSignIn', 'Sign in to use your own file and the AI helper.', 'अपनी फ़ाइल और AI हेल्पर के लिए साइन इन करें।'],
    ['#drop', 'Choose your sales file here, or drop it on this box.', 'अपनी बिक्री की फ़ाइल यहाँ चुनें, या इस बॉक्स पर छोड़ें।'],
    ['[data-an="normal"]', 'Shows what already happened: revenue, profit and best products.', 'जो हो चुका वह दिखाता है: बिक्री, मुनाफ़ा और सबसे अच्छे प्रोडक्ट।'],
    ['[data-an="predictive"]', 'Estimates the next 7 days and when items will run out. Estimates, not promises.', 'अगले 7 दिन और माल कब ख़त्म होगा इसका अंदाज़ा। अंदाज़ा है, वादा नहीं।'],
    ['[data-act="exp"]', 'Downloads your cleaned data as a CSV file.', 'आपका साफ़ किया हुआ डेटा CSV फ़ाइल में डाउनलोड करता है।'],
    ['[data-act="expx"]', 'Downloads your cleaned data as an Excel file.', 'आपका साफ़ किया हुआ डेटा Excel फ़ाइल में डाउनलोड करता है।'],
    ['#orderCopy', 'Copies the order list so you can paste it into WhatsApp for your supplier.', 'ऑर्डर की लिस्ट कॉपी करता है ताकि आप सप्लायर को WhatsApp में भेज सकें।'],
    ['[data-showall]', 'Show or hide the rest of the to-do list.', 'काम की बाक़ी लिस्ट दिखाएँ या छिपाएँ।'],
    ['[data-goto="health"]', 'Opens the data check so you can see what was fixed and what was left out.', 'डेटा जाँच खोलता है ताकि आप देखें क्या ठीक हुआ और क्या छोड़ा गया।'],
  ];
  function applyTips() {
    TIPS.forEach((t) => $$(t[0]).forEach((el) => { el.dataset.tip = T(t[1], t[2]); if (el.hasAttribute('title')) el.removeAttribute('title'); }));
  }
  (function tipSetup() {
    const tip = document.createElement('div'); tip.id = 'tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true; document.body.appendChild(tip);
    let cur = null;
    const show = (el) => {
      if (!el || !el.dataset.tip) return; cur = el; tip.textContent = el.dataset.tip; tip.hidden = false;
      const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
      let x = Math.min(Math.max(8, r.left + r.width / 2 - tw / 2), window.innerWidth - tw - 8), y = r.bottom + 8;
      if (window.innerWidth >= 1000 && el.closest('#tabs')) { x = r.right + 10; y = Math.max(8, Math.min(window.innerHeight - th - 8, r.top + r.height / 2 - th / 2)); }
      if (y + th > window.innerHeight - 8) y = Math.max(8, r.top - th - 8);
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    };
    const hide = () => { cur = null; tip.hidden = true; };
    document.addEventListener('mouseover', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) show(el); else if (cur) hide(); });
    document.addEventListener('focusin', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el) show(el); });
    document.addEventListener('focusout', hide); document.addEventListener('click', hide); document.addEventListener('scroll', hide, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  })();

  /* ---------------- about: questions and answers, security comparison ---------------- */
  const FAQ = [
    ['What is StoreScope?', 'StoreScope क्या है?', 'A website that helps small shop owners understand their sales and decide what to do next. You upload a sales file, it checks and cleans the data, shows the numbers, and gives a list of actions for the week.', 'एक वेबसाइट जो छोटे दुकानदारों को अपनी बिक्री समझने और आगे क्या करना है यह तय करने में मदद करती है। आप बिक्री की फ़ाइल डालते हैं, यह डेटा जाँचकर साफ़ करती है, आँकड़े दिखाती है और हफ़्ते के काम की लिस्ट देती है।'],
    ['Who is it for?', 'यह किसके लिए है?', 'Small businesses without an analyst: retail and grocery shops, bakeries, restaurants, pharmacies, clothing and electronics shops, salons and similar. Choose your business type at the top.', 'बिना एनालिस्ट वाले छोटे व्यापार: रिटेल और किराना दुकानें, बेकरी, रेस्टोरेंट, फ़ार्मेसी, कपड़े और इलेक्ट्रॉनिक्स की दुकानें, सैलून आदि। ऊपर से अपनी दुकान का प्रकार चुनें।'],
    ['How do I know my data was cleaned?', 'मुझे कैसे पता चले कि डेटा साफ़ हुआ?', 'A green bar at the top of Plan and Hisaab says how many rows were used, fixed, removed as duplicates or left out. Press "See what was cleaned" (or open Data Safai) to see every fix and the exact rows that were left out. Nothing is guessed: unclear rows are left out and listed.', 'Plan और हिसाब के ऊपर हरी पट्टी बताती है कि कितनी लाइनें इस्तेमाल हुईं, ठीक हुईं, दोहराई होने से हटीं या छोड़ी गईं। "देखें क्या साफ़ हुआ" दबाएँ (या डेटा सफ़ाई खोलें) और हर सुधार और छोड़ी हुई लाइनें देखें। अंदाज़ा कुछ नहीं लगाया जाता: साफ़ न समझ आने वाली लाइनें छोड़कर सूची में दिखाई जाती हैं।'],
    ['What are Normal and Predictive analysis?', 'सामान्य और आगे के अंदाज़े वाला विश्लेषण क्या है?', 'On the Hisaab tab you can choose. Normal looks at sales that already happened: revenue, profit, best products. Predictive uses your past sales to estimate the next 7 days and when items will run out. Predictions are estimates, not promises.', 'हिसाब टैब में आप चुन सकते हैं। सामान्य उस बिक्री को देखता है जो हो चुकी है: बिक्री, मुनाफ़ा, सबसे अच्छे प्रोडक्ट। आगे का अंदाज़ा आपकी पिछली बिक्री से अगले 7 दिन और माल कब ख़त्म होगा यह बताता है। अंदाज़े वादे नहीं होते।'],
    ['What is the Customer Feedback tab?', 'ग्राहक की राय वाला टैब क्या है?', 'It is optional. If you have customer reviews or comments (from Google, WhatsApp or a form), put them in a CSV and upload them. The app counts what customers like, what they complain about, and which topics come up most.', 'यह वैकल्पिक है। अगर आपके पास ग्राहकों के रिव्यू या कमेंट हैं (Google, WhatsApp या फ़ॉर्म से), तो उन्हें CSV में डालकर अपलोड करें। ऐप गिनता है कि ग्राहकों को क्या पसंद है, किसकी शिकायत है और कौन से विषय सबसे ज़्यादा आते हैं।'],
    ['Which file can I upload?', 'कौन सी फ़ाइल डाल सकते हैं?', 'A CSV, Excel (.xlsx), TSV, TXT or JSON file, or a clear photo (JPG or PNG) of your sales sheet, up to 5 MB and 10,000 rows. A photo is read on your device and you check the text before it is used, because photos can be misread. It needs date, product, quantity and unit price. Unit cost, stock left, category, invoice number and a location or branch column are optional and unlock profit, stock advice and location analysis. If you add several files, the app asks whether to merge them or keep them separate.', 'CSV, Excel (.xlsx), TSV, TXT या JSON फ़ाइल, या बिक्री की शीट की साफ़ फ़ोटो (JPG या PNG), 5 MB और 10,000 पंक्तियों तक। फ़ोटो आपके डिवाइस पर पढ़ी जाती है और इस्तेमाल से पहले आप टेक्स्ट जाँचते हैं, क्योंकि फ़ोटो ग़लत पढ़ी जा सकती है। इसमें तारीख़, प्रोडक्ट, मात्रा और दाम चाहिए। लागत, बचा स्टॉक, कैटेगरी, बिल नंबर और जगह या ब्रांच का कॉलम वैकल्पिक है और इनसे मुनाफ़ा, स्टॉक की सलाह और जगह का विश्लेषण मिलता है। कई फ़ाइलें डालने पर ऐप पूछता है कि जोड़ें या अलग रखें।'],
    ['Where does my data go?', 'मेरा डेटा कहाँ जाता है?', 'Your sales file and khata stay in your own browser, on your device. They are not uploaded to our server. Only the shop profile and team list are stored online, and only if you sign in. The AI receives totals and product names, never customer names.', 'आपकी बिक्री की फ़ाइल और खाता आपके अपने ब्राउज़र में, आपके डिवाइस पर रहते हैं। ये हमारे सर्वर पर नहीं जाते। सिर्फ़ दुकान की प्रोफ़ाइल और टीम की सूची ऑनलाइन रहती है, और वह भी तभी जब आप साइन इन करें। AI को सिर्फ़ कुल आँकड़े और प्रोडक्ट के नाम मिलते हैं, ग्राहकों के नाम कभी नहीं।'],
    ['Does the AI do the calculations?', 'क्या AI हिसाब करता है?', 'No. Code does every calculation, so figures are exact. AI only explains numbers that code has already worked out, and drafts messages.', 'नहीं। हर हिसाब कोड करता है, इसलिए आँकड़े सटीक रहते हैं। AI सिर्फ़ उन आँकड़ों को समझाता है जो कोड निकाल चुका है, और संदेश के मसौदे बनाता है।'],
    ['Can the AI give a wrong number?', 'क्या AI ग़लत संख्या बता सकता है?', 'The app checks every figure in an AI answer against your data. If a figure does not match, the answer is held back and you see a safe message instead. Common questions are also answered by the app itself, with no AI. A green tag shows when every figure matched.', 'ऐप AI के जवाब की हर संख्या को आपके डेटा से मिलाता है। मेल न खाए तो जवाब रोक दिया जाता है और उसकी जगह सुरक्षित संदेश दिखता है। आम सवालों के जवाब ऐप ख़ुद देता है, बिना AI के। जब हर संख्या मेल खाए तो हरा निशान दिखता है।'],
    ['What can I ask the chatbot?', 'चैटबॉट से क्या पूछ सकते हैं?', 'Only questions about your business data: what sold most, why sales fell, what is running low, profit, the best day, where sales come from, and what to do this week. It refuses other topics such as weather or general knowledge.', 'सिर्फ़ अपने व्यापार के डेटा के सवाल: क्या सबसे ज़्यादा बिका, बिक्री क्यों गिरी, क्या कम बचा है, मुनाफ़ा, सबसे अच्छा दिन, बिक्री कहाँ से आती है, और इस हफ़्ते क्या करें। मौसम या सामान्य ज्ञान जैसे दूसरे विषयों से मना करता है।'],
    ['What is the to-do board?', 'काम की लिस्ट (to-do board) क्या है?', 'On the This week tab, the app turns its advice into cards: restock this item, put that slow item on offer, prepare for a festival. Each card shows the reason and numbers. You move cards between To do, Doing, Done and Skipped, and a bar shows your progress. Nothing happens automatically; you decide.', 'This week टैब पर ऐप अपनी सलाह को कार्ड बना देता है: यह माल मँगाओ, उस धीमे माल पर ऑफ़र दो, त्योहार की तैयारी करो। हर कार्ड में कारण और आँकड़े होते हैं। आप कार्ड को करना है, हो रहा है, हो गया और छोड़ा में खिसकाते हैं, और बार से प्रगति दिखती है। कुछ भी अपने आप नहीं होता, फ़ैसला आपका है।'],
    ['What are Khata and the UPI QR?', 'खाता और UPI QR क्या हैं?', 'Khata is a simple credit book: who owes how much and until when. For any pending amount you can show a UPI QR so the customer pays you directly. The app never touches the money. You can lock the khata with a passphrase.', 'खाता एक सीधी उधारी की बही है: किसे कितना देना है और कब तक। बाक़ी रक़म के लिए आप UPI QR दिखा सकते हैं ताकि ग्राहक सीधे आपको भुगतान करे। ऐप पैसे को छूता तक नहीं। खाते को पासफ़्रेज़ से लॉक कर सकते हैं।'],
    ['Which reports can I get?', 'कौन सी रिपोर्ट मिल सकती हैं?', 'Daily, weekly, monthly and yearly reports (the yearly one uses up to 12 months of your data). Pick one next to the Print / PDF button. Each shows revenue, profit, top products, what to do next, items to reorder and khata, compared with the previous day, week or 30 days.', 'रोज़, हफ़्ते, महीने और साल की रिपोर्ट (साल वाली में आपके 12 महीने तक का डेटा आता है)। Print / PDF बटन के पास से चुनें। हर रिपोर्ट में बिक्री, मुनाफ़ा, ऊपर के प्रोडक्ट, आगे क्या करें, मँगाने वाला माल और खाता होता है, पिछले दिन, हफ़्ते या 30 दिन से तुलना के साथ।'],
    ['Which languages work?', 'कौन सी भाषाएँ चलती हैं?', 'English and Hindi, for text and voice questions. Voice depends on your browser and works best in Chrome.', 'अंग्रेज़ी और हिंदी, लिखकर और बोलकर पूछने के लिए। बोलना आपके ब्राउज़र पर निर्भर है और Chrome में सबसे अच्छा चलता है।'],
    ['Why do I need to sign in?', 'साइन इन क्यों करना पड़ता है?', 'Anyone can try the sample shop. To analyse your own file and use the AI, you sign in. This keeps the AI from being used by the whole internet, and lets you keep a shop profile and add team members.', 'सैंपल दुकान कोई भी आज़मा सकता है। अपनी फ़ाइल का विश्लेषण और AI इस्तेमाल करने के लिए साइन इन चाहिए। इससे AI का दुरुपयोग रुकता है, और आप दुकान की प्रोफ़ाइल रख सकते हैं और टीम के सदस्य जोड़ सकते हैं।'],
    ['How do I delete my data?', 'अपना डेटा कैसे मिटाऊँ?', 'On the My shop tab, "Delete my online profile" removes your profile and team list. Reset clears the sales files and khata from this device. Your sign-in email is held by the sign-in service and the project admin removes it on request.', 'My shop टैब में "Delete my online profile" आपकी प्रोफ़ाइल और टीम की सूची हटा देता है। Reset इस डिवाइस से बिक्री की फ़ाइलें और खाता मिटा देता है। साइन-इन का ईमेल साइन-इन सेवा के पास रहता है और प्रोजेक्ट एडमिन माँगने पर हटाता है।'],
    ['What is not built yet?', 'अभी क्या नहीं बना है?', 'Only CSV and Excel files are read (not PDFs or photos). Only English and Hindi. "Where" analysis needs a location or branch column in your file. The exact mandi price table needs a government key; the AI price check reads published prices and shows its sources, but StoreScope does not verify them. Daily-level analysis depends on how much history your file has.', 'सिर्फ़ CSV और Excel फ़ाइलें पढ़ी जाती हैं (PDF या फ़ोटो नहीं)। सिर्फ़ अंग्रेज़ी और हिंदी। "कहाँ" का विश्लेषण आपकी फ़ाइल में location या branch कॉलम माँगता है। मंडी भाव की सटीक तालिका के लिए सरकारी key चाहिए; AI भाव-जाँच प्रकाशित भाव पढ़कर स्रोत दिखाती है, पर StoreScope उन्हें जाँचता नहीं। दिन के स्तर का विश्लेषण इस पर निर्भर है कि फ़ाइल में कितना इतिहास है।'],
  ];
  const CMP = [
    ['Your sales file', 'आपकी बिक्री की फ़ाइल', 'Usually uploaded and stored on the company\'s servers.', 'अक्सर कंपनी के सर्वर पर अपलोड होकर रखी जाती है।', 'Read inside your browser. It is not uploaded; it stays on your device.', 'आपके ब्राउज़र में ही पढ़ी जाती है। अपलोड नहीं होती, आपके डिवाइस पर रहती है।'],
    ['What a breach could expose', 'हैक होने पर क्या खुल सकता है', 'Every customer\'s sales files in one place.', 'सब ग्राहकों की बिक्री की फ़ाइलें एक ही जगह।', 'No sales files on the server. Only shop profiles and team lists.', 'सर्वर पर बिक्री की फ़ाइलें नहीं। सिर्फ़ दुकान की प्रोफ़ाइल और टीम की सूची।'],
    ['AI keys', 'AI की चाबियाँ', 'Sometimes placed in the app or shared widely.', 'कभी-कभी ऐप में रख दी जाती हैं या ज़्यादा लोगों में बँट जाती हैं।', 'Held only in server settings. The app also refuses a secret database key.', 'सिर्फ़ सर्वर की सेटिंग में रहती हैं। ऐप गुप्त डेटाबेस key को भी मना कर देता है।'],
    ['Who can read a shop\'s data', 'किसी दुकान का डेटा कौन पढ़ सकता है', 'Depends on the app code alone.', 'सिर्फ़ ऐप के कोड पर निर्भर।', 'Database rules (row-level security) decide, so one shop cannot read another even if the app code had a bug.', 'डेटाबेस के नियम (row-level security) तय करते हैं, इसलिए ऐप के कोड में चूक हो तब भी एक दुकान दूसरी का डेटा नहीं पढ़ सकती।'],
    ['Passwords', 'पासवर्ड', 'Varies by app.', 'ऐप के हिसाब से अलग।', 'Handled by a sign-in service that stores them hashed, never in plain text.', 'साइन-इन सेवा सँभालती है जो उन्हें hash करके रखती है, सादे पाठ में कभी नहीं।'],
    ['AI giving wrong numbers', 'AI का ग़लत संख्या बताना', 'AI often does the maths itself and can be wrong.', 'AI अक्सर ख़ुद हिसाब करता है और ग़लत हो सकता है।', 'Code does the maths. Every figure in an AI answer is checked against the data first.', 'हिसाब कोड करता है। AI के जवाब की हर संख्या पहले डेटा से मिलाई जाती है।'],
    ['Tricking the AI (prompt injection)', 'AI को चकमा देना (prompt injection)', 'Often left to the AI to resist.', 'अक्सर AI के भरोसे छोड़ा जाता है।', 'Prompts are built on the server, product names and user text are treated as data, off-topic questions are refused, and the AI can only suggest from a fixed set of actions.', 'प्रॉम्प्ट सर्वर पर बनते हैं, प्रोडक्ट के नाम और यूज़र का पाठ डेटा माना जाता है, विषय से बाहर के सवाल मना हैं, और AI सिर्फ़ तय सूची की कार्रवाइयाँ सुझा सकता है।'],
    ['Malicious files and exports', 'हानिकारक फ़ाइलें और एक्सपोर्ट', 'Rarely handled.', 'कम ही सँभाला जाता है।', 'Size and row limits, escaped text on screen, and spreadsheet formula injection blocked on export.', 'साइज़ और पंक्तियों की सीमा, स्क्रीन पर सुरक्षित पाठ, और एक्सपोर्ट में स्प्रेडशीट formula injection रोका गया है।'],
    ['Abuse and runaway cost', 'दुरुपयोग और बेक़ाबू ख़र्च', 'Often no limit.', 'अक्सर कोई सीमा नहीं।', 'Sign-in for AI, rate limits and a daily token limit.', 'AI के लिए साइन-इन, रेट लिमिट और रोज़ की token सीमा।'],
    ['Your control over your data', 'आपके डेटा पर आपका नियंत्रण', 'Deleting may need a support request.', 'हटाने के लिए सपोर्ट को कहना पड़ सकता है।', 'A "Delete my online profile" button, a retention note, a passphrase lock for the khata and a Reset button.', '"Delete my online profile" बटन, डेटा कितने समय रहता है इसका नोट, खाते का पासफ़्रेज़ लॉक और Reset बटन।'],
  ];
  const COMP_H = ['StoreScope', 'Excel / Google Sheets', 'Billing and khata apps (like Vyapar, Khatabook)', 'Dashboard tools (like Power BI, Tableau)', 'General AI chat (like ChatGPT with a file)'];
  const COMP_HH = ['StoreScope', 'Excel / Google Sheets', 'बिलिंग और खाता ऐप (जैसे Vyapar, Khatabook)', 'डैशबोर्ड टूल (जैसे Power BI, Tableau)', 'आम AI चैट (जैसे फ़ाइल के साथ ChatGPT)'];
  const COMP = [
    ['Skill needed', 'कौन सी जानकारी चाहिए', ['None. Answers in plain words, in Hindi too.', 'कुछ नहीं। सीधे शब्दों में जवाब, हिंदी में भी।'], ['Formulas and charts by hand.', 'फ़ॉर्मूला और चार्ट हाथ से।'], ['Low, but they mostly record bills and dues.', 'कम, पर ज़्यादातर बिल और उधारी दर्ज करते हैं।'], ['High: set-up and learning.', 'ज़्यादा: सेट-अप और सीखना।'], ['None, but you must ask good questions.', 'कुछ नहीं, पर अच्छे सवाल पूछने पड़ते हैं।']],
    ['Cleans messy data', 'गड़बड़ डेटा साफ़ करता है', ['Yes, automatically, with a report of every fix.', 'हाँ, अपने आप, हर सुधार की रिपोर्ट के साथ।'], ['By hand.', 'हाथ से।'], ['Not their job.', 'यह उनका काम नहीं।'], ['Needs data preparation.', 'डेटा तैयार करना पड़ता है।'], ['Sometimes, with no report of what changed.', 'कभी-कभी, बदलाव की रिपोर्ट के बिना।']],
    ['Tells you what to do this week', 'इस हफ़्ते क्या करें बताता है', ['Yes, a ranked to-do list with reasons.', 'हाँ, कारण के साथ काम की लिस्ट।'], ['No.', 'नहीं।'], ['Mostly no (reports and reminders).', 'ज़्यादातर नहीं (रिपोर्ट और याद दिलाना)।'], ['No (charts only).', 'नहीं (सिर्फ़ चार्ट)।'], ['Only if you ask.', 'सिर्फ़ पूछने पर।']],
    ['Numbers are exact and checked', 'आँकड़े सटीक और जाँचे हुए', ['Code does the maths. Every figure in an AI answer is checked.', 'हिसाब कोड करता है। AI के जवाब की हर संख्या जाँची जाती है।'], ['Exact if your formulas are right.', 'फ़ॉर्मूले सही हों तो सटीक।'], ['Exact for what they record.', 'जो दर्ज करते हैं उसके लिए सटीक।'], ['Exact once set up correctly.', 'सही सेट-अप के बाद सटीक।'], ['The AI can make arithmetic mistakes.', 'AI हिसाब में ग़लती कर सकता है।']],
    ['Khata and UPI QR', 'खाता और UPI QR', ['Simple khata with a UPI QR.', 'सरल खाता, UPI QR के साथ।'], ['No.', 'नहीं।'], ['Yes, this is their strength.', 'हाँ, यही उनकी ताक़त है।'], ['No.', 'नहीं।'], ['No.', 'नहीं।']],
    ['Where your sales file goes', 'आपकी बिक्री की फ़ाइल कहाँ जाती है', ['Stays in your browser.', 'आपके ब्राउज़र में रहती है।'], ['Your own computer or your cloud account.', 'आपके कंप्यूटर या क्लाउड अकाउंट में।'], ['The company\'s cloud.', 'कंपनी के क्लाउड में।'], ['Depends on the tool.', 'टूल पर निर्भर।'], ['Uploaded to the AI company.', 'AI कंपनी को अपलोड होती है।']],
  ];
  function renderAbout() {
    const el = $('#panel-about'); if (!el) return;
    el.innerHTML =
      '<div class="why4">' + [
        ['It shows its work', 'हिसाब दिखाता है', 'Tap "Show your work" on any number to see the steps and dates.', 'किसी भी संख्या पर "हिसाब देखें" दबाएँ, क़दम और तारीख़ें दिखेंगी।'],
        ['It cleans without guessing', 'बिना अंदाज़े के सफ़ाई', 'Unclear rows are left out and listed, never invented.', 'जो साफ़ नहीं है उसे छोड़कर लिस्ट में दिखाया जाता है, गढ़ा नहीं जाता।'],
        ['Made for Indian shops', 'भारतीय दुकानों के लिए', 'Rupees, festivals, Hindi, khata with UPI, WhatsApp drafts.', 'रुपये, त्योहार, हिंदी, UPI वाला खाता, WhatsApp संदेश।'],
        ['Your data stays with you', 'आपका डेटा आपके पास', 'Your file is read in your browser, and the app works offline.', 'फ़ाइल आपके ब्राउज़र में पढ़ी जाती है, और ऐप बिना इंटरनेट भी चलता है।']
      ].map((x) => '<div class="card why1"><h4>' + esc(T(x[0], x[1])) + '</h4><p>' + esc(T(x[2], x[3])) + '</p></div>').join('') + '</div>' +
      '<div class="section-title"><h3>' + T('About StoreScope: questions and answers', 'StoreScope के बारे में: सवाल और जवाब') + '</h3></div>' +
      '<div class="faq">' + FAQ.map((f) => '<details><summary>' + esc(T(f[0], f[1])) + '</summary><div class="ans"><p>' + esc(T(f[2], f[3])) + '</p></div></details>').join('') + '</div>' +
      '<div class="section-title" style="margin-top:22px"><h3>' + T('How StoreScope compares on security', 'सुरक्षा में StoreScope की तुलना') + '</h3></div>' +
      '<div class="card tablewrap cmpwrap"><table class="cmp"><thead><tr><th></th><th>' + T('A typical cloud analysing app', 'आम क्लाउड एनालिसिस ऐप') + '</th><th>StoreScope</th></tr></thead><tbody>' +
      CMP.map((r) => '<tr><td>' + esc(T(r[0], r[1])) + '</td><td>' + esc(T(r[2], r[3])) + '</td><td>' + esc(T(r[4], r[5])) + '</td></tr>').join('') + '</tbody></table></div>' +
      '<div class="section-title" style="margin-top:22px"><h3>' + T('How StoreScope compares with other tools', 'दूसरे टूल से StoreScope की तुलना') + '</h3></div>' +
      '<div class="card tablewrap cmpwrap"><table class="cmp"><thead><tr><th></th>' + COMP_H.map((h, i) => '<th>' + esc(T(h, COMP_HH[i])) + '</th>').join('') + '</tr></thead><tbody>' +
      COMP.map((r) => '<tr><td>' + esc(T(r[0], r[1])) + '</td>' + r.slice(2).map((c) => '<td>' + esc(T(c[0], c[1])) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
      '<p class="hint" style="margin-top:10px">' + T('Based on what these kinds of tools commonly do, not a test of each product. Billing apps are better for invoices and GST bills, and dashboard tools for very large data. StoreScope is not a billing app: use it next to one by exporting your sales and uploading the file.', 'ये इस तरह के टूल की आम बातों पर आधारित है, हर प्रोडक्ट की जाँच पर नहीं। बिल और GST बिल के लिए बिलिंग ऐप बेहतर हैं, और बहुत बड़े डेटा के लिए डैशबोर्ड टूल। StoreScope बिलिंग ऐप नहीं है: उसके साथ इस्तेमाल करें, अपनी बिक्री निकालकर फ़ाइल यहाँ डालें।') + '</p>' +
      '<p class="hint" style="margin-top:10px">' + T('The left column describes what such apps commonly do, not a specific product. StoreScope has not had an independent security test yet.', 'बाएँ कॉलम में वह है जो ऐसे ऐप आम तौर पर करते हैं, किसी ख़ास प्रोडक्ट के बारे में नहीं। StoreScope का अभी कोई स्वतंत्र सुरक्षा परीक्षण नहीं हुआ है।') + '</p>';
  }

  /* ---------------- read aloud (browser text-to-speech, English and Hindi) ---------------- */
  const TTS = { on: 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window, btn: null };
  function pickVoice() {
    const vs = TTS.on ? window.speechSynthesis.getVoices() : [];
    const want = lang === 'hi' ? ['hi-IN', 'hi'] : ['en-IN', 'en-GB', 'en-US', 'en'];
    for (const w of want) { const v = vs.find((x) => x.lang === w || x.lang.replace('_', '-').toLowerCase().startsWith(w.toLowerCase())); if (v) return v; }
    return null;
  }
  function stopSpeak() {
    if (TTS.on) window.speechSynthesis.cancel();
    if (TTS.btn) { TTS.btn.classList.remove('speaking'); if (TTS.btn.id === 'listenBtn') TTS.btn.textContent = '🔊 ' + T('Listen', 'सुनें'); else TTS.btn.textContent = '🔊'; }
    TTS.btn = null;
  }
  const cleanForSpeech = (t) => String(t).replace(/₹\s?([\d,]+(?:\.\d+)?)/g, (m, n) => n.replace(/,/g, '') + (lang === 'hi' ? ' रुपये' : ' rupees')).replace(/%/g, lang === 'hi' ? ' प्रतिशत' : ' percent').replace(/[·•▲▼✓✦＋－]/g, ' ').replace(/\s+/g, ' ').trim();
  function chunks(t) {
    const parts = t.split(/(?<=[.!?।])\s+/), out = []; let cur = '';
    parts.forEach((p) => { if ((cur + ' ' + p).length > 170 && cur) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p; });
    if (cur) out.push(cur);
    return out.flatMap((c) => (c.length > 220 ? c.match(/.{1,200}(\s|$)/g) : [c]));
  }
  function speak(text, btn) {
    if (!TTS.on) { showError(T('Your browser cannot read aloud. Try Chrome or Edge.', 'आपका ब्राउज़र पढ़कर नहीं सुना सकता। Chrome या Edge आज़माएँ।')); return; }
    const was = TTS.btn === btn; stopSpeak(); if (was) return;
    const v = pickVoice();
    if (lang === 'hi' && !v) { showError(T('No Hindi voice is installed on this device. In Chrome on Android it works by default. On a computer, add a Hindi voice in your system settings.', 'इस डिवाइस में हिन्दी आवाज़ नहीं है। Android के Chrome में यह अपने-आप चलता है। कंप्यूटर में सिस्टम सेटिंग से हिन्दी आवाज़ जोड़ें।')); return; }
    clearError();
    const list = chunks(cleanForSpeech(text).slice(0, 2500));
    if (!list.length) return;
    TTS.btn = btn; btn.classList.add('speaking'); btn.textContent = btn.id === 'listenBtn' ? '⏹ ' + T('Stop', 'रुकें') : '⏹';
    list.forEach((c, i) => {
      const u = new SpeechSynthesisUtterance(c); u.lang = v ? v.lang : (lang === 'hi' ? 'hi-IN' : 'en-IN'); if (v) u.voice = v; u.rate = 0.95;
      if (i === list.length - 1) { u.onend = stopSpeak; u.onerror = stopSpeak; }
      window.speechSynthesis.speak(u);
    });
  }
  function panelReadout() {
    const on = $('.tab.is-on'), name = on ? on.dataset.tab : 'week', d = cur();
    if (name === 'week') {
      const ins = buildInsights(d.m), acts = buildActions(d.m).slice(0, 3);
      return T('Here is your shop summary. ', 'यह आपकी दुकान का सारांश है। ') + ins.map((i) => i.title + '. ' + i.body).join(' ') + (acts.length ? T(' What to do first: ', ' सबसे पहले ये करें: ') + acts.map((a) => a.title + '. ' + a.why).join(' ') : '');
    }
    const el = $('#panel-' + name).cloneNode(true);
    el.querySelectorAll('button,input,select,textarea,svg,canvas,script,style,.srcli,details,table,.qrbox').forEach((n) => n.remove());
    return el.textContent;
  }
  $('#listenBtn').addEventListener('click', (e) => speak(panelReadout(), e.currentTarget));
  $('#chatLog').addEventListener('click', (e) => {
    const b = e.target.closest('.spk'); if (!b) return;
    const m = b.closest('.msg').cloneNode(true); m.querySelectorAll('.spk,.src').forEach((n) => n.remove());
    speak(m.textContent, b);
  });
  if (TTS.on) { window.speechSynthesis.onvoiceschanged = () => {}; window.speechSynthesis.getVoices(); }
  window.addEventListener('pagehide', stopSpeak);

  /* ---------------- cleaning preview: approve the fixes first ---------------- */
  const needsReview = (d) => { const s = d.clean.stats; return s.dateFixed + s.nameFixed + s.duplicates > 0 || d.clean.excluded.length > 0; };
  function reviewHtml(d) {
    const c = d.clean, st = c.stats, ex = c.examples || { date: [], name: [] };
    const q = (v) => '“' + esc(String(v)) + '”';
    const eg = (arr) => (arr.length ? '<div class="small">' + T('For example: ', 'जैसे: ') + arr.map((p) => q(p[0]) + ' → ' + q(p[1])).join(' · ') + '</div>' : '');
    const fixRow = (label, n, extra) => (n ? '<li><span>' + esc(label) + extra + '</span><strong>' + n + '</strong></li>' : '');
    const left = [[T('Quantity missing', 'मात्रा नहीं लिखी'), st.missingQty], [T('Price missing', 'दाम नहीं लिखा'), st.missingPrice], [T('Zero or negative quantity or price', 'मात्रा या दाम शून्य या माइनस'), st.nonPositive], [T('Date missing or not understood', 'तारीख़ नहीं है या समझ नहीं आई'), st.badDate], [T('Product name missing', 'प्रोडक्ट का नाम नहीं है'), st.missingProduct]].filter((x) => x[1]);
    const fixes = fixRow(T('Dates in a different format, standardised', 'अलग फ़ॉर्मैट की तारीख़ें, एक जैसी कीं'), st.dateFixed, eg(ex.date)) + fixRow(T('Product names with different spelling or spacing, merged', 'अलग स्पेलिंग या स्पेस वाले प्रोडक्ट नाम, एक किए'), st.nameFixed, eg(ex.name)) + fixRow(T('Duplicate rows removed', 'दोहराई हुई लाइनें हटाईं'), st.duplicates, '');
    const rows = c.excluded.slice(0, 5).map((x) => '<tr><td>' + x.row + '</td><td style="text-align:left;white-space:normal">' + esc(T(x.reason[0], x.reason[1])) + '</td><td>' + esc(x.raw.product == null ? '' : x.raw.product) + '</td></tr>').join('');
    return '<p class="small">' + T('Nothing has been changed yet, and your original file is never edited. This is what StoreScope will do with <b>' + esc(d.name) + '</b>:', 'अभी कुछ बदला नहीं है, और आपकी असली फ़ाइल कभी नहीं बदलती। <b>' + esc(d.name) + '</b> के साथ StoreScope ये करेगा:') + '</p>' +
      '<div class="rv-sum"><b>' + c.used.length.toLocaleString('en-IN') + '</b> ' + T('of', 'में से') + ' <b>' + st.total.toLocaleString('en-IN') + '</b> ' + T('rows will be used (' + c.healthAfter + '% usable)', 'लाइनें इस्तेमाल होंगी (' + c.healthAfter + '% सही)') + '</div>' +
      (fixes ? '<h4>' + T('Safe fixes', 'सुरक्षित सुधार') + '</h4><ul class="fixlist">' + fixes + '</ul>' : '') +
      (left.length ? '<h4>' + T('Left out, never guessed', 'छोड़ दिया, अंदाज़ा नहीं लगाया') + '</h4><ul class="fixlist">' + left.map((a) => '<li><span>' + esc(a[0]) + '</span><strong>' + a[1] + '</strong></li>').join('') + '</ul>' +
        '<div class="tablewrap"><table><thead><tr><th>' + T('Row', 'लाइन') + '</th><th>' + T('Why', 'क्यों') + '</th><th>' + T('Product', 'प्रोडक्ट') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + (c.excluded.length > 5 ? '<p class="small">' + T('…and ' + (c.excluded.length - 5) + ' more. You can see all of them in the Data check tab after you approve.', '…और ' + (c.excluded.length - 5) + ' लाइनें। मंज़ूरी के बाद "डेटा जाँच" टैब में सब दिखेंगी।') + '</p>' : '') : '') +
      (c.dedupeSkipped ? '<p class="small">' + T('No invoice_no column, so duplicates were not checked.', 'invoice_no कॉलम नहीं है, इसलिए दोहराई लाइनें नहीं जाँची गईं।') + '</p>' : '');
  }
  function askReview(d) {
    return new Promise((resolve) => {
      const dlg = $('#reviewDialog');
      $('#reviewTitle').textContent = T('Check the fixes before we use this file', 'फ़ाइल इस्तेमाल करने से पहले सुधार देख लें');
      $('#reviewBody').innerHTML = reviewHtml(d);
      $('#reviewOk').textContent = T('Approve and continue', 'मंज़ूर करें और आगे बढ़ें');
      $('#reviewNo').textContent = T('Cancel', 'रद्द करें');
      dlg.addEventListener('close', () => resolve(dlg.returnValue === 'approve'), { once: true });
      dlg.returnValue = '';
      dlg.showModal();
    });
  }
  async function reviewAndLoad(list) {
    for (const d of list) { if (needsReview(d) && !(await askReview(d))) return false; }
    loadDatasets(list); return true;
  }

  /* ---------------- next 7 days: a labelled estimate ---------------- */
  function forecast(m) {
    if (!m.daily || m.span < 28) return null;
    const wk = [];
    for (let i = 0; i < 4; i++) { let t = 0; for (let day = m.maxDay - 6 - 7 * i; day <= m.maxDay - 7 * i; day++) t += m.daily.get(day) || 0; wk.push(t); }
    const mean = wk.reduce((a, b) => a + b, 0) / 4;
    if (!(mean > 0)) return null;
    const prods = Array.from(m.products.values()).filter((p) => p.u30 > 0).sort((a, b) => b.u30 - a.u30).slice(0, 5).map((p) => {
      const expect = Math.round(p.avg30 * 7);
      return { product: p.product, expect, stock: p.stock, short: p.stock !== null && p.stock < expect };
    });
    return { mean, lo: Math.min.apply(null, wk), hi: Math.max.apply(null, wk), wk, prods };
  }
  function forecastHtml(m) {
    const f = forecast(m);
    const head = '<div class="section-title"><h3>' + T('Next 7 days', 'अगले 7 दिन') + '</h3><span class="note-hand">' + T('an estimate, not a promise', 'अंदाज़ा है, पक्का वादा नहीं') + '</span></div>';
    if (!f) return head + '<div class="card"><p class="small">' + T('An estimate needs at least 4 weeks of sales in your file. Add more days and it will appear here.', 'अंदाज़े के लिए फ़ाइल में कम से कम 4 हफ़्ते की बिक्री चाहिए। ज़्यादा दिन जोड़ें, यहाँ दिखेगा।') + '</p></div>';
    return head + '<div class="card fcast"><div class="r-label">' + T('Expected sales', 'अनुमानित बिक्री') + '</div><div class="r-val">' + inr(f.mean) + '</div>' +
      '<p class="small">' + T('Likely between ' + inr(f.lo) + ' and ' + inr(f.hi) + ', the lowest and highest of your last 4 weeks.', 'करीब ' + inr(f.lo) + ' से ' + inr(f.hi) + ' के बीच, यानी पिछले 4 हफ़्तों का सबसे कम और सबसे ज़्यादा।') + '</p>' +
      '<ul class="fixlist">' + f.prods.map((p) => '<li><span>' + esc(p.product) + ': ' + T('may sell about ' + fmt(p.expect, 0) + (p.stock !== null ? ', you have ' + fmt(p.stock, 0) : ''), 'करीब ' + fmt(p.expect, 0) + ' बिक सकते हैं' + (p.stock !== null ? ', आपके पास ' + fmt(p.stock, 0) : '')) + '</span><strong class="' + (p.short ? 'low' : '') + '">' + (p.short ? T('may run short', 'कम पड़ सकता है') : p.stock !== null ? T('enough', 'काफ़ी') : '') + '</strong></li>').join('') + '</ul>' +
      '<details><summary>' + T('Show your work', 'हिसाब देखें') + '</summary><ul><li>' + T('Sales in each of the last 4 weeks: ', 'पिछले 4 हफ़्तों की बिक्री: ') + f.wk.slice().reverse().map(inr).join(', ') + '</li><li>' + T('Expected = their average = ', 'अनुमान = इनका औसत = ') + inr(f.mean) + '</li><li>' + T('Units per product = average daily units in the last 30 days × 7', 'हर प्रोडक्ट के पीस = पिछले 30 दिन की रोज़ की औसत × 7') + '</li></ul><p class="note">' + T('Festivals, weather, price changes and stock-outs can change this. Use it to plan, not to promise.', 'त्योहार, मौसम, दाम में बदलाव और स्टॉक ख़त्म होना इसे बदल सकते हैं। योजना बनाने के लिए इस्तेमाल करें, वादे के लिए नहीं।') + '</p></details></div>';
  }

  /* ---------------- shop profile, GST number, team (login) ---------------- */
  const PK = 'storescope.profile.v1';
  const GST_CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function gstCheck(raw) {
    const g = String(raw || '').toUpperCase().replace(/\s/g, '');
    if (!g) return { ok: true, empty: true, g: '' };
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return { ok: false, g };
    const sc = +g.slice(0, 2);
    if (!((sc >= 1 && sc <= 38) || sc === 97 || sc === 99)) return { ok: false, g };
    let sum = 0;
    for (let i = 0; i < 14; i++) { const p = GST_CH.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2); sum += Math.floor(p / 36) + (p % 36); }
    return { ok: GST_CH[(36 - (sum % 36)) % 36] === g[14], g };
  }
  const profile = () => Object.assign({ gstin: '', city: '', phone: '', address: '' }, store.get(PK) || {});
  let pfMsg = { text: '', bad: false }, pfDraft = null, syncedShop = '';
  const AUTH = () => (window.SSAuth && window.SSAuth.enabled ? window.SSAuth : null);
  function syncFromCloud() {
    const A = AUTH(), s = A ? A.shop() : null;
    if (!s || syncedShop === s.id + '|' + s.updated_at) return;
    syncedShop = s.id + '|' + s.updated_at;
    store.set('storescope.shop', s.name || ''); store.set('storescope.upi', s.upi_id || '');
    store.set(PK, { gstin: s.gstin || '', city: s.city || '', phone: s.phone || '', address: s.address || '' });
    if (s.biz_type && BIZ[s.biz_type] && s.biz_type !== state.biz) {
      state.biz = s.biz_type; try { localStorage.setItem('storescope.biz', state.biz); } catch (e) { /* storage unavailable */ }
      fillBiz(); if (state.datasets.length) { resetChat(); renderAll(); }
    }
  }
  const ROLE = { manager: ['Manager', 'मैनेजर'], staff: ['Staff', 'स्टाफ़'] };
  function renderProfile() {
    const pf = profile(), A = AUTH(), user = A ? A.user() : null, cloud = A ? A.shop() : null, owner = A ? A.isOwner() : false;
    const msg = pfMsg, dr = pfDraft || {}; pfMsg = { text: '', bad: false };
    const dv = (k, v) => (dr[k] !== undefined ? dr[k] : v);
    const note = (m) => (m.text ? '<p class="authmsg ' + (m.bad ? 'bad' : 'ok') + '" role="status">' + esc(m.text) + '</p>' : '');
    const fld = (label, name, val, extra) => '<label class="field">' + label + '<input name="' + name + '" value="' + esc(val) + '" ' + (extra || '') + '></label>';
    let acct = '';
    if (A) {
      if (!user) acct = '<p>' + T('Sign in to save your shop profile online and add your team. Your sales files are never uploaded.', 'दुकान की प्रोफ़ाइल ऑनलाइन सेव करने और टीम जोड़ने के लिए साइन इन करें। आपकी बिक्री की फ़ाइलें कभी अपलोड नहीं होतीं।') + '</p><div class="btnrow"><button type="button" class="btn btn-primary btn-sm" data-pf="login">' + T('Sign in or create account', 'साइन इन या अकाउंट बनाएँ') + '</button></div>';
      else {
        acct = '<p class="small">' + T('Signed in as ', 'साइन इन: ') + '<b>' + esc(user.email) + '</b></p>';
        if (!cloud) acct += '<p>' + T('Fill in your shop details and press Save. That creates your online profile.', 'अपनी दुकान की जानकारी भरकर "सेव करें" दबाएँ। इससे आपकी ऑनलाइन प्रोफ़ाइल बन जाएगी।') + '</p>';
        else {
          acct += '<p class="small">' + (owner ? T('You are the owner of ', 'आप इस दुकान के मालिक हैं: ') : T('You are a team member of ', 'आप इस दुकान की टीम में हैं: ')) + '<b>' + esc(cloud.name) + '</b></p>' +
            '<h4 style="margin-top:12px">' + T('Team', 'टीम') + '</h4>' +
            '<ul class="fixlist">' + (A.members().length ? A.members().map((mm) => '<li><span>' + esc(mm.email) + ' · ' + esc(T(ROLE[mm.role][0], ROLE[mm.role][1])) + '</span>' + (owner ? '<button type="button" class="btn btn-ghost btn-sm" data-pf="rm" data-id="' + esc(mm.id) + '">' + T('Remove', 'हटाएँ') + '</button>' : '') + '</li>').join('') : '<li><span>' + T('No team members yet.', 'अभी कोई टीम सदस्य नहीं।') + '</span></li>') + '</ul>';
          if (owner) acct += '<form id="pfTeam" autocomplete="off"><div class="frow"><label class="field">' + T('Team member email', 'टीम सदस्य का ईमेल') + '<input name="email" type="email" maxlength="120" required></label><label class="field">' + T('Role', 'भूमिका') + '<select name="role"><option value="staff">' + T('Staff', 'स्टाफ़') + '</option><option value="manager">' + T('Manager', 'मैनेजर') + '</option></select></label><button class="btn btn-primary btn-sm" type="submit">' + T('Add to team', 'टीम में जोड़ें') + '</button></div></form>' +
            '<p class="hint">' + T('They must create an account with this same email and confirm it. After that they see this shop profile. Sales files and khata stay on each device.', 'उन्हें इसी ईमेल से अकाउंट बनाकर उसे कन्फ़र्म करना होगा। फिर उन्हें यह दुकान की प्रोफ़ाइल दिखेगी। बिक्री की फ़ाइलें और खाता हर डिवाइस पर अलग रहते हैं।') + '</p>';
        }
      }
    }
    $('#panel-profile').innerHTML =
      '<div class="section-title"><h3>' + T('My shop', 'मेरी दुकान') + '</h3><span class="note-hand">' + T('saved on this device' + (user && cloud ? ' and online' : ''), 'इस डिवाइस पर सेव' + (user && cloud ? ' और ऑनलाइन' : '')) + '</span></div>' +
      '<div class="card"><form id="pfForm" autocomplete="off"><div class="frow">' +
      fld(T('Shop name', 'दुकान का नाम'), 'name', dv('name', shopName()), 'maxlength="60" required') +
      fld(T('GST number (GSTIN, optional)', 'GST नंबर (GSTIN, ज़रूरी नहीं)'), 'gstin', dv('gstin', pf.gstin), 'maxlength="15" placeholder="27AAPFU0939F1ZV" autocapitalize="characters" spellcheck="false"') +
      fld(T('City', 'शहर'), 'city', dv('city', pf.city), 'maxlength="60"') +
      fld(T('Shop phone (10 digits)', 'दुकान का फ़ोन (10 अंक)'), 'phone', dv('phone', pf.phone), 'inputmode="numeric" maxlength="14"') +
      fld(T('Your UPI ID', 'आपकी UPI ID'), 'upi', dv('upi', upiId()), 'maxlength="70" placeholder="name@bank"') +
      '<label class="field">' + T('Business type', 'दुकान का प्रकार') + '<select name="biz">' + Object.keys(BIZ).map((k) => '<option value="' + k + '"' + (k === dv('biz', state.biz) ? ' selected' : '') + '>' + esc(T(BIZ[k].en, BIZ[k].hi)) + '</option>').join('') + '</select></label>' +
      '</div><label class="field" style="margin-top:10px">' + T('Address (optional)', 'पता (ज़रूरी नहीं)') + '<input name="address" maxlength="200" value="' + esc(dv('address', pf.address)) + '"></label>' +
      '<div class="btnrow"><button class="btn btn-primary" type="submit">' + T('Save', 'सेव करें') + '</button></div>' + note(msg) + '</form>' +
      '<p class="hint">' + T('The GST number is checked for the right pattern and check-letter, which catches typing mistakes. It cannot confirm the number is registered, and StoreScope does not file GST or make tax invoices. It appears on your printed report.', 'GST नंबर का सही पैटर्न और आख़िरी चेक-अक्षर जाँचा जाता है, जिससे टाइपिंग की ग़लती पकड़ी जाती है। यह पक्का नहीं करता कि नंबर रजिस्टर्ड है, और StoreScope GST नहीं भरता और टैक्स इनवॉइस नहीं बनाता। यह आपकी प्रिंट रिपोर्ट में दिखता है।') + '</p></div>' +
      (A ? '<div class="section-title"><h3>' + T('Account and team', 'अकाउंट और टीम') + '</h3></div><div class="card">' + acct + '</div>' : '<p class="hint" style="margin-top:12px">' + T('Online login is not switched on for this site yet. Everything here is saved on this device only.', 'इस साइट पर ऑनलाइन लॉगिन अभी चालू नहीं है। यहाँ सब कुछ सिर्फ़ इसी डिवाइस पर सेव होता है।') + '</p>');
    const dataCard = '<div class="card" style="margin-top:14px"><h4>' + T('Your data and how long we keep it', 'आपका डेटा और हम इसे कितने समय रखते हैं') + '</h4><ul class="fixlist">' +
      '<li><span><b>' + T('Sales files and khata:', 'बिक्री फ़ाइलें और खाता:') + '</b> ' + T('stay on this device only. They are kept until you use "Reset my saved work" (or clear the browser data). We never receive them.', 'सिर्फ़ इस डिवाइस पर रहते हैं। "सेव किया काम मिटाएँ" दबाने (या ब्राउज़र डेटा मिटाने) तक रहते हैं। हमें ये कभी नहीं मिलते।') + '</span></li>' +
      '<li><span><b>' + T('Online shop profile and team:', 'ऑनलाइन दुकान प्रोफ़ाइल और टीम:') + '</b> ' + T('kept until you delete it with the button below.', 'नीचे दिए बटन से मिटाने तक रहती है।') + '</span></li>' +
      '<li><span><b>' + T('AI questions:', 'AI के सवाल:') + '</b> ' + T('we do not store them. Only summary figures are sent to the AI service, which has its own retention rules. We only keep a count of tokens used, with no question text.', 'हम इन्हें सेव नहीं करते। AI सेवा को सिर्फ़ सार आँकड़े जाते हैं, जिसके अपने नियम हैं। हम सिर्फ़ इस्तेमाल हुए टोकन की गिनती रखते हैं, सवाल का पाठ नहीं।') + '</span></li>' +
      '<li><span><b>' + T('Sign-in account:', 'साइन-इन अकाउंट:') + '</b> ' + T('your email stays with the sign-in service. To remove it too, ask the project admin to delete the user.', 'आपका ईमेल साइन-इन सेवा में रहता है। उसे भी हटवाने के लिए प्रोजेक्ट एडमिन से यूज़र मिटाने को कहें।') + '</span></li></ul>' +
      (user && cloud && owner ? '<button type="button" class="btn btn-ghost btn-sm" data-pf="delshop">🗑 ' + T('Delete my online profile', 'मेरी ऑनलाइन प्रोफ़ाइल मिटाएँ') + '</button>' : '') + '</div>';
    $('#panel-profile').insertAdjacentHTML('beforeend', dataCard);
  }
  async function saveProfile(form) {
    const f = new FormData(form), name = String(f.get('name') || '').trim().replace(/\s+/g, ' ').slice(0, 60), gst = gstCheck(f.get('gstin'));
    const phone = String(f.get('phone') || '').trim(), upi = String(f.get('upi') || '').trim(), city = String(f.get('city') || '').trim().slice(0, 60), address = String(f.get('address') || '').trim().slice(0, 200), biz = String(f.get('biz') || '');
    const bad = (t) => { pfMsg = { text: t, bad: true }; pfDraft = { name: String(f.get('name') || ''), gstin: String(f.get('gstin') || ''), city: String(f.get('city') || ''), phone, upi, address: String(f.get('address') || ''), biz }; renderProfile(); };
    if (!name) return bad(T('Please enter your shop name.', 'दुकान का नाम लिखें।'));
    if (!gst.ok) return bad(T('This GST number does not look right. It has 15 characters, like 27AAPFU0939F1ZV. Please check each letter and digit.', 'यह GST नंबर सही नहीं लगता। इसमें 15 अक्षर होते हैं, जैसे 27AAPFU0939F1ZV। हर अक्षर और अंक जाँचें।'));
    if (phone && !phone10(phone)) return bad(T('Phone should be a 10-digit Indian mobile number, or leave it empty.', 'फ़ोन 10 अंकों का भारतीय मोबाइल नंबर होना चाहिए, या ख़ाली छोड़ें।'));
    if (upi && !goodUpi(upi)) return bad(T('That UPI ID does not look right. Example: name@bank', 'यह UPI ID सही नहीं लगती। उदाहरण: name@bank'));
    if (!BIZ[biz]) return bad(T('Please choose a business type.', 'दुकान का प्रकार चुनें।'));
    pfDraft = null;
    store.set('storescope.shop', name); store.set('storescope.upi', upi); store.set(PK, { gstin: gst.g, city, phone: phone ? phone10(phone) : '', address });
    const bizChanged = biz !== state.biz;
    if (bizChanged) { state.biz = biz; try { localStorage.setItem('storescope.biz', biz); } catch (e) { /* storage unavailable */ } fillBiz(); }
    let text = T('Saved on this device.', 'इस डिवाइस पर सेव हो गया।'), isBad = false;
    const A = AUTH();
    if (A && A.user() && (!A.shop() || A.isOwner())) {
      try { await A.saveShop({ name, gstin: gst.g, city, phone: phone ? phone10(phone) : '', address, biz_type: biz, upi_id: upi }); text = T('Saved on this device and online.', 'इस डिवाइस पर और ऑनलाइन सेव हो गया।'); }
      catch (er) { text = T('Saved on this device, but not online: ', 'इस डिवाइस पर सेव हुआ, पर ऑनलाइन नहीं: ') + A.friendly(er); isBad = true; }
    } else if (A && A.user() && A.shop()) text = T('Saved on this device. Only the owner can change the online profile.', 'इस डिवाइस पर सेव हो गया। ऑनलाइन प्रोफ़ाइल सिर्फ़ मालिक बदल सकता है।');
    pfMsg = { text, bad: isBad };
    if (bizChanged && state.datasets.length) { resetChat(); renderAll(); showTab('profile'); } else renderProfile();
  }
  function profileEvents() {
    const root = $('#panel-profile');
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-pf="delshop"]'); if (!b) return;
      const A = AUTH(); if (!A || !A.isOwner()) return;
      if (!window.confirm(T('Delete your online shop profile and team list? Your sales files and khata on this device are not affected. This cannot be undone.', 'अपनी ऑनलाइन दुकान प्रोफ़ाइल और टीम सूची मिटाएँ? इस डिवाइस की बिक्री फ़ाइलें और खाता नहीं मिटेंगे। यह वापस नहीं हो सकता।'))) return;
      try { await A.deleteShop(); pfMsg = { text: T('Your online profile and team list were deleted.', 'आपकी ऑनलाइन प्रोफ़ाइल और टीम सूची मिटा दी गई।'), bad: false }; }
      catch (er) { pfMsg = { text: A.friendly(er), bad: true }; }
      renderProfile();
    });
    root.addEventListener('input', (e) => { if (e.target.name === 'gstin') { const v = e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15); if (v !== e.target.value) e.target.value = v; } });
    root.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (e.target.id === 'pfForm') return saveProfile(e.target);
      if (e.target.id === 'pfTeam') {
        const f = new FormData(e.target), A = AUTH(); if (!A) return;
        try { await A.addMember(String(f.get('email') || ''), String(f.get('role') || 'staff')); pfMsg = { text: T('Added to the team.', 'टीम में जोड़ दिया।'), bad: false }; }
        catch (er) { pfMsg = { text: A.friendly(er), bad: true }; }
        renderProfile();
        const m = $('#panel-profile .authmsg'); if (m) m.scrollIntoView({ block: 'nearest' });
      }
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-pf]'); if (!b) return;
      if (b.dataset.pf === 'login') { const a = $('#accountBtn'); if (a) a.click(); return; }
      if (b.dataset.pf === 'rm' && window.confirm(T('Remove this person from the team?', 'इस व्यक्ति को टीम से हटाएँ?'))) {
        const A = AUTH(); if (!A) return;
        try { await A.removeMember(b.dataset.id); } catch (er) { pfMsg = { text: A.friendly(er), bad: true }; }
        renderProfile();
      }
    });
    if (window.SSAuth) window.SSAuth.onChange(() => { syncFromCloud(); if (state.datasets.length) renderProfile(); });
  }

  /* ---------------- approve-first assistant: it suggests, you approve, code does it ---------------- */
  const AGK = 'storescope.agentlog.v1';
  const AG = { plan: null, via: '', busy: false, cands: [], state: {}, out: {}, err: '' };
  function agentCandidates() {
    const m = cur().m, today = todayIso(), out = [], ord = orderRows(m);
    if (ord.length) out.push({ id: 'order', kind: 'order_list', score: 70 + Math.min(20, ord.length), label: T('Make a supplier order list (' + ord.length + ' items low on stock)', 'सप्लायर की ऑर्डर लिस्ट बनाएँ (' + ord.length + ' चीज़ों का स्टॉक कम)'), why: T('Some items may run out soon.', 'कुछ चीज़ें जल्दी ख़त्म हो सकती हैं।'), ai: { label: 'Make a supplier order list', detail: ord.length + ' items are low on stock, for example ' + ord.slice(0, 3).map((r) => r.product + ' (' + fmt(r.cover) + ' days left)').join(', ') } });
    khList().filter((e) => pending(e) > 0 && e.due && e.due < today).sort((a, b) => pending(b) - pending(a)).slice(0, 3).forEach((e, i) => {
      const late = daysBetween(e.due, today);
      out.push({ id: 'rem-' + e.id, kind: 'remind', ref: e.id, score: 80 + Math.min(15, late / 2) - i, label: T('Remind ' + e.name + ' about ' + inr(pending(e)) + ' (' + late + ' days overdue)', e.name + ' को ' + inr(pending(e)) + ' की याद दिलाएँ (' + late + ' दिन की देरी)'), why: T('This payment is already overdue.', 'यह पैसा देरी से बाक़ी है।'), ai: { label: 'Remind a customer about an overdue khata payment', detail: inr(pending(e)) + ' is ' + late + ' days overdue' } });
    });
    const saved = store.get(statusKey()) || {};
    buildActions(m).filter((a) => a.type !== 'Reorder' && (!STATUSES.includes(saved[a.id]) || saved[a.id] === 'New')).slice(0, 3).forEach((a, i) => {
      out.push({ id: 'act-' + i, kind: 'start_action', ref: a.id, score: 40 + a.prio * 8, label: T('Start: ', 'शुरू करें: ') + a.title, why: a.why, ai: { label: a.title.slice(0, 110), detail: a.why.slice(0, 150) } });
    });
    return out;
  }
  const agentLocalPlan = (cands) => cands.slice().sort((a, b) => b.score - a.score).slice(0, 4).map((c) => ({ id: c.id, why: c.why }));
  async function agentPlan() {
    if (AG.busy) return;
    AG.busy = true; AG.err = ''; AG.plan = null; AG.state = {}; AG.out = {}; AG.via = ''; renderAgent();
    const cands = agentCandidates(); AG.cands = cands;
    let plan = null;
    if (cands.length) {
      try {
        const headers = { 'Content-Type': 'application/json' }, tk = window.SSAuth && window.SSAuth.token();
        if (tk) headers.Authorization = 'Bearer ' + tk;
        const res = await fetch('/.netlify/functions/chat', { method: 'POST', headers, body: JSON.stringify({ task: 'agent', lang, summary: summary(), candidates: cands.map((c) => Object.assign({ id: c.id, kind: c.kind }, c.ai)) }) });
        if (res.status === 401) AG.err = T('Sign in to use the AI planner. Showing a simple plan instead.', 'AI प्लानर के लिए साइन इन करें। अभी सादी योजना दिखा रहे हैं।');
        else if (res.ok) {
          const j = await res.json(), ids = new Set(cands.map((c) => c.id)), seen = new Set();
          const p = (Array.isArray(j.plan) ? j.plan : []).filter((x) => x && ids.has(x.id) && !seen.has(x.id) && seen.add(x.id)).slice(0, 4).map((x) => ({ id: x.id, why: String(x.why || '').slice(0, 160) }));
          if (p.length) { plan = p; AG.via = String(j.via || 'AI').slice(0, 20); }
        }
      } catch (e) { /* AI not reachable: use the simple plan */ }
    }
    AG.plan = plan || agentLocalPlan(cands); AG.busy = false; renderAgent();
  }
  function agentRun(id) {
    const c = AG.cands.find((x) => x.id === id); if (!c || AG.state[id]) return;
    AG.state[id] = 'done';
    if (c.kind === 'remind') { const e = khList().find((x) => x.id === c.ref); if (e) AG.out[id] = { text: khMsg(e), wa: waLink(khMsg(e), phone10(e.phone)) }; }
    else if (c.kind === 'order_list') { const t = orderText(); AG.out[id] = { text: t, wa: waLink(t), tab: 'orders' }; }
    else if (c.kind === 'start_action') { const s = store.get(statusKey()) || {}; s[c.ref] = 'In progress'; store.set(statusKey(), s); renderBoard(); AG.out[id] = { note: T('Moved to "Doing" on your to-do board.', 'काम की लिस्ट में "हो रहा है" में रख दिया।') }; }
    const log = store.get(AGK); const arr = Array.isArray(log) ? log : [];
    arr.push({ t: todayIso(), l: c.label.slice(0, 120) }); store.set(AGK, arr.slice(-20));
    renderAgent();
  }
  function renderAgent() {
    const box = $('#agentBox'); if (!box) return;
    const log = (Array.isArray(store.get(AGK)) ? store.get(AGK) : []).slice(-3).reverse();
    const item = (p) => {
      const c = AG.cands.find((x) => x.id === p.id); if (!c) return '';
      const st = AG.state[p.id], o = AG.out[p.id];
      return '<li class="agstep' + (st ? ' is-' + st : '') + '"><div><b>' + esc(c.label) + '</b><div class="small">' + esc(p.why || c.why) + '</div></div>' +
        (st === 'done' ? '<div class="agout"><span class="chipx">✓ ' + T('Approved', 'मंज़ूर') + '</span>' + (o && o.text ? '<textarea readonly rows="4">' + esc(o.text) + '</textarea><div class="btnrow"><a class="btn btn-primary btn-sm" target="_blank" rel="noopener noreferrer" href="' + esc(o.wa) + '">' + T('Open in WhatsApp', 'WhatsApp में खोलें') + '</a><button type="button" class="btn btn-ghost btn-sm" data-ag="copy" data-id="' + esc(p.id) + '">' + T('Copy', 'कॉपी करें') + '</button>' + (o.tab ? '<button type="button" class="btn btn-ghost btn-sm" data-ag="goto" data-tab="' + esc(o.tab) + '">' + T('Edit quantities', 'मात्रा बदलें') + '</button>' : '') + '</div><p class="hint">' + T('Nothing is sent until you press send in WhatsApp.', 'जब तक आप WhatsApp में भेजें नहीं दबाते, कुछ नहीं भेजा जाता।') + '</p>' : '') + (o && o.note ? '<span class="small"> ' + esc(o.note) + '</span>' : '') + '</div>'
          : st === 'skip' ? '<div class="agout"><span class="chipx">' + T('Skipped', 'छोड़ा') + '</span></div>'
          : '<div class="btnrow"><button type="button" class="btn btn-primary btn-sm" data-ag="ok" data-id="' + esc(p.id) + '">' + T('Approve', 'मंज़ूर करें') + '</button><button type="button" class="btn btn-ghost btn-sm" data-ag="skip" data-id="' + esc(p.id) + '">' + T('Skip', 'छोड़ें') + '</button></div>') + '</li>';
    };
    box.innerHTML = '<div class="card agent"><div class="agent-h"><div><h4>🤖 ' + T('Today\'s plan', 'आज की योजना') + '</h4><p class="small">' + T('The assistant suggests, you approve each step. Nothing is sent or changed until you tap Approve.', 'असिस्टेंट सुझाव देता है, हर क़दम आप मंज़ूर करते हैं। आपके "मंज़ूर करें" दबाए बिना कुछ भेजा या बदला नहीं जाता।') + '</p></div>' +
      '<button type="button" class="btn btn-primary btn-sm" data-ag="plan"' + (AG.busy ? ' disabled' : '') + '>' + (AG.busy ? T('Planning…', 'योजना बन रही है…') : AG.plan ? T('Plan again', 'फिर से बनाएँ') : T('Plan my day', 'मेरा दिन प्लान करें')) + '</button></div>' +
      (AG.err ? '<p class="authmsg bad" role="status">' + esc(AG.err) + '</p>' : '') +
      (AG.plan ? (AG.plan.length ? '<ol class="agsteps">' + AG.plan.map(item).join('') + '</ol><p class="hint">' + (AG.via ? T('Order and reasons written by AI (' + esc(AG.via) + '). It can only choose from the fixed actions above, using your own numbers.', 'क्रम और कारण AI (' + esc(AG.via) + ') ने लिखे हैं। वह सिर्फ़ ऊपर दी गई तय कार्रवाइयों में से चुन सकता है, आपके अपने आँकड़ों से।') : T('Ordered by simple rules from your numbers. The AI planner was not used.', 'आपके आँकड़ों के सादे नियमों से क्रम बना है। AI प्लानर इस्तेमाल नहीं हुआ।')) + '</p>' : '<p class="small">' + T('Nothing urgent today. Check back after your next upload.', 'आज कुछ ज़रूरी नहीं। अगली अपलोड के बाद फिर देखें।') + '</p>') : '') +
      (log.length ? '<p class="small" style="margin-top:8px">' + T('Recently approved: ', 'हाल में मंज़ूर: ') + log.map((x) => esc(fmtDate(x.t)) + ' · ' + esc(x.l)).join(' | ') + '</p>' : '') + '</div>';
  }
  function agentEvents() {
    $('#panel-week').addEventListener('click', (e) => {
      const b = e.target.closest('[data-ag]'); if (!b) return;
      const a = b.dataset.ag;
      if (a === 'plan') return agentPlan();
      if (a === 'ok') return agentRun(b.dataset.id);
      if (a === 'skip') { if (!AG.state[b.dataset.id]) { AG.state[b.dataset.id] = 'skip'; renderAgent(); } return; }
      if (a === 'copy') { const o = AG.out[b.dataset.id]; if (o && o.text) copyText(o.text, b); return; }
      if (a === 'goto') showTab(b.dataset.tab);
    });
  }

  /* ---------------- ask by voice (speech to text) ---------------- */
  function setupMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition, btn = $('#micBtn');
    if (!SR || !btn) return;
    btn.hidden = false;
    let rec = null, on = false, told = false;
    const off = () => { on = false; btn.setAttribute('aria-pressed', 'false'); btn.classList.remove('rec'); $('#chatInput').placeholder = T('Ask about your sales, stock or profit…', 'बिक्री, स्टॉक या मुनाफ़े के बारे में पूछें…'); };
    btn.addEventListener('click', () => {
      if (on) { try { rec.stop(); } catch (e) { /* already stopped */ } return; }
      stopSpeak();
      if (!told) { told = true; addMsg('bot', T('Voice typing uses your browser\'s speech service, so your voice may be processed by Google or Microsoft. Your sales data is not sent.', 'वॉइस टाइपिंग आपके ब्राउज़र की स्पीच सर्विस इस्तेमाल करती है, इसलिए आपकी आवाज़ Google या Microsoft के पास प्रोसेस हो सकती है। आपका बिक्री का डेटा नहीं भेजा जाता।')); }
      rec = new SR(); rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
      let finalText = '';
      rec.onresult = (ev) => {
        let t = '';
        for (let i = 0; i < ev.results.length; i++) { t += ev.results[i][0].transcript; if (ev.results[i].isFinal) finalText = t; }
        $('#chatInput').value = t.slice(0, 300);
      };
      rec.onerror = (ev) => {
        const code = ev && ev.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') addMsg('bot', T('The microphone is blocked. Allow it in your browser settings for this site, then try again.', 'माइक्रोफ़ोन बंद है। ब्राउज़र की सेटिंग में इस साइट के लिए चालू करें, फिर कोशिश करें।'));
        else if (code === 'no-speech') addMsg('bot', T('I did not hear anything. Tap the mic and try again.', 'कुछ सुनाई नहीं दिया। माइक दबाकर फिर कोशिश करें।'));
        else if (code === 'language-not-supported') addMsg('bot', T('This browser cannot listen in that language. Please type your question.', 'यह ब्राउज़र इस भाषा में नहीं सुन सकता। कृपया सवाल टाइप करें।'));
        else if (code !== 'aborted') addMsg('bot', T('Voice input did not work. Please type your question.', 'वॉइस इनपुट नहीं चला। कृपया सवाल टाइप करें।'));
        finalText = '';
      };
      rec.onend = () => { off(); const q = finalText.trim(); if (q) { $('#chatInput').value = ''; ask(q); } };
      try { rec.start(); on = true; btn.setAttribute('aria-pressed', 'true'); btn.classList.add('rec'); $('#chatInput').placeholder = T('Listening… speak now', 'सुन रहा हूँ… अब बोलिए'); } catch (e) { off(); }
    });
  }

  /* ---------------- feedback: "what do you want to learn?" ---------------- */
  const LEARN_NEG = ['unhappy', 'bad', 'complain', 'complaint', 'problem', 'issue', 'wrong', 'improve', 'worst', 'negative', 'dislike', 'hate', 'नाराज', 'शिकायत', 'समस्या', 'परेशानी', 'खराब', 'बुरा', 'सुधार'].map(nf);
  const LEARN_POS = ['like', 'love', 'happy', 'good', 'best', 'positive', 'praise', 'enjoy', 'अच्छा', 'पसंद', 'खुश', 'तारीफ', 'बढ़िया'].map(nf);
  function learnAnswer(d, qRaw) {
    const s = nf(qRaw), toks = s.split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean);
    const hasW = (w) => (w.indexOf(' ') > -1 ? s.includes(w) : toks.some((x) => x === w || (w.length > 3 && x.startsWith(w))));
    const wantNeg = LEARN_NEG.some(hasW), wantPos = LEARN_POS.some(hasW);
    const focus = wantNeg && !wantPos ? 'neg' : wantPos && !wantNeg ? 'pos' : 'all';
    const themes = THEMES.filter((t) => t.w.some(hasW));
    if (!themes.length && focus === 'all') return { none: true };
    const inScope = d.items.filter((it) => !themes.length || it.th.some((id) => themes.some((t) => t.id === id)));
    const pool = inScope.filter((it) => focus === 'all' || it.label === focus);
    const top = d.themes.filter((x) => x.neg > 0).slice(0, 3);
    return { focus, themes, scope: inScope.length, count: pool.length, quotes: pool.slice(0, 5).map((it) => it.t.slice(0, 140)), top };
  }
  function learnHtml(d) {
    const presets = [[T('Why are customers unhappy?', 'ग्राहक नाराज़ क्यों हैं?')], [T('What do customers like?', 'ग्राहकों को क्या पसंद है?')], [T('Any complaints about price?', 'दाम को लेकर कोई शिकायत?')], [T('Any problems with delivery or speed?', 'डिलीवरी या देरी की कोई समस्या?')]];
    let res = '';
    if (FB.q) {
      const a = learnAnswer(d, FB.q);
      if (a.none) res = '<p class="small">' + T('I could not match that to a topic. Try words like price, quality, staff, waiting, stock, cleanliness or delivery, or ask what customers like or complain about.', 'मैं इसे किसी विषय से जोड़ नहीं पाया। दाम, क्वालिटी, स्टाफ़, इंतज़ार, स्टॉक, सफ़ाई या डिलीवरी जैसे शब्द आज़माएँ, या पूछें कि ग्राहकों को क्या पसंद है या किस बात की शिकायत है।') + '</p>';
      else {
        const names = a.themes.map((t) => T(t.en, t.hi)).join(', ');
        const what = a.focus === 'neg' ? T('negative', 'बुरी') : a.focus === 'pos' ? T('positive', 'अच्छी') : '';
        res = '<p><b>' + (a.themes.length ? T(a.count + ' of ' + a.scope + ' comments about ' + esc(names) + (what ? ' are ' + what : ' were found'), esc(names) + ' के बारे में ' + a.scope + ' राय में से ' + a.count + (what ? ' ' + what + ' हैं' : ' मिलीं')) : T(a.count + ' of ' + d.n + ' comments are ' + what, d.n + ' राय में से ' + a.count + ' ' + what + ' हैं')) + '</b></p>' +
          (!a.themes.length && a.focus === 'neg' && a.top.length ? '<p class="small">' + T('Most complaints are about: ', 'ज़्यादातर शिकायतें इनके बारे में हैं: ') + a.top.map((x) => esc(T(x.t.en, x.t.hi)) + ' (' + x.neg + ')').join(', ') + '</p>' : '') +
          a.quotes.map((q) => '<div class="quote">“' + esc(q) + '”</div>').join('') + (a.count > a.quotes.length ? '<p class="small">' + T('Showing ' + a.quotes.length + ' of ' + a.count + '.', a.count + ' में से ' + a.quotes.length + ' दिखाई।') + '</p>' : '') +
          '<div class="btnrow"><button type="button" class="btn btn-ghost btn-sm" data-act="fbq-ai">✨ ' + T('Ask AI to explain this', 'AI से इसे समझाएँ') + '</button></div>';
      }
    }
    return '<div class="card"><h4>' + T('What do you want to learn?', 'आप क्या जानना चाहते हैं?') + '</h4><form id="fbAsk" autocomplete="off"><div class="frow"><label class="field">' + T('Your question about the feedback', 'फ़ीडबैक के बारे में आपका सवाल') + '<input name="q" maxlength="120" value="' + esc(FB.q) + '" placeholder="' + esc(presets[0][0]) + '"></label><button class="btn btn-primary btn-sm" type="submit">' + T('Show me', 'दिखाएँ') + '</button></div></form>' +
      '<div class="btnrow">' + presets.map((p) => '<button type="button" class="chipbtn" data-fbq="' + esc(p[0]) + '">' + esc(p[0]) + '</button>').join('') + '</div>' + (res ? '<div style="margin-top:10px">' + res + '</div>' : '') + '</div>';
  }

  /* ---------------- language ---------------- */
  function setLang(l) {
    lang = l === 'hi' ? 'hi' : 'en';
    try { localStorage.setItem('storescope.lang', lang); } catch (e) { /* storage unavailable */ }
    if (typeof stopSpeak === 'function') stopSpeak();
    window.I18N.apply(lang);
    $$('.langbtn button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    $('#clearBtn').disabled = false; fillBiz(); $('#listenBtn').textContent = '🔊 ' + T('Listen', 'सुनें'); $('#listenBtn').setAttribute('aria-label', T('Read this page aloud', 'यह पेज पढ़कर सुनाएँ')); $('#themeBtn').title = $('#themeBtn').getAttribute('aria-label');
    if (state.datasets.length) {
      state.datasets.forEach((d) => { d.m = compute(d.clean.used); }); // month names in labels
      fillSelect(); resetChat(); renderAll();
      const on = $('.tab.is-on'); showTab(on ? on.dataset.tab : 'week');
    }
  }

  /* ---------------- wiring ---------------- */
  const drop = $('#drop'), fileInput = $('#fileInput');
  drop.addEventListener('click', () => { if (window.SSAuth && window.SSAuth.needLogin()) return window.SSAuth.openDialog(T('Please sign in to analyse your own file. The sample shop works without signing in.', 'अपनी फ़ाइल जाँचने के लिए साइन इन करें। नमूना दुकान बिना साइन इन चलती है।')); fileInput.click(); });
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop.click(); } });
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files); });
  fileInput.addEventListener('change', () => { if (fileInput.files.length) handleFiles(fileInput.files); fileInput.value = ''; });
  $('#sampleBtn').addEventListener('click', loadSample);
  $('#uploadBtnTop').addEventListener('click', () => { state.datasets = []; state.active = 0; killCharts(); $('#app').hidden = true; $('#welcome').hidden = false; $('#tabs').hidden = true; $('#chatFab').hidden = true; $('#chat').hidden = true; $('#uploadBtnTop').hidden = true; $('#printBtn').hidden = true; $('#datasetSelect').hidden = true; clearError(); });
  $('#clearBtn').addEventListener('click', () => {
    if (!window.confirm(T('This removes the to-do progress, khata entries, UPI ID and shop name saved on this device. Continue?', 'इससे इस डिवाइस पर सेव किया काम, खाता एंट्री, UPI ID और दुकान का नाम मिट जाएगा। आगे बढ़ें?'))) return;
    try { Object.keys(localStorage).filter((k) => k.indexOf('storescope.') === 0 && k !== 'storescope.lang' && k !== 'storescope.theme' && k !== 'storescope.biz').forEach((k) => localStorage.removeItem(k)); } catch (e) { /* storage unavailable */ }
    Object.keys(mem).forEach((k) => { delete mem[k]; }); kcr.on = false; kcr.key = null; kcr.mem = [];
    syncedShop = ''; if (state.datasets.length) { renderBoard(); renderKhata(); renderProfile(); }
    $('#clearBtn').textContent = T('Cleared ✓', 'मिटा दिया ✓');
  });
  $('#datasetSelect').addEventListener('change', (e) => { state.active = +e.target.value; resetChat(); renderAll(); });
  $$('.tab[data-tab]').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));
  $('#moreBtn').addEventListener('click', (e) => { e.stopPropagation(); const mm = $('#moreMenu'); mm.hidden = !mm.hidden; if (!mm.hidden) { const r = $('#moreBtn').getBoundingClientRect(); mm.style.top = (r.bottom + 6) + 'px'; mm.style.left = Math.max(8, Math.min(r.left, window.innerWidth - mm.offsetWidth - 8)) + 'px'; mm.style.right = 'auto'; } $('#moreBtn').setAttribute('aria-expanded', String(!mm.hidden)); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.more')) closeMore(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMore(); });
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-goto]'); if (g) { showTab(g.dataset.goto); window.scrollTo(0, 0); return; }
    const ap = e.target.closest('[data-ap]'); if (ap) { AN.p = ap.dataset.ap; killCharts(); renderNumbers(); applyTips(); return; }
    const an = e.target.closest('[data-an]'); if (an) { AN.v = an.dataset.an; killCharts(); renderNumbers(); applyTips(); return; }
    const sa = e.target.closest('[data-showall]'); if (sa) { AB.all = !AB.all; renderBoard(); }
  });
  $$('.langbtn button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  $('#chatFab').addEventListener('click', () => { const c = $('#chat'); c.hidden = !c.hidden; $('#chatFab').setAttribute('aria-expanded', String(!c.hidden)); if (!c.hidden) $('#chatInput').focus(); });
  $('#chatClose').addEventListener('click', () => { $('#chat').hidden = true; $('#chatFab').setAttribute('aria-expanded', 'false'); });
  $('#chatForm').addEventListener('submit', (e) => { e.preventDefault(); const i = $('#chatInput'); const q = i.value; i.value = ''; ask(q); });

  /* ---------------- theme, business type, export, print, offline ---------------- */
  function applyTheme(t, save) {
    document.documentElement.setAttribute('data-theme', t);
    if (save) { try { localStorage.setItem('storescope.theme', t); } catch (e) { /* storage unavailable */ } }
    const b = $('#themeBtn'); b.textContent = t === 'dark' ? '☀️' : '🌙'; b.setAttribute('aria-pressed', String(t === 'dark'));
    if (state.datasets.length) { killCharts(); renderNumbers(); }
  }
  $('#themeBtn').addEventListener('click', () => applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true));
  function fillBiz() { $('#bizType').innerHTML = Object.keys(BIZ).map((k) => '<option value="' + k + '"' + (k === state.biz ? ' selected' : '') + '>' + esc(T(BIZ[k].en, BIZ[k].hi)) + '</option>').join(''); }
  $('#bizType').addEventListener('change', (e) => {
    if (!BIZ[e.target.value]) return;
    state.biz = e.target.value; try { localStorage.setItem('storescope.biz', state.biz); } catch (er) { /* storage unavailable */ }
    if (state.datasets.length) { resetChat(); renderAll(); }
  });
  $('#printBtn').addEventListener('click', printReport);
  $('#panel-health').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'expx') exportCleanedXlsx(); if (b.dataset.act === 'exp') exportCleaned(); if (b.dataset.act === 'expleft') exportLeftOut(); });
  khataEvents(); messagesEvents(); feedbackEvents(); marketEvents(); agentEvents(); profileEvents(); setupMic();
  window.addEventListener('beforeprint', () => { if (state.datasets.length) buildReport(); });
  if ('serviceWorker' in navigator && /^https:|^http:\/\/(localhost|127\.0\.0\.1)/.test(location.href)) navigator.serviceWorker.register('sw.js').catch(() => { /* offline mode unavailable */ });

  applyTheme(document.documentElement.getAttribute('data-theme') || 'light', false);
  setLang(lang);
  window.__storescope = { state, parseDate, cleanRows, compute, buildActions, localAnswer, setLang, gstCheck, forecast, learnAnswer, analyseFeedback, agentCandidates, agentLocalPlan }; // for testing
})();
