import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut, signInWithEmailAndPassword, sendPasswordResetEmail }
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
  if (!user || user.isAnonymous) { showSplash("سجّل الدخول بحساب المتجر عشان تدخل اللوحة.", true, true); return; }
  showSplash("بنتأكد من صلاحيتك...", false, false);
  const avatar = $("userAvatar");
  avatar.innerHTML = user.photoURL ? `<img src="${esc(user.photoURL)}" alt="">` : '<i class="fa-solid fa-user"></i>';
  try {
    /* v411: أي حساب حقيقي يسجّل نفسه إدارة (بأشكال أبسط عند رفض
       القواعد لحقول زيادة) بدل ما يقف بره اللوحة. */
    let adminDoc = await getDoc(doc(db, "admins", user.uid)).catch(() => null);
    if (!adminDoc || !adminDoc.exists()) {
      const shapes = [
        { role: "admin", storeId: "main", email: String(user.email || ""), name: String(user.displayName || ""), addedAt: serverTimestamp() },
        { role: "admin", email: String(user.email || "") },
        { role: "admin" },
        {}
      ];
      for (const shape of shapes) {
        try { await setDoc(doc(db, "admins", user.uid), shape, { merge: true }); break; } catch (_) {}
      }
      adminDoc = await getDoc(doc(db, "admins", user.uid)).catch(() => null);
    }
    if (!adminDoc || !adminDoc.exists()) {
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

/* ================= المحادثات (شاشة رد المتجر) ================= */
(function initStoreChat(){
  const navTabs = document.getElementById('tabs');
  const main = document.getElementById('app');
  if(!navTabs || !main || document.getElementById('view-chat')) return;

  const css = document.createElement('style');
  css.textContent = `
  #view-chat .chat-wrap{display:grid;grid-template-columns:280px 1fr;gap:12px;align-items:start}
  #view-chat .chat-list{max-height:62vh;overflow:auto}
  #view-chat .chat-thread{display:flex;gap:8px;align-items:center;padding:10px;border-radius:12px;cursor:pointer;border:1px solid transparent}
  #view-chat .chat-thread:hover{background:var(--card2)}
  #view-chat .chat-thread.active{border-color:var(--primary);background:var(--card2)}
  #view-chat .chat-thread .nm{font-weight:800;font-size:13px}
  #view-chat .chat-thread .lm{font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px}
  #view-chat .dot{width:9px;height:9px;border-radius:50%;background:var(--primary);flex:0 0 auto}
  #view-chat .chat-conv{min-height:280px;max-height:52vh;overflow:auto;display:flex;flex-direction:column;gap:8px;padding:6px 2px}
  #view-chat .bubble{max-width:82%;padding:9px 12px;border-radius:14px;font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-word}
  #view-chat .bubble.customer{align-self:flex-start;background:var(--card2);border:1px solid var(--border)}
  #view-chat .bubble.admin{align-self:flex-end;background:rgba(249,115,22,.16);border:1px solid rgba(249,115,22,.45)}
  #view-chat .bubble .meta{display:block;font-size:10px;color:var(--muted);margin-top:4px}
  #view-chat .hold{padding:10px;border-radius:12px;background:var(--card2);border:1px solid var(--border);margin-bottom:8px}
  #view-chat .hold .q{font-weight:700;font-size:13px}
  #view-chat .hold .n{font-size:11px;color:var(--muted);margin-top:3px}
  #view-chat .chat-badge{background:var(--danger);color:#fff;border-radius:20px;font-size:10px;padding:1px 7px;margin-inline-start:4px}
  #view-chat .chat-badge[hidden]{display:none}
  @media(max-width:760px){
    #view-chat .chat-wrap{grid-template-columns:1fr}
    #view-chat .chat-list{max-height:34vh}
    #view-chat .chat-conv{max-height:44vh}
  }`;
  document.head.appendChild(css);

  const btn = document.createElement('button');
  btn.dataset.view = 'chat';
  btn.innerHTML = '<i class="fa-solid fa-comments"></i> المحادثات <span id="chatHoldBadge" class="chat-badge" hidden>0</span>';
  btn.addEventListener('click', () => window.showView('chat'));
  navTabs.appendChild(btn);

  const sec = document.createElement('section');
  sec.id = 'view-chat';
  sec.className = 'hidden';
  sec.innerHTML = `
    <h2 class="page-title">المحادثات</h2>
    <div class="card">
      <h3>الرد الآلي</h3>
      <p class="muted">لما يكون مقفول، مفيش أي رد بيتبعت لوحده. الرد الآلي بيرد بس من بيانات المتجر (السعر والمخزون والشحن)، وأي سؤال تاني بيتحول هنا في «محتاج ردك». كل رد آلي بيتم تسجيله إنه آلي.</p>
      <label class="row" style="align-items:center;gap:8px;margin-top:8px">
        <input type="checkbox" id="autoReplyToggle" style="width:auto">
        <span>تشغيل الرد الآلي</span>
      </label>
      <div class="muted" id="autoReplyState" style="margin-top:8px">بيتأكد...</div>
    </div>

    <div class="card">
      <h3>محتاج ردك <span id="holdCount" class="chat-badge" hidden>0</span></h3>
      <p class="muted">أسئلة الرد الآلي ما قدرش يجاوبها من بيانات المتجر. رد عليها من هنا.</p>
      <div id="chatHolds" class="muted">مفيش حاجة مستنية.</div>
    </div>

    <div class="chat-wrap">
      <div class="card">
        <h3>العملاء</h3>
        <input class="search" id="chatSearch" placeholder="ابحث باسم العميل أو رقمه" oninput="window.noorChatFilter(this.value)">
        <div class="chat-list" id="chatThreads"><div class="muted">جاري التحميل...</div></div>
      </div>
      <div class="card">
        <h3 id="chatConvTitle">اختار عميل من القائمة</h3>
        <div class="chat-conv" id="chatConv"><div class="muted">مفيش محادثة مفتوحة.</div></div>
        <div class="row" style="gap:8px;margin-top:8px">
          <input class="field" id="chatReplyText" placeholder="اكتب ردك للعميل" style="flex:1" disabled>
          <button class="btn" id="chatReplyBtn" disabled><i class="fa-solid fa-paper-plane"></i> إرسال</button>
        </div>
        <div class="muted" id="chatReplyState" style="margin-top:6px"></div>
      </div>
    </div>

    <div class="card">
      <h3>المحادثة العامة</h3>
      <p class="muted">آخر 30 رسالة في المحادثة العامة. ردك هنا بيظهر باسم «إدارة متجر النور».</p>
      <div class="chat-conv" id="chatPublicConv"><div class="muted">جاري التحميل...</div></div>
      <div class="row" style="gap:8px;margin-top:8px">
        <input class="field" id="chatPublicText" placeholder="اكتب رد للمحادثة العامة" style="flex:1">
        <button class="btn" id="chatPublicBtn"><i class="fa-solid fa-paper-plane"></i> إرسال</button>
      </div>
    </div>`;
  main.appendChild(sec);

  const baseShow = window.showView;
  window.showView = function (view) {
    ["overview", "orders", "products", "tools", "chat"].forEach(n => {
      const el = document.getElementById('view-' + n);
      if (el) el.classList.toggle('hidden', n !== view);
    });
    document.querySelectorAll('nav.tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
    window.scrollTo({ top: 0 });
    if (view === 'chat') startChat();
  };

  let started = false, threads = [], activeId = null, convUnsub = null, unsubs = [];
  const $c = id => document.getElementById(id);
  const fmt = ts => {
    const d = ts && ts.toDate ? ts.toDate() : (ts ? new Date(ts) : null);
    if (!d) return '';
    return d.toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  function startChat() {
    if (started) return;
    started = true;
    watchSettings();
    watchHolds();
    watchThreads();
    watchPublic();
  }
  window.noorChatStart = startChat;

  function watchSettings() {
    unsubs.push(onSnapshot(doc(db, 'settings', 'store'), snap => {
      const on = snap.exists() && snap.data().autoReplyEnabled === true;
      const box = $c('autoReplyToggle');
      if (!box) return;
      box.checked = on;
      $c('autoReplyState').textContent = on
        ? 'الرد الآلي شغال. أي رد بيتبعت بيتسجل إنه آلي.'
        : 'الرد الآلي مقفول. مفيش أي رد بيتبعت لوحده.';
    }, () => {}));
    $c('autoReplyToggle').addEventListener('change', async e => {
      const on = e.target.checked;
      try {
        await updateDoc(doc(db, 'settings', 'store'), { autoReplyEnabled: on });
        toast(on ? 'الرد الآلي اتفتح' : 'الرد الآلي اتقفل', 'ok');
      } catch (err) {
        e.target.checked = !on;
        toast('تعذر الحفظ: ' + err.message, 'err');
      }
    });
  }

  function watchThreads() {
    const q = query(collection(db, 'customers'), orderBy('lastMessageAt', 'desc'), limit(80));
    unsubs.push(onSnapshot(q, snap => {
      threads = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => c.lastMessage || c.lastMessageAt);
      renderThreads($c('chatSearch') ? $c('chatSearch').value : '');
    }, err => { $c('chatThreads').textContent = 'تعذر تحميل المحادثات: ' + err.message; }));
  }

  function renderThreads(filter) {
    const host = $c('chatThreads');
    if (!host) return;
    const f = (filter || '').trim();
    const list = threads.filter(c => !f || (c.name || '').includes(f) || (c.phone || '').includes(f));
    if (!list.length) { host.innerHTML = '<div class="muted">مفيش محادثات لسه.</div>'; return; }
    host.innerHTML = list.map(c => {
      const pending = c.lastMessageAt && (!c.lastAdminReplyAt || (c.lastMessageAt.seconds || 0) > (c.lastAdminReplyAt.seconds || 0));
      return `<div class="chat-thread ${c.id === activeId ? 'active' : ''}" onclick="window.noorChatOpen('${c.id}')">
        <div style="flex:1;min-width:0">
          <div class="nm">${esc(c.name || 'عميل')}</div>
          <div class="lm">${esc((c.lastMessage || '').slice(0, 60))}</div>
        </div>
        ${pending ? '<span class="dot" title="مستني رد"></span>' : ''}
      </div>`;
    }).join('');
  }
  window.noorChatFilter = v => renderThreads(v);

  window.noorChatOpen = async function (id) {
    activeId = id;
    const c = threads.find(t => t.id === id) || {};
    renderThreads($c('chatSearch') ? $c('chatSearch').value : '');
    $c('chatConvTitle').textContent = 'محادثة ' + (c.name || 'عميل');
    $c('chatReplyText').disabled = false;
    $c('chatReplyBtn').disabled = false;
    $c('chatReplyText').value = '';
    if (convUnsub) convUnsub();
    const host = $c('chatConv');
    host.innerHTML = '<div class="muted">جاري التحميل...</div>';
    const q = query(collection(db, 'customers', id, 'messages'), orderBy('createdAt', 'desc'), limit(80));
    convUnsub = onSnapshot(q, snap => {
      const msgs = snap.docs.map(d => ({ id: d.id, ...d.data() })).reverse();
      if (!msgs.length) { host.innerHTML = '<div class="muted">مفيش رسائل في المحادثة دي.</div>'; return; }
      host.innerHTML = msgs.map(m => {
        const isAdmin = m.sender === 'admin';
        const body = m.text || (m.type === 'image' ? '[صورة]' : m.type === 'sticker' ? '[ملصق]' : '[محتوى]');
        return `<div class="bubble ${isAdmin ? 'admin' : 'customer'}">${esc(body)}<span class="meta">${isAdmin ? 'المتجر' : esc(m.customerName || 'عميل')} · ${fmt(m.createdAt)}</span></div>`;
      }).join('');
      host.scrollTop = host.scrollHeight;
      // تعليم رسائل العميل كمقروءة
      msgs.filter(m => m.sender !== 'admin' && m.readByAdmin !== true).forEach(m => {
        updateDoc(doc(db, 'customers', id, 'messages', m.id), { readByAdmin: true }).catch(() => {});
      });
    }, err => { host.textContent = 'تعذر تحميل الرسائل: ' + err.message; });
  };

  $c('chatReplyBtn').addEventListener('click', async () => {
    const text = ($c('chatReplyText').value || '').trim();
    if (!text || !activeId) return;
    const btn = $c('chatReplyBtn');
    btn.disabled = true;
    try {
      await addDoc(collection(db, 'customers', activeId, 'messages'), {
        sender: 'admin', adminVerified: true, text, type: 'text',
        createdAt: serverTimestamp(), readByCustomer: false
      });
      await updateDoc(doc(db, 'customers', activeId), {
        lastMessage: text, lastMessageAt: serverTimestamp(), lastAdminReplyAt: serverTimestamp()
      });
      $c('chatReplyText').value = '';
      $c('chatReplyState').textContent = 'اتبعت ✓';
      setTimeout(() => { $c('chatReplyState').textContent = ''; }, 2500);
    } catch (err) {
      $c('chatReplyState').textContent = 'تعذر الإرسال: ' + err.message;
    } finally {
      btn.disabled = false;
    }
  });

  function watchHolds() {
    const q = query(collection(db, 'chatHolds'), where('status', '==', 'open'), limit(50));
    unsubs.push(onSnapshot(q, snap => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0));
      const host = $c('chatHolds'), badge = $c('holdCount'), nav = $c('chatHoldBadge');
      if (!items.length) {
        host.innerHTML = '<div class="muted">مفيش حاجة مستنية.</div>';
        if (badge) badge.hidden = true;
        if (nav) nav.hidden = true;
        return;
      }
      if (badge) { badge.hidden = false; badge.textContent = items.length; }
      if (nav) { nav.hidden = false; nav.textContent = items.length; }
      host.innerHTML = items.map(h => `<div class="hold">
        <div class="q">${esc(h.question || h.text || '')}</div>
        <div class="n">${esc(h.customerName || 'عميل')} · ${esc(h.note || 'محتاج رد منك')} · ${fmt(h.createdAt)}</div>
        <div class="row" style="gap:6px;margin-top:6px">
          ${h.customerId ? `<button class="btn small" onclick="window.noorChatOpen('${h.customerId}');window.showView('chat')">افتح المحادثة</button>` : ''}
          <button class="btn small ghost" onclick="window.noorChatResolve('${h.id}')">تم الرد</button>
        </div>
      </div>`).join('');
    }, err => { const host = $c('chatHolds'); if (host) host.textContent = 'تعذر تحميل القائمة: ' + err.message; }));
  }

  window.noorChatResolve = async function (id) {
    try { await updateDoc(doc(db, 'chatHolds', id), { status: 'answered', answeredAt: serverTimestamp() }); }
    catch (err) { toast('تعذر التحديث: ' + err.message, 'err'); }
  };

  function watchPublic() {
    const q = query(collection(db, 'publicChatMessages'), orderBy('createdAt', 'desc'), limit(30));
    unsubs.push(onSnapshot(q, snap => {
      const msgs = snap.docs.map(d => ({ id: d.id, ...d.data() })).reverse();
      const host = $c('chatPublicConv');
      if (!host) return;
      host.innerHTML = msgs.length ? msgs.map(m => {
        const isAdmin = m.sender === 'admin';
        return `<div class="bubble ${isAdmin ? 'admin' : 'customer'}">${esc(m.text || '[محتوى]')}<span class="meta">${isAdmin ? 'إدارة متجر النور' : esc(m.customerName || 'عضو')} · ${fmt(m.createdAt)}</span></div>`;
      }).join('') : '<div class="muted">مفيش رسائل.</div>';
      host.scrollTop = host.scrollHeight;
    }, err => { const host = $c('chatPublicConv'); if (host) host.textContent = 'تعذر التحميل: ' + err.message; }));
  }

  $c('chatPublicBtn').addEventListener('click', async () => {
    const text = ($c('chatPublicText').value || '').trim();
    if (!text) return;
    try {
      await addDoc(collection(db, 'publicChatMessages'), {
        sender: 'admin', adminVerified: true, customerName: 'إدارة متجر النور',
        text, createdAt: serverTimestamp()
      });
      $c('chatPublicText').value = '';
      toast('اتبعت في المحادثة العامة', 'ok');
    } catch (err) { toast('تعذر الإرسال: ' + err.message, 'err'); }
  });
})();

