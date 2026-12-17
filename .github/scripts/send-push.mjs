#!/usr/bin/env node
/*
 * مرسِل Push لمتجر النور عبر GitHub Actions.
 * يقرأ notifications + customers.fcmTokens من Firestore REST ويرسل FCM HTTP v1.
 * السر الوحيد: FIREBASE_SERVICE_ACCOUNT_JSON في GitHub Secrets. لا مفاتيح في الكود.
 * منع التكرار: pushClaimedAt/pushSentAt للإشعار، وpushReminderClaimedAt/pushReminderSentAt للتذكير.
 */
import crypto from 'node:crypto';

const DRY_RUN = String(process.env.DRY_RUN || '').toLowerCase() === 'true';
const MAX_TOKENS = Math.max(1, Number(process.env.PUSH_MAX_TOKENS || 500));
const LOOKBACK_MS = Math.max(1, Number(process.env.PUSH_LOOKBACK_HOURS || 48)) * 3600 * 1000;
const STORE_URL = process.env.STORE_URL || 'https://ahmedmohmedaboelezz6-alt.github.io/AlNoorStore-App';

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
export function encodeValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeValue) } };
  return { stringValue: String(v) };
}
export function dueKinds(n, now) {
  const kinds = [];
  const created = Number(n.createdAt || 0);
  if (!created || created > now + 5 * 60000) return kinds;
  /* Claim قديم من تشغيل مات في النص ما يقفلش الإشعار للأبد. */
  const claimFresh = at => Number(at || 0) > 0 && now - Number(at) < 30 * 60000;
  if (!n.pushSentAt && !claimFresh(n.pushClaimedAt) && now - created <= LOOKBACK_MS) kinds.push('new');
  const mins = Number(n.remindAfterMinutes || 0);
  if (mins > 0 && !n.pushReminderSentAt && !claimFresh(n.pushReminderClaimedAt) && now - created >= mins * 60000 && now - created <= LOOKBACK_MS + mins * 60000)
    kinds.push('reminder');
  return kinds;
}
export function tokensFor(n, customers) {
  const targetId = n.targetId || n.customerId || null;
  const isCustomer = n.target === 'customer' || !!targetId;
  const pool = isCustomer ? customers.filter(c => String(c.id) === String(targetId)) : customers;
  const tokens = [];
  for (const c of pool) {
    if (n.storeId && Array.isArray(c.pushStoreIds) && c.pushStoreIds.length && !c.pushStoreIds.map(String).includes(String(n.storeId))) continue;
    if (n.storeId && c.storeId && String(c.storeId) !== String(n.storeId)) continue;
    for (const token of (Array.isArray(c.fcmTokens) ? c.fcmTokens : [])) {
      if (typeof token === 'string' && token.length > 20 && !tokens.some(x => x.token === token))
        tokens.push({ token, customerId: c.id });
    }
  }
  return tokens.slice(0, MAX_TOKENS);
}

function b64url(input) {
  return Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}
async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600
  }));
  const unsigned = header + '.' + claim;
  const signature = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key);
  const jwt = unsigned + '.' + b64url(signature);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error('OAuth failed: HTTP ' + res.status);
  return data.access_token;
}
async function fsList(base, token, collection, pageSize) {
  const docs = [];
  let pageToken = '';
  do {
    const url = base + '/' + collection + '?pageSize=' + pageSize + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error('Firestore list ' + collection + ' failed: HTTP ' + res.status + ' ' + JSON.stringify(data).slice(0, 300));
    for (const d of (data.documents || [])) docs.push(Object.assign({ id: d.name.split('/').pop(), _name: d.name }, decodeFields(d.fields)));
    pageToken = data.nextPageToken || '';
  } while (pageToken && docs.length < 2000);
  return docs;
}
async function fsPatch(base, token, docName, fields) {
  if (DRY_RUN) return;
  const mask = Object.keys(fields).map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&');
  const res = await fetch('https://firestore.googleapis.com/v1/' + docName + '?' + mask, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, encodeValue(v)])) })
  });
  if (!res.ok) throw new Error('Firestore patch failed: HTTP ' + res.status);
}
async function sendFcm(projectId, token, deviceToken, title, body, data) {
  const res = await fetch('https://fcm.googleapis.com/v1/projects/' + projectId + '/messages:send', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    /* data-only: عامل الخدمة في المتجر هو اللي يعرض الإشعار مرة واحدة،
       فما يحصلش عرض مزدوج من FCM ومن العامل معًا. */
    body: JSON.stringify({ message: {
      token: deviceToken,
      data: Object.fromEntries(Object.entries({ ...data, title, body }).map(([k, v]) => [k, String(v ?? '')])),
      webpush: { headers: { Urgency: 'high', TTL: '86400' }, fcm_options: { link: STORE_URL } }
    } })
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, body: text.slice(0, 500) };
}

