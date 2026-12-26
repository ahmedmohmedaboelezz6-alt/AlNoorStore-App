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
 * نشر سارة الرسمي على صفحة فيسبوك (Secrets في Cloudflare فقط):
 *   META_FACEBOOK_TOKEN       توكن صفحة، أو توكن System User من Meta Business.
 *   META_FACEBOOK_PAGE_ID     رقم صفحة متجر النور.
 *   META_FACEBOOK_TOKEN_TYPE  "page" (الافتراضي) أو "system".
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


/* ---------- المكتب الذكي: شخصيات وصلاحيات وأوامر ---------- */
const OFFICE_EMPLOYEES = {
  karim:   { name: "أستاذ كريم", role: "المدير", can: ["publish_ad","delete_ad","open_store","close_store","orders_review","customers_summary","social_draft","social_queue","social_approve_latest","exam_task","log_review","whatsapp_reply","knowledge","team_learn","team_train","team_share","team_knowledge","schedule_create","schedule_list","schedule_cancel","attachment"] },
  youssef: { name: "يوسف", role: "متجر النور", can: ["publish_ad","delete_ad","open_store","close_store","knowledge","team_share","team_knowledge","schedule_create","schedule_list","schedule_cancel","attachment"] },
  nada:    { name: "ندى", role: "الامتحانات", can: ["exam_task","knowledge","team_share","team_knowledge","schedule_create","schedule_list","schedule_cancel","attachment"] },
  sara:    { name: "سارة", role: "تيك توك والسوشيال", can: ["social_draft","social_queue","social_approve_latest","knowledge","team_share","team_knowledge","schedule_create","schedule_list","schedule_cancel","attachment"] },
  mahmoud: { name: "محمود", role: "الحسابات", can: ["orders_review","log_review","knowledge","team_share","team_knowledge","schedule_create","schedule_list","schedule_cancel","attachment"] },
  mona:    { name: "منى", role: "خدمة العملاء وواتساب", can: ["customers_summary","social_draft","whatsapp_reply","knowledge","team_share","team_knowledge","schedule_create","schedule_list","schedule_cancel","attachment"] },
};
const OFFICE_OWNER = { publish_ad:"youssef", delete_ad:"youssef", open_store:"youssef", close_store:"youssef",
  orders_review:"mahmoud", customers_summary:"mona", social_draft:"sara", social_queue:"sara", social_approve_latest:"sara", exam_task:"nada", log_review:"karim", whatsapp_reply:"mona", knowledge:"karim", team_learn:"karim", team_train:"karim", team_share:"karim", team_knowledge:"karim", schedule_create:"karim", schedule_list:"karim", schedule_cancel:"karim", attachment:"karim" };
function token0(ctx) { return ctx.token; }
function officeStoreId(input) {
  const id = String((input && input.storeId) || "main").trim() || "main";
  return /^[A-Za-z0-9_-]{1,150}$/.test(id) ? id : null;
}
function officePrefix(storeId) { return storeId === "main" ? "" : "stores/" + storeId + "/"; }
function normalizeArOffice(text) {
  return String(text || "").replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/\s+/g, " ").trim();
}
const OFFICE_TYPO_MAP = { "المجر":"المتجر","المحجر":"المتجر","المتحر":"المتجر","المتر":"المتجر",
  "المجتر":"المتجر","المتج":"المتجر","مجر":"متجر","محجر":"متجر","اعلن":"اعلان","الاعلن":"الاعلان",
  "اشعاره":"اشعار","حسابت":"حسابات","طلبت":"طلبات","عملا":"عملاء","العملا":"العملاء",
  "امسحح":"امسح","احزف":"احذف","اخرر":"اخر","الاخر":"اخر" };
function officeCommandText(text) {
  let n = normalizeArOffice(text).replace(/[.,،؛:!?؟"']/g, " ").replace(/\s+/g, " ").trim();
  n = n.replace(/(الفيس\s*بوك|فيس\s*بوك|الفيسبوك|فيسبوك|الفيس|facebook|fb)(?=\s|$)/gi, "فيسبوك");
  n = n.split(" ").map((w) => OFFICE_TYPO_MAP[w] || w).join(" ");
  // شيل النداء والمقدمات الكلامية: يا يوسف / بص / ممكن / عاوزك ...
  n = n.replace(/^(يا\s+\S+\s+)?(بص\s+|لو سمحت\s+|ممكن\s+|عاوزك\s+|عايزك\s+|عاوز\s+|عايز\s+|ياريت\s+)+/, "").trim();
  return n;
}
async function logOffice(ctx, entry) {
  try {
    return await fsCreate(ctx.base, ctx.token, ctx.prefix + "officeActions", {
      employee: entry.employee || "", kind: entry.kind || "", ok: !!entry.ok,
      command: String(entry.command || "").slice(0, 500),
      detail: String(entry.detail || "").slice(0, 500),
      storeId: ctx.storeId, source: "office", createdAt: new Date(),
    });
  } catch (_) { return null; }
}
/* ---------- مرفقات «+»: صورة/فيديو/ملف من أحمد للموظف ----------
   الملف بيتحفظ فعلًا في officeAttachments (أجزاء لو كبير، لأن مستند
   Firestore آخره 1MB) وبيتربط بالإعلان/طابور النشر/رسالة الطلبة،
   ويتسترجع بتوكن المكتب من /office/attachment/download وقت النشر. */
const OFFICE_ATTACHMENT_MAX = 15 * 1024 * 1024;
const OFFICE_ATTACHMENT_TYPES = ["image/","video/","audio/","application/pdf","text/plain",
  "application/msword","application/vnd.openxmlformats-officedocument",
  "application/vnd.ms-excel","application/vnd.ms-powerpoint","application/zip"];
function officeValidateAttachment(raw) {
  if (!raw) return null;
  const name = String(raw.name || "ملف").trim().slice(0, 120) || "ملف";
  const type = String(raw.type || "").trim().toLowerCase().slice(0, 100);
  const dataUrl = String(raw.dataUrl || "");
  if (!OFFICE_ATTACHMENT_TYPES.some((t) => type.startsWith(t)))
    throw new Error("نوع الملف ده مش مدعوم. ابعت صورة أو فيديو أو صوت أو PDF أو ملف أوفيس.");
  if (!dataUrl.startsWith("data:" + type + ";base64,"))
    throw new Error("الملف ما وصلش سليم، اختاره تاني من علامة «+».");
  const approx = Math.floor((dataUrl.length - type.length - 20) * 3 / 4);
  if (approx > OFFICE_ATTACHMENT_MAX)
    throw new Error("الملف أكبر من ١٥ ميجا، صغّره أو قصّه وابعته تاني.");
  return { name, type, size: Number(raw.size) || approx, dataUrl };
}
async function officeStoreAttachment(ctx, employeeId, att) {
  const inline = att.dataUrl.length <= 700000;
  const chunks = [];
  if (!inline) for (let i = 0; i < att.dataUrl.length; i += 600000)
    chunks.push(att.dataUrl.slice(i, i + 600000));
  const attachmentId = await fsCreate(ctx.base, ctx.token, ctx.prefix + "officeAttachments", {
    employee: employeeId, name: att.name, type: att.type, size: att.size,
    chunked: !inline, chunkCount: chunks.length,
    dataUrl: inline ? att.dataUrl : "",
    storeId: ctx.storeId, source: "office_employee", createdAt: new Date(),
  });
  for (let i = 0; i < chunks.length; i++)
    await fsCreate(ctx.base, ctx.token,
      ctx.prefix + "officeAttachments/" + attachmentId + "/chunks",
      { index: i, data: chunks[i] });
  return { attachmentId, chunked: !inline };
}
async function officeDownloadAttachment(ctx, input) {
  const id = String(input.id || input.attachmentId || "");
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(id))
    return { status: 400, body: { ok: false, error: "bad-attachment-id" } };
  const doc = await fsGet(ctx.base, ctx.token, ctx.prefix + "officeAttachments/" + encodeURIComponent(id));
  if (!doc) return { status: 404, body: { ok: false, error: "attachment-not-found",
    message: "الملف ده مش موجود في المكتب." } };
  let dataUrl = String(doc.dataUrl || "");
  if (!dataUrl && doc.chunked) {
    const parts = await fsQuery(ctx.base, ctx.token,
      ctx.prefix + "officeAttachments/" + id + "/chunks", { limit: 100 });
    dataUrl = parts.sort((a, b) => Number(a.index) - Number(b.index))
      .map((c) => String(c.data || "")).join("");
  }
  if (!dataUrl) return { status: 500, body: { ok: false, error: "attachment-empty",
    message: "الملف محفوظ من غير محتوى، ابعته تاني." } };
  return { status: 200, body: { ok: true, attachmentId: id, name: doc.name || "ملف",
    type: doc.type || "", size: doc.size || 0, dataUrl } };
}
async function officePublishAd(ctx, input) {
  const title = String(input.title || "").trim().slice(0, 160);
  const message = String(input.message || input.text || "").trim().slice(0, 1000);
  if (!title && !message) throw new Error("missing-title-message");
  const active = input.active !== false;
  const now = new Date();
  const adId = await fsCreate(ctx.base, ctx.token, ctx.prefix + "ads", {
    title, message,
    image: String(input.image || input.imageUrl || "").slice(0, 900000),
    attachmentId: String(input.attachmentId || ""),
    attachmentName: String(input.attachmentName || "").slice(0, 120),
    attachmentType: String(input.attachmentType || "").slice(0, 100),
    buttonText: String(input.buttonText || "").slice(0, 80),
    buttonLink: String(input.buttonLink || input.link || "").slice(0, 2000),
    priority: Number(input.priority) || 0,
    layout: "wide", imageFit: "cover", showText: true, active,
    kind: "store", company: "", placement: "top", startDate: "", endDate: "", price: 0,
    effect: "aurora", speed: "normal", color1: "#f97316", color2: "#f59e0b",
    storeId: ctx.storeId, source: "office_employee",
    employee: String(input.employee || ""), createdAt: now, updatedAt: now,
  });
  let notificationId = null, push = null;
  if (active && input.notify !== false) {
    notificationId = await fsCreate(ctx.base, ctx.token, ctx.prefix + "notifications", {
      target: "all", targetId: null, title: title || "إعلان جديد 📢",
      message: message || "شوف أحدث إعلانات المتجر", type: "ad", adId,
      storeId: ctx.storeId, read: false, createdAt: now,
    }).catch(() => null);
    if (notificationId && ctx.origin) {
      /* إرسال فوري بنفس رابط الإشعارات، ولو وقع يفضل الإشعار للمرسل الاحتياطي */
      push = await fetch(ctx.origin + "/notify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "notification", id: notificationId, storeId: ctx.storeId }),
      }).then(async (r) => ({ status: r.status, ...(await r.json().catch(() => ({}))) }))
        .catch(() => ({ pending: true }));
    }
  }
  return { adId, active, notificationId, push };
}
async function officeDeleteLastAd(ctx) {
  const select = { fields: ["title","message","source","storeId","createdAt","active"].map((f) => ({ fieldPath: f })) };
  let docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "ads", {
    select, orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }], limit: 50,
  }).catch(() => null);
  if (!docs) docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "ads", { select, limit: 50 });
  const mine = docs
    .filter((a) => String(a.source || "") === "office_employee")
    .filter((a) => ctx.storeId !== "main" || !a.storeId || String(a.storeId) === "main")
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
  const ad = mine[0];
  if (!ad) return { deleted: null };
  await fsDelete(ctx.base, ctx.token, ctx.prefix + "ads/" + encodeURIComponent(ad.id));
  // الإشعار المرتبط بالإعلان يتمسح معاه عشان ما يفضلش معلق
  const notifs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "notifications", {
    select: { fields: [{ fieldPath: "adId" }] },
    where: { fieldFilter: { field: { fieldPath: "adId" }, op: "EQUAL", value: { stringValue: ad.id } } },
    limit: 5,
  }).catch(() => []);
  for (const nt of notifs)
    await fsDelete(ctx.base, ctx.token, ctx.prefix + "notifications/" + encodeURIComponent(nt.id)).catch(() => {});
  return { deleted: ad.id, adTitle: String(ad.title || ad.message || "").slice(0, 120),
           notificationsDeleted: notifs.length };
}
async function officeOrders(ctx, input) {
  const limit = Math.min(50, Math.max(1, Number(input.limit) || 20));
  const select = { fields: ["status","total","paymentMethod","paymentStatus","createdAt","items","storeId"].map((f) => ({ fieldPath: f })) };
  let docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "orders", {
    select, orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }], limit,
  }).catch(() => null);
  if (!docs) docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "orders", { select, limit });
  const orders = docs
    .filter((o) => ctx.storeId !== "main" || !o.storeId || String(o.storeId) === "main")
    .map((o) => ({
      id: o.id, status: String(o.status || "new"), total: Number(o.total) || 0,
      paymentMethod: String(o.paymentMethod || ""), paymentStatus: String(o.paymentStatus || ""),
      createdAt: typeof o.createdAt === "number" ? new Date(o.createdAt).toISOString() : null,
      itemCount: (Array.isArray(o.items) ? o.items : []).reduce((s, i) => s + (Number(i && i.quantity) || 1), 0),
      items: (Array.isArray(o.items) ? o.items : []).slice(0, 20).map((i) => ({
        name: String((i && i.name) || "").slice(0, 120), quantity: Number(i && i.quantity) || 1 })),
    }))
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const byStatus = {};
  for (const o of orders) {
    byStatus[o.status] = byStatus[o.status] || { count: 0, total: 0 };
    byStatus[o.status].count++; byStatus[o.status].total += o.total;
  }
  return { count: orders.length,
    totalAmount: orders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.total), 0),
    paidTotal: orders.filter((o) => o.paymentStatus === "paid").reduce((s, o) => s + o.total, 0),
    pendingCount: orders.filter((o) => ["new","processing"].includes(o.status)).length,
    byStatus, orders };
}
async function officeStoreState(ctx, input) {
  if (typeof input.open !== "boolean") throw new Error("missing-open");
  const docName = "projects/" + ctx.projectId + "/databases/(default)/documents/" + ctx.prefix + "settings/store";
  await fsPatch(ctx.token, docName, { open: input.open, updatedAt: new Date() });
  const verify = await fsGet(ctx.base, ctx.token, ctx.prefix + "settings/store");
  return { open: !!(verify && verify.open) };
}
async function officeCustomers(ctx) {
  const select = { fields: ["name","customerName","displayName","hasPushToken","createdAt"].map((f) => ({ fieldPath: f })) };
  const docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "customers", { select, limit: 500 }).catch(() => []);
  const named = docs.map((c) => String(c.name || c.customerName || c.displayName || "").trim()).filter(Boolean);
  return { count: docs.length, namedCount: named.length,
    pushCount: docs.filter((c) => c.hasPushToken === true).length,
    recentNames: named.slice(0, 5) };
}
function officeAdContent(text) {
  const t = String(text || "").trim();
  const colon = t.match(/^([^:：]{0,60})[:：]\s*(.+)$/s);
  if (colon && /(ابعت|ارسل|انشر|اعلان|اشعار|منشور|قول|اكتب)/.test(normalizeArOffice(colon[1])))
    return colon[2].trim();
  return t;
}
function officeCleanTopic(topic) {
  return normalizeArOffice(topic)
    .replace(/(خصوما|خصوم|خصمات|خصوماتا)/g, "خصومات")
    .replace(/(غدا|بكره)/g, "بكرة")
    .replace(/(النهارده|انهارده|اليوم)/g, "النهارده")
    .replace(/^(في|عندنا|هيكون في|هيبقي في)\s+/, "")
    .replace(/\s+(في المتجر|علي المتجر|للكل|لكل العملاء|للعملاء)\s*$/, "")
    .trim();
}
/* يوسف بيكتب الإعلان من عنده: الأمر بصيغة «قول/اكتب/اعلن إن...» أو
   موضوع قصير زي «في خصومات غدا» بيتحول لعنوان ونص إعلاني مصقول،
   والنص الجاهز اللي أحمد كاتبه بنفسه بيتنشر زي ما هو. */
