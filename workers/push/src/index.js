/*
 * متجر النور — مرسِل Push الفوري (Cloudflare Worker) v430.
 *
 * لوحة الإدارة بتنادي POST /notify بـ{kind:"notification", id, storeId}
 * بعد حفظ الإشعار في Firestore، والـWorker بيقرأ الإشعار والعملاء
 * المشتركين وبيبعت فورًا بطريقتين:
 *   1. FCM HTTP v1 لتوكنات fcmTokens (Chrome/Edge/Firefox).
 *   2. Web Push القياسي RFC 8030/8291 لاشتراكات webPushSubscriptions
 *      (متصفح سامسونج وغيره مما لا يدعمه FCM).
 * نفس منطق الاستهداف وتوسيع الهوية بتاع مرسِل GitHub الاحتياطي
 * (.github/scripts/send-push.mjs)، ونفس الوسم الفريد، وحقول
 * pushSentAt/pushDeliveredTokenHashes بتتعلّم عشان الاحتياطي ما
 * يبعتش نفس الإشعار تاني.
 *
 * الأسرار (Cloudflare Secrets فقط، مش في الكود أبدًا):
 *   FIREBASE_SERVICE_ACCOUNT_JSON  JSON حساب خدمة Firebase كاملًا.
 *   WEBPUSH_VAPID_PRIVATE_KEY      مفتاح VAPID الخاص (base64url).
 * متغيرات اختيارية: STORE_URL، WEBPUSH_VAPID_SUBJECT، ALLOWED_ORIGINS.
 */

/* المفتاح العام المقابل للسر، وهو نفسه NOOR_WEBPUSH_VAPID_PUBLIC_KEY
   في app-main.js. العام مش سر. */
const WEBPUSH_VAPID_PUBLIC_KEY =
  "BLjGBIBRh01AHwVbPQoz6LFYmUvYAe6RBPHDiF5e1trrJVDydxe4DxkvizmIV_Q0y3hLLLDuLpFg16YXsynAsSA";

const DEFAULT_STORE_URL = "https://ahmedmohmedaboelezz6-alt.github.io/AlNoorStore-App";

/* ---------- أدوات base64url / Firestore REST ---------- */
function b64urlBytes(bytes) {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function b64urlText(text) {
  return b64urlBytes(new TextEncoder().encode(text));
}
function b64urlDecode(str) {
  const b64 = String(str).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function decodeValue(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return !!v.booleanValue;
  if ("timestampValue" in v) return Date.parse(v.timestampValue);
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decodeValue);
  if ("mapValue" in v) return decodeFields(v.mapValue.fields || {});
  return null;
}
function decodeFields(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields || {})) out[k] = decodeValue(v);
  return out;
}
function encodeValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number")
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeValue) } };
  if (v && typeof v === "object")
    return {
      mapValue: {
        fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeValue(x)])),
      },
    };
  return { stringValue: String(v) };
}
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/* ---------- Google OAuth بحساب الخدمة ---------- */
async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64urlText(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64urlText(
    JSON.stringify({
      iss: sa.client_email,
      scope:
        "https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const unsigned = header + "." + claim;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const key = await crypto.subtle.importKey(
    "pkcs8",
    b64urlDecode(pem.replace(/\+/g, "-").replace(/\//g, "_")),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsigned)
  );
  const jwt = unsigned + "." + b64urlBytes(signature);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error("OAuth failed: HTTP " + res.status);
  return data.access_token;
}

async function fsGet(base, token, path) {
  const res = await fetch(base + "/" + path, {
    headers: { Authorization: "Bearer " + token },
  });
  if (res.status === 404) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error("Firestore get failed: HTTP " + res.status);
  return Object.assign(
    { id: data.name.split("/").pop(), _name: data.name },
    decodeFields(data.fields)
  );
}
async function fsQuery(base, token, collectionPath, structuredQuery) {
  const parts = collectionPath.split("/");
  const collectionId = parts.pop();
  const parent = parts.length
    ? base + "/" + parts.map(encodeURIComponent).join("/")
    : base;
  const res = await fetch(parent + ":runQuery", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId }], ...structuredQuery } }),
  });
  const data = await res.json().catch(() => []);
  if (!res.ok) throw new Error("Firestore query failed: HTTP " + res.status);
  const docs = [];
  for (const row of Array.isArray(data) ? data : []) {
    const d = row && row.document;
    if (d)
      docs.push(
        Object.assign({ id: d.name.split("/").pop(), _name: d.name }, decodeFields(d.fields))
      );
  }
  return docs;
}
/* حاملو الاشتراك بس: hasPushToken (FCM وسامسونج معًا، لأن العميل
   بيعلّمها في الحفظين) وhasWebPush احتياطيًا. */
