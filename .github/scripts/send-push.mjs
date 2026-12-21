#!/usr/bin/env node
/*
 * مرسِل Push لمتجر النور عبر GitHub Actions.
 * يقرأ notifications ورسائل الدردشة العامة publicChatMessages + customers.fcmTokens
 * من Firestore REST ويرسل FCM HTTP v1، فتوصل الرسالة للكل حتى والمتجر مقفول.
 * الأسرار: FIREBASE_SERVICE_ACCOUNT_JSON وWEBPUSH_VAPID_PRIVATE_KEY
 * في GitHub Secrets. لا مفاتيح في الكود.
 * v430: بجانب FCM، بيبعت Web Push القياسي (RFC 8030/8291) لاشتراكات
 * webPushSubscriptions — دي الطريقة الوحيدة اللي توصل لمتصفح
 * سامسونج، لأن FCM مش بيدعمه أصلًا.
 * منع التكرار: pushClaimedAt/pushSentAt للإشعار، وpushReminderClaimedAt/pushReminderSentAt للتذكير.
 */
import crypto from 'node:crypto';

const DRY_RUN = String(process.env.DRY_RUN || '').toLowerCase() === 'true';
const MAX_TOKENS = Math.max(1, Number(process.env.PUSH_MAX_TOKENS || 500));
const LOOKBACK_MS = Math.max(1, Number(process.env.PUSH_LOOKBACK_HOURS || 48)) * 3600 * 1000;
/* الدردشة حساسة للوقت: نافذة قصيرة عشان أول تشغيل بعد النشر ما يبعتش
   رسائل قديمة كتير، وتكفي تأخير جدولة GitHub المعتاد. */
const CHAT_LOOKBACK_MS = Math.max(5, Number(process.env.PUSH_CHAT_LOOKBACK_MINUTES || 60)) * 60000;
const STORE_URL = process.env.STORE_URL || 'https://ahmedmohmedaboelezz6-alt.github.io/AlNoorStore-App';
/* v430: مفتاح VAPID الخاص للإرسال القياسي؛ العام بيشتق منه وبيطابق
   NOOR_WEBPUSH_VAPID_PUBLIC_KEY في app-main.js. من غير السر،
   اشتراكات سامسونج بتتخطى بهدوء وFCM بيكمل زي ما هو. */
const WEBPUSH_VAPID_PRIVATE_KEY = String(process.env.WEBPUSH_VAPID_PRIVATE_KEY || '').trim();
const WEBPUSH_VAPID_SUBJECT = process.env.WEBPUSH_VAPID_SUBJECT || STORE_URL;
/* v351 تسريع مجاني: جدولة GitHub أقلها ٥ دقائق، فالتشغيلة الواحدة
   تراقب وتبعت كل PUSH_POLL_SECONDS لحد PUSH_WATCH_SECONDS، والتشغيلة
   المجدولة اللي بعدها بتتزنق وراها (concurrency) فالتغطية شبه متصلة. */
const WATCH_MS = Math.max(0, Number(process.env.PUSH_WATCH_SECONDS || 0)) * 1000;
const POLL_MS = Math.max(30, Number(process.env.PUSH_POLL_SECONDS || 60)) * 1000; /* v370: أرضية ٣٠ ثانية لحماية الحصة */
export function watchPlan(watchSeconds, pollSeconds) {
  const watch = Math.max(0, Number(watchSeconds || 0));
  const poll = Math.max(30, Number(pollSeconds || 60));
  return { watchSeconds: watch, pollSeconds: poll, polls: watch ? Math.floor(watch / poll) : 0 };
}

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
  if (v && typeof v === 'object')
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeValue(x)])) } };
  return { stringValue: String(v) };
}
export function dueKinds(n, now) {
  const kinds = [];
  const created = Number(n.createdAt || n.createdAtMs || 0);
  if (!created || created > now + 5 * 60000) return kinds;
  /* Claim قديم من تشغيل مات في النص ما يقفلش الإشعار للأبد. */
  /* v360: الحجز ٩٠ ثانية بس؛ الإرسال بياخد ثواني، وحجز نص ساعة كان
     بيقفل إشعار الدردشة لحد ما يعدي عمره فما يوصلش أبدًا. */
  const claimFresh = at => Number(at || 0) > 0 && now - Number(at) < 90000;
  const lookback = Number(n.pushLookbackMs || 0) > 0 ? Number(n.pushLookbackMs) : LOOKBACK_MS;
  if (!n.pushSentAt && !claimFresh(n.pushClaimedAt) && now - created <= lookback) kinds.push('new');
  const mins = Number(n.remindAfterMinutes || 0);
  if (mins > 0 && !n.pushReminderSentAt && !claimFresh(n.pushReminderClaimedAt) && now - created >= mins * 60000 && now - created <= LOOKBACK_MS + mins * 60000)
    kinds.push('reminder');
  return kinds;
}
/* v430: مجموعة العملاء المستهدفين (بعد توسيع الهوية وعزل المتجر)
   مشتركة بين توكنات FCM واشتراكات Web Push القياسية. */
