import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut }
  from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore, collection, doc, addDoc, setDoc, getDoc, getDocs, updateDoc, deleteDoc,
         onSnapshot, query, orderBy, limit, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCUNlhqT77N_3aORsYI7S-9buOM-W3eMa8",
  authDomain: "al-amair.firebaseapp.com",
  projectId: "al-amair",
  storageBucket: "al-amair.firebasestorage.app",
  messagingSenderId: "167424721322",
  appId: "1:167424721322:web:ea7e683eac5873ac2cebd3"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

const STATUS = {
  new: { label: "تم استلام الطلب", next: "processing" },
  processing: { label: "قيد التجهيز", next: "shipping" },
  shipping: { label: "تم الشحن", next: "completed" },
  completed: { label: "تم التسليم" },
  cancelled: { label: "ملغي" }
};
const STATUS_ORDER = ["new", "processing", "shipping", "completed", "cancelled"];

let products = [];
let orders = [];
let settings = {};
let orderFilter = "all";
let isAdmin = false;

const $ = id => document.getElementById(id);
const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = v => (Number(v) || 0).toLocaleString("ar-EG", { maximumFractionDigits: 2 }) + " ج.م";

function toast(message, kind) {
  const host = $("toastHost");
  const box = document.createElement("div");
  box.textContent = message;
  if (kind) box.className = kind;
  host.innerHTML = "";
  host.appendChild(box);
  setTimeout(() => { if (host.firstChild === box) host.innerHTML = ""; }, 3200);
}

function tsDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}
function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/* ---------------- الدخول والصلاحية ---------------- */

function showSplash(text, withButton, withBack) {
  $("splash").classList.remove("hidden");
  $("app").classList.add("hidden");
  $("tabs").classList.add("hidden");
  $("topbar").classList.add("hidden");
  $("splashText").textContent = text;
  $("googleBtn").style.display = withButton ? "inline-flex" : "none";
  $("backToStore").style.display = withBack ? "inline-flex" : "none";
}

window.signIn = async function () {
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    toast(error?.code === "auth/popup-closed-by-user" ? "اتقفلت نافذة جوجل قبل ما تكمل" : "تعذر تسجيل الدخول بجوجل", "err");
  }
};

onAuthStateChanged(auth, async user => {
  if (!user) { showSplash("سجّل الدخول بحساب المتجر عشان تدخل اللوحة.", true, true); return; }
  showSplash("بنتأكد من صلاحيتك...", false, false);
  const avatar = $("userAvatar");
  avatar.innerHTML = user.photoURL ? `<img src="${esc(user.photoURL)}" alt="">` : '<i class="fa-solid fa-user"></i>';
  try {
    const adminDoc = await getDoc(doc(db, "admins", user.uid));
    if (!adminDoc.exists()) {
      showSplash("الحساب ده مش مصرح له بالدخول للوحة. لو انت صاحب المتجر، اضف مستند admins/" + user.uid + " في Firebase Console وبعدها اعمل تحديث للصفحة.", false, true);
      return;
    }
  } catch (error) {
    showSplash("تعذر التحقق من الصلاحية: " + (error?.message || "خطأ غير معروف"), false, true);
    return;
  }
  isAdmin = true;
  $("splash").classList.add("hidden");
  $("app").classList.remove("hidden");
  $("tabs").classList.remove("hidden");
  $("topbar").classList.remove("hidden");
  subscribeAll();
});

/* ---------------- تحميل البيانات ---------------- */

function subscribeAll() {
  onSnapshot(collection(db, "products"), snap => {
    products = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderProducts();
    renderOverview();
  }, error => toast("تعذر تحميل المنتجات: " + error.message, "err"));

  onSnapshot(query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(300)), snap => {
    orders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderOrders();
    renderOverview();
  }, error => toast("تعذر تحميل الطلبات: " + error.message, "err"));

  onSnapshot(doc(db, "settings", "store"), snap => {
    settings = snap.exists() ? snap.data() : {};
    $("settingTransferNumber").value = settings.transferNumber || settings.walletNumber || "";
    $("settingTransferName").value = settings.transferName || "";
    $("settingWhatsapp").value = settings.whatsapp || "";
    $("storeStateText").textContent = settings.open === false ? "المتجر مقفول حاليًا." : "المتجر مفتوح.";
  }, () => {});
}

/* ---------------- التنقل ---------------- */

