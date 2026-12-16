#!/usr/bin/env node
/*
 * تطوير دردشة متجر النور عبر GitHub Actions.
 * يقرأ customers.assistantTraining من Firestore REST، ويجمّع الأسئلة غير
 * المفهومة والردود غير المفيدة وتصحيحات العملاء، ويرتبها بالأولوية،
 * ثم ينشئ/يحدّث Issue واحدًا للمراجعة البشرية مع مسودات ردود واختبارات
 * مقترحة. لا رد يُنشر أو يُعلَّم تلقائيًا دون مراجعة أحمد/موسى.
 * السر الوحيد FIREBASE_SERVICE_ACCOUNT_JSON من GitHub Secrets؛ عند غيابه
 * أو تلف صيغته يتخطى التقرير بتحذير دون كشف أي قيمة. لا أسرار في الكود.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';

const DRY_RUN = String(process.env.DRY_RUN || '').toLowerCase() === 'true';
const SAMPLE = String(process.env.ASSISTANT_REPORT_SAMPLE || '').toLowerCase() === 'true'
  || process.argv.includes('--sample');
const ISSUE_TITLE = '🧠 تطوير المساعد: أسئلة لم يفهمها';
const ISSUE_MARKER = '<!-- alnoor-assistant-self-dev -->';
const DAY = 86400000;
const STOP = new Set(['ايه','إيه','هو','هي','في','من','على','علي','الى','إلى','عندكم','عندك','لو','سمحت','من','فضلك','ممكن','عايز','عاوزه','عاوزة','انا','أنا','ده','دي','دا','كده','يعني','طيب','تمام','؟','?']);
const KIND_LABEL = {
  unknown: 'سؤال لم يفهمه المساعد',
  bad_reply: 'رد غير مفيد',
  correction: 'تصحيح من العميل'
};
const KIND_WEIGHT = { unknown: 10, bad_reply: 16, correction: 14 };

export function decodeValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return !!v.booleanValue;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeValue);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
  return null;
}
export function decodeFields(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields || {})) out[k] = decodeValue(v);
  return out;
}

export function redactPrivate(value) {
  return String(value || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[بريد محجوب]')
    .replace(/https?:\/\/\S+/gi, '[رابط محجوب]')
    .replace(/(?:\+?20|0)?1[0125](?:[\s-]?\d){8}\b/g, '[رقم هاتف محجوب]')
    .replace(/\b(?:\d[ -]?){12,19}\b/g, '[رقم طويل محجوب]')
    .replace(/\b\d{6,}\b/g, '[رقم محجوب]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

export function normalizeQuestion(value) {
  return redactPrivate(value)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[؟?!.,،؛:()[\]{}"'«»|\\/_+=*-]+/g, ' ')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function canonicalToken(token) {
  let t = token;
  for (let i = 0; i < 3; i++) {
    const next = t.replace(/^ال/, '').replace(/^ل(?=.{3,})/, '');
    if (next === t) break;
    t = next;
  }
  const aliases = {
    'بكام': 'كام', 'بكم': 'كام', 'تمن': 'سعر', 'ثمن': 'سعر',
    'بتوصلوا': 'توصيل', 'بتوصل': 'توصيل', 'يوصل': 'توصيل', 'شحن': 'توصيل',
    'عايزه': 'عايز', 'عاوزه': 'عايز', 'عاوزة': 'عايز', 'محتاجه': 'محتاج'
  };
  return aliases[t] || t;
}
function tokens(value) {
  return new Set(normalizeQuestion(value).split(' ')
    .map(canonicalToken)
    .filter(t => t.length > 1 && !STOP.has(t)));
}
function similarity(a, b) {
  const ta = tokens(a), tb = tokens(b);
  if (!ta.size || !tb.size) return normalizeQuestion(a) === normalizeQuestion(b) ? 1 : 0;
  let hit = 0;
  for (const t of ta) if (tb.has(t)) hit++;
  return hit / new Set([...ta, ...tb]).size;
}

export function classifySuggestion(question) {
  const q = normalizeQuestion(question);
  const rules = [
    ['complaint', 'شكوى/تصعيد', /(شكوى|مشكله|زعلان|غضبان|وحش|سيئ|تالف|مكسور|غلط)/,
      'حقك عليا 🙏 سجلت ملاحظتك، وقولي رقم الطلب أو اسم المنتج عشان نتابعها مع صاحب المتجر خطوة بخطوة.'],
    ['order_tracking', 'متابعة طلب', /(طلبي|الطلب|اوردر|طلبي وصل|الطلب وصل|اتاخر|تاخر|حاله الطلب|رقم الطلب)/,
      'ابعت رقم الطلب أو رقم الموبايل اللي طلبت بيه، وأقولك حالته المسجلة عندنا من غير تخمين.'],
    ['delivery', 'توصيل', /(توصيل|شحن|بتوصلوا|يوصل|الشون|سمنود|طنطا|المحله)/,
      'بنوصل داخل المحلة والغربية، ورسوم التوصيل بتظهر حسب المنطقة قبل تأكيد الطلب. قولي منطقتك وأقولك الرسوم المسجلة لها.'],
    ['payment', 'دفع', /(دفع|ادفع|كاش|فودافون|انستاباي|فيزا|كارت|تقسيط)/,
      'الدفع عند الاستلام متاح، وكمان فودافون كاش أو تحويل يدوي حسب بيانات المتجر المؤكدة.'],
    ['price_stock', 'سعر/توفر منتج', /(بكام|سعر|تمن|ثمن|موجود|متوفر|خلصان|مقاس|لون|خامه)/,
      'قولي اسم المنتج أو ابعت صورته، وأراجع سعره وتوفره من كتالوج المتجر الحالي قبل ما أأكد لك.'],
    ['location_hours', 'عنوان/مواعيد', /(عنوان|مكانكم|موقعكم|فين|مواعيد|بتفتحوا|بتقفلوا|شغالين)/,
      'متجر النور في كفر الثعبانية بجانب مكتبة الشحات – المحلة الكبرى، وشغالين يوميًا من 9 صباحًا لـ11 مساءً.'],
    ['exchange_warranty', 'استبدال/ضمان', /(استبدال|استرجاع|ارجاع|ضمان|صيانه|عيب)/,
      'ابعت صورة المنتج وتفاصيل المشكلة على واتساب المتجر، وهنراجع الحالة حسب سياسة المتجر المؤكدة قبل أي وعد.'],
    ['product_search', 'بحث منتج/ترشيح', /(بدور|عايز|محتاج|رشح|اقترح|هديه|عروسه|مطبخ|حمام|تنظيف)/,
      'قولي هتستخدمه في إيه وميزانيتك التقريبية، وأرشح لك أنسب المتاح من الكتالوج بأسعاره الحالية.']
  ];
  for (const [intent, label, test, draft] of rules) {
    if (test.test(q)) return { intent, label, draft };
  }
  return {
    intent: 'general',
    label: 'عام/يحتاج فهمًا',
    draft: 'عشان أجاوبك صح، تقصد منتج معين ولا سؤال عن الطلب والتوصيل؟ قولي تفاصيل أكتر وأساعدك على طول.'
  };
}

function priorityFor(item, now) {
  const ageDays = item.lastAt ? Math.max(0, (now - item.lastAt) / DAY) : 30;
  const recency = ageDays <= 2 ? 12 : ageDays <= 7 ? 8 : ageDays <= 30 ? 4 : 0;
  const storeBoost = ['complaint', 'order_tracking', 'price_stock', 'delivery', 'payment'].includes(item.intent) ? 8 : 0;
  const score = Math.round((KIND_WEIGHT[item.kind] || 8)
    + Math.min(30, (item.count - 1) * 6)
    + Math.min(20, (item.customers.size - 1) * 5)
    + recency + storeBoost);
  return { score, level: score >= 45 ? 'P0' : score >= 28 ? 'P1' : 'P2' };
}

export function analyzeTraining(customers, nowMs) {
  const now = Number(nowMs) || Date.now();
  const items = [];
  const internetItems = [];
  let internet = 0, sensitive = 0, spam = 0, ratings = 0, ratingSum = 0, lowRatings = 0;
  let badReplies = 0, corrections = 0, unknowns = 0, productAsks = 0;

  (customers || []).forEach((customer, customerIndex) => {
    const events = Array.isArray(customer && customer.assistantTraining) ? customer.assistantTraining : [];
    for (const e of events) {
      if (!e || !e.kind) continue;
      const at = Number(e.at) || 0;
      if (e.kind === 'internet_answer') {
        internet++;
        if (e.text) internetItems.push({
          question: redactPrivate(e.text), answer: redactPrivate(e.answer || ''),
          source: /^https:\/\/(ar|en)\.wikipedia\.org\//.test(String(e.source || '')) ? String(e.source) : '',
          at
        });
      } else if (e.kind === 'sensitive') sensitive++;
      else if (e.kind === 'spam_alert') spam++;
      else if (e.kind === 'product_ask') productAsks++;
      else if (e.kind === 'rating' && Number(e.stars)) {
        ratings++; ratingSum += Number(e.stars);
        if (Number(e.stars) <= 2) lowRatings++;
      } else if (['unknown', 'bad_reply', 'correction'].includes(e.kind) && e.text) {
        if (e.kind === 'unknown') unknowns++;
        if (e.kind === 'bad_reply') badReplies++;
        if (e.kind === 'correction') corrections++;
        const clean = redactPrivate(e.text);
        const normalized = normalizeQuestion(clean);
        if (!normalized) continue;
        let item = items.find(x => x.kind === e.kind
          && (x.normalized === normalized || similarity(x.question, clean) >= 0.65));
        if (!item) {
          const suggestion = classifySuggestion(clean);
          item = {
            kind: e.kind, question: clean, normalized, variants: [], count: 0,
            customers: new Set(), firstAt: at || now, lastAt: at,
            intent: suggestion.intent, intentLabel: suggestion.label, draft: suggestion.draft
          };
          items.push(item);
        }
        item.count++;
        item.customers.add(customerIndex);
        item.firstAt = Math.min(item.firstAt || at || now, at || now);
        item.lastAt = Math.max(item.lastAt || 0, at);
        if (!item.variants.includes(clean) && item.variants.length < 3) item.variants.push(clean);
      }
    }
  });

  for (const item of items) Object.assign(item, priorityFor(item, now));
  items.sort((a, b) => b.score - a.score || b.count - a.count || b.lastAt - a.lastAt);
  internetItems.sort((a, b) => b.at - a.at);

  return {
    items,
    groups: items.filter(x => x.kind === 'unknown'),
    internetItems: internetItems.slice(0, 5),
    internet, sensitive, spam, productAsks, unknowns, badReplies, corrections,
    ratings, lowRatings,
    avgRating: ratings ? Math.round(ratingSum / ratings * 10) / 10 : null,
    customersScanned: (customers || []).length
  };
}

/* توافق خلفي مع الاسم القديم */
export function groupUnknown(customers, nowMs) {
  return analyzeTraining(customers, nowMs);
}