async function fsSubscribers(base, token, collectionPath) {
  const select = {
    fields: [
      "fcmTokens",
      "webPushSubscriptions",
      "customerId",
      "uid",
      "linkedCustomerIds",
      "storeId",
      "pushStoreIds",
    ].map((f) => ({ fieldPath: f })),
  };
  const byName = new Map();
  for (const field of ["hasPushToken", "hasWebPush"]) {
    const docs = await fsQuery(base, token, collectionPath, {
      select,
      where: {
        fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: { booleanValue: true } },
      },
      limit: 500,
    }).catch(() => []);
    for (const c of docs) if (!byName.has(c._name)) byName.set(c._name, c);
  }
  return [...byName.values()];
}
async function fsPatch(token, docName, fields) {
  const mask = Object.keys(fields)
    .map((k) => "updateMask.fieldPaths=" + encodeURIComponent(k))
    .join("&");
  const res = await fetch("https://firestore.googleapis.com/v1/" + docName + "?" + mask, {
    method: "PATCH",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({
      fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, encodeValue(v)])),
    }),
  });
  if (!res.ok) throw new Error("Firestore patch failed: HTTP " + res.status);
}
async function fsCreate(base, token, collection, fields) {
  const res = await fetch(base + "/" + collection, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, encodeValue(v)])) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.name) throw new Error("Firestore create failed: HTTP " + res.status);
  return data.name.split("/").pop();
}
async function fsDelete(base, token, path) {
  const res = await fetch(base + "/" + path, { method: "DELETE", headers: { Authorization: "Bearer " + token } });
  if (!res.ok && res.status !== 404) throw new Error("Firestore delete failed: HTTP " + res.status);
}
function officeAuthorized(request, env) {
  const expected = String(env.OFFICE_TOKEN || "");
  const given = String(request.headers.get("X-Office-Token") || "");
  if (!expected || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/* ---------- الاستهداف: نفس منطق send-push.mjs ---------- */
function poolFor(n, customers) {
  const targetId = n.targetId || n.customerId || null;
  const targetUid = n.targetUid || null;
  const isCustomer = n.target === "customer" || !!targetId;
  const identityOf = (c) =>
    [
      c.id,
      c.customerId,
      c.uid,
      c.uid ? "google_" + c.uid : null,
      ...(Array.isArray(c.linkedCustomerIds) ? c.linkedCustomerIds : []),
    ]
      .filter(Boolean)
      .map(String);
  let wanted = null;
  if (isCustomer) {
    wanted = new Set(
      [targetId, targetUid, targetUid ? "google_" + String(targetUid) : null]
        .filter(Boolean)
        .map(String)
    );
    let grew = true;
    while (grew) {
      grew = false;
      for (const c of customers) {
        const ids = identityOf(c);
        if (ids.some((id) => wanted.has(id)))
          for (const id of ids)
            if (!wanted.has(id)) {
              wanted.add(id);
              grew = true;
            }
      }
    }
  }
  const pool = isCustomer
    ? customers.filter((c) => identityOf(c).some((id) => wanted.has(id)))
    : customers;
  return { pool, isCustomer };
}
async function targetsFor(n, customers, deliveredField) {
  const { pool, isCustomer } = poolFor(n, customers);
  const delivered = new Set(Array.isArray(n[deliveredField]) ? n[deliveredField] : []);
  const tokens = [];
  const subscriptions = [];
  for (const c of pool) {
    if (!n.excludeDeviceHash && n.excludeCustomerId && String(c.id) === String(n.excludeCustomerId))
      continue;
    if (!n.excludeDeviceHash && n.excludeUid && c.uid && String(c.uid) === String(n.excludeUid))
      continue;
    if (!isCustomer) {
      const docStore = c._collectionStoreId || c.storeId;
      if (n.storeId && docStore && String(docStore) !== String(n.storeId)) continue;
    }
    for (const token of Array.isArray(c.fcmTokens) ? c.fcmTokens : []) {
      if (typeof token !== "string" || token.length <= 20) continue;
      const hash = await sha256Hex(token);
      if (n.excludeDeviceHash && hash === String(n.excludeDeviceHash)) continue;
      if (delivered.has(hash)) continue;
      if (!tokens.some((x) => x.token === token)) tokens.push({ token, customerId: c.id, hash });
    }
    for (const sub of Array.isArray(c.webPushSubscriptions) ? c.webPushSubscriptions : []) {
      if (!sub || typeof sub.endpoint !== "string" || !sub.endpoint.startsWith("https://"))
        continue;
      if (!sub.keys || typeof sub.keys.p256dh !== "string" || typeof sub.keys.auth !== "string")
        continue;
      const hash = await sha256Hex(sub.endpoint);
      if (n.excludeDeviceHash && hash === String(n.excludeDeviceHash)) continue;
      if (delivered.has(hash)) continue;
      if (!subscriptions.some((x) => x.subscription.endpoint === sub.endpoint))
        subscriptions.push({ subscription: sub, customerId: c.id, hash });
    }
  }
  return { tokens: tokens.slice(0, 500), subscriptions: subscriptions.slice(0, 500) };
}

/* ---------- إرسال FCM ---------- */
async function sendFcm(projectId, token, deviceToken, title, body, data, storeUrl) {
  const res = await fetch(
    "https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send",
    {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          token: deviceToken,
          data: Object.fromEntries(
            Object.entries({ ...data, title, body }).map(([k, v]) => [k, String(v ?? "")])
          ),
          webpush: {
            headers: { Urgency: "high", TTL: "86400" },
            notification: {
              title,
              body,
              icon: storeUrl + "/notification-icon-192.png",
              badge: storeUrl + "/notification-badge.png",
              tag: String(data.tag || data.notificationId || "noor-notification"),
              renotify: true,
              vibrate: [300, 100, 300],
              data: { url: String(data.url || storeUrl) },
            },
            fcm_options: { link: storeUrl },
          },
        },
      }),
    }
  );
  const text = await res.text();
  return { ok: res.ok, status: res.status, body: text.slice(0, 500) };
}