function officeComposeAd(text) {
  let content = officeAdContent(text);
  let n = normalizeArOffice(content);
  // شيل غلاف الأمر العام لو موجود: ابعت إعلان في المتجر ...
  n = n.replace(/^(ابعت|ابعث|ارسل|انشر|نشر|حط|نزل)\s+(اشعار|اعلان|منشور)\s+((في|علي)\s+المتجر\s+)?/, "")
       .replace(/^(اشعار|اعلان|منشور)\s+((في|علي)\s+المتجر\s+)?/, "").trim();
  const instruction = n.match(/^(قول|قل|قولهم|اكتب|اكتبلهم|اعلن|بلغ|عرف الناس|نادي)\s+(ان\s+|بان\s+)?(.+)$/)
    || n.match(/^(اعمل|جهز|صيغ|اكتب)\s+(اعلان|منشور|اشعار)\s+(عن\s+|ان\s+)?(.+)$/);
  const topicRaw = instruction ? (instruction[3] || instruction[4] || "") : n;
  const topic = officeCleanTopic(topicRaw);
  const isFragment = /^(في|عندنا)\s+/.test(n) || topic.split(" ").length <= 4;
  if (!instruction && !isFragment) {
    // نص إعلان جاهز من أحمد: يتنشر زي ما هو
    const ready = content.replace(/^(ابعت|ارسل|انشر)\s+(إعلان|اعلان|إشعار|اشعار)\s+((في|على|علي)\s+المتجر\s+)?/, "").trim();
    return { title: ready.split(/[.!؟\n]/)[0].trim().slice(0, 60) || "إعلان متجر النور",
             message: ready, composed: false };
  }
  const tomorrow = /بكرة/.test(topic), today = /النهارده/.test(topic);
  const when = tomorrow ? "بكرة" : today ? "النهارده" : "";
  if (/خصومات|خصم|تخفيض|عروض/.test(topic)) {
    return { composed: true,
      title: (when ? "خصومات " + when : "خصومات وعروض") + " في متجر النور 🎉",
      message: "استعدوا يا أهلنا! " + (when ? when + " " : "") +
        "عندنا خصومات وعروض حلوة في متجر النور على منتجات مختارة. " +
        "تابعونا ومتفوتوش الفرصة، واطلبوا من المتجر أو كلمونا واتساب." };
  }
  if (/منتج جديد|وصل|جديد/.test(topic)) {
    return { composed: true, title: "جديد في متجر النور ✨",
      message: "وصل جديد عندنا في متجر النور! " + topic.replace(/^في\s+/, "") +
        ". تعالوا شوفوه واطلبوه من المتجر، أو كلمونا واتساب واحنا نوصله لحد عندكم." };
  }
  if (/توصيل|شحن/.test(topic)) {
    return { composed: true, title: "التوصيل من متجر النور 🚚",
      message: "أهلًا بيكم في متجر النور! " + topic +
        ". اطلبوا من المتجر واحنا نوصل لحد باب البيت في المحلة والغربية." };
  }
  const statement = topic ? topic.charAt(0).toUpperCase() + topic.slice(1) : "عروض جديدة";
  return { composed: true,
    title: (statement.length <= 45 ? statement : "جديد في متجر النور") + " 📣",
    message: "أهلًا بيكم في متجر النور! " + statement +
      ". تابعونا عشان تعرفوا كل جديد، واطلبوا من المتجر أو كلمونا واتساب." };
}
function officeExtractMessage(text) { return officeComposeAd(text).message; }

/* ---------- معرفة واسعة لكل الموظفين + جدولة أوامر ----------
   أسئلة عامة من النت (ويكيبيديا/DuckDuckGo، مجاني من غير مفتاح) مع ذكر
   المصدر. معلومات المتجر/الامتحانات من بيانات حقيقية معروفة بس،
   والأسعار والتوفر والدرجات والسياسات بتتصعّد لأحمد من غير اختراع. */
const OFFICE_STORE_FACTS = [
  [/مواعيد|بتفتح|بتقفل/, "المحل مفتوح كل يوم من ٩ الصبح لحد ١١ بالليل، والمتجر الإلكتروني شغال طول الوقت."],
  [/عنوان|مكان المحل|فين المحل|فين المتجر/, "عنواننا: كفر الثعبانية بجانب مكتبة الشحات – المحلة الكبرى، الغربية."],
  [/توصيل|شحن|بتوصلوا|دليفري/, "بنوصل في المحلة والغربية، ورسوم التوصيل بتظهر وانت بتأكد الطلب حسب منطقتك."],
  [/دفع|فودافون كاش|انستاباي|كاش عند الاستلام/, "الدفع كاش عند الاستلام، أو فودافون كاش، أو إنستاباي."],
  [/واتساب المتجر|رقم المتجر|رقمكم|رقم التليفون/, "واتساب المتجر: 01273248029."],
  [/ازاي اطلب|طريقه الطلب|طريقة الطلب|اشتري ازاي/, "اختار المنتج وحطه في السلة، دوس السلة واختار الكمية ودوس «تم»، وكمل اسمك ورقمك وعنوانك وطريقة الدفع، وفي الآخر «إتمام الطلب»."],
  [/رابط الامتحانات|لينك الامتحانات|موقع الامتحانات/, "موقع الامتحانات «المهندس احمد ابو العز»: https://ahmedmohmedaboelezz6-alt.github.io/AhmedAboElezz-Exam/"],
  [/اعتماد النتايج|اعتماد النتائج|الدرجه الرسميه/, "الدرجة الرسمية بتفضل «قيد المراجعة» لحد ما أحمد يعتمدها من إدارة الامتحانات بنفسه."],
  [/الاجابات الصح|امتى تظهر الاجابات/, "الإجابات الصح بتظهر بعد تسليم الامتحان بس، مش قبله ولا أثناءه."],
];
function officeLocalKnowledge(text) {
  const n = normalizeArOffice(text);
  if (/(درجتي|نتيجتي|درجات الطلبه|نتيجه طالب)/.test(n))
    return "الدرجات ما بتتقالش من عندي يا أحمد، دي من إدارة الامتحانات بعد اعتمادك. الدرجة الرسمية بتفضل «قيد المراجعة» لحد ما تعتمدها بنفسك.";
  if (/(بكام|سعر|ثمن)/.test(n) && /(متجر|عندكم|عندك|منتج|دي|ده)/.test(n))
    return "سعر منتجات المتجر ما بقولوش من عندي يا أحمد عشان ما أخترعش رقم. السعر الأكيد في صفحة المنتج في المتجر.";
  if (/(متوفر|موجود عندكم|فيه عندكم|نفد)/.test(n) && /(متجر|عندكم|منتج)/.test(n))
    return "توفر منتج معين ما أقدرش أكده من عندي يا أحمد، ده بيبان من المتجر نفسه. مش هخترع توفر مش متأكد منه.";
  if (/(استرجاع|استبدال|سياسه الارجاع|مده التوصيل)/.test(n))
    return "دي سياسة لسه مش متأكدة عندي يا أحمد، فمش هخترعها. قولّي السياسة الرسمية وأحفظها وأقولها زي ما هي.";
  for (const [re, answer] of OFFICE_STORE_FACTS) if (re.test(n)) return answer;
  return null;
}
function officeIsKnowledgeQuestion(text) {
  const n = officeCommandText(text);
  if (/(بتقول ايه|مش فاهم|عامل ايه|صباح الخير|مساء الخير)/.test(n)) return false;
  if (/(كام|عدد)\s+(طلب|عميل|زبون)/.test(n)) return false;
  if (/اخبار الطلبات|عملت ايه|ايه اللي اتعمل/.test(n)) return false;
  if (/^(ايه|ما هو|ما هي|ماهو|ماهي|من هو|من هي|مين|امتى|متى|فين|ازاي|كيف|ليه|لماذا|هل|عرف|اشرح|شرح|معلومات عن|كلمني عن|قول لي عن|قولي عن|عاوز اعرف|عايز اعرف|ابحث|دور على|كام عدد|ما معنى|معنى)(?:\s|$)/.test(n)) return true;
  if (/معلومات عن|اشرح لي|اشرحلي|عرفني|ابحث عن|من النت|على النت/.test(n)) return true;
  return false;
}
function officeKnowledgeQuery(text) {
  let q = officeCommandText(text);
  q = q.replace(/^(ابحث|دور)\s+(عن|على|علي)\s+/, "")
       .replace(/^(عاوز اعرف|عايز اعرف|معلومات عن|كلمني عن|قول لي عن|قولي عن|اشرح لي|اشرحلي|اشرح|عرفني على|عرفني عن|عرفني)\s+/, "")
       .replace(/^(ايه هو|ايه هي|ايه|ما هو|ما هي|ماهو|ماهي|من هو|من هي|مين هو|مين هي|مين|امتى|متى|فين|ازاي|كيف|ليه|لماذا|هل)\s+/, "")
       .replace(/\s+(من النت|على النت|في النت)\s*$/, "").trim();
  return q || officeCommandText(text);
}
async function officeFetchWikipedia(query, lang) {
  const params = new URLSearchParams({ action: "query", format: "json", generator: "search",
    gsrsearch: query, gsrlimit: "1", prop: "extracts|info", exintro: "1",
    explaintext: "1", exsentences: "3", inprop: "url" });
  const res = await fetch("https://" + lang + ".wikipedia.org/w/api.php?" + params,
    { headers: { "User-Agent": "AlNoorOffice/12" } });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  const pages = Object.values((data.query && data.query.pages) || {});
  for (const page of pages) {
    const extract = String(page.extract || "").replace(/\s+/g, " ").trim();
    if (extract.length >= 40)
      return { title: page.title || "", extract: extract.slice(0, 700),
        url: page.fullurl || ("https://" + lang + ".wikipedia.org/wiki/" + encodeURIComponent(String(page.title || "").replace(/ /g, "_"))),
        source: lang === "ar" ? "ويكيبيديا العربية" : "Wikipedia" };
  }
  return null;
}
async function officeFetchDuckDuckGo(query) {
  const params = new URLSearchParams({ q: query, format: "json", no_html: "1", skip_disambig: "1" });
  const res = await fetch("https://api.duckduckgo.com/?" + params,
    { headers: { "User-Agent": "AlNoorOffice/12" } });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  const abstract = String(data.AbstractText || "").replace(/\s+/g, " ").trim();
  if (abstract.length >= 40)
    return { title: data.Heading || "", extract: abstract.slice(0, 700),
      url: data.AbstractURL || ("https://duckduckgo.com/?q=" + encodeURIComponent(query)),
      source: "DuckDuckGo" };
  return null;
}
async function officeKnowledgeAnswer(emp, text) {
  const local = officeLocalKnowledge(text);
  if (local) return { message: "أنا " + emp.name + " يا أحمد. " + local, source: "بيانات المتجر/الامتحانات" };
  const query = officeKnowledgeQuery(text);
  let hit = null;
  for (const fn of [() => officeFetchWikipedia(query, "ar"),
                    () => officeFetchDuckDuckGo(query),
                    () => officeFetchWikipedia(query, "en")]) {
    try { hit = await fn(); } catch (_) { hit = null; }
    if (hit) break;
  }
  if (!hit) return null;
  return { message: "أنا " + emp.name + " يا أحمد، دورت لك. حسب " + hit.source +
      (hit.title ? " «" + hit.title + "»" : "") + ": " + hit.extract + "\nالمصدر: " + hit.url,
    source: hit.source, sourceUrl: hit.url, title: hit.title };
}

/* ---------- ترابط الفريق: كريم يوزع معلومات والموظفين يشاركوا ----------
   كريم يجمع من النت بالمصدر معلومة لكل موظف حسب مجاله (عند الطلب
   وكل يوم الصبح من Cron)، تتحفظ في officeKnowledge لكل موظف ومشتركة
   مع الباقيين، وكل موظف يقدر يشارك اللي اتعلمه، والمعلومات دي
   بتتستخدم في ردودهم وبتتسجل في سجل المكتب وكفاءتهم. */
