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
    ['سرير','مرتبه'], ['مخده','وساده'], ['شامبو','صابون'], ['فرشه','فرشاة'], ['مشط','فرشه شعر']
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
  const QUERY_STOP = new Set(('ضيف ضيفلي اضف هات عايز عاوز محتاج بدور ادور على علي عندك عندكم فيه هل لو سمحت من فضلك كام سعر بكام تمن اطلب اشتري لي ليا السله سلة منتج حاجه حاجة ايه هو هي ده دي اللي في و او يا استاذ من فضلكم موجود متوفر عندي عايزه عاوزه محتاجه').split(' ').map(norm));
  function matchProduct(text, catalog) {
    const q = tokens(text).filter(t => t.length > 1 && !QUERY_STOP.has(t) && !/^\d+$/.test(t));
    if (!q.length) return { action: 'none', near: [] };
    const scored = (catalog || []).map(p => {
      const nameT = tokens(p.name), otherT = tokens([p.category, p.badge].filter(Boolean).join(' '));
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
  const SOCIAL_REPLIES = ['دايمًا يا رب 😊 تحب أساعدك تدور على حاجة معينة؟', 'تمام كده، نورتنا. بتدور على منتج معين ولا أوريك أقسام المتجر؟', 'الحمد لله. قولي أقدر أساعدك في إيه النهارده؟'];
  const SMALL_TALK = [
    { kind: 'greeting', test: /^(السلام عليكم|سلام عليكم|وعليكم السلام|السلام)/, replies: ['وعليكم السلام ورحمة الله 🌙 نورت متجر النور، أقدر أساعدك في إيه؟', 'وعليكم السلام، أهلًا بيك. بتدور على حاجة معينة؟'] },
    { kind: 'greeting', test: /^(اهلا|هلا|هاي|hi|hello|مرحبا)/, replies: ['أهلًا بيك في متجر النور 😊 تحت أمرك، بتدور على إيه؟', 'أهلًا وسهلًا، نورتنا. أقدر أساعدك إزاي؟'] },
    { kind: 'greeting', test: /(صباح الخير|صباح النور|صباح الفل)/, replies: ['صباح النور ☀️ أقدر أساعدك في إيه؟', 'صباح الفل، نورت المتجر.'] },
    { kind: 'greeting', test: /(مساء الخير|مساء النور|مساء الفل)/, replies: ['مساء النور 🌙 أقدر أساعدك في إيه؟', 'مساء الفل، نورت المتجر.'] },
    { kind: 'howareyou', test: /(عامل ايه|عامله ايه|ازيك|اخبارك|ازاي حالك|عاملين ايه|اخباركم)/, replies: ['الحمد لله تمام، إنت عامل إيه؟ 😊', 'كل حاجة تمام الحمد لله، أخبارك إنت؟'] },
    { kind: 'thanks', test: /(شكرا|متشكر|ميرسي|تسلم|thanks|جزاك الله)/, replies: ['العفو، تحت أمرك في أي وقت 😊', 'لا شكر على واجب، نورتنا.', 'تسلم إنت، لو احتجت حاجة أنا موجود.'] },
    { kind: 'bye', test: /^(باي|مع السلامه|سلام|bye|تصبح على خير)/, replies: ['في رعاية الله 👋 نورت المتجر.', 'سلام، ولو احتجت حاجة إحنا موجودين كل يوم لحد 11 بالليل.'] },
    { kind: 'who', test: /(انت مين|مين حضرتك|اسمك ايه|انت روبوت|انت انسان)/, replies: ['أنا مساعد متجر النور هنا في الموقع: أقدر أدورلك على منتج، أقولك سعره، أضيفه للسلة وأجهز طلبك. ولو عايز صاحب المتجر نفسه، واتساب ' + STORE_FACTS.whatsapp + '.'] },
    { kind: 'social', test: /^(كويس|كويسه|تمام|الحمد لله|تمام الحمد لله|ماشي|اوك|اوكي|حاضر|طيب|جميل|حلو|ممتاز|بخير|زي الفل|عال العال|ok|okay)( الحمد لله)?$/, replies: SOCIAL_REPLIES },
    { kind: 'social', test: /(انا كويس|انا تمام|بخير الحمد لله|تمام الحمد لله|كويس الحمد لله)/, replies: SOCIAL_REPLIES },
    { kind: 'decline', test: /^(مش عايز|مش عايزه|لا شكرا|مش محتاج|مش دلوقتي)$/, replies: ['تمام، براحتك خالص 😊 أنا موجود لو احتجت حاجة.'] }
  ];
  let smallTalkTurn = 0;
  function smallTalk(n) {
    for (const item of SMALL_TALK) {
      if (item.test.test(n)) return item.replies[smallTalkTurn++ % item.replies.length];
    }
    return null;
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
  const state = { open: false, busy: false, stage: 'idle', preview: null, options: null, orderId: null, messages: [], reactions: {}, lastProduct: null };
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
    const m = { id: 'm' + (state.messages.length + 1) + '-' + Date.now().toString(36), who, text, link: (opts && opts.link) || null };
    state.messages.push(m);
    saveThread();
    if (listEl) { listEl.appendChild(renderMessage(m)); listEl.scrollTop = listEl.scrollHeight; }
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

  function catalog() { try { return (deps.catalog() || []).filter(p => p.active !== false && p.hidden !== true); } catch (_) { return []; } }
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
      'الشحن: ' + (p.shippingFee ? money(p.shippingFee) : 'مجاني'),
      'الإجمالي: ' + money(p.total),
      'الاسم: ' + (p.name || '—'), 'التليفون: ' + p.phone, 'العنوان: ' + p.address,
      'الدفع: ' + (p.paymentMethod === 'vodafone_cash' ? 'تحويل' : 'عند الاستلام'),
      'لو كل ده صح اكتب «تمام» وأنا أنفذ الطلب.'].join('\n');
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
    if (zone) return 'التوصيل لـ' + zone.name + ' بـ ' + deps.money(zone.fee || 0) + '. تحب أجهزلك طلب؟';
    if (zones.length) return 'رسوم التوصيل حسب المنطقة:\n' + zones.map(z => '• ' + z.name + ': ' + deps.money(z.fee || 0)).join('\n') + '\nإنت منين وأنا أقولك بالظبط؟';
    const named = STORE_FACTS.fees.find(([name]) => n.includes(norm(name.replace('داخل ', ''))));
    if (named) return 'التوصيل لـ' + named[0] + ' بـ ' + deps.money(named[1]) + '، والتوصيل مجاني للطلبات اللي حوالين 1000 جنيه. تحب أجهزلك طلب؟';
    return 'رسوم التوصيل: ' + STORE_FACTS.fees.map(([name, fee]) => name + ' ' + deps.money(fee)).join('، ') + '، ومجاني للطلبات اللي حوالين 1000 جنيه. إنت منين؟';
  }
  function faqAnswer(n) {
    const st = (() => { try { return deps.storeSettings() || {}; } catch (_) { return {}; } })();
    if (/(العنوان|عنوانكم|مكانكم|فين المحل|فين المتجر|ازاي اوصل|اوصل ازاي|الفرع فين)/.test(n))
      return 'إحنا في ' + STORE_FACTS.address + '، وشغالين ' + STORE_FACTS.hours + '. ولو تحب تطلب أونلاين ويوصلك لحد البيت، أنا أجهزلك الطلب من هنا.';
    if (/(مواعيد|بتفتحوا|بتقفلوا|شغالين لحد|فاتحين|الساعه كام بت|امتى بتفتح|امتى بتقفل)/.test(n))
      return 'شغالين ' + STORE_FACTS.hours + '، كل أيام الأسبوع.';
    if (/(تسعير|اسعر|سعر صوره|ابعت صوره|ابعتلك صوره|عندي صوره)/.test(n))
      return { text: 'ابعت صورة المنتج على واتساب ' + waNumber() + ' وهنقولك سعره ومتوفر ولا لأ 📷', link: { href: waHref('عايز أسعّر منتج، هبعت صورته'), label: 'ابعت الصورة على واتساب' } };
    if (/(استبدال|استرجاع|ارجاع|ارجع المنتج|سياسه الارجاع)/.test(n))
      return st.returnPolicy ? String(st.returnPolicy) : 'موضوع الاستبدال بيتم بالتنسيق مع صاحب المتجر على واتساب ' + waNumber() + '، ابعتله تفاصيل المنتج وهو هيظبطهالك.';
    if (/(الدفع|ادفع|فودافون كاش|انستاباي|عند الاستلام|كاش|فيزا)/.test(n))
      return 'الدفع عند الاستلام كاش، أو فودافون كاش لو تحب تحوّل. إيه اللي يناسبك أكتر؟';
    if (/(التوصيل|الشحن|توصيل|شحن|بيوصل|هيوصل)/.test(n)) {
      if (/(امتى|مده|قد ايه|يوم|ساعه|وقت)/.test(n) && !/(بكام|كام|سعر|رسوم)/.test(n))
        return 'معاد التوصيل بيتأكد مع صاحب المتجر بعد ما الطلب يتسجل، عشان يبقى المعاد مضبوط على حسب منطقتك. تحب أجهزلك الطلب؟';
      return shippingAnswer(n);
    }
    if (/(رقم|واتساب|تليفون|موبايل|اتصل)/.test(n) && /(ايه|كام|رقمكم|للتواصل|واتساب)/.test(n))
      return { text: 'واتساب المتجر ' + waNumber() + '، كلمنا في أي وقت ' + STORE_FACTS.hours + '.', link: { href: waHref(''), label: 'افتح واتساب' } };
    return null;
  }
  function isComplaint(n) {
    return /(شكوى|زعلان|مشكله|غلط|مكسور|تالف|اتاخر|تاخير|وحش|سيء|مش راضي|عايز ارجع|المنتج وصل)/.test(n);
  }
  function wantsHuman(n) {
    return /(عايز|عاوز|محتاج|ابعتلي|كلمني|اتكلم|اوصلني).*(حد|موظف|صاحب المتجر|خدمه العملاء|انسان|بشري)/.test(n)
      || /^(موظف|بشري|حد من الفريق|صاحب المتجر)$/.test(n);
  }

  async function handle(text) {
    const t = String(text || '').trim();
    if (!t) return;
    addMessage('user', t);
    const n = norm(t);
    if (state.busy) { addMessage('bot', 'لحظة واحدة، بخلص اللي قبله.'); return; }
    state.busy = true;
    try {
      /* سياق الاختيارات والمقاسات أولًا */
      if (state.stage === 'ask_size' && state.pendingProduct) {
        const sizes = state.pendingProduct.sizes || [];
        const pick = sizes.find(s => norm(s) === n || n.split(' ').indexOf(norm(s)) !== -1);
        if (pick) { const prod = state.pendingProduct; state.pendingProduct = null; state.stage = 'idle'; state.size = pick; return stageProduct(prod, state.pendingQty || 1); }
        if (!wantsHuman(n) && !faqAnswer(n)) return addMessage('bot', 'اختار مقاس من: ' + sizes.join(' / '));
        state.pendingProduct = null; state.stage = 'idle';
      }
      if (state.stage === 'ask_product' && state.options) {
        const byNumber = /^[1-4]$/.test(n) ? state.options[Number(n) - 1] : null;
        const pick = byNumber || state.options.find(p => norm(p.name) === n || tokens(p.name).every(x => n.includes(x)));
        if (pick) { state.options = null; state.stage = 'idle'; state.lastProduct = pick; return stageProduct(pick, state.pendingQty || 1); }
        if (/(بكام|سعر|كام)/.test(n)) {
          return addMessage('bot', state.options.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أو اسم اللي تقصده.');
        }
        if (!smallTalk(n) && !faqAnswer(n) && !wantsHuman(n)) {
          state.options = null; state.stage = 'idle';
          addMessage('bot', 'تمام، هدور في كل المتجر على اللي كتبته.');
        }
      }
      if (state.stage === 'collect' && !wantsHuman(n) && !isComplaint(n) && !/^(الغاء|الغي|بلاش|مش عايز)$/.test(n)) {
        return collectFields(t, true);
      }

      /* إنسان أو شكوى */
      if (isComplaint(n)) {
        addMessage('bot', 'أنا آسف جدًا على اللي حصل 🙏 دي حاجة صاحب المتجر لازم يشوفها بنفسه، هجهزله ملخص المحادثة دلوقتي.');
        return handoff();
      }
      if (wantsHuman(n)) return handoff();

      /* تأكيد أو إلغاء: بس لما في معاينة طلب فعلًا */
      const hasPreview = state.stage === 'confirm' && !!state.preview;
      if (hasPreview && replyKind(n) === 'yes') return confirmAndSubmit();
      if ((hasPreview || state.stage === 'collect') && /^(لا|لأ|الغاء|الغي|بلاش|مش عايز|استني)$/.test(n)) {
        state.preview = null; state.stage = 'idle';
        return addMessage('bot', 'تمام، لغيت الطلب. السلة زي ما هي، قولي لو عايز تعديل.');
      }

      /* كلام عادي وأسئلة عامة قبل أي بحث منتج */
      const talk = smallTalk(n);
      if (talk && !/(عايز|عاوز|محتاج|ضيف|هات|بكام|سعر)/.test(n)) { state.options = null; if (state.stage === 'ask_product') state.stage = 'idle'; return addMessage('bot', talk); }
      const faq = faqAnswer(n);
      if (faq) {
        if (typeof faq === 'object') return addMessage('bot', faq.text, { link: faq.link });
        return addMessage('bot', faq);
      }
      if (/(حاله الطلب|اتسجل|وصل الطلب)/.test(n) || /^(حاله)$/.test(n)) return checkOrderStatus();
      if (/(جرب تاني|حاول تاني|اعد المحاوله)/.test(n)) {
        if (state.preview) return confirmAndSubmit();
        return addMessage('bot', 'مفيش طلب جاهز أحاول بيه. اكتب «اطلبلي».');
      }

      /* ضمير راجع لآخر منتج */
      const pronoun = /^(اطلبها|اطلبه|هاتها|هاته|عايزها|عاوزها|عايزه|عاوزه|ضيفها|ضيفه)( لي| ليا)?$/.test(n);
      if (pronoun) {
        if (state.options && state.options.length > 1) {
          state.stage = 'ask_product';
          return addMessage('bot', 'في أكتر من واحد: ' + state.options.map((p, i) => (i + 1) + ') ' + p.name).join(' · ') + '\nاكتب الرقم أو اسم اللي تقصده.');
        }
        const pick = state.lastProduct || (state.options && state.options.length === 1 ? state.options[0] : null);
        if (!pick) return addMessage('bot', 'تقصد أنهي منتج؟ اكتب اسمه وأنا أضيفه وأجهّز الطلب.');
        return stageProduct(pick, 1);
      }

      /* سعر أو توفر */
      const priceAsk = /(بكام|سعر|كام تمن|تمن|ثمن)/.test(n);
      const stockAsk = /(موجود|متوفر|عندكم|عندك)/.test(n);
      if ((priceAsk || stockAsk) && !/(ضيف|هات)/.test(n)) {
        const m = matchProduct(t, catalog());
        if (m.action === 'add') {
          state.lastProduct = m.product;
          if (stockAsk && !priceAsk) {
            const stock = Number(m.product.stock);
            if (Number.isFinite(stock) && stock <= 0) return addMessage('bot', m.product.name + ' خلصان حاليًا للأسف. تحب أقترحلك بديل قريب؟');
            return addMessage('bot', 'أيوه، ' + priceLine(m.product) + '. تحب أضيفه للسلة؟');
          }
          return addMessage('bot', priceLine(m.product) + '. تحب أضيفه للسلة ولا تدور على حاجة تانية؟');
        }
        if (m.action === 'ask') {
          state.options = m.options; state.stage = 'ask_product'; state.pendingQty = 1; state.lastProduct = m.options[0];
          return addMessage('bot', 'في أكتر من واحد قريب من اللي تقصده:\n' + m.options.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أو الاسم.');
        }
        if (state.lastProduct && tokens(t).filter(x => !QUERY_STOP.has(x)).length <= 1)
          return addMessage('bot', priceLine(state.lastProduct) + '. تحب أضيفه للسلة؟');
        if (m.near && m.near.length)
          return addMessage('bot', 'مش لاقي الاسم ده بالظبط، بس أقرب حاجة عندنا:\n' + m.near.map(p => '• ' + priceLine(p)).join('\n') + '\nواحد من دول اللي تقصده؟');
        return addMessage('bot', 'تقصد سعر أنهي منتج؟ اكتب اسمه، أو ابعت صورته على واتساب ' + waNumber() + ' وهنسعّرهولك.');
      }

      /* طلب أو إضافة أو اسم منتج */
      const wantsOrder = /(اطلب|خلص|نفذ|اعمل الطلب|اكمل الطلب|تمام اطلب)/.test(n) && !/(ضيف|هات)/.test(n);
      const wantsAdd = /(ضيف|ضيفلي|اضف|هات|عايز|عاوز|محتاج|اشتري|بدور على|ادور على)/.test(n);
      if (wantsOrder && tokens(t).filter(x => !QUERY_STOP.has(x)).length === 0) return startOrderFlow();
      const m = matchProduct(t, catalog());
      if (m.action === 'ask') {
        state.stage = 'ask_product'; state.options = m.options; state.pendingQty = parseQty(t); state.lastProduct = m.options[0];
        return addMessage('bot', 'في أكتر من واحد ينفع:\n' + m.options.map((p, i) => (i + 1) + ') ' + priceLine(p)).join('\n') + '\nاكتب الرقم أو اسم اللي تقصده.');
      }
      if (m.action === 'add') { state.lastProduct = m.product; return stageProduct(m.product, parseQty(t)); }
      if (wantsOrder) return startOrderFlow();
      if (m.near && m.near.length)
        return addMessage('bot', 'مش لاقي «' + t + '» بالاسم ده، بس أقرب حاجة عندنا:\n' + m.near.map(p => '• ' + priceLine(p)).join('\n') + '\nواحد من دول؟ ولا ابعت صورة اللي تقصده على واتساب ' + waNumber() + ' وهنسعّرهولك.');
      if (wantsAdd || t.split(/\s+/).length >= 3)
        return addMessage('bot', 'مش لاقي المنتج ده عندنا بالاسم ده 🤔 جرّب تكتب اسمه بطريقة تانية، أو ابعت صورته على واتساب ' + waNumber() + ' وهنقولك سعره ومتوفر ولا لأ.');
      return addMessage('bot', 'تمام 😊 تحب أدورلك على منتج معين؟ اكتب اسمه، أو اسألني عن العنوان والتوصيل والدفع.');
    } catch (e) {
      addMessage('bot', 'حصلت مشكلة: ' + String((e && (e.message || e.code)) || e).slice(0, 120));
    } finally {
      state.busy = false;
    }
  }

  async function stageProduct(product, qty) {
    try {
      if (product.sizes && product.sizes.length && !state.size) {
        state.stage = 'ask_size'; state.pendingProduct = product; state.pendingQty = qty;
        return addMessage('bot', 'المقاسات المتاحة: ' + product.sizes.join(' / ') + '. اكتب المقاس.');
      }
      const ok = await assistantAdd(product, qty, { size: state.size, color: state.color });
      state.size = null;
      if (!ok) return addMessage('bot', 'مقدرتش أضيفه، يمكن المخزون خلص أو محتاج مقاس.');
      state.preview = null; state.stage = 'idle'; state.lastProduct = product;
      const p = currentPreview();
      addMessage('bot', 'ضفت ' + product.name + ' × ' + qty + ' للسلة.' + (p ? '\nالإجمالي الحالي: ' + deps.money(p.total) : ''));
    } catch (e) { addMessage('bot', 'مقدرتش أضيفه: ' + String((e && e.message) || e).slice(0, 90)); }
  }

  function startOrderFlow() {
    const p = currentPreview();
    if (!p) return addMessage('bot', 'السلة فاضية. قولي عايز تضيف إيه الأول.');
    state.stage = 'collect';
    const ask = [];
    if (!state.phone) ask.push('رقم التليفون');
    if (!state.address) ask.push('العنوان بالتفصيل (الشارع والعمارة والدور)');
    if (ask.length) return addMessage('bot', 'تمام. محتاج ' + ask.join(' و') + '، وبعدها أعرض عليك الطلب كامل قبل ما يتنفذ.');
    showPreview();
  }

  function showPreview() {
    const p = currentPreview();
    if (!p) return addMessage('bot', 'السلة فاضية.');
    state.preview = p; state.stage = 'confirm';
    addMessage('bot', previewText(p));
  }

  async function checkOrderStatus() {
    const key = state.orderKey;
    if (!key) return addMessage('bot', 'لسه مفيش طلب بدأته. اكتب «اطلبلي» الأول.');
    try {
      const found = await deps.lookupOrder(key);
      if (found && found.exists) return addMessage('bot', 'الطلب مسجل فعلًا برقم ' + key + '. مفيش داعي تعمله تاني.');
      return addMessage('bot', 'مفيش طلب مسجل بالرقم ' + key + ' لحد دلوقتي. تقدر تكتب «جرب تاني» وأنا أنفذه.');
    } catch (e) {
      return addMessage('bot', 'مش قادر أتحقق من حالة الطلب دلوقتي (' + String((e && (e.code || e.message)) || e).slice(0, 60) + '). جرّب «جرب تاني» أو كلّم صاحب المتجر.');
    }
  }

  async function confirmAndSubmit() {
    const current = currentPreview(state.preview ? state.preview.createdAt : undefined);
    const check = confirmationState(state, current);
    if (!check.ok) {
      if (check.reason === 'changed') { state.preview = current; state.stage = 'confirm'; return addMessage('bot', 'السلة أو الإجمالي اتغير، فده طلب جديد. راجعه:\n' + previewText(current)); }
      if (check.reason === 'phone_missing' || check.reason === 'address_missing') { state.stage = 'collect'; return addMessage('bot', 'محتاج رقم التليفون والعنوان بالتفصيل قبل التنفيذ.'); }
      if (check.reason === 'cart_changed') return addMessage('bot', 'السلة اتغيرت. اكتب «اطلبلي» تاني عشان أجهز معاينة جديدة.');
      if (check.reason === 'no_preview') {
        if (!cartLines().length) return addMessage('bot', 'السلة فاضية. قولي عايز تضيف إيه الأول.');
        return startOrderFlow();
      }
      return addMessage('bot', 'اكتب «اطلبلي» عشان أجهز المعاينة.');
    }
    addMessage('bot', 'بنفذ الطلب…');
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
        addMessage('bot', 'الرد اتأخر، ومش متأكد من هنا إذا الطلب اتسجل ولا لأ. الطلب مش هيتكرر لو حاولت تاني، لأن رقمه ثابت: ' + orderKey
          + '\nاكتب «حالة الطلب» وأنا أفحصه، أو «جرب تاني» وأنا أحاول بنفس الرقم.');
        return;
      }
      if (/permission-denied|already-exists/i.test(code)) {
        if (previous === 'unknown' || previous === 'ok') {
          state.orderId = orderKey;
          addMessage('bot', 'المتجر رفض يكتب الطلب تاني لأن الرقم ده متسجل عندك بالفعل. يبقى الطلب رقم ' + orderKey + ' محفوظ، ومفيش طلب جديد.');
          return;
        }
        state.attempts[orderKey] = 'denied';
        addMessage('bot', 'المتجر رفض تسجيل الطلب (صلاحية غير كافية). مفيش طلب اتسجل، وكلّم صاحب المتجر لو الموضوع اتكرر.');
        return;
      }
      throw err;
    }
    state.orderId = res.orderId; state.stage = 'done';
    const summary = previewText(check.preview).replace(/\nلو كل ده صح.*$/, '');
    addMessage('bot', 'تم تسجيل الطلب رقم ' + res.orderId + (res.existing ? ' (كان متسجل قبل كده، مفيش طلب جديد).' : '.') + '\n' + summary);
    const wa = waLink(res.orderId, summary);
    if (wa) addMessage('bot', 'الفاتورة جاهزة. تقدر تبعتها لصاحب المتجر من واتساب بتاعتك:', { link: { href: wa, label: 'ابعت الفاتورة على واتساب' } });
    try { await deps.afterOrder(res.orderId, summary, check.preview); } catch (_) {}
    deps.toast && deps.toast('تم تسجيل الطلب');
  }

  async function handoff() {
    const context = state.messages.slice(-12).map(m => (m.who === 'user' ? 'العميل: ' : 'المساعد: ') + m.text).join('\n');
    addMessage('bot', 'تمام، هجهز ملخص المحادثة لصاحب المتجر. مش هيتبعت غير لما تضغط إرسال بنفسك.');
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
    const phone = (raw.match(/(?:\+?2?0?1\d{9})|(?:\d{8,15})/) || [])[0];
    if (phone && !state.phone) state.phone = phone.replace(/\D/g, '');
    const rest = raw.replace(phone || '', '').trim();
    if (!state.address && rest.length >= 5) state.address = rest;
    if (state.phone && state.address) { showPreview(); return true; }
    addMessage('bot', !state.phone ? 'محتاج رقم تليفون صحيح.' : 'محتاج العنوان بالتفصيل (الشارع والعمارة والدور).');
    return true;
  }

  function mount(options) {
    deps = options;
    const host = options && options.container ? options.container : null;
    const existing = document.getElementById('noorAssistantPanel');
    if (existing) { existing.classList.add('open'); return; }
    try { chatKey = 'noor_asst_thread_' + String((deps && deps.storeId && deps.storeId()) || ''); } catch (_) { chatKey = null; }
    try {
      const saved = JSON.parse(localStorage.getItem(chatKey) || '[]');
      if (Array.isArray(saved)) state.messages = saved.filter(function (m) { return m && m.who && typeof m.text === 'string'; }).slice(-60);
    } catch (_) {}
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
    else addMessage('bot', 'أهلًا بيك في متجر النور. أقدر أضيف للسلة وأجهز طلبك. اكتب مثلًا «ضيفلي في السلة …» أو «اطلبلي».');
    root.classList.add('open');
    setTimeout(() => inputEl && inputEl.focus(), 200);
  }
  window.NoorChatAssistant = { mount, _test: { norm, matchProduct, parseQty, buildPreview, confirmationState, replyKind, smallTalk, faqAnswer, handle, state, setDeps: d => { deps = d; } } };
})();