export function poolFor(n, customers) {
  const targetId = n.targetId || n.customerId || null;
  const targetUid = n.targetUid || null;
  const isCustomer = n.target === 'customer' || !!targetId;
  /* v363: هوية العميل الواحد ممكن تتوزع على مستندين: مستند قديم
     (customer_...) الإدارة بتبعت له، ومستند بديل (uid/google_uid)
     التوكن محفوظ فيه لما القواعد رفضت تحديث القديم. المطابقة القديمة
     كانت بتدور على targetId بس، فتلاقي صفر توكن والإشعار ما يروحش
     رغم إن العميل مشترك. نوسّع الهوية: أي مستند يشارك معرّفًا مع
     المستهدف (id/customerId/uid/google_uid/linkedCustomerIds) يضيف
     كل معرّفاته، لحد ما تثبت المجموعة، والمطابقة عليها هي بس. */
  const identityOf = c => [c.id, c.customerId, c.uid, c.uid ? 'google_' + c.uid : null,
    ...(Array.isArray(c.linkedCustomerIds) ? c.linkedCustomerIds : [])]
    .filter(Boolean).map(String);
  let wanted = null;
  if (isCustomer) {
    wanted = new Set([targetId, targetUid, targetUid ? 'google_' + String(targetUid) : null]
      .filter(Boolean).map(String));
    let grew = true;
    while (grew) {
      grew = false;
      for (const c of customers) {
        const ids = identityOf(c);
        if (ids.some(id => wanted.has(id)))
          for (const id of ids) if (!wanted.has(id)) { wanted.add(id); grew = true; }
      }
    }
  }
  const isTarget = c => !isCustomer || identityOf(c).some(id => wanted.has(id));
  const pool = isCustomer ? customers.filter(isTarget) : customers;
  return { pool, isCustomer };
}
export function tokensFor(n, customers) {
  const { pool, isCustomer } = poolFor(n, customers);
  const tokens = [];
  for (const c of pool) {
    if (!n.excludeDeviceHash && n.excludeCustomerId && String(c.id) === String(n.excludeCustomerId)) continue;
    if (!n.excludeDeviceHash && n.excludeUid && c.uid && String(c.uid) === String(n.excludeUid)) continue;
    /* رسالة لعميل معين توصل لتوكنه في أي متجر اتحفظ فيه؛ عزل المتاجر
       يفضل للإعلانات والدردشة العامة بس. */
    if (!isCustomer) {
      /* v404: مجموعة المستند هي مصدر الحقيقة لمتجره. حقل pushStoreIds
         قديم/ناقص كان ممكن يستبعد جهازًا مستنده موجود فعلًا في متجر
         الإرسال، فيوصل الإشعار لأجهزة تانية والتليفون ده لا. */
      const docStore = c._collectionStoreId || c.storeId;
      if (n.storeId && docStore && String(docStore) !== String(n.storeId)) continue;
    }
    for (const token of (Array.isArray(c.fcmTokens) ? c.fcmTokens : [])) {
      if (typeof token !== 'string' || token.length <= 20) continue;
      
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      if (n.excludeDeviceHash && tokenHash === String(n.excludeDeviceHash)) continue;
      /* v363: التذكير ما يستبعدش اللي وصلهم الإشعار الأصلي */
      const deliveredField = n.pushKind === 'reminder' ? 'pushReminderDeliveredTokenHashes' : 'pushDeliveredTokenHashes';
      if (Array.isArray(n[deliveredField]) && n[deliveredField].includes(tokenHash)) continue;
      if (!tokens.some(x => x.token === token))
        tokens.push({ token, customerId: c.id });
    }
  }
  return tokens.slice(0, MAX_TOKENS);
}

/* رسالة دردشة عامة/للكل تتحول لإشعار Push لكل مفعّل في نفس المتجر,"""
new="""/* v430: اشتراكات Web Push القياسية لنفس المستهدفين. الاستبعاد
   والتسليم بيتحسبوا ببصمة SHA-256 للـendpoint زي بصمة التوكن،
   فحقل pushDeliveredTokenHashes بيغطي الاتنين من غير تكرار. */
