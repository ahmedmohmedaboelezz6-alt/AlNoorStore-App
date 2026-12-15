#!/usr/bin/env node
/*
 * تطوير ذاتي أسبوعي لمساعد متجر النور عبر GitHub Actions.
 * يقرأ customers.assistantTraining من Firestore REST، ويجمّع الأسئلة
 * غير المفهومة المتكررة، وينشئ/يحدّث Issue في الريبو ليراجعها أحمد
 * ويعلّم الردود في لوحة الإدارة. لا ردود تُنشر تلقائيًا دون مراجعة بشرية.
 * الأسرار: FIREBASE_SERVICE_ACCOUNT_JSON (اختياري، بدونه يعدّي بتحذير)
 * وGITHUB_TOKEN التلقائي من Actions لكتابة الـIssue. لا مفاتيح في الكود.
 */
import crypto from 'node:crypto';

const DRY_RUN = String(process.env.DRY_RUN || '').toLowerCase() === 'true';
const ISSUE_TITLE = '🧠 تطوير المساعد: أسئلة لم يفهمها';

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
export function groupUnknown(customers) {
  const groups = {};
  let internet = 0, sensitive = 0, ratings = 0, ratingSum = 0;
  for (const c of customers || []) {
    for (const e of (Array.isArray(c && c.assistantTraining) ? c.assistantTraining : [])) {
      if (!e) continue;
      if (e.kind === 'internet_answer') internet++;
      else if (e.kind === 'sensitive') sensitive++;
      else if (e.kind === 'rating' && Number(e.stars)) { ratings++; ratingSum += Number(e.stars); }
      else if (e.kind === 'unknown' && e.text) {
        const key = String(e.text).trim().replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').slice(0, 160);
        if (!key) continue;
        if (!groups[key]) groups[key] = { question: key, count: 0, lastAt: 0 };
        groups[key].count++;
        groups[key].lastAt = Math.max(groups[key].lastAt, Number(e.at) || 0);
      }
    }
  }
  const list = Object.values(groups).sort((a, b) => b.count - a.count || b.lastAt - a.lastAt);
  return { groups: list, internet, sensitive, ratings,
    avgRating: ratings ? Math.round(ratingSum / ratings * 10) / 10 : null };
}
export function buildIssueBody(report, nowMs) {
  const now = Number(nowMs) || Date.now();
  const lines = [
    '## أسئلة لم يفهمها مساعد الدردشة',
    '',
    'تقرير تلقائي أسبوعي من GitHub Actions — آخر تحديث: ' + new Date(now).toISOString().slice(0, 10),
    '',
    'علّم الردود من لوحة الإدارة ← خدمة العملاء ← «🧠 علّم المساعد»، أو اطلب مني أراجع القائمة وأجهز الردود. لا رد يُنشر تلقائيًا دون مراجعة بشرية.',
    ''
  ];
  if (!report.groups.length) lines.push('✅ لا أسئلة غير مفهومة مسجلة حاليًا.');
  report.groups.slice(0, 30).forEach((g, i) => {
    const when = g.lastAt ? new Date(g.lastAt).toISOString().slice(0, 10) : '—';
    lines.push((i + 1) + '. «' + g.question.replace(/\|/g, '¦') + '» — تكرر ' + g.count + ' مرة، آخر مرة ' + when);
  });
  lines.push('', '## خطوات المراجعة', '', '- [ ] مراجعة الأسئلة المتكررة أولًا', '- [ ] تعليم الردود الصحيحة في لوحة الإدارة', '- [ ] إضافة أي سؤال مهم لاختبارات `.github/scripts/chat-regression-tests.mjs`', '- [ ] التأكد أن الرد لا يخترع سعرًا أو مخزونًا أو سياسة', '', '## مؤشرات', '',
    '- 🌐 إجابات جابها المساعد من الإنترنت (بانتظار مراجعة في اللوحة): ' + report.internet,
    '- ⚠️ أسئلة حساسة اتعامل معها بتنبيه: ' + report.sensitive,
    '- ⭐ تقييمات المحادثة: ' + report.ratings + (report.avgRating !== null ? ' (متوسط ' + report.avgRating + '/5)' : ''));
  return lines.join('\n');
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
  return docs;
}
async function upsertIssue(body) {
  const repo = process.env.GITHUB_REPOSITORY;
  const token = process.env.GITHUB_TOKEN;
  if (!repo || !token) { console.log('::warning::لا GITHUB_TOKEN/REPOSITORY، تخطي إنشاء الـIssue.'); return; }
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' };
  const listRes = await fetch('https://api.github.com/repos/' + repo + '/issues?state=open&per_page=50', { headers });
  const issues = await listRes.json().catch(() => []);
  const existing = Array.isArray(issues) ? issues.find(i => i && i.title === ISSUE_TITLE && !i.pull_request) : null;
  if (existing) {
    const res = await fetch('https://api.github.com/repos/' + repo + '/issues/' + existing.number, {
      method: 'PATCH', headers, body: JSON.stringify({ body }) });
    console.log(res.ok ? 'حُدّث Issue #' + existing.number : '::warning::تعذر تحديث الـIssue: HTTP ' + res.status);
  } else {
    const res = await fetch('https://api.github.com/repos/' + repo + '/issues', {
      method: 'POST', headers, body: JSON.stringify({ title: ISSUE_TITLE, body }) });
    console.log(res.ok ? 'أُنشئ Issue جديد.' : '::warning::تعذر إنشاء الـIssue: HTTP ' + res.status);
  }
}

async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '';
  if (!raw.trim()) {
    console.log('::warning::لا سر FIREBASE_SERVICE_ACCOUNT_JSON بعد، تخطي تقرير تطوير المساعد دون إرسال.');
    return;
  }
  const sa = JSON.parse(raw);
  const token = await accessToken(sa);
  const base = 'https://firestore.googleapis.com/v1/projects/' + sa.project_id + '/databases/(default)/documents';
  const customers = await fsListCustomers(base, token);
  const report = groupUnknown(customers);
  const body = buildIssueBody(report);
  console.log('عملاء: ' + customers.length + '، أسئلة غير مفهومة مجمعة: ' + report.groups.length);
  if (DRY_RUN) { console.log('--- dry-run: نص الـIssue ---\n' + body); return; }
  await upsertIssue(body);
}
if (import.meta.url === 'file://' + process.argv[1]) {
  main().catch(e => { console.error(e); process.exit(1); });
}