function md(value) {
  return redactPrivate(value).replace(/\|/g, '¦').replace(/`/g, 'ˋ');
}
function dateOf(ms) {
  return ms ? new Date(ms).toISOString().slice(0, 10) : '—';
}
function testSnippet(item) {
  return JSON.stringify({
    question: item.question,
    intent: item.intent,
    expectedIncludes: ['جزء مؤكد من الرد المعتمد'],
    approvedBy: 'أحمد/موسى',
    approvedAt: 'YYYY-MM-DD'
  }, null, 2);
}

export function buildIssueBody(report, nowMs) {
  const now = Number(nowMs) || Date.now();
  const lines = [
    ISSUE_MARKER,
    '## تطوير دردشة متجر النور — قائمة مراجعة بالأولوية',
    '',
    'تقرير تلقائي من GitHub Actions — آخر تحديث: ' + new Date(now).toISOString().slice(0, 10),
    '',
    '> لا رد يُنشر أو يُعلَّم تلقائيًا. المسودات والاختبارات المقترحة للمراجعة فقط، ولا تعتمد سعرًا أو مخزونًا أو سياسة غير مؤكدة.',
    '',
    '## ملخص',
    '',
    '- 👥 عملاء تم فحص أحداث تدريبهم: ' + (report.customersScanned || 0),
    '- ❓ أسئلة غير مفهومة: ' + (report.unknowns || 0) + ' حدثًا في ' + report.groups.length + ' مجموعة',
    '- 👎 ردود غير مفيدة: ' + (report.badReplies || 0),
    '- ✏️ تصحيحات عملاء: ' + (report.corrections || 0),
    '- ⭐ تقييمات: ' + (report.ratings || 0)
      + (report.avgRating !== null && report.avgRating !== undefined ? ' (متوسط ' + report.avgRating + '/5)' : '')
      + ' — منها سلبية (1–2): ' + (report.lowRatings || 0),
    '- 🛍️ أسئلة منتجات مسجلة: ' + (report.productAsks || 0),
    '- 🌐 إجابات إنترنت بانتظار مراجعة: ' + (report.internet || 0),
    '- ⚠️ حساسة/سبام (أعداد فقط، بلا نصوص): ' + ((report.sensitive || 0) + (report.spam || 0)),
    ''
  ];

  if (!report.items.length) {
    lines.push('✅ لا أسئلة غير مفهومة أو ردود غير مفيدة أو تصحيحات مسجلة حاليًا.', '');
  } else {
    lines.push('## ترتيب الأولوية', '',
      '| الأولوية | النوع | النية المقترحة | السؤال/الملاحظة | تكرار | عملاء | آخر مرة |',
      '|---|---|---|---|---:|---:|---|');
    report.items.slice(0, 20).forEach(item => {
      lines.push('| ' + item.level + ' (' + item.score + ') | ' + KIND_LABEL[item.kind]
        + ' | ' + item.intentLabel + ' | ' + md(item.question)
        + ' | ' + item.count + ' | ' + item.customers.size + ' | ' + dateOf(item.lastAt) + ' |');
    });
    lines.push('', '## مسودات واختبارات مقترحة للمراجعة', '');
    report.items.slice(0, 12).forEach((item, i) => {
      lines.push('### ' + (i + 1) + '. [' + item.level + '] ' + md(item.question), '',
        '- النوع: ' + KIND_LABEL[item.kind] + ' — النية المقترحة: `' + item.intent + '` (' + item.intentLabel + ')',
        '- التكرار: ' + item.count + ' — عملاء مختلفون: ' + item.customers.size
          + ' — أول مرة: ' + dateOf(item.firstAt) + ' — آخر مرة: ' + dateOf(item.lastAt));
      if (item.variants.length > 1) lines.push('- صيغ قريبة: ' + item.variants.map(v => '«' + md(v) + '»').join('، '));
      lines.push('- مسودة رد للمراجعة: «' + md(item.draft) + '»',
        '- [ ] اعتماد/تعديل الرد من أحمد/موسى',
        '- [ ] تعليم الرد المعتمد في لوحة الإدارة إن كان مناسبًا',
        '- [ ] إضافة الحالة المعتمدة إلى `.github/chat-approved-replies.json` لتعمل في اختبارات CI',
        '', '```json', testSnippet(item), '```', '');
    });
  }

  if (report.internetItems && report.internetItems.length) {
    lines.push('## إجابات إنترنت تحتاج مراجعة قبل أي تعليم', '');
    report.internetItems.forEach((x, i) => {
      lines.push((i + 1) + '. «' + md(x.question) + '» — ' + dateOf(x.at)
        + (x.answer ? '\n   - ملخص الإجابة: ' + md(x.answer).slice(0, 220) : '')
        + (x.source ? '\n   - المصدر: ' + x.source : ''));
    });
    lines.push('');
  }

  lines.push('## قاعدة الاعتماد', '',
    '- [ ] مراجعة P0 ثم P1 أولًا',
    '- [ ] التأكد أن الرد لا يخترع سعرًا أو مخزونًا أو مدة توصيل أو سياسة',
    '- [ ] حذف أي بيانات خاصة قبل تعليم الرد أو إضافته للاختبارات',
    '- [ ] بعد الاعتماد فقط: تعليم الرد وإضافة اختباره المعتمد',
    '',
    'التفعيل والحدود موثقة في `docs/assistant-github.md`.');
  return lines.join('\n');
}

export function sampleCustomers(nowMs) {
  const now = Number(nowMs) || Date.now();
  return [
    { assistantTraining: [
      { kind: 'unknown', text: 'بتوصلوا الشون بكام؟', at: now - DAY },
      { kind: 'unknown', text: 'التوصيل للشون كام', at: now - 2 * DAY },
      { kind: 'bad_reply', text: 'الرد وحش ومش مفيد', at: now - DAY },
      { kind: 'rating', text: 'تقييم المحادثة 1/5', stars: 1, at: now - DAY }
    ]},
    { assistantTraining: [
      { kind: 'unknown', text: 'عايز حاجة لعيد ميلاد ماما', at: now - 3 * DAY },
      { kind: 'correction', text: 'قصدي طقم كوبايات مش مج', at: now - DAY },
      { kind: 'internet_answer', text: 'ما هي عاصمة اليابان؟', answer: 'طوكيو هي عاصمة اليابان.', source: 'https://ar.wikipedia.org/wiki/طوكيو', at: now - DAY },
      { kind: 'rating', text: 'تقييم المحادثة 5/5', stars: 5, at: now }
    ]}
  ];
}

function b64url(input) {
  return Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}
async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600
  }));
  const unsigned = header + '.' + claim;
  const signature = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + b64url(signature) })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error('OAuth failed: HTTP ' + res.status);
  return data.access_token;
}
async function fsListCustomers(base, token) {
  const docs = [];
  let pageToken = '';
  do {
    const url = base + '/customers?pageSize=300' + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error('Firestore list customers failed: HTTP ' + res.status);
    for (const d of (data.documents || [])) docs.push(decodeFields(d.fields));
    pageToken = data.nextPageToken || '';
  } while (pageToken && docs.length < 2000);
  if (pageToken) console.log('::warning::توقف فحص العملاء عند 2000 عميل؛ التقرير عينة من أول 2000 فقط.');
  return docs;
}
async function upsertIssue(body) {
  const repo = process.env.GITHUB_REPOSITORY;
  const token = process.env.GITHUB_TOKEN;
  if (!repo || !token) { console.log('::warning::لا GITHUB_TOKEN/REPOSITORY، تخطي إنشاء الـIssue.'); return; }
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  let existing = null;
  for (let page = 1; page <= 3 && !existing; page++) {
    const listRes = await fetch('https://api.github.com/repos/' + repo + '/issues?state=open&per_page=100&page=' + page, { headers });
    const issues = await listRes.json().catch(() => []);
    if (!listRes.ok || !Array.isArray(issues) || !issues.length) break;
    existing = issues.find(i => i && !i.pull_request
      && (i.title === ISSUE_TITLE || String(i.body || '').includes(ISSUE_MARKER))) || null;
  }
  if (existing) {
    const res = await fetch('https://api.github.com/repos/' + repo + '/issues/' + existing.number, {
      method: 'PATCH', headers, body: JSON.stringify({ title: ISSUE_TITLE, body }) });
    console.log(res.ok ? 'حُدّث Issue #' + existing.number : '::warning::تعذر تحديث الـIssue: HTTP ' + res.status);
  } else {
    const res = await fetch('https://api.github.com/repos/' + repo + '/issues', {
      method: 'POST', headers, body: JSON.stringify({ title: ISSUE_TITLE, body }) });
    console.log(res.ok ? 'أُنشئ Issue جديد.' : '::warning::تعذر إنشاء الـIssue: HTTP ' + res.status);
  }
}
function writeStepSummary(report) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (!file) return;
  const top = report.items.slice(0, 5)
    .map(x => '- [' + x.level + '] ' + md(x.question) + ' — تكرار ' + x.count).join('\n');
  fs.appendFileSync(file, '## تطوير دردشة متجر النور\n\n'
    + '- أسئلة غير مفهومة: ' + report.unknowns + '\n'
    + '- ردود غير مفيدة: ' + report.badReplies + '\n'
    + '- تصحيحات: ' + report.corrections + '\n'
    + '- تقييمات سلبية: ' + report.lowRatings + '\n\n'
    + (top ? '### أعلى الأولويات\n' + top + '\n' : 'لا عناصر للمراجعة.\n'));
}

async function main() {
  if (SAMPLE) {
    const report = analyzeTraining(sampleCustomers());
    console.log('--- dry-run ببيانات تجريبية: نص الـIssue ---\n' + buildIssueBody(report));
    writeStepSummary(report);
    return;
  }
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '';
  if (!raw.trim()) {
    console.log('::warning::لا سر FIREBASE_SERVICE_ACCOUNT_JSON بعد، تخطي تقرير تطوير الدردشة دون إرسال.');
    return;
  }
  let sa;
  try { sa = JSON.parse(raw); } catch (_) {
    console.log('::warning::سر FIREBASE_SERVICE_ACCOUNT_JSON ليس JSON صالحًا، تخطي التقرير دون كشف قيمته.');
    return;
  }
  if (!sa.project_id || !sa.client_email || !sa.private_key) {
    console.log('::warning::سر حساب الخدمة ناقص الحقول اللازمة، تخطي التقرير.');
    return;
  }
  const token = await accessToken(sa);
  const base = 'https://firestore.googleapis.com/v1/projects/' + sa.project_id + '/databases/(default)/documents';
  const customers = await fsListCustomers(base, token);
  const report = analyzeTraining(customers);
  const body = buildIssueBody(report);
  console.log('عملاء: ' + customers.length + '، عناصر مراجعة: ' + report.items.length
    + '، غير مفهومة: ' + report.unknowns + '، غير مفيدة: ' + report.badReplies
    + '، تصحيحات: ' + report.corrections + '، تقييمات سلبية: ' + report.lowRatings);
  writeStepSummary(report);
  if (DRY_RUN) { console.log('--- dry-run: نص الـIssue ---\n' + body); return; }
  await upsertIssue(body);
}
if (import.meta.url === 'file://' + process.argv[1]) {
  main().catch(e => { console.error(e); process.exit(1); });
}