export function subscriptionsFor(n, customers) {
  const { pool, isCustomer } = poolFor(n, customers);
  const subs = [];
  for (const c of pool) {
    if (!n.excludeDeviceHash && n.excludeCustomerId && String(c.id) === String(n.excludeCustomerId)) continue;
    if (!n.excludeDeviceHash && n.excludeUid && c.uid && String(c.uid) === String(n.excludeUid)) continue;
    if (!isCustomer) {
      const docStore = c._collectionStoreId || c.storeId;
      if (n.storeId && docStore && String(docStore) !== String(n.storeId)) continue;
    }
    for (const sub of (Array.isArray(c.webPushSubscriptions) ? c.webPushSubscriptions : [])) {
      if (!sub || typeof sub.endpoint !== 'string' || !sub.endpoint.startsWith('https://')) continue;
      if (!sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') continue;
      const endpointHash = crypto.createHash('sha256').update(sub.endpoint).digest('hex');
      if (n.excludeDeviceHash && endpointHash === String(n.excludeDeviceHash)) continue;
      const deliveredField = n.pushKind === 'reminder' ? 'pushReminderDeliveredTokenHashes' : 'pushDeliveredTokenHashes';
      if (Array.isArray(n[deliveredField]) && n[deliveredField].includes(endpointHash)) continue;
      if (!subs.some(x => x.subscription.endpoint === sub.endpoint))
        subs.push({ subscription: sub, customerId: c.id });
    }
  }
  return subs.slice(0, MAX_TOKENS);
}

/* رسالة دردشة عامة/للكل تتحول لإشعار Push لكل مفعّل في نفس المتجر،
   ما عدا صاحب الرسالة. المحذوفة والفاضية ما تتبعتش. */
export function chatNotification(m, storeId = 'main') {
  if (!m || m.deleted === true) return null;
  const text = String(m.text || '').trim();
  const hasAttachment = !!(m.attachment && (m.attachment.url || m.attachment.name));
  if (!text && !hasAttachment) return null;
  const isAdmin = m.sender === 'admin' || m.senderRole === 'admin';
  const name = isAdmin ? 'إدارة متجر النور' : String(m.customerName || m.senderName || 'عضو').slice(0, 60);
  const sid = String(storeId || 'main'); /* v363: متجر المجموعة الحقيقي */
  return {
    ...m,
    storeId: sid,
    /* customerId بتاع الرسالة هو صاحبها، مش المستهدف: لازم يتصفّر
       وإلا tokensFor يعامل الإشعار كأنه لعميل واحد. */
    customerId: null,
    targetId: null,
    target: 'all',
    type: 'public_chat',
    title: name,
    message: text ? text.slice(0, 180) : '📎 مرفق جديد في الدردشة',
    createdAt: Number(m.createdAt || m.createdAtMs || 0),
    pushLookbackMs: CHAT_LOOKBACK_MS,
    excludeCustomerId: !isAdmin && m.customerId ? String(m.customerId) : (m.customerId === 'admin_store' ? 'admin_store' : null),
    excludeUid: m.senderUid || m.uid || null,
    excludeDeviceHash: m.senderDeviceHash || null,
    tag: 'public-chat-' + sid + '-' + String(m.id || m.createdAt || ''),
    url: STORE_URL + '/?view=chat' + (sid !== 'main' ? '&store=' + encodeURIComponent(sid) : '')
  };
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
    if (!res.ok) { const e = new Error('Firestore list ' + collection + ' failed: HTTP ' + res.status); e.status = res.status; throw e; }
    for (const d of (data.documents || [])) docs.push(Object.assign({ id: d.name.split('/').pop(), _name: d.name }, decodeFields(d.fields)));
    pageToken = data.nextPageToken || '';
  } while (pageToken && docs.length < 2000);
  return docs;
}
/* أحدث رسائل الدردشة بس مرتبة تنازليًا، بدل قراءة المجموعة كلها بترتيب المعرف. */
async function fsRecent(base, token, collectionPath, limit) {
  const parts = collectionPath.split('/');
  const collectionId = parts.pop();
  const parent = parts.length ? base + '/' + parts.map(encodeURIComponent).join('/') : base;
  const res = await fetch(parent + ':runQuery', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId }],
      orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
      limit
    } })
  });
  const data = await res.json().catch(() => []);
  if (!res.ok) { const e = new Error('Firestore query ' + collectionPath + ' failed: HTTP ' + res.status); e.status = res.status; throw e; }
  const docs = [];
  for (const row of (Array.isArray(data) ? data : [])) {
    const d = row && row.document;
    if (d) docs.push(Object.assign({ id: d.name.split('/').pop(), _name: d.name }, decodeFields(d.fields)));
  }
  return docs;
}
/* استعلام خفيف للمراقبة: الجديد بس من وقت معين، بدل قراءة المجموعة كلها
   كل مرة، عشان ما نخلصش حصة قراءات Firestore المجانية. */