/* ---------- إرسال Web Push القياسي (RFC 8291 aes128gcm) ---------- */
async function hmacSha256(keyBytes, data) {
  const key = await crypto.subtle.importKey(
    "raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, data));
}
/* HKDF-Extract ثم Expand يدويًا بـHMAC: WebCrypto HKDF بيعمل
   الاستخراج بنفسه، وRFC 8291 محتاج مرحلتين منفصلين. */
async function hkdf(salt, ikm, info, length) {
  const prk = await hmacSha256(salt, ikm);
  const out = [];
  let t = new Uint8Array(0);
  let total = 0;
  for (let i = 1; total < length; i++) {
    t = await hmacSha256(prk, new Uint8Array([...t, ...info, i]));
    out.push(t);
    total += t.length;
  }
  return new Uint8Array(out.flatMap((chunk) => [...chunk])).subarray(0, length);
}
async function encryptWebPushPayload(subscription, payloadText) {
  const uaPublic = b64urlDecode(subscription.keys.p256dh);
  const authSecret = b64urlDecode(subscription.keys.auth);
  const ephemeral = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", ephemeral.publicKey));
  const uaKey = await crypto.subtle.importKey(
    "raw",
    uaPublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, ephemeral.privateKey, 256)
  );
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyInfo = new Uint8Array([
    ...new TextEncoder().encode("WebPush: info\0"),
    ...uaPublic,
    ...asPublic,
  ]);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const cek = await hkdf(salt, ikm, new TextEncoder().encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, new TextEncoder().encode("Content-Encoding: nonce\0"), 12);
  const plaintext = new Uint8Array([...new TextEncoder().encode(payloadText), 2]);
  const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, plaintext)
  );
  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return new Uint8Array([...salt, ...rs, asPublic.length, ...asPublic, ...ciphertext]);
}
async function vapidAuthorization(endpoint, privateKeyB64, subject) {
  const aud = new URL(endpoint).origin;
  const header = b64urlText(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claim = b64urlText(
    JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })
  );
  const unsigned = header + "." + claim;
  const publicKey = b64urlDecode(WEBPUSH_VAPID_PUBLIC_KEY);
  const key = await crypto.subtle.importKey(
    "jwk",
    {
      kty: "EC",
      crv: "P-256",
      x: b64urlBytes(publicKey.subarray(1, 33)),
      y: b64urlBytes(publicKey.subarray(33, 65)),
      d: privateKeyB64,
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(unsigned)
  );
  return "vapid t=" + unsigned + "." + b64urlBytes(signature) + ", k=" + WEBPUSH_VAPID_PUBLIC_KEY;
}
async function sendWebPush(env, subscription, payloadObj, storeUrl) {
  const body = await encryptWebPushPayload(subscription, JSON.stringify(payloadObj));
  const res = await fetch(subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidAuthorization(
        subscription.endpoint,
        String(env.WEBPUSH_VAPID_PRIVATE_KEY || "").trim(),
        env.WEBPUSH_VAPID_SUBJECT || storeUrl
      ),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
      Urgency: "high",
    },
    body,
  });
  const text = await res.text().catch(() => "");
  return { ok: res.status >= 200 && res.status < 300, status: res.status, body: text.slice(0, 500) };
}