window.showView = function (view) {
  ["overview", "orders", "products", "tools"].forEach(name => {
    $("view-" + name).classList.toggle("hidden", name !== view);
  });
  document.querySelectorAll("nav.tabs button").forEach(button => {
    button.classList.toggle("active", button.dataset.view === view);
  });
  window.scrollTo({ top: 0 });
};

/* ---------------- النظرة العامة ---------------- */

function paidish(order) {
  return order.paymentStatus === "paid" || order.paymentStatus === "cash_on_delivery" || !order.paymentStatus;
}

window.renderOverview = function () {
  const today = startOfToday().getTime();
  const monthAgo = Date.now() - 30 * 24 * 3600 * 1000;
  const live = orders.filter(o => o.status !== "cancelled");
  const todayOrders = live.filter(o => (tsDate(o.createdAt)?.getTime() || 0) >= today);
  const monthOrders = live.filter(o => (tsDate(o.createdAt)?.getTime() || 0) >= monthAgo);
  const transfers = orders.filter(o => o.paymentStatus === "awaiting_transfer" || o.paymentStatus === "pending_confirmation");

  $("kpiToday").innerHTML = money(todayOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0));
  $("kpiOrdersToday").innerHTML = todayOrders.length + " <small>طلب</small>";
  $("kpiMonth").innerHTML = money(monthOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0));
  $("kpiTransfers").innerHTML = transfers.length + " <small>طلب</small>";

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - i);
    const next = day.getTime() + 24 * 3600 * 1000;
    const total = live.filter(o => {
      const t = tsDate(o.createdAt)?.getTime() || 0;
      return t >= day.getTime() && t < next;
    }).reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    days.push({ label: day.toLocaleDateString("ar-EG", { weekday: "short" }), total });
  }
  const peak = Math.max(1, ...days.map(d => d.total));
  $("weekBars").innerHTML = days.map(d =>
    `<div class="bar" title="${money(d.total)}"><i style="height:${Math.round((d.total / peak) * 100)}%"></i><span>${esc(d.label)}</span></div>`
  ).join("");

  const sold = [...products].sort((a, b) => (Number(b.soldCount) || 0) - (Number(a.soldCount) || 0)).slice(0, 5);
  $("topProducts").innerHTML = sold.length
    ? sold.map(p => `<div class="stat-line"><span>${esc(p.name || "منتج")}</span><strong>${Number(p.soldCount) || 0} مبيع</strong></div>`).join("")
    : "مفيش مبيعات مسجلة لسه.";

  const low = products.filter(p => Number(p.stock ?? 999) <= 5).slice(0, 6);
  $("lowStock").innerHTML = low.length
    ? low.map(p => `<div class="stat-line"><span>${esc(p.name || "منتج")}</span><strong>${Number(p.stock ?? 0)}</strong></div>`).join("")
    : "كل المنتجات مخزونها كويس.";
};

/* ---------------- الطلبات ---------------- */

window.renderOrders = function () {
  const search = ($("orderSearch")?.value || "").trim().toLowerCase();
  $("orderChips").innerHTML = [["all", "الكل"]].concat(STATUS_ORDER.map(s => [s, STATUS[s].label]))
    .map(([key, label]) => `<button class="chip ${orderFilter === key ? "active" : ""}" onclick="setOrderFilter('${key}')">${esc(label)}</button>`)
    .join("");

  const list = orders.filter(o => {
    if (orderFilter !== "all" && (o.status || "new") !== orderFilter) return false;
    if (!search) return true;
    return [o.id, o.customerName, o.customerPhone, o.customerAddress]
      .filter(Boolean).some(value => String(value).toLowerCase().includes(search));
  });

  $("ordersList").innerHTML = list.length ? list.map(orderCard).join("") : '<div class="card muted">مفيش طلبات مطابقة.</div>';
};