async function fsSince(base, token, collectionPath, field, sinceMs, limit = 30) {
  const parts = collectionPath.split('/');
  const collectionId = parts.pop();
  const parent = parts.length ? base + '/' + parts.map(encodeURIComponent).join('/') : base;
  const res = await fetch(parent + ':runQuery', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId }],
      where: { fieldFilter: { field: { fieldPath: field }, op: 'GREATER_THAN_OR_EQUAL',
        value: { timestampValue: new Date(sinceMs).toISOString() } } },
      orderBy: [{ field: { fieldPath: field }, direction: 'ASCENDING' }],
      limit
    } })
  });
  const data = await res.json().catch(() => []);
  if (!res.ok) { const e = new Error('Firestore since-query ' + collectionPath + ' failed: HTTP ' + res.status); e.status = res.status; throw e; }
  const docs = [];
  for (const row of (Array.isArray(data) ? data : [])) {
    const d = row && row.document;
    if (d) docs.push(Object.assign({ id: d.name.split('/').pop(), _name: d.name }, decodeFields(d.fields)));
  }
  return docs;
}
/* v370: اللي فعّلوا الإشعارات بس، مش مجموعة العملاء كلها. المسح الشامل
   كل ٥ دقائق (إشعارات ٢٠٠ + عملاء ٥٠٠ + دردشة ١٠٠ + كل متجر مستقل)
   كان بيعدي حصة ٥٠ ألف قراءة/يوم لوحده وجاب 429 وقّف الإشعارات. */
async function fsTokenHolders(base, token, collectionPath) {
  const parts = collectionPath.split('/');
  const collectionId = parts.pop();
  const parent = parts.length ? base + '/' + parts.map(encodeURIComponent).join('/') : base;
  /* v371: نفس سلسلة الـWorker — pushEnabledAt لوحده رجع صفر رغم
     مشتركين، فبدائل موجهة على حاملي التوكن بس، من غير مسح شامل. */
  const queries = [
    { where: { fieldFilter: { field: { fieldPath: 'hasPushToken' }, op: 'EQUAL', value: { booleanValue: true } } } },
    /* v430: حاملو اشتراك Web Push القياسي (سامسونج) ممكن ما يكونش
       عندهم fcmTokens أصلًا، فاستعلام مستقل عليهم. */
    { where: { fieldFilter: { field: { fieldPath: 'hasWebPush' }, op: 'EQUAL', value: { booleanValue: true } } } },
    { orderBy: [{ field: { fieldPath: 'fcmTokens' }, direction: 'ASCENDING' }] },
    { where: { fieldFilter: { field: { fieldPath: 'pushEnabledAt' }, op: 'GREATER_THAN_OR_EQUAL',
        value: { timestampValue: '2020-01-01T00:00:00Z' } } },
      orderBy: [{ field: { fieldPath: 'pushEnabledAt' }, direction: 'DESCENDING' }] }
  ];
  /* v400: نفس إصلاح الـWorker — دمج الاستعلامين الأول والتاني بدل
     الوقوف عند أول نتيجة، عشان أجهزة الحفظ الاحتياطي من غير
     hasPushToken ما تقعش من الإرسال للكل. */
  const byName = new Map();
  let docs = [];
  for (let qi = 0; qi < queries.length; qi++) {
    const q = queries[qi];
    if (qi === 3 && [...byName.values()].some(c => Array.isArray(c.fcmTokens) && c.fcmTokens.some(t => typeof t === 'string' && t.length > 20))) break;
    const res = await fetch(parent + ':runQuery', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: {
        from: [{ collectionId }],
        select: { fields: ['fcmTokens','webPushSubscriptions','customerId','uid','linkedCustomerIds','storeId','pushStoreIds'].map(f => ({ fieldPath: f })) },
        ...q, limit: 500
      } })
    });
    const data = await res.json().catch(() => []);
    if (!res.ok) { const e = new Error('Firestore token-holders query failed: HTTP ' + res.status); e.status = res.status; throw e; }
    docs = [];
    for (const row of (Array.isArray(data) ? data : [])) {
      const d = row && row.document;
      if (d) docs.push(Object.assign({ id: d.name.split('/').pop(), _name: d.name }, decodeFields(d.fields)));
    }
    for (const c of docs) if (!byName.has(c._name)) byName.set(c._name, c);
  }
  return [...byName.values()];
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
    /* v406: حمولة إشعار صريحة + data. الإرسال data-only كان بيعدي
       على الكمبيوتر والتليفونات وقفت تعرضه؛ عامل الخدمة بتاعنا هو
       اللي يعرض مرة واحدة بالوسم الفريد، فمفيش عرض مزدوج، وحمولة
       الإشعار بتخلي متصفح التليفون يعاملها كإشعار نظام حقيقي. */
    body: JSON.stringify({ message: {
      token: deviceToken,
      data: Object.fromEntries(Object.entries({ ...data, title, body }).map(([k, v]) => [k, String(v ?? '')])),
      webpush: {
        headers: { Urgency: 'high', TTL: '86400' },
        /* v429: حمولة إشعار صريحة رجعت. data-only كانت بتتعرض على
           الكمبيوتر والتليفونات تبتلعها، فالإرسال يقول «وصل» ومفيش
           حاجة بره التليفون. نفس الوسم في data وnotification،
           فعامل الخدمة يعرض مرة واحدة بالوسم ومفيش تكرار. */
        notification: {
          title, body,
          icon: STORE_URL + '/notification-icon-192.png',
          badge: STORE_URL + '/notification-badge.png',
          tag: String(data.tag || data.notificationId || 'noor-notification'),
          renotify: true,
          vibrate: [300, 100, 300],
          data: { url: String(data.url || STORE_URL) }
        },
        fcm_options: { link: STORE_URL }
      }
    } })
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, body: text.slice(0, 500) };
}

