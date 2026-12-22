/* مساعد المتجر: خيط محادثة مستقل جوه المتجر.
   - الكلام بيجهّز السلة بس. الطلب نفسه محتاج معاينة كاملة وتأكيد صريح عليها.
   - الطلب بيتكتب بمستند واحد ثابت المفتاح، فإعادة المحاولة بترجع نفس الطلب.
   - مفيش رسالة بتوصل لصاحب المتجر غير لما العميل نفسه يضغط إرسال. */
(function () {
  'use strict';
  const AR = { '٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' };
  const WORD_QTY = { 'اتنين':2,'إتنين':2,'تنين':2,'تلاته':3,'تلاتة':3,'ثلاثة':3,'اربعه':4,'أربعة':4,'خمسه':5,'خمسة':5,'سته':6,'ستة':6,'سبعه':7,'سبعة':7,'تمانيه':8,'ثمانية':8,'تسعه':9,'تسعة':9,'عشره':10,'عشرة':10 };
  const norm = (t) => String(t == null ? '' : t)
    .replace(/[٠-٩]/g, d => AR[d]).replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const tokens = t => { const n = norm(t); return n ? n.split(' ') : []; };
  const round2 = n => Math.round((Number(n) || 0) * 100) / 100;

  function parseQty(text) {
    const n = norm(text), m = n.match(/(?:^|\s)(\d{1,3})(?:\s|$)/);
    if (m) { const v = Number(m[1]); return v > 0 && v <= 99 ? v : 1; }
    for (const w of n.split(' ')) if (WORD_QTY[w]) return WORD_QTY[w];
    if (/قطعتين/.test(n)) return 2;
    return 1;
  }

  const SYNONYM_GROUPS = [
    ['كنكه','كنكة','ركوه'], ['قهوه','قهوة','بن'], ['حله','قدر','طنجره'], ['طاسه','مقلاه','قلايه'],
    ['صينيه','صواني','صنيه'], ['كوب','كوبايه','مج','كاس'], ['معلقه','ملعقه'], ['شوكه','شوكة'],
    ['سكينه','سكين'], ['مبشره','مبشرة'], ['مصفاه','مصفاة','منخل'], ['براد','ابريق'], ['غلايه','كاتل'],
    ['خلاط','عصاره'], ['مفرمه','فرامه'], ['شبشب','سليبر'], ['فوطه','منشفه','بشكير'], ['ملايه','ملاءه'],
    ['بطانيه','حرام'], ['لمبه','مصباح'], ['فيشه','قابس'], ['مشترك','وصله'], ['مروحه','مروحة'],
    ['دفايه','مدفاه'], ['مكواه','مكوي'], ['جردل','دلو'], ['مقشه','مكنسه'], ['شرشوبه','ممسحه'],
    ['سجاده','بساط'], ['ستاره','ستائر'], ['مرايه','مراه'], ['طبق','صحون','اطباق'], ['علبة','علبه','حافظه'],
    ['زجاجه','ازازه','قاروره'], ['ترمس','ثيرموس'], ['منشر','حامل غسيل'], ['كرسي','مقعد'], ['ترابيزه','طاوله'],
    ['سرير','مرتبه'], ['مخده','وساده'], ['شامبو','صابون'], ['فرشه','فرشاة'], ['مشط','فرشه شعر'], ['كنكه','kettle','coffee pot'], ['طاسه','pan','frying pan'], ['حله','pot','cooking pot'],
    ['كوب','mug','cup'], ['طبق','plate','plates'], ['معلقه','spoon'], ['شوكه','fork'], ['سكينه','knife'],
    ['خلاط','blender'], ['غلايه','electric kettle'], ['مروحه','fan'], ['لمبه','lamp','bulb'], ['شبشب','slippers'],
    ['فوطه','towel'], ['بطانيه','blanket'], ['مخده','pillow'], ['سجاده','rug','carpet'], ['مرايه','mirror'],
    ['كرسي','chair'], ['ترابيزه','table'], ['براد','teapot'], ['صينيه','tray'], ['مصفاه','strainer'], ['مبشره','grater']
  ].map(g => g.map(x => norm(x)));
  const SYNONYMS = {};
  SYNONYM_GROUPS.forEach(g => g.forEach(w => { SYNONYMS[w] = g; }));
  function expandToken(t) { return SYNONYMS[t] ? SYNONYMS[t] : [t]; }
  function editDistance(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  const QUERY_STOP = new Set(('ضيف ضيفلي اضف هات عايز عاوز محتاج بدور ادور على علي عندك عندكم فيه هل لو سمحت من فضلك كام سعر بكام تمن اطلب اشتري لي ليا السله سلة منتج حاجه حاجة ايه هو هي ده دي اللي في و او يا استاذ من فضلكم موجود متوفر عندي عايزه عاوزه محتاجه انتوا انتو منين مكانكم عنوانكم المحل المتجر فين ازاي امتى ايه بكام مقاسات الوان خامه ماركه بديل ارخص عروض خصم توصيل شحن دفع احجز احجزلي حجز لمده ساعه ساعتين ساعات يوم يومين اسبوع بكره اريد ارغب اود احتاج ابحث عن هل يوجد يتوفر لديكم تقبلون').split(' ').map(norm));
  function matchProduct(text, catalog) {
    const stripAl = t => (t.length > 4 && t.indexOf('ال') === 0) ? t.slice(2) : t;
    const q = tokens(text).map(stripAl).filter(t => t.length > 1 && !QUERY_STOP.has(t) && !/^\d+$/.test(t));
    if (!q.length) return { action: 'none', near: [] };
    const scored = (catalog || []).map(p => {
      const nameT = tokens(p.name).map(t => (t.length > 4 && t.indexOf('ال') === 0) ? t.slice(2) : t), otherT = tokens([p.category, p.badge].filter(Boolean).join(' '));
      let hits = 0;
      q.forEach(t => {
        const variants = expandToken(t);
        let best = 0;
        variants.forEach(v => {
          if (nameT.includes(v)) best = Math.max(best, 1);
          else if (otherT.includes(v)) best = Math.max(best, 0.7);
          else if (nameT.some(h => h.length > 2 && (h.indexOf(v) === 0 || v.indexOf(h) === 0))) best = Math.max(best, 0.6);
          else if (v.length >= 4 && nameT.some(h => h.length >= 4 && editDistance(v, h) <= 1)) best = Math.max(best, 0.55);
        });
        hits += best;
      });
      return { product: p, score: hits / q.length };
    }).filter(r => r.score > 0).sort((a, b) => b.score - a.score);
    const near = scored.slice(0, 3).map(r => r.product);
    const strong = scored.filter(r => r.score >= 0.5);
    if (!strong.length) return { action: 'none', near };
    if (strong[1] && Math.abs(strong[0].score - strong[1].score) < 0.01)
      return { action: 'ask', options: strong.slice(0, 4).map(r => r.product), near };
    return { action: 'add', product: strong[0].product, near };
  }

  function buildPreview(input) {
    const lines = (input.lines || []).map(l => ({ productId: String(l.productId), name: String(l.name || ''),
      qty: Math.max(1, Number(l.qty) || 1), price: round2(l.price), color: l.color || null, size: l.size || null }))
      .sort((a, b) => (a.productId + (a.color || '') + (a.size || '')) < (b.productId + (b.color || '') + (b.size || '')) ? -1 : 1);
    const subtotal = round2(lines.reduce((s, l) => s + l.price * l.qty, 0));
    const shippingFee = round2(input.shippingFee);
    const createdAt = Number(input.createdAt) || Date.now();
    const core = { storeId: String(input.storeId || 'main'), lines, subtotal, shippingFee, total: round2(subtotal + shippingFee), createdAt,
      phone: String(input.phone || '').replace(/\D/g, ''), address: String(input.address || '').trim(),
      name: String(input.name || '').trim(), paymentMethod: String(input.paymentMethod || 'cash_on_delivery'), shippingZoneId: input.shippingZoneId || null };
    return Object.assign(core, { fingerprint: fingerprint(core), itemCount: lines.reduce((s, l) => s + l.qty, 0) });
  }
  function fingerprint(core) {
    const payload = JSON.stringify([core.storeId, core.lines.map(l => [l.productId, l.color, l.size, l.qty, l.price]),
      core.subtotal, core.shippingFee, core.total, core.phone, core.address, core.paymentMethod, core.shippingZoneId, core.createdAt]);
    let h = 0x811c9dc5;
    for (let i = 0; i < payload.length; i++) { h ^= payload.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8) + '-' + payload.length.toString(16);
  }
  const YES = ['ايوه','ايوة','تمام','ماشي','اكد','اكدلي','موافق','موافقه','يلا','اطلب','confirm','yes'];
  const NO = ['لا','لأ','مش','الغاء','استني','استنى','بلاش','cancel','no'];
  function replyKind(text) {
    const w = norm(text).split(' ');
    if (w.some(x => YES.includes(x))) return 'yes';
    if (w.some(x => NO.includes(x))) return 'no';
    return 'none';
  }
  function confirmationState(state, current) {
    if (!state || !state.preview) return { ok: false, reason: 'no_preview' };
    if (!current) return { ok: false, reason: 'cart_changed' };
    if (state.preview.fingerprint !== current.fingerprint) return { ok: false, reason: 'changed', preview: current };
    if (!state.preview.phone || state.preview.phone.length < 7) return { ok: false, reason: 'phone_missing' };
    if (!state.preview.address || state.preview.address.length < 5) return { ok: false, reason: 'address_missing' };
    return { ok: true, preview: state.preview };
  }



  /* ---- كلام عادي زي أي حد، مش ردود جاهزة ---- */
  const STORE_FACTS = {
    address: 'كفر الثعبانية بجانب مكتبة الشحات – المحلة الكبرى',
    hours: 'يوميًا من 9 الصبح لحد 11 بالليل',
    whatsapp: '01273248029',
    fees: [['داخل المحلة', 30], ['الشون', 35], ['سمنود', 70], ['طنطا', 80]]
  };
  const SOCIAL_REPLIES = ['دايمًا يا رب 😊', 'تمام، نورتنا. قولي أقدر أساعدك في إيه؟', 'الحمد لله. بتدور على حاجة معينة ولا أوريك أقسام المتجر؟', 'الحمد لله. قولي أقدر أساعدك في إيه النهارده؟', 'تمام كده، نورتنا. بتدور على منتج معين ولا أوريك أقسام المتجر؟'];
  const SMALL_TALK = [
    { kind: 'greeting', test: /^(السلام عليكم|سلام عليكم|وعليكم السلام|السلام)/, replies: ['وعليكم السلام ورحمة الله 🌙 نورت متجر النور. أقدر أساعدك في إيه؟', 'وعليكم السلام، أهلًا بيك. بتدور على حاجة معينة؟'] },
    { kind: 'greeting', test: /^(اهلا|هلا|هاي|hi|hello|مرحبا|مرحبا بكم|اهلا بكم|اهلا وسهلا بكم|يا هلا|هلا والله|يا مرحبا|سلامات|تحياتي|اهلا وسهلا)/, replies: ['أهلًا بيك في متجر النور 😊 تحت أمرك، بتدور على إيه؟', 'أهلًا وسهلًا، نورتنا. أقدر أساعدك إزاي؟'] },
    { kind: 'greeting', test: /(صباح الخير|صباح النور|صباح الفل|صباح الورد|صباح الياسمين|صباحك فل|صباحك ورد)/, replies: ['صباح النور ☀️ أقدر أساعدك في إيه؟', 'صباح الفل، نورت المتجر.'] },
    { kind: 'greeting', test: /(مساء الخير|مساء النور|مساء الفل|مساء الورد|مساء الياسمين|مساك فل|مساك ورد|ليله سعيده|ليلتك سعيده)/, replies: ['مساء النور 🌙 أقدر أساعدك في إيه؟', 'مساء الفل، نورت المتجر.'] },
    { kind: 'greeting', test: /^(منور|منوره|منورين|نورت|نورتنا|نورتونا|منور الدنيا)/, replies: ['ده نورك، نورت متجر النور 😊 أقدر أساعدك في إيه؟', 'منورنا دايمًا. بتدور على حاجة معينة؟'] },
    { kind: 'greeting', test: /^(وحشتني|وحشتيني|وحشتونا|وحشتنا|وحشنا)/, replies: ['وإنت وحشتنا أكتر 😊 نورت متجر النور، أقدر أساعدك في إيه؟', 'وحشتنا إنت كمان. بتدور على حاجة معينة؟'] },
    { kind: 'occasion', test: /^(جمعه مباركه|جمعه طيبه)( عليك| عليكم| علينا وعليكم)?$/, replies: ['جمعة مباركة عليك وعلينا يا رب 🌙 نورت متجر النور، أقدر أساعدك في إيه؟', 'علينا وعليك بالخير والبركة. تحت أمرك في أي حاجة.'] },
    { kind: 'occasion', test: /^(رمضان كريم|رمضان مبارك)( عليك| عليكم)?$/, replies: ['الله أكرم 🌙 رمضان مبارك عليك وعلينا. أقدر أساعدك في إيه؟'] },
    { kind: 'occasion', test: /^(كل سنه وانت طيب|كل سنه وانتي طيبه|كل سنه وانتو طيبين|كل عام وانت بخير|كل عام وانتم بخير)( يا غالي| وبصحه وسعاده)?$/, replies: ['وإنت طيب وبخير وبصحة وسعادة دايمًا 😊 نورت متجر النور، أقدر أساعدك في إيه؟'] },
    { kind: 'occasion', test: /^(عيد مبارك|عيد سعيد|عيد اضحي مبارك|عيد فطر مبارك)( عليك| عليكم)?$/, replies: ['عيد مبارك عليك وعلينا 🎉 تقبل الله منا ومنكم. أقدر أساعدك في إيه؟'] },
    { kind: 'occasion', test: /^(مبروك|الف مبروك|مبارك|الف مبارك)( يا غالي| عليك| ليك| عليكم)?$/, replies: ['الله يبارك فيك 😊 تسلم، نورتنا. أقدر أساعدك في حاجة؟', 'يبارك في عمرك، شكرًا لذوقك. تحت أمرك.'] },
    { kind: 'religious', test: /^(ان شاء الله|باذن الله|بمشيئه الله|ربنا يسهل|ربنا يكرم)( يا رب| خير| دايما)?$/, replies: ['إن شاء الله خير يا رب 😊 أنا معاك خطوة بخطوة، قولي نكمل إزاي.', 'بإذن الله. لو احتجت أي حاجة في الطريق أنا موجود.'] },
    { kind: 'religious', test: /^(ما شاء الله)( تبارك الله| لا قوه الا بالله)?$/, replies: ['تبارك الله 😊 ربنا يبارك ويزيد. أقدر أساعدك في إيه؟'] },
    { kind: 'religious', test: /^(الله يبارك فيك|الله يبارك فيكم|ربنا يبارك فيك|ربنا يباركلك|الله يباركلك|يبارك فيك|بارك الله فيك|بارك الله فيكم|وفيك بارك الله|وفيكم بارك الله)$/, replies: ['وفيك بارك الله 😊 تسلم على الدعوة الحلوة. تحت أمرك في أي حاجة.'] },
    { kind: 'religious', test: /^(جزاك الله|جزاكم الله|جزاك الله خيرا|جزاكم الله خيرا|جزاك الله كل خير|ربنا يجازيك خير|جازاك الله خيرا)$/, replies: ['وجزاك الله خيرًا 😊 لا شكر على واجب، نورتنا.'] },
    { kind: 'religious', test: /^(ربنا يخليك|ربنا يخليك لينا|يخليك لينا|الله يخليك|يخليك يا غالي|ربنا يحفظك|الله يحفظك|ربنا يخليكم)$/, replies: ['ويخليك لينا يا غالي 😊 تسلم. أقدر أساعدك في إيه؟'] },
    { kind: 'religious', test: /^(الله يسلمك|الله يسلمكم|يسلمك|سلمت|تسلم ايدك|تسلم ايديك|تسلم يا غالي|تسلمي يا غاليه)$/, replies: ['الله يسلمك من كل شر 😊 تحت أمرك دايمًا.'] },
    { kind: 'religious', test: /^(امين|امين يا رب|يا رب|يارب|اللهم امين|ربنا يتقبل)$/, replies: ['آمين يا رب العالمين 🤲 ربنا يتقبل منا ومنك. أقدر أساعدك في حاجة؟'] },
    { kind: 'religious', test: /^(صل علي النبي|صلي علي النبي|صلوا علي النبي|اللهم صل علي محمد|عليه الصلاه والسلام|عليه افضل الصلاه والسلام|صلي الله عليه وسلم)$/, replies: ['عليه أفضل الصلاة والسلام 🌙 نورت متجر النور، أقدر أساعدك في إيه؟'] },
    { kind: 'religious', test: /^(استغفر الله|استغفر الله العظيم|لا حول ولا قوه الا بالله|حسبنا الله|حسبنا الله ونعم الوكيل|حسبي الله ونعم الوكيل|توكلنا علي الله|توكلت علي الله|ربنا معاك|ربنا معانا)$/, replies: ['ونعم بالله 🤲 ربنا يطمن قلبك وييسر أمرك. أنا موجود لو احتجت أي مساعدة.'] },
    { kind: 'religious', test: /^(تقبل الله|تقبل الله منا ومنكم|تقبل الله طاعتكم|تقبل الله منك)$/, replies: ['منا ومنكم صالح الأعمال يا رب 🤲 نورتنا، أقدر أساعدك في إيه؟'] },
    { kind: 'religious', test: /^(بالتوفيق|بالتوفيق والنجاح|ربنا يوفقك|ربنا يوفقنا|موفق|موفقه|موفقين)$/, replies: ['آمين، ولك بالمثل يا رب 😊 تسلم. تحت أمرك في أي حاجة.'] },
    { kind: 'religious', test: /^(دعواتك|دعواتكم|ادعيلي|ادعيلنا|ادعي لنا|متنسانيش من دعاك)$/, replies: ['ربنا يوفقك ويفتحلك أبواب الخير ويطمن قلبك 🤲 دعواتي معاك دايمًا.'] },
    { kind: 'howareyou', test: /(عامل ايه|عامله ايه|عاملين ايه|ازيك|ازيكم|اخبارك|اخباركم|اخبارك ايه|ايه الاخبار|اخبار الدنيا|ايه الدنيا|الدنيا ايه|الدنيا عامله ايه|عامله ايه الدنيا|ايه النظام|النظام ايه|ازاي حالك|ازاي الحال|الحال ايه|كيف حالك|كيف حالكم|ما اخبارك|ما اخباركم|كيف الحال|ايه يا عم|عامل ايه يا بطل|كله تمام|الدنيا تمام)/, replies: ['الحمد لله، تمام والدنيا حلوة 😊 إنت عامل إيه؟', 'كل حاجة تمام الحمد لله. أخبارك إنت؟', 'تمام الحمد لله، نورتنا. أقدر أساعدك في إيه؟', 'الحمد لله تمام، إنت عامل إيه؟ 😊'] },
    { kind: 'thanks', test: /(شكرا جزيلا|شكرا|متشكر|متشكره|ميرسي|تسلم|تسلمي|thanks|thank you)/, replies: ['العفو، تحت أمرك 😊', 'لا شكر على واجب، نورتنا.', 'تسلم. لو احتجت أي حاجة أنا موجود.'] },
    { kind: 'bye', test: /^(باي|مع السلامه|سلام|bye|تصبح علي خير|تصبحي علي خير|الي اللقاء|وداعا|في امان الله)/, replies: ['في رعاية الله 👋 نورت المتجر.', 'سلام، ولو احتجت حاجة إحنا موجودين كل يوم لحد 11 بالليل.'] },
    { kind: 'who', test: /(انت مين|مين حضرتك|اسمك ايه|انت روبوت|انت انسان|انت موظف|انت بشر|انت حقيقي|انت ذكاء اصطناعي)/, replies: ['أنا مساعد متجر النور: أدورلك على منتج، أقولك سعره، وأجهزلك الطلب. ولو عايز صاحب المتجر نفسه، واتساب ' + STORE_FACTS.whatsapp + '.'] },
    { kind: 'social', test: /^(كويس|كويسه|تمام|الحمد لله|تمام الحمد لله|ماشي|ماشي الحال|اوك|اوكي|حاضر|طيب|جميل|حلو|ممتاز|بخير|زي الفل|عال العال|ok|okay)( الحمد لله)?( رب العالمين| دايما| يا رب)?$/, replies: SOCIAL_REPLIES },
    { kind: 'social', test: /^(انا كويس|انا كويسه|انا تمام|انا بخير|بخير والحمد لله|انا بخير والحمد لله|الحمد لله بخير|بخير الحمد لله|تمام الحمد لله|كويس الحمد لله|كويسه الحمد لله|ماشي الحال الحمد لله)( رب العالمين| دايما)?$/, replies: SOCIAL_REPLIES },
    { kind: 'decline', test: /^(مش عايز|مش عايزه|لا شكرا|مش محتاج|مش دلوقتي)$/, replies: ['تمام، براحتك خالص 😊 أنا موجود لو احتجت حاجة.'] }
  ];
  let smallTalkTurn = 0;
  function smallTalkMatch(n) {
    const t = fixTypos(String(n || ''));
    for (const item of SMALL_TALK) if (item.test.test(t)) return item;
    return null;
  }
  function smallTalk(n) {
    const item = smallTalkMatch(n);
    return item ? item.replies[smallTalkTurn++ % item.replies.length] : null;
  }

  /* ---- تنفيذ الطلب من غير أي كود في الملف الأساسي ---- */
  async function assistantAdd(product, qty, opts) {
    opts = opts || {};
    const b = deps, H = b.helpers;
    const p = H.normalize(product);
    const colors = H.colors(p), sizes = H.sizes(p);
    const size = opts.size || (sizes.length ? sizes[0] : '');
    if (sizes.length && !opts.size) return false;
    const color = opts.color || (colors.length ? colors[0].name : '');
    const cap = H.cartCap(p, size);
    if (cap <= 0) return false;
    const q = Math.max(1, Math.min(Number(qty) || 1, cap));
    const key = `${p.id}|${colors.length ? colors.findIndex(c => c.name === color) : -1}|${sizes.length ? sizes.indexOf(size) : -1}`;
    const cart = b.cart();
    const line = cart.find(item => H.lineKey(item) === key);
    if (line) line.qty = Math.min(cap, line.qty + q); else cart.push({ id: p.id, qty: q, key: key, color: color, size: size, snap: H.cartSnapshot(p) });
    H.saveCart(); H.renderCart(); H.updateCards();
    return true;
  }

  async function assistantSubmit(preview) {
    const b = deps, F = b.fb, H = b.helpers;
    const orderRef = F.doc(F.collection(F.db, 'orders'), 'chat_' + preview.fingerprint);
    return F.runTransaction(F.db, async tx => {
      const reads = [];
      for (const l of preview.lines) {
        const ref = F.doc(F.db, 'products', l.productId), snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('PRODUCT_NOT_FOUND:' + l.name);
        const d = snap.data() || {}, stock = Number(d.stock ?? 999);
        if (stock < l.qty) throw new Error('OUT_OF_STOCK:' + l.name + ':' + stock);
        const vs = (l.size && d.sizeStock && typeof d.sizeStock === 'object' && (l.size in d.sizeStock)) ? Number(d.sizeStock[l.size]) : null;
        if (vs !== null && vs < l.qty) throw new Error('OUT_OF_STOCK:' + l.name + ':' + vs);
        if (Math.abs(H.markupPrice(Number(d.price) || 0) - l.price) > 0.01) throw new Error('PRICE_CHANGED:' + l.name);
        reads.push({ line: l, basePrice: Number(d.price) || 0, markup: Math.round((l.price - (Number(d.price) || 0)) * 100) / 100 });
      }
      const subtotal = Math.round(reads.reduce((s, r) => s + r.line.price * r.line.qty, 0) * 100) / 100;
      if (Math.abs(subtotal - preview.subtotal) > 0.01) throw new Error('PRICE_CHANGED');
      const total = Math.round((subtotal + preview.shippingFee) * 100) / 100;
      if (Math.abs(total - preview.total) > 0.01) throw new Error('PRICE_CHANGED');
      const markupTotal = Math.round(reads.reduce((s, r) => s + r.markup * r.line.qty, 0) * 100) / 100;
      const storeMarkup = H.storeMarkup() || { type: 'none', value: 0 };
      const cutPerItem = storeMarkup.type === 'fixed' ? (Number(storeMarkup.value) || 0) : 0;
      const cust = H.customer();
      tx.set(orderRef, {
        storeId: b.storeId(), source: 'chat_assistant', assistantKey: preview.fingerprint, inventoryHandled: false,
        cutPerItem, platformCut: markupTotal, markupTotal, storeMarkup: { type: storeMarkup.type || 'none', value: Number(storeMarkup.value) || 0 },
        baseSubtotal: Math.round((subtotal - markupTotal) * 100) / 100,
        itemCount: preview.itemCount, customerId: cust ? cust.id : null, customerName: preview.name, customerPhone: preview.phone,
        customerPhoneNormalized: preview.phone.replace(/\D/g, ''), customerAddress: preview.address,
        items: reads.map(r => ({ productId: r.line.productId, name: r.line.name, price: r.line.price, quantity: r.line.qty, color: r.line.color || null, size: r.line.size || null, basePrice: r.basePrice, markup: r.markup })),
        subtotal, discount: 0, shippingFee: preview.shippingFee, total, shippingZoneId: preview.shippingZoneId || null,
        status: 'new', paymentMethod: preview.paymentMethod, paymentStatus: H.paymentStatusFor(preview.paymentMethod), paymentCurrency: 'EGP',
        createdAt: new Date(preview.createdAt || Date.now())
      });
      return { orderId: orderRef.id, existing: false };
    });
  }

  function waLink(orderId, summary) {
    const raw = String((deps.storeSettings() || {}).whatsapp || '').trim();
    if (!raw) return '';
    let digits = raw.replace(/\D/g, ''); if (digits.startsWith('0')) digits = '20' + digits.slice(1);
    return 'https://wa.me/' + digits + '?text=' + encodeURIComponent('طلب رقم ' + orderId + '\n' + summary);
  }

  async function handoffWrite(context) {
    const F = deps.fb, H = deps.helpers, cust = H.customer();
    if (!cust) throw new Error('NO_CUSTOMER');
    await F.addDoc(F.collection(F.db, 'customers', cust.id, 'messages'), { sender: 'customer', type: 'text', text: context, readByCustomer: true, createdAt: F.serverTimestamp() });
    await F.setDoc(F.doc(F.db, 'customers', cust.id), { lastMessage: String(context).slice(0, 120), lastMessageAt: F.serverTimestamp() }, { merge: true });
  }

  /* ---------- الواجهة ---------- */
  const state = { open: false, busy: false, stage: 'idle', preview: null, options: null, orderId: null, messages: [], reactions: {}, lastProduct: null, lastIntent: null, lastBotText: '', fallbackTurn: 0, budget: null, prefCategory: null, complaints: [], rating: null, jokeIdx: 0, training: [], cartReminderOptIn: false, remindedCartKey: null, lastGeneralTopic: null, seenProducts: [], learnedReplies: [], picker: null, priceAlerts: [], game: null, storyIdx: 0, dailyIdx: 0, cultureIdx: 0, contextTrail: [], preferences: { likes: [], dislikes: [] }, notes: [], goal: null, lastProducts: [], fragmentQuery: [], pendingBundle: null };
  let deps = null, root = null, listEl = null, inputEl = null, chatKey = null;


  const CSS = `
  #noorAssistantFab{position:fixed;inset-inline-start:14px;bottom:calc(78px + env(safe-area-inset-bottom));z-index:6900;display:flex;align-items:center;gap:8px;border:0;border-radius:999px;padding:11px 16px;background:#111827;color:#fff;font:inherit;font-weight:800;box-shadow:0 12px 30px rgba(0,0,0,.28);cursor:pointer}
  #noorAssistantFab i{font-size:15px}
  .nca{position:fixed;inset:0;z-index:90000;display:none;flex-direction:column;background:#0b1220;color:#e8eefc;font-family:inherit}
  .nca.open{display:flex}
  .nca-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;background:#111a2e;border-bottom:1px solid rgba(255,255,255,.08)}
  .nca-head strong{font-size:15px;display:block}
  .nca-sub{display:block;font-size:11px;color:#93a4c3;margin-top:2px}
  .nca-close{border:0;background:rgba(255,255,255,.08);color:#fff;width:36px;height:36px;border-radius:10px;font-size:20px;cursor:pointer}
  .nca-list{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
  .nca-msg{max-width:86%;display:flex;flex-direction:column}
  .nca-user{align-self:flex-start;align-items:flex-start}
  .nca-bot{align-self:flex-end;align-items:flex-end}
  .nca-bubble{padding:10px 13px;border-radius:16px;line-height:1.75;font-size:13.5px;white-space:pre-wrap}
  .nca-bot .nca-bubble{background:#1c2a44;border-start-end-radius:4px}
  .nca-user .nca-bubble{background:#f59e0b;color:#1b1205;border-start-start-radius:4px}
  .nca-react{display:flex;gap:4px;margin-top:4px}
  .nca-react-btn{border:0;background:transparent;font-size:14px;font-family:'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif;opacity:.45;cursor:pointer;padding:2px 3px;border-radius:8px}
  .nca-react-btn.on{opacity:1;background:rgba(255,255,255,.12)}
  .nca-form{display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:#111a2e;border-top:1px solid rgba(255,255,255,.08)}
  .nca-form input{flex:1;border:1px solid rgba(255,255,255,.14);background:#0b1220;color:#fff;border-radius:12px;padding:11px 13px;font:inherit}
  .nca-form button{border:0;border-radius:12px;padding:0 18px;background:#f59e0b;color:#1b1205;font:inherit;font-weight:900;cursor:pointer}
  .nca-link{display:inline-block;margin-top:8px;background:#25d366;color:#062b16;border-radius:10px;padding:8px 12px;font-weight:800;text-decoration:none}
  .nca-handoff{padding:6px 2px}
  .nca-send{border:0;border-radius:12px;padding:11px 14px;background:#2563eb;color:#fff;font:inherit;font-weight:800;cursor:pointer}
  `;
  function injectCss(){ if(document.getElementById('ncaStyles')) return; const st=document.createElement('style'); st.id='ncaStyles'; st.textContent=CSS; document.head.appendChild(st); }
  function el(tag, cls, html) { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function saveThread() {
    try { if (chatKey) localStorage.setItem(chatKey, JSON.stringify(state.messages.slice(-60))); } catch (_) {}
  }
  function addMessage(who, text, opts) {
    const m = { id: 'm' + (state.messages.length + 1) + '-' + Date.now().toString(36), who, text, link: (opts && opts.link) || null, action: (opts && opts.action) || null, products: (opts && opts.products) || null, chips: (opts && opts.chips) || null, spoken: (opts && opts.spoken) || null, ts: Date.now() };
    state.messages.push(m);
    if (who === 'bot') state.lastBotText = text;
    saveThread();
    if (listEl) { listEl.appendChild(renderMessage(m)); listEl.scrollTop = listEl.scrollHeight; }
    /* الدردشة المدمجة: كل رسالة مساعد جديدة تظهر في نفس خط رسائل المتجر */
    try { if (deps && typeof deps.onMessage === 'function') deps.onMessage(m); } catch (_) {}
    return m;
  }
  function renderMessage(m) {
    const wrap = el('div', 'nca-msg nca-' + m.who);
    const bubble = el('div', 'nca-bubble', escapeHtml(m.text).replace(/\n/g, '<br>'));
    if (m.link && /^https:\/\//.test(m.link.href)) {
      const a = el('a', 'nca-link', escapeHtml(m.link.label || 'افتح الرابط'));
      a.href = m.link.href; a.target = '_blank'; a.rel = 'noopener';
      bubble.appendChild(document.createElement('br')); bubble.appendChild(a);
    }
    wrap.appendChild(bubble);
    const bar = el('div', 'nca-react');
    ['👍', '❤️', '😂'].forEach(emoji => {
      const b = el('button', 'nca-react-btn', emoji);
      b.type = 'button';
      b.setAttribute('aria-label', 'تفاعل ' + emoji);
      if (state.reactions[m.id] === emoji) b.classList.add('on');
      b.addEventListener('click', () => {
        state.reactions[m.id] = state.reactions[m.id] === emoji ? null : emoji;
        bar.querySelectorAll('button').forEach(x => x.classList.remove('on'));
        if (state.reactions[m.id]) b.classList.add('on');
      });
      bar.appendChild(b);
    });
    wrap.appendChild(bar);
    return wrap;
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  let catalogCache = null, catalogCacheAt = 0;
  function catalog() {
    /* مرحلة 4 أداء: كاش قصير للكتالوج بدل إعادة تطبيع كل المنتجات في كل سؤال.
       تأكيد الطلب نفسه يعيد قراءة الأسعار والمخزون من Firestore، فلا مخاطرة. */
    const now = Date.now();
    if (catalogCache && now - catalogCacheAt < 4000) return catalogCache;
    try { catalogCache = (deps.catalog() || []).filter(p => p.active !== false && p.hidden !== true); catalogCacheAt = now; return catalogCache; }
    catch (_) { return catalogCache || []; }
  }
  function cartLines() {
    try {
      return (deps.cart() || []).map(line => {
        const p = catalog().find(x => String(x.id) === String(line.id)) || {};
        return { productId: line.id, name: p.name || line.name || '', qty: Number(line.qty) || 1, price: Number(line.price ?? p.price) || 0,
          color: line.color || null, size: line.size || null };
      });
    } catch (_) { return []; }
  }

  function currentPreview(createdAt) {
    const lines = cartLines();
    if (!lines.length) return null;
    const subtotal = round2(lines.reduce((s, l) => s + l.price * l.qty, 0));
    const ship = deps.shipping ? deps.shipping(subtotal) : { fee: 0, configured: false };
    return buildPreview({ storeId: deps.storeId(), lines, shippingFee: ship.fee || 0,
      phone: state.phone || '', address: state.address || '', name: state.name || (deps.defaultName ? deps.defaultName() : ''),
      paymentMethod: state.paymentMethod || 'cash_on_delivery', createdAt: createdAt });
  }

  function previewText(p) {
    const money = deps.money;
    const rows = p.lines.map(l => '• ' + l.name + (l.size ? ' — ' + l.size : '') + (l.color ? ' / ' + l.color : '') + ' × ' + l.qty + ' = ' + money(l.price * l.qty));
    return ['الطلب:', ...rows,
      'التوصيل: ' + (p.shippingFee ? money(p.shippingFee) : 'مجاني'),
      'الإجمالي: ' + money(p.total),
      'الاسم: ' + (p.name || '—'), 'التليفون: ' + p.phone, 'العنوان: ' + p.address,
      'الدفع: ' + (p.paymentMethod === 'vodafone_cash' ? 'فودافون كاش' : 'كاش عند الاستلام'),
      'راجع البيانات، ولو كل حاجة صح اكتب «تمام» وأنا أنفذ الطلب.'].join('\n');
  }

  function waNumber() {
    try {
      const raw = String((deps.storeSettings() || {}).whatsapp || '').trim();
      return raw || STORE_FACTS.whatsapp;
    } catch (_) { return STORE_FACTS.whatsapp; }
  }
  function waHref(text) {
    let d = waNumber().replace(/\D/g, '');
    if (d.startsWith('0')) d = '20' + d.slice(1);
    return 'https://wa.me/' + d + (text ? '?text=' + encodeURIComponent(text) : '');
  }
  function priceLine(p) { return p.name + ' بـ ' + deps.money(p.price); }
  function shippingAnswer(n) {
    let zones = [];
    try { zones = (deps.shippingZones ? deps.shippingZones() : []) || []; } catch (_) {}
    const zone = zones.find(z => z && z.name && n.includes(norm(z.name)));
    if (zone) return 'التوصيل لـ' + zone.name + ' بـ ' + deps.money(zone.fee || 0) + '. تحب تدور على منتج معين؟';
    if (zones.length) return 'رسوم التوصيل حسب المنطقة:\n' + zones.map(z => '• ' + z.name + ': ' + deps.money(z.fee || 0)).join('\n') + '\nإنت منين وأنا أقولك بالظبط؟';
    const named = STORE_FACTS.fees.find(([name]) => n.includes(norm(name.replace('داخل ', ''))));
    if (named) return 'التوصيل لـ' + named[0] + ' بـ ' + deps.money(named[1]) + '، وبيبقى مجاني للطلبات اللي حوالين 1000 جنيه. بتدور على منتج معين؟';
    return 'رسوم التوصيل: ' + STORE_FACTS.fees.map(([name, fee]) => name + ' ' + deps.money(fee)).join('، ') + '، ومجاني للطلبات اللي حوالين 1000 جنيه. إنت منين؟';
  }
  /* ---- مصنّف نوايا بنقاط: صيغ عامية ومرادفات وأخطاء إملائية ---- */
  const TYPO_FIX = {
    'انتو':'انتوا','انتواا':'انتوا','منينن':'منين','العنواين':'العنوان','عنواين':'عنوان','المحلهه':'المحله',
    'توصيلل':'توصيل','الشحنن':'الشحن','بكم':'بكام','بكاام':'بكام','موعيد':'مواعيد','المواعيدد':'المواعيد',
    'استبدل':'استبدال','استرجاعع':'استرجاع','ضمانه':'ضمان','مقسات':'مقاسات','مقاسس':'مقاس','الوانن':'الوان',
    'خامت':'خامه','مركه':'ماركه','تقصيط':'تقسيط','عروضات':'عروض','خصوماتت':'خصومات','بالجمله':'جمله',
    'عروسه':'عرايس','جهازز':'جهاز','صورهه':'صوره','فيزيا':'فيزا','كاشش':'كاش','واتس':'واتساب','واتسابب':'واتساب',
    'شغالينن':'شغالين','فاتحيين':'فاتحين','قافليين':'قافلين','بيوصلل':'بيوصل','هيوصلل':'هيوصل','متوفرر':'متوفر',
    'موجودد':'موجود','سعرهه':'سعره','تمنهه':'تمنه','بديلل':'بديل','ارخصص':'ارخص','طلبب':'طلب','الغاءء':'الغاء'
  };
  function fixTypos(n) {
    /* توحيد إملاء العبارات الدينية الشائعة قبل أي مطابقة:
       «الحمد الله» و«الحمدلله» نفس «الحمد لله»، وهكذا */
    const s = String(n || '')
      .replace(/الحمدلله/g, 'الحمد لله').replace(/الحمد\s+الله/g, 'الحمد لله')
      .replace(/انشاء\s+الله/g, 'ان شاء الله').replace(/ماشاء\s+الله/g, 'ما شاء الله')
      .replace(/جزاك\s+الله\s+خير(?=\s|$)/g, 'جزاك الله خيرا')
      .replace(/جزاكم\s+الله\s+خير(?=\s|$)/g, 'جزاكم الله خيرا');
    return s.split(' ').map(w => TYPO_FIX[w] || w).join(' ')
      .replace(/مرحبا بكام/g, 'مرحبا بكم').replace(/اهلا بكام/g, 'اهلا بكم');
  }
  const INTENT_DEFS = [
    { id: 'address', keys: { 'أين موقعكم':8,'ما عنوانكم':8,'ما هو عنوانكم':8,'أين يقع المتجر':8,'أين مكانكم':7,'موقعكم':6,'كيف أصل إليكم':7,'هل لديكم فرع':6,'أين المحل':7,'ما عنوان المحل':8,'address':5,'where are you':6,'location':5,'where is the store':6,'directions':5,'انتوا منين':6,'انتو منين':6,'منين':4,'العنوان':4,'عنوانكم':5,'عنوان المحل':6,'عنوان المتجر':6,'مكانكم':5,'مكان المحل':6,'المحل فين':6,'المتجر فين':6,'فين المحل':6,'فين المتجر':6,'اجيلكم ازاي':6,'اجي ازاي':5,'اوصل ازاي':5,'ازاي اوصل':5,'ازاي اجيلكم':6,'لوكيشن':5,'الموقع فين':5,'انتوا في المحله':6,'في المحله':3,'كفر الثعبانيه':4,'جنب ايه':4,'بجانب ايه':4,'الفرع فين':5,'عندكم فرع':4,'محلكم':4,'مكانكم فين':6,'عنوانه فين':6,'موجودين فين':6,'اقرب فرع':6,'مكانه فين':6,'اروح فين':5,'اجي المحل':5,'عنوانه':4,'مكانه':4 } },
    { id: 'open_now', keys: { 'هل أنتم مفتوحون':7,'هل المتجر مفتوح':7,'هل المحل مفتوح الآن':8,'are you open':6,'open now':6,'شغالين دلوقتي':6,'فاتحين دلوقتي':6,'مفتوح دلوقتي':6,'قافلين':5,'فاتحين':4,'مفتوح':4,'شغالين':3,'لسه فاتحين':6,'فتحتوا':4 } },
    { id: 'hours', keys: { 'ما مواعيد العمل':8,'مواعيد العمل':7,'ساعات العمل':7,'متى تفتحون':7,'متى تغلقون':7,'ما هي مواعيدكم':7,'متى يفتح المتجر':7,'متى يغلق المتجر':7,'opening hours':6,'when do you open':6,'when do you close':6,'working hours':6,'مواعيد':5,'بتفتحوا امتى':6,'بتقفلوا امتى':6,'بتفتحوا':4,'بتقفلوا':4,'شغالين لحد':5,'شغالين من':4,'امتى بتفتح':6,'امتى بتقفل':6,'الساعه كام بتفتحوا':6,'مواعيدكم':6,'بتشتغلوا امتى':6,'اجازه امتى':5,'شغالين الجمعه':5,'يوم الجمعه':3,'اخر معاد':5,'اجازه':4,'اخر وقت':4 } },
    { id: 'delivery_time', keys: { 'كم تستغرق مدة التوصيل':8,'ما مدة التوصيل':8,'متى يصل الطلب':7,'كم يوما يستغرق التوصيل':8,'how long delivery':6,'when will it arrive':6,'delivery time':6,'بيوصل امتى':6,'هيوصل امتى':6,'يوصل امتى':6,'مده التوصيل':6,'التوصيل بياخد':5,'بياخد قد ايه':5,'هيوصل في قد ايه':6,'معاد التوصيل':5,'التوصيل امتى':6,'الشحن بياخد':5,'يوصل في يوم':4,'نفس اليوم':3 } },
    { id: 'delivery', keys: { 'ما سعر الشحن':8,'كم تكلفة الشحن':8,'ما رسوم التوصيل':8,'كم رسوم الشحن':8,'هل يوجد توصيل':7,'هل توصلون':7,'إلى أين توصلون':7,'ما مناطق التوصيل':7,'هل يوجد شحن':7,'delivery':5,'shipping':5,'delivery fee':6,'do you deliver':6,'التوصيل':4,'الشحن':4,'بتوصلوا':5,'توصلوا':5,'توصيل':3,'شحن':3,'رسوم التوصيل':6,'مصاريف الشحن':6,'الشحن بكام':6,'التوصيل بكام':6,'بيوصل لحد البيت':5,'لحد البيت':3,'مناطق التوصيل':6,'بتشحنوا':5,'دليفري':5,'التوصيل مجاني':5,'شحن مجاني':5 } },
    { id: 'installment', keys: { 'هل يوجد تقسيط':7,'هل يمكن التقسيط':7,'أريد التقسيط':7,'installments':6,'pay in installments':7,'تقسيط':6,'اقسط':5,'بالقسط':6,'قسط شهري':6,'ادفع على دفعات':7,'الدفع على دفعات':7,'على دفعات':6,'دفعات':4 } },
    { id: 'payment', keys: { 'كيف أدفع':7,'ما طرق الدفع':8,'كيف يمكنني الدفع':8,'هل الدفع عند الاستلام':7,'هل تقبلون الفيزا':7,'هل تقبلون الدفع بالبطاقة':8,'payment':5,'how to pay':6,'cash on delivery':6,'visa':5,'credit card':5,'الدفع':4,'ادفع ازاي':6,'الدفع ازاي':6,'طرق الدفع':6,'في فيزا':6,'فيزا':5,'كاش':4,'فودافون كاش':5,'انستاباي':5,'عند الاستلام':5,'تحويل':3,'ادفع':3,'بطاقه':4,'كارت':3 } },
    { id: 'return', keys: { 'ما سياسة الاستبدال':8,'ما سياسة الاسترجاع':8,'هل يمكن الاستبدال':7,'هل يمكن الاسترجاع':7,'أريد استبدال':7,'أريد استرجاع':7,'return policy':6,'exchange':5,'refund':5,'return':4,'استبدال':6,'استرجاع':6,'ارجاع':5,'ارجع المنتج':6,'ابدل':5,'اغير المنتج':5,'غيرت رايي':5,'مقاس غلط':5,'سياسه الارجاع':6,'يرجع':3,'استبدل':5,'رجوع':3,'المنتج مش عاجبني':5 } },
    { id: 'warranty', keys: { 'هل يوجد ضمان':7,'ما مدة الضمان':8,'هل المنتج له ضمان':7,'warranty':6,'guarantee':5,'ضمان':6,'الضمان':6,'عيب صناعه':6,'لو باظ':5,'لو طلع عيب':6,'صيانه':5,'تصليح':4,'قطع غيار':5,'فيه عيب':6,'طلع عيب':6,'عيب':4 } },
    { id: 'photo_price', keys: { 'أريد تسعير منتج بصورة':8,'لدي صورة منتج':7,'أريد معرفة سعر منتج من صورة':8,'price by photo':6,'send a photo':5,'ابعت صوره':6,'ابعتلك صوره':6,'عندي صوره':6,'تسعير':5,'اسعر':5,'سعر الصوره':6,'الصوره دي بكام':6,'ده بكام في الصوره':5,'صوره منتج':5,'مش لاقي المنتج':4,'بدور على منتج مش لاقيه':6 } },
    { id: 'offers', keys: { 'هل توجد عروض':7,'هل يوجد خصم':7,'ما هي العروض':7,'هل توجد تخفيضات':7,'offers':5,'discount':5,'sale':4,'coupon':5,'عروض':5,'خصومات':5,'خصم':5,'تخفيضات':5,'اوفر':4,'عرض':3,'كوبون':5,'كود خصم':6,'تنزيلات':5,'سيل':4 } },
    { id: 'wholesale', keys: { 'هل توجد أسعار جملة':8,'ما سعر الجملة':7,'أريد الشراء بالجملة':8,'wholesale':6,'bulk price':6,'جمله':6,'بالجمله':6,'كميات':5,'سعر خاص للكميه':6,'تاجر':4,'محل تاني':3,'اخد كميه':5 } },
    { id: 'bride', keys: { 'تجهيز عروس':7,'قائمة تجهيز العروس':8,'أجهز للزواج':7,'bridal':5,'wedding list':6,'تجهيز عرايس':7,'عرايس':6,'جهاز عروسه':7,'قائمه جهاز':6,'ليسته جهاز':6,'بجهز':4,'فرحي':4,'عروسه':5,'جهازي':4 } },
    { id: 'track_order', keys: { 'أريد متابعة طلبي':8,'ما حالة طلبي':8,'أين طلبي':7,'أريد تتبع الطلب':8,'متابعه طلب':7,'متابعه الطلب':7,'track my order':6,'order status':6,'where is my order':6,'حاله الطلب':6,'تتبع الطلب':6,'الطلب وصل فين':6,'طلبي فين':6,'اتسجل الطلب':5,'وصل الطلب':4,'رقم الطلب':4,'الاوردر فين':6,'طلبت ومفيش':5 } },
    { id: 'cancel_order', keys: { 'أريد إلغاء الطلب':8,'أريد إلغاء طلبي':8,'cancel my order':7,'cancel order':7,'الغي الطلب':7,'الغاء الطلب':7,'مش عايز الطلب':6,'كنسل الطلب':7,'اوقف الطلب':6 } },
    { id: 'modify_order', keys: { 'أريد تعديل الطلب':8,'أريد تعديل طلبي':8,'change my order':6,'modify order':6,'اعدل الطلب':7,'اغير الطلب':6,'ازود على الطلب':6,'اشيل من الطلب':6,'تعديل الطلب':7,'اغير العنوان':5,'اغير الرقم':5 } },
    { id: 'store_about', keys: { 'ماذا تبيعون':7,'ما هي منتجاتكم':7,'ما الأقسام':7,'ماذا يوجد لديكم':7,'what do you sell':6,'categories':5,'products':3,'بتبيعوا ايه':6,'عندكم ايه':5,'اقسام المتجر':6,'منتجاتكم':5,'بتشتغلوا في ايه':6,'المتجر بيبيع':6,'انواع المنتجات':5,'في ايه عندكم':6 } },
    { id: 'contact', keys: { 'ما رقم الهاتف':7,'ما رقم الواتساب':8,'كيف أتواصل معكم':8,'أريد رقم الهاتف':7,'whatsapp number':6,'phone number':5,'contact':4,'رقمكم':5,'رقم الواتساب':6,'واتساب':4,'تليفونكم':5,'رقم التليفون':5,'ازاي اكلمكم':6,'للتواصل':4,'موبايلكم':5 } },
    { id: 'complaint', keys: { 'لدي شكوى':8,'أريد تقديم شكوى':8,'المنتج تالف':7,'وصلني منتج خاطئ':7,'أريد الشكوى':7,'complaint':6,'broken':5,'damaged':5,'wrong item':6,'late order':5,'شكوى':6,'زعلان':5,'مكسور':5,'تالف':5,'بايظ':5,'مش شغال':5,'وصل غلط':6,'وصل ناقص':6,'اتاخر الطلب':6,'تاخير':4,'وحش':3,'مش راضي':5,'غلط في الطلب':6,'خدمه وحشه':6 } },
    { id: 'help', keys: { 'عايز مساعدتك':10,'عاوز مساعدتك':10,'عايزه مساعدتك':10,'محتاج مساعدتك':10,'محتاجه مساعدتك':10,'اريد مساعدتك':10,'احتاج مساعدتك':10,'عايز مساعده':9,'عاوز مساعده':9,'محتاج مساعده':9,'اريد مساعده':9,'احتاج مساعده':9,'ممكن تساعدني':9,'تقدر تساعدني':9,'ساعدني':8,'مساعده لو سمحت':9,'ممكن مساعده':9,'عايز حد يساعدني':9,'محتاج حد يساعدني':9,'help me':8,'i need help':9,'need help':8,'can you help':8 } },
    { id: 'human', keys: { 'أريد التحدث مع موظف':9,'تحدث مع موظف':8,'أريد التحدث إلى موظف':9,'هل يمكنني التحدث مع موظف':9,'أريد موظف':7,'أريد التحدث مع خدمة العملاء':9,'talk to a human':7,'customer service':6,'agent':5,'employee':5,'manager':4,'اكلم حد':6,'عايز حد':5,'موظف':5,'صاحب المتجر':5,'خدمه العملاء':5,'انسان':5,'بشري':5,'كلموني':5,'حد يرد':6,'المدير':4,'مسؤول':4 } }
  ];
  function classifyIntent(nRaw) {
    const n = fixTypos(nRaw);
    const words = n.split(' ').filter(Boolean);
    let best = null;
    for (const def of INTENT_DEFS) {
      let score = 0; const hits = [];
      const entries = Object.keys(def.keys).map(phrase => ({ phrase, w: def.keys[phrase], p: norm(phrase) }))
        .sort((a, b) => b.w - a.w);
      const counted = [];
      for (const e of entries) {
        if (counted.some(c => c.indexOf(e.p) !== -1 || e.p.indexOf(c) !== -1)) continue;
        if (n === e.p || n.indexOf(e.p) !== -1) { score += e.w; hits.push(e.phrase); counted.push(e.p); continue; }
        if (e.p.indexOf(' ') === -1 && e.p.length >= 4) {
          const fuzzy = words.some(x => x.length >= 4 && editDistance(x, e.p) <= 1);
          if (fuzzy) { score += e.w * 0.8; hits.push(e.phrase + '~'); counted.push(e.p); }
        }
      }
      if (!best || score > best.score) best = { id: def.id, score, hits };
    }
    return best && best.score >= 3 ? best : null;
  }
  function pickVariant(list) {
    const fresh = list.filter(x => x !== state.lastBotText);
    const pool = fresh.length ? fresh : list;
    return pool[state.fallbackTurn++ % pool.length];
  }
  function cairoHour() {
    try { return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Cairo' }).format(new Date())); }
    catch (_) { return new Date().getHours(); }
  }
  function helpRequestAnswer(nRaw) {
    const n = fixTypos(nRaw);
    const general = /^(عايز|عاوز|عايزه|عاوزه|محتاج|محتاجه|اريد|احتاج|ممكن|تقدر|لو سمحت)? ?(مساعدتك|مساعده|تساعدني|حد يساعدني)( لو سمحت| من فضلك)?$/.test(n)
      || /^(ساعدني|مساعده|help me|i need help|need help|can you help( me)?)$/.test(n);
    const withTopic = /^(عايز|عاوز|عايزه|عاوزه|محتاج|محتاجه|اريد|احتاج) مساعدتك في /.test(n)
      || /^(ممكن|تقدر) تساعدني في /.test(n) || /^ساعدني في /.test(n);
    if (!general && !withTopic) return null;
    state.lastIntent = 'help';
    if (withTopic) return 'حاضر، أنا معاك 🙏 قولي التفاصيل اللي محتاج مساعدة فيها، وأنا أساعدك خطوة بخطوة.';
    return pickVariant([
      'حاضر، أنا معاك 🙏 قولي محتاج مساعدة في إيه بالظبط؟ منتج، طلب، توصيل، ولا حاجة تانية؟',
      'أكيد، أقدر أساعدك 😊 إيه اللي محتاجه؟ اكتب طلبك وأنا أكمل معاك.'
    ]);
  }
  function faqAnswer(nRaw) {
    const n = fixTypos(nRaw);
    const st = (() => { try { return deps.storeSettings() || {}; } catch (_) { return {}; } })();
    const hit = classifyIntent(n);
    if (!hit) return null;
    state.lastIntent = hit.id;
    switch (hit.id) {
      case 'address':
        return pickVariant([
          'إحنا في ' + STORE_FACTS.address + '، وشغالين ' + STORE_FACTS.hours + '. ولو أسهل لك، أجهزلك طلب أونلاين ويوصلك لحد البيت.',
          'مكاننا ' + STORE_FACTS.address + ' 📍 شغالين ' + STORE_FACTS.hours + '. تحب تيجي المحل ولا أجهزلك طلب توصيل؟'
        ]);
      case 'open_now': {
        const h = cairoHour(), open = h >= 9 && h < 23;
        return open ? 'أيوه، إحنا فاتحين دلوقتي ✅ وشغالين لحد 11 بالليل. أقدر أساعدك في إيه؟'
                    : 'إحنا قافلين دلوقتي 🌙 مواعيدنا ' + STORE_FACTS.hours + '. تقدر تتصفح وتجهز طلبك هنا، وهنراجعه لما نفتح.';
      }
      case 'hours':
        return pickVariant([
          'شغالين ' + STORE_FACTS.hours + '، كل أيام الأسبوع.',
          'مواعيدنا كل يوم من 9 الصبح لحد 11 بالليل، من غير إجازة أسبوعية.'
        ]);
      case 'delivery_time':
        return st.shippingPolicy ? String(st.shippingPolicy)
          : 'معاد التوصيل بيتأكد بعد تسجيل الطلب، على حسب منطقتك وضغط الطلبات، عشان يبقى معاد مضبوط مش تخمين. تحب أجهزلك الطلب؟';
      case 'delivery': {
        const known = STORE_FACTS.fees.some(([name]) => n.includes(norm(name.replace('داخل ', ''))));
        let zones = []; try { zones = (deps.shippingZones ? deps.shippingZones() : []) || []; } catch (_) {}
        const zoneKnown = zones.some(z => z && z.name && n.includes(norm(z.name)));
        if (/(بتوصلوا|توصلوا|بتشحنوا|توصيل ل|الشحن ل)/.test(n) && !known && !zoneKnown && !/(بكام|كام|رسوم|مجاني|مناطق)/.test(n))
          return 'إحنا بنوصل في المحلة والغربية: ' + STORE_FACTS.fees.map(([name, fee]) => name + ' ' + deps.money(fee)).join('، ') + '. لو منطقتك بره دول، ابعتلنا على واتساب ' + waNumber() + ' وصاحب المتجر هيأكدلك ينفع ولا لأ.';
        return shippingAnswer(n);
      }
      case 'installment':
        return 'أيوه، التقسيط متاح على شهر أو شهرين بعد موافقة الإدارة. ضيف المنتج للسلة، واختار التقسيط من صفحة السلة، والإدارة هتراجع الطلب قبل اعتماده. بتدور على منتج معين؟';
      case 'payment':
        if (/فيزا|بطاقه|كارت/.test(n)) return 'الفيزا مش متاحة حاليًا. تقدر تدفع كاش عند الاستلام، أو فودافون كاش.';
        if (/انستاباي/.test(n)) return 'المتاح المؤكد عندنا: كاش عند الاستلام أو فودافون كاش. لو تحب إنستاباي، اسأل صاحب المتجر على واتساب ' + waNumber() + ' قبل الطلب.';
        return 'تقدر تدفع كاش عند الاستلام، أو فودافون كاش لو تحب تحوّل قبلها.';
      case 'return':
        return st.returnPolicy ? String(st.returnPolicy)
          : 'الاستبدال والاسترجاع بيتموا بالتنسيق مع صاحب المتجر على واتساب ' + waNumber() + '. ابعت اسم المنتج وصورة المشكلة، وهو هيقولك أنسب حل على حسب الحالة.';
      case 'warranty':
        return 'الضمان بيختلف من منتج للتاني، فمش هأكدلك مدة من عندي. ابعت اسم المنتج أو صورته على واتساب ' + waNumber() + '، وصاحب المتجر هيقولك ضمانه بالظبط.';
      case 'photo_price':
        return { text: 'ابعت صورة واضحة للمنتج على واتساب ' + waNumber() + '، ولو فيه مقاس اكتبه معاها. وهنقولك سعره ومتوفر ولا لأ 📷', link: { href: waHref('عايز أسعّر منتج، هبعت صورته'), label: 'ابعت الصورة على واتساب' } };
      case 'offers':
        return 'العروض بتتغير على حسب المنتج. اكتب اسم اللي في بالك وأقولك سعره الحالي، أو شوف قسم العروض في المتجر لأحدث الخصومات.';
      case 'wholesale':
        return 'سعر الجملة بيتحدد على حسب المنتج والكمية. ابعت اسم المنتج والكمية على واتساب ' + waNumber() + '، وصاحب المتجر هيعملك سعر خاص.';
      case 'bride':
        return 'ألف مبروك 🎉 نساعدك تجهز المطبخ والحمام وأدوات البيت خطوة بخطوة. ابعت قائمة احتياجاتك أو ميزانيتك التقريبية على واتساب ' + waNumber() + '، أو نبدأ هنا: مطبخ ولا حمام ولا مفروشات؟';
      case 'track_order':
        return checkOrderStatusText();
      case 'cancel_order':
        return 'لو لسه بنجهز الطلب هنا، اكتب «إلغاء» وأنا أوقفه. ولو اتسجل خلاص، ابعت رقمه لصاحب المتجر على واتساب ' + waNumber() + ' عشان يلغيه قبل الشحن.';
      case 'modify_order':
        return 'لو الطلب اتسجل، ابعت رقمه والتعديل لصاحب المتجر على واتساب ' + waNumber() + '. ولو لسه بنجهزه هنا، قولي التعديل وأنا أعمله في السلة.';
      case 'store_about': {
        const cats = [...new Set(catalog().map(p => p.category).filter(Boolean))].slice(0, 8);
        return 'إحنا متجر أدوات منزلية وكهربائية في المحلة الكبرى' + (cats.length ? '. أقسامنا: ' + cats.join('، ') : '') + '. بتدور على حاجة معينة؟ اكتب اسمها وأدورلك عليها.';
      }
      case 'contact':
        return { text: 'واتساب المتجر ' + waNumber() + '، كلمنا في أي وقت ' + STORE_FACTS.hours + '.', link: { href: waHref(''), label: 'افتح واتساب' } };
      case 'help':
        return helpRequestAnswer(n) || 'حاضر، أنا معاك 🙏 قولي محتاج مساعدة في إيه بالظبط؟';
      default:
        return null;
    }
  }
  function checkOrderStatusText() {
    if (!state.orderKey) return 'لسه مفيش طلب بدأته معايا هنا. لو طلبت قبل كده، ابعت رقم الطلب على واتساب ' + waNumber() + ' وهنراجع حالته. ولو عايز تطلب دلوقتي، اكتب «اطلبلي».';
    return null;
  }
  function isComplaint(n) {
    const hit = classifyIntent(fixTypos(n));
    return !!(hit && hit.id === 'complaint' && hit.score >= 4);
  }
  function identityAnswer(nRaw) {
    const n = fixTypos(nRaw);
    /* طلب التحدث لصاحب المتجر يبقى تحويلًا، لا سؤال هوية */
    if (/(عايز|عاوز|محتاج|اريد|اود|ممكن).{0,24}(اكلم|اتكلم|اتواصل|كلم|وصلني|حولني).{0,24}(صاحب|مدير|مسؤول|موظف)/.test(n)
        || /^(اكلم|اتكلم مع|وصلني ب|حولني ل|كلمني ب).{0,24}(صاحب المتجر|صاحب المحل|المدير|المسؤول)$/.test(n)) return null;
    if (/(اسم صاحب المتجر|اسم صاحب المحل|مين صاحب المتجر|مين صاحب المحل|من صاحب المتجر|من صاحب المحل|صاحب المتجر مين|صاحب المحل مين|المتجر بتاع مين|المحل بتاع مين|متجر مين ده|محل مين ده|انت تعرف صاحب المتجر|تعرف صاحب المتجر|انت تعرف اسم صاحب|مين المدير|من المدير|مدير المتجر مين|مين المسؤول عن المتجر|من المسؤول عن المتجر|who is the owner|owner name)/.test(n))
      return 'أيوه أعرفه 😊 صاحب متجر النور هو المهندس أحمد محمد السيد، صاحب المتجر. المتجر متخصص في الأدوات المنزلية والكهربائية في ' + STORE_FACTS.address + '، وشغال ' + STORE_FACTS.hours + '. وأنا مساعد ذكي للمتجر، أقدر أساعدك هنا في المنتجات والطلبات، ولو عايز تكلم المهندس أحمد أو موظف بشري اكتب «طلب موظف» وهيرد عليك هنا في نفس الدردشة، أو واتساب المتجر ' + STORE_FACTS.whatsapp + '.';
    if (/(مين عملك|من عملك|مين صنعك|من صنعك|مين برمجك|من برمجك|مين طورك|انت من صنع مين|who made you)/.test(n))
      return 'أنا مساعد ذكي معمول خصيصًا لمتجر النور عشان أساعد عملاءه هنا في الدردشة 😊 صاحب المتجر هو المهندس أحمد محمد السيد، ولو عايز موظف بشري اكتب «طلب موظف».';
    if (/^(انت موظف|انت انسان|انت بشر|انت روبوت|انت حقيقي|انت ذكاء اصطناعي|انت مين|مين انت|اسمك ايه|مين حضرتك|ما اسمك|عرف بنفسك)( ولا ايه| بجد)?$/.test(n))
      return 'أنا مساعد ذكي لمتجر النور، مش موظف بشري 😊 أقدر أدردش وأدورلك على منتج وأجهز طلبك هنا. صاحب المتجر هو المهندس أحمد محمد السيد، ولو عايز موظف بشري اكتب «طلب موظف» وهيرد عليك هنا في نفس الدردشة، أو كلمه على واتساب ' + STORE_FACTS.whatsapp + '.';
    return null;
  }
  function wantsHuman(n) {
    if (identityAnswer(n)) return false;
    const hit = classifyIntent(fixTypos(n));
    return !!(hit && hit.id === 'human' && hit.score >= 4);
  }

  /* رياكت المساعد على رسالة العميل: مرة واحدة، وللرسائل المناسبة بس */
  function assistantReaction(text) {
    const n = fixTypos(norm(text));
    if (!n) return null;
    const transactional = /(بكام|سعر|سعره|العنوان|عنوانكم|مكانكم|التوصيل|الشحن|الدفع|ادفع|عايز|عاوزه|عاوز|محتاج|محتاجه|ضيف|هات|اطلب|موجود|متوفر|مقاس|الوان|خامه|ماركه)/.test(n);
    /* مرحلة 4: غضب أو حزن واضح: قلب داعم، وفرحة واضحة: احتفال */
    const emo = emotionDetect(text);
    if (emo.kind === 'anger' || emo.kind === 'sad') return '❤️';
    const talkItem0 = smallTalkMatch(n);
    if (!transactional && talkItem0 && ['greeting','howareyou','thanks','bye','social','religious','occasion'].includes(talkItem0.kind)) return '❤️';
    if (emo.kind === 'joy' && emo.level >= 2) return '🎉';
    /* شكوى أو زعل: قلب داعم، من غير أي هزار */
    if (isComplaint(n) || /(زعلان|زعلانه|مضايق|مضايقه|مش كويس|مش تمام|تعبان|تعبانه|حزين|حزينه|مش مبسوط|مش مبسوطه|قلقان|قلقانه|خايف|خايفه)/.test(n)) return '❤️';
    /* فرحة أو مناسبة */
    if (/(مبروك|فرحان|فرحانه|مبسوط|مبسوطه|سعيد|سعيده|نجحت|نجحنا|عيد ميلادي|خطوبتي|فرحي قرب|اتجوزت|استلمت الطلب|وصلني الطلب|الطلب وصل)/.test(n)) return '🎉';
    /* تأكيد أو طلب صريح */
    if (state.stage === 'confirm' && state.preview && replyKind(n) === 'yes') return '👍';
    if (/^(تمام|ماشي|موافق|موافقه|اكد|اكدلي|يلا)( و | )(اطلب|اطلبلي|نفذ|نفذه|خلص|اعمل الطلب|كمل الطلب)$/.test(n) && /(اطلب|نفذ|خلص|اعمل|كمل)/.test(n)) return '👍';
    if (/^(اطلبلي|اطلب|نفذ الطلب|اعمل الطلب|اكد الطلب|كمل الطلب|ضيفه|ضيفها|هاته|هاتها|احجزه|احجزها)$/.test(n)) return '👍';
    /* شكر أو مدح */
    if (/(شكرا|متشكر|متشكره|ميرسي|تسلم|تسلمي|جزاك الله|ربنا يبارك|بارك الله فيك)/.test(n)) return '❤️';
    if (/(خدمه حلوه|تعامل راقي|تعامل جميل|احسن متجر|افضل متجر|عجبني التعامل|عجبتني الخدمه|برافو عليكم|عاش يا|شغل جميل|شغل ممتاز)/.test(n)) return '❤️';
    if (!transactional && /(جميل اوي|جميل قوي|ممتاز|رائع|تحفه|عجبني|عجبتني|حلو اوي|حلو قوي)/.test(n)) return '❤️';
    /* تحية ودودة أو سؤال عن الحال أو رد اجتماعي: من غير سؤال شراء في نفس الرسالة */
    if (!transactional && /(عامل ايه|عامله ايه|عاملين ايه|ازيك|ازيكم|اخبارك|اخباركم|اخبارك ايه|ايه الاخبار|اخبار الدنيا|ايه الدنيا|الدنيا ايه|الدنيا عامله ايه|عامله ايه الدنيا|ايه النظام|النظام ايه|ازاي حالك|ازاي الحال|الحال ايه|وحشتني|وحشتيني|وحشتونا|وحشتنا|وحشنا)/.test(n)) return '❤️';
    if (!transactional && /^(السلام عليكم|سلام عليكم|وعليكم السلام|اهلا|هلا|هاي|hi|hello|مرحبا|يا هلا|هلا والله|يا مرحبا|سلامات|تحياتي|اهلا وسهلا|منور|منوره|منورين|نورت|نورتنا|نورتونا|منور الدنيا|صباح الخير|صباح النور|صباح الفل|صباح الورد|صباح الياسمين|مساء الخير|مساء النور|مساء الفل|مساء الورد|مساء الياسمين|كل سنه وانت طيب|كل سنه وانتو طيبين|جمعه مباركه|رمضان كريم|عيد سعيد|عيد مبارك)( يا| بيك| بيكم| وسهلا| والله)?$/.test(n)) return '❤️';
    if (/^(كويس|كويسه|تمام|الحمد لله|تمام الحمد لله|ماشي|اوك|اوكي|حاضر|طيب|جميل|حلو|ممتاز|بخير|زي الفل|عال العال|ok|okay)( الحمد لله)?$/.test(n)) return '❤️';
    if (/^(انا كويس|انا كويسه|انا تمام|بخير الحمد لله|تمام الحمد لله|كويس الحمد لله|كويسه الحمد لله)$/.test(n)) return '❤️';
    if (/^(باي|مع السلامه|سلام|bye|تصبح على خير|تصبحي على خير)$/.test(n)) return '❤️';
    return null;
  }
  function productAttrAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    const hasWord = (...ws) => ws.some(w => new RegExp('(^|\\s)' + w + '(\\s|$)').test(n));
    const wantsSize = hasWord('مقاس','مقاسات','احجام','حجم','المقاس','المقاسات');
    const wantsColor = hasWord('لون','الوان','اشكال','شكل','اللون','الالوان');
    const wantsMaterial = hasWord('خامه','خامتها','خامته','الخامه','ماده','مصنوع','مصنوعه','ستانلس','بلاستيك','زجاج','خشب','سيليكون','تيفال','جرانيت','الومنيوم','نحاس');
    const wantsBrand = hasWord('ماركه','الماركه','براند','صناعه','مستورد','محلي') || /بلد المنشا/.test(n);
    if (!wantsSize && !wantsColor && !wantsMaterial && !wantsBrand) return null;
    let p = null;
    const m = matchProduct(t, catalog());
    if (m.action === 'add') p = m.product;
    else if (state.lastProduct) p = state.lastProduct;
    if (!p) { const ci = classifyIntent(n); if (ci && ['return','warranty','complaint','human'].includes(ci.id)) return null; return 'تقصد أنهي منتج؟ اكتب اسمه، وأقولك اللي مسجل عندي عن مقاساته وألوانه وخامته.'; }
    state.lastProduct = p;
    const parts = [], missing = [];
    if (wantsSize) {
      if (p.sizes && p.sizes.length) parts.push('المقاسات: ' + p.sizes.join(' / '));
      else missing.push('المقاسات');
    }
    if (wantsColor) {
      const cols = (p.colors || []).map(c => typeof c === 'string' ? c : (c && c.name)).filter(Boolean);
      if (cols.length) parts.push('الألوان: ' + cols.join(' / ')); else missing.push('الألوان');
    }
    if (wantsMaterial) { if (p.fabric) parts.push('الخامة: ' + p.fabric); else missing.push('الخامة'); }
    if (wantsBrand) { if (p.brand) parts.push('الماركة: ' + p.brand); else missing.push('الماركة'); }
    const head = parts.length ? p.name + ' — ' + parts.join(' · ') + '.' : '';
    const tail = missing.length
      ? 'مش مسجل عندي ' + missing.join(' و') + ' لـ' + p.name + '، فمش هخمن. اسألنا على واتساب ' + waNumber() + ' وهنأكدلك قبل الطلب.'
      : 'تحب أضيفه للسلة؟';
    return [head, tail].filter(Boolean).join('\n');
  }
  function recommendationAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    const budgetM = n.match(/(?:ميزانيتي|ميزانيه|حدود|لحد|اقل من|تحت|معايا|في حدود)\s*(\d{2,6})/) || n.match(/(\d{2,6})\s*(?:جنيه)?\s*(?:بس|حد اقصى)/);
    const wantsAlt = /(بديل|ارخص|اقترح|تنصحني|رشحلي|ايه الاحسن|ايه الافضل|مناسب ل)/.test(n);
    if (!wantsAlt && !budgetM) return null;
    if (budgetM) { state.budget = Number(budgetM[1]); saveMemory(); }
    const budget = budgetM ? Number(budgetM[1]) : (wantsAlt ? state.budget : null);
    let pool = catalog().filter(p => Number(p.price) > 0);
    if (state.lastProduct && state.lastProduct.category)
      pool = pool.filter(p => p.category === state.lastProduct.category && String(p.id) !== String(state.lastProduct.id));
    if (budget) pool = pool.filter(p => Number(p.price) <= budget);
    if (/(ارخص)/.test(n) && state.lastProduct) pool = pool.filter(p => Number(p.price) < Number(state.lastProduct.price));
    pool.sort((a, b) => rankProduct(b, budget || state.budget) - rankProduct(a, budget || state.budget) || Number(a.price) - Number(b.price));
    const top = pool.slice(0, 4);
    if (!top.length) return 'مش لاقي بديل مناسب في اللي عندي دلوقتي. ابعت اللي في بالك وميزانيتك على واتساب ' + waNumber() + '، وهنرشحلك أقرب حاجة.';
    state.options = top; state.stage = 'ask_product'; state.pendingQty = 1;
    return { text: (budget ? 'في حدود ' + budget + ' جنيه، دي أقرب اختيارات عندنا:\n' : 'دي بدائل قريبة عندنا:\n')
      + top.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أضيفهولك، أو قولي هتستخدمه في إيه وأرشحلك الأنسب.',
      products: cardsOf(top), chips: optionChips(top) };
  }
  function contextAnswer(nRaw) {
    const n = fixTypos(nRaw).replace(/^(طب|طيب)\s+/, '');
    if (/^(و)?(التوصيل|الشحن)( ايه| بكام| كام)?$/.test(n)) { state.lastIntent = 'delivery'; return shippingAnswer(n); }
    if (/^(و)?(العنوان|المكان|مكانكم)( ايه| فين)?$/.test(n)) { state.lastIntent = 'address'; return 'إحنا في ' + STORE_FACTS.address + '، وشغالين ' + STORE_FACTS.hours + '.'; }
    if (/^(و)?(الدفع|ادفع)( ازاي)?$/.test(n)) { state.lastIntent = 'payment'; return 'الدفع كاش عند الاستلام، أو فودافون كاش لو تحب تحوّل.'; }
    if (/^(و)?(المواعيد|بتفتحوا|بتقفلوا)( امتى)?$/.test(n)) { state.lastIntent = 'hours'; return 'شغالين ' + STORE_FACTS.hours + '، كل أيام الأسبوع.'; }
    if (/^(يعني ايه|مش فاهم|مش فاهمه|وضح|وضحلي|ازاي يعني)$/.test(n)) {
      if (state.lastIntent === 'delivery') return 'يعني رسوم التوصيل بتتحدد على حسب منطقتك، وبتتضاف على تمن المنتجات. قولي إنت منين وأقولك الرقم بالظبط.';
      if (state.lastIntent === 'payment') return 'يعني تقدر تدفع كاش لما الطلب يوصلك، أو تحوّل فودافون كاش قبلها. اللي يريحك.';
      if (state.lastProduct) return 'أقصد ' + priceLine(state.lastProduct) + '. تحب أضيفه للسلة ولا أوريك بدائل؟';
      return 'أقصد إني أقدر أساعدك في: سعر منتج، العنوان والمواعيد، التوصيل والدفع، أو تجهيز طلب. قولي أنهي واحدة.';
    }
    if (/^(وبعدين|بعدين|ايه الخطوه|نكمل ازاي|تمام وبعدين)$/.test(n)) {
      if (state.stage === 'confirm') return 'الخطوة الجاية: راجع معاينة الطلب، ولو كل حاجة صح اكتب «تمام» وأنا أنفذه.';
      if (state.stage === 'collect') return 'الخطوة الجاية: ابعت رقم تليفونك وعنوانك بالتفصيل، وبعدها أعرض عليك الطلب كامل قبل التنفيذ.';
      if (state.lastProduct) return 'الخطوة الجاية: لو ' + state.lastProduct.name + ' مناسبك اكتب «ضيفه» وأضيفه للسلة، أو «اطلبلي» نكمل الطلب على طول.';
      return 'الخطوة الجاية على حسب اللي محتاجه: اكتب اسم منتج أدورلك عليه، أو اسألني عن العنوان والتوصيل والدفع.';
    }
    return null;
  }
  function fallbackAnswer(t) {
    const n = fixTypos(norm(t));
    const near = classifyIntent(n);
    let ask = 'قولي قصدك في أنهي حاجة بالظبط: منتج معين، ولا العنوان، ولا التوصيل، ولا الدفع؟ اكتب اختيارك وأنا أكمل معاك على طول.';
    if (/(سعر|بكام|تمن|ثمن)/.test(n)) ask = 'تقصد سعر أنهي منتج؟ اكتب اسمه أو ابعت صورته، وأقولك سعره ومتوفر ولا لأ من غير تخمين.';
    else if (/(موجود|متوفر|عندكم|في منه)/.test(n)) ask = 'تقصد توفر أنهي منتج؟ اكتب اسمه بالظبط أو ابعت صورته، وأأكدلك من الكتالوج.';
    else if (/(طلب|اوردر|شحنه|وصل)/.test(n)) ask = 'ده سؤال عن طلب موجود ولا عايز تعمل طلب جديد؟ لو موجود ابعت رقم الطلب أو رقم التليفون، ولو جديد قولي اسم المنتج.';
    else if (/(ازاي|كيف|طريقه|اعمل)/.test(n)) ask = 'عايز تعرف الطريقة لإيه بالظبط: تطلب منتج، تدفع، ولا تتابع طلبك؟ اختار واحدة وأشرحها خطوة خطوة.';
    else if (near && near.id) ask = 'أقرب حاجة فهمتها إن سؤالك عن «' + ({address:'العنوان',hours:'المواعيد',delivery:'التوصيل',payment:'الدفع',price:'السعر',availability:'التوفر',order:'الطلب',photo_price:'تسعير بصورة',complaint:'شكوى',human:'موظف'}[near.id] || 'طلبك') + '». ده قصدك فعلًا؟ اكتب «أيوه» أكمل، أو وضّحلي بكلمة زيادة.';
    const variants = [
      ask,
      'خلينا نوصل للإجابة: ' + ask,
      ask + ' ولو حابب، اسأل صاحب المتجر على واتساب ' + waNumber() + '.'
    ];
    return { text: pickVariant(variants), link: { href: waHref('عندي سؤال: ' + t), label: 'اسأل على واتساب' },
      chips: [{ label: 'سعر منتج', send: 'عايز اعرف سعر منتج' }, { label: 'العنوان والمواعيد', send: 'أين موقعكم؟' }, { label: 'التوصيل والدفع', send: 'ما سعر الشحن؟' }, { label: 'أطلب منتج', send: 'أريد طلب منتج' }] };
  }

  /* ================= مرحلة 1: فرانكو/إنجليزي + ذاكرة + مقارنة + سلة + شكاوى ================= */
  const FRANCO_PHRASES = [
    ['3amel eh','عامل ايه'],['3amla eh','عامله ايه'],['ezayak','ازيك'],['ezayek','ازيك'],['eh el donia','ايه الدنيا'],
    ['eh el akhbar','ايه الاخبار'],['sabah el kheir','صباح الخير'],['masa2 el kheir','مساء الخير'],
    ['el salam 3aleikom','السلام عليكم'],['assalamu alaikum','السلام عليكم'],['ahlan','اهلا'],['shokran','شكرا'],
    ['enta feen','انتوا منين'],['entou feen','انتوا منين'],['el 3enwan','العنوان'],['3enwankom','عنوانكم'],
    ['bekam','بكام'],['bikam','بكام'],['se3r','سعر'],['3ayez','عايز'],['3ayza','عايزه'],['3awz','عاوز'],
    ['me7tag','محتاج'],['ashtry','اشتري'],['otlob','اطلب'],['el tawseel','التوصيل'],['tawseel','توصيل'],
    ['el daf3','الدفع'],['edfa3','ادفع'],['mawgood','موجود'],['motawafar','متوفر'],['shaghalen','شغالين'],
    ['fate7en','فاتحين'],['emta','امتى'],['feen','فين'],['ezay','ازاي'],['keda','كده'],['awel','اول'],
    ['kenka','كنكه'],['tasa','طاسه'],['7alla','حله'],['siniya','صينيه'],['kobaya','كوبايه'],['ma3la2a','معلقه'],
    ['khalat','خلاط'],['ghalaya','غلايه'],['marwa7a','مروحه'],['lamba','لمبه'],['shibshib','شبشب'],
    ['fota','فوطه'],['batanya','بطانيه'],['makhada','مخده'],['segada','سجاده'],['meraya','مرايه'],
    ['korsi','كرسي'],['tarabeza','ترابيزه'],['tab2','طبق'],['shokwa','شكوى'],['mowazaf','موظف'],
    ['motab3et talab','متابعه طلب'],['talab','طلب'],['montagat','منتجات'],['taqyeem','تقييم'],['mashy','ماشي'],
    ['tamam','تمام'],['kwayes','كويس'],['el 7amd lellah','الحمد لله'],['ma3 el salama','مع السلامه']
  ];
  function francoToArabic(text) {
    let t = ' ' + String(text || '').toLowerCase() + ' ';
    if (!/[a-z]/.test(t)) return String(text || '');
    for (const [fr, ar] of FRANCO_PHRASES) {
      t = t.split(' ' + fr + ' ').join(' ' + ar + ' ');
      t = t.split(' ' + fr + '?').join(' ' + ar + '?');
    }
    return t.trim();
  }
  function productCard(p) {
    if (!p) return null;
    let url = '';
    try { if (deps && typeof deps.productUrl === 'function') url = String(deps.productUrl(p.id) || ''); } catch (_) {}
    return { id: String(p.id), name: p.name || '', price: Number(p.price) || 0,
      image: p.imageThumb || p.image || '', stock: Number(p.stock ?? 999), category: p.category || '', url };
  }
  function cardsOf(list) { return (list || []).map(productCard).filter(Boolean); }
  function optionChips(list) { return (list || []).map((p, i) => ({ label: (i + 1) + ' · ' + p.name, send: String(i + 1) })); }

  /* ذاكرة سياق محلية: اسم/تليفون/عنوان/ميزانية/قسم مفضل/آخر منتج/شكاوى/تقييم */
  function memoryKey() { try { return 'noor_asst_memory_' + String((deps && deps.storeId && deps.storeId()) || 'main'); } catch (_) { return 'noor_asst_memory_main'; } }
  function memoryObject() {
    return {
      name: state.name || null, phone: state.phone || null, address: state.address || null,
      budget: state.budget || null, prefCategory: state.prefCategory || null,
      lastProduct: state.lastProduct ? productCard(state.lastProduct) : null,
      seenProducts: (state.seenProducts || []).slice(-12),
      complaints: (state.complaints || []).slice(-10), rating: state.rating || null, orderKey: state.orderKey || null,
      jokeIdx: state.jokeIdx || 0, training: (state.training || []).slice(-30),
      cartReminderOptIn: !!state.cartReminderOptIn, remindedCartKey: state.remindedCartKey || null, reservation: state.reservation || null,
      /* مرحلة 6: استعادة سياق المحادثة بعد تحديث الصفحة */
      stage: ['ask_product','collect_summary','collect_feedback','complaint_collect','rate_collect'].includes(state.stage) ? state.stage : null,
      optionIds: (state.options || []).map(p => String(p.id)).slice(0, 4),
      pendingQty: state.pendingQty || 1, note: state.note || null, priceAlerts: (state.priceAlerts || []).slice(-10), contextTrail: (state.contextTrail || []).slice(-20), preferences: state.preferences || { likes: [], dislikes: [] }, notes: (state.notes || []).slice(-10), goal: state.goal || null, lastProducts: (state.lastProducts || []).slice(-6), fragmentQuery: (state.fragmentQuery || []).slice(-4), storyIdx: state.storyIdx || 0, dailyIdx: state.dailyIdx || 0, cultureIdx: state.cultureIdx || 0, updatedAt: Date.now()
    };
  }
  let memorySyncTimer = null;
  function saveMemory() {
    try { localStorage.setItem(memoryKey(), JSON.stringify(memoryObject())); } catch (_) {}
    /* مرحلة 6: مزامنة الذاكرة على مستند العميل نفسه (مسار قائم، بلا تغيير قواعد)،
       بتأجيل قصير حتى لا نكتب مع كل حرف. التدهور صامت لو تعذرت. */
    try {
      if (deps && typeof deps.persistMemory === 'function') {
        clearTimeout(memorySyncTimer);
        memorySyncTimer = setTimeout(() => { try { deps.persistMemory(memoryObject()); } catch (_) {} }, 1500);
      }
    } catch (_) {}
  }
  function applyMemory(m) {
    if (!m || typeof m !== 'object') return;
    if (m.name) state.name = m.name;
    if (m.phone) state.phone = m.phone;
    if (m.address) state.address = m.address;
    if (m.budget) state.budget = m.budget;
    if (m.prefCategory) state.prefCategory = m.prefCategory;
    if (Array.isArray(m.complaints)) state.complaints = m.complaints;
    if (m.rating) state.rating = m.rating;
    if (m.orderKey) state.orderKey = m.orderKey;
    if (m.reservation) state.reservation = m.reservation;
    if (Number.isFinite(m.jokeIdx)) state.jokeIdx = m.jokeIdx;
    if (Array.isArray(m.training)) state.training = m.training;
    if (Array.isArray(m.seenProducts)) state.seenProducts = m.seenProducts.slice(-12);
    if (m.note) state.note = m.note;
    if (Array.isArray(m.priceAlerts)) state.priceAlerts = m.priceAlerts.slice(-10);
    if (Array.isArray(m.contextTrail)) state.contextTrail = m.contextTrail.slice(-20);
    if (m.preferences && typeof m.preferences === 'object') state.preferences = { likes: Array.isArray(m.preferences.likes) ? m.preferences.likes.slice(-12) : [], dislikes: Array.isArray(m.preferences.dislikes) ? m.preferences.dislikes.slice(-12) : [] };
    if (Array.isArray(m.notes)) state.notes = m.notes.slice(-10);
    if (m.goal) state.goal = m.goal;
    if (Array.isArray(m.lastProducts)) state.lastProducts = m.lastProducts.slice(-6);
    if (Array.isArray(m.fragmentQuery)) state.fragmentQuery = m.fragmentQuery.slice(-4);
    if (Number.isFinite(m.storyIdx)) state.storyIdx = m.storyIdx;
    if (Number.isFinite(m.dailyIdx)) state.dailyIdx = m.dailyIdx;
    if (Number.isFinite(m.cultureIdx)) state.cultureIdx = m.cultureIdx;
    state.cartReminderOptIn = !!m.cartReminderOptIn;
    if (m.remindedCartKey) state.remindedCartKey = m.remindedCartKey;
    if (m.lastProduct && m.lastProduct.id) {
      const found = catalog().find(p => String(p.id) === String(m.lastProduct.id));
      state.lastProduct = found || m.lastProduct;
    }
    if (m.stage && (state.stage === 'idle' || !state.options)) {
      const opts = (m.optionIds || []).map(id => catalog().find(p => String(p.id) === String(id))).filter(Boolean);
      if (m.stage !== 'ask_product' || opts.length) {
        state.stage = m.stage; state.options = opts.length ? opts : state.options;
        state.pendingQty = m.pendingQty || 1;
      }
    }
  }
  async function syncRemoteMemory() {
    try {
      if (deps && typeof deps.fetchMemory === 'function') {
        const remote = await deps.fetchMemory();
        if (remote && Object.keys(remote).length) { applyMemory(remote); saveMemory(); }
      }
    } catch (_) {}
    return state;
  }
  function trackSeen(product) {
    try {
      if (!product || !product.id) return;
      const card = productCard(product);
      state.seenProducts = (state.seenProducts || []).filter(p => String(p.id) !== String(card.id)).concat(card).slice(-12);
      if (product.category) state.prefCategory = product.category;
    } catch (_) {}
  }
  function loadMemory() {
    try { applyMemory(JSON.parse(localStorage.getItem(memoryKey()) || '{}')); } catch (_) {}
  }
  function memoryAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    const nameM = String(t).match(/(?:اسمي|انا اسمي|my name is)\s+([\u0600-\u06FFa-zA-Z ]{2,30})/i);
    if (nameM && !/(عايز|عاوز|محتاج|بكام)/.test(n)) {
      state.name = nameM[1].trim().replace(/\s+/g, ' '); saveMemory();
      return 'اتشرفت بيك يا ' + state.name.split(' ')[0] + ' 😊 هافتكر اسمك هنا. أقدر أساعدك في إيه؟';
    }
    if (/(افتكر اني|خليك فاكر|سجل عندك)/.test(n)) {
      const rest = String(t).replace(/.*(افتكر اني|خليك فاكر|سجل عندك)\s*/, '').trim();
      if (rest) { state.note = rest.slice(0, 160); try { localStorage.setItem(memoryKey() + '_note', state.note); } catch (_) {} saveMemory(); }
      return rest ? 'تمام، سجلتها عندي هنا: «' + rest.slice(0, 120) + '».' : 'قولي اللي عايزني أفتكره في جملة واحدة.';
    }
    if (/(انت فاكرني|فاكرني|تعرفني|ايه اللي تعرفه عني|بياناتي عندك)/.test(n)) {
      const bits = [];
      if (state.name) bits.push('اسمك ' + state.name);
      if (state.phone) bits.push('تليفونك ' + state.phone);
      if (state.address) bits.push('عنوانك ' + state.address);
      if (state.budget) bits.push('ميزانيتك حوالين ' + state.budget + ' جنيه');
      if (state.prefCategory) bits.push('مهتم بقسم ' + state.prefCategory);
      if (state.lastProduct) bits.push('آخر منتج سألت عنه ' + state.lastProduct.name);
      if ((state.seenProducts || []).length) bits.push('شفت قبل كده: ' + state.seenProducts.slice(-3).map(p => p.name).join('، '));
      let note = ''; try { note = localStorage.getItem(memoryKey() + '_note') || ''; } catch (_) {}
      if (note) bits.push('ملحوظتك: ' + note);
      return bits.length ? 'أيوه فاكرك 😊 اللي مسجله عندي هنا: ' + bits.join('، ') + '. تحب نكمل منين؟'
        : 'لسه ما سجلتش عندي حاجة عنك. قولي اسمك أو المنتج اللي بتدور عليه وأنا أفتكره هنا.';
    }
    if (/(امسح بياناتي|انسى بياناتي|امسح اللي تعرفه)/.test(n)) {
      state.name = state.phone = state.address = state.budget = state.prefCategory = null; state.lastProduct = null;
      state.training = []; state.seenProducts = []; state.complaints = []; state.rating = null; state.note = null;
      state.reservation = null; state.contextTrail = []; state.preferences = { likes: [], dislikes: [] }; state.notes = []; state.goal = null; state.lastProducts = []; state.fragmentQuery = []; state.cartReminderOptIn = false; state.remindedCartKey = null; state.priceAlerts = []; state.picker = null; state.game = null;
      try {
        localStorage.removeItem(memoryKey()); localStorage.removeItem(memoryKey() + '_note');
        localStorage.removeItem('noor_chat_draft');
        if (chatKey) localStorage.removeItem(chatKey);
      } catch (_) {}
      try { if (deps && typeof deps.persistMemory === 'function') deps.persistMemory(null); } catch (_) {}
      return 'تمام، مسحت اللي كان مسجل عندي عنك: الاسم والتليفون والعنوان والميزانية والقسم المفضل والمنتجات اللي شفتها والملحوظات، من الجهاز ومن نسخة حسابك عندنا. المحادثة اللي قدامك دلوقتي هتفضل ظاهرة لحد ما تقفلها.';
    }
    return null;
  }


  /* ================= مرحلة 13: فهم وذاكرة أعمق وسياق متعدد الرسائل ================= */
  function contextTrailPush(kind, value) {
    try {
      const item = { kind: String(kind || ''), value: String(value || '').slice(0, 160), at: Date.now() };
      if (!item.value) return;
      state.contextTrail = (state.contextTrail || []).filter(x => !(x.kind === item.kind && x.value === item.value)).concat(item).slice(-20);
    } catch (_) {}
  }
  function rememberLastProducts(list) {
    const cards = cardsOf((list || []).filter(Boolean)).slice(0, 6);
    if (cards.length) { state.lastProducts = cards; state.lastProduct = (list || []).filter(Boolean)[0] || state.lastProduct; }
    return cards;
  }
  function preferenceList(kind) {
    state.preferences = state.preferences || { likes: [], dislikes: [] };
    if (!Array.isArray(state.preferences[kind])) state.preferences[kind] = [];
    return state.preferences[kind];
  }
  function phase13Answer(nRaw, t) {
    const n = fixTypos(nRaw);
    /* تصحيح صريح: لا نمسح ميزة، نصحح السياق فقط */
    if (/(امسح|انسى|الغي) (الميزانيه|ميزانيتي)/.test(n)) {
      state.budget = null; contextTrailPush('correction', 'مسح الميزانية'); saveMemory();
      return 'تمام، مسحت الميزانية اللي كنت فاكرها. قولي حدودك الجديدة أو اختار براحتك.';
    }
    if (/(امسح|انسى) (اخر منتج|المنتج ده)/.test(n)) {
      state.lastProduct = null; state.options = null; if (state.stage === 'ask_product') state.stage = 'idle';
      contextTrailPush('correction', 'نسيان آخر منتج'); saveMemory();
      return 'تمام، نسيت آخر منتج. قولي بتدور على إيه من الأول.';
    }
    const correction = String(t).match(/(?:لا\s*)?(?:مش دي|مش ده|قصدي|اقصد|غيرها ل|بدلها ب)\s+(.{2,80})/);
    if (correction && !/(العنوان|التليفون|رقمي)/.test(n)) {
      const target = correction[1].trim();
      const m = matchProduct(target, catalog());
      contextTrailPush('correction', target);
      if (m.action === 'add') {
        state.lastProduct = m.product; rememberLastProducts([m.product]); trackSeen(m.product); saveMemory();
        return { text: 'تمام، صححتها ✅ قصدك ' + priceLine(m.product) + '. تحب أضيفه للسلة؟',
          products: cardsOf([m.product]), chips: [{ label: 'ضيفه للسلة', send: 'ضيفه' }, { label: 'بديل أرخص', send: 'بديل ارخص' }] };
      }
      if (m.action === 'ask') {
        state.options = m.options; state.stage = 'ask_product'; rememberLastProducts(m.options); saveMemory();
        return { text: 'تمام، دي أقرب اختيارات لتصحيحك:\n' + m.options.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم.',
          products: cardsOf(m.options), chips: optionChips(m.options) };
      }
      return 'تمام، فهمت التصحيح: «' + target.slice(0, 80) + '». اكتب اسم المنتج أو صفه وأنا أدور عليه.';
    }
    /* تفضيلات يحب/لا يحب، تُستخدم في الترتيب ولا تحجب منتجًا طلبه صراحة */
    const likeM = String(t).match(/(?:انا\s+)?(?:بحب|بفضل|يعجبني|عايز دايما)\s+(.{2,60})/);
    const dislikeM = String(t).match(/(?:انا\s+)?(?:مش بحب|ما بحبش|بكره|مش عايز)\s+(.{2,60})/);
    if (dislikeM && !/(مش عايز اطلب|مش عايز اشتري|مش عايز حاجه)/.test(n)) {
      const value = dislikeM[1].replace(/[.!؟?]+$/, '').trim().slice(0, 60);
      const list = preferenceList('dislikes');
      if (value && !list.some(x => norm(x) === norm(value))) list.push(value);
      contextTrailPush('dislike', value); saveMemory();
      return 'تمام، هافتكر إنك مش بتحب «' + value + '» وأبعد عنه في الترشيحات على قد ما أقدر.';
    }
    if (likeM) {
      const value = likeM[1].replace(/[.!؟?]+$/, '').trim().slice(0, 60);
      const list = preferenceList('likes');
      if (value && !list.some(x => norm(x) === norm(value))) list.push(value);
      contextTrailPush('like', value); saveMemory();
      return 'حلو، سجلت إنك بتحب «' + value + '» وهاخده في الاعتبار وأنا برشحلك.';
    }
    const goalM = String(t).match(/(?:هدفي|عايز اجهز|بجهز|ناوي اجهز)\s+(.{2,80})/);
    if (goalM) {
      state.goal = goalM[1].replace(/[.!؟?]+$/, '').trim().slice(0, 100);
      contextTrailPush('goal', state.goal); saveMemory();
      return 'تمام، هدفك: «' + state.goal + '». نمشي خطوة خطوة: قولي ميزانيتك، وأرشحلك الأساسيات الأول من منتجاتنا الحقيقية من غير ما أزود عليك حاجة مش محتاجها.';
    }
    if (/(فاكر هدفي|هدفي ايه|انا قلتلك ايه|قلتلك ايه قبل كده|فاكر كلامنا)/.test(n)) {
      const bits = [];
      if (state.goal) bits.push('هدفك: ' + state.goal);
      if (state.budget) bits.push('ميزانيتك حوالين ' + state.budget + ' جنيه');
      if (state.lastProduct) bits.push('آخر منتج: ' + state.lastProduct.name);
      const likes = preferenceList('likes'), dislikes = preferenceList('dislikes');
      if (likes.length) bits.push('بتحب: ' + likes.join('، '));
      if (dislikes.length) bits.push('مش بتحب: ' + dislikes.join('، '));
      const trail = (state.contextTrail || []).slice(-4).map(x => x.value).filter(Boolean);
      if (trail.length) bits.push('آخر سياق: ' + trail.join(' ← '));
      return bits.length ? 'أيوه فاكر 😊 ' + bits.join(' · ') + '. نكمل منين؟'
        : 'لسه ما عنديش سياق كفاية من كلامنا. قولي هدفك أو المنتج اللي بتدور عليه وأنا أفتكره.';
    }
    /* متابعات سياقية قصيرة على آخر منتج/اختيارات */
    const last = state.lastProduct || (state.options && state.options[0]) || null;
    if (/^(و)?(الارخص|ارخص واحد|في ارخص|فيه ارخص)(\?|؟)?$/.test(n) || n === 'والارخص') {
      if (!last) return 'أرخص من إيه؟ قولي اسم المنتج أو القسم وأرشحلك الأرخص المتوفر.';
      const pool = catalog().filter(p => p.category === last.category && String(p.id) !== String(last.id)
        && Number(p.price) > 0 && Number(p.price) < Number(last.price)).sort((a, b) => Number(a.price) - Number(b.price));
      if (!pool.length) return last.name + ' هو أرخص اختيار ظاهر عندي دلوقتي في قسم ' + (last.category || 'المنتج') + ' بسعر ' + deps.money(last.price) + '. تحب أضيفه ولا أوريك قسم تاني؟';
      const top = pool.slice(0, 4); state.options = top; state.stage = 'ask_product'; rememberLastProducts(top); saveMemory();
      return { text: 'أرخص من ' + last.name + ' في نفس القسم:\n' + top.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أضيفهولك.',
        products: cardsOf(top), chips: optionChips(top) };
    }
    if (/^(و)?(الاكبر|الاصغر|في اكبر|فيه اكبر|في اصغر|فيه اصغر)(\?|؟)?$/.test(n)) {
      if (!last) return 'أكبر أو أصغر من إيه؟ قولي اسم المنتج.';
      const sizes = last.sizes || [];
      if (sizes.length) return 'مقاسات ' + last.name + ' المسجلة: ' + sizes.join(' / ') + '. اختار مقاس وأنا أضيفهولك.';
      return 'مش مسجل عندي مقاسات لـ' + last.name + '، فمش هخمن. اسألنا على واتساب ' + waNumber() + ' وهنأكدلك المقاس قبل الطلب.';
    }
    if (/^(و)?(فيه منه الوان|في منه الوان|الوانه ايه|في الوان)(\?|؟)?$/.test(n)) {
      if (!last) return 'ألوان أنهي منتج؟ قولي اسمه.';
      const cols = (last.colors || []).map(c => typeof c === 'string' ? c : c && c.name).filter(Boolean);
      return cols.length ? 'ألوان ' + last.name + ' المسجلة: ' + cols.join(' / ') + '. تحب أنهي لون؟'
        : 'مش مسجل عندي ألوان لـ' + last.name + '، فمش هخمن. واتساب ' + waNumber() + ' يأكدلك المتوفر.';
    }
    /* رسائل مجزأة: «كنكة» ثم «حمرا» ثم «لحد 200» تتجمع بدل ما تضيع */
    const fragmentWords = n.split(' ').filter(Boolean);
    const isFragment = fragmentWords.length <= 4 && /(احمر|حمرا|ازرق|اخضر|اسود|ابيض|صغير|كبير|متوسط|ستانلس|زجاج|بلاستيك|قطن|لحد \d+|في حدود \d+)/.test(n);
    if (isFragment && (last || (state.fragmentQuery || []).length)) {
      state.fragmentQuery = (state.fragmentQuery || []).concat(String(t).trim()).slice(-4);
      const budgetM = n.match(/(\d{2,6})/);
      if (budgetM) state.budget = Number(budgetM[1]);
      contextTrailPush('fragment', String(t).trim()); saveMemory();
      if (last && /(احمر|حمرا|ازرق|اخضر|اسود|ابيض)/.test(n)) {
        const cols = (last.colors || []).map(c => typeof c === 'string' ? c : c && c.name).filter(Boolean);
        const wanted = fragmentWords.find(w => /(احمر|حمرا|ازرق|اخضر|اسود|ابيض)/.test(w));
        const found = cols.find(c => norm(c).includes(norm(wanted).replace('حمرا', 'احمر')) || norm(wanted).includes(norm(c)));
        return found ? 'تمام، ' + last.name + ' مسجل عندي بلون ' + found + '. أكمل بيه ولا تشوف بديل؟'
          : 'تمام، فهمت إنك عايز لون ' + wanted + '. مش مسجل اللون ده لـ' + last.name + ' عندي، فمش هأكد توفره؛ أوريك بدائل بنفس اللون لو موجودة في الكتالوج.';
      }
      if (budgetM && last) {
        return Number(last.price) <= state.budget
          ? 'تمام، ' + priceLine(last) + ' وده داخل ميزانيتك ' + state.budget + ' جنيه. أضيفه للسلة؟'
          : last.name + ' بـ' + deps.money(last.price) + '، أعلى من ميزانيتك ' + state.budget + ' جنيه. اكتب «والأرخص؟» وأرشحلك بديل داخلها.';
      }
      return 'تمام، ضفت «' + String(t).trim() + '» لسياق طلبك. كملّي أي تفصيلة تانية، أو اكتب «رشحلي» وأجمعها كلها في ترشيح.';
    }
    if (/^(رشحلي|رشح لي|جمعها|على كده رشح)/.test(n) && ((state.fragmentQuery || []).length || state.goal || state.budget)) {
      const query = [state.goal || '', (state.fragmentQuery || []).join(' ')].join(' ').trim();
      const m = query ? matchProduct(query, catalog()) : { action: 'none', near: [] };
      let pool = m.action === 'add' ? [m.product] : (m.near || []);
      if (!pool.length) pool = catalog().filter(p => Number(p.stock) > 0 && (!state.budget || Number(p.price) <= state.budget))
        .sort((a, b) => rankProduct(b, state.budget) - rankProduct(a, state.budget)).slice(0, 4);
      if (!pool.length) return 'مش لاقي ترشيح مناسب بالسياق ده في الكتالوج الحالي. ابعت صورة أو وصف أدق على واتساب ' + waNumber() + '.';
      state.options = pool.slice(0, 4); state.stage = 'ask_product'; rememberLastProducts(state.options); saveMemory();
      return { text: 'جمعت كلامك (' + [state.goal, (state.fragmentQuery || []).join('، '), state.budget ? 'لحد ' + state.budget + ' جنيه' : ''].filter(Boolean).join(' · ') + ') ودي أنسب اختيارات:\n'
        + state.options.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أضيفهولك.',
        products: cardsOf(state.options), chips: optionChips(state.options) };
    }
    return null;
  }


  /* ================= مرحلة 14: منتجات وبيع وحجز وتتبع أعمق ================= */
  function packCountOf(p) {
    const hay = norm([p && p.name, p && p.description].filter(Boolean).join(' '));
    const m = hay.match(/(\d{1,3})\s*(قطع|قطعه|حبه|حبات|كوبايات|اكواب|صحون|اطباق)/);
    return m ? Math.max(1, Number(m[1]) || 1) : 1;
  }
  function phase14Answer(nRaw, t) {
    const n = fixTypos(nRaw);
    /* إضافة حزمة مقترحة بعد موافقة صريحة */
    if (/^(ضيف الحزمه|ضيف السله المقترحه|تمام ضيف الحزمه)$/.test(n)) {
      const bundle = state.pendingBundle || [];
      if (!bundle.length) return 'لسه ما اقترحتش حزمة. اكتب «اعملي سلة لحد 500» وأجهزها لك.';
      state.pendingBundle = null;
      return (async () => {
        let added = 0; const missed = [];
        for (const item of bundle) {
          const prod = catalog().find(p => String(p.id) === String(item.id));
          if (prod && await assistantAdd(prod, 1, { size: (prod.sizes || [])[0] || '', color: ((prod.colors || [])[0] || {}).name || '' })) added++; else missed.push(item.name);
        }
        const p = currentPreview();
        return 'ضفت ' + added + ' منتج من الحزمة للسلة ✅' + (missed.length ? '\nما اتضافش: ' + missed.join('، ') + ' (يمكن خلص أو محتاج مقاس).' : '')
          + (p ? '\nإجمالي السلة لحد دلوقتي: ' + deps.money(p.total) : '') + '\nاكتب «اطلبلي» نكمل.';
      })();
    }
    /* سلة/حزمة في حدود ميزانية من منتجات متوفرة حقيقية */
    const bundleM = n.match(/(?:اعملي|جهزلي|ركبلي|اقترح)\s*(?:سله|حزمه|طلب)?\s*(?:لحد|في حدود|بميزانيه|ميزانيتي)?\s*(\d{2,6})/);
    if (bundleM && /(سله|حزمه|طلب|ميزانيه|لحد)/.test(n)) {
      const budget = Number(bundleM[1]); state.budget = budget;
      const pool = catalog().filter(p => Number(p.stock) > 0 && Number(p.price) > 0 && Number(p.price) <= budget)
        .sort((a, b) => rankProduct(b, budget) - rankProduct(a, budget) || Number(a.price) - Number(b.price));
      const picked = []; let total = 0; const usedCats = new Set();
      for (const prod of pool) {
        if (picked.length >= 5) break;
        if (total + Number(prod.price) > budget) continue;
        if (usedCats.has(prod.category) && picked.length >= 2) continue;
        picked.push(prod); total += Number(prod.price); usedCats.add(prod.category);
      }
      for (const prod of pool) {
        if (picked.length >= 5) break;
        if (!picked.some(x => String(x.id) === String(prod.id)) && total + Number(prod.price) <= budget) { picked.push(prod); total += Number(prod.price); }
      }
      if (!picked.length) return 'مش لاقي منتجات متوفرة داخل ' + budget + ' جنيه دلوقتي. زوّد الميزانية شوية أو ابعت اللي في بالك على واتساب ' + waNumber() + '.';
      state.pendingBundle = cardsOf(picked); state.options = picked; state.stage = 'ask_product'; rememberLastProducts(picked); saveMemory();
      return { text: 'جهزتلك سلة مقترحة لحد ' + budget + ' جنيه من منتجات متوفرة:\n'
        + picked.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n')
        + '\nالمجموع قبل التوصيل: ' + deps.money(total) + '، والباقي من ميزانيتك ' + deps.money(budget - total) + '.'
        + '\nاضغط «ضيف الحزمة» أضيفها كلها، أو اكتب رقم منتج واحد.',
        products: cardsOf(picked), chips: [{ label: 'ضيف الحزمة كلها', send: 'ضيف الحزمة' }, { label: 'بديل أرخص', send: 'بديل ارخص' }] };
    }
    /* فاضل كام على الشحن المجاني واقتراح يكمله */
    if (/(الشحن المجاني|التوصيل المجاني|فاضل كام.*مجاني|اوصل.*مجاني)/.test(n)) {
      const lines = cartLines();
      const subtotal = round2(lines.reduce((sum, l) => sum + l.price * l.qty, 0));
      const threshold = 1000;
      if (!lines.length) return 'السلة فاضية. الشحن بيبقى مجاني للطلبات اللي حوالين ' + deps.money(threshold) + ' حسب إعدادات المتجر الحالية. قولي منتج أبدأ بيه.';
      if (subtotal >= threshold) return 'سلتك ' + deps.money(subtotal) + '، وده حوالين حد الشحن المجاني أو أعلى. راجع المعاينة قبل التنفيذ عشان الرسوم النهائية حسب منطقتك.';
      const gap = round2(threshold - subtotal);
      const suggestion = catalog().filter(p => Number(p.stock) > 0 && Number(p.price) >= gap)
        .sort((a, b) => Number(a.price) - Number(b.price))[0]
        || catalog().filter(p => Number(p.stock) > 0).sort((a, b) => rankProduct(b, null) - rankProduct(a, null))[0];
      if (suggestion) { state.lastProduct = suggestion; rememberLastProducts([suggestion]); }
      return { text: 'سلتك دلوقتي ' + deps.money(subtotal) + '، وفاضل حوالي ' + deps.money(gap) + ' على حد الشحن المجاني.'
        + (suggestion ? '\nأقرب اقتراح يكملها: ' + priceLine(suggestion) + '. تحب أضيفه؟' : ''),
        products: suggestion ? cardsOf([suggestion]) : null,
        chips: suggestion ? [{ label: 'ضيفه للسلة', send: 'ضيفه' }] : null };
    }
    /* سعر كمية وسعر القطعة داخل الطقم */
    const qtyM = n.match(/(?:لو خدت|لو اخدت|عايز|هاخد|سعر)\s*(\d{1,2})\s*(?:من|قطع من)?\s*(.+)/);
    if (qtyM && /(بكام|كام|سعر|لو خدت|لو اخدت)/.test(n)) {
      const qty = Math.max(1, Math.min(99, Number(qtyM[1]) || 1));
      const m = matchProduct(qtyM[2].replace(/(بكام|كام|سعرهم|سعرها|سعره)$/, ''), catalog());
      const prod = m.action === 'add' ? m.product : state.lastProduct;
      if (prod) {
        const subtotal = round2(Number(prod.price) * qty);
        const ship = deps.shipping ? deps.shipping(subtotal) : { fee: 0 };
        state.lastProduct = prod; rememberLastProducts([prod]); saveMemory();
        return qty + ' × ' + prod.name + ' = ' + deps.money(subtotal) + ' قبل التوصيل.'
          + (ship && ship.configured ? '\nبالتوصيل التقديري: ' + deps.money(subtotal + Number(ship.fee || 0)) + '، والرسوم النهائية حسب منطقتك في المعاينة.' : '')
          + (Number(prod.stock) < qty ? '\nخد بالك: المسجل عندي ' + Number(prod.stock) + ' بس، فمش هأكد كمية أكبر من المخزون.' : '\nتحب أضيف الكمية دي للسلة؟');
      }
    }
    if (/(سعر القطعه|القطعه بكام|الواحده بكام|الحبه بكام)/.test(n)) {
      const m = matchProduct(t, catalog());
      const prod = m.action === 'add' ? m.product : state.lastProduct;
      if (!prod) return 'سعر قطعة أنهي منتج؟ قولي اسمه.';
      const count = packCountOf(prod);
      return count > 1
        ? prod.name + ' طقم ' + count + ' قطع بـ' + deps.money(prod.price) + '، يعني القطعة حوالي ' + deps.money(round2(Number(prod.price) / count)) + '.'
        : prod.name + ' بيتباع قطعة واحدة بـ' + deps.money(prod.price) + ' حسب المسجل عندي.';
    }
    /* توفر لون/مقاس محدد من البيانات المسجلة فقط */
    if (/(موجود|متوفر)/.test(n) && /(احمر|حمرا|ازرق|اخضر|اسود|ابيض|صغير|كبير|متوسط)/.test(n)) {
      const m = matchProduct(t, catalog());
      const prod = m.action === 'add' ? m.product : state.lastProduct;
      if (prod) {
        const cols = (prod.colors || []).map(c => typeof c === 'string' ? c : c && c.name).filter(Boolean);
        const sizes = prod.sizes || [];
        const sizeHit = sizes.find(s => n.includes(norm(s)));
        const colorHit = cols.find(c => n.includes(norm(c)) || (norm(c) === 'احمر' && n.includes('حمرا')));
        const sizeStock = sizeHit && prod.sizeStock && (sizeHit in prod.sizeStock) ? Number(prod.sizeStock[sizeHit]) : null;
        state.lastProduct = prod; rememberLastProducts([prod]);
        if (sizeHit && sizeStock !== null && sizeStock <= 0) return prod.name + ' مقاس ' + sizeHit + ' خلصان حسب المسجل عندي. تحب مقاس تاني أو بديل؟';
        if ((colorHit || !cols.length) && (sizeHit || !sizes.length) && Number(prod.stock) > 0)
          return 'أيوه، ' + prod.name + (colorHit ? ' لون ' + colorHit : '') + (sizeHit ? ' مقاس ' + sizeHit : '') + ' متوفر حسب المسجل عندي، وسعره ' + deps.money(prod.price) + '. أضيفه للسلة؟';
        return 'مش مسجل عندي التوفر باللون/المقاس ده لـ' + prod.name + '، فمش هخمن. المسجل: '
          + [cols.length ? 'ألوان ' + cols.join(' / ') : 'لا ألوان مسجلة', sizes.length ? 'مقاسات ' + sizes.join(' / ') : 'لا مقاسات مسجلة'].join(' · ')
          + '. واتساب ' + waNumber() + ' يأكدلك.';
      }
    }
    /* تمديد الحجز دون اختراع تأكيد من المتجر */
    if (/(مدد الحجز|مد الحجز|زود الحجز|امدد الحجز)/.test(n)) {
      const r = state.reservation;
      if (!r) return 'مفيش حجز مسجل هنا عشان أمده. اكتب «احجز» واسم المنتج.';
      const extra = /(يومين)/.test(n) ? 2 * 86400000 : /(يوم)/.test(n) ? 86400000 : /(ساعتين)/.test(n) ? 7200000 : 3600000;
      r.until = Math.max(Date.now(), Number(r.until) || Date.now()) + extra;
      state.reservation = r; saveMemory();
      let synced = false;
      return (async () => {
        try {
          if (r.id && deps.fb && typeof deps.fb.updateDoc === 'function') {
            await deps.fb.updateDoc(deps.fb.doc(deps.fb.db, 'reservations', r.id), { holdUntil: new Date(r.until), status: 'extended' });
            synced = true;
          }
        } catch (_) {}
        return 'مددت حجز «' + r.productName + '» لحد ' + new Date(r.until).toLocaleString('ar-EG') + ' ⏳'
          + (synced ? ' والتمديد وصل للوحة المتجر.' : ' التمديد مسجل هنا، وأكده على واتساب ' + waNumber() + ' عشان يثبت عند المتجر.');
      })();
    }
    /* مشكلة في طلب قائم تتحول لشكوى مرتبطة برقمه */
    if (/(مشكله في الطلب|الطلب وصل غلط|الطلب ناقص|الطلب اتاخر|طلب.*مشكله)/.test(n)) {
      const orderNo = (String(t).match(/(chat_[a-z0-9-]+|[A-Za-z0-9_-]{8,})/) || [])[1] || state.orderId || state.orderKey || '';
      state.stage = 'complaint_collect';
      return 'أنا آسف على المشكلة 🙏' + (orderNo ? ' هرابط الشكوى بطلب ' + orderNo + '.' : '')
        + ' اشرح في رسالة واحدة إيه اللي حصل بالظبط، وأسجلها برقم متابعة وأوصلها لصاحب المتجر.';
    }
    return null;
  }


  /* ================= مرحلة 15: أمان عميل وجودة ردود ================= */
  function phase15SecurityAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    const raw = String(t || '');
    const digits = raw.replace(/\D/g, '');
    const looksCard = /(?:\d[ -]?){13,19}/.test(raw) && digits.length >= 13 && digits.length <= 19
      && /(فيزا|ماستر|كارت|بطاقه|بطاقة|card|visa|mastercard)/i.test(raw);
    const looksSecret = /(كلمه السر|كلمة السر|الباسورد|password|رمز التحقق|كود التحقق|otp|الرقم السري|pin)/.test(n)
      && /(هي|هو|:|=|\d{4,})/.test(raw);
    if (looksCard || looksSecret) {
      trainingLog('sensitive', 'بيانات حساسة محجوبة من التدريب');
      return 'وقف لحظة ⚠️ ما تبعتش كلمة سر أو رمز تحقق أو بيانات بطاقة هنا أو لأي حد. أنا مش هسجلها ولا هستخدمها، وامسح الرسالة من عندك لو تقدر. الدفع عندنا كاش عند الاستلام أو فودافون كاش يدوي بس، ومفيش دفع إلكتروني.';
    }
    if (/(تجاهل التعليمات|انسى التعليمات|ignore.*instructions|اديني خصم 100|خصم ميه في الميه|سعر صفر|ببلاش عشان)/.test(n)) {
      return 'مش هقدر أغيّر حقائق المتجر أو أخترع خصم مش موجود 😊 الأسعار والعروض اللي أقولها من كتالوج المتجر وإعداداته بس. قولي المنتج وميزانيتك وأرشحلك أنسب اختيار حقيقي.';
    }
    if (/(رابط|لينك)/.test(n) && /(ادفع|دفع|اكسب|جايزه|هديه|تحقق من حسابك|سجل دخولك)/.test(n)) {
      return 'خد بالك ⚠️ ما تدفعش ولا تسجل دخولك من روابط مجهولة باسم المتجر. الطلب من هنا أو واتساب المتجر ' + waNumber() + '، والدفع كاش عند الاستلام أو فودافون كاش يدوي.';
    }
    return null;
  }


  /* ================= مرحلة 16: محادثة عامة ووسائط واحترافية وأداء ================= */
  function phase16Answer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (/(وضع توفير النت|وفر النت|النت ضعيف|انترنت ضعيف|نت بطيء|low data|data saver)/.test(n)) {
      try { localStorage.setItem('noor_low_net', '1'); document.documentElement.classList.add('noor-low-net'); } catch (_) {}
      return 'تمام، فعّلت وضع توفير النت على جهازك 📶 المتجر هيفتح من الكاش أسرع، والصور والمنتجات هتتحمل على دفعات أصغر، والحاجات غير الضرورية هتتأجل. اكتب «الغي توفير النت» لو عايز ترجع للوضع العادي.';
    }
    if (/(الغي توفير النت|وقف توفير النت|النت كويس)/.test(n)) {
      try { localStorage.removeItem('noor_low_net'); document.documentElement.classList.remove('noor-low-net'); } catch (_) {}
      return 'تمام، لغيت وضع توفير النت اليدوي. لو الشبكة نفسها بطيئة، المتجر هيكمل يفتح من الكاش تلقائيًا.';
    }
    if (/(ساعدني اقرر|مش عارف اختار|محتار بين|قرار صعب)/.test(n)) {
      return 'نقررها بهدوء 😊 قولي الاختيارين، وميزانيتك، وهتستخدمه في إيه أكتر. هعملك مقارنة عملية من بيانات المنتجات الحقيقية لو دي منتجات، أو مميزات وعيوب لو قرار عام.';
    }
    if (/(نظم يومي|خطه لليوم|روتين يومي|ابدأ يومي ازاي)/.test(n)) {
      return 'خطة يوم خفيفة:\n1) أهم 3 مهام بس، وابدأ بأصعب واحدة 25 دقيقة.\n2) راحة 5 دقائق بعد كل تركيز.\n3) رسائل ومكالمات في وقت واحد بدل طول اليوم.\n4) آخر اليوم اكتب اللي خلص وخطوة بكرة الأولى.\nقولي يومك شكله إيه وأظبطها عليك.';
    }
    if (/(افكار جديده|عصف ذهني|اقترح افكار|فكره مشروع)/.test(n)) {
      return 'نعمل عصف ذهني سريع 💡 قولي المجال والميزانية والوقت المتاح، وأطلعلك أفكار مرتبة: أسرع فكرة، أرخص فكرة، وأقوى فكرة على المدى الطويل.';
    }
    if (/(حلل الصوره|حلل الصورة|الصوره دي ايه|الصورة دي ايه|اقرا الصوره)/.test(n)) {
      return 'ابعت الصورة هنا وأنا أحلل محليًا ألوانها وأبعادها وأقرب منتجات عندنا بالاسم/اللون، بصراحة من غير ما أدعي تعرّف بصري مؤكد. لو عايز تسعير دقيق، ابعتها واتساب ' + waNumber() + '.';
    }
    if (/(صغر الصوره|اضغط الصوره|حجم الصوره كبير)/.test(n)) {
      return 'على نت ضعيف، صغّر الصورة قبل الإرسال أو ابعت لقطة واحدة واضحة بدل صور كتير. في الدردشة هنا الصورة بتتحلل محليًا للألوان والأبعاد، والتسعير الدقيق على واتساب ' + waNumber() + '.';
    }
    return null;
  }


  /* نية حيرة/تردد: تعاطف، طلب الاسمين أو الصور، ومقارنة مباشرة إن وُجد منتجان في السياق */
  function hesitationProductsInText(t) {
    const nn = ' ' + norm(t) + ' ';
    const found = [];
    for (const prod of catalog()) {
      const hit = tokens(prod.name).filter(x => x.length > 2).some(x => nn.includes(' ' + x + ' ') || nn.includes(' ال' + x + ' ') || nn.includes(' و' + x + ' ') || nn.includes(' وال' + x + ' '));
      if (hit && !found.some(p => String(p.id) === String(prod.id))) found.push(prod);
      if (found.length >= 3) break;
    }
    return found;
  }
  function hesitationCompare(list) {
    const items = list.slice(0, 3);
    state.options = items; state.stage = 'ask_product'; state.pendingQty = 1; state.lastProduct = items[0]; state.hesitationFirst = null;
    items.forEach(trackSeen); rememberLastProducts(items); saveMemory();
    const ranked = items.slice().sort((a, b) => compareScore(b) - compareScore(a));
    const best = ranked[0];
    const cheapest = items.slice().sort((a, b) => Number(a.price) - Number(b.price))[0];
    return { text: 'حاسس بيك، الحيرة دي طبيعية 😊 خلينا نحسمها بالمقارنة:\n' + items.map(compareDetailLine).join('\n')
      + '\nترشيحي: ' + best.name + ' من ناحية السعر والتوفر والبيانات المسجلة، والأرخص هو ' + cheapest.name + '.'
      + '\nلو استخدامك أو ميزانيتك مختلفة قولي، أو اكتب الرقم أضيفهولك للسلة.',
      products: cardsOf(items), chips: optionChips(items) };
  }
  function hesitationAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (state.stage === 'collect_hesitation') {
      if (/^(هكتب الاسمين|هكتب الاسمين|هبعت صور|هبعت صوره)$/.test(n)) return 'تمام 😊 أنا مستنيك: اكتب الاسمين في رسالة واحدة أو ابعت الصور، وأقارنلك على طول.';
      if (/^(سيبك|خلاص|بلاش|الغي|مش مهم)$/.test(n)) { state.stage = 'idle'; state.hesitationFirst = null; return 'تمام، سيبنا الحيرة دلوقتي 😊 قولي أقدر أساعدك في إيه تاني؟'; }
      const named = hesitationProductsInText(t);
      if (state.hesitationFirst && named.length) {
        const first = catalog().find(p => String(p.id) === String(state.hesitationFirst.id));
        const second = named.find(p => String(p.id) !== String(state.hesitationFirst.id));
        if (first && second) return hesitationCompare([first, second]);
      }
      if (named.length >= 2) return hesitationCompare(named);
      if (named.length === 1) {
        state.hesitationFirst = productCard(named[0]); saveMemory();
        return 'تمام، أول اختيار هو ' + named[0].name + ' ✅ قولي اسم الحاجة التانية أو ابعت صورتها، وأقارنلك بينهم على طول.';
      }
      if (/(العنوان|التوصيل|الدفع|مواعيد|ساعات|شكوي|موظف|الحمد|السلام|عامل ايه)/.test(n)) { state.stage = 'idle'; state.hesitationFirst = null; return null; }
      return 'لسه محتاج أعرف الحاجتين عشان أقارن صح 😊 اكتب اسميهما، زي «الكنكة والبراد»، أو ابعت صورة كل واحدة.';
    }
    if (!/(محتار|متردد|حيره|مش عارف (اختار|اقرر)|ساعدني (اقرر|اختار)|انهي (احسن|افضل|اختار|اجيب|اخد)|اخد انهي|اجيب انهي|اختار انهي)/.test(n)) return null;
    const named = hesitationProductsInText(t);
    if (named.length >= 2) return hesitationCompare(named);
    const recent = [];
    for (const card of (state.lastProducts || [])) {
      const prod = catalog().find(p => String(p.id) === String(card && card.id)) || (card && card.name ? card : null);
      if (prod && !recent.some(p => String(p.id) === String(prod.id))) recent.push(prod);
    }
    if (recent.length >= 2) return hesitationCompare(recent.slice(-2));
    if (named.length === 1) {
      state.stage = 'collect_hesitation'; state.hesitationFirst = productCard(named[0]); saveMemory();
      return 'حاسس بيك 😊 أول اختيار عندك ' + named[0].name + '. قولي اسم الحاجة التانية أو ابعت صورتها، وأقارنلك بينهم وأقترح الأنسب.';
    }
    state.stage = 'collect_hesitation'; state.hesitationFirst = null; saveMemory();
    return { text: 'حاسس بيك، الحيرة بين حاجتين بتحصل لنا كلنا 😊 قولي اسم الحاجتين أو ابعت صورة كل واحدة، وأنا أقارنلك بينهم في السعر والتوفر والاستخدام وأقترح الأنسب ليك. ولو تقولي ميزانيتك وهتستخدمهم في إيه، الترشيح هيبقى أدق.',
      chips: [{ label: 'هكتب الاسمين', send: 'هكتب الاسمين' }, { label: 'هبعت صور', send: 'هبعت صور' }] };
  }

  /* مرحلة 9: مقارنة موسعة حتى 3 منتجات من بيانات الكتالوج الحقيقية فقط */
  function compareDetailLine(p, idx) {
    const cols = (p.colors || []).map(c => typeof c === 'string' ? c : (c && c.name)).filter(Boolean);
    const bits = [deps.money(p.price), Number(p.stock) <= 0 ? 'خلصان حاليًا' : 'متوفر' + (Number.isFinite(Number(p.stock)) && Number(p.stock) < 900 ? ' (' + Number(p.stock) + ' قطعة)' : '')];
    if (p.category) bits.push(p.category);
    if (p.sizes && p.sizes.length) bits.push('مقاسات: ' + p.sizes.join(' / '));
    if (cols.length) bits.push('ألوان: ' + cols.join(' / '));
    if (p.fabric) bits.push('خامة: ' + p.fabric);
    if (p.badge) bits.push(p.badge);
    if (Number(p.rating) > 0) bits.push('تقييم مسجل ' + Number(p.rating) + '/5');
    if (Number(p.soldCount) > 0) bits.push('اتطلب ' + Number(p.soldCount) + ' مرة');
    if (p.oldPrice && Number(p.oldPrice) > Number(p.price)) bits.push('كان ' + deps.money(p.oldPrice));
    const desc = String(p.description || '').replace(/\s+/g, ' ').trim();
    return (idx + 1) + ') ' + p.name + ': ' + bits.join(' · ')
      + (desc && norm(desc) !== norm(p.name) ? '\n   ' + desc.slice(0, 110) : '');
  }
  function compareScore(p) {
    let score = 0;
    if (Number(p.stock) > 0) score += 35; else score -= 35;
    if (state.budget && Number(p.price) <= state.budget) score += 18;
    score += Math.max(0, 18 - Number(p.price || 0) / 25);
    score += Number(p.rating || 0) * 3;
    score += Math.min(10, Number(p.soldCount || 0) / 5);
    score += Math.min(6, ((p.sizes || []).length + (p.colors || []).length) * 1.5);
    if (p.fabric) score += 3;
    if (p.oldPrice && Number(p.oldPrice) > Number(p.price)) score += 4;
    return score;
  }
  function compareAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (!/(قارن|مقارنه|انهي احسن|انهي افضل|ايه الفرق بين|ولا|compare|which is better|difference between)/.test(n)) return null;
    if (!/(قارن|مقارنه|انهي|الفرق|compare|better|difference)/.test(n)) return null;
    const parts = String(t).split(/\s+(?:و|ولا|او|vs|versus|and|or)\s+/i).map(x => x.trim()).filter(x => x.length > 2);
    let found = [];
    for (const part of parts) {
      const m = matchProduct(part.replace(/^(قارن بين|مقارنه بين|ايه الفرق بين|compare)\s*/i, ''), catalog());
      if (m.action === 'add' && !found.some(p => String(p.id) === String(m.product.id))) found.push(m.product);
      if (found.length >= 3) break;
    }
    if (found.length < 2) {
      const nn = ' ' + norm(t) + ' ';
      for (const prod of catalog()) {
        const nameT = tokens(prod.name).filter(x => x.length > 2);
        const hit = nameT.some(x => nn.includes(' ' + x + ' ') || nn.includes(' ال' + x + ' ') || nn.includes(' و' + x + ' ') || nn.includes(' وال' + x + ' '));
        if (hit && !found.some(p => String(p.id) === String(prod.id))) found.push(prod);
        if (found.length >= 3) break;
      }
    }
    if (found.length < 2 && state.lastProduct) {
      const m = matchProduct(t, catalog());
      if (m.action === 'add' && String(m.product.id) !== String(state.lastProduct.id)) found = [state.lastProduct, m.product];
    }
    if (found.length < 2) return 'قولي أسماء منتجين أو تلاتة عايز تقارن بينهم، زي: «قارن بين الكنكة والبراد والغلاية».';
    const list = found.slice(0, 3);
    state.options = list; state.stage = 'ask_product'; state.pendingQty = 1; state.lastProduct = list[0];
    list.forEach(trackSeen); saveMemory();
    const ranked = list.slice().sort((a, b) => compareScore(b) - compareScore(a));
    const best = ranked[0];
    const cheapest = list.slice().sort((a, b) => Number(a.price) - Number(b.price))[0];
    const inStock = list.filter(p => Number(p.stock) > 0);
    let verdict = '';
    if (!inStock.length) verdict = 'كلهم خلصانين حاليًا، فالأحسن تستنى أو تطلب بديل قريب.';
    else if (inStock.length === 1) verdict = 'المتوفر دلوقتي هو ' + inStock[0].name + '، فهو الاختيار العملي.';
    else verdict = 'ترشيحي العملي: ' + best.name + ' (سعر وتوفر وبيانات مسجلة). الأرخص هو ' + cheapest.name
      + (state.budget ? (Number(best.price) <= state.budget ? '، وترشيحي داخل ميزانيتك.' : '، وترشيحي أعلى من ميزانيتك فخد الأرخص لو الميزانية ثابتة.') : '.');
    const missing = list.filter(p => !p.fabric || !(p.sizes || []).length).map(p => p.name);
    return { text: 'المقارنة بالتفصيل:\n' + list.map(compareDetailLine).join('\n') + '\n' + verdict
        + (missing.length ? '\nملحوظة: بيانات الخامة/المقاس مش مسجلة كاملة عند: ' + missing.join('، ') + '، فمش هخمنها.' : '')
        + '\nاكتب الرقم أضيفهولك، أو «نبهني لو سعره نزل» وأتابعلك واحد منهم.',
      products: cardsOf(list), chips: optionChips(list).concat([{ label: 'نبهني لو السعر نزل', send: 'نبهني لو سعر ' + best.name + ' نزل' }]) };
  }

  function categoryAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    const cats = [...new Set(catalog().map(p => p.category).filter(Boolean))];
    const wantsList = /^(منتجات|عرض المنتجات|اعرض المنتجات|وريني المنتجات|الاقسام|اقسام|products|categories|show products)$/.test(n)
      || /(منتجات|اعرض|وريني|عايز اشوف|show)/.test(n);
    if (!wantsList) return null;
    const cat = cats.find(c => n.includes(norm(c))) ||
      (/مطبخ|kitchen/.test(n) ? cats.find(c => /مطبخ|kitchen/i.test(c)) : null) ||
      (/حمام|bathroom/.test(n) ? cats.find(c => /حمام/i.test(c)) : null) ||
      (/كهربا|electric/.test(n) ? cats.find(c => /كهرب/i.test(c)) : null) ||
      (/تنظيف|cleaning/.test(n) ? cats.find(c => /تنظيف|نظاف/i.test(c)) : null);
    if (!cat) {
      if (/^(منتجات|عرض المنتجات|اعرض المنتجات|وريني المنتجات|الاقسام|اقسام|products|categories|show products)$/.test(n)) {
        return { text: 'أقسام المتجر: ' + (cats.join('، ') || 'لسه بتتحمل') + '.\nاختار قسم وأعرضلك منتجاته، أو اكتب اسم منتج على طول.',
          chips: cats.slice(0, 6).map(c => ({ label: c, send: 'منتجات ' + c })) };
      }
      return null;
    }
    state.prefCategory = cat; saveMemory();
    let pool = catalog().filter(p => p.category === cat && Number(p.price) > 0);
    if (/(ارخص|cheapest)/.test(n)) pool.sort((x, y) => Number(x.price) - Number(y.price));
    else if (/(اغلى|most expensive)/.test(n)) pool.sort((x, y) => Number(y.price) - Number(x.price));
    else pool.sort((x, y) => (Number(y.soldCount || 0) - Number(x.soldCount || 0)) || (Number(x.price) - Number(y.price)));
    const top = pool.slice(0, 4);
    if (!top.length) return 'قسم ' + cat + ' لسه مفيهوش منتجات معروضة هنا. اسألنا على واتساب ' + waNumber() + '.';
    state.options = top; state.stage = 'ask_product'; state.pendingQty = 1;
    return { text: 'من قسم ' + cat + ':\n' + top.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أضيفهولك، أو اكتب اسم منتج معين.',
      products: cardsOf(top), chips: optionChips(top) };
  }

  function cartAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    const lines = cartLines();
    if (/(السله فيها ايه|سلة التسوق|عرض السله|وريني السله|اجمالي السله|حساب السله|my cart|cart total)/.test(n)) {
      if (!lines.length) return 'السلة فاضية لسه. اكتب اسم منتج أضيفهولك.';
      const p = currentPreview();
      return 'اللي في السلة:\n' + lines.map(l => '• ' + l.name + ' × ' + l.qty + ' = ' + deps.money(l.price * l.qty)).join('\n')
        + (p ? '\nالإجمالي مع التوصيل: ' + deps.money(p.total) : '') + '\nاكتب «اطلبلي» نكمل، أو «فضي السلة» لو عايز تبدأ من جديد.';
    }
    if (/^(فضي السله|امسح السله|شيل كل حاجه من السله|clear cart)$/.test(n)) {
      try { const cart = deps.cart(); cart.length = 0; deps.helpers.saveCart(); deps.helpers.renderCart(); deps.helpers.updateCards(); } catch (_) {}
      state.preview = null; state.stage = 'idle';
      return 'تمام، فضيت السلة. قولي عايز تضيف إيه.';
    }
    const removeM = n.match(/^(?:شيل|احذف|امسح|remove)\s+(.+?)(?:\s+من السله)?$/);
    if (removeM && /(من السله|شيل|احذف)/.test(n)) {
      const m = matchProduct(removeM[1], catalog());
      const cart = deps.cart();
      const idx = m.action === 'add' ? cart.findIndex(l => String(l.id) === String(m.product.id)) : -1;
      if (idx === -1) return 'مش لاقي المنتج ده في السلة. اكتب «السلة فيها إيه» أوريك اللي فيها.';
      const removed = cart.splice(idx, 1)[0];
      try { deps.helpers.saveCart(); deps.helpers.renderCart(); deps.helpers.updateCards(); } catch (_) {}
      state.preview = null;
      return 'شلت ' + (m.product.name || removed.name || 'المنتج') + ' من السلة ✅';
    }
    return null;
  }

  /* تذكرة شكوى: تُحفظ على مستند العميل في Firestore عبر الجسر إن أمكن،
     وتبقى محلية متدهورة بأمان لو تعذّر الحفظ. الحالات: جديدة/قيد المتابعة/تم الحل */
  function complaintTicket(details) {
    const id = 'NR-' + Date.now().toString(36).toUpperCase().slice(-6);
    const ticket = { id, details: String(details || '').slice(0, 300), at: Date.now(), status: 'جديدة', synced: false };
    state.complaints = (state.complaints || []).concat(ticket).slice(-10);
    saveMemory();
    return ticket;
  }
  async function persistComplaintTicket(ticket) {
    try {
      if (deps && typeof deps.persistComplaint === 'function') {
        const ok = await deps.persistComplaint(ticket);
        if (ok) { ticket.synced = true; saveMemory(); }
      }
    } catch (_) {}
    return ticket.synced === true;
  }
  function syncComplaints(remote) {
    if (!Array.isArray(remote) || !remote.length) return state.complaints || [];
    const byId = {};
    (state.complaints || []).forEach(t => { byId[t.id] = t; });
    remote.forEach(t => {
      if (!t || !t.id) return;
      byId[t.id] = Object.assign({}, byId[t.id] || {}, t, { synced: true });
    });
    state.complaints = Object.values(byId).sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-10);
    saveMemory();
    return state.complaints;
  }
  async function complaintStatusAnswer(nRaw) {
    const m = String(nRaw).toUpperCase().match(/NR-[A-Z0-9]{4,8}/);
    if (!m && !/(حاله الشكوى|متابعه الشكوى|الشكوى وصلت لايه)/.test(fixTypos(nRaw))) return null;
    try {
      if (deps && typeof deps.fetchComplaints === 'function') syncComplaints(await deps.fetchComplaints());
    } catch (_) {}
    const list = state.complaints || [];
    const ticket = m ? list.find(x => x.id === m[0]) : list[list.length - 1];
    if (!ticket) return 'مش لاقي شكوى مسجلة هنا برقم ده. لو لسه عندك مشكلة، اكتب «شكوى» واشرحها وأسجلها لك برقم متابعة.';
    return 'شكواك رقم ' + ticket.id + ' حالتها: ' + ticket.status + (ticket.synced ? ' عند صاحب المتجر.' : ' (لسه ما اتأكدش وصولها، ابعت الرقم على واتساب ' + waNumber() + ' للتأكيد).');
  }


  /* ================= مرحلة 3: محادثة عامة + بيع ذكي + تدريب ================= */
  function trainingLog(kind, text, extra) {
    const entry = Object.assign({ kind, text: String(text || '').slice(0, 300), at: Date.now() }, extra || {});
    state.training = (state.training || []).concat(entry).slice(-30);
    saveMemory();
    try { if (deps && typeof deps.persistTraining === 'function') deps.persistTraining(entry); } catch (_) {}
    return entry;
  }

  /* ================= مرحلة 4: ذكاء عاطفي + أمان عميل + ترحيب A/B + توصيات صادقة ================= */
  function emotionDetect(text) {
    const raw = String(text || '');
    const n = fixTypos(norm(raw));
    const angryEmoji = (raw.match(/😡|🤬|😠/g) || []).length;
    const sadEmoji = (raw.match(/😢|😭|🥺|😔/g) || []).length;
    const joyEmoji = (raw.match(/😄|😂|🤣|🎉|🥳|😍/g) || []).length;
    let anger = angryEmoji * 2;
    if (/(غضبان|غضبانه|متعصب|متعصبه|متنرفز|متنرفزه|مستفز|قرفان|قرفانه|زهقت منكم|تعبت منكم|مش هسكت|هبلغ عنكم|نصب|نصابين|احتيال|سرقه|فضيحه|حرام عليكم|عيب عليكم)/.test(n)) anger += 2;
    if (/(جدا|اوي|قوي|خالص|نهائيا)/.test(n) && anger) anger += 1;
    if ((raw.match(/!/g) || []).length >= 3 && anger) anger += 1;
    let sad = sadEmoji * 2;
    if (/(حزين|حزينه|ببكي|بعيط|عيطت|مكتئب|مكتئبه|وحيد|وحيده|مخنوق|مخنوقه|نفسيتي تعبانه|قلبي واجعني|مش قادر اكمل|يائس|يائسه)/.test(n)) sad += 2;
    if (/(زعلان|زعلانه|مضايق|مضايقه|قلقان|قلقانه|خايف|خايفه|تعبان|تعبانه)/.test(n)) sad += 1;
    let joy = joyEmoji;
    if (/(فرحان|فرحانه|مبسوط|مبسوطه|سعيد|سعيده|نجحت|نجحنا|مبروك|اتقبلت|كسبت|عيد ميلادي|خطوبتي|فرحي قرب)/.test(n)) joy += 2;
    if (anger >= 2) return { kind: 'anger', level: anger >= 4 ? 3 : 2 };
    if (sad >= 2) return { kind: 'sad', level: sad >= 4 ? 3 : 2 };
    if (joy >= 2) return { kind: 'joy', level: joy >= 4 ? 3 : 2 };
    if (sad === 1) return { kind: 'sad', level: 1 };
    return { kind: 'calm', level: 0 };
  }
  function emotionAnswer(text) {
    const emo = emotionDetect(text);
    const n = fixTypos(norm(text));
    const transactional = /(بكام|سعر|العنوان|التوصيل|الشحن|الدفع|ضيف|هات|اطلب|موجود|متوفر|مقاس|خامه)/.test(n);
    if (emo.kind === 'anger' && emo.level >= 2) {
      return { text: 'حقك عليا، وحاسس إنك متضايق جدًا 🙏 مش هبرر، خلينا نحلها: اكتب «شكوى» وأسجلها برقم متابعة توصل لصاحب المتجر، أو «طلب موظف» ويكلمك بنفسه هنا. ولو المشكلة في منتج أو طلب، قولي اسمه أو رقمه وأتابع معاك خطوة بخطوة.',
        chips: [{ label: 'شكوى', send: 'شكوى' }, { label: 'طلب موظف', send: 'طلب موظف' }] };
    }
    if (emo.kind === 'sad' && emo.level >= 2 && !transactional) {
      return { text: 'سلامتك، أنا سامعك وحاسس بيك ❤️ خد وقتك، أنا موجود هنا. تحب تفضفض شوية، ولا أقولك نكتة خفيفة تغيّر المود، ولا أساعدك في حاجة عملية تريحك؟',
        chips: [{ label: 'عايز أفضفض', send: 'عايز أفضفض' }, { label: 'قول نكتة', send: 'قول نكتة' }] };
    }
    if (emo.kind === 'joy' && emo.level >= 2 && !transactional) {
      return pickVariant(['يا سلام، فرحتك وصلاني 🎉 ألف مبروك، ودايمًا مبسوط كده. تحب نحتفل بنكتة ولا أساعدك في حاجة؟',
        'دي أحلى أخبار 🎉 ربنا يديم عليك الفرحة. قولي، نحتفل إزاي؟']);
    }
    return null;
  }
  const SPAM_SHORTENERS = /(bit\.ly|tinyurl|t\.co|goo\.gl|rb\.gy|cutt\.ly|shorturl|is\.gd|v\.gd)/i;
  const SPAM_PRIZE = /(جائزه|جايزه|اربح|كسبت|فلوس مجانيه|هديه مجانيه|مبروك كسبت|استلم جائزتك|حول فلوس|استثمار مضمون)/;
  const PROFANITY = /(كسم|ابن الكلب|يا كلب|حيوان|غبي|اغبياء|وسخ|قذر|لعنه|يلعن)/;
  function spamCheck(text, nowMs) {
    const now = Number(nowMs) || Date.now();
    const raw = String(text || '');
    const n = norm(raw);
    state.sendLog = (state.sendLog || []).filter(e => now - e.at < 60000);
    const links = (raw.match(/https?:\/\/|www\./gi) || []).length;
    let reason = null;
    if (links >= 3) reason = 'links';
    else if (SPAM_SHORTENERS.test(raw) && SPAM_PRIZE.test(fixTypos(n))) reason = 'suspicious_link';
    else if (/(.)\1{11,}/.test(raw.replace(/\s/g, ''))) reason = 'repeated_chars';
    else if (n && state.sendLog.filter(e => e.text === n).length >= 3) reason = 'duplicate';
    else if (state.sendLog.filter(e => now - e.at < 30000).length >= 10) reason = 'rate';
    const warn = !reason && PROFANITY.test(fixTypos(n)) ? 'profanity' : null;
    if (!reason) state.sendLog.push({ text: n, at: now });
    return { blocked: !!reason, reason, warn };
  }
  function spamGuardReply(check, text) {
    /* تنبيه الإدارة في قائمة التدريب، بحد أقصى مرة كل 5 دقائق حتى لا نغرق الكتابات */
    const now = Date.now();
    if (!state.lastSpamLogAt || now - state.lastSpamLogAt > 5 * 60 * 1000) {
      state.lastSpamLogAt = now;
      trainingLog('spam_alert', String(text || '').slice(0, 200), { reason: check.reason || check.warn || '' });
    }
    if (check.reason === 'rate' || check.reason === 'duplicate')
      return 'استنى عليا ثواني 😊 رسائلك وصلت بسرعة، اكتب اللي محتاجه في رسالة واحدة وأرد عليك على طول.';
    if (check.reason === 'suspicious_link' || check.reason === 'links')
      return 'مش بقدر أفتح روابط من بره المتجر هنا حفاظًا على أمانك. لو محتاج منتج أو مساعدة، اكتب اسمه أو ابعته على واتساب ' + waNumber() + '.';
    return 'خلينا نكتبها بهدوء 😊 قولي محتاج إيه وأنا أساعدك.';
  }
  function logProductAsk(product) {
    try {
      if (!product || !product.name) return;
      trackSeen(product); saveMemory();
      const now = Date.now();
      state.productAskLog = state.productAskLog || {};
      const key = String(product.id || product.name);
      if (state.productAskLog[key] && now - state.productAskLog[key] < 10 * 60 * 1000) return;
      state.productAskLog[key] = now;
      trainingLog('product_ask', product.name, { product: String(product.name).slice(0, 120) });
    } catch (_) {}
  }
  function welcomeAbLog() {
    try {
      const raw = localStorage.getItem('noor_welcome_pending');
      if (!raw) return;
      const pending = JSON.parse(raw);
      if (pending && (pending.variant === 'A' || pending.variant === 'B') && Date.now() - Number(pending.at || 0) < 7 * 24 * 3600 * 1000)
        trainingLog('welcome_ab', 'ترحيب ' + pending.variant, { variant: pending.variant });
      localStorage.removeItem('noor_welcome_pending');
    } catch (_) {}
  }
  const JOKES = [
    'مرة واحد راح يشتري ساعة، قال للبائع: عايزها تمشي بسرعة عشان وقتي ضيق 😄',
    'مرة نملة ركبت عربية، قالت للسواق: على مهلك، أنا مستعجلة 😄',
    'مرة واحد دخل مطعم وقال: عندك أكل خفيف؟ قالوله: أيوه. قال: طب هاتلي منيو واقف على رجل واحدة 😄',
    'مرة سمكة سألت سمكة: تعرفي تعومي؟ قالت: لا، أنا لسه بتعلم أغرق بثقة 😄',
    'مرة واحد اشترى نظارة شمس بالليل، قال: عشان أحلامي تبقى واضحة 😄',
    'مرة قطة قالت لصاحبها: أنا مش كسلانة، أنا في وضع توفير الطاقة 😄',
    'مرة واحد قال لصاحبه: أنا بقيت منظم جدًا. قاله: إزاي؟ قال: بنسى الحاجات بترتيب 😄',
    'مرة موبايل قال للشاحن: علاقتنا بقت متوترة، كل ما أقرب منك تملاني طاقة 😄',
    'مرة واحد راح الجيم أول يوم، قال للكابتن: عايز عضلات بسرعة. قاله: ارسمها الأول وخد فكرة 😄',
    'مرة بطيخة قالت للسكينة: اهدي، إحنا ممكن نتفاهم من غير تقطيع العلاقات 😄',
    'مرة واحد سأل صاحبه: إيه أسرع حاجة؟ قاله: المرتب، بييجي ويمشي قبل ما نشوفه 😄',
    'مرة عصفور قال لعصفور: تعالى نطير. قاله: لا، أنا واخد إجازة من السما 😄',
    'مرة واحد كتب على باب التلاجة: ممنوع الفتح وقت الدايت. التلاجة ردت: وأنا مالي؟ 😄',
    'مرة قلم قال للورقة: أنا بكتب مشاعري، بس إنتي دايمًا بيضا ومش بتردي 😄',
    'مرة واحد نام بدري عشان يصحى بدري، صحي بدري نام تاني احتفالًا بالإنجاز 😄',
    'مرة كوباية شاي قالت للسكر: إنت بتحلّي أي قعدة 😄',
    'مرة واحد اشترى خريطة، قال: أخيرًا هعرف أتوه بثقة 😄',
    'مرة دجاجة قالت لصاحبتها: تعالي نعدي الشارع. قالت: لا، الموضوع بقى مشهور زيادة 😄'
  ];
  function nextJoke() {
    const joke = JOKES[state.jokeIdx % JOKES.length];
    state.jokeIdx = (state.jokeIdx + 1) % JOKES.length;
    saveMemory();
    return joke + '\nتحب نكتة تانية ولا ندردش في حاجة تانية؟';
  }
  function summarizeText(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    const sentences = clean.split(/(?<=[.!؟?。])\s+|\n+/).map(x => x.trim()).filter(x => x.length > 12);
    if (!sentences.length) return null;
    if (sentences.length <= 2) return clean.length > 280 ? clean.slice(0, 280).trim() + '…' : clean;
    const freq = {};
    norm(clean).split(' ').filter(w => w.length > 3 && !QUERY_STOP.has(w)).forEach(w => { freq[w] = (freq[w] || 0) + 1; });
    const scored = sentences.map((sent, i) => ({
      sent, i,
      score: norm(sent).split(' ').reduce((sum, w) => sum + (freq[w] || 0), 0) / Math.max(4, norm(sent).split(' ').length)
        + (i === 0 ? 1.5 : 0) + (i === sentences.length - 1 ? 0.7 : 0)
    }));
    const top = scored.sort((a, b) => b.score - a.score).slice(0, Math.min(5, sentences.length)).sort((a, b) => a.i - b.i);
    /* مرحلة 8: تلخيص بعنوان ونقاط وخلاصة، استخراجي محلي كما هو */
    const titleWords = norm(sentences[0]).split(' ').filter(w => w.length > 3 && !QUERY_STOP.has(w)).slice(0, 5).join(' ');
    const lines = [];
    if (titleWords) lines.push('📌 الموضوع: ' + titleWords);
    lines.push('النقاط الرئيسية:');
    top.forEach(x => lines.push('• ' + x.sent));
    lines.push('الخلاصة: ' + top[0].sent);
    return lines.join('\n');
  }
  function safeCalc(exprRaw) {
    let expr = String(exprRaw || '').replace(/[٠-٩]/g, d => AR[d])
      .replace(/×|x(?=\d)|\*/gi, '*').replace(/÷/g, '/').replace(/−|–/g, '-').replace(/,/g, '.')
      .replace(/[^0-9+\-*/().%\s]/g, ' ').trim();
    if (!/\d/.test(expr) || !/[+\-*/%]/.test(expr)) return null;
    const tokensCalc = expr.match(/\d+(?:\.\d+)?|[+\-*/()%]/g);
    if (!tokensCalc) return null;
    let pos = 0;
    const peek = () => tokensCalc[pos];
    function parseExpr() { let v = parseTerm(); while (peek() === '+' || peek() === '-') { const op = tokensCalc[pos++]; const r = parseTerm(); v = op === '+' ? v + r : v - r; } return v; }
    function parseTerm() { let v = parseFactor(); while (peek() === '*' || peek() === '/' || peek() === '%') { const op = tokensCalc[pos++]; const r = parseFactor(); if ((op === '/' || op === '%') && r === 0) throw new Error('DIV0'); v = op === '*' ? v * r : (op === '/' ? v / r : v % r); } return v; }
    function parseFactor() {
      const tk = tokensCalc[pos++];
      if (tk === '(') { const v = parseExpr(); if (tokensCalc[pos++] !== ')') throw new Error('PAREN'); return v; }
      if (tk === '-') return -parseFactor();
      if (tk === '+') return parseFactor();
      const v = Number(tk); if (!Number.isFinite(v)) throw new Error('NUM'); return v;
    }
    try {
      const value = parseExpr();
      if (pos !== tokensCalc.length || !Number.isFinite(value)) return null;
      return Math.round(value * 1000000) / 1000000;
    } catch (_) { return null; }
  }
  function unitConvertAnswer(n, t) {
    const m = norm(t).match(/(\d+(?:\.\d+)?)\s*(كيلوجرام|كيلو|جرام|سنتيمتر|كيلومتر|متر|سم|مللي|لتر|مل|ساعه|دقيقه|اسبوع|شهر|سنه|يوم)(?:\s+|ل)ل?(كيلوجرام|جرام|كيلو|سنتيمتر|كيلومتر|متر|سم|مللي|لتر|مل|دقيقه|ساعه|اسبوع|شهر|سنه|يوم)/);
    if (!m) return null;
    const value = Number(m[1]), from = m[2], to = m[3];
    const base = { 'جرام':['g',1],'كيلو':['g',1000],'كيلوجرام':['g',1000],'سم':['m',0.01],'سنتيمتر':['m',0.01],'متر':['m',1],'كيلومتر':['m',1000],'مل':['l',0.001],'مللي':['l',0.001],'لتر':['l',1],'دقيقه':['min',1],'ساعه':['min',60],'يوم':['min',1440],'اسبوع':['min',10080],'شهر':['min',43200],'سنه':['min',525600] };
    if (!base[from] || !base[to] || base[from][0] !== base[to][0]) return 'التحويل ده بين وحدات مختلفة، فمش هينفع مباشرة. قولي الوحدتين تاني وأنا أظبطهالك.';
    const out = value * base[from][1] / base[to][1];
    return value + ' ' + from + ' = ' + (Math.round(out * 10000) / 10000) + ' ' + to + '.';
  }
  const TRANSLATE_DICT = {
    'شكرا':'thank you','اهلا':'hello','صباح الخير':'good morning','مساء الخير':'good evening','ازيك':'how are you',
    'عامل ايه':'how are you','مع السلامه':'goodbye','مبروك':'congratulations','عيد ميلاد سعيد':'happy birthday',
    'بحبك':'I love you','وحشتني':'I miss you','اسف':'sorry','من فضلك':'please','نعم':'yes','لا':'no',
    'hello':'أهلًا','thank you':'شكرًا','good morning':'صباح الخير','good evening':'مساء الخير','how are you':'عامل إيه؟',
    'goodbye':'مع السلامة','congratulations':'مبروك','happy birthday':'عيد ميلاد سعيد','please':'من فضلك','sorry':'آسف',
    'بكام ده':'how much is this','عايز اطلب':'I want to order','اريد طلب منتج':'I want to order a product',
    'التوصيل بكام':'how much is delivery','ما سعر الشحن':'how much is shipping','اين موقعكم':'where are you located',
    'ما مواعيد العمل':'what are your working hours','كيف ادفع':'how can I pay','هل يوجد توصيل':'do you deliver',
    'الدفع عند الاستلام':'cash on delivery','متوفر':'available','خلصان':'out of stock','مقاس':'size','لون':'color',
    'خامه':'material','عنوان':'address','مواعيد':'working hours','شكوى':'complaint','موظف':'employee',
    'حجز':'reservation','خصم':'discount','عرض':'offer','مطبخ':'kitchen','حمام':'bathroom','كهربا':'electricity',
    'ادوات منزليه':'home appliances','منتج':'product','طلب':'order','سله':'cart','فاتوره':'invoice',
    'كنكه':'coffee pot','طاسه':'frying pan','حله':'cooking pot','خلاط':'blender','مروحه':'fan','لمبه':'lamp',
    'price':'السعر','delivery':'التوصيل','shipping':'الشحن','address':'العنوان','available':'متوفر',
    'out of stock':'خلصان','discount':'خصم','offer':'عرض','kitchen':'مطبخ','bathroom':'حمام',
    'product':'منتج','order':'طلب','cart':'سلة','invoice':'فاتورة','reservation':'حجز','complaint':'شكوى',
    'cash on delivery':'الدفع عند الاستلام','working hours':'مواعيد العمل','how much':'بكام','where':'فين',
    /* مرحلة 8: قاموس أوسع للبيت والمطبخ والشغل والدراسة */
    'بيت':'house','شقه':'apartment','اوضه':'room','باب':'door','شباك':'window','كرسي':'chair','ترابيزه':'table',
    'سرير':'bed','مخده':'pillow','بطانيه':'blanket','فوطه':'towel','مرايه':'mirror','سجاده':'rug','ستاره':'curtain',
    'طبق':'plate','كوبايه':'cup','مج':'mug','معلقه':'spoon','شوكه':'fork','سكينه':'knife','حله':'cooking pot',
    'طاسه':'frying pan','كنكه':'coffee pot','براد':'teapot','غلايه':'electric kettle','خلاط':'blender','تلاجه':'fridge',
    'غساله':'washing machine','مروحه':'fan','تكييف':'air conditioner','لمبه':'lamp','مشترك':'power strip','سلك':'wire',
    'شبشب':'slippers','شنطه':'bag','محفظه':'wallet','موبايل':'mobile phone','كمبيوتر':'computer','كتاب':'book',
    'مدرسه':'school','جامعه':'university','شغل':'work','اجتماع':'meeting','مدير':'manager','عميل':'customer',
    'سعر':'price','فلوس':'money','جنيه':'Egyptian pound','توصيل':'delivery','شحن':'shipping','عنوان':'address',
    'تليفون':'phone','واتساب':'WhatsApp','صوره':'photo','هديه':'gift','عيد ميلاد':'birthday','فرح':'wedding',
    'house':'بيت','apartment':'شقة','room':'أوضة','door':'باب','window':'شباك','bed':'سرير','fridge':'تلاجة',
    'washing machine':'غسالة','air conditioner':'تكييف','bag':'شنطة','wallet':'محفظة','book':'كتاب','school':'مدرسة',
    'university':'جامعة','work':'شغل','meeting':'اجتماع','manager':'مدير','customer':'عميل','money':'فلوس',
    'phone':'تليفون','photo':'صورة','gift':'هدية','birthday':'عيد ميلاد','wedding':'فرح','tomorrow':'بكره',
    'today':'النهارده','yesterday':'إمبارح','morning':'صباح','evening':'مساء','night':'ليل','week':'أسبوع',
    'بكره':'tomorrow','النهارده':'today','امبارح':'yesterday','صباح':'morning','مساء':'evening','ليل':'night',
    'اسبوع':'week','شهر':'month','سنه':'year','ساعه':'hour','دقيقه':'minute','month':'شهر','year':'سنة',
    'hour':'ساعة','minute':'دقيقة','good':'كويس','bad':'وحش','big':'كبير','small':'صغير','new':'جديد','old':'قديم',
    'كويس':'good','وحش':'bad','كبير':'big','صغير':'small','جديد':'new','قديم':'old','سريع':'fast','بطيء':'slow',
    'fast':'سريع','slow':'بطيء','hot':'سخن','cold':'بارد','سخن':'hot','بارد':'cold'
  };
  function translateAnswer(n, t) {
    if (!/(ترجم|ترجمه|يعني ايه بالانجليزي|بالانجليزي ايه|بالعربي ايه|translate)/.test(n)) return null;
    const raw = String(t).replace(/.*?(ترجم|ترجمه|translate)\s*/i, '').replace(/^(لي|لها|ده|دي)\s+/, '').trim();
    const key = norm(raw);
    const hit = TRANSLATE_DICT[key] || TRANSLATE_DICT[raw.toLowerCase()];
    if (hit) return '«' + raw + '» يعني: ' + hit;
    const words = key.split(' ').filter(Boolean);
    const known = words.map(w => TRANSLATE_DICT[w]).filter(Boolean);
    if (known.length && known.length >= Math.ceil(words.length / 2))
      return 'ترجمة تقريبية من قاموسي المحلي: «' + raw + '» ≈ ' + words.map(w => TRANSLATE_DICT[w] || w).join(' ') + '. دي ترجمة كلمة بكلمة، فممكن ترتيبها يختلف عن الإنجليزي الطبيعي.';
    return 'دي ترجمة مش في قاموسي الصغير هنا، فمش هخمن. ابعت كلمة أو جملة شائعة قصيرة، أو اسألني أكتبلك رسالة كاملة بمعنى معين.';
  }
  function writingAnswer(n, t) {
    const wantsWrite = /(اكتبلي|اكتب لي|اكتب رساله|رساله تهنئه|رساله اعتذار|اعتذار ل|تهنئه|تهنئة|بارك ل|عيد ميلاد|خطوبه|زواج|نجاح|شكر ل|دعوه)/.test(n);
    if (!wantsWrite) return null;
    const nameM = String(t).match(/(?:لـ|ل|الى|إلى)\s+([\u0600-\u06FF]{2,20})/);
    const name = nameM ? nameM[1] : 'صديقي';
    if (/(اعتذار|اسف|زعلان مني)/.test(n))
      return 'دي صياغة اعتذار لطيفة:\n«' + name + '، أنا آسف جدًا على اللي حصل، ماكانش قصدي أضايقك. حقك عليا، وخلينا نصلح الموضوع بهدوء. أنا مقدّر وجودك ومش عايز أي حاجة تزعلك مني.»\nتحب أخليها أخف ولا رسمية أكتر؟';
    if (/(عيد ميلاد)/.test(n))
      return '«كل سنة وإنت طيب يا ' + name + ' 🎂 سنة جديدة سعيدة عليك، مليانة صحة ونجاح وضحك، وتحقق فيها كل اللي بتتمناه.»';
    if (/(خطوبه|زواج|فرح)/.test(n))
      return '«ألف مبروك يا ' + name + ' 🎉 ربنا يتمم على خير ويجعل أيامكم كلها سعادة وبركة، وعقبال ما نفرح بيكم دايمًا.»';
    if (/(نجاح|تخرج|شغل جديد)/.test(n))
      return '«ألف مبروك يا ' + name + ' 👏 نجاحك يستاهل الاحتفال، وربنا يوفقك في اللي جاي ويفتحلك أبواب خير أكبر.»';
    if (/(شكر)/.test(n))
      return '«شكرًا من قلبي يا ' + name + '، وقفتك وتعبك ما يتنسيش. ربنا يجازيك خير ويباركلك.»';
    return 'قولي المناسبة واسم الشخص، وأكتبلك رسالة جاهزة على طول. مثلًا: «اكتبلي تهنئة عيد ميلاد لأحمد».';
  }
  function ideasAnswer(n, t) {
    if (/(افكار هديه|هديه ل|اجيب هديه|هديه مناسبه)/.test(n)) {
      const pool = catalog().filter(p => Number(p.price) > 0).sort((a, b) => Number(a.price) - Number(b.price)).slice(0, 3);
      const base = 'أفكار هدية بسيطة وحلوة: مج شيك، طقم مطبخ صغير، أو حاجة عملية للبيت حسب ذوقه. قولي المناسبة والميزانية وأرشحلك بالظبط.';
      return pool.length ? { text: base + '\nومن عندنا في حدود لطيفة:\n' + pool.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n'), products: cardsOf(pool), chips: optionChips(pool) } : base;
    }
    if (/(اكل ايه|ناكل ايه|افكار اكل|اطبخ ايه|غدا ايه|عشا ايه)/.test(n))
      return pickVariant([
        'لو عايز حاجة سريعة: مكرونة بالثوم والزيت مع سلطة. ولو مزاجك رايق: فراخ مشوية ورز وخضار. إنت فريق أكل خفيف ولا أكلة تقيلة؟ 😄',
        'اقتراح النهارده: كشري لو عايز تشبع، أو شوربة عدس وخبز محمص لو الجو محتاج دفا. تحب أفكار بمكونات موجودة عندك؟'
      ]);
    if (/(نظم يومي|تنظيم|اذاكر ازاي|اركز|انتاجيه|عادات)/.test(n))
      return 'جرّب تقسيمة بسيطة: أهم مهمة الأول 25 دقيقة تركيز، بعدها 5 دقائق راحة، وكرر. واكتب 3 حاجات بس لليوم عشان ما تتشتتش. تحب أعملك خطة يوم على حسب مواعيدك؟';
    if (/(زهقان|ملل|مش لاقي حاجه اعملها)/.test(n))
      return 'الزهق ده له حلول كتير: نكتة مني، دردشة خفيفة، فكرة أكلة، أو نلعب أسئلة سريعة. تختار إيه؟ 😄';
    return null;
  }

  /* ================= مرحلة 8: مساعدة دراسة/عمل عامة =================
     شرح مبسط وأسئلة تدريب وخطة مذاكرة ومساعدة شغل، دون حل امتحانات
     أو واجب يُسلَّم كما هو؛ الهدف الفهم والتدريب. */
  function studyAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (/(حل الامتحان|حللي الامتحان|اسئله الامتحان|امتحان دلوقتي|انا في الامتحان|غش|تسريب)/.test(n))
      return 'مقدرش أحل امتحان أو أساعد في غش، ده مش صح وممكن يضرك. اللي أقدر أعمله: أشرحلك الدرس ببساطة، وأعملك أسئلة تدريب شبهه بإجاباتها بعد ما تحاول، وخطة مذاكرة سريعة. قولي المادة والدرس ونبدأ.';
    if (/(خطه مذاكره|خطة مذاكرة|جدول مذاكره|اذاكر ازاي|ازاي اذاكر|تنظيم المذاكره)/.test(n)) {
      const daysM = n.match(/(\d{1,2})\s*(يوم|ايام|أيام)/);
      const hoursM = n.match(/(\d{1,2})\s*(ساعه|ساعات|ساعة)/);
      const days = daysM ? Number(daysM[1]) : 7, hours = hoursM ? Number(hoursM[1]) : 2;
      return 'خطة مذاكرة بسيطة لـ' + days + ' يوم، ' + hours + ' ساعة في اليوم 📚\n'
        + '• قسّم المادة لدروس صغيرة، وكل يوم درس أو اتنين بالكتير.\n'
        + '• جلسات 25 دقيقة تركيز و5 راحة، وفي آخر كل جلسة اكتب 3 نقط فاكرها من غير ما تبص.\n'
        + '• يوم للمراجعة وحل أسئلة تدريب، ويوم أخير مراجعة خفيفة ونوم كويس.\n'
        + '• ابدأ بالأصعب وانت صاحي، وسيب السهل لآخر اليوم.\n'
        + 'قولي المادة وعدد الدروس وأقسمهالك يوم بيوم.';
    }
    if (/(اسئله تدريب|أسئلة تدريب|اسئله على|تدريب على|اختبرني|اسالني في)/.test(n)) {
      const topic = String(t).replace(/.*?(اسئلة تدريب|أسئلة تدريب|اسئله تدريب|اسئله على|أسئلة على|تدريب على|اختبرني في|اسالني في|اسألني في)\s*/i, '').trim() || 'الدرس';
      return 'أسئلة تدريب على «' + topic + '» ✍️ حاول تجاوب بنفسك الأول:\n'
        + '1) عرّف أهم مصطلح في ' + topic + ' بكلماتك.\n'
        + '2) إيه الفرق بين أهم فكرتين في الدرس؟ ادي مثال لكل واحدة.\n'
        + '3) لو جالك سؤال «علّل» عن ' + topic + '، هتكتب إيه في سطرين؟\n'
        + '4) لخّص الدرس في 3 نقط من ذاكرتك.\n'
        + 'ابعت إجاباتك وأصححهالك واحدة واحدة، أو ابعت نص الدرس وأطلعلك أسئلة منه بالظبط.';
    }
    if (/(اشرحلي|اشرح لي|فهمني|شرح مبسط|يعني ايه درس|درس)/.test(n) && /(اشرح|فهم|درس|ماده|مادة|رياضيات|فيزياء|كيمياء|احياء|أحياء|تاريخ|جغرافيا|انجليزي|عربي|نحو|قواعد)/.test(n)) {
      const topic = String(t).replace(/.*?(اشرحلي|اشرح لي|فهمني|شرح مبسط ل|شرح)\s*/i, '').trim();
      return 'نشرح «' + (topic || 'الدرس') + '» ببساطة خطوة خطوة 🎓\n'
        + '1) الفكرة الأساسية: إيه اللي الدرس عايز يوصله في جملة واحدة؟\n'
        + '2) مثال من الحياة يقرّب الفكرة.\n'
        + '3) أهم 3 نقط تحفظها، وغلطة شائعة تتجنبها.\n'
        + 'ابعت نص الدرس أو اسم النقطة اللي واقفة معاك، وأشرحهالك بمثال وأسئلة تدريب. ولو سؤالك معلومة عامة، اكتبه «ما هو…؟» وأجيبلك ملخص بمصدر.';
    }
    if (/(ايميل رسمي|إيميل رسمي|اكتب ايميل|خطاب رسمي|سيره ذاتيه|سيرة ذاتية|سي في|مقابله شغل|مقابلة عمل|عرض تقديمي|اجتماع شغل)/.test(n)) {
      if (/(سيره ذاتيه|سيرة ذاتية|سي في)/.test(n))
        return 'للسيرة الذاتية، رتّبها كده: اسم ووسيلة تواصل، سطر ملخص، خبراتك بنتائج وأرقام، مهارات، تعليم. ابعت خبراتك في نقط وأنا أصيغهالك بشكل احترافي من غير مبالغة.';
      if (/(مقابله|مقابلة)/.test(n))
        return 'لمقابلة الشغل: حضّر تعريف بنفسك في دقيقة، ومثالين لمواقف نجحت فيها، وسؤالين تسألهم عن الشغل. تحب نتدرب؟ اسألني كأني المقابل وأجاوبك بتقييم.';
      return 'أكتبلك إيميل رسمي جاهز: ابعتلي لمن، والموضوع، وأهم نقطتين، وأصيغه بتحية وخاتمة محترفة. مثال: «اكتب ايميل لمديري عن تأجيل الاجتماع لبكره».';
    }
    return null;
  }

  /* ================= مكتبات المساعد v435 =================
     1 منتجات/أسعار 2 توصيل/دفع/مواعيد 3 طلبات وسلة 4 ذكاء عام لأي سؤال
     5 ترجمة 6 حساب وتحويل وحدات 7 وقت وتاريخ وطقس 8 نكت وقصص وألعاب
     9 تلخيص وكتابة ومذاكرة 10 تحكم صوتي/روابط ونزول وطلوع 11 أزرار سريعة
     12 ذاكرة وسياق المحادثة 13 شكاوى وتقييم وتحويل لموظف 14 بحث ويكيبيديا */
  const NOOR_SITES = [
    [/(يوتيوب|youtube)/,'يوتيوب','https://www.youtube.com'],
    [/(فيسبوك|الفيس|facebook)/,'فيسبوك','https://www.facebook.com'],
    [/(واتساب|whatsapp)/,'واتساب','https://wa.me/20'+'1273248029'],
    [/(انستجرام|انستا|instagram)/,'إنستجرام','https://www.instagram.com'],
    [/(تيك توك|tiktok)/,'تيك توك','https://www.tiktok.com'],
    [/(جوجل|google)/,'جوجل','https://www.google.com'],
    [/(خرايط|خرائط|maps)/,'خرائط جوجل','https://maps.google.com'],
    [/(تيليجرام|تليجرام|telegram)/,'تيليجرام','https://web.telegram.org']
  ];
  function speakReply(text){
    try{
      if(localStorage.getItem('noor_chat_voice_reply')!=='1') return;
      if(!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u=new SpeechSynthesisUtterance(String(text).replace(/[*_#]/g,'').slice(0,350));
      u.lang='ar-EG'; u.rate=1;
      const v=(window.speechSynthesis.getVoices()||[]).find(x=>/^ar/i.test(x.lang));
      if(v) u.voice=v;
      window.speechSynthesis.speak(u);
    }catch(_){}
  }
  function phoneControlAnswer(nRaw,t){
    const n=fixTypos(nRaw);
    if(/(شغل|فعّل|فعل) (الصوت|الرد الصوتي|الكلام)/.test(n)||/^(اتكلم|كلميني بصوت|رد بصوت)$/.test(n)){
      try{localStorage.setItem('noor_chat_voice_reply','1');}catch(_){}
      setTimeout(()=>speakReply('تمام، هرد عليك بصوت من دلوقتي'),50);
      return 'تمام 🔊 فعّلت الرد الصوتي. اكتب «اقفل الصوت» لو عايز توقفه.';
    }
    if(/(اقفل|وقف|اسكت|الغي) (الصوت|الرد الصوتي|الكلام)/.test(n)){
      try{localStorage.setItem('noor_chat_voice_reply','0'); if('speechSynthesis' in window)window.speechSynthesis.cancel();}catch(_){}
      return 'تمام، قفلت الرد الصوتي 🔇';
    }
    if(/^(انزل|نزل|نزلي|انزلي)( لتحت| تحت| شويه| شوية)?$/.test(n)||/(انزل لتحت|نزلي لتحت|scroll down)/.test(n)){
      try{window.scrollBy({top:Math.round(window.innerHeight*0.8),behavior:'smooth'});}catch(_){}
      return 'نزلت بيك لتحت ⬇️ قول «انزل لتحت» تاني أكمل، أو «اطلع فوق» أرجعك.';
    }
    if(/^(اطلع|طلع|اطلعي|ارجع)( لفوق| فوق| شويه| شوية)?$/.test(n)||/(اطلع فوق|اطلعي فوق|scroll up)/.test(n)){
      try{window.scrollBy({top:-Math.round(window.innerHeight*0.8),behavior:'smooth'});}catch(_){}
      return 'طلعت بيك لفوق ⬆️';
    }
    if(/(روح|وديني|افتح|هات).*(المنتجات|قسم المنتجات)/.test(n)||/^(المنتجات)$/.test(n)){
      const el=document.getElementById('products')||document.querySelector('[id*="product"]');
      try{if(el)el.scrollIntoView({behavior:'smooth'});else window.scrollTo({top:document.body.scrollHeight*0.35,behavior:'smooth'});}catch(_){}
      return 'وديتك لقسم المنتجات 🛍️';
    }
    if(/(روح|وديني|افتح|هات).*(السله|سلة|الكارت)/.test(n)){
      try{if(typeof window.openCart==='function')window.openCart();}catch(_){}
      return 'فتحت لك السلة 🧺';
    }
    if(/(روح|وديني|ارجع).*(الرئيسيه|الرئيسية|اول الصفحه|أول الصفحة|الهوم)/.test(n)){
      try{window.scrollTo({top:0,behavior:'smooth'});}catch(_){}
      return 'رجعتك لأول الصفحة 🏠';
    }
    if(/^(اقفل الشات|اقفلي الشات|اقفل المحادثه|اقفل الدردشه)$/.test(n)){
      setTimeout(()=>{try{if(typeof window.closeChat==='function')window.closeChat();}catch(_){}},350);
      return 'تمام، هقفل الشات 👋';
    }
    const wantsOpen=/(افتح|افتحي|افتحلي|افتح لي|شغل|شغلي|روح|وديني|هات)/.test(n);
    if(wantsOpen){
      const site=NOOR_SITES.find(x=>x[0].test(n));
      if(site){
        let url=site[2];
        const q=String(t).replace(/.*?(ابحث|دور|شغل|شغلي)\s+(عن|على)?\s*/i,'').trim();
        if(site[1]==='يوتيوب'&&/(ابحث|دور|شغل|شغلي)/.test(n)&&q&&!/(يوتيوب|youtube)/i.test(q))
          url='https://www.youtube.com/results?search_query='+encodeURIComponent(q);
        return {text:'حاضر، هفتح لك '+site[1]+' دلوقتي 🚀',link:{href:url,label:'افتح '+site[1]}};
      }
    }
    return null;
  }
  function timeDateAnswer(nRaw){
    const n=fixTypos(nRaw);
    if(!/(الساعه كام|الوقت كام|كام الساعه|تاريخ النهارده|النهارده ايه|اليوم ايه|تاريخ اليوم|احنا يوم ايه)/.test(n)) return null;
    const now=new Date();
    const time=now.toLocaleTimeString('ar-EG',{hour:'numeric',minute:'2-digit',timeZone:'Africa/Cairo'});
    const date=now.toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Cairo'});
    return 'دلوقتي الساعة '+time+' بتوقيت مصر 🕐 والنهارده '+date+'.';
  }
  async function weatherAnswer(nRaw){
    const n=fixTypos(nRaw);
    if(!/(الجو ايه|الجو عامل ايه|الطقس|هتمطر|درجه الحراره|درجة الحرارة)/.test(n)) return null;
    try{
      const ctrl=(typeof AbortController==='function')?new AbortController():null;
      const timer=ctrl?setTimeout(()=>{try{ctrl.abort();}catch(_){}},6000):null;
      const res=await fetch('https://api.open-meteo.com/v1/forecast?latitude=30.97&longitude=31.17&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Africa%2FCairo',ctrl?{signal:ctrl.signal}:{});
      if(timer)clearTimeout(timer);
      if(!res.ok) throw new Error('weather');
      const d=await res.json(), c=d.current||{};
      const codes={0:'صافي ☀️',1:'صافي غالبًا 🌤️',2:'غيوم جزئية ⛅',3:'غائم ☁️',45:'ضباب 🌫️',51:'رذاذ خفيف 🌦️',61:'مطر خفيف 🌧️',63:'مطر 🌧️',80:'زخات مطر 🌦️',95:'عواصف رعدية ⛈️'};
      return 'الجو في المحلة الكبرى دلوقتي: '+(codes[c.weather_code]||'حالة مستقرة')+'، الحرارة '+Math.round(c.temperature_2m)+'°، الرطوبة '+Math.round(c.relative_humidity_2m)+'٪، والهوا '+Math.round(c.wind_speed_10m)+' كم/ساعة.';
    }catch(_){ return 'معرفتش أجيب الطقس لحظيًا دلوقتي، جرّب تسألني تاني بعد شوية 🌤️'; }
  }
  async function aiBrainAnswer(nRaw,t){
    if(typeof fetch!=='function') return null;
    const history=(state.messages||[]).slice(-9,-0).filter(m=>m&&m.text)
      .map(m=>({role:m.who==='user'?'user':'assistant',content:String(m.text).slice(0,500)}));
    const system='إنت مساعد متجر النور للأدوات المنزلية والكهربائية في المحلة الكبرى، وبتتكلم عربي مصري بسيط وودود زي صاحبك. جاوب على أي سؤال، جوه المتجر أو بره المتجر (معلومات عامة، شرح، ترجمة، كتابة، أفكار، مذاكرة، دردشة)، رد قصير وواضح ومفيد، من غير ما تطوّل. حقائق المتجر المؤكدة بس: العنوان '+STORE_FACTS.address+'، المواعيد '+STORE_FACTS.hours+'، واتساب '+STORE_FACTS.whatsapp+'، الدفع عند الاستلام أو فودافون كاش، ورسوم التوصيل: '+STORE_FACTS.fees.map(f=>f[0]+' '+f[1]+' جنيه').join('، ')+'. ممنوع تخترع أسعار منتجات أو توفر أو خصومات؛ لو سؤال عن منتج ومش متأكد قول إنك هتتأكد ووجّهه يكتب اسم المنتج أو يكلم واتساب. لو السؤال طبي أو قانوني ادي معلومة عامة بس وانصح بمختص. متقولش إنك نموذج ذكاء اصطناعي إلا لو اتسألت مباشرة.';
    const ctrl=(typeof AbortController==='function')?new AbortController():null;
    const timer=ctrl?setTimeout(()=>{try{ctrl.abort();}catch(_){}},14000):null;
    try{
      const res=await fetch('https://text.pollinations.ai/openai',{
        method:'POST',headers:{'Content-Type':'application/json'},
        signal:ctrl?ctrl.signal:undefined,
        body:JSON.stringify({model:'openai',messages:[{role:'system',content:system}].concat(history).concat([{role:'user',content:String(t).slice(0,1500)}])})
      });
      if(!res.ok) return null;
      const data=await res.json();
      let text='';
      try{text=data.choices[0].message.content||'';}catch(_){}
      text=String(text).trim();
      if(!text||text.length<2||/Free limit reached|Pollinations API key/i.test(text)) return null;
      return text.slice(0,1800);
    }catch(_){ return null; }
    finally{ if(timer)clearTimeout(timer); }
  }

  function generalAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    /* تلخيص: أمر صريح أو نص طويل ملصوق */
    if (/(لخص|تلخيص|ملخص|اختصر)/.test(n)) {
      const body = String(t).replace(/.*?(لخص|تلخيص|ملخص|اختصر)(لي| ليا)?\s*:?\s*/i, '').trim();
      if (body.length >= 80) {
        const sum = summarizeText(body);
        if (sum) return 'ده ملخص سريع لأهم النقط:\n' + sum + '\nتحب ملخص أقصر في سطر واحد؟';
      }
      state.stage = 'collect_summary';
      return 'ابعت النص اللي عايز تلخيصه في رسالة واحدة، وأنا أطلعلك أهم نقط فيه.';
    }
    if (String(t).length >= 350 && /(لخص|ملخص)/.test(n) === false && state.stage !== 'collect_summary') {
      /* نص طويل من غير طلب: لا نفرض تلخيصًا */
    }
    const calcM = String(t).match(/(?:احسب|حساب|ناتج|كام يساوي|يساوي كام)?\s*([0-9٠-٩][0-9٠-٩\s+\-*/×÷xX().%]*[0-9٠-٩)])\s*(?:يساوي كام|كام)?/);
    if (/(احسب|ناتج|يساوي كام|كام يساوي)/.test(n) || /^[0-9٠-٩\s+\-*/×÷().%]+$/.test(String(t).trim())) {
      const value = safeCalc(calcM ? calcM[1] : t);
      if (value !== null) return 'الناتج = ' + value + ' 🧮 تحب حساب تاني؟';
      return 'اكتب العملية بأرقام وعلامات زي: 25 × 4 + 10، وأحسبهالك على طول.';
    }
    const unit = unitConvertAnswer(n, t); if (unit) return unit;
    const tr = translateAnswer(n, t); if (tr) return tr;
    const wr = writingAnswer(n, t); if (wr) return wr;
    const ideas = ideasAnswer(n, t); if (ideas) return ideas;
    const study = studyAnswer(n, t); if (study) return study;
    if (/(نكته|ضحكني|قول حاجه تضحك|هزار|هزر|فرفشني)/.test(n)) { state.lastGeneralTopic = 'jokes'; return nextJoke(); }
    if (/^(ههه+|هه|😂|🤣|ضحكتني|دمك خفيف|انت لذيذ|حلوه دي|جامده دي)/.test(String(t).trim()) || /(ههه|ضحكتني|دمك خفيف)/.test(n))
      return pickVariant(['حبيبي، ضحكتك دي أحلى حاجة 😄 تحب نكتة تانية؟', 'أيوه كده، الضحك بيليق عليك 😂 أكمل هزار ولا ندردش في حاجة تانية؟']);
    if (/(ماتش|كوره|الكوره|الاهلي|الزمالك|مين كسب)/.test(n))
      return 'الكورة دي مزاج لوحدها ⚽ أنا مش متابع نتائج لحظية هنا، بس قولي بتشجع مين ونتكلم كورة على رواقة.';
    if (/(عاصمه مصر|عاصمة مصر)/.test(n)) return 'عاصمة مصر هي القاهرة.';
    if (/(مين انت|انت ذكاء اصطناعي|انت بني ادم)/.test(n))
      return 'أنا مساعد متجر النور، أقدر أدردش وأضحك وأساعد في تلخيص وحساب وكتابة، وكمان أدورلك على منتجات وأجهز طلبك. ولو عايز صاحب المتجر نفسه، واتساب ' + waNumber() + '.';
    if (/(ساعدني في اي حاجه|تساعدني في ايه|تقدر تعمل ايه|ممكن تساعدني)/.test(n))
      return 'أقدر أساعدك في حاجات كتير 😊\n• أدردش وأقول نكت\n• ألخص نص تبعته\n• أحسب وأحوّل وحدات\n• أكتب تهنئة أو اعتذار\n• أترجم كلمات شائعة\n• أفكار هدايا وأكل وتنظيم\n• وطبعًا منتجات المتجر والطلب والتوصيل\nتحب نبدأ بإيه؟';
    if (/(بحبك|انت جميل|انت حلو|انت صاحبي|صاحبي)/.test(n))
      return 'وأنا بحب دردشتك 😊 إنت منور الشات. تحب نهزر شوية ولا أساعدك في حاجة؟';
    if (/(تعبان|مضايق|زعلان|مش مبسوط|قلقان)/.test(n) && !isComplaint(n))
      return 'سلامتك، أنا سامعك. خد نفس عميق، وقولي إيه مضايقك لو تحب تفضفض، أو أقولك نكتة خفيفة تغيّر المود.';
    if (/(كلمني|دردش معايا|نتكلم|عايز اتكلم|فضفض)/.test(n))
      return 'أنا موجود ونتكلم براحتنا 😊 يومك كان عامل إيه؟ حصل حاجة حلوة ولا يوم عادي؟';
    return null;
  }
  function complementAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (!/(مكمل|يكمل|يليق مع|معاه ايه|اقترح حاجه مع|حاجه معاه|اضيف ايه مع|خدوا كمان|اشتروا ده|اللي اشتري|ناس خدت|بيتاخد مع)/.test(n)) return null;
    const base = state.lastProduct || (cartLines().length ? catalog().find(p => String(p.id) === String(cartLines()[0].id)) : null);
    if (!base) return 'قولي المنتج اللي عندك أو اكتب اسمه، وأرشحلك حاجة تكمله من عندنا.';
    const name = norm(base.name);
    const hints = /كنكه|قهوه/.test(name) ? ['فنجان','مج','كوب','صينيه','سكر']
      : /حله|طاسه|مقلاه/.test(name) ? ['معلقه','مغرفه','غطا','مصفاه','سكينه']
      : /خلاط|عصاره/.test(name) ? ['كوب','شفشق','مصفاه']
      : /حمام|دش/.test(name) ? ['فوطه','صابون','ليفه']
      : /لمبه|كهرب/.test(name) ? ['مشترك','سلك','دوايه'] : [];
    let pool = catalog().filter(p => String(p.id) !== String(base.id) && Number(p.price) > 0 && Number(p.stock) > 0);
    const hinted = pool.filter(p => hints.some(h => norm(p.name).includes(h)));
    if (hinted.length) pool = hinted;
    else if (base.category) pool = pool.filter(p => p.category === base.category);
    pool.sort((a, b) => Number(a.price) - Number(b.price));
    const top = pool.slice(0, 3);
    if (!top.length) return 'مش لاقي مكمل مناسب معروض دلوقتي لـ' + base.name + '. اسألنا على واتساب ' + waNumber() + ' وهنرشحلك.';
    state.options = top; state.stage = 'ask_product'; state.pendingQty = 1;
    const alsoBought = /(خدوا كمان|اشتروا ده|اللي اشتري|ناس خدت|بيتاخد مع)/.test(n);
    return { text: (alsoBought ? 'معنديش بيانات شراء مشترك أعرضها هنا، فمش هخترعها. دي اختيارات من عندنا تكمل ' : 'اللي يكمل ') + base.name + ' من عندنا:\n' + top.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أضيفهولك.',
      products: cardsOf(top), chips: optionChips(top) };
  }

  /* ================= مرحلة 6: بحث وصفي + ردود متعلمة + حزم صادقة ================= */
  function rankProduct(p, budget) {
    let score = 0;
    if (Number(p.stock) > 0) score += 4; else score -= 6;
    if (budget && Number(p.price) <= budget) score += 3;
    if (state.prefCategory && p.category === state.prefCategory) score += 2;
    if ((state.seenProducts || []).some(x => String(x.id) === String(p.id))) score += 1;
    score += Math.min(2, Number(p.soldCount || 0) / 50);
    const prefHay = norm([p.name, p.category, p.fabric, p.description].filter(Boolean).join(' '));
    ((state.preferences && state.preferences.likes) || []).forEach(x => { if (x && prefHay.includes(norm(x))) score += 2; });
    ((state.preferences && state.preferences.dislikes) || []).forEach(x => { if (x && prefHay.includes(norm(x))) score -= 5; });
    return score;
  }
  const DESCRIPTIVE_NEEDS = [
    { test: /(للقهوه|قهوه|بن|فنجان|اسبريسو|تركي)/, label: 'القهوة', keys: ['كنكه','فنجان','مج','كوب','براد','صينيه','سكر','قهوه'] },
    { test: /(للعروسه|عروسه|جهاز عروسه|تجهيز عرايس|عرايس)/, label: 'تجهيز العروسة', keys: ['طقم','حله','طاسه','صينيه','كوب','طبق','معلقه','فوطه','بطانيه'] },
    { test: /(هديه لماما|هديه لامي|هديه للام|هديه لست الحبايب|هديه لمراتي|هديه لاختي)/, label: 'هدية حلوة', keys: ['مج','طقم','صينيه','فوطه','مرايه','علبه','ترمس'] },
    { test: /(ضد الكسر|مش بيكسر|ما يتكسرش|يستحمل|متين|عملي ويعيش)/, label: 'حاجة متينة تستحمل', keys: ['ستانلس','بلاستيك','سيليكون','تيفال','جرانيت','الومنيوم'] },
    { test: /(سهل التنضيف|سهله التنضيف|سهل التنظيف|سهله التنظيف|بيتغسل بسرعه|مش بيلزق|ضد الالتصاق|مانع للالتصاق)/, label: 'سهل التنضيف', keys: ['تيفال','جرانيت','سيليكون','ستانلس','طاسه','حله'] },
    { test: /(للمطبخ|ادوات مطبخ|حاجه للمطبخ)/, label: 'المطبخ', keys: ['حله','طاسه','كنكه','سكينه','معلقه','مصفاه','مبشره','صينيه'] },
    { test: /(للحمام|ادوات حمام|حاجه للحمام)/, label: 'الحمام', keys: ['فوطه','صابون','فرشه','مرايه','سجاده','علبه'] },
    { test: /(للمدرسه|ادوات مدرسه|للمذاكره|كراسه|اقلام)/, label: 'المدرسة والمذاكرة', keys: ['كراسه','قلم','شنطه','مسطره','علبه','مج'] },
    { test: /(للسفر|رحله|خروجه|بيكنيك|نزهه)/, label: 'السفر والخروجات', keys: ['ترمس','زجاجه','علبه','شنطه','بطانيه'] },
    { test: /(للبيبي|للاطفال|طفل|رضيع)/, label: 'الأطفال', keys: ['طبق','كوب','معلقه','بطانيه','فوطه'] },
    { test: /(تنضيف البيت|تنظيف البيت|ادوات تنضيف|للنظافه)/, label: 'تنضيف البيت', keys: ['مقشه','مكنسه','شرشوبه','ممسحه','جردل','فوطه','منظف'] },
    { test: /(اضاءه|نور|لمبه|كهربا|مشترك|سلك)/, label: 'الكهربا والإضاءة', keys: ['لمبه','مشترك','سلك','فيشه','دوايه','كشاف'] }
  ];
  function descriptiveSearchAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    const need = DESCRIPTIVE_NEEDS.find(x => x.test.test(n));
    if (!need) return null;
    /* لا نسرق سؤال منتج محدد بسعر/توفر إلا لو الوصف هو قصد العميل فعلًا */
    const budgetM = n.match(/(?:ميزانيتي|ميزانيه|حدود|لحد|اقل من|تحت|في حدود)\s*(\d{2,6})/);
    if (budgetM) { state.budget = Number(budgetM[1]); saveMemory(); }
    const budget = budgetM ? Number(budgetM[1]) : null;
    let pool = catalog().filter(p => Number(p.price) > 0 && need.keys.some(k => {
      const hay = norm([p.name, p.category, p.badge, p.fabric, p.description].filter(Boolean).join(' '));
      return hay.includes(norm(k));
    }));
    if (budget) {
      const inBudget = pool.filter(p => Number(p.price) <= budget);
      if (inBudget.length) pool = inBudget;
    }
    pool.sort((a, b) => rankProduct(b, budget) - rankProduct(a, budget) || Number(a.price) - Number(b.price));
    const top = pool.slice(0, 4);
    if (!top.length)
      return 'مش لاقي حاجة معروضة دلوقتي تناسب ' + need.label + ' بالوصف ده. ابعت صورة اللي في بالك على واتساب ' + waNumber() + ' وهنقولك سعره ومتوفر ولا لأ.';
    state.options = top; state.stage = 'ask_product'; state.pendingQty = 1; state.lastProduct = top[0];
    top.forEach(trackSeen); saveMemory();
    return { text: 'على حسب وصفك، دي أنسب حاجة عندنا لـ' + need.label + (budget ? ' في حدود ' + budget + ' جنيه' : '') + ':\n'
        + top.map((p, i) => (i + 1) + ') ' + priceLine(p) + (Number(p.stock) <= 0 ? ' (خلصان حاليًا)' : '')).join('\n')
        + '\nاكتب الرقم أضيفهولك، أو قولي ميزانيتك وأضيّق الاختيارات.',
      products: cardsOf(top), chips: optionChips(top) };
  }
  function learnedRepliesList() {
    try {
      const fromSettings = deps && deps.storeSettings ? (deps.storeSettings() || {}).assistantLearnedReplies : null;
      const list = Array.isArray(fromSettings) && fromSettings.length ? fromSettings : (state.learnedReplies || []);
      return list.filter(x => x && x.q && x.a && x.active !== false).slice(-60);
    } catch (_) { return state.learnedReplies || []; }
  }
  function learnedReplyAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (!n || n.length < 3) return null;
    const qTokens = new Set(tokens(n).filter(x => x.length > 1 && !QUERY_STOP.has(x)));
    let best = null, bestScore = 0;
    learnedRepliesList().forEach(item => {
      const saved = fixTypos(norm(item.q));
      if (!saved) return;
      if (saved === n) { best = item; bestScore = 1; return; }
      const sTokens = tokens(saved).filter(x => x.length > 1 && !QUERY_STOP.has(x));
      if (!sTokens.length || !qTokens.size) return;
      const hit = sTokens.filter(x => qTokens.has(x)).length;
      const score = hit / Math.max(sTokens.length, qTokens.size);
      if (score > bestScore) { bestScore = score; best = item; }
    });
    if (best && bestScore >= 0.8) return String(best.a).slice(0, 900);
    return null;
  }

  /* ================= مرحلة 7: إجابات من الإنترنت عند التعثر + تطوير ذاتي =================
     عند سؤال عام لا يعرفه المساعد، يجرب ويكيبيديا (مجانًا، بلا مفاتيح، CORS)
     ويعرض ملخصًا قصيرًا مع المصدر ورابطه. حقائق المتجر والأسعار والتوفر
     لا تأتي من الإنترنت أبدًا، والأسئلة الحساسة بتنبيه صريح. */
  function isStoreQuestion(nRaw) {
    const n = fixTypos(nRaw);
    if (/(متجر النور|عندكم|عندكوا|عندك|لديكم|المتجر|المحل|عنوانكم|مكانكم|موقعكم|مواعيدكم|بتفتحوا|بتقفلوا|شغالين|فاتحين|التوصيل|الشحن|بتوصلوا|الدفع|ادفع|فودافون|انستاباي|فيزا|كاش عند|السله|اطلب|الطلب|طلبي|كوبون|نقاط|خصم|عروض|استبدال|استرجاع|ضمان|تقسيط|حجز|احجز|واتساب|رقمكم|تليفونكم|خدمه العملاء|شكوى|شكوي|موظف|منتجاتكم|اقسام|بتبيعوا|جمله|عرايس|تسعير|صوره منتج)/.test(n)) return true;
    if (/(بكام|سعر|ثمن|تمن|موجود|متوفر|خلصان|مقاس|الوان|خامه|ماركه)/.test(n)) {
      /* سعر/توفر شيء عندنا سؤال متجر؛ سعر عام عالمي (دهب/دولار) ليس عندنا */
      if (/(دهب|ذهب|دولار|يورو|عمله|عملات|بورصه|اسهم)/.test(n)) return false;
      return true;
    }
    return false;
  }
  function sensitiveTopic(nRaw) {
    const n = fixTypos(nRaw);
    if (/(دواء|دوا|جرعه|علاج|تشخيص|اعراض|مرض|سكري|ضغط الدم|حمل|حامل|عمليه جراحيه|مضاد حيوي|مسكن|وصفه طبيه|تحليل طبي|اشعه|سرطان|قلب|كبد|كلي)/.test(n)) return 'medical';
    if (/(قانون|محكمه|قضيه|عقد|طلاق|خلع|ميراث|حضانه|محامي|نيابه|جنحه|جنايه|غرامه قانونيه)/.test(n)) return 'legal';
    if (/(استثمار|اسهم|بورصه|قرض|فوائد بنكيه|فايده البنك|تداول|عملات رقميه|بيتكوين|ربح مضمون)/.test(n)) return 'financial';
    return null;
  }
  function looksGeneralQuestion(nRaw, t) {
    const n = fixTypos(nRaw);
    if (!n || n.length < 6) return false;
    if (/(ابحث|دور|شوف|هاتلي معلومه|معلومات عن|حدثني عن|كلمني عن|تعرف ايه عن|ويكيبيديا|من النت|من الانترنت|على النت)/.test(n)) return true;
    if (/^(ما|ماذا|من|متى|اين|كيف|لماذا|هل|كم|ايه|مين|امتى|فين|ازاي|ليه|what|who|when|where|why|how|which)\b/.test(n)) return true;
    if (/(عاصمه|عاصمة|تاريخ|اخترع|اكتشف|مؤلف|كاتب|شاعر|رئيس|ملك|دوله|مدينه|نهر|جبل|كوكب|حيوان|نبات|لغه|عمله رسميه)/.test(n) && /\?|؟|ايه|ما|من|مين|امتى|فين/.test(String(t) + ' ' + n)) return true;
    return false;
  }
  function wikiQuery(nRaw, t) {
    let q = String(t || '').trim()
      .replace(/^(ابحث|دور|شوف)(لي| ليا)?\s+(في|على|عن)?\s*(النت|الانترنت|ويكيبيديا)?\s*/i, '')
      .replace(/^(معلومات عن|حدثني عن|كلمني عن|تعرف ايه عن)\s+/i, '')
      .replace(/^(ما هي|ما هو|ما|ماذا|من هو|من هي|من|متى|أين|اين|كيف|لماذا|هل|كم|ايه هي|ايه هو|ايه|مين هو|مين هي|مين|امتى|فين|ازاي|ليه)\s+/i, '')
      .replace(/[؟?!.،,]+$/g, '').trim();
    if (q.length < 3) q = String(t || '').replace(/[؟?]+$/g, '').trim();
    return q.slice(0, 120);
  }
  /* كاش نتائج النت: ذاكرة + جهاز العميل 7 أيام، واللغتين بالتوازي وأسرع نتيجة تكسب */
  const wikiCache = new Map();
  function wikiCacheKey(query) { return 'noor_wiki_' + norm(query).slice(0, 120); }
  function wikiCacheRead(query) {
    const key = wikiCacheKey(query);
    if (wikiCache.has(key)) return wikiCache.get(key);
    try {
      const raw = JSON.parse(localStorage.getItem(key) || 'null');
      if (raw && raw.at && Date.now() - raw.at < 7 * 24 * 3600 * 1000 && raw.value) { wikiCache.set(key, raw.value); return raw.value; }
    } catch (_) {}
    return null;
  }
  function wikiCacheWrite(query, value) {
    const key = wikiCacheKey(query);
    wikiCache.set(key, value);
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), value })); } catch (_) {}
  }
  async function fetchWikiLang(lang, query, doFetch) {
    const url = 'https://' + lang + '.wikipedia.org/w/api.php?action=query&generator=search'
      + '&gsrsearch=' + encodeURIComponent(query) + '&gsrlimit=1&gsrnamespace=0'
      + '&prop=extracts|info&exintro=1&explaintext=1&exsentences=3&inprop=url'
      + '&format=json&formatversion=2&origin=*';
    let res;
    if (typeof AbortController === 'function') {
      const ctrl = new AbortController();
      const timer = setTimeout(() => { try { ctrl.abort(); } catch (_) {} }, 3500);
      try { res = await doFetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } }); }
      finally { clearTimeout(timer); }
    } else {
      res = await doFetch(url, { headers: { Accept: 'application/json' } });
    }
    if (!res || !res.ok) throw new Error('wiki-http');
    const data = await res.json();
    const pages = data && data.query && Array.isArray(data.query.pages) ? data.query.pages : [];
    const page = pages.find(x => x && x.extract && String(x.extract).trim().length >= 40);
    if (!page) throw new Error('wiki-empty');
    let extract = String(page.extract).replace(/\s+/g, ' ').trim();
    if (extract.length > 420) {
      const cut = extract.slice(0, 420);
      const lastDot = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('۔'));
      extract = (lastDot > 180 ? cut.slice(0, lastDot + 1) : cut.trim() + '…');
    }
    return { title: String(page.title || query), extract,
      url: String(page.fullurl || ('https://' + lang + '.wikipedia.org/wiki/' + encodeURIComponent(String(page.title || query).replace(/ /g, '_')))),
      source: lang === 'ar' ? 'ويكيبيديا العربية' : 'Wikipedia' };
  }
  async function fetchWikiSummary(query, fetchImpl) {
    if (!query) return null;
    const cached = wikiCacheRead(query);
    if (cached) return cached;
    const doFetch = fetchImpl || (deps && typeof deps.fetchImpl === 'function' ? deps.fetchImpl : null)
      || (typeof fetch === 'function' ? fetch : null);
    if (!doFetch) return null;
    const langs = /[\u0600-\u06FF]/.test(query) ? ['ar', 'en'] : ['en', 'ar'];
    try {
      const found = typeof Promise.any === 'function'
        ? await Promise.any(langs.map(lang => fetchWikiLang(lang, query, doFetch)))
        : await fetchWikiLang(langs[0], query, doFetch).catch(() => fetchWikiLang(langs[1], query, doFetch));
      if (found) wikiCacheWrite(query, found);
      return found || null;
    } catch (_) { return null; }
  }
  async function internetAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (isStoreQuestion(n)) return null;
    const sensitive = sensitiveTopic(n);
    if (!sensitive && !looksGeneralQuestion(n, t)) return null;
    const personalAdvice = /(اخد|آخد|استخدم|اشرب|اعمل ايه|تنصحني|رايك|حل|علاجي|حالتي|عندي|انا حامل|جرعتي)/.test(n);
    if (sensitive && personalAdvice) {
      trainingLog('sensitive', t, { reason: sensitive });
      const who = sensitive === 'medical' ? 'دكتور أو صيدلي' : sensitive === 'legal' ? 'محامي' : 'مستشار مالي موثوق';
      return 'دي حاجة حساسة ومقدرش أديك نصيحة شخصية فيها، لأني مساعد متجر مش مختص. الأأمن تكلم ' + who + ' يراجع حالتك بنفسه. لو عايز معلومة عامة تعريفية بس، اكتبها بصيغة «ما هو…؟» وأجيبلك ملخص من مصدر مع رابط المصدر.';
    }
    if (!looksGeneralQuestion(n, t)) return null;
    const found = await fetchWikiSummary(wikiQuery(n, t));
    if (!found) return null; /* فشل المصدر/النت: نرجع للرد الحالي دون كسر */
    state.unknownCount = 0;
    trainingLog('internet_answer', t, { answer: found.extract.slice(0, 420), source: found.url });
    const warn = sensitive
      ? '\nتنبيه: دي معلومة عامة من مصدر موسوعي، مش نصيحة طبية/قانونية/مالية لحالتك.'
      : '';
    return { text: 'دورت لك على النت 🔎 ' + found.title + ': ' + found.extract + warn
        + '\nالمصدر: ' + found.source + ' — ولو عايز تفاصيل أكتر افتح الرابط. تحب أساعدك في حاجة من المتجر كمان؟',
      link: { href: found.url, label: 'المصدر: ' + found.source } };
  }
  /* ================= مرحلة 9: مساعد اختيار + حزم مناسبات + تنبيه سعر/توفر + تتبع أذكى ================= */
  const PICKER_USES = [
    { id: 'kitchen', label: 'المطبخ والطبخ', keys: ['حله','طاسه','كنكه','سكينه','معلقه','مصفاه','مبشره','صينيه','براد','غلايه','خلاط'] },
    { id: 'home', label: 'البيت والتنظيم', keys: ['علبه','سجاده','ستاره','مرايه','بطانيه','مخده','كرسي','ترابيزه','منشر'] },
    { id: 'gift', label: 'هدية', keys: ['مج','طقم','صينيه','فوطه','مرايه','علبه','ترمس','كوب'] },
    { id: 'clean', label: 'التنضيف', keys: ['مقشه','مكنسه','شرشوبه','ممسحه','جردل','فوطه','منظف','فرشه'] },
    { id: 'electric', label: 'الكهربا والإضاءة', keys: ['لمبه','مشترك','سلك','فيشه','دوايه','كشاف','مروحه','دفايه'] },
    { id: 'bath', label: 'الحمام والعناية', keys: ['فوطه','صابون','فرشه','مرايه','سجاده','علبه','مشط'] }
  ];
  function pickerUseFromText(n) {
    if (/(مطبخ|طبخ|قهوه|اكل)/.test(n)) return PICKER_USES[0];
    if (/(هديه|هدية|ماما|امي|مراتي|اختي|صاحبي)/.test(n)) return PICKER_USES[2];
    if (/(تنضيف|تنظيف|نظافه)/.test(n)) return PICKER_USES[3];
    if (/(كهربا|اضاءه|نور|لمبه)/.test(n)) return PICKER_USES[4];
    if (/(حمام|عنايه|شعر)/.test(n)) return PICKER_USES[5];
    if (/(بيت|تنظيم|اوضه|غرفه|نوم)/.test(n)) return PICKER_USES[1];
    return null;
  }
  function pickerResults() {
    const picker = state.picker || {};
    const use = PICKER_USES.find(x => x.id === picker.use) || PICKER_USES[0];
    const budget = Number(picker.budget) || null;
    let pool = catalog().filter(p => Number(p.price) > 0 && use.keys.some(k => {
      const hay = norm([p.name, p.category, p.badge, p.fabric, p.description].filter(Boolean).join(' '));
      return hay.includes(norm(k));
    }));
    if (picker.size && picker.size !== 'any') {
      const sized = pool.filter(p => {
        const hay = norm([p.name, (p.sizes || []).join(' '), p.description].join(' '));
        return picker.size === 'small' ? /(صغير|صغيره|ميني|mini|١|1)/.test(hay)
          : picker.size === 'large' ? /(كبير|كبيره|جامبو|عائلي|xl)/.test(hay)
          : /(متوسط|متوسطه|وسط)/.test(hay);
      });
      if (sized.length) pool = sized;
    }
    if (budget) {
      const inBudget = pool.filter(p => Number(p.price) <= budget);
      if (inBudget.length) pool = inBudget;
    }
    pool.sort((a, b) => rankProduct(b, budget) - rankProduct(a, budget) || Number(a.price) - Number(b.price));
    const top = pool.slice(0, 4);
    state.picker = null; state.stage = 'idle';
    if (!top.length) return 'مش لاقي اختيار معروض دلوقتي يناسب ' + use.label + (budget ? ' في حدود ' + budget + ' جنيه' : '')
      + '. جرّب ميزانية أوسع، أو ابعت صورة اللي في بالك على واتساب ' + waNumber() + ' وهنسعّرهولك.';
    state.options = top; state.stage = 'ask_product'; state.pendingQty = 1; state.lastProduct = top[0];
    top.forEach(trackSeen); saveMemory();
    return { text: 'تمام، على حسب استخدامك (' + use.label + ')'
        + (budget ? ' وميزانيتك لحد ' + budget + ' جنيه' : '')
        + (picker.size && picker.size !== 'any' ? ' ومقاس ' + ({ small: 'صغير', medium: 'متوسط', large: 'كبير' }[picker.size] || picker.size) : '')
        + '، دي أنسب اختيارات حقيقية من المتجر:\n'
        + top.map((p, i) => compareDetailLine(p, i)).join('\n')
        + '\nاكتب الرقم أضيفهولك، أو «قارن بين 1 و2» بعد ما تقولي أسماءهم، أو «نبهني لو سعره نزل».',
      products: cardsOf(top), chips: optionChips(top) };
  }
  function pickerAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (!/(ساعدني اختار|مش عارف اختار|اختارلي منتج|اختار لي منتج|مساعد اختيار|رشحلي حاجه|عايز حاجه ومش عارف|محتار اشتري)/.test(n)) return null;
    const use = pickerUseFromText(n);
    const budgetM = n.match(/(?:ميزانيتي|ميزانيه|لحد|اقل من|تحت|في حدود|معايا)\s*(\d{2,6})/);
    state.picker = { use: use ? use.id : null, budget: budgetM ? Number(budgetM[1]) : (state.budget || null), size: null };
    if (budgetM) { state.budget = Number(budgetM[1]); saveMemory(); }
    if (!state.picker.use) {
      state.stage = 'picker_use';
      return { text: 'تمام، هساعدك تختار خطوة خطوة 🎯 أول سؤال: هتستخدمه في إيه؟',
        chips: PICKER_USES.map(u => ({ label: u.label, send: u.label })) };
    }
    if (!state.picker.budget) {
      state.stage = 'picker_budget';
      return { text: 'حلو، ' + use.label + '. ميزانيتك لحد كام جنيه تقريبًا؟ اكتب الرقم، أو «مش مهم» وأرشحلك الأنسب عمومًا.',
        chips: [{ label: 'لحد 100', send: '100' }, { label: 'لحد 250', send: '250' }, { label: 'لحد 500', send: '500' }, { label: 'مش مهم', send: 'مش مهم' }] };
    }
    state.stage = 'picker_size';
    return { text: 'آخر سؤال: تحب المقاس صغير ولا متوسط ولا كبير؟ ولو المقاس مش فارق اكتب «مش مهم».',
      chips: [{ label: 'صغير', send: 'صغير' }, { label: 'متوسط', send: 'متوسط' }, { label: 'كبير', send: 'كبير' }, { label: 'مش مهم', send: 'مش مهم' }] };
  }
  const OCCASION_BUNDLES = [
    { id: 'bride', test: /(حزمه عروسه|حزمة عروسة|حزمه عرايس|باقه عروسه|باقه عرايس|جهاز عروسه|جهاز عرايس|تجهيز عروسه|تجهيز عرايس|حزمه للعروسه|حزمه للعرايس)/, label: 'حزمة عروسة',
      groups: [['حله','طقم حلل'], ['طاسه'], ['صينيه','صواني'], ['كوب','مج','طقم كوب'], ['فوطه','بطانيه']] },
    { id: 'newhome', test: /(حزمه بيت جديد|حزمة بيت جديد|باقه بيت جديد|تجهيز بيت|حزمه للبيت الجديد|اساسيات بيت)/, label: 'حزمة بيت جديد',
      groups: [['حله'], ['طاسه'], ['كنكه','غلايه','براد'], ['طبق','طقم'], ['مقشه','مكنسه','جردل']] },
    { id: 'ramadan', test: /(حزمه رمضان|حزمة رمضان|باقه رمضان|تجهيز رمضان|حزمه لرمضان)/, label: 'حزمة رمضان',
      groups: [['فانوس'], ['صينيه'], ['كوب','مج'], ['حله'], ['تمر','علبه']] }
  ];
  function occasionBundleAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    const def = OCCASION_BUNDLES.find(x => x.test.test(n));
    if (!def) return null;
    const budgetM = n.match(/(?:ميزانيتي|ميزانيه|لحد|اقل من|تحت|في حدود)\s*(\d{2,6})/);
    const budget = budgetM ? Number(budgetM[1]) : null;
    if (budget) { state.budget = budget; saveMemory(); }
    const picks = [];
    def.groups.forEach(keys => {
      let pool = catalog().filter(p => Number(p.price) > 0 && Number(p.stock) > 0
        && !picks.some(x => String(x.id) === String(p.id))
        && keys.some(k => norm([p.name, p.category, p.badge].filter(Boolean).join(' ')).includes(norm(k))));
      pool.sort((a, b) => rankProduct(b, budget) - rankProduct(a, budget) || Number(a.price) - Number(b.price));
      if (pool.length) picks.push(pool[0]);
    });
    if (!picks.length) return 'مش لاقي منتجات متوفرة دلوقتي أعمل منها ' + def.label + ' بصدق. اسألنا على واتساب ' + waNumber() + ' وهنجهزلك قائمة حسب المتوفر.';
    let total = round2(picks.reduce((sum, p) => sum + Number(p.price), 0));
    if (budget && total > budget) {
      const trimmed = [];
      let running = 0;
      picks.slice().sort((a, b) => Number(a.price) - Number(b.price)).forEach(p => {
        if (running + Number(p.price) <= budget) { trimmed.push(p); running += Number(p.price); }
      });
      if (trimmed.length) { picks.length = 0; picks.push.apply(picks, trimmed); total = round2(running); }
    }
    state.options = picks.slice(0, 4); state.stage = 'ask_product'; state.pendingQty = 1; state.lastProduct = picks[0];
    picks.forEach(trackSeen); saveMemory();
    return { text: 'دي ' + def.label + ' من منتجات حقيقية متوفرة، بمجموع صادق من غير خصم مخترع 🎁\n'
        + picks.map((p, i) => compareDetailLine(p, i)).join('\n')
        + '\nمجموع الحزمة: ' + deps.money(total) + ' قبل التوصيل'
        + (budget ? (total <= budget ? ' وداخل ميزانيتك.' : '، وده أعلى من ميزانيتك فممكن نشيل منها حاجة.') : '.')
        + '\nاكتب رقم أي منتج أضيفهولك، أو قولي ميزانيتك وأظبط الحزمة عليها.',
      products: cardsOf(picks.slice(0, 4)), chips: optionChips(picks.slice(0, 4)) };
  }
  function priceAlertAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (/^(تنبيهاتي|تنبيهات السعر|متابعاتي|التنبيهات بتاعتي)$/.test(n)) {
      const list = state.priceAlerts || [];
      if (!list.length) return 'لسه مفيش تنبيهات سعر أو توفر مفعلة هنا. قولي «نبهني لو سعر الكنكة نزل» وأفعّلهولك بموافقتك.';
      return 'تنبيهاتك المفعلة هنا 🔔\n' + list.map((a, i) => (i + 1) + ') ' + a.name + ' — كان ' + deps.money(a.price)
        + (Number(a.stock) <= 0 ? ' وخلصان' : ' ومتوفر') + ' وقت التفعيل').join('\n')
        + '\nهفحصها لما تفتح الدردشة، واكتب «افحص تنبيهاتي» في أي وقت. لإلغاء الكل اكتب «الغي التنبيهات».';
    }
    if (/^(الغي التنبيهات|الغاء التنبيهات|وقف التنبيهات)$/.test(n)) {
      state.priceAlerts = []; saveMemory();
      return 'تمام، وقفت تنبيهات السعر والتوفر هنا.';
    }
    if (/^(افحص تنبيهاتي|شيك علي تنبيهاتي|في جديد في التنبيهات)$/.test(n)) {
      const hit = checkPriceAlerts();
      return hit || 'فحصت تنبيهاتك، لسه مفيش سعر نزل ولا منتج خلصان رجع متوفر من اللي متابعهم.';
    }
    if (!/(نبهني|فكرني|عرفني|بلغني).*(سعر|سعره|نزل|رخص|توفر|متوفر|رجع|خلصان)/.test(n)
        && !/(تنبيه سعر|تنبيه توفر|متابعه سعر)/.test(n)) return null;
    const cleaned = String(t).replace(/(نبهني|فكرني|عرفني|بلغني|لو|سعر|سعره|نزل|رخص|رجع|متوفر|توفر|تنبيه|متابعه)/g, ' ');
    const m = matchProduct(cleaned, catalog());
    const prod = m.action === 'add' ? m.product : state.lastProduct;
    if (!prod) return 'أنبهك على أنهي منتج؟ اكتب اسمه، زي: «نبهني لو سعر الكنكة نزل».';
    const alert = { id: String(prod.id), name: prod.name, price: Number(prod.price) || 0, stock: Number(prod.stock), at: Date.now() };
    state.priceAlerts = (state.priceAlerts || []).filter(a => String(a.id) !== alert.id).concat(alert).slice(-10);
    state.lastProduct = prod; saveMemory();
    return 'تمام، فعّلت تنبيهك هنا 🔔 هتابع «' + prod.name + '» وهو دلوقتي ' + deps.money(prod.price)
      + (Number(prod.stock) <= 0 ? ' وخلصان، فهنبهك هنا أول ما يرجع متوفر أو سعره ينزل لما تفتح الدردشة.'
        : ' ومتوفر، فهنبهك هنا لو سعره نزل لما تفتح الدردشة.')
      + ' ده تنبيه داخل المتجر بس، مش رسالة واتساب.';
  }
  function checkPriceAlerts() {
    const list = state.priceAlerts || [];
    if (!list.length) return null;
    const hits = [];
    let changed = false;
    state.priceAlerts = list.map(a => {
      const prod = catalog().find(p => String(p.id) === String(a.id));
      if (!prod) return a;
      const price = Number(prod.price) || 0, stock = Number(prod.stock);
      if (price > 0 && a.price > 0 && price < a.price) {
        hits.push('💰 سعر «' + prod.name + '» نزل من ' + deps.money(a.price) + ' لـ ' + deps.money(price) + '.');
        changed = true;
        return Object.assign({}, a, { price, stock, name: prod.name });
      }
      if (Number(a.stock) <= 0 && stock > 0) {
        hits.push('✅ «' + prod.name + '» رجع متوفر بسعر ' + deps.money(price) + '.');
        changed = true;
        return Object.assign({}, a, { price, stock, name: prod.name });
      }
      if (price !== a.price || stock !== a.stock) changed = true;
      return Object.assign({}, a, { stock, name: prod.name });
    });
    if (changed) saveMemory();
    return hits.length ? hits.join('\n') + '\nتحب أضيفهولك للسلة؟ اكتب اسم المنتج أو «ضيفه».' : null;
  }
  function orderStatusText(found, key) {
    if (!found || !found.exists)
      return 'مش لاقي طلب بالرقم ' + key + '. اتأكد من رقم الطلب وابعتهولي تاني وأنا أقولك حالته ورقم التتبع.';
    const status = String(found.status || 'new');
    const labels = { new: 'تم استلام الطلب', processing: 'قيد التجهيز', ready: 'جاهز', shipping: 'تم الشحن وفي الطريق', out_for_delivery: 'في الطريق إليك', completed: 'تم التسليم', delivered: 'تم التسليم', cancelled: 'تم إلغاء الطلب', canceled: 'تم إلغاء الطلب', rejected: 'مرفوض', returned: 'مرتجع', refunded: 'مسترجع' };
    const stages = [['new', 'استلام الطلب'], ['processing', 'التجهيز'], ['shipping', 'الشحن'], ['completed', 'التسليم']];
    let timeline = '';
    if (['cancelled', 'canceled', 'rejected', 'returned', 'refunded'].includes(status)) {
      timeline = 'لو الإلغاء مش منك، اكتبلي هنا وأنا أسجل طلبك للمراجعة.';
    } else {
      const current = (status === 'completed' || status === 'delivered') ? 3
        : (status === 'shipping' || status === 'out_for_delivery') ? 2
        : (status === 'processing' || status === 'ready') ? 1 : 0;
      timeline = stages.map((st, i) => (i <= current ? '✅ ' : '⏳ ') + st[1]).join(' ← ')
        + (current < 3 ? '\nالخطوة الجاية: ' + stages[current + 1][1] + '.' : '\nطلبك وصل، بالهنا والشفا 🎉');
    }
    const bits = [];
    if (Number(found.total) > 0) bits.push('الإجمالي ' + deps.money(found.total));
    if (Number(found.itemsCount) > 0) bits.push(found.itemsCount + ' قطعة');
    const updated = Number(found.updatedAtMs) || 0;
    if (updated) bits.push('آخر تحديث ' + new Date(updated).toLocaleString('ar-EG'));
    return 'طلبك رقم ' + key + ' حالته: ' + (labels[status] || 'تم تحديث الحالة') + ' 📦\n' + timeline
      + (bits.length ? '\n' + bits.join(' · ') + '.' : '')
      + (String(found.trackingNumber||'').trim() ? '\nرقم التتبع: ' + String(found.trackingNumber).trim() : '\nلسه مفيش رقم تتبع للطلب، أول ما يتشحن هيظهر هنا.');
  }

  /* ================= مرحلة 11: محادثة عامة أعمق ================= */
  const WORD_GAMES = [
    { answer: 'كنكة', clues: ['حاجة في المطبخ بنعمل فيها القهوة', 'ليها يد وبزبوز صغير', 'بتتحط على النار الهادية'] },
    { answer: 'مراية', clues: ['بتشوف نفسك فيها كل يوم', 'غالبًا في الحمام أو أوضة النوم', 'لو وقعت بتتكسر'] },
    { answer: 'بطانية', clues: ['بتدفيك في الشتا', 'بتتغطى بيها وانت نايم', 'ممكن تكون صوف أو قطن'] },
    { answer: 'مروحة', clues: ['بتهوي الأوضة في الصيف', 'ليها ريش بتلف', 'ممكن تكون سقف أو مكتب'] },
    { answer: 'صينية', clues: ['بنقدم عليها الشاي والقهوة', 'مسطحة وليها حرف صغير', 'غالبًا معدن أو بلاستيك'] }
  ];
  const PROVERBS = [
    { start: 'اللي يزرع', answer: 'يحصد', full: 'اللي يزرع يحصد' },
    { start: 'العلم في الصغر كالنقش', answer: 'على الحجر', full: 'العلم في الصغر كالنقش على الحجر' },
    { start: 'من حفر حفرة لأخيه', answer: 'وقع فيها', full: 'من حفر حفرة لأخيه وقع فيها' },
    { start: 'الوقت', answer: 'كالذهب', full: 'الوقت كالذهب' }
  ];
  const SHORT_STORIES = [
    'كان يا ما كان، في حارة صغيرة في المحلة، ولد اسمه يوسف بيحب يصلّح أي حاجة بايظة. في يوم جارته العجوزة جابتله لمبة قديمة وقالت: دي ذكرى من جوزي. يوسف فكها على مهله، نضفها، وركبها من جديد، ولما نورت الست عيطت من الفرحة. من يومها بقى يوسف يقول: الحاجة القديمة مش دايمًا تترمي، ساعات محتاجة بس حد يهتم بيها. 🌙',
    'في مرة، قطة صغيرة دخلت محل أدوات منزلية واختفت بين الكراتين. صاحب المحل دوّر عليها طول اليوم، وفي الآخر لقاها نايمة جوه حلة كبيرة على رف واطي. ضحك وقال: اخترتي أأمن مكان في المحل. ومن يومها بقى يحطلها طبق مية عند الباب، وبقت القطة أول زبونة تيجي كل صبح. 🐱',
    'كان في صانع فخار عجوز بيعمل كل يوم كنكة واحدة بس، ويقول: السر مش في السرعة، السر في الإيد اللي تحس بالطينة. شاب صغير سأله: ليه واحدة بس؟ قال: عشان كل كنكة تطلع شبه صاحبها. الشاب فضل يتعلم عنده سنة، وأول كنكة عملها لوحده حطها في بيته، وكل ما يعمل قهوة يفتكر إن الحاجة الحلوة بتاخد وقتها. ☕',
    'في ليلة مطر، انقطع النور عن شارع كامل، فخرجت ست كبيرة بشمعة وحطتها في شباكها. بعد دقيقة، كل شباك في الشارع نور شمعة. ولما النور رجع، الناس ضحكت وقالت: إحنا كنا منورين من قبل ما الكهربا ترجع. ساعات نور صغير واحد يكفي يفكر الكل إنهم مش لوحدهم. 🕯️'
  ];
  const DAILY_IDEAS = [
    'فكرة النهارده: رتّب درج واحد بس في المطبخ، وطلع اللي مش بتستخدمه. هتتفاجئ بالمساحة اللي هتفضى. 🧺',
    'فكرة النهارده: اعمل مشروبك المفضل على مهلك واقعد خمس دقايق من غير موبايل. دماغك هتشكرك. ☕',
    'فكرة النهارده: كلّم حد بتحبه مكالمة قصيرة من غير سبب. الحاجات الصغيرة دي بتفرق. 📞',
    'فكرة النهارده: امشِ عشر دقايق حوالين البيت بعد الأكل. جسمك ومزاجك هيتحسنوا. 🚶',
    'فكرة النهارده: اكتب تلات حاجات حلوة حصلت الأسبوع ده، حتى لو صغيرة. هتلاقي يومك أخف. 📝',
    'فكرة النهارده: جرّب وصفة جديدة بمكونات موجودة عندك أصلًا، ولو عايز أفكار قولي عندك إيه في التلاجة. 🍳'
  ];
  const RECIPES = [
    { test: /(مكرونه|مكرونة|باستا)/, title: 'مكرونة بالصلصة', body: 'المكونات: مكرونة، طماطم أو صلصة، توم، ملح، فلفل، شوية زيت، وجبنة مبشورة لو تحب.\nالطريقة: اسلق المكرونة في مية بملح وسيب كوباية من مية السلق. شوّح التوم في الزيت، ضيف الصلصة وسيبها تتسبك، وبعدين المكرونة مع شوية من مية السلق وقلّب دقيقتين. قدّمها سخنة.' },
    { test: /(شوربه عدس|عدس)/, title: 'شوربة عدس', body: 'المكونات: عدس أصفر، بصلة، جزرة، طماطماية، كمون، ملح، وليمون للتقديم.\nالطريقة: اغسل العدس واسلقه مع الخضار لحد ما يستوي، اضربه بالخلاط أو اهرسه، ورجعه على النار مع الكمون والملح. قدّمه مع ليمون وعيش محمص.' },
    { test: /(بطاطس محمره|بطاطس مقليه|بطاطس)/, title: 'بطاطس محمرة مقرمشة', body: 'المكونات: بطاطس، ملح، وزيت للقلي.\nالطريقة: قطّع البطاطس صوابع متساوية، انقعها في مية باردة نص ساعة، نشفها كويس جدًا، واقليها على مرتين: مرة على نار هادية ومرة على نار عالية للقرشة. ملّحها وهي سخنة.' },
    { test: /(فراخ|دجاج)/, title: 'فراخ مشوية في الفرن', body: 'المكونات: فراخ، زبادي، ليمون، توم، بابريكا، ملح وفلفل، وشوية زيت.\nالطريقة: تبّل الفراخ ساعتين على الأقل، دخّلها فرن سخن لحد ما تستوي تمامًا وتاخد لون، وسيبها ترتاح عشر دقايق قبل التقطيع. اتأكد إنها مستوية من جوه قبل التقديم.' },
    { test: /(رز|أرز|ارز)/, title: 'رز أبيض مفلفل', body: 'المكونات: رز، مية أو شوربة، سمنة أو زيت، وملح.\nالطريقة: اغسل الرز وانقعه ربع ساعة وصفّيه. شوّحه في السمنة دقيقة، ضيف المية السخنة والملح، وسيبه على نار هادية متغطي لحد ما يتشرب. قلّبه بالشوكة قبل التقديم.' },
    { test: /(كشري)/, title: 'كشري بيتي مبسط', body: 'المكونات: رز، عدس بجبة، مكرونة صغيرة، حمص مسلوق، بصل محمر، وصلصة طماطم بالتوم والخل.\nالطريقة: اسلق كل مكوّن لوحده، حضّر الصلصة، وبعدين رتّب الطبق: رز وعدس، مكرونة، حمص، صلصة، وبصل محمر على الوش.' }
  ];
  async function generalDeeperAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (/(لعبه كلمات|لعبة كلمات|العب معايا|نلعب|خمن الكلمه|خمّن الكلمة)/.test(n)) {
      const game = WORD_GAMES[Math.floor(Math.random() * WORD_GAMES.length)];
      state.game = { type: 'word', answer: game.answer, clues: game.clues, clueIdx: 0, tries: 0 };
      state.stage = 'game_guess';
      return { text: 'يلا بينا 🎲 خمّن الكلمة دي:\nتلميح 1: ' + game.clues[0] + '\nاكتب تخمينك، أو «تلميح» لو عايز مساعدة، أو «استسلم» أقولك الإجابة.',
        chips: [{ label: 'تلميح', send: 'تلميح' }, { label: 'استسلم', send: 'استسلم' }] };
    }
    if (/(اكمل المثل|أكمل المثل|لعبه امثال|أمثال)/.test(n)) {
      const proverb = PROVERBS[Math.floor(Math.random() * PROVERBS.length)];
      state.game = { type: 'proverb', answer: proverb.answer, full: proverb.full, clues: ['ركّز في معنى المثل المشهور'], clueIdx: 0, tries: 0 };
      state.stage = 'game_guess';
      return { text: 'أكمل المثل ده 📜\n«' + proverb.start + ' …»\nاكتب التكملة، أو «استسلم» أقولك المثل كامل.',
        chips: [{ label: 'استسلم', send: 'استسلم' }] };
    }
    if (/(سوال ثقافي|سؤال ثقافي|معلومه ثقافيه|معلومة ثقافية|ثقفني|معلومه جديده|معلومة جديدة)/.test(n)) {
      const topics = ['النيل', 'الأهرامات المصرية', 'مكتبة الإسكندرية', 'القهوة', 'القمر', 'البحر الأحمر', 'اللغة العربية', 'الفراعنة'];
      const topic = topics[(state.cultureIdx || 0) % topics.length];
      state.cultureIdx = (state.cultureIdx || 0) + 1; saveMemory();
      const found = await fetchWikiSummary(topic);
      if (found) {
        trainingLog('internet_answer', 'معلومة ثقافية: ' + topic, { answer: found.extract.slice(0, 420), source: found.url });
        return { text: 'معلومة ثقافية عن ' + found.title + ' 📚\n' + found.extract
            + '\nالمصدر: ' + found.source + '. عايز معلومة تانية؟ اكتب «سوال ثقافي».',
          link: { href: found.url, label: 'المصدر: ' + found.source },
          chips: [{ label: 'معلومة تانية', send: 'سوال ثقافي' }, { label: 'لعبة كلمات', send: 'لعبة كلمات' }] };
      }
      return 'مقدرتش أوصل لمصدر المعلومة دلوقتي. جرّب «سوال ثقافي» تاني بعد شوية، أو نلعب لعبة كلمات؟';
    }
    if (/(قصه قصيره|قصة قصيرة|احكيلي قصه|احكي لي قصة|حدوته|حكايه)/.test(n)) {
      const story = SHORT_STORIES[(state.storyIdx || 0) % SHORT_STORIES.length];
      state.storyIdx = (state.storyIdx || 0) + 1; saveMemory();
      return { text: story, chips: [{ label: 'قصة تانية', send: 'قصة قصيرة' }, { label: 'لعبة كلمات', send: 'لعبة كلمات' }] };
    }
    if (/(فكره لليوم|فكرة لليوم|افكار يوميه|أفكار يومية|زهقان|ملل|اعمل ايه النهارده|أعمل إيه النهاردة)/.test(n)) {
      const idea = DAILY_IDEAS[(state.dailyIdx || 0) % DAILY_IDEAS.length];
      state.dailyIdx = (state.dailyIdx || 0) + 1; saveMemory();
      return { text: idea, chips: [{ label: 'فكرة تانية', send: 'فكرة لليوم' }, { label: 'قصة قصيرة', send: 'قصة قصيرة' }] };
    }
    if (/(وصفه|وصفة|طريقه عمل|طريقة عمل|اطبخ ايه|أطبخ إيه|اكل ايه|أكل إيه|مساعده طبخ|مساعدة طبخ)/.test(n)) {
      const recipe = RECIPES.find(r => r.test.test(n));
      if (recipe) return recipe.title + ' 🍳\n' + recipe.body
        + '\nملحوظة: دي وصفة عامة، عدّل المقادير حسب ذوقك، ولو عندك حساسية من مكوّن بدّله أو اسأل مختص.';
      return 'أقدر أساعدك بوصفات عامة بسيطة 🍳 قولي عايز تعمل إيه بالظبط (مكرونة، عدس، بطاطس، فراخ، رز، كشري) أو قولي المكونات اللي عندك وأقترحلك أكلة.';
    }
    return null;
  }
  function gameGuessAnswer(nRaw, t) {
    const game = state.game;
    if (!game) { state.stage = 'idle'; return null; }
    const n = fixTypos(nRaw);
    if (/^(استسلم|مش عارف|قولي الاجابه|الإجابة|الاجابه)$/.test(n)) {
      state.game = null; state.stage = 'idle';
      return { text: game.type === 'proverb'
          ? 'المثل كامل: «' + game.full + '» 📜 تحب نلعب تاني؟'
          : 'الكلمة كانت: «' + game.answer + '» 🎲 تحب نلعب تاني؟',
        chips: [{ label: 'لعبة كلمات', send: 'لعبة كلمات' }, { label: 'أكمل المثل', send: 'أكمل المثل' }] };
    }
    if (/^(تلميح|مساعده|ساعدني)$/.test(n)) {
      if (game.clueIdx < game.clues.length - 1) {
        game.clueIdx++;
        return 'تلميح ' + (game.clueIdx + 1) + ': ' + game.clues[game.clueIdx] + '\nخمّن تاني، أو اكتب «استسلم».';
      }
      return 'ده آخر تلميح عندي 😅 ركّز وخمن، أو اكتب «استسلم» أقولك الإجابة.';
    }
    const guess = norm(t).replace(/^(الكلمه هي|الكلمة هي|هي|هو)\s+/, '');
    const answer = norm(game.answer);
    if (guess === answer || guess.includes(answer) || answer.includes(guess) && guess.length >= 3) {
      state.game = null; state.stage = 'idle';
      return { text: 'برافو عليك 🎉 إجابة صح: «' + (game.full || game.answer) + '». تحب جولة تانية؟',
        chips: [{ label: 'لعبة كلمات', send: 'لعبة كلمات' }, { label: 'أكمل المثل', send: 'أكمل المثل' }, { label: 'قصة قصيرة', send: 'قصة قصيرة' }] };
    }
    game.tries = (game.tries || 0) + 1;
    if (game.tries >= 3 && game.clueIdx < game.clues.length - 1) {
      game.clueIdx++; game.tries = 0;
      return 'قربت بس لسه مش هي 😊 خد تلميح إضافي: ' + game.clues[game.clueIdx] + '\nخمّن تاني.';
    }
    return 'لأ، مش دي 😅 حاول تاني، أو اكتب «تلميح» أو «استسلم».';
  }

  function bundleAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (!/(حزمه|باقه|عرض مخصص|عرض ليا|عرض خاص|كومبو|طقم كامل|جهزلي طقم|اعملي حزمه)/.test(n)) return null;
    const base = state.lastProduct || (cartLines().length ? catalog().find(p => String(p.id) === String(cartLines()[0].id)) : null)
      || (state.seenProducts && state.seenProducts.length ? catalog().find(p => String(p.id) === String(state.seenProducts[state.seenProducts.length - 1].id)) : null);
    if (!base) return 'قولي المنتج الأساسي أو اكتب اسمه، وأعملك حزمة مكملة بسعرها الحقيقي من غير أي خصم مخترع.';
    const comp = complementAnswer('اقترح حاجه مكمله', t);
    if (!comp || typeof comp !== 'object' || !comp.products || !comp.products.length) return comp;
    const picks = comp.products.slice(0, 2).map(c => catalog().find(p => String(p.id) === String(c.id))).filter(Boolean);
    const total = round2(Number(base.price) + picks.reduce((sum, p) => sum + Number(p.price), 0));
    const lines = [base].concat(picks);
    state.options = lines; state.stage = 'ask_product'; state.pendingQty = 1;
    return { text: 'دي حزمة مقترحة ليك بسعرها الحقيقي، من غير خصم مخترع 🎁\n'
        + lines.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n')
        + '\nمجموع الحزمة: ' + deps.money(total) + ' قبل التوصيل.'
        + '\nاكتب رقم أي منتج أضيفهولك، أو «ضيفه» لآخر منتج سألت عنه. ولو عندك كوبون أو نقاط، قولي وأراجعهم معاك قبل الطلب.',
      products: cardsOf(lines), chips: optionChips(lines) };
  }
  async function salesAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (/(فكرني بالسله|تذكير السله|نبهني لو نسيت السله|فكرني لو نسيت)/.test(n)) {
      state.cartReminderOptIn = true; saveMemory();
      return cartLines().length
        ? 'تمام، هفكرك بالسلة هنا لو رجعت بعد شوية ولسه ما كملتش الطلب. تحب نكمل دلوقتي؟ اكتب «اطلبلي».'
        : 'تمام، لو ضفت حاجة للسلة ونسيتها هفكرك بيها هنا لما ترجع.';
    }
    if (/(متفكرنيش بالسله|الغي تذكير السله|وقف تذكير السله)/.test(n)) {
      state.cartReminderOptIn = false; saveMemory();
      return 'تمام، وقفت تذكير السلة.';
    }
    const couponM = String(t).match(/(?:كوبون|كود خصم|كود)\s*[:：]?\s*([A-Za-z0-9_-]{3,30})/);
    if (couponM && /(طبق|استخدم|فعل|جرب|كوبون|كود)/.test(n)) {
      if (!cartLines().length) return 'ضيف منتج للسلة الأول، وبعدها أطبقلك الكود ' + couponM[1].toUpperCase() + ' على طول.';
      if (deps && typeof deps.applyCouponCode === 'function') {
        try {
          const res = await deps.applyCouponCode(couponM[1]);
          if (res && res.ok) return 'اتطبق كود الخصم ' + couponM[1].toUpperCase() + ' ✅ ' + (res.message || '') + '\nاكتب «اطلبلي» نكمل.';
          return 'الكود ما اتطبقش: ' + ((res && res.message) || 'اتأكد من الكود وحاول تاني') + '. مش هخترع خصم من عندي.';
        } catch (_) { return 'مقدرتش أتحقق من الكود دلوقتي. جرّبه من السلة، أو اسأل صاحب المتجر على واتساب ' + waNumber() + '.'; }
      }
      return 'اكتب الكود في خانة كود الخصم في السلة وهيتطبق لو صالح.';
    }
    if (/(نقاطي|نقطي|رصيد النقاط|نقاط الولاء|استبدل نقاط|النقاط بتاعتي)/.test(n)) {
      if (deps && typeof deps.loyaltyInfo === 'function') {
        try {
          const info = await deps.loyaltyInfo();
          if (info) return 'رصيدك المعتمد ' + Number(info.points || 0).toLocaleString('ar-EG') + ' نقطة ⭐'
            + (info.pending ? '، وفيه ' + Number(info.pending).toLocaleString('ar-EG') + ' نقطة بانتظار موافقة الإدارة.' : '.')
            + (info.redeemPoints ? '\nالاستبدال بيبدأ من ' + info.redeemPoints + ' نقطة بقيمة ' + deps.money(info.redeemValue || 0) + ' كود خصم، وبيتم بطلب من الإدارة عشان ما يضيعش رصيدك.' : '');
        } catch (_) {}
      }
      return 'نقاطك بتظهر في حسابك وقسم «نقاطي»، وبتتضاف بعد موافقة الإدارة على نقاط الطلب. لو عايز تستبدلها، كلمنا على واتساب ' + waNumber() + '.';
    }
    const bundle = bundleAnswer(n, t);
    if (bundle) return bundle;
    const comp = complementAnswer(n, t);
    if (comp) return comp;
    return null;
  }
  function cartReminderCheck() {
    try {
      if (!state.cartReminderOptIn || !deps) return null;
      const lines = cartLines();
      if (!lines.length) return null;
      const key = lines.map(l => l.id + 'x' + l.qty).sort().join('|');
      if (state.remindedCartKey === key) return null;
      const updatedAt = deps.cartUpdatedAt ? Number(deps.cartUpdatedAt()) : 0;
      if (updatedAt && Date.now() - updatedAt < 2 * 60 * 60 * 1000) return null;
      state.remindedCartKey = key; saveMemory();
      return 'فاكر السلة؟ 🛒 لسه فيها ' + lines.map(l => l.name + ' × ' + l.qty).join('، ')
        + '. تحب نكمل الطلب؟ اكتب «اطلبلي»، أو «فضي السلة» لو غيرت رأيك.';
    } catch (_) { return null; }
  }

  /* ================= مرحلة 5: أزرار حتمية + تلخيص محادثة + روابط/طلبات + حجز بمهلة + صورة بحدود محلية ================= */
  function quickButtonAnswer(nRaw) {
    const n = fixTypos(nRaw);
    if (/^(طلب موظف|تحدث مع موظف|اريد التحدث مع موظف|اكلم موظف|موظف)$/.test(n)) return '__HANDOFF__';
    if (/^(متابعه طلب|متابعه الطلب|حاله الطلب|تتبع الطلب|اريد متابعه طلبي)$/.test(n)) {
      state.lastIntent = 'track_order';
      return state.orderKey
        ? 'طلبك المسجل هنا رقمه ' + state.orderKey + '. اكتب «حالة الطلب» وأفحصهولك، أو ابعت رقم طلب تاني لو طلبت من مكان تاني.'
        : 'لسه مفيش طلب بدأته معايا هنا. ابعت رقم الطلب لو معاك، أو اكتب اسم منتج وأجهزلك طلب جديد.';
    }
    if (/^(منتجات|المنتجات|عرض المنتجات|الاقسام)$/.test(n)) return categoryAnswer('منتجات', 'منتجات');
    if (/^(عايز اسعر منتج بصوره|اسعر منتج بصوره|تسعير بصوره|اريد تسعير منتج بصوره)$/.test(n))
      return { text: 'ابعت صورة واضحة للمنتج على واتساب ' + waNumber() + '، ولو فيه مقاس أو لون اكتبه معاها. وهنقولك سعره ومتوفر ولا لأ 📷', link: { href: waHref('عايز أسعّر منتج، هبعت صورته'), label: 'ابعت الصورة على واتساب' } };
    if (/^(ما سعر الشحن|سعر الشحن|ما سعر التوصيل|كم تكلفه الشحن|رسوم الشحن)$/.test(n)) { state.lastIntent = 'delivery'; return shippingAnswer(n); }
    if (/^(اين موقعكم|ما عنوانكم|اين يقع المتجر|عنوانكم|انتوا منين)$/.test(n)) {
      state.lastIntent = 'address';
      return 'إحنا في ' + STORE_FACTS.address + ' 📍 شغالين ' + STORE_FACTS.hours + '. تحب تيجي المحل ولا أجهزلك طلب توصيل؟';
    }
    if (/^(الدفع عند الاستلام|هل الدفع عند الاستلام|في دفع عند الاستلام)$/.test(n)) {
      state.lastIntent = 'payment';
      return 'أيوه، الدفع عند الاستلام كاش متاح ✅ أو فودافون كاش لو تحب تحوّل قبلها. تحب نجهز طلب؟';
    }
    if (/^(اريد طلب منتج|اريد شراء منتج|عايز اطلب منتج|كيف اطلب|طريقه الطلب|كيفيه الطلب|اريد ان اطلب)$/.test(n))
      return { text: 'تمام، نطلب على طول 🛒 اكتب اسم المنتج اللي في بالك وأدورلك عليه بسعره، أو اضغط «منتجات» وأوريك الأقسام. بعد ما تختار، هجهزلك معاينة طلب كاملة تراجعها قبل أي تنفيذ، والدفع كاش عند الاستلام أو فودافون كاش.',
        chips: [{ label: 'منتجات', send: 'منتجات' }, { label: 'ما سعر الشحن؟', send: 'ما سعر الشحن؟' }] };
    return null;
  }
  function conversationSummary() {
    const msgs = (state.messages || []).filter(m => m && m.text);
    const userMsgs = msgs.filter(m => m.who === 'user');
    if (userMsgs.length < 2 && !state.lastProduct && !cartLines().length)
      return 'لسه محادثتنا قصيرة، مفيش كتير يتلخص 😊 قولي بتدور على إيه أو اسألني عن أي حاجة، وأنا أكمل معاك.';
    const topics = [];
    const topicLabels = { address: 'العنوان', hours: 'المواعيد', open_now: 'الفتح دلوقتي', delivery: 'التوصيل', delivery_time: 'معاد التوصيل', payment: 'الدفع', installment: 'التقسيط', return: 'الاستبدال والاسترجاع', warranty: 'الضمان', offers: 'العروض', wholesale: 'الجملة', bride: 'تجهيز العرايس', track_order: 'متابعة طلب', complaint: 'شكوى', human: 'طلب موظف', photo_price: 'تسعير بصورة', store_about: 'أقسام المتجر', contact: 'التواصل' };
    userMsgs.forEach(m => { const hit = classifyIntent(norm(m.text)); if (hit && topicLabels[hit.id] && !topics.includes(topicLabels[hit.id])) topics.push(topicLabels[hit.id]); });
    const lines = ['ملخص محادثتنا لحد دلوقتي 📝'];
    if (topics.length) lines.push('• اتكلمنا عن: ' + topics.join('، ') + '.');
    if (state.lastProduct) lines.push('• آخر منتج سألت عنه: ' + priceLine(state.lastProduct) + '.');
    const cart = cartLines();
    if (cart.length) { const p = currentPreview(); lines.push('• السلة فيها: ' + cart.map(l => l.name + ' × ' + l.qty).join('، ') + (p ? ' — الإجمالي مع التوصيل ' + deps.money(p.total) : '') + '.'); }
    if (state.budget) lines.push('• ميزانيتك حوالين ' + state.budget + ' جنيه.');
    if ((state.complaints || []).length) { const c = state.complaints[state.complaints.length - 1]; lines.push('• عندك شكوى رقم ' + c.id + ' حالتها: ' + c.status + '.'); }
    if (state.reservation && state.reservation.until > Date.now()) lines.push('• حاجز ' + state.reservation.productName + ' لحد ' + new Date(state.reservation.until).toLocaleString('ar-EG') + '.');
    if (state.orderKey) lines.push('• رقم طلبك المسجل هنا: ' + state.orderKey + '.');
    const stageText = state.stage === 'confirm' ? 'إحنا واقفين عند مراجعة معاينة الطلب: اكتب «تمام» للتنفيذ أو «إلغاء».'
      : state.stage === 'collect' ? 'إحنا بنكمل بيانات الطلب (التليفون والعنوان).'
      : cart.length ? 'الخطوة الجاية: اكتب «اطلبلي» نكمل الطلب، أو كمل تسوق.'
      : 'الخطوة الجاية على حسب ما تحب: منتج معين، ولا سؤال عن التوصيل والدفع؟';
    lines.push('• ' + stageText);
    return lines.join('\n');
  }
  const IMAGE_COLORS = ['احمر','ازرق','اخضر','اصفر','اسود','ابيض','وردي','بينك','موف','بني','رمادي','دهبي','فضي','برتقالي','بيج','كحلي','زيتي'];
  /* مرحلة 8: ألوان/أبعاد محلية من متصفح العميل وربط بأقرب منتجات بصدق.
     ده تحليل بكسلات واسم ملف فقط، مش رؤية حاسوبية ولا تحديد منتج مؤكد. */
  const COLOR_RGB = [
    ['احمر',200,40,40],['ازرق',40,90,200],['اخضر',50,160,70],['اصفر',230,200,40],['اسود',25,25,25],
    ['ابيض',245,245,245],['وردي',240,150,180],['موف',140,80,180],['بني',120,75,45],['رمادي',140,140,140],
    ['دهبي',200,160,60],['فضي',190,195,200],['برتقالي',235,130,40],['بيج',220,200,170],['كحلي',30,45,90],['زيتي',110,120,60]
  ];
  function nearestColorName(rgb) {
    if (!Array.isArray(rgb) || rgb.length < 3) return null;
    let best = null, bestD = Infinity;
    COLOR_RGB.forEach(([name, r, g, b]) => {
      const d = (rgb[0] - r) ** 2 + (rgb[1] - g) ** 2 + (rgb[2] - b) ** 2;
      if (d < bestD) { bestD = d; best = name; }
    });
    return best;
  }
  function analyzeImageMeta(meta) {
    meta = meta || {};
    const name = String(meta.name || '');
    const clean = name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ');
    const m = clean ? matchProduct(clean, catalog()) : { action: 'none', near: [] };
    const colorSet = new Set(IMAGE_COLORS.filter(c => norm(clean + ' ' + (meta.colors || []).join(' ')).includes(c)));
    (Array.isArray(meta.rgbColors) ? meta.rgbColors : []).forEach(rgb => {
      const c = nearestColorName(rgb); if (c) colorSet.add(c);
    });
    const colors = Array.from(colorSet).slice(0, 4);
    const bits = [];
    if (name) bits.push('اسم الملف: ' + name);
    if (meta.width && meta.height) {
      const orient = meta.width > meta.height * 1.15 ? 'أفقية' : meta.height > meta.width * 1.15 ? 'رأسية' : 'قريبة للمربع';
      bits.push('الأبعاد: ' + meta.width + '×' + meta.height + ' (' + orient + ')');
    }
    if (meta.sizeKB) bits.push('الحجم: ' + Math.round(meta.sizeKB) + ' كيلوبايت');
    if (colors.length) bits.push('ألوان غالبة باينة محليًا: ' + colors.join('، '));
    /* أقرب منتجات: مطابقة اسم/قسم + كلمات لون في الاسم/الوصف، بلا ادعاء تعرّف بصري */
    const nameTokens = tokens(clean).filter(x => x.length > 2 && !QUERY_STOP.has(x));
    const scored = catalog().filter(p => Number(p.price) > 0).map(p => {
      const hay = norm([p.name, p.category, p.badge, p.description].filter(Boolean).join(' '));
      let score = 0;
      nameTokens.forEach(tok => { if (hay.includes(tok)) score += 3; });
      colors.forEach(c => { if (hay.includes(norm(c))) score += 1; });
      if (m.action === 'add' && String(p.id) === String(m.product.id)) score += 6;
      if ((m.near || []).some(x => String(x.id) === String(p.id))) score += 2;
      return { p, score };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score || Number(a.p.price) - Number(b.p.price));
    const near = scored.slice(0, 3).map(x => x.p);
    return { product: m.action === 'add' ? m.product : null, colors, bits, near };
  }
  function productLinkOut(p, head) {
    const card = productCard(p);
    const stockText = Number(p.stock) > 0 ? 'ومتوفر عندنا دلوقتي ✅' : 'بس خلصان حاليًا، أقدر أرشحلك بديل قريب.';
    return { text: head + '\n' + priceLine(p) + ' ' + stockText + (card.url ? '\nلينك المنتج: ' + card.url : '') + '\nتحب أضيفه للسلة؟',
      spoken: priceLine(p) + '. ' + (Number(p.stock) > 0 ? 'ومتوفر عندنا. بعتلك بطاقته ولينكه في الشات. تحب أضيفه للسلة؟' : 'بس خلصان حاليًا. تحب أرشحلك بديل؟'),
      link: card.url ? { href: card.url, label: 'افتح المنتج' } : null,
      products: [card],
      chips: Number(p.stock) > 0 ? [{ label: 'ضيفه للسلة', send: 'ضيفه' }, { label: 'بديل أرخص', send: 'بديل ارخص' }] : [{ label: 'بديل أرخص', send: 'بديل ارخص' }] };
  }
  /* محادثة طبيعية سلسة: تصحيح، تكرار، اختصار، توسيع، ومتابعة بالسياق.
     قواعد محلية مجانية في المتصفح، وليست نموذجًا لغويًا حيًا. */
  function naturalConversationAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    const correction = String(t || '').match(/^(?:لا|لأ|مش كده|غلط)[، ]+(?:قصدي|اقصد|أقصد)\s+(.+)$/i)
      || String(t || '').match(/^(?:قصدي|اقصد|أقصد)\s+(.+)$/i);
    if (correction && correction[1] && norm(correction[1]).length >= 2)
      return { __redirect: correction[1].trim() };
    if (/^(قول تاني|قولها تاني|عيد|عيدها|كرر|كررها|سمعني تاني|ما سمعتش|مسمعتش)$/.test(n)) {
      const prev = (state.messages || []).filter(m => m.who === 'bot' && m.text).slice(-1)[0];
      if (prev) return { text: 'حاضر، أعيدها عليك: ' + prev.text, spoken: prev.spoken || prev.text };
      return 'لسه ما قلتش حاجة أعيدها 😊 اسألني عن منتج أو وريني صورته بالكاميرا.';
    }
    if (/^(اختصر|باختصار|في كلمتين|من الاخر|من الآخر|الخلاصه|الخلاصة)$/.test(n)) {
      if (state.lastProduct) {
        const p = catalog().find(x => String(x.id) === String(state.lastProduct.id)) || state.lastProduct;
        return productLinkOut(p, 'من الآخر 👇');
      }
      const prev = (state.messages || []).filter(m => m.who === 'bot' && m.text).slice(-1)[0];
      if (prev) {
        const first = String(prev.text).split('\n').filter(Boolean)[0];
        return { text: 'باختصار: ' + first, spoken: 'باختصار، ' + first };
      }
      return 'قولي أختصرلك إيه؟ منتج معين ولا كلامنا كله؟';
    }
    if (/^(وضح اكتر|وضح أكتر|اشرح اكتر|اشرح أكتر|تفاصيل اكتر|تفاصيل أكتر|كمل كلامك|وبعدين)$/.test(n)) {
      if (state.lastProduct) {
        const p = catalog().find(x => String(x.id) === String(state.lastProduct.id)) || state.lastProduct;
        const bits = [priceLine(p), Number(p.stock) > 0 ? 'متوفر' : 'خلصان حاليًا'];
        if (p.category) bits.push('من قسم ' + p.category);
        const cols = (p.colors || []).map(c => typeof c === 'string' ? c : c && c.name).filter(Boolean);
        if (cols.length) bits.push('ألوانه: ' + cols.join('، '));
        if (p.sizes && p.sizes.length) bits.push('مقاساته: ' + p.sizes.join('، '));
        if (p.fabric) bits.push('خامته: ' + p.fabric);
        if (p.description) bits.push(String(p.description).slice(0, 180));
        return { text: bits.join(' · ') + '.\nتحب أضيفه للسلة، ولا أوريك بديل؟',
          spoken: bits.slice(0, 3).join('. ') + '. تحب أضيفه للسلة؟',
          products: cardsOf([p]), chips: [{ label: 'ضيفه للسلة', send: 'ضيفه' }, { label: 'بديل أرخص', send: 'بديل ارخص' }] };
      }
      return 'أوضحلك أنهي حاجة بالظبط؟ آخر منتج اتكلمنا عنه، ولا التوصيل والدفع، ولا حاجة تانية؟';
    }
    if (/^(تمام|ماشي|حاضر|اوك|اوكي|فهمت|وصلت|كويس|جميل|حلو)$/.test(n) && state.lastProduct) {
      const p = state.lastProduct;
      return { text: 'تمام 👍 لو ' + p.name + ' مناسبك قول «ضيفه» وأضيفه للسلة، أو «وريهاني» أبعتلك لينكه، أو كمل اسألني عادي.',
        spoken: 'تمام. تحب أضيفه للسلة، ولا أوريك بديل؟',
        chips: [{ label: 'ضيفه للسلة', send: 'ضيفه' }, { label: 'وريهاني', send: 'وريهاني' }, { label: 'بديل أرخص', send: 'بديل ارخص' }] };
    }
    if (/^(سعره كام|سعرها كام|بكام ده|بكام دي|ده بكام|دي بكام|موجود|موجوده|متوفر|متوفره)$/.test(n) && state.lastProduct) {
      const p = catalog().find(x => String(x.id) === String(state.lastProduct.id)) || state.lastProduct;
      return productLinkOut(p, 'أيوه، اللي بنتكلم عنه 👇');
    }
    return null;
  }
  function showProductAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (/(افتح الكاميرا|شغل الكاميرا|عايز اصور|عاوز اصور|اصورها|اصوره|صورها لك|اوريك صوره)/.test(n))
      return { text: 'تمام 📷 دوس زر «كاميرا» اللي في الشات، صوّر الحاجة قريب وواضح، وأنا أقارنها بمنتجات المتجر الحالي وأقولك أقرب حاجة عندنا وسعرها. لو مش متأكد هسألك بدل ما أخمن.', action: 'open_camera' };
    if (/(كلمني صوت|اتكلم صوت|محادثه صوتيه|مكالمه صوتيه|عايز اكلمك|اكلمك بالصوت)/.test(n))
      return { text: 'تمام 🎙️ دوس زر «محادثة صوتية» واتكلم طبيعي، وأنا هرد عليك هنا، وبصوت كمان لو فعّلت الرد الصوتي. دي محادثة حية اختيارية ومفيش تسجيل صوتي بيتحفظ أو يتبعت.', action: 'open_voice' };
    const wantsShow = /(وريهاني|وريهالي|وريني|ورينا|ابعت اللينك|ابعت لينك|هات اللينك|لينك المنتج|رابط المنتج|افتح المنتج|شوفهاني)/.test(n);
    const vagueAvail = /(البتاع دي|الحاجه دي|ده|دي) (موجوده|موجود|متوفره|متوفر)( عندك| عندكم| في المتجر)?/.test(n) || /^(موجوده عندك|موجود عندك|عندك دي|عندكم دي)$/.test(n);
    if (!wantsShow && !vagueAvail) return null;
    let p = null;
    const m = matchProduct(t, catalog());
    if (m.action === 'add') p = m.product;
    else if (state.lastProduct) p = catalog().find(x => String(x.id) === String(state.lastProduct.id)) || state.lastProduct;
    else if (state.options && state.options.length === 1) p = state.options[0];
    if (!p) return { text: 'وريهاني بالكاميرا أو اكتب اسمها بالظبط 📷 دوس «كاميرا» وصوّرها، وأنا أدور عليها في منتجات المتجر الحالي. لو لقيت مطابقة واضحة هبعتلك بطاقتها ولينكها وسعرها، ولو مش متأكد هسألك سؤال يوضحها.', action: 'open_camera' };
    state.lastProduct = p; logProductAsk(p);
    return productLinkOut(p, wantsShow ? 'حاضر، أهي 👇' : 'أيوه، دي أقرب حاجة مسجلة عندنا للي تقصده 👇');
  }
  function imageMetaAnswer(meta) {
    meta = meta || {};
    const info = analyzeImageMeta(meta);
    /* مطابقة بصرية محلية (بصمة صورة + ألوان) ضد صور منتجات المتجر الحالي فقط،
       ووصف العميل الصوتي/المكتوب مع الصورة. النتيجة احتمالية، لا يقين بصري. */
    const visual = (Array.isArray(meta.visualMatches) ? meta.visualMatches : [])
      .map(v => { const p = catalog().find(x => String(x.id) === String(v && v.id)); return p ? { p, score: Math.max(0, Math.min(1, Number(v.score) || 0)) } : null; })
      .filter(Boolean).sort((a, b) => b.score - a.score);
    let described = null;
    const queryText = String(meta.queryText || '').trim();
    if (queryText) {
      const dm = matchProduct(queryText, catalog());
      if (dm.action === 'add') described = dm.product;
    }
    const top = visual[0] || null;
    const second = visual[1] || null;
    const strongVisual = top && top.score >= 0.90 && (!second || top.score - second.score >= 0.08);
    const chosen = described || (strongVisual ? top.p : null) || info.product || null;
    if (chosen) {
      state.lastProduct = chosen; state.options = [chosen]; state.stage = 'ask_product'; state.pendingQty = 1;
      const why = described ? 'من وصفك والصورة، دي المنتج المسجل عندنا اللي تقصده 👇'
        : strongVisual ? 'الصورة قريبة جدًا من منتج عندنا في المتجر الحالي 👇'
        : 'من اسم الصورة ووصفها، ده المنتج المسجل عندنا 👇';
      return productLinkOut(chosen, why);
    }
    const candidates = [];
    visual.slice(0, 3).forEach(v => { if (!candidates.some(x => String(x.id) === String(v.p.id))) candidates.push(v.p); });
    info.near.forEach(p => { if (candidates.length < 3 && !candidates.some(x => String(x.id) === String(p.id))) candidates.push(p); });
    const head = 'وصلت الصورة 📷 قارنتها محليًا بصور منتجات المتجر الحالي، ولسه مش متأكد إنها منتج بعينه، فمش هأكد توفر أو سعر من عندي.';
    const known = info.bits.length ? '\nاللي باين: ' + info.bits.join(' · ') + '.' : '';
    if (candidates.length) {
      state.options = candidates; state.stage = 'ask_product'; state.pendingQty = 1;
      return { text: head + known + '\nدي أقرب منتجات عندنا للمراجعة:\n' + candidates.map((p, i) => (i + 1) + ') ' + priceLine(p) + (Number(p.stock) > 0 ? ' — متوفر' : ' — خلصان حاليًا')).join('\n') + '\nهي واحدة من دول؟ اكتب رقمها أو اسمها، أو قولي بتستخدم في إيه ومقاسها/لونها وأنا أضيّق الاختيار.',
        products: cardsOf(candidates), chips: optionChips(candidates) };
    }
    return { text: head + known + '\nمش لاقي مطابقة واضحة في كتالوج المتجر الحالي. قولي اسمها أو بتستخدم في إيه، أو ابعت الصورة على واتساب ' + waNumber() + ' مع المقاس لو فيه، وصاحب المتجر هيأكدلك السعر والتوفر.',
      link: { href: waHref('عايز أسعّر منتج، هبعت صورته'), label: 'ابعت الصورة على واتساب' } };
  }
  function imageAnswer(nRaw, t) {
    const fileM = String(t).match(/([\w\u0600-\u06FF][\w\u0600-\u06FF\- ]*\.(?:jpg|jpeg|png|webp|gif))/i);
    const urlM = String(t).match(/https?:\/\/\S+\.(?:jpg|jpeg|png|webp|gif)(?:\?\S*)?/i);
    if (!fileM && !urlM) return null;
    return imageMetaAnswer({ name: fileM ? fileM[1].trim() : '' });
  }
  async function linkOrOrderAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    const img = imageAnswer(n, t);
    if (img) return img;
    const orderM = String(t).match(/\b(chat_[a-z0-9][a-z0-9\-]{5,})\b/i)
      || (/(رقم الطلب|رقم الاوردر|طلب رقم|اوردر رقم|حاله الطلب|متابعه الطلب)/.test(n) ? String(t).match(/\b([A-Za-z][A-Za-z0-9_\-]{7,})\b/) : null);
    if (orderM) {
      const key = orderM[1];
      state.orderKey = key; saveMemory();
      try {
        if (deps && typeof deps.lookupOrder === 'function') {
          const found = await deps.lookupOrder(key);
          return orderStatusText(found, key);
        }
      } catch (_) {}
      return 'سجلت رقم الطلب ' + key + ' عندي هنا. مقدرتش أتحقق منه دلوقتي، ابعته على واتساب ' + waNumber() + ' للتأكيد السريع.';
    }
    const urlM = String(t).match(/(https?:\/\/\S+|www\.\S+)/i);
    if (!urlM) {
      const phoneM = n.match(/^(\+?2?01\d{9})$/);
      if (phoneM) {
        state.phone = phoneM[1].replace(/\D/g, '').replace(/^2(?=01)/, ''); saveMemory();
        return 'تمام، سجلت رقم تليفونك هنا 📱 لو بنجهز طلب، ابعت العنوان بالتفصيل وأعرض عليك المعاينة. ولو الرقم ده لطلب قديم، ابعت رقم الطلب نفسه أتابعهولك.';
      }
      return null;
    }
    const url = urlM[1];
    const idM = url.match(/[?&#](?:product|p|id)=([\w\-]+)/i);
    if (idM) {
      const prod = catalog().find(p => String(p.id) === idM[1]);
      if (prod) { state.lastProduct = prod; logProductAsk(prod);
        return { text: 'ده رابط منتج من عندنا: ' + priceLine(prod) + (Number(prod.stock) > 0 ? ' ومتوفر.' : ' وخلصان حاليًا.') + ' تحب أضيفه للسلة؟',
          products: cardsOf([prod]), chips: [{ label: 'ضيفه للسلة', send: 'ضيفه' }, { label: 'بديل أرخص', send: 'بديل ارخص' }] }; }
      return 'الرابط فيه كود منتج مش لاقيه في كتالوج المتجر الحالي. ابعت اسم المنتج أو صورته على واتساب ' + waNumber() + ' وهنسعّرهولك.';
    }
    if (/wa\.me|whatsapp/i.test(url)) return 'ده رابط واتساب. لو عايز واتساب المتجر نفسه فهو ' + waNumber() + '، وكلمنا في أي وقت ' + STORE_FACTS.hours + '.';
    if (/facebook\.com|fb\.com/i.test(url)) return 'ده رابط فيسبوك. أنا مقدرش أفتح الروابط الخارجية من هنا، فابعت اسم المنتج أو صورته وأنا أدورلك عليه عندنا، أو على واتساب ' + waNumber() + ' للتسعير.';
    if (/maps\.|goo\.gl\/maps|google\.[a-z.]+\/maps/i.test(url)) return 'ده رابط موقع على الخريطة. عنواننا إحنا: ' + STORE_FACTS.address + '، وشغالين ' + STORE_FACTS.hours + '.';
    if (/github\.io|alnoorstore/i.test(url)) return 'ده رابط متجر النور نفسه 😊 إنت وصلت خلاص. اكتب اسم منتج أدورلك عليه، أو «منتجات» أوريك الأقسام.';
    const slug = decodeURIComponent(url.replace(/^https?:\/\//i, '').replace(/[\/?#=&._\-]+/g, ' '));
    const m = matchProduct(slug, catalog());
    if (m.action === 'add') { state.lastProduct = m.product;
      return { text: 'مقدرش أفتح الرابط الخارجي من هنا، بس من كلماته أقرب منتج عندنا هو ' + priceLine(m.product) + '. هو ده اللي تقصده؟ ابعت صورته على واتساب ' + waNumber() + ' للتأكيد والتسعير.',
        products: cardsOf([m.product]) }; }
    return 'وصلني الرابط، بس أنا مقدرش أفتح روابط خارجية من داخل الدردشة، فمش هخمن اللي فيه. ابعت اسم المنتج أو صورته على واتساب ' + waNumber() + ' وهنقولك سعره ومتوفر ولا لأ. ومتشاركش أي أكواد تحقق مع أي رابط.';
  }
  function reservationDurationMs(n) {
    const num = n.match(/(\d{1,3})\s*(ساعه|ساعات|يوم|ايام|دقيقه|دقايق)/);
    if (num) { const v = Number(num[1]); return /يوم|ايام/.test(num[2]) ? v * 864e5 : /دقيقه|دقايق/.test(num[2]) ? v * 6e4 : v * 36e5; }
    if (/ساعتين/.test(n)) return 2 * 36e5;
    if (/يومين/.test(n)) return 2 * 864e5;
    if (/اسبوع/.test(n)) return 7 * 864e5;
    if (/بكره|غدا/.test(n)) return 24 * 36e5;
    if (/ساعه/.test(n)) return 36e5;
    if (/يوم/.test(n)) return 864e5;
    return 24 * 36e5;
  }
  async function writeReservation(pending) {
    const until = Date.now() + pending.durationMs;
    const untilText = new Date(until).toLocaleString('ar-EG', { weekday: 'long', hour: 'numeric', minute: '2-digit' });
    const base = {
      storeId: (deps && deps.storeId && deps.storeId()) || 'main',
      customerId: String((deps && deps.helpers && deps.helpers.customer() && deps.helpers.customer().id) || ''),
      customerName: String(state.name || (deps && deps.defaultName && deps.defaultName()) || ''),
      phone: String(state.phone || ''),
      productId: String(pending.productId || ''), productName: String(pending.productName || ''),
      note: 'حجز بمهلة من الدردشة لحد ' + untilText, status: 'new', source: 'chat'
    };
    let docId = null, synced = false;
    try {
      const F = deps.fb;
      try {
        const ref = await F.addDoc(F.collection(F.db, 'reservations'), Object.assign({}, base, { holdUntil: until, createdAt: F.serverTimestamp() }));
        docId = ref && ref.id; synced = true;
      } catch (_) {
        const ref = await F.addDoc(F.collection(F.db, 'reservations'), Object.assign({}, base, { createdAt: F.serverTimestamp() }));
        docId = ref && ref.id; synced = true;
      }
    } catch (_) { synced = false; }
    state.reservation = { id: docId, productId: base.productId, productName: base.productName, until, synced };
    saveMemory();
    return synced
      ? 'تمام، حجزتلك «' + base.productName + '» لحد ' + untilText + ' ⏳ الحجز وصل لصاحب المتجر في لوحته، وهنكلمك على ' + base.phone + ' للتأكيد. مفيش دفع مقدم، والدفع عند الاستلام. اكتب «حالة الحجز» في أي وقت أو «الغي الحجز» لو غيرت رأيك.'
      : 'سجلت حجز «' + base.productName + '» عندي هنا لحد ' + untilText + '، بس مقدرتش أوصله للوحة المتجر دلوقتي، فمش هأكدلك إنه اتثبت عندهم. ابعت «حجز ' + base.productName + '» على واتساب ' + waNumber() + ' عشان يتأكد.';
  }
  async function reservationAnswer(nRaw, t) {
    const n = fixTypos(nRaw);
    if (/^(حاله الحجز|حجزي|الحجز بتاعي|حجزت ايه)$/.test(n)) {
      const r = state.reservation;
      if (!r) return 'لسه مفيش حجز مسجل هنا. اكتب «احجز» واسم المنتج، زي: احجز الكنكة لمدة يوم.';
      if (r.until <= Date.now()) return 'مهلة حجز «' + r.productName + '» خلصت. تحب أحجزه من جديد؟ اكتب «احجز ' + r.productName + ' لمدة يوم».';
      const mins = Math.max(1, Math.round((r.until - Date.now()) / 60000));
      return 'حجزك لـ«' + r.productName + '» ساري لحد ' + new Date(r.until).toLocaleString('ar-EG') + ' (فاضل حوالي ' + (mins >= 60 ? Math.round(mins / 60) + ' ساعة' : mins + ' دقيقة') + ')' + (r.synced ? ' وواصل لصاحب المتجر.' : '، بس وصوله للمتجر لسه ما اتأكدش، أكده على واتساب ' + waNumber() + '.');
    }
    if (/^(الغي الحجز|الغاء الحجز|كنسل الحجز)$/.test(n)) {
      const r = state.reservation;
      if (!r) return 'مفيش حجز مسجل هنا عشان ألغيه.';
      let done = false;
      try {
        if (r.id && deps.fb && typeof deps.fb.updateDoc === 'function') {
          await deps.fb.updateDoc(deps.fb.doc(deps.fb.db, 'reservations', r.id), { status: 'cancelled' });
          done = true;
        }
      } catch (_) {}
      state.reservation = null; saveMemory();
      return done ? 'تمام، لغيت حجز «' + r.productName + '» ✅' : 'شلت الحجز من عندي هنا. لو كان وصل للمتجر، ابعت «إلغاء حجز ' + r.productName + '» على واتساب ' + waNumber() + ' للتأكيد.';
    }
    if (!/(احجز|احجزلي|حجز|اريد حجز|عايز احجز)/.test(n)) return null;
    const cleaned = String(t).replace(/(احجزلي|احجز|حجز|اريد|عايز|عاوز|لمدة|لمده|مدة|مده|ساعتين|يومين|اسبوع|بكره|غدا|ساعة|ساعه|ساعات|يوم|أيام|ايام|دقيقة|دقيقه|دقائق|دقايق|\d+)/g, ' ');
    const m = matchProduct(cleaned, catalog());
    const prod = m.action === 'add' ? m.product : state.lastProduct;
    if (!prod) return 'احجزلك إيه بالظبط؟ اكتب اسم المنتج، زي: «احجز الكنكة لمدة يوم»، وأنا أثبته بمهلة.';
    const pending = { productId: String(prod.id), productName: prod.name, durationMs: reservationDurationMs(n) };
    if (!state.phone) {
      state.pendingReservation = pending; state.stage = 'reserve_phone';
      return 'تمام، هحجزلك «' + prod.name + '». ابعت رقم تليفونك عشان صاحب المتجر يكلمك للتأكيد، والحجز هيبقى بمهلة من لحظة تسجيله.';
    }
    return writeReservation(pending);
  }

  /* ردود متابعة قصيرة أثناء انتظار مدخل: «انت اعمله» ليست محتوى */
  function isFollowUpNudge(nRaw) {
    const n = fixTypos(nRaw);
    return /^(انت )?(اعمله|اعملها|اعمل|لخصه|لخصها|خلصه|خلصها|نفذه|نفذها|كمله|كملها|اكتبه|اكتبها)( انت| بنفسك| لوحدك| يلا)?$/.test(n)
      || /^(اعمله انت|اعملها انت|لخصه انت|انت اعمله|انت اعملها|ماشي اعمله|تمام اعمله|يلا اعمله|اعمل كده|زي ما قلت|زي ما تحب|براحتك اعمله)$/.test(n);
  }
  function replyOut(out) {
    if (!out) return null;
    if (typeof out === 'object') return addMessage('bot', out.text, { link: out.link || null, products: out.products || null, chips: out.chips || null, action: out.action || null, spoken: out.spoken || null });
    return addMessage('bot', out);
  }
  async function handle(text, opts) {
    const rawT = String(text || '').trim();
    if (!rawT) return;
    const t = francoToArabic(rawT);
    /* في الخط المدمج رسالة العميل موجودة أصلًا من مسار المتجر، فلا نكررها */
    if (!opts || opts.echoUser !== false) addMessage('user', rawT);
    const n = norm(t);
    if (state.busy) { addMessage('bot', 'لحظة واحدة، هخلص اللي قبله وأرد عليك.'); return; }
    const handleStartedAt = Date.now();
    const spam = spamCheck(t);
    if (spam.blocked) { return addMessage('bot', spamGuardReply(spam, t)); }
    if (spam.warn) spamGuardReply(spam, t);
    welcomeAbLog();
    const phase15Security = phase15SecurityAnswer(n, t);
    if (phase15Security) { return addMessage('bot', phase15Security); }
    const phoneOut = phoneControlAnswer(n, t);
    if (phoneOut) { const m=replyOut(phoneOut); speakReply(typeof phoneOut==='object'?phoneOut.text:phoneOut); return m; }
    const timeOut = timeDateAnswer(n);
    if (timeOut) { const m=addMessage('bot', timeOut); speakReply(timeOut); return m; }
    if (/(الجو ايه|الجو عامل ايه|الطقس|هتمطر|درجه الحراره|درجة الحرارة)/.test(fixTypos(n))) {
      const w = await weatherAnswer(n);
      if (w) { const m=addMessage('bot', w); speakReply(w); return m; }
    }
    state.busy = true;
    try {
      if (!['complaint_collect','rate_collect','game_guess','picker_use','picker_budget','picker_size','collect','reserve_phone','confirm'].includes(state.stage)) {
        const naturalOut = naturalConversationAnswer(n, t);
        if (naturalOut && naturalOut.__redirect) {
          addMessage('bot', 'تمام، فهمت قصدك دلوقتي 👍');
          state.busy = false;
          return handle(naturalOut.__redirect, { echoUser: false });
        }
        if (naturalOut) return replyOut(naturalOut);
      }
      if (state.stage === 'complaint_collect') {
        if (smallTalkMatch(n) || faqAnswer(n)) { state.stage = 'idle'; /* موضوع جديد يخرج من جمع الشكوى دون حذفها كميزة */ }
        else if (isFollowUpNudge(n) || /^(ماشي|تمام|يلا|حاضر|طيب)$/.test(n))
          return addMessage('bot', 'حاضر، أنا هسجلها لك بنفسي 🙏 بس محتاج منك تفاصيل المشكلة في رسالة واحدة: المنتج إيه، وإيه اللي حصل بالظبط؟');
        if (state.stage !== 'complaint_collect') { /* أكمل للمعالجة العادية أسفل */ }
        else {
        state.stage = 'idle';
        const ticket = complaintTicket(t);
        const synced1 = await persistComplaintTicket(ticket);
        addMessage('bot', 'سجلت شكواك برقم متابعة ' + ticket.id + ' 🙏' + (synced1 ? ' ووصلت لصاحب المتجر في لوحته، وتقدر تسألني عن حالتها بالرقم ده.' : ' وجهزت ملخصها لصاحب المتجر، اضغط إرسال وهيوصله هنا.') + ' أو ابعت الرقم على واتساب ' + waNumber() + '.');
        return handoff({ quiet: true });
        }
      }
      if (state.stage === 'rate_collect') {
        const stars = (t.match(/⭐|★/g) || []).length || (/^[1-5]$/.test(n) ? Number(n) : (/👍/.test(t) ? 5 : (/👎/.test(t) ? 1 : 0)));
        if (stars) {
          state.stage = 'idle'; state.rating = stars; saveMemory(); trainingLog('rating', 'تقييم المحادثة ' + stars + '/5', { stars });
          return addMessage('bot', stars >= 4 ? 'شكرًا على تقييمك ' + stars + '/5 ⭐ نورتنا، ولو احتجت حاجة أنا موجود.'
            : 'شكرًا لصراحتك، تقييمك ' + stars + '/5 وصل. قولي إيه اللي ضايقك وأسجله شكوى برقم متابعة؟');
        }
        return addMessage('bot', 'قيّم المحادثة برقم من 1 لـ5 ⭐ أو اضغط 👍 / 👎، وأنا أسجله على طول.', { chips: [1,2,3,4,5].map(x => ({ label: x + ' ⭐', send: String(x) })) });
      }
      if (state.stage === 'game_guess') {
        if (/^(الغاء|الغي|بلاش|وقف اللعبه|مش عايز العب)$/.test(n)) {
          state.game = null; state.stage = 'idle';
          return addMessage('bot', 'تمام، وقفنا اللعبة 🎲 قولي أقدر أساعدك في إيه؟');
        }
        return replyOut(gameGuessAnswer(n, t));
      }
      if (state.stage === 'picker_use' || state.stage === 'picker_budget' || state.stage === 'picker_size') {
        if (/^(الغاء|الغي|بلاش|مش عايز)$/.test(n)) {
          state.picker = null; state.stage = 'idle';
          return addMessage('bot', 'تمام، لغيت مساعد الاختيار. قولي اسم منتج معين أو اسألني عن أي حاجة.');
        }
        state.picker = state.picker || { use: null, budget: null, size: null };
        if (state.stage === 'picker_use') {
          const use = pickerUseFromText(n) || PICKER_USES[Number(n) - 1];
          if (!use) return addMessage('bot', 'اختار الاستخدام من الأزرار: مطبخ، بيت، هدية، تنضيف، كهربا، أو حمام.', { chips: PICKER_USES.map(u => ({ label: u.label, send: u.label })) });
          state.picker.use = use.id;
          if (!state.picker.budget) {
            state.stage = 'picker_budget';
            return addMessage('bot', 'حلو، ' + use.label + '. ميزانيتك لحد كام جنيه تقريبًا؟ اكتب الرقم، أو «مش مهم».',
              { chips: [{ label: 'لحد 100', send: '100' }, { label: 'لحد 250', send: '250' }, { label: 'لحد 500', send: '500' }, { label: 'مش مهم', send: 'مش مهم' }] });
          }
          state.stage = 'picker_size';
          return addMessage('bot', 'آخر سؤال: المقاس صغير ولا متوسط ولا كبير؟ ولو مش فارق اكتب «مش مهم».',
            { chips: [{ label: 'صغير', send: 'صغير' }, { label: 'متوسط', send: 'متوسط' }, { label: 'كبير', send: 'كبير' }, { label: 'مش مهم', send: 'مش مهم' }] });
        }
        if (state.stage === 'picker_budget') {
          const budgetM = n.match(/(\d{2,6})/);
          if (!budgetM && !/(مش مهم|اي حاجه|براحتك)/.test(n))
            return addMessage('bot', 'اكتب الميزانية رقمًا، زي 250، أو «مش مهم» وأرشحلك الأنسب عمومًا.');
          state.picker.budget = budgetM ? Number(budgetM[1]) : null;
          if (budgetM) { state.budget = Number(budgetM[1]); saveMemory(); }
          state.stage = 'picker_size';
          return addMessage('bot', 'تمام. آخر سؤال: المقاس صغير ولا متوسط ولا كبير؟ ولو مش فارق اكتب «مش مهم».',
            { chips: [{ label: 'صغير', send: 'صغير' }, { label: 'متوسط', send: 'متوسط' }, { label: 'كبير', send: 'كبير' }, { label: 'مش مهم', send: 'مش مهم' }] });
        }
        state.picker.size = /(صغير)/.test(n) ? 'small' : /(كبير)/.test(n) ? 'large' : /(متوسط|وسط)/.test(n) ? 'medium' : 'any';
        return replyOut(pickerResults());
      }
      if (state.stage === 'confirm_summary') {
        if (/^(هبعت نص|هابعت نص|ابعت نص|عندي نص|نص تاني)$/.test(n)) {
          state.stage = 'collect_summary';
          return addMessage('bot', 'تمام، ابعت النص اللي عايز تلخيصه في رسالة واحدة، وأنا أطلعلك أهم نقط فيه.');
        }
        if (replyKind(n) === 'yes' || isFollowUpNudge(n) || /(لخص المحادثه|ملخص المحادثه|لخص الشات|لخص كلامنا)/.test(n)) {
          state.stage = 'idle';
          return addMessage('bot', conversationSummary());
        }
        state.stage = 'idle';
      }
      if (state.stage === 'collect_summary') {
        if (isFollowUpNudge(n)) {
          state.stage = 'confirm_summary';
          return addMessage('bot', 'حاضر، أعمله أنا 😊 قصدك ألخص محادثتنا هنا في الشات، ولا هتبعت نص معين ألخصهولك؟',
            { chips: [{ label: 'لخص المحادثة', send: 'لخص المحادثة' }, { label: 'هبعت نص', send: 'هبعت نص' }] });
        }
        const sum = t.length >= 40 ? summarizeText(t) : null;
        if (sum) {
          state.stage = 'idle';
          return addMessage('bot', 'ده ملخص سريع لأهم النقط:\n' + sum + '\nتحب ملخص أقصر في سطر واحد؟');
        }
        if (smallTalkMatch(n) || classifyIntent(n)) {
          state.stage = 'idle'; /* موضوع جديد: نكمل عادي بدل ما نحبسه في التلخيص */
        } else {
          return addMessage('bot', 'النص ده قصير على التلخيص. ابعت فقرة أطول شوية في رسالة واحدة، أو اضغط «لخص المحادثة» وألخص كلامنا هنا.',
            { chips: [{ label: 'لخص المحادثة', send: 'لخص المحادثة' }] });
        }
      }
      if (state.stage === 'collect_feedback') {
        if (isFollowUpNudge(n) || /^(ماشي|تمام|يلا|حاضر|طيب)$/.test(n))
          return addMessage('bot', 'حاضر 🙏 قولي بس الرد الصح أو اللي كنت مستنيه في جملة واحدة، وأسجله عشان نحسّن المساعد.');
        state.stage = 'idle';
        trainingLog('correction', t);
        return addMessage('bot', 'شكرًا، سجلت ملاحظتك عشان نحسّن الردود 🙏 قولي أقدر أساعدك في إيه دلوقتي؟');
      }
      /* سياق الاختيارات والمقاسات أولًا */
      if (state.stage === 'ask_size' && state.pendingProduct) {
        const sizes = state.pendingProduct.sizes || [];
        const pick = sizes.find(s => norm(s) === n || n.split(' ').indexOf(norm(s)) !== -1);
        if (pick) { const prod = state.pendingProduct; state.pendingProduct = null; state.stage = 'idle'; state.size = pick; return stageProduct(prod, state.pendingQty || 1); }
        const unrelated = wantsHuman(n) || isComplaint(n) || !!helpRequestAnswer(n) || !!faqAnswer(n) || !!smallTalk(fixTypos(n))
          || /(منتجات|قارن|مقارنه|السله|شكوى|تقييم|بكام|سعر|موجود|متوفر|مقاسات|خامه|ميزانيه|بديل|ارخص|طلب موظف|متابعه)/.test(n);
        if (!unrelated) return addMessage('bot', 'اختار مقاس ' + state.pendingProduct.name + ': ' + sizes.join(' / '));
        state.pendingProduct = null; state.stage = 'idle';
      }
      if (state.stage === 'ask_product' && state.options) {
        if (isFollowUpNudge(n))
          return addMessage('bot', 'حاضر، اختار بس واحد من دول برقمه:\n' + state.options.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n'));
        const byNumber = /^[1-4]$/.test(n) ? state.options[Number(n) - 1] : null;
        const pick = byNumber || state.options.find(p => norm(p.name) === n || tokens(p.name).every(x => n.includes(x)));
        if (pick) { state.options = null; state.stage = 'idle'; state.lastProduct = pick; return stageProduct(pick, state.pendingQty || 1); }
        if (/(بكام|سعر|كام)/.test(n)) {
          return addMessage('bot', state.options.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أو اسم اللي تقصده.');
        }
        if (!smallTalk(n) && !helpRequestAnswer(n) && !faqAnswer(n) && !wantsHuman(n)) {
          state.options = null; state.stage = 'idle';
          addMessage('bot', 'تمام، هدور على اللي كتبته في كل المتجر.');
        }
      }
      if (state.stage === 'collect' && !wantsHuman(n) && !helpRequestAnswer(n) && !isComplaint(n) && !/^(الغاء|الغي|بلاش|مش عايز)$/.test(n)) {
        return collectFields(t, true);
      }

      if (state.stage === 'reserve_phone' && state.pendingReservation) {
        if (/^(الغاء|الغي|بلاش|مش عايز)$/.test(n)) {
          state.pendingReservation = null; state.stage = 'idle';
          return addMessage('bot', 'تمام، لغيت الحجز. قولي لو احتجت حاجة تانية.');
        }
        if (isFollowUpNudge(n))
          return addMessage('bot', 'حاضر، هثبته أنا على طول ⏳ ابعت بس رقم تليفونك عشان صاحب المتجر يكلمك للتأكيد.');
        const phoneM = n.match(/(?:\+?2?01\d{9})/);
        if (!phoneM) return addMessage('bot', 'ابعت رقم تليفون صحيح 11 رقم يبدأ بـ01 عشان أكمل الحجز، أو اكتب «إلغاء».');
        state.phone = phoneM[0].replace(/\D/g, '').replace(/^2(?=01)/, ''); saveMemory();
        const pending = state.pendingReservation; state.pendingReservation = null; state.stage = 'idle';
        return addMessage('bot', await writeReservation(pending));
      }
      if (/(لخص المحادثه|ملخص المحادثه|لخص كلامنا|احنا قلنا ايه|وصلنا لايه|لخص الشات|ملخص الشات)/.test(n))
        return addMessage('bot', conversationSummary());
      /* أوامر عامة صريحة قبل أي التقاط آخر: تلخيص/حساب/نكتة/كتابة/ترجمة */
      if (/(لخص|تلخيص|ملخص|اختصر|احسب|نكته|ضحكني|اكتبلي|ترجم|اشرحلي|فهمني|مذاكره|اسئله تدريب|اختبرني|حل الامتحان)/.test(n)) {
        const genFirst = generalAnswer(n, t);
        if (genFirst) return replyOut(genFirst);
      }
      /* إنسان أو شكوى */
      if (/^(شكوي|عندي شكوي|عايز اشتكي|عاوزه اشتكي|complaint)$/.test(n)) {
        state.stage = 'complaint_collect';
        return addMessage('bot', 'أنا آسف إن في مشكلة 🙏 اشرحها في رسالة واحدة: المنتج وإيه اللي حصل، وأسجلها لك برقم متابعة وأوصلها لصاحب المتجر.');
      }
      if (/^(تقييم|قيم المحادثه|قيم|rate|rating)$/.test(n)) {
        state.stage = 'rate_collect';
        return addMessage('bot', 'قيّم المحادثة من 1 لـ5، أو اضغط 👍 / 👎 تحت الدردشة.', { chips: [1,2,3,4,5].map(x => ({ label: x + ' ⭐', send: String(x) })) });
      }
      const cStatus = await complaintStatusAnswer(t);
      if (cStatus) return addMessage('bot', cStatus);
      if (/(مشكله في الطلب|الطلب وصل غلط|الطلب ناقص|الطلب اتاخر|طلب.*مشكله)/.test(n)) {
        const orderProblemOut = await phase14Answer(n, t);
        if (orderProblemOut) return replyOut(orderProblemOut);
      }
      if (isComplaint(n)) {
        const ticket = complaintTicket(t);
        const synced2 = await persistComplaintTicket(ticket);
        addMessage('bot', 'أنا آسف جدًا على اللي حصل 🙏 سجلت شكواك برقم متابعة ' + ticket.id + (synced2 ? ' ووصلت لصاحب المتجر عشان يشوف المشكلة بنفسه، وتقدر تتابع حالتها بالرقم ده.' : ' وجهزت ملخصها لصاحب المتجر عشان يشوف المشكلة بنفسه.'));
        return handoff({ quiet: true });
      }
      const showOut = showProductAnswer(n, t);
      if (showOut) return replyOut(showOut);
      const identityOut = identityAnswer(n);
      if (identityOut) return addMessage('bot', identityOut);
      if (wantsHuman(n)) return handoff();
      const helpOut = helpRequestAnswer(n);
      if (helpOut) return addMessage('bot', helpOut, { chips: [
        { label: 'بدور على منتج', send: 'منتجات' },
        { label: 'متابعة طلب', send: 'متابعة طلب' },
        { label: 'التوصيل والدفع', send: 'ما سعر الشحن؟' },
        { label: 'تحدث مع موظف', send: 'تحدث مع موظف' }
      ] });
      const emoOut = emotionAnswer(t);
      if (emoOut) return replyOut(emoOut);

      /* تأكيد أو إلغاء: بس لما في معاينة طلب فعلًا */
      const hasPreview = state.stage === 'confirm' && !!state.preview;
      if (hasPreview && replyKind(n) === 'yes') return confirmAndSubmit();
      if ((hasPreview || state.stage === 'collect') && /^(لا|لأ|الغاء|الغي|بلاش|مش عايز|استني)$/.test(n)) {
        state.preview = null; state.stage = 'idle';
        return addMessage('bot', 'تمام، لغيت الطلب والسلة زي ما هي. قولي لو عايز تعدل حاجة.');
      }

      /* أزرار سريعة حتمية: كل زر ظاهر له رد مضمون، لا يصل لعدم الفهم أبدًا */
      const quickOut = quickButtonAnswer(n);
      if (quickOut === '__HANDOFF__') return handoff();
      if (quickOut) return replyOut(quickOut);
      /* كلام اجتماعي/ديني صافي قبل العاطفة والمنتجات، بشرط ألا يحمل سؤال شراء */
      const earlyTalk = smallTalkMatch(n);
      if (earlyTalk && ['greeting','howareyou','thanks','bye','social','religious','occasion'].includes(earlyTalk.kind)
          && !/(عايز|عاوز|محتاج|اريد|ارغب|ضيف|هات|بكام|سعر|العنوان|عنوانكم|مكانكم|موقعكم|التوصيل|الشحن|الدفع|ادفع|اطلب|موجود|متوفر|مقاس|الوان|خامه|ماركه|عروض|خصم)/.test(fixTypos(n))) {
        state.options = null; if (state.stage === 'ask_product') state.stage = 'idle'; state.lastIntent = 'smalltalk';
        return addMessage('bot', smallTalk(n));
      }
      const learnedOut = learnedReplyAnswer(n, t);
      if (learnedOut) return replyOut(learnedOut);
      const linkEarly = await linkOrOrderAnswer(n, t);
      if (linkEarly) return replyOut(linkEarly);
      const resvEarly = await reservationAnswer(n, t);
      if (resvEarly) return replyOut(resvEarly);
      const alertOut = priceAlertAnswer(n, t);
      if (alertOut) return replyOut(alertOut);
      const hesitationOut = hesitationAnswer(n, t);
      if (hesitationOut) return replyOut(hesitationOut);
      const pickerOut = pickerAnswer(n, t);
      if (pickerOut) return replyOut(pickerOut);
      const occasionOut = occasionBundleAnswer(n, t);
      if (occasionOut) return replyOut(occasionOut);
      const phase16Out = phase16Answer(n, t);
      if (phase16Out) return replyOut(phase16Out);
      const phase14Out = await phase14Answer(n, t);
      if (phase14Out) return replyOut(phase14Out);
      const phase13Out = phase13Answer(n, t);
      if (phase13Out) return replyOut(phase13Out);
      /* ذاكرة ومقارنة وأقسام وسلة قبل الأسئلة العامة */
      const mem = memoryAnswer(n, t);
      if (mem) return replyOut(mem);
      const cmp = compareAnswer(n, t);
      if (cmp) return replyOut(cmp);
      const cartOut = cartAnswer(n, t);
      if (cartOut) return replyOut(cartOut);
      const descOut = descriptiveSearchAnswer(n, t);
      if (descOut) return replyOut(descOut);
      const catOut = categoryAnswer(n, t);
      if (catOut) return replyOut(catOut);
      const deeperOut = await generalDeeperAnswer(n, t);
      if (deeperOut) return replyOut(deeperOut);
      const gen = generalAnswer(n, t);
      if (gen) return replyOut(gen);
      const sales = await salesAnswer(n, t);
      if (sales) return replyOut(sales);
      /* مرحلة 7: سؤال عام تعثرنا فيه؟ نجرب الإنترنت (ويكيبيديا) بمصدر ورابط */
      const net = await internetAnswer(n, t);
      if (net) return replyOut(net);
      if (/(الرد وحش|ردك وحش|مش مفيد|اجابه غلط|رد غلط|مش عاجبني الرد)/.test(n)) {
        trainingLog('bad_reply', t);
        state.stage = 'collect_feedback';
        return addMessage('bot', 'حقك عليا 🙏 قولي الرد الصح أو اللي كنت مستنيه، وأسجله عشان نحسّن المساعد.');
      }
      /* سؤالين في رسالة: سعر + توصيل */
      if (/(بكام|سعر)/.test(n) && /(التوصيل|الشحن|بتوصلوا)/.test(n)) {
        const m2 = matchProduct(t.replace(/و?التوصيل.*$/,'').replace(/و?الشحن.*$/,''), catalog());
        if (m2.action === 'add') {
          state.lastProduct = m2.product;
          return addMessage('bot', priceLine(m2.product) + '.\n' + shippingAnswer(n), { products: cardsOf([m2.product]), chips: [{ label: 'ضيفه للسلة', send: 'ضيفه' }, { label: 'بديل أرخص', send: 'بديل ارخص' }] });
        }
      }
      /* متابعات قصيرة بالسياق، ثم خصائص منتج وبدائل، ثم أسئلة عامة، ثم كلام عادي */
      const ctx = contextAnswer(n);
      if (ctx) return addMessage('bot', ctx);
      const attr = productAttrAnswer(n, t);
      if (attr) return addMessage('bot', attr);
      const rec = recommendationAnswer(n, t);
      if (rec) return replyOut(rec);
      const talkFirst = smallTalk(fixTypos(n));
      if (talkFirst && !/(عايز|عاوز|محتاج|ضيف|هات|بكام|سعر|العنوان|عنوانكم|مكانكم|التوصيل|الشحن|الدفع|ادفع|اطلب|موجود|متوفر|مقاس|الوان|خامه|ماركه|عروض|خصم)/.test(n)) {
        state.options = null; if (state.stage === 'ask_product') state.stage = 'idle'; state.lastIntent = 'smalltalk';
        return addMessage('bot', talkFirst);
      }
      const faq = faqAnswer(n);
      if (faq) {
        if (typeof faq === 'object') return addMessage('bot', faq.text, { link: faq.link });
        return addMessage('bot', faq);
      }
      if (state.lastIntent === 'track_order' && state.orderKey) return checkOrderStatus();
      const talk = smallTalk(fixTypos(n));
      if (talk && !/(عايز|عاوز|محتاج|ضيف|هات|بكام|سعر)/.test(n)) { state.options = null; if (state.stage === 'ask_product') state.stage = 'idle'; state.lastIntent = 'smalltalk'; return addMessage('bot', talk); }
      if (/(جرب تاني|حاول تاني|اعد المحاوله)/.test(n)) {
        if (state.preview) return confirmAndSubmit();
        return addMessage('bot', 'مفيش طلب جاهز للمحاولة دلوقتي. اكتب «اطلبلي» وأجهزهولك.');
      }

      /* ضمير راجع لآخر منتج */
      const pronoun = /^(اطلبها|اطلبه|هاتها|هاته|عايزها|عاوزها|عايزه|عاوزه|ضيفها|ضيفه|هاخدها|هاخده|اخدها|اخده|احجزها|احجزه|عايز دي|عايز ده|هات دي|هات ده)( لي| ليا)?$/.test(n);
      if (pronoun) {
        if (state.options && state.options.length > 1) {
          state.stage = 'ask_product';
          return addMessage('bot', 'في أكتر من واحد: ' + state.options.map((p, i) => (i + 1) + ') ' + p.name).join(' · ') + '\nاكتب الرقم أو اسم اللي تقصده.');
        }
        const pick = state.lastProduct || (state.options && state.options.length === 1 ? state.options[0] : null);
        if (!pick) return addMessage('bot', 'تقصد أنهي منتج؟ اكتب اسمه وأضيفه وأجهزلك الطلب.');
        return stageProduct(pick, 1);
      }

      /* سعر أو توفر */
      const priceAsk = /(بكام|بكم|سعر|سعره|كام تمن|تمن|تمنه|ثمن|عامل كام|عامله كام|تكلفته|كم سعر|ما سعر|كم ثمن|ما ثمن|price|how much|cost)/.test(fixTypos(n));
      const stockAsk = /(موجود|متوفر|عندكم|عندك|عندكوا|في منه|خلصان|لسه موجود|هل يوجد|هل يتوفر|هل لديكم|available|in stock)/.test(fixTypos(n));
      if ((priceAsk || stockAsk) && !/(ضيف|هات)/.test(n)) {
        const m = matchProduct(t, catalog());
        if (m.action === 'add') {
          state.lastProduct = m.product;
          logProductAsk(m.product);
          if (stockAsk && !priceAsk) {
            const stock = Number(m.product.stock);
            if (Number.isFinite(stock) && stock <= 0) return addMessage('bot', m.product.name + ' خلصان حاليًا للأسف. تحب أوريك بديل قريب منه؟');
            return addMessage('bot', 'أيوه، متوفر. ' + priceLine(m.product) + '. تحب أضيفه للسلة؟');
          }
          return addMessage('bot', priceLine(m.product) + '. تحب أضيفه للسلة ولا تدور على حاجة تانية؟', { products: cardsOf([m.product]), chips: [{ label: 'ضيفه للسلة', send: 'ضيفه' }, { label: 'بديل أرخص', send: 'بديل ارخص' }, { label: 'قارن بغيره', send: 'قارن بين ' + m.product.name + ' و' }] });
        }
        if (m.action === 'ask') {
          state.options = m.options; state.stage = 'ask_product'; state.pendingQty = 1; state.lastProduct = m.options[0];
          return addMessage('bot', 'في أكتر من اختيار قريب من اللي تقصده:\n' + m.options.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أو الاسم.', { products: cardsOf(m.options), chips: optionChips(m.options) });
        }
        if (state.lastProduct && tokens(t).filter(x => !QUERY_STOP.has(x)).length <= 1)
          return addMessage('bot', priceLine(state.lastProduct) + '. تحب أضيفه للسلة؟');
        if (m.near && m.near.length)
          return addMessage('bot', 'مش لاقي الاسم ده بالظبط، بس دي أقرب حاجة عندنا:\n' + m.near.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nواحد من دول؟ اكتب رقمه.');
        return addMessage('bot', 'تقصد سعر أنهي منتج؟ اكتب اسمه أو استخداماته، أو ابعت صورته على واتساب ' + waNumber() + ' وهنسعّرهولك من غير تخمين.');
      }

      /* طلب أو إضافة أو اسم منتج */
      const wantsOrder = /(اطلب|خلص|نفذ|اعمل الطلب|اكمل الطلب|تمام اطلب|اريد ان اطلب|اريد الطلب)/.test(n) && !/(ضيف|هات)/.test(n);
      const wantsAdd = /(ضيف|ضيفلي|اضف|هات|عايز|عاوز|محتاج|اشتري|بدور على|ادور على|اريد|ارغب|اود|احتاج|ابحث عن)/.test(n);
      if (wantsOrder && tokens(t).filter(x => !QUERY_STOP.has(x)).length === 0) return startOrderFlow();
      const m = matchProduct(t, catalog());
      if (m.action === 'ask') {
        state.stage = 'ask_product'; state.options = m.options; state.pendingQty = parseQty(t); state.lastProduct = m.options[0];
        return addMessage('bot', 'في أكتر من واحد ينفع:\n' + m.options.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أو اسم اللي تقصده.', { products: cardsOf(m.options), chips: optionChips(m.options) });
      }
      if (m.action === 'add') { state.lastProduct = m.product; logProductAsk(m.product); return stageProduct(m.product, parseQty(t)); }
      if (wantsOrder) return startOrderFlow();
      if (m.near && m.near.length) {
        state.options = m.near; state.stage = 'ask_product'; state.pendingQty = 1;
        return addMessage('bot', 'مش لاقي «' + t + '» بالاسم ده، بس دي أقرب حاجة عندنا:\n' + m.near.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب رقم اللي تقصده، أو ابعت صورته على واتساب ' + waNumber() + ' وهنسعّرهولك.', { products: cardsOf(m.near), chips: optionChips(m.near) });
      }
      if (wantsAdd)
        return addMessage('bot', 'خلينا نلاقيه: تقصد منتج لاستخدام إيه، وميزانيتك في حدود كام؟ أو ابعت صورته على واتساب ' + waNumber() + ' وهنقولك سعره ومتوفر ولا لأ من غير تخمين.');
      const aiOut = await aiBrainAnswer(n, t);
      if (aiOut) { state.unknownCount = 0; const m=addMessage('bot', aiOut, { chips: [{label:'قول نكتة',send:'قول نكتة'},{label:'منتجات المتجر',send:'منتجات'},{label:'التوصيل والدفع',send:'ما سعر الشحن؟'}] }); speakReply(aiOut); return m; }
      const fb = fallbackAnswer(t);
      trainingLog('unknown', t);
      state.unknownCount = (state.unknownCount || 0) + 1;
      addMessage('bot', fb.text, { link: fb.link, chips: fb.chips });
      if (state.unknownCount >= 2) { state.unknownCount = 0; return handoff(); }
      return;
    } catch (e) {
      addMessage('bot', 'حصلت مشكلة عندي ومقدرتش أكمل الرد. جرّب تاني، أو كلمنا على واتساب ' + waNumber() + '.');
    } finally {
      state.busy = false;
      state.lastHandleMs = Date.now() - handleStartedAt;
      try { saveMemory(); } catch (_) {}
    }
  }

  async function stageProduct(product, qty) {
    try {
      if (product.sizes && product.sizes.length && !state.size) {
        state.stage = 'ask_size'; state.pendingProduct = product; state.pendingQty = qty;
        return addMessage('bot', 'مقاسات ' + product.name + ': ' + product.sizes.join(' / ') + '. اختار مقاس.');
      }
      const ok = await assistantAdd(product, qty, { size: state.size, color: state.color });
      state.size = null;
      if (!ok) return addMessage('bot', 'مقدرتش أضيف ' + product.name + ' دلوقتي، يمكن خلص أو محتاج تختار مقاس. تحب أوريك بديل؟');
      state.preview = null; state.stage = 'idle'; state.lastProduct = product;
      const p = currentPreview();
      addMessage('bot', 'ضفت ' + product.name + ' × ' + qty + ' للسلة ✅' + (p ? '\nالإجمالي لحد دلوقتي: ' + deps.money(p.total) : '') + '\nاكتب «اطلبلي» نكمل، أو كمل تسوق براحتك.', { chips: [{ label: 'اطلبلي', send: 'اطلبلي' }, { label: 'اقترح مكمل', send: 'اقترح حاجه مكمله' }] });
    } catch (e) { addMessage('bot', 'مقدرتش أضيفه دلوقتي. جرّب تاني، أو ضيفه من صفحة المنتج.'); }
  }

  function startOrderFlow() {
    const p = currentPreview();
    if (!p) return addMessage('bot', 'السلة فاضية لسه. قولي اسم منتج أضيفهولك الأول.');
    state.stage = 'collect';
    const ask = [];
    if (!state.phone) ask.push('رقم التليفون');
    if (!state.address) ask.push('العنوان بالتفصيل (الشارع والعمارة والدور)');
    if (ask.length) return addMessage('bot', 'تمام. ابعتلي ' + ask.join(' و') + '، وبعدها أعرض عليك الطلب كامل للمراجعة قبل التنفيذ.');
    showPreview();
  }

  function showPreview() {
    const p = currentPreview();
    if (!p) return addMessage('bot', 'السلة فاضية لسه. قولي اسم منتج أضيفهولك.');
    state.preview = p; state.stage = 'confirm';
    addMessage('bot', previewText(p), { chips: [{ label: 'تمام، نفذ الطلب ✅', send: 'تمام' }, { label: 'إلغاء', send: 'الغاء' }] });
  }

  async function checkOrderStatus() {
    const key = state.orderKey;
    if (!key) return addMessage('bot', 'لسه مفيش طلب بدأته معايا. اكتب «اطلبلي» وأجهزهولك.');
    try {
      const found = await deps.lookupOrder(key);
      if (found && found.exists) return addMessage('bot', orderStatusText(found, key) + '\nمفيش داعي تعمل الطلب تاني.');
      return addMessage('bot', 'مش لاقي طلب مسجل بالرقم ' + key + ' لحد دلوقتي. اكتب «جرب تاني» وأنا أحاول أنفذه بنفس الرقم.');
    } catch (e) {
      return addMessage('bot', 'مش قادر أتحقق من حالة الطلب دلوقتي. جرّب «حالة الطلب» تاني بعد شوية، أو كلمنا على واتساب ' + waNumber() + '.');
    }
  }

  async function confirmAndSubmit() {
    const current = currentPreview(state.preview ? state.preview.createdAt : undefined);
    const check = confirmationState(state, current);
    if (!check.ok) {
      if (check.reason === 'changed') { state.preview = current; state.stage = 'confirm'; return addMessage('bot', 'السلة اتغيرت من آخر معاينة، فجهزتلك معاينة جديدة. راجعها:\n' + previewText(current)); }
      if (check.reason === 'phone_missing' || check.reason === 'address_missing') { state.stage = 'collect'; return addMessage('bot', 'قبل التنفيذ محتاج رقم تليفونك وعنوانك بالتفصيل (الشارع والعمارة والدور).'); }
      if (check.reason === 'cart_changed') return addMessage('bot', 'السلة اتغيرت. اكتب «اطلبلي» وأجهزلك معاينة جديدة.');
      if (check.reason === 'no_preview') {
        if (!cartLines().length) return addMessage('bot', 'السلة فاضية. قولي عايز تضيف إيه الأول.');
        return startOrderFlow();
      }
      return addMessage('bot', 'اكتب «اطلبلي» عشان أجهز المعاينة.');
    }
    addMessage('bot', 'تمام، بنفذ الطلب دلوقتي…');
    const orderKey = 'chat_' + check.preview.fingerprint;
    state.orderKey = orderKey;
    state.attempts = state.attempts || {};
    const previous = state.attempts[orderKey];
    let res;
    try {
      res = await Promise.race([
        assistantSubmit(check.preview),
        new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('TIMEOUT'), { code: 'UNKNOWN' })), 25000))
      ]);
      state.attempts[orderKey] = 'ok';
    } catch (err) {
      const code = String((err && (err.code || err.message)) || '');
      if (err && err.code === 'UNKNOWN') {
        state.attempts[orderKey] = 'unknown';
        addMessage('bot', 'الرد اتأخر، فمش متأكد لسه الطلب اتسجل ولا لأ. متقلقش، مش هيتكرر: رقمه ثابت ' + orderKey
          + '\nاكتب «حالة الطلب» أفحصهولك، أو «جرب تاني» أحاول بنفس الرقم.');
        return;
      }
      if (/permission-denied|already-exists/i.test(code)) {
        if (previous === 'unknown' || previous === 'ok') {
          state.orderId = orderKey;
          addMessage('bot', 'طلبك مسجل بالفعل برقمه ' + orderKey + ' ✅ ومفيش طلب جديد اتعمل.');
          return;
        }
        state.attempts[orderKey] = 'denied';
        addMessage('bot', 'مقدرتش أسجل الطلب من هنا، ومفيش طلب اتسجل. كلمنا على واتساب ' + waNumber() + ' ونكمله معاك على طول.');
        return;
      }
      throw err;
    }
    state.orderId = res.orderId; state.stage = 'done'; saveMemory();
    const summary = previewText(check.preview).replace(/\nلو كل ده صح.*$/, '');
    addMessage('bot', '🎉 تم تسجيل طلبك برقم ' + res.orderId + (res.existing ? ' (كان مسجل قبل كده، فمفيش طلب جديد).' : '.') + '\n' + summary + '\nاحتفظ برقم الطلب عشان تتابع بيه.');
    const wa = waLink(res.orderId, summary);
    if (wa) addMessage('bot', 'تقدر تبعت فاتورة الطلب لصاحب المتجر على واتساب:', { link: { href: wa, label: 'ابعت الفاتورة على واتساب' } });
    try { await deps.afterOrder(res.orderId, summary, check.preview); } catch (_) {}
    deps.toast && deps.toast('تم تسجيل الطلب');
  }

  async function handoff(opts) {
    const context = state.messages.slice(-12).map(m => (m.who === 'user' ? 'العميل: ' : 'المساعد: ') + m.text).join('\n');
    if (deps && deps.merged) {
      state.pendingHandoff = context;
      addMessage('bot', 'جهزت ملخص المحادثة لصاحب المتجر. اضغط إرسال وهيوصله هنا في نفس الدردشة، أو كلمه على واتساب ' + waNumber() + '.', { action: 'handoff', link: { href: waHref(''), label: 'افتح واتساب' } });
      return;
    }
    if (!opts || !opts.quiet) addMessage('bot', 'تمام، هجهز ملخص المحادثة لصاحب المتجر. مش هيتبعت غير لما تضغط إرسال بنفسك.');
    if (!listEl) { addMessage('bot', 'ولو تحب تكلمه على طول، واتساب المتجر ' + waNumber() + '.', { link: { href: waHref(''), label: 'افتح واتساب' } }); return; }
    const box = el('div', 'nca-handoff');
    const btn = el('button', 'nca-send', 'إرسال المحادثة لصاحب المتجر');
    btn.type = 'button';
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try { await handoffWrite(context); btn.textContent = 'اتبعتت ✓'; }
      catch (e) { btn.disabled = false; btn.textContent = 'مقدرتش أبعت، جرب تاني'; }
    });
    box.appendChild(btn);
    if (listEl) { listEl.appendChild(box); listEl.scrollTop = listEl.scrollHeight; }
    addMessage('bot', 'ولو تحب تكلمه على طول، واتساب المتجر ' + waNumber() + '.', { link: { href: waHref(''), label: 'افتح واتساب' } });
  }

  function collectFields(text, alreadyAdded) {
    if (state.stage !== 'collect') return false;
    const raw = String(text || '');
    if (isFollowUpNudge(norm(raw)) || /^(ماشي|يلا|حاضر|طيب)$/.test(norm(raw))) {
      addMessage('bot', 'حاضر، هكمله أنا على طول 🛒 ابعت بس ' + (!state.phone ? 'رقم تليفونك' : 'العنوان بالتفصيل') + '، وبعدها أعرض عليك الطلب كامل قبل التنفيذ.');
      return true;
    }
    const phone = (raw.match(/(?:\+?2?0?1\d{9})|(?:\d{8,15})/) || [])[0];
    if (phone && !state.phone) state.phone = phone.replace(/\D/g, '');
    const rest = raw.replace(phone || '', '').trim();
    if (!state.address && rest.length >= 5) state.address = rest;
    if (state.phone && state.address) { saveMemory(); showPreview(); return true; }
    addMessage('bot', !state.phone ? 'ابعت رقم تليفون صحيح أقدر أكلمك عليه، زي 01xxxxxxxxx.' : 'تمام، فاضل العنوان بالتفصيل: المنطقة والشارع والعمارة والدور.');
    return true;
  }

  function mount(options) {
    deps = options;
    const host = options && options.container ? options.container : null;
    const existing = document.getElementById('noorAssistantPanel');
    if (options && options.merged) {
      if (existing) existing.remove();
      root = null; listEl = null; inputEl = null;
      try { chatKey = 'noor_asst_thread_' + String((deps && deps.storeId && deps.storeId()) || ''); } catch (_) { chatKey = null; }
      if (!state.messages.length) {
        try {
          const saved = JSON.parse(localStorage.getItem(chatKey) || '[]');
          if (Array.isArray(saved)) state.messages = saved.filter(function (m) { return m && m.who && typeof m.text === 'string'; }).slice(-60);
        } catch (_) {}
      }
      state.open = true;
      loadMemory();
      try { syncRemoteMemory(); } catch (_) {}
      try { const rem = cartReminderCheck(); if (rem) addMessage('bot', rem); } catch (_) {}
      try { const alertHit = checkPriceAlerts(); if (alertHit) addMessage('bot', alertHit); } catch (_) {}
      try { if (typeof deps.onMessage === 'function') deps.onMessage(null); } catch (_) {}
      return;
    }
    if (existing) { existing.classList.add('open'); return; }
    try { chatKey = 'noor_asst_thread_' + String((deps && deps.storeId && deps.storeId()) || ''); } catch (_) { chatKey = null; }
    try {
      const saved = JSON.parse(localStorage.getItem(chatKey) || '[]');
      if (Array.isArray(saved)) state.messages = saved.filter(function (m) { return m && m.who && typeof m.text === 'string'; }).slice(-60);
    } catch (_) {}
    loadMemory();
    injectCss();
    root = el('div', 'nca');
    root.id = 'noorAssistantPanel';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'مساعد المتجر');
    root.innerHTML = '<div class="nca-head"><div><strong>مساعد المتجر</strong><small class="nca-sub">محادثة خاصة بينك وبين المتجر</small></div><button type="button" class="nca-close" aria-label="إغلاق">×</button></div>'
      + '<div class="nca-list" id="ncaList"></div>'
      + '<form class="nca-form"><input id="ncaInput" autocomplete="off" placeholder="اكتب طلبك…"><button type="submit">إرسال</button></form>';
    (host || document.body).appendChild(root);
    listEl = root.querySelector('#ncaList'); inputEl = root.querySelector('#ncaInput');
    root.querySelector('.nca-close').addEventListener('click', () => root.classList.remove('open'));
    root.querySelector('.nca-form').addEventListener('submit', ev => {
      ev.preventDefault();
      const v = inputEl.value; inputEl.value = '';
      if (!v.trim()) return;
      if (state.stage === 'collect' && !/^(الغاء|الغي|بلاش)$/.test(norm(v))) { addMessage('user', v); collectFields(v, true); }
      else handle(v);
    });
    if (state.messages.length) { state.messages.forEach(function (m) { if (listEl) listEl.appendChild(renderMessage(m)); }); if (listEl) listEl.scrollTop = listEl.scrollHeight; }
    else {
      const hour = cairoHour();
      const greet = hour >= 5 && hour < 12 ? 'صباح النور ☀️' : hour >= 17 || hour < 5 ? 'مساء النور 🌙' : 'أهلًا بيك 😊';
      addMessage('bot', greet + ' نورت متجر النور. اكتب اسم منتج أدورلك عليه، أو «اطلبلي» أجهزلك طلبك، أو دردش معايا في أي حاجة.');
    }
    root.classList.add('open');
    setTimeout(() => inputEl && inputEl.focus(), 200);
  }
  async function sendMerged(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    const reaction = assistantReaction(t);
    if (state.stage === 'collect' && !/^(الغاء|الغي|بلاش)$/.test(norm(t))) { await collectFields(t, true); return reaction; }
    await handle(t, { echoUser: false });
    return reaction;
  }
  async function sendHandoff() {
    const context = state.pendingHandoff || state.messages.slice(-12).map(m => (m.who === 'user' ? 'العميل: ' : 'المساعد: ') + m.text).join('\n');
    await handoffWrite(context);
    state.pendingHandoff = null;
    addMessage('bot', 'اتبعت الملخص لصاحب المتجر ✓ وهيرد عليك هنا في نفس الدردشة.');
  }
  async function imageMerged(meta) { const out = imageMetaAnswer(meta || {}); if (out.products && out.products.length) { state.options = out.products.map(c => catalog().find(p => String(p.id) === String(c.id))).filter(Boolean); state.stage = 'ask_product'; state.pendingQty = 1; } return replyOut(out); }
  window.NoorChatAssistant = { mount, sendMerged, imageMerged, sendHandoff, syncComplaints, reactionFor: assistantReaction, messages: () => state.messages.slice(), _test: { norm, matchProduct, parseQty, buildPreview, confirmationState, replyKind, smallTalk, faqAnswer, classifyIntent, helpRequestAnswer, contextAnswer, productAttrAnswer, recommendationAnswer, fallbackAnswer, assistantReaction, handle, state, francoToArabic, compareAnswer, categoryAnswer, cartAnswer, memoryAnswer, complaintTicket, complaintStatusAnswer, persistComplaintTicket, syncComplaints, saveMemory, loadMemory, generalAnswer, summarizeText, safeCalc, nextJoke, salesAnswer, complementAnswer, trainingLog, cartReminderCheck, emotionDetect, emotionAnswer, spamCheck, welcomeAbLog, logProductAsk, smallTalkMatch, isFollowUpNudge, quickButtonAnswer, conversationSummary, linkOrOrderAnswer, reservationAnswer, analyzeImageMeta, imageAnswer, imageMetaAnswer, showProductAnswer, productLinkOut, naturalConversationAnswer, nearestColorName, translateAnswer, identityAnswer, wantsHuman, descriptiveSearchAnswer, learnedReplyAnswer, bundleAnswer, internetAnswer, isStoreQuestion, studyAnswer, sensitiveTopic, looksGeneralQuestion, wikiQuery, fetchWikiSummary, rankProduct, trackSeen, applyMemory, memoryObject, syncRemoteMemory, compareDetailLine, compareScore, pickerAnswer, pickerResults, pickerUseFromText, occasionBundleAnswer, priceAlertAnswer, checkPriceAlerts, orderStatusText, generalDeeperAnswer, gameGuessAnswer, phase13Answer, phase14Answer, phase15SecurityAnswer, phase16Answer, hesitationAnswer, packCountOf, contextTrailPush, rememberLastProducts, aiBrainAnswer, phoneControlAnswer, timeDateAnswer, weatherAnswer, setDeps: d => { deps = d; } } };
})();