export async function main() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '';
  if (!raw.trim()) {
    console.log('::warning::FIREBASE_SERVICE_ACCOUNT_JSON secret is not set; skipping Push send. See PHASE3-NOTES.md.');
    return { skipped: true };
  }
  let sa;
  try { sa = JSON.parse(raw); } catch (_) { throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON'); }
  if (!sa.project_id || !sa.client_email || !sa.private_key) throw new Error('Service account JSON is missing project_id/client_email/private_key');
  const token = await accessToken(sa);
  const base = 'https://firestore.googleapis.com/v1/projects/' + sa.project_id + '/databases/(default)/documents';
  const [rootNotifications, rootCustomers, stores] = await Promise.all([
    fsList(base, token, 'notifications', 200),
    fsList(base, token, 'customers', 500),
    fsList(base, token, 'stores', 200).catch(err => { console.log('Stores list skipped: ' + err.message); return []; })
  ]);
  const notifications = rootNotifications.map(n => ({ ...n, storeId: n.storeId || 'main' }));
  const customers = rootCustomers.map(c => ({ ...c, storeId: c.storeId || 'main' }));
  /* نفس الميزة في كل المتاجر: إشعارات وتوكنات كل متجر مستقل من مساره. */
  for (const store of stores) {
    if (!store.id || store.id === 'main') continue;
    try {
      const [storeNotifications, storeCustomers] = await Promise.all([
        fsList(base, token, 'stores/' + encodeURIComponent(store.id) + '/notifications', 200),
        fsList(base, token, 'stores/' + encodeURIComponent(store.id) + '/customers', 500)
      ]);
      notifications.push(...storeNotifications.map(n => ({ ...n, storeId: n.storeId || store.id })));
      customers.push(...storeCustomers.map(c => ({ ...c, storeId: c.storeId || store.id })));
    } catch (err) {
      console.log('Store push scan skipped ' + store.id + ': ' + err.message);
    }
  }
  const now = Date.now();
  let sent = 0, failed = 0, processed = 0;
  const invalidByCustomer = new Map();
  for (const n of notifications) {
    for (const kind of dueKinds(n, now)) {
      const targets = tokensFor(n, customers);
      processed++;
      const claimField = kind === 'reminder' ? 'pushReminderClaimedAt' : 'pushClaimedAt';
      const sentField = kind === 'reminder' ? 'pushReminderSentAt' : 'pushSentAt';
      console.log((DRY_RUN ? '[dry-run] ' : '') + kind + ' notification ' + n.id + ' -> ' + targets.length + ' token(s)');
      if (!targets.length) {
        /* ما نعلّمهوش اتبعت: العميل ممكن يفعّل الإشعارات بعد الإعلان،
           فيوصله في التشغيل اللي بعده طول ما الإعلان لسه في مهلة الإرسال. */
        await fsPatch(base, token, n._name, { pushLastResult: kind + ':no-tokens-yet' });
        continue;
      }
      /* Claim first so a later run cannot resend even if this run dies mid-send. */
      await fsPatch(base, token, n._name, { [claimField]: new Date() });
      let okCount = 0, failCount = 0;
      const title = (kind === 'reminder' ? 'تذكير: ' : '') + (n.title || 'متجر النور');
      const body = n.message || n.body || 'عندك إشعار جديد من متجر النور';
      for (const target of targets) {
        if (DRY_RUN) { okCount++; continue; }
        const res = await sendFcm(sa.project_id, token, target.token, title, body,
          { notificationId: n.id, kind, type: n.type || 'general', url: STORE_URL });
        if (res.ok) okCount++;
        else {
          failCount++;
          console.log('FCM failed HTTP ' + res.status + ' for customer ' + target.customerId + ': ' + res.body);
          if (/UNREGISTERED|registration-token-not-registered|invalid-registration-token/i.test(res.body)) {
            if (!invalidByCustomer.has(target.customerId)) invalidByCustomer.set(target.customerId, new Set());
            invalidByCustomer.get(target.customerId).add(target.token);
          }
        }
      }
      sent += okCount; failed += failCount;
      if (okCount > 0) {
        await fsPatch(base, token, n._name, {
          [sentField]: new Date(),
          pushSentCount: okCount, pushFailedCount: failCount,
          pushLastResult: kind + ':sent=' + okCount + ',failed=' + failCount
        });
      } else {
        /* فشل كامل ممكن يكون مؤقتًا: فك الحجز وسيبه للمحاولة اللي بعدها. */
        await fsPatch(base, token, n._name, {
          [claimField]: null,
          pushSentCount: 0, pushFailedCount: failCount,
          pushLastResult: kind + ':all-failed-retry'
        });
      }
    }
  }
  for (const [customerId, invalid] of invalidByCustomer) {
    const customer = customers.find(c => String(c.id) === String(customerId));
    if (!customer) continue;
    const kept = (customer.fcmTokens || []).filter(t => !invalid.has(t));
    await fsPatch(base, token, customer._name, { fcmTokens: kept });
    console.log('Removed ' + invalid.size + ' invalid token(s) for customer ' + customerId);
  }
  console.log('Push run done. processed=' + processed + ' sent=' + sent + ' failed=' + failed + (DRY_RUN ? ' (dry-run)' : ''));
  return { processed, sent, failed };
}

if (import.meta.url === 'file://' + process.argv[1]) {
  main().catch(err => { console.error(err && err.message ? err.message : err); process.exit(1); });
}