/* ===== v430: Web Push القياسي (RFC 8030 + RFC 8291 aes128gcm) =====
   تنفيذ مباشر بـnode:crypto من غير مكتبات خارجية، لأن الـworkflow
   بيشغّل node على طول من غير npm install. الحمولة JSON بنفس شكل
   اللي sw.js بيعرضه: {data:{title,body,tag,url}}. */
function b64urlDecode(str) {
  return Buffer.from(String(str).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}
function hkdfExtract(salt, ikm) {
  return crypto.createHmac('sha256', salt).update(ikm).digest();
}
function hkdfExpand(prk, info, length) {
  const out = [];
  let t = Buffer.alloc(0);
  for (let i = 1; Buffer.concat(out).length < length; i++) {
    t = crypto.createHmac('sha256', prk).update(Buffer.concat([t, info, Buffer.from([i])])).digest();
    out.push(t);
  }
  return Buffer.concat(out).subarray(0, length);
}
export function vapidPublicKeyFromPrivate(privateKeyB64) {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(b64urlDecode(privateKeyB64));
  return b64url(ecdh.getPublicKey(null, 'uncompressed'));
}
export function encryptWebPushPayload(subscription, payloadText) {
  const uaPublic = b64urlDecode(subscription.keys.p256dh);
  const authSecret = b64urlDecode(subscription.keys.auth);
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey(null, 'uncompressed');
  const ecdhSecret = ecdh.computeSecret(uaPublic);
  const salt = crypto.randomBytes(16);
  const prkKey = hkdfExtract(authSecret, ecdhSecret);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'utf8'), uaPublic, asPublic]);
  const ikm = hkdfExpand(prkKey, keyInfo, 32);
  const prk = hkdfExtract(salt, ikm);
  const cek = hkdfExpand(prk, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16);
  const nonce = hkdfExpand(prk, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12);
  const plaintext = Buffer.concat([Buffer.from(payloadText, 'utf8'), Buffer.from([2])]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096, 0);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, ciphertext]);
}
export function vapidAuthorization(endpoint, privateKeyB64, subject) {
  const aud = new URL(endpoint).origin;
  const header = b64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claim = b64url(JSON.stringify({
    aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject
  }));
  const unsigned = header + '.' + claim;
  const publicKey = b64urlDecode(vapidPublicKeyFromPrivate(privateKeyB64));
  const key = crypto.createPrivateKey({ format: 'jwk', key: {
    kty: 'EC', crv: 'P-256',
    x: b64url(publicKey.subarray(1, 33)), y: b64url(publicKey.subarray(33, 65)),
    d: privateKeyB64
  } });
  const signature = crypto.sign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' });
  return 'vapid t=' + unsigned + '.' + b64url(signature) + ', k=' + b64url(publicKey);
}
async function sendWebPush(subscription, payloadObj) {
  const body = encryptWebPushPayload(subscription, JSON.stringify(payloadObj));
  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: vapidAuthorization(subscription.endpoint, WEBPUSH_VAPID_PRIVATE_KEY, WEBPUSH_VAPID_SUBJECT),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400', Urgency: 'high'
    },
    body
  });
  const text = await res.text().catch(() => '');
  return { ok: res.status >= 200 && res.status < 300, status: res.status, body: text.slice(0, 500) };
}

