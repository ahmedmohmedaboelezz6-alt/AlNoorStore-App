/* الرد الآلي على محادثة المتجر — سكربت مستقل (بدون متصفح).
   يشتغل من GitHub Actions كل 10 دقايق. يقرأ ويكتب في Firestore بمفتاح حساب خدمة.
   نفس قواعد النسخة اللي في اللوحة: آخر رسالة غير مجابة بس، والأسعار والمخزون من مستند المنتج. */
import admin from "firebase-admin";

const projectId = process.env.FIREBASE_PROJECT_ID || "al-amair";
admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId });
const db = admin.firestore();

const AUTO = " (رد آلي)";
const HOLD_LINE = "استلمت رسالتك، وهرد عليك في أقرب وقت.";
const PAY_LINE = "تقدر تدفع كاش عند الاستلام، أو تحوّل على فودافون كاش، والتحويل بيتأكد من الإدارة قبل الشحن.";
const STOP = new Set(["ال","في","من","على","عن","بكام","كام","هو","هي","عايز","عاوز","لو","سمحت","ممكن","عندكم","عندك","بس","و","يا","استاذ"]);
const norm = s => String(s || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "")
  .replace(/[أإآا]/g, "ا").replace(/[ىي]/g, "ي").replace(/ة/g, "ه")
  .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
const toks = s => new Set(norm(s).split(" ").filter(t => t.length > 2 && !STOP.has(t)));

const storeSnap = await db.doc("settings/store").get();
const store = storeSnap.exists ? storeSnap.data() : {};
if (store.autoReplyEnabled !== true) { console.log(JSON.stringify({ skipped: "autoReplyEnabled off" })); process.exit(0); }

const prodsSnap = await db.collection("products").get();
const prods = prodsSnap.docs.map(d => { const x = d.data() || {};
  return { id: d.id, name: x.name || "", price: Number(x.price || 0), stock: Number(x.stock || 0),
    active: x.active !== false && x.hidden !== true }; }).filter(p => p.active && p.name);
const zonesSnap = await db.collection("shippingZones").get();
const zones = zonesSnap.docs.map(d => d.data()).filter(z => z && z.name);
const freeTh = Number(store.freeShippingThreshold || 0);
const freeLine = freeTh > 0 ? `ولو طلبك زاد عن ${freeTh} ج.م الشحن علينا.` : "";
const shippingText = String(store.shippingPolicy || "").trim();
const returnsText = String(store.returnPolicy || "").trim();

function bestProduct(q) {
  const qt = toks(q); let best = null, score = 0;
  for (const p of prods) { const pt = toks(p.name); if (!pt.size) continue;
    let shared = 0; for (const t of pt) if (qt.has(t)) shared++;
    if (shared > score && shared >= Math.max(2, pt.size - 1)) { best = p; score = shared; } }
  return best;
}
function decide(raw) {
  const q = norm(raw);
  if (!q) return { hold: true, note: "رسالة فاضية", reply: HOLD_LINE + AUTO };
  const p = bestProduct(raw);
  if (p) {
    if (/متوفر|موجود|فيه|عندكم|مخزون|لسه/.test(q)) {
      return { reply: (p.stock > 0 ? `أيوه ${p.name} متوفر عندنا دلوقتي.` : `للأسف ${p.name} خلص من المخزن مؤقتًا. تحب أبلّغك أول ما يرجع؟`) + AUTO, source: "products.stock" };
    }
    return { reply: `سعر ${p.name} ${p.price} ج.م.${p.stock > 0 ? "" : " (خلص من المخزن مؤقتًا)"}${AUTO}`, source: "products.price" };
  }
  for (const z of zones) { const zn = norm(z.name);
    if (zn && q.includes(zn)) { const fee = Number(z.fee || 0);
      return { reply: (fee > 0 ? `الشحن لـ${z.name} ${fee} ج.م. ${freeLine}` : `الشحن لـ${z.name} مجاني.`) + AUTO, source: "shippingZones" }; } }
  if (/الشحن|التوصيل|بيوصل|يوصل|ياخد|كام يوم|امتي|امتى/.test(q)) {
    if (shippingText) return { reply: shippingText + AUTO, source: "settings.shippingPolicy" };
    return { hold: true, note: "سؤال عن مدة الشحن", reply: HOLD_LINE + AUTO };
  }
  if (/استرجاع|ارجاع|ارجع|ترجيع|استبدال|مرتجع/.test(q)) {
    if (returnsText) return { reply: returnsText + AUTO, source: "settings.returnPolicy" };
    return { hold: true, note: "سؤال عن الاسترجاع", reply: HOLD_LINE + AUTO };
  }
  if (/دفع|فودافون|كاش|تحويل|انستاباي|فيزا|كارت/.test(q)) return { reply: PAY_LINE + AUTO, source: "payment" };
  if (store.open === false) return { reply: String(store.closedMessage || "المتجر مغلق مؤقتًا.") + AUTO, source: "settings.closedMessage" };
  return { hold: true, note: "سؤال خارج بيانات المتجر", reply: HOLD_LINE + AUTO };
}

/* آخر رسالة في كل محادثة: بنقرأ أحدث الرسائل في كل المحادثات مرة واحدة،
   وأول رسالة نشوفها في محادثة معيّنة هي آخر رسالة فيها — من غير ما نعتمد على حقل على مستند العميل. */
const recent = await db.collectionGroup("messages").orderBy("createdAt", "desc").limit(15).get();
const seen = new Set();
const candidates = [];
for (const doc of recent.docs) {
  const cid = doc.ref.parent.parent.id;
  if (seen.has(cid)) continue;
  seen.add(cid);
  const m = doc.data() || {};
  if (m.sender === "admin" || m.auto === true) continue;
  candidates.push({ cid, text: String(m.text || ""), customerName: String(m.customerName || "") });
}
const out = { checked: candidates.length, replies: [], holds: [] };
for (const cand of candidates.slice(0, 5)) {
  const cid = cand.cid;
  const text = cand.text;
  const dec = decide(text);
  await db.collection("customers").doc(cid).collection("messages").add({
    sender: "admin", adminVerified: true, auto: true, text: dec.reply, type: "text",
    createdAt: admin.firestore.FieldValue.serverTimestamp(), readByCustomer: false });
  await db.collection("customers").doc(cid).set({
    lastMessage: dec.reply, lastMessageAt: admin.firestore.FieldValue.serverTimestamp(),
    lastAdminReplyAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  if (dec.hold) {
    await db.collection("chatHolds").add({
      customerId: cid, customerName: cand.customerName, question: text,
      note: dec.note || "", status: "open", channel: "private",
      createdAt: admin.firestore.FieldValue.serverTimestamp() });
    out.holds.push(text);
  }
  out.replies.push({ q: text, reply: dec.reply, hold: !!dec.hold, source: dec.source || "" });
}
console.log(JSON.stringify(out));
