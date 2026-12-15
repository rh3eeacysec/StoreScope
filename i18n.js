/* StoreScope language switch (English / simple Hindi).
   Static page text: English is read from the page itself, Hindi comes from the list below.
   Text built by app.js uses T('English', 'हिन्दी') right where it is written. */
(function () {
  'use strict';
  var HI = {
    title: 'StoreScope · आपकी बिक्री की शीट, अब काम की लिस्ट',
    tab_profile: 'मेरी दुकान', tab_orders: 'ऑर्डर', tab_khata: 'खाता', tab_messages: 'संदेश', tab_feedback: 'राय', tab_market: 'बाज़ार', tab_about: 'जानकारी',
    print: 'प्रिंट / PDF', biztype: 'दुकान का प्रकार', theme: 'डार्क / लाइट मोड बदलें',
    bubble: 'जल्दी सार चाहिए? मुझसे कुछ भी पूछिए!', sample_xlsx: 'नमूना Excel लें',
    why_h: 'StoreScope अलग क्यों है',
    why1h: 'यह हिसाब दिखाता है', why1: 'किसी भी आँकड़े पर "हिसाब देखें" दबाएँ। सारे स्टेप, फ़ाइल और तारीख़ें दिखेंगी।',
    why2h: 'अंदाज़े से सफ़ाई नहीं', why2: 'गड़बड़ तारीख़ें और स्पेलिंग सुरक्षित तरीक़े से ठीक होती हैं। जो साफ़ नहीं है, उसे छोड़कर लिस्ट में दिखाया जाता है, अपने मन से नहीं भरा जाता।',
    why3h: 'भारतीय दुकानों के लिए', why3: 'रुपये, त्योहार के आइडिया, हिन्दी, UPI वाला खाता, WhatsApp ड्राफ़्ट और सप्लायर ऑर्डर लिस्ट, सब एक जगह।',
    why4h: 'आपका डेटा आपके पास', why4: 'आपकी बिक्री की फ़ाइल आपके ब्राउज़र में ही पढ़ी जाती है, और इंटरनेट न हो तब भी ऐप चलता है।',
    tab_week: 'इस हफ़्ते', tab_numbers: 'आँकड़े', tab_health: 'डेटा जाँच',
    upload_new: 'नई फ़ाइल डालें', dataset: 'डेटा चुनें',
    eyebrow: 'छोटे कारोबार के लिए AI की मदद',
    h1: 'अपनी बिक्री की शीट को बनाएँ हफ़्ते की <span class="mark">काम की लिस्ट</span>।',
    lede: 'अपनी बिक्री की फ़ाइल डालें। StoreScope ग़लतियाँ ढूँढता है और बताता है कि <b>क्या मँगाना है</b>, <b>क्या कम बिक रहा है</b> और <b>किसकी तैयारी करनी है</b>। हर आँकड़ा कोड से सटीक निकलता है, फिर AI उसे आसान भाषा में समझाता है और अगला कदम सुझाता है, ताकि आप भरोसे से जल्दी काम कर सकें।',
    howitworks: 'यह कैसे काम करता है',
    s1b: 'फ़ाइल डालें', s1s: 'अपनी बिक्री की CSV',
    s2b: 'हम जाँचते हैं', s2s: 'और गड़बड़ी ठीक करते हैं',
    s3b: 'आप काम करें', s3s: 'छोटी लिस्ट देखकर',
    drop_aria: 'CSV या Excel फ़ाइल चुनें या यहाँ छोड़ें',
    ribbon: 'यहाँ से शुरू करें',
    drop_t: '<strong>अपनी बिक्री की CSV या Excel फ़ाइल यहाँ छोड़ें</strong> या क्लिक करके चुनें',
    drop_s: 'ये कॉलम चाहिए: <code>date</code> · <code>product</code> · <code>quantity</code> · <code>unit_price</code>। 5 MB या 10,000 लाइन तक। CSV या Excel (.xlsx)। कई फ़ाइलें डाल सकते हैं।',
    sample_btn: 'नमूना दुकान आज़माएँ →', sample_csv: 'नमूना CSV लें',
    privacy: '🔒 आपकी फ़ाइल आपके ब्राउज़र में ही पढ़ी जाती है। अगर आप हेल्पर से सवाल पूछते हैं, तो सिर्फ़ छोटा सारांश जाता है (आपकी असली फ़ाइल कभी नहीं)। नमूना दुकान बनावटी है।',
    scene_note: '"क्या मँगाना है?"<br>"क्या नहीं बिक रहा?"',
    kicker: 'आपकी दुकान एक नज़र में',
    badge: 'आँकड़े कोड से निकले हैं',
    chat_title: 'StoreScope से पूछें', chat_sub: 'जवाब सिर्फ़ आपके डेटा से', chat_close: 'चैट बंद करें',
    chat_ph: 'बिक्री, स्टॉक या मुनाफ़े के बारे में पूछें…', chat_q: 'आपका सवाल',
    send: 'भेजें', chat_note: 'आज़माने के आइडिया, आपके आँकड़ों पर आधारित।',
    m_h: 'आपने एक से ज़्यादा फ़ाइलें डाली हैं',
    m_p: 'क्या इन्हें <strong>जोड़कर</strong> एक साथ गिनें, या <strong>अलग-अलग</strong> रखें?',
    m_merge: 'जोड़ दें', m_sep: 'अलग रखें',
    foot: 'आपकी दुकान को आगे बढ़ाने में मदद के लिए बना है, हर बार एक साफ़ कदम। StoreScope आपके अपने आँकड़ों पर आधारित आइडिया दिखाता है, और हर फ़ैसला आप ही करते हैं। नमूना दुकान बनावटी है।',
    clear: 'इस डिवाइस पर मेरा सेव किया काम रीसेट करें'
  };
  var orig = new WeakMap();

  function setText(el, mode, val) { if (mode === 'html') el.innerHTML = val; else el.textContent = val; }

  function apply(lang) {
    document.documentElement.lang = lang;
    if (!orig.has(document)) orig.set(document, document.title);
    document.title = lang === 'hi' ? HI.title : orig.get(document);
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n],[data-i18n-html]'), function (el) {
      var html = el.hasAttribute('data-i18n-html');
      var key = el.getAttribute(html ? 'data-i18n-html' : 'data-i18n');
      var o = orig.get(el) || {};
      if (o.t === undefined) { o.t = html ? el.innerHTML : el.textContent; orig.set(el, o); }
      setText(el, html ? 'html' : 'text', lang === 'hi' && HI[key] ? HI[key] : o.t);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-attr]'), function (el) {
      var o = orig.get(el) || {}; o.a = o.a || {}; orig.set(el, o);
      el.getAttribute('data-i18n-attr').split(',').forEach(function (pair) {
        var a = pair.split(':'), name = a[0], key = a[1];
        if (o.a[name] === undefined) o.a[name] = el.getAttribute(name);
        el.setAttribute(name, lang === 'hi' && HI[key] ? HI[key] : o.a[name]);
      });
    });
  }

  window.I18N = { apply: apply };
})();
