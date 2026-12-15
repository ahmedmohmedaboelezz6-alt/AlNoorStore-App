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

  function matchProduct(text, catalog) {
    const stop = /^(ضيف|ضيفلي|اضف|أضف|هات|عايز|عاوز|محتاج|من|في|السله|سله|لي|لو|سمحت|كام|سعر|بكام|اطلب|أطلب|ليا)$/;
    const q = tokens(text).filter(t => t.length > 1 && !stop.test(t));
    if (!q.length) return { action: 'none' };
    const scored = (catalog || []).map(p => {
      const hay = tokens([p.name, p.category, p.badge].filter(Boolean).join(' '));
      let hits = 0;
      q.forEach(t => {
        if (hay.includes(t)) hits += 1;
        else if (hay.some(h => h.indexOf(t) === 0 || t.indexOf(h) === 0)) hits += 0.6;
      });
      return { product: p, score: hay.length ? hits / q.length : 0 };
    }).filter(r => r.score >= 0.5).sort((a, b) => b.score - a.score);
    if (!scored.length) return { action: 'none' };
    if (scored[1] && Math.abs(scored[0].score - scored[1].score) < 0.01)
      return { action: 'ask', options: scored.slice(0, 4).map(r => r.product) };
    return { action: 'add', product: scored[0].product };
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
  const SMALL_TALK = [
    { test: /^(السلام عليكم|سلام عليكم|السلام)/, replies: ['وعليكم السلام ورحمة الله', 'وعليكم السلام، نورت المتجر'] },
    { test: /^(اهلا|أهلا|هلا|هاي|hi|hello)/, replies: ['أهلًا بيك', 'أهلًا وسهلًا، تحت أمرك'] },
    { test: /(صباح الخير|صباح النور)/, replies: ['صباح النور', 'صباح الفل'] },
    { test: /(مساء الخير|مساء النور)/, replies: ['مساء النور', 'مساء الفل'] },
    { test: /(عامل ايه|عامله ايه|ازيك|إزيك|اخبارك|أخبارك|ازاي حالك)/, replies: ['الحمد لله تمام، إنت عامل إيه؟', 'كل حاجة تمام الحمد لله، أخبارك إنت؟'] },
    { test: /(شكرا|شكرًا|متشكر|ميرسي|thanks)/, replies: ['العفو، تحت أمرك في أي وقت', 'لا شكر على واجب'] },
    { test: /^(باي|سلام|مع السلامه|مع السلامة|bye)/, replies: ['في رعاية الله', 'سلام، ونورت المتجر'] },
    { test: /(انت مين|إنت مين|مين حضرتك|اسمك ايه|اسمك إيه)/, replies: ['أنا مساعد المتجر، بضيف للسلة وبجهّز طلبك', 'أنا المساعد بتاع المتجر، أقدر أساعدك تختار وتطلب'] },
    { test: /(الحمد لله|تمام الحمد لله)/, replies: ['دائمًا إن شاء الله، تحب أساعدك في حاجة؟'] },
    { test: /(مش عايز|مش عايزه|بلاش|لا شكرا)/, replies: ['تمام، أنا موجود لو احتجت حاجة'] }
  ];
  let smallTalkTurn = 0;
  function smallTalk(n) {
    for (const item of SMALL_TALK) {
      if (item.test.test(n)) {
        const reply = item.replies[smallTalkTurn++ % item.replies.length];
        return reply;
      }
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

  async function handle(text) {
    const t = String(text || '').trim();
    if (!t) return;
    addMessage('user', t);
    const n = norm(t);
    if (state.busy) { addMessage('bot', 'لحظة واحدة، بخلص اللي قبله.'); return; }
    state.busy = true;
    try {
      const pronoun = /^(اطلبها|اطلبه|اطلبيه|اطلبوها|اطلبها لي|اطلبها ليا|اطلبليها|هاتها|هاته|هاتيه|عايزها|عاوزها|عايزه|عاوزه)( لي| ليا)?$/.test(n);
      if (pronoun) {
        if (state.options && state.options.length > 1) {
          state.stage = 'ask_product';
          return addMessage('bot', 'في أكتر من واحد: ' + state.options.map((p, i) => (i + 1) + ') ' + p.name).join(' · ') + '\nاكتب اسم اللي تقصده.');
        }
        const pick = state.lastProduct || (state.options && state.options.length === 1 ? state.options[0] : null);
        if (!pick) return addMessage('bot', 'تقصد أنهي منتج؟ اكتب اسمه وأنا أضيفه وأجهّز الطلب.');
        const added = await assistantAdd(pick, 1, { size: state.size || undefined, color: state.color || undefined });
        if (!added) return addMessage('bot', pick.name + ' محتاج مقاس أو الكمية مش متاحة. اكتب المقاس المطلوب.');
        state.lastProduct = pick; state.preview = null; state.stage = 'idle';
        addMessage('bot', 'ضفت ' + pick.name + ' للسلة.');
        return startOrderFlow();
      }
      if (state.stage === 'ask_size' && state.pendingProduct) {
        const sizes = state.pendingProduct.sizes || [];
        const pick = sizes.find(s => norm(s) === n || n.split(' ').indexOf(norm(s)) !== -1);
        if (pick) { const prod = state.pendingProduct; state.pendingProduct = null; state.stage = 'idle'; state.size = pick; return stageProduct(prod, state.pendingQty || 1); }
        return addMessage('bot', 'اختار مقاس من: ' + sizes.join(' / '));
      }
      if (state.stage === 'ask_product' && state.options) {
        const pick = state.options.find(p => norm(p.name) === n || tokens(p.name).every(x => n.includes(x)));
        if (pick) { state.options = null; state.stage = 'idle'; return stageProduct(pick, state.pendingQty || 1); }
        state.options = null; state.stage = 'idle';
        addMessage('bot', 'مفيش واحد منهم بالاسم ده، بدور في كل المتجر.');
      }
      if (/(عايز|عاوز|محتاج|ابعتلي|كلمني|اتكلم).*(حد|حدا|موظف|صاحب المتجر|خدمه العملاء)/.test(n) || /(موظف|بشري|حد من الفريق)/.test(n)) {
        return handoff();
      }
      if (/^(تمام|ايوه|اكد|اكدلي|ماشي|اطلب|أطلب|يلا|موافق|confirm|yes)$/.test(n) || replyKind(n) === 'yes') {
        return confirmAndSubmit();
      }
      if (replyKind(n) === 'no') { state.preview = null; state.stage = 'idle'; addMessage('bot', 'تمام، لغيت الطلب. السلة زي ما هي، قولي لو عايز تعديل.'); return; }
      if (state.stage === 'idle' && !state.preview) { const talk = smallTalk(n); if (talk) return addMessage('bot', talk); }
      if (/(حاله الطلب|حالة الطلب|اتسجل|وصل الطلب)/.test(n) || /^(حاله|حالة)$/.test(n)) return checkOrderStatus();
      if (/(جرب تاني|جرب تانى|حاول تاني|حاول تانى|اعد المحاوله)/.test(n)) {
        if (state.preview) return confirmAndSubmit();
        return addMessage('bot', 'مفيش طلب جاهز أحاول بيه. اكتب «اطلبلي».');
      }
      if (/(بكام|سعر|كام)/.test(n) && !/ضيف|هات|عايز/.test(n)) {
        const m = matchProduct(t, catalog());
        if (m.action === 'add') { state.lastProduct = m.product; return addMessage('bot', m.product.name + ' بـ ' + deps.money(m.product.price) + '.'); }
        if (m.action === 'ask') { state.options = m.options; state.lastProduct = m.options[0]; return addMessage('bot', m.options.map(p => p.name + ' بـ ' + deps.money(p.price)).join('\n')); }
      }
      if (/(فين|وصل|الشحن|التوصيل|امتي)/.test(n)) {
        return addMessage('bot', 'التوصيل بيتأكد مع صاحب المتجر بعد الطلب. الشحن بيظهر في المعاينة قبل التأكيد.');
      }
      const wantsOrder = /(اطلب|أطلب|خلص|نفذ|اعمل الطلب)/.test(n) && !/ضيف|هات/.test(n);
      const wantsAdd = /(ضيف|ضيفلي|اضف|أضف|هات|عايز|عاوز|محتاج)/.test(n);
      if (wantsOrder) return startOrderFlow();
      if (wantsAdd || /^\S/.test(t)) {
        const m = matchProduct(t, catalog());
        if (m.action === 'ask') {
          state.stage = 'ask_product'; state.options = m.options; state.pendingQty = parseQty(t); state.lastProduct = m.options[0];
          return addMessage('bot', 'في أكتر من واحد ينفع:\n' + m.options.map((p, i) => (i + 1) + ') ' + p.name + ' — ' + deps.money(p.price)).join('\n') + '\nاكتب اسم اللي تقصده.');
        }
        if (m.action === 'add') return stageProduct(m.product, parseQty(t));
        const near = catalog().slice(0, 3).map(p => p.name);
        return addMessage('bot', 'مش لاقي المنتج ده بالاسم ده. من المنتجات المتاحة: ' + near.join(' · ') + '.\nاكتب اسم أقرب واحد، أو «عايز أكلم حد».');
      }
      addMessage('bot', 'أقدر أضيف للسلة، أجهّز طلب، أو أوصلك بصاحب المتجر. اكتب مثلًا «ضيفلي في السلة …» أو «اطلبلي».');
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
      state.preview = null; state.stage = 'idle';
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
    const box = el('div', 'nca-handoff');
    const btn = el('button', 'nca-send', 'إرسال المحادثة لصاحب المتجر');
    btn.type = 'button';
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try { await handoffWrite(context); btn.textContent = 'اتبعتت ✓'; }
      catch (e) { btn.disabled = false; btn.textContent = 'مقدرتش أبعت، جرب تاني'; }
    });
    box.appendChild(btn); listEl.appendChild(box); listEl.scrollTop = listEl.scrollHeight;
  }

  function collectFields(text) {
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
    if (document.getElementById('noorAssistantPanel')) return;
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
    document.body.appendChild(root);
    listEl = root.querySelector('#ncaList'); inputEl = root.querySelector('#ncaInput');
    root.querySelector('.nca-close').addEventListener('click', () => root.classList.remove('open'));
    root.querySelector('.nca-form').addEventListener('submit', ev => {
      ev.preventDefault();
      const v = inputEl.value; inputEl.value = '';
      if (!v.trim()) return;
      if (state.stage === 'collect') { addMessage('user', v); collectFields(v); }
      else handle(v);
    });
    if (state.messages.length) { state.messages.forEach(function (m) { if (listEl) listEl.appendChild(renderMessage(m)); }); if (listEl) listEl.scrollTop = listEl.scrollHeight; }
    else addMessage('bot', 'أهلًا بيك في متجر النور. أقدر أضيف للسلة وأجهز طلبك. اكتب مثلًا «ضيفلي في السلة …» أو «اطلبلي».');
    root.classList.add('open');
    setTimeout(() => inputEl && inputEl.focus(), 200);
  }
  window.NoorChatAssistant = { mount, _test: { norm, matchProduct, parseQty, buildPreview, confirmationState, replyKind } };
})();