/* حالة المراقبة جوه نفس التشغيلة: توكنات ومتاجر متكاشة، واللي اتبعت
   ما يتبعتش تاني حتى لو الاستعلام الخفيف رجّعه في التداخل. */
const watchState = { customers: null, stores: null, sentKeys: new Set(), pending: [], lastPollAt: 0, pollCount: 0 };
export async function main(light = false) {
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
  const since = watchState.lastPollAt ? watchState.lastPollAt - 10000 : Date.now() - 60000; /* v370: تداخل ١٠ ثواني بس، مش دقيقة إعادة قراءة */
  watchState.pollCount++;
  /* المتاجر المستقلة والتوكنات الجديدة كل دقيقة، والدردشة/الإعلانات
     الرئيسية كل مرة: توازن بين السرعة وحصة القراءات المجانية. */
  const deepPoll = !light || watchState.pollCount % 3 === 0;
  let notifications = [], customers, stores;
  if (!light) {
    const [rootNotifications, rootCustomers, rootStores, rootChat] = await Promise.all([
      fsRecent(base, token, 'notifications', 30),
      fsTokenHolders(base, token, 'customers'),
      fsList(base, token, 'stores', 200).catch(err => { console.log('Stores list skipped: ' + err.message); return []; }),
      fsRecent(base, token, 'publicChatMessages', 15)
        .catch(err => { console.log('Public chat push scan skipped: ' + err.message); return []; })
    ]);
    stores = rootStores;
    notifications = rootNotifications.map(n => ({ ...n, storeId: 'main' }));
    for (const m of rootChat) { const n = chatNotification(m, 'main'); if (n) notifications.push(n); }
    customers = rootCustomers.map(c => ({ ...c, storeId: c.storeId || 'main', _collectionStoreId: 'main' }));
    for (const store of stores) {
      if (!store.id || store.id === 'main') continue;
      try {
        const [storeNotifications, storeCustomers, storeChat] = await Promise.all([
          fsRecent(base, token, 'stores/' + encodeURIComponent(store.id) + '/notifications', 15),
          fsTokenHolders(base, token, 'stores/' + encodeURIComponent(store.id) + '/customers'),
          fsRecent(base, token, 'stores/' + encodeURIComponent(store.id) + '/publicChatMessages', 10)
            .catch(err => { console.log('Store public chat push scan skipped ' + store.id + ': ' + err.message); return []; })
        ]);
        notifications.push(...storeNotifications.map(n => ({ ...n, storeId: store.id })));
        for (const m of storeChat) { const n = chatNotification(m, store.id); if (n) notifications.push(n); }
        customers.push(...storeCustomers.map(c => ({ ...c, storeId: c.storeId || store.id, _collectionStoreId: store.id })));
      } catch (err) { console.log('Store push scan skipped ' + store.id + ': ' + err.message); }
    }
    watchState.customers = customers; watchState.stores = stores;
  } else {
    stores = watchState.stores || [];
    customers = watchState.customers || [];
    const jobs = [
      fsSince(base, token, 'notifications', 'createdAt', since).catch(() => []),
      fsSince(base, token, 'publicChatMessages', 'createdAt', since).catch(() => [])
    ];
    if (deepPoll) jobs.push(fsSince(base, token, 'customers', 'pushEnabledAt', since).catch(() => []));
    const [newNotifications, newChat, newCustomers] = await Promise.all(jobs);
    notifications = newNotifications.map(n => ({ ...n, storeId: 'main' }));
    for (const m of newChat) { const n = chatNotification(m, 'main'); if (n) notifications.push(n); }
    for (const c of (newCustomers || [])) {
      const mapped = { ...c, storeId: c.storeId || 'main', _collectionStoreId: 'main' };
      const i = customers.findIndex(x => x._name === mapped._name);
      if (i >= 0) customers[i] = mapped; else customers.push(mapped);
    }
    if (deepPoll) for (const store of stores) {
      if (!store.id || store.id === 'main') continue;
      const prefix = 'stores/' + encodeURIComponent(store.id) + '/';
      try {
        const [sn, sc, schat] = await Promise.all([
          fsSince(base, token, prefix + 'notifications', 'createdAt', since).catch(() => []),
          fsSince(base, token, prefix + 'customers', 'pushEnabledAt', since).catch(() => []),
          fsSince(base, token, prefix + 'publicChatMessages', 'createdAt', since).catch(() => [])
        ]);
        notifications.push(...sn.map(n => ({ ...n, storeId: store.id })));
        for (const m of schat) { const n = chatNotification(m, store.id); if (n) notifications.push(n); }
        for (const c of sc) {
          const mapped = { ...c, storeId: c.storeId || store.id, _collectionStoreId: store.id };
          const i = customers.findIndex(x => x._name === mapped._name);
          if (i >= 0) customers[i] = mapped; else customers.push(mapped);
        }
      } catch (_) {}
    }
    /* اللي كان مستني توكن يتعاد مع كل مرة لحد ما يتبعت. */
    notifications.push(...watchState.pending);
    watchState.pending = [];
  }
  watchState.lastPollAt = Date.now();
  notifications.sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
  const now = Date.now();
  let sent = 0, failed = 0, processed = 0;
  const invalidByCustomer = new Map();
  const invalidSubsByCustomer = new Map(); /* v430 */
  for (const n of notifications) {
    for (const kind of dueKinds(n, now)) {
      const sentKey = n._name + ':' + kind;
      if (watchState.sentKeys.has(sentKey)) continue;
      const targets = tokensFor({ ...n, pushKind: kind }, customers);
      /* v430: اشتراكات Web Push القياسية (سامسونج) لنفس المستهدفين.
         من غير سر VAPID ما بتتبعتش، ولو هي الهدف الوحيد الإشعار
         ما يتعلمش اتبعت عشان يتبعت أول ما السر يتحط. */
      const wpAll = subscriptionsFor({ ...n, pushKind: kind }, customers);
      const wpTargets = WEBPUSH_VAPID_PRIVATE_KEY ? wpAll : [];
      const totalTargets = targets.length + wpTargets.length;
      processed++;
      const claimField = kind === 'reminder' ? 'pushReminderClaimedAt' : 'pushClaimedAt';
      const sentField = kind === 'reminder' ? 'pushReminderSentAt' : 'pushSentAt';
      console.log((DRY_RUN ? '[dry-run] ' : '') + kind + ' notification ' + n.id + ' -> ' + targets.length + ' token(s), ' + wpTargets.length + ' webpush subscription(s)' + (wpAll.length && !WEBPUSH_VAPID_PRIVATE_KEY ? ' (' + wpAll.length + ' skipped: WEBPUSH_VAPID_PRIVATE_KEY secret not set)' : ''));
      const deliveredField = kind === 'reminder' ? 'pushReminderDeliveredTokenHashes' : 'pushDeliveredTokenHashes';
      if (!totalTargets && !wpAll.length && Array.isArray(n[deliveredField]) && n[deliveredField].length) {
        watchState.sentKeys.add(sentKey);
        await fsPatch(base, token, n._name, { [sentField]: new Date(), pushLastResult: kind + ':all-delivered' });
        continue;
      }
      if (!totalTargets) {
        if (wpAll.length && !WEBPUSH_VAPID_PRIVATE_KEY) {
          if (n.pushLastResult !== kind + ':no-vapid-key')
            await fsPatch(base, token, n._name, { pushLastResult: kind + ':no-vapid-key' });
          if (!watchState.pending.some(x => x._name === n._name)) watchState.pending.push(n);
          continue;
        }
        /* ما نعلّمهوش اتبعت: العميل ممكن يفعّل الإشعارات بعد الإعلان،
           فيوصله في التشغيل اللي بعده طول ما الإعلان لسه في مهلة الإرسال. */
        if (n.pushLastResult !== kind + ':no-tokens-yet')
          await fsPatch(base, token, n._name, { pushLastResult: kind + ':no-tokens-yet' });
        if (!watchState.pending.some(x => x._name === n._name)) watchState.pending.push(n);
        continue;
      }
      /* Claim first so a later run cannot resend even if this run dies mid-send. */
      await fsPatch(base, token, n._name, { [claimField]: new Date() });
      let okCount = 0, failCount = 0;
      const deliveredHashes = [...(Array.isArray(n[deliveredField]) ? n[deliveredField] : [])];
      const title = (kind === 'reminder' ? 'تذكير: ' : '') + (n.title || 'متجر النور');
      const body = n.message || n.body || 'عندك إشعار جديد من متجر النور';
      /* إرسال متوازي على دفعات بدل واحد واحد، فالإعلان يوصل الكل بسرعة. */
      for (let i = 0; i < targets.length; i += 20) {
        await Promise.all(targets.slice(i, i + 20).map(async target => {
          if (DRY_RUN) { okCount++; return; }
          const res = await sendFcm(sa.project_id, token, target.token, title, body,
            { notificationId: n.id, tag: n.tag || (kind + '-' + String(n.id || '')), url: n.url || STORE_URL });
          if (res.ok) { okCount++; deliveredHashes.push(crypto.createHash('sha256').update(target.token).digest('hex')); }
          else {
            failCount++;
            console.log('FCM failed HTTP ' + res.status + ' for customer ' + target.customerId + ': ' + res.body);
            if (/UNREGISTERED|registration-token-not-registered|invalid-registration-token/i.test(res.body)) {
              if (!invalidByCustomer.has(target.customerId)) invalidByCustomer.set(target.customerId, new Set());
              invalidByCustomer.get(target.customerId).add(target.token);
            }
          }
        }));
      }
      /* v430: إرسال Web Push القياسي بنفس الوسم الفريد، فلو الجهاز
         عنده FCM واشتراك قياسي معًا العرض بيحصل مرة واحدة بالوسم. */
      for (let i = 0; i < wpTargets.length; i += 20) {
        await Promise.all(wpTargets.slice(i, i + 20).map(async target => {
          if (DRY_RUN) { okCount++; return; }
          try {
            const res = await sendWebPush(target.subscription, { data: {
              title, body,
              tag: String(n.tag || (kind + '-' + String(n.id || ''))),
              notificationId: String(n.id || ''),
              url: String(n.url || STORE_URL)
            } });
            if (res.ok) { okCount++; deliveredHashes.push(crypto.createHash('sha256').update(target.subscription.endpoint).digest('hex')); }
            else {
              failCount++;
              console.log('WebPush failed HTTP ' + res.status + ' for customer ' + target.customerId + ': ' + res.body);
              if (res.status === 404 || res.status === 410) {
                if (!invalidSubsByCustomer.has(target.customerId)) invalidSubsByCustomer.set(target.customerId, new Set());
                invalidSubsByCustomer.get(target.customerId).add(target.subscription.endpoint);
              }
            }
          } catch (err) {
            failCount++;
            console.log('WebPush error for customer ' + target.customerId + ': ' + (err && err.message ? err.message : err));
          }
        }));
      }
      sent += okCount; failed += failCount;
      if (okCount > 0 && failCount === 0) {
        watchState.sentKeys.add(sentKey);
        await fsPatch(base, token, n._name, {
          [sentField]: new Date(),
          pushSentCount: okCount, pushFailedCount: 0,
          [deliveredField]: deliveredHashes,
          pushLastResult: kind + ':sent=' + okCount + ',failed=0'
        });
      } else if (okCount > 0) {
        /* v360: نجاح جزئي ما يتعلّمش «اتبعت»؛ الفاشل يتعاد له لوحده
           والمحاولة الجاية تستبعد اللي وصلهم بالبصمة. */
        await fsPatch(base, token, n._name, {
          [claimField]: null,
          pushSentCount: okCount, pushFailedCount: failCount,
          [deliveredField]: deliveredHashes,
          pushLastResult: kind + ':partial-retry sent=' + okCount + ',failed=' + failCount
        });
        if (!watchState.pending.some(x => x._name === n._name)) watchState.pending.push({ ...n, [deliveredField]: deliveredHashes, pushClaimedAt: null });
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
  for (const [customerId, invalid] of invalidSubsByCustomer) {
    const customer = customers.find(c => String(c.id) === String(customerId));
    if (!customer) continue;
    const kept = (customer.webPushSubscriptions || []).filter(x => x && !invalid.has(x.endpoint));
    await fsPatch(base, token, customer._name, { webPushSubscriptions: kept });
    console.log('Removed ' + invalid.size + ' expired webpush subscription(s) for customer ' + customerId);
  }
  console.log('Push run done. processed=' + processed + ' sent=' + sent + ' failed=' + failed + (DRY_RUN ? ' (dry-run)' : ''));
  return { processed, sent, failed };
}

export async function runWatch() {
  const started = Date.now();
  let result;
  try { result = await main(false); }
  catch (err) {
    /* v370: 429 = حصة اليوم خلصت؛ أي محاولة تانية حرق على الفاضي.
       نوقف بهدوء والتشغيلة الجاية بعد تجديد الحصة تكمل. */
    if (err && err.status === 429) { console.log('Firestore quota exhausted (429); stopping until quota resets.'); return { skipped: 'quota' }; }
    throw err;
  }
  while (WATCH_MS && Date.now() - started + POLL_MS <= WATCH_MS) {
    await new Promise(r => setTimeout(r, POLL_MS));
    try { result = await main(true); }
    catch (err) {
      console.log('Push poll skipped: ' + (err && err.message ? err.message : err));
      if (err && err.status === 429) break;
    }
  }
  return result;
}
if (import.meta.url === 'file://' + process.argv[1]) {
  runWatch().catch(err => { console.error(err && err.message ? err.message : err); process.exit(1); });
}