const OFFICE_TEAM_TOPICS = {
  karim: ["إدارة فرق العمل الصغيرة","التخطيط الاستراتيجي","إدارة المشاريع","القيادة","اتخاذ القرار","إدارة الوقت","تحفيز الموظفين","إدارة المخاطر","التفويض","حل المشكلات","التواصل الفعال","إدارة التغيير"],
  youssef: ["التجارة الإلكترونية","تسويق المتاجر الإلكترونية","إدارة المخزون","خدمة العملاء","التسعير","العروض الترويجية","تجربة المستخدم","الشحن والتوصيل","إدارة الطلبات","ولاء العملاء","تحليل المبيعات","عرض المنتجات"],
  nada: ["التعليم الإلكتروني","الاختبارات الإلكترونية","أساليب المذاكرة","التعلم النشط","التقييم التربوي","إدارة الفصل","التعلم الذاتي","الذاكرة","التركيز","التغذية الراجعة","تصميم الاختبارات","التعلم عن بعد"],
  sara: ["إعلانات فيسبوك ومدير الإعلانات","Advantage+ والاستهداف الذكي في Meta","رفع الفيديو في إعلانات فيسبوك","التسويق عبر وسائل التواصل الاجتماعي","تيك توك","التسويق بالمحتوى","التسويق الرقمي","بناء العلامة التجارية","تحليل الجمهور","الفيديو التسويقي","التسويق عبر المؤثرين","إدارة الحملات الإعلانية","كتابة المحتوى التسويقي","التفاعل مع الجمهور"],
  mahmoud: ["المحاسبة المالية","مسك الدفاتر","إدارة التدفقات النقدية","الميزانية","تحليل التكاليف","التقارير المالية","إدارة المخزون المحاسبية","الضرائب","التدقيق المالي","إدارة الديون","الربحية","المحاسبة الإدارية"],
  mona: ["خدمة العملاء","رضا العملاء","التعامل مع شكاوى العملاء","التواصل مع العملاء","الذكاء العاطفي","مهارات الاستماع","حل مشكلات العملاء","ولاء العملاء","تجربة العميل","الرد على العملاء","إدارة التوقعات","جودة الخدمة"],
};
function officeTeamTopic(employeeId, dayIndex) {
  const list = OFFICE_TEAM_TOPICS[employeeId] || OFFICE_TEAM_TOPICS.karim;
  return list[Math.abs(dayIndex) % list.length];
}
async function officeFetchTopic(topic) {
  for (const fn of [() => officeFetchWikipedia(topic, "ar"),
                    () => officeFetchDuckDuckGo(topic),
                    () => officeFetchWikipedia(topic, "en")]) {
    try { const hit = await fn(); if (hit) return hit; } catch (_) {}
  }
  return null;
}
async function officeSaveKnowledge(ctx, entry) {
  const existing = await fsQuery(ctx.base, ctx.token, ctx.prefix + "officeKnowledge", { limit: 100 }).catch(() => []);
  if (existing.some((d) => d.employee === entry.employee && d.sourceUrl && d.sourceUrl === entry.sourceUrl))
    return null; // معلومة موجودة عند الموظف ده، ما نكررهاش
  return fsCreate(ctx.base, ctx.token, ctx.prefix + "officeKnowledge", {
    employee: entry.employee, topic: entry.topic, title: entry.title || "",
    extract: String(entry.extract || "").slice(0, 700),
    source: entry.source || "", sourceUrl: entry.sourceUrl || "",
    sharedBy: entry.sharedBy, sharedWith: entry.sharedWith || [],
    storeId: ctx.storeId, createdAtMs: Date.now(), createdAt: new Date() });
}
async function officeDistributeKnowledge(ctx, requestedBy, topicOffset) {
  const dayIndex = topicOffset !== undefined ? topicOffset : Math.floor(Date.now() / 864e5);
  const all = Object.keys(OFFICE_EMPLOYEES);
  const lines = []; let saved = 0;
  for (const id of all) {
    const topic = officeTeamTopic(id, dayIndex + saved);
    const hit = await officeFetchTopic(topic);
    if (!hit) { lines.push("• " + OFFICE_EMPLOYEES[id].name + ": ما لقيتش معلومة أكيدة عن «" + topic + "» فما وزعتش حاجة مخترعة."); continue; }
    const kid = await officeSaveKnowledge(ctx, { employee: id, topic, title: hit.title,
      extract: hit.extract, source: hit.source, sourceUrl: hit.url, sharedBy: "karim",
      sharedWith: all.filter((x) => x !== id) });
    if (kid) saved++;
    lines.push("• " + OFFICE_EMPLOYEES[id].name + " (" + OFFICE_EMPLOYEES[id].role + "): «" +
      (hit.title || topic) + "» من " + hit.source + (kid ? " ✓ اتحفظت عنده واتشاركت مع الفريق" : " (موجودة عنده من قبل)"));
    await logOffice(ctx, { employee: id, kind: "team_learn", ok: !!kid,
      command: "معلومة من كريم: " + topic, detail: (hit.title || topic) + " — " + hit.url });
  }
  return { saved, lines };
}
async function officeTeamKnowledgeAnswer(ctx, emp, text) {
  const docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "officeKnowledge", { limit: 100 }).catch(() => []);
  const words = officeKnowledgeQuery(text).split(" ").filter((w) => w.length >= 3);
  let best = null, bestScore = 0;
  for (const d of docs) {
    const hay = normalizeArOffice((d.topic || "") + " " + (d.title || "") + " " + (d.extract || ""));
    const score = words.filter((w) => hay.includes(normalizeArOffice(w))).length
      + (d.employee === emp.id ? 0.5 : 0);
    if (score > bestScore) { bestScore = score; best = d; }
  }
  if (!best || bestScore < 1) return null;
  const from = OFFICE_EMPLOYEES[best.sharedBy];
  return { message: "أنا " + emp.name + " يا أحمد، دي من قاعدة معرفة الفريق" +
      (from ? " (شاركها " + from.name + ")" : "") + ": «" + (best.title || best.topic) + "» " +
      best.extract + "\nالمصدر: " + best.sourceUrl,
    source: best.source || "قاعدة معرفة الفريق", sourceUrl: best.sourceUrl, title: best.title || best.topic };
}
async function officeDailyTeamLearn(env) {
  const now = Date.now();
  const cairo = new Date(now + cairoOffsetMs(now));
  if (cairo.getUTCHours() !== 9) return 0; // كل يوم ٩ الصبح بتوقيت مصر
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const token = await accessToken(sa);
  const base = "https://firestore.googleapis.com/v1/projects/" + sa.project_id + "/databases/(default)/documents";
  const day = cairo.toISOString().slice(0, 10);
  const state = await fsGet(base, token, "officeKnowledgeState/main").catch(() => null);
  if (state && state.lastDay === day) return 0;
  const ctx = { token, env, storeId: "main", prefix: "", projectId: sa.project_id, origin: "", base };
  const r = await officeDistributeKnowledge(ctx, "cron");
  const docName = "projects/" + sa.project_id + "/databases/(default)/documents/officeKnowledgeState/main";
  await fsPatch(token, docName, { lastDay: day, saved: r.saved, updatedAtMs: now }).catch(() => {});
  await logOffice(ctx, { employee: "karim", kind: "team_learn", ok: r.saved > 0,
    command: "توزيع معلومات يومي على الفريق", detail: r.lines.join(" | ").slice(0, 500) });
  return r.saved;
}

/* تدريب موجه: أحمد يقول لكريم «ادي ليوسف معلومات عن ازاي يرد بشكل
   أحسن» أو «ادي لسارة ازاي تبقى شاطرة في التسويق» فيبحث كريم في النت
   بالمصدر ويديها للموظف بعينه، تتحفظ عنده ويستخدمها، مع تأكيد مين
   استلم ايه. أي موظف وأي موضوع، مش أمثلة ثابتة. */
const OFFICE_NAME_TO_ID = { "كريم":"karim","يوسف":"youssef","ندى":"nada","ندي":"nada",
  "سارة":"sara","ساره":"sara","محمود":"mahmoud","منى":"mona","مني":"mona" };
function officeParseTeamTrain(text) {
  const n = officeCommandText(text);
  const names = Object.keys(OFFICE_NAME_TO_ID).join("|");
  let m = n.match(new RegExp("^(?:ادي|ادى|علم|درب|طور|زود|ابعت|وصل|هات)\\s+(?:معلومات\\s+)?ل(" + names + ")\\s+(?:معلومات\\s+)?(?:عن\\s+)?(.+)$"))
       || n.match(new RegExp("^(?:علم|درب|طور)\\s+(" + names + ")\\s+(?:عن\\s+)?(.+)$"));
  if (!m) return null;
  const target = OFFICE_NAME_TO_ID[m[1]];
  let topic = m[2].trim().replace(/^(معلومات\s+)?(عن\s+)?/, "").trim();
  if (!topic || topic.length < 2) return null;
  let query = topic
    .replace(/ازاي|إزاي|كيف/g, " ")
    .replace(/(تبقى|يبقى|تبقي|يبقي)\s+(شاطر|شاطره|شاطرة|احسن|أحسن|افضل|أفضل)\s+(في)?/g, " ")
    .replace(/بشكل\s+(احسن|أحسن|افضل|أفضل)/g, " ")
    .replace(/^(تعمل|يعمل|تعملوا|يعملوا)\s+/, "")
    .replace(/\s+/g, " ").trim();
  if (/(يرد|ترد|الرد|ردود)/.test(topic) && !/خدمه العملاء|خدمة العملاء/.test(query))
    query = "خدمة العملاء " + query;
  if (!query) query = topic;
  return { target, topic, query };
}
async function officeTrainEmployee(ctx, targetId, topic, query) {
  const target = OFFICE_EMPLOYEES[targetId];
  const hit = await officeFetchTopic(query);
  if (!hit) return { ok: false, target: targetId, topic,
    message: "أنا أستاذ كريم يا أحمد، دورت في النت عن «" + topic + "» عشان " + target.name +
      " وما لقيتش معلومة أكيدة، فما اديتوش حاجة مخترعة. جرّب موضوع بصياغة أبسط." };
  const kid = await officeSaveKnowledge(ctx, { employee: targetId, topic, title: hit.title,
    extract: hit.extract, source: hit.source, sourceUrl: hit.url, sharedBy: "karim",
    sharedWith: Object.keys(OFFICE_EMPLOYEES).filter((x) => x !== targetId) });
  await logOffice(ctx, { employee: targetId, kind: "team_train", ok: !!kid,
    command: "تدريب من كريم: " + topic, detail: (hit.title || topic) + " — " + hit.url });
  return { ok: true, target: targetId, topic, knowledgeId: kid,
    message: "تمام يا أحمد ✓ أنا أستاذ كريم دورت في النت واديت " + target.name +
      " (" + target.role + ") معلومات عن «" + topic + "»: «" + (hit.title || topic) +
      "» من " + hit.source + ": " + hit.extract + "\nالمصدر: " + hit.url +
      (kid ? "\nاتحفظت عند " + target.name + " في قاعدة معرفته وهيستخدمها في شغله وردوده، واتشاركت مع الفريق واتسجلت في سجل المكتب."
           : "\nوهي موجودة عند " + target.name + " من قبل، فما كررتهاش.") };
}
/* تزويد كل ٥ دقايق: معلومة جديدة بالمصدر لكل موظف حسب مجاله (٦ في
   الدفعة)، بمواضيع بتلف ومن غير تكرار نفس المصدر عند نفس الموظف.
   ٥٠٠ معلومة كل ٥ دقايق = ١٤٤ ألف في اليوم، وده فوق حصص النت
   المجانية وقاعدة البيانات المجانية بكتير، فالحد الفعلي الآمن هو
   دفعة الـ٦ دي كل ٥ دقايق (حوالي ١٧٠٠ معلومة في اليوم). */
async function officeFiveMinuteTeamLearn(env) {
  const now = Date.now();
  const slot = Math.floor(now / 300000);
  if (new Date(now).getUTCMinutes() % 5 !== 0) return 0;
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const token = await accessToken(sa);
  const base = "https://firestore.googleapis.com/v1/projects/" + sa.project_id + "/databases/(default)/documents";
  const state = await fsGet(base, token, "officeKnowledgeState/main").catch(() => null);
  if (state && Number(state.lastSlot || 0) >= slot) return 0;
  const ctx = { token, env, storeId: "main", prefix: "", projectId: sa.project_id, origin: "", base };
  const r = await officeDistributeKnowledge(ctx, "cron5", slot);
  const docName = "projects/" + sa.project_id + "/databases/(default)/documents/officeKnowledgeState/main";
  await fsPatch(token, docName, { lastSlot: slot, lastFiveSaved: r.saved, updatedAtMs: now }).catch(() => {});
  await logOffice(ctx, { employee: "karim", kind: "team_learn", ok: r.saved > 0,
    command: "تزويد معلومات كل ٥ دقايق", detail: r.lines.join(" | ").slice(0, 500) });
  return r.saved;
}
/* جدولة: «ابعت إعلان ... الساعة 8 بالليل وانهي الساعة 10 بالليل» أو
   «بعد 10 دقايق اقفل المتجر». الأوقات بتوقيت مصر. التنفيذ من Cron
   الـWorker كل دقيقة، وبيتسجل في officeSchedules وسجل المكتب. */