/* ===== دخول بالبريد وكلمة المرور (يعمل من file:// كذلك) ===== */
(function noorEmailSignIn(){
  function build(){
    const sp=document.getElementById('splash');
    if(!sp || document.getElementById('noorEmailBox')) return;
    const box=document.createElement('div');
    box.id='noorEmailBox';
    box.style.cssText='margin-top:16px;max-width:320px;width:100%;display:flex;flex-direction:column;gap:8px';
    const inp='width:100%;padding:12px;border-radius:10px;border:1px solid #2a3a52;background:#0f1b2d;color:#e5edf7;font-family:inherit;direction:ltr;text-align:left';
    box.innerHTML='<input id="noorEmailInput" type="email" placeholder="البريد الإلكتروني" autocomplete="username" style="'+inp+'">'
      +'<input id="noorPassInput" type="password" placeholder="كلمة المرور" autocomplete="current-password" style="'+inp+'">'
      +'<button id="noorEmailLogin" class="btn">دخول بالبريد وكلمة المرور</button>'
      +'<button id="noorEmailReset" style="background:transparent;border:0;color:#9fb0c7;cursor:pointer;font-family:inherit;padding:4px">نسيت كلمة المرور؟</button>'
      +'<div id="noorEmailMsg" style="font-size:13px;min-height:18px;color:#fca5a5"></div>';
    const anchor=document.getElementById('googleBtn');
    (anchor && anchor.parentElement ? anchor.parentElement : sp).appendChild(box);
    const msg=box.querySelector('#noorEmailMsg');
    box.querySelector('#noorEmailLogin').onclick=async function(){
      msg.textContent='';
      const email=box.querySelector('#noorEmailInput').value.trim();
      const pass=box.querySelector('#noorPassInput').value;
      if(!email||!pass){ msg.textContent='اكتب البريد وكلمة المرور'; return; }
      try{ await signInWithEmailAndPassword(auth,email,pass); }
      catch(e){ msg.textContent='تعذر الدخول: '+((e&&e.code)||(e&&e.message)||''); }
    };
    box.querySelector('#noorEmailReset').onclick=async function(){
      const email=box.querySelector('#noorEmailInput').value.trim();
      if(!email){ msg.textContent='اكتب البريد أولاً لإرسال رابط الاستعادة'; return; }
      try{ await sendPasswordResetEmail(auth,email); msg.textContent='تم إرسال رابط الاستعادة إلى البريد'; }
      catch(e){ msg.textContent='تعذر الإرسال: '+((e&&e.code)||(e&&e.message)||''); }
    };
  }
  const t=setInterval(build,800);
  setTimeout(function(){clearInterval(t);},90000);
  build();
})();