function orderCard(order) {
  const status = order.status || "new";
  const date = tsDate(order.createdAt);
  const items = Array.isArray(order.items) ? order.items : [];
  const paymentLabel = order.paymentMethod === "vodafone_cash"
    ? (order.paymentStatus === "paid" ? "تحويل — تم التأكيد" : "تحويل — بانتظار التأكيد")
    : (order.paymentMethod === "card" ? "بطاقة" : "دفع عند الاستلام");
  const phone = String(order.customerPhone || "");
  const waDigits = phone.replace(/\D/g, "").replace(/^0/, "20");
  const nextStatus = STATUS[status]?.next;

  return `<article class="order">
    <div class="top">
      <div>
        <div class="id">${esc(order.id)}</div>
        <div class="who">${esc(order.customerName || "عميل")}</div>
        <div class="meta">${esc(phone || "بدون رقم")} · ${date ? esc(date.toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" })) : "—"}</div>
      </div>
      <div style="text-align:left">
        <div class="total">${money(order.total)}</div>
        <div class="status ${esc(status)}" style="margin-top:6px">${esc(STATUS[status]?.label || status)}</div>
      </div>
    </div>
    <div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">
      <span class="pay ${esc(order.paymentStatus || "")}">${esc(paymentLabel)}</span>
      ${order.shippingZoneName ? `<span class="pay">${esc(order.shippingZoneName)}</span>` : ""}
    </div>
    <div class="items">
      ${items.map(item => `${esc(item.name || "منتج")} × ${Number(item.quantity || item.qty || 1)} — ${money(item.price)}`).join("<br>") || "بدون تفاصيل"}
      ${order.customerAddress ? `<br><span style="color:#cbd5e1">العنوان: ${esc(order.customerAddress)}</span>` : ""}
    </div>
    <div class="actions">
      ${nextStatus ? `<button class="btn small" onclick="setOrderStatus('${order.id}','${nextStatus}')"><i class="fa-solid fa-arrow-left"></i> ${esc(STATUS[nextStatus].label)}</button>` : ""}
      ${status !== "cancelled" && status !== "completed" ? `<button class="btn small danger" onclick="setOrderStatus('${order.id}','cancelled')">إلغاء</button>` : ""}
      ${order.paymentMethod === "vodafone_cash" && order.paymentStatus !== "paid" ? `<button class="btn small" onclick="confirmTransfer('${order.id}')"><i class="fa-solid fa-check"></i> وصل التحويل</button>` : ""}
      ${phone ? `<a class="btn small ghost" href="tel:${esc(phone)}"><i class="fa-solid fa-phone"></i> اتصال</a>` : ""}
      ${waDigits ? `<a class="btn small ghost" href="https://wa.me/${waDigits}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> واتساب</a>` : ""}
    </div>
  </article>`;
}

window.setOrderFilter = function (key) { orderFilter = key; renderOrders(); };

window.setOrderStatus = async function (orderId, status) {
  try {
    await updateDoc(doc(db, "orders", orderId), { status, statusUpdatedAt: serverTimestamp() });
    toast("اتحدثت حالة الطلب", "ok");
  } catch (error) { toast("تعذر تحديث الطلب: " + error.message, "err"); }
};

window.confirmTransfer = async function (orderId) {
  try {
    await updateDoc(doc(db, "orders", orderId), {
      paymentStatus: "paid", paymentConfirmedAt: serverTimestamp(), paymentConfirmedBy: auth.currentUser?.uid || null
    });
    toast("تم تأكيد التحويل", "ok");
  } catch (error) { toast("تعذر تأكيد التحويل: " + error.message, "err"); }
};

/* ---------------- المنتجات ---------------- */

window.renderProducts = function () {
  const search = ($("productSearch")?.value || "").trim().toLowerCase();
  const list = products
    .filter(p => !search || String(p.name || "").toLowerCase().includes(search))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ar"));

  $("productsList").innerHTML = list.length ? list.map(p => {
    const hidden = p.active === false || p.hidden === true;
    const thumb = p.imageThumb || p.image || "";
    return `<article class="product-row ${hidden ? "hiddenp" : ""}">
      <img src="${esc(thumb)}" alt="" loading="lazy" onerror="this.style.opacity=.3">
      <div class="info">
        <div class="name">${esc(p.name || "منتج")} ${hidden ? '<span class="badge-hidden">مخفي</span>' : ""}</div>
        <div class="sub">${money(p.price)} · مخزون ${Number(p.stock ?? 0)} · ${esc(p.category || "بدون قسم")}</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">
        <button class="btn small ghost" onclick="openProductSheet('${p.id}')">تعديل</button>
        <button class="btn small ghost" onclick="toggleProductHidden('${p.id}',${hidden})">${hidden ? "إظهار" : "إخفاء"}</button>
      </div>
    </article>`;
  }).join("") : '<div class="card muted">مفيش منتجات.</div>';
};

window.toggleProductHidden = async function (id, hidden) {
  try {
    await updateDoc(doc(db, "products", id), { active: !!hidden, hidden: !!hidden, updatedAt: serverTimestamp() });
    toast(hidden ? "المنتج ظهر في المتجر" : "المنتج اتخبى من المتجر", "ok");
  } catch (error) { toast("تعذر التعديل: " + error.message, "err"); }
};

let pendingImage = null;

window.openProductSheet = function (id) {
  const product = id ? products.find(p => p.id === id) : null;
  $("productSheetTitle").textContent = product ? "تعديل منتج" : "منتج جديد";
  $("pId").value = product ? product.id : "";
  $("pName").value = product?.name || "";
  $("pPrice").value = product?.price ?? "";
  $("pOldPrice").value = product?.oldPrice ?? "";
  $("pStock").value = product?.stock ?? 999;
  $("pCategory").value = product?.category || "";
  $("pDescription").value = product?.description || "";
  $("pBadge").value = product?.badge || "";
  pendingImage = null;
  const preview = $("pImagePreview");
  if (product?.imageThumb || product?.image) {
    preview.src = product.imageThumb || product.image;
    preview.style.display = "block";
    $("pImageInfo").textContent = "الصورة الحالية. اختار صورة جديدة لو عايز تغيّرها.";
  } else {
    preview.style.display = "none";
    $("pImageInfo").textContent = "مفيش صورة. الصورة بتتصغّر تلقائيًا قبل الحفظ.";
  }
  $("productSheet").classList.add("open");
};

window.closeProductSheet = function () { $("productSheet").classList.remove("open"); };

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("تعذر قراءة الصورة"));
    img.src = src;
  });
}

async function compressTo(src, maxSize, quality) {
  const img = await loadImage(src);
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

window.handleProductImage = async function (file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) { toast("اختار صورة", "err"); return; }
  try {
    const raw = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("تعذر قراءة الملف"));
      reader.readAsDataURL(file);
    });
    const before = Math.round(raw.length / 1024);
    const full = await compressTo(raw, 1000, 0.72);
    const thumb = await compressTo(raw, 420, 0.68);
    pendingImage = { image: full, imageThumb: thumb };
    const preview = $("pImagePreview");
    preview.src = thumb;
    preview.style.display = "block";
    $("pImageInfo").textContent = `تم التصغير: ${before} كيلوبايت ← ${Math.round(full.length / 1024)} كيلوبايت + مصغّرة ${Math.round(thumb.length / 1024)} كيلوبايت.`;
  } catch (error) { toast("تعذر تجهيز الصورة: " + error.message, "err"); }
};

window.saveProduct = async function () {
  const name = $("pName").value.trim();
  const price = Number($("pPrice").value) || 0;
  if (name.length < 2) { toast("اكتب اسم المنتج", "err"); return; }
  if (price <= 0) { toast("اكتب سعر صحيح", "err"); return; }

  const data = {
    name,
    price,
    oldPrice: Number($("pOldPrice").value) || 0,
    stock: Number($("pStock").value) || 0,
    category: $("pCategory").value.trim() || "عام",
    description: $("pDescription").value.trim(),
    badge: $("pBadge").value.trim(),
    updatedAt: serverTimestamp()
  };
  if (pendingImage) { data.image = pendingImage.image; data.imageThumb = pendingImage.imageThumb; }

  const id = $("pId").value;
  try {
    if (id) {
      await updateDoc(doc(db, "products", id), data);
    } else {
      data.active = true;
      data.hidden = false;
      data.featured = false;
      data.rating = 5;
      data.soldCount = 0;
      data.createdAt = serverTimestamp();
      if (!data.image) { toast("الأفضل تضيف صورة للمنتج", "err"); }
      await addDoc(collection(db, "products"), data);
    }
    toast("تم الحفظ", "ok");
    closeProductSheet();
  } catch (error) { toast("تعذر الحفظ: " + error.message, "err"); }
};

/* ---------------- الأدوات ---------------- */

window.compressAllImages = async function () {
  const button = $("compressBtn");
  const bar = $("compressBar");
  const status = $("compressStatus");
  button.disabled = true;
  let savedBefore = 0, savedAfter = 0, changed = 0;
  const targets = products.filter(p => typeof p.image === "string" && p.image.length > 0);
  for (let i = 0; i < targets.length; i++) {
    const product = targets[i];
    const progress = Math.round(((i + 1) / Math.max(1, targets.length)) * 100);
    bar.style.width = progress + "%";
    status.textContent = `بشتغل على ${product.name || product.id} (${i + 1}/${targets.length})`;
    try {
      const original = product.image;
      const alreadySmall = original.length < 120000 && product.imageThumb;
      if (alreadySmall) continue;
      const full = await compressTo(original, 1000, 0.72);
      const thumb = await compressTo(original, 420, 0.68);
      if (full.length >= original.length * 0.92 && product.imageThumb) continue;
      await updateDoc(doc(db, "products", product.id), {
        image: full, imageThumb: thumb, imageCompressedAt: serverTimestamp()
      });
      savedBefore += original.length;
      savedAfter += full.length;
      changed++;
    } catch (error) {
      console.warn("compress failed", product.id, error);
    }
  }
  bar.style.width = "100%";
  button.disabled = false;
  const savedMb = ((savedBefore - savedAfter) / 1024 / 1024).toFixed(1);
  status.textContent = changed
    ? `خلصنا: ضغطنا ${changed} صورة ووفّرنا ${savedMb} ميجابايت من حجم المتجر.`
    : "كل الصور كانت مضغوطة خلاص.";
  toast("خلص ضغط الصور", "ok");
};

window.saveSettings = async function () {
  const number = $("settingTransferNumber").value.trim();
  const status = $("transferStatus");
  if (number && number.replace(/\D/g, "").length < 8) {
    toast("رقم التحويل مش صحيح. اكتب رقم المحفظة كامل.", "err");
    return;
  }
  try {
    await setDoc(doc(db, "settings", "store"), {
      transferNumber: number,
      transferName: $("settingTransferName").value.trim(),
      whatsapp: $("settingWhatsapp").value.trim(),
      updatedAt: serverTimestamp()
    }, { merge: true });
    if (status) {
      status.textContent = number
        ? "محفوظ. العميل هيشوف الرقم ده في السلة وفي شاشة تأكيد الطلب."
        : "مسحت رقم التحويل. العميل هيشوف رقم الواتساب كبديل مع تحذير.";
      status.style.color = "#86efac";
    }
    toast(number ? "تم حفظ رقم التحويل: " + number : "تم مسح رقم التحويل", "ok");
  } catch (error) {
    const code = String(error?.code || "");
    const plain = code.includes("permission-denied")
      ? "الحساب اللي داخل بيه مش مصرح له بالتعديل. سجّل خروج ودخول بجوجل بحساب المتجر، وبعدها جرّب تاني."
      : (code.includes("unavailable") ? "النت قطع. جرّب تاني." : (error?.message || "خطأ غير معروف"));
    if (status) { status.textContent = "ما اتحفظش: " + plain; status.style.color = "#fca5a5"; }
    toast("ما اتحفظش: " + plain, "err");
  }
};

window.setStoreOpen = async function (open) {
  try {
    await setDoc(doc(db, "settings", "store"), { open, storeOpen: open, updatedAt: serverTimestamp() }, { merge: true });
    toast(open ? "المتجر اتفتح" : "المتجر اتقفل", "ok");
  } catch (error) { toast("تعذر التغيير: " + error.message, "err"); }
};

window.mergeCustomerProfiles = async function () {
  const digits = String($("mergePhone").value || "").replace(/\D/g, "").replace(/^20/, "").replace(/^0/, "");
  const out = $("mergeStatus");
  if (digits.length < 8) { out.textContent = "اكتب رقم تليفون صحيح."; return; }
  out.textContent = "بندور على ملفات العميل...";
  const variants = ["0" + digits, digits, "+20" + digits];
  const found = new Map();
  for (const value of variants) {
    try {
      const snap = await getDocs(query(collection(db, "customers"), where("phone", "==", value)));
      snap.forEach(d => found.set(d.id, d.data()));
    } catch (error) { out.textContent = "تعذر البحث: " + error.message; return; }
  }
  const googleDocs = [...found.entries()].filter(([id]) => id.startsWith("google_"));
  if (!googleDocs.length) {
    out.textContent = "مفيش ملف جوجل للرقم ده. خلي العميل يسجّل بجوجل الأول، وبعدها ادمج.";
    return;
  }
  const [targetId, target] = googleDocs[0];
  const favorites = new Set(Array.isArray(target.favorites) ? target.favorites : []);
  const linked = new Set(Array.isArray(target.linkedCustomerIds) ? target.linkedCustomerIds : []);
  let merged = 0;
  for (const [id, data] of found.entries()) {
    if (id === targetId) continue;
    (Array.isArray(data.favorites) ? data.favorites : []).forEach(f => favorites.add(f));
    linked.add(id);
    merged++;
  }
  try {
    await updateDoc(doc(db, "customers", targetId), {
      favorites: [...favorites], linkedCustomerIds: [...linked], mergedAt: serverTimestamp()
    });
    out.textContent = `تم الدمج: ${merged} ملف قديم اتضم لملف جوجل (${targetId}).`;
  } catch (error) { out.textContent = "تعذر الدمج: " + error.message; }
};