/* ---------- المعالج الرئيسي ---------- */
function corsHeaders(env, request) {
  const allowed = String(env.ALLOWED_ORIGINS || "https://ahmedmohmedaboelezz6-alt.github.io")
    .split(",")
    .map((s) => s.trim());
  const origin = request.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8",
  };
}
function json(env, request, status, obj) {
  return new Response(JSON.stringify(obj), { status, headers: corsHeaders(env, request) });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers: corsHeaders(env, request) });
    const url = new URL(request.url);
    const isOffice = url.pathname.startsWith("/office/");
    if (request.method !== "POST" || (!url.pathname.endsWith("/notify") && !isOffice))
      return json(env, request, 404, { ok: false, error: "not-found" });
    if (!env.FIREBASE_SERVICE_ACCOUNT_JSON)
      return json(env, request, 500, { ok: false, error: "missing-service-account-secret" });

    let input;
    try {
      input = await request.json();
    } catch (_) {
      return json(env, request, 400, { ok: false, error: "bad-json" });
    }
    if (isOffice) {
      if (!officeAuthorized(request, env))
        return json(env, request, 401, { ok: false, error: "unauthorized" });
      try {
        const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
        const token = await accessToken(sa);
        const base = "https://firestore.googleapis.com/v1/projects/" + sa.project_id + "/databases/(default)/documents";
        if (url.pathname === "/office/publish-ad") {
          const title = String(input.title || "").trim().slice(0, 160);
          const message = String(input.message || input.text || "").trim().slice(0, 1000);
          if (!title && !message) return json(env, request, 400, { ok: false, error: "missing-title-message" });
          const active = input.active !== false;
          const now = new Date();
          const adId = await fsCreate(base, token, "ads", {
            title, message,
            image: String(input.image || input.imageUrl || "").slice(0, 2000),
            buttonText: String(input.buttonText || "").slice(0, 80),
            buttonLink: String(input.buttonLink || input.link || "").slice(0, 2000),
            priority: Number(input.priority) || 0,
            layout: "wide", imageFit: "cover", showText: true, active,
            kind: "store", company: "", placement: "top", startDate: "", endDate: "", price: 0,
            effect: "aurora", speed: "normal", color1: "#f97316", color2: "#f59e0b",
            storeId: "main", source: "office_employee", createdAt: now, updatedAt: now,
          });
          let notificationId = null;
          if (active && input.notify !== false) {
            notificationId = await fsCreate(base, token, "notifications", {
              target: "all", targetId: null, title: title || "إعلان جديد 📢",
              message: message || "شوف أحدث إعلانات المتجر", type: "ad", adId,
              storeId: "main", read: false, createdAt: now,
            }).catch(() => null);
          }
          return json(env, request, 200, { ok: true, adId, active, notificationId });
        }
        if (url.pathname === "/office/delete-ad") {
          const adId = String(input.adId || input.id || "");
          if (!/^[A-Za-z0-9_-]+$/.test(adId)) return json(env, request, 400, { ok: false, error: "bad-ad-id" });
          await fsDelete(base, token, "ads/" + encodeURIComponent(adId));
          return json(env, request, 200, { ok: true, deleted: adId });
        }
        if (url.pathname === "/office/orders") {
          const limit = Math.min(50, Math.max(1, Number(input.limit) || 20));
          const select = { fields: ["status", "total", "paymentMethod", "paymentStatus", "createdAt", "items", "storeId"].map((f) => ({ fieldPath: f })) };
          let docs = await fsQuery(base, token, "orders", {
            select, orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }], limit,
          }).catch(() => null);
          if (!docs) docs = await fsQuery(base, token, "orders", { select, limit });
          const orders = docs
            .filter((o) => !o.storeId || String(o.storeId) === "main")
            .map((o) => ({
              id: o.id,
              status: String(o.status || "new"),
              total: Number(o.total) || 0,
              paymentMethod: String(o.paymentMethod || ""),
              paymentStatus: String(o.paymentStatus || ""),
              createdAt: typeof o.createdAt === "number" ? new Date(o.createdAt).toISOString() : null,
              itemCount: (Array.isArray(o.items) ? o.items : []).reduce((s, i) => s + (Number(i && i.quantity) || 1), 0),
              items: (Array.isArray(o.items) ? o.items : []).slice(0, 20).map((i) => ({
                name: String((i && i.name) || "").slice(0, 120),
                quantity: Number(i && i.quantity) || 1,
              })),
            }))
            .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
          const byStatus = {};
          for (const o of orders) {
            byStatus[o.status] = byStatus[o.status] || { count: 0, total: 0 };
            byStatus[o.status].count++;
            byStatus[o.status].total += o.total;
          }
          return json(env, request, 200, {
            ok: true,
            count: orders.length,
            totalAmount: orders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.total), 0),
            paidTotal: orders.filter((o) => o.paymentStatus === "paid").reduce((s, o) => s + o.total, 0),
            pendingCount: orders.filter((o) => ["new", "processing"].includes(o.status)).length,
            byStatus,
            orders,
          });
        }
        if (url.pathname === "/office/store-state") {
          if (typeof input.open !== "boolean") return json(env, request, 400, { ok: false, error: "missing-open" });
          const docName = "projects/" + sa.project_id + "/databases/(default)/documents/settings/store";
          await fsPatch(token, docName, { open: input.open, updatedAt: new Date() });
          const verify = await fsGet(base, token, "settings/store");
          return json(env, request, 200, { ok: true, open: !!(verify && verify.open) });
        }
        return json(env, request, 404, { ok: false, error: "not-found" });
      } catch (err) {
        return json(env, request, 500, { ok: false, error: String(err && err.message || err).slice(0, 200) });
      }
    }
    const id = String(input.id || "");
    const storeId = String(input.storeId || "main");
    if (!id) return json(env, request, 400, { ok: false, error: "missing-id" });
    const storeUrl = String(env.STORE_URL || DEFAULT_STORE_URL).replace(/\/$/, "");

    const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    const token = await accessToken(sa);
    const base =
      "https://firestore.googleapis.com/v1/projects/" +
      sa.project_id +
      "/databases/(default)/documents";
    const notifPath =
      storeId === "main"
        ? "notifications/" + encodeURIComponent(id)
        : "stores/" + encodeURIComponent(storeId) + "/notifications/" + encodeURIComponent(id);
    const n = await fsGet(base, token, notifPath);
    if (!n) return json(env, request, 404, { ok: false, error: "notification-not-found" });
    n.storeId = storeId;

    /* العملاء من مجموعة المتجر، وللإشعار الموجه لعميل معين بنضم
       عملاء المتجر الرئيسي كمان لأن الاشتراك ممكن يكون محفوظ هناك. */
    const collections =
      storeId === "main" ? ["customers"] : ["stores/" + encodeURIComponent(storeId) + "/customers", "customers"];
    let customers = [];
    for (const col of collections) {
      const docs = await fsSubscribers(base, token, col).catch(() => []);
      const colStore = col === "customers" ? "main" : storeId;
      customers.push(
        ...docs.map((c) => ({ ...c, storeId: c.storeId || colStore, _collectionStoreId: colStore }))
      );
    }

    const isReminder = input.kind === "reminder";
    const deliveredField = isReminder
      ? "pushReminderDeliveredTokenHashes"
      : "pushDeliveredTokenHashes";
    const { tokens, subscriptions } = await targetsFor(n, customers, deliveredField);
    const title = (isReminder ? "تذكير: " : "") + (n.title || "متجر النور");
    const body = n.message || n.body || "عندك إشعار جديد من متجر النور";
    const tag = String(n.tag || ((isReminder ? "reminder-" : "new-") + String(n.id || "")));
    const link = String(n.url || storeUrl);

    let sent = 0;
    let failed = 0;
    const deliveredHashes = [...(Array.isArray(n[deliveredField]) ? n[deliveredField] : [])];
    const invalidTokens = new Map();
    const invalidSubs = new Map();

    for (let i = 0; i < tokens.length; i += 20) {
      await Promise.all(
        tokens.slice(i, i + 20).map(async (target) => {
          const res = await sendFcm(sa.project_id, token, target.token, title, body, {
            notificationId: n.id,
            tag,
            url: link,
          }, storeUrl).catch((err) => ({ ok: false, status: 0, body: String(err && err.message) }));
          if (res.ok) {
            sent++;
            deliveredHashes.push(target.hash);
          } else {
            failed++;
            if (/UNREGISTERED|registration-token-not-registered|invalid-registration-token/i.test(res.body)) {
              if (!invalidTokens.has(target.customerId)) invalidTokens.set(target.customerId, new Set());
              invalidTokens.get(target.customerId).add(target.token);
            }
          }
        })
      );
    }

    const wpTargets = env.WEBPUSH_VAPID_PRIVATE_KEY ? subscriptions : [];
    for (let i = 0; i < wpTargets.length; i += 20) {
      await Promise.all(
        wpTargets.slice(i, i + 20).map(async (target) => {
          const res = await sendWebPush(env, target.subscription, {
            data: { title, body, tag, notificationId: String(n.id || ""), url: link },
          }, storeUrl).catch((err) => ({ ok: false, status: 0, body: String(err && err.message) }));
          if (res.ok) {
            sent++;
            deliveredHashes.push(target.hash);
          } else {
            failed++;
            if (res.status === 404 || res.status === 410) {
              if (!invalidSubs.has(target.customerId)) invalidSubs.set(target.customerId, new Set());
              invalidSubs.get(target.customerId).add(target.subscription.endpoint);
            }
          }
        })
      );
    }

    /* تعليم التسليم عشان مرسِل GitHub الاحتياطي ما يكررش. لو مفيش
       أي هدف أصلًا ما بنعلّمش اتبعت: العميل ممكن يفعّل بعدين. */
    if (sent > 0) {
      const sentField = isReminder ? "pushReminderSentAt" : "pushSentAt";
      await fsPatch(token, n._name, {
        [sentField]: new Date(),
        pushSentCount: sent,
        pushFailedCount: failed,
        [deliveredField]: [...new Set(deliveredHashes)],
        pushLastResult: (isReminder ? "reminder" : "new") + ":sent=" + sent + ",failed=" + failed,
      }).catch(() => {});
    }
    for (const [customerId, invalid] of invalidTokens) {
      const customer = customers.find((c) => String(c.id) === String(customerId));
      if (!customer) continue;
      const kept = (customer.fcmTokens || []).filter((t) => !invalid.has(t));
      await fsPatch(token, customer._name, { fcmTokens: kept }).catch(() => {});
    }
    for (const [customerId, invalid] of invalidSubs) {
      const customer = customers.find((c) => String(c.id) === String(customerId));
      if (!customer) continue;
      const kept = (customer.webPushSubscriptions || []).filter(
        (x) => x && !invalid.has(x.endpoint)
      );
      await fsPatch(token, customer._name, { webPushSubscriptions: kept }).catch(() => {});
    }

    return json(env, request, 200, {
      ok: true,
      sent,
      failed,
      fcmTargets: tokens.length,
      webPushTargets: wpTargets.length,
      webPushSkipped: subscriptions.length - wpTargets.length,
    });
  },
};

/* للاختبار المحلي فقط */
export { encryptWebPushPayload, vapidAuthorization };