function cairoOffsetMs(ms) {
  // مصر: UTC+2، وصيفي UTC+3 من آخر جمعة في أبريل لآخر خميس في أكتوبر
  const y = new Date(ms).getUTCFullYear();
  const lastFriApr = Date.UTC(y, 3, 30) - ((new Date(Date.UTC(y, 3, 30)).getUTCDay() + 2) % 7) * 864e5;
  const lastThuOct = Date.UTC(y, 9, 31) - ((new Date(Date.UTC(y, 9, 31)).getUTCDay() + 3) % 7) * 864e5;
  return (ms >= lastFriApr && ms < lastThuOct ? 3 : 2) * 3600e3;
}
function cairoClockToMs(hour, minute, period, tomorrow, baseMs) {
  let h = hour;
  if (["بالليل","مساء","ليلا","المغرب","العصر","الضهر","الظهر"].includes(period) && h < 12) h += 12;
  if (["الصبح","صباحا"].includes(period) && h === 12) h = 0;
  const cairoNow = new Date(baseMs + cairoOffsetMs(baseMs));
  let cand = Date.UTC(cairoNow.getUTCFullYear(), cairoNow.getUTCMonth(), cairoNow.getUTCDate(), h, minute || 0)
    - cairoOffsetMs(baseMs);
  if (tomorrow) cand += 864e5;
  else if (cand <= baseMs) cand += 864e5;
  return cand;
}
const OFFICE_TIME_RE = /الساعه\s+(\d{1,2})(?::(\d{2}))?\s*(الصبح|صباحا|الضهر|الظهر|العصر|المغرب|بالليل|مساء|ليلا)?/;
function officeParseSchedule(text, nowMs) {
  const raw = String(text || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const marker = raw.match(/\[مجدول:(\d+)(?:-(\d+))?\]/);
  if (marker)
    return { action: "create", command: raw.replace(marker[0], "").trim(),
      runAtMs: Number(marker[1]) * 1000, endAtMs: marker[2] ? Number(marker[2]) * 1000 : null };
  let n = officeCommandText(raw);
  if (/جدول منشورات|جدول فيسبوك/.test(n)) return null;
  if (/ايه المجدول|اعرض المجدول|المجدول ايه|قايمه المجدول/.test(n)) return { action: "list" };
  if (/(الغي|احذف|امسح|وقف)\s+(اخر\s+)?(مجدول|الجدوله)/.test(n)) return { action: "cancel" };
  nowMs = nowMs || Date.now();
  let endAtMs = null;
  const endM = n.match(/\s*(?:و|ثم)?\s*(انهي|انهيه|اخلص|خلص|شيله|امسحه|وقفه|انهاء)\s+(?:بعد\s+(\d+)\s*(دقايق|دقيقه|ساعه|ساعات)|الساعه\s+(\d{1,2})(?::(\d{2}))?\s*(الصبح|صباحا|الضهر|الظهر|العصر|المغرب|بالليل|مساء|ليلا)?)/);
  let endSpec = null;
  if (endM) {
    endSpec = endM[2] ? { afterMin: Number(endM[2]) * (/ساع/.test(endM[3]) ? 60 : 1) }
      : { hour: Number(endM[4]), minute: Number(endM[5] || 0), period: endM[6] };
    n = (n.slice(0, endM.index) + " " + n.slice(endM.index + endM[0].length)).trim();
  }
  let runAtMs = null;
  const afterM = n.match(/بعد\s+(\d+)\s*(دقايق|دقيقه|ساعه|ساعات)/);
  const clockM = n.match(OFFICE_TIME_RE);
  const tomorrow = /بكره|غدا/.test(n);
  if (afterM) {
    runAtMs = nowMs + Number(afterM[1]) * (/ساع/.test(afterM[2]) ? 3600e3 : 60e3);
    n = (n.slice(0, afterM.index) + " " + n.slice(afterM.index + afterM[0].length)).trim();
  } else if (clockM) {
    runAtMs = cairoClockToMs(Number(clockM[1]), Number(clockM[2] || 0), clockM[3], tomorrow, nowMs);
    n = (n.slice(0, clockM.index) + " " + n.slice(clockM.index + clockM[0].length)).trim();
  } else return null;
  const command = n.replace(/^(جدول|مجدول|في)\s+/, "").replace(/\s+(بكره|النهارده|انهارده)\s*$/, "").trim();
  if (command.length < 3) return null;
  if (endSpec && endSpec.afterMin) endAtMs = runAtMs + endSpec.afterMin * 60e3;
  else if (endSpec) {
    endAtMs = cairoClockToMs(endSpec.hour, endSpec.minute, endSpec.period, false, runAtMs - 1000);
    if (endAtMs <= runAtMs) endAtMs += 864e5;
  }
  return { action: "create", command, runAtMs, endAtMs };
}
const OFFICE_END_COMMAND = { publish_ad: "امسح آخر إعلان", open_store: "اقفل المتجر", close_store: "افتح المتجر" };
function officeFmtCairo(ms) {
  return new Date(ms + cairoOffsetMs(ms)).toISOString().slice(0, 16).replace("T", " ");
}
async function officeRunDueSchedules(env, origin) {
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const token = await accessToken(sa);
  const base = "https://firestore.googleapis.com/v1/projects/" + sa.project_id + "/databases/(default)/documents";
  const docs = await fsQuery(base, token, "officeSchedules", {
    from: [{ collectionId: "officeSchedules", allDescendants: true }], limit: 100 }).catch(() => []);
  const now = Date.now();
  let ran = 0;
  for (const doc of docs) {
    const m = String(doc._name || "").match(/documents\/(?:stores\/([^/]+)\/)?officeSchedules\//);
    const storeId = (m && m[1]) || doc.storeId || "main";
    const ctx = { token, env, storeId, prefix: officePrefix(storeId), projectId: sa.project_id,
      origin: origin || "", base };
    try {
      if (doc.status === "pending" && Number(doc.runAtMs) <= now) {
        const r = await officeCommand(ctx, { employee: doc.employee, text: doc.command, storeId, scheduled: true });
        await fsPatch(token, doc._name, { status: doc.endAtMs ? "running" : "done",
          result: String((r.body && r.body.message) || "").slice(0, 500),
          resultAdId: (r.body && r.body.adId) || null, ranAtMs: now });
        ran++;
      } else if (doc.status === "running" && doc.endAtMs && Number(doc.endAtMs) <= now) {
        let result = "انتهى الوقت المجدول.";
        if (doc.resultAdId && doc.endCommand === "امسح آخر إعلان") {
          await fsDelete(base, token, ctx.prefix + "ads/" + encodeURIComponent(doc.resultAdId));
          await logOffice(ctx, { employee: doc.employee, kind: "delete_ad", ok: true,
            command: doc.endCommand, detail: "scheduled-end ad=" + doc.resultAdId });
          result = "انتهى الوقت المجدول ومسحت الإعلان نفسه ✓";
        } else if (doc.endCommand) {
          const r = await officeCommand(ctx, { employee: doc.employee, text: doc.endCommand, storeId, scheduled: true });
          result = String((r.body && r.body.message) || result).slice(0, 500);
        }
        await fsPatch(token, doc._name, { status: "ended", endResult: result, endedAtMs: now });
        ran++;
      }
    } catch (_) { /* يفضل مستني للمحاولة الجاية */ }
  }
  return ran;
}

/* ---------- سارة تنشر بنفسها على صفحة فيسبوك رسميًا ----------
   Meta قافلة نشر التطبيقات على الحسابات الشخصية من ٢٠١٨
   (publish_actions اتلغت)، فالنشر الرسمي التلقائي بيكون على
   صفحة متجر النور بصلاحية pages_manage_posts وتوكن صفحة أو
   System User محفوظ Secret في Cloudflare بس. سارة تجهز في
   officeSocialQueue، وأحمد يوافق بزرار «موافق — انشر» أو
   «انشري»، فالـWorker ينشر فورًا عام على الصفحة ويرجع الرابط
   ويحدث الطابور، من غير نشر يدوي. الممول يفضل واقف عند الدفع. */
const META_GRAPH_VERSION = "v23.0";
function metaFacebookConfig(env) {
  const token = String((env && env.META_FACEBOOK_TOKEN) || "").trim();
  const pageId = String((env && env.META_FACEBOOK_PAGE_ID) || "").trim();
  const type = String((env && env.META_FACEBOOK_TOKEN_TYPE) || "page").trim().toLowerCase();
  return { token, pageId, type: type === "system" ? "system" : "page",
    configured: !!(token && /^\d+$/.test(pageId)) };
}
let metaPageTokenCache = { key: "", token: "", at: 0 };
async function metaPageToken(env, fetchImpl) {
  const cfg = metaFacebookConfig(env);
  if (!cfg.configured) return { error: "facebook-not-configured" };
  if (cfg.type === "page") return { token: cfg.token, pageId: cfg.pageId };
  const cacheKey = cfg.pageId + ":" + cfg.token.slice(-8);
  if (metaPageTokenCache.key === cacheKey && Date.now() - metaPageTokenCache.at < 10 * 60 * 1000)
    return { token: metaPageTokenCache.token, pageId: cfg.pageId };
  const f = fetchImpl || fetch;
  const res = await f("https://graph.facebook.com/" + META_GRAPH_VERSION + "/" +
    encodeURIComponent(cfg.pageId) + "?fields=access_token", {
    headers: { Authorization: "Bearer " + cfg.token } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token)
    return { error: "facebook-page-token-failed", status: res.status,
      detail: String((data.error && data.error.message) || "").slice(0, 200) };
  metaPageTokenCache = { key: cacheKey, token: data.access_token, at: Date.now() };
  return { token: data.access_token, pageId: cfg.pageId };
}
function metaDataUrlBytes(dataUrl) {
  const m = String(dataUrl || "").match(/^data:([^;,]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!m) return null;
  const bin = atob(m[2].replace(/\s+/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { type: m[1], bytes };
}
async function metaPublishToPage(env, item, attachment, fetchImpl) {
  const got = await metaPageToken(env, fetchImpl);
  if (got.error) return { ok: false, ...got };
  const f = fetchImpl || fetch;
  const base = "https://graph.facebook.com/" + META_GRAPH_VERSION + "/" +
    encodeURIComponent(got.pageId);
  const text = String(item.text || "").slice(0, 5000);
  let endpoint = base + "/feed", body, headers = { Authorization: "Bearer " + got.token };
  const attType = String((attachment && attachment.type) || item.attachmentType || "");
  if (attachment && attachment.dataUrl && attType.startsWith("image/")) {
    const parsed = metaDataUrlBytes(attachment.dataUrl);
    if (!parsed) return { ok: false, error: "bad-attachment" };
    const form = new FormData();
    form.append("caption", text);
    form.append("published", "true");
    form.append("source", new Blob([parsed.bytes], { type: parsed.type }),
      attachment.name || item.attachmentName || "photo.jpg");
    endpoint = base + "/photos"; body = form;
  } else if (attachment && attachment.dataUrl && attType.startsWith("video/")) {
    const parsed = metaDataUrlBytes(attachment.dataUrl);
    if (!parsed) return { ok: false, error: "bad-attachment" };
    const form = new FormData();
    form.append("description", text);
    form.append("published", "true");
    form.append("source", new Blob([parsed.bytes], { type: parsed.type }),
      attachment.name || item.attachmentName || "video.mp4");
    endpoint = base + "/videos"; body = form;
  } else {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify({ message: text, published: true });
  }
  const res = await f(endpoint, { method: "POST", headers, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !(data.id || data.post_id))
    return { ok: false, error: "facebook-publish-failed", status: res.status,
      detail: String((data.error && data.error.message) || "").slice(0, 200) };
  const postId = String(data.post_id || data.id);
  let url = "https://www.facebook.com/" + postId.replace("_", "/posts/");
  try {
    const r2 = await f("https://graph.facebook.com/" + META_GRAPH_VERSION + "/" +
      encodeURIComponent(postId) + "?fields=permalink_url", { headers });
    const d2 = await r2.json().catch(() => ({}));
    if (r2.ok && /^https:\/\/(www\.)?facebook\.com\//.test(String(d2.permalink_url || "")))
      url = d2.permalink_url;
  } catch (_) {}
  return { ok: true, postId, url };
}
async function officeSocialPublishApproved(ctx, doc, queueId, fetchImpl) {
  if (!doc || doc.type === "sponsored" || doc.platform !== "facebook") return null;
  const cfg = metaFacebookConfig(ctx.env);
  if (!cfg.configured)
    return { ok: false, error: "facebook-not-configured",
      message: "المنشور معتمد ومستني خطوة الصلاحية الواحدة: حط توكن صفحة متجر النور ورقم الصفحة Secrets في Cloudflare، وبعدها سارة هتنشر المعتمد لوحدها. لسه ما اتنشرش." };
  let attachment = null;
  if (doc.attachmentId) {
    const dl = await officeDownloadAttachment(ctx, { attachmentId: doc.attachmentId }).catch(() => null);
    if (dl && dl.body && dl.body.ok) attachment = dl.body;
  }
  const r = await metaPublishToPage(ctx.env, doc, attachment, fetchImpl);
  if (!r.ok) {
    await fsPatch(ctx.token, doc._name, { publishError: String(r.detail || r.error || "").slice(0, 300),
      publishTriedAtMs: Date.now() }).catch(() => {});
    await logOffice(ctx, { employee: "sara", kind: "social_publish_failed", ok: false,
      command: queueId, detail: String(r.error || "") + " " + String(r.detail || "") });
    return { ok: false, error: r.error, detail: r.detail || "",
      message: "سارة حاولت تنشر على صفحة المتجر وفيسبوك رفض: " + (r.detail || r.error) +
        ". المنشور لسه معتمد في الطابور وهيتحاول تاني، ومفيش حاجة اتنشرت." };
  }
  await fsPatch(ctx.token, doc._name, { status: "published", approval: "approved_by_ahmad",
    publishedUrl: r.url, facebookPostId: r.postId, publishedAtMs: Date.now(),
    publishError: "", target: "facebook_page" });
  await logOffice(ctx, { employee: "sara", kind: "social_published", ok: true,
    command: queueId, detail: r.url });
  return { ok: true, postId: r.postId, url: r.url,
    message: "سارة نشرتها بنفسها على صفحة متجر النور ✓ " + r.url };
}
async function officeSocialPublishSweep(env) {
  const cfg = metaFacebookConfig(env);
  if (!cfg.configured || !env.FIREBASE_SERVICE_ACCOUNT_JSON) return 0;
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const token = await accessToken(sa);
  const base = "https://firestore.googleapis.com/v1/projects/" + sa.project_id +
    "/databases/(default)/documents";
  const ctx = { token, env, storeId: "main", prefix: "", projectId: sa.project_id, origin: "", base };
  const docs = await fsQuery(base, token, "officeSocialQueue", { limit: 100 }).catch(() => []);
  let done = 0;
  for (const d of docs.filter((x) => x.status === "approved" && x.platform === "facebook" &&
      x.type !== "sponsored").slice(0, 3)) {
    const r = await officeSocialPublishApproved(ctx, d, d.id).catch(() => null);
    if (r && r.ok) done++;
  }
  return done;
}
function officeSocialItem(d) {
  return { id: d.id, employee: d.employee || "", platform: d.platform || "",
    type: d.type || "post", target: d.target || "personal_profile",
    text: String(d.text || "").slice(0, 2000), scheduleText: d.scheduleText || "",
    status: d.status || "queued", approval: d.approval || "pending_ahmad",
    objective: d.objective || "", region: d.region || "", durationText: d.durationText || "",
    advantagePlus: !!d.advantagePlus, placements: d.placements || "",
    audience: d.audience || "", settingsChecklist: d.settingsChecklist || "",
    budgetEgp: typeof d.budgetEgp === "number" ? d.budgetEgp : null,
    budgetSource: d.budgetSource || "", paymentStatus: d.paymentStatus || "",
    attachmentId: d.attachmentId || "", attachmentName: d.attachmentName || "",
    attachmentType: d.attachmentType || "", attachmentSize: d.attachmentSize || 0,
    publishedUrl: d.publishedUrl || "", storeId: d.storeId || "main",
    createdAtMs: typeof d.createdAtMs === "number" ? d.createdAtMs : null,
    publishedAtMs: typeof d.publishedAtMs === "number" ? d.publishedAtMs : null };
}
async function officeSocialQueue(ctx, input) {
  const limit = Math.min(50, Math.max(1, Number(input.limit) || 20));
  const docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "officeSocialQueue",
    { limit: 100 }).catch(() => []);
  let items = docs.map(officeSocialItem)
    .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
  if (input.status) items = items.filter((x) => x.status === String(input.status));
  if (input.platform) items = items.filter((x) => x.platform === String(input.platform));
  items = items.slice(0, limit);
  const waiting = items.filter((x) => x.status === "queued").length;
  return { status: 200, body: { ok: true, storeId: ctx.storeId, items, waiting,
    message: items.length
      ? "طابور سارة: " + items.length + " عنصر، المستني موافقتك " + waiting + ". أول ما توافق سارة هتنشره بنفسها عام على صفحة متجر النور، ولسه ما اتنشرش حاجة من المستني."
      : "طابور سارة فاضي يا أحمد، مفيش منشورات مستنية." } };
}
async function officeSocialGet(ctx, input) {
  const queueId = String(input.queueId || input.id || "").trim();
  if (!/^[A-Za-z0-9_-]+$/.test(queueId))
    return { error: { status: 400, body: { ok: false, error: "bad-queue-id", message: "رقم المنشور في الطابور مش سليم." } } };
  const doc = await fsGet(ctx.base, ctx.token,
    ctx.prefix + "officeSocialQueue/" + encodeURIComponent(queueId)).catch(() => null);
  if (!doc)
    return { error: { status: 404, body: { ok: false, error: "queue-not-found", message: "المنشور ده مش موجود في طابور سارة." } } };
  return { queueId, doc };
}
async function officeSocialApprove(ctx, input) {
  const got = await officeSocialGet(ctx, input);
  if (got.error) return got.error;
  const d = got.doc;
  if (d.status === "published")
    return { status: 200, body: { ok: true, queueId: got.queueId, status: "published",
      publishedUrl: d.publishedUrl || "", message: "المنشور ده اتنشر خلاص: " + (d.publishedUrl || "") } };
  if (d.status !== "queued")
    return { status: 409, body: { ok: false, error: "not-queued", status: d.status,
      message: "المنشور ده مش مستني موافقة، حالته: " + d.status } };
  const fields = { status: "approved", approval: "approved_by_ahmad",
    approvedAtMs: Date.now() };
  if (d.type === "sponsored") {
    const approved = Number(input.approvedBudgetEgp);
    if (!Number.isFinite(approved) || approved <= 0)
      return { status: 400, body: { ok: false, error: "budget-approval-required",
        message: "الإعلان الممول واقف عند الدفع يا أحمد. وافق على مبلغ محدد بالجنيه الأول، ومفيش صرف ولا وسيلة دفع هتتضاف من غير موافقتك الصريحة على المبلغ." } };
    fields.approvedBudgetEgp = approved;
    fields.paymentStatus = "approved_amount_waiting_publish";
  }
  await fsPatch(ctx.token, d._name, fields);
  await logOffice(ctx, { employee: d.employee || "sara", kind: "social_approve", ok: true,
    command: got.queueId, detail: (d.type || "post") + " approved" +
      (fields.approvedBudgetEgp ? " budget=" + fields.approvedBudgetEgp : "") });
  if (d.type !== "sponsored" && d.platform === "facebook") {
    const pub = await officeSocialPublishApproved(ctx, { ...d, ...fields }, got.queueId);
    if (pub && pub.ok)
      return { status: 200, body: { ok: true, queueId: got.queueId, status: "published",
        type: d.type || "post", publishedUrl: pub.url, facebookPostId: pub.postId,
        message: pub.message } };
    return { status: 200, body: { ok: true, queueId: got.queueId, status: "approved",
      type: d.type || "post", publishError: pub ? pub.error : "",
      message: pub ? pub.message : "وافقت على المنشور ✓ سارة هتنشره على صفحة المتجر." } };
  }
  return { status: 200, body: { ok: true, queueId: got.queueId, status: "approved",
    type: d.type || "post", approvedBudgetEgp: fields.approvedBudgetEgp || null,
    message: d.type === "sponsored"
      ? "وافقت على الحملة بمبلغ " + fields.approvedBudgetEgp + " جنيه ✓ سارة هتكمل النشر من مدير الإعلانات، ولسه ما اتصرفش حاجة لحد ما النشر يتأكد."
      : "وافقت على المنشور ✓ سارة هتنشره على صفحة متجر النور والحالة هتتحدث برابطه." } };
}
async function officeSocialPublished(ctx, input) {
  const got = await officeSocialGet(ctx, input);
  if (got.error) return got.error;
  const d = got.doc;
  const url = String(input.publishedUrl || input.url || "").trim();
  if (!/^https:\/\/(www\.)?facebook\.com\//.test(url))
    return { status: 400, body: { ok: false, error: "bad-published-url",
      message: "رابط المنشور لازم يكون رابط فيسبوك سليم عشان الحالة تتسجل منشورة." } };
  if (d.status === "published" && d.publishedUrl === url)
    return { status: 200, body: { ok: true, queueId: got.queueId, status: "published",
      publishedUrl: url, message: "متسجل منشور خلاص ✓ " + url } };
  if (d.status !== "approved" && d.status !== "queued")
    return { status: 409, body: { ok: false, error: "not-approved", status: d.status,
      message: "المنشور ده حالته " + d.status + "، فمش هسجله منشور." } };
  if (d.type === "sponsored" && d.status !== "approved")
    return { status: 409, body: { ok: false, error: "budget-not-approved",
      message: "الحملة الممولة لازم موافقة أحمد على المبلغ قبل تسجيلها منشورة." } };
  await fsPatch(ctx.token, d._name, { status: "published", approval: "approved_by_ahmad",
    publishedUrl: url, publishedAtMs: Date.now(),
    paymentStatus: d.type === "sponsored" ? "published_after_ahmad_approval" : (d.paymentStatus || "") });
  await logOffice(ctx, { employee: d.employee || "sara", kind: "social_published", ok: true,
    command: got.queueId, detail: url });
  return { status: 200, body: { ok: true, queueId: got.queueId, status: "published",
    publishedUrl: url, message: "اتنشر واتسجل في طابور سارة ✓ " + url } };
}
async function officeSocialReject(ctx, input) {
  const got = await officeSocialGet(ctx, input);
  if (got.error) return got.error;
  const d = got.doc;
  if (d.status === "published")
    return { status: 409, body: { ok: false, error: "already-published",
      message: "المنشور ده اتنشر خلاص، فمش هيتلغي من الطابور: " + (d.publishedUrl || "") } };
  await fsPatch(ctx.token, d._name, { status: "rejected", approval: "rejected_by_ahmad",
    rejectReason: String(input.reason || "").slice(0, 300), rejectedAtMs: Date.now() });
  await logOffice(ctx, { employee: d.employee || "sara", kind: "social_reject", ok: true,
    command: got.queueId, detail: String(input.reason || "").slice(0, 300) });
  return { status: 200, body: { ok: true, queueId: got.queueId, status: "rejected",
    message: "اتلغى من طابور سارة ومش هيتنشر ✓" } };
}
function officeParseSponsored(text) {
  const n = normalizeArOffice(text);
  if (/(مش|مو|لا|بدون|من غير)\s+[^،,.]{0,20}(اعلان|إعلان|ممول|مدفوع)|منشور عادي|بوست عادي|انشريها عاده|انشرها عاده|عادة على الصفحه|عاده على الصفحه/.test(n)) return null;
  const sponsored = /(اعلان ممول|إعلان ممول|حمله اعلانيه|حملة إعلانية|اعلانات فيسبوك|إعلانات فيسبوك|مدير الاعلانات|مدير الإعلانات|اعلان مدفوع|إعلان مدفوع)/.test(n);
  if (!sponsored) return null;
  const budgetMatch = n.match(/(\d+(?:[.,]\d+)?)\s*(جنيه|ج\.?م|egp)/i) ||
    n.match(/(?:ميزانيه|ميزانية|بمبلغ|اصرف|ب)\s*(\d+(?:[.,]\d+)?)/);
  const budget = budgetMatch ? Number(String(budgetMatch[1]).replace(",", ".")) : null;
  const regionMatch = text.match(/(?:في منطقة|لمنطقة|استهدف|المنطقة|منطقة)\s+([^،,.]+)/) ||
    text.match(/(المحلة(?: الكبرى)?(?:\s+و\s*الغربية)?|الغربية|طنطا|سمنود|الشون)/);
  const durationMatch = text.match(/(?:لمدة|مدة)\s+([^،,.]+)/) ||
    text.match(/(\d+\s*(?:يوم|ايام|أيام|ساعة|ساعات)|يوم واحد|يومين|اسبوع|أسبوع)/);
  const objective = /واتساب|رسائل|رسايل/.test(n) ? "رسائل واتساب"
    : /زيارات|ترافيك|دخول المتجر/.test(n) ? "زيارات المتجر"
    : /مبيعات|شراء|طلبات/.test(n) ? "مبيعات وطلبات" : "رسائل واتساب";
  return { type: "sponsored", objective,
    region: regionMatch ? String(regionMatch[1]).trim().slice(0, 120) : "المحلة والغربية",
    durationText: durationMatch ? String(durationMatch[1]).trim().slice(0, 80) : "يوم واحد",
    budgetEgp: budget && budget > 0 ? budget : 60,
    budgetSource: budget && budget > 0 ? "ahmad" : "sara_proposal",
    advantagePlus: true,
    placements: "Advantage+ placements (كل المواضع)",
    audience: "Advantage+ audience — استهداف ذكي من Meta داخل المنطقة المحددة",
    settingsChecklist: "افتحي مدير إعلانات فيسبوك > إنشاء حملة > الهدف > Advantage+ > المنطقة > المدة والميزانية > ارفعي الفيديو/الصورة > تحسينات Advantage+ للإبداع > مراجعة > وقوف عند الدفع لحد موافقة أحمد على المبلغ" };
}


const OFFICE_STORE_LINK = "https://ahmedmohmedaboelezz6-alt.github.io/AlNoorStore-App";
function officeComposeSocialPost(text) {
  const n = officeCommandText(text);
  const wantsLink = /(لينك|رابط|لنك|link)/.test(n) || /(كلام يشد|يشد اللي|يجذب|جذاب|يشجع)/.test(n);
  const topicM = String(text).match(/(?:عن|حول)\s+([^،,.]+)/);
  let topic = topicM ? topicM[1].trim() : "";
  topic = topic.replace(/\s*(على|علي|في)\s+(الفيس بوك|فيسبوك|الفيس|الصفحة|الصفحه).*$/,"").trim();
  if (wantsLink || /(متجر النور|المتجر)/.test(n)) {
    const hook = topic && !/متجر النور|لينك|رابط/.test(topic) ? topic : "أدوات كهربائية ومنزلية لبيتك، بأسعار واضحة وطلب سهل من مكانك";
    return { title: "متجر النور وصل لحد عندك ✨",
      message: "بتدور على حاجة لبيتك ومش عايز تلف كتير؟ 👀\n" +
        "في متجر النور هتلاقي " + hook + "، وتقدر تطلب أونلاين ويوصلك لحد باب البيت في المحلة والغربية 🚚\n" +
        "ادخل شوف بنفسك واختار اللي يناسبك 👇\n" + OFFICE_STORE_LINK + "\n" +
        "ولأي استفسار كلمنا واتساب: 01273248029\n" +
        "المحل: كفر الثعبانية بجانب مكتبة الشحات – المحلة الكبرى، مفتوح كل يوم من ٩ الصبح لـ١١ بالليل." };
  }
  const clean = String(text).replace(/الفيس بوك|فيس بوك|فيسبوك|الفيس|انستجرام|تيك توك|تيكتوك/g, "");
  return officeComposeAd(clean);
}

function officeDetectKind(text) {
  const n = officeCommandText(text);
  const bare = n.replace(/^(يا\s+)?(ساره|سارة|كريم)\s+/, "").trim();
  if (/^(انشري|انشر|انشريها|انشرها|نفذي|نفذ|وافقت|موافق|تمام انشري|يلا انشري|انشري دلوقتي|انشر دلوقتي|انشري المنشور|انشر المنشور|انشري علي فيسبوك|انشر علي فيسبوك|انشري ب\d+ جنيه|انشر ب\d+ جنيه)$/.test(bare))
    return "social_approve_latest";
  const sched = officeParseSchedule(text);
  if (sched) return sched.action === "list" ? "schedule_list"
    : sched.action === "cancel" ? "schedule_cancel" : "schedule_create";
  if (officeParseTeamTrain(text)) return "team_train";
  if (/(وزع|وزعي|وزعوا|طور|طوري|علم|علمي|زود|زودي)/.test(n) && /(معلومات|الفريق|الموظفين|الفريق كله)/.test(n)) return "team_learn";
  if (/شارك|شاركي/.test(n) && /(معلومه|معلومة|اتعلمت|تعلمت|الفريق)/.test(n)) return "team_share";
  if (/(ايه اتعلمت|اتعلمت ايه|معلومات الفريق|قاعده معرفه|قاعدة معرفة|المعلومات اللي عندك|معلوماتك الجديده)/.test(n)) return "team_knowledge";
  if (/(طابور|اتنشر ولا|حاله المنشور|حالة المنشور|حاله الاعلان|حالة الإعلان|منشورات مستنيه|مستني موافقتي)/.test(n) &&
      /(فيسبوك|فيس|طابور|منشور|اعلان|سوشيال)/.test(n)) return "social_queue";
  if (/(اعلان ممول|إعلان ممول|حمله اعلانيه|حملة إعلانية|اعلانات فيسبوك|إعلانات فيسبوك|مدير الاعلانات|مدير الإعلانات)/.test(n)) return "social_draft";
  if (/(لينك المتجر|رابط المتجر)/.test(n) && /(جهز|جهزي|اعمل|اعملي|اكتب|اكتبي|ابعت|ابعتي|انشر|انشري|منشور)/.test(n)) return "social_draft";
  const fbPublish = /(ابعت|ابعتي|ابعتوا|انشر|انشري|انشروا|نزل|نزلي|حط|حطي|شارك|شاركي|اكتب|اكتبي|اعمل|اعملي|جهز|جهزي)/.test(n) &&
    /(فيسبوك|على الصفحه|علي الصفحه|في الصفحه|صفحه المتجر|صفحتنا)/.test(n);
  if (fbPublish) return "social_draft";
  if (officeIsKnowledgeQuestion(text)) return "knowledge";
  const social = /فيسبوك|انستجرام|انستا|واتساب|واتس|تيك توك|تيكتوك/.test(n);
  // حذف آخر إعلان: امسح/شيل/احذف آخر إعلان عملته، وامسح آخر حاجة عملتها
  if (/(امسح|احذف|شيل|الغي|لغي|تراجع)/.test(n) &&
      (/اعلان|اشعار|منشور/.test(n) || /اخر\s+(حاجه|حاجة|بتاع|واحد)/.test(n) ||
       /(عملته|نشرته|عملتها|نشرتها|بعته|بعتها)/.test(n)) && !social)
    return "delete_ad";
  if (/واتساب|واتس/.test(n) && /(رد|ردي|كلم|ابعت|رساله|رسالة)/.test(n)) return "whatsapp_reply";
  if (social) return "social_draft";
  if (/امتحان|نتيجه|نتايج|درجات|طلاب|طلبه|طلبة/.test(n)) return "exam_task";
  if (/سجل|اخر حاجه اتعملت|ايه اللي اتعمل|عملت ايه|ايه اللي حصل/.test(n)) return "log_review";
  if (/(عملاء|عميل|زباين|زبون|خدمه العملاء)/.test(n) &&
      (/ملخص|عدد|كام|قايمه|قائمه|مين|حاله|راجع|اخبار/.test(n) || n.split(" ").length <= 3))
    return "customers_summary";
  if (/حسابات|طلبات|مبيعات|فلوس|كام طلب|اخبار الطلبات/.test(n) ||
      (/(راجع|شوف|بص علي|طمني علي)/.test(n) && /متجر/.test(n))) return "orders_review";
  if (/(افتح|افتحي|شغل|خلي)/.test(n) && /متجر|المحل/.test(n) && !/مقفول/.test(n)) return "open_store";
  if (/(اقفل|اغلق|قفل|سكر|خلي)/.test(n) && /متجر|المحل/.test(n)) return "close_store";
  if (/^(قول|قل|قولهم|اكتب|اكتبلهم|اعلن|بلغ|عرفهم|عرف الناس)\s+(ان\s+|بان\s+)?.+/.test(n)) return "publish_ad";
  if (/اشعار/.test(n)) return "publish_ad";
  if (/(انشر|نزل|حط|اعمل|جهز)\s+(اعلان|منشور)/.test(n)) return "publish_ad";
  if (/(انشر|اعلان|منشور|بلغ|عرف)/.test(n) && /(متجر|عملاء|زباين)/.test(n)) return "publish_ad";
  if (/(ابعت|ارسل)\s+(اعلان|منشور|اشعار)/.test(n)) return "publish_ad";
  return "unknown";
}
async function officeCommand(ctx, input) {
  const employeeId = String(input.employee || "").trim();
  const emp = OFFICE_EMPLOYEES[employeeId]; if (emp) emp.id = employeeId;
  const text = String(input.text || input.command || "").trim().slice(0, 1000);
  if (!emp) return { status: 400, body: { ok: false, error: "unknown-employee", message: "الشخصية دي مش موجودة في المكتب." } };
  let attachment = null;
  try { attachment = officeValidateAttachment(input.attachment); }
  catch (err) { return { status: 400, body: { ok: false, error: "bad-attachment",
    message: String(err && err.message || err) } }; }
  if (!text && !attachment) return { status: 400, body: { ok: false, error: "missing-text", message: "اكتب الأمر الأول أو اختار ملف من علامة «+»." } };
  let kind = text ? officeDetectKind(text) : "unknown";
  if (attachment && (kind === "unknown" || kind === "knowledge"))
    kind = { youssef: "publish_ad", sara: "social_draft", nada: "exam_task",
             mona: "whatsapp_reply" }[employeeId] || "attachment";
  if (attachment && kind.startsWith("schedule_"))
    return { status: 200, body: { ok: false, error: "attachment-schedule",
      message: "الملف ما بيتحفظش مع الجدولة يا أحمد، فما جدولتش حاجة. ابعته دلوقتي على طول، أو جدول الأمر من غير ملف." } };
  const done = async (status, body) => {
    await logOffice(ctx, { employee: employeeId, kind, ok: !!body.ok, command: text,
      detail: body.message || body.error || "" });
    return { status, body: { employee: employeeId, kind, storeId: ctx.storeId, ...body } };
  };
  if (kind === "unknown") {
    const ans = text.split(" ").length >= 2 ? await officeKnowledgeAnswer(emp, text).catch(() => null) : null;
    if (ans) return done(200, { ok: true, ...ans });
    return done(200, { ok: false, error: "unknown-command",
      message: "تمام يا أحمد، أنا " + emp.name + " (" + emp.role + "). عشان أنفذ على طول: قصدك أنشر حاجة، ولا أراجع حاجة، ولا أجاوبك على سؤال؟ قولها في كلمتين وأنا أعملها." });
  }
  if (!emp.can.includes(kind)) {
    const owner = OFFICE_EMPLOYEES[OFFICE_OWNER[kind]];
    return done(403, { ok: false, error: "out-of-scope",
      message: "ده مش مجالي يا أحمد، أنا " + emp.name + " مسؤول " + emp.role +
        ". المسؤول عنه " + owner.name + " (" + owner.role + ")، كلّمه وهو ينفذه." });
  }
  let storedAtt = null;
  if (attachment) {
    try { storedAtt = await officeStoreAttachment(ctx, employeeId, attachment); }
    catch (_) { return done(500, { ok: false, error: "attachment-store-failed",
      message: "الملف ما اتحفظش في المكتب، فما نفذتش حاجة. جرّب تاني." }); }
  }
  const attFields = storedAtt ? { attachmentId: storedAtt.attachmentId,
    attachmentName: attachment.name, attachmentType: attachment.type,
    attachmentSize: attachment.size } : {};
  const attNote = storedAtt ? " واستلمت الملف «" + attachment.name + "» وحفظته في المكتب برقم " + storedAtt.attachmentId + "." : "";
  try {
    if (kind === "attachment") {
      return done(200, { ok: true, ...attFields,
        message: "وصلني يا أحمد ✓ أنا " + emp.name + attNote +
          (text ? " وكلامك وصلني: «" + text + "»." : " قولّي عاوزني أعمل بيه إيه.") });
    }
    if (kind === "team_learn") {
      const r = await officeDistributeKnowledge(ctx, employeeId);
      return done(200, { ok: r.saved > 0, saved: r.saved,
        message: "أنا أستاذ كريم يا أحمد، جمعت من النت بالمصدر ووزعت على الفريق:\n" + r.lines.join("\n") +
          "\nكل معلومة اتحفظت عند صاحبها واتشاركت مع باقي الفريق، وهيستخدموها في شغلهم وردودهم، واتسجلت في سجل المكتب." });
    }
    if (kind === "team_train") {
      const parsed = officeParseTeamTrain(text);
      const r = await officeTrainEmployee(ctx, parsed.target, parsed.topic, parsed.query);
      return done(200, { ok: r.ok, target: r.target, topic: r.topic,
        knowledgeId: r.knowledgeId || null, message: r.message });
    }
    if (kind === "team_share") {
      const topic = officeKnowledgeQuery(text.replace(/.*(شارك|شاركي)\s+(معلومه|معلومة)?\s*(مع الفريق)?\s*(عن)?\s*/, "")) || OFFICE_TEAM_TOPICS[employeeId][0];
      const hit = await officeFetchTopic(topic);
      if (!hit) return done(200, { ok: false, error: "no-answer",
        message: "أنا " + emp.name + " يا أحمد، دورت عن «" + topic + "» وما لقيتش معلومة أكيدة، فما شاركتش حاجة مخترعة." });
      const kid = await officeSaveKnowledge(ctx, { employee: employeeId, topic, title: hit.title,
        extract: hit.extract, source: hit.source, sourceUrl: hit.url, sharedBy: employeeId,
        sharedWith: Object.keys(OFFICE_EMPLOYEES).filter((x) => x !== employeeId) });
      return done(200, { ok: true, knowledgeId: kid,
        message: "شاركتها مع الفريق ✓ أنا " + emp.name + " اتعلمت عن «" + (hit.title || topic) +
          "» من " + hit.source + ": " + hit.extract + "\nالمصدر: " + hit.url +
          (kid ? "\nاتحفظت في قاعدة معرفة الفريق وكل الموظفين يقدروا يستخدموها." : "\nوهي موجودة في قاعدة الفريق من قبل.") });
    }
    if (kind === "team_knowledge") {
      const docs = (await fsQuery(ctx.base, ctx.token, ctx.prefix + "officeKnowledge", { limit: 100 }).catch(() => []))
        .filter((d) => d.employee === employeeId || (d.sharedWith || []).includes(employeeId))
        .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0)).slice(0, 8);
      return done(200, { ok: true, knowledge: docs.map((d) => ({ topic: d.topic, title: d.title, sourceUrl: d.sourceUrl, sharedBy: d.sharedBy })),
        message: docs.length ? "أنا " + emp.name + " يا أحمد، آخر معلومات الفريق اللي عندي:\n" +
            docs.map((d) => "• «" + (d.title || d.topic) + "» شاركها " + ((OFFICE_EMPLOYEES[d.sharedBy] || {}).name || d.sharedBy) + " — " + d.sourceUrl).join("\n")
          : "لسه مفيش معلومات فريق محفوظة عندي يا أحمد. قول لكريم «وزع معلومات على الفريق» وهيجمع لنا من النت بالمصدر." });
    }
    if (kind === "knowledge") {
      const teamAns = await officeTeamKnowledgeAnswer(ctx, emp, text).catch(() => null);
      const ans = teamAns || await officeKnowledgeAnswer(emp, text);
      if (ans) return done(200, { ok: true, ...ans });
      return done(200, { ok: false, error: "no-answer",
        message: "أنا " + emp.name + " يا أحمد، دورت وما لقيتش إجابة أكيدة، فمش هخترع. صيغ السؤال بكلمات أبسط أو اسألني عن حاجة تانية." });
    }
    if (kind === "schedule_create" || kind === "schedule_list" || kind === "schedule_cancel") {
      const sched = officeParseSchedule(text);
      if (kind === "schedule_list") {
        const docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "officeSchedules", { limit: 50 }).catch(() => []);
        const pending = docs.filter((d) => d.status === "pending" || d.status === "running");
        return done(200, { ok: true, schedules: pending.map((d) => ({ id: d.id, employee: d.employee,
            command: d.command, runAtMs: d.runAtMs, endAtMs: d.endAtMs || null, status: d.status })),
          message: pending.length
            ? "المجدول المستني:\n" + pending.map((d) => "• " + (OFFICE_EMPLOYEES[d.employee] || {}).name +
                ": «" + d.command + "» الساعة " + officeFmtCairo(Number(d.runAtMs)) +
                (d.endAtMs ? " وينتهي " + officeFmtCairo(Number(d.endAtMs)) : "")).join("\n")
            : "مفيش أوامر مجدولة مستنية يا أحمد." });
      }
      if (kind === "schedule_cancel") {
        const docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "officeSchedules", { limit: 50 }).catch(() => []);
        const pending = docs.filter((d) => d.status === "pending")
          .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
        if (!pending.length)
          return done(200, { ok: false, error: "no-schedule", message: "مفيش مجدول مستني عشان ألغيه يا أحمد." });
        await fsPatch(ctx.token, pending[0]._name, { status: "cancelled", cancelledAtMs: Date.now() });
        return done(200, { ok: true, cancelled: pending[0].id,
          message: "لغيت آخر مجدول ✓ كان: «" + pending[0].command + "» الساعة " +
            officeFmtCairo(Number(pending[0].runAtMs)) + "، ومش هيتنفذ." });
      }
      const innerKind = officeDetectKind(sched.command);
      if (innerKind !== "knowledge" && innerKind !== "unknown" && !emp.can.includes(innerKind)) {
        const owner = OFFICE_EMPLOYEES[OFFICE_OWNER[innerKind]];
        return done(403, { ok: false, error: "out-of-scope",
          message: "الأمر المجدول ده مش مجالي يا أحمد، أنا " + emp.name + ". المسؤول عنه " +
            owner.name + " (" + owner.role + ")، كلّمه وهو يجدوله وينفذه." });
      }
      const scheduleId = await fsCreate(ctx.base, ctx.token, ctx.prefix + "officeSchedules", {
        employee: employeeId, command: sched.command, innerKind,
        runAtMs: sched.runAtMs, endAtMs: sched.endAtMs || null,
        endCommand: OFFICE_END_COMMAND[innerKind] || null,
        status: "pending", storeId: ctx.storeId,
        createdAtMs: Date.now(), createdAt: new Date() });
      return done(200, { ok: true, scheduleId, runAtMs: sched.runAtMs, endAtMs: sched.endAtMs,
        message: "جدولته ✓ أنا " + emp.name + " هنفذ «" + sched.command + "» الساعة " +
          officeFmtCairo(sched.runAtMs) + " بتوقيت مصر" +
          (sched.endAtMs ? " وأنهيه الساعة " + officeFmtCairo(sched.endAtMs) +
            (OFFICE_END_COMMAND[innerKind] ? " بـ«" + OFFICE_END_COMMAND[innerKind] + "»" : "") : "") +
          ". بيتنفذ في وقته حتى لو برنامج المكتب مقفول، وقول «ايه المجدول» للعرض أو «الغي آخر مجدول» للإلغاء." });
    }
    if (kind === "publish_ad") {
      const ad = officeComposeAd(text || "قول إن في جديد في المتجر");
      const body = ad.message;
      const adImage = attachment && attachment.type.startsWith("image/") &&
        attachment.dataUrl.length <= 850000 ? attachment.dataUrl : "";
      const r = await officePublishAd(ctx, { title: ad.title, message: ad.message, active: true,
        employee: employeeId, image: adImage, ...attFields });
      const pushNote = r.push && Number(r.push.sent) > 0 ? " ووصل بره لـ" + r.push.sent + " جهاز"
        : " والإشعار اتسجل وهيتبعت";
      return done(200, { ok: !!(r.adId && r.notificationId), ...r,
        adTitle: ad.title, adMessage: ad.message,
        ...attFields,
        message: r.adId && r.notificationId
          ? "نشرته على المتجر وبعت الإشعار ✓ الإعلان: " + ad.title + " — " + body + pushNote + ". رقم الإعلان: " + r.adId +
            (adImage ? " والصورة اللي بعتها ظاهرة في الإعلان نفسه." :
              attachment ? attNote + " واجهة المتجر بتعرض صورة في الإعلان، فالملف ده محفوظ مع الإعلان ومش ظاهر للعملاء." : "")
          : "الإعلان اتسجل بس الإشعار ما اتأكدش، فمش هحسبها كاملة." });
    }
    if (kind === "delete_ad") {
      const r = await officeDeleteLastAd(ctx);
      return done(200, { ok: !!r.deleted, ...r, message: r.deleted
        ? "مسحته ✓ آخر إعلان نشرته من المكتب اتحذف من المتجر" +
          (r.adTitle ? ": «" + r.adTitle + "»" : "") + "."
        : "مفيش إعلان منشور من المكتب في المتجر ده عشان أمسحه." });
    }
    if (kind === "open_store" || kind === "close_store") {
      const r = await officeStoreState(ctx, { open: kind === "open_store" });
      const ok = r.open === (kind === "open_store");
      return done(200, { ok, ...r, message: ok
        ? (r.open ? "فتحته ✓ المتجر مفتوح دلوقتي." : "قفلته ✓ المتجر مقفول دلوقتي.")
        : "المتجر ما أكدش الحالة، جرّب تاني." });
    }
    if (kind === "orders_review") {
      const r = await officeOrders(ctx, { limit: 20 });
      return done(200, { ok: true, ...r,
        message: "راجعت حسابات المتجر من قاعدة البيانات ✓ الطلبات: " + r.count +
          "، الإجمالي: " + r.totalAmount + " جنيه، المدفوع: " + r.paidTotal +
          "، المستني: " + r.pendingCount + "." });
    }
    if (kind === "customers_summary") {
      const r = await officeCustomers(ctx);
      return done(200, { ok: true, ...r,
        message: "راجعت العملاء ✓ المسجلين: " + r.count + "، بأسماء واضحة: " + r.namedCount +
          "، مفعّلين الإشعارات: " + r.pushCount + "." });
    }
    if (kind === "social_approve_latest") {
      const docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "officeSocialQueue",
        { limit: 100 }).catch(() => []);
      const waiting = docs.filter((d) => d.status === "queued" &&
        (!d.platform || d.platform === "facebook"))
        .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
      if (!waiting.length)
        return done(200, { ok: false, error: "no-waiting-post", waiting: 0,
          message: "تمام يا أحمد، بصيت في طابور فيسبوك ومفيش منشور مستني موافقتك دلوقتي. دوس زرار «📣 جهزي منشور لينك المتجر» اللي فوق وأنا أجهزه على طول، أو ابعت فيديو بـ«+»، وبعدها هيظهر لك زرار «موافق — انشر» تدوسه." });
      const latest = waiting[0];
      if (latest.type === "sponsored") {
        const amt = Number((text.match(/(\d+(?:[.,]\d+)?)\s*(جنيه|ج\.?م)/) || [])[1]);
        if (!amt)
          return done(200, { ok: false, error: "budget-approval-required", queueId: latest.id,
            message: "ده إعلان ممول واقف عند الدفع يا أحمد، ومش هنشر ولا أصرف قبل ما توافق على مبلغ محدد. قولّي «انشري بـ" +
              (latest.budgetEgp || 60) + " جنيه» لو المبلغ ده مناسب، أو قول مبلغ تاني." });
        const r = await officeSocialApprove(ctx, { queueId: latest.id, approvedBudgetEgp: amt });
        return done(r.status, { ...r.body, queueId: latest.id });
      }
      const r = await officeSocialApprove(ctx, { queueId: latest.id });
      if (!r.body.ok) return done(r.status, r.body);
      return done(200, { ok: true, queueId: latest.id, status: r.body.status || "approved",
        publishedUrl: r.body.publishedUrl || "", waiting: waiting.length - 1,
        message: "تمام يا أحمد ✓\n" + String(latest.text || "").slice(0, 600) + "\n" +
          r.body.message + " " +
          (waiting.length > 1 ? "ولسه فيه " + (waiting.length - 1) + " منشور مستني، دوس «موافق — انشر» تاني لو عاوز تنشر اللي بعده." : "ومفيش منشورات تانية مستنية.") });
    }
    if (kind === "social_queue") {
      const r = await officeSocialQueue(ctx, { status: input.status, platform: input.platform, limit: input.limit });
      return done(200, { ok: true, items: r.body.items, waiting: r.body.waiting, message: r.body.message });
    }
    if (kind === "social_draft") {
      /* سارة تجهز في الطابور، وبموافقة أحمد الـWorker ينشر بنفسه
         عام على صفحة متجر النور بتوكن Meta الرسمي في Cloudflare. */
      const platform = /فيسبوك|الفيس|اعلانات|إعلانات|ممول|الصفحه|الصفحة/.test(normalizeArOffice(text)) ? "facebook"
        : /انستجرام|انستا/.test(normalizeArOffice(text)) ? "instagram"
        : /تيك/.test(normalizeArOffice(text)) ? "tiktok" : "facebook";
      const sched = (text.match(/(بكرة|النهارده|كل يوم|يوم [^\s]+|الساعة [^\s]+(?:\s+(?:الصبح|الضهر|العصر|المغرب|بالليل))?)/g) || []).join(" ");
      const sponsored = platform === "facebook" ? officeParseSponsored(text) : null;
      const post = sponsored ? officeComposeAd(text.replace(/فيسبوك|الفيس بوك|انستجرام|تيك توك|تيكتوك|اعلان ممول|إعلان ممول|حمله اعلانيه|حملة إعلانية|اعلانات فيسبوك|إعلانات فيسبوك/g, ""))
        : officeComposeSocialPost(text);
      const queueId = await fsCreate(ctx.base, ctx.token, ctx.prefix + "officeSocialQueue", {
        employee: employeeId, platform, type: sponsored ? "sponsored" : "post",
        target: platform === "facebook" ? "facebook_page" : platform,
        text: post.title + "\n" + post.message,
        scheduleText: sched, status: "queued", approval: "pending_ahmad",
        paymentStatus: sponsored ? "stopped_before_payment" : "",
        ...(sponsored || {}),
        storeId: ctx.storeId, createdAt: new Date(), createdAtMs: Date.now(),
        ...attFields });
      if (sponsored) return done(200, { ok: true, queueId, platform, type: "sponsored",
        ...sponsored, scheduleText: sched, ...attFields,
        message: "جهزت الحملة الممولة كاملة ووقفت عند الدفع يا أحمد ✓ الهدف: " + sponsored.objective +
          "، المنطقة: " + sponsored.region + "، المدة: " + sponsored.durationText +
          "، الميزانية " + (sponsored.budgetSource === "ahmad" ? "اللي حددتها" : "المقترحة مني") +
          ": " + sponsored.budgetEgp + " جنيه. الإعدادات: Advantage+ والاستهداف الذكي من Meta وكل المواضع، " +
          (attachment ? "والفيديو/الملف اللي بعتّه هيترفع في الحملة" + attNote : "وابعت الفيديو بعلامة «+» وأنا أرفعه في الحملة") +
          " راجع وقولّي «انشري» ووافق على المبلغ، ومفيش وسيلة دفع هتتضاف ولا صرف هيحصل من غير موافقتك الصريحة على المبلغ. النص: " + post.title });
      return done(200, { ok: true, queueId, platform, type: "post", scheduleText: sched, ...attFields,
        message: "جهزت المنشور وحطيته في طابور نشر " + (platform === "facebook" ? "فيسبوك على صفحة متجر النور" : platform === "tiktok" ? "تيك توك" : platform) +
          (sched ? " بجدول: " + sched : "") + " ✓" + attNote +
          " لسه ما اتنشرش لحد ما تدوس «موافق — انشر»، وبعدها أنا هنشره بنفسي على الصفحة ويرجع لك الرابط. المنشور الجاهز:\n" + post.title + "\n" + post.message });
    }
    if (kind === "whatsapp_reply") {
      const queueId = await fsCreate(ctx.base, ctx.token, ctx.prefix + "officeWhatsAppQueue", {
        employee: employeeId, text, status: "queued", storeId: ctx.storeId, createdAt: new Date(),
        ...attFields });
      return done(200, { ok: true, queueId, ...attFields,
        message: "سجلت رد الواتساب في الطابور ✓" + attNote + " بس واتساب الأعمال اللي على تليفونك ما بيقبلش إرسال تلقائي رسمي؛ " +
          "الإرسال التلقائي محتاج ربط WhatsApp Cloud API من Meta (خطوة واحدة منك)، ولحد ما يتربط الرد ده لسه ما اتبعتش. " +
          "أما رسائل عملاء المتجر فأنا برد عليها بنفسي في المحادثة." });
    }
    if (kind === "exam_task") {
      /* ندى تبعت للطلبة فعلًا في موقع الامتحانات (نفس مشروع Firebase):
         رسالة عامة لكل الطلبة، أو خاصة لطالب بالاسم. الدرجات ما بتتخترعش
         واعتماد النتايج من إدارة الامتحانات نفسها. */
      const n = normalizeArOffice(text);
      const colon = text.split(/[:：]/).slice(1).join(":").trim();
      if (((/(ابعت|ارسل|بلغ|قول|رساله|رسالة)/.test(n) && colon.length >= 2) || attachment)) {
        const priv = text.match(/(?:للطالب|للطالبه|للطالبة)\s+([^:：]+)[:：]/);
        let targetType = "all", targetUid = null, targetName = "كل الطلبة";
        if (priv) {
          const wanted = normalizeArOffice(priv[1]).trim();
          const students = await fsQuery(ctx.base, token0(ctx), "examAppStudents", { limit: 500 }).catch(() => []);
          const hit = students.find((st) => normalizeArOffice(st.name || "").includes(wanted));
          if (!hit) return done(200, { ok: false, error: "student-not-found",
            message: "ما لقيتش طالب بالاسم ده في موقع الامتحانات، فما بعتش حاجة. اتأكد من الاسم وقولّي تاني." });
          targetType = "student"; targetUid = hit.uid || hit.id; targetName = hit.name || wanted;
        }
        const msgText = (colon || text.replace(/^(ابعت|ارسل|بلغ)\s+(رساله|رسالة)?\s*(للطلبة|للطلبه|للطالب\s+[^:：]+)?\s*/,"").trim() ||
          (attachment ? "بعت لكم ملف مهم، شوفوه تحت 👇" : "")).slice(0, 1000);
        const msgId = await fsCreate(ctx.base, token0(ctx), "examAppMessages", {
          targetType, targetUid, targetName, text: msgText,
          scheduledAtMs: 0, createdBy: "office-nada", source: "office_employee", createdAt: new Date(),
          ...attFields,
          attachmentDataUrl: attachment && attachment.dataUrl.length <= 700000 ? attachment.dataUrl : "" });
        return done(200, { ok: true, messageId: msgId, ...attFields,
          message: "بعتها للطلبة في موقع الامتحانات ✓ " +
            (targetType === "all" ? "رسالة عامة لكل الطلبة." : "رسالة خاصة لـ" + targetName + ".") +
            (attachment ? attNote + (attachment.dataUrl.length <= 700000
              ? " والملف ظاهر للطلبة في الرسالة نفسها."
              : " الملف كبير فمحفوظ في المكتب ومش ظاهر جوه رسالة الطلبة، صغّره لو عاوزه يظهر لهم.") : "") });
      }
      const taskId = await fsCreate(ctx.base, ctx.token, ctx.prefix + "officeTasks", {
        employee: employeeId, text, status: "pending", storeId: ctx.storeId, createdAt: new Date(),
        ...attFields });
      return done(200, { ok: true, taskId,
        message: "سجلتها مهمة امتحانات عندي ✓ لو عاوز أبعت للطلبة قول: ابعت رسالة للطلبة: وبعدها نص الرسالة. اعتماد النتايج من إدارة الامتحانات نفسها، والدرجات ما بتتقالش من عندي." });
    }
    if (kind === "log_review") {
      const docs = await fsQuery(ctx.base, ctx.token, ctx.prefix + "officeActions", {
        orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }], limit: 10 }).catch(() => []);
      const actions = docs.map((a) => ({ id: a.id, employee: a.employee || "", kind: a.kind || "",
        ok: !!a.ok, detail: String(a.detail || "").slice(0, 200),
        createdAt: typeof a.createdAt === "number" ? new Date(a.createdAt).toISOString() : null }));
      return done(200, { ok: true, actions,
        message: actions.length ? "آخر " + actions.length + " حاجة اتعملت في المكتب موجودة في السجل تحت."
          : "السجل لسه فاضي، مفيش أوامر اتنفذت." });
    }
  } catch (err) {
    return done(500, { ok: false, error: String(err && err.message || err).slice(0, 200),
      message: "حصلت مشكلة وأنا بنفذ، فمش هقول إنها خلصت. جرّب تاني." });
  }
  return done(400, { ok: false, error: "unknown-command", message: "الأمر ده مش معروف." });
}

/* ---------- منى خدمة العملاء: رد حقيقي في محادثة العميل ----------
   المتجر بينادي POST /mona/reply برقم العميل ورقم رسالته بس بعد حفظها.
   الـWorker بيتحقق إن الرسالة موجودة فعلًا ومن العميل وحديثة، وبيرد
   مرة واحدة بس في نفس المحادثة. الأسعار والتوفر والطلبات والشكاوى
   بتتصعّد لأحمد (needsHuman + readByAdmin=false) من غير اختراع أسعار. */
function monaCompose(text, settings) {
  const n = normalizeArOffice(text);
  const s = settings || {};
  const whatsapp = String(s.whatsapp || "01273248029").trim();
  const escalate = (topic) => ({
    needsHuman: true,
    reply: "أهلًا بيك في متجر النور 🌟 أنا منى من خدمة العملاء. وصلتني رسالتك عن " + topic +
      "، وبلغت المهندس أحمد بيها عشان يرد عليك بنفسه بالمعلومة الأكيدة. " +
      "ولو مستعجل كلمنا واتساب على " + whatsapp + ".",
  });
  if (/(سعر|بكام|كام ثمن|ثمن|تكلفه|خصم|عرض)/.test(n)) return escalate("السعر");
  if (/(متوفر|موجود|فيه|عندك|عندكم|متاح|خلص|نفد)/.test(n) && n.length > 8) return escalate("توفر المنتج");
  if (/(اطلب|عاوز اشتري|عايز اشتري|احجز|حجز|اوردر|طلب)/.test(n)) return escalate("طلبك");
  if (/(شكوي|مشكله|عيب|بايظ|مكسور|غلط|استرجاع|استبدال|رجع)/.test(n)) return escalate("المشكلة اللي واجهتك");
  if (/(مواعيد|بتفتح|بتقفل|الساعه كام|امتي تفتح|امتي تقفل)/.test(n))
    return { needsHuman: false, reply: "أهلًا بيك 🌟 أنا منى من خدمة العملاء. المحل مفتوح كل يوم من ٩ الصبح لحد ١١ بالليل، والمتجر الإلكتروني شغال طول الوقت." };
  if (/(عنوان|مكانكم|فين المحل|الفرع)/.test(n))
    return { needsHuman: false, reply: "أهلًا بيك 🌟 عنواننا: كفر الثعبانية بجانب مكتبة الشحات – المحلة الكبرى، الغربية. ومفتوحين كل يوم من ٩ الصبح لحد ١١ بالليل." };
  if (/(توصيل|شحن|بتوصلوا|الدليفري)/.test(n))
    return { needsHuman: false, reply: "أهلًا بيك 🌟 أيوه بنوصل في المحلة والغربية، ورسوم التوصيل بتظهر لك وانت بتأكد الطلب حسب منطقتك. لو عاوز تعرف رسوم منطقة معينة قولّي اسمها وأبلغ المهندس أحمد يأكدها لك." };
  if (/(دفع|فودافون كاش|انستاباي|كاش|فيزا|تقسيط)/.test(n))
    return { needsHuman: false, reply: "أهلًا بيك 🌟 تقدر تدفع كاش عند الاستلام، أو فودافون كاش، أو إنستاباي. اختار اللي يناسبك وانت بتأكد الطلب." };
  if (/(واتساب|رقمكم|رقم التليفون|اكلمكم)/.test(n))
    return { needsHuman: false, reply: "أهلًا بيك 🌟 تقدر تكلمنا واتساب على " + whatsapp + "، أو تكتب لي هنا وأنا أتابع معاك." };
  if (/(ازاي اطلب|طريقه الطلب|اشتري ازاي)/.test(n))
    return { needsHuman: false, reply: "أهلًا بيك 🌟 اختار المنتج من المتجر وحطه في السلة، وبعدين دوس على السلة واختار الكمية ودوس «تم»، وكمل اسمك ورقمك وعنوانك وطريقة الدفع، وفي الآخر «إتمام الطلب»." };
  if (/^(السلام عليكم|سلام|اهلا|مرحبا|صباح الخير|مساء الخير|هاي|hi|hello)/.test(n))
    return { needsHuman: false, reply: "وعليكم السلام ورحمة الله 🌟 أهلًا بيك في متجر النور، أنا منى من خدمة العملاء. أقدر أساعدك في إيه النهارده؟" };
  if (/(شكرا|متشكر|تسلم)/.test(n))
    return { needsHuman: false, reply: "العفو 🌟 تحت أمرك في أي وقت، ولو احتجت حاجة تانية أنا موجودة." };
  return {
    needsHuman: true,
    reply: "أهلًا بيك في متجر النور 🌟 أنا منى من خدمة العملاء، وصلتني رسالتك وبلغت المهندس أحمد بيها عشان يرد عليك بنفسه. " +
      "ولو سؤالك عن المواعيد أو العنوان أو التوصيل أو الدفع اكتبه لي وأجاوبك على طول.",
  };
}
async function monaReply(ctx, input) {
  const customerId = String(input.customerId || "");
  const messageId = String(input.messageId || "");
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(customerId) || !/^[A-Za-z0-9_-]{1,200}$/.test(messageId))
    return { status: 400, body: { ok: false, error: "bad-id" } };
  const msgsPath = ctx.prefix + "customers/" + encodeURIComponent(customerId) + "/messages";
  const msg = await fsGet(ctx.base, ctx.token, msgsPath + "/" + encodeURIComponent(messageId));
  if (!msg) return { status: 404, body: { ok: false, error: "message-not-found" } };
  if (msg.sender !== "customer" || msg.auto === true || msg.source === "mona_office")
    return { status: 200, body: { ok: true, skipped: "not-a-customer-message" } };
  const createdMs = typeof msg.createdAt === "number" ? msg.createdAt : 0;
  if (createdMs && Date.now() - createdMs > 30 * 60 * 1000)
    return { status: 200, body: { ok: true, skipped: "old-message" } };
  const existing = await fsQuery(ctx.base, ctx.token, msgsPath, {
    where: { fieldFilter: { field: { fieldPath: "monaReplyTo" }, op: "EQUAL", value: { stringValue: messageId } } },
    limit: 1,
  }).catch(() => []);
  if (existing.length) return { status: 200, body: { ok: true, skipped: "already-replied", replyId: existing[0].id } };
  const settings = await fsGet(ctx.base, ctx.token, ctx.prefix + "settings/store").catch(() => null);
  let { reply, needsHuman } = monaCompose(String(msg.text || ""), settings);
  if (needsHuman && officeIsKnowledgeQuestion(String(msg.text || "")) &&
      !/(سعر|بكام|متوفر|موجود|اطلب|شكوي|مشكله|استرجاع)/.test(normalizeArOffice(String(msg.text || "")))) {
    const ans = await officeKnowledgeAnswer(OFFICE_EMPLOYEES.mona, String(msg.text || "")).catch(() => null);
    if (ans) { reply = "أهلًا بيك في متجر النور 🌟 " + ans.message.replace("يا أحمد", ""); needsHuman = false; }
  }
  const replyId = await fsCreate(ctx.base, ctx.token, msgsPath, {
    sender: "admin", senderName: "منى — خدمة العملاء", type: "text", text: reply,
    source: "mona_office", employee: "mona", auto: true, monaReplyTo: messageId,
    needsHuman, customerId, storeId: ctx.storeId,
    readByCustomer: false, readByAdmin: !needsHuman, createdAt: new Date(),
  });
  const cust = await fsGet(ctx.base, ctx.token, ctx.prefix + "customers/" + encodeURIComponent(customerId)).catch(() => null);
  if (cust) await fsPatch(ctx.token, cust._name, { lastMessage: reply, lastMessageAt: new Date() }).catch(() => {});
  await logOffice(ctx, { employee: "mona", kind: needsHuman ? "customer_escalation" : "customer_reply",
    ok: true, command: String(msg.text || "").slice(0, 300),
    detail: "customer=" + customerId + " reply=" + replyId + (needsHuman ? " needsHuman" : "") });
  return { status: 200, body: { ok: true, replyId, needsHuman } };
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
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Office-Token",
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
    if (request.method === "GET" && url.pathname === "/health")
      return json(env, request, 200, { ok: true,
        configured: !!env.FIREBASE_SERVICE_ACCOUNT_JSON,
        officeConfigured: !!env.OFFICE_TOKEN,
        facebookConfigured: !!(env.META_FACEBOOK_TOKEN && env.META_FACEBOOK_PAGE_ID) });
    const isOffice = url.pathname.startsWith("/office/");
    const isMona = url.pathname === "/mona/reply";
    if (request.method !== "POST" || (!url.pathname.endsWith("/notify") && !isOffice && !isMona))
      return json(env, request, 404, { ok: false, error: "not-found" });
    if (!env.FIREBASE_SERVICE_ACCOUNT_JSON)
      return json(env, request, 500, { ok: false, error: "missing-service-account-secret" });

    let input;
    try {
      input = await request.json();
    } catch (_) {
      return json(env, request, 400, { ok: false, error: "bad-json" });
    }
    if (isMona) {
      try {
        const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
        const token = await accessToken(sa);
        const storeId = officeStoreId(input);
        if (!storeId) return json(env, request, 400, { ok: false, error: "bad-store-id" });
        const ctx = { token, env, storeId, prefix: officePrefix(storeId), projectId: sa.project_id,
          origin: url.origin,
          base: "https://firestore.googleapis.com/v1/projects/" + sa.project_id + "/databases/(default)/documents" };
        const r = await monaReply(ctx, input);
        return json(env, request, r.status, r.body);
      } catch (err) {
        return json(env, request, 500, { ok: false, error: String(err && err.message || err).slice(0, 200) });
      }
    }
    if (isOffice) {
      if (!officeAuthorized(request, env))
        return json(env, request, 401, { ok: false, error: "unauthorized",
          message: "توكن المكتب مش صح أو لسه ما اتحطش في Cloudflare." });
      try {
        const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
        const token = await accessToken(sa);
        const storeId = officeStoreId(input);
        if (!storeId) return json(env, request, 400, { ok: false, error: "bad-store-id" });
        const ctx = { token, env, storeId, prefix: officePrefix(storeId), projectId: sa.project_id,
          origin: url.origin,
          base: "https://firestore.googleapis.com/v1/projects/" + sa.project_id + "/databases/(default)/documents" };
        if (url.pathname === "/office/attachment/download") {
          const r = await officeDownloadAttachment(ctx, input);
          return json(env, request, r.status, r.body);
        }
        if (url.pathname === "/office/social/queue") {
          const r = await officeSocialQueue(ctx, input);
          return json(env, request, r.status, r.body);
        }
        if (url.pathname === "/office/social/approve") {
          const r = await officeSocialApprove(ctx, input);
          return json(env, request, r.status, r.body);
        }
        if (url.pathname === "/office/social/published") {
          const r = await officeSocialPublished(ctx, input);
          return json(env, request, r.status, r.body);
        }
        if (url.pathname === "/office/social/reject") {
          const r = await officeSocialReject(ctx, input);
          return json(env, request, r.status, r.body);
        }
        if (url.pathname === "/office/command") {
          const r = await officeCommand(ctx, input);
          return json(env, request, r.status, r.body);
        }
        if (url.pathname === "/office/publish-ad") {
          const r = await officePublishAd(ctx, input);
          await logOffice(ctx, { employee: input.employee || "youssef", kind: "publish_ad",
            ok: !!(r.adId && r.notificationId), command: String(input.message || input.title || ""),
            detail: "ad=" + r.adId + " notif=" + (r.notificationId || "") });
          return json(env, request, 200, { ok: true, storeId, ...r });
        }
        if (url.pathname === "/office/delete-ad") {
          const adId = String(input.adId || input.id || "");
          if (!/^[A-Za-z0-9_-]+$/.test(adId)) return json(env, request, 400, { ok: false, error: "bad-ad-id" });
          await fsDelete(ctx.base, token, ctx.prefix + "ads/" + encodeURIComponent(adId));
          await logOffice(ctx, { employee: input.employee || "youssef", kind: "delete_ad", ok: true,
            command: adId, detail: "deleted" });
          return json(env, request, 200, { ok: true, storeId, deleted: adId });
        }
        if (url.pathname === "/office/orders") {
          const r = await officeOrders(ctx, input);
          return json(env, request, 200, { ok: true, storeId, ...r });
        }
        if (url.pathname === "/office/customers") {
          const r = await officeCustomers(ctx);
          return json(env, request, 200, { ok: true, storeId, ...r });
        }
        if (url.pathname === "/office/store-state") {
          const r = await officeStoreState(ctx, input);
          await logOffice(ctx, { employee: input.employee || "youssef",
            kind: input.open ? "open_store" : "close_store", ok: r.open === input.open,
            command: input.open ? "افتح المتجر" : "اقفل المتجر", detail: "open=" + r.open });
          return json(env, request, 200, { ok: true, storeId, ...r });
        }
        if (url.pathname === "/office/log") {
          const limit = Math.min(50, Math.max(1, Number(input.limit) || 20));
          const docs = await fsQuery(ctx.base, token, ctx.prefix + "officeActions", {
            orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }], limit }).catch(() => []);
          return json(env, request, 200, { ok: true, storeId, actions: docs.map((a) => ({
            id: a.id, employee: a.employee || "", kind: a.kind || "", ok: !!a.ok,
            command: String(a.command || "").slice(0, 200), detail: String(a.detail || "").slice(0, 200),
            createdAt: typeof a.createdAt === "number" ? new Date(a.createdAt).toISOString() : null })) });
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
  async scheduled(event, env, ctx) {
    if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) return;
    ctx.waitUntil(Promise.all([officeRunDueSchedules(env, "https://alnoor-push.ahmedmohmedaboelezz6.workers.dev"), officeDailyTeamLearn(env).catch(() => 0), officeFiveMinuteTeamLearn(env).catch(() => 0), officeSocialPublishSweep(env).catch(() => 0)]));
  },
};

/* للاختبار المحلي فقط */
export { encryptWebPushPayload, vapidAuthorization, officeDetectKind, officeComposeAd, OFFICE_EMPLOYEES, officeCommand, monaCompose, officeIsKnowledgeQuestion, officeKnowledgeQuery, officeLocalKnowledge, officeParseSchedule, officeKnowledgeAnswer, cairoClockToMs, officeValidateAttachment, officeStoreAttachment, officeDownloadAttachment, officeDistributeKnowledge, officeTeamTopic, officeTeamKnowledgeAnswer, officeSaveKnowledge, officeParseTeamTrain, officeTrainEmployee, officeFiveMinuteTeamLearn, officeParseSponsored, officeComposeSocialPost, officeSocialQueue, officeSocialApprove, officeSocialPublished, officeSocialReject, metaFacebookConfig, metaPublishToPage, officeSocialPublishApproved, officeSocialPublishSweep };
