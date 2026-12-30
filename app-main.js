

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, initializeAuth, indexedDBLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut, signInAnonymously, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

import {
    getFirestore,
    initializeFirestore,
    persistentLocalCache,
    persistentMultipleTabManager,
    collection as firestoreCollection,
    doc as firestoreDoc,
    addDoc,
    setDoc,
    getDoc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    query,
    orderBy,
    limit,
    startAfter,
    serverTimestamp,
    where,
    getDocs,
    runTransaction,
    increment
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";


/* =========================================================
   FIREBASE CONFIG
   ضع هنا Config مشروع Firebase الخاص بك بالكامل
========================================================= */

const firebaseConfig = {
    apiKey: "AIzaSyCUNlhqT77N_3aORsYI7S-9buOM-W3eMa8",
    authDomain: "al-amair.firebaseapp.com",
    projectId: "al-amair",
    storageBucket: "al-amair.firebasestorage.app",
    messagingSenderId: "167424721322",
    appId: "1:167424721322:web:ea7e683eac5873ac2cebd3",
    measurementId: "G-BZJYK0JVPT"
};

/* ========================================================= */

const app = initializeApp(firebaseConfig);
/* v437: تسجيل جوجل مرة واحدة بس، والزر لازم يرد دايمًا. الحفظ المحلي
   الدائم يتهيأ مع Auth من أول لحظة (IndexedDB ثم localStorage)، ولازم
   popupRedirectResolver يتبعت مع initializeAuth: من غيره signInWithPopup
   وsignInWithRedirect بيفشلوا فورًا من غير ما نافذة جوجل تفتح أصلًا
   (ده كان سبب «بدوس الدخول بجوجل ومفيش أي استجابة» في v436، لأن
   getAuth كان بيضيف الـresolver لوحده وinitializeAuth لأ). */
let auth;
try{
    auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
}catch(_){
    auth = getAuth(app);
}
try{ auth.languageCode = "ar"; }catch(_){}
const noorAuthPersistenceReady = setPersistence(auth, browserLocalPersistence).then(()=>true).catch(()=>false);
window.__noorGooglePersistenceReady = noorAuthPersistenceReady;

/* ===== أنيميشن مسح الرسالة المتطاير زي تليجرام ===== */
window.noorDeleteFly = function(source){
    let canvas = null;
    try{
        if(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
        const bubble = (source && source.closest)
            ? (source.closest(".message,.chat-msg,.public-chat-message,.public-chat-admin-message,.v13-admin-message,.v13-report-item") || source)
            : source;
        if(!bubble || !bubble.getBoundingClientRect || !document.body) return false;
        const rect = bubble.getBoundingClientRect();
        if(rect.width < 8 || rect.height < 8) return false;
        const style = window.getComputedStyle ? getComputedStyle(bubble) : {};
        const usable = c => c && !/transparent|rgba\(0,\s*0,\s*0,\s*0\)/.test(c);
        const palette = [style.backgroundColor, style.color, style.borderTopColor, "#d4af37", "#ffffff", "#7f1d2d"].filter(usable);
        const padX = 90, padTop = 120, padBottom = 45;
        canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        canvas.style.cssText = "position:fixed;left:"+(rect.left-padX)+"px;top:"+(rect.top-padTop)+"px;width:"+(rect.width+padX*2)+"px;height:"+(rect.height+padTop+padBottom)+"px;pointer-events:none;z-index:999999";
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.ceil((rect.width+padX*2)*dpr);
        canvas.height = Math.ceil((rect.height+padTop+padBottom)*dpr);
        document.body.appendChild(canvas);
        const ctx = canvas.getContext("2d");
        if(!ctx){ canvas.remove(); return false; }
        ctx.scale(dpr, dpr);
        const count = Math.min(170, Math.max(70, Math.round(rect.width*rect.height/450)));
        const particles = Array.from({length:count}, () => ({
            x: padX + Math.random()*rect.width,
            y: padTop + Math.random()*rect.height,
            vx: (Math.random()*1.9 - 0.35),
            vy: -(0.45 + Math.random()*1.8),
            size: 0.8 + Math.random()*2.4,
            color: palette[Math.floor(Math.random()*palette.length)] || "#ffffff",
            delay: Math.random()*0.22,
            spin: Math.random()*Math.PI*2
        }));
        bubble.style.transition = "opacity .45s ease, transform .45s ease, filter .45s ease";
        bubble.style.opacity = "0";
        bubble.style.transform = "translateY(-6px) scale(.97)";
        bubble.style.filter = "blur(2px)";
        const started = performance.now(), duration = 780;
        const frame = now => {
            try{
                const t = Math.min(1, (now-started)/duration);
                ctx.clearRect(0, 0, rect.width+padX*2, rect.height+padTop+padBottom);
                for(const p of particles){
                    const local = Math.max(0, Math.min(1, (t-p.delay)/(1-p.delay)));
                    if(local <= 0) continue;
                    const ease = 1-Math.pow(1-local, 2);
                    const x = p.x + p.vx*95*ease + Math.sin(p.spin+local*7)*5*local;
                    const y = p.y + p.vy*72*ease + 18*local*local;
                    ctx.globalAlpha = Math.max(0, 1-local);
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(x, y, p.size*(1-local*0.45), 0, Math.PI*2);
                    ctx.fill();
                }
                ctx.globalAlpha = 1;
                if(t < 1) requestAnimationFrame(frame);
                else canvas.remove();
            }catch(_){ try{ canvas.remove(); }catch(__){} }
        };
        requestAnimationFrame(frame);
        return true;
    }catch(_){
        try{ if(canvas) canvas.remove(); }catch(__){}
        return false;
    }
};

/* ===== Google Analytics (قياس الزيارات والمبيعات فقط، بدون أي بيانات شخصية) ===== */
let noorAnalytics=null, noorLogEvent=null;
function noorTrack(name, params){
    try{ if(noorAnalytics && noorLogEvent) noorLogEvent(noorAnalytics, name, params||{}); }catch(_){}
}
function noorAnalyticsItem(product, qty, price){
    try{
        const item={ item_id:String(product?.id||""), item_name:String(product?.name||"").slice(0,100),
            price:Number(price!==undefined?price:product?.price)||0, quantity:Math.max(1,Number(qty)||1) };
        if(product?.category) item.item_category=String(product.category).slice(0,100);
        const variant=[product?.color,product?.size].filter(Boolean).join(" / ");
        if(variant) item.item_variant=variant.slice(0,100);
        return item;
    }catch(_){ return { item_id:"", item_name:"", price:0, quantity:1 }; }
}
function noorTrackCartEvent(name, items, value, extra){
    try{
        noorTrack(name, Object.assign({ currency:"EGP", value:Number(value)||0,
            items:(items||[]).map(it=>noorAnalyticsItem(it, it.qty, it.price)) }, extra||{}));
    }catch(_){}
}
try{
    if(firebaseConfig.measurementId && typeof window!=="undefined"){
        import("https://www.gstatic.com/firebasejs/11.0.2/firebase-analytics.js")
            .then(async mod=>{
                try{
                    if(mod.isSupported && !(await mod.isSupported())) return;
                    noorAnalytics=mod.getAnalytics(app);
                    noorLogEvent=mod.logEvent;
                }catch(_){}
            }).catch(()=>{});
    }
}catch(_){}


/* ===== دخول مجهول: عشان الزائر اللي مش داخل بجوجل يقدر يفتح الشات ويبعت ===== */
let noorAnonymousPending=null;
async function noorAnonSignIn(){
  await noorAuthPersistenceReady;
  await auth.authStateReady();
  if(auth.currentUser) return auth.currentUser;
  /* v436: اللي سجّل بجوجل مرة ما نعملوش جلسة مجهولة فوق جلسته أبدًا؛
     الجلسة المجهولة كانت بتحل محل جلسة جوجل المحفوظة، وبعدها فحص
     البداية يلاقي currentUser مجهول فيمسح الهوية ويطلب جوجل من جديد.
     الهوية المحلية تفضل، وجلسة جوجل تسترجع في الخلفية. */
  try{
    const once=JSON.parse(localStorage.getItem("noor_google_once_v1")||"null");
    const stored=JSON.parse(localStorage.getItem("noor_gate_identity")||"null");
    if((once&&once.uid&&once.id)||(stored&&(stored.authProvider==="google"||String(stored.id||"").startsWith("google_")))) return null;
  }catch(_){}
  if(!noorAnonymousPending){
    noorAnonymousPending=signInAnonymously(auth).then(c=>c.user).catch(e=>{
      window.__noorAnonAuthError=e; console.warn("noor anon sign-in",e.code); return null;
    }).finally(()=>{ noorAnonymousPending=null; });
  }
  return noorAnonymousPending;
}
/* هوية واحدة للعميل: رسايل قديمة اتكتبت تحت google_<uid> بننقلها مرة واحدة لمستنده */
async function noorCopyGoogleInbox(custId, uid){
  try{
    if(!custId || !uid || custId === ("google_" + uid)) return;
    const flag = "noor_google_inbox_moved_" + custId;
    if(localStorage.getItem(flag) === "1") return;
    const src = await getDocs(collection(db,"customers","google_"+uid,"messages"));
    if(!src.size){ localStorage.setItem(flag,"1"); return; }
    let moved = 0;
    for(const d of src.docs){
      await setDoc(doc(db,"customers",custId,"messages","mig_g_"+d.id), d.data(), {merge:true});
      moved++;
    }
    localStorage.setItem(flag,"1");
    console.info("noor google inbox moved", moved);
  }catch(e){ console.warn("noor google inbox move failed", e && (e.code||e.message)); }
}
async function noorLinkCustomerUid(){
  try{
    const u = await noorAnonSignIn();
    if(!u) return null;
    if(typeof customer==="undefined" || !customer || !customer.id) return u;
    if(u.isAnonymous && customer.authProvider!=="anonymous") return u; // Existing guest IDs are not re-keyed or re-owned here.
    if(customer.authProvider==="anonymous" && customer.id!==u.uid && customer.uid!==u.uid) return null;
    if((customer.authProvider==="phone" || customer.authProvider==="whatsapp") && customer.uid && customer.uid!==u.uid) return null;
    if(customer.uid === u.uid){ if(!u.isAnonymous) noorCopyGoogleInbox(customer.id, u.uid).catch(function(){}); return u; }
    /* الاسم مطلوب في قاعدة الإنشاء: لو المستند لسه مش موجود بيتكتب معاه الاسم */
    await setDoc(noorCustomerDocGlobal(customer.id),{
      name: customer.name || "عميل",
      uid: u.uid,
      storeId: activeStoreId,
      authProvider: customer.authProvider || (u.isAnonymous ? "anonymous" : "google")
    },{merge:true});
    customer.uid = u.uid;
    noorCopyGoogleInbox(customer.id, u.uid).catch(function(){});
    return u;
  }catch(e){ console.warn("noor link uid", e && e.code); return null; }
}
window.noorAnonSignIn = noorAnonSignIn;
/* v377: جلسة مجهولة صامتة. لازم قبل أي قراءة أو كتابة للعميل الزائر،
   لأن القواعد بتشترط تسجيل دخول — ومن غيرها المحادثة بترجع فاضية. */
let noorGuestSessionPromise=null;
async function noorEnsureGuestSession(){
  try{
    if(auth.currentUser) return auth.currentUser;
    if(!noorGuestSessionPromise){
      noorGuestSessionPromise=noorAnonSignIn().finally(function(){ noorGuestSessionPromise=null; });
    }
    return await noorGuestSessionPromise;
  }catch(e){ console.warn("noor guest session", e&&e.code); return null; }
}
window.noorEnsureGuestSession=noorEnsureGuestSession;
window.noorLinkCustomerUid = noorLinkCustomerUid;
const googleProvider = new GoogleAuthProvider();

// ذاكرة محلية دائمة لتقليل انتظار البيانات عند تكرار زيارة المتجر.
let db;
window.__noorDbInit = [];
try {
    /* long-polling الأول: قناة البث بتتعلق على شبكات كتير والمنتجات تفضل تحميل للأبد */
    db = initializeFirestore(app, { experimentalForceLongPolling: true });
    window.__noorDbInit.push('lp-only');
} catch (lpError) {
    window.__noorDbInit.push('lp-only:' + String(lpError && lpError.message).slice(0, 90));
    try {
        db = initializeFirestore(app, {
            localCache: persistentLocalCache({
                tabManager: persistentMultipleTabManager()
            }),
            experimentalForceLongPolling: true
        });
        window.__noorDbInit.push('cache+lp');
    } catch (cacheError) {
        window.__noorDbInit.push('cache+lp:' + String(cacheError && cacheError.message).slice(0, 90));
        db = getFirestore(app);
        window.__noorDbInit.push('default');
    }
}

/* إنترنت ضعيف: لا نحمّل Firebase Storage إلا عند رفع ملف فعليًا */
let noorStorageModulePromise=null;
let noorChatStorage=null; /* توافق: يُهيأ كسولًا عند أول رفع */
async function noorStorageUpload(path, blob, metadata){
    if(!noorStorageModulePromise) noorStorageModulePromise=import("https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js");
    const mod=await noorStorageModulePromise;
    const storage=mod.getStorage(app); noorChatStorage=storage;
    const ref=mod.ref(storage,storeStoragePath(path));
    const snap=await mod.uploadBytes(ref,blob,metadata);
    return {url:await mod.getDownloadURL(snap.ref),path:path};
}
function noorIsLowNet(){
    try{
      if(localStorage.getItem("noor_low_net")==="1") return true;
      const c=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
      return !!(c&&(c.saveData===true||/(^|-)2g$|slow-2g|(^|-)3g$/.test(String(c.effectiveType||""))));
    }catch(_){ return false; }
}
try{ if(noorIsLowNet()) document.documentElement.classList.add("noor-low-net"); }catch(_){}
window.noorIsLowNet=noorIsLowNet;

/* ================= MULTI-STORE / CUSTOMER SESSION ISOLATION ================= */
const noorUrlParams = new URLSearchParams(location.search);
// Read the tenant ID from the URL. "store" is the canonical parameter;
// the other names keep older/shared links compatible.
const requestedStoreId = String(
    noorUrlParams.get("store") || noorUrlParams.get("storeId") || noorUrlParams.get("store_id") || "main"
).trim();
const hasExplicitStoreRoute = noorUrlParams.has("store") || noorUrlParams.has("storeId") || noorUrlParams.has("store_id");
const activeStoreId = requestedStoreId === "main" ? "main" : (/^[A-Za-z0-9_-]{1,150}$/.test(requestedStoreId) ? requestedStoreId : "invalid");
const noorChatPageMode = noorUrlParams.get("view") === "chat";
const isStoreChoiceLanding = !hasExplicitStoreRoute && !noorChatPageMode && (noorUrlParams.get("stores")==="1" || noorUrlParams.get("choice")==="1"); /* الافتراضي: متجر النور مباشرة */
function noorBuildStoreUrl(storeId="main", extra={}){
    const targetFile = "index.html"; /* كل المتاجر بنفس الواجهة والمميزات، والعزل بمعرّف المتجر */
    const url = new URL("./" + targetFile, window.location.href);
    url.searchParams.set("store", String(storeId || "main"));
    for(const [key,value] of Object.entries(extra||{})){
        if(value===null||value===undefined||value==="")url.searchParams.delete(key);
        else url.searchParams.set(key,String(value));
    }
    return url.href;
}
window.noorBackToStoreChoice=function(){
    if(typeof window.noorOpenStoresPromo==="function" && window.noorOpenStoresPromo(true)) return;
    const url=new URL("./index.html",window.location.href);
    url.searchParams.set("stores","1");
    window.location.assign(url.href);
};
if(noorChatPageMode){document.documentElement.classList.add("chat-page-mode");document.body?.classList.add("chat-page-mode");}
function collection(database, ...segments){
    if(database !== db || activeStoreId === "main") return firestoreCollection(database, ...segments);
    const tenantPathId=activeStoreId === "invalid" ? "__invalid_store_route__" : activeStoreId;
    return firestoreCollection(database, "stores", tenantPathId, ...segments);
}
function doc(databaseOrCollection, ...segments){
    if(databaseOrCollection !== db || activeStoreId === "main") return firestoreDoc(databaseOrCollection, ...segments);
    const tenantPathId=activeStoreId === "invalid" ? "__invalid_store_route__" : activeStoreId;
    return firestoreDoc(databaseOrCollection, "stores", tenantPathId, ...segments);
}

/* ===== إشعارات فورية: بعد حفظ رسالة/إعلان ننادي Worker على Cloudflare
   برقم المستند بس (من غير مفاتيح) فيبعت Push في ثواني. لو الـWorker
   مش منشور أو وقع، جدولة GitHub تبعت في لحد ٣٠ ثانية — مفيش إشعار بيضيع. ===== */
const NOOR_INSTANT_PUSH_URL="https://alnoor-push.ahmedmohmedaboelezz6.workers.dev/notify";
function noorInstantNotify(kind,id,storeId,attempt){
    /* v359: إعادة محاولة لو الـWorker لسه مش شايف المستند/التوكنات */
    try{
        if(!id||activeStoreId==="invalid")return;
        const tries=Number(attempt||0);
        /* v369: simple request من غير preflight، وno-cors احتياطي لو الرد من غير CORS */
        const noorPushBody=JSON.stringify({kind:kind==="chat"?"chat":"notification",id:String(id),storeId:String(storeId||activeStoreId||"main")});
        fetch(NOOR_INSTANT_PUSH_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},keepalive:true,
            body:noorPushBody})
        .then(r=>r.json().catch(()=>({}))).then(res=>{
            /* v360: نجاح جزئي مش «خلص»: اللي فشل يتعاد له لوحده */
            const done=(Number(res&&res.sent||0)>0&&Number(res&&res.failed||0)===0)||(res&&res.skipped==="already sent");
            /* v370: 429 حصة خلصت — إعادة سريعة حرق على الفاضي؛ محاولة
               واحدة بعد ١٠ دقائق والاحتياطي يكمل. غير كده ٤ محاولات بس. */
            if(res&&res.quota){ if(tries===0)setTimeout(()=>noorInstantNotify(kind,id,storeId,99),600000); }
            else if(!done&&tries<4)setTimeout(()=>noorInstantNotify(kind,id,storeId,tries+1),[3000,15000,60000,180000][tries]);
        }).catch(()=>{ fetch(NOOR_INSTANT_PUSH_URL,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=UTF-8"},keepalive:true,body:noorPushBody}).catch(()=>{}); if(tries<4)setTimeout(()=>noorInstantNotify(kind,id,storeId,tries+1),[3000,15000,60000,180000][tries]); });
    }catch(_){}
}
function storeLocalKey(key){return activeStoreId === "main" ? key : `${key}__${activeStoreId}`;}
function storeStoragePath(path){return activeStoreId === "main" ? path : `stores/${activeStoreId}/${path}`;}



/* ================= GLOBAL ================= */

/* ===== عمولة صاحب المتجر: تُضاف على سعر العميل وتُقرأ من stores/{id}.markup ===== */
let noorStoreMarkup = { type: "none", value: 0 };
function noorMarkupPrice(base){
  const b = Number(base)||0;
  const m = noorStoreMarkup || {};
  const v = Number(m.value)||0;
  if(!v || (m.type!=="fixed" && m.type!=="percent")) return b;
  let p = m.type==="fixed" ? b + v : b * (1 + v/100);
  if(!isFinite(p)) return b;
  if(p<0) p=0;
  const hasDecimals = Math.abs(b - Math.round(b)) > 1e-9;
  p = hasDecimals ? Math.round(p*100)/100 : Math.round(p);
  return p<0?0:p;
}
function noorApplyMarkupToProducts(){
  if(!Array.isArray(products) || !products.length) return;
  let changed=false;
  products = products.map(prod=>{
    const base = (prod.basePrice!==undefined) ? Number(prod.basePrice) : Number(prod.price||0);
    const marked = noorMarkupPrice(base);
    if(prod.basePrice===undefined || Number(prod.price)!==marked) changed=true;
    return {...prod, basePrice: base, price: marked};
  });
  if(changed){
    noorProductsChanged();
    try{ noorProductsApply(); }catch(e){ console.warn("markup products", e); }
    try{ renderCart(); }catch(e){ console.warn("markup cart", e); }
  }
}
let products = [];

let filteredProducts = [];
let productBatchIndex = 0;
const PRODUCTS_PER_BATCH = 10; // Legacy setting kept for compatibility.
const PRODUCTS_RENDER_CHUNK = 20;
let productsRenderedCount = 0;
let productsRenderVersion = 0;
let productsLoadObserver = null;
let publicChatDockUnsubscribe = null;
let noorCustomerChatLoaded = false;
let noorNotificationsLoaded = false;

let cart = JSON.parse(
    localStorage.getItem(storeLocalKey("noor_cart")) || "[]"
);

let favorites = JSON.parse(
    localStorage.getItem(storeLocalKey("noor_favorites")) || "[]"
);

let currentCategory = "all";

let appliedCoupon = null;
let noorWalletBalance=0;
let noorWalletHistory=[];
let noorUseWallet=false;
let noorCheckoutGift=null; /* {code,value} بطاقة هدايا مفعّلة للدفع في الطلب الحالي */

let customer = JSON.parse(
    localStorage.getItem(storeLocalKey("noor_customer")) || "null"
);

/* v361: خروج صريح سابق يلغي أي نسخة هوية باقية في أي متجر: من غير ده
   نسخة متجر تاني كانت بترجّع العميل شكليًا من غير جلسة Firebase، فالبوابة
   ما تظهرش والدردشة تقول «لم يتم تسجيل دخولك». */
try{
    if(localStorage.getItem("noor_signed_out_v1")){
        customer=null;
        const dead=[];
        for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k&&(k==="noor_customer"||k.indexOf("noor_customer__")===0||k==="noor_gate_identity"||k==="noor_google_once_v1")) dead.push(k); }
        dead.forEach(k=>localStorage.removeItem(k));
    }
}catch(_){}
/* v431: الدخول بجوجل بس. أي جلسة اسم/زائر قديمة على الجهاز تتلغي
   محليًا (من غير مسح بيانات العميل في Firestore) والبوابة تطلب جوجل.
   علامة جوجل الدائمة تفضل، فاللي سجّل بجوجل قبل كده يرجع بيها. */
try{
    if(customer && !(customer.authProvider==="google" || String(customer.id||"").startsWith("google_"))){
        customer=null;
        const dead=[];
        for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k&&(k==="noor_customer"||k.indexOf("noor_customer__")===0||k==="noor_gate_identity")) dead.push(k); }
        dead.forEach(k=>localStorage.removeItem(k));
    }
}catch(_){}
/* البوابة تسأل مرة واحدة على الجهاز: لو دخل بجوجل من أي رابط متجر، منسألوش تاني */
if(!customer){
    try{
        const sharedIdentity=JSON.parse(localStorage.getItem("noor_gate_identity")||"null");
        if(sharedIdentity && sharedIdentity.id && (sharedIdentity.authProvider==="google" || String(sharedIdentity.id).startsWith("google_"))){
            customer=sharedIdentity;
            localStorage.setItem(storeLocalKey("noor_customer"), JSON.stringify(sharedIdentity));
        }
    }catch(_){}
}
/* اللي سجّل بجوجل مرة: علامة محلية دائمة ترجّع هويته فورًا عند الفتح حتى لو
   نسخة المتجر الحالي اتمسحت، من غير ما البوابة تسأله عن جوجل تاني. جلسة
   Firebase نفسها بتسترجع في الخلفية وتتأكد من المراقب. */
if(!customer){
    try{
        const once=JSON.parse(localStorage.getItem("noor_google_once_v1")||"null");
        if(once && once.uid && once.id){
            customer={id:once.id,uid:once.uid,name:once.name||"عميل متجر النور",email:once.email||"",photoURL:once.photoURL||"",phone:"",address:"",authProvider:"google",linkedCustomerIds:[],createdAt:once.at||Date.now()};
            localStorage.setItem(storeLocalKey("noor_customer"), JSON.stringify(customer));
            localStorage.setItem("noor_gate_identity", JSON.stringify(customer));
        }
    }catch(_){}
}

/* ترحيل أي هوية جوجل قديمة اتحملت من نسخة المتجر الحالي لعلامة «مرة
   واحدة» الدائمة فورًا، حتى لو اتكتبت قبل v335 أو بكتابات مباشرة. */
if(customer && (customer.authProvider==="google" || String(customer.id||"").startsWith("google_"))){
    try{
        const uid=customer.uid || String(customer.id).slice(7);
        if(uid){
            customer={...customer,id:customer.id||("google_"+uid),uid,authProvider:"google"};
            localStorage.setItem(storeLocalKey("noor_customer"), JSON.stringify(customer));
            localStorage.setItem("noor_gate_identity", JSON.stringify(customer));
            localStorage.setItem("noor_google_once_v1", JSON.stringify({id:customer.id,uid,name:customer.name||"",email:customer.email||"",photoURL:customer.photoURL||"",at:Date.now()}));
        }
    }catch(_){}
}

/* ================= IDENTITY (Google + guest profile linking) =================
   الهدف: العميل يتسوق من غير تسجيل، ولما يسجّل بجوجل يفضل معاه نفس الملف:
   طلباته القديمة على نفس رقم التليفون، ومفضلته على أي جهاز.
============================================================================ */

function identityKey(){ return storeLocalKey("noor_customer"); }

function readStoredCustomer(){
    try{ return JSON.parse(localStorage.getItem(identityKey()) || "null"); }catch(_){ return null; }
}

function persistCustomer(next){
    customer = next || null;
    try{
        if(next){
            localStorage.removeItem("noor_signed_out_v1");
            localStorage.setItem(identityKey(), JSON.stringify(next));
            localStorage.setItem("noor_gate_identity", JSON.stringify(next));
            /* علامة «سجّل بجوجل مرة» الدائمة: بتتشال بس عند تسجيل خروج صريح */
            if(next.authProvider==="google" && next.uid){
                localStorage.setItem("noor_google_once_v1", JSON.stringify({id:next.id||("google_"+next.uid),uid:next.uid,name:next.name||"",email:next.email||"",photoURL:next.photoURL||"",at:Date.now()}));
            }
        }else{
            /* v361: الخروج الصريح يمسح نسخ الهوية في كل المتاجر، مش الحالي
               بس، ويحط علامة خروج تمنع أي نسخة قديمة ترجّعه. علامة «جوجل
               مرة واحدة» بتتشال هنا بس، عند الخروج الصريح. */
            const dead=[];
            for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k&&(k==="noor_customer"||k.indexOf("noor_customer__")===0||k==="noor_gate_identity"||k==="noor_google_once_v1")) dead.push(k); }
            dead.forEach(k=>localStorage.removeItem(k));
            localStorage.setItem("noor_signed_out_v1", String(Date.now()));
        }
    }catch(_){}
}

function normalizePhone(value){
    let digits = noorPhoneDigits(value);
    if(digits.startsWith("0020")) digits = digits.slice(4);
    else if(digits.startsWith("20") && digits.length > 10) digits = digits.slice(2);
    if(digits.startsWith("0")) digits = digits.slice(1);
    return digits;
}

function googleCustomerId(user){ return "google_" + user.uid; }
function noorPhoneDigits(value){
    const arabic="٠١٢٣٤٥٦٧٨٩", eastern="۰۱۲۳۴۵۶۷۸۹";
    return String(value||"").replace(/[٠-٩]/g,d=>String(arabic.indexOf(d))).replace(/[۰-۹]/g,d=>String(eastern.indexOf(d))).replace(/\D/g,"");
}
function noorPhoneE164(value){
    const raw=String(value||"").trim();
    const digits=noorPhoneDigits(raw);
    if(!digits) return "";
    if(raw.startsWith("+")) return digits.length>=8&&digits.length<=15 ? "+"+digits : "";
    if(digits.startsWith("0020")) return "+20"+digits.slice(4);
    if(digits.startsWith("20")&&digits.length>=12) return "+"+digits;
    const local=normalizePhone(digits);
    if(/^1\d{9}$/.test(local)) return "+20"+local;
    return "";
}
function noorPhoneLocal(value){
    const e164=noorPhoneE164(value);
    return e164.startsWith("+20") ? "0"+e164.slice(3) : e164;
}

function applyCustomerToUI(){
    if(!customer) return;
    const fill=(id,value)=>{ const el=document.getElementById(id); if(el && !el.value && value) el.value=value; };
    fill("checkoutName", customer.name==="زائر"?"":customer.name);
    fill("checkoutPhone", customer.phone);
    fill("checkoutAddress", customer.address);
    fill("applicationName", customer.name==="زائر"?"":customer.name);
    fill("applicationPhone", customer.phone);
    fill("trackPhone", customer.phone);
    const accountLabel=document.getElementById("accountLabel");
    if(accountLabel){ const __first=String(customer.name||"").trim().split(/\s+/)[0]; accountLabel.textContent = __first || "حسابي"; }
}

function mergeFavoriteIds(){
    const out=[];
    for(const list of arguments){
        (Array.isArray(list)?list:[]).forEach(id=>{
            const value=String(id||"").trim();
            if(value && !out.includes(value)) out.push(value);
        });
    }
    return out;
}

function saveFavoritesLocal(){
    try{ localStorage.setItem(storeLocalKey("noor_favorites"), JSON.stringify(favorites)); }catch(_){}
}

async function syncFavoritesToProfile(){
    if(!customer?.id) return;
    try{
        /* عميل الاسم له نفس مزايا عميل جوجل: مفضلته بتتحفظ على ملفه بنفس الطريقة */
        if(customer.authProvider==="anonymous" && typeof NOOR_GUEST_REST!=="undefined" && NOOR_GUEST_REST){
            await noorPrepareAnonymousCustomer(customer);
            await noorRestPatchCustomer(customer.id,{favorites:mergeFavoriteIds(favorites),favoritesUpdatedAt:new Date()});
            return;
        }
        await setDoc(doc(db,"customers",customer.id),{
            favorites:mergeFavoriteIds(favorites),
            favoritesUpdatedAt:serverTimestamp()
        },{merge:true});
    }catch(error){ console.warn("Favourites sync skipped:",error); }
}

/* البحث عن ملفات قديمة لنفس الشخص: نفس الرقم أو نفس الإيميل */
async function findProfilesToLink(user, previous){
    const found=new Set();
    const phones=[];
    [previous?.phone, customer?.phone, document.getElementById("checkoutPhone")?.value].forEach(value=>{
        const digits=normalizePhone(value);
        if(digits.length>=8 && !phones.includes(digits)) phones.push(digits);
    });
    const add=(docId)=>{ if(docId && docId!==googleCustomerId(user)) found.add(docId); };
    for(const digits of phones){
        const variants=["0"+digits, digits, "+20"+digits];
        for(const value of variants){
            try{
                const snap=await getDocs(query(collection(db,"customers"),where("phone","==",value)));
                snap.forEach(d=>add(d.id));
            }catch(_){}
            try{
                const snap=await getDocs(query(collection(db,"customers"),where("phoneNormalized","==",digits)));
                snap.forEach(d=>add(d.id));
            }catch(_){}
        }
    }
    if(user.email){
        try{
            const snap=await getDocs(query(collection(db,"customers"),where("email","==",user.email)));
            snap.forEach(d=>add(d.id));
        }catch(_){}
    }
    if(previous?.id) add(previous.id);
    return [...found].slice(0,20);
}

/* الطلبات القديمة تتحول لملف جوجل. لو الصلاحيات منعتها، تفضل مربوطة بالرقم
   وتظهر عادي في «تتبع الطلب» لأن البحث هناك بالرقم. */
async function relinkOrders(previousId, googleId, linkedIds){
    const ids=[...new Set([...(linkedIds||[]), previousId].filter(Boolean))].filter(id=>id!==googleId);
    for(const oldId of ids.slice(0,10)){
        try{
            const snap=await getDocs(query(collection(db,"orders"),where("customerId","==",oldId),limit(50)));
            for(const row of snap.docs){
                try{
                    await updateDoc(doc(db,"orders",row.id),{
                        customerId:googleId,
                        linkedFromCustomerId:oldId,
                        relinkedAt:serverTimestamp()
                    });
                }catch(_){}
            }
        }catch(error){ console.warn("Order relink skipped:",error); }
    }
}

async function readProfileFavorites(id){
    try{
        const snap=await getDoc(doc(db,"customers",id));
        return snap.exists() ? (snap.data().favorites||[]) : [];
    }catch(_){ return []; }
}

/* v432: حذف العميل من الإدارة بيقفل حسابه نهائيًا: الإدارة بتسيب
   مستند حظر (tombstone) في customers/{id} فيه blocked+deleted،
   والمتجر بيتحقق منه قبل إنشاء/استرجاع أي ملف، فالمحذوف ما يقدرش
   يدخل تاني بنفس حساب جوجل ولا يتعمل له ملف جديد. */
async function noorIsDeletedAccount(id){
    if(!id) return false;
    try{
        const snap=await getDoc(doc(db,"customers",String(id)));
        const d=snap.exists()?snap.data():null;
        return !!(d && d.deleted===true && d.blocked===true);
    }catch(error){ console.warn("Deleted-account check skipped:",error); return false; }
}
/* v433: بعد قفل الحساب نعرض تسجيل جوجل من جديد على طول عشان يقدر
   يسجّل بحساب تاني، ونفرض شاشة اختيار الحساب في المحاولة الجاية
   (prompt=select_account) عشان الحساب المقفول ما يتختارش صامتًا.
   العلامة بتفضل لحد ما دخول حساب مختلف ينجح فعلًا. */
const NOOR_GOOGLE_CHOOSER_AFTER_BLOCK_KEY="noor_google_chooser_after_block_v1";
function noorNeedsGoogleChooserAfterBlock(){
    try{ return localStorage.getItem(NOOR_GOOGLE_CHOOSER_AFTER_BLOCK_KEY)==="true"; }catch(_){ return false; }
}
function noorMarkGoogleChooserAfterBlock(){
    try{ localStorage.setItem(NOOR_GOOGLE_CHOOSER_AFTER_BLOCK_KEY,"true"); }catch(_){}
    try{ document.documentElement.classList.add("noor-google-chooser-after-block"); }catch(_){}
}
function noorClearGoogleChooserAfterBlock(){
    try{ localStorage.removeItem(NOOR_GOOGLE_CHOOSER_AFTER_BLOCK_KEY); }catch(_){}
    try{
        document.documentElement.classList.remove("noor-google-chooser-after-block");
        document.getElementById("nameModal")?.classList.remove("noor-gate-immediate");
        const notice=document.getElementById("nameModalClosedNotice");
        if(notice) notice.hidden=true;
    }catch(_){}
}
let noorDeletedEnforcing=false;
async function noorEnforceDeletedAccount(){
    if(noorDeletedEnforcing) return;
    noorDeletedEnforcing=true;
    try{
        noorMarkGoogleChooserAfterBlock();
        try{ localStorage.setItem(storeLocalKey("noor_customer_blocked"),"true"); }catch(_){}
        try{ await signOut(auth); }catch(_){}
        persistCustomer(null);
        toast("حسابك اتقفل من إدارة المتجر، ومش هتقدر تدخل بيه تاني. سجّل دخولك بحساب جوجل تاني عشان تكمل.","error");
        try{ showEntryGate({force:true}); }catch(_){}
    }finally{
        noorDeletedEnforcing=false;
    }
}

async function saveGoogleCustomer(user){
    const id=googleCustomerId(user);
    if(await noorIsDeletedAccount(id)){ await noorEnforceDeletedAccount(); return null; }
    /* حساب مختلف نجح: خلاص مش محتاجين فرض اختيار الحساب تاني. */
    noorClearGoogleChooserAfterBlock();
    try{ localStorage.removeItem(storeLocalKey("noor_customer_blocked")); }catch(_){}
    const previous=readStoredCustomer();
    /* احفظ هوية جوجل محليًا فورًا قبل أي خطوة شبكية: كده التسجيل بيتحسب
       مرة واحدة على الجهاز حتى لو ربط الملفات أو المفضلة فشل أو النت قطع،
       والبوابة ما تسألش عن جوجل تاني عند الفتح الجاي. */
    const basic={
        id,
        uid:user.uid,
        name:user.displayName || previous?.name || "عميل متجر النور",
        email:user.email || previous?.email || "",
        photoURL:user.photoURL || previous?.photoURL || "",
        phone:previous?.phone || customer?.phone || "",
        address:previous?.address || customer?.address || "",
        authProvider:"google",
        linkedCustomerIds:Array.isArray(previous?.linkedCustomerIds)?previous.linkedCustomerIds:[],
        createdAt:previous?.createdAt || Date.now()
    };
    persistCustomer(basic);
    try{ window.noorGateFinish(); }catch(_){}
    let linked=basic.linkedCustomerIds;
    try{ linked=await findProfilesToLink(user, previous); }catch(error){ console.warn("Link profiles skipped:",error); }
    let remoteFavorites=[];
    try{ remoteFavorites=await readProfileFavorites(id); }catch(error){ console.warn("Remote favorites skipped:",error); }
    favorites=mergeFavoriteIds(favorites, remoteFavorites);
    saveFavoritesLocal();
    const next={...basic, linkedCustomerIds:linked};
    persistCustomer(next);
    try{ window.noorGateFinish(); }catch(_){}
    try{
        /* v425: phone:null كانت بتمسح رقم محفوظ قبل كده فيبان
           «غير مسجل» في اللوحة، واسم مؤقت كان بيكتب فوق الاسم
           الحقيقي. الحقول الفاضية ما تتكتبش أصلًا. */
        const googleFields={
            email:next.email,
            photoURL:next.photoURL,
            uid:user.uid,
            customerId:id,
            authProvider:"google",
            favorites:mergeFavoriteIds(favorites),
            linkedCustomerIds:linked,
            lastSeen:serverTimestamp()
        };
        if(next.name&&!["عميل","عميل متجر النور","زائر"].includes(String(next.name).trim()))googleFields.name=next.name;
        if(next.phone){ googleFields.phone=next.phone; googleFields.phoneNormalized=normalizePhone(next.phone); }
        await setDoc(doc(db,"customers",id),googleFields,{merge:true});
    }catch(error){ console.warn("Profile write skipped:",error); }
    await relinkOrders(previous?.id, id, linked);
    applyCustomerToUI();
    updateFavoriteCount();
    updateProductCardControls();
    renderFavoritesSection();
    renderCart();
    try{
        subscribeCustomerQuoteRequests();
        watchCustomerBlockState();
        watchNoorWheelCustomer();
        updateNoorWheelUI();
    }catch(_){}
    return next;
}

/* ===== نسخة الجلسة: صاحب المتجر يقدر يطلب من كل العملاء تسجيل الدخول من جديد ===== */
const NOOR_SESSION_VERSION=2;   /* ارفع الرقم ده لما تحب كل العملاء يسجلوا دخول من جديد */
function noorSessionStamp(){
    let v=NOOR_SESSION_VERSION;
    try{
        const s=Number(storeSettings&&storeSettings.sessionVersion);
        if(isFinite(s)&&s>v) v=s;      /* إعدادات المتجر تقدر ترفعه، مش تنزّله */
    }catch(_){}
    return String(v);
}
function noorSessionMark(){ try{ localStorage.setItem("noor_session_v", noorSessionStamp()); }catch(_){} }
function noorSessionStale(){ try{ return localStorage.getItem("noor_session_v")!==noorSessionStamp(); }catch(_){ return false; } }
let noorSessionGuardDone=false;
async function noorSessionGuard(){
    if(noorSessionGuardDone) return false;
    noorSessionGuardDone=true;
    /* أحمد أكد: جوجل مرة واحدة بس وما يظهرش تاني أبدًا على نفس الجهاز.
       حارس نسخة الجلسة القديم كان سببًا مباشرًا لرجوع البوابة: أي عميل
       جوجل قديم من غير noor_session_v كان بيعتبر stale، فيتسجل خروجه
       وتتمسح علامة «مرة واحدة» ويتفتح له تسجيل جوجل من جديد. دلوقتي
       الجلسة الموجودة بتتعلم بالنسخة الحالية بصمت، ومفيش خروج تلقائي
       ولا مسح هوية ولا إعادة فتح بوابة بسبب نسخة الجلسة. */
    try{
        const u=auth&&auth.currentUser;
        if(u&&!u.isAnonymous) noorSessionMark();
    }catch(_){}
    return false;
}
window.noorSessionGuard=noorSessionGuard;
window.noorSessionMark=noorSessionMark;
let noorIdentityWatcherStarted=false;
function startIdentityWatcher(){
    if(noorIdentityWatcherStarted) return;
    noorIdentityWatcherStarted=true;
    try{
        onAuthStateChanged(auth, async user=>{
            if(!user) return;
            /* الزائر اللي دخل بالاسم بس بياخد حساب مجهول: هويته تفضل مستنده المحلي
               (customer_...) وبنربط uid عليه، مش هوية تانية باسم google_... */
            if(user.isAnonymous){
                // Do not relink a legacy inbox merely because a different anonymous user signs in.
                return;
            }
            if(await noorSessionGuard()) return;
            noorSessionMark();
            if(customer?.authProvider==="whatsapp" && customer?.uid===user.uid){ applyCustomerToUI(); return; }
            if(customer?.id === googleCustomerId(user)){
                if(await noorIsDeletedAccount(customer.id)){ await noorEnforceDeletedAccount(); return; }
                noorClearGoogleChooserAfterBlock();
                applyCustomerToUI(); try{ window.noorGateFinish(); }catch(_){} return;
            }
            try{
                const savedProfile=await saveGoogleCustomer(user);
                if(savedProfile) toast("تم تسجيل الدخول، وطلباتك ومفضلتك معاك على أي جهاز");
            }catch(error){ console.warn("Restore signed-in profile failed:",error); }
        });
    }catch(error){ noorIdentityWatcherStarted=false; console.warn("Auth watcher unavailable:",error); }
}
/* ابدأ مراقبة الجلسة بدري: لو العميل سجّل بجوجل قبل كده، جلسته المحفوظة
   تسترجع وتقفل البوابة على طول من غير ما يتطلب منه يسجّل تاني. */
startIdentityWatcher();

window.noorOpenAccount=function(){
    const modal=document.getElementById("nameModal");
    const label=document.getElementById("nameModalTitle");
    let googleOnce=null;
    try{ googleOnce=JSON.parse(localStorage.getItem("noor_google_once_v1")||"null"); }catch(_){}
    const signedWithGoogle=!!(customer&&(customer.authProvider==="google"||String(customer.id||"").startsWith("google_"))) || !!(googleOnce&&googleOnce.uid&&googleOnce.id);
    const displayName=customer?.name || googleOnce?.name || "";
    if(label) label.textContent = displayName ? `أهلاً ${displayName}` : ("أهلاً بك في " + ((activeStoreId!=="main" && (storeSettings&&storeSettings.name)) ? storeSettings.name : "متجر النور"));
    const box=document.getElementById("nameModalSignedIn");
    if(box) box.hidden = !signedWithGoogle;
    const guest=document.getElementById("nameModalGuest");
    /* اللي سجّل بجوجل مرة ما يشوفش زر جوجل تاني أبدًا في الحساب؛ الزر
       يفضل موجود بس للي لسه ما سجّلش بجوجل. */
    if(guest) guest.hidden = signedWithGoogle;
    const nameEl=document.getElementById("accountName");
    if(nameEl) nameEl.textContent = displayName;
    const out=document.getElementById("nameModalSignOut");
    if(out) out.hidden = !signedWithGoogle;
    modal?.classList.add("show");
    try{ window.noorStartLoginAnimation?.(true); }catch(_){}
};

window.noorCloseAccount=function(){
    document.getElementById("nameModal")?.classList.remove("show");
    try{ window.noorStopLoginAnimation?.(); }catch(_){}
};

window.noorSignOut=async function(){
    try{ await signOut(auth); }catch(_){}
    persistCustomer(null);
    document.getElementById("nameModal")?.classList.remove("show");
    try{ window.noorStopLoginAnimation?.(); }catch(_){}
    toast("تم تسجيل الخروج. طلباتك محفوظة برقم تليفونك");
};

let chatUnsubscribe = null;
let publicChatUnsubscribe = null;
let publicChatVerifiedUnsubscribe = null;
let publicChatVerifiedMembers = new Map();
let publicChatAdminBadgeStyle = "gold";
let publicChatEditExpiryTimer = null;
const PUBLIC_CHAT_EDIT_WINDOW_MS = 2 * 60 * 1000;
let publicChatReactionRows = [];
let publicChatProfiles = new Map();
let publicChatPresenceRows = [];
let publicChatNotificationRows = [];
let publicChatPinnedMessage = null;
let publicChatCurrentReply = null;
let publicChatPendingFile = null;
let publicChatModerationState = null;
let publicChatPresenceHeartbeat = null;
let publicChatRoomIsActive = false;
let publicChatTypingTimer = null;
let publicChatReactionUnsubscribe = null;
let publicChatProfilesUnsubscribe = null;
let publicChatPresenceUnsubscribe = null;
let publicChatNotifUnsubscribe = null;
let publicChatSettingsUnsubscribe = null;
let publicChatModerationUnsubscribe = null;
let publicChatNotificationsOpen = false;
let publicChatPresenceHandlersInstalled = false;
let publicChatLastSentAt = 0;
const PUBLIC_CHAT_MAX_FILE_BYTES = 5 * 1024 * 1024;
const PUBLIC_CHAT_ALLOWED_FILE_TYPES = ["image/jpeg","image/png","image/webp","image/gif","application/pdf","text/plain"];
let currentCustomerChatMode = "merged";
let publicChatEnabled = true;
let notificationsUnsubscribe = null;
let customerQuoteRequestsUnsubscribe = null;
let storeSettingsUnsubscribe = null;
let activeStoreStatusUnsubscribe = null;
let storeDisabledByRegistry = false;
let allNotifications = [];
let unreadNotifications = 0;
let unreadChatCount = 0;
let reviewsUnsubscribe = null;
let storeIsOpen = (() => {
    try{
        const cached = JSON.parse(localStorage.getItem(storeLocalKey("noor_store_state")) || "null");
        return cached && typeof cached.open === "boolean" ? cached.open : true;
    }catch(e){
        return true;
    }
})();
let storeSettings = { shippingFee:null, freeShippingThreshold:1000, whatsapp:"", facebook:"", instagram:"", tiktok:"", accentColor:"", categoryOrder:[], hiddenCategories:[], faqText:"", returnPolicy:"", shippingPolicy:"", seasonTheme:"normal", publicChatEnabled:true, showClosedMessage:true, musicUrl:"", salesEnabled:true, ordersEnabled:true, customerChatEnabled:true, cartEnabled:true, shippingEnabled:true, uiVisibility:{}, paymentMethods:{} };
/* لون المتجر من لوحة التحكم/التحدث مع المتجر: يغيّر متغيرات الهوية فقط دون حذف أي تصميم */
function noorApplyStoreAccent(){
  try{
    const raw=String((storeSettings&&(storeSettings.accentColor||storeSettings.primaryColor))||"").trim();
    const rootEl=document.documentElement;
    if(/^#[0-9a-f]{6}$/i.test(raw)){
      rootEl.style.setProperty("--accent",raw);
      rootEl.style.setProperty("--primary",raw);
      rootEl.style.setProperty("--brand",raw);
      rootEl.setAttribute("data-store-accent",raw);
    }else{
      rootEl.style.removeProperty("--accent");
      rootEl.style.removeProperty("--primary");
      rootEl.style.removeProperty("--brand");
      rootEl.removeAttribute("data-store-accent");
    }
  }catch(_){}
}
window.noorApplyStoreAccent=noorApplyStoreAccent;
function noorCategoryHidden(name){
  try{
    const hidden=Array.isArray(storeSettings&&storeSettings.hiddenCategories)?storeSettings.hiddenCategories:[];
    const key=String(name||"").trim();
    return hidden.some(x=>String(x||"").trim()===key);
  }catch(_){ return false; }
}
window.noorCategoryHidden=noorCategoryHidden;
function noorSortCategoryNames(names){
  const order=Array.isArray(storeSettings&&storeSettings.categoryOrder)?storeSettings.categoryOrder.map(x=>String(x||"").trim()).filter(Boolean):[];
  return [...names].filter(n=>!noorCategoryHidden(n)).sort((a,b)=>{
    const ia=order.indexOf(a), ib=order.indexOf(b);
    if(ia>=0||ib>=0) return (ia<0?9999:ia)-(ib<0?9999:ib);
    return String(a).localeCompare(String(b),"ar");
  });
}
window.noorSortCategoryNames=noorSortCategoryNames;

/* ===== تحكم «التحدث مع المتجر» في البيع والواجهة والدفع — لكل متجر بإعداداته ===== */
function noorSettingOn(field){
  try{ return !(storeSettings && storeSettings[field]===false); }catch(_){ return true; }
}
window.noorSettingOn=noorSettingOn;
function noorProductSellable(product){
  try{
    if(!noorSettingOn("salesEnabled")) return false;
    if(product && product.salesEnabled===false) return false;
    return true;
  }catch(_){ return true; }
}
window.noorProductSellable=noorProductSellable;
function noorApplyUiVisibility(){
  try{
    const ui=(storeSettings&&storeSettings.uiVisibility&&typeof storeSettings.uiVisibility==="object")?storeSettings.uiVisibility:{};
    const selectors={
      bottomBar:".noor-nav-bar,.noor-bottom-dock",
      serviceButton:".noor-nav-service,.chat-float",
      search:".search-box,#noorTopSearch",
      cartButton:"#floatingCartWidget",
      accountButton:".account-btn",
      notificationsButton:"#notificationBellBtn",
      favorites:"#favoritesSection",
      bestSellers:"#bestSellersSection",
      adsSection:"#adsSection",
      categoriesSection:"#categories",
      productsSection:"#productsSection",
      wheelSection:"#noorWheelSection",
      giftCards:"#noorAccountGift",
      storeInfo:"#storeInfoSection",
      banner:"#noorBanner,.store-banner,.hero-banner"
    };
    Object.keys(selectors).forEach(function(key){
      const visible=ui[key]!==false;
      document.querySelectorAll(selectors[key]).forEach(function(el){
        if(el.dataset.noorUiDisplay===undefined) el.dataset.noorUiDisplay=el.style.display||"";
        el.style.display=visible?(el.dataset.noorUiDisplay||""):"none";
        el.setAttribute("aria-hidden",visible?"false":"true");
      });
    });
    document.body.classList.toggle("noor-sales-off",!noorSettingOn("salesEnabled"));
    document.body.classList.toggle("noor-orders-off",!noorSettingOn("ordersEnabled"));
    const checkoutBtn=document.getElementById("checkoutButton");
    if(checkoutBtn && (!noorSettingOn("salesEnabled")||!noorSettingOn("ordersEnabled"))){
      checkoutBtn.disabled=true;
      checkoutBtn.textContent=!noorSettingOn("salesEnabled")?"البيع متوقف حاليًا":"استقبال الطلبات متوقف حاليًا";
    }else if(checkoutBtn && /البيع متوقف|استقبال الطلبات متوقف/.test(checkoutBtn.textContent||"")){
      checkoutBtn.disabled=false;
      try{ if(typeof window.updateCartInstallmentUI==="function") window.updateCartInstallmentUI(); else checkoutBtn.textContent="إتمام الطلب"; }catch(_){ checkoutBtn.textContent="إتمام الطلب"; }
    }
    try{ noorApplyPaymentVisibility(); }catch(_){}
  }catch(_){}
}
window.noorApplyUiVisibility=noorApplyUiVisibility;
function noorPaymentSettingOn(key){
  try{
    const map=(storeSettings&&storeSettings.paymentMethods&&typeof storeSettings.paymentMethods==="object")?storeSettings.paymentMethods:{};
    return map[key]!==false;
  }catch(_){ return true; }
}
window.noorPaymentSettingOn=noorPaymentSettingOn;
function noorApplyPaymentVisibility(){
  try{
    const select=document.getElementById("cartPaymentMethod");
    if(!select) return;
    const map={cash_on_delivery:"cod",vodafone_cash:"transfer",paymob_vodafone_cash:"paymob"};
    Array.from(select.options).forEach(function(option){
      const key=map[option.value];
      if(!key) return;
      const on=noorPaymentSettingOn(key) && (option.value!=="paymob_vodafone_cash" || !!noorPaymobWorkerUrl());
      option.hidden=!on;
      option.disabled=!on;
    });
    if(select.selectedOptions[0] && select.selectedOptions[0].disabled){
      const first=Array.from(select.options).find(function(o){return !o.disabled;});
      if(first) select.value=first.value;
    }
  }catch(_){}
}
window.noorApplyPaymentVisibility=noorApplyPaymentVisibility;

/* ===== مفاتيح مميزات المتجر (features) — غياب المفتاح = الميزة مفعّلة ===== */
const NOOR_FEATURE_KEYS=["wheel","ads","photoQuotes","loyalty","instalments","publicChat","serviceMode","scheduledOrders","reservations","coupons","returns","complaints"];
function noorFeatureOn(key){
  try{
    /* المحادثة العامة اتقفلت نهائيًا: كلام العميل ورقمه وعنوانه مينفعش يبانوا لأي زائر تاني */
    if(key==="publicChat") return false;
    const f=(storeSettings&&storeSettings.features);
    if(!f||typeof f!=="object") return true;                 /* مفيش خريطة = كله شغال */
    if(!Object.prototype.hasOwnProperty.call(f,key)) return true; /* المفتاح غايب = شغال */
    const v=f[key];
    return !(v===false||v==="false"||v===0||v==="0"||v==="off"||v==="no");
  }catch(_){ return true; }
}
window.noorFeatureOn=noorFeatureOn;
/* الميزة المقفولة بتتشال من الصفحة قبل ما تتبني، مش بتتخفي بالـCSS */
function noorApplyFeatureSwitches(){
  try{
    const off=NOOR_FEATURE_KEYS.filter(function(k){ return !noorFeatureOn(k); });
    window.__noorFeaturesOff=off;
    try{ document.documentElement.setAttribute("data-features-off",off.join(",")); }catch(_){}
    function drop(sel){ try{ document.querySelectorAll(sel).forEach(function(n){ n.remove(); }); }catch(_){} }
    if(!noorFeatureOn("wheel")) drop("#noorWheelSection");
    if(!noorFeatureOn("ads")) drop("#adsSection");
    if(!noorFeatureOn("photoQuotes")) drop("#imageQuoteSection");
    if(!noorFeatureOn("loyalty")) drop("#cartLoyalty,.noor-nav-points");
    if(!noorFeatureOn("instalments")){
      drop(".cart-installment-panel");
      try{ document.querySelectorAll('option[value^="installment-"]').forEach(function(o){ o.remove(); }); }catch(_){}
    }
    if(!noorFeatureOn("publicChat")) drop(".public-chat-dock,.public-chat-widget,#publicChatPage");
    if(!noorFeatureOn("coupons")){
      drop(".discount-area");
      try{ appliedCoupon=null; }catch(_){}
      try{ updateCartSummary(); }catch(_){}
    }
    if(!noorFeatureOn("returns")){
      try{
        const rp=document.getElementById("storeReturnPolicy");
        const card=(rp&&rp.closest)?rp.closest(".info-card"):null;
        if(card) card.remove();
      }catch(_){}
    }
    try{ noorUpdateServiceMode(); }catch(_){}
  }catch(_){}
}
window.noorApplyFeatureSwitches=noorApplyFeatureSwitches;
/* ===== اسم المتجر في كل نص ثابت: «متجر النور» و«النور» بيتبدلوا باسم المتجر الحالي ===== */
function noorStoreDisplayName(){
  try{ const n=String((storeSettings&&storeSettings.name)||"").trim(); if(n) return n; }catch(_){}
  return "متجر النور";
}
function noorApplyStoreNameBranding(){
  try{
    const name=noorStoreDisplayName();
    const bare=name.replace(/^متجر\s+/,"").trim()||name;
    if(name==="متجر النور" && bare==="النور") return; /* المتجر الرئيسي: مفيش تغيير */
    const fix=function(t){ return String(t).split("متجر النور").join(name).split("النور").join(bare); };
    const skip={SCRIPT:1,STYLE:1,NOSCRIPT:1,TEXTAREA:1};
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null);
    const nodes=[]; let n; while((n=walker.nextNode())) nodes.push(n);
    nodes.forEach(function(node){
      const p=node.parentNode; if(!p||skip[p.nodeName]) return;
      const v=node.nodeValue; if(!v||v.indexOf("النور")<0) return;
      const nv=fix(v); if(nv!==v) node.nodeValue=nv;
    });
    document.querySelectorAll("[alt],[title],[aria-label],[placeholder]").forEach(function(el){
      ["alt","title","aria-label","placeholder"].forEach(function(a){
        const v=el.getAttribute(a);
        if(!v||v.length>200||v.indexOf("النور")<0) return;
        el.setAttribute(a,fix(v));
      });
    });
  }catch(_){}
}
window.noorApplyStoreNameBranding=noorApplyStoreNameBranding;
/* شاشة «المتجر مغلق»: صورة إعلان النور مش بتنفع لمتجر تاني — بنعرض لوجو المتجر واسمه مكانها */
function noorBrandClosedScreen(){
  try{
    const el=document.getElementById("storeSceneName");
    if(el) el.textContent=noorStoreDisplayName();
  }catch(_){}
}
window.noorBrandClosedScreen=noorBrandClosedScreen;
let currentReviewProductId = null;
let currentReviewUnsubscribe = null;



/* ================= HELPERS ================= */

window.money = function(value){

    return Number(value || 0).toLocaleString("ar-EG-u-nu-latn") + " ج.م";

};


window.escapeHTML = function(text){

    const div = document.createElement("div");

    div.textContent = text ?? "";

    return div.innerHTML;

};


const noorToastRecent = new Map();
window.toast = function(message, type = "success"){
    const container = document.getElementById("toastContainer");
    if(!container) return;
    /* نفس التنبيه لا يظهر مرتين: لا وهو ظاهر ولا خلال ثوانٍ من اختفائه */
    const toastKey = String(type) + "|" + String(message).replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
    const toastNow = Date.now();
    if(noorToastRecent.get(toastKey) && toastNow - noorToastRecent.get(toastKey) < 12000) return;
    if([...container.children].some(el => el.dataset.toastKey === toastKey)) return;
    noorToastRecent.set(toastKey, toastNow);
    if(noorToastRecent.size > 60){ for(const [k,v] of noorToastRecent){ if(toastNow - v > 60000) noorToastRecent.delete(k); } }
    const icons = {success:"fa-circle-check", error:"fa-triangle-exclamation", warning:"fa-triangle-exclamation", notification:"fa-bell", info:"fa-circle-info"};
    const kind = icons[type] ? type : "info";
    // لا نكدّس التوستات فوق بعضها: أقصى أربعة في وقت واحد
    while(container.children.length >= 4) container.firstElementChild.remove();
    const el = document.createElement("div");
    el.className = "toast " + kind;
    el.dataset.toastKey = toastKey;
    el.setAttribute("role", kind === "error" ? "alert" : "status");
    const duration = kind === "error" ? 6500 : 4500;
    el.innerHTML = '<span class="toast-icon" aria-hidden="true"><i class="fa-solid ' + icons[kind] + '"></i></span>' +
        '<div class="toast-body">' + message + '</div>' +
        '<button type="button" class="toast-close" aria-label="إغلاق التنبيه"><i class="fa-solid fa-xmark"></i></button>' +
        '<span class="toast-progress" aria-hidden="true"></span>';
    const bar = el.querySelector(".toast-progress");
    if(bar) bar.style.animationDuration = duration + "ms";
    let timer = null;
    const dismiss = () => {
        if(el.classList.contains("toast-leaving")) return;
        el.classList.add("toast-leaving");
        setTimeout(()=>el.remove(), 320);
    };
    const start = () => { timer = setTimeout(dismiss, duration); };
    el.querySelector(".toast-close")?.addEventListener("click", dismiss);
    // إيقاف العدّ مؤقتًا أثناء تمرير المؤشر أو اللمس لقراءة التنبيه براحة
    el.addEventListener("mouseenter", ()=>{ clearTimeout(timer); el.classList.add("toast-paused"); });
    el.addEventListener("mouseleave", ()=>{ el.classList.remove("toast-paused"); start(); });
    container.appendChild(el);
    start();
};


/* ================= CUSTOMER ================= */

function noorGoogleLoginError(msg){
    const el=document.getElementById("noorGoogleLoginError");
    if(el){ el.textContent=msg||""; el.hidden=!msg; }
    if(msg) toast(msg,"error");
}
window.__noorGoogleHandlerReady=true;
window.signInWithGoogle=async function(){
    noorGoogleLoginError("");
    const btn=document.getElementById("noorGoogleLoginBtn");
    const label=btn?btn.querySelector(".noor-google-label"):null;
    const oldLabel=label?label.textContent:"";
    if(btn&&btn.disabled) return;
    if(btn){ btn.disabled=true; btn.classList.add("is-loading"); btn.setAttribute("aria-busy","true"); }
    if(label) label.textContent="جاري الدخول بجوجل…";
    try{
        /* بعد قفل حساب: لا اختصارات صامتة (علامة «مرة واحدة» ولا جلسة
           محفوظة)، لازم نافذة جوجل تفتح على اختيار الحساب عشان يقدر
           يختار حساب تاني والحساب المقفول ما يرجعش لوحده. */
        const forceAccountChooser=noorNeedsGoogleChooserAfterBlock();
        /* علامة «سجّل بجوجل مرة» على الجهاز تمنع فتح نافذة جوجل تاني
           نهائيًا، حتى لو الزر اتضغط من نسخة قديمة/مخزنة من الواجهة. */
        let googleOnce=null;
        try{ googleOnce=JSON.parse(localStorage.getItem("noor_google_once_v1")||"null"); }catch(_){}
        if(!forceAccountChooser&&googleOnce&&googleOnce.uid&&googleOnce.id){
            if(await noorIsDeletedAccount(googleOnce.id)){ await noorEnforceDeletedAccount(); return; }
            if(!customer||customer.id!==googleOnce.id){
                persistCustomer({id:googleOnce.id,uid:googleOnce.uid,name:googleOnce.name||customer?.name||"عميل متجر النور",email:googleOnce.email||customer?.email||"",photoURL:googleOnce.photoURL||customer?.photoURL||"",phone:customer?.phone||"",address:customer?.address||"",authProvider:"google",linkedCustomerIds:customer?.linkedCustomerIds||[],createdAt:googleOnce.at||Date.now()});
            }
            /* v443: علامة «مرة واحدة» لوحدها مش جلسة Firebase؛ لو الجلسة
               ضاعت (مسح جزئي/متصفح تاني) الدردشة كانت ترفض وتقول سجّل
               بجوجل وهو مسجّل. لو الجلسة عايشة نكمّل فورًا، ولو ضاعت
               نكمّل تحت لفتح جوجل مرة واحدة لاسترجاع الجلسة نفسها. */
            try{ await auth.authStateReady(); }catch(_){}
            if(auth.currentUser && !auth.currentUser.isAnonymous){
                document.getElementById("nameModal")?.classList.remove("show");
                try{ window.noorGateFinish(); }catch(_){}
                toast("أنت مسجّل بجوجل أصلاً. أهلاً " + (customer?.name||googleOnce.name||""));
                return;
            }
        }
        /* لو جلسة جوجل المحفوظة لسه شغالة، كمّل بيها على طول من غير ما
           نفتح نافذة جوجل تاني — التسجيل مرة واحدة بس. */
        try{ await auth.authStateReady(); }catch(_){}
        if(auth.currentUser && !auth.currentUser.isAnonymous){
            if(forceAccountChooser){
                /* جلسة قديمة (ممكن تكون الحساب المقفول نفسه): اخرج منها
                   الأول عشان نافذة الاختيار تبقى حقيقية. */
                try{ await signOut(auth); }catch(_){}
            }else{
                const savedExisting=await saveGoogleCustomer(auth.currentUser);
                if(!savedExisting) return;
                document.getElementById("nameModal")?.classList.remove("show");
                toast("أنت مسجّل بجوجل أصلاً. أهلاً " + (savedExisting?.name||""));
                return;
            }
        }
        await noorAuthPersistenceReady;
        let provider=googleProvider;
        if(forceAccountChooser){
            provider=new GoogleAuthProvider();
            provider.setCustomParameters({prompt:"select_account"});
        }
        let result;
        try{
            result=await signInWithPopup(auth,provider);
        }catch(popupError){
            /* متصفحات الموبايل (سامسونج إنترنت خصوصًا) ممكن تمنع النافذة
               المنبثقة، خصوصًا بعد خطوات تحقق قبل الفتح. ساعتها نكمّل
               بتحويل الصفحة كلها لجوجل بدل ما الزر يبقى ساكت، ونتيجة
               الرجوع بتتلقط تحت بـgetRedirectResult. */
            const code=popupError?.code||"";
            if(code==="auth/popup-blocked"||code==="auth/operation-not-supported-in-this-environment"||code==="auth/cancelled-popup-request"){
                if(label) label.textContent="بنفتح جوجل في نفس الصفحة…";
                toast("النافذة المنبثقة اتمنعت، بنفتح تسجيل جوجل في نفس الصفحة…");
                await signInWithRedirect(auth,provider);
                return;
            }
            throw popupError;
        }
        noorSessionMark();
        const saved=await saveGoogleCustomer(result.user);
        if(!saved) return;
        document.getElementById("nameModal")?.classList.remove("show");
        toast("تم تسجيل الدخول بحساب جوجل. أهلاً " + (saved?.name||""));
    }catch(error){
        console.error("Google sign-in failed",error);
        const code=error?.code||"";
        const msg=code==="auth/unauthorized-domain"?"تعذر تسجيل الدخول من هذا الرابط حاليًا. كلّم إدارة المتجر."
            :code==="auth/popup-closed-by-user"?"اتقفلت نافذة جوجل قبل ما التسجيل يكمّل. دوس «الدخول بجوجل» وحاول تاني."
            :code==="auth/network-request-failed"?"النت مش واصل دلوقتي. اتأكد من الاتصال ودوس «الدخول بجوجل» تاني."
            :code==="auth/too-many-requests"?"محاولات كتير ورا بعض. استنى دقيقة وحاول تاني."
            :"تعذر تسجيل الدخول بجوجل. دوس الزر وحاول مرة أخرى، ولو فضلت كده كلّم إدارة المتجر.";
        noorGoogleLoginError(msg);
    }finally{
        if(btn){ btn.disabled=false; btn.classList.remove("is-loading"); btn.removeAttribute("aria-busy"); }
        if(label) label.textContent=oldLabel||"الدخول بجوجل";
    }
};

/* v437: إكمال تسجيل جوجل لو رجعنا من تحويل الصفحة (بديل النافذة
   المنبثقة على سامسونج إنترنت). نفس حفظ الملف والـtombstone بتوع
   النافذة بالظبط، وأي خطأ بيظهر برسالة عربية واضحة مش صمت. */
(async function noorCompleteGoogleRedirect(){
    try{
        const result=await getRedirectResult(auth);
        if(!result||!result.user) return;
        noorSessionMark();
        const saved=await saveGoogleCustomer(result.user);
        if(!saved) return;
        document.getElementById("nameModal")?.classList.remove("show");
        toast("تم تسجيل الدخول بحساب جوجل. أهلاً " + (saved?.name||""));
    }catch(error){
        console.error("Google redirect sign-in failed",error);
        noorGoogleLoginError("تعذر إكمال تسجيل الدخول بجوجل بعد الرجوع. دوس «الدخول بجوجل» وحاول مرة أخرى.");
        try{ showEntryGate(); }catch(_){}
    }
})();

function createCustomerId(){

    return "customer_" +
        Date.now().toString(36) +
        "_" +
        Math.random().toString(36).slice(2,10);

}


async function verifyCustomerAllowed(showToast = true){
    if(!customer) return false;
    try{
        const customerSnapshot = await getDoc(doc(db,"customers",customer.id));
        const data = customerSnapshot.exists() ? customerSnapshot.data() : null;
        if(data && data.deleted===true && data.blocked===true){ await noorEnforceDeletedAccount(); return false; }
        const isBlocked = !!(data && data.blocked === true);
        if(isBlocked){
            localStorage.setItem(storeLocalKey("noor_customer_blocked"),"true");
            if(showToast) toast("تم تقييد حسابك من المتجر. تواصل مع خدمة العملاء للمراجعة.","error");
            return false;
        }
        localStorage.removeItem(storeLocalKey("noor_customer_blocked"));
        return true;
    }catch(error){
        console.warn("Unable to verify customer block state:",error);
        // عند انقطاع الاتصال لا نعتمد على حالة محلية قديمة كبديل عن التحقق من الخادم.
        if(localStorage.getItem(storeLocalKey("noor_customer_blocked")) === "true"){
            if(showToast) toast("لا يمكن التحقق من حالة حسابك الآن. حاول مرة أخرى عند عودة الاتصال.","error");
            return false;
        }
        return true;
    }
}

function watchCustomerBlockState(){
    if(!customer?.id) return;
    onSnapshot(doc(db,"customers",customer.id),snapshot=>{
        try{
            const data=snapshot.exists()?snapshot.data():{};
            window.__noorCustomerDoc=data;
            if(Array.isArray(data.complaintTickets)&&window.NoorChatAssistant&&window.NoorChatAssistant.syncComplaints)
                window.NoorChatAssistant.syncComplaints(data.complaintTickets);
            noorAdminTypingCheck(data);
        }catch(e){}
        const snapData = snapshot.exists() ? snapshot.data() : null;
        if(snapData && snapData.deleted===true && snapData.blocked===true){ noorEnforceDeletedAccount(); return; }
        const isBlocked = !!(snapData && snapData.blocked === true);
        if(isBlocked){
            const wasAlreadyBlocked = localStorage.getItem(storeLocalKey("noor_customer_blocked")) === "true";
            localStorage.setItem(storeLocalKey("noor_customer_blocked"),"true");
            if(!wasAlreadyBlocked) toast("تم تقييد حسابك من المتجر. لا يمكن إرسال طلبات أو رسائل أثناء الحظر.","error");
        }else{
            localStorage.removeItem(storeLocalKey("noor_customer_blocked"));
        }
    },error=>console.warn("Customer block status listener:",error));
}

function ensureCustomer(){

    if(localStorage.getItem(storeLocalKey("noor_customer_blocked")) === "true"){
        toast("حسابك محظور حاليًا من المتجر. تواصل مع الإدارة للمراجعة.","error");
        return false;
    }

    if(!customer || !(customer.authProvider==="google" || String(customer.id||"").startsWith("google_"))){
        /* v443: اللي سجّل بجوجل مرة هويته محفوظة على الجهاز؛ نرجّعها
           بدل ما نفتح بوابة جوجل تاني وهو مسجّل أصلاً. */
        try{
            const once=JSON.parse(localStorage.getItem("noor_google_once_v1")||"null");
            if(once&&once.uid&&once.id&&!localStorage.getItem("noor_signed_out_v1")){
                persistCustomer({id:once.id,uid:once.uid,name:once.name||"عميل متجر النور",email:once.email||"",photoURL:once.photoURL||"",phone:"",address:"",authProvider:"google",linkedCustomerIds:[],createdAt:once.at||Date.now()});
                return true;
            }
        }catch(_){}
        showEntryGate();
        return false;
    }

    return true;

}

function noorGateStoreName(){
    try{
        const t=String(document.title||"").split("|")[0].trim();
        if(t && t.indexOf("اختيار")<0) return t;
    }catch(_){}
    return "متجر النور";
}

function showEntryGate(options){
    const forceGate=!!(options&&options.force);
    /* حماية أخيرة: أي هوية/علامة جوجل محلية تقفل البوابة بدل عرضها.
       بعد قفل حساب (force) البوابة تظهر فورًا مهما كانت الهوية القديمة. */
    if(!forceGate) try{
        const once=JSON.parse(localStorage.getItem("noor_google_once_v1")||"null");
        if((customer&&(customer.authProvider==="google"||String(customer.id||"").startsWith("google_"))) || (once&&once.uid&&once.id)){
            if(!customer&&once) persistCustomer({id:once.id,uid:once.uid,name:once.name||"عميل متجر النور",email:once.email||"",photoURL:once.photoURL||"",phone:"",address:"",authProvider:"google",linkedCustomerIds:[],createdAt:once.at||Date.now()});
            window.noorGateFinish();
            return;
        }
    }catch(_){}
    const modal=document.getElementById("nameModal");
    if(!modal) return;
    const label=document.getElementById("nameModalTitle");
    if(label) label.textContent="أهلاً بك في "+noorGateStoreName();
    const box=document.getElementById("nameModalSignedIn");
    if(box) box.hidden=true;
    const guest=document.getElementById("nameModalGuest");
    if(guest) guest.hidden=false;
    const out=document.getElementById("nameModalSignOut");
    if(out) out.hidden=true;
    /* بعد قفل حساب: رسالة القفل ثابتة جوه البوابة وزر جوجل ظاهر فورًا
       من غير انتظار أنيميشن الدخول، والبوابة تقفل الشاشة كلها. */
    const afterBlock=noorNeedsGoogleChooserAfterBlock();
    const closedNotice=document.getElementById("nameModalClosedNotice");
    if(closedNotice) closedNotice.hidden=!afterBlock;
    modal.classList.toggle("noor-gate-immediate",afterBlock);
    if(afterBlock){
        try{
            window.__noorGateLocked=true;
            document.documentElement.setAttribute("data-noor-gate","ready");
        }catch(_){}
    }
    modal.classList.add("show");
    if(afterBlock){
        try{ setTimeout(()=>document.getElementById("noorGoogleLoginBtn")?.focus({preventScroll:true}),60); }catch(_){}
    }
    /* الأنيميشن والصوت وتركيز الاسم يبدأوا لحظة ظهور البوابة فعليًا:
       لو المقدمة لسه شغالة يفضلوا متجمدين، وحدث بدء الأنيميشن بعد انتهائها
       أو التخطي هو اللي يشغّل الصوت والتركيز بمزامنة مع البداية الجديدة. */
    let started=false;
    try{ started=window.noorStartLoginAnimation?.(false)===true; }catch(_){}
    if(!started&&modal.classList.contains("noor-login-anim-run")){
        const startedAt=Number(modal.dataset.noorLoginAnimStartedAt||0);
        try{ noorSyncLoginAnimationEffects(startedAt?Math.max(0,Date.now()-startedAt):0); }catch(_){}
    }
}

/* v361: إصلاح ذاتي لجهاز اتكسر قبل الإصلاح: هوية جوجل محلية من غير جلسة
   Firebase حقيقية (خرج صريحًا ونسخة قديمة رجّعته) ما ينفعش تفضل مقفولة
   البوابة والدردشة رافضة. authStateReady بيقرأ الجلسة المحلية، فغيابها
   يعني مفيش تسجيل دخول فعلي: نمسح الهوية اليتيمة ونعرض الدخول من جديد.
   عميل جوجل جلسته موجودة ما يتلمسش أبدًا — قاعدة مرة واحدة زي ما هي. */
async function noorHealOrphanGoogleIdentity(){
    try{
        if(!customer || !(customer.authProvider==="google" || String(customer.id||"").startsWith("google_"))) return false;
        /* v436: غياب جلسة Firebase لحظيًا (استرجاع بطيء، جلسة مجهولة من
           صفحة تانية على نفس النطاق، أو مسح جزئي لبيانات المتصفح) مش
           خروج صريح، فما نمسحش هوية جوجل ولا علامة «مرة واحدة» ولا
           نفتح البوابة. الخروج الصريح بس هو اللي يمسح (persistCustomer
           من زر الخروج)، والحساب المحذوف/المحظور من الإدارة يفضل
           مقفولًا بالـtombstone زي ما هو. */
        if(await noorIsDeletedAccount(customer.id)){ await noorEnforceDeletedAccount(); return true; }
        await noorAuthPersistenceReady;
        await auth.authStateReady();
        return false;
    }catch(_){ return false; }
}
window.noorHealOrphanGoogleIdentity=noorHealOrphanGoogleIdentity;

/* v422: الحساب كان بيبان للعميل من ذاكرة الجهاز حتى لو مستنده مش
   مكتوب في عملاء المتجر الحالي (حفظ أول مرة فشل، أو سجّل في متجر
   تاني والهوية المشتركة نقلته)، فصاحب المتجر يفتح صفحة العملاء
   ما يلاقيهوش. عند كل فتح بنتأكد إن مستنده موجود في متجره الحالي
   بحقول هوية بس (دمج، من غير ما نمس رصيد أو نقاط أو حظر). */
let noorCustomerDocEnsurePromise=null;
let noorCustomerDocEnsureDone="";
let noorCustomerDocEnsureTries=0;
async function noorEnsureCustomerDocInStore(){
    if(!customer?.id || !customer?.name || activeStoreId==="invalid") return false;
    if(await noorIsDeletedAccount(customer.id)){ await noorEnforceDeletedAccount(); return false; }
    const key=String(activeStoreId)+"|"+String(customer.id);
    if(noorCustomerDocEnsureDone===key) return true;
    if(noorCustomerDocEnsurePromise) return noorCustomerDocEnsurePromise;
    noorCustomerDocEnsurePromise=(async()=>{
        try{
            const cust=customer;
            try{ await auth.authStateReady(); }catch(_){}
            if(cust.authProvider==="anonymous" && typeof NOOR_GUEST_REST!=="undefined" && NOOR_GUEST_REST){
                await noorPrepareAnonymousCustomer(cust);
                if(activeStoreId!=="main"){
                    const rest=await noorRestAuth();
                    const anonFields={customerId:cust.id,storeId:activeStoreId,
                        uid:rest.uid,authProvider:"anonymous",lastSeen:new Date()};
                    if(cust.name&&!["عميل","عميل متجر النور","زائر"].includes(String(cust.name).trim()))anonFields.name=cust.name;
                    if(cust.phone){ anonFields.phone=cust.phone; anonFields.phoneNormalized=normalizePhone(cust.phone); }
                    if(cust.email)anonFields.email=cust.email;
                    await noorRestPatchCustomer(cust.id,anonFields,rest.token,"stores/"+encodeURIComponent(activeStoreId)+"/");
                }
            }else{
                let u=auth.currentUser;
                if(!u) u=await noorAnonSignIn();
                const fields={
                    customerId:cust.id,storeId:activeStoreId,
                    authProvider:cust.authProvider||(String(cust.id).startsWith("google_")?"google":"guest"),
                    lastSeen:serverTimestamp()
                };
                /* v425: اسم مؤقت ما يكتبش فوق اسم حقيقي محفوظ */
                if(cust.name&&!["عميل","عميل متجر النور","زائر"].includes(String(cust.name).trim()))fields.name=cust.name;
                if(cust.email) fields.email=cust.email;
                if(cust.phone){ fields.phone=cust.phone; fields.phoneNormalized=normalizePhone(cust.phone); }
                if(cust.photoURL) fields.photoURL=cust.photoURL;
                /* uid يتكتب بس لو جلسة الدخول الحالية هي صاحبة الهوية،
                   غير كده كتابته تبوّظ ملكية المستند عند القواعد. */
                if(u && cust.uid===u.uid) fields.uid=u.uid;
                else if(u && !u.isAnonymous && cust.id==="google_"+u.uid) fields.uid=u.uid;
                try{
                    await setDoc(doc(db,"customers",cust.id),fields,{merge:true});
                }catch(_){
                    const simpleFields={customerId:cust.id,lastSeen:serverTimestamp()};
                    if(fields.name)simpleFields.name=fields.name;
                    await setDoc(doc(db,"customers",cust.id),simpleFields,{merge:true});
                }
            }
            noorCustomerDocEnsureDone=key;
            noorCustomerDocEnsureTries=0;
            return true;
        }catch(e){
            console.warn("ensure customer doc",e&&(e.code||e.message));
            if(++noorCustomerDocEnsureTries<=3)
                setTimeout(()=>{ noorEnsureCustomerDocInStore().catch(()=>{}); },20000);
            return false;
        }finally{ noorCustomerDocEnsurePromise=null; }
    })();
    return noorCustomerDocEnsurePromise;
}
window.noorEnsureCustomerDocInStore=noorEnsureCustomerDocInStore;


/* افتح البوابة لو داخل جديد */
setTimeout(async function(){ try{ if(!customer) showEntryGate(); else if(!await noorHealOrphanGoogleIdentity()) noorEnsureCustomerDocInStore().catch(()=>{}); }catch(_){} }, window.__noorGateLocked ? 0 : 700);

window.noorGateStoreName=noorGateStoreName;

window.noorGateFinish=function(){
    if(!customer?.id || !customer?.name) return;
    window.__noorGateLocked=false;
    document.documentElement.removeAttribute("data-noor-gate");
    try{ document.getElementById("nameModal")?.classList.remove("show"); }catch(_){}
    try{ window.noorStopLoginAnimation?.(); }catch(_){}
    try{ if(typeof noorChoiceScheduleMotion==="function") noorChoiceScheduleMotion(); }catch(_){}
    try{ if(typeof applyCustomerToUI==="function") applyCustomerToUI(); }catch(_){}
    try{ renderCart(); updateProductCardControls(); }catch(_){}
    try{ if(typeof window.noorSchedulePushPrompt==="function")window.noorSchedulePushPrompt(350,true); }catch(_){}
    /* الأنيميشن اتعرض خلاص في بداية الزيارة قبل خطوة الاسم/التسجيل،
       فبنعلّم الجلسة إنه خلص وبنكمل لاختيار المتاجر/المنتجات على طول
       من غير إعادة تشغيله ولا إعادة تحميل الصفحة. */
    /* ملف عميل جوجل يتبنى في متجره الحالي من أول لحظة */
    try{ noorEnsureCustomerDocInStore().catch(function(){}); }catch(_){}
    try{
        ["noor_vintro","docen_vintro"].forEach(function(k){
            sessionStorage.setItem(k+"_visit","1");
            sessionStorage.setItem(k+"_done","1");
            sessionStorage.removeItem(k+"_force");
        });
    }catch(_){}
};

/* ================= أصوات التنبيه (WebAudio، بلا ملفات) =================
   صوت إرسال خفيف، وصوت وصول مختلف، وصوت تذكير. لا صوت قبل أول تفاعل،
   ولا تكرار لنفس الإشعار، وكتم/تشغيل محفوظ عند العميل. */
const NOOR_SOUND_PREF_KEY="noor_sound_enabled_v1";
const NOOR_SOUND_PLAYED_KEY="noor_sound_played_v1";
let noorAudioCtx=null, noorAudioUnlocked=false;
function noorSoundsEnabled(){
    try{ if(window.__noorChat && window.__noorChat.sound===false) return false; }catch(e){}
    try{ return localStorage.getItem(NOOR_SOUND_PREF_KEY)!=="0"; }catch(e){ return true; }
}
function noorSoundPlayedSet(){
    try{ const a=JSON.parse(localStorage.getItem(NOOR_SOUND_PLAYED_KEY)||"[]"); return new Set(Array.isArray(a)?a:[]); }catch(e){ return new Set(); }
}
function noorSoundMarkPlayed(key){
    if(!key) return;
    try{ const set=noorSoundPlayedSet(); set.add(String(key));
        localStorage.setItem(NOOR_SOUND_PLAYED_KEY,JSON.stringify([...set].slice(-300))); }catch(e){}
}
function noorAudioEnsure(){
    if(!noorAudioUnlocked) return null;
    try{
        if(!noorAudioCtx){
            const AC=window.AudioContext||window.webkitAudioContext;
            if(!AC) return null;
            noorAudioCtx=new AC();
        }
        if(noorAudioCtx.state==="suspended") noorAudioCtx.resume().catch(function(){});
        return noorAudioCtx;
    }catch(e){ return null; }
}
(function noorAudioUnlockBoot(){
    const unlock=function(){ noorAudioUnlocked=true; noorAudioEnsure(); try{ noorLoginSoundOnUnlock(); }catch(_){} };
    document.addEventListener("pointerdown",unlock,{passive:true});
    document.addEventListener("keydown",unlock);
    document.addEventListener("touchstart",unlock,{passive:true});
})();
function noorTone(ctx,freq,start,dur,vol){
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type="sine"; osc.frequency.setValueAtTime(freq,start);
    gain.gain.setValueAtTime(0.0001,start);
    gain.gain.exponentialRampToValueAtTime(vol,start+0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001,start+dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(start); osc.stop(start+dur+0.05);
}
/* kind: send | receive | reminder | lamp | glow ; dedupeKey يمنع تكرار صوت نفس الإشعار */
function noorPlaySound(kind,dedupeKey){
    try{
        if(!noorSoundsEnabled()) return false;
        if(dedupeKey && noorSoundPlayedSet().has(String(dedupeKey))) return false;
        const ctx=noorAudioEnsure(); if(!ctx) return false;
        const t=ctx.currentTime+0.01;
        if(kind==="lamp"){ noorTone(ctx,1568,t,0.06,0.035); noorTone(ctx,2093,t+0.05,0.10,0.03); noorTone(ctx,392,t+0.02,0.38,0.016); }
        else if(kind==="glow"){ noorTone(ctx,784,t,0.16,0.032); noorTone(ctx,1175,t+0.11,0.18,0.03); noorTone(ctx,1568,t+0.22,0.26,0.026); }
        else if(kind==="send"){ noorTone(ctx,880,t,0.09,0.05); noorTone(ctx,1318,t+0.07,0.12,0.045); }
        else if(kind==="reminder"){ noorTone(ctx,523,t,0.14,0.06); noorTone(ctx,659,t+0.13,0.14,0.06); noorTone(ctx,784,t+0.26,0.2,0.06); }
        else { noorTone(ctx,659,t,0.13,0.06); noorTone(ctx,988,t+0.12,0.18,0.055); }
        if(dedupeKey) noorSoundMarkPlayed(dedupeKey);
        return true;
    }catch(e){ return false; }
}
window.noorPlaySound=noorPlaySound;
function noorSyncSoundButtons(){
    const on=noorSoundsEnabled();
    document.querySelectorAll(".noor-sound-toggle").forEach(function(btn){
        btn.innerHTML='<i class="fa-solid '+(on?"fa-volume-high":"fa-volume-xmark")+'"></i>';
        btn.title=on?"كتم أصوات التنبيه":"تشغيل أصوات التنبيه";
        btn.setAttribute("aria-label",btn.title);
        btn.setAttribute("aria-pressed",on?"true":"false");
    });
}
window.noorToggleSounds=function(){
    const next=!noorSoundsEnabled();
    try{ localStorage.setItem(NOOR_SOUND_PREF_KEY,next?"1":"0"); }catch(e){}
    noorSyncSoundButtons();
    if(next){ noorAudioUnlocked=true; noorPlaySound("receive"); }
    toast(next?"أصوات التنبيه شغالة 🔊":"أصوات التنبيه مكتومة 🔇");
};
/* صوت شاشة الدخول: نقرة اشتعال المصباح عند 2.8ث وهمهمة لمعة عند اكتمال زر
   المتابعة 9.8ث، مرة واحدة لكل فتح، بلا ملفات خارجية. يحترم كتم الصوت وإعداد
   صوت المتجر وتوفير النت وتقليل الحركة. المتصفح يمنع الصوت قبل أول تفاعل،
   فلو فات الموعد بلا تفاعل يُشغَّل الصوت المستحق عند أول لمس/ضغط والبوابة مفتوحة. */
let noorLoginSoundState=null;
function noorLoginGateOpen(){ try{ return document.getElementById("nameModal")?.classList.contains("show")===true; }catch(_){ return false; } }
function noorScheduleLoginSounds(elapsedMs){
    const elapsed=Math.max(0,Number(elapsedMs)||0);
    if(noorLoginSoundState?.timers) noorLoginSoundState.timers.forEach(clearTimeout);
    const st={startedAt:Date.now()-elapsed,lampPlayed:false,glowPlayed:false,timers:[]};
    noorLoginSoundState=st;
    try{
        if(document.documentElement.classList.contains("noor-low-net")) return;
        if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    }catch(_){}
    st.timers.push(setTimeout(function(){ if(noorLoginSoundState===st && noorLoginGateOpen() && noorPlaySound("lamp")) st.lampPlayed=true; },Math.max(0,2800-elapsed)));
    st.timers.push(setTimeout(function(){ if(noorLoginSoundState===st && noorLoginGateOpen() && noorPlaySound("glow")) st.glowPlayed=true; },Math.max(0,9800-elapsed)));
}
function noorLoginSoundOnUnlock(){
    const st=noorLoginSoundState; if(!st || !noorLoginGateOpen()) return;
    try{
        if(document.documentElement.classList.contains("noor-low-net")) return;
        if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    }catch(_){}
    const elapsed=Date.now()-st.startedAt;
    if(elapsed>=2800 && elapsed<13000 && !st.lampPlayed && noorPlaySound("lamp")) st.lampPlayed=true;
    if(elapsed>=9800 && elapsed<13000 && !st.glowPlayed){ setTimeout(function(){ if(noorLoginSoundState===st && noorLoginGateOpen() && noorPlaySound("glow")) st.glowPlayed=true; },350); }
}
/* مزامنة الصوت وتركيز الاسم مع بداية الأنيميشن الفعلية بعد المقدمة/التخطي */
let noorLoginFocusTimer=null;
function noorSyncLoginAnimationEffects(elapsedMs){
    const elapsed=Math.max(0,Number(elapsedMs)||0);
    try{ noorScheduleLoginSounds(elapsed); }catch(_){}
    if(noorLoginFocusTimer) clearTimeout(noorLoginFocusTimer);
    const reduced=document.documentElement.classList.contains("noor-low-net")||matchMedia("(prefers-reduced-motion: reduce)").matches;
    const focusDelay=reduced?250:Math.max(0,7400-elapsed);
    noorLoginFocusTimer=setTimeout(function(){ try{ if(noorLoginGateOpen()) document.getElementById("noorGoogleLoginBtn")?.focus(); }catch(_){} },focusDelay);
}
document.addEventListener("noor-login-animation-start",function(){ noorSyncLoginAnimationEffects(0); });
window.__noorSoundTest={enabled:noorSoundsEnabled,played:noorSoundPlayedSet,play:noorPlaySound,loginState:function(){ return noorLoginSoundState; },scheduleLogin:noorScheduleLoginSounds};

/* ================= مرحلة 2: حضور الموظف + Push =================
   الحضور: الإدارة تكتب chatPresence في settings/store وadminTypingAt على مستند العميل.
   Push: FCM من جهة العميل، متدهور بأمان لحد ما تتفعل شهادة Web Push (VAPID)
   وتتحط قيمتها العامة في settings/store.fcmVapidKey. لا أسرار في الكود. */
function noorAdminPresenceFresh(){
    try{
        const p=window.__noorAdminPresence||{};
        return p.online===true && (Date.now()-Number(p.lastSeenAt||0))<150000;
    }catch(e){ return false; }
}
function noorAdminTypingCheck(data){
    try{
        const at=Number((data&&data.adminTypingAt)||0);
        const typing=at>0 && (Date.now()-at)<7000;
        if(typing && !window.__noorAdminTypingShown){
            window.__noorAdminTypingShown=true;
            window.__noorTypingLabel="الموظف بيكتب";
            noorWaTyping(true);
            setTimeout(function(){ window.__noorAdminTypingShown=false; try{noorWaTyping(false);}catch(e){} },6500);
        }
    }catch(e){}
}
/* ===== إشعارات Push (v418: العرض والتسجيل على عامل المتجر) =====
   v414 مسحت النظام القديم ونقلت التسجيل لعامل Firebase
   في نطاق فرعي، فالتوكنات القديمة فضلت توصل لعامل
   المتجر اللي ما عادش عنده معالج عرض، والإرسال يقول
   ناجح والتليفونات ما يظهرش عليها حاجة. v418 رجّعت
   التسجيل والعرض لعامل المتجر الرئيسي (اللي اشتغل
   لحد ١٨ ديسمبر) مع إبقاء عامل Firebase للتوكنات اللي
   اتسجلت في نطاقه، ومنع تكرار بالوسم بين العاملين.
   مفيش حذف اشتراكات ولا تجديد قسري ولا مفاتيح من
   الإعدادات: مفتاح VAPID العام واحد ثابت هنا، والتوكن
   يتحفظ في مستند العميل مع علامة hasPushToken وحقول
   الربط (وبشكل بسيط احتياطي لو القواعد رفضت)،
   والإرسال data-only من الـWorker وGitHub زي ما هو. */
const NOOR_PUSH_VAPID_KEY="BOvK2oexjxBtndV92C7K8Ftr2kzt5BAZwrMfy3aIJV4W3dgyLXmZKblTXEcLWS0foJiiX133qwjQpVUJyqucus8";
/* v430: متصفح سامسونج (Samsung Internet) مش مدعوم من Firebase
   Cloud Messaging أصلًا: isSupported() بترجع false، وgetToken
   إما يفشل أو يرجع اشتراك FCM ما يقدرش يوصّل له، فالإرسال كان
   يقول «وصل لجهاز واحد» (الكمبيوتر) والتليفون ما يظهرش عليه
   حاجة. الحل: Web Push القياسي (RFC 8030/8291) على عامل المتجر
   الرئيسي نفسه (sw.js عنده معالج push بيعرض الحمولة)، بمفتاح
   VAPID خاص بينا. المفتاح العام هنا بس؛ الخاص في أسرار GitHub
   Actions وCloudflare Worker ومش في الكود أبدًا. الاشتراك بيتحفظ
   في webPushSubscriptions في نفس مستند العميل اللي بيتحفظ فيه
   توكن FCM، والمرسِل بيبعت للاتنين. */
const NOOR_WEBPUSH_VAPID_PUBLIC_KEY="BLjGBIBRh01AHwVbPQoz6LFYmUvYAe6RBPHDiF5e1trrJVDydxe4DxkvizmIV_Q0y3hLLLDuLpFg16YXsynAsSA";
function noorIsSamsungInternet(){
    try{ return /SamsungBrowser\//.test(String(navigator.userAgent||"")); }catch(e){ return false; }
}
/* v430: سفاري كمان مالوش FCM (آيفون وماك)، فبيروح لنفس طريق
   Web Push القياسي. متصفحات آيفون التانية (Chrome/Firefox على
   iOS) كلها WebKit من جوه وبتحمل علامة Safari في الـUA، فبتتغطى
   بنفس الكشف. */
function noorIsSafari(){
    try{
        const ua=String(navigator.userAgent||"");
        return /Safari\//.test(ua)&&!/Chrome\/|Chromium|Edg\/|OPR\/|SamsungBrowser\//.test(ua);
    }catch(e){ return false; }
}
function noorNeedsStandardWebPush(){
    return noorIsSamsungInternet()||noorIsSafari();
}
function noorIsIos(){
    try{
        const ua=String(navigator.userAgent||"");
        return /iPhone|iPad|iPod/.test(ua)||
            (/Macintosh/.test(ua)&&Number(navigator.maxTouchPoints||0)>1);
    }catch(e){ return false; }
}
function noorIsStandalonePwa(){
    try{
        return (window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||
            navigator.standalone===true;
    }catch(e){ return false; }
}
function noorWebPushBrowserLabel(){
    const ua=String((navigator&&navigator.userAgent)||"");
    if(/SamsungBrowser\//.test(ua))return "samsung-internet";
    if(noorIsIos())return "safari-ios";
    if(/Safari\//.test(ua)&&!/Chrome\/|Chromium|Edg\/|OPR\//.test(ua))return "safari-macos";
    if(/Edg\//.test(ua))return "edge";
    if(/Firefox\//.test(ua))return "firefox";
    if(/Chrome\//.test(ua))return "chrome";
    return "web";
}
function noorUrlBase64ToUint8Array(base64String){
    const padding="=".repeat((4-base64String.length%4)%4);
    const base64=(base64String+padding).replace(/-/g,"+").replace(/_/g,"/");
    const raw=atob(base64);
    const out=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
    return out;
}
async function noorEnableWebPushOnce(btn,opts,done){
    const silent=!!opts.silent;
    const mainReg=await navigator.serviceWorker.register(
        new URL("./sw.js",import.meta.url).href,
        {scope:new URL("./",import.meta.url).href,updateViaCache:"none"});
    try{ await mainReg.update(); }catch(e){}
    for(let i=0;i<50&&mainReg&&!mainReg.active;i++)
        await new Promise(function(r){ setTimeout(r,200); });
    let sub=await mainReg.pushManager.getSubscription().catch(function(){ return null; });
    if(sub){
        /* اشتراك قديم بمفتاح VAPID مختلف (مثلًا اشتراك FCM على نفس
           العامل) ما ينفعش نعيد استخدامه للإرسال القياسي: نلغيه
           ونشترك من جديد بمفتاحنا. */
        try{
            const oldKey=sub.options&&sub.options.applicationServerKey
                ?new Uint8Array(sub.options.applicationServerKey):null;
            const ourKey=noorUrlBase64ToUint8Array(NOOR_WEBPUSH_VAPID_PUBLIC_KEY);
            const sameKey=!!oldKey&&oldKey.length===ourKey.length&&oldKey.every(function(b,i){ return b===ourKey[i]; });
            if(!sameKey){ await sub.unsubscribe().catch(function(){}); sub=null; }
        }catch(e){}
    }
    if(!sub)
        sub=await mainReg.pushManager.subscribe({
            userVisibleOnly:true,
            applicationServerKey:noorUrlBase64ToUint8Array(NOOR_WEBPUSH_VAPID_PUBLIC_KEY)
        });
    const subJson=sub&&sub.toJSON?sub.toJSON():null;
    const endpoint=String((subJson&&subJson.endpoint)||(sub&&sub.endpoint)||"");
    const p256dh=String((subJson&&subJson.keys&&subJson.keys.p256dh)||"");
    const authKey=String((subJson&&subJson.keys&&subJson.keys.auth)||"");
    if(!endpoint||!p256dh||!authKey)
        return done("المتصفح ما رجّعش اشتراك إشعارات كامل لجهازك. جرّب تاني",false,{reason:"no-subscription",permission:"granted"});
    const user=await noorPushAuthUser();
    if(!user)return done("إذن الإشعارات اتوافق عليه، بس جلسة حسابك لسه ما رجعتش. حدّث الصفحة وهتتسجل تلقائيًا",false,{reason:"auth-not-ready",permission:"granted"});
    const entry={endpoint:endpoint,keys:{p256dh:p256dh,auth:authKey},
        browser:noorWebPushBrowserLabel(),updatedAtMs:Date.now()};
    const saveDoc=async function(docId,storeId){
        const ref=storeId==="main"?firestoreDoc(db,"customers",docId):firestoreDoc(db,"stores",storeId,"customers",docId);
        const snap=await getDoc(ref).catch(function(){ return null; });
        const existing=(snap&&snap.exists()&&Array.isArray(snap.data().webPushSubscriptions))?snap.data().webPushSubscriptions:[];
        const subs=[...existing.filter(function(x){
            return x&&typeof x.endpoint==="string"&&x.endpoint&&x.endpoint!==endpoint&&
                x.keys&&typeof x.keys.p256dh==="string"&&typeof x.keys.auth==="string";
        }),entry].slice(-5);
        const ownDocId=user.isAnonymous?user.uid:("google_"+user.uid);
        const linked=[...new Set([
            ...(snap&&snap.exists()&&Array.isArray(snap.data().linkedCustomerIds)?snap.data().linkedCustomerIds:[]),
            customer.id,ownDocId,docId
        ].filter(Boolean).map(String))];
        const writeDoc=async function(fields){
            if(user.isAnonymous&&typeof NOOR_GUEST_REST!=="undefined"&&NOOR_GUEST_REST){
                const prefix=storeId==="main"?"":("stores/"+encodeURIComponent(storeId)+"/");
                await noorRestPatchCustomer(docId,fields,await user.getIdToken(),prefix);
            }else{
                await setDoc(ref,fields,{merge:true});
            }
        };
        const identityFields={};
        if(customer.name&&!["عميل","عميل متجر النور","زائر"].includes(String(customer.name).trim()))identityFields.name=customer.name;
        if(customer.email)identityFields.email=customer.email;
        if(customer.phone)identityFields.phone=customer.phone;
        const pushAt=function(){ return user.isAnonymous&&typeof NOOR_GUEST_REST!=="undefined"&&NOOR_GUEST_REST?new Date():serverTimestamp(); };
        /* نفس تدرج محاولات حفظ توكن FCM: الشكل الكامل الأول
           (hasPushToken عشان استعلام المرسِل يلقط الجهاز)، ولو
           القواعد رفضت حقلًا زيادة نرجع للأبسط. */
        const attempts=[
            {...identityFields,webPushSubscriptions:subs,hasPushToken:true,hasWebPush:true,
             pushEnabledAt:pushAt(),pushEnabledAtMs:Date.now(),
             customerId:String(customer.id),uid:user.uid,linkedCustomerIds:linked},
            {...identityFields,webPushSubscriptions:subs,hasPushToken:true,
             pushEnabledAt:pushAt(),customerId:String(customer.id),uid:user.uid,linkedCustomerIds:linked},
            {webPushSubscriptions:subs,pushEnabledAt:pushAt(),customerId:String(docId)},
            {webPushSubscriptions:subs,pushEnabledAt:pushAt()}
        ];
        let lastSaveError=null;
        for(let i=0;i<attempts.length;i++){
            try{ await writeDoc(attempts[i]); lastSaveError=null; break; }
            catch(writeError){
                lastSaveError=writeError;
                const denied=/PERMISSION_DENIED|permission-denied|permission_denied|insufficient permissions/i
                    .test(String((writeError&&writeError.code)||"")+" "+String((writeError&&writeError.message)||""));
                if(!denied||i===attempts.length-1)throw writeError;
            }
        }
        if(lastSaveError)throw lastSaveError;
        try{
            const verify=await getDoc(ref);
            const saved=(verify&&verify.exists()&&Array.isArray(verify.data().webPushSubscriptions))?verify.data().webPushSubscriptions:[];
            if(verify&&verify.exists()&&!saved.some(function(x){ return x&&x.endpoint===endpoint; }))
                throw new Error("webpush-save-not-verified");
        }catch(verifyError){
            if(String(verifyError&&verifyError.message)==="webpush-save-not-verified")throw verifyError;
        }
    };
    const savedMark=String(activeStoreId)+"|"+String(customer.id)+"|"+endpoint;
    const lastSaved=Number(localStorage.getItem("noor_webpush_saved_at_v430")||0);
    let needsSave=!(silent&&localStorage.getItem("noor_webpush_saved_mark_v430")===savedMark&&
        Date.now()-lastSaved<12*3600*1000);
    if(!needsSave){
        try{
            const checkRef=activeStoreId==="main"?firestoreDoc(db,"customers",customer.id):firestoreDoc(db,"stores",activeStoreId,"customers",customer.id);
            const checkSnap=await getDoc(checkRef);
            const checkSubs=(checkSnap&&checkSnap.exists()&&Array.isArray(checkSnap.data().webPushSubscriptions))?checkSnap.data().webPushSubscriptions:[];
            if(!checkSubs.some(function(x){ return x&&x.endpoint===endpoint; }))needsSave=true;
        }catch(e){ needsSave=true; }
    }
    let mainSaved=activeStoreId==="main";
    if(needsSave){
        try{ await saveDoc(customer.id,activeStoreId); }
        catch(saveError){
            const ownDocId=user.isAnonymous?user.uid:("google_"+user.uid);
            if(ownDocId===customer.id)throw saveError;
            await saveDoc(ownDocId,activeStoreId);
        }
        if(activeStoreId!=="main"){
            try{ await saveDoc(customer.id,"main"); mainSaved=true; }
            catch(_){
                try{ await saveDoc(user.isAnonymous?user.uid:("google_"+user.uid),"main"); mainSaved=true; }
                catch(__){ mainSaved=false; }
            }
        }
        try{
            localStorage.setItem("noor_webpush_endpoint",endpoint);
            localStorage.setItem("noor_webpush_saved_mark_v430",savedMark);
            localStorage.setItem("noor_webpush_saved_at_v430",String(Date.now()));
        }catch(e){}
    }
    if(opts.verifyDisplay){
        const reg=await navigator.serviceWorker.ready;
        const displayTag="noor-display-test-"+Date.now();
        try{
            await reg.showNotification("متجر النور • تجربة إشعارات",{
                body:"لو شفت الإشعار ده بره المتجر، جهازك جاهز يستقبل إشعاراتنا 🔔",
                icon:"./notification-icon-192.png",tag:displayTag,data:{url:"./index.html"}
            });
            const shown=await reg.getNotifications({tag:displayTag}).catch(function(){ return []; });
            if(!shown||!shown.length)
                return done("جهازك اتسجل، بس التليفون بلع إشعار التجربة. امسح أيقونة المتجر المثبتة من الشاشة، وافتح المتجر من المتصفح ودوس الجرس تاني",false,{reason:"display-swallowed",permission:"granted",registered:true,mainSaved:mainSaved,webPush:true});
        }catch(displayError){
            return done("جهازك اتسجل، بس التليفون أو المتصفح منع عرض الإشعار. فعّل إشعارات المتصفح والمتجر من إعدادات التليفون",false,{reason:"display-blocked",permission:"granted",registered:true,mainSaved:mainSaved,webPush:true});
        }
        return done(mainSaved?"جهازك اتسجل واتبعت إشعار تجربة لشريط التليفون 🔔":"جهازك اتسجل في المتجر ده واتبعت إشعار تجربة، بس حفظه في المتجر الرئيسي ما كملش",true,{permission:"granted",registered:true,displayTest:"sent",mainSaved:mainSaved,webPush:true});
    }
    return done("اتفعّلت إشعارات الجهاز على تليفونك 🔔",true,{permission:"granted",registered:true,mainSaved:mainSaved,webPush:true});
}
async function noorPushDeviceHash(){
    try{
        const token=String(localStorage.getItem("noor_fcm_token")||"");
        if(!token||!crypto||!crypto.subtle)return "";
        const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
        return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
    }catch(e){ return ""; }
}
/* الدايرة الحمرا على «سماح» (طلب أحمد): نافذة المتصفح الأصلية
   ما ينفعش يترسم عليها، فالدايرة في الصفحة بتشاور على مكانها
   وبتتشال فورًا أول ما العميل يضغط سماح أو إلغاء. */
let noorPushGuideSeq=0;
function noorPushPromptGuideHide(seq){
    try{
        const el=document.getElementById("noorPushPromptGuide");
        if(el&&(!seq||el.dataset.seq===String(seq)))el.remove();
    }catch(e){}
}
function noorPushPromptGuideShow(){
    const seq=++noorPushGuideSeq;
    try{
        noorPushPromptGuideHide();
        if(!document.getElementById("noorPushPromptGuideStyle")){
            const st=document.createElement("style");
            st.id="noorPushPromptGuideStyle";
            st.textContent=
            "#noorPushPromptGuide{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483000;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:8px;font-family:inherit}"+
            "#noorPushPromptGuide .noor-guide-ring{width:76px;height:76px;border:5px solid #e11d2e;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#e11d2e;font-size:38px;font-weight:900;line-height:1;background:rgba(255,255,255,.82);box-shadow:0 0 0 0 rgba(225,29,46,.55);animation:noorGuidePulse 1s ease-out infinite}"+
            "#noorPushPromptGuide .noor-guide-arrow{animation:noorGuideBounce .7s ease-in-out infinite alternate}"+
            "#noorPushPromptGuide .noor-guide-label{background:#e11d2e;color:#fff;font-size:16px;font-weight:800;padding:7px 16px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.35);white-space:nowrap}"+
            "@keyframes noorGuidePulse{0%{box-shadow:0 0 0 0 rgba(225,29,46,.55)}100%{box-shadow:0 0 0 26px rgba(225,29,46,0)}}"+
            "@keyframes noorGuideBounce{from{transform:translateY(4px)}to{transform:translateY(-6px)}}"+
            "@media (min-width:700px){#noorPushPromptGuide{left:96px;transform:none}}"+
            "@media (prefers-reduced-motion:reduce){#noorPushPromptGuide .noor-guide-ring,#noorPushPromptGuide .noor-guide-arrow{animation:none}}";
            document.head.appendChild(st);
        }
        const el=document.createElement("div");
        el.id="noorPushPromptGuide";
        el.dataset.seq=String(seq);
        el.setAttribute("aria-hidden","true");
        el.innerHTML='<div class="noor-guide-ring"><span class="noor-guide-arrow">⬆</span></div><div class="noor-guide-label">دوس «سماح» هنا فوق</div>';
        document.body.appendChild(el);
        setTimeout(function(){ noorPushPromptGuideHide(seq); },25000);
    }catch(e){}
    return seq;
}
function noorRequestNotificationPermission(){
    if(!("Notification" in window)||Notification.permission!=="default")
        return Notification.requestPermission();
    const seq=noorPushPromptGuideShow();
    let asked;
    try{ asked=Notification.requestPermission(); }
    catch(e){ noorPushPromptGuideHide(seq); throw e; }
    return Promise.resolve(asked).then(function(perm){
        noorPushPromptGuideHide(seq);
        return perm;
    },function(err){
        noorPushPromptGuideHide(seq);
        throw err;
    });
}
async function noorPushAuthUser(){
    try{ await auth.authStateReady(); }catch(e){}
    if(customer&&customer.authProvider==="google"){
        for(let i=0;i<15&&(!auth.currentUser||auth.currentUser.isAnonymous);i++)
            await new Promise(r=>setTimeout(r,200));
        if(auth.currentUser)return auth.currentUser;
    }
    if(auth.currentUser)return auth.currentUser;
    return noorAnonSignIn();
}
window.noorEnablePush=function(btn,opts){
    if(window.__noorPushEnabling)return window.__noorPushEnabling;
    const run=noorEnablePushOnce(btn,opts||{});
    window.__noorPushEnabling=run;
    const clear=function(){ if(window.__noorPushEnabling===run)window.__noorPushEnabling=null; };
    run.then(clear,clear);
    return run;
};
async function noorEnablePushOnce(btn,opts){
    const silent=!!opts.silent;
    const done=function(msg,ok,extra){
        try{ if(btn)btn.disabled=false; }catch(e){}
        if(!silent&&msg)toast(msg,ok?"success":"error");
        return Object.assign({ok:!!ok,message:msg||""},extra||{});
    };
    try{
        if(btn)btn.disabled=true;
        /* v430: آيفون/آيباد: Web Push بيشتغل بس من نسخة المتجر
           المثبتة على الشاشة الرئيسية (iOS 16.4+)، وفي تبويب
           سفاري العادي PushManager مش متاح أصلًا. نقول الخطوات
           بوضوح بدل رسالة «المتصفح لا يدعم» العامة. */
        if(noorIsIos()&&!noorIsStandalonePwa())
            return done("على آيفون، الإشعارات بتشتغل بس من أيقونة المتجر على الشاشة الرئيسية: دوس زر المشاركة في سفاري، اختار «إضافة إلى الشاشة الرئيسية»، وبعدين افتح المتجر من الأيقونة وفعّل الإشعارات من هناك",false,{reason:"ios-not-standalone"});
        if(!window.isSecureContext||!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window))
            return done("المتصفح ده لا يدعم إشعارات الجهاز. افتح المتجر في Chrome، ولو آيفون ضيف المتجر للشاشة الرئيسية وافتحه منها",false,{reason:"unsupported"});
        if(!customer||!customer.id)
            return done("ادخل المتجر باسمك الأول عشان نربط الإشعارات بجهازك",false,{reason:"no-customer"});
        if(silent&&Notification.permission!=="granted")
            return done("",false,{reason:Notification.permission,permission:Notification.permission});
        const perm=await noorRequestNotificationPermission();
        if(perm!=="granted")
            return done(perm==="denied"?"إشعارات المتجر مقفولة من إعدادات المتصفح ده":"لازم توافق على إذن الإشعارات من المتصفح عشان توصلك",false,{reason:perm,permission:perm});
        /* v430: سامسونج وسفاري مالهمش FCM، فالتسجيل القياسي على
           طول من غير ما نجرّب getToken ونضيّع وقت أو نطلع
           باشتراك ميت. */
        if(noorNeedsStandardWebPush())
            return noorEnableWebPushOnce(btn,opts,done);
        const mod=await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging.js");
        /* v429: فحص isSupported بتاع Firebase بيقول «مش مدعوم» على
           متصفحات تليفون عندها PushManager شغال فعلًا (زي سامسونج)،
           فكان التسجيل بيقف قبل ما يطلب توكن أصلًا، والجهاز ما
           يتحفظش، والإرسال يوصل لجهاز واحد (الكمبيوتر) والتليفون
           لا. ما نوقفش على الفحص: نجرّب getToken نفسه، ولو فشل
           فعلًا يبان السبب. */
        let fcmSupported=true;
        try{ if(mod.isSupported)fcmSupported=await mod.isSupported(); }catch(e){ fcmSupported=false; }
        /* v430: لو Firebase قال «مش مدعوم» بجد، Web Push القياسي
           هو الطريق، بدل تجاهل الفحص وتسجيل اشتراك ما بيوصلش. */
        if(!fcmSupported)
            return noorEnableWebPushOnce(btn,opts,done);
        const messaging=mod.getMessaging(app);
        /* v418: التسجيل رجع لعامل المتجر الرئيسي (sw.js،
           نطاق ./) اللي كان بيعرض الإشعارات بره التليفونات
           فعلًا لحد ١٨ ديسمبر. v414 نقلته لعامل Firebase في
           نطاق فرعي وشالت معالج العرض من sw.js، فاللي ما
           أعادش التسجيل فضل توكنه القديم يتبعت له ويوصل
           لعامل ما بيعرضش، واللي أعاد التسجيل وقع في
           failed-service-worker-registration لحد v417.
           العناوين بتتبني من مكان app-main.js نفسه فدايمًا
           جوه مجلد المتجر. لو تسجيل العامل الرئيسي وقع
           لأي سبب، بنرجع لعامل Firebase بتاع v417 كبديل،
           ومعالج العرض موجود في العاملين. ملحوظة SDK:
           تبديل نطاق التسجيل بيحذف توكن النطاق اللي قبله
           عند FCM، فالتوكن السابق يتشال من القائمة وقت
           الحفظ زي ما هو، والميت بيتنضف من المرسِل. */
        const waitPushActive=async function(reg){
            for(let i=0;i<50&&reg&&!reg.active;i++)
                await new Promise(function(r){ setTimeout(r,200); });
            return reg;
        };
        const registerMainSw=async function(){
            const reg=await navigator.serviceWorker.register(
                new URL("./sw.js",import.meta.url).href,
                {scope:new URL("./",import.meta.url).href,updateViaCache:"none"});
            try{ await reg.update(); }catch(e){}
            return waitPushActive(reg);
        };
        const registerFirebaseSw=async function(fresh){
            const pushScope=new URL("./firebase-cloud-messaging-push-scope",import.meta.url).href;
            if(fresh){
                const stale=await navigator.serviceWorker.getRegistration(pushScope).catch(function(){ return null; });
                if(stale)await stale.unregister().catch(function(){});
            }
            const reg=await navigator.serviceWorker.register(
                new URL("./firebase-messaging-sw.js?v=429",import.meta.url).href,
                {scope:pushScope,updateViaCache:"none"});
            return waitPushActive(reg);
        };
        let token="";
        try{
        try{
            const mainReg=await registerMainSw();
            token=await mod.getToken(messaging,{vapidKey:NOOR_PUSH_VAPID_KEY,serviceWorkerRegistration:mainReg});
        }catch(mainError){
            try{
                const pushReg=await registerFirebaseSw(false);
                token=await mod.getToken(messaging,{vapidKey:NOOR_PUSH_VAPID_KEY,serviceWorkerRegistration:pushReg});
            }catch(firstError){
                const pushReg=await registerFirebaseSw(true);
                token=await mod.getToken(messaging,{vapidKey:NOOR_PUSH_VAPID_KEY,serviceWorkerRegistration:pushReg});
            }
        }
        }catch(fcmError){
            /* v430: FCM وقع في المتصفح ده رغم فحص الدعم؛ جرّب
               Web Push القياسي قبل ما نعلن الفشل. */
            console.warn("FCM getToken failed, falling back to standard Web Push",fcmError);
            return noorEnableWebPushOnce(btn,opts,done);
        }
        if(!token)return noorEnableWebPushOnce(btn,opts,done);
        const previousToken=String(localStorage.getItem("noor_fcm_token")||"");
        const user=await noorPushAuthUser();
        if(!user)return done("إذن الإشعارات اتوافق عليه، بس جلسة حسابك لسه ما رجعتش. حدّث الصفحة وهتتسجل تلقائيًا",false,{reason:"auth-not-ready",permission:"granted"});
        const saveDoc=async function(docId,storeId){
            const ref=storeId==="main"?firestoreDoc(db,"customers",docId):firestoreDoc(db,"stores",storeId,"customers",docId);
            const snap=await getDoc(ref).catch(function(){ return null; });
            const existing=(snap&&snap.exists()&&Array.isArray(snap.data().fcmTokens))?snap.data().fcmTokens:[];
            const tokens=[...new Set(existing.filter(function(t){
                return typeof t==="string"&&t.length>10&&t!==token&&t!==previousToken;
            })),token].slice(-8);
            /* v418: الحفظ البسيط بتاع v414 شال hasPushToken
               وحقول الربط، فالمرسِل كان بيلقط الجهاز من
               استعلام تاني أضعف، والإشعار لعميل معين ممكن
               ما يلاقيش هويته. الشكل الكامل الأول، ولو
               القواعد رفضت حقلًا زيادة نرجع للبسيط بدل ما
               الحفظ كله يقع. */
            const ownDocId=user.isAnonymous?user.uid:("google_"+user.uid);
            const linked=[...new Set([
                ...(snap&&snap.exists()&&Array.isArray(snap.data().linkedCustomerIds)?snap.data().linkedCustomerIds:[]),
                customer.id,ownDocId,docId
            ].filter(Boolean).map(String))];
            const writeDoc=async function(fields){
                if(user.isAnonymous&&typeof NOOR_GUEST_REST!=="undefined"&&NOOR_GUEST_REST){
                    const prefix=storeId==="main"?"":("stores/"+encodeURIComponent(storeId)+"/");
                    await noorRestPatchCustomer(docId,fields,await user.getIdToken(),prefix);
                }else{
                    await setDoc(ref,fields,{merge:true});
                }
            };
            /* v423: حفظ التوكن كان بيعمل مستند عميل من غير اسم
               لو المستند مش موجود، فيبان في اللوحة «عميل غير
               مسجل» واسمه ظاهر عنده في المتجر. الاسم وبيانات
               الهوية بتتكتب مع التوكن في الشكلين. */
            const identityFields={};
            if(customer.name&&!["عميل","عميل متجر النور","زائر"].includes(String(customer.name).trim()))identityFields.name=customer.name;
            if(customer.email)identityFields.email=customer.email;
            if(customer.phone)identityFields.phone=customer.phone;
            /* v425: v414 بسّطت الحفظ لمحاولتين وشالت تدرج v373،
               والقواعد المنشورة أقدم من الحقول الجديدة وحدّها
               ٥ توكنات، فمحاولة الشكل الكامل والاحتياطي (٨
               توكنات + اسم/إيميل/رقم) ممكن يترفضوا الاتنين
               والحفظ كله يقع بعد تدوير التوكن، فيفضل في قاعدة
               البيانات توكن ميت والإشعار ما يوصلش التليفون.
               رجعنا التدرج: كل محاولة أبسط من اللي قبلها لحد
               التوكنات بس بحد ٥، عند رفض القواعد بس. */
            const pushAt=function(){ return user.isAnonymous&&typeof NOOR_GUEST_REST!=="undefined"&&NOOR_GUEST_REST?new Date():serverTimestamp(); };
            const cappedTokens=tokens.slice(-5);
            const attempts=[
                {...identityFields,fcmTokens:tokens,hasPushToken:true,pushEnabledAt:pushAt(),
                 pushEnabledAtMs:Date.now(),customerId:String(customer.id),uid:user.uid,linkedCustomerIds:linked},
                {...identityFields,fcmTokens:tokens,pushEnabledAt:pushAt(),
                 customerId:String(customer.id),uid:user.uid,linkedCustomerIds:linked},
                {...identityFields,fcmTokens:cappedTokens,pushEnabledAt:pushAt(),
                 customerId:String(customer.id),uid:user.uid},
                {fcmTokens:cappedTokens,pushEnabledAt:pushAt(),customerId:String(docId)},
                {fcmTokens:cappedTokens,pushEnabledAt:pushAt()}
            ];
            let lastSaveError=null;
            for(let i=0;i<attempts.length;i++){
                try{ await writeDoc(attempts[i]); lastSaveError=null; break; }
                catch(writeError){
                    lastSaveError=writeError;
                    const denied=/PERMISSION_DENIED|permission-denied|permission_denied|insufficient permissions/i
                        .test(String((writeError&&writeError.code)||"")+" "+String((writeError&&writeError.message)||""));
                    if(!denied||i===attempts.length-1)throw writeError;
                }
            }
            if(lastSaveError)throw lastSaveError;
            /* التحقق بالقراءة: لو القراءة نفسها اترفضت من القواعد
               فالكتابة نجحت خلاص، ما نعتبرهاش فشل حفظ. */
            try{
                const verify=await getDoc(ref);
                const saved=(verify&&verify.exists()&&Array.isArray(verify.data().fcmTokens))?verify.data().fcmTokens:[];
                if(verify&&verify.exists()&&!saved.includes(token))throw new Error("push-save-not-verified");
            }catch(verifyError){
                if(String(verifyError&&verifyError.message)==="push-save-not-verified")throw verifyError;
            }
        };
        const savedMark=String(activeStoreId)+"|"+String(customer.id)+"|"+token;
        const lastSaved=Number(localStorage.getItem("noor_push_saved_at_v414")||0);
        const alreadySaved=silent&&previousToken===token&&
            localStorage.getItem("noor_push_saved_mark_v414")===savedMark&&
            Date.now()-lastSaved<12*3600*1000;
        let mainSaved=activeStoreId==="main";
        /* v418: علامة «اتحفظ» المحلية كانت بتخلي إعادة
           التسجيل الصامتة ودوسة الجرس يتخطوا الحفظ ١٢
           ساعة حتى لو التوكن اتشال من المستند أو اتحفظ
           في مستند بديل، فيبان الجهاز متسجل والإرسال ما
           يلاقيهوش. دلوقتي بنتحقق من المستند نفسه ونصلّح
           لو التوكن مش فيه. */
        let needsSave=!alreadySaved;
        if(alreadySaved){
            try{
                const checkRef=activeStoreId==="main"?firestoreDoc(db,"customers",customer.id):firestoreDoc(db,"stores",activeStoreId,"customers",customer.id);
                const checkSnap=await getDoc(checkRef);
                const checkTokens=(checkSnap&&checkSnap.exists()&&Array.isArray(checkSnap.data().fcmTokens))?checkSnap.data().fcmTokens:[];
                if(!checkTokens.includes(token))needsSave=true;
            }catch(e){ needsSave=true; }
        }
        if(needsSave){
            try{ await saveDoc(customer.id,activeStoreId); }
            catch(saveError){
                const ownDocId=user.isAnonymous?user.uid:("google_"+user.uid);
                if(ownDocId===customer.id)throw saveError;
                await saveDoc(ownDocId,activeStoreId);
            }
            if(activeStoreId!=="main"){
                try{ await saveDoc(customer.id,"main"); mainSaved=true; }
                catch(_){
                    try{ await saveDoc(user.isAnonymous?user.uid:("google_"+user.uid),"main"); mainSaved=true; }
                    catch(__){ mainSaved=false; }
                }
            }
            try{
                localStorage.setItem("noor_fcm_token",token);
                localStorage.setItem("noor_push_saved_mark_v414",savedMark);
                localStorage.setItem("noor_push_saved_at_v414",String(Date.now()));
            }catch(e){}
        }
        /* v418: تنضيف مفاتيح النظام القديم بس. ممنوع إلغاء
           أي اشتراك هنا: اشتراك عامل المتجر هو الأساسي
           دلوقتي، وإلغاؤه بعد الحفظ كان هيقتل الإشعارات
           على أي تليفون ما عدّاش بترحيل v414. */
        try{
            if(!localStorage.getItem("noor_push_v414_migrated")){
                ["noor_push_prompt_state_v1","noor_push_prompt_state_v2","noor_push_prompt_dismissed",
                 "noor_push_enabled_verified_v1","noor_push_last_error_v1","noor_fcm_vapid_key",
                 "noor_push_force_refresh_build","noor_push_force_refresh_at"]
                    .forEach(function(k){ try{localStorage.removeItem(k);}catch(e){} });
                localStorage.setItem("noor_push_v414_migrated","1");
            }
        }catch(e){}
        if(mod.onMessage&&!window.__noorPushMessageBound){
            window.__noorPushMessageBound=true;
            mod.onMessage(messaging,function(payload){
                try{
                    const d=(payload&&payload.data)||{};
                    const title=String(d.title||"متجر النور");
                    const body=String(d.body||"عندك إشعار جديد من متجر النور");
                    toast(title+" — "+body);
                    noorPlaySound("receive","push_"+String((payload&&payload.messageId)||Date.now()));
                    navigator.serviceWorker.ready.then(function(reg){
                        return reg.showNotification(title.includes("متجر النور")?title:"متجر النور • "+title,{
                            body:body,icon:"./notification-icon-192.png",
                            tag:d.tag||d.notificationId||("noor-"+Date.now()),
                            data:{url:d.url||"./index.html"}
                        });
                    }).catch(function(){});
                }catch(e){}
            });
        }
        if(opts.verifyDisplay){
            const reg=await navigator.serviceWorker.ready;
            const displayTag="noor-display-test-"+Date.now();
            try{
                await reg.showNotification("متجر النور • تجربة إشعارات",{
                    body:"لو شفت الإشعار ده بره المتجر، جهازك جاهز يستقبل إشعاراتنا 🔔",
                    icon:"./notification-icon-192.png",tag:displayTag,data:{url:"./index.html"}
                });
                const shown=await reg.getNotifications({tag:displayTag}).catch(function(){ return []; });
                if(!shown||!shown.length)
                    return done("جهازك اتسجل، بس التليفون بلع إشعار التجربة. امسح أيقونة المتجر المثبتة من الشاشة، وافتح المتجر من المتصفح ودوس الجرس تاني",false,{reason:"display-swallowed",permission:"granted",registered:true,mainSaved:mainSaved});
            }catch(displayError){
                return done("جهازك اتسجل، بس التليفون أو المتصفح منع عرض الإشعار. فعّل إشعارات المتصفح والمتجر من إعدادات التليفون",false,{reason:"display-blocked",permission:"granted",registered:true,mainSaved:mainSaved});
            }
            return done(mainSaved?"جهازك اتسجل واتبعت إشعار تجربة لشريط التليفون 🔔":"جهازك اتسجل في المتجر ده واتبعت إشعار تجربة، بس حفظه في المتجر الرئيسي ما كملش",true,{permission:"granted",registered:true,displayTest:"sent",mainSaved:mainSaved});
        }
        return done("اتفعّلت إشعارات الجهاز على تليفونك 🔔",true,{permission:"granted",registered:true,mainSaved:mainSaved});
    }catch(e){
        console.warn("push enable",e);
        const code=String((e&&e.code)||"");
        return done("تعذر تفعيل إشعارات الجهاز"+(code?" ("+code+" • "+String(window.NOOR_BUILD||"")+")":"")+". جرّب تاني",false,{reason:"error",code:code,permission:("Notification" in window?Notification.permission:"")});
    }
}
/* إعادة تسجيل صامتة للي وافق قبل كده، بحد أقصى مرة كل ١٠ دقائق
   في الفتحة الواحدة، عشان التوكن يفضل مربوط بالهوية الحالية. */
let noorPushRefreshTimer=0,noorPushRefreshLast=0,noorPushRefreshRetries=0;
function noorSchedulePushPrompt(delay){
    if(noorPushRefreshTimer)return;
    noorPushRefreshTimer=setTimeout(function(){
        noorPushRefreshTimer=0;
        try{
            if(!("Notification" in window)||Notification.permission!=="granted")return;
            if(!customer||!customer.id){ noorSchedulePushPrompt(3000); return; }
            if(Date.now()-noorPushRefreshLast<10*60*1000)return;
            noorPushRefreshLast=Date.now();
            window.noorEnablePush(null,{silent:true}).then(function(r){
                /* v418: فشل صامت ما يقفلش المحاولة ١٠ دقائق؛
                   إعادة بعد ٢٠ ثانية، والنجاح بس هو اللي
                   يثبّت مهلة العشر دقائق. */
                if(r&&r.ok){ noorPushRefreshRetries=0; return; }
                if(r&&(r.reason==="denied"||r.reason==="unsupported"||r.reason==="no-customer"))return;
                if(noorPushRefreshRetries<5){
                    noorPushRefreshRetries++;
                    noorPushRefreshLast=0;
                    noorSchedulePushPrompt(20000);
                }
            }).catch(function(){
                if(noorPushRefreshRetries<5){
                    noorPushRefreshRetries++;
                    noorPushRefreshLast=0;
                    noorSchedulePushPrompt(20000);
                }
            });
        }catch(e){}
    },Math.max(0,Number(delay)||0));
}
window.noorSchedulePushPrompt=noorSchedulePushPrompt;
/* طلب المتصفح الأصلي (سماح/إلغاء) مرة واحدة عند أول تفاعل،
   لأن المتصفحات بتمنع طلبه عند التحميل من غير تفاعل. */
function noorFirstInteractionPushPrompt(ev){
    try{
        if(!window.isSecureContext||!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window))return;
        if(Notification.permission!=="default")return;
        if(localStorage.getItem("noor_push_native_prompt_asked_v1"))return;
        const t=ev&&ev.target;
        if(t&&t.closest){
            if(t.closest("input,textarea,select"))return;
            if(t.closest("#noorInstallCard"))return;
            const btn=t.closest("button,a,[role='button']");
            const label=String((btn&&(btn.id+" "+btn.className))||"").toLowerCase();
            if(label.includes("google"))return;
        }
        localStorage.setItem("noor_push_native_prompt_asked_v1","1");
        noorRequestNotificationPermission().then(function(perm){
            if(perm==="granted"&&customer&&customer.id)window.noorEnablePush(null,{silent:true});
            else if(perm==="granted")noorSchedulePushPrompt(600);
        }).catch(function(){
            try{localStorage.removeItem("noor_push_native_prompt_asked_v1");}catch(e){}
        });
    }catch(e){}
}
/* v434: طلب الإذن بقى اختياري من بانر «تفعيل الإشعارات» بس،
   مش تلقائيًا عند أول ضغطة في المتجر. */
noorSchedulePushPrompt(350);
document.addEventListener("visibilitychange",function(){
    if(!document.hidden)noorSchedulePushPrompt(250);
});

/* v431: إرشاد إضافة المتجر للشاشة الرئيسية بقى للآيفون/الآيباد
   بس، لأن إشعارات iOS (16.4+) بتشتغل من الأيقونة المثبتة فقط.
   على أندرويد (سامسونج/كروم) والديسكتوب ما يظهرش أي إعلان أو زر
   تثبيت: أيقونة سامسونج المثبتة كانت بتخلي الإشعار يعمل صوت من
   غير ما يظهر، والإشعارات شغالة من تبويب المتصفح نفسه. بيظهر
   كل فتحة ويتقفل بـ✕ أو «مش دلوقتي» للفتحة دي بس. لو المتجر
   مفتوح من أيقونته standalone ما يظهرش. */
let noorInstallAdClosedThisOpen=false;
function noorInstallAdState(){ return noorInstallAdClosedThisOpen?"dismissed":""; }
function noorMarkInstallAd(st){ if(st==="dismissed"||st==="installed")noorInstallAdClosedThisOpen=true; }
function noorIsIOS(){ return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1); }
function noorIsStandalone(){ try{return window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;}catch(e){return false;} }
function noorInstallAdDecision(d){
    d=d||{};
    if(!d.ios)return "not-ios";
    if(d.standalone)return "installed";
    if(d.state==="dismissed")return "closed";
    if(d.blocked)return "wait";
    return "show";
}
window.__noorInstallTest={decision:noorInstallAdDecision,state:noorInstallAdState};
let noorInstallAdTimer=0,noorInstallAdTries=0;
function noorScheduleInstallAd(delay){
    if(!noorIsIOS())return;
    if(noorInstallAdTimer)return;
    noorInstallAdTimer=setTimeout(function(){noorInstallAdTimer=0;noorMaybeShowInstallAd();},Math.max(0,Number(delay)||0));
}
window.noorScheduleInstallAd=noorScheduleInstallAd;
async function noorMaybeShowInstallAd(){
    try{
        if(document.getElementById("noorInstallCard"))return;
        const promo=document.getElementById("noorStoresPromo");
        /* v424: الكارت ما يغطيش بوابة الدخول/المقدمة/مودال مفتوح */
        const blocked=!!document.getElementById("noorPushGate")||!!(promo&&!promo.hidden&&promo.offsetParent!==null)||document.documentElement.hasAttribute("data-noor-gate")||document.documentElement.classList.contains("noor-vintro-on")||!!document.querySelector(".modal.show");
        const decision=noorInstallAdDecision({
            ios:noorIsIOS(),
            standalone:noorIsStandalone(),
            state:noorInstallAdState(),blocked:blocked
        });
        if(decision==="not-ios")return;
        if(decision==="installed")return;
        if(decision==="closed")return;
        if(decision==="wait"){noorInstallAdTries++;if(noorInstallAdTries<=60)noorScheduleInstallAd(2000);return;}
        noorInstallAdTries=0;
        const storeName=String((activeStoreId!=="main"&&storeSettings&&storeSettings.name)||"متجر النور").trim()||"متجر النور";
        const guide="على آيفون: دوس زر المشاركة في Safari تحت، واختار «إضافة إلى الشاشة الرئيسية»، وبعدين «إضافة». كده الإشعارات توصلك بره التليفون.";
        const card=document.createElement("div");
        card.id="noorInstallCard";
        card.setAttribute("role","dialog");
        card.setAttribute("aria-label","تثبيت "+storeName+" على الشاشة الرئيسية");
        card.style.cssText="position:fixed;inset-inline:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483700;max-width:430px;margin:0 auto;background:#101722;border:1px solid rgba(249,115,22,.65);border-radius:20px;padding:18px;box-shadow:0 24px 70px rgba(0,0,0,.6);color:#f8fafc;font-family:inherit;text-align:center";
        card.innerHTML='<button type="button" id="noorInstallCardClose" aria-label="إغلاق" style="position:absolute;top:8px;inset-inline-end:8px;width:34px;height:34px;border:1px solid rgba(248,250,252,.25);border-radius:50%;background:rgba(248,250,252,.08);color:#f8fafc;font:inherit;font-size:16px;font-weight:900;line-height:1;cursor:pointer">✕</button>'
            +'<img src="./icon-192.png" alt="" width="64" height="64" style="border-radius:18px;margin-bottom:10px;box-shadow:0 10px 28px rgba(0,0,0,.5)">'
            +'<strong style="display:block;font-size:19px;margin:0 0 8px">ثبّت '+escapeHTML(storeName)+' على شاشتك الرئيسية</strong>'
            +'<span style="display:block;font-size:14px;line-height:1.85;color:#cbd5e1">'+guide+'</span>'
            +'<button type="button" id="noorInstallCardYes" style="width:100%;margin-top:16px;border:0;border-radius:14px;padding:14px;font:inherit;font-size:16px;font-weight:900;background:linear-gradient(135deg,#f97316,#f59e0b);color:#0b0f16;cursor:pointer">📲 تثبيت على الشاشة الرئيسية</button>'
            +'<button type="button" id="noorInstallCardSkip" style="width:100%;margin-top:8px;border:0;background:transparent;color:#94a3b8;font:inherit;font-size:14px;font-weight:800;padding:8px;cursor:pointer">مش دلوقتي</button>';
        document.body.appendChild(card);
        const closeCard=function(st){noorMarkInstallAd(st||"dismissed");card.remove();};
        document.getElementById("noorInstallCardClose").onclick=function(){closeCard("dismissed");};
        document.getElementById("noorInstallCardSkip").onclick=function(){closeCard("dismissed");};
        const yesBtn=document.getElementById("noorInstallCardYes");
        yesBtn.onclick=async function(){
            const prompt=window.__noorInstallPrompt;
            if(prompt){
                window.__noorInstallPrompt=null;
                yesBtn.disabled=true;yesBtn.textContent="جاري التثبيت…";
                try{
                    prompt.prompt();
                    const choice=await prompt.userChoice;
                    if(choice&&choice.outcome==="accepted"){closeCard("installed");toast("تم بدء تثبيت "+storeName+" على جهازك");return;}
                    closeCard("dismissed");return;
                }catch(e){
                    yesBtn.disabled=false;yesBtn.textContent="📲 تثبيت على الشاشة الرئيسية";
                    toast('دوس زر المشاركة في Safari ثم «إضافة إلى الشاشة الرئيسية».',"notification");
                    return;
                }
            }
            toast('دوس زر المشاركة في Safari تحت، ثم «إضافة إلى الشاشة الرئيسية»، ثم «إضافة».',"notification");
        };
    }catch(e){}
}
window.noorMaybeShowInstallAd=noorMaybeShowInstallAd;
window.addEventListener("noor:install-ready",function(){
    const card=document.getElementById("noorInstallCard");
    if(card){card.remove();noorScheduleInstallAd(60);}
    else noorScheduleInstallAd(300);
});
window.addEventListener("noor:installed",function(){
    noorMarkInstallAd("installed");
    const card=document.getElementById("noorInstallCard");
    if(card)card.remove();
});
document.addEventListener("visibilitychange",function(){if(!document.hidden)noorScheduleInstallAd(400);});
noorScheduleInstallAd(1500);

/* v434: بانر اختياري لتفعيل الإشعارات بعد تسجيل Google، لو
   الجهاز ده لسه مش متسجل. «مش دلوقتي» بتخفيه ٧ أيام. بعد
   النجاح بنعرض خطوات صوت الإشعارات حسب المتصفح، لأن الصوت
   إعداد في التليفون نفسه والموقع ما يقدرش يفتح إعدادات
   التطبيقات على أندرويد مباشرة. */
const NOOR_PUSH_BANNER_DISMISS_KEY="noor_push_banner_dismissed_until_v434";
function noorPushBannerDismissed(){
    try{ return Number(localStorage.getItem(NOOR_PUSH_BANNER_DISMISS_KEY)||0)>Date.now(); }
    catch(e){ return false; }
}
function noorPushEnabledOnThisDevice(){
    try{
        if(!("Notification" in window)||Notification.permission!=="granted")return false;
        return !!(localStorage.getItem("noor_fcm_token")||localStorage.getItem("noor_webpush_endpoint")||
            localStorage.getItem("noor_push_saved_mark_v414")||localStorage.getItem("noor_webpush_saved_mark_v430"));
    }catch(e){ return false; }
}
function noorPushSoundGuide(){
    const label=noorWebPushBrowserLabel();
    if(noorIsIos())
        return "عشان الإشعار يوصلك بصوت: افتح إعدادات الآيفون ← الإشعارات ← أيقونة المتجر، وفعّل «الأصوات». واتأكد إن وضع الصامت والتركيز مقفولين.";
    if(label==="samsung-internet")
        return "عشان الإشعار يوصلك بصوت: افتح إعدادات التليفون ← التطبيقات ← Samsung Internet ← الإشعارات ← موقع المتجر، وخلّيها «تنبيه» واختار صوت. واتأكد إن «عدم الإزعاج» مقفول وصوت الإشعارات عالي. الصوت بيتظبط من إعدادات التليفون، والموقع ما يقدرش يفتحها لك مباشرة.";
    if(label==="chrome"&&/Android/i.test(navigator.userAgent||""))
        return "عشان الإشعار يوصلك بصوت: افتح إعدادات التليفون ← التطبيقات ← Chrome ← الإشعارات ← موقع المتجر، وخلّيها «تنبيه» (Alerting) واختار صوت. واتأكد إن «عدم الإزعاج» مقفول وصوت الإشعارات عالي. الصوت بيتظبط من إعدادات التليفون، والموقع ما يقدرش يفتحها لك مباشرة.";
    return "عشان الإشعار يوصلك بصوت، فعّل صوت إشعارات المتصفح من إعدادات الجهاز، واتأكد إن وضع عدم الإزعاج مقفول.";
}
function noorPushDeniedGuide(){
    const label=noorWebPushBrowserLabel();
    if(noorIsIos())
        return "الإشعارات مقفولة من إعدادات الآيفون: الإعدادات ← الإشعارات ← أيقونة المتجر، وفعّل «السماح بالإشعارات» و«الأصوات»، وبعدين ارجع دوس تفعيل الإشعارات.";
    if(label==="samsung-internet")
        return "الإشعارات مقفولة من المتصفح: دوس أيقونة القفل جنب عنوان المتجر في Samsung Internet ← الأذونات/إعدادات الموقع ← الإشعارات ← سماح، وبعدين ارجع دوس تفعيل الإشعارات.";
    return "الإشعارات مقفولة من المتصفح: دوس أيقونة القفل جنب عنوان المتجر ← إعدادات الموقع ← الإشعارات ← سماح، وبعدين ارجع دوس تفعيل الإشعارات.";
}
let noorPushBannerTimer=0,noorPushBannerTries=0;
function noorSchedulePushBanner(delay){
    if(noorPushBannerTimer)return;
    noorPushBannerTimer=setTimeout(function(){noorPushBannerTimer=0;noorMaybeShowPushBanner();},Math.max(0,Number(delay)||0));
}
window.noorSchedulePushBanner=noorSchedulePushBanner;
function noorMaybeShowPushBanner(){
    try{
        if(document.getElementById("noorPushBanner"))return;
        if(noorPushBannerDismissed()||noorPushEnabledOnThisDevice())return;
        if(noorIsIos()&&!noorIsStandalone())return; /* كارت التثبيت هو الإرشاد هنا */
        if(!window.isSecureContext||!("Notification" in window)||!("serviceWorker" in navigator)||!("PushManager" in window))return;
        const googleCustomer=!!(customer&&(customer.authProvider==="google"||String(customer.id||"").startsWith("google_")));
        const promo=document.getElementById("noorStoresPromo");
        const blocked=!googleCustomer||!!document.getElementById("noorInstallCard")||
            !!(promo&&!promo.hidden&&promo.offsetParent!==null)||
            document.documentElement.hasAttribute("data-noor-gate")||
            document.documentElement.classList.contains("noor-vintro-on")||
            !!document.querySelector(".modal.show");
        if(blocked){
            noorPushBannerTries++;
            if(noorPushBannerTries<=90)noorSchedulePushBanner(2000);
            return;
        }
        noorPushBannerTries=0;
        const denied=Notification.permission==="denied";
        const card=document.createElement("div");
        card.id="noorPushBanner";
        card.setAttribute("role","dialog");
        card.setAttribute("aria-label","تفعيل إشعارات المتجر");
        card.style.cssText="position:fixed;inset-inline:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483700;max-width:430px;margin:0 auto;background:#101722;border:1px solid rgba(249,115,22,.65);border-radius:20px;padding:18px;box-shadow:0 24px 70px rgba(0,0,0,.6);color:#f8fafc;font-family:inherit;text-align:center";
        card.innerHTML='<strong style="display:block;font-size:19px;margin:0 0 8px">🔔 فعّل إشعارات المتجر</strong>'
            +'<span id="noorPushBannerText" style="display:block;font-size:14px;line-height:1.85;color:#cbd5e1">'
            +(denied?escapeHTML(noorPushDeniedGuide()):"عشان توصلك تحديثات طلبك والعروض بره المتجر على تليفونك. التفعيل اختياري، وتقدر تقفله أي وقت من إعدادات المتصفح.")
            +'</span>'
            +'<button type="button" id="noorPushBannerYes" style="width:100%;margin-top:16px;border:0;border-radius:14px;padding:14px;font:inherit;font-size:16px;font-weight:900;background:linear-gradient(135deg,#f97316,#f59e0b);color:#0b0f16;cursor:pointer">تفعيل الإشعارات</button>'
            +'<button type="button" id="noorPushBannerSkip" style="width:100%;margin-top:8px;border:0;background:transparent;color:#94a3b8;font:inherit;font-size:14px;font-weight:800;padding:8px;cursor:pointer">مش دلوقتي</button>';
        document.body.appendChild(card);
        const textEl=document.getElementById("noorPushBannerText");
        const yesBtn=document.getElementById("noorPushBannerYes");
        const skipBtn=document.getElementById("noorPushBannerSkip");
        skipBtn.onclick=function(){
            try{ localStorage.setItem(NOOR_PUSH_BANNER_DISMISS_KEY,String(Date.now()+7*24*3600*1000)); }catch(e){}
            card.remove();
        };
        yesBtn.onclick=async function(){
            yesBtn.disabled=true;
            yesBtn.textContent="جاري التفعيل…";
            let result=null;
            try{ result=await window.noorEnablePush(yesBtn,{}); }catch(e){}
            if(result&&result.ok){
                textEl.textContent="اتفعّلت الإشعارات ✅ "+noorPushSoundGuide();
                yesBtn.textContent="تمام، فهمت";
                yesBtn.disabled=false;
                yesBtn.onclick=function(){ card.remove(); };
                skipBtn.remove();
                return;
            }
            yesBtn.disabled=false;
            yesBtn.textContent="تفعيل الإشعارات";
            if(result&&(result.permission==="denied"||result.reason==="denied"))
                textEl.textContent=noorPushDeniedGuide();
            else if(result&&result.reason==="ios-not-standalone")
                textEl.textContent=result.message||"";
        };
    }catch(e){}
}
window.noorMaybeShowPushBanner=noorMaybeShowPushBanner;
document.addEventListener("visibilitychange",function(){if(!document.hidden)noorSchedulePushBanner(600);});
noorSchedulePushBanner(2500);

/* v398: تنظيف أي قفل تمرير قديم فضل بعد ما طبقته قفلت، عشان النزول ما يقفش */
function noorClearStaleScrollLocks(){
    try{
        if(!document.getElementById("noorVIntro")) document.documentElement.classList.remove("noor-vintro-on");
        const panel=document.getElementById("notificationPanel");
        if(!panel||!panel.classList.contains("show")) document.body.classList.remove("noor-notifications-open");
        const promo=document.getElementById("noorStoresPromo");
        const promoOpen=!!(promo&&!promo.hidden&&promo.classList.contains("open"));
        const modalOpen=!!document.querySelector(".modal.show,.cart-drawer.open,.chat-window.open,.noor-ic-sheet.open,#checkoutModal.show");
        if(!promoOpen&&!modalOpen&&!document.documentElement.hasAttribute("data-noor-gate")&&document.body.style.overflow==="hidden") document.body.style.overflow="";
    }catch(_){}
}
window.noorClearStaleScrollLocks=noorClearStaleScrollLocks;
document.addEventListener("touchstart",noorClearStaleScrollLocks,{passive:true,capture:true});
[400,1500,3500].forEach(function(ms){setTimeout(noorClearStaleScrollLocks,ms);});


/* تذكير إشعار غير مقروء: مرة واحدة بعد مهلة يحددها صاحب المتجر عند الإرسال */
const NOOR_REMINDER_DONE_KEY="noor_notification_reminded_v1";
function noorReminderDoneSet(){
    try{ const a=JSON.parse(localStorage.getItem(NOOR_REMINDER_DONE_KEY)||"[]"); return new Set(Array.isArray(a)?a:[]); }catch(e){ return new Set(); }
}
function noorReminderDue(n,now,reminded){
    if(!n||!n.id) return false;
    const mins=Number(n.remindAfterMinutes||0);
    if(!(mins>0)) return false;
    if(reminded && reminded.has(String(n.id))) return false;
    const created=noorNotificationTimeMs(n);
    if(!created) return false;
    return (Number(now)||Date.now())-created >= mins*60000;
}
window.__noorReminderDue=noorReminderDue;
function noorCheckNotificationReminders(){
    try{
        if(!Array.isArray(allNotifications)||!allNotifications.length) return;
        const reminded=noorReminderDoneSet();
        const due=allNotifications.filter(n=>!isNotificationSeen(n.id)&&noorReminderDue(n,Date.now(),reminded));
        if(!due.length) return;
        const n=due.sort((a,b)=>noorNotificationTimeMs(b)-noorNotificationTimeMs(a))[0];
        reminded.add(String(n.id));
        try{ localStorage.setItem(NOOR_REMINDER_DONE_KEY,JSON.stringify([...reminded].slice(-300))); }catch(e){}
        const title="تذكير: "+(n.title||"إشعار من متجر النور");
        const message=n.message||n.body||"لسه عندك إشعار غير مقروء من المتجر";
        toast('<strong class="toast-title">'+escapeHTML(title)+'</strong><span class="toast-text">'+escapeHTML(message)+'</span>',"notification");
        if(!noorChatIsOpen()) noorPlaySound("reminder","reminder|"+n.id);
    }catch(e){}
}
window.noorCheckNotificationReminders=noorCheckNotificationReminders;
setInterval(function(){ try{ noorCheckNotificationReminders(); }catch(e){} },5*60*1000);

/* ================= NOTIFICATIONS ================= */
function notificationDate(ts){
    if(!ts) return null;
    try{ const d = ts.toDate ? ts.toDate() : new Date(ts); return isNaN(d) ? null : d; }catch(e){ return null; }
}
function notificationTime(ts){
    const d = notificationDate(ts);
    if(!d) return "";
    const diff = Date.now() - d.getTime();
    const min = Math.floor(diff / 60000);
    if(diff < 60000) return "الآن";
    if(min < 60) return min === 1 ? "منذ دقيقة" : min === 2 ? "منذ دقيقتين" : "منذ " + min + " دقيقة";
    const hours = Math.floor(min / 60);
    if(hours < 24) return hours === 1 ? "منذ ساعة" : hours === 2 ? "منذ ساعتين" : "منذ " + hours + " ساعة";
    const days = Math.floor(hours / 24);
    if(days === 1) return "أمس";
    if(days < 7) return days === 2 ? "منذ يومين" : "منذ " + days + " أيام";
    try{ return d.toLocaleDateString("ar-EG",{day:"numeric",month:"long"}); }catch(e){ return ""; }
}
function notificationFullTime(ts){
    const d = notificationDate(ts);
    if(!d) return "";
    try{ return d.toLocaleString("ar-EG",{dateStyle:"full",timeStyle:"short"}); }catch(e){ return ""; }
}
function notificationKey(id){return "noor_notification_seen_"+id;}
function isNotificationSeen(id){return localStorage.getItem(notificationKey(id)) === "1";}
function markNotificationSeen(id){localStorage.setItem(notificationKey(id),"1");}
function noorNotificationMeta(type, title){
    const t = (String(type||"") + " " + String(title||"")).toLowerCase();
    if(/order|طلب|شحن|توصيل/.test(t)) return {icon:"fa-bag-shopping", cls:"is-order", label:"طلب"};
    if(/offer|discount|coupon|عرض|خصم|كوبون/.test(t)) return {icon:"fa-tags", cls:"is-offer", label:"عرض"};
    if(/quote|price|تسعير|سعر/.test(t)) return {icon:"fa-camera", cls:"is-quote", label:"تسعير صورة"};
    if(/chat|message|رسال/.test(t)) return {icon:"fa-comment-dots", cls:"is-chat", label:"رسالة"};
    if(/loyalty|points|نقاط|ولاء/.test(t)) return {icon:"fa-star", cls:"is-loyalty", label:"نقاط"};
    if(/restock|stock|توفر|مخزون/.test(t)) return {icon:"fa-box-open", cls:"is-stock", label:"توفر"};
    if(/installment|تقسيط/.test(t)) return {icon:"fa-credit-card", cls:"is-installment", label:"تقسيط"};
    if(/success|تم|نجاح/.test(t)) return {icon:"fa-circle-check", cls:"is-success", label:"تم"};
    if(/warn|alert|تنبيه|تحذير/.test(t)) return {icon:"fa-triangle-exclamation", cls:"is-warning", label:"تنبيه"};
    return {icon:"fa-bell", cls:"is-general", label:"إشعار"};
}
function noorNotificationsQuietState(text){
    try{
        const list=document.getElementById("notificationList");
        if(!list) return;
        if(list.querySelector(".notification-empty")) return;   /* مفيش إشعارات فعلًا: سيبها زي ما هي */
        list.innerHTML='<div class="notification-empty"><span class="notification-empty-icon"><i class="fa-regular fa-bell"></i></span><strong>'+String(text||"")+'</strong></div>';
        const markAll=document.getElementById("markAllNotifications");
        if(markAll) markAll.hidden=true;
    }catch(_){}
}
function renderNotificationList(){
    const list=document.getElementById("notificationList");
    if(!list) return;
    const markAll=document.getElementById("markAllNotifications");
    const unread=allNotifications.filter(n=>!isNotificationSeen(n.id)).length;
    if(markAll) markAll.hidden = unread === 0;
    if(!allNotifications.length){
        list.innerHTML='<div class="notification-empty"><span class="notification-empty-icon"><i class="fa-regular fa-bell"></i></span><strong>لا توجد إشعارات حتى الآن</strong><small>أي جديد عن طلبك أو عروض المتجر هيظهر هنا أول بأول</small></div>';
        return;
    }
    list.innerHTML=allNotifications.map((n,i)=>{
        const seen=isNotificationSeen(n.id);
        const meta=noorNotificationMeta(n.type,n.title);
        const delay=Math.min(i,8)*45;
        return `<div class="notification-item ${meta.cls} ${seen?"":"unread"}" style="animation-delay:${delay}ms" role="button" tabindex="0" aria-label="${escapeHTML(n.title||"إشعار")}${seen?"":" — غير مقروء"}" onclick="readNotification('${n.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();readNotification('${n.id}')}">
            <div class="notification-icon"><i class="fa-solid ${meta.icon}"></i></div>
            <div class="notification-body">
                <div class="notification-head"><strong>${escapeHTML(n.title||"إشعار جديد")}</strong>${seen?"":"<span class='unread-dot' aria-hidden='true'></span>"}</div>
                <p>${escapeHTML(n.message||n.body||"")}</p>
                <div class="notification-meta"><span class="notification-chip">${meta.label}</span><small title="${escapeHTML(notificationFullTime(n.createdAt))}"><i class="fa-regular fa-clock"></i> ${notificationTime(n.createdAt)}</small></div>
            </div>
        </div>`;
    }).join("");
}
window.readNotification=function(id){markNotificationSeen(id);renderNotificationList();updateNotificationBadge();};
window.markAllNotificationsRead=function(){
    allNotifications.forEach(n=>markNotificationSeen(n.id));
    renderNotificationList(); updateNotificationBadge();
};
function updateNotificationBadge(){
    unreadNotifications=allNotifications.filter(n=>!isNotificationSeen(n.id)).length;
    const el=document.getElementById("notificationCount");
    if(el){
        el.textContent=unreadNotifications>99?"99+":unreadNotifications;
        el.style.display=unreadNotifications?"":"none";
        el.classList.toggle("notification-pulse",unreadNotifications>0);
    }
    const bell=document.getElementById("notificationBellBtn");
    if(bell){
        bell.setAttribute("aria-label",unreadNotifications?("الإشعارات، "+unreadNotifications+" غير مقروء"):"الإشعارات");
        /* v402: الجرس ينوّر أخضر طول ما إشعارات الجهاز مفعّلة */
        try{ bell.classList.toggle("noor-push-on",typeof Notification!=="undefined"&&Notification.permission==="granted"); }catch(_){}
    }
    const markAll=document.getElementById("markAllNotifications");
    if(markAll) markAll.hidden = unreadNotifications === 0;
}
function noorSetNotificationsOpen(open){
    const panel=document.getElementById("notificationPanel");
    if(!panel) return;
    panel.classList.toggle("show",!!open);
    document.body.classList.toggle("noor-notifications-open",!!open);
    document.getElementById("notificationBellBtn")?.setAttribute("aria-expanded",open?"true":"false");
    if(open){
        if(window.innerWidth<=640){
            // على التليفون صفحة كاملة من CSS، فامسح أي موضع inline قديم
            panel.style.top=""; panel.style.right=""; panel.style.maxHeight="";
            panel.scrollTop=0;
        }else{
            // على الشاشة الكبيرة اللوحة تفتح تحت الهيدر ولا تغطيه
            const bar=document.querySelector(".top-bar");
            if(bar){
                const r=bar.getBoundingClientRect();
                const top=Math.max(8,Math.round(r.bottom+8));
                panel.style.top=top+"px";
                panel.style.right=Math.max(12,Math.round(window.innerWidth-r.right))+"px";
                panel.style.maxHeight=Math.max(180,Math.round(window.innerHeight-top-16))+"px";
            }
        }
    }
}
/* v375: ضغطة الجرس = طلب الإذن جوه نفس الـgesture قبل أي await، وبعدها تفتح اللوحة. */
window.noorBellTap=function(){
    let asked=null;
    try{ if(typeof Notification!=="undefined"&&Notification.permission==="default"){ asked=noorRequestNotificationPermission(); } }catch(_){ asked=null; }
    /* v414: دوسة الجرس تسجّل الجهاز بالنظام الجديد وتثبت
       العرض بإشعار تجربة، وبتقول النتيجة على طول. */
    try{
        if(typeof Notification!=="undefined"&&Notification.permission==="granted"&&window.noorEnablePush){
            window.noorEnablePush(null,{silent:true,verifyDisplay:true}).then(function(r){
                try{ toast((r&&r.message)||(r&&r.ok?"جهازك متسجل للإشعارات 🔔":"تسجيل جهازك للإشعارات ما كملش"),r&&r.ok?"success":"error"); }catch(_){}
            }).catch(function(){});
        }else if(typeof Notification!=="undefined"&&Notification.permission==="denied"){
            try{ toast("إشعارات المتجر مقفولة من إعدادات المتصفح ده","error"); }catch(_){}
        }
    }catch(_){}
    try{ window.toggleNotifications(); }catch(_){}
    if(asked&&typeof asked.then==="function"){
        Promise.resolve(asked).then(function(perm){
            if(perm!=="granted")return;
            try{ document.getElementById("notificationBellBtn")?.classList.add("noor-push-on"); }catch(_){}
            try{ toast("تم تشغيل إشعارات المتجر 🔔"); }catch(_){}
            try{ if(window.noorEnablePush) window.noorEnablePush(null,{silent:true}); }catch(_){}
        }).catch(function(){});
    }
};
window.toggleNotifications=function(){
    if(!ensureCustomer()) return;
    const panel=document.getElementById("notificationPanel");
    const opening=!panel.classList.contains("show");
    noorSetNotificationsOpen(opening);
    if(opening){
        if(!noorNotificationsLoaded){subscribeNotifications();noorNotificationsLoaded=true;}
        renderNotificationList();
    }
};
// إغلاق لوحة الإشعارات بالضغط خارجها أو بزر Escape
document.addEventListener("click",function(e){
    const panel=document.getElementById("notificationPanel");
    if(!panel||!panel.classList.contains("show")) return;
    if(panel.contains(e.target)||e.target.closest("#notificationBellBtn")) return;
    noorSetNotificationsOpen(false);
});
document.addEventListener("keydown",function(e){
    if(e.key!=="Escape") return;
    const panel=document.getElementById("notificationPanel");
    if(panel&&panel.classList.contains("show")) noorSetNotificationsOpen(false);
});
let notificationsReady = false;
/* الإشعار يتعرض مرة واحدة وخلاص: معرّفه ومحتواه محفوظان حتى بعد إعادة التحميل */
const NOOR_BANNER_SHOWN_KEY = "noor_notification_banner_shown_v1";
function noorBannerShownSet(){
    try{ const a=JSON.parse(localStorage.getItem(NOOR_BANNER_SHOWN_KEY)||"[]"); return new Set(Array.isArray(a)?a:[]); }catch(e){ return new Set(); }
}
function noorBannerMarkShown(keys){
    try{
        const set=noorBannerShownSet(); keys.forEach(k=>{ if(k) set.add(k); });
        localStorage.setItem(NOOR_BANNER_SHOWN_KEY, JSON.stringify([...set].slice(-300)));
    }catch(e){}
}
function noorNotificationContentKey(title,message){
    return "content|" + String(title||"").replace(/\s+/g," ").trim() + "|" + String(message||"").replace(/\s+/g," ").trim();
}
function noorChatIsOpen(){
    try{
        const win=document.getElementById("chatWindow");
        if(!win) return false;
        if(document.body.classList.contains("chat-page-mode")) return true;
        const page=document.getElementById("noorServicePage");
        return !!(page && page.classList.contains("open") && win.classList.contains("noor-chat-fullpage") && page.contains(win));
    }catch(e){ return false; }
}
window.noorChatIsOpen = noorChatIsOpen;

function subscribeNotifications(){
    if(!customer) return;

    if(notificationsUnsubscribe)
        notificationsUnsubscribe();

    notificationsReady = false;

    /* الزائر مش مسجّل بحساب حقيقي: مفيش إشعارات ليه، ومش بنوريه خطأ أحمر على حاجة مش بتاعته */
    try{
        const u=(auth&&auth.currentUser)||null;
        if(!u||u.isAnonymous){ noorNotificationsQuietState("الإشعارات بتظهر بعد تسجيل الدخول بحساب جوجل."); return; }
    }catch(_){}

    // استماع مباشر لكل إشعارات لوحة التحكم بدون orderBy/queries مركبة،
    // حتى تصل الإشعارات فورًا ولا تتعطل بسبب Firestore indexes.
    notificationsUnsubscribe = onSnapshot(
        collection(db,"notifications"),
        snapshot => {
            const incoming = snapshot.docs
                .map(d => ({id:d.id, ...d.data()}))
                .filter(n => {
                    const target = String(
                        n.target ?? n.audience ?? n.to ?? ""
                    ).toLowerCase();

                    const targetId = String(
                        n.targetId ?? n.customerId ?? n.userId ?? ""
                    );

                    // إشعار متجر آخر لا يظهر هنا أبدًا، حتى لو كتبه الأدمن في المجموعة العامة.
                    const notificationStoreId = String(n.storeId || "");
                    if(notificationStoreId && notificationStoreId !== String(activeStoreId)) return false;

                    // وجود targetId يعني أن الإشعار موجه لصاحب هذا المعرّف فقط.
                    // كلمة "customer" تصف نوع المستلم وليست إعلانًا لكل العملاء.
                    if(targetId) return targetId === String(customer.id);

                    // الإشعار العام فقط هو الذي لا يحمل معرّف عميل محدد.
                    return !target || ["all","everyone","customers","broadcast"].includes(target);
                });

            const previousIds = new Set(allNotifications.map(n => n.id));

            // ندمج إشعارات اللوحة مع إشعارات الرسائل الموجودة بالفعل.
            const map = new Map(allNotifications.map(n => [n.id, n]));
            incoming.forEach(n => map.set(n.id, n));

            allNotifications = [...map.values()].sort((a,b) => {
                const aa = a.createdAt?.toMillis
                    ? a.createdAt.toMillis()
                    : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                const bb = b.createdAt?.toMillis
                    ? b.createdAt.toMillis()
                    : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                return bb - aa;
            });

            renderNotificationList();
            updateNotificationBadge();
            try{ noorCheckNotificationReminders(); }catch(e){}

            // بعد أول تحميل فقط، أي إشعار جديد من لوحة التحكم يظهر فورًا كتنبية.
            if(notificationsReady){
                incoming
                    .filter(n => !previousIds.has(n.id))
                    .filter(n => !isNotificationSeen(n.id))
                    .forEach(n => {
                        showNotificationBanner(
                            n.title || "إشعار جديد",
                            n.message || n.body || "لديك إشعار جديد من متجر النور",
                            {id:n.id, type:n.type||""}
                        );
                    });
            }

            notificationsReady = true;
        },
        err => {
            console.error("Notifications listener error:", err);
            const code=String((err&&(err.code||err.name))||"");
            const msg=String((err&&err.message)||"");
            const denied=/permission-denied|insufficient permissions/i.test(code+" "+msg);
            if(denied){ noorNotificationsQuietState("الإشعارات بتظهر بعد تسجيل الدخول بحساب جوجل."); return; }
            toast("تعذر تحديث الإشعارات لحظيًا", "error");
        }
    );
}
let noorMergeNotificationsReady = false;
function noorNotificationTimeMs(n){
    try{ return n.createdAt?.toMillis ? n.createdAt.toMillis() : (n.createdAt?.toDate ? n.createdAt.toDate().getTime() : (n.createdAt ? new Date(n.createdAt).getTime() : 0)); }catch(e){ return 0; }
}
function mergeNotifications(items){
    const previousIds = new Set(allNotifications.map(n=>n.id));
    const map=new Map(allNotifications.map(n=>[n.id,n]));
    items.forEach(n=>{
        /* رسالة متجر مقروءة أصلًا لا تحسب غير مقروءة في الشارة */
        if(n.readByCustomer===true) markNotificationSeen(n.id);
        /* نفس الرسالة قد تصل كإشعار لوحة وكإشعار رسالة اصطناعي: نسخة واحدة تكفي */
        const dup=[...map.values()].find(x=>x.id!==n.id
            && String(x.title||"")===String(n.title||"")
            && String(x.message||x.body||"")===String(n.message||n.body||"")
            && Math.abs(noorNotificationTimeMs(x)-noorNotificationTimeMs(n))<120000);
        if(dup){ if(dup.syntheticChat && !n.syntheticChat) map.set(dup.id,n); return; }
        map.set(n.id,n);
    });
    allNotifications=[...map.values()].sort((a,b)=>noorNotificationTimeMs(b)-noorNotificationTimeMs(a));
    renderNotificationList(); updateNotificationBadge();
    /* أول دمج عند التحميل/الاشتراك خط أساس فقط، بلا بانر لإشعارات قديمة.
       بعدها البانر للجديد فعلًا فقط، وأحدث واحد فقط، ومرة واحدة. */
    if(noorMergeNotificationsReady){
        const fresh=items.filter(n=>!previousIds.has(n.id) && !isNotificationSeen(n.id) && n.createdAt);
        if(fresh.length){
            const newest=fresh.sort((a,b)=>noorNotificationTimeMs(b)-noorNotificationTimeMs(a))[0];
            showNotificationBanner(newest.title||"إشعار جديد",newest.message||"",{id:newest.id,type:newest.syntheticChat?"chat":(newest.type||"")});
        }
    }
    noorMergeNotificationsReady = true;
}
function showNotificationBanner(title,message,opts){
    opts = opts || {};
    const idKey = opts.id ? "id|" + String(opts.id) : "";
    const contentKey = noorNotificationContentKey(title,message);
    const shown = noorBannerShownSet();
    if((idKey && shown.has(idKey)) || shown.has(contentKey)) return;
    /* الدردشة مفتوحة أمام العميل: الرسالة ظاهرة قدامه، فلا توست فوقها */
    const isChat = /chat|message|رسال/.test(String(opts.type||"") + " " + String(title||""));
    noorBannerMarkShown([idKey,contentKey]);
    if(isChat && noorChatIsOpen()) return;
    const htmlContent=`<strong class="toast-title">${escapeHTML(title)}</strong><span class="toast-text">${escapeHTML(message)}</span>`;
    toast(htmlContent,"notification");
    /* صوت وصول مرة واحدة لنفس الإشعار، ولا صوت والدردشة مفتوحة */
    if(!noorChatIsOpen()) noorPlaySound("receive", idKey||contentKey);
}

/* ================= موسيقى المتجر (في الهيدر، مطفية افتراضيًا) ================= */
let noorMusicAudio=null, noorMusicBtn=null;
function noorMusicIcon(playing){
    const btn=noorMusicBtn||document.getElementById("noorMusicBtn");
    if(!btn) return;
    btn.innerHTML='<i class="fa-solid '+(playing?"fa-pause":"fa-music")+'"></i><span>'+(playing?"إيقاف":"موسيقى")+'</span>';
    btn.title=playing?"إيقاف موسيقى المتجر":"تشغيل موسيقى المتجر";
    btn.setAttribute("aria-label",btn.title);
    btn.classList.toggle("noor-music-on",!!playing);
}
function noorMusicToggle(){
    if(!noorMusicAudio) return;
    if(noorMusicAudio.paused){
        noorMusicAudio.play().then(function(){noorMusicIcon(true);}).catch(function(){noorMusicIcon(false);});
    }else{
        noorMusicAudio.pause();
        noorMusicIcon(false);
    }
}
window.noorMusicToggle=noorMusicToggle;
function noorYoutubeId(url){
    const v=String(url||"").trim();
    const m=v.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/i);
    return m?m[1]:"";
}
function noorClearYtMusic(){
    const box=document.getElementById("noorYtMusic");
    if(box) box.remove();
}
function noorApplyStoreMusic(url){
    const clean=String(url||"").trim();
    noorMusicBtn=document.getElementById("noorMusicBtn");
    const ytId=noorYoutubeId(clean);
    if(ytId){
        if(noorMusicAudio){ noorMusicAudio.pause(); noorMusicAudio=null; }
        if(noorMusicBtn) noorMusicBtn.hidden=true;
        let box=document.getElementById("noorYtMusic");
        if(!box){
            box=document.createElement("div");
            box.id="noorYtMusic";
            box.innerHTML='<button type="button" id="noorYtMusicToggle" aria-label="طي مشغل الموسيقى">×</button><div id="noorYtMusicFrame"></div>';
            document.body.appendChild(box);
            box.querySelector("#noorYtMusicToggle").addEventListener("click",function(e){
                e.stopPropagation();
                const frame=box.querySelector("#noorYtMusicFrame");
                const hidden=frame.style.display==="none";
                frame.style.display=hidden?"block":"none";
                box.classList.toggle("noor-yt--mini",!hidden);
            });
        }
        const frame=box.querySelector("#noorYtMusicFrame");
        if(frame.dataset.vid!==ytId){
            frame.dataset.vid=ytId;
            frame.innerHTML='<iframe src="https://www.youtube.com/embed/'+ytId+'?loop=1&playlist='+ytId+'&rel=0&playsinline=1" title="موسيقى المتجر" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
        }
        return;
    }
    noorClearYtMusic();
    if(!clean){
        if(noorMusicAudio){ noorMusicAudio.pause(); noorMusicAudio=null; }
        if(noorMusicBtn){ noorMusicBtn.hidden=true; noorMusicIcon(false); }
        return;
    }
    if(!noorMusicAudio){
            noorMusicAudio=document.createElement("audio");
        noorMusicAudio.id="noorMusicAudio";
        noorMusicAudio.loop=true; noorMusicAudio.preload="none"; noorMusicAudio.volume=0.55;
        noorMusicAudio.setAttribute("playsinline","");
        noorMusicAudio.style.display="none";
        document.body.appendChild(noorMusicAudio);
        noorMusicAudio.addEventListener("play",function(){noorMusicIcon(true);});
        noorMusicAudio.addEventListener("pause",function(){noorMusicIcon(false);});
        noorMusicAudio.addEventListener("ended",function(){noorMusicIcon(false);});
    }
    if(noorMusicAudio.getAttribute("src")!==clean) noorMusicAudio.src=clean;
    if(noorMusicBtn){ noorMusicBtn.hidden=false; }
    const startMusic=function(){ if(noorMusicAudio && noorMusicAudio.paused){ noorMusicAudio.play().then(function(){noorMusicIcon(true);}).catch(function(){noorMusicIcon(false);}); } };
    noorMusicIcon(false);
    startMusic();
    if(noorMusicAudio.paused){
        document.addEventListener("pointerdown",startMusic,{once:true,passive:true});
        document.addEventListener("keydown",startMusic,{once:true});
        document.addEventListener("scroll",startMusic,{once:true,passive:true});
    }
}
window.noorApplyStoreMusic=noorApplyStoreMusic;

/* ================= STORE SETTINGS / LOGO ================= */
/* مواعيد العمل: لو المتجر حدّد فتح وقفل، المتجر بيقفل ويقتح لوحده في معاده.
   من غير مواعيد، السلوك زي ما هو بالظبط (المفتاح اليدوي بس). */
/* مواعيد افتراضية (10:00–23:00 كل الأيام) ومحدش عدّلها من اللوحة = المتجر بيفتح بمفتاحه هو */
function noorHoursArePlaceholder(hoursMap){
    try{
        if(!hoursMap||typeof hoursMap!=="object") return false;
        const keys=["sun","mon","tue","wed","thu","fri","sat"];
        return keys.every(function(k){
            const d=hoursMap[k];
            if(!d) return false;
            return d.open!==false && String(d.from||"")==="10:00" && String(d.to||"")==="23:00";
        });
    }catch(_){ return false; }
}
function noorWithinWorkingHours(){
    try{
        const st=storeSettings||{};
        /* لو المواعيد لسه الافتراضية والمتجر معلّم إنه مفتوح، المفتاح هو اللي يحكم */
        if(st.open!==false && !st.hoursCustom && !st.hoursUpdatedAt && noorHoursArePlaceholder(st.hours)) return true;
        const nowD=new Date();
        const nowMin=nowD.getHours()*60+nowD.getMinutes();
        const toMin=(t)=>{ const a=String(t||"").split(":"); return (Number(a[0])||0)*60+(Number(a[1])||0); };
        const inRange=(f,t)=>{ if(f===t) return true; return f<t ? (nowMin>=f&&nowMin<t) : (nowMin>=f||nowMin<t); };
        /* مواعيد لكل يوم من لوحة التحكم: { sun:{open,from,to}, ... } */
        const hoursMap=(st.hours&&typeof st.hours==="object")?st.hours:null;
        if(hoursMap){
            const keys=["sun","mon","tue","wed","thu","fri","sat"];
            const day=hoursMap[keys[nowD.getDay()]];
            if(day && day.open===false) return false;
            if(day && /^\d{1,2}:\d{2}$/.test(String(day.from||"")) && /^\d{1,2}:\d{2}$/.test(String(day.to||""))){
                return inRange(toMin(day.from), toMin(day.to));
            }
            return true;
        }
        const from=String(st.openFrom||"").trim(), to=String(st.openTo||"").trim();
        if(!/^\d{1,2}:\d{2}$/.test(from) || !/^\d{1,2}:\d{2}$/.test(to)) return true;
        const now=new Date();
        const mins=now.getHours()*60+now.getMinutes();
        const p=(t)=>{ const a=t.split(":"); return (Number(a[0])||0)*60+(Number(a[1])||0); };
        const f=p(from), t2=p(to);
        if(f===t2) return true;
        if(f<t2) return mins>=f && mins<t2;
        return mins>=f || mins<t2; /* معاد بيلف على نص الليل */
    }catch(_){ return true; }
}
/* اسم المتجر ووصفه في الواجهة: المتجر المستقل ما يعرضش اسم متجر النور ولا وصفه */
function noorApplyTenantBranding(){
  try{
    if(activeStoreId==="main") return;
    const nm=String((storeSettings&&storeSettings.name)||document.title.split("|")[0]||"").trim();
    const sub=String((storeSettings&&(storeSettings.subtitle||storeSettings.description))||"").trim();
    const eyebrow=document.querySelector(".hero-eyebrow");
    if(eyebrow && nm) eyebrow.innerHTML='<span class="hero-dot"></span> '+nm.replace(/[<>&]/g,"")+(sub?(" · "+sub.replace(/[<>&]/g,"")):"");
    const lede=document.querySelector(".hero-lede");
    if(lede && sub) lede.textContent=sub;
    const h1=document.querySelector(".hero h1");
    if(h1 && nm) h1.innerHTML='أهلاً بك في <span class="accent-word">'+nm.replace(/[<>&]/g,"")+'</span>';
    document.title=nm? (nm+" | متجر مستقل") : document.title;
    /* غلاف المتجر: صورة عريضة فوق الهيرو لو المتجر عنده غلاف */
    try{
      var coverSrc=String((storeSettings&&(storeSettings.coverUrl||storeSettings.cover||storeSettings.coverImage))||"").trim();
      var heroEl=document.querySelector(".hero");
      if(coverSrc && heroEl){
        var cov=document.getElementById("noorHeroCover");
        if(!cov){ cov=document.createElement("div"); cov.id="noorHeroCover"; heroEl.insertBefore(cov, heroEl.firstChild); }
        var ci=cov.querySelector("img");
        if(!ci){ ci=document.createElement("img"); ci.alt=""; ci.decoding="async"; ci.loading="eager"; cov.appendChild(ci); }
        if(ci.getAttribute("src")!==coverSrc){ ci.src=coverSrc; }
        if(!document.getElementById("noorHeroCoverStyle")){
          var st=document.createElement("style"); st.id="noorHeroCoverStyle";
          st.textContent='#noorHeroCover{position:relative;width:100%;max-width:720px;margin:0 auto 18px;border-radius:20px;overflow:hidden;background:#0b0b0f;box-shadow:0 18px 50px rgba(0,0,0,.28)}'
            +'#noorHeroCover img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;object-position:center 42%}'
            +'@media(max-width:640px){#noorHeroCover{max-width:100%;border-radius:14px;margin-bottom:12px}}';
          document.head.appendChild(st);
        }
      }
    }catch(_){}
    /* المتجر المستقل مالوش لازمة يعرض بوابة باقي المتاجر */
    document.querySelectorAll(".store-switch-pill").forEach(function(el){ el.style.display="none"; });
    /* صور متجر النور نفسه (بانر الإعلان واللوجو القديم) مش بتظهر في متجر تاني */
    try{
      document.querySelectorAll("img").forEach(function(im){
        const src=String(im.getAttribute("src")||"");
        if(/ad-square-1080|intro-logo\.webp|intro-v2\.mp4|icon-192\.png|icon-180\.png/.test(src)){ im.style.display="none"; im.removeAttribute("src"); }
      });
      const banner=document.getElementById("noorAdBanner"); if(banner) banner.style.display="none";
      document.querySelectorAll('link[rel="apple-touch-icon"]').forEach(function(l){ if(ownLogo) l.setAttribute("href",ownLogo); });
    }catch(_){}
    /* شريط الأقسام بتاع متجر النور مش بتاع متجر تاني */
    try{
      document.querySelectorAll(".service-band, .marquee, .ticker, .noor-marquee, .brand-marquee").forEach(function(el){
        if(/أدوات كهربائية|مفاتيح ومقابس|المحلة والغربية/.test(el.textContent||"")) el.style.display="none";
      });
    }catch(_){}
    /* مفيش اسم متجر النور في أي مكان في صفحة متجر تاني */
    noorTenantTextSweep();
    setTimeout(noorTenantTextSweep, 1200);
    setTimeout(noorTenantTextSweep, 3500);
    setTimeout(noorTenantTextSweep, 7000);
    try{
      if(!window.__noorTenantSweepObs){
        window.__noorTenantSweepObs=new MutationObserver(function(recs){ var hit=false; for(var i=0;i<recs.length&&!hit;i++){ var ns=recs[i].addedNodes; for(var j=0;j<ns.length;j++){ if(String(ns[j].textContent||"").indexOf("متجر النور")>=0){hit=true;break;} } } if(!hit||window.__noorSweepBusy) return; window.__noorSweepBusy=true; setTimeout(function(){ window.__noorSweepBusy=false; noorTenantTextSweep(); }, 800); });
        window.__noorTenantSweepObs.observe(document.body,{childList:true,subtree:true});
      }
    }catch(_){}
  }catch(_){}
}
function noorTenantTextSweep(){
  try{
    if(activeStoreId==="main") return;
    const nm=String((storeSettings&&storeSettings.name)||"").trim();
    if(!nm) return;
    /* اللوجو بتاع المتجر نفسه: لو عنده لوجو بنعرضه، ولو مفيش بنعرض الاسم مش لوجو متجر تاني */
    const lg=document.getElementById("storeLogo");
    let ownLogo=String((storeSettings&&(storeSettings.logo||storeSettings.logoUrl||storeSettings.storeLogo))||"").trim();
    if(!ownLogo && /^[A-Za-z0-9_-]{1,150}$/.test(String(activeStoreId||""))) ownLogo="./logos/"+activeStoreId+".webp?v=4";
    if(lg){
      if(ownLogo){
        try{ const brandEl=document.getElementById("storeBrand"); if(brandEl) brandEl.classList.add("has-logo"); }catch(_){}
        try{ const bi=document.querySelector(".brand-icon"); if(bi) bi.style.display="none"; }catch(_){}
        lg.style.display="";
        lg.style.borderRadius="50%"; lg.style.objectFit="cover"; lg.style.background="transparent";
        lg.onerror=function(){ lg.style.display="none"; };
        lg.src=ownLogo;
      } else { lg.removeAttribute("src"); lg.style.display="none"; }
    }
    if(ownLogo){
      try{
        let ic=document.querySelector('link[rel="icon"]');
        if(!ic){ ic=document.createElement("link"); ic.rel="icon"; document.head.appendChild(ic); }
        ic.href=ownLogo;
        /* أيقونة مربعة للعلامة لو موجودة: بتستخدم كـfavicon وكأيقونة تطبيق */
        try{
          if(/^[A-Za-z0-9_-]{1,150}$/.test(String(activeStoreId||""))){
            var iconPath="./logos/"+activeStoreId+"-icon.png?v=2";
            var probe=new Image();
            probe.onload=function(){
              try{ ic.href=iconPath; }catch(_){}
              try{ document.querySelectorAll('link[rel="apple-touch-icon"]').forEach(function(l){ l.setAttribute("href",iconPath); }); }catch(_){}
            };
            probe.src=iconPath;
          }
        }catch(_){}
        let og=document.querySelector('meta[property="og:image"]');
        if(!og){ og=document.createElement("meta"); og.setAttribute("property","og:image"); document.head.appendChild(og); }
        og.setAttribute("content",ownLogo);
      }catch(_){}
    }
    /* الصفات كمان: alt و title و aria-label و placeholder */
    try{
      document.querySelectorAll("[alt],[title],[aria-label],[placeholder]").forEach(function(el){
        ["alt","title","aria-label","placeholder"].forEach(function(at){
          const v=el.getAttribute(at);
          if(v && v.indexOf("متجر النور")>=0) el.setAttribute(at, v.split("متجر النور").join(nm));
        });
      });
      document.querySelectorAll('meta[name="apple-mobile-web-app-title"]').forEach(function(m){ m.setAttribute("content", nm); });
    }catch(_){}
    const walker=document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    let node, guard=0;
    while((node=walker.nextNode()) && guard<8000){
      guard++;
      const v=node.nodeValue;
      if(v && v.indexOf("متجر النور")>=0) node.nodeValue=v.split("متجر النور").join(nm);
    }
  }catch(_){}
}

function applyStoreVisibility(){
    const screen=document.getElementById("storeClosedScreen");
    if(!screen) return;

    const open = storeIsOpen === true && noorWithinWorkingHours();
    /* v389: «إظهار رسالة الإغلاق» من اللوحة كان بيتحفظ والمتجر بيجاهله */
    try{ const cm=document.getElementById("storeClosedMessage"); if(cm) cm.hidden = !!(storeSettings && storeSettings.showClosedMessage===false); }catch(_){}
    try{ const nm=document.getElementById("storeSceneName"); if(nm && typeof noorStoreDisplayName==="function") nm.textContent=noorStoreDisplayName(); }catch(_){}

    const cartEl=document.getElementById("cart");
    const overlayEl=document.getElementById("overlay");

    /* v424: نقفل السلة بس عند الانتقال للإغلاق، مش مع كل تحديث إعدادات. */
    const wasOpen=window.__noorStoreWasOpen;
    window.__noorStoreWasOpen=open;
    const sign=document.getElementById("storeSceneSign");
    const bubble=document.getElementById("storeSceneBubble");
    const statusText=document.getElementById("storeClosedStatusText");
    const reduceMotion=!!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    if(open){
        if(wasOpen===false){ cartEl?.classList.remove("open"); overlayEl?.classList.remove("show"); }
        /* v438: لو العميل كان شايف شاشة القفل والإدارة فتحت، الستارة تطلع
           واللافتة تتقلب «مفتوح» والشخصية تنط، وبعدها الشاشة تختفي. */
        if(screen.classList.contains("is-opening")){
            /* تحديث إعدادات وصل أثناء حركة الفتح: سيب الستارة تكمل */
        }else if(wasOpen===false && !screen.hidden && screen.classList.contains("show")){
            if(sign) sign.textContent="مفتوح";
            if(bubble) bubble.textContent="أهلًا بيك، فتحنا 🎉";
            if(statusText) statusText.textContent="حالة المتجر: مفتوح الآن";
            document.body.classList.remove("store-is-closed");
            screen.classList.remove("is-closing");
            screen.classList.add("is-opening");
            screen.setAttribute("aria-hidden","false");
            clearTimeout(window.__noorStoreOpenTimer);
            window.__noorStoreOpenTimer=setTimeout(function(){
                if(window.__noorStoreWasOpen!==true) return;
                screen.classList.remove("show","is-opening");
                screen.hidden=true;
                screen.setAttribute("aria-hidden","true");
                if(sign) sign.textContent="مغلق";
                if(bubble) bubble.textContent="نعود لكم قريبًا ❤️";
                if(statusText) statusText.textContent="حالة المتجر: مغلق حاليًا";
            }, reduceMotion?60:1950);
        }else{
            clearTimeout(window.__noorStoreOpenTimer);
            document.body.classList.remove("store-is-closed");
            screen.classList.remove("show","is-opening","is-closing");
            screen.hidden=true;
            screen.setAttribute("aria-hidden","true");
        }
    }else{
        clearTimeout(window.__noorStoreOpenTimer);
        cartEl?.classList.remove("open");
        overlayEl?.classList.remove("show");
        document.getElementById("notificationPanel")?.classList.remove("show"); document.body.classList.remove("noor-notifications-open");
        document.getElementById("nameModal")?.classList.remove("show");
        document.getElementById("productModal")?.classList.remove("show");
        if(sign) sign.textContent="مغلق";
        if(bubble) bubble.textContent="نعود لكم قريبًا ❤️";
        if(statusText) statusText.textContent="حالة المتجر: مغلق حاليًا";
        document.body.classList.add("store-is-closed");
        screen.hidden=false;
        screen.classList.add("show");
        screen.setAttribute("aria-hidden","false");
        /* v438: القفل وهو العميل جوه: الستارة تنزل قدام عينه */
        if(wasOpen===true && !reduceMotion){
            screen.classList.remove("is-opening");
            screen.classList.remove("is-closing");
            void screen.offsetWidth;
            screen.classList.add("is-closing");
            clearTimeout(window.__noorStoreCloseTimer);
            window.__noorStoreCloseTimer=setTimeout(function(){ screen.classList.remove("is-closing"); },1300);
        }else if(!screen.classList.contains("is-closing")){
            screen.classList.remove("is-opening","is-closing");
        }
    }
}

function maybeOpenCustomerName(){
    // اتشالت: المتجر مفتوح للزوار من غير اسم. الاسم والتليفون بيتطلبوا وقت الطلب فقط.
    applyCustomerToUI();
}

function applySeasonTheme(theme){
    const value=["normal","ramadan","eid"].includes(String(theme||"normal"))?String(theme||"normal"):"normal";
    document.body.classList.remove("season-theme-ramadan","season-theme-eid");
    if(value==="ramadan") document.body.classList.add("season-theme-ramadan");
    if(value==="eid") document.body.classList.add("season-theme-eid");
    const themeMeta=document.querySelector('meta[name="theme-color"]');
    if(themeMeta) themeMeta.setAttribute("content",value==="ramadan"?"#059669":value==="eid"?"#0d9488":"#f97316");
    const badge=document.getElementById("seasonThemeBadge");
    if(badge){
        const labels={normal:"☀️ المظهر العادي",ramadan:"🌙 رمضان كريم",eid:"🎉 عيد سعيد"};
        const messages={normal:"المتجر بمظهره العادي ☀️",ramadan:"رمضان كريم من متجر النور 🌙",eid:"عيد سعيد من متجر النور 🎉"};
        badge.textContent=labels[value]||"";
        badge.hidden=false;
        badge.removeAttribute("hidden");
        const bg=value==="ramadan"?"#065f46":(value==="eid"?"#0f766e":"#ffffff");
        const fg=value==="normal"?"#065f46":"#ffffff";
        const bd=value==="ramadan"?"#fbbf24":(value==="eid"?"#facc15":"rgba(0,0,0,.10)");
        badge.style.cssText="display:inline-flex;align-items:center;gap:5px;position:absolute;left:10px;top:50%;transform:translateY(-50%);font-family:Cairo,Tajawal,system-ui,sans-serif;font-weight:900;font-size:11px;line-height:1;padding:4px 9px;border-radius:999px;white-space:nowrap;letter-spacing:0;background:"+bg+";color:"+fg+";border:1px solid "+bd+";box-shadow:0 2px 8px rgba(0,0,0,.25);cursor:pointer;z-index:5";
        try{
            const topBar=document.querySelector(".top-bar");
            if(topBar && badge.parentElement!==topBar){ topBar.style.position=topBar.style.position||"relative"; topBar.appendChild(badge); }
        }catch(_){}
        badge.style.cursor="pointer";
        badge.onclick=()=>{ try{ toast(messages[value]||""); }catch(_){ badge.title=messages[value]||""; } };
    }
    try{ if(window.noorApplySeason) window.noorApplySeason(value); }catch(_){}
}

function updatePublicChatAvailability(){
    const dot=document.getElementById("publicChatLiveDot");
    const pause=document.getElementById("publicChatPaused");
    const input=document.getElementById("chatInput");
    const send=document.querySelector("#chatWindow .chat-send");
    const dock=document.getElementById("publicChatDock");
    const dockStatus=document.getElementById("publicChatDockStatus");
    const roomStatus=document.getElementById("publicRoomStatus");
    const roomPaused=document.getElementById("publicRoomPaused");
    const roomInput=document.getElementById("publicRoomInput");
    const roomSend=document.getElementById("publicRoomSend");
    if(dot) dot.classList.toggle("off",!publicChatEnabled);
    if(dock){dock.classList.toggle("paused",!publicChatEnabled);dock.setAttribute("aria-label",publicChatEnabled?"رسائل الأعضاء العامة المباشرة":"المحادثة العامة متوقفة مؤقتًا");}
    if(dockStatus) dockStatus.textContent=publicChatEnabled?"مباشر":"متوقفة";
    const mutedUntil=publicChatModerationState?.mutedUntil?.toDate?publicChatModerationState.mutedUntil.toDate().getTime():Number(publicChatModerationState?.mutedUntil||0);
    const memberRestriction=publicChatModerationState?.blocked?"تم منعك من المحادثة العامة":(mutedUntil>Date.now()?`أنت مكتوم حتى ${new Date(mutedUntil).toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"})}`:"");
    const roomUnavailable=!publicChatEnabled||!!memberRestriction;
    if(roomStatus){roomStatus.textContent=roomUnavailable?(memberRestriction?"مقيّدة لحسابك":"متوقفة مؤقتًا"):"مباشرة الآن";roomStatus.classList.toggle("off",roomUnavailable);}
    if(roomPaused){roomPaused.hidden=!roomUnavailable;roomPaused.textContent=memberRestriction||(!publicChatEnabled?"المحادثة العامة متوقفة حاليًا من إدارة المتجر. يمكنك قراءة الرسائل السابقة.":"");}
    if(roomInput){roomInput.disabled=roomUnavailable;roomInput.placeholder=roomUnavailable?(memberRestriction||"المحادثة متوقفة مؤقتًا؛ يمكنك قراءة الرسائل فقط"):"اكتب رسالة لكل أعضاء المتجر...";}
    if(roomSend) roomSend.disabled=roomUnavailable;
    if(pause) pause.hidden=!(currentCustomerChatMode==="public"&&!publicChatEnabled);
    if(input&&currentCustomerChatMode==="public"){input.disabled=!publicChatEnabled;input.placeholder=publicChatEnabled?"اكتب رسالة تظهر لكل العملاء...":"المحادثة العامة متوقفة مؤقتًا";}
    if(send&&currentCustomerChatMode==="public") send.disabled=!publicChatEnabled;
}

function subscribeStoreBanner(){
    if(activeStoreId==="main") return;
    try{
        onSnapshot(doc(db,"stores",activeStoreId,"settings","store"), snap=>{
            const d=snap.exists()?snap.data():{};
            try{ noorApplyBanner(d.bannerImage, d.bannerSize); }catch(_){}
            try{ noorApplyAdsSize(d.adsStripSize); }catch(_){}
        }, ()=>{ try{ noorApplyBanner(""); }catch(_){} });
    }catch(_){ try{ noorApplyBanner(""); }catch(__){} }
}

/* لو كتابة إعدادات المتجر في مستند الإعدادات مرفوضة، بنقرا نسخة على مستند المتجر نفسه */
async function noorLoadStoreDocSettings(){
    try{
        const sid=String(typeof activeStoreId!=="undefined"?activeStoreId:"main");
        if(!sid||sid==="main") return;
        const snap=await getDoc(firestoreDoc(db,"stores",sid));
        if(!snap||!snap.exists()) return;
        const d=snap.data()||{};
        const extra=(d.settings&&typeof d.settings==="object")?d.settings:null;
        window.__noorSettingsGot=true;
        if(!extra) return;
        storeSettings={...storeSettings,...extra};
        try{ noorSyncIntroVideo(extra,sid); }catch(_){}
        try{ applyStoreVisibility(); }catch(_){}
        try{ noorApplyFeatureSwitches(); }catch(_){}
        try{ noorApplyUiVisibility(); }catch(_){}
        try{ noorApplyStoreNameBranding(); }catch(_){}
        try{ renderCart(); }catch(_){}
    }catch(_){}
}
window.noorLoadStoreDocSettings=noorLoadStoreDocSettings;
/* فيديو مقدمة المتجر من الإدارة: الإعدادات تتخزن محليًا للفتح الجاي،
   والفيديو المجزأ ما يتجابش غير لو شاشة المقدمة ظاهرة فعلًا والنت مش ضعيف. */
let noorIntroVideoPromiseFor="";
async function noorFetchIntroVideo(cfg){
    try{
        /* v390: نسخة محفوظة على الجهاز بنفس رقم النسخة = تشغيل فوري */
        const cacheKey="./intro-custom/"+encodeURIComponent(cfg.videoId)+"?v="+Number(cfg.version||0);
        try{
            if(window.caches){
                const cache=await caches.open("noor-intro-video-v1");
                const hit=await cache.match(cacheKey);
                if(hit){ const b=await hit.blob(); if(b&&b.size){ const u=URL.createObjectURL(b); try{ if(window.__noorIntroSetVideo) window.__noorIntroSetVideo(u,{videoId:cfg.videoId}); }catch(_){} return u; } }
            }
        }catch(_){}
        try{ await noorAnonSignIn(); }catch(_){}
        const snap=await getDocs(query(collection(db,"storeIntroVideo",cfg.videoId,"chunks"),orderBy("index")));
        const parts=snap.docs.map(d=>d.data()).sort((a,b)=>Number(a.index)-Number(b.index));
        if(!parts.length) return "";
        const bin=parts.map(part=>{const s=atob(String(part.data||""));const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;});
        const blob=new Blob(bin,{type:cfg.mime||"video/mp4"});
        const url=URL.createObjectURL(blob);
        try{ if(window.__noorIntroSetVideo) window.__noorIntroSetVideo(url,{videoId:cfg.videoId}); }catch(_){}
        /* نحفظه للزيارة الجاية ونمسح النسخ القديمة، فما يظهرش أنيميشن قديم */
        try{
            if(window.caches){
                const cache=await caches.open("noor-intro-video-v1");
                await cache.put(cacheKey,new Response(blob,{headers:{"Content-Type":cfg.mime||"video/mp4"}}));
                const keys=await cache.keys();
                await Promise.all(keys.filter(k=>!k.url.endsWith(cacheKey.slice(1))).map(k=>cache.delete(k)));
            }
        }catch(_){}
        return url;
    }catch(e){ console.warn("intro video fetch",e&&e.code); return ""; }
}
function noorSyncIntroVideo(data,sid){
    try{
        const cfg={enabled:data.introVideoEnabled!==false,source:String(data.introVideoSource||"default"),videoId:String(data.introVideoId||""),url:String(data.introVideoUrl||""),mime:String(data.introVideoMime||"video/mp4"),version:Number(data.introVideoUpdatedAt||0)};
        try{ localStorage.setItem("noor_intro_video_cfg_"+String(sid||activeStoreId||"main"),JSON.stringify(cfg)); }catch(_){}
        /* v390: أحدث إعداد يتطبق على شاشة المقدمة الواقفة فورًا (جديد/افتراضي/إيقاف) */
        try{ if(window.__noorIntroApplyCfg) window.__noorIntroApplyCfg(cfg); }catch(_){}
        if(cfg.source!=="custom"||!cfg.videoId||cfg.url) return;
        /* v386: على النت الضعيف ما بنجيبش الفيديو مقدمًا، بس بنسجّل
           دالة تجيبه أول ما العميل يضغط بدء، فالمقدمة ما تختفيش. */
        window.__noorIntroFetchCustom=function(){
            if(noorIntroVideoPromiseFor===cfg.videoId&&window.__noorIntroVideoPromise) return window.__noorIntroVideoPromise;
            noorIntroVideoPromiseFor=cfg.videoId;
            window.__noorIntroVideoPromise=noorFetchIntroVideo(cfg);
            return window.__noorIntroVideoPromise;
        };
        if(window.__noorIntroSlow) return;
        if(!document.getElementById("noorVIntro")&&!window.__noorIntroCustomId) return;
        window.__noorIntroFetchCustom();
    }catch(_){}
}
window.noorSyncIntroVideo=noorSyncIntroVideo;
function subscribeStoreSettings(){
    if(storeSettingsUnsubscribe) storeSettingsUnsubscribe();

    // نستخدم آخر حالة معروفة من لوحة التحكم فورًا، ثم نحدّثها لحظيًا من Firebase.
    applyStoreVisibility();

    /* لو الإعدادات ما وصلتش في 3 ثواني (قناة SDK معلقة) بنقراها من REST */
    setTimeout(function(){ try{ if(!window.__noorSettingsGot) noorRestStoreSettings(); }catch(_){} }, 3000);
    storeSettingsUnsubscribe=onSnapshot(
        doc(db,"settings","store"),
        snap=>{
            window.__noorSettingsGot=true;
            if(!snap.exists()){
                publicChatEnabled=true;
                applySeasonTheme("normal");
                updatePublicChatAvailability();
                storeIsOpen=!storeDisabledByRegistry;
                localStorage.setItem(storeLocalKey("noor_store_state"), JSON.stringify({
                    open:true,
                    syncedAt:Date.now()
                }));
                applyStoreVisibility();
                document.getElementById("storeClosedTitle").innerHTML="المتجر <span>مغلق حاليًا</span>";
                document.getElementById("storeClosedMessage").textContent="المتجر غير متاح حاليًا. برجاء العودة لاحقًا.";
                return;
            }

            const data=snap.data();
            try{ window.__noorStoreSettingsCache=data; if(data.chatPresence) window.__noorAdminPresence=data.chatPresence; noorRenderChatChrome(); }catch(e){}
            try{ window.__noorStoresPromoSettings=data; if(typeof noorMaybeShowStoresPromo==="function") noorMaybeShowStoresPromo(); }catch(_){}
            try{ if(typeof window.noorSchedulePushPrompt==="function")window.noorSchedulePushPrompt(250,true); }catch(_){}
            try{ if(activeStoreId==="main") noorSyncIntroVideo(data,"main"); }catch(_){}
            storeSettings={...storeSettings,...data};
            try{ noorApplyStoreAccent(); }catch(_){}
            try{ createCategories(); }catch(_){}
            try{ if(window.filterProducts) filterProducts(); }catch(_){}
            try{ if(typeof renderBestSellers==="function") renderBestSellers(); }catch(_){}
            try{ if(typeof renderFavoritesSection==="function") renderFavoritesSection(); }catch(_){}
            try{ noorApplyFeatureSwitches(); }catch(_){}
            try{ noorApplyUiVisibility(); }catch(_){}
            try{ noorApplyStoreNameBranding(); }catch(_){}
            try{ noorBrandClosedScreen(); }catch(_){}
            try{ noorLoadStoreDocSettings(); }catch(_){}
            try{ noorApplyTenantBranding(); }catch(_){}
            /* إعدادات المتجر بتوصل بعد أول رسم للسلة: بنعيد بناء أجزاء المطعم بعدها */
            try{ renderCart(); }catch(_){}
            try{ if(window.noorDhikrSync) window.noorDhikrSync(data.dhikrCard); }catch(_){}
            try{ if(activeStoreId==="main"){ noorApplyBanner(data.bannerImage, data.bannerSize); noorApplyAdsSize(data.adsStripSize); } }catch(_){}
            if(typeof noorApplyStoreMusic==="function") noorApplyStoreMusic(data.musicUrl);
            publicChatPinnedMessage=data.publicChatPinnedMessage||null;
            if(typeof renderPublicChatDock==="function")renderPublicChatDock(window.__noorPublicChatLatestMessages||[]);
            const previousAdminBadgeStyle=publicChatAdminBadgeStyle;
            publicChatAdminBadgeStyle=noorNormalizeChatBadgeStyle(data.adminVerifiedBadgeStyle||"gold");
            if(previousAdminBadgeStyle!==publicChatAdminBadgeStyle && window.__noorPublicChatLatestMessages && typeof renderPublicChatMessages==="function") renderPublicChatMessages(window.__noorPublicChatLatestMessages);
            publicChatEnabled=data.publicChatEnabled!==false;
            applySeasonTheme(data.seasonTheme||"normal");
            updatePublicChatAvailability();
            renderStoreInformation();
            const logo=data.logo||data.logoUrl||data.storeLogo||(activeStoreId==="main"?"./logos/main-logo.webp":"");

            const logoEl=document.getElementById("storeLogo");
            const brandEl=document.getElementById("storeBrand");
            if(logoEl && brandEl){
                if(logo){logoEl.src=logo;brandEl.classList.add("has-logo");}
                else{logoEl.removeAttribute("src");brandEl.classList.remove("has-logo");}
            }
            const brandName=document.querySelector(".brand-text strong");
            if(brandName && data.name){brandName.textContent=data.name;document.title=`${data.name} | المتجر الإلكتروني`;if(noorChatPageMode){const chatTitle=document.querySelector("#chatWindow .chat-header-info strong");if(chatTitle)chatTitle.textContent=`دردشة ${data.name}`;}}
            if(brandName){let verified=brandName.querySelector(".store-verified-badge");if(data.verifiedBadge===true){if(!verified){verified=document.createElement("span");verified.className="store-verified-badge";verified.title="علامة توثيق المتجر";verified.setAttribute("aria-label","متجر موثق");verified.innerHTML='<i class="fa-solid fa-circle-check"></i>';brandName.appendChild(verified);}}else if(verified)verified.remove();}
            if(data.subtitle){const subtitle=document.querySelector(".brand-text small");if(subtitle)subtitle.textContent=data.subtitle;}

            storeIsOpen = !storeDisabledByRegistry && (
                data.open!==undefined ? data.open===true :
                data.storeOpen!==undefined ? data.storeOpen===true :
                data.isOpen!==undefined ? data.isOpen===true :
                true
            );

            localStorage.setItem(storeLocalKey("noor_store_state"), JSON.stringify({
                open:storeIsOpen,
                syncedAt:Date.now()
            }));

            const screen=document.getElementById("storeClosedScreen");
            const title=document.getElementById("storeClosedTitle");
            const message=document.getElementById("storeClosedMessage");

            if(title) title.innerHTML=`المتجر <span>${escapeHTML(data.closedTitle||"مغلق حاليًا")}</span>`;
            if(message) message.textContent=data.closedMessage||"تم إغلاق المتجر مؤقتًا. يمكنك العودة لاحقًا لمتابعة التسوق.";

            applyStoreVisibility();

            const old=document.getElementById("storeStatusBadge");
            if(old) old.remove();

            const badge=document.createElement("span");
            badge.id="storeStatusBadge";
            badge.className="store-status-badge "+(storeIsOpen?"open":"closed");
            badge.innerHTML=storeIsOpen
                ? '<i class="fa-solid fa-circle"></i> المتجر مفتوح'
                : '<i class="fa-solid fa-circle"></i> المتجر مغلق';

            const brandText=document.querySelector(".brand-text");
            if(brandText) brandText.appendChild(badge);

            if(storeIsOpen) applyCustomerToUI();
        },
        err=>{
            console.error("Store settings error:",err);
            // لا نعرض شاشة الإغلاق بسبب خطأ مؤقت في الاتصال.
            // نحتفظ بآخر حالة محفوظة محليًا.
            applyStoreVisibility();
        }
    );
}

/* ================= APPLICATIONS ================= */
window.submitApplication=async function(){
    if(!ensureCustomer()) return;
    if(!await verifyCustomerAllowed()) return;
    const name=document.getElementById("applicationName").value.trim() || customer.name;
    const phone=document.getElementById("applicationPhone").value.trim();
    const title=document.getElementById("applicationTitle").value.trim();
    const receive=document.getElementById("applicationReceive").value.trim();
    const details=document.getElementById("applicationDetails").value.trim();
    if(name.length<2 || phone.length<7 || title.length<2 || details.length<5){toast("اكمل بيانات التقديم والطلب بالتفصيل","error");return;}
    const status=document.getElementById("applicationStatus"); status.textContent="جاري إرسال التقديم...";
    try{
        await addDoc(collection(db,"applications"),{customerId:customer.id,customerName:name,phone,title,receiveAt:receive,details,status:"new",createdAt:serverTimestamp()});
        await setDoc(doc(db,"customers",customer.id),{name,phone,lastSeen:serverTimestamp()},{merge:true});
        customer={...customer,name,phone}; localStorage.setItem(storeLocalKey("noor_customer"),JSON.stringify(customer));
        status.innerHTML="تم إرسال التقديم بنجاح ✅ وسيظهر في لوحة التحكم."; toast("تم إرسال التقديم بنجاح ✅");
    }catch(e){console.error(e);status.textContent="تعذر إرسال التقديم";toast("تعذر إرسال التقديم","error");}
};

/* ================= PRODUCTS ================= */

/* ================= MULTI STORE DIRECTORY / STORE CHOOSER / CHAT PAGE ================= */
let storeDirectoryUnsubscribe=null;
let storeChoiceRenderSignature="";
let noorChoiceMotionTimers=[];
let noorChoiceMotionWatchTimer=null;
function noorChoiceLandingVisible(){
    const landing=document.getElementById("storeChoiceLanding");
    if(!landing||!document.documentElement.classList.contains("store-choice-mode"))return false;
    if(document.documentElement.hasAttribute("data-noor-gate")||window.__noorIntroRunning)return false;
    const style=getComputedStyle(landing),rect=landing.getBoundingClientRect();
    return style.display!=="none"&&style.visibility!=="hidden"&&rect.width>0&&rect.height>0;
}
function noorChoiceShowAll(){
    noorChoiceMotionTimers.forEach(timer=>clearTimeout(timer));
    noorChoiceMotionTimers=[];
    if(noorChoiceMotionWatchTimer){clearInterval(noorChoiceMotionWatchTimer);noorChoiceMotionWatchTimer=null;}
    document.querySelectorAll("#storeChoiceGrid .noor-choice-card").forEach(card=>card.classList.add("noor-choice-in"));
    document.documentElement.classList.remove("noor-choice-motion-pending");
}
function noorChoiceStartMotion(){
    const cards=[...document.querySelectorAll("#storeChoiceGrid .noor-choice-card")];
    if(!cards.length)return false;
    if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches){noorChoiceShowAll();return true;}
    noorChoiceMotionTimers.forEach(timer=>clearTimeout(timer));
    noorChoiceMotionTimers=[];
    window.__noorChoiceMotionStarted=true;
    if(window.__noorChoiceMotionFallback){clearTimeout(window.__noorChoiceMotionFallback);window.__noorChoiceMotionFallback=null;}
    document.documentElement.classList.add("noor-choice-motion-pending");
    cards.forEach((card,index)=>{
        if(card.classList.contains("noor-choice-in"))return;
        noorChoiceMotionTimers.push(setTimeout(()=>card.classList.add("noor-choice-in"),index*1000));
    });
    /* fallback: مهما حصل، الكل يظهر بعد آخر متجر بثانيتين بدل تعليق على شاشة فارغة */
    noorChoiceMotionTimers.push(setTimeout(noorChoiceShowAll,cards.length*1000+2000));
    return true;
}
function noorChoiceScheduleMotion(){
    if(!isStoreChoiceLanding)return;
    if(noorChoiceLandingVisible()){noorChoiceStartMotion();return;}
    if(noorChoiceMotionWatchTimer)return;
    let ticks=0;
    noorChoiceMotionWatchTimer=setInterval(()=>{
        ticks++;
        if(noorChoiceLandingVisible()){
            clearInterval(noorChoiceMotionWatchTimer);noorChoiceMotionWatchTimer=null;
            noorChoiceStartMotion();
        }else if(ticks>=150){
            /* دقيقة انتظار كحد أقصى وبعدها اظهر الكل */
            noorChoiceShowAll();
        }
    },200);
}
function noorStoreChoiceEmojis(store={}){
    const text=`${store.name||""} ${store.subtitle||""} ${store.description||""}`.toLowerCase();
    if(/docen|دوسن|مأكول|مطعم|أكل|اكل|ساندوتش|برجر|بيتزا/.test(text))return{main:"🍔",a:"🔥",b:"😋"};
    if(/موضه|موضة|ملابس|فاشون|fashion|clothes/.test(text))return{main:"👕",a:"✨",b:"🛍️"};
    if(/نور|كهرب|منزل|مطبخ/.test(text))return{main:"💡",a:"👑",b:"✨"};
    return{main:"🏪",a:"✨",b:"🛍️"};
}
function noorStoreChoiceIcon(store={}){
    const e=noorStoreChoiceEmojis(store);
    return `<span class="noor-choice-icon"><span class="noor-choice-emoji" aria-hidden="true">${e.main}</span><span class="noor-choice-mini noor-choice-mini--a" aria-hidden="true">${e.a}</span><span class="noor-choice-mini noor-choice-mini--b" aria-hidden="true">${e.b}</span></span>`;
}
function renderStoreChoices(rows=[],errorMessage=""){
    const host=document.getElementById("storeChoiceGrid");
    const status=document.getElementById("storeChoiceStatus");
    if(!host)return;
    const signature=JSON.stringify([errorMessage,rows.map(store=>[store.id,store.name,store.subtitle,store.description])]);
    if(signature===storeChoiceRenderSignature&&host.children.length)return;
    storeChoiceRenderSignature=signature;
    const mainCard=`<a class="noor-choice-card noor-choice-main" href="./index.html?store=main" style="--choice-index:0">${noorStoreChoiceIcon({name:"متجر النور"})}<strong>متجر النور</strong><p>المتجر الأساسي ومنتجاته الأصلية وخدماته المعتادة.</p><span class="noor-choice-enter">دخول متجر النور <i class="fa-solid fa-arrow-left"></i></span></a>`;
    const childCards=rows.map((store,index)=>`<a class="noor-choice-card" href="${escapeHTML(noorBuildStoreUrl(store.id))}" style="--choice-index:${index+1}">${noorStoreChoiceIcon(store)}<strong>${escapeHTML(store.name||"متجر مستقل")}</strong><p>${escapeHTML(store.description||store.subtitle||"متجر مستقل، بمنتجات وطلبات ودردشة خاصة به.")}</p><span class="noor-choice-enter">دخول ${escapeHTML(store.name||"المتجر")} <i class="fa-solid fa-arrow-left"></i></span></a>`).join("");
    host.innerHTML=mainCard+(childCards||`<article class="noor-choice-card" style="--choice-index:1">${noorStoreChoiceIcon({})}<strong>متاجر جديدة قريبًا</strong><p>عند إضافة متجر من لوحة التحكم وتفعيله، سيظهر هنا تلقائيًا بجوار متجر النور.</p><span class="noor-choice-enter" style="background:rgba(148,163,184,.15);color:#cbd5e1">لا توجد متاجر إضافية حاليًا</span></article>`);
    if(status)status.textContent=errorMessage||`متجر النور${rows.length?` و${rows.length} متجر مستقل`:""} — اضغط على المتجر الذي تريد الدخول إليه.`;
    noorChoiceScheduleMotion();
}
function renderStoresDirectory(rows=[]){
    const section=document.getElementById("storesDirectorySection"),host=document.getElementById("storesDirectoryGrid");
    if(!section||!host)return;
    /* المتاجر التانية مش بتظهر في قلب لينك متجر النور؛ بتظهر بس في إعلان الأدمن المنبثق */
    section.hidden=true;
    if(activeStoreId!=="main"||!rows.length)return;
    host.innerHTML=rows.map(store=>`<article class="noor-store-card"><strong><i class="fa-solid fa-store" style="color:var(--primary)"></i> ${escapeHTML(store.name||"متجر")}</strong><p>${escapeHTML(store.description||store.subtitle||"تسوق من متجر مستقل بخدمة عملاء وطلبات خاصة به.")}</p><a href="${escapeHTML(noorBuildStoreUrl(store.id))}">دخول المتجر <i class="fa-solid fa-arrow-left"></i></a></article>`).join("");
}
function subscribeStoresDirectory(){
    if(activeStoreId!=="main"||storeDirectoryUnsubscribe)return;
    storeDirectoryUnsubscribe=onSnapshot(firestoreCollection(db,"stores"),snapshot=>{
        const rows=snapshot.docs.map(d=>({id:d.id,...d.data()})).filter(store=>store.active!==false&&store.status!=="inactive");
        window.__noorStoresPromoRows=rows;
        renderStoreChoices(rows);
        renderStoresDirectory(rows);
        try{ noorMaybeShowStoresPromo(); }catch(_){}
    },error=>{
        console.warn("Stores directory listener:",error);
        if(isStoreChoiceLanding)renderStoreChoices([],"تعذر تحميل المتاجر الإضافية. يمكنك دخول متجر النور الآن، وحاول مرة أخرى بعد شوية.");
        const section=document.getElementById("storesDirectorySection");if(section)section.hidden=true;
    });
}


/* ===== إعلان المتاجر التانية: بطاقة منبثقة يتحكم فيها الأدمن، واللينك الافتراضي لمتجر النور بس ===== */
function noorStoresPromoSelectedRows(){
    const cfg=window.__noorStoresPromoSettings||{};
    const rows=Array.isArray(window.__noorStoresPromoRows)?window.__noorStoresPromoRows:[];
    const ids=Array.isArray(cfg.storesPromoStoreIds)?cfg.storesPromoStoreIds.map(String):[];
    if(!ids.length)return rows;
    const byId=new Map(rows.map(r=>[String(r.id),r]));
    return ids.map(id=>byId.get(id)).filter(Boolean);
}
function noorRenderStoresPromo(){
    const cfg=window.__noorStoresPromoSettings||{};
    const title=document.getElementById("noorStoresPromoTitle");
    const subtitle=document.getElementById("noorStoresPromoSubtitle");
    const list=document.getElementById("noorStoresPromoList");
    if(!list)return [];
    if(title)title.textContent=String(cfg.storesPromoTitle||"سيب الحيرة علينا").slice(0,80);
    if(subtitle)subtitle.textContent=String(cfg.storesPromoSubtitle||"رشحنا لك أماكن هتظبط مزاجك، وطلبك لحد باب بيتك.").slice(0,180);
    const rows=noorStoresPromoSelectedRows();
    list.innerHTML=rows.map(store=>{
        const logo=String(store.logo||store.logoUrl||store.storeLogo||"").trim();
        const emoji=noorStoreChoiceEmojis(store).main;
        const logoHtml=logo?`<img src="${escapeHTML(logo)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`:escapeHTML(emoji);
        return `<a class="noor-stores-promo-row" href="${escapeHTML(noorBuildStoreUrl(store.id))}"><span class="noor-stores-promo-logo">${logoHtml}</span><span class="noor-stores-promo-text"><strong>${escapeHTML(store.name||"متجر مستقل")}</strong><small>${escapeHTML(store.description||store.subtitle||"ادخل المتجر وشوف منتجاته")}</small></span><span class="noor-stores-promo-arrow" aria-hidden="true">←</span></a>`;
    }).join("");
    return rows;
}
let noorStoresPromoTimer=0;
function noorStoresPromoVersion(){
    const cfg=window.__noorStoresPromoSettings||{};
    /* النسخة بتتغير بس لما الأدمن يعيد إرسال الإعلان؛ الحفظ العادي ما يعيدش ظهوره للي شافه.
       الإعلانات القديمة من غير نسخة بتستخدم وقت آخر تحديث كنسخة ثابتة. */
    return String(cfg.storesPromoVersion||cfg.storesPromoUpdatedAt||"legacy");
}
function noorStoresPromoSeenKey(){
    return "noor_stores_promo_seen_v2_"+noorStoresPromoVersion();
}
function noorStoresPromoWasSeen(){
    try{return localStorage.getItem(noorStoresPromoSeenKey())==="1";}catch(_){return false;}
}
function noorMarkStoresPromoSeen(){
    try{localStorage.setItem(noorStoresPromoSeenKey(),"1");}catch(_){}
}
window.noorCloseStoresPromo=function(markSeen=true){
    /* الإغلاق نهائي لنسخة الإعلان دي على الجهاز ده، لحد ما الأدمن يعيد إرساله بنسخة جديدة */
    window.__noorStoresPromoDismissedVersion=noorStoresPromoVersion();
    if(noorStoresPromoTimer){clearTimeout(noorStoresPromoTimer);noorStoresPromoTimer=0;}
    if(markSeen)noorMarkStoresPromoSeen();
    const el=document.getElementById("noorStoresPromo");
    if(el){el.classList.remove("open");el.hidden=true;el.setAttribute("aria-hidden","true");}
    document.body.style.overflow=""; document.body.classList.remove("noor-promo-open");
    /* لو الأدمن أعاد الإرسال والإعلان القديم كان مفتوح، النسخة الجديدة تظهر بعد قفله */
    if(markSeen)setTimeout(()=>{try{noorMaybeShowStoresPromo();}catch(_){}},350);
    try{ if(typeof window.noorSchedulePushPrompt==="function")window.noorSchedulePushPrompt(500,true); }catch(_){}
};
window.noorOpenStoresPromo=function(manual=false){
    if(activeStoreId!=="main"||isStoreChoiceLanding)return false;
    const cfg=window.__noorStoresPromoSettings||{};
    const version=noorStoresPromoVersion();
    if(!manual&&(cfg.storesPromoEnabled!==true||window.__noorStoresPromoDismissedVersion===version||noorStoresPromoWasSeen()))return false;
    const rows=noorRenderStoresPromo();
    if(!rows.length)return false;
    const el=document.getElementById("noorStoresPromo");
    if(!el)return false;
    el.hidden=false;
    el.removeAttribute("aria-hidden");
    requestAnimationFrame(()=>el.classList.add("open"));
    document.body.style.overflow="hidden"; document.body.classList.add("noor-promo-open");
    el.querySelector(".noor-stores-promo-close")?.focus?.();
    /* أول ما الإعلان يظهر فعلًا يتحسب اتشاف دائمًا لنسخته دي */
    noorMarkStoresPromoSeen();
    return true;
};
function noorMaybeShowStoresPromo(){
    try{
        if(activeStoreId!=="main"||isStoreChoiceLanding)return;
        const cfg=window.__noorStoresPromoSettings||{};
        if(cfg.storesPromoEnabled!==true){
            const el=document.getElementById("noorStoresPromo");
            if(el&&!el.hidden)window.noorCloseStoresPromo(false);
            return;
        }
        const version=noorStoresPromoVersion();
        if(window.__noorStoresPromoDismissedVersion===version||noorStoresPromoWasSeen())return;
        const rows=noorStoresPromoSelectedRows();
        if(!rows.length)return;
        const el=document.getElementById("noorStoresPromo");
        if(el&&!el.hidden)return; /* نسخة جديدة وصلت والقديمة مفتوحة: تستنى لما تتقفل */
        if(noorStoresPromoTimer)return; /* مؤقت واحد بس مهما اتكررت تحديثات الإعدادات والمتاجر */
        /* استنى بوابة الدخول/المقدمة تخلص عشان الإعلان ما يغطيهاش */
        const tryShow=()=>{
            noorStoresPromoTimer=0;
            const latest=window.__noorStoresPromoSettings||{};
            if(latest.storesPromoEnabled!==true)return;
            const latestVersion=noorStoresPromoVersion();
            if(window.__noorStoresPromoDismissedVersion===latestVersion||noorStoresPromoWasSeen())return;
            if(document.documentElement.hasAttribute("data-noor-gate")||window.__noorIntroRunning){noorStoresPromoTimer=setTimeout(tryShow,600);return;}
            window.noorOpenStoresPromo(false);
        };
        noorStoresPromoTimer=setTimeout(tryShow,900);
    }catch(_){}
}
/* إغلاق مباشر على عنصر الإعلان نفسه (capture) عشان X والضغط بره يشتغلوا دايمًا */
(function noorBindStoresPromoClose(){
    const el=document.getElementById("noorStoresPromo");
    if(!el||el.dataset.noorCloseBound==="1")return;
    el.dataset.noorCloseBound="1";
    el.addEventListener("click",function(e){
        if(e.target===el||e.target.closest(".noor-stores-promo-close")){
            e.preventDefault();
            e.stopPropagation();
            window.noorCloseStoresPromo();
        }
    },true);
})();
document.addEventListener("keydown",function(e){
    if(e.key!=="Escape")return;
    const el=document.getElementById("noorStoresPromo");
    if(el&&!el.hidden)window.noorCloseStoresPromo();
});

function applyStoreRouteBrand(name,subtitle=""){
    const storeName=String(name||"متجر مستقل").trim()||"متجر مستقل";
    const brandName=document.querySelector("#storeBrand .brand-text strong");
    const brandSubtitle=document.querySelector("#storeBrand .brand-text small");
    const logo=document.getElementById("storeLogo");
    if(brandName)brandName.textContent=storeName;
    if(brandSubtitle)brandSubtitle.textContent=String(subtitle||storeName);
    if(logo)logo.alt="لوجو "+storeName;
    document.title=storeName+" | متجر مستقل";
    const marquee=document.querySelector(".top-bar .marquee");
    if(marquee)marquee.textContent=`✨ أهلاً بك في ${storeName} ✨ منتجات مختارة بعناية — عروض حصرية — خدمة عملاء مباشرة 💬`;
}
function subscribeActiveStoreStatus(){
    if(activeStoreId==="main"||activeStoreStatusUnsubscribe)return;
    // اعرض هوية المتجر المختار فورًا لتجنب ظهور اسم متجر النور أثناء انتظار Firebase.
    const routeName=noorUrlParams.get("storeName")||"";
    const routeSubtitle=noorUrlParams.get("storeSubtitle")||"";
    if(routeName)applyStoreRouteBrand(routeName,routeSubtitle);
    activeStoreStatusUnsubscribe=onSnapshot(firestoreDoc(db,"stores",activeStoreId),snap=>{
        const data=snap.exists()?snap.data():{};
        const mk=(data&&data.markup)||null;
        noorStoreMarkup=(mk&&(mk.type==="fixed"||mk.type==="percent")&&Number(mk.value)>0)
          ? {type:mk.type,value:Number(mk.value)}
          : {type:"none",value:0};
        noorApplyMarkupToProducts();
        storeDisabledByRegistry=!snap.exists()||data.active===false||data.status==="inactive";
        if(snap.exists()){
            applyStoreRouteBrand(data.name||routeName||data.subtitle||"متجر مستقل",data.subtitle||routeSubtitle||data.name||"متجر مستقل");
        }else{
            document.title="المتجر غير موجود | متاجر النور";
            storeDisabledByRegistry=true;
            const closedTitle=document.getElementById("storeClosedTitle");
            const closedMessage=document.getElementById("storeClosedMessage");
            if(closedTitle)closedTitle.textContent="المتجر غير موجود";
            if(closedMessage)closedMessage.innerHTML='لم نعثر على المتجر المطلوب. <a href="./index.html" style="color:#fdba74;text-decoration:underline">ارجع إلى قائمة المتاجر</a> واختر المتجر الصحيح.';
        }
        if(storeDisabledByRegistry){storeIsOpen=false;applyStoreVisibility();}
        else if(storeSettings.open!==false){storeIsOpen=true;applyStoreVisibility();}
    },error=>{
        console.warn("Active store status listener:",error);
        // لو تعذر تحميل سجل المتجر مؤقتًا، لا نعرض اسم متجر النور على رابط متجر آخر.
        if(routeName)applyStoreRouteBrand(routeName,routeSubtitle);
    });
}
window.openDedicatedChatPage=function(){
    const target=new URL(noorBuildStoreUrl(activeStoreId),location.href);target.searchParams.set("view","chat");location.assign(target.href);
};
window.noorBackFromChat=function(){
    location.assign(noorBuildStoreUrl(activeStoreId));
};
window.noorHandleChatClose=function(){if(noorChatPageMode)window.noorBackFromChat();else if(typeof window.noorBackToService==="function")window.noorBackToService();else window.closeChat();};

function subscribeProducts(){
    products = [];
    noorCatsAll = null;
    noorProductsLastDoc = null;
    noorProductsDone = false;
    noorAutoRestScheduled = false;
    noorLoadProductsPage();
}

/* المنتجات بتيجي على صفحات: أول صفحة بس هي اللي بتأخّر أول رسم، والباقي بزرار "عرض المزيد" أو أول ما تبحث */
const NOOR_PRODUCTS_PAGE = 24;
/* صور المنتجات بقت ملفات على الموقع مش base64 جوه المستند: الرابط بيتكوّن من الـid */
function noorProductThumbUrl(id){ return /^[A-Za-z0-9_-]{1,150}$/.test(String(id||"")) ? ("products/thumbs/"+id+".webp?v=2") : ""; }
function noorProductFullUrl(id){ return /^[A-Za-z0-9_-]{1,150}$/.test(String(id||"")) ? ("products/full/"+id+".webp?v=2") : ""; }
window.noorProductThumbUrl=noorProductThumbUrl; window.noorProductFullUrl=noorProductFullUrl;
/* Only missing WebP files request the original product document. */
const noorProductImageDocs = new Map();
document.addEventListener('error', function(event){
  const img=event.target;
  if(!(img instanceof HTMLImageElement)) return;
  const failed=img.currentSrc||img.src;
  const asset=new URL(failed,location.href);
  const match=asset.href.startsWith(new URL('products/',location.href).href) && asset.pathname.match(/\/products\/(thumbs|full)\/([A-Za-z0-9_-]{1,150})\.webp$/);
  if(!match || img.dataset.noorImageFallback===failed) return;
  event.stopImmediatePropagation();
  img.dataset.noorImageFallback=failed;
  const [,size,id]=match;
  const path=noorRestPath('products/'+encodeURIComponent(id));
  if(!noorProductImageDocs.has(path)){
    noorProductImageDocs.set(path, noorRestGet(path).then(doc=>{
      const f=doc.fields||{};
      return {full:f.image?.stringValue,thumb:f.imageThumb?.stringValue||f.thumb?.stringValue};
    }).catch(()=>null));
  }
  noorProductImageDocs.get(path).then(images=>{
    if(!images || !img.isConnected || img.src!==failed) return;
    const original=size==='thumbs'?images.thumb||images.full:images.full||images.thumb;
    if(!/^(https?:\/\/|data:image\/|\.\.?\/|\/|products\/(?:thumbs|full)\/)/i.test(original||'')) return;
    img.src=original;
    const download=document.getElementById('detailDownloadButton');
    if(img.id==='detailImage' && download?.href===failed) download.href=original;
  });
},true);
/* الحقول اللي بتيجي في قائمة المنتجات — كل حاجة ما عدا image و imageThumb */
const NOOR_LIST_FIELDS=["name","description","price","oldPrice","category","stock","badge","rating","soldCount","featured","active","hidden","salesEnabled","createdAt","updatedAt","imageCompressedAt","videoId","videoUrl","videoPoster","colors","sizes","sizeStock","fabric","care","weightLabel","sellByWeight","weights","kiloPrice","gallery","media","downloadUrl","sku","barcode","kind","sortOrder"];
const NOOR_PRODUCTS_PAGE_FIRST = 24;
let noorProductsLastDoc = null;
let noorProductsDone = false;
let noorProductsLoading = false;
let noorProductsQuiet = false;
let noorAutoRestScheduled = false;

let noorPricesFresh=false, noorCachedShown=0, noorStaleGuardBound=false;
function noorPricesFreshUpdate(){
    window.__noorStale = (!noorPricesFresh && noorCachedShown>0);
    const chip=document.getElementById("noorFreshChip");
    if(chip) chip.hidden = !window.__noorStale;
    const btn=document.getElementById("checkoutButton");
    if(btn) btn.setAttribute("data-stale", window.__noorStale ? "1" : "0");
    if(window.__noorStale && !noorStaleGuardBound && btn){
        noorStaleGuardBound=true;
        btn.addEventListener("click",function(ev){
            if(!noorPricesFresh){
                ev.preventDefault(); ev.stopImmediatePropagation();
                toast("لحظة، بنحدّث الأسعار من المتجر");
            }
        },true);
    }
    try{ renderCart(); }catch(_){}
}

function noorProductsApply(){
    noorProductsChanged();
    filteredProducts = [...products];
    createCategories();
    filterProducts();
    renderBestSellers();
    renderFavoritesSection();
    renderCart();
    noorProductsUpdateMore();
    window.noorSearchCatalogChanged?.();
}

let noorOfferDiscsLoaded=false;
async function noorLoadOfferDiscounts(){
  if(noorOfferDiscsLoaded) return; noorOfferDiscsLoaded=true;
  try{
    const snap=await getDocs(collection(db,"ads"));
    const m={}; const wmap={};
    snap.forEach(function(d){ const o=d.data()||{}; if(o.kind!=="offerCollection"||o.active===false) return;
      if(o.sellByWeight===true){ const gkp=Number(o.kiloPrice||0); const ws=(o.weights&&typeof o.weights==='object')?o.weights:{}; (Array.isArray(o.productIds)?o.productIds:[]).forEach(function(id){ const e=ws[id]||{}; const g=Number(e.grams||0); const k=Number(e.kiloPrice||0)||gkp; if(g>0&&k>0) wmap[String(id)]={grams:g,kiloPrice:k}; }); } const t=String(o.discountType||""); const v=Number(o.discountValue||0); if(!(v>0)) return; if(t!=="percent"&&t!=="fixed") return; (Array.isArray(o.productIds)?o.productIds:[]).forEach(function(id){ m[String(id)]={type:t,value:v}; }); });
    window.__noorOfferDiscounts=m; window.__noorWeights=wmap;
  }catch(_){ window.__noorOfferDiscounts=window.__noorOfferDiscounts||{}; window.__noorWeights=window.__noorWeights||{}; }
}

let noorProductsPersistTimer=null;
function noorProductsPersistAndApply(){
    noorPricesFresh=true; noorCachedShown=0; try{ noorPricesFreshUpdate(); }catch(_){}
    const persist=()=>{
    try{
        const slim=products.map(p=>({id:p.id,name:p.name,price:p.price,oldPrice:p.oldPrice,
            category:p.category,stock:p.stock,rating:p.rating,badge:p.badge,soldCount:p.soldCount,
            featured:p.featured,createdAt:(p.createdAt&&p.createdAt.toMillis)?p.createdAt.toMillis():p.createdAt,
            imageThumb:p.imageThumb||null,
            colors:Array.isArray(p.colors)?p.colors:null,
            sizes:Array.isArray(p.sizes)?p.sizes:null,
            sizeStock:(p.sizeStock&&typeof p.sizeStock==="object")?p.sizeStock:null,
            fabric:p.fabric||null,
            care:p.care||null}));
        const cacheStr=JSON.stringify({v:4,build:window.NOOR_BUILD,at:Date.now(),list:slim});
        if(cacheStr.length<3800000){
            localStorage.setItem("noor_products_cache_v1",cacheStr);
        }
    }catch(_){}
    };
    clearTimeout(noorProductsPersistTimer);
    if(window.requestIdleCallback) noorProductsPersistTimer=requestIdleCallback(persist,{timeout:2500});
    else noorProductsPersistTimer=setTimeout(persist,350);
    noorProductsApply();
}


/* ================= مسار REST احتياطي =================
   قناة SDK بتتعلق على شبكات وسيشنات كتير، والمنتجات تفضل تحميل للأبد.
   لو قراءة SDK ما رجعتش في 3 ثواني، بنقرأ نفس البيانات من Firestore REST
   (مش محتاجة تسجيل دخول) ونرسم منها. */
const NOOR_REST_BASE = 'https://firestore.googleapis.com/v1/projects/al-amair/databases/(default)/documents';
let noorRestPageToken = null;
let noorRestUsed = false;

function noorRestDecode(v){
    if(v === null || v === undefined) return null;
    if('stringValue' in v) return v.stringValue;
    if('booleanValue' in v) return v.booleanValue;
    if('integerValue' in v) return Number(v.integerValue);
    if('doubleValue' in v) return Number(v.doubleValue);
    if('timestampValue' in v) return {seconds:Math.floor(new Date(v.timestampValue).getTime()/1000),toMillis:()=>Date.parse(v.timestampValue),toDate:()=>new Date(v.timestampValue)};
    if('nullValue' in v) return null;
    if('arrayValue' in v){ const arr=(v.arrayValue && v.arrayValue.values)||[]; return arr.map(noorRestDecode); }
    if('mapValue' in v){ const f=(v.mapValue && v.mapValue.fields)||{}; const o={}; Object.keys(f).forEach(function(k){ o[k]=noorRestDecode(f[k]); }); return o; }
    if('referenceValue' in v) return v.referenceValue;
    return null;
}
function noorRestDocToObj(doc){
    const f=(doc && doc.fields)||{}; const o={};
    Object.keys(f).forEach(function(k){ o[k]=noorRestDecode(f[k]); });
    const id=String(doc && doc.name || '').split('/').pop();
    return { id: id, data: o };
}
function noorRestPath(suffix){
    const storePart = (typeof activeStoreId!=='undefined' && activeStoreId && activeStoreId!=='main') ? ('stores/'+activeStoreId+'/') : '';
    return storePart + suffix;
}
async function noorRestGet(path){
    const url = NOOR_REST_BASE + '/' + path + (path.indexOf('?')>=0 ? '&' : '?') + 'key=' + encodeURIComponent(firebaseConfig.apiKey);
    const res = await fetch(url, {cache:'no-store'});
    if(!res.ok) throw new Error('rest-' + res.status);
    return res.json();
}
async function noorRestProductsPage(size){
    let q = 'products?pageSize=' + encodeURIComponent(String(size));
    q += '&' + NOOR_LIST_FIELDS.map(function(f){ return 'mask.fieldPaths=' + encodeURIComponent(f); }).join('&');
    if(noorRestPageToken) q += '&pageToken=' + encodeURIComponent(noorRestPageToken);
    const json = await noorRestGet(noorRestPath(q));
    const docs = (json.documents||[]).map(noorRestDocToObj);
    return { rows: docs, token: json.nextPageToken || null };
}
async function noorRestStoreSettings(){
    try{
        const json = await noorRestGet('settings/store');
        if(!json || !json.fields) return false;
        const data = noorRestDocToObj(json).data || {};
        window.__noorStoreSettingsCache={...(window.__noorStoreSettingsCache||{}),...data};
        storeSettings = {...storeSettings, ...data};
        try{ if(typeof window.noorSchedulePushPrompt==="function")window.noorSchedulePushPrompt(250,true); }catch(_){}
        try{ noorApplyFeatureSwitches(); }catch(_){}
        try{ noorApplyStoreNameBranding(); }catch(_){}
        try{ if(activeStoreId==="main"){ noorApplyBanner(data.bannerImage, data.bannerSize); noorApplyAdsSize(data.adsStripSize); } }catch(_){}
        publicChatEnabled = data.publicChatEnabled !== false;
        try{ noorApplyUiVisibility(); }catch(_){}
        try{ applySeasonTheme(data.seasonTheme||"normal"); }catch(_){}
        try{ applyStoreVisibility(); }catch(_){}
        try{ renderCart(); }catch(_){}
        return true;
    }catch(_){ return false; }
}

async function noorLoadProductsPage(){
    if(noorProductsLoading || noorProductsDone) return;
    /* العروض متستناش المنتجات: قراءة الإعلانات لو علقت كانت بتمنع المنتجات من الظهور خالص */
    try{ noorLoadOfferDiscounts().then(function(){ try{ noorProductsApply(); }catch(_){} }).catch(function(){}); }catch(_){ }
    noorProductsLoading = true;
    try{
        const firstPage = !noorProductsLastDoc && !noorRestPageToken;
        const pageSize = noorProductsQuiet ? (noorIsLowNet()?60:200) : (firstPage ? (noorIsLowNet()?12:NOOR_PRODUCTS_PAGE_FIRST) : NOOR_PRODUCTS_PAGE);
        let rows=null;
        try{
            const page=await noorRestProductsPage(pageSize);
            rows=page.rows;
            noorRestUsed=true;
            noorRestPageToken=page.token;
            if(!page.token) noorProductsDone=true;
        }catch(restError){
            console.warn("noor: masked product list unavailable, using SDK", restError);
            const base=collection(db,"products");
            const q=noorProductsLastDoc?query(base,startAfter(noorProductsLastDoc),limit(pageSize)):query(base,limit(pageSize));
            const snap=await getDocs(q);
            rows=snap.docs.map(function(d){ const data=d.data()||{}; delete data.extraImages; return {id:d.id,data:data}; });
            if(snap.docs.length) noorProductsLastDoc=snap.docs[snap.docs.length-1];
            if(snap.docs.length===0) noorProductsDone=true;
        }
        (rows||[]).forEach(function(item){
            const data=item.data||{};
            if(data.active === false || data.hidden === true) return;
            const basePrice=Number(data.price||0);
            products.push({ id:item.id, ...data, basePrice, price:noorMarkupPrice(basePrice) });
        });
        if(!noorProductsQuiet) noorProductsPersistAndApply();
    }catch(error){
        console.error(error);
        toast("تعذر تحميل المنتجات، راجع اتصال الإنترنت وحاول مرة أخرى","error");
    }finally{
        noorProductsLoading = false;
        if(!noorProductsQuiet && !noorProductsDone && !noorAutoRestScheduled){
            noorAutoRestScheduled = true;
            var __autoDelay=noorIsLowNet()?6000:3000; setTimeout(function(){ if(window.requestIdleCallback) requestIdleCallback(function(){ noorAutoLoadRest(); },{timeout:4000}); else noorAutoLoadRest(); },__autoDelay);
        }
    }
}

async function noorLoadAllProducts(){
    while(!noorProductsDone){
        const before=products.length, token=noorRestPageToken;
        await noorLoadProductsPage();
        /* v424: فشل الشبكة كان بيخلي الحلقة تلف للأبد وتغرق العميل بتنبيهات */
        if(!noorProductsDone && products.length===before && noorRestPageToken===token) break;
    }
}

function noorProductsUpdateMore(){
    let wrap = document.getElementById("noorMoreProducts");
    if(!wrap){
        wrap = document.createElement("div");
        wrap.id = "noorMoreProducts";
        wrap.style.cssText = "text-align:center;margin:18px 0 8px";
        wrap.innerHTML = '<button type="button" class="primary-btn" style="padding:12px 22px" onclick="window.noorLoadMoreProducts()">عرض المزيد من المنتجات</button>';
        const grid = document.getElementById("productsGrid");
        if(grid && grid.parentNode) grid.parentNode.insertBefore(wrap, grid.nextSibling);
    }
    wrap.style.display = noorProductsDone ? "none" : "block";
}

async function noorAutoLoadRest(){
    if(noorProductsQuiet || noorProductsDone) return;
    noorProductsQuiet = true;
    try{
        while(!noorProductsDone){
            const before = noorRestPageToken;
            await noorLoadProductsPage();
            await new Promise(function(r){ setTimeout(r,30); });
            if(noorRestPageToken === before) break;
        }
    }catch(_){}
    finally{
        noorProductsQuiet = false;
        try{ noorProductsPersistAndApply(); }catch(_){}
    }
}
window.noorLoadMoreProducts = function(){ return noorLoadProductsPage(); };
window.noorLoadAllProducts = noorLoadAllProducts;
try{
    const noorSearchInput = document.getElementById("searchInput");
    if(noorSearchInput) noorSearchInput.addEventListener("focus", function(){ noorLoadAllProducts(); });
}catch(e){}



function noorStockLabel(n){
    n = Math.max(0, Math.floor(Number(n)||0));
    if(n === 0) return "نفد المخزون";
    if(n === 1) return "قطعة واحدة متاحة";
    if(n === 2) return "قطعتان متاحتان";
    if(n <= 10) return n + " قطع متاحة";
    return n + " قطعة متاحة";
}
function noorPiecesLabel(n){
    n = Math.max(0, Math.floor(Number(n)||0));
    if(n === 0) return "لا توجد قطع";
    if(n === 1) return "قطعة واحدة";
    if(n === 2) return "قطعتان";
    if(n <= 10) return n + " قطع";
    return n + " قطعة";
}

function noorWeightFor(id){ try{ const w=window.__noorWeights||{}; return w[String(id)]||null; }catch(_){ return null; } }
function noorWeightLabel(grams){ const g=Number(grams)||0; if(!(g>0)) return ''; return (g%1000===0)?((g/1000)+' كجم'):(g+' جم'); }
function noorWeightPrice(id){ const w=noorWeightFor(id); if(!w) return null; const p=Math.round((Number(w.grams)/1000)*Number(w.kiloPrice)*100)/100; return p>0?p:null; }

function noorDiscountedPrice(id,price){ try{ let m=window.__noorOfferDiscounts||null; if(!m){ const f=window.noorOfferDiscountMap; if(typeof f==='function'){ try{ m=f(); }catch(_){ m=null; } } } if(!m) return null; const d=m[String(id)]; if(!d) return null; const base=Number(price)||0; if(base<=0) return null; let out = d.type==='percent' ? base*(1-d.value/100) : base-d.value; out=Math.max(0,Math.round(out*100)/100); if(!(out<base)) return null; return {price:out,old:base}; }catch(_){ return null; } }

/* تسريع المنتجات: تطبيع وفهرس بحث وفهرس بالمعرف مرة واحدة لكل نسخة كتالوج،
   بدل إعادة تطبيع كل المنتجات مع كل بحث/رسم/تحديث أزرار. لا حذف لأي ميزة. */
const noorNormalizeCache=new WeakMap();
let noorProductsVersion=0;
let noorNormalizedListCache={version:-1,length:-1,list:null,byId:null};
function noorProductsChanged(){ noorProductsVersion++; noorNormalizedListCache={version:-1,length:-1,list:null,byId:null}; }
function noorSearchNorm(value){
    return String(value||"").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .replace(/[\u064B-\u0652\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا")
      .replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي")
      .replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim().toLowerCase();
}
const NOOR_SEARCH_SYNONYMS={
  "كنكه":["كنكه","قهوه"],"قهوه":["قهوه","كنكه"],"براد":["براد","شاي"],"حله":["حله","قدر","طنجره"],"طاسه":["طاسه","مقلاه"],
  "لمبه":["لمبه","اضاءه","نور"],"كشاف":["كشاف","اضاءه"],"خلاط":["خلاط","عصاره"],"عروسه":["عروسه","عرايس","جهاز"],
  "مطبخ":["مطبخ","حلل","صواني"],"تنظيف":["تنظيف","منظفات"],"شبشب":["شبشب","سليبر"],"مج":["مج","كوب"]
};
function noorSearchEditDistance(a,b){
  if(Math.abs(a.length-b.length)>1)return 2;
  let i=0,j=0,edits=0;
  while(i<a.length&&j<b.length){
    if(a[i]===b[j]){i++;j++;continue}
    if(++edits>1)return edits;
    if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++}
  }
  return edits+((a.length-i)+(b.length-j));
}
function noorSearchTokenMatch(token,text){
  const variants=NOOR_SEARCH_SYNONYMS[token]||[token];
  if(variants.some(v=>text.includes(v)))return true;
  if(token.length<4)return false;
  return text.split(" ").some(word=>word.length>=4&&noorSearchEditDistance(token,word)<=1);
}
function noorSearchRelevance(product,tokens){
  if(!tokens.length)return 0;
  const name=noorSearchNorm(product.name||""),cat=noorSearchNorm(product.category||"");
  return tokens.reduce((score,t)=>score+(name===t?100:name.startsWith(t)?60:name.includes(t)?40:0)+(cat.includes(t)?15:0),0);
}
function noorNormalizedProducts(){
    if(noorNormalizedListCache.version===noorProductsVersion && noorNormalizedListCache.length===products.length && noorNormalizedListCache.list)
      return noorNormalizedListCache.list;
    const list=products.map(normalizeProduct);
    const byId=new Map(list.map(item=>[String(item.id),item]));
    noorNormalizedListCache={version:noorProductsVersion,length:products.length,list,byId};
    return list;
}
function noorProductById(id){
    noorNormalizedProducts();
    return noorNormalizedListCache.byId ? noorNormalizedListCache.byId.get(String(id)) : undefined;
}
window.noorProductsPerf=function(){
    return {version:noorProductsVersion,products:products.length,rendered:productsRenderedCount,
      filtered:filteredProducts.length,chunk:noorProductsChunkSize(),cacheReady:!!noorNormalizedListCache.list};
};
function noorProductsChunkSize(){
    try{
      const nav=navigator||{}, conn=nav.connection||{};
      if(conn.saveData || /2g/.test(String(conn.effectiveType||""))) return 12;
      if((nav.hardwareConcurrency||4)<=2 || (nav.deviceMemory||4)<=2) return 14;
      if(window.innerWidth>=1100) return 28;
      if(window.innerWidth<=520) return 16;
    }catch(_){}
    return PRODUCTS_RENDER_CHUNK;
}

function normalizeProduct(product){
    if(!product || typeof product!=="object") product={};
    const __weight=noorWeightFor(product.id);
    const __weightPrice=noorWeightPrice(product.id);
    const __discount=noorDiscountedPrice(product.id, Number(product.price || 0));
    const __stamp=[product.id,product.name,product.description,product.category,product.price,product.oldPrice,
      product.stock,product.rating,product.badge,product.featured,product.soldCount,product.active,product.hidden,product.salesEnabled,product.sortOrder,
      product.imageThumb&&product.imageThumb.length,product.image&&product.image.length,product.videoUrl,
      product.downloadUrl||product.fileUrl,product.fabric,product.care,
      Array.isArray(product.colors)?JSON.stringify(product.colors):"",Array.isArray(product.sizes)?product.sizes.join("|"):"",
      product.sizeStock?JSON.stringify(product.sizeStock):"",__weightPrice||"",__discount?__discount.price+"/"+__discount.old:""].join("|");
    const __cached=noorNormalizeCache.get(product);
    if(__cached && __cached.stamp===__stamp) return __cached.value;
    const __normalized = {

        id:product.id,

        name:String(product.name||"").trim() || "منتج بدون اسم",

        description:
            product.description ||
            "منتج مميز من متجر النور",

        category:
            String(product.category||"").trim() ||
            "عام",

        image:
            noorProductFullUrl(product.id) || product.image ||
            "https://via.placeholder.com/700x500/151d29/ffffff?text=Noor+Store",

        imageThumb:
            noorProductThumbUrl(product.id) || product.imageThumb || product.thumb || "",

        price:
            (__weightPrice || (__discount || {price:Number(product.price || 0)}).price),

        oldPrice:
            (__weight ? 0 : (__discount || {old:Number(product.oldPrice || 0)}).old),

        weightLabel:
            noorWeightLabel((__weight||{}).grams),

        rating:
            Math.max(0,Math.min(5,Number(product.rating || 0))),

        stock:
            Number(product.stock ?? 999),

        badge:
            product.badge || "",

        featured:Boolean(product.featured),
        sortOrder:(product.sortOrder===null||product.sortOrder===undefined||product.sortOrder===""?null:Number(product.sortOrder)),
        soldCount:Number(product.soldCount||0),
        createdAt:product.createdAt||null,
        downloadUrl:product.downloadUrl || product.fileUrl || "",
        gallery:Array.isArray(product.gallery)?product.gallery:(Array.isArray(product.media)?product.media:[]),
        videoUrl:product.videoUrl || product.video || "",

        colors:Array.isArray(product.colors)?product.colors.map(c=>({name:String((c&&c.name)||""),hex:String((c&&c.hex)||"")})).filter(c=>c.name):[],
        sizes:Array.isArray(product.sizes)?product.sizes.map(s=>String(s||"").trim()).filter(Boolean):[],
        sizeStock:(product.sizeStock&&typeof product.sizeStock==="object")?Object.assign({},product.sizeStock):{},
        fabric:String(product.fabric||""),
        care:String(product.care||""),

        active:product.active !== false && product.hidden !== true,
        salesEnabled:product.salesEnabled !== false

    };
    __normalized._searchText=noorSearchNorm([__normalized.name,__normalized.description,__normalized.category,__normalized.badge,__normalized.fabric].join(" "));
    noorNormalizeCache.set(product,{stamp:__stamp,value:__normalized});
    return __normalized;
}

/* ================= NOOR PRODUCT VARIANTS (fashion store only) ================= */
const NOOR_VARIANTS_STORE_ID="JJpsrQgV58AiQN8gWQXe";
function noorVariantsOn(){
    try{
        if(storeSettings&&typeof storeSettings.variantsEnabled==="boolean") return storeSettings.variantsEnabled===true;
    }catch(_){}
    return true; /* المتغيرات متاحة في كل المتاجر ما لم تُعطّل من إعدادات المتجر */
}
function noorAttr(v){ return String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
function noorNormColor(c){ const hex=String((c&&c.hex)||""); return {name:String((c&&c.name)||"").trim(),hex:/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)?hex:"#d4d4d8"}; }
function noorProductColors(p){ if(!noorVariantsOn()) return []; const list=Array.isArray(p&&p.colors)?p.colors:[]; return list.map(noorNormColor).filter(c=>c.name); }
function noorProductSizes(p){ if(!noorVariantsOn()) return []; const list=Array.isArray(p&&p.sizes)?p.sizes:[]; return list.map(s=>String(s||"").trim()).filter(Boolean); }
function noorSizeStock(p,size){ const m=(p&&p.sizeStock&&typeof p.sizeStock==="object")?p.sizeStock:{}; if(!size||!(size in m)) return null; const v=Number(m[size]); return Number.isFinite(v)?v:null; }
function noorHasVariants(p){ return noorVariantsOn()&&(noorProductColors(p).length>0||noorProductSizes(p).length>0); }
const noorSelections={};
function noorSelectionFor(id){ const s=noorSelections[id]; return {color:(s&&s.color)||"",size:(s&&s.size)||""}; }
function noorSetSelection(id,patch){ const cur=noorSelectionFor(id); noorSelections[id]=Object.assign({},cur,patch||{}); }
function noorLineKey(line){ return String((line&&(line.key||line.id))||""); }
function noorFindLine(key){ return cart.find(x=>noorLineKey(x)===String(key)); }
function noorCartCap(product,size){ if(!product) return 999; const total=Number(product.stock??999); const st=size?noorSizeStock(product,size):null; return st===null?total:Math.min(total,st); }
function noorCartQtyFor(productId){ return cart.filter(row=>String(row.id)===String(productId)).reduce((sum,row)=>sum+(Number(row.qty)||0),0); }
function noorCardDataAttrs(product){
  if(!noorVariantsOn()) return "";
  const colors=noorProductColors(product).map(c=>c.name).join("|");
  const sizes=noorProductSizes(product).join("|");
  return ` data-nv-product="${noorAttr(product.id)}" data-nv-colors="${noorAttr(colors)}" data-nv-sizes="${noorAttr(sizes)}"`;
}
function noorSwatchRow(product,scope){
  const colors=noorProductColors(product);
  if(!colors.length) return "";
  const sel=noorSelectionFor(product.id);
  return `<div class="nv-row"><span class="nv-label">اللون</span>${colors.map(c=>`<button type="button" class="nv-swatch${sel.color===c.name?" active":""}" data-nv-color="${noorAttr(c.name)}" data-nv-scope="${noorAttr(scope)}" aria-label="اللون ${noorAttr(c.name)}" aria-pressed="${sel.color===c.name?"true":"false"}" title="${noorAttr(c.name)}" style="--nv-color:${noorAttr(c.hex)}"></button>`).join("")}</div>`;
}
function noorSizeRow(product,scope){
  const sizes=noorProductSizes(product);
  if(!sizes.length) return "";
  const sel=noorSelectionFor(product.id);
  return `<div class="nv-row"><span class="nv-label">المقاس</span>${sizes.map(s=>{const st=noorSizeStock(product,s);const out=st!==null&&st<=0;return `<button type="button" class="nv-size${sel.size===s?" active":""}${out?" out":""}" data-nv-size="${noorAttr(s)}" data-nv-scope="${noorAttr(scope)}" ${out?'disabled aria-disabled="true"':""} aria-pressed="${sel.size===s?"true":"false"}" title="${out?"غير متوفر":"متوفر"}">${escapeHTML(s)}</button>`;}).join("")}</div>`;
}
function noorCardCategoryHTML(product){
  if(noorVariantsOn()&&noorHasVariants(product)) return "";
  return `<div class="product-category">${escapeHTML(product.category)}</div>`;
}
function noorCardVariantsHTML(product){
  if(!noorHasVariants(product)) return "";
  const colors=noorSwatchRow(product,"card"), sizes=noorSizeRow(product,"card");
  if(!colors&&!sizes) return "";
  return `<div class="nv-card-block">${colors}${sizes}</div>`;
}
function noorCardFabricHTML(product){
  if(!noorVariantsOn()) return "";
  const fabric=String(product.fabric||"").trim();
  return fabric?`<div class="nv-fabric">${escapeHTML(fabric)}</div>`:"";
}
function noorRenderDetailVariants(product){
  const fabricHost=document.getElementById("detailFabric");
  if(fabricHost){
    const bits=[];
    if(noorVariantsOn()&&String(product.fabric||"").trim()) bits.push(`<div class="nv-fabric"><strong>الخامة:</strong> ${escapeHTML(product.fabric)}</div>`);
    if(noorVariantsOn()&&String(product.care||"").trim()) bits.push(`<div class="nv-fabric"><strong>العناية بالغسيل:</strong> ${escapeHTML(product.care)}</div>`);
    fabricHost.innerHTML=bits.join("");
  }
  const host=document.getElementById("detailVariants");
  if(!host) return;
  if(!noorHasVariants(product)){ host.innerHTML=""; return; }
  const guide=noorSizeGuideText?`<div class="nv-row"><button type="button" class="nv-guide-link" data-nv-guide="1">دليل المقاسات</button></div>`:"";
  host.innerHTML=`<div class="nv-detail-block">${noorSwatchRow(product,"detail")}${noorSizeRow(product,"detail")}${guide}</div>`;
}
let noorSheetProductId="";
function noorOpenVariantSheet(id){
  const product=products.map(normalizeProduct).find(p=>p.id===id);
  const sheet=document.getElementById("nvSheet");
  if(!product||!sheet) return;
  noorSheetProductId=id;
  const title=sheet.querySelector(".nv-sheet-title");
  if(title) title.textContent=product.name;
  const body=sheet.querySelector(".nv-sheet-body");
  if(body) body.innerHTML=`${noorSwatchRow(product,"sheet")}${noorSizeRow(product,"sheet")}`;
  sheet.classList.add("open");
  noorSyncSheetButton();
}
function noorCloseVariantSheet(){ const s=document.getElementById("nvSheet"); if(s) s.classList.remove("open"); noorSheetProductId=""; }
function noorSyncSheetButton(){
  const btn=document.getElementById("nvSheetAdd");
  if(!btn) return;
  const product=products.map(normalizeProduct).find(p=>p.id===noorSheetProductId);
  if(!product){ btn.disabled=true; btn.textContent="اختار المنتج"; return; }
  const sel=noorSelectionFor(noorSheetProductId);
  const needColor=noorProductColors(product).length>0, needSize=noorProductSizes(product).length>0;
  const ok=(!needColor||!!sel.color)&&(!needSize||!!sel.size);
  btn.disabled=!ok;
  btn.textContent=ok?"أضف للسلة":("اختار "+(needColor&&!sel.color?"اللون":"المقاس")+" الأول");
}
function noorRefreshSelections(id){
  const product=products.map(normalizeProduct).find(p=>p.id===id);
  if(!product) return;
  document.querySelectorAll("[data-nv-product]").forEach(card=>{
    if(String(card.getAttribute("data-nv-product"))!==String(id)) return;
    const block=card.querySelector(".nv-card-block");
    if(block) block.outerHTML=noorCardVariantsHTML(product);
  });
  if(String(currentReviewProductId||"")===String(id)) noorRenderDetailVariants(product);
  if(noorSheetProductId===id){
    const sheet=document.getElementById("nvSheet");
    if(sheet&&sheet.classList.contains("open")){
      const body=sheet.querySelector(".nv-sheet-body");
      if(body) body.innerHTML=`${noorSwatchRow(product,"sheet")}${noorSizeRow(product,"sheet")}`;
      noorSyncSheetButton();
    }
  }
}
function noorPickColor(id,name){
  noorSetSelection(id,{color:name});
  noorRefreshSelections(id);
}
function noorPickSize(id,size){
  const product=products.map(normalizeProduct).find(p=>p.id===id);
  const st=noorSizeStock(product,size);
  if(st!==null&&st<=0){ toast("المقاس ده غير متوفر حاليًا","error"); return; }
  noorSetSelection(id,{size:size});
  noorRefreshSelections(id);
}
function noorScopeProductId(el){
  const scope=el.getAttribute("data-nv-scope")||"card";
  if(scope==="card"){ const card=el.closest("[data-nv-product]"); return card?card.getAttribute("data-nv-product"):""; }
  if(scope==="detail") return String(currentReviewProductId||"");
  return noorSheetProductId;
}
let noorSizeGuideText="";
async function noorLoadSizeGuide(){
  if(!noorVariantsOn()) return;
  try{
    const snap=await getDoc(firestoreDoc(db,"settings","store"));
    noorSizeGuideText=snap.exists()?String(snap.data().sizeGuide||""):"";
  }catch(error){ console.warn("Size guide:",error); }
}
function noorOpenSizeGuide(){
  const sheet=document.getElementById("nvGuideSheet");
  if(!sheet) return;
  const body=sheet.querySelector(".nv-guide-body");
  if(body) body.textContent=noorSizeGuideText||"لم تتم إضافة دليل مقاسات لهذا المتجر بعد.";
  sheet.classList.add("open");
}
let noorVariantFilter={color:"",size:""};
function noorRenderFilterChips(){
  const host=document.getElementById("nvFilters");
  if(!host) return;
  if(!noorVariantsOn()){ host.hidden=true; return; }
  const colorSet=new Set(), sizeSet=new Set();
  products.map(normalizeProduct).forEach(p=>{ noorProductColors(p).forEach(c=>colorSet.add(c.name)); noorProductSizes(p).forEach(s=>sizeSet.add(s)); });
  const colors=[...colorSet], sizes=[...sizeSet];
  if(!colors.length&&!sizes.length){ host.hidden=true; host.innerHTML=""; return; }
  host.hidden=false;
  const colorChips=colors.map(name=>`<button type="button" class="nv-chip${noorVariantFilter.color===name?" active":""}" data-nv-filter-color="${noorAttr(name)}">${escapeHTML(name)}</button>`).join("");
  const sizeChips=sizes.map(name=>`<button type="button" class="nv-chip${noorVariantFilter.size===name?" active":""}" data-nv-filter-size="${noorAttr(name)}">${escapeHTML(name)}</button>`).join("");
  host.innerHTML=`${colors.length?`<div class="nv-filter-group"><span class="nv-label">اللون</span>${colorChips}</div>`:""}${sizes.length?`<div class="nv-filter-group"><span class="nv-label">المقاس</span>${sizeChips}</div>`:""}`;
}
function noorApplyVariantFilters(){
  if(!noorVariantsOn()) return;
  const grid=document.getElementById("productsGrid");
  if(!grid) return;
  const f=noorVariantFilter;
  grid.querySelectorAll(".product-card").forEach(card=>{
    const colors=String(card.getAttribute("data-nv-colors")||"").split("|").filter(Boolean);
    const sizes=String(card.getAttribute("data-nv-sizes")||"").split("|").filter(Boolean);
    let show=true;
    if(f.color) show=show&&colors.indexOf(f.color)>=0;
    if(f.size) show=show&&sizes.indexOf(f.size)>=0;
    card.style.display=show?"":"none";
  });
}
document.addEventListener("click",event=>{
  const target=event.target;
  if(!target||typeof target.closest!=="function") return;
  const swatch=target.closest("[data-nv-color]");
  if(swatch){ const id=noorScopeProductId(swatch); if(id){ event.preventDefault(); event.stopPropagation(); noorPickColor(id,swatch.getAttribute("data-nv-color")); } return; }
  const sizeBtn=target.closest("[data-nv-size]");
  if(sizeBtn){ const id=noorScopeProductId(sizeBtn); if(id){ event.preventDefault(); event.stopPropagation(); noorPickSize(id,sizeBtn.getAttribute("data-nv-size")); } return; }
  const guideBtn=target.closest("[data-nv-guide]");
  if(guideBtn){ event.preventDefault(); event.stopPropagation(); noorOpenSizeGuide(); return; }
  const sheetClose=target.closest("[data-nv-sheet-close]");
  if(sheetClose){ event.preventDefault(); event.stopPropagation(); noorCloseVariantSheet(); return; }
  const guideClose=target.closest("[data-nv-guide-close]");
  if(guideClose){ event.preventDefault(); event.stopPropagation(); const s=document.getElementById("nvGuideSheet"); if(s) s.classList.remove("open"); return; }
  const colorChip=target.closest("[data-nv-filter-color]");
  if(colorChip){ event.preventDefault(); const name=colorChip.getAttribute("data-nv-filter-color"); noorVariantFilter.color=noorVariantFilter.color===name?"":name; noorRenderFilterChips(); noorApplyVariantFilters(); return; }
  const sizeChip=target.closest("[data-nv-filter-size]");
  if(sizeChip){ event.preventDefault(); const name=sizeChip.getAttribute("data-nv-filter-size"); noorVariantFilter.size=noorVariantFilter.size===name?"":name; noorRenderFilterChips(); noorApplyVariantFilters(); return; }
},true);
(function noorInitVariants(){
  if(!noorVariantsOn()) return;
  noorLoadSizeGuide();
  const grid=document.getElementById("productsGrid");
  if(grid){
    let timer=null;
    new MutationObserver(()=>{
      if(timer) clearTimeout(timer);
      timer=setTimeout(()=>{ noorRenderFilterChips(); noorApplyVariantFilters(); },150);
    }).observe(grid,{childList:true,subtree:true});
  }
  const sheet=document.getElementById("nvSheet");
  if(sheet){
    sheet.addEventListener("click",e=>{ if(e.target===sheet) noorCloseVariantSheet(); });
    const addBtn=document.getElementById("nvSheetAdd");
    if(addBtn) addBtn.addEventListener("click",()=>{ const id=noorSheetProductId; if(!id) return; if(addToCart(id)) noorCloseVariantSheet(); });
  }
  const guideSheet=document.getElementById("nvGuideSheet");
  if(guideSheet) guideSheet.addEventListener("click",e=>{ if(e.target===guideSheet) guideSheet.classList.remove("open"); });
})();


/* ================= NOOR PRODUCT WHATSAPP ================= */
function noorWaDigits(){
  const raw=String((storeSettings&&storeSettings.whatsapp)||"").trim();
  let digits=raw.replace(/\D/g,"");
  if(!digits) return "";
  if(digits.startsWith("0")) digits="20"+digits.slice(1);
  else if(digits.length===10&&digits.startsWith("1")) digits="20"+digits;
  return digits;
}
function noorProductUrl(id){
  try{
    const base=new URL(location.href);
    base.hash="";
    base.searchParams.set("store",String(activeStoreId||"main"));
    base.searchParams.delete("view");
    base.searchParams.set("product",String(id));
    return base.href;
  }catch(_){ return location.href; }
}
function noorWaHref(product){
  const digits=noorWaDigits();
  if(!digits||!product) return "";
  const storeName=String((storeSettings&&storeSettings.name)||"المتجر").replace(/\s+/g," ").trim();
  const text=`مرحبًا، عايز أستفسر عن «${String(product.name||"").replace(/\s+/g," ").trim()}» من ${storeName}\n${noorProductUrl(product.id)}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
function noorWaCardHTML(product){
  const href=noorWaHref(product);
  if(!href) return "";
  return `<a class="product-action noor-wa-action" href="${noorAttr(href)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" aria-label="اسأل عن ${noorAttr(product.name)} على واتساب" title="اسأل عن المنتج على واتساب"><i class="fa-brands fa-whatsapp"></i></a>`;
}
function noorRenderDetailWhatsapp(product){
  const el=document.getElementById("detailWhatsappButton");
  if(!el) return;
  const href=noorWaHref(product);
  if(!href){ el.hidden=true; return; }
  el.hidden=false;
  el.href=href;
  el.setAttribute("aria-label",`اسأل عن ${product.name} على واتساب`);
}
(function noorProductDeepLink(){
  let pid="";
  try{ pid=new URLSearchParams(location.search).get("product")||""; }catch(_){ return; }
  if(!pid) return;
  let tries=0;
  const timer=setInterval(()=>{
    tries++;
    try{
      const found=(typeof products!=="undefined")&&products.map(normalizeProduct).some(p=>String(p.id)===String(pid));
      if(found){ clearInterval(timer); openProduct(pid); }
      else if(tries>40){ clearInterval(timer); }
    }catch(_){ clearInterval(timer); }
  },500);
})();


/* ================= NOOR BOTTOM NAV (الرئيسية / الطلبات / السلة + الأقسام + خدمة العملاء منفصلة مكان البحث؛ حسابي في الأعلى) ================= */
const NOOR_NAV_TABS=[
  {id:"home",label:"الرئيسية",icon:"fa-house"},
  {id:"orders",label:"الطلبات",icon:"fa-bag-shopping"},
  {id:"cart",label:"السلة",icon:"fa-cart-shopping"},
  {id:"cats",label:"الأقسام",icon:"fa-table-cells-large"}
];
let noorNavActive="home";
let noorNavOrders=[];
let noorOrdersLoadNotice="";
function noorNavMoney(v){
  /* صفر مش سعر: الصفوف الجاية من الكاش مالهاش سعر حقيقي، فبتتعرض بشرطة بدل رقم غلط */
  if(v===null||v===undefined||v==="") return "—";
  try{ return money(Number(v)||0); }catch(_){ return String(v||0)+" ج.م"; }
}
function noorNavDate(ts){
  try{
    const d=ts&&ts.toDate?ts.toDate():(ts?new Date(ts):null);
    return d?d.toLocaleDateString("ar-EG",{day:"2-digit",month:"long",year:"numeric"}):"";
  }catch(_){ return ""; }
}
function noorNavStatusLabel(status){
  const map={new:"تم استلام الطلب",processing:"قيد التجهيز",shipping:"تم الشحن",completed:"تم التسليم",delivered:"تم التسليم",cancelled:"تم إلغاء الطلب",canceled:"تم إلغاء الطلب",rejected:"مرفوض",returned:"مرتجع",refunded:"مسترجع"};
  return map[String(status||"new")]||"تم تحديث حالة الطلب";
}
function noorNavTimeline(status){
  if(["cancelled","canceled","rejected","returned","refunded"].indexOf(String(status||""))>=0){
    return `<div class="noor-nav-note" style="color:#b91c1c">الطلب ملغي. لو محتاج توضيح كلّم خدمة العملاء.</div>`;
  }
  const steps=["استلام الطلب","قيد التجهيز","تم الشحن","تم التسليم"];
  const stages=["new","processing","shipping","completed"];
  const current=status==="delivered"?3:Math.max(0,stages.indexOf(String(status||"new")));
  return `<div class="noor-nav-timeline">${steps.map((s,i)=>`<span class="${i<=current?"done":""}">${s}</span>`).join("")}</div>`;
}
function noorNavTrackingNumber(order){
  if(!order) return "";
  const v=order.trackingNumber||order.trackingNo||order.tracking_number||order.tracking||order.shipmentNumber||order.shipmentId||order.barcode||"";
  return String(v||"").trim();
}
function noorNavTrackingLine(order){
  const tn=noorNavTrackingNumber(order);
  return tn?'<div class="noor-nav-tracking"><span>رقم التتبع</span><strong dir="ltr">'+escapeHTML(tn)+'</strong></div>':"";
}
function noorNavOrderCard(order){
  const items=Array.isArray(order.items)?order.items:[];
  const itemRows=items.map(it=>{
    const variant=[it.color?("اللون: "+escapeHTML(it.color)):"",it.size?("المقاس: "+escapeHTML(it.size)):""].filter(Boolean).join(" · ");
    return `<div class="noor-nav-item"><span>${escapeHTML(it.name||"منتج")} × ${Number(it.quantity||it.qty||1)}</span><strong>${noorNavMoney(it.price)}</strong></div>${variant?`<div class="noor-nav-variant">${variant}</div>`:""}`;
  }).join("");
  const eta=order.eta||order.deliveryDate||order.arrivalDate||order.estimatedDelivery||"";
  const etaLine=eta?`<div class="noor-nav-note">التوصيل المتوقع: ${escapeHTML(typeof eta==="string"?eta:noorNavDate(eta))}</div>`:"";
  const pay=order.paymentMethod==="vodafone_cash"?"فودافون كاش":(order.paymentMethod?"الدفع عند الاستلام":"الدفع عند الاستلام");
  return `<article class="noor-nav-order">
    <div class="noor-nav-order-top"><div><strong>طلب رقم ${escapeHTML(order.id)}</strong><div class="noor-nav-note">${escapeHTML(noorNavDate(order.createdAt))}</div></div><span class="noor-nav-status">${noorNavStatusLabel(order.status)}</span></div>
    ${noorNavStages(order.status)}
    <div class="noor-nav-items">${itemRows||'<div class="noor-nav-note">لا توجد تفاصيل أصناف</div>'}</div>
    <div class="noor-nav-total"><span>الإجمالي</span><strong>${noorNavMoney(order.total)}</strong></div>
    ${order.refundStatus==="refunded"?`<div class="noor-nav-note" style="color:#15803d;font-weight:800">رجع لرصيد حسابك ${noorNavMoney(order.refundAmount||0)} زي ما كانت</div>`:""}
    <div class="noor-nav-note">${escapeHTML(order.customerAddress||"")}</div>
    <div class="noor-nav-note">${escapeHTML(order.customerPhone||"")} · ${pay}</div>
    ${etaLine}
    ${noorNavTrackingLine(order)}
  </article>`;
}
function noorNavSignOutMarkup(){
  const signedIn=!!(customer && (customer.id || customer.uid));
  if(!signedIn) return "";
  return `<div class="noor-nav-signout"><button type="button" class="noor-nav-signout-btn" data-noor-signout-ask="1"><i class="fa-solid fa-right-from-bracket"></i> تسجيل الخروج</button><div class="noor-nav-signout-confirm" id="noorNavSignOutConfirm" hidden><p>تسجيل الخروج من حسابك؟ السلة والمفضلة هتفضل زي ما هي على الجهاز.</p><div class="noor-nav-signout-actions"><button type="button" class="noor-nav-primary" data-noor-signout-yes="1">تأكيد الخروج</button><button type="button" class="noor-nav-signout-cancel" data-noor-signout-no="1">إلغاء</button></div></div></div>`;
}
function noorAccountCompletion(c){
  const fields=[c&&c.name,c&&c.email,c&&c.phone,c&&c.address,c&&c.birthDate,c&&c.gender,c&&c.nationality];
  return Math.round(fields.filter(v=>String(v||"").trim()).length/fields.length*100);
}
let noorAccountView="home";
/* ===== تتبع الطلب: مدخل واضح للعميل، بحالة الطلب ورقم التتبع ===== */
function noorTrackingSection(){
  return '<section class="noor-account-card" id="noorAccountTracking">'
    +'<h3>تتبع الطلب</h3>'
    +'<p class="noor-nav-note">اكتب رقم الطلب وهقولك حالته ورقم التتبع لو موجود.</p>'
    +'<label class="noor-tracking-field">رقم الطلب<input id="noorTrackingKey" type="text" dir="ltr" autocomplete="off" placeholder="رقم الطلب"></label>'
    +'<button type="button" class="noor-nav-primary" data-noor-tracking="lookup">اعرض حالة الطلب</button>'
    +'<div id="noorTrackingStatus" class="noor-tracking-status" aria-live="polite"></div>'
    +'<div id="noorTrackingResult"></div>'
    +'<h4 class="noor-tracking-sub">طلباتك المحفوظة</h4>'
    +'<div id="noorTrackingOrders"><div class="noor-nav-note">جاري التحميل…</div></div>'
    +'</section>';
}
function noorTrackingResultCard(key,found){
  const tn=noorNavTrackingNumber(found);
  return '<article class="noor-nav-order"><div class="noor-nav-order-top"><div><strong>طلب رقم '+escapeHTML(key)+'</strong></div><span class="noor-nav-status">'+noorNavStatusLabel(found&&found.status)+'</span></div>'
    +noorNavStages(found&&found.status)
    +(tn?'<div class="noor-nav-tracking"><span>رقم التتبع</span><strong dir="ltr">'+escapeHTML(tn)+'</strong></div>':'<div class="noor-nav-note">لسه مفيش رقم تتبع للطلب ده.</div>')
    +'</article>';
}
window.noorTrackingRender=function(){
  const host=document.getElementById("noorTrackingOrders");
  if(!host) return;
  const rows=(typeof noorNavOrders!=="undefined"&&Array.isArray(noorNavOrders))?noorNavOrders:[];
  host.innerHTML=rows.length?rows.slice(0,5).map(noorNavOrderCard).join(""):'<div class="noor-nav-note">مفيش طلبات محفوظة عندك على الجهاز. اكتب رقم الطلب فوق وأنا أجيب حالته.</div>';
};
window.noorTrackingLookup=async function(){
  const el=document.getElementById("noorTrackingKey");
  const key=el?String(el.value||"").trim():"";
  const st=document.getElementById("noorTrackingStatus");
  const out=document.getElementById("noorTrackingResult");
  if(!key){ if(st) st.textContent="اكتب رقم الطلب الأول."; return; }
  if(st) st.textContent="بجيب حالة الطلب…";
  if(out) out.innerHTML="";
  let found=null;
  try{ found=await noorAssistantBridge().lookupOrder(key); }catch(_){ found=null; }
  if(found&&found.exists){
    if(st) st.textContent="";
    if(out) out.innerHTML=noorTrackingResultCard(key,found);
  }else if(st){
    st.textContent="مش لاقي طلب بالرقم ده. اتأكد من رقم الطلب وابعتهولي تاني.";
  }
};
document.addEventListener("click",function(ev){
  const t=ev.target; if(!t||!t.closest) return;
  const btn=t.closest('[data-noor-tracking="lookup"]');
  if(btn){ ev.preventDefault(); window.noorTrackingLookup(); }
},false);
function noorAccountMenu(){
  const items=[
    ["tracking","تتبع الطلب","fa-truck-fast"],["orders","الطلبيات","fa-bag-shopping"],["returns","الإرجاع","fa-rotate-left"],
    ["points","رصيد النقاط","fa-wallet"],["wallet","رصيد حسابي","fa-money-bill-wave"],["favorites","المفضلة","fa-heart"],
    ["account","حسابك","fa-circle-user"],["addresses","العناوين","fa-location-dot"],
    ["payments","عمليات الدفع","fa-credit-card"],["warranty","مطالبات الضمان","fa-shield-halved"],
    ["gift","بطاقة الهدايا","fa-gift"],["notifications","التنبيهات","fa-bell"],
    ["security","إعدادات الأمان","fa-lock"],["qr","كود QR","fa-qrcode"]
  ];
  return `<nav class="noor-account-menu" aria-label="أقسام حسابي">${items.map(it=>`<button type="button" data-noor-account-go="${it[0]}" class="${it[0]===noorAccountView?"active":""}"><i class="fa-solid ${it[2]}"></i><span>${it[1]}</span></button>`).join("")}</nav>`;
}
function noorWalletUsedFor(grossTotal){
  if(!noorUseWallet) return 0;
  const gross=Math.max(0,Number(grossTotal)||0);
  return Math.round(Math.min(Math.max(0,Number(noorWalletBalance)||0),gross)*100)/100;
}
/* تقسيم الدفع في إتمام الطلب: بطاقة الهدايا الأول، فائضها يرجع للرصيد، وبعدها رصيد الحساب، والباقي بوسيلة الدفع المختارة */
function noorCheckoutPaymentSplit(grossTotal,giftValue,walletBalance){
  const gross=Math.max(0,Math.round((Number(grossTotal)||0)*100)/100);
  const gift=Math.max(0,Math.round((Number(giftValue!==undefined?giftValue:(noorCheckoutGift?noorCheckoutGift.value:0))||0)*100)/100);
  const giftUsed=Math.min(gift,gross);
  const giftSurplus=Math.round((gift-giftUsed)*100)/100;
  const balance=Math.max(0,Number(walletBalance!==undefined?walletBalance:noorWalletBalance)||0);
  const walletUsed=noorUseWallet?Math.round(Math.min(balance,Math.max(0,gross-giftUsed))*100)/100:0;
  const total=Math.round(Math.max(0,gross-giftUsed-walletUsed)*100)/100;
  return {gross,giftValue:gift,giftUsed,giftSurplus,walletUsed,total};
}
function noorGiftCardError(card){
  if(!card||card.type!=="gift_card") return "GIFT_NOT_FOUND";
  if(card.active===false) return "GIFT_INACTIVE";
  if(card.customerId&&(!customer||card.customerId!==customer.id)) return "GIFT_NOT_YOURS";
  if(card.storeId&&String(card.storeId)!==String(activeStoreId)) return "GIFT_OTHER_STORE";
  if(Number(card.usageLimit||1)>0&&Number(card.usedCount||0)>=Number(card.usageLimit||1)) return "GIFT_USED";
  if(card.endDate&&new Date(card.endDate).getTime()<Date.now()) return "GIFT_EXPIRED";
  if(!(Number(card.value)>0)) return "GIFT_INVALID";
  return "";
}
const NOOR_GIFT_ERROR_MESSAGES={GIFT_NOT_FOUND:"كود بطاقة الهدايا غير صحيح.",GIFT_INACTIVE:"بطاقة الهدايا دي متوقفة. كلّم خدمة العملاء.",GIFT_NOT_YOURS:"بطاقة الهدايا دي مخصصة لحساب عميل تاني.",GIFT_USED:"بطاقة الهدايا دي اتستخدمت قبل كده.",GIFT_EXPIRED:"بطاقة الهدايا دي انتهت صلاحيتها.",GIFT_INVALID:"قيمة بطاقة الهدايا غير صحيحة. كلّم خدمة العملاء.",GIFT_OTHER_STORE:"بطاقة الهدايا دي لمتجر تاني، ادفع بيها من نفس المتجر.",GIFT_CHANGED:"قيمة بطاقة الهدايا اتغيّرت. راجع السلة وجرّب تاني."};
window.noorApplyCheckoutGift=async function(){
  const input=document.getElementById("checkoutGiftCode");
  const status=document.getElementById("checkoutGiftStatus");
  const code=String(input?.value||"").trim().toUpperCase();
  if(code.length<6){ toast("اكتب كود بطاقة الهدايا الأول","error"); input?.focus(); return; }
  if(appliedCoupon&&(appliedCoupon.code||"")===code){ toast("الكود ده مستخدم كخصم بالفعل","error"); return; }
  if(status) status.textContent="جاري التحقق من بطاقة الهدايا…";
  try{
    const snap=await getDoc(doc(db,"couponCodes",code));
    const card=snap.exists()?snap.data():null;
    const err=noorGiftCardError(card);
    if(err){ noorCheckoutGift=null; const msg=NOOR_GIFT_ERROR_MESSAGES[err]; if(status) status.textContent=msg; toast(msg,"error"); updateCartSummary(); return; }
    noorCheckoutGift={code,value:Math.round(Number(card.value)*100)/100};
    toast(`اتفعّلت بطاقة الهدايا 🎁 قيمتها ${money(noorCheckoutGift.value)}`);
    updateCartSummary();
  }catch(error){
    console.error("Checkout gift card:",error);
    if(status) status.textContent="تعذر التحقق من البطاقة دلوقتي. الكود لسه زي ما هو، جرّب تاني.";
    toast("تعذر التحقق من بطاقة الهدايا دلوقتي","error");
  }
};
window.noorRemoveCheckoutGift=function(){
  noorCheckoutGift=null;
  const input=document.getElementById("checkoutGiftCode"); if(input) input.value="";
  updateCartSummary();
};
function noorWalletHistoryHtml(){
  if(!noorWalletHistory.length) return '<div class="noor-nav-note">لسه مفيش عمليات رصيد في حسابك.</div>';
  return noorWalletHistory.slice(0,20).map(h=>{
    const amount=Number(h.amount)||0;
    const date=h.createdAt&&h.createdAt.toDate?h.createdAt.toDate().toLocaleString("ar-EG"):"";
    return `<div class="noor-wallet-op"><div><strong class="${amount<0?"minus":"plus"}">${amount>0?"+":""}${money(amount)}</strong><div>${escapeHTML(h.reason||"عملية رصيد")}</div><small>${escapeHTML(date)}</small></div><span>الرصيد بعدها<br><b>${money(h.newBalance||0)}</b></span></div>`;
  }).join("");
}
function noorGiftOffers(){
  const rows=Array.isArray(storeSettings&&storeSettings.giftCardOffers)?storeSettings.giftCardOffers:[];
  const now=Date.now();
  const clean=rows.filter(o=>o&&o.active!==false&&Number(o.value)>0&&(!o.expiresAt||new Date(o.expiresAt).getTime()>now)&&(!o.quantity||Number(o.sold||0)<Number(o.quantity))).map(o=>({id:String(o.id||""),title:String(o.title||"بطاقة هدايا"),value:Number(o.value),price:Number(o.price||o.value),quantity:Number(o.quantity||0),expiresAt:o.expiresAt||""}));
  return clean.length?clean:[100,250,500,1000].map(v=>({title:"بطاقة هدايا",value:v,price:v}));
}
function noorAccountExtraSections(){
  const balance=Math.max(0,Number(noorWalletBalance)||0);
  return `<section class="noor-account-card" id="noorAccountWallet"><h3>رصيد حسابي</h3><div class="noor-wallet-balance"><span>الرصيد المتاح للشراء</span><strong>${money(balance)}</strong></div><p class="noor-nav-note">تقدر تستخدم الرصيد كله أو جزء منه من السلة قبل إتمام الطلب، وبيتخصم من الإجمالي تلقائيًا.</p><h4>عمليات الرصيد</h4><div id="noorWalletHistory">${noorWalletHistoryHtml()}</div><button type="button" class="noor-nav-primary" data-noor-account-go="openCart">استخدم رصيدي في السلة</button></section>
  <section class="noor-account-card" id="noorAccountPayments"><h3>عمليات الدفع</h3><p class="noor-nav-note">رصيد حسابك الحالي ${money(balance)}. الدفع عند الاستلام وفودافون كاش وإنستاباي متاحين حسب اختيارك وقت الطلب، وتقدر تخصم الرصيد من السلة. مفيش بطاقة بنكية محفوظة في حسابك.</p><button type="button" class="noor-nav-primary" data-noor-account-go="orders">افتح طلباتي ومدفوعاتها</button></section>
  <section class="noor-account-card" id="noorAccountWarranty"><h3>مطالبات الضمان</h3><p class="noor-nav-note">لو منتج فيه مشكلة كلّم خدمة العملاء برقم الطلب وهنساعدك في الضمان أو الإرجاع حسب حالة المنتج.</p><button type="button" class="noor-nav-primary" data-noor-account-go="service">خدمة العملاء</button></section>
  <section class="noor-account-card" id="noorAccountGift"><h3>بطاقة الهدايا</h3><p class="noor-nav-note">اختار بطاقة هدايا واطلبها من هنا، وطلبك هيوصل للإدارة في المتجر بحالة انتظار الدفع. بعد ما تدفع والإدارة تأكد الدفع، هتتفعّل على حسب اختيارك: قيمتها تتضاف لرصيد حسابك أو يتصدر لك كود بطاقة، زي بطاقة ١٠٠٠ جنيه تبقى ١٠٠٠ جنيه في حسابك.</p><div class="noor-gift-amounts">${noorGiftOffers().map((o,i)=>`<button type="button" data-noor-gift-offer="${i}" onclick="noorSelectGiftCard(${i})">${escapeHTML(o.title||("بطاقة "+money(o.value)))}<br><small>قيمتها ${money(o.value)} · سعرها ${money(o.price||o.value)}</small></button>`).join("")}</div><div class="noor-gift-order"><div class="noor-nav-note" id="noorGiftOrderSummary">اختر بطاقة الأول عشان تطلبها.</div><label class="noor-gift-redeem">طريقة الدفع<select id="noorGiftPaymentMethod" aria-label="طريقة الدفع"><option value="vodafone_cash" selected>فودافون كاش</option><option value="instapay">إنستاباي</option><option value="cash_at_store">كاش في المحل</option><option value="bank_transfer">تحويل بنكي / محفظة</option></select></label><label class="noor-gift-redeem">بعد تأكيد الدفع<select id="noorGiftFulfillment" aria-label="بعد تأكيد الدفع"><option value="wallet" selected>ضيف قيمتها لرصيد حسابي</option><option value="code">اصدر لي كود بطاقة هدايا</option></select></label><label class="noor-gift-redeem">رقم موبايلك<input id="noorGiftOrderPhone" type="tel" dir="ltr" autocomplete="tel" value="${escapeHTML((customer&&customer.phone)||"")}" placeholder="01xxxxxxxxx"></label><label class="noor-gift-redeem">ملحوظة للإدارة (اختياري)<input id="noorGiftOrderNote" type="text" maxlength="180" placeholder="مثال: حوّلت من رقم كذا"></label><button type="button" class="noor-nav-primary" id="noorGiftOrderSubmit" onclick="noorSubmitGiftOrder()">اطلب بطاقة الهدايا</button></div><h4>طلبات بطاقات الهدايا بتاعتي</h4><div id="noorMyGiftOrders"><div class="noor-nav-note">جاري تحميل طلباتك…</div></div><label class="noor-gift-redeem">كود بطاقة الهدايا<input id="noorGiftCardCode" type="text" dir="ltr" autocomplete="off" placeholder="NOOR-GIFT-XXXX"></label><button type="button" class="noor-nav-primary" onclick="noorRedeemGiftCard()">استرداد البطاقة وإضافة الرصيد</button><div class="noor-nav-note" id="noorGiftCardStatus" aria-live="polite"></div><button type="button" class="noor-nav-primary" data-noor-account-go="share">مشاركة قائمة هداياي</button></section>
  <section class="noor-account-card" id="noorAccountSecurity"><h3>إعدادات الأمان</h3><p class="noor-nav-note">دخولك باسمك أو بجوجل، ومبنطلبش كلمة سرك في الدردشة أبدًا. أكواد بطاقات الهدايا سرية ومتشاركهاش مع حد. تسجيل الخروج تحت في آخر الصفحة.</p><button type="button" class="noor-nav-primary" data-noor-account-go="account">افتح حسابك وعدّل اسمك</button></section>
  <section class="noor-account-card" id="noorAccountQr"><h3>كود QR</h3><p class="noor-nav-note">شارك رابط المتجر مع اللي تحب، أو انسخه وابعهته.</p><button type="button" class="noor-nav-primary" data-noor-account-go="copyStore">نسخ رابط المتجر</button></section>`;
}
window.noorToggleUseWallet=function(checked){
  noorUseWallet=!!checked;
  try{ updateCartSummary(); }catch(_){}
  try{ window.updateCartInstallmentUI(); }catch(_){}
};
window.noorBuyGiftCard=function(amount,price,title){
  const value=Math.max(0,Number(amount)||0); if(!value) return;
  const pay=Math.max(0,Number(price)||value);
  const raw=String((storeSettings&&storeSettings.aboutWhatsapp)||"01273248029").replace(/\D/g,"");
  const phone=raw.startsWith("0")?"20"+raw.slice(1):raw;
  const text=`أهلاً ${noorStoreDisplayName()}، عايز أشتري ${title||"بطاقة هدايا"} قيمتها ${value} جنيه وسعرها ${pay} جنيه. ابعتولي طريقة الدفع، وبعد التأكيد ابعتولي كود البطاقة.`;
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`,"_blank","noopener");
};

let noorSelectedGiftOffer=null;
window.noorSelectGiftCard=function(index){
  const offers=noorGiftOffers(); const offer=offers[Number(index)]; if(!offer) return;
  noorSelectedGiftOffer=offer;
  document.querySelectorAll("[data-noor-gift-offer]").forEach(btn=>btn.classList.toggle("selected",Number(btn.getAttribute("data-noor-gift-offer"))===Number(index)));
  const summary=document.getElementById("noorGiftOrderSummary");
  if(summary) summary.textContent=`اخترت ${offer.title||"بطاقة هدايا"}: قيمتها ${money(offer.value)} وسعرها ${money(offer.price||offer.value)}. اختر طريقة الدفع وبعد التفعيل عايزها رصيد ولا كود، وبعدين اطلب.`;
};
window.noorBuyGiftCardSelected=function(){
  const offer=noorSelectedGiftOffer||noorGiftOffers()[0]; if(!offer) return;
  window.noorBuyGiftCard(offer.value,offer.price,offer.title);
};
function noorGiftOrderStatusText(status){
  return {pending_payment:"بانتظار الدفع",paid:"تم تأكيد الدفع وبانتظار التفعيل",activated:"تم التفعيل ✅",rejected:"مرفوض",cancelled:"ملغي"}[String(status||"")]||"قيد المراجعة";
}
function noorGiftPaymentText(method){
  return {vodafone_cash:"فودافون كاش",instapay:"إنستاباي",cash_at_store:"كاش في المحل",bank_transfer:"تحويل بنكي / محفظة"}[String(method||"")]||String(method||"");
}
window.noorLoadMyGiftOrders=async function(){
  const host=document.getElementById("noorMyGiftOrders"); if(!host) return;
  if(!customer||!customer.id){ host.innerHTML='<div class="noor-nav-note">سجّل دخولك عشان تشوف طلبات بطاقات الهدايا بتاعتك.</div>'; return; }
  try{
    const snap=await getDocs(query(collection(db,"giftCardOrders"),where("customerId","==",customer.id),limit(50)));
    const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>((b.createdAt&&b.createdAt.toMillis)?b.createdAt.toMillis():0)-((a.createdAt&&a.createdAt.toMillis)?a.createdAt.toMillis():0));
    host.innerHTML=rows.length?rows.map(o=>`<div class="noor-wallet-op"><div><strong>${escapeHTML(o.offerTitle||"بطاقة هدايا")}</strong><div>قيمتها ${money(o.value||0)} · سعرها ${money(o.price||0)} · ${escapeHTML(noorGiftPaymentText(o.paymentMethod))}</div><small>${escapeHTML(noorGiftOrderStatusText(o.status))}${o.fulfillment==="code"?" · كود بطاقة":" · رصيد حساب"}${o.giftCardCode?` · الكود: <span dir="ltr">${escapeHTML(o.giftCardCode)}</span>`:""}</small></div></div>`).join(""):'<div class="noor-nav-note">لسه ما طلبتش بطاقات هدايا في المتجر ده.</div>';
  }catch(error){ console.warn("My gift orders:",error); host.innerHTML='<div class="noor-nav-note">تعذر تحميل طلبات بطاقات الهدايا دلوقتي.</div>'; }
};
window.noorSubmitGiftOrder=async function(){
  if(!customer||!customer.id){ toast("سجّل دخولك الأول عشان طلب البطاقة يوصل للإدارة باسمك","error"); return; }
  const offer=noorSelectedGiftOffer;
  if(!offer){ toast("اختر بطاقة الهدايا الأول","error"); return; }
  const phone=String(document.getElementById("noorGiftOrderPhone")?.value||customer.phone||"").replace(/\D/g,"");
  if(phone.length<10){ toast("اكتب رقم موبايلك صح عشان الإدارة توصلك","error"); document.getElementById("noorGiftOrderPhone")?.focus(); return; }
  const paymentMethod=String(document.getElementById("noorGiftPaymentMethod")?.value||"vodafone_cash");
  const fulfillment=String(document.getElementById("noorGiftFulfillment")?.value||"wallet")==="code"?"code":"wallet";
  const note=String(document.getElementById("noorGiftOrderNote")?.value||"").trim().slice(0,180);
  const btn=document.getElementById("noorGiftOrderSubmit");
  if(btn){ btn.disabled=true; btn.textContent="جاري إرسال الطلب…"; }
  try{
    /* v401: الطلب جوه المتجر بس. نضمن جلسة (زائر/جوجل) قبل الكتابة لأن
       القواعد بتشترط تسجيل دخول، ولو القواعد القديمة رفضت حقول جديدة
       بنعيد بأشكال أبسط بدل ما نقول للعميل اطلب على واتساب. */
    let authUser=null;
    try{ authUser=await noorEnsureGuestSession(); }catch(_){}
    try{ await noorLinkCustomerUid(); }catch(_){}
    const base={
      customerId:customer.id,customerName:customer.name||"",customerPhone:phone,customerEmail:customer.email||"",
      offerId:offer.id||"",offerTitle:offer.title||"بطاقة هدايا",value:Math.round(Number(offer.value)*100)/100,price:Math.round(Number(offer.price||offer.value)*100)/100,
      paymentMethod,fulfillment,status:"pending_payment",paymentStatus:"unpaid",storeId:activeStoreId,note,
      uid:(authUser&&authUser.uid)||customer.uid||"",createdAt:serverTimestamp(),updatedAt:serverTimestamp()
    };
    const shapes=[base,
      {...base,note:"",customerEmail:"",offerId:""},
      {customerId:base.customerId,customerName:base.customerName,customerPhone:base.customerPhone,offerTitle:base.offerTitle,value:base.value,price:base.price,paymentMethod,fulfillment,status:"pending_payment",paymentStatus:"unpaid",storeId:activeStoreId,createdAt:serverTimestamp()},
      {customerId:(authUser&&authUser.uid)||base.customerId,customerName:base.customerName,customerPhone:base.customerPhone,offerTitle:base.offerTitle,value:base.value,price:base.price,paymentMethod,fulfillment,status:"pending_payment",paymentStatus:"unpaid",createdAt:serverTimestamp()}
    ];
    let lastErr=null,sent=false;
    for(const shape of shapes){
      try{ await addDoc(collection(db,"giftCardOrders"),shape); sent=true; break; }
      catch(e){ lastErr=e; if(!/permission|PERMISSION_DENIED/i.test(String((e&&e.code)||"")+" "+String((e&&e.message)||""))) throw e; }
    }
    if(!sent) throw lastErr||new Error("GIFT_ORDER_FAILED");
    noorSelectedGiftOffer=null; /* v424: دوسة تانية ما تعملش طلب مكرر */
    toast("وصل طلب بطاقة الهدايا للإدارة 🎁 ادفع، وبعد تأكيد الدفع هتتفعّل على حسب اختيارك");
    const summary=document.getElementById("noorGiftOrderSummary");
    if(summary) summary.textContent="تم إرسال طلبك للإدارة بحالة انتظار الدفع. بعد الدفع وتأكيده هيتم التفعيل.";
    await window.noorLoadMyGiftOrders();
  }catch(error){
    console.error("Gift card order:",error);
    toast("تعذر إرسال طلب بطاقة الهدايا دلوقتي. طلبك لسه مكتوب هنا، دوس اطلب بطاقة الهدايا تاني","error");
  }finally{ if(btn){ btn.disabled=false; btn.textContent="اطلب بطاقة الهدايا"; } }
};
window.noorRedeemGiftCard=async function(){
  const input=document.getElementById("noorGiftCardCode");
  const status=document.getElementById("noorGiftCardStatus");
  const code=String(input?.value||"").trim().toUpperCase();
  if(!customer||!customer.id){ toast("سجّل دخولك الأول عشان الرصيد يتضاف لحسابك","error"); return; }
  if(code.length<6){ toast("اكتب كود بطاقة الهدايا الأول","error"); input?.focus(); return; }
  if(status) status.textContent="جاري التحقق من البطاقة…";
  try{
    let credited=0,newBalance=0;
    await runTransaction(db,async tx=>{
      const cardRef=doc(db,"couponCodes",code);
      const customerRef=doc(db,"customers",customer.id);
      const cardSnap=await tx.get(cardRef);
      const customerSnap=await tx.get(customerRef);
      if(!cardSnap.exists()) throw new Error("GIFT_NOT_FOUND");
      const card=cardSnap.data()||{};
      if(card.type!=="gift_card") throw new Error("GIFT_NOT_FOUND");
      if(card.active===false) throw new Error("GIFT_INACTIVE");
      if(card.customerId&&card.customerId!==customer.id) throw new Error("GIFT_NOT_YOURS");
      if(card.storeId&&String(card.storeId)!==String(activeStoreId)) throw new Error("GIFT_OTHER_STORE");
      if(Number(card.usageLimit||1)>0&&Number(card.usedCount||0)>=Number(card.usageLimit||1)) throw new Error("GIFT_USED");
      if(card.endDate&&new Date(card.endDate).getTime()<Date.now()) throw new Error("GIFT_EXPIRED");
      credited=Math.round((Number(card.value)||0)*100)/100;
      if(!(credited>0)) throw new Error("GIFT_INVALID");
      const oldBalance=Math.max(0,Number(customerSnap.exists()?customerSnap.data().walletBalance:0)||0);
      newBalance=Math.round((oldBalance+credited)*100)/100;
      const redemptionId="gift-card-"+code;
      const historyRef=doc(db,"customers",customer.id,"walletHistory",redemptionId);
      tx.update(cardRef,{usedCount:Number(card.usedCount||0)+1,lastUsedAt:serverTimestamp(),lastUsedBy:customer.id,lastRedemptionId:redemptionId});
      tx.set(customerRef,{walletBalance:newBalance,walletUpdatedAt:serverTimestamp(),lastSeen:serverTimestamp(),lastGiftCardRedemptionCode:code,lastGiftCardRedemptionId:redemptionId,lastGiftCardRedemptionAmount:credited,lastGiftCardRedemptionStoreId:activeStoreId,lastGiftCardRedemptionAt:serverTimestamp()},{merge:true});
      tx.set(historyRef,{amount:credited,oldBalance,newBalance,reason:"استرداد بطاقة هدايا "+code,source:"gift_card",giftCardCode:code,redemptionId,storeId:activeStoreId,createdAt:serverTimestamp()});
    });
    noorWalletBalance=newBalance; customer.walletBalance=newBalance; persistCustomer(customer);
    if(input) input.value="";
    toast(`مبروك 🎁 اتضاف ${money(credited)} لرصيد حسابك`);
    await noorNavLoadPoints();
    noorNavRenderAccount();
    const fresh=document.getElementById("noorGiftCardStatus");
    if(fresh) fresh.textContent=`تمت إضافة ${money(credited)} إلى رصيدك. رصيدك الحالي ${money(newBalance)}.`;
    try{ updateCartSummary(); }catch(_){}
  }catch(error){
    console.error("Gift card redeem:",error);
    const messages={GIFT_NOT_FOUND:"كود بطاقة الهدايا غير صحيح.",GIFT_INACTIVE:"بطاقة الهدايا دي متوقفة. كلّم خدمة العملاء.",GIFT_NOT_YOURS:"بطاقة الهدايا دي مخصصة لحساب عميل تاني.",GIFT_USED:"بطاقة الهدايا دي اتستخدمت قبل كده.",GIFT_EXPIRED:"بطاقة الهدايا دي انتهت صلاحيتها.",GIFT_INVALID:"قيمة بطاقة الهدايا غير صحيحة. كلّم خدمة العملاء.",GIFT_OTHER_STORE:"بطاقة الهدايا دي لمتجر تاني، استردها من نفس المتجر."};
    const msg=messages[error.message]||"تعذر استرداد البطاقة دلوقتي. الكود لسه زي ما هو، جرّب تاني أو كلّم خدمة العملاء.";
    if(status) status.textContent=msg;
    toast(msg,"error");
  }
};
function noorNavRenderAccount(){
  const host=document.getElementById("noorNavAccountBody");
  if(!host) return;
  const signedIn=!!(customer && (customer.id || customer.uid));
  const name=(customer&&customer.name)||"زائر";
  const email=(customer&&customer.email)||"";
  const pct=noorAccountCompletion(customer||{});
  const head=`<div class="noor-account-welcome"><div class="noor-nav-avatar"><i class="fa-solid fa-user"></i></div><div class="noor-account-welcome-main"><strong>أهلاً ${escapeHTML(name)}</strong>${email?`<div class="noor-nav-note" dir="ltr">${escapeHTML(email)}</div>`:""}<div class="noor-account-progress-row"><span>تنظيم تجربتك الشخصية</span><b dir="ltr">${Math.round(Number(pct)||0)}%</b></div><div class="noor-account-progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div></div></div>`;
  const walletBox=signedIn?`<div class="noor-nav-points noor-wallet-box" id="noorAccountWalletBox"><div><span>رصيد حسابي</span><strong>${money(Math.max(0,Number(noorWalletBalance)||0))}</strong></div><small>تقدر تستخدمه في السلة أو تسترد بطاقة هدايا من قسم بطاقة الهدايا تحت.</small></div>`:"";
  const pointsBox=(signedIn&&noorFeatureOn("loyalty"))?`<div class="noor-nav-points" id="noorAccountPoints"><div><span>رصيد النقاط</span><strong>${Number(noorNavPoints||0).toLocaleString("ar-EG")}</strong></div>${Number(noorNavPendingPoints||0)>0?`<small>${Number(noorNavPendingPoints).toLocaleString("ar-EG")} نقطة بانتظار موافقة الإدارة</small>`:""}</div>`:"";
  const profile=noorNavProfileForm();
  const signOutBox=noorNavSignOutMarkup();
  const signedOutBox=signedIn?"":`<div class="noor-nav-signedout"><strong>أنت غير مسجل الدخول</strong><span>سجّل بجوجل وهتاخد كل مزايا المتجر: طلباتك ومفضلتك ونقاطك ودردشتك. السلة والمفضلة على الجهاز زي ما هي.</span><button type="button" class="noor-nav-primary" data-noor-signin-ask="1">تسجيل الدخول</button></div>`;
  const ordersTitle=`<div class="noor-nav-sub" id="noorAccountOrders">الطلبيات${noorNavOrders.length?` (${noorNavOrders.length})`:""}</div>`;
  const guestLine=`<div class="noor-nav-note">بتظهر بعد تسجيل الدخول بحساب جوجل.</div>`;
  const ordersNotice=noorOrdersLoadNotice?`<div class="noor-nav-orders-error"><div class="noor-nav-note">${escapeHTML(noorOrdersLoadNotice)}</div><button type="button" class="noor-nav-primary" data-noor-orders-retry="1">إعادة المحاولة</button> <button type="button" class="noor-nav-primary" data-noor-account-go="tracking">تتبع طلب برقمه</button></div>`:"";
  const ordersBody=!signedIn?guestLine:(ordersNotice+(noorNavOrders.length?noorNavOrders.map(noorNavOrderCard).join(""):(ordersNotice?"":`<div class="noor-nav-note">لسه ما عملتش طلبات في المتجر ده.</div>`)));
  const extra=noorAccountExtraSections();
  const sectionMap={orders:ordersTitle+ordersBody,returns:`<section class="noor-account-card"><h3>الإرجاع</h3><p class="noor-nav-note">لطلب إرجاع أو استبدال كلّم خدمة العملاء برقم الطلب.</p><button type="button" class="noor-nav-primary" data-noor-account-go="service">خدمة العملاء</button></section>`,points:pointsBox||(signedIn?`<section class="noor-account-card"><h3>رصيد النقاط</h3><p class="noor-nav-note">نقاطك الحالية ${Number(noorNavPoints||0).toLocaleString("ar-EG")} نقطة.</p></section>`:`<section class="noor-account-card"><h3>رصيد النقاط</h3>${guestLine}</section>`),wallet:walletBox,account:profile,addresses:noorAddressBookSection(),payments:"",warranty:"",gift:"",security:"",qr:"",favorites:`<section class="noor-account-card"><h3>المفضلة</h3><p class="noor-nav-note">منتجاتك المفضلة محفوظة على حسابك وجهازك.</p><button type="button" class="noor-nav-primary" data-noor-account-go="openFavorites">فتح المفضلة</button></section>`,notifications:`<section class="noor-account-card"><h3>التنبيهات</h3><p class="noor-nav-note">تنبيهات الطلبات والعروض وبطاقات الهدايا.</p><button type="button" class="noor-nav-primary" data-noor-account-go="openNotifications">فتح التنبيهات</button></section>`};
  // extract extra sections by id for their own pages
  const pick=id=>{const m=extra.match(new RegExp(`<section class="noor-account-card" id="${id}">[\\s\\S]*?</section>`));return m?m[0]:"";};
  sectionMap.tracking=noorTrackingSection();
  sectionMap.wallet=pick("noorAccountWallet")||walletBox; sectionMap.payments=pick("noorAccountPayments"); sectionMap.warranty=pick("noorAccountWarranty"); sectionMap.gift=pick("noorAccountGift"); sectionMap.security=pick("noorAccountSecurity")+signOutBox; sectionMap.qr=pick("noorAccountQr");
  const titles={tracking:"تتبع الطلب",orders:"الطلبيات",returns:"الإرجاع",points:"رصيد النقاط",wallet:"رصيد حسابي",favorites:"المفضلة",account:"حسابك",addresses:"العناوين",payments:"عمليات الدفع",warranty:"مطالبات الضمان",gift:"بطاقة الهدايا",notifications:"التنبيهات",security:"إعدادات الأمان",qr:"كود QR"};
  if(noorAccountView==="home"||!sectionMap[noorAccountView]){
    host.innerHTML=`<div class="noor-account-layout noor-account-home"><aside class="noor-account-side">${head}${noorAccountMenu()}</aside><main class="noor-account-main"><h2 class="noor-account-title">حسابي</h2><p class="noor-nav-note">اختر قسمًا وكل قسم هيفتح في صفحة لوحده.</p>${walletBox}${pointsBox}${signedOutBox}</main></div>`;
  }else{
    host.innerHTML=`<div class="noor-account-layout noor-account-section"><aside class="noor-account-side">${head}${noorAccountMenu()}</aside><main class="noor-account-main"><button type="button" class="noor-account-back" data-noor-account-go="home">← رجوع لحسابي</button><h2 class="noor-account-title">${titles[noorAccountView]||"حسابي"}</h2>${sectionMap[noorAccountView]}${signedOutBox}</main></div>`;
  }
  if(noorAccountView==="gift"){ try{ window.noorLoadMyGiftOrders(); }catch(_){} }
  if(noorAccountView==="addresses"){ try{ window.noorAddrRender(); }catch(_){} }
  if(noorAccountView==="tracking"){ try{ window.noorTrackingRender(); }catch(_){} }
}
/* تسجيل الخروج من صفحة حسابي: تأكيد داخلي ثم خروج نظيف والسلة تفضل زي ما هي */
window.noorNavSignOut=async function(){
  const btn=document.querySelector("[data-noor-signout-yes]");
  if(btn){ btn.disabled=true; btn.textContent="جاري تسجيل الخروج…"; }
  try{ await signOut(auth); }catch(error){ console.warn("Sign out failed:",error); }
  try{ persistCustomer(null); }catch(_){}
  noorNavOrders=[]; noorNavPoints=0; noorNavPendingPoints=0; noorWalletBalance=0; noorWalletHistory=[]; noorUseWallet=false; noorCheckoutGift=null;
  try{ const label=document.getElementById("accountLabel"); if(label) label.textContent="حسابي"; }catch(_){}
  try{ noorNavRenderAccount(); }catch(_){}
  try{ toast("تم تسجيل الخروج. السلة والمفضلة زي ما هي"); }catch(_){}
};
document.addEventListener("click", function(ev){
  const t=ev.target;
  if(!t||!t.closest) return;
  const ask=t.closest("[data-noor-signout-ask]");
  const yes=t.closest("[data-noor-signout-yes]");
  const no=t.closest("[data-noor-signout-no]");
  const signin=t.closest("[data-noor-signin-ask]");
  if(ask){ ev.preventDefault(); const box=document.getElementById("noorNavSignOutConfirm"); if(box){ box.hidden=false; ask.style.display="none"; } return; }
  if(no){ ev.preventDefault(); const box=document.getElementById("noorNavSignOutConfirm"); const back=document.querySelector("[data-noor-signout-ask]"); if(box) box.hidden=true; if(back) back.style.display="flex"; return; }
  if(yes){ ev.preventDefault(); window.noorNavSignOut(); return; }
  if(signin){ ev.preventDefault(); try{ window.noorOpenAccount(); }catch(_){} return; }
  const go=t.closest("[data-noor-account-go]");
  if(go){ ev.preventDefault(); const dest=go.getAttribute("data-noor-account-go");
    if(dest==="service"){ try{ window.noorNavGo("service"); }catch(_){} return; }
    if(dest==="share"){ try{ window.noorShareWishlist(); }catch(_){} return; }
    if(dest==="copyStore"){ const link=location.href.split("#")[0]; if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(()=>toast("تم نسخ رابط المتجر")).catch(()=>toast(link)); else toast(link); return; }
    if(dest==="openFavorites"){ try{ noorNavClosePages(); noorNavSetActive("home"); window.openFavorites(); }catch(_){} return; }
    if(dest==="openNotifications"){ try{ window.toggleNotifications(); }catch(_){} return; }
    if(dest==="openCart"){ try{ noorNavClosePages(); window.openCart(); }catch(_){} return; }
    noorAccountView=dest; noorNavRenderAccount();
    /* بعد اختيار قسم من القائمة، نرجّع التمرير لأول الصفحة عشان عنوان القسم يبان
       (الحاوية اللي بتتمرر مش دايماً noorNavAccountBody) */
    ["noorNavAccountBody","noorNavAccountPage"].forEach(function(id){ const el=document.getElementById(id); if(el) el.scrollTop=0; });
    Array.prototype.forEach.call(document.querySelectorAll(".noor-account-main,.noor-nav-page-body"),function(el){ el.scrollTop=0; });
    try{ window.scrollTo(0,0); }catch(_){}
    return; }
  if(t.closest("[data-noor-orders-retry]")){ ev.preventDefault(); noorNavLoadOrders(true); return; }
}, false);
/* استعلام واحد للطلبات: لو اتعمل مرة ولسه شغال، إعادة المحاولة بتستناه بدل ما تفتح واحد تاني */
/* سجل طلبات محلي: عميل الاسم يشوف طلباته ويتتبعها زي عميل جوجل بالظبط،
   حتى لو قراءة مجموعة الطلبات نفسها مقيدة بقواعد Firestore */
function noorLocalOrdersKey(){ return storeLocalKey("noor_my_orders"); }
/* كل معرّفات نفس العميل عبر طرق الدخول: الاسم (uid)، جوجل (google_uid)،
   والملفات القديمة المربوطة. الطلبات القديمة ممكن تكون
   متسجلة بأي واحد فيهم، فالقراءة بمعرّف واحد بس كانت بتخفيها أو
   القواعد ترفض الاستعلام كله فتظهر «تعذر تحميل الطلبات». */
function noorOrderIdentityIds(authUser){
    const ids=[];
    const add=v=>{ const s=String(v||"").trim(); if(s&&!ids.includes(s)) ids.push(s); };
    add(customer&&customer.id);
    if(authUser&&authUser.uid){ add(authUser.uid); add("google_"+authUser.uid); }
    if(customer&&customer.uid){ add(customer.uid); add("google_"+customer.uid); }
    ((customer&&customer.linkedCustomerIds)||[]).forEach(add);
    return ids.slice(0,8);
}
function noorReadLocalOrders(){
    try{
        const rows=JSON.parse(localStorage.getItem(noorLocalOrdersKey())||"[]");
        const mine=new Set(noorOrderIdentityIds(null));
        return (Array.isArray(rows)?rows:[]).filter(o=>o&&o.id&&(!customer?.id||!o.customerId||mine.has(String(o.customerId))));
    }catch(_){ return []; }
}
function noorCacheRemoteOrders(rows){
    /* نسخة محلية من طلبات الخادم: لو الشبكة وقعت بعد كده تفضل ظاهرة */
    try{
        const clean=(rows||[]).slice(0,50).map(o=>{
            const copy={...o};
            copy.createdAt=o.createdAt&&o.createdAt.toMillis?o.createdAt.toMillis():(Number(o.createdAt)||Date.now());
            delete copy.updatedAt; delete copy.paymentUpdatedAt;
            return copy;
        });
        const merged=noorMergeOrders(clean).map(o=>({...o,createdAt:o.createdAt&&o.createdAt.toMillis?o.createdAt.toMillis():(Number(o.createdAt)||0)}));
        localStorage.setItem(noorLocalOrdersKey(),JSON.stringify(merged.slice(0,50)));
    }catch(_){}
}
function noorSaveLocalOrder(order){
    try{
        const rows=noorReadLocalOrders().filter(o=>String(o.id)!==String(order.id));
        rows.unshift(order);
        localStorage.setItem(noorLocalOrdersKey(),JSON.stringify(rows.slice(0,50)));
    }catch(_){}
}
function noorMergeOrders(remote){
    const map=new Map();
    noorReadLocalOrders().forEach(o=>map.set(String(o.id),o));
    (remote||[]).forEach(o=>map.set(String(o.id),o));
    return [...map.values()].sort((a,b)=>{
        const ta=a.createdAt&&a.createdAt.toMillis?a.createdAt.toMillis():(Number(a.createdAt)||0);
        const tb=b.createdAt&&b.createdAt.toMillis?b.createdAt.toMillis():(Number(b.createdAt)||0);
        return tb-ta;
    });
}
let noorOrdersInFlight=null;
let noorOrdersPrefetched=null;
function noorOrdersFromSnap(snap){
  return (snap?snap.docs:[]).map(d=>({id:d.id,...d.data()}));
}
async function noorFetchRemoteOrders(authUser){
  /* استعلام منفصل لكل معرّف وبحد ٥٠: رفض القواعد لمعرّف قديم/مربوط
     لا يبوّظ الباقي، ونجاح أي استعلام يكفي لعرض الطلبات. */
  const ids=noorOrderIdentityIds(authUser);
  const settled=await Promise.allSettled(ids.map(id=>
    getDocs(query(collection(db,"orders"),where("customerId","==",id),limit(50)))
  ));
  const rows=[]; const errors=[];
  settled.forEach(r=>{
    if(r.status==="fulfilled") rows.push(...noorOrdersFromSnap(r.value));
    else errors.push(r.reason);
  });
  const byId=new Map(); rows.forEach(o=>byId.set(String(o.id),o));
  const unique=[...byId.values()];
  if(!unique.length&&errors.length&&errors.length>=ids.length) throw errors[0];
  return {rows:unique, partialErrors:errors};
}
function noorOrdersQuery(authUser,force){
  if(!customer||!customer.id) return Promise.resolve({rows:[],partialErrors:[]});
  if(noorOrdersInFlight&&!force) return noorOrdersInFlight;
  const key=activeStoreId+"|"+noorOrderIdentityIds(authUser).join(",");
  noorOrdersInFlight=noorFetchRemoteOrders(authUser)
    .then(result=>{
      noorOrdersInFlight=null;
      noorOrdersPrefetched={rows:result.rows, partialErrors:result.partialErrors, at:Date.now(), key:key};
      if(result.rows.length) noorCacheRemoteOrders(result.rows);
      return result;
    })
    .catch(error=>{
      noorOrdersInFlight=null;
      throw error;
    });
  return noorOrdersInFlight;
}
function noorOrdersErrorText(error){
  const code=String((error&&error.code)||"");
  if(code.includes("permission-denied")||code.includes("unauthenticated"))
    return "جلسة حسابك محتاجة تتجدد عشان نشوف طلباتك من الخادم. سجّل خروج ودخول تاني، أو تتبع طلبك برقمه دلوقتي.";
  if(code.includes("unavailable")||code.includes("network")||code==="orders-timeout"||(typeof navigator!=="undefined"&&navigator.onLine===false))
    return "النت مش واصل للمتجر دلوقتي، فمش قادرين نجيب طلباتك من الخادم. جرّب تاني لما النت يرجع، أو تتبع طلبك برقمه.";
  if(code.includes("failed-precondition"))
    return "في إعداد ناقص في قاعدة بيانات المتجر لعرض الطلبات. كلّم خدمة العملاء برقم طلبك وهنساعدك، أو تتبعه برقمه.";
  if(code.includes("resource-exhausted"))
    return "المتجر مضغوط دلوقتي وطلباتك لسه ما وصلتش. استنى لحظة وجرّب تاني، أو تتبع طلبك برقمه.";
  return "تعذر تحميل الطلبات الآن. جرّب تاني بعد لحظة، أو تتبع طلبك برقمه من قسم تتبع الطلب.";
}
function noorNavOrdersSlowNotice(){
  const host=document.getElementById("noorNavAccountBody");
  if(!host) return;
  if(!host.querySelector("[data-noor-orders-slow]")){
    host.innerHTML=`<div class="noor-nav-orders-error" data-noor-orders-slow="1"><div class="noor-nav-note">الطلبات لسه بتيجي — الشبكة بطيئة شوية. منقفلش الصفحة، هتظهر لوحدها.</div><button type="button" class="noor-nav-primary" data-noor-orders-retry="1">إعادة المحاولة</button></div>`+noorNavSignOutMarkup();
  }
}
async function noorRefreshLocalOrderStatuses(){
    const rows=noorReadLocalOrders();
    let changed=false;
    for(const o of rows.slice(0,20)){
        try{
            const snap=await getDoc(doc(db,"orderStatus",String(o.id)));
            if(snap.exists() && snap.data().status && snap.data().status!==o.status){ o.status=snap.data().status; changed=true; }
        }catch(_){}
    }
    if(changed){ try{ localStorage.setItem(noorLocalOrdersKey(),JSON.stringify(rows.slice(0,50))); }catch(_){} }
}
async function noorNavLoadOrders(force){
  const host=document.getElementById("noorNavAccountBody");
  if(!host) return;
  if(!customer||!customer.id){ noorNavPoints=0; noorNavPendingPoints=0; noorOrdersLoadNotice=""; noorNavRenderAccount(); return; }
  let authUser=null;
  try{ await auth.authStateReady(); authUser=auth&&auth.currentUser; }catch(_){ authUser=null; }
  if(!authUser && customer.authProvider==="anonymous"){
    try{ authUser=await noorAnonSignIn(); }catch(_){ authUser=null; }
  }
  noorRefreshLocalOrderStatuses().catch(function(){});
  noorNavLoadPoints();
  if(!authUser){
    /* جلسة منتهية: نعرض المحلي ونقول الحقيقة بدل «لسه ما عملتش طلبات» */
    noorNavOrders=noorMergeOrders([]);
    noorOrdersLoadNotice="جلسة حسابك انتهت على الجهاز ده، فدي الطلبات المحفوظة عندك بس. سجّل دخول تاني عشان تشوف كل طلباتك، أو تتبع طلبك برقمه.";
    noorNavRenderAccount();
    return;
  }
  const key=activeStoreId+"|"+noorOrderIdentityIds(authUser).join(",");
  if(!force&&noorOrdersPrefetched&&noorOrdersPrefetched.key===key&&Date.now()-noorOrdersPrefetched.at<120000){
    noorNavOrders=noorMergeOrders(noorOrdersPrefetched.rows||[]);
    noorOrdersLoadNotice=(noorOrdersPrefetched.partialErrors&&noorOrdersPrefetched.partialErrors.length&&!noorNavOrders.length)?noorOrdersErrorText(noorOrdersPrefetched.partialErrors[0]):"";
    noorNavRenderAccount();
    return;
  }
  if(force) noorOrdersPrefetched=null;
  const localFirst=noorMergeOrders([]);
  if(localFirst.length){ noorNavOrders=localFirst; noorOrdersLoadNotice=""; noorNavRenderAccount(); }
  else host.innerHTML=`<div class="noor-nav-note">جاري تحميل طلباتك...</div>`+noorNavSignOutMarkup();
  let settled=false;
  const slowTimer=setTimeout(()=>{ if(!settled&&!localFirst.length) noorNavOrdersSlowNotice(); },6000);
  try{
    const queryPromise=noorOrdersQuery(authUser,force);
    const result=await Promise.race([queryPromise,new Promise((_,reject)=>setTimeout(()=>{ const e=new Error("orders-timeout"); e.code="orders-timeout"; reject(e); },15000))]);
    settled=true; clearTimeout(slowTimer);
    noorNavOrders=noorMergeOrders(result.rows||[]);
    /* بعض المعرّفات اترفضت ومفيش طلبات ظهرت: نقول السبب بدل صفحة فاضية */
    noorOrdersLoadNotice=(result.partialErrors&&result.partialErrors.length&&!noorNavOrders.length)?noorOrdersErrorText(result.partialErrors[0]):"";
    noorNavRenderAccount();
    return;
  }catch(error){
    settled=true; clearTimeout(slowTimer);
    console.warn("Account orders:",error);
    noorNavOrders=noorMergeOrders([]);
    noorOrdersLoadNotice=noorOrdersErrorText(error);
    if(noorNavOrders.length){ noorNavRenderAccount(); return; }
    host.innerHTML=`<div class="noor-nav-orders-error"><div class="noor-nav-note">${escapeHTML(noorOrdersLoadNotice)}</div><button type="button" class="noor-nav-primary" data-noor-orders-retry="1">إعادة المحاولة</button> <button type="button" class="noor-nav-primary" data-noor-account-go="tracking">تتبع طلب برقمه</button></div>`+noorNavSignOutMarkup();
  }
}
/* تسخين الاستعلام بدري: أول ما الجلسة تبقى جاهزة، بنجيب الطلبات في الخلفية
   عشان لما يفتح «حسابي» تكون النتيجة موجودة */
setTimeout(()=>{
  try{
    if(customer&&customer.id&&auth&&auth.currentUser){ noorOrdersQuery(auth.currentUser).catch(()=>{}); }
  }catch(_){}
},2500);
let noorCatsSelected="";
function noorCatsMap(){
  const raw={};
  (noorCatsAll||noorCatalog()).map(normalizeProduct).forEach(p=>{
    const c=String(p.category||"").trim()||"منتجات متنوعة";
    if(noorCategoryHidden(c)) return;
    (raw[c]=raw[c]||[]).push(p);
  });
  const map={};
  noorSortCategoryNames(Object.keys(raw)).forEach(c=>{
    map[c]=raw[c].slice().sort((a,b)=>((a.sortOrder===null||a.sortOrder===undefined?999999:a.sortOrder)-(b.sortOrder===null||b.sortOrder===undefined?999999:b.sortOrder)));
  });
  return map;
}
function noorNavRenderCatPanel(cat){
  const panel=document.getElementById("noorNavCatsPanel");
  if(!panel) return;
  const map=noorCatsMap();
  const names=Object.keys(map);
  const active=(cat&&map[cat])?cat:(names[0]||"");
  noorCatsSelected=active;
  document.querySelectorAll("[data-noor-catpick]").forEach(b=>b.classList.toggle("active",b.getAttribute("data-noor-catpick")===active));
  if(!active){ panel.innerHTML='<div class="noor-nav-note">لا توجد منتجات بعد.</div>'; return; }
  const list=map[active]||[];
  const tiles=list.map(p=>{
    const img=p.image?`<img src="${p.image}" alt="${escapeHTML(p.name||"")}" loading="lazy">`:`<span class="noor-cats-noimg"></span>`;
    return `<button type="button" class="noor-cats-tile" data-noor-prodtile="${noorAttr(p.id)}">${img}<b>${escapeHTML(p.name||"منتج")}</b><i>${noorNavMoney(p.price)}</i></button>`;
  }).join("");
  panel.innerHTML=`<div class="noor-cats-head"><strong>${escapeHTML(active)}</strong><span>${list.length} منتج</span></div><div class="noor-cats-grid">${tiles}</div><button type="button" class="noor-cats-all" data-noor-cat="all">اعرض كل المنتجات في الرئيسية</button>`;
}
let noorCatsAll=null, noorCatsLoading=false;
async function noorCatsLoadAll(){
  await noorCatsEnsureAll();
  return products;
}
function noorNavRenderCategories(){
  const host=document.getElementById("noorNavCatsBody");
  if(!host) return;
  const map=noorCatsMap();
  const names=Object.keys(map);
  const rail=names.map(n=>`<button type="button" data-noor-catpick="${noorAttr(n)}">${escapeHTML(n)}<small>${map[n].length} منتج</small></button>`).join("");
  const noorTotal=noorKnownProductTotal();
  host.innerHTML=`<div class="noor-cats-summary"><strong>${noorTotal.total.toLocaleString("ar-EG")} منتج</strong><span>${names.length.toLocaleString("ar-EG")} قسم${noorTotal.exact?"":" · بتحمّل الباقي"}</span></div><div class="noor-cats-split"><div class="noor-cats-rail" role="tablist" aria-label="أقسام المتجر">${rail||'<div class="noor-nav-note">لا توجد أقسام بعد.</div>'}</div><div class="noor-cats-panel" id="noorNavCatsPanel"></div></div>`;
  noorNavRenderCatPanel(noorCatsSelected||names[0]||"");
  noorCatsEnsureAll();
}
function noorNavBadge(){
  const el=document.getElementById("noorNavCartBadge");
  if(!el) return;
  const count=cart.reduce((s,i)=>s+(Number(i.qty)||0),0);
  el.textContent=count>99?"99+":String(count);
  el.hidden=count<=0;
}
function noorNavServiceBadge(){
  const el=document.getElementById("noorNavServiceBadge");
  if(!el) return;
  const count=Math.max(0,Number(typeof unreadChatCount!=="undefined"?unreadChatCount:0)||0);
  el.textContent=count>99?"99+":String(count);
  el.hidden=count===0;
}
function noorNavClosePages(){
  try{ window.noorServiceChatDetach(); }catch(_){}
  try{ if(typeof noorDetachMergedChat==="function") noorDetachMergedChat(); }catch(_){}
  document.querySelectorAll(".noor-nav-page.open").forEach(el=>{ el.classList.remove("open"); });
  const noorCartPanel=document.getElementById("cart");
  if(noorCartPanel&&noorCartPanel.classList.contains("open")){ try{ window.closeCart(); }catch(_){ noorCartPanel.classList.remove("open","noor-cart-fullpage"); } }
  document.body.classList.remove("noor-nav-page-open","noor-cart-open");
}
function noorNavShowPage(id){
  noorNavClosePages();
  const el=document.getElementById(id);
  if(el){ el.classList.add("open"); document.body.classList.add("noor-nav-page-open"); }
}
function noorNavSetActive(tab){
  noorNavActive=tab;
  document.querySelectorAll("[data-noor-tab]").forEach(b=>b.classList.toggle("active",b.getAttribute("data-noor-tab")===tab));
}
window.noorNavGo=function(tab){
  if(tab==="cart"){ noorNavClosePages(); noorNavSetActive("cart"); try{ window.openCart(); }catch(_){} return; }
  if(tab==="home"){ noorNavClosePages(); noorNavSetActive("home"); window.scrollTo({top:0,behavior:"smooth"}); return; }
  if(tab==="cats"){ noorNavSetActive("cats"); noorNavRenderCategories(); noorNavShowPage("noorNavCatsPage"); return; }
  if(tab==="account"){ noorNavSetActive("account"); noorNavShowPage("noorNavAccountPage"); noorNavLoadOrders(); return; }
  if(tab==="orders"){ noorAccountView="orders"; noorNavSetActive("orders"); noorNavShowPage("noorNavAccountPage"); noorNavRenderAccount(); const scrollToOrders=()=>{ try{ const body=document.getElementById("noorNavAccountBody"); const sub=body&&Array.from(body.querySelectorAll(".noor-nav-sub")).find(el=>el.textContent.includes("طلباتي")); if(sub) sub.scrollIntoView({behavior:"smooth",block:"start"}); }catch(_){} }; Promise.resolve(noorNavLoadOrders()).then(()=>setTimeout(scrollToOrders,60)).catch(()=>{}); setTimeout(scrollToOrders,450); return; }
  if(tab==="search"){ noorNavClosePages(); noorNavSetActive("search"); window.scrollTo({top:0,behavior:"smooth"}); setTimeout(()=>{ const input=document.getElementById("noorTopSearch")||document.getElementById("searchInput"); if(input){ input.scrollIntoView({behavior:"smooth",block:"center"}); input.focus({preventScroll:true}); } },350); return; }
  if(tab==="service"){ noorNavSetActive("service"); window.noorOpenService(); return; }
};
document.addEventListener("click",event=>{
  const t=event.target;
  if(!t||typeof t.closest!=="function") return;
  const pickBtn=t.closest("[data-noor-catpick]");
  if(pickBtn){ event.preventDefault(); noorNavRenderCatPanel(pickBtn.getAttribute("data-noor-catpick")); return; }
  const tileBtn=t.closest("[data-noor-prodtile]");
  if(tileBtn){
    event.preventDefault();
    const pid=tileBtn.getAttribute("data-noor-prodtile");
    noorNavClosePages(); noorNavSetActive("home");
    try{ openProduct(pid); }catch(_){}
    return;
  }
  const catBtn=t.closest("[data-noor-cat]");
  if(catBtn){
    event.preventDefault();
    const name=catBtn.getAttribute("data-noor-cat");
    noorNavClosePages();
    noorNavSetActive("home");
    try{
      currentCategory=name;
      document.querySelectorAll(".category").forEach(el=>el.classList.remove("active"));
      filterProducts();
      const grid=document.getElementById("productsSection");
      if(grid) grid.scrollIntoView({behavior:"smooth",block:"start"});
    }catch(_){}
    return;
  }
  const closeBtn=t.closest("[data-noor-page-close]");
  if(closeBtn){ event.preventDefault(); noorNavClosePages(); noorNavSetActive("home"); }
},true);
(function noorNavInit(){
  if(document.getElementById("noorNavBar")) return;
  const bar=document.createElement("nav");
  bar.id="noorNavBar";
  bar.className="noor-nav-bar";
  bar.setAttribute("aria-label","تنقل المتجر");
  bar.innerHTML=`<div class="noor-nav-main">${NOOR_NAV_TABS.map(t=>`<button type="button" class="noor-nav-tab${t.id==="home"?" active":""}" data-noor-tab="${t.id}" onclick="noorNavGo('${t.id}')"><i class="fa-solid ${t.icon}"></i><span>${t.label}</span>${t.id==="cart"?'<b id="noorNavCartBadge" class="noor-nav-badge" hidden>0</b>':""}</button>`).join("")}</div><button type="button" class="noor-nav-search noor-nav-service" data-noor-tab="service" onclick="noorNavGo('service')" aria-label="خدمة العملاء"><i class="fa-solid fa-headset"></i><span>خدمة العملاء</span><b id="noorNavServiceBadge" class="noor-nav-badge noor-nav-service-badge" hidden>0</b></button>`;
  document.body.appendChild(bar);
  const cats=document.createElement("section");
  cats.id="noorNavCatsPage";
  cats.className="noor-nav-page";
  cats.innerHTML=`<div class="noor-nav-page-head"><strong>الأقسام</strong><button type="button" class="noor-nav-close" data-noor-page-close="1" aria-label="رجوع"><i class="fa-solid fa-xmark"></i></button></div><div class="noor-nav-page-body" id="noorNavCatsBody"></div>`;
  document.body.appendChild(cats);
  const account=document.createElement("section");
  account.id="noorNavAccountPage";
  account.className="noor-nav-page";
  account.innerHTML=`<div class="noor-nav-page-head"><strong>حسابي</strong><button type="button" class="noor-nav-close" data-noor-page-close="1" aria-label="رجوع"><i class="fa-solid fa-xmark"></i></button></div><div class="noor-nav-page-body" id="noorNavAccountBody"></div>`;
  document.body.appendChild(account);
  document.body.classList.add("noor-nav-on");
  noorNavBadge();
  noorNavServiceBadge();
  const obs=new MutationObserver(()=>noorNavBadge());
  const cartCount=document.getElementById("cartCount");
  if(cartCount) obs.observe(cartCount,{childList:true,characterData:true,subtree:true});
})();



function createCategories(){

    const container =
        document.getElementById("categories");

    const cats = noorSortCategoryNames([
        ...new Set(
            products
                .map(p=>String(normalizeProduct(p).category||"").trim())
                .filter(c=>c && /[\p{L}\p{N}]/u.test(c))
        )
    ]);

    container.innerHTML = `
        <button
            class="category ${currentCategory==="all"?"active":""}"
            onclick="selectCategory('all',this)">
            الكل
        </button>
    `;

    cats.forEach(cat=>{

        const button =
            document.createElement("button");

        button.className =
            "category " +
            (currentCategory===cat?"active":"");

        button.type = "button";
        button.textContent = cat;
        button.setAttribute("aria-label", "قسم " + cat);

        button.onclick =
            ()=>selectCategory(cat,button);

        container.appendChild(button);

    });

}


window.selectCategory = function(category,button){

    currentCategory = category;

    document
        .querySelectorAll(".category")
        .forEach(el =>
            el.classList.remove("active")
        );

    button.classList.add("active");

    filterProducts();

};


let productFilterTimer=null;
window.debouncedFilterProducts=function(){clearTimeout(productFilterTimer);productFilterTimer=setTimeout(()=>{requestAnimationFrame(()=>window.filterProducts());},90);};
window.filterProducts = function(){
    const search = noorSearchNorm(document.getElementById("searchInput")?.value || "");
    const searchTokens = search ? search.split(" ").filter(Boolean) : [];
    const minRaw = document.getElementById("minPriceFilter")?.value || "";
    const maxRaw = document.getElementById("maxPriceFilter")?.value || "";
    const minPrice = minRaw === "" ? null : Number(minRaw);
    const maxPrice = maxRaw === "" ? null : Number(maxRaw);
    const sort = document.getElementById("sortProducts")?.value || "popular";

    filteredProducts = noorNormalizedProducts().filter(product=>{
        const categoryMatch = currentCategory === "all" || product.category === currentCategory;
        const text = product._searchText || noorSearchNorm(`${product.name} ${product.description} ${product.category}`);
        const searchMatch = !searchTokens.length || searchTokens.every(token=>noorSearchTokenMatch(token,text));
        const minMatch = minPrice === null || !Number.isFinite(minPrice) || product.price >= minPrice;
        const maxMatch = maxPrice === null || !Number.isFinite(maxPrice) || product.price <= maxPrice;
        return categoryMatch && !noorCategoryHidden(product.category) && searchMatch && minMatch && maxMatch;
    });

    const timeOf = value => value?.toDate ? value.toDate().getTime() : (typeof value === "number" ? value : Date.parse(value||"") || 0);
    filteredProducts.sort((a,b)=>{
        const __pa = (a.price===null||a.price===undefined)?Infinity:Number(a.price);
        const __pb = (b.price===null||b.price===undefined)?Infinity:Number(b.price);
        if(sort === "priceLow") return __pa-__pb;
        if(sort === "priceHigh") return __pb-__pa;
        if(sort === "rating") return b.rating-a.rating;
        if(sort === "name") return a.name.localeCompare(b.name,"ar");
        if(sort === "newest") return timeOf(b.createdAt)-timeOf(a.createdAt);
        const relevance=noorSearchRelevance(b,searchTokens)-noorSearchRelevance(a,searchTokens);
        if(searchTokens.length && relevance) return relevance;
        const orderA=(a.sortOrder===null||a.sortOrder===undefined||!Number.isFinite(Number(a.sortOrder)))?999999:Number(a.sortOrder);
        const orderB=(b.sortOrder===null||b.sortOrder===undefined||!Number.isFinite(Number(b.sortOrder)))?999999:Number(b.sortOrder);
        return (orderA-orderB) || relevance || (b.soldCount-a.soldCount) || Number(b.featured)-Number(a.featured) || (b.rating-a.rating);
    });
    productBatchIndex = 0;
    renderProducts();
};


let productsRenderSig="";
function productsSignature(list){
    let hash=2166136261>>>0;
    const mix=value=>{ const text=String(value??""); for(let i=0;i<text.length;i++){ hash^=text.charCodeAt(i); hash=Math.imul(hash,16777619)>>>0; } };
    mix(noorProductsVersion); mix(list.length);
    list.forEach(p=>{ mix(p.id); mix(p.price); mix(p.oldPrice); mix(p.stock); mix(p.rating); mix(p.badge); });
    return hash.toString(36)+":"+list.length+":"+noorProductsVersion;
}

function renderProducts(){
    const grid=document.getElementById("productsGrid");
    if(!grid)return;
    const sig=productsSignature(filteredProducts);
    if(sig===productsRenderSig&&productsRenderedCount>0){return;}
    productsRenderSig=sig;
    const token=++productsRenderVersion;
    productsRenderedCount=0;
    if(productsLoadObserver){productsLoadObserver.disconnect();productsLoadObserver=null;}
    grid.innerHTML="";
    grid.setAttribute("aria-busy","false");
    const count=filteredProducts.length;
    const countEl=document.getElementById("productsCount");
    const pageInfo=document.getElementById("productsPageInfo");
    const controls=document.querySelector(".product-batch-controls");
    if(countEl)countEl.textContent=`${count} منتج`;
    if(controls)controls.hidden=true;
    if(!count){
        const noCatalog=(Array.isArray(products) && products.length===0);
        grid.innerHTML='<div class="empty"><i class="fa-solid fa-box-open"></i><p>'+(noCatalog?'المتجر لسه مفيش فيه منتجات — تابعنا قريب':'لا توجد منتجات مطابقة للبحث')+'</p></div>';
        if(pageInfo)pageInfo.textContent=noCatalog?'المتجر لسه فاضي':'لا توجد منتجات';
        return;
    }
    appendProductsChunk(token);
}

function appendProductsChunk(token=productsRenderVersion){
    const grid=document.getElementById("productsGrid");
    if(!grid||token!==productsRenderVersion)return;
    if(productsLoadObserver){productsLoadObserver.disconnect();productsLoadObserver=null;}
    const start=productsRenderedCount;
    const end=Math.min(filteredProducts.length,start+noorProductsChunkSize());
    if(end<=start)return;
    const oldSentinel=document.getElementById("productsLoadMore");
    if(oldSentinel)oldSentinel.remove();
    const html=filteredProducts.slice(start,end).map(productCard).join("");
    grid.insertAdjacentHTML("beforeend",html);
    productsRenderedCount=end;
    const pageInfo=document.getElementById("productsPageInfo");
    if(pageInfo)pageInfo.textContent=`عرض ${productsRenderedCount} من ${filteredProducts.length}`;
    let sentinel=document.getElementById("productsLoadMore");
    if(end<filteredProducts.length){
        if(!sentinel){
            sentinel=document.createElement("div");
            sentinel.id="productsLoadMore";
            sentinel.className="products-load-more";
            sentinel.innerHTML='<div><button type="button" onclick="loadMoreProducts()">تحميل المزيد</button><small>سيتم تحميل باقي المنتجات تلقائيًا أثناء التمرير</small></div>';
            grid.appendChild(sentinel);
        }
        if("IntersectionObserver" in window){
            productsLoadObserver=new IntersectionObserver(entries=>{
                if(entries.some(entry=>entry.isIntersecting))appendProductsChunk(token);
            },{root:null,rootMargin:"900px 0px",threshold:0});
            productsLoadObserver.observe(sentinel);
        }
        /* لو المراقب مش بيشتغل على جهاز معين، التمرير نفسه يكمل التحميل */
        if(!window.__noorChunkScrollBound){
            window.__noorChunkScrollBound=true;
            window.addEventListener("scroll",function(){
                if((window.innerHeight||0)+window.scrollY>=document.body.scrollHeight-700){
                    try{ appendProductsChunk(productsRenderVersion); }catch(_){}
                }
            },{passive:true});
        }
    }else if(sentinel){sentinel.remove();}
}

window.loadMoreProducts=function(){appendProductsChunk(productsRenderVersion);};
window.changeProductBatch=function(direction){
    // Backward compatibility: old arrows now progressively reveal the next/previous chunk.
    if(Number(direction)>0)appendProductsChunk(productsRenderVersion);
    else if(Number(direction)<0){
        const grid=document.getElementById("productsGrid");
        if(grid)grid.scrollIntoView({behavior:"smooth",block:"start"});
    }
};

function updateProductCardControls(){
    const qtyById=new Map();
    (cart||[]).forEach(row=>{ const key=String(row.id); qtyById.set(key,(qtyById.get(key)||0)+(Number(row.qty)||0)); });
    document.querySelectorAll("[data-qty-product]").forEach(el=>{
        const id=el.getAttribute("data-qty-product");
        el.textContent=String(qtyById.get(String(id))||0);
    });
    document.querySelectorAll("[data-add-cart]").forEach(button=>{
        const id=button.getAttribute("data-add-cart");
        const label=button.querySelector("[data-add-cart-label]");
        if(!label||button.disabled) return;
        const product=noorProductById(id);
        const qty=qtyById.get(String(id))||0;
        label.textContent=(qty>0&&product&&!noorHasVariants(product))?("في السلة ("+qty+")"):"أضف للسلة";
    });
    document.querySelectorAll("[data-fav-product]").forEach(button=>{
        const id=button.getAttribute("data-fav-product");
        const liked=favorites.includes(id);
        button.classList.toggle("liked",liked);
        const icon=button.querySelector("i");
        if(icon)icon.className=`${liked?"fa-solid":"fa-regular"} fa-heart`;
        button.setAttribute("aria-pressed",liked?"true":"false");
    });
}

function renderBestSellers(){
    const grid=document.getElementById("bestSellersGrid");
    if(!grid) return;
    const all=noorNormalizedProducts().filter(p=>p.stock>0&&!noorCategoryHidden(p.category));
    const withSales=all.filter(p=>p.soldCount>0).sort((a,b)=>b.soldCount-a.soldCount);
    const withSalesIds=new Set(withSales.map(x=>String(x.id)));
    const curated=all.filter(p=>!withSalesIds.has(String(p.id))).sort((a,b)=>(Number(b.featured)-Number(a.featured))||(b.rating-a.rating));
    const list=[...withSales.slice(0,4),...curated].slice(0,4);
    const fallback=list.length?list:all.sort((a,b)=>b.rating-a.rating).slice(0,4);
    grid.innerHTML=fallback.length?fallback.map(productCard).join(""):'<div class="empty">ستظهر المنتجات هنا بعد توفر المنتجات في المتجر.</div>';
}

function renderRelatedProducts(currentId){
    const grid=document.getElementById("relatedProductsGrid");
    if(!grid) return;
    const current=noorProductById(currentId);
    if(!current){grid.innerHTML="";return;}
    let list=noorNormalizedProducts().filter(p=>p.id!==currentId&&p.stock>0&&p.category===current.category&&!noorCategoryHidden(p.category));
    if(list.length<2) list=noorNormalizedProducts().filter(p=>p.id!==currentId&&p.stock>0&&!noorCategoryHidden(p.category));
    list.sort((a,b)=>(Number(b.featured)-Number(a.featured))||(b.soldCount-a.soldCount)||(b.rating-a.rating));
    grid.innerHTML=list.slice(0,4).map(productCard).join("")||'<div class="shop-note">لا توجد منتجات مشابهة حاليًا.</div>';
}

function shippingInfo(subtotal){
    const raw=storeSettings?.shippingFee;
    const configured=raw!==null&&raw!==undefined&&raw!==""&&Number.isFinite(Number(raw));
    if(!configured) return {configured:false,fee:0,free:false};
    const threshold=Number(storeSettings?.freeShippingThreshold||0);
    if(threshold>0&&subtotal>=threshold) return {configured:true,fee:0,free:true};
    return {configured:true,fee:Math.max(0,Number(raw)||0),free:Number(raw)<=0};
}

function renderStoreInformation(){
    const shipping=document.getElementById("storeShippingPolicy");
    const returns=document.getElementById("storeReturnPolicy");
    const faq=document.getElementById("storeFaqText");
    const contacts=document.getElementById("storeContactLinks");
    const footer=document.getElementById("footerStoreContacts");
    if(shipping) shipping.textContent=storeSettings.shippingPolicy||"يتم تأكيد تكلفة وموعد التوصيل مع العميل عند مراجعة الطلب.";
    if(returns) returns.textContent=storeSettings.returnPolicy||"يرجى التواصل مع خدمة العملاء قبل إرجاع أو استبدال أي منتج.";
    if(faq) faq.textContent=storeSettings.faqText||"للاستفسار عن المنتجات أو التقسيط، تواصل مع خدمة العملاء من خلال الدردشة.";
    const links=[];
    const rawPhone=String(storeSettings.whatsapp||"").trim();
    if(rawPhone){let digits=rawPhone.replace(/\D/g,"");if(digits.startsWith("0"))digits="20"+digits.slice(1);links.push(`<a href="https://wa.me/${digits}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> تواصل واتساب</a>`);}
    const facebook=String(storeSettings.facebook||"").trim();
    if(facebook&&/^https?:\/\//i.test(facebook)) links.push(`<a href="${escapeHTML(facebook)}" target="_blank" rel="noopener"><i class="fa-brands fa-facebook"></i> صفحة فيسبوك</a>`);
    const instagram=String(storeSettings.instagram||"").trim();
    if(instagram&&/^https?:\/\//i.test(instagram)) links.push(`<a href="${escapeHTML(instagram)}" target="_blank" rel="noopener"><i class="fa-brands fa-instagram"></i> إنستجرام</a>`);
    const tiktok=String(storeSettings.tiktok||"").trim();
    if(tiktok&&/^https?:\/\//i.test(tiktok)) links.push(`<a href="${escapeHTML(tiktok)}" target="_blank" rel="noopener"><i class="fa-brands fa-tiktok"></i> تيك توك</a>`);
    const markup=links.join("");
    if(contacts) contacts.innerHTML=markup;
    if(footer) footer.innerHTML=markup;
}

function orderStatusLabel(status){
    if(noorIsRestaurant()){
        const food={new:"جديد",processing:"بيتجهز",ready:"جاهز",shipping:"في الطريق",out_for_delivery:"في الطريق",completed:"تم",delivered:"تم",cancelled:"ملغي"};
        return food[status]||"تم تحديث حالة الطلب";
    }
    const map={new:"تم استلام الطلب",processing:"قيد التجهيز",shipping:"تم الشحن",completed:"تم التسليم",delivered:"تم التسليم",cancelled:"تم إلغاء الطلب"};
    return map[status]||"تم تحديث حالة الطلب";
}

/* إعادة طلب: نفس الأصناف ترجع للسلة بالكميات، ولو حاجة خلصت بنقولها */
function noorReorder(list){
  try{
    const rows=Array.isArray(list)?list:[];
    if(!rows.length){ toast("مفيش أصناف محفوظة في الطلب ده","error"); return; }
    let added=0, missing=[];
    rows.forEach(function(it){
      const id=String(it.id||"");
      const ok=id ? window.addToCart(id) : false;
      if(ok===false||ok===undefined){ if(!id || !products.some(p=>p.id===id)) missing.push(String(it.name||id||"صنف")); }
      else added++;
    });
    if(added){ toast("تمت إضافة "+added+" صنف للسلة. راجع السلة وأكمل الطلب."); try{ openCart(); }catch(_){} }
    if(missing.length) toast("مش متاح دلوقتي: "+missing.slice(0,3).join("، "),"error");
  }catch(e){ toast("تعذر إعادة الطلب دلوقتي","error"); }
}
window.noorReorder=noorReorder;

function renderTrackedOrder(order){
    const status=order.status||"new";
    const food=noorIsRestaurant();
    const stages=food?["new","processing","shipping","completed"]:["new","processing","shipping","completed"];
    const current=(status==="delivered"||status==="completed")?3:(status==="ready"?2:(status==="out_for_delivery"?2:stages.indexOf(status)));
    const pickup=(String(order.serviceMode||"")==="pickup"||String(order.serviceMode||"")==="dinein");
    const steps=food?["جديد","بيتجهز",(pickup?"جاهز":"في الطريق"),"تم"]:["استلام الطلب","قيد التجهيز","تم الشحن","تم التسليم"];
    const timeline=status==="cancelled"?'<div class="shop-note" style="color:#fca5a5">هذا الطلب ملغي. تواصل مع خدمة العملاء إذا كنت تحتاج توضيحًا.</div>':`<div class="track-timeline">${steps.map((label,i)=>`<div class="track-step ${i<=current?"done":""}">${label}</div>`).join("")}</div>`;
    const date=order.createdAt?.toDate?order.createdAt.toDate().toLocaleString("ar-EG"):(order.createdAt?new Date(order.createdAt).toLocaleString("ar-EG"):"-");
    const items=Array.isArray(order.items)?order.items.map(x=>`${escapeHTML(x.name||"منتج")} × ${Number(x.quantity||x.qty||1)}`).join("، "):"";
    return `<article class="track-order-card"><div class="track-order-top"><div><strong>طلب رقم: ${escapeHTML(order.id)}</strong><div class="shop-note">تاريخ الطلب: ${escapeHTML(date)}</div></div><span class="track-status">${orderStatusLabel(status)}</span></div><div class="shop-note" style="margin-top:8px">${items}</div><div style="margin-top:9px;font-weight:900">الإجمالي: ${money(order.total||0)}</div>${timeline}<div style="margin-top:10px"><button type="button" class="primary-btn" style="min-height:40px;font-size:13px" onclick='noorReorder(${JSON.stringify(Array.isArray(order.items)?order.items:[])})'><i class="fa-solid fa-rotate-right"></i> اطلب تاني</button></div></article>`;
}

window.trackMyOrders=async function(){
    const orderId=(document.getElementById("trackOrderId")?.value||"").trim();
    const target=document.getElementById("trackOrderResults");
    if(!target) return;
    if(orderId.length<6){target.innerHTML='<div class="shop-note" style="color:#fca5a5">اكتب رقم الطلب اللي وصلك بعد إتمام الشراء.</div>';return;}
    target.innerHTML='<div class="shop-note">جاري البحث عن طلبك...</div>';
    try{
        const snap=await getDoc(doc(db,"orderStatus",orderId));
        if(!snap.exists()){target.innerHTML='<div class="shop-note">لم نعثر على طلب بهذا الرقم. راجع الرقم أو تواصل مع خدمة العملاء.</div>';return;}
        const d=snap.data()||{};
        const label=orderStatusLabel(d.status);
        const when=d.updatedAt?.toDate?d.updatedAt.toDate().toLocaleString("ar-EG"):"-";
        target.innerHTML=`<article class="track-order-card"><div class="track-order-top"><div><strong>طلب رقم: ${escapeHTML(orderId)}</strong><div class="shop-note">الحالة: ${escapeHTML(label)}</div><div class="shop-note">آخر تحديث: ${escapeHTML(when)}</div></div><div style="text-align:left"><strong>${money(Number(d.total)||0)}</strong><div class="shop-note">${Number(d.itemsCount)||0} منتج</div></div></div></article>`;
    }catch(error){console.error("Order tracking:",error);target.innerHTML='<div class="shop-note" style="color:#fca5a5">تعذر تحميل الطلب الآن. حاول مرة أخرى بعد لحظات.</div>';}
};

window.shareCurrentProduct=async function(){
    const name=document.getElementById("detailName")?.textContent||"منتج من متجر النور";
    const url=location.href.split("#")[0]+"#productsSection";
    try{if(navigator.share) await navigator.share({title:name,text:`شاهد ${name} في متجر النور`,url});else{await navigator.clipboard.writeText(`${name} - متجر النور ${url}`);toast("تم نسخ رابط المتجر للمشاركة");}}catch(e){if(e?.name!=="AbortError")toast("تعذرت مشاركة الرابط","error");}
};

function productCard(product){

    const liked =
        favorites.includes(product.id);

    const discount =
        product.oldPrice > product.price &&
        product.oldPrice > 0
        ?
        Math.round(
            ((product.oldPrice-product.price) /
            product.oldPrice)*100
        )
        :
        0;

    return `

        <article class="product-card"${noorCardDataAttrs(product)}>

            <div class="product-image">

                <img decoding="async"
                    class="product-img"
                    src="${escapeHTML(noorProductThumbUrl(product.id) || product.imageThumb || product.image)}"
                    data-full-src="${escapeHTML(noorProductFullUrl(product.id) || product.image)}"
                    alt="${escapeHTML(product.name)}"
                    loading="lazy"
                    fetchpriority="low"
                    width="480" height="480"
                    srcset="${escapeHTML(noorProductThumbUrl(product.id) || product.imageThumb || product.image)} 480w, ${escapeHTML(noorProductFullUrl(product.id) || product.image)} 900w"
                    sizes="(max-width:700px) 43vw, (max-width:1100px) 24vw, 174px"
                    onload="this.classList.add('loaded')"
                >

                ${
                    product.videoUrl
                    ?
                    `<button type="button" class="noor-video-badge" aria-label="شاهد فيديو المنتج" onclick="event.stopPropagation();noorOpenProductVideo('${product.id}')">
                        <i class="fa-solid fa-play"></i>
                    </button>`
                    :
                    ""
                }

                ${
                    product.badge
                    ?
                    `<span class="product-badge">
                        ${escapeHTML(product.badge)}
                    </span>`
                    :
                    discount
                    ?
                    `<span class="product-badge">
                        خصم ${discount}%
                    </span>`
                    :
                    ""
                }

                <div class="product-quick-qty" onclick="event.stopPropagation()">
                    <button onclick="quickQty('${product.id}',-1)">−</button>
                    <span id="qty-${product.id}" data-qty-product="${escapeHTML(product.id)}">${noorCartQtyFor(product.id)}</span>
                    <button onclick="quickQty('${product.id}',1)">+</button>
                </div>

                ${Number(product.stock||0)<=0 ? `<button type="button" class="noor-restock-btn" onclick="event.stopPropagation();noorNotifyRestock('${product.id}')" style="position:absolute;bottom:10px;right:10px;z-index:4;background:#172554;color:#fff;border:0;border-radius:9px;padding:7px 10px;font-size:11px">نبّهني عند التوفر</button>` : ""}
                <div class="product-actions">

                    <button
                        class="product-action ${liked?"liked":""}"
                        data-fav-product="${escapeHTML(product.id)}" aria-pressed="${liked?"true":"false"}"
                        onclick="toggleFavorite('${product.id}')">

                        <i class="${liked?"fa-solid":"fa-regular"} fa-heart"></i>

                    </button>

                    <button
                        class="product-action"
                        onclick="openProduct('${product.id}')">

                        <i class="fa-solid fa-eye"></i>

                    </button>

                    ${noorWaCardHTML(product)}

                </div>

            </div>


            <div
                class="product-info"
                onclick="openProduct('${product.id}')"
                style="cursor:pointer">

                ${noorCardCategoryHTML(product)}
                ${noorCardVariantsHTML(product)}

                <div class="product-name">
                    ${escapeHTML(product.name)}
                </div>
                ${product.weightLabel?`<div class="noor-weight-line" style="font-size:11.5px;color:#8a6d3b;font-weight:700;margin:2px 0 0">${escapeHTML(product.weightLabel)}</div>`:""}
                ${noorCardFabricHTML(product)}

                <div class="product-desc">
                    ${escapeHTML(product.description)}
                </div>
                <div class="stock-line ${product.stock<=0?"out":""}">
                    <i class="fa-solid fa-boxes-stacked"></i>
                    ${noorStockLabel(product.stock)}
                </div>

                <div class="price-row">

                    <div>

                        <div class="price">
                            ${money(product.price)}
                        </div>

                        ${
                            product.oldPrice > product.price
                            ?
                            `<span class="old-price">
                                ${money(product.oldPrice)}
                            </span>`
                            :
                            ""
                        }

                    </div>


                    <button
                        class="add-cart"
                        data-add-cart="${escapeHTML(product.id)}"
                        title="${!noorProductSellable(product)?"البيع متوقف حاليًا":product.stock<=0?"نفد المخزون":"إضافة للسلة"}"
                        ${product.stock<=0||!noorProductSellable(product)?"disabled":""}
                        aria-label="${!noorProductSellable(product)?"البيع متوقف حاليًا":product.stock<=0?"نفد المخزون":"أضف للسلة"}"
                        onclick="event.stopPropagation();noorCardAdd('${product.id}')">
                        <i class="fa-solid ${product.stock<=0||!noorProductSellable(product)?"fa-ban":"fa-cart-plus"}" aria-hidden="true"></i><span data-add-cart-label>${!noorProductSellable(product)?"البيع متوقف":product.stock<=0?"نفد المخزون":(noorCartQtyFor(product.id)>0&&!noorHasVariants(product)?"في السلة ("+noorCartQtyFor(product.id)+")":"أضف للسلة")}</span>
                    </button>

                </div>

            </div>

        </article>
    `;

}


/* ================= CUSTOMER IMAGE PRICE REQUEST ================= */
let customerQuoteImageFile = null;
let customerQuoteImageDataUrl = "";

function renderCustomerQuoteRequests(items){
    const container = document.getElementById("customerQuoteRequests");
    if(!container) return;
    if(!customer?.id){
        container.innerHTML = '<div style="color:#94a3b8;font-size:13px">سجّل بجوجل في المتجر لمتابعة طلباتك وأسعارها.</div>';
        return;
    }
    if(!items.length){
        container.innerHTML = '<div style="color:#94a3b8;font-size:13px">لسه ما بعتّش أي طلب تسعير. لما تبعت صورة أو تطلب سعر منتج، هتلاقيه هنا.</div>';
        return;
    }
    container.innerHTML = items.map(q=>{
        const priceWasSent = q.status === "priced" && q.price !== undefined && q.price !== null;
        const title = escapeHTML(q.productName || (q.requestType === "customer_image" ? "صورة منتج" : "طلب تسعير منتج"));
        const state = priceWasSent ? "تم إرسال السعر" : "بانتظار تحديد السعر";
        const safeImage = typeof q.productImage === "string" && (/^https?:\/\//i.test(q.productImage) || /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(q.productImage)) ? escapeHTML(q.productImage) : "";
        const thumbnail = safeImage ? `<img src="${safeImage}" alt="صورة الطلب" loading="lazy" style="width:68px;height:68px;object-fit:contain;background:#fff;border-radius:10px;flex:0 0 68px">` : `<div style="width:68px;height:68px;display:grid;place-items:center;background:rgba(148,163,184,.12);border-radius:10px;flex:0 0 68px"><i class="fa-solid fa-tag"></i></div>`;
        const date = q.createdAt?.toDate ? q.createdAt.toDate().toLocaleDateString("ar-EG") : "";
        return `<div style="display:flex;gap:12px;align-items:center;padding:12px;border:1px solid rgba(148,163,184,.2);border-radius:14px;background:rgba(148,163,184,.045)">${thumbnail}<div style="min-width:0;flex:1"><strong style="display:block;overflow-wrap:anywhere">${title}</strong><div style="font-size:12px;color:#94a3b8;margin-top:4px">${state}${date ? ` · ${date}` : ""}</div><div style="margin-top:7px;font-weight:800;color:${priceWasSent ? '#22c55e' : '#fbbf24'}">السعر: ${priceWasSent ? money(q.price) : "----"}</div>${!priceWasSent ? '<div style="font-size:11px;color:#94a3b8;margin-top:3px">السعر هيظهر هنا بعد ما الإدارة تبعتهولك.</div>' : ""}</div></div>`;
    }).join("");
}

function subscribeCustomerQuoteRequests(){
    if(customerQuoteRequestsUnsubscribe){ customerQuoteRequestsUnsubscribe(); customerQuoteRequestsUnsubscribe = null; }
    const container = document.getElementById("customerQuoteRequests");
    if(!customer?.id){ renderCustomerQuoteRequests([]); return; }
    if(container) container.innerHTML = '<div style="color:#94a3b8;font-size:13px">جاري تحميل طلباتك...</div>';
    const ownRequestsQuery = query(collection(db,"quoteRequests"), where("customerId","==",String(customer.id)));
    customerQuoteRequestsUnsubscribe = onSnapshot(ownRequestsQuery, snapshot=>{
        const items = snapshot.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>{
            const aa = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const bb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return bb-aa;
        });
        renderCustomerQuoteRequests(items);
    }, error=>{
        console.error("Customer quote requests listener:",error);
        if(container) container.innerHTML = '<div style="color:#fca5a5;font-size:13px">تعذر تحميل طلباتك الآن. تأكد من اتصال الإنترنت وحاول مرة أخرى.</div>';
    });
}

window.previewCustomerQuoteImage = function(event){
    const file = event?.target?.files?.[0];
    if(!file) return;
    if(!file.type || !file.type.startsWith("image/")){
        toast("اختار ملف صورة صالح", "error"); event.target.value=""; return;
    }
    if(file.size > 10 * 1024 * 1024){
        toast("حجم الصورة الأصلية لازم يكون أقل من 10 ميجابايت", "error"); event.target.value=""; return;
    }
    customerQuoteImageFile = file;
    customerQuoteImageDataUrl = "";
    const preview = document.getElementById("quoteImagePreview");
    const wrap = document.getElementById("quoteImagePreviewWrap");
    const name = document.getElementById("quoteImageFileName");
    if(preview) preview.src = URL.createObjectURL(file);
    if(name) name.textContent = file.name || "الصورة المختارة";
    if(wrap) wrap.hidden = false;
    const status = document.getElementById("quoteImageStatus");
    if(status) status.textContent = "تم اختيار الصورة. اضغط على زر الإرسال لإرسالها للإدارة.";
};

window.clearCustomerQuoteImage = function(){
    customerQuoteImageFile = null;
    customerQuoteImageDataUrl = "";
    const input = document.getElementById("quoteImageFileInput");
    if(input) input.value = "";
    const preview = document.getElementById("quoteImagePreview");
    if(preview){ if(preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src); preview.removeAttribute("src"); }
    const wrap = document.getElementById("quoteImagePreviewWrap"); if(wrap) wrap.hidden = true;
    const status = document.getElementById("quoteImageStatus");
    if(status) status.textContent = "اختار صورة واضحة للمنتج، وبعد الإرسال الإدارة هتراجعها وتحدد السعر.";
};

async function compressCustomerQuoteImage(file){
    const imageUrl = URL.createObjectURL(file);
    try{
        const image = await new Promise((resolve,reject)=>{
            const img = new Image();
            img.onload = ()=>resolve(img);
            img.onerror = ()=>reject(new Error("تعذر قراءة الصورة"));
            img.src = imageUrl;
        });
        const qualities = [0.82,0.74,0.66,0.58,0.5,0.42];
        for(let maxSide=1200; maxSide>=450; maxSide-=150){
            const scale = Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1,Math.round(image.naturalWidth*scale));
            canvas.height = Math.max(1,Math.round(image.naturalHeight*scale));
            const context = canvas.getContext("2d",{alpha:false});
            context.fillStyle="#ffffff"; context.fillRect(0,0,canvas.width,canvas.height);
            context.drawImage(image,0,0,canvas.width,canvas.height);
            for(const quality of qualities){
                const blob = await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
                if(blob && blob.size <= 420*1024){
                    return await new Promise((resolve,reject)=>{
                        const reader=new FileReader();
                        reader.onload=()=>resolve(reader.result);
                        reader.onerror=()=>reject(new Error("تعذر تجهيز الصورة"));
                        reader.readAsDataURL(blob);
                    });
                }
            }
        }
        throw new Error("حجم الصورة بعد الضغط ما زال كبيرًا. جرّب صورة أصغر.");
    }finally{ URL.revokeObjectURL(imageUrl); }
}

window.submitCustomerImageQuote = async function(){
    if(!ensureCustomer()) return;
    if(!await verifyCustomerAllowed()) return;
    if(!customerQuoteImageFile){
        toast("اختار صورة المنتج الأول من المربع الموجود فوق", "error");
        document.getElementById("quoteImageFileInput")?.click();
        return;
    }
    const button=document.getElementById("sendCustomerQuoteImageBtn");
    const status=document.getElementById("quoteImageStatus");
    if(button){button.disabled=true;button.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> جاري تجهيز وإرسال الصورة...';}
    try{
        const imageData = await compressCustomerQuoteImage(customerQuoteImageFile);
        customerQuoteImageDataUrl = imageData;
        const note = (document.getElementById("quoteImageNote")?.value || "").trim().slice(0,400);
        const request = await addDoc(collection(db,"quoteRequests"),{
            requestType:"customer_image",
            customerId:customer.id,
            customerName:customer.name || "عميل",
            productId:"",
            productName:"صورة مرفقة من العميل",
            productImage:imageData,
            listedPrice:0,
            customerNote:note,
            status:"new",
            createdAt:serverTimestamp(),
            updatedAt:serverTimestamp()
        });
        await saveMessageToFirestore({
            type:"image",
            text:note ? `طلب تسعير صورة منتج. التفاصيل: ${note}` : "أرسلت صورة منتج وطلبت معرفة سعره",
            mediaUrl:imageData,
            quoteRequest:true,
            quoteRequestId:request.id
        });
        if(status) status.textContent="✅ تم إرسال الصورة بنجاح! الإدارة هتراجعها وتبعتلك السعر في إشعارات المتجر.";
        toast("تم إرسال الصورة للإدارة بنجاح");
        if(document.getElementById("quoteImageNote")) document.getElementById("quoteImageNote").value="";
        window.clearCustomerQuoteImage();
        if(status) status.textContent="✅ تم إرسال الصورة بنجاح! الإدارة هتراجعها وتبعتلك السعر في إشعارات المتجر.";
    }catch(error){
        console.error("Customer image quote failed:",error);
        if(status) status.textContent="تعذر إرسال الصورة. راجع اتصال الإنترنت ثم حاول مرة أخرى.";
        toast("تعذر إرسال الصورة. حاول مرة أخرى", "error");
    }finally{
        if(button){button.disabled=false;button.innerHTML='<i class="fa-solid fa-paper-plane"></i> إرسال الصورة للإدارة وطلب السعر';}
    }
};

/* ================= PRODUCT DETAILS ================= */

window.requestProductQuote = async function(){
    if(!ensureCustomer()) return;
    if(!await verifyCustomerAllowed()) return;
    const product = products.map(normalizeProduct).find(p=>p.id===currentReviewProductId);
    if(!product){ toast("تعذر العثور على المنتج", "error"); return; }
    try{
        await addDoc(collection(db,"quoteRequests"),{
            customerId:customer.id,
            customerName:customer.name || "عميل",
            productId:product.id,
            productName:product.name || "منتج",
            productImage:product.image || "",
            listedPrice:Number(product.price || 0),
            status:"new",
            customerNote:"طلب العميل معرفة السعر النهائي",
            createdAt:serverTimestamp(),
            updatedAt:serverTimestamp()
        });
        await saveMessageToFirestore({
            type:"text",
            text:`طلبت سعرًا خاصًا للمنتج: ${product.name}`,
            productId:product.id,
            productName:product.name,
            mediaUrl:product.image || "",
            quoteRequest:true
        });
        toast("تم إرسال المنتج للإدارة، وسيصلك السعر في إشعارات المتجر");
        closeProductModal();
    }catch(error){ console.error(error); toast("تعذر إرسال طلب السعر. حاول مرة أخرى", "error"); }
};

window.currentProductGallery=[];
window.currentGalleryIndex=0;
window.renderProductGallery=function(){
    const stage=document.getElementById("galleryStage"), dots=document.getElementById("galleryDots");
    const items=window.currentProductGallery||[], idx=window.currentGalleryIndex||0;
    if(!stage) return;
    const item=items[idx]||{type:"image",url:""};
    stage.innerHTML=item.type==="video"
      ? `<video src="${escapeHTML(item.url)}" controls playsinline preload="metadata" aria-label="فيديو المنتج"></video>`
      : `<img id="detailImage" src="${escapeHTML(item.url)}" alt="صورة المنتج" loading="eager" fetchpriority="high" decoding="async">`;
    const multiple=items.length>1;
    document.getElementById("galleryPrev").hidden=!multiple; document.getElementById("galleryNext").hidden=!multiple;
    dots.innerHTML=multiple?items.map((_,i)=>`<button class="gallery-dot ${i===idx?"active":""}" aria-label="عرض الوسيط ${i+1}" onclick="goGallery(${i})"></button>`).join(""):"";
};
window.moveGallery=function(delta){const n=(window.currentProductGallery||[]).length;if(!n)return;window.currentGalleryIndex=(window.currentGalleryIndex+delta+n)%n;renderProductGallery();};
window.goGallery=function(index){window.currentGalleryIndex=index;renderProductGallery();};

window.currentInstallmentProductPrice=0;
window.updateInstallmentSummary=function(){
    const select=document.getElementById("installmentMonths");
    const amount=document.getElementById("installmentAmount");
    if(!select||!amount) return;
    const months=Number(select.value)===2?2:1;
    const monthly=(Number(window.currentInstallmentProductPrice)||0)/months;
    amount.textContent=`حوالي ${money(monthly)} ${months===1?"لمدة شهر واحد":"شهريًا لمدة شهرين"}`;
};

async function noorPhotoRead(path,params){
  const endpoint='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(firebaseConfig.projectId)+'/databases/(default)/documents/';
  const response=await fetch(endpoint+path+'?'+params+'&key='+encodeURIComponent(firebaseConfig.apiKey),{cache:'no-store'});
  if(!response.ok) throw new Error('product-read-'+response.status);
  return response.json();
}
let noorGalleryOpenToken=null;
async function noorLoadExtraProductImages(id, token){
  try{
    const path=(activeStoreId==='main'?'':'stores/'+encodeURIComponent(activeStoreId)+'/')+'products/'+encodeURIComponent(id);
    const raw=await noorPhotoRead(path,'mask.fieldPaths=extraImages');
    if(noorGalleryOpenToken!==token) return;
    let stored=raw.fields?((raw.fields.extraImages?.arrayValue?.values||[]).map(v=>v.stringValue)):null;
    if(stored===null){
      /* صور قديمة اتحفظت في مستند منفصل: تتقري للمستخدم المسجّل بس، ومن غير أي كتابة */
      if(!auth.currentUser) return;
      const previous=await getDoc(doc(db,"products",id,"gallery","main"));
      if(noorGalleryOpenToken!==token||!previous.exists()) return;
      const legacy=previous.data().images;
      stored=Array.isArray(legacy)?legacy:[];
    }
    const gallery=window.currentProductGallery;
    const have=new Set(gallery.map(x=>x.url));
    const extra=[];
    for(const url of stored){
      if(typeof url!=="string"||!/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/i.test(url)||have.has(url)) continue;
      have.add(url); extra.push({type:"image",url});
      if(extra.length===2) break;
    }
    if(!extra.length) return;
    const at=gallery.findIndex(x=>x.type==="video");
    const i=at<0?gallery.length:at;
    if(window.currentGalleryIndex>=i) window.currentGalleryIndex+=extra.length;
    gallery.splice(i,0,...extra);
    renderProductGallery();
  }catch(e){ console.warn("Extra product photos unavailable",e.code||e.message); }
}

/* ===== شوفه في مكانك: نماذج ثلاثية الأبعاد =====
   النماذج دي نماذج تجريبية (sample) قريبة الشكل من المنتج، مش المنتج نفسه.
   أي منتج مش موجود في الخريطة دي ما بيظهرلهش زر — لأن مفيش موديل حقيقي لسه. */
const NOOR_AR_MODELS = {
  "1Y7WL9p77Jh6dvpk5zhi": { m:"https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/MaterialsVariantsShoe/glTF-Binary/MaterialsVariantsShoe.glb", w:10, h:9,  d:26 },
  "3pV6sfM5MUNb1N6JExPU": { m:"https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/WaterBottle/glTF-Binary/WaterBottle.glb",        w:7,  h:22, d:7  },
  "5vliIRjoHeiuikifSgrl": { m:"https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Lantern/glTF-Binary/Lantern.glb",                w:18, h:28, d:18 }
};
function noorArLinkFor(product){
  const cfg = NOOR_AR_MODELS[String(product && product.id)];
  if(!cfg) return null;
  const u = new URL('ar.html', location.href);
  u.searchParams.set('m', cfg.m);
  u.searchParams.set('n', String((product && product.name) || ''));
  u.searchParams.set('w', String(cfg.w));
  u.searchParams.set('h', String(cfg.h));
  u.searchParams.set('d', String(cfg.d));
  /* ملف usdz للآيفون: بيتحط هنا لما يبقى موجود للمنتج */
  if(cfg.u) u.searchParams.set('u', cfg.u);
  return u.href;
}
window.noorArLinkFor = noorArLinkFor;
window.openProduct = function(id){
    const product=products.map(normalizeProduct).find(p=>p.id===id)||noorCartExtraStore().get(String(id));
    if(!product) return;
    currentReviewProductId=product.id;
    window.currentReviewRating=5;
    const galleryItems=[{type:"image",url:(noorProductFullUrl(product.id)||product.image)},...(product.gallery||[]).map(item=>typeof item==="string"?{type:/\\.(mp4|webm|ogg)(\\?|$)/i.test(item)?"video":"image",url:item}:{type:item.type||(item.video||item.url&&/\\.(mp4|webm|ogg)(\\?|$)/i.test(item.url)?"video":"image"),url:item.url||item.src||item.video}).filter(item=>item.url),...(product.videoUrl?[{type:"video",url:product.videoUrl}]:[])];
    window.currentProductGallery=galleryItems; window.currentGalleryIndex=0; renderProductGallery();
    /* صور إضافية للمنتج: مستند منفصل بيتحمّل وقت فتح المنتج بس، فقوايم المتجر تفضل خفيفة */
    const galleryToken={}; noorGalleryOpenToken=galleryToken;
    noorLoadExtraProductImages(product.id,galleryToken);
    document.getElementById("detailName").textContent=product.name;
    document.getElementById("detailCategory").textContent=product.category;
    document.getElementById("detailDescription").textContent=product.description;
    window.currentInstallmentProductPrice=Number(product.price)||0;
    window.updateInstallmentSummary();
    document.getElementById("detailRating").innerHTML='<span style="color:#64748b">جاري تحميل التقييمات...</span>';
    const noorDp=(window.noorDiscountedPrice?window.noorDiscountedPrice(product.id,Number(product.price)||0):null);
    document.getElementById("detailPrice").innerHTML=`<div class="price">${money(noorDp?noorDp.price:product.price)}</div>${noorDp?`<span class="old-price">${money(noorDp.old)}</span>`:(product.oldPrice>product.price?`<span class="old-price">${money(product.oldPrice)}</span>`:"")}<div class="stock-line ${product.stock<=0?"out":""}"><i class="fa-solid fa-boxes-stacked"></i> ${noorStockLabel(product.stock)}</div>`;
    const detailDownload=document.getElementById("detailDownloadButton");
    detailDownload.href=product.downloadUrl||noorProductFullUrl(product.id)||product.image;
    detailDownload.download=(product.name||"noor-product").replace(/[^\w\u0600-\u06FF-]+/g,"-")+".jpg";
    document.getElementById("detailAddButton").disabled=product.stock<=0||!noorProductSellable(product);
    document.getElementById("detailAddButton").innerHTML=!noorProductSellable(product)?'<i class="fa-solid fa-ban"></i> البيع متوقف حاليًا':product.stock<=0?'<i class="fa-solid fa-ban"></i> نفد المخزون':'<i class="fa-solid fa-cart-plus"></i> إضافة للسلة';
    document.getElementById("detailAddButton").onclick=()=>{if(product.stock>0&&noorProductSellable(product)){if(addToCart(product.id)!==false)closeProductModal();}};
    noorRenderDetailVariants(product);
    noorRenderDetailWhatsapp(product);
    /* زر «شوفه في مكانك»: يظهر بس للمنتجات اللي لها موديل */
    try{
        const arBtn=document.getElementById("detailArButton");
        if(arBtn){
            const arLink=noorArLinkFor(product);
            if(arLink){ arBtn.href=arLink; arBtn.hidden=false; arBtn.style.display="flex"; }
            else { arBtn.removeAttribute("href"); arBtn.hidden=true; arBtn.style.display="none"; }
        }
    }catch(_){}
    document.getElementById("reviewComment").value="";
    setReviewRating(5);
    subscribeProductReviews(product.id);
    renderRelatedProducts(product.id);
    try{ const vp=noorDp?noorDp.price:product.price; noorTrack("view_item",{currency:"EGP",value:Number(vp)||0,items:[noorAnalyticsItem(product,1,vp)]}); }catch(_){}
    document.getElementById("productModal").classList.add("show");
};

window.closeProductModal = function(){
    noorGalleryOpenToken=null;
    document.getElementById("productModal")?.classList.remove("show");
};
(function(){
    const modal=document.getElementById("productModal");
    if(modal&&!modal.dataset.noorCloseBound){
        modal.dataset.noorCloseBound="1";
        modal.addEventListener("click",function(ev){ if(ev.target===modal) window.closeProductModal(); });
        document.addEventListener("keydown",function(ev){
            if(ev.key==="Escape"&&modal.classList.contains("show")) window.closeProductModal();
        });
    }
})();



/* ================= مساعد المتجر (بيتحمّل أول ما يفتح بس) ================= */
let noorAssistantLoading = null;
function noorAssistantLauncher(){
  /* الدردشة الواحدة داخل خدمة العملاء: لا زر عائم للمساعد */
  const old=document.getElementById('noorAssistantFab'); if(old) old.remove();
}
function noorAssistantBridge(){
  return {
    catalog:()=>noorCatalog().map(normalizeProduct), productUrl:(id)=>{ try{return noorProductUrl(id);}catch(_){return "";} },
    cart:()=>cart, money:money, storeId:()=>activeStoreId,
    shipping:(subtotal)=>{ const d=shippingInfo(subtotal); return {fee:d.configured?d.fee:0,configured:d.configured}; },
    defaultName:()=>String((customer&&customer.name)||'').trim(),
    toast:toast,
    afterOrder:async()=>{ try{ window.noorNavGo&&window.noorNavGo('account'); }catch(_){} },
    lookupOrder:async(key)=>{
      try{
        const pub=await getDoc(doc(db,'orderStatus',String(key)));
        if(pub.exists()){
          const d=pub.data()||{};
          const updated=d.updatedAt&&d.updatedAt.toMillis?d.updatedAt.toMillis():(d.updatedAt?new Date(d.updatedAt).getTime():0);
          return {exists:true,status:d.status||'new',total:Number(d.total)||0,itemsCount:Number(d.itemsCount)||0,updatedAtMs:updated,trackingNumber:noorNavTrackingNumber(d)};
        }
      }catch(e){}
      try{ const snap=await getDoc(doc(db,'orders',String(key))); return {exists:snap.exists(),status:snap.exists()?(snap.data().status||'new'):null,trackingNumber:snap.exists()?noorNavTrackingNumber(snap.data()):""}; }
      catch(e){ return {exists:false}; }
    },
    storeSettings:()=>storeSettings,
    shippingZones:()=>{ try{ return noorShippingZones||[]; }catch(_){ return []; } },
    persistComplaint:async(ticket)=>{
      try{
        if(!customer||!customer.id||!ticket||!ticket.id) return false;
        const cached=(window.__noorCustomerDoc&&Array.isArray(window.__noorCustomerDoc.complaintTickets))?window.__noorCustomerDoc.complaintTickets:[];
        const list=cached.filter(t=>t&&t.id!==ticket.id).concat([{id:ticket.id,details:String(ticket.details||"").slice(0,300),at:ticket.at||Date.now(),status:ticket.status||"جديدة",customerName:customer.name||""}]).slice(-10);
        if(customer.authProvider==="anonymous"&&typeof NOOR_GUEST_REST!=="undefined"&&NOOR_GUEST_REST){
            await noorRestPatchCustomer(customer.id,{complaintTickets:list,lastComplaintAt:new Date()});
        }else{
            await setDoc(doc(db,"customers",customer.id),{complaintTickets:list,lastComplaintAt:serverTimestamp()},{merge:true});
        }
        window.__noorCustomerDoc=Object.assign({},window.__noorCustomerDoc||{},{complaintTickets:list});
        return true;
      }catch(e){ console.warn("persist complaint",e); return false; }
    },
    persistTraining:async(entry)=>{
      try{
        if(!customer||!customer.id||!entry) return false;
        const cached=(window.__noorCustomerDoc&&Array.isArray(window.__noorCustomerDoc.assistantTraining))?window.__noorCustomerDoc.assistantTraining:[];
        const list=cached.concat([{kind:String(entry.kind||"unknown").slice(0,30),text:String(entry.text||"").slice(0,300),stars:Number(entry.stars)||null,product:entry.product?String(entry.product).slice(0,120):null,variant:entry.variant?String(entry.variant).slice(0,4):null,reason:entry.reason?String(entry.reason).slice(0,40):null,answer:entry.answer?String(entry.answer).slice(0,420):null,source:entry.source?String(entry.source).slice(0,300):null,at:entry.at||Date.now()}]).slice(-30);
        if(customer.authProvider==="anonymous"&&typeof NOOR_GUEST_REST!=="undefined"&&NOOR_GUEST_REST){
            await noorRestPatchCustomer(customer.id,{assistantTraining:list,lastAssistantTrainingAt:new Date()});
        }else{
            await setDoc(doc(db,"customers",customer.id),{assistantTraining:list,lastAssistantTrainingAt:serverTimestamp()},{merge:true});
        }
        window.__noorCustomerDoc=Object.assign({},window.__noorCustomerDoc||{},{assistantTraining:list});
        return true;
      }catch(e){ console.warn("persist training",e); return false; }
    },
    persistMemory:async(memory)=>{
      try{
        if(!customer||!customer.id) return false;
        const payload={assistantMemory:memory||null,lastAssistantMemoryAt:new Date()};
        if(customer.authProvider==="anonymous"&&typeof NOOR_GUEST_REST!=="undefined"&&NOOR_GUEST_REST){
            await noorRestPatchCustomer(customer.id,payload);
        }else{
            await setDoc(doc(db,"customers",customer.id),{assistantMemory:memory||null,lastAssistantMemoryAt:serverTimestamp()},{merge:true});
        }
        window.__noorCustomerDoc=Object.assign({},window.__noorCustomerDoc||{},{assistantMemory:memory||null});
        return true;
      }catch(e){ console.warn("persist memory",e); return false; }
    },
    fetchMemory:async()=>{
      try{
        const cached=window.__noorCustomerDoc&&window.__noorCustomerDoc.assistantMemory;
        if(cached&&typeof cached==="object") return cached;
        if(customer&&customer.id){
            const snap=await getDoc(doc(db,"customers",customer.id));
            if(snap.exists()&&snap.data().assistantMemory) return snap.data().assistantMemory;
        }
      }catch(e){}
      return null;
    },
    applyCouponCode:async(code)=>{
      try{
        const input=document.getElementById("discountInput");
        if(!input||typeof window.applyDiscount!=="function") return {ok:false,message:"خانة الكوبون مش متاحة دلوقتي"};
        input.value=String(code||"").trim().toUpperCase();
        await window.applyDiscount();
        const msg=(document.getElementById("discountMessage")||{}).textContent||"";
        return {ok:!!appliedCoupon,message:msg};
      }catch(e){ return {ok:false,message:"تعذر التحقق من الكود"}; }
    },
    loyaltyInfo:async()=>{
      try{
        let points=0,pending=0,redeemPoints=0,redeemValue=0;
        if(customer&&customer.id){
            const snap=await getDoc(doc(db,"customers",customer.id));
            if(snap.exists()) points=Math.max(0,Number(snap.data().loyaltyPoints||0)||0);
        }
        try{
            const ls=await getDoc(doc(db,"settings","loyalty"));
            if(ls.exists()){ redeemPoints=Number(ls.data().redeemPoints||0)||0; redeemValue=Number(ls.data().redeemValue||0)||0; }
        }catch(e){}
        return {points:points,pending:pending,redeemPoints:redeemPoints,redeemValue:redeemValue};
      }catch(e){ return null; }
    },
    cartUpdatedAt:()=>{ try{ return Number(localStorage.getItem(storeLocalKey("noor_cart_updated_at"))||0); }catch(e){ return 0; } },
    fetchComplaints:async()=>{
      try{
        const cached=window.__noorCustomerDoc&&window.__noorCustomerDoc.complaintTickets;
        if(Array.isArray(cached)&&cached.length) return cached;
        if(customer&&customer.id){
            const snap=await getDoc(doc(db,"customers",customer.id));
            if(snap.exists()&&Array.isArray(snap.data().complaintTickets)) return snap.data().complaintTickets;
        }
      }catch(e){}
      return [];
    },
    fb:{db:db,doc:doc,collection:collection,runTransaction:runTransaction,serverTimestamp:serverTimestamp,addDoc:addDoc,setDoc:setDoc,getDoc:getDoc,updateDoc:(typeof updateDoc!=="undefined"?updateDoc:null)},
    helpers:{markupPrice:noorMarkupPrice,paymentStatusFor:paymentStatusFor,storeMarkup:()=>noorStoreMarkup,customer:()=>customer,
      lineKey:noorLineKey,cartCap:noorCartCap,cartSnapshot:noorCartSnapshot,colors:noorProductColors,sizes:noorProductSizes,
      normalize:normalizeProduct,saveCart:saveCart,renderCart:renderCart,updateCards:updateProductCardControls}
  };
}
async function noorAssistantOpen(){
  try{
    if(!window.NoorChatAssistant){
      if(!noorAssistantLoading){ const t0=performance.now(); noorAssistantLoading=import("./chat-assistant.js?v=32").then(function(m){ window.__noorAssistantLoadMs=Math.round(performance.now()-t0); return m; }); }
      await noorAssistantLoading;
    }
    /* المساعد بلا لوحة منفصلة: ردوده تدخل نفس خط رسائل المتجر */
    window.NoorChatAssistant.mount(Object.assign(noorAssistantBridge(),{merged:true,onMessage:function(){
      try{ window.__noorAssistantMsgs=window.NoorChatAssistant.messages(); renderMergedChatMessages(); }catch(_){}
    }}));
    window.__noorAssistantMsgs=window.NoorChatAssistant.messages();
    renderMergedChatMessages();
    return true;
  }catch(e){ console.error("assistant load",e); return false; }
}
async function noorAssistantReply(text){
  const ok=await noorAssistantOpen();
  if(!ok || !window.NoorChatAssistant || typeof window.NoorChatAssistant.sendMerged!=="function"){
    /* بديل آمن لو تعذر تحميل المساعد: الرد التلقائي القديم مرة واحدة */
    try{ await noorMaybeAutoAnswer(text); }catch(_){}
    return;
  }
  try{ window.__noorTypingLabel="المساعد بيكتب"; noorWaTyping(true); }catch(e){}
  try{
    await new Promise(function(r){ setTimeout(r, 40); }); /* رد فوري: لا تأخير تفكير مصطنع */
    return await window.NoorChatAssistant.sendMerged(text);
  }finally{
    try{ noorWaTyping(false); window.__noorTypingLabel=""; }catch(e){}
  }
}
window.noorAssistantHandoffSend=async function(btn){
  if(btn) btn.disabled=true;
  try{
    await noorAssistantOpen();
    await window.NoorChatAssistant.sendHandoff();
    if(btn) btn.textContent="اتبعتت ✓";
  }catch(e){ if(btn){ btn.disabled=false; btn.textContent="مقدرتش أبعت، جرب تاني"; } }
};
setTimeout(noorAssistantLauncher,2500);
/* تحميل مسبق خامل للمساعد عشان أول رد يبقى فوري */
setTimeout(function(){ try{ const load=function(){ if(!window.NoorChatAssistant&&!noorAssistantLoading){ noorAssistantLoading=import("./chat-assistant.js?v=32"); } }; if(window.requestIdleCallback) requestIdleCallback(load,{timeout:4000}); else load(); }catch(e){} },1200);

/* ================= PRODUCT REVIEWS ================= */
window.currentReviewRating=5;
window.setReviewRating=function(rating){
    window.currentReviewRating=Number(rating);
    document.querySelectorAll("#reviewStars button").forEach(btn=>btn.classList.toggle("active",Number(btn.dataset.rating)<=window.currentReviewRating));
};
function subscribeProductReviews(productId){
    if(currentReviewUnsubscribe) currentReviewUnsubscribe();
    currentReviewUnsubscribe=onSnapshot(query(collection(db,"products",productId,"reviews"),orderBy("createdAt","desc")),snap=>renderProductReviews(snap.docs.map(d=>({id:d.id,...d.data()}))),err=>{
        console.error(err); document.getElementById("reviewsList").innerHTML='<div class="notification-empty">تعذر تحميل التقييمات</div>';
    });
}
function renderProductReviews(reviews){
    const list=document.getElementById("reviewsList"), summary=document.getElementById("reviewSummary");
    const detailRating=document.getElementById("detailRating");
    if(!reviews.length){summary.textContent="لا توجد تقييمات بعد";if(detailRating)detailRating.innerHTML='<span style="color:#64748b">لا توجد تقييمات بعد</span>';list.innerHTML='<div class="notification-empty">كن أول عميل اشترى المنتج ويقيّمه ⭐</div>';return;}
    const avg=reviews.reduce((a,r)=>a+Number(r.rating||0),0)/reviews.length;
    summary.innerHTML=`${avg.toFixed(1)}/5 ⭐ — ${reviews.length} تقييم`;
    if(detailRating)detailRating.innerHTML=`${Array.from({length:5},(_,i)=>`<i class="fa-${i<Math.round(avg)?"solid":"regular"} fa-star"></i>`).join("")}<span>${avg.toFixed(1)}/5 (${reviews.length} تقييم)</span>`;
    list.innerHTML=reviews.map(r=>{
        const rating=Math.max(0,Math.min(5,Number(r.rating||0)));
        const date=r.createdAt?.toDate?r.createdAt.toDate().toLocaleDateString("ar-EG"):"";
        const verified=r.verifiedPurchase===true?`<div class="review-purchase-proof"><i class="fa-solid fa-circle-check"></i> شراء موثّق · ${escapeHTML(r.purchasedProductName||"هذا المنتج")}</div>`:"";
        return `<div class="review-item"><div class="review-item-top"><span class="review-item-name">${escapeHTML(r.customerName||"عميل")}</span><span class="review-item-date">${date}</span></div>${verified}<div style="color:#fbbf24;font-size:12px;margin-top:4px">${"★".repeat(rating)}${"☆".repeat(5-rating)}</div><div class="review-comment">${escapeHTML(r.comment||"")}</div></div>`;
    }).join("");
}
window.submitProductReview=async function(){
    if(!ensureCustomer()||!await verifyCustomerAllowed()) return;
    if(!currentReviewProductId) return;
    const comment=document.getElementById("reviewComment").value.trim(), rating=Number(window.currentReviewRating||5);
    if(comment.length<2){toast("اكتب تعليقك أولاً","error");return;}
    try{
        // لا يُنشر تقييم موثّق إلا بعد العثور على طلب فعلي للعميل يتضمن المنتج نفسه.
        let remoteOrders=[];
        try{
            remoteOrders=(await noorFetchRemoteOrders(auth&&auth.currentUser)).rows;
        }catch(_){ /* سجل الطلبات المحلي يكفي عميل الاسم وعميل جوجل على حد سواء */ }
        const purchase=noorMergeOrders(remoteOrders).find(order=>{
            const status=String(order.status||"").toLowerCase();
            if(["cancelled","canceled","rejected","returned","refunded"].includes(status)) return false;
            return Array.isArray(order.items)&&order.items.some(item=>String(item.productId||item.id||"")===String(currentReviewProductId));
        });
        if(!purchase){toast("تقدر تقيّم المنتج بعد ما تطلبه من متجر النور","error");return;}
        const ref=collection(db,"products",currentReviewProductId,"reviews");
        const existing=await getDocs(query(ref,where("customerId","==",customer.id)));
        if(!existing.empty){toast("أنت قيّمت هذا المنتج من قبل","error");return;}
        const product=products.map(normalizeProduct).find(p=>p.id===currentReviewProductId);
        await addDoc(ref,{customerId:customer.id,customerName:customer.name,rating,comment,verifiedPurchase:true,purchasedProductName:product?.name||purchase.items.find(item=>String(item.productId||item.id||"")===String(currentReviewProductId))?.name||"المنتج",orderId:purchase.id,createdAt:serverTimestamp()});
        document.getElementById("reviewComment").value="";
        toast("تم نشر تقييم الشراء وتعليقك بنجاح ⭐");
    }catch(e){console.error(e);toast("تعذر التحقق من الشراء أو حفظ التقييم. حاول مرة أخرى بعد شوية.","error");}
};

/* ================= FAVORITES ================= */

window.toggleFavorite = function(id){
    if(favorites.includes(id)){
        favorites = favorites.filter(x=>x!==id);
        toast("تمت إزالة المنتج من المفضلة");
    }else{
        favorites.push(id);
        toast("تمت إضافة المنتج للمفضلة ❤");
    }
    localStorage.setItem(storeLocalKey("noor_favorites"),JSON.stringify(favorites));
    if(customer?.id) syncFavoritesToProfile();
    updateFavoriteCount();
    updateProductCardControls();
    renderFavoritesSection();
};


function updateFavoriteCount(){
    const count = favorites.length;
    const badge = document.getElementById("favoriteCount");
    const actionBadge = document.getElementById("favoriteActionCount");
    if(badge) badge.textContent = count;
    if(actionBadge) actionBadge.textContent = count;
}

function renderFavoritesSection(){
    const section=document.getElementById("favoritesSection");
    const grid=document.getElementById("favoritesGrid");
    if(!section||!grid) return;
    const favs=products.map(normalizeProduct).filter(p=>favorites.includes(p.id)&&!noorCategoryHidden(p.category));
    grid.innerHTML=favs.length?favs.map(productCard).join():'<div class="empty">لم تحفظ أي منتجات في المفضلة بعد.</div>';
}

window.openFavorites = function(){
    const section=document.getElementById("favoritesSection");
    if(!section) return;
    renderFavoritesSection();
    section.hidden=false;
    section.scrollIntoView({behavior:"smooth",block:"start"});
};
window.closeFavoritesView=function(){const section=document.getElementById("favoritesSection");if(section)section.hidden=true;};


/* ================= CART ================= */

window.addToCart = function(id){
    if(!storeIsOpen){toast("المتجر مغلق حاليًا","error");return false;}
    if(!noorSettingOn("salesEnabled")){toast("البيع متوقف حاليًا في هذا المتجر","error");return false;}
    if(!noorSettingOn("cartEnabled")){toast("السلة متوقفة حاليًا في هذا المتجر","error");return false;}

    const product =
        products
        .map(normalizeProduct)
        .find(p=>p.id===id);

    if(!product){

        toast(
            "المنتج غير موجود",
            "error"
        );

        return false;
    }
    if(!noorProductSellable(product)){toast("بيع هذا المنتج متوقف حاليًا","error");return false;}

    if(noorHasVariants(product)){

        const colors=noorProductColors(product), sizes=noorProductSizes(product);
        const sel=noorSelectionFor(id);

        if(colors.length&&!sel.color){ noorOpenVariantSheet(id); toast("اختار اللون الأول","error"); return false; }
        if(sizes.length&&!sel.size){ noorOpenVariantSheet(id); toast("اختار المقاس الأول","error"); return false; }

        const cap=noorCartCap(product,sel.size);
        if(cap<=0){ toast("المقاس ده غير متوفر حاليًا","error"); return false; }

        const colorIdx=sel.color?colors.findIndex(c=>c.name===sel.color):-1;
        const sizeIdx=sel.size?sizes.findIndex(s=>s===sel.size):-1;
        const key=`${id}|${colorIdx}|${sizeIdx}`;
        const variantLine=cart.find(item=>noorLineKey(item)===key);

        if(variantLine){
            if(variantLine.qty>=cap){ toast("لا توجد كمية أكبر من المتاح في المخزون","error"); return false; }
            variantLine.qty++;
        }else{
            cart.push({id,qty:1,key:key,color:sel.color||"",size:sel.size||"",snap:noorCartSnapshot(product)});
        }

        saveCart();
        renderCart();
        updateProductCardControls();

        try{ noorTrack("add_to_cart",{currency:"EGP",value:Number(product.price)||0,items:[noorAnalyticsItem({...product,color:sel.color||"",size:sel.size||""},1)]}); }catch(_){}
        toast(
            "تمت إضافة " +
            escapeHTML(product.name) +
            (sel.color?" · "+escapeHTML(sel.color):"") +
            (sel.size?" · مقاس "+escapeHTML(sel.size):"") +
            " إلى السلة 🛒"
        );

        return true;
    }

    const existing =
        cart.find(item=>noorLineKey(item)===String(id));

    const stock = Number(product.stock ?? 999);
    if(stock <= 0){ toast("هذا المنتج غير متوفر حاليًا","error"); return false; }
    if(existing){
        if(existing.qty >= stock){ toast("لا توجد كمية أكبر من المتاح في المخزون","error"); return false; }
        existing.qty++;
    }else{
        cart.push({id,qty:1,snap:noorCartSnapshot(product)});
    }

    saveCart();

    renderCart();
    updateProductCardControls();

    try{ noorTrack("add_to_cart",{currency:"EGP",value:Number(product.price)||0,items:[noorAnalyticsItem(product,1)]}); }catch(_){}
    toast(
        "تمت إضافة " +
        escapeHTML(product.name) +
        " إلى السلة 🛒"
    );

    return true;
};


/* زر البطاقة: أول ضغطة تضيف، وبعدها يفتح السلة بدل ما يزوّد الكمية من غير ما العميل ياخد باله
   (الزيادة المقصودة من زرار + اللي على الصورة). المنتجات ذات المتغيرات تستثنى. */
window.noorCardAdd=function(id){
    const product=products.map(normalizeProduct).find(p=>p.id===id);
    if(product&&!noorHasVariants(product)&&noorCartQtyFor(id)>0){ try{ window.openCart(); }catch(_){} return; }
    addToCart(id);
};

window.quickQty=function(id,change){
    const item=cart.find(x=>x.id===id);
    if(change>0){addToCart(id);return;}
    if(!item) return;
    const quickKey=noorLineKey(item); item.qty--; if(item.qty<=0) cart=cart.filter(x=>noorLineKey(x)!==quickKey);
    saveCart(); renderCart(); updateProductCardControls();
};

function saveCart(){

    localStorage.setItem(
        storeLocalKey("noor_cart"),
        JSON.stringify(cart)
    );
    try{ localStorage.setItem(storeLocalKey("noor_cart_updated_at"),String(Date.now())); }catch(e){}

}


function getCartDetails(){

    return cart
        .map(item=>{

            // السلة محفوظة على الجهاز، والمنتجات بتيجي على صفحات: السطر بيتعرض من صورة المنتج
            // المحفوظة مع السلة، وبيتحدّث من مستند المنتج نفسه لو مش في الصفحة المحمّلة.
            const line = noorCartLineFor(item);

            if(!line){
                noorFetchCartProduct(item.id);
                return null;
            }

            return line;

        })
        .filter(Boolean);

}


function calculateSubtotal(){

    if(!noorPricesFresh) return 0;

    return getCartDetails()
        .reduce(
            (sum,item)=>
                sum + item.price * item.qty,
            0
        );

}


/* نوع الخدمة: بيظهر للمطاعم بس، والمتاجر العادية زي ما هي */
let noorServiceMode="delivery";
function noorIsRestaurant(){ try{ return String((storeSettings&&storeSettings.vertical)||"")==="restaurant"; }catch(_){ return false; } }
function noorUpdateServiceMode(){
  try{
    const btn=document.getElementById("checkoutButton");
    if(!btn||!btn.parentNode) return;
    const svcOn=noorFeatureOn("serviceMode"), whenOn=noorFeatureOn("scheduledOrders");
    let box=document.getElementById("noorServiceMode");
    let when=document.getElementById("noorOrderWhen");
    if(!noorIsRestaurant()||!svcOn){ if(box){ box.remove(); box=null; } }
    if(!noorIsRestaurant()||!whenOn){ if(when){ when.remove(); when=null; } }
    if(!noorIsRestaurant()||(!svcOn&&!whenOn)) return;
    if(svcOn&&!box){
      box=document.createElement("div");
      box.id="noorServiceMode";
      box.style.cssText="display:flex;gap:6px;justify-content:center;margin:8px 0 2px;flex-wrap:wrap";
      box.innerHTML='<button type="button" data-svc="delivery" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:7px 12px;font-size:12px">توصيل</button>'
        +'<button type="button" data-svc="pickup" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:7px 12px;font-size:12px">استلام من الفرع</button>'
        +'<button type="button" data-svc="dinein" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:7px 12px;font-size:12px">داخل المطعم</button>';
      btn.parentNode.insertBefore(box, btn);
      box.querySelectorAll("[data-svc]").forEach(function(b){ b.addEventListener("click",function(){ noorServiceMode=b.getAttribute("data-svc"); noorPaintServiceMode(); }); });
    }
    if(whenOn&&!when){
      when=document.createElement("div");
      when.id="noorOrderWhen";
      when.style.cssText="display:flex;gap:6px;justify-content:center;align-items:center;margin:6px 0 2px;flex-wrap:wrap;font-size:12px";
      when.innerHTML='<span style="color:#94a3b8">وقت الطلب:</span>'
        +'<button type="button" data-when="now" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:6px 12px">دلوقتي</button>'
        +'<button type="button" data-when="later" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:6px 12px">لاحقًا</button>'
        +'<input type="datetime-local" id="noorOrderWhenAt" style="display:none;padding:6px;border-radius:8px;border:1px solid rgba(148,163,184,.4);background:#0f172a;color:#e2e8f0">';
      btn.parentNode.insertBefore(when, btn);
      when.querySelectorAll("[data-when]").forEach(function(b){ b.addEventListener("click",function(){ window.__noorWhenMode=b.getAttribute("data-when"); noorPaintWhen(); }); });
    }
    if(whenOn) noorPaintWhen();
    if(svcOn) noorPaintServiceMode();
  }catch(_){}
}
function noorPaintWhen(){
  try{
    const mode=window.__noorWhenMode||"now";
    document.querySelectorAll("#noorOrderWhen [data-when]").forEach(function(b){
      const on=b.getAttribute("data-when")===mode;
      b.style.background=on?"#0f766e":"transparent"; b.style.color=on?"#fff":"#cbd5e1"; b.style.fontWeight=on?"800":"600";
    });
    const at=document.getElementById("noorOrderWhenAt");
    if(at) at.style.display = mode==="later" ? "" : "none";
  }catch(_){}
}
function noorScheduledForValue(){
  try{
    if(!noorIsRestaurant()) return null;
    if(!noorFeatureOn("scheduledOrders")) return null;
    if((window.__noorWhenMode||"now")!=="later") return null;
    const at=document.getElementById("noorOrderWhenAt");
    const v=at&&at.value?String(at.value):"";
    if(!v) return "";
    const d=new Date(v);
    if(isNaN(d.getTime())) return "";
    return d.toISOString();
  }catch(_){ return null; }
}
function noorPaintServiceMode(){
  try{
    document.querySelectorAll("#noorServiceMode [data-svc]").forEach(function(b){
      const on=b.getAttribute("data-svc")===noorServiceMode;
      b.style.background=on?"#0f766e":"transparent"; b.style.color=on?"#fff":"#cbd5e1"; b.style.fontWeight=on?"800":"600";
    });
  }catch(_){}
}

function noorUpdateDeliveryEstimate(){
  try{
    const btn=document.getElementById("checkoutButton");
    if(!btn||!btn.parentNode) return;
    const mins=Number((storeSettings&&storeSettings.deliveryMinutes)||0);
    let el=document.getElementById("noorDeliveryEstimate");
    if(!(mins>0)){ if(el) el.remove(); return; }
    if(!el){ el=document.createElement("div"); el.id="noorDeliveryEstimate"; el.style.cssText="font-size:11px;color:#94a3b8;text-align:center;margin:6px 0 2px"; btn.parentNode.insertBefore(el,btn.nextSibling); }
    el.textContent="التوصيل حوالي "+mins+" دقيقة من وقت تأكيد الطلب.";
  }catch(_){}
}

/* v428: السلة على خطوتين — المنتجات والعدد الأول وزرار «تم»،
   وبعدها بيانات التوصيل والعنوان والدفع و«إتمام الطلب» في الآخر */
window.noorCartGoStep = function(step){
    const cartPanel = document.getElementById("cart");
    if(!cartPanel) return;
    if(step === "checkout" && !getCartDetails().length){
        try{ toast("السلة فاضية، اختار منتجاتك الأول","error"); }catch(_){}
        step = "items";
    }
    cartPanel.dataset.step = step === "checkout" ? "checkout" : "items";
    cartPanel.querySelectorAll("[data-cart-step-btn]").forEach(function(btn){
        if(btn.getAttribute("data-cart-step-btn") === cartPanel.dataset.step) btn.setAttribute("aria-current","step");
        else btn.removeAttribute("aria-current");
    });
    const scroller = cartPanel.querySelector(".cart-body-scroll");
    if(scroller) scroller.scrollTop = 0;
    try{ updateCartSummary(); }catch(_){}
};

function renderCart(){

    const container = document.getElementById("cartItems");
    const cartPanel = document.getElementById("cart");
    const items = getCartDetails();
    if(cartPanel) cartPanel.dataset.empty = items.length ? "false" : "true";
    if(cartPanel && !items.length && cartPanel.dataset.step !== "items"){
        cartPanel.dataset.step = "items";
        cartPanel.querySelectorAll("[data-cart-step-btn]").forEach(function(btn){
            if(btn.getAttribute("data-cart-step-btn") === "items") btn.setAttribute("aria-current","step");
            else btn.removeAttribute("aria-current");
        });
    }

    if(!items.length){
        const picks = products.map(normalizeProduct).filter(p=>p.stock>0&&!noorCategoryHidden(p.category))
            .sort((a,b)=>(Number(b.soldCount)-Number(a.soldCount)) || Number(b.featured)-Number(a.featured) || b.rating-a.rating)
            .slice(0,4);
        container.innerHTML = `
            <div class="cart-empty-state">
                <div class="cart-empty-illustration"><i class="fa-solid fa-cart-shopping"></i><span>+</span></div>
                <h3>عربة التسوق فاضية!</h3>
                <p>لسه ما اخترتش منتجاتك. ابدأ جولتك في متجر النور واكتشف العروض والمنتجات المميزة.</p>
                <button type="button" class="cart-start-shopping" onclick="closeCart();scrollToProducts()"><i class="fa-solid fa-bag-shopping"></i> ابدأ تسوق دلوقتي</button>
            </div>
            ${picks.length ? `<div class="cart-empty-suggestions"><div class="cart-empty-suggestions-head"><strong>الأفضل مبيعًا عشان تبدأ</strong><span>اختيارات مميزة</span></div><div class="cart-empty-suggestion-grid">${picks.map(productCard).join("")}</div></div>` : ""}
        `;
    }else{

        container.innerHTML =
            items
            .map(item=>`

                <div class="cart-item">

                    <img loading="lazy" decoding="async"
                        src="${escapeHTML(item.image)}"
                        alt="${escapeHTML(item.name)}"
                    >

                    <div class="cart-item-info">

                        <div class="cart-item-name">
                            ${escapeHTML(item.name)}
                        </div>

                        ${(item.color||item.size)?`<div class="cart-item-variant">${item.color?"اللون: "+escapeHTML(item.color):""}${item.color&&item.size?" · ":""}${item.size?"المقاس: "+escapeHTML(item.size):""}</div>`:""}

                        <div class="cart-item-price">
                            سعر القطعة: ${money(item.price)}
                        </div>

                        <div class="cart-item-line-total">
                            <span>إجمالي المنتج</span>
                            <strong>${money(item.price * item.qty)}</strong>
                        </div>

                        <div class="qty cart-item-controls" aria-label="التحكم في كمية المنتج">
                            <span class="qty-label">الكمية</span>
                            <button class="qty-control qty-increase"
                                aria-label="زيادة كمية ${escapeHTML(item.name)}"
                                title="زيادة الكمية"
                                onclick="changeQty('${escapeHTML(item.key||item.id)}',1)">+</button>
                            <strong class="qty-value">${item.qty}</strong>
                            <button class="qty-control qty-decrease"
                                aria-label="تقليل كمية ${escapeHTML(item.name)}"
                                title="تقليل الكمية"
                                onclick="changeQty('${escapeHTML(item.key||item.id)}',-1)">−</button>
                            <button class="remove-item"
                                aria-label="حذف ${escapeHTML(item.name)} من السلة"
                                onclick="removeFromCart('${escapeHTML(item.key||item.id)}')">
                                <i class="fa-solid fa-trash"></i><span>حذف</span>
                            </button>
                        </div>

                    </div>

                </div>

            `)
            .join("");

    }

    updateCartSummary();

    const count =
        cart.reduce(
            (sum,item)=>sum+item.qty,
            0
        );

    document.getElementById("cartCount")
        .textContent = count;
    const floatingCount=document.getElementById("floatingCartCount");
    if(floatingCount){floatingCount.textContent=count>99?"99+":String(count);floatingCount.hidden=count<=0;}
    const floatingCart=document.getElementById("floatingCartWidget");
    if(floatingCart) floatingCart.setAttribute("aria-label",count?`السلة وبها ${count} قطعة`:"سلة المشتريات فارغة");

    /* أجزاء المطعم في السلة: بتترسم بعد ما السلة تتحدث فعليًا */
    try{ noorUpdateDeliveryEstimate(); }catch(_){}
    try{ noorUpdateServiceMode(); }catch(_){}
}


window.changeQty = function(id,change){

    const item =
        noorFindLine(id);

    if(!item) return;

    const product=products.map(normalizeProduct).find(p=>p.id===item.id);
    const cap=noorCartCap(product,item.size);
    item.qty += change;
    if(item.qty > cap){item.qty=cap;toast("لا توجد كمية أكبر من المتاح","error");}

    if(item.qty <= 0){

        const dropKey=noorLineKey(item);
        cart =
            cart.filter(x=>noorLineKey(x)!==dropKey);

    }

    saveCart();

    renderCart();
    updateProductCardControls();

};


window.removeFromCart = function(id){

    const dropKey=String(id);
    cart =
        cart.filter(x=>noorLineKey(x)!==dropKey);

    saveCart();

    renderCart();
    updateProductCardControls();

    toast(
        "تم حذف المنتج من السلة"
    );

};


window.openCart = function(){

    try{ window.noorCartGoStep("items"); }catch(_){}
    renderCart();
    try{ updateCartSummary(); }catch(_){}
    try{ window.noorCheckoutAddrRender(); }catch(_){}

    document
        .getElementById("cart")
        .classList.add("open");

    document.body.classList.add("noor-cart-open");

    document
        .getElementById("overlay")
        .classList.add("show");

};


window.closeCart = function(){

    document
        .getElementById("cart")
        .classList.remove("open");

    document.body.classList.remove("noor-cart-open");

    document
        .getElementById("overlay")
        .classList.remove("show");

};


/* ================= COUPONS ================= */

window.applyDiscount = async function(){

    if(!noorFeatureOn("coupons")){
        try{ toast("الكوبونات غير متاحة في هذا المتجر","error"); }catch(_){}
        return;
    }

    const input =
        document
            .getElementById("discountInput");

    const code =
        input.value
            .trim()
            .toUpperCase();

    if(!code){

        toast(
            "اكتب كود الخصم أولاً",
            "error"
        );

        return;
    }

    const subtotal =
        calculateSubtotal();

    if(subtotal <= 0){

        toast(
            "أضف منتجات إلى السلة أولاً",
            "error"
        );

        return;
    }

    try{

        /* الكوبون يُقرأ بالكود نفسه كمستند: مفيش قائمة، فمحدش يقدر يعدّد الأكواد */
        const couponSnap =
            await getDoc(
                doc(db,"couponCodes",code)
            );

        if(!couponSnap.exists()){

            appliedCoupon = null;

            showDiscountMessage(
                "كود الخصم غير صحيح",
                "error"
            );

            updateCartSummary();

            return;
        }

        const couponDoc =
            couponSnap;

        const coupon =
            couponSnap.data();

        if(coupon.type==="gift_card"){
            showDiscountMessage("دي بطاقة هدايا. حط كودها في خانة «الدفع ببطاقة هدايا» تحت، أو استردها من حسابي > بطاقة الهدايا.", "error");
            return;
        }
        if(coupon.customerId && coupon.customerId !== customer?.id){
            showDiscountMessage("كود الخصم ده مخصص لحساب عميل آخر", "error");
            return;
        }

        if(coupon.active === false){

            showDiscountMessage(
                "هذا الكود غير مفعل",
                "error"
            );

            return;
        }

        const usageLimit=Math.max(0,Number(coupon.usageLimit)||0);
        if(usageLimit>0&&Number(coupon.usedCount||0)>=usageLimit){
            appliedCoupon=null;
            showDiscountMessage("تم استخدام كود الخصم من قبل", "error");
            updateCartSummary();
            return;
        }

        const now = Date.now();

        if(
            coupon.startDate &&
            new Date(coupon.startDate).getTime() > now
        ){

            showDiscountMessage(
                "الكود لم يبدأ بعد",
                "error"
            );

            return;
        }

        if(
            coupon.endDate &&
            new Date(coupon.endDate).getTime() < now
        ){

            showDiscountMessage(
                "انتهت صلاحية الكود",
                "error"
            );

            return;
        }

        if(
            coupon.minOrder &&
            subtotal < Number(coupon.minOrder)
        ){

            showDiscountMessage(
                "الحد الأدنى للطلب هو " +
                money(coupon.minOrder),
                "error"
            );

            return;
        }

        appliedCoupon = {
            id:couponDoc.id,
            ...coupon
        };

        showDiscountMessage(
            "تم تطبيق كود الخصم بنجاح ✓",
            "success"
        );

        updateCartSummary();

    }catch(error){

        console.error(error);

        showDiscountMessage(
            "حدث خطأ أثناء التحقق من الكود",
            "error"
        );

    }

};


function showDiscountMessage(message,type){

    const el =
        document.getElementById(
            "discountMessage"
        );

    el.textContent = message;

    el.style.color =
        type==="success"
        ?
        "#22c55e"
        :
        "#ef4444";

}


function calculateDiscount(subtotal){

    if(!appliedCoupon) return 0;

    let discount = 0;

    if(
        appliedCoupon.type === "percent" ||
        appliedCoupon.discountType === "percent"
    ){

        discount =
            subtotal *
            Number(appliedCoupon.value || appliedCoupon.discount || 0)
            /100;

    }else{

        discount =
            Number(
                appliedCoupon.value ||
                appliedCoupon.discount ||
                0
            );

    }

    if(appliedCoupon.maxDiscount){

        discount =
            Math.min(
                discount,
                Number(appliedCoupon.maxDiscount)
            );

    }

    return Math.min(discount,subtotal);

}


function updateCartSummary(){
    // شريط الشحن المجاني (حده 1000 جنيه ويمكن تعديله حسب سياسة المتجر).
    const progressFill=document.getElementById("cartProgressFill");
    const progressText=document.getElementById("cartProgressText");
    if(progressFill&&progressText){
        const subtotalValue=Number(calculateSubtotal())||0;
        const target=Number(storeSettings?.freeShippingThreshold ?? 1000);
        const percent=target>0?Math.min(100,Math.round(subtotalValue/target*100)):100;
        progressFill.style.width=percent+"%";
        const progressBox=progressText.closest(".cart-progress");
        if(progressBox) progressBox.classList.toggle("free-shipping-achieved",subtotalValue>=target);
        progressText.innerHTML=target<=0?'استمتع بتجربة التسوق من متجر النور ✨':subtotalValue<=0?`أضف منتجاتك للسلة لتحصل على شحن مجاني عند الوصول إلى <strong>${money(target)}</strong> ✨`:subtotalValue<target?`أضف <strong>${money(target-subtotalValue)}</strong> لتحصل على الشحن المجاني`:'🎉 <strong>مبروك! حصلت على الشحن المجاني</strong>';
    }
    const subtotal = Number(calculateSubtotal())||0;
    const pointsEl=document.getElementById("loyaltyPoints");
    if(pointsEl){
        const estimatedGross=Math.max(0,subtotal-(Number(calculateDiscount(subtotal))||0)+(Number(shippingInfo(subtotal)?.fee)||0)); const estimatedTotal=noorCheckoutPaymentSplit(estimatedGross).total;
        pointsEl.textContent=Math.floor(estimatedTotal/Math.max(1,Number(noorPointsPerMoney)||10)).toLocaleString("ar-EG");
    }


    const pieceCountElement = document.getElementById("cartPieceCount");
    if(pieceCountElement){
        const pieceCount = cart.reduce((sum,item)=>sum + (Number(item.qty)||0),0);
        pieceCountElement.textContent = noorPiecesLabel(pieceCount);
    }

    const discount =
        calculateDiscount(subtotal);

    const delivery=shippingInfo(subtotal);
    const grossTotal = Math.max(0,subtotal - discount + delivery.fee);
    const split = noorCheckoutPaymentSplit(grossTotal);
    const walletUsed = split.walletUsed;
    const total = split.total;
    const giftLine=document.getElementById("giftSummaryLine");
    if(giftLine){
        giftLine.hidden=!(split.giftUsed>0);
        const giftEl=document.getElementById("giftTotal");
        if(giftEl) giftEl.textContent="- "+money(split.giftUsed);
    }
    const giftStatus=document.getElementById("checkoutGiftStatus");
    const giftRemove=document.getElementById("checkoutGiftRemove");
    if(giftRemove) giftRemove.hidden=!noorCheckoutGift;
    if(giftStatus&&noorCheckoutGift){
        const methodText=total>0?" والباقي "+money(total)+" بوسيلة الدفع اللي اخترتها فوق.":" ومفيش باقي تدفعه.";
        giftStatus.textContent="بطاقة الهدايا "+noorCheckoutGift.code+": قيمتها "+money(split.giftValue)+"، هيتخصم منها "+money(split.giftUsed)+" في الطلب ده"+(split.giftSurplus>0?"، والفائض "+money(split.giftSurplus)+" هيتضاف لرصيد حسابك":"")+(walletUsed>0?"، ورصيد حسابك هيغطي "+money(walletUsed):"")+methodText;
    }
    const walletLine=document.getElementById("walletSummaryLine");
    if(walletLine){
        walletLine.hidden=!(walletUsed>0);
        const walletEl=document.getElementById("walletTotal");
        if(walletEl) walletEl.textContent="- "+money(walletUsed);
    }
    const walletBox=document.getElementById("cartWalletBox");
    if(walletBox){
        const balance=Math.max(0,Number(noorWalletBalance)||0);
        walletBox.hidden=!(customer&&customer.id&&balance>0);
        const label=document.getElementById("cartWalletLabel");
        if(label) label.textContent=`استخدم رصيد حسابي (${money(balance)} متاح)`;
        const check=document.getElementById("cartUseWallet");
        if(check) check.checked=!!noorUseWallet;
    }
    const shippingEl=document.getElementById("shipping");
    if(shippingEl){
        shippingEl.textContent=delivery.zoneRequired?"اختر المنطقة":(delivery.configured?(delivery.free?"مجاني":money(delivery.fee)):"يحدد عند التأكيد");
        const labelEl=shippingEl.previousElementSibling;
        if(labelEl && labelEl.tagName==="SPAN"){ labelEl.textContent = delivery.zoneName ? ("الشحن — "+delivery.zoneName) : "الشحن"; }
    }

    document.getElementById("subtotal")
        .textContent = money(subtotal);

    document.getElementById("discountTotal")
        .textContent =
        discount > 0
        ? "- " + money(discount)
        : money(0);

    document.getElementById("grandTotal")
        .textContent = money(total);
    window.updateCartInstallmentUI();

}


/* ================= INSTALLMENT REQUESTS ================= */
let activeInstallmentRequestId = null;
let activeInstallmentRequestStatus = null;
let activeInstallmentSignature = "";
let installmentRequestUnsubscribe = null;

function installmentMonthsFromSelection(value){
    if(!noorFeatureOn("instalments")) return 0;
    if(value === "installment-1") return 1;
    if(value === "installment-2") return 2;
    return 0;
}

function makeInstallmentSignature(items, total, months){
    const normalizedItems = (items || []).map(item=>({id:String(item.id),qty:Number(item.qty)||0,price:Math.round((Number(item.price)||0)*100)/100,color:String(item.color||""),size:String(item.size||"")}))
        .sort((a,b)=>a.id.localeCompare(b.id));
    return JSON.stringify({items:normalizedItems,total:Math.round((Number(total)||0)*100)/100,months:Number(months)||0,coupon:appliedCoupon?.code||null});
}

function currentInstallmentSignature(months){
    const items = getCartDetails();
    const subtotal = Number(calculateSubtotal())||0;
    const delivery=shippingInfo(subtotal);
    const grossTotal = Math.max(0,subtotal - (Number(calculateDiscount(subtotal))||0) + delivery.fee);
    const total = noorCheckoutPaymentSplit(grossTotal).total;
    return makeInstallmentSignature(items,total,months);
}

function watchInstallmentRequest(id, signature, initialStatus="pending"){
    activeInstallmentRequestId = id;
    activeInstallmentSignature = signature;
    activeInstallmentRequestStatus = initialStatus;
    if(installmentRequestUnsubscribe){ installmentRequestUnsubscribe(); installmentRequestUnsubscribe = null; }
    try{
        installmentRequestUnsubscribe = onSnapshot(doc(db,"installmentRequests",id), snap=>{
            if(!snap.exists()) return;
            const data = snap.data();
            activeInstallmentRequestStatus = data.status || "pending";
            activeInstallmentRequestId = id;
            activeInstallmentSignature = data.cartSignature || signature;
            window.updateCartInstallmentUI();
        }, error=>console.warn("Installment status listener:",error));
    }catch(error){ console.warn("Cannot watch installment request status:",error); }
    window.updateCartInstallmentUI();
}

window.updateCartInstallmentUI = function(){
    const select = document.getElementById("cartPaymentPlan");
    const summary = document.getElementById("cartInstallmentSummary");
    const notice = document.getElementById("cartInstallmentNotice");
    const button = document.getElementById("checkoutButton");
    if(!select || !summary) return;
    const months = installmentMonthsFromSelection(select.value);
    const subtotal = Number(calculateSubtotal())||0;
    const delivery=shippingInfo(subtotal);
    const grossTotal = Math.max(0,subtotal-(Number(calculateDiscount(subtotal))||0)+delivery.fee);
    const total = noorCheckoutPaymentSplit(grossTotal).total;
    const signature = months ? makeInstallmentSignature(getCartDetails(),total,months) : "";
    const status = signature && signature === activeInstallmentSignature ? activeInstallmentRequestStatus : null;
    summary.className = "cart-installment-summary";
    if(!months){
        const method = document.getElementById("cartPaymentMethod")?.value || "cash_on_delivery";
        if(method === "paymob_vodafone_cash"){
            summary.textContent = `الدفع الإلكتروني عبر Paymob: ${money(total)}.`;
            if(notice) notice.textContent = "هتتحول لصفحة Paymob الآمنة، والتأكيد بيتم تلقائيًا بعد الدفع.";
            if(button) button.innerHTML = '<i class="fa-solid fa-lock"></i> ادفع الآن عبر Paymob';
        }else if(method === "vodafone_cash"){
            summary.textContent = `الإجمالي المطلوب تحويله: ${money(total)}.`;
            if(notice) notice.textContent = "الطلب يفضل «بانتظار تأكيد التحويل» لحد ما الإدارة تراجع التحويل. مش بيتحسب مدفوع قبل كده.";
            if(button) button.innerHTML = '<i class="fa-solid fa-paper-plane"></i> تأكيد الطلب (تحويل)';
        }else{
            summary.textContent = `الدفع الكامل عند الاستلام: ${money(total)}.`;
            if(notice) notice.textContent = "لن يتم إنشاء طلب تقسيط عند اختيار الدفع الكامل.";
            if(button) button.innerHTML = '<i class="fa-solid fa-check"></i> إتمام الطلب';
        }
    }else{
        const monthly = Math.round((total/months)*100)/100;
        if(status === "approved"){
            summary.classList.add("approved");
            summary.textContent = `تمت الموافقة على التقسيط ✅ · ${months===1?"شهر واحد":"شهران"} · ${money(monthly)} لكل شهر.`;
            if(notice) notice.textContent = "اضغط الزر لإتمام الطلب بعد الموافقة. سيتم مراجعة المخزون مرة أخرى قبل التأكيد.";
            if(button) button.innerHTML = '<i class="fa-solid fa-cart-check"></i> إتمام الطلب بعد الموافقة';
        }else if(status === "pending"){
            summary.classList.add("pending");
            summary.textContent = `طلب التقسيط قيد مراجعة الإدارة · القسط المتوقع ${money(monthly)} شهريًا.`;
            if(notice) notice.textContent = "لن يتم خصم المخزون أو اعتماد الشراء حتى توافق الإدارة.";
            if(button) button.innerHTML = '<i class="fa-solid fa-rotate"></i> التحقق من طلب التقسيط';
        }else if(status === "rejected"){
            summary.classList.add("rejected");
            summary.textContent = `تم رفض الطلب السابق. يمكنك إعادة طلب التقسيط بقسط تقديري ${money(monthly)} شهريًا.`;
            if(notice) notice.textContent = "إرسال طلب جديد لا يعني الموافقة تلقائيًا.";
            if(button) button.innerHTML = '<i class="fa-solid fa-paper-plane"></i> إعادة إرسال طلب التقسيط';
        }else{
            summary.textContent = `القسط التقديري: ${money(monthly)} شهريًا لمدة ${months===1?"شهر واحد":"شهرين"} · إجمالي ${money(total)}.`;
            if(notice) notice.textContent = "هذا تقدير مبدئي فقط. الإدارة تراجع الطلب وتوافق أو ترفض قبل اعتماد الشراء.";
            if(button) button.innerHTML = '<i class="fa-solid fa-paper-plane"></i> إرسال طلب التقسيط للموافقة';
        }
    }
};


/* ================= PAYMENT =================
   ثلاث وسائل: الدفع عند الاستلام، تحويل (بنك/محفظة) بتأكيد من الإدارة،
   وبطاقة بنكية مكانها محجوز للبوابة. مفيش أي وسيلة بتقول «مدفوع» غير لما
   الإدارة أو البوابة تأكد. القيمة المخزنة للتحويل هي نفسها القديمة
   (vodafone_cash) عشان الطلبات والصلاحيات الحالية تفضل شغالة.
============================================ */

const NOOR_PAYMENT = {
    cod:{ method:"cash_on_delivery", label:"الدفع عند الاستلام", enabled:true },
    transfer:{ method:"vodafone_cash", label:"تحويل بنكي أو محفظة", enabled:true },
    paymob:{ method:"paymob_vodafone_cash", label:"بطاقة أو فودافون كاش عبر Paymob", enabled:false, gatewayUrl:"" },
    card:{ method:"card", label:"بطاقة بنكية", enabled:false, gatewayUrl:"" }
};
window.NOOR_PAYMENT = NOOR_PAYMENT;

function paymentStatusFor(method){
    if(method === "cash_on_delivery") return "cash_on_delivery";
    if(method === "vodafone_cash") return "awaiting_transfer";
    if(method === "paymob_vodafone_cash") return "pending";
    return "pending";
}

function paymentMethodEnabled(method){
    if(method === "cash_on_delivery") return NOOR_PAYMENT.cod.enabled && noorPaymentSettingOn("cod");
    if(method === "vodafone_cash") return NOOR_PAYMENT.transfer.enabled && noorPaymentSettingOn("transfer");
    if(method === "paymob_vodafone_cash") { noorRefreshPaymobOption(); return NOOR_PAYMENT.paymob.enabled && noorPaymentSettingOn("paymob"); }
    if(method === "card") return NOOR_PAYMENT.card.enabled;
    return false;
}

function noorPaymobWorkerUrl(){
    const raw=String((storeSettings&&storeSettings.paymobWorkerUrl)||window.NOOR_PAYMOB_WORKER_URL||"").trim().replace(/\/$/,"");
    try{ const u=new URL(raw); return u.protocol==="https:"?u.origin+u.pathname.replace(/\/$/,""):""; }catch(_){ return ""; }
}
function noorRefreshPaymobOption(){
    const url=noorPaymobWorkerUrl();
    NOOR_PAYMENT.paymob.gatewayUrl=url;
    NOOR_PAYMENT.paymob.enabled=!!url;
    const option=document.getElementById("paymobPaymentOption");
    if(option){ const on=!!url&&noorPaymentSettingOn("paymob"); option.hidden=!on; option.disabled=!on; }
    const select=document.getElementById("cartPaymentMethod");
    if(select&&select.value==="paymob_vodafone_cash"&&!url) select.value="cash_on_delivery";
    return !!url;
}
window.noorRefreshPaymobOption=noorRefreshPaymobOption;
async function noorStartPaymobPayment(orderId, amount, checkoutName, checkoutPhone){
    noorRefreshPaymobOption();
    if(!NOOR_PAYMENT.paymob.enabled) throw new Error("PAYMOB_NOT_CONFIGURED");
    const response=await fetch(NOOR_PAYMENT.paymob.gatewayUrl+"/api/create-payment",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({orderId,amount:Number(amount)||0,customerName:checkoutName||customer?.name||"عميل متجر النور",customerPhone:checkoutPhone||customer?.phone||""})
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data?.redirectUrl) throw new Error(data?.error||"PAYMOB_CREATE_FAILED");
    localStorage.setItem(storeLocalKey("noor_paymob_pending_order"),JSON.stringify({orderId,amount:Number(amount)||0,createdAt:Date.now()}));
    window.location.assign(data.redirectUrl);
}
window.noorStartPaymobPayment=noorStartPaymobPayment;
function transferTarget(){
    const settings=storeSettings||{};
    const explicit=String(settings.transferNumber || settings.walletNumber || "").trim();
    const fallback=String(settings.whatsapp || "").trim();
    return {
        number:explicit || fallback,
        holder:String(settings.transferName || settings.name || "متجر النور").trim(),
        whatsapp:fallback,
        // true معناها إن الرقم المعروض هو رقم المتجر (واتساب) ولسه مفيش رقم محفظة أو بنك مسجل
        isFallback:!explicit && !!fallback
    };
}

window.noorUpdatePaymentMethod = function(){
    const method=document.getElementById("cartPaymentMethod")?.value || "cash_on_delivery";
    const plan=document.getElementById("cartPaymentPlan");
    const note=document.getElementById("cartPaymentNote");
    const panel=document.getElementById("cartTransferPanel");
    noorRefreshPaymobOption();
    const isTransfer=method === "vodafone_cash";
    const isPaymob=method === "paymob_vodafone_cash";
    if(plan){
        if((isTransfer||isPaymob) && plan.value !== "full") plan.value="full";
        plan.disabled=isTransfer||isPaymob;
    }
    if(note){
        note.textContent = isPaymob
            ? "الدفع بالبطاقة أو فودافون كاش عبر Paymob، والتأكيد تلقائي بعد إتمام الدفع. مش هنطلب منك بيانات بطاقة أو محفظة هنا."
            : isTransfer
            ? "هتحوّل المبلغ على رقم المتجر، وبعدها الإدارة تأكد التحويل. الطلب مش بيتحسب مدفوع قبل التأكيد."
            : "الدفع نقدي عند الاستلام. وتقدر كمان تطلب تقسيط بعد موافقة الإدارة.";
    }
    if(panel){
        panel.hidden=!isTransfer;
        if(isTransfer){
            const target=transferTarget();
            const numberEl=document.getElementById("cartTransferNumber");
            if(numberEl){
                numberEl.textContent = target.number
                    ? target.number
                    : "لسه مش متسجل — كلّم المتجر قبل التحويل";
            }
            const hintEl=document.getElementById("cartTransferHint");
            if(hintEl){
                hintEl.textContent = target.isFallback
                    ? "الرقم ده رقم المتجر (واتساب) ومش رقم محفظة مخصص للتحويل. اتأكد من المتجر قبل ما تحوّل أي مبلغ."
                    : (target.number ? "رقم التحويل المسجل عند المتجر." : "المتجر لسه مسجلش رقم تحويل. كلّمه قبل ما تحوّل.");
                hintEl.hidden = false;
            }
        }
    }
    if(typeof window.updateCartInstallmentUI === "function") window.updateCartInstallmentUI();
};

/* بوابة الدفع الحقيقية بتتوصّل هنا. لحد ما تتحط، الدفع بالبطاقة مقفول
   ومفيش أي طلب بيتسجل على إنه مدفوع. */
async function noorStartGatewayPayment(orderId, amount){
    const gateway=NOOR_PAYMENT.card;
    if(!gateway.enabled || !String(gateway.gatewayUrl||"").trim()){
        throw new Error("الدفع بالبطاقة لسه مش مفعّل.");
    }
    const response=await fetch(String(gateway.gatewayUrl).replace(/\/$/,"") + "/api/create-payment",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
            orderId,
            storeId: activeStoreId === "main" ? null : activeStoreId,
            amount:Number(amount)||0,
            customerName:customer?.name || "عميل متجر النور",
            customerPhone:customer?.phone || ""
        })
    });
    if(!response.ok) throw new Error("تعذر بدء عملية الدفع.");
    const data=await response.json().catch(()=>({}));
    if(!data?.redirectUrl) throw new Error("لم ترجع البوابة رابط دفع صالح.");
    window.location.assign(data.redirectUrl);
}

window.showTransferInstructions=function(orderId, amount){
    const target=transferTarget();
    const numberEl=document.getElementById("transferNumber");
    if(numberEl) numberEl.textContent = target.number || "اطلب الرقم من المتجر";
    const noteEl=document.getElementById("transferNote");
    if(noteEl){
        noteEl.textContent = target.isFallback
            ? "الرقم ده رقم المتجر (واتساب) ومش رقم محفظة مخصص للتحويل. كلّم المتجر وأتأكد منه قبل ما تحوّل."
            : "حوّل على الرقم ده وبعدها ابعت صورة التحويل.";
        noteEl.hidden = false;
    }
    const holderEl=document.getElementById("transferHolder");
    if(holderEl) holderEl.textContent = target.holder;
    const idEl=document.getElementById("transferOrderId");
    if(idEl) idEl.textContent = orderId;
    const amountEl=document.getElementById("transferAmount");
    if(amountEl) amountEl.textContent = money(amount);
    const wa=document.getElementById("transferWhatsapp");
    if(wa){
        const digits=String(target.whatsapp||"").replace(/\D/g,"");
        const text=encodeURIComponent(`تحويل طلب رقم ${orderId} بمبلغ ${money(amount)}`);
        if(digits){
            wa.href=`https://wa.me/${digits.startsWith("0")?"20"+digits.slice(1):digits}?text=${text}`;
            wa.hidden=false;
        }else{
            wa.hidden=true;
        }
    }
    document.getElementById("transferModal")?.classList.add("show");
};
/* عودة من بوابة الدفع (لما تتربط): الحالة بتتقرأ من الطلب في Firestore،
   والبوابة هي اللي بتكتبها. مفيش أي حالة «مدفوع» بتتكتب من المتصفح،
   ومفيش أي بوابة متسمّاة هنا قبل ما تتحط فعلاً. */
function noorWatchGatewayReturn(){
    const params=new URLSearchParams(window.location.search);
    let pending=null;
    try{ pending=JSON.parse(localStorage.getItem(storeLocalKey("noor_paymob_pending_order"))||"null"); }catch(_){}
    const orderId=params.get("orderId")||pending?.orderId;
    if(params.get("noor_payment")!=="return"&&!pending) return;
    if(!orderId) return;
    toast("بنتأكد من الدفع تلقائيًا… استنى لحظات ⏳");
    let finished=false, unsubscribe=null;
    const cleanupUrl=()=>{ const clean=new URL(window.location.href); clean.searchParams.delete("noor_payment"); clean.searchParams.delete("orderId"); clean.searchParams.delete("success"); clean.searchParams.delete("pending"); window.history.replaceState({},"",clean.pathname+clean.search+clean.hash); };
    const finish=(status)=>{
        if(finished) return; finished=true;
        if(unsubscribe) unsubscribe();
        localStorage.removeItem(storeLocalKey("noor_paymob_pending_order"));
        cleanupUrl();
        if(status==="paid"){
            cart=[]; appliedCoupon=null; saveCart(); renderCart(); updateProductCardControls();
            toast("تم تأكيد الدفع تلقائيًا ✅ طلبك مدفوع");
        }else{
            toast("الدفع لم يكتمل. تقدر تجرب تاني أو تختار الدفع عند الاستلام.","error");
        }
    };
    unsubscribe=onSnapshot(doc(db,"orderStatus",orderId),snap=>{
        if(!snap.exists()) return;
        const status=snap.data().paymentStatus;
        if(status==="paid"||status==="failed") finish(status);
    },error=>console.warn("Paymob return status listener:",error));
    setTimeout(()=>{ if(!finished){ if(unsubscribe)unsubscribe(); toast("لسه بنستنى تأكيد Paymob التلقائي. حدّث الصفحة بعد لحظات أو تابع حالة الطلب.","error"); } },90000);
}
window.noorWatchGatewayReturn=noorWatchGatewayReturn;

/* ================= CHECKOUT ================= */

window.checkout = async function(){
    if(!storeIsOpen){toast("المتجر مغلق حاليًا","error");return;}
    if(!noorSettingOn("salesEnabled")){toast("البيع متوقف حاليًا في هذا المتجر","error");return;}
    if(!noorSettingOn("ordersEnabled")){toast("استقبال الطلبات متوقف حاليًا في هذا المتجر","error");return;}
    if(!noorSettingOn("shippingEnabled") && !(typeof noorIsRestaurant==="function"&&noorIsRestaurant()&&typeof noorServiceMode!=="undefined"&&noorServiceMode!=="delivery")){toast("الشحن والتوصيل متوقفان حاليًا في هذا المتجر","error");return;}
    const items=getCartDetails();
    if(!items.length){toast("السلة فارغة","error");return;}
    const checkoutName=document.getElementById("checkoutName").value.trim();
    const checkoutPhone=document.getElementById("checkoutPhone").value.trim();
    const checkoutAddress=document.getElementById("checkoutAddress").value.trim();
    if(checkoutName.length<2||checkoutPhone.length<7||checkoutAddress.length<5){toast("اكتب الاسم ورقم التليفون والعنوان أولاً","error");document.getElementById("checkoutName")?.focus();return;}
    try{
        const saveBox=document.getElementById("noorCheckoutSaveAddr");
        if(saveBox&&saveBox.checked&&customer){
            noorAddressUpsert({id:(noorChosenAddressFor(checkoutAddress)||{}).id,label:"عنوان الطلب",name:checkoutName,phone:checkoutPhone,street:checkoutAddress,isDefault:noorAddressBook().length===0});
        }
    }catch(_){}
    if(!customer || !(customer.authProvider==="google" || String(customer.id||"").startsWith("google_"))){ toast("سجّل دخولك بجوجل الأول عشان تكمل الطلب","error"); showEntryGate(); return; }
    if(!await verifyCustomerAllowed()) return;
    try{
        const phoneMatches = await getDocs(query(collection(db,"customers"),where("phone","==",checkoutPhone)));
        if(phoneMatches.docs.some(d=>d.data().blocked === true)){
            localStorage.setItem(storeLocalKey("noor_customer_blocked"),"true");
            toast("هذا الرقم محظور من المتجر. تواصل مع الإدارة للمراجعة.","error");
            return;
        }
    }catch(checkError){ console.warn("Phone block lookup failed:",checkError); }

    const subtotal=Number(calculateSubtotal())||0;
    const discount=Number(calculateDiscount(subtotal))||0;
    const delivery=shippingInfo(subtotal);
    const shippingFee=delivery.configured?delivery.fee:null;
    const grossTotal=Math.max(0,subtotal-discount+delivery.fee);
    const checkoutSplit=noorCheckoutPaymentSplit(grossTotal);
    const walletUsed=checkoutSplit.walletUsed;
    const giftUsed=checkoutSplit.giftUsed;
    const giftSurplus=checkoutSplit.giftSurplus;
    const total=checkoutSplit.total;
    const paymentMethod=document.getElementById("cartPaymentMethod")?.value||"cash_on_delivery";
    if(total>0 && !paymentMethodEnabled(paymentMethod)){toast("وسيلة الدفع دي متوقفة حاليًا، اختر وسيلة تانية","error");return;}
    const planValue=document.getElementById("cartPaymentPlan")?.value||"full";
    const installmentMonths=total>0?installmentMonthsFromSelection(planValue):0;
    const signature=installmentMonths?makeInstallmentSignature(items,total,installmentMonths):"";
    if(total>0&&!paymentMethodEnabled(paymentMethod)){
        toast(paymentMethod === "paymob_vodafone_cash"
            ? "الدفع الإلكتروني عبر Paymob لسه مش مفعّل. اختار الدفع عند الاستلام أو التحويل اليدوي."
            : paymentMethod === "card"
            ? "الدفع بالبطاقة لسه مش مفعّل. اختار الدفع عند الاستلام أو التحويل."
            : "وسيلة الدفع دي غير متاحة حاليًا.","error");
        return;
    }
    try{ noorTrackCartEvent("begin_checkout", items, total); }catch(_){}
    if(total>0&&(paymentMethod === "vodafone_cash"||paymentMethod === "paymob_vodafone_cash")){
        if(installmentMonths){toast("الدفع الإلكتروني/التحويل متاح للشراء الكامل فقط.","error");return;}
        if(!window.__noorCheckoutZone?.id){toast("اختر منطقة التوصيل أولًا حتى يظهر إجمالي الطلب.","error");return;}
    }
    let approvedInstallmentRequest=null;

    if(installmentMonths){
        try{
            const requestsSnapshot=await getDocs(query(collection(db,"installmentRequests"),where("customerId","==",customer.id)));
            const matching=requestsSnapshot.docs.map(d=>({id:d.id,...d.data()}))
                .filter(r=>r.cartSignature===signature)
                .sort((a,b)=>{
                    const at=a.createdAt?.toDate?a.createdAt.toDate().getTime():0;
                    const bt=b.createdAt?.toDate?b.createdAt.toDate().getTime():0;
                    return bt-at;
                });
            const pending=matching.find(r=>r.status==="pending");
            if(pending){
                watchInstallmentRequest(pending.id,signature,"pending");
                toast("طلب التقسيط موجود بالفعل وما زال بانتظار موافقة الإدارة.","error");
                return;
            }
            approvedInstallmentRequest=matching.find(r=>r.status==="approved")||null;
            if(!approvedInstallmentRequest){
                const monthlyAmount=Math.round((total/installmentMonths)*100)/100;
                const requestRef=await addDoc(collection(db,"installmentRequests"),{
                    customerId:customer.id,
                    customerName:checkoutName,
                    customerPhone:checkoutPhone,
                    customerAddress:checkoutAddress,
                    /* v424: verifiedItems بتتعرّف جوه معاملة الطلب بس، فطلب التقسيط الأول كان بيقع */
                    items:items.map(item=>({productId:item.id,name:item.name,price:item.price,quantity:item.qty,color:item.color||null,size:item.size||null})),
                subtotal,discount,shippingFee,total,
                markupTotal:Math.round(items.reduce((sum,item)=>sum+Math.max(0,(Number(item.price)||0)-(Number(item.basePrice)||Number(item.price)||0))*(Number(item.qty)||1),0)*100)/100,
                storeMarkup:{type:noorStoreMarkup.type,value:Number(noorStoreMarkup.value)||0},
                baseSubtotal:Math.round((subtotal-items.reduce((sum,item)=>sum+Math.max(0,(Number(item.price)||0)-(Number(item.basePrice)||Number(item.price)||0))*(Number(item.qty)||1),0))*100)/100,
                    coupon:appliedCoupon?(appliedCoupon.code||null):null,
                    months:installmentMonths,
                    monthlyAmount,
                    cartSignature:signature,
                    status:"pending",
                    createdAt:serverTimestamp(),
                    updatedAt:serverTimestamp()
                });
                watchInstallmentRequest(requestRef.id,signature,"pending");
                toast("تم إرسال طلب التقسيط للإدارة للمراجعة. لم يتم اعتماد الشراء أو خصم المخزون بعد.");
                return;
            }
            watchInstallmentRequest(approvedInstallmentRequest.id,signature,"approved");
        }catch(installmentError){
            console.error("Installment request error:",installmentError);
            toast("تعذر التحقق من طلب التقسيط. راجع اتصال الإنترنت وحاول مرة أخرى.","error");
            return;
        }
    }

    try{
        const orderRef=doc(collection(db,"orders"));
        const customerRef=doc(db,"customers",customer.id);
        /* مفتاح المميزات: لو نقاط الولاء مقفولة للمتجر ده، الطلب مايسجّلش نقاط ولا يبعت طلب نقاط */
        const earnedPoints=noorFeatureOn("loyalty")?Math.floor(total/Math.max(1,Number(noorPointsPerMoney)||10)):0;
        const loyaltyRequestRef=doc(collection(db,"loyaltyRequests"));
        const installmentRequestRef=approvedInstallmentRequest?doc(db,"installmentRequests",approvedInstallmentRequest.id):null;
        /* v424: الكوبون مستنده في couponCodes بالكود نفسه، مش coupons */
        const couponRef=appliedCoupon?.id?doc(db,"couponCodes",appliedCoupon.id):null;
        await runTransaction(db,async transaction=>{
            let walletOldBalance=0,walletNewBalance=0,giftCardRef=null,giftCardData=null;
            if(walletUsed>0||noorCheckoutGift){
                const walletSnap=await transaction.get(customerRef);
                walletOldBalance=Math.max(0,Number(walletSnap.exists()?walletSnap.data().walletBalance:0)||0);
                if(walletOldBalance+0.001<walletUsed) throw new Error("WALLET_INSUFFICIENT");
            }
            if(noorCheckoutGift){
                giftCardRef=doc(db,"couponCodes",noorCheckoutGift.code);
                const giftSnap=await transaction.get(giftCardRef);
                giftCardData=giftSnap.exists()?giftSnap.data():null;
                const giftErr=noorGiftCardError(giftCardData);
                if(giftErr) throw new Error(giftErr);
                if(Math.abs(Number(giftCardData.value)-Number(noorCheckoutGift.value))>0.001) throw new Error("GIFT_CHANGED");
            }
            walletNewBalance=Math.round((walletOldBalance+(noorCheckoutGift?Number(noorCheckoutGift.value):0)-giftUsed-walletUsed)*100)/100;
            if(installmentRequestRef){
                const requestSnap=await transaction.get(installmentRequestRef);
                if(!requestSnap.exists()||requestSnap.data().status!=="approved"||requestSnap.data().cartSignature!==signature){
                    throw new Error("INSTALLMENT_NOT_APPROVED");
                }
            }
            // Read every document before writing, as required by Firestore transactions.
            let couponUsage=null;
            if(couponRef){
                const couponSnap=await transaction.get(couponRef);
                if(!couponSnap.exists()) throw new Error("COUPON_INVALID");
                const liveCoupon=couponSnap.data();
                if(liveCoupon.active===false) throw new Error("COUPON_INVALID");
                if(liveCoupon.customerId&&liveCoupon.customerId!==customer.id) throw new Error("COUPON_NOT_YOURS");
                if(liveCoupon.minOrder&&subtotal<Number(liveCoupon.minOrder)) throw new Error("COUPON_INVALID");
                if(liveCoupon.endDate&&new Date(liveCoupon.endDate).getTime()<Date.now()) throw new Error("COUPON_INVALID");
                if(liveCoupon.storeId&&String(liveCoupon.storeId)!==String(activeStoreId)) throw new Error("COUPON_INVALID");
                const usageLimit=Math.max(0,Number(liveCoupon.usageLimit)||0);
                const usedCount=Math.max(0,Number(liveCoupon.usedCount)||0);
                if(usageLimit>0&&usedCount>=usageLimit) throw new Error("COUPON_ALREADY_USED");
                if(usageLimit>0) couponUsage={ref:couponRef,usedCount};
            }
            const fresh=[];
            const verifiedItems=[];
            /* v424: المخزون يتحقق بمجموع المنتج والمقاس، مش كل سطر لوحده */
            const qtyByProduct={},qtyByVariant={};
            for(const item of items){ qtyByProduct[item.id]=(qtyByProduct[item.id]||0)+(Number(item.qty)||1); if(item.size)qtyByVariant[item.id+"|"+item.size]=(qtyByVariant[item.id+"|"+item.size]||0)+(Number(item.qty)||1); }
            let verifiedSubtotal=0, markupTotal=0;
            for(const item of items){
                const ref=doc(db,"products",item.id), snap=await transaction.get(ref);
                if(!snap.exists()) throw new Error("PRODUCT_NOT_FOUND");
                const productData=snap.data();
                if(productData.salesEnabled===false||productData.hidden===true||productData.active===false) throw new Error("SALES_DISABLED:"+item.name);
                const stock=Number(productData.stock??999);
                if(stock<qtyByProduct[item.id]) throw new Error("OUT_OF_STOCK:"+item.name+":"+stock);
                const variantStock=(item.size&&productData.sizeStock&&typeof productData.sizeStock==="object"&&(item.size in productData.sizeStock))?Number(productData.sizeStock[item.size]):null;
                if(variantStock!==null&&variantStock<qtyByVariant[item.id+"|"+item.size]) throw new Error("OUT_OF_STOCK:"+item.name+":"+variantStock);
                const soldCount=Number(productData.soldCount||0);
                const basePrice=Number(productData.price)||0;
                const markedPrice=noorMarkupPrice(basePrice);
                const qty=Number(item.qty)||1;
                const lineMarkup=Math.round((markedPrice-basePrice)*qty*100)/100;
                verifiedItems.push({productId:item.id,name:item.name||productData.name||"",price:markedPrice,quantity:qty,basePrice,markup:Math.round((markedPrice-basePrice)*100)/100,color:item.color||null,size:item.size||null});
                verifiedSubtotal+=markedPrice*qty;
                markupTotal+=lineMarkup;
                fresh.push({ref,stock,soldCount,qty});
            }
            verifiedSubtotal=Math.round(verifiedSubtotal*100)/100;
            markupTotal=Math.round(markupTotal*100)/100;
            // السعر يُعاد حسابه من مستندات المنتجات: لو الصفحة اختلفت عن السيرفر نرفض بدل ما نحصّل رقم غلط.
            if(Math.abs(verifiedSubtotal-subtotal)>0.01) throw new Error("PRICE_CHANGED");
            // لا نخصم المخزون عند إنشاء الطلب؛ الخصم يتم مرة واحدة عند الشحن أو التسليم من لوحة التحكم.
            const orderCutPerItem = (noorStoreMarkup && noorStoreMarkup.type==="fixed") ? (Number(noorStoreMarkup.value)||0) : 0;
            const orderItemCount = verifiedItems.reduce((n,i)=>n+(Number(i.quantity)||1),0);
            const orderData={
                storeId:activeStoreId,
                inventoryHandled:false,
                itemCount:orderItemCount,
                serviceMode:(noorIsRestaurant()&&noorFeatureOn("serviceMode")?noorServiceMode:null),
                scheduledFor:(noorIsRestaurant()?(noorScheduledForValue()||null):null),
                cutPerItem:orderCutPerItem,
                platformCut:markupTotal,
                markupTotal:markupTotal,
                storeMarkup:{type:(noorStoreMarkup&&noorStoreMarkup.type)||"none",value:Number((noorStoreMarkup&&noorStoreMarkup.value)||0)},
                baseSubtotal:Math.round((verifiedSubtotal-markupTotal)*100)/100,
                customerId:customer.id,
                customerName:checkoutName,
                items:items.map(item=>({productId:item.id,name:item.name,price:item.price,quantity:item.qty,color:item.color||null,size:item.size||null})),
                subtotal,discount,shippingFee,grossTotal,walletUsed,giftCardCode:noorCheckoutGift?noorCheckoutGift.code:null,giftCardValue:noorCheckoutGift?noorCheckoutGift.value:0,giftCardUsed:giftUsed,giftCardSurplus:giftSurplus,total,
                coupon:appliedCoupon?(appliedCoupon.code||null):null,
                customerPhone:checkoutPhone,
                customerPhoneNormalized:checkoutPhone.replace(/\D/g,""),
                customerAddress:checkoutAddress,
                customerAddressId:((noorChosenAddressFor(checkoutAddress)||{}).id)||null,
                deliveryAddress:(()=>{const a=noorChosenAddressFor(checkoutAddress);return a?{id:a.id,label:a.label||"",gov:a.gov||"",city:a.city||"",street:a.street||"",details:a.details||"",phone:a.phone||"",name:a.name||""}:null;})(),
                shippingZoneId:window.__noorCheckoutZone?.id||null,
                shippingZoneName:window.__noorCheckoutZone?.name||null,
                status:"new",
                paymentMethod,
                paymentProvider:paymentMethod === "vodafone_cash" ? "manual_transfer" : (paymentMethod === "paymob_vodafone_cash" ? "paymob" : null),
                paymentStatus:(total<=0&&(walletUsed>0||giftUsed>0))?"paid_wallet":paymentStatusFor(paymentMethod),
                paymentCurrency:"EGP",
                paymentUpdatedAt:serverTimestamp(),
                paymentPlan:installmentMonths?"installment":"full",
                installmentMonths:installmentMonths||null,
                installmentMonthlyAmount:installmentMonths?Math.round((total/installmentMonths)*100)/100:null,
                installmentStatus:installmentMonths?"approved":null,
                installmentRequestId:approvedInstallmentRequest?.id||null,
                createdAt:serverTimestamp()
            };
            transaction.set(orderRef,orderData);
            const giftRedemptionId=noorCheckoutGift?"gift-card-"+noorCheckoutGift.code:null;
            transaction.set(customerRef,{name:checkoutName,phone:checkoutPhone,address:checkoutAddress,lastSeen:serverTimestamp(),...((walletUsed>0||noorCheckoutGift)?{walletBalance:walletNewBalance,walletUpdatedAt:serverTimestamp()}:{}),...(noorCheckoutGift?{lastGiftCardRedemptionCode:noorCheckoutGift.code,lastGiftCardRedemptionId:giftRedemptionId,lastGiftCardRedemptionAmount:noorCheckoutGift.value,lastGiftCardRedemptionStoreId:activeStoreId,lastGiftCardRedemptionAt:serverTimestamp()}:{})},{merge:true});
            if(noorCheckoutGift){
                transaction.update(giftCardRef,{usedCount:Number(giftCardData.usedCount||0)+1,lastUsedAt:serverTimestamp(),lastUsedBy:customer.id,lastRedemptionId:giftRedemptionId});
                const giftHistoryRef=doc(db,"customers",customer.id,"walletHistory",giftRedemptionId);
                transaction.set(giftHistoryRef,{amount:noorCheckoutGift.value,oldBalance:walletOldBalance,newBalance:Math.round((walletOldBalance+noorCheckoutGift.value)*100)/100,reason:"دفع ببطاقة هدايا "+noorCheckoutGift.code+" في طلب "+orderRef.id,source:"gift_card",giftCardCode:noorCheckoutGift.code,redemptionId:giftRedemptionId,storeId:activeStoreId,orderId:orderRef.id,createdAt:serverTimestamp()});
            }
            if(walletUsed>0||giftUsed>0){
                const walletHistoryRef=doc(collection(db,"customers",customer.id,"walletHistory"));
                transaction.set(walletHistoryRef,{amount:-(walletUsed+giftUsed),oldBalance:Math.round((walletOldBalance+(noorCheckoutGift?noorCheckoutGift.value:0))*100)/100,newBalance:walletNewBalance,reason:"دفع من بطاقة الهدايا/رصيد حسابي في طلب "+orderRef.id,source:"order",orderId:orderRef.id,...(noorCheckoutGift?{giftCardCode:noorCheckoutGift.code}:{}),createdAt:serverTimestamp()});
            }
            if(earnedPoints>0){
                transaction.set(loyaltyRequestRef,{customerId:customer.id,customerName:checkoutName,customerPhone:checkoutPhone,orderId:orderRef.id,orderTotal:total,points:earnedPoints,status:"pending",createdAt:serverTimestamp(),reason:`نقاط طلب رقم ${orderRef.id}`});
            }
            if(couponUsage){
                transaction.update(couponUsage.ref,{usedCount:couponUsage.usedCount+1,lastUsedAt:serverTimestamp(),lastUsedBy:customer.id,lastUsedOrderId:orderRef.id});
            }
            if(installmentMonths){
                const accountRef=doc(db,"installmentAccounts",orderRef.id);
                const startDate=new Date();
                const schedule=Array.from({length:installmentMonths},(_,idx)=>{
                    const due=new Date(startDate);
                    due.setMonth(due.getMonth()+idx+1);
                    const amount=idx===installmentMonths-1
                        ? Math.round((total-Math.round((total/installmentMonths)*100)/100*(installmentMonths-1))*100)/100
                        : Math.round((total/installmentMonths)*100)/100;
                    return {number:idx+1,amount,paidAmount:0,status:"unpaid",dueDate:due.toISOString().slice(0,10)};
                });
                transaction.set(accountRef,{
                    orderId:orderRef.id,customerId:customer.id,customerName:checkoutName,customerPhone:checkoutPhone,
                    total,paidAmount:0,remainingAmount:total,months:installmentMonths,monthlyAmount:Math.round((total/installmentMonths)*100)/100,
                    schedule,status:"active",createdAt:serverTimestamp(),updatedAt:serverTimestamp()
                });
            }
            if(installmentRequestRef){
                transaction.update(installmentRequestRef,{status:"converted",orderId:orderRef.id,convertedAt:serverTimestamp(),updatedAt:serverTimestamp()});
            }
        });
        try{
            const statusItemsCount=items.reduce((sum,it)=>sum+Math.max(1,Math.round(Number(it.quantity||it.qty||1))),0);
            const statusItems=items.slice(0,40).map(it=>({id:String(it.id||it.productId||""),name:String(it.name||"").slice(0,80),qty:Math.max(1,Math.round(Number(it.quantity||it.qty||1)))}));
            /* الحقول المسموح بها في القاعدة بالظبط: status/total/itemsCount/updatedAt */
            await setDoc(doc(db,"orderStatus",orderRef.id),{status:"new",total:Number(total)||0,itemsCount:Math.max(1,statusItemsCount),updatedAt:serverTimestamp()});
        }catch(statusError){
            console.error("orderStatus write failed",statusError);
            try{ toast("تم حفظ طلبك، بس حالة التتبع مش اتسجلت. ابعتلنا رقم الطلب لو احتجت.","error"); }catch(_){}
        }
        try{ noorSaveLocalOrder({id:orderRef.id,customerId:customer.id,customerName:checkoutName,customerPhone:checkoutPhone,customerAddress:checkoutAddress,customerAddressId:((noorChosenAddressFor(checkoutAddress)||{}).id)||null,items:items.map(item=>({productId:item.id,name:item.name,price:item.price,quantity:item.qty,color:item.color||null,size:item.size||null})),grossTotal,walletUsed,giftCardUsed:giftUsed,giftCardSurplus,total,paymentMethod,status:"new",createdAt:Date.now()}); }catch(_){}
        customer={...customer,name:checkoutName,phone:checkoutPhone,address:checkoutAddress,walletBalance:Math.max(0,Math.round((Number(noorWalletBalance||0)-walletUsed+giftSurplus)*100)/100)}; noorWalletBalance=customer.walletBalance; if(walletUsed>0) noorUseWallet=false; if(noorCheckoutGift){ noorCheckoutGift=null; const giftInput=document.getElementById("checkoutGiftCode"); if(giftInput) giftInput.value=""; }
        localStorage.setItem(storeLocalKey("noor_customer"),JSON.stringify(customer));
        /* v424: الطلب اتحفظ خلاص، نفرّغ السلة قبل أي خطوة لاحقة ممكن تفشل */
        cart=[]; appliedCoupon=null; saveCart(); renderCart(); updateProductCardControls();
        if(total>0&&paymentMethod === "paymob_vodafone_cash"){
            toast("تم حفظ طلبك، بنحوّلك لصفحة الدفع الآمنة عبر Paymob…");
            try{
                await noorStartPaymobPayment(orderRef.id,total,checkoutName,checkoutPhone);
                return;
            }catch(paymobError){
                console.error("Paymob start failed",paymobError);
                toast("طلبك محفوظ لكن تعذر بدء الدفع الإلكتروني. جرّب من تتبع الطلب أو اختر الدفع عند الاستلام بعد التواصل مع المتجر.","error");
                return;
            }
        }
        const noorNeedsTransferInstructions = total>0&&paymentMethod === "vodafone_cash";
        const successMessage=installmentMonths
            ? `تم تأكيد طلبك بالتقسيط بعد موافقة الإدارة. القسط ${money(Math.round((total/installmentMonths)*100)/100)} لمدة ${installmentMonths===1?"شهر":"شهرين"}.`
            : "تم إرسال طلبك بنجاح. رقم طلبك: "+orderRef.id+" — احتفظ بالرقم لمتابعة حالة الطلب.";
        try{ const __orderNotifRef=await addDoc(collection(db,"notifications"),{targetId:customer.id,targetUid:customer.uid||null,target:"customer",title:installmentMonths?"تم تأكيد طلب التقسيط":"تم استلام طلبك",message:successMessage,type:"order",orderId:orderRef.id,createdAt:serverTimestamp()});noorInstantNotify("notification",__orderNotifRef.id); }catch(notifError){ console.error("order notification write failed",notifError); }
        toast(installmentMonths?"تم إتمام الطلب بعد الموافقة على التقسيط ✅":(earnedPoints>0?`تم إرسال طلبك بنجاح ✅ لديك ${earnedPoints} نقطة بانتظار موافقة الإدارة`:`تم إرسال طلبك بنجاح ✅`));
        try{ noorTrackCartEvent("purchase", items, total, {transaction_id:String(orderRef.id), shipping:Number(shippingFee)||0, discount:Number(discount)||0}); }catch(_){}
        const trackPhoneEl=document.getElementById("trackPhone");
        const trackOrderEl=document.getElementById("trackOrderId");
        if(trackPhoneEl) trackPhoneEl.value=checkoutPhone;
        if(trackOrderEl) trackOrderEl.value=orderRef.id;
        cart=[]; appliedCoupon=null;
        const paymentPlanSelect=document.getElementById("cartPaymentPlan"); if(paymentPlanSelect) paymentPlanSelect.value="full";
        const paymentMethodSelect=document.getElementById("cartPaymentMethod"); if(paymentMethodSelect) paymentMethodSelect.value="cash_on_delivery";
        window.noorUpdatePaymentMethod();
        activeInstallmentRequestId=null;activeInstallmentRequestStatus=null;activeInstallmentSignature="";
        if(installmentRequestUnsubscribe){installmentRequestUnsubscribe();installmentRequestUnsubscribe=null;}
        saveCart(); renderCart(); updateProductCardControls(); closeCart();
        if(noorNeedsTransferInstructions) showTransferInstructions(orderRef.id,total);
        toast(noorNeedsTransferInstructions?"طلبك محفوظ وبانتظار تأكيد التحويل":"يمكنك متابعة حالة طلبك من قسم تتبع الطلب أسفل المتجر");
        if(document.getElementById("trackOrderId")){document.getElementById("orderTrackingSection")?.scrollIntoView({behavior:"smooth",block:"center"});window.trackMyOrders();}
    }catch(error){
        console.error(error);
        if(NOOR_GIFT_ERROR_MESSAGES[error.message]){const msg=NOOR_GIFT_ERROR_MESSAGES[error.message];noorCheckoutGift=null;toast(msg+" الطلب ما اتعملش والبطاقة ما اتصرفتش.","error");try{updateCartSummary();}catch(_){}return;}
        if(error.message==="WALLET_INSUFFICIENT"){toast("رصيد حسابك اتغيّر ومبقاش يكفي المبلغ المختار. راجع السلة وجرّب تاني.","error");try{noorNavLoadPoints();updateCartSummary();}catch(_){}return;}
        if(error.message==="PRICE_CHANGED"){toast("الأسعار اتحدّثت قبل إتمام الطلب. حدّث الصفحة وراجع السلة تاني.","error");try{noorProductsDone=false;noorProductsLastDoc=null;noorRestPageToken=null;products=[];noorLoadProductsPage();}catch(e){}return;}
        if(error.message==="INSTALLMENT_NOT_APPROVED"){toast("موافقة التقسيط لم تعد سارية. تحقق من الحالة في السلة.","error");return;}
        if(error.message==="COUPON_ALREADY_USED"){appliedCoupon=null;updateCartSummary();showDiscountMessage("تم استخدام كود الخصم من قبل. احذف الكود وجرّب كودًا آخر.","error");return;}
        if(error.message==="COUPON_INVALID"||error.message==="COUPON_NOT_YOURS"){appliedCoupon=null;updateCartSummary();showDiscountMessage("كود الخصم لم يعد صالحًا لهذا الطلب.","error");return;}
        if(String(error.message||"").startsWith("SALES_DISABLED:")){toast("بيع منتج في السلة اتوقف حاليًا، شيله أو كلّم المتجر.","error");return;}
        if(String(error.message||"").startsWith("OUT_OF_STOCK:")){const p=String(error.message).split(":");toast(`الكمية المطلوبة من ${p[1]} غير متوفرة. المتاح: ${p[2]} قطعة`,"error");return;}
        if(String(error?.code||"").includes("permission-denied") || String(error?.message||"").includes("permission")){
            toast("الطلب مرفوض من إعدادات المتجر. جرّب الدفع عند الاستلام أو كلّم المتجر.","error");
            return;
        }
        toast("تعذر إرسال الطلب","error");
    }
};

/* ================= ADS ================= */

function subscribeAds(){

    const adsRef =
        collection(db,"ads");

    onSnapshot(
        adsRef,
        snapshot=>{

            const ads = [];

            snapshot.forEach(item=>{

                const data = item.data();

                if(data.active === false)
                    return;

                ads.push({
                    id:item.id,
                    ...data
                });

            });

            ads.sort(
                (a,b)=>
                    Number(b.priority||0) -
                    Number(a.priority||0)
            );

            renderAds(ads);

        },
        error=>{

            console.error(error);

            document.getElementById("adsContainer")
                .innerHTML = `
                    <div class="empty">
                        <i class="fa-solid fa-bullhorn"></i>
                        <p>لا توجد إعلانات حاليًا</p>
                    </div>
                `;

        }
    );

}


function safeAdHref(raw){
    const value = String(raw || "").trim();
    if (/^https?:\/\//i.test(value)) return value;
    if (/^#[A-Za-z][\w-]*$/.test(value)) return value;
    return "";
}

window.scrollAds = function(direction){
    const track = document.getElementById("adsContainer");
    if(!track) return;
    const amount = Math.max(260, Math.round(track.clientWidth * 0.78));
    track.scrollBy({left: -Number(direction || 1) * amount, behavior:"smooth"});
};

function noorCompanyAdLive(ad){
    if(!ad||ad.kind!=="companyAd"||ad.active===false) return false;
    const now=Date.now();
    const start=ad.startDate?Date.parse(ad.startDate+"T00:00:00"):0;
    const end=ad.endDate?Date.parse(ad.endDate+"T23:59:59"):0;
    if(start&&now<start) return false;
    if(end&&now>end) return false;
    return true;
}
function noorCountCompanyAd(id,field){
    try{
        const key="noor_ad_"+field+"_"+id;
        if(field==="views"){ if(sessionStorage.getItem(key)) return; sessionStorage.setItem(key,"1"); }
        updateDoc(doc(db,"ads",id),{[field]:increment(1)}).catch(()=>{});
    }catch(_){}
}
window.noorCompanyAdClick=function(id){ noorCountCompanyAd(id,"clicks"); };
function renderCompanyAds(all){
    const live=(all||[]).filter(noorCompanyAdLive);
    [["companyAdsTop","top"],["companyAdsFeatured","featured"]].forEach(([elId,place])=>{
        const host=document.getElementById(elId); if(!host) return;
        const rows=live.filter(a=>(a.placement||"top")===place);
        host.hidden=!rows.length;
        host.innerHTML=rows.map(ad=>{
            const href=safeAdHref(ad.buttonLink);
            const img=ad.image?`<img decoding="async" loading="lazy" src="${escapeHTML(ad.image)}" alt="${escapeHTML(ad.title||ad.company||"إعلان")}">`:"";
            const body=`<div class="company-ad-body">${ad.company?`<div class="company-ad-company">${escapeHTML(ad.company)}</div>`:""}${ad.title?`<h3>${escapeHTML(ad.title)}</h3>`:""}${ad.message?`<p>${escapeHTML(ad.message)}</p>`:""}${href?`<span class="company-ad-btn">${escapeHTML(ad.buttonText||"اعرف المزيد")}</span>`:""}</div>`;
            const inner=`<span class="company-ad-label">إعلان</span>${img}${body}`;
            return `<article class="company-ad">${href?`<a href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer sponsored" onclick="noorCompanyAdClick('${escapeHTML(ad.id)}')">${inner}</a>`:inner}</article>`;
        }).join("");
        rows.forEach(ad=>noorCountCompanyAd(ad.id,"views"));
    });
}
function renderAds(ads){
    try{ renderCompanyAds(ads); }catch(_){}
    ads=ads.filter(a=>a.kind!=="companyAd");
    if(!noorFeatureOn("ads")){ try{ const sec=document.getElementById("adsSection"); if(sec) sec.remove(); }catch(_){} return; }
    window.noorRememberStoreOffers?.(ads);
    ads=ads.filter(a=>a.kind!=="offerCollection"||(a.active===true&&Array.isArray(a.productIds)&&a.productIds.length));
    const container = document.getElementById("adsContainer");
    if(!container) return;
    if(!ads.length){
        container.innerHTML = `<div class="empty ads-empty"><i class="fa-solid fa-bullhorn"></i><p>لا توجد إعلانات حاليًا</p></div>`;
        return;
    }

    container.innerHTML = ads.map(ad=>{
        if(ad.kind==="offerCollection"){ const cov=String(ad.coverImage||""); if(cov){ return `<article class="ad-card ad-card--wide noor-offer-ad noor-offer-ad--cover" style="--ad-color-one:#8c2220;--ad-color-two:#bd6436"><a class="ad-poster-link" href="#noor-offer" data-noor-offer="${noorAttr(ad.id)}" aria-label="${noorAttr(ad.title||"مجموعة عروض")}"><img decoding="async" loading="lazy" class="ad-image" src="${escapeHTML(cov)}" alt="${escapeHTML(ad.title||"مجموعة عروض")}" style="object-fit:cover"></a></article>`; } return `<article class="ad-card ad-card--wide has-ad-copy noor-offer-ad" style="--ad-color-one:#8c2220;--ad-color-two:#bd6436"><a class="ad-poster-link" href="#noor-offer" data-noor-offer="${noorAttr(ad.id)}" aria-label="${noorAttr(ad.title||"مجموعة عروض")}"><div class="ad-image ad-image-fallback"></div><div class="ad-content"><small><i class="fa-solid fa-tags"></i> مجموعة عروض</small><h3>${escapeHTML(ad.title||"مجموعة عروض")}</h3><span class="ad-btn">عرض المنتجات <i class="fa-solid fa-arrow-left"></i></span></div></a></article>`; }
        const layout = ["wide","square","portrait"].includes(ad.layout) ? ad.layout : "wide";
        const imageFit = ad.imageFit === "cover" ? "cover" : "contain";
        const showText = ad.showText !== false;
        const effect = ["aurora","glow","pulse","shimmer","none"].includes(ad.effect) ? ad.effect : "none";
        const speed = ["slow","normal","fast"].includes(ad.speed) ? ad.speed : "normal";
        const href = safeAdHref(ad.buttonLink);
        const external = /^https?:\/\//i.test(href);
        const image = ad.image ? `<img decoding="async" loading="lazy" class="ad-image" src="${escapeHTML(ad.image)}" alt="${escapeHTML(ad.title || "إعلان متجر النور")}" style="object-fit:${imageFit}">` : `<div class="ad-image ad-image-fallback"></div>`;
        const text = showText && (ad.title || ad.message || ad.buttonText) ? `<div class="ad-content"><small><i class="fa-solid fa-bullhorn"></i> إعلان متجر النور</small>${ad.title ? `<h3>${escapeHTML(ad.title)}</h3>` : ""}${ad.message ? `<p>${escapeHTML(ad.message)}</p>` : ""}${href && ad.buttonText ? `<span class="ad-btn">${escapeHTML(ad.buttonText)} <i class="fa-solid fa-arrow-left"></i></span>` : ""}</div>` : "";
        const open = href ? `<a class="ad-poster-link" href="${escapeHTML(href)}" ${external ? 'target="_blank" rel="noopener noreferrer"' : ""} aria-label="${escapeHTML(ad.title || "عرض متجر النور")}">` : `<div class="ad-poster-link" aria-label="${escapeHTML(ad.title || "إعلان متجر النور")}">`;
        const close = href ? "</a>" : "</div>";
        return `<article class="ad-card ad-card--${layout} ad-effect--${effect} ad-speed--${speed} ${showText ? "has-ad-copy" : "image-only"}" style="--ad-color-one:${escapeHTML(ad.color1 || "#f97316")};--ad-color-two:${escapeHTML(ad.color2 || "#f59e0b")}">${open}${image}${text}${close}</article>`;
    }).join("");
}


/* ================= CHAT ENHANCED (TEXT, IMAGES, STICKERS) ================= */

/* دردشة واحدة مدمجة: صفحة كاملة داخل خدمة العملاء، بلا تبويبات وبلا نافذة عائمة */
let noorMergedChatOpen = false;
function noorDetachMergedChat(){
    const win=document.getElementById("chatWindow");
    noorMergedChatOpen=false;
    if(win){
        win.classList.remove("open","noor-chat-fullpage","noor-inline-chat","chat-public-mode");
        if(win.parentElement!==document.body) document.body.appendChild(win);
    }
    const picker=document.getElementById("stickerPicker");
    if(picker) picker.classList.remove("show");
}
window.noorDetachMergedChat=noorDetachMergedChat;
function noorMountMergedChat(host){
    const win=document.getElementById("chatWindow");
    if(!win||!host) return false;
    /* v380: القواعد بترفض قراءة customers/{id}/messages من غير جلسة،
       فالمحادثة كانت بتفتح فاضية والعميل ما يشوفش ردود المتجر خالص.
       نضمن جلسة الزائر مرة واحدة قبل أي اشتراك أو تحميل. */
    /* v424: النافذة تتركب وتظهر الأول، والجلسة تكمل وراها */
    host.appendChild(win); win.classList.add("open","noor-chat-fullpage"); win.classList.remove("chat-public-mode"); noorMergedChatOpen=true;
    try{
        if(!auth.currentUser && typeof noorEnsureGuestSession==="function"){
            const box=document.getElementById("chatMessages");
            if(box&&!box.children.length) box.innerHTML='<div class="notification-empty">جاري فتح المحادثة…</div>';
            if(!window.__noorChatSessionPromise){
                window.__noorChatSessionPromise = noorEnsureGuestSession().then(function(u){
                    window.__noorChatSessionPromise = null;
                    if(u){ try{ noorCustomerChatLoaded = false; noorMountMergedChat(host); }catch(_){} }
                    else {
                        try{
                            const box=document.getElementById("chatMessages");
                            if(box) box.innerHTML='<div class="notification-empty">تعذر فتح المحادثة دلوقتي. حدّث الصفحة وجرّب تاني.</div>';
                        }catch(_){}
                    }
                    return u;
                }).catch(function(){ window.__noorChatSessionPromise = null; return null; });
            }
            return true;
        }
    }catch(_){}
    host.appendChild(win);
    win.classList.add("open","noor-chat-fullpage");
    win.classList.remove("chat-public-mode");
    noorMergedChatOpen=true;
    if(customer && !noorCustomerChatLoaded){ subscribeChat(); noorCustomerChatLoaded=true; }
    markAdminMessagesRead();
    if(typeof noorAssistantOpen==="function") noorAssistantOpen();
    renderMergedChatMessages();
    try{ noorSyncSoundButtons(); setTimeout(noorChatScrollRestore,80); }catch(e){}
    setTimeout(()=>{ try{ document.getElementById("chatInput")?.focus({preventScroll:true}); }catch(_){} },250);
    return true;
}
window.openChat = function(){
    if(!noorSettingOn("customerChatEnabled")){toast("دردشة خدمة العملاء متوقفة حاليًا في هذا المتجر","error");return;}
    if(!ensureCustomer()) return;

    if(noorChatPageMode){
        /* رابط ?view=chat: نفس الدردشة المدمجة بصفحة كاملة */
        noorMountMergedChat(document.body);
        return;
    }
    if(typeof window.noorOpenService==="function") window.noorOpenService();
    const body=document.getElementById("noorServiceBody");
    if(!body) return;
    body.innerHTML='<div class="noor-service-chat-page" id="noorServiceChatPage"></div>';
    noorMountMergedChat(document.getElementById("noorServiceChatPage"));
    const page=document.getElementById("noorServicePage");
    if(page) page.classList.add("open");
    document.body.classList.add("noor-nav-page-open");
    try{ if(typeof noorNavSetActive==="function") noorNavSetActive("service"); }catch(_){}
};
window.noorBackToService=function(){
    noorDetachMergedChat();
    if(typeof noorRenderService==="function") noorRenderService();
};

window.openPublicChatRoom = function(){ window.openChat(); };
window.closePublicChatRoom = function(){
    const page=document.getElementById("publicChatPage");
    if(page){page.classList.remove("open");page.setAttribute("aria-hidden","true");}
    document.body.classList.remove("public-room-open");
    // Release the room's larger live queries after leaving; the compact 2-message dock stays active.
    noorPublicChatStopPresence();
    [
        ["publicChatUnsubscribe",()=>publicChatUnsubscribe=null],
        ["publicChatVerifiedUnsubscribe",()=>publicChatVerifiedUnsubscribe=null],
        ["publicChatReactionUnsubscribe",()=>publicChatReactionUnsubscribe=null],
        ["publicChatProfilesUnsubscribe",()=>publicChatProfilesUnsubscribe=null],
        ["publicChatPresenceUnsubscribe",()=>publicChatPresenceUnsubscribe=null],
        ["publicChatModerationUnsubscribe",()=>publicChatModerationUnsubscribe=null],
        ["publicChatNotifUnsubscribe",()=>publicChatNotifUnsubscribe=null]
    ].forEach(([key,reset])=>{try{const unsub=({publicChatUnsubscribe,publicChatVerifiedUnsubscribe,publicChatReactionUnsubscribe,publicChatProfilesUnsubscribe,publicChatPresenceUnsubscribe,publicChatModerationUnsubscribe,publicChatNotifUnsubscribe})[key];if(unsub)unsub();}catch(e){}reset();});
    if(publicChatEditExpiryTimer){clearTimeout(publicChatEditExpiryTimer);publicChatEditExpiryTimer=null;}
};
window.handlePublicRoomKey = function(event){
    if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();window.sendPublicRoomMessage();}
};


window.closeChat = function(){
    const page=document.getElementById("noorServicePage");
    const wasInService = !!(page && page.classList.contains("open") && !noorChatPageMode);
    noorDetachMergedChat();
    if(chatUnsubscribe){chatUnsubscribe();chatUnsubscribe=null;}
    noorCustomerChatLoaded=false;
    if(wasInService && typeof noorRenderService==="function") noorRenderService();
};


window.toggleStickerPicker = function(tab){
    const picker = document.getElementById("stickerPicker");
    if(!picker) return;
    const wanted=["emoji","stickers","gifs"].includes(tab)?tab:"stickers";
    const show=!(picker.classList.contains("show") && window.__noorPickerTab===wanted);
    if(show){ window.__noorPickerTab=wanted; noorRenderStickerPicker(); }
    picker.classList.toggle("show",show);
};


window.setCustomerChatMode=function(){
    /* توافق قديم فقط: مفيش أوضاع ولا تبويبات، الدردشة واحدة مدمجة */
    currentCustomerChatMode="merged";
    if(!noorMergedChatOpen) window.openChat();
};

const NOOR_CHAT_BADGE_STYLES = [
    {id:"blue",label:"أزرق موثّق"},
    {id:"sky",label:"سماوي"},
    {id:"red",label:"أحمر"},
    {id:"gold",label:"ذهبي"},
    {id:"purple",label:"بنفسجي نجمة"},
    {id:"rainbow",label:"متدرّج"},
    {id:"cyan",label:"فيروزي"},
    {id:"dark",label:"فضي داكن"}
];
function noorNormalizeChatBadgeStyle(style){
    const value=String(style||"").trim().toLowerCase();
    return NOOR_CHAT_BADGE_STYLES.some(x=>x.id===value)?value:"blue";
}
function noorChatBadgeMarkup(style,kind="member",label=""){
    const chosen=noorNormalizeChatBadgeStyle(style);
    const sealPoints="50,3 59,16 74,8 75,25 92,25 84,41 97,50 84,59 92,75 75,75 74,92 59,84 50,97 41,84 26,92 25,75 8,75 16,59 3,50 16,41 8,25 25,25 26,8 41,16";
    const starPath="M50 3 L61 34 L94 22 L72 50 L96 75 L63 67 L50 97 L37 67 L4 75 L28 50 L6 22 L39 34 Z";
    const shape=(chosen==="purple"||chosen==="rainbow"||chosen==="dark")?`<path d="${starPath}" fill="currentColor"/>`:`<polygon points="${sealPoints}" fill="currentColor"/>`;
    const glyph=(chosen==="purple"||chosen==="rainbow")
      ? '<path d="M50 21 L57 42 L79 43 L62 56 L68 78 L50 65 L32 78 L38 56 L21 43 L43 42 Z" fill="white" stroke="rgba(255,255,255,.7)" stroke-width="2" stroke-linejoin="round"/>'
      : '<path d="M31 51 L44 64 L70 36" fill="none" stroke="white" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>';
    const title=kind==="admin"?"شارة الإدارة الرسمية":"شارة عضو موثّق";
    return `<span class="noor-verified-badge ${chosen} ${kind}" title="${title}" aria-label="${title}"><span class="noor-verified-seal-spin"><svg viewBox="0 0 100 100" aria-hidden="true">${shape}</svg></span><span class="noor-verified-seal-core"><svg viewBox="0 0 100 100" aria-hidden="true">${glyph}</svg></span></span>${label?`<span class="noor-verified-badge-label">${label}</span>`:""}`;
}

function publicChatTime(value){
    try{return value?.toDate?value.toDate().toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"}):"";}catch(e){return "";}
}
function publicChatSortTime(value){
    try{return value?.toDate?value.toDate().getTime():(value instanceof Date?value.getTime():Date.parse(value||"")||0);}catch(e){return 0;}
}
function renderPublicChatDock(messages){
    if(!noorFeatureOn("publicChat")){ try{ document.querySelectorAll(".public-chat-dock,.public-chat-widget").forEach(function(n){ n.remove(); }); }catch(_){} return; }
    const lines=document.getElementById("publicChatDockLines");
    if(!lines) return;
    if(!messages.length){
        lines.innerHTML='<span class="public-chat-dock-empty">ابدأوا أول محادثة بين أعضاء المتجر 💬</span>';
        return;
    }
    lines.innerHTML=messages.slice(-2).map(m=>{
        const profile=m.customerId?publicChatProfiles.get(String(m.customerId)):null;
        const name=m.sender==="admin"?"الإدارة":(profile?.displayName||m.customerName||"عضو");
        const text=String(m.text||m.attachment?.name||"").replace(/\s+/g," ").trim();
        const memberBadge=publicChatVerifiedMembers.get(String(m.customerId||""));
        const mark=(m.sender==="admin"&&m.adminVerified===true)?noorChatBadgeMarkup(m.adminBadgeStyle||publicChatAdminBadgeStyle,"admin"):((memberBadge?.verified===true)?noorChatBadgeMarkup(memberBadge.badgeStyle||"blue","member"):"");
        return `<span class="public-chat-dock-line"><strong>${escapeHTML(name)}${mark}:</strong> ${escapeHTML(text)}</span>`;
    }).join("");
}
function publicChatCanEditMessage(message){
    if(!message || message.sender!="customer" || !customer?.id || message.customerId!==customer.id) return false;
    const created=publicChatSortTime(message.createdAt);
    const age=Date.now()-created;
    return created>0 && age>=0 && age<=PUBLIC_CHAT_EDIT_WINDOW_MS;
}
function publicChatVerifiedBadge(message){
    if(message?.sender==="admin"&&message.adminVerified===true) return noorChatBadgeMarkup(message.adminBadgeStyle||publicChatAdminBadgeStyle,"admin");
    const member=message?.customerId?publicChatVerifiedMembers.get(String(message.customerId)):null;
    if(member?.verified===true) return noorChatBadgeMarkup(member.badgeStyle||"blue","member");
    return "";
}
function renderPublicChatMessages(messages){
    messages=(Array.isArray(messages)?messages:[]).filter(m=>m && m.deleted!==true);
    const legacy=document.getElementById("publicChatMessages");
    const room=document.getElementById("publicRoomMessages");
    renderPublicChatDock(messages);
    const html=messages.length?messages.map(m=>{
        const mine=m.sender==="customer"&&m.customerId===customer?.id;
        const isAdmin=m.sender==="admin";
        const name=isAdmin?"إدارة متجر النور":(m.customerName||"عضو");
        const canEdit=publicChatCanEditMessage(m);
        const safeId=JSON.stringify(String(m.id||""));
        const actions=canEdit?`<div class="public-chat-message-actions"><button class="edit" type="button" onclick='editOwnPublicChatMessage(${safeId})'><i class="fa-solid fa-pen"></i> تعديل</button><button class="delete" type="button" onclick='deleteOwnPublicChatMessage(${safeId},this)'><i class="fa-solid fa-trash"></i> حذف</button></div>`:"";
        return `<div class="public-chat-line ${mine?"mine":""}" data-message-id="${escapeHTML(m.id||"")}"><div class="public-chat-name">${escapeHTML(name)}${publicChatVerifiedBadge(m)}</div><div class="public-chat-text">${escapeHTML(m.text||"")}${m.edited?'<span class="public-chat-edited">(تم التعديل)</span>':""}</div><time>${publicChatTime(m.createdAt)}</time>${actions}</div>`;
    }).join(""):'<div class="public-room-empty"><i class="fa-regular fa-comments"></i><strong>لسه مفيش رسائل</strong><span>ابدأ أول محادثة وحيّي أعضاء المتجر 💬</span></div>';
    if(legacy) legacy.innerHTML=html;
    if(room){
        const wasNearBottom=room.scrollHeight-room.clientHeight-room.scrollTop<110;
        room.innerHTML=html;
        if(wasNearBottom||document.getElementById("publicChatPage")?.classList.contains("open")) room.scrollTop=room.scrollHeight;
    }
    if(publicChatEditExpiryTimer) clearTimeout(publicChatEditExpiryTimer);
    const expiries=messages.filter(publicChatCanEditMessage).map(m=>PUBLIC_CHAT_EDIT_WINDOW_MS-(Date.now()-publicChatSortTime(m.createdAt))).filter(v=>v>0);
    if(expiries.length) publicChatEditExpiryTimer=setTimeout(()=>renderPublicChatMessages(window.__noorPublicChatLatestMessages||[]),Math.min(...expiries)+80);
}
window.editOwnPublicChatMessage=async function(id){
    if(!ensureCustomer()) return;
    try{
        const ref=doc(db,"publicChatMessages",String(id));
        const snap=await getDoc(ref);
        if(!snap.exists()) return toast("الرسالة غير موجودة","error");
        const data=snap.data();
        const age=Date.now()-publicChatSortTime(data.createdAt);
        if(data.sender!=="customer"||data.customerId!==customer.id) return toast("يمكنك تعديل رسائلك أنت فقط","error");
        if(age<0||age>PUBLIC_CHAT_EDIT_WINDOW_MS) return toast("انتهت مهلة تعديل الرسالة (دقيقتان)","error");
        const edited=prompt("عدّل رسالتك:",String(data.text||""));
        if(edited===null) return;
        const next=String(edited).trim().slice(0,500);
        if(!next) return toast("لا يمكن حفظ رسالة فارغة","error");
        await updateDoc(ref,{text:next,edited:true,editedAt:serverTimestamp()});
        toast("تم تعديل رسالتك");
    }catch(error){console.error("Edit public message:",error);toast("تعذر تعديل الرسالة. حاول مرة أخرى بعد شوية.","error");}
};
window.deleteOwnPublicChatMessage=async function(id,source){
    if(!ensureCustomer()) return;
    if(!confirm("هل تريد حذف رسالتك من المحادثة العامة؟")) return;
    try{
        const ref=doc(db,"publicChatMessages",String(id));
        let data=(window.__noorPublicChatLatestMessages||[]).find(m=>String(m.id)===String(id))||null;
        if(!data){
            const snap=await getDoc(ref);
            if(!snap.exists()) return toast("الرسالة غير موجودة","error");
            data=snap.data();
        }
        const age=Date.now()-publicChatSortTime(data.createdAt);
        if(data.sender!=="customer"||data.customerId!==customer.id) return toast("يمكنك حذف رسائلك أنت فقط","error");
        if(age<0||age>PUBLIC_CHAT_EDIT_WINDOW_MS) return toast("انتهت مهلة حذف الرسالة (دقيقتان)","error");
        try{ window.noorDeleteFly(source); }catch(_){}
        try{
            await deleteDoc(ref);
        }catch(hardError){
            /* بعض قواعد Firestore تمنع delete وتسمح update: نخفيها من الطرفين بدل فشل الحذف */
            try{
                await updateDoc(ref,{deleted:true,deletedAt:serverTimestamp(),deletedBy:"customer",text:""});
            }catch(_){
                await updateDoc(ref,{deleted:true});
            }
            window.__noorPublicChatLatestMessages=(window.__noorPublicChatLatestMessages||[]).filter(m=>String(m.id)!==String(id));
            renderPublicChatMessages(window.__noorPublicChatLatestMessages);
        }
        toast("تم حذف رسالتك");
    }catch(error){console.error("Delete public message:",error);toast(noorDeleteErrorText(error),"error");}
};

/* ===== الشات: مستمع بيموت بعد خطأ صلاحيات/انقطاع لازم يرجع لوحده بدل ما يحتاج ريفريش ===== */
function noorChatRetrySchedule(kind){
  try{
    window.__noorChatRetry=window.__noorChatRetry||{};
    const n=(window.__noorChatRetry[kind]||0)+1;
    window.__noorChatRetry[kind]=n;
    if(n>6) return;
    setTimeout(function(){
      try{
        if(kind==="public"){
          publicChatUnsubscribe=null;
          if(typeof subscribePublicChat==="function") subscribePublicChat();
        }
      }catch(_){}
    }, Math.min(20000, 3000*n));
  }catch(_){}
}
window.noorChatRetrySchedule=noorChatRetrySchedule;
function subscribePublicChat(){
    // One persistent listener feeds the room, compact dock, and verified-member badges.
    if(!publicChatUnsubscribe){
        publicChatUnsubscribe=onSnapshot(query(collection(db,"publicChatMessages"),orderBy("createdAt","desc"),limit(250)),snapshot=>{
            const messages=snapshot.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>publicChatSortTime(a.createdAt)-publicChatSortTime(b.createdAt));
            window.__noorPublicChatLatestMessages=messages;
            renderPublicChatMessages(messages);
        },error=>{
            console.error("Public chat listener:",error);
            publicChatUnsubscribe=null; noorChatRetrySchedule("public");
            const box=document.getElementById("publicChatMessages");
            const lines=document.getElementById("publicChatDockLines");
            if(box)box.innerHTML='<div class="notification-empty">تعذر تحميل المحادثة العامة. حاول مرة أخرى بعد شوية.</div>';
            if(lines)lines.innerHTML='<span class="public-chat-dock-empty">تعذر تحميل الرسائل حاليًا</span>';
        });
    }
    if(!publicChatVerifiedUnsubscribe){
        publicChatVerifiedUnsubscribe=onSnapshot(collection(db,"publicChatVerifiedMembers"),snapshot=>{
            publicChatVerifiedMembers=new Map(snapshot.docs.filter(d=>d.data()?.verified===true).map(d=>[d.id,{id:d.id,...d.data()}]));
            // Refresh visible bubbles when the administrator grants/revokes or restyles a badge.
            renderPublicChatMessages(window.__noorPublicChatLatestMessages||[]);
        },error=>console.warn("Verified members listener:",error));
    }
}
async function sendPublicChatMessage(){
    if(!ensureCustomer()||!await verifyCustomerAllowed()) return;
    if(!publicChatEnabled){toast("المحادثة العامة متوقفة حاليًا من إدارة المتجر","error");updatePublicChatAvailability();return;}
    const input=document.getElementById("chatInput");
    const text=String(input?.value||"").trim().slice(0,500);
    if(!text) return;
    input.value="";
    try{const chatRef=await addDoc(collection(db,"publicChatMessages"),{sender:"customer",customerId:customer.id,customerName:customer.name||"عميل",text,senderDeviceHash:await noorPushDeviceHash(),createdAt:serverTimestamp()});noorInstantNotify("chat",chatRef.id);}
    catch(error){console.error(error);toast("تعذر إرسال الرسالة العامة. حاول مرة أخرى بعد شوية.","error");}
}

window.sendPublicRoomMessage = async function(){if(!noorFeatureOn("publicChat")){ try{toast("المحادثة العامة اتقفلت. استخدم مساعد المتجر.","error");}catch(_){} return;}
    if(!ensureCustomer()||!await verifyCustomerAllowed()) return;
    const input=document.getElementById("publicRoomInput");
    const text=String(input?.value||"").trim().slice(0,500);
    if(!text) return;
    try{
        // Re-check the latest shared setting before each send so a just-paused room stops immediately.
        const settingsSnapshot=await getDoc(doc(db,"settings","store"));
        publicChatEnabled=!settingsSnapshot.exists()||settingsSnapshot.data().publicChatEnabled!==false;
        updatePublicChatAvailability();
        if(!publicChatEnabled){toast("المحادثة العامة متوقفة حاليًا من إدارة المتجر","error");return;}
        const chatRef=await addDoc(collection(db,"publicChatMessages"),{sender:"customer",customerId:customer.id,customerName:customer.name||"عضو",text,senderDeviceHash:await noorPushDeviceHash(),createdAt:serverTimestamp()});noorInstantNotify("chat",chatRef.id);
        input.value="";
    }catch(error){console.error(error);toast("تعذر التحقق من حالة المحادثة أو إرسال الرسالة. راجع اتصال الإنترنت وحاول مرة أخرى.","error");}
};

function subscribeChat(){

    if(!customer) return;
    /* v376: بعد إعادة تحميل الصفحة الجلسة المجهولة بتكون لسه ما اتعملتش،
       فاستعلام المحادثة بيرجع فاضي والعميل يحس إن رسائله اتمسحت.
       نضمن الجلسة الأول، وبعدها نعيد الاشتراك مرة واحدة. */

    if(customer.authProvider!=="anonymous") try{ noorEnsureChatCustomerDoc(customer).catch(function(){}); }catch(_){}

    if(chatUnsubscribe)
        chatUnsubscribe();

    const messagesRef = noorChatMsgsCol(customer.id);

    const messagesQuery =
        query(
            messagesRef,
            orderBy("createdAt","desc"),
            limit(100)
        );

    /* لو الـSDK ما وصّلش المحادثة في 3 ثواني (زائر بدون توكن)، بنقراها من REST ونرسمها */
    window.__noorChatRendered = false;
    if(NOOR_GUEST_REST){
        setTimeout(function(){
            try{
                if(window.__noorChatRendered) return;
                noorRestMessagesRead(customer.id,100).then(function(msgs){
                    if(window.__noorChatRendered) return;
                    window.__noorChatRendered=true;
                    renderMessages(msgs);
                    try{ noorAutoAnswerFromSnapshot(msgs); }catch(_){}
                }).catch(function(e){ console.warn('chat history REST failed', e&&e.message); });
            }catch(_){}
        }, 3000);
    }
    chatUnsubscribe =
        onSnapshot(
            messagesQuery,
            snapshot=>{

                window.__noorChatRendered = true;
                const msgs=snapshot.docs.map(d=>({id:d.id,...d.data()})).reverse();
                renderMessages(msgs);
                try{ noorAutoAnswerFromSnapshot(msgs); }catch(e){}
                const synthetic=msgs.filter(m=>m.deleted!==true && m.sender==="admin").slice(-20).map(m=>({id:"chat_"+m.id,title:"رسالة جديدة من متجر النور",message:m.text||(m.type==="image"?"أرسل لك صورة":"أرسل لك محتوى جديد"),createdAt:m.createdAt,readByCustomer:m.readByCustomer===true,syntheticChat:true}));
                mergeNotifications(synthetic);

            },
            error=>{

                console.error(error);

            }
        );

}


/* خط رسائل واحد مدمج: العميل + المساعد الذكي (محلي) + المتجر (Firestore)،
   مرتب زمنيًا، والمرسل مميز بعنوان صغير. العميل لا يختار أي شات. */
window.__noorStoreMsgs = window.__noorStoreMsgs || [];
window.__noorAssistantMsgs = window.__noorAssistantMsgs || [];
function noorChatMsgTimeMs(message){
    try{
        if(message._ts) return Number(message._ts)||0;
        if(message.createdAt?.toDate) return message.createdAt.toDate().getTime();
        if(message.createdAt?.toMillis) return message.createdAt.toMillis();
        if(message.ts) return Number(message.ts)||0;
        if(message.createdAt) return new Date(message.createdAt).getTime()||0;
    }catch(e){}
    return 0;
}
function noorMergedChatItems(){
    const store=(window.__noorStoreMsgs||[]).filter(m=>m && m.deleted!==true).map(m=>Object.assign({},m,{
        _kind: m.sender==="admin" ? "store" : (m.auto===true ? "assistant" : "customer"),
        _ts: noorChatMsgTimeMs(m)
    }));
    const assistant=(window.__noorAssistantMsgs||[])
        .filter(m=>m && m.who==="bot" && typeof m.text==="string")
        .map(m=>({
            id:"asst_"+m.id, _kind:"assistant", _local:true, type:"text", text:m.text,
            link:m.link||null, action:m.action||null, products:m.products||null, chips:m.chips||null, _ts:Number(m.ts)||0
        }))
        /* رد مساعد محلي ونسخته القديمة المكتوبة في Firestore لا يظهران مرتين */
        .filter(m=>!store.some(x=>x._kind==="assistant" && String(x.text||"").trim()===String(m.text||"").trim()
            && Math.abs((x._ts||0)-(m._ts||0))<300000));
    return store.concat(assistant).sort((a,b)=>{
        const d=(a._ts||0)-(b._ts||0);
        if(d) return d;
        const rank={customer:0,assistant:1,store:2};
        return (rank[a._kind]||0)-(rank[b._kind]||0);
    });
}
function renderMessages(messages){
    window.__noorStoreMsgs = Array.isArray(messages) ? messages : [];
    window.__noorChatMsgs = window.__noorStoreMsgs;
    unreadChatCount=window.__noorStoreMsgs.filter(m=>m.deleted!==true && m.sender==="admin" && m.readByCustomer!==true).length;
    updateChatUnreadUI();
    /* الدردشة مفتوحة: رسالة المتجر الجديدة مقروءة فورًا، بلا إشعار فوقها */
    if(unreadChatCount && noorChatIsOpen()){
        unreadChatCount=0; updateChatUnreadUI();
        try{ markAdminMessagesRead(); }catch(e){}
    }
    renderMergedChatMessages();
}
/* رياكت المساعد على رسالة العميل: محلي فقط، مرة واحدة لكل رسالة، بلا كتابة Firestore */
function noorAssistantReactionsStore(){
    try{
        const raw=JSON.parse(localStorage.getItem("noor_assistant_reactions")||"{}");
        return {byId:(raw&&raw.byId)||{}, pending:Array.isArray(raw&&raw.pending)?raw.pending:[]};
    }catch(e){ return {byId:{},pending:[]}; }
}
function noorAssistantReactionsSave(store){
    try{
        const byId={}; Object.keys(store.byId||{}).slice(-300).forEach(k=>{byId[k]=store.byId[k];});
        localStorage.setItem("noor_assistant_reactions",JSON.stringify({byId:byId,pending:(store.pending||[]).slice(-20)}));
    }catch(e){}
}
function noorAssistantReactionFor(message){
    if(!message||!message.id) return "";
    return noorAssistantReactionsStore().byId[String(message.id)]||"";
}
function noorAssistantBindPending(items){
    const store=noorAssistantReactionsStore();
    if(!store.pending.length) return;
    const now=Date.now(); let changed=false;
    store.pending=store.pending.filter(pend=>{
        if(!pend||!pend.text||!pend.emoji||now-(pend.at||0)>86400000){ changed=true; return false; }
        const candidates=(items||[]).filter(m=>m._kind==="customer"&&m.id&&!store.byId[String(m.id)]
            && String(m.text||"").trim()===String(pend.text).trim()
            && (!m._ts || Math.abs(m._ts-(pend.at||0))<600000));
        const match=candidates[candidates.length-1];
        if(match){ store.byId[String(match.id)]=pend.emoji; changed=true; return false; }
        return true;
    });
    if(changed) noorAssistantReactionsSave(store);
}
function noorAssistantReactToCustomer(text,emoji,sentAt){
    const clean=String(text||"").trim();
    if(!clean||!emoji) return;
    const store=noorAssistantReactionsStore();
    const at=Number(sentAt)||Date.now();
    const candidates=(window.__noorStoreMsgs||[]).map(m=>Object.assign({},m,{_ts:noorChatMsgTimeMs(m)}))
        .filter(m=>m.sender!=="admin"&&m.auto!==true&&m.id&&!store.byId[String(m.id)]
            && String(m.text||"").trim()===clean
            && (!m._ts || Math.abs(m._ts-at)<600000));
    const match=candidates[candidates.length-1];
    if(match) store.byId[String(match.id)]=emoji;
    else if(!store.pending.some(x=>x.text===clean&&x.emoji===emoji&&Math.abs((x.at||0)-at)<600000))
        store.pending.push({text:clean,emoji:emoji,at:at});
    noorAssistantReactionsSave(store);
    try{ renderMergedChatMessages(); }catch(e){}
}
function renderMergedChatMessages(){
    const container=document.getElementById("chatMessages");
    if(!container) return;
    const items=noorMergedChatItems();
    try{ noorAssistantBindPending(items); }catch(e){}
    try{ window.__noorWaWasNearBottom = (container.scrollHeight - container.scrollTop - container.clientHeight) < 160; }catch(e){ window.__noorWaWasNearBottom = true; }
    if(!items.length){
        container.innerHTML = `<div class="empty" style="padding:30px 10px"><i class="fa-regular fa-comments"></i><p>أهلاً ${escapeHTML((customer&&customer.name)||"بيك")} 👋<br>اكتب رسالتك، المساعد هيرد عليك فورًا والمتجر هيكمل معاك هنا.</p></div>`;
        return;
    }
    let lastDayKey="";
    container.innerHTML = items.map(message=>{
        const kind=message._kind||"customer";
        const isUser=kind==="customer";
        const senderLabel=isUser ? escapeHTML(message.customerName||"أنت") : (kind==="assistant" ? "المساعد" : "المتجر");
        const ts=message._ts||0;
        const time=ts ? new Date(ts).toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"}) : "";
        let contentHTML="";
        if(message.type==="image"){
            contentHTML=`<div class="chat-media-wrap"><img decoding="async" src="${escapeHTML(message.mediaUrl)}" class="chat-img-msg" onerror="noorChatImgFail(this)" onclick="window.open(this.src, '_blank', 'noopener,noreferrer')"><a class="download-btn" href="${escapeHTML(message.mediaUrl)}" download="noor-chat-image"><i class="fa-solid fa-download"></i> تحميل الصورة</a></div>`;
        }else if(message.type==="sticker"){
            contentHTML=noorStickerMarkup(message);
        }else if(message.type==="voice"){
            contentHTML=`<div>رسالة صوتية</div>`;
        }else if(message.type==="product"){
            const pImg=message.image||message.imageUrl||"";
            contentHTML=`<div class="noor-chat-prod">${pImg?`<img decoding="async" src="${escapeHTML(pImg)}" alt="" onerror="noorChatImgFail(this)">`:""}<div class="noor-chat-prod-info"><strong>${escapeHTML(message.name||message.text||"منتج")}</strong>${Number(message.price)>0?`<span>${Number(message.price).toLocaleString("ar-EG")} جنيه</span>`:""}</div><button type="button" class="noor-chat-prod-btn" onclick="noorOpenChatProduct('${escapeHTML(String(message.productId||""))}')">عرض المنتج</button></div>`;
        }else if(message.type==="rating"){
            contentHTML=`<div>تقييم المحادثة: ${message.rating==="down"?"👎":"👍"}</div>`;
        }else{
            contentHTML=`<div>${noorWaLinkify(message.text||"").replace(/\n/g,"<br>")}</div>`;
        }
        if(message.link && /^https:\/\//.test(message.link.href||"")){
            contentHTML+=`<a class="noor-merged-chat-link" href="${escapeHTML(message.link.href)}" target="_blank" rel="noopener">${escapeHTML(message.link.label||"افتح الرابط")}</a>`;
        }
        if(message.action==="handoff"){
            contentHTML+=`<button type="button" class="noor-merged-handoff" onclick="noorAssistantHandoffSend(this)">إرسال المحادثة لصاحب المتجر</button>`;
        }
        if(message.action==="open_camera"){
            contentHTML+=`<button type="button" class="noor-merged-handoff" onclick="noorVoiceCameraOpen('camera')">📷 افتح الكاميرا</button>`;
        }
        if(message.action==="open_voice"){
            contentHTML+=`<button type="button" class="noor-merged-handoff" onclick="noorVoiceCameraOpen('voice')">🎙️ محادثة صوتية</button>`;
        }
        if(Array.isArray(message.products)&&message.products.length){
            contentHTML+='<div class="noor-asst-cards">'+message.products.slice(0,4).map(function(pr){
                const pid=escapeHTML(String(pr.id||""));
                return '<div class="noor-chat-prod noor-asst-card">'
                  +(pr.image?'<img decoding="async" loading="lazy" src="'+escapeHTML(pr.image)+'" alt="" onerror="noorChatImgFail(this)">':"")
                  +'<div class="noor-chat-prod-info"><strong>'+escapeHTML(pr.name||"منتج")+'</strong>'
                  +(Number(pr.price)>0?'<span>'+Number(pr.price).toLocaleString("ar-EG-u-nu-latn")+' جنيه</span>':"")
                  +(Number(pr.stock)<=0?'<small class="noor-asst-out">خلصان حاليًا</small>':"")
                  +'</div><div class="noor-asst-card-btns">'
                  +'<button type="button" class="noor-chat-prod-btn" onclick="noorOpenChatProduct(\''+pid+'\')">عرض</button>'
                  +(Number(pr.stock)>0?'<button type="button" class="noor-chat-prod-btn add" onclick="noorChatAddProduct(\''+pid+'\')">أضف للسلة</button>':"")
                  +'</div></div>';
            }).join("")+'</div>';
        }
        if(Array.isArray(message.chips)&&message.chips.length){
            contentHTML+='<div class="noor-asst-chips">'+message.chips.slice(0,6).map(function(ch){
                return '<button type="button" onclick="noorSendQuickText(decodeURIComponent(\''+encodeURIComponent(String(ch.send||ch.label||""))+'\'))">'+escapeHTML(ch.label||ch.send||"")+'</button>';
            }).join("")+'</div>';
        }
        if(message.replyTo && (message.replyTo.text||message.replyTo.name)){
            contentHTML=`<div class="noor-wa-quote"><strong>${escapeHTML(message.replyTo.name||"رسالة")}</strong><span>${escapeHTML(String(message.replyTo.text||"").slice(0,140))}</span></div>`+contentHTML;
        }
        const dayKey=ts?new Date(ts).toDateString():"";
        let dayLabel="";
        if(dayKey && dayKey!==lastDayKey){
            lastDayKey=dayKey;
            const d=new Date(ts), today=new Date(), yest=new Date(); yest.setDate(today.getDate()-1);
            dayLabel=d.toDateString()===today.toDateString()?"اليوم":d.toDateString()===yest.toDateString()?"أمس":d.toLocaleDateString("ar-EG",{day:"numeric",month:"long"});
        }
        const canDelete=isUser && !!message.id && ts>0 && (Date.now()-ts)<(window.__noorDeleteWin||PRIVATE_CHAT_DELETE_WINDOW_MS);
        const delBtn=canDelete?`<button type="button" class="chat-msg-del" title="حذف الرسالة" aria-label="حذف الرسالة" onclick="deleteOwnCustomerChatMessage('${escapeHTML(String(message.id))}',this)"><i class="fa-solid fa-trash"></i></button>`:"";
        const noorCfg=window.__noorChat||{};
        const readTick=isUser && noorCfg.readReceipts && message.readByAdmin===true;
        const receipt=isUser?`<span class="noor-wa-ticks${readTick?" read":""}" title="${readTick?"تمت القراءة":"تم الإرسال"}">${readTick?"✓✓":"✓"}</span>`:"";
        const copyBtn=(message.type==="text"&&message.text)?`<button type="button" class="noor-msg-copy" title="نسخ" onclick="noorCopyMsg(this)" data-copy="${escapeHTML(message.text)}"><i class="fa-regular fa-copy"></i></button>`:"";
        const midArg=encodeURIComponent(String(message.id||""));
        const waActions=(!message._local&&message.id)?`<div class="noor-wa-actions"><button type="button" onclick="noorWaReply(decodeURIComponent('${midArg}'))">↩ رد</button><button type="button" onclick="noorWaReact(decodeURIComponent('${midArg}'))" aria-label="تفاعل">❤️</button></div>`:"";
        const reaction=message.customerReaction||noorWaLocalReaction(message.id);
        const reactionBadge=reaction?`<span class="noor-wa-reaction">${escapeHTML(reaction)}</span>`:"";
        const assistantReaction=isUser?noorAssistantReactionFor(message):"";
        const assistantReactionBadge=assistantReaction?`<span class="noor-wa-reaction assistant-reaction" title="تفاعل المساعد" aria-label="تفاعل المساعد ${escapeHTML(assistantReaction)}">${escapeHTML(assistantReaction)}</span>`:"";
        const cls=isUser?"user":(kind==="assistant"?"admin assistant":"admin store");
        return `${dayLabel?`<div class="chat-day">${escapeHTML(dayLabel)}</div>`:""}<div class="message ${cls}"><small class="message-sender">${senderLabel}</small>${delBtn}${copyBtn}${contentHTML}<span class="message-time">${time}${receipt}</span>${waActions}${reactionBadge}${assistantReactionBadge}</div>`;
    }).join("");
    try{
        const greet=document.getElementById("noorChatGreeting");
        if(greet) greet.style.display=items.length?"none":"";
    }catch(e){}
    try{ noorChatPrefsApply(); }catch(e){}
    try{ noorWaAfterRender(container); }catch(e){ container.scrollTop=container.scrollHeight; }
}
window.renderMergedChatMessages=renderMergedChatMessages;



window.noorSendQuickText=function(text){
    const inp=document.getElementById("chatInput");
    if(!inp||!text) return;
    inp.value=String(text);
    try{ sendMessage(); }catch(e){ console.warn("quick text",e); }
};
window.noorChatAddProduct=function(id){
    try{
        const ok=window.addToCart(id);
        if(ok!==false){ try{ noorPlaySound("send"); }catch(e){} toast("اتضاف للسلة ✅ اكتب «اطلبلي» في الدردشة نكمل الطلب"); }
    }catch(e){ toast("تعذر الإضافة دلوقتي","error"); }
};
/* بحث داخل المحادثة: يبرز الرسائل المطابقة ويخفي الباقي مؤقتًا */
window.noorToggleChatSearch=function(){
    let bar=document.getElementById("noorChatSearchBar");
    if(!bar){
        const win=document.getElementById("chatWindow"); if(!win) return;
        bar=document.createElement("div"); bar.id="noorChatSearchBar"; bar.className="noor-chat-search";
        bar.innerHTML='<input type="search" id="noorChatSearchInput" placeholder="ابحث في المحادثة... (Ctrl+K)" aria-label="ابحث في المحادثة" oninput="noorChatSearchDebounced(this.value)">'
          +'<select id="noorChatSearchSender" aria-label="تصفية البحث حسب المرسل" onchange="noorChatSearch(document.getElementById(\'noorChatSearchInput\').value)">'
          +'<option value="all">الكل</option><option value="customer">رسائلي</option><option value="assistant">المساعد</option><option value="store">المتجر</option></select>'
          +'<button type="button" aria-label="النتيجة السابقة" title="النتيجة السابقة" onclick="noorChatSearchNav(-1)">↑</button>'
          +'<button type="button" aria-label="النتيجة التالية" title="النتيجة التالية" onclick="noorChatSearchNav(1)">↓</button>'
          +'<span id="noorChatSearchCount" aria-live="polite"></span>'
          +'<button type="button" aria-label="إغلاق البحث" onclick="noorToggleChatSearch()">✕</button>';
        const msgs=document.getElementById("chatMessages");
        win.insertBefore(bar,msgs);
    }
    const show=!bar.classList.contains("show");
    bar.classList.toggle("show",show);
    if(show){ const inp=document.getElementById("noorChatSearchInput"); if(inp) inp.focus(); }
    else window.noorChatSearch("");
};
window.noorChatSearch=function(q){
    const query=String(q||"").trim();
    const normalized=(typeof noorChatSearchNorm==="function")?noorChatSearchNorm(query):query.toLowerCase();
    const senderEl=document.getElementById("noorChatSearchSender");
    const sender=senderEl?senderEl.value:"all";
    const container=document.getElementById("chatMessages"); if(!container) return;
    let hits=0;
    noorChatSearchIndex=-1;
    container.querySelectorAll(".message").forEach(function(el){
        const kind=el.classList.contains("user")?"customer":el.classList.contains("assistant")?"assistant":"store";
        const text=(typeof noorChatSearchNorm==="function")?noorChatSearchNorm(el.textContent):el.textContent.toLowerCase();
        const match=(!normalized||text.indexOf(normalized)!==-1)&&(sender==="all"||sender===kind);
        el.style.display=match?"":"none";
        el.classList.toggle("noor-search-hit",!!normalized&&match);
        el.classList.remove("noor-search-current");
        if(normalized&&match) hits++;
    });
    container.querySelectorAll(".chat-day").forEach(function(el){ el.style.display=normalized?"none":""; });
    const count=document.getElementById("noorChatSearchCount");
    if(count) count.textContent=normalized?(hits?hits+" نتيجة":"مفيش نتائج"):"";
};
/* حفظ مكان المحادثة واستعادته عند الرجوع لها */
function noorChatScrollSave(){
    const c=document.getElementById("chatMessages"); if(!c) return;
    try{ sessionStorage.setItem("noor_chat_scroll",String(c.scrollTop)); }catch(e){}
}
function noorChatScrollRestore(){
    const c=document.getElementById("chatMessages"); if(!c) return;
    try{
        const v=Number(sessionStorage.getItem("noor_chat_scroll")||0);
        if(v>0 && v<c.scrollHeight-c.clientHeight-160) c.scrollTop=v;
    }catch(e){}
}
window.noorChatScrollSave=noorChatScrollSave;
window.noorChatScrollRestore=noorChatScrollRestore;
/* ================= مرحلة 12: بحث موسع + اختصارات + مظهر + خط + تصدير =================
   إضافات فقط فوق الدردشة المدمجة الحالية: لا حذف لأي زر أو ميزة سابقة. */
function noorChatPrefs(){
    let prefs={theme:"dark",font:"md"};
    try{ const raw=JSON.parse(localStorage.getItem("noor_chat_prefs")||"{}"); if(raw&&typeof raw==="object") prefs=Object.assign(prefs,raw); }catch(e){}
    if(!["dark","light"].includes(prefs.theme)) prefs.theme="dark";
    if(!["sm","md","lg"].includes(prefs.font)) prefs.font="md";
    return prefs;
}
function noorChatPrefsSave(prefs){
    try{ localStorage.setItem("noor_chat_prefs",JSON.stringify(prefs)); }catch(e){}
    noorChatPrefsApply();
}
function noorChatPrefsApply(){
    const win=document.getElementById("chatWindow");
    if(!win) return;
    const prefs=noorChatPrefs();
    win.classList.toggle("noor-chat-light",prefs.theme==="light");
    win.classList.toggle("noor-chat-dark",prefs.theme!=="light");
    win.style.setProperty("--noor-chat-font",prefs.font==="sm"?"12.5px":prefs.font==="lg"?"16px":"14px");
    const themeBtn=document.getElementById("noorChatThemeBtn");
    if(themeBtn){
        themeBtn.setAttribute("aria-pressed",prefs.theme==="light"?"true":"false");
        themeBtn.title=prefs.theme==="light"?"الوضع الليلي للدردشة":"الوضع النهاري للدردشة";
        themeBtn.innerHTML='<i class="fa-solid '+(prefs.theme==="light"?"fa-moon":"fa-sun")+'"></i>';
    }
    const fontBtn=document.getElementById("noorChatFontBtn");
    if(fontBtn) fontBtn.title="حجم خط الدردشة: "+({sm:"صغير",md:"متوسط",lg:"كبير"}[prefs.font]);
}
window.noorToggleChatTheme=function(){
    const prefs=noorChatPrefs();
    prefs.theme=prefs.theme==="light"?"dark":"light";
    noorChatPrefsSave(prefs);
    try{ toast(prefs.theme==="light"?"الوضع النهاري للدردشة ☀️":"الوضع الليلي للدردشة 🌙"); }catch(e){}
};
window.noorCycleChatFont=function(step){
    const prefs=noorChatPrefs();
    const order=["sm","md","lg"];
    let idx=order.indexOf(prefs.font);
    idx=step ? Math.max(0,Math.min(2,idx+step)) : (idx+1)%3;
    prefs.font=order[idx];
    noorChatPrefsSave(prefs);
    try{ toast("حجم خط الدردشة: "+({sm:"صغير",md:"متوسط",lg:"كبير"}[prefs.font])); }catch(e){}
};
function noorChatExportText(){
    const items=(typeof noorMergedChatItems==="function")?noorMergedChatItems():[];
    const lines=["محادثة متجر النور","تم التصدير: "+new Date().toLocaleString("ar-EG"),""];
    items.forEach(function(m){
        const who=m._kind==="customer"?"أنت":m._kind==="assistant"?"المساعد":"المتجر";
        const time=m._ts?new Date(m._ts).toLocaleString("ar-EG"):"";
        let text=String(m.text||"").trim();
        if(m.type==="image") text="[صورة]";
        else if(m.type==="sticker") text="[ملصق]";
        else if(m.type==="voice") text="[رسالة صوتية]";
        else if(m.type==="product") text="[منتج] "+String(m.name||text||"");
        if(Array.isArray(m.products)&&m.products.length)
            text+=(text?"\n":"")+"منتجات مقترحة: "+m.products.map(function(p){return p.name+" ("+Number(p.price||0).toLocaleString("ar-EG-u-nu-latn")+" جنيه)";}).join("، ");
        if(m.link&&m.link.href) text+=(text?"\n":"")+"رابط: "+m.link.href;
        lines.push("["+time+"] "+who+": "+text);
    });
    if(!items.length) lines.push("لسه مفيش رسائل في المحادثة.");
    return lines.join("\n");
}
window.noorExportChat=async function(){
    const text=noorChatExportText();
    try{
        const blob=new Blob(["\uFEFF"+text],{type:"text/plain;charset=utf-8"});
        const url=URL.createObjectURL(blob);
        const a=document.createElement("a");
        a.href=url;
        a.download="alnoor-chat-"+new Date().toISOString().slice(0,10)+".txt";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function(){ URL.revokeObjectURL(url); },1000);
        toast("تم تصدير المحادثة نصيًا 📄");
    }catch(e){
        try{
            if(navigator.clipboard&&navigator.clipboard.writeText){ await navigator.clipboard.writeText(text); toast("اتنسخت المحادثة، الصقها في أي مكان 📋"); return; }
        }catch(_){}
        toast("تعذر تصدير المحادثة دلوقتي","error");
    }
};
window.__noorChatExportText=noorChatExportText;
window.__noorChatPrefs=noorChatPrefs;
function noorChatSearchNorm(value){
    return String(value||"")
        .replace(/[٠-٩]/g,function(d){ return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
        .replace(/[\u064B-\u0652\u0670\u0640]/g,"")
        .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")
        .replace(/ؤ/g,"و").replace(/ئ/g,"ي")
        .toLowerCase().trim();
}
window.__noorChatSearchNorm=noorChatSearchNorm;
let noorChatSearchTimer=null, noorChatSearchIndex=-1;
window.noorChatSearchDebounced=function(q){
    clearTimeout(noorChatSearchTimer);
    noorChatSearchTimer=setTimeout(function(){ window.noorChatSearch(q); },140);
};
window.noorChatSearchNav=function(step){
    const hits=Array.from(document.querySelectorAll("#chatMessages .message.noor-search-hit"));
    if(!hits.length) return;
    noorChatSearchIndex=(noorChatSearchIndex+step+hits.length)%hits.length;
    hits.forEach(function(el,i){ el.classList.toggle("noor-search-current",i===noorChatSearchIndex); });
    hits[noorChatSearchIndex].scrollIntoView({behavior:"smooth",block:"center"});
    const count=document.getElementById("noorChatSearchCount");
    if(count) count.textContent=(noorChatSearchIndex+1)+" / "+hits.length+" نتيجة";
};
(function noorChatShortcutsBoot(){
    if(window.__noorChatShortcutsBound) return;
    window.__noorChatShortcutsBound=true;
    document.addEventListener("keydown",function(ev){
        const win=document.getElementById("chatWindow");
        if(!win) return;
        const open=win.classList.contains("open")||win.classList.contains("noor-chat-fullpage")||win.offsetParent!==null;
        if(!open) return;
        const key=String(ev.key||"").toLowerCase();
        if((ev.ctrlKey||ev.metaKey)&&key==="k"){
            ev.preventDefault();
            const bar=document.getElementById("noorChatSearchBar");
            if(!bar||!bar.classList.contains("show")) window.noorToggleChatSearch();
            else { const inp=document.getElementById("noorChatSearchInput"); if(inp) inp.focus(); }
        }else if((ev.ctrlKey||ev.metaKey)&&key==="e"){
            ev.preventDefault(); window.noorExportChat();
        }else if(ev.altKey&&key==="t"){
            ev.preventDefault(); window.noorToggleChatTheme();
        }else if(ev.altKey&&(key==="+"||key==="=")){
            ev.preventDefault(); window.noorCycleChatFont(1);
        }else if(ev.altKey&&key==="-"){
            ev.preventDefault(); window.noorCycleChatFont(-1);
        }else if(key==="escape"){
            const bar=document.getElementById("noorChatSearchBar");
            if(bar&&bar.classList.contains("show")){ ev.preventDefault(); window.noorToggleChatSearch(); }
        }
    });
    const apply=function(){ try{ noorChatPrefsApply(); }catch(e){} };
    if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",function(){ setTimeout(apply,500); },{once:true});
    else setTimeout(apply,500);
})();


function updateChatUnreadUI(){
    const badge=document.getElementById("chatUnread"), label=document.getElementById("chatUnreadLabel");
    if(badge){badge.textContent=unreadChatCount; badge.style.display=unreadChatCount?"inline-flex":"none";} if(label) label.classList.toggle("show",unreadChatCount>0);
    try{ if(typeof noorNavServiceBadge==="function") noorNavServiceBadge(); }catch(_){}
}
async function markAdminMessagesRead(){
    if(!customer) return;
    try{
        const snap=await getDocs(query(collection(db,"customers",customer.id,"messages"),where("sender","==","admin"),where("readByCustomer","==",false)));
        await Promise.all(snap.docs.map(d=>updateDoc(d.ref,{readByCustomer:true,readAt:serverTimestamp()})));
        unreadChatCount=0; updateChatUnreadUI();
    }catch(e){console.log(e);}
}

window.handleChatKey = function(event){

    if(event.key === "Enter" && !event.shiftKey){

        event.preventDefault();

        sendMessage();

    }

};


// إرسال رسالة نصية عادية
/* ===== الرد التلقائي في محادثة المتجر ===== */
let noorAutoAnswerOn = true;
let noorAutoAnswerBusy = false;
let noorAutoAnswerBusySince = 0;
let noorAaAnsweredText = "", noorAaAnsweredAt = 0;
let noorAaInFlightText = "";
/* نص الرسالة → آخر وقت اترد عليه: تكرار نفس النص من نفس العميل جوه ٢٠ ثانية بيتجاوب مرة واحدة */
const noorAaAnsweredMap = new Map();
const NOOR_AA_REPEAT_MS = 20000;
const noorAALog = [];
window.__noorAALog = noorAALog;
function noorAaLog(step, extra){
  try{
    noorAALog.push({ms:Math.round(performance.now()), at:new Date().toISOString(), step:step, x:extra===undefined?null:extra});
    if(noorAALog.length>80) noorAALog.shift();
  }catch(_){}
}
function noorAaNormText(text){ return String(text||"").replace(/\s+/g," ").trim(); }
function noorAaRecentlyAnswered(text){
  try{
    const k = noorAaNormText(text);
    if(!k) return false;
    const at = noorAaAnsweredMap.get(k) || 0;
    if(at && (Date.now()-at) < NOOR_AA_REPEAT_MS) return true;
    return !!noorAaAnsweredText && k===noorAaNormText(noorAaAnsweredText) && (Date.now()-noorAaAnsweredAt)<NOOR_AA_REPEAT_MS;
  }catch(_){ return false; }
}
const NOOR_AA_STOP = new Set(["في","من","علي","على","هل","عندكم","عندك","موجود","موجوده","متوفر","متوفره","بكام","سعر","كام","السعر","لون","الوان","مقاس","مقاسات","ايه","يا","لو","سمحت","ممكن","عايز","عاوز","محتاج","اريد","منتج","ده","دي","هو","هي","و","او","ب","ال","عن","مع","كمان","برضو","بس","عايزه","محتاجه"]);
function noorAaNorm(text){
  return String(text||"")
    .replace(/[\u064B-\u0652\u0670\u0640]/g,"")
    .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/ة/g,"ه")
    .replace(/[^\w\u0600-\u06FF\s]/g," ")
    .replace(/\s+/g," ").trim().toLowerCase();
}
const NOOR_AA_GENERIC = new Set(["الوان","لون","كبير","كبيره","صغير","صغيره","جديد","جديده","طقم","عرض","قطعه","قطع","عدد","مقاس","مقاسات","صنف","منتج","اصلي","اصليه","جميل","جميله","هديه","بيت","البيت"]);
function noorAaStripAl(w){ return String(w||"").replace(/^ال/,""); }
function noorAaLev(a,b){
  a=String(a||""); b=String(b||"");
  if(a===b) return 0;
  const m=a.length,n=b.length;
  if(Math.abs(m-n)>2) return 3;
  let prev=new Array(n+1), cur=new Array(n+1);
  for(let j=0;j<=n;j++) prev[j]=j;
  for(let i=1;i<=m;i++){
    cur[0]=i;
    for(let j=1;j<=n;j++){
      const cost=a.charAt(i-1)===b.charAt(j-1)?0:1;
      cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+cost);
    }
    const t=prev; prev=cur; cur=t;
  }
  return prev[n];
}
function noorAaWordScore(nw,qw){
  if(nw===qw) return 2;
  const x=noorAaStripAl(nw), y=noorAaStripAl(qw);
  if(x===y && x.length>1) return 2;
  const mn=Math.min(x.length,y.length);
  if(mn<3) return 0;
  const d=noorAaLev(x,y);
  if(d===0) return 2;
  if(d===1 && mn>=4) return 1;
  if(d===2 && mn>=6) return 1;
  return 0;
}
function noorAaNameWords(name){
  return noorAaNorm(name||"").split(" ").filter(w=>w && w!=="ال");
}
function noorAaWordIndex(items){
  const counts=new Map();
  (Array.isArray(items)?items:[]).forEach(p=>{
    if(!p || p.active===false || p.hidden===true) return;
    const seen=new Set();
    noorAaNameWords(p.name).forEach(w=>{
      if(NOOR_AA_GENERIC.has(w)) return;
      if(seen.has(w)) return;
      seen.add(w);
      counts.set(w,(counts.get(w)||0)+1);
    });
  });
  return counts;
}
function noorAaMatch(question, liveList){
  const q = noorAaNorm(question);
  if(!q) return null;
  const items = (Array.isArray(liveList) && liveList.length) ? liveList : (noorCatalog()||[]);
  const qWords = q.split(" ").filter(w=>w && w!=="ال");
  if(!qWords.length) return null;
  const qJoined = " " + qWords.join(" ") + " ";
  const wordIndex = noorAaWordIndex(items);
  /* كلمة واحدة بس وبتتكرر في أكتر من منتج؟ نسأل بدل ما نخمّن («حامل» لوحدها) */
  if(qWords.length === 1){
    let hits = 0;
    items.forEach(function(p){
      if(!p || p.active===false || p.hidden===true) return;
      const nws = noorAaNameWords(p.name);
      for(const nw of nws){ if(noorAaWordScore(nw, qWords[0]) > 0){ hits++; break; } }
    });
    if(hits > 1) return null;
  }
  let best=null, bestTier=0, bestScore=0, secondTier=0, secondScore=0;
  items.forEach(p=>{
    if(!p || p.active===false || p.hidden===true) return;
    const nameWords = noorAaNameWords(p.name);
    if(!nameWords.length || noorAaNorm(p.name).length<3) return;
    let tier=0, score=0;
    if(qJoined.indexOf(" " + nameWords.join(" ") + " ")>=0){
      /* الاسم الأطول أدق: «صفايه معالق» تسبق «صفايه» */
      tier=3; score=10+Math.min(5, nameWords.length);
    }else{
      let total=0, matched=0, okAll=true, distinctive=false;
      for(const nw of nameWords){
        let w=0;
        for(const qw of qWords){ const sc=noorAaWordScore(nw,qw); if(sc>w) w=sc; }
        if(!w){ okAll=false; continue; }
        matched++; total+=w;
        if((wordIndex.get(nw)||0)===1 && nw.length>=4 && !NOOR_AA_GENERIC.has(nw)) distinctive=true;
      }
      if(okAll && matched){ tier=2; score=6+Math.min(1,(total/nameWords.length)-1); }
      /* كلمة واحدة ضعيفة مش كفاية: لازم كلمتين متطابقتين على الأقل عشان منعرضش منتج غلط */
      else if(distinctive && matched>=2){ tier=1; score=5+Math.min(1, matched/nameWords.length); }
      /* كل كلمات السؤال موجودة في اسم المنتج بأي ترتيب: «حامل كنكة» تلاقي «حامل كنكه قهوه» */
      let qAllInName = true;
      for(const qw of qWords){
        let w = 0;
        for(const nw of nameWords){ const sc = noorAaWordScore(nw, qw); if(sc > w) w = sc; }
        if(!w){ qAllInName = false; break; }
      }
      if(qAllInName){
        const coverage = qWords.length / Math.max(1, nameWords.length);
        const qScore = 6.5 + Math.min(1, coverage);
        if(tier < 2 || (tier === 2 && qScore > score)){ tier = 2; score = qScore; }
      }
    }
    if(tier>bestTier || (tier===bestTier && score>bestScore)){
      secondTier=bestTier; secondScore=bestScore; bestTier=tier; bestScore=score; best=p;
    }else if(tier>secondTier || (tier===secondTier && score>secondScore)){ secondTier=tier; secondScore=score; }
  });
  if(bestTier<1) return null;
  if(secondTier>bestTier) return null;
  /* تعادل حقيقي بين منتجين بنفس الدرجة: نسأل العميل بدل ما نخمّن */
  if(secondTier===bestTier && (bestScore-secondScore) < 0.05) return null;
  return best;
}
try{ window.__noorAaMatch = noorAaMatch; }catch(_){}
function noorAaAnswer(p, question){
  const q = noorAaNorm(question);
  const money = n => Number(n||0).toLocaleString("ar-EG-u-nu-latn") + " جنيه";
  const stock = Number(p.stock);
  if(Number.isFinite(stock) && stock===0){
    return "أهلًا بك 🙏 " + p.name + " خلص من عندنا حاليًا. تحب نبلغك أول ما يرجع؟";
  }
  const parts = ["أيوه، " + p.name + " متوفر عندنا."];
  if(Number(p.price)>0) parts.push("سعره " + money(p.price) + ".");
  if(Number.isFinite(stock) && stock>0 && stock<=3) parts.push("فاضل منه " + stock + " بس.");
  if(/مقاس|مقاسات/.test(q) && Array.isArray(p.sizes) && p.sizes.length) parts.push("المقاسات المتاحة: " + p.sizes.join(" / ") + ".");
  if(/لون|الوان/.test(q) && Array.isArray(p.colors) && p.colors.length) parts.push("الألوان المتاحة: " + p.colors.join(" / ") + ".");
  parts.push("تحب أضيفه لك في السلة؟");
  return parts.join(" ");
}

/* ===== noor chat pack v102 (storefront): welcome, chips, rating, copy, product cards, receipts ===== */
window.__noorChat = {welcome:"", quick:["طلب موظف","متابعة طلب","منتجات","شكوى","تقييم","عايز أسعّر منتج بصورة 📷","ما سعر الشحن؟","أين موقعكم؟","الدفع عند الاستلام؟"], showName:true, showPhoto:true, readReceipts:false, sound:true, storeName:"متجر النور", logo:"", isOpen:true, avgReply:"خلال دقائق"};
window.__noorDeleteWin = 0;
function noorCfgRefIndex(){ try{ return activeStoreId==="main" ? doc(db,"settings","store") : doc(db,"stores",activeStoreId,"settings","store"); }catch(e){ return doc(db,"settings","store"); } }
function noorChatCfgApply(d){
  d = d || {};
  const q = Array.isArray(d.chatQuickReplies) ? d.chatQuickReplies.filter(x=>typeof x==="string" && x.trim()) : [];
  const base = window.__noorChat;
  window.__noorChat = {
    welcome: typeof d.chatWelcome==="string" && d.chatWelcome.trim() ? d.chatWelcome : base.welcome,
    quick: q.length ? q : base.quick,
    showName: d.chatShowName!==false,
    showPhoto: d.chatShowPhoto!==false,
    readReceipts: d.chatReadReceipts===true,
    sound: d.chatSound!==false,
    storeName: d.storeName || d.name || base.storeName,
    logo: d.logoUrl || d.logo || d.storeLogo || "",
    isOpen: !(d.isOpen===false || d.storeOpen===false || d.open===false || d.closed===true),
    avgReply: typeof d.chatAvgReply==="string" && d.chatAvgReply.trim() ? d.chatAvgReply : base.avgReply
  };
  const dw = Number(d.chatDeleteWindow);
  window.__noorDeleteWin = Number.isFinite(dw) && dw > 0 ? dw*60*1000 : 0;
  noorRenderChatChrome();
}
function noorWelcomeText(cfg, who){
  /* مرحلة 4: ترحيب حسب الوقت وعودة العميل، واختبار A/B محلي.
     النسخة ثابتة على الجهاز، وتفاعل العميل (أول رسالة) يسجله المساعد للإدارة. */
  try{
    let variant = localStorage.getItem("noor_welcome_variant");
    if(variant!=="A" && variant!=="B"){
      variant = Math.random()<0.5 ? "A" : "B";
      localStorage.setItem("noor_welcome_variant", variant);
    }
    const seenBefore = !!localStorage.getItem("noor_welcome_seen_at");
    if(!sessionStorage.getItem("noor_welcome_session")){
      sessionStorage.setItem("noor_welcome_session","1");
      localStorage.setItem("noor_welcome_seen_at", String(Date.now()));
      localStorage.setItem("noor_welcome_pending", JSON.stringify({variant:variant, at:Date.now()}));
    }
    const hour = Number(new Intl.DateTimeFormat("en-GB",{hour:"numeric",hour12:false,timeZone:"Africa/Cairo"}).format(new Date()));
    /* مرحلة 6: ترحيب مخصص من ذاكرة العميل المحلية دون حذف نصي A/B */
    try{
      const mem=JSON.parse(localStorage.getItem("noor_asst_memory_"+(typeof activeStoreId!=="undefined"?activeStoreId:"main"))||"{}");
      const seen=Array.isArray(mem.seenProducts)?mem.seenProducts:[];
      if(seenBefore&&(mem.prefCategory||seen.length||mem.budget)){
        const bits=[];
        if(mem.prefCategory) bits.push("آخر اهتمامك كان قسم "+mem.prefCategory);
        if(seen.length) bits.push("وآخر حاجة شفتها "+seen[seen.length-1].name);
        if(mem.budget) bits.push("وميزانية حوالين "+mem.budget+" جنيه");
        return (hour>=5&&hour<12?"صباح النور":hour>=17||hour<5?"مساء النور":"أهلاً")+" "+who+" 👋 نورتنا تاني، "+bits.join(" ")+". تحب نكمل من هناك ولا تدور على حاجة جديدة؟";
      }
    }catch(e){}
    const greet = hour>=5 && hour<12 ? "صباح النور" : hour>=17 || hour<5 ? "مساء النور" : "أهلاً";
    const back = seenBefore ? " نورتنا تاني" : "";
    if(variant==="B")
      return greet + " " + who + " 👋" + back + " بتدور على حاجة معينة النهاردة، ولا أوريك أقسام المتجر؟ ولو حابب تدردش أو تطلب تلخيص أو نكتة، أنا موجود 😊";
    return greet + " " + who + " 👋" + back + " اكتب اسم منتج أدورلك عليه، أو اسألني عن التوصيل والدفع، وهنرد عليك " + (cfg.avgReply||"في أقرب وقت") + ".";
  }catch(e){
    return "أهلاً " + who + " 👋 اكتب رسالتك وهنرد عليك " + (cfg.avgReply||"في أقرب وقت") + ".";
  }
}
function noorRenderChatChrome(){
  const cfg = window.__noorChat || {};
  /* مرحلة 4 أداء: لا نعيد بناء الترحيب والأزرار لو لم يتغير شيء فعليًا */
  try{
    const sig = JSON.stringify([cfg.welcome,cfg.quick,cfg.showName,cfg.showPhoto,cfg.storeName,cfg.logo,cfg.isOpen,cfg.avgReply,
      (typeof customer!=="undefined"&&customer&&customer.name)||"",
      typeof noorAdminPresenceFresh==="function" ? noorAdminPresenceFresh() : false,
      new Date().getHours()]);
    if(window.__noorChatChromeSig===sig && document.getElementById("noorChatGreeting")) return;
    window.__noorChatChromeSig = sig;
  }catch(e){}
  try{ const st=document.getElementById("chatStatus"); if(st) st.textContent=(typeof noorAdminPresenceFresh==="function"&&noorAdminPresenceFresh()?"الموظف متصل الآن 🟢 · يرد عادة "+(cfg.avgReply||"خلال دقائق"):cfg.isOpen?"يرد عادة "+(cfg.avgReply||"خلال دقائق"):"المتجر مغلق حاليًا، سيتم الرد عند الفتح")+" · يوميًا 9 صباحًا–11 مساءً"; }catch(e){}
  const panel = document.querySelector(".chat-input-area");
  if(!panel) return;
  /* welcome greeting card */
  let greet = document.getElementById("noorChatGreeting");
  if(!greet){
    greet = document.createElement("div");
    greet.id = "noorChatGreeting";
    greet.className = "noor-chat-greet";
    panel.parentNode.insertBefore(greet, panel.parentNode.querySelector(".chat-messages"));
  }
  const nm = (typeof customer!=="undefined" && customer && customer.name) ? customer.name : "";
  const who = nm ? nm.split(" ")[0] : "بك";
  let text = cfg.welcome ? String(cfg.welcome).replace(/\{name\}/g, who).replace(/\{avg\}/g, cfg.avgReply||"خلال دقائق").replace(/\{store\}/g, cfg.storeName||"متجر النور") : noorWelcomeText(cfg, who);
  greet.innerHTML = '<div class="noor-chat-greet-row">'
    + (cfg.showPhoto && cfg.logo ? '<img src="'+escapeHTML(cfg.logo)+'" alt="">' : '<span class="noor-chat-greet-ic"><i class="fa-solid fa-headset"></i></span>')
    + '<div><strong>' + (cfg.showName ? escapeHTML(cfg.storeName||"متجر النور") : "خدمة العملاء") + '</strong>'
    + '<span class="' + (cfg.isOpen ? "on" : "off") + '">' + (cfg.isOpen ? "المتجر مفتوح الآن" : "المتجر مغلق حاليًا") + '</span>'
    + '<small>متوسط وقت الرد: ' + escapeHTML(cfg.avgReply||"خلال دقائق") + '</small></div></div>'
    + '<p>' + escapeHTML(text) + '</p>';
  /* quick chips */
  let chips = document.getElementById("noorQuickChips");
  if(!chips){
    chips = document.createElement("div");
    chips.id = "noorQuickChips";
    chips.className = "noor-quick-chips";
    panel.parentNode.insertBefore(chips, panel);
  }
  chips.innerHTML = '<button type="button" class="noor-quick-track" onclick="noorSendQuick(this)" data-q="متابعة طلب"><i class="fa-solid fa-truck-fast"></i> تتبع الطلب</button>'
    + (cfg.quick||[]).map(q=>String(q||"").trim()).filter(q=>q && !/تتبع|متابعة طلب/.test(q)).map(q=>'<button type="button" onclick="noorSendQuick(this)" data-q="'+escapeHTML(q)+'">'+escapeHTML(q)+'</button>').join("");
  /* rating row */
  let rate = document.getElementById("noorChatRate");
  if(!rate){
    rate = document.createElement("div");
    rate.id = "noorChatRate";
    rate.className = "noor-chat-rate";
    rate.innerHTML = '<span>قيّم المحادثة</span><button type="button" onclick="noorRateChat(\'up\')">👍</button><button type="button" onclick="noorRateChat(\'down\')">👎</button><small id="noorChatRateState"></small>';
    panel.parentNode.insertBefore(rate, panel.nextSibling);
  }
}
window.noorSendQuick = function(btn){
  const q = btn && btn.getAttribute("data-q");
  if(!q) return;
  const inp = document.getElementById("chatInput");
  if(!inp) return;
  inp.value = q;
  try{ sendMessage(); }catch(e){ console.warn("quick send", e); }
};
window.noorRateChat = async function(v){
  const state = document.getElementById("noorChatRateState");
  try{
    await saveMessageToFirestore({type:"rating", rating:v, text:(v==="up"?"تقييم المحادثة: 👍":"تقييم المحادثة: 👎")});
    if(state) state.textContent = "شكرًا لتقييمك 🙏";
  }catch(e){ if(state) state.textContent = "تعذر إرسال التقييم"; }
};
window.noorChatImgFail = function(img){
  try{
    if(!img || img.dataset.noorFailed==="1") return;
    img.dataset.noorFailed="1";
    const span=document.createElement("span");
    span.className="noor-img-fail";
    span.innerHTML='<i class="fa-regular fa-image"></i> صورة غير متاحة';
    if(img.parentNode) img.parentNode.replaceChild(span, img);
  }catch(e){}
};
/* الضغط على كارت المنتج يفتح المنتج نفسه */
(function noorCardTap(){
  const openFromCard = (card)=>{
    try{
      const id = card && (card.dataset.nvProduct || card.getAttribute("data-product-id") || card.getAttribute("data-id"));
      if(!id) return false;
      if(typeof window.openProduct === "function"){ window.openProduct(id); return true; }
      return false;
    }catch(e){ return false; }
  };
  document.addEventListener("click", (ev)=>{
    const card = ev.target && ev.target.closest ? ev.target.closest(".product-card, [data-nv-product]") : null;
    if(!card) return;
    if(ev.target.closest("button, a, input, select, textarea, .qty, .add-to-cart")) return;
    openFromCard(card);
  }, true);
  document.addEventListener("keydown", (ev)=>{
    if(ev.key!=="Enter" && ev.key!==" ") return;
    const card = ev.target && ev.target.closest ? ev.target.closest(".product-card") : null;
    if(card && ev.target===card) openFromCard(card);
  });
  window.noorOpenCard = openFromCard;
})();
window.noorPlayIntro = function(){
  try{
    Object.keys(localStorage).forEach(k=>{ if(/vintro/i.test(k)) localStorage.removeItem(k); }); /* v390: إعداد الفيديو المرفوع ما يتمسحش، وإلا الإعادة تشغّل القديم */
    /* بوابة الأنيميشن بتقرا من sessionStorage، فمسح localStorage لوحده كان بيرجّع صفحة بدون أنيميشن */
    /* كل متجر له مفاتيح أنيميشن خاصة بيه (noor_ / docen_) — بنمسحها كلها ونعلّم إعادة التشغيل */
    try{
      var __vk=[];
      for(var __i=0;__i<sessionStorage.length;__i++){ var __k=sessionStorage.key(__i)||''; if(/^(noor|docen)_vintro_(visit|done|started_at)$/.test(__k)) __vk.push(__k); }
      __vk.forEach(function(k){ try{ sessionStorage.removeItem(k); }catch(_){} });
      sessionStorage.setItem('noor_vintro_force','1');
      sessionStorage.setItem('docen_vintro_force','1');
    }catch(_){}
    location.reload();
  }catch(e){}
};

/* ===== WhatsApp-style private chat pack: emoji, quote-reply, reactions, draft, scroll ===== */
function noorWaLinkify(text){
  const safe = escapeHTML(String(text||""));
  return safe.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
}
function noorWaLocalReactions(){ try{ return JSON.parse(localStorage.getItem("noor_chat_reactions")||"{}"); }catch(e){ return {}; } }
function noorWaLocalReaction(id){ if(!id) return ""; return noorWaLocalReactions()[String(id)]||""; }
window.__noorWaReplyTo = null;
window.noorWaReply = function(id){
  const m=(window.__noorChatMsgs||[]).find(x=>String(x.id)===String(id));
  if(!m) return;
  window.__noorWaReplyTo = {id:String(m.id), name:(m.sender==="customer"?(m.customerName||"أنت"):"متجر النور"), text:String(m.text||(m.type==="image"?"[صورة]":m.type==="voice"?"[تسجيل صوتي]":"رسالة")).slice(0,140)};
  noorWaRenderQuoteBar();
  const inp=document.getElementById("chatInput"); if(inp) inp.focus();
};
function noorWaRenderQuoteBar(){
  let bar=document.getElementById("noorWaQuoteBar");
  if(!bar){
    const area=document.querySelector(".chat-input-area"); if(!area) return;
    bar=document.createElement("div"); bar.id="noorWaQuoteBar";
    area.insertBefore(bar, area.firstChild);
  }
  const r=window.__noorWaReplyTo;
  if(!r){ bar.className=""; bar.innerHTML=""; return; }
  bar.className="show";
  bar.innerHTML='<div class="q"><strong>الرد على '+escapeHTML(r.name)+'</strong><span>'+escapeHTML(r.text)+'</span></div><button type="button" aria-label="إلغاء الرد" onclick="noorWaClearReply()">✕</button>';
}
window.noorWaClearReply = function(){ window.__noorWaReplyTo=null; noorWaRenderQuoteBar(); };
const NOOR_WA_REACTIONS=["❤️","👍","😂","😍","🙏","🔥"];
window.noorWaReact = async function(id){
  const m=(window.__noorChatMsgs||[]).find(x=>String(x.id)===String(id));
  if(!m) return;
  const current=m.customerReaction||noorWaLocalReaction(id);
  const next=current ? "" : "❤️";
  /* محلي أولًا حتى يظهر فورًا، ثم محاولة الحفظ في نفس مستند الرسالة بتدهور آمن */
  try{ const all=noorWaLocalReactions(); if(next) all[String(id)]=next; else delete all[String(id)]; localStorage.setItem("noor_chat_reactions",JSON.stringify(all)); }catch(e){}
  try{ renderMessages(window.__noorChatMsgs||[]); }catch(e){}
  try{
    if(customer && customer.id) await updateDoc(doc(db,"customers",customer.id,"messages",String(id)),{customerReaction:next});
  }catch(e){ /* القواعد قد ترفض تعديل رسالة الإدارة: التفاعل يبقى ظاهرًا عند العميل فقط */ }
};
const NOOR_WA_EMOJIS=["😀","😄","😂","😍","🥰","😎","🤔","😅","🙏","👍","👏","🔥","❤️","🎉","✨","💡","🛒","🏠","🍳","☕","📦","🚚","💰","✅","❌","⏰","📍","📞","👋","🌙","⭐","💯"];
window.noorToggleEmojiPicker = function(){
  /* المنتقي الموحّد v307: الإيموجي والملصقات وGIF في مكان واحد */
  if(!document.getElementById("noorEmojiPicker")){
    const legacy=document.createElement("div"); legacy.id="noorEmojiPicker"; legacy.setAttribute("aria-label","منتقي الإيموجي"); legacy.hidden=true;
    legacy.innerHTML=NOOR_WA_EMOJIS.map(e=>'<button type="button" onclick="noorWaInsertEmoji(\''+e+'\')">'+e+'</button>').join("");
    const area=document.querySelector(".chat-input-area"); if(area&&area.parentNode) area.parentNode.insertBefore(legacy, area);
  }
  window.toggleStickerPicker("emoji");
};
window.noorWaInsertEmoji = function(emoji){
  try{ const r=JSON.parse(localStorage.getItem("noor_recent_emojis")||"[]").filter(x=>x!==emoji); r.unshift(emoji); localStorage.setItem("noor_recent_emojis",JSON.stringify(r.slice(0,24))); }catch(_){}
  const inp=document.getElementById("chatInput"); if(!inp) return;
  const start=inp.selectionStart||inp.value.length, end=inp.selectionEnd||inp.value.length;
  inp.value=(inp.value.slice(0,start)+emoji+inp.value.slice(end)).slice(0,500);
  inp.focus(); noorWaAutoGrow(inp); noorWaSaveDraft(inp);
};
function noorWaAutoGrow(inp){ if(!inp||inp.tagName!=="TEXTAREA") return; inp.style.height="auto"; inp.style.height=Math.min(96,inp.scrollHeight)+"px"; }
function noorWaSaveDraft(inp){ try{ if(inp.value.trim()) localStorage.setItem("noor_chat_draft",inp.value); else localStorage.removeItem("noor_chat_draft"); }catch(e){} }
function noorWaTyping(on){
  const c=document.getElementById("chatMessages"); if(!c) return;
  let t=document.getElementById("noorWaTyping");
  if(on){
    if(!t){ t=document.createElement("div"); t.id="noorWaTyping"; t.innerHTML="<span>"+(window.__noorTypingLabel||"جاري الإرسال")+"</span><i></i><i></i><i></i>"; }
    c.appendChild(t); t.classList.add("show"); c.scrollTop=c.scrollHeight;
  }else if(t){ t.classList.remove("show"); t.remove(); }
}
function noorWaAfterRender(container){
  const near=window.__noorWaWasNearBottom!==false;
  let btn=document.getElementById("noorWaScrollBtn");
  if(!btn){
    const win=document.getElementById("chatWindow"); if(!win) { container.scrollTop=container.scrollHeight; return; }
    btn=document.createElement("button"); btn.id="noorWaScrollBtn"; btn.type="button"; btn.setAttribute("aria-label","النزول لآخر رسالة");
    btn.innerHTML='<i class="fa-solid fa-chevron-down"></i>';
    btn.onclick=function(){ container.scrollTop=container.scrollHeight; btn.classList.remove("show"); };
    win.appendChild(btn);
    container.addEventListener("scroll",function(){
      const atBottom=(container.scrollHeight-container.scrollTop-container.clientHeight)<160;
      if(atBottom) btn.classList.remove("show");
      try{ noorChatScrollSave(); }catch(e){}
    },{passive:true});
  }
  if(near){ container.scrollTop=container.scrollHeight; btn.classList.remove("show"); }
  else btn.classList.add("show");
}
(function noorWaBoot(){
  const mount=function(){
    const inp=document.getElementById("chatInput");
    if(inp && !inp.dataset.noorWaBound){
      inp.dataset.noorWaBound="1";
      try{ const draft=localStorage.getItem("noor_chat_draft"); if(draft && !inp.value) inp.value=draft; }catch(e){}
      inp.addEventListener("input",function(){ noorWaAutoGrow(inp); noorWaSaveDraft(inp); });
      noorWaAutoGrow(inp);
    }
  };
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",function(){ setTimeout(mount,500); },{once:true});
  else setTimeout(mount,500);
})();

window.noorCopyMsg = async function(btn){
  const txt = btn && btn.getAttribute("data-copy") || "";
  try{
    if(navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(txt);
    else { const ta=document.createElement("textarea"); ta.value=txt; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
    btn.classList.add("done"); setTimeout(()=>btn.classList.remove("done"),1200);
    if(typeof toast==="function") toast("تم نسخ النص");
  }catch(e){ console.warn("copy", e); }
};
window.noorChatAddToCart = function(id){
  try{
    const fn = window.addToCart;
    if(typeof fn !== "function"){ try{ toast("افتح المنتج من صفحة المنتجات","error"); }catch(_){} return; }
    /* addToCart نفسه بيطلّع توست النجاح — مش بنكرره هنا */
    fn(String(id||""));
  }catch(e){ try{ toast("تعذر الإضافة للسلة","error"); }catch(_){} }
};
window.noorOpenChatProduct = function(id){
  if(!id) return;
  try{
    const fn = window.openProductDetails || window.openProduct || window.noorOpenProduct;
    if(typeof fn === "function"){ fn(id); return; }
    const el = document.querySelector('[data-product-id="'+id+'"], [data-id="'+id+'"]');
    if(el){ el.scrollIntoView({behavior:"smooth",block:"center"}); el.click(); return; }
    if(typeof toast==="function") toast("افتح المنتج من صفحة المنتجات");
  }catch(e){ console.warn(e); }
};
(function noorChatCfgBoot(){
  const mount = ()=>{ try{ noorRenderChatChrome(); }catch(e){} };
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", ()=>setTimeout(mount,600), {once:true});
  else setTimeout(mount,600);
  try{
    onSnapshot(noorCfgRefIndex(), snap=>{ noorChatCfgApply(snap.exists()?snap.data():{}); }, ()=>{ noorChatCfgApply({}); });
  }catch(e){ noorChatCfgApply({}); }
  setInterval(()=>{ if(document.hidden) return; try{ noorRenderChatChrome(); }catch(e){} }, 10000);
})();

function subscribeNoorAutoAnswer(){
  try{
    const ref = activeStoreId==="main" ? doc(db,"settings","store") : doc(db,"stores",activeStoreId,"settings","store");
    onSnapshot(ref, snap=>{
      const d = snap.exists() ? snap.data() : {};
      noorAutoAnswerOn = d.autoAnswer !== false;
    }, ()=>{ noorAutoAnswerOn = true; });
  }catch(_){ noorAutoAnswerOn = true; }
}
/* مواسم المتجر: زينة فقط، بتتقري من إعدادات المتجر */
(function noorSeasonLayer(){
  const layer=document.createElement("div");
  layer.id="noorSeasonLayer"; layer.setAttribute("aria-hidden","true");
  layer.innerHTML='<div class="nsl-glow"></div>'
    +'<div class="nsl-side left"><i class="nsl-lantern"></i><i class="nsl-sheep"></i><i class="nsl-lantern"></i></div>'
    +'<div class="nsl-side right"><i class="nsl-lantern"></i><i class="nsl-sheep"></i><i class="nsl-lantern"></i></div>'
    +'<div class="nsl-trim top"></div><div class="nsl-trim bottom"></div>';
  const mount=()=>{ if(!document.getElementById("noorSeasonLayer") && document.body) document.body.appendChild(layer); };
  if(document.body) mount(); else document.addEventListener("DOMContentLoaded", mount, {once:true});
  const apply=(v)=>{
    const t=(v==="ramadan"||v==="eid")?v:"normal";
    const h=document.documentElement;
    if(t==="ramadan"){ h.style.setProperty("--nsl-a","#f59e0b"); h.style.setProperty("--nsl-b","#fbbf24"); }
    else if(t==="eid"){ h.style.setProperty("--nsl-a","#22c55e"); h.style.setProperty("--nsl-b","#fbbf24"); }
    if(h.dataset.noorSeason!==t) h.dataset.noorSeason=t;
  };
  window.noorApplySeason=apply;
  try{
    onSnapshot(doc(db,"settings","store"), snap=>{ if(snap.exists() && snap.data().seasonTheme!==undefined) apply(snap.data().seasonTheme); }, ()=>{});
    if(typeof activeStoreId!=="undefined" && activeStoreId && activeStoreId!=="main"){
      onSnapshot(doc(db,"stores",String(activeStoreId),"settings","store"), snap=>{ if(snap.exists() && snap.data().seasonTheme!==undefined) apply(snap.data().seasonTheme); }, ()=>{});
    }
  }catch(e){ console.warn("season layer", e); }
})();
const NOOR_AA_HOLD = "وصلتنا رسالتك 🙏 حد من فريق المتجر هيرد عليك في أقرب وقت.";
async function noorAaLiveProducts(){
  /* السعر بيتقري من منتجات المتجر الحالية نفسها، مش من نسخة محفوظة */
  try{
    if(typeof products!=="undefined" && Array.isArray(products) && products.length) return products;
  }catch(e){}
  try{
    const raw=await noorRestGet(noorRestPath('products?pageSize=200&'+['name','price','stock','active','hidden'].map(f=>'mask.fieldPaths='+f).join('&')));
    const rows=(raw.documents||[]).map(noorRestDocToObj).filter(d=>d.data.active!==false&&d.data.hidden!==true);
    return rows.map(d=>({id:d.id,...d.data}));
  }catch(e){ console.warn("aa live products", e); return []; }
}
/* ===== الحجوزات: العميل يحجز صنف مش متوفر، والمتجر يشوف مين مستني إيه ===== */
function noorResvKey(cid){ return "noor_resv_" + cid; }
function noorResvState(cid){ try{ return JSON.parse(localStorage.getItem(noorResvKey(cid))||"null"); }catch(_){ return null; } }
function noorResvSet(cid, st){ try{ if(st) localStorage.setItem(noorResvKey(cid), JSON.stringify(st)); else localStorage.removeItem(noorResvKey(cid)); }catch(_){} }
function noorResvPhone(v){
  const map = {"٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9"};
  const d = String(v||"").replace(/[٠-٩]/g, function(ch){ return map[ch]||ch; }).replace(/[^\d+]/g,"");
  const n = d.replace(/^\+?20/,"0").replace(/^0?1/,"01");
  return /^01[0-9]{9}$/.test(n) ? n : null;
}
const NOOR_RESV_YES = ["ايوه","أيوه","اه","آه","تمام","ماشي","موافق","احجز","احجزه","عايز","عاوز","اكيد","أكيد","يلا","طبعا","أكيد"];
async function noorResvReply(text, cust){
  if(!noorFeatureOn("reservations")) return null;
  const st = noorResvState(cust.id);
  if(!st) return null;
  const t = String(text||"").trim();
  if(st.stage === "ask"){
    if(!NOOR_RESV_YES.some(function(w){ return t.indexOf(w) >= 0; })){ noorResvSet(cust.id, null); return null; }
    noorResvSet(cust.id, Object.assign({}, st, {stage:"phone"}));
    const nm = String(cust.name||"").trim();
    return nm ? ("تمام يا " + nm + "، اكتب رقم تليفونك وأنا أحجزه لك.") : "تمام، اكتب رقم تليفونك وأنا أحجزه لك.";
  }
  if(st.stage === "phone"){
    const phone = noorResvPhone(t);
    if(!phone){
      return "رقم التليفون مش مظبوط. اكتبه ١١ رقم يبدأ بـ ٠١ (مثال ٠١٠١٢٣٤٥٦٧٨).";
    }
    try{
      await addDoc(collection(db,"reservations"),{
        storeId: (typeof activeStoreId!=="undefined" && activeStoreId) ? String(activeStoreId) : "main",
        customerId: String(cust.id),
        customerName: String(cust.name||""),
        phone: phone,
        productId: String(st.productId||""),
        productName: String(st.productName||""),
        note: String(st.note||""),
        status: "new",
        source: "chat",
        createdAt: serverTimestamp()
      });
      noorResvSet(cust.id, null);
      try{ await setDoc(doc(db,"customers",cust.id),{phone: phone},{merge:true}); }catch(_){}
      const pn = st.productName ? ("«" + st.productName + "»") : "الصنف";
      return "تم الحجز باسم " + (cust.name||"") + " على " + pn + ". المتجر هيكلمك على " + phone + " أول ما يرجع. مفيش دفع ولا ميعاد محدد لحد ما نكلمك.";
    }catch(e){
      console.warn("reservation write", e && (e.code||e.message));
      return "مش قادرين نسجّل الحجز دلوقتي. جرّب تاني بعد شوية أو كلمنا على واتساب المتجر.";
    }
  }
  return null;
}
/* رسم فوري لرد المتجر بعد ما يتكتب، بنفس شكل الرسالة الحقيقية */
function noorAaDrawNow(text){
  try{
    const list=document.getElementById("noorInlineChatList");
    if(!list || !text) return;
    const row=document.createElement("div");
    row.className="noor-ic-row mine";
    row.setAttribute("data-opt","1");
    row.innerHTML='<div class="noor-ic-bubble mine noor-ic-pending"><span>'+escapeHTML(String(text))+'</span><time>الآن</time></div>';
    const empty=list.querySelector(".noor-ic-empty");
    if(empty) empty.remove();
    list.appendChild(row);
    list.scrollTop=list.scrollHeight;
  }catch(_){}
}
async function noorMaybeAutoAnswer(text){
  const raw = String(text||"").trim();
  /* لو الرد اتقال لنفس النص من لحظة الإرسال، مش هنكرره لما قائمة الرسائل تتحدّث */
  if(noorAaRecentlyAnswered(raw)){ noorAaLog('skip-recent', raw.slice(0,40)); return; }
  /* أكتر من مستمع (شات الصفحة + الشات العايم + الإرسال) بينادوا في نفس اللحظة:
     قفل واحد للنص ده يمنع ردين متكررين */
  if(raw && noorAaInFlightText===raw){ noorAaLog('skip-inflight', raw.slice(0,40)); return; }
  if(!noorAutoAnswerOn){ noorAaLog('off'); return; }
  /* الـbusy ميقفلش الرد للأبد: لو عدّى 20 ثانية بنعتبره متعلّق ونكمل */
  if(noorAutoAnswerBusy && (Date.now()-noorAutoAnswerBusySince)<20000){ noorAaLog('busy'); return; }
  if(raw.length<3) return;
  if(!customer || !customer.id){ noorAaLog('no-customer'); return; }
  noorAutoAnswerBusy = true; noorAutoAnswerBusySince = Date.now();
  noorAaInFlightText = raw;
  /* بنعلّم إن النص ده اترد عليه قبل الكتابة نفسها، فمهما كان المستمعين مفيش رد تاني */
  noorAaAnsweredText = raw; noorAaAnsweredAt = Date.now();
  try{
    noorAaAnsweredMap.set(noorAaNormText(raw), Date.now());
    if(noorAaAnsweredMap.size > 40){ noorAaAnsweredMap.forEach(function(v,k){ if(Date.now()-v > 120000) noorAaAnsweredMap.delete(k); }); }
  }catch(_){}
  noorAaLog('start', raw.slice(0,40));
  try{
    const resvReply = await noorResvReply(raw, customer);
    const live = await noorAaLiveProducts();
    const hit = (resvReply === null) ? noorAaMatch(raw, live) : null;
    const priceOk = hit && Number(hit.price)>0;
    const outOfStock = hit && hit.stock !== undefined && Number(hit.stock) <= 0;
    let reply = resvReply !== null ? resvReply
              : (hit && priceOk && !outOfStock) ? noorAaAnswer(hit, raw)
              : (hit && !outOfStock ? ("أيوه، " + hit.name + " متوفر عندنا. هبعتلك السعر حالًا.") : NOOR_AA_HOLD);
    if(noorFeatureOn("reservations") && resvReply === null && (!hit || outOfStock)){
      noorResvSet(customer.id, {stage:"ask", productId: hit ? String(hit.id) : "", productName: hit ? String(hit.name) : String(raw).slice(0,120), asked: String(raw).slice(0,200), at: Date.now()});
      reply = outOfStock
        ? ("«" + hit.name + "» مش متوفر دلوقتي. تحب أحجزه لك وأبلغك أول ما يوصل؟")
        : (NOOR_AA_HOLD + " ولو الصنف اللي بتدور عليه مش موجود، أقدر أحجزه لك.");
    }
    const replyRef = await noorGuestWriteMessage(customer.id,{
      sender:"customer",
      auto:true,
      needsHuman: !hit,
      customerId:customer.id,
      text:reply,
      type:"text",
      readByCustomer:false,
      createdAt:serverTimestamp()
    });
    /* الرد اتكتب خلاص: بنرسمه فورًا بالـid اللي رجع، والقائمة لما تتنزّل بتستبدل الرسالة بنفسها
       فمفيش تكرار، والعميل مش مستني رحلة الـsnapshot */
    noorAaDrawNow(reply);
    noorAaLog('answered', {hit: hit ? String(hit.name||"") : null, price: hit ? Number(hit.price)||0 : null});
    /* كارت المنتج: العميل يشوف المنتج نفسه ويقدر يضيفه للسلة من الشات */
    if(hit && hit.id && !outOfStock){
      try{
        await noorGuestWriteMessage(customer.id,{
          sender:"customer", auto:true, type:"product",
          text:String(hit.name||"منتج"),
          productId:String(hit.id), name:String(hit.name||""), price:Number(hit.price)||0,
          customerId:customer.id, customerName:customer.name||"",
          readByCustomer:false, readByAdmin:false, createdAt:serverTimestamp()
        });
        noorAaLog('product-card', {id:String(hit.id)});
      }catch(e){ noorAaLog('product-card-failed', String(e && e.code || e).slice(0,80)); }
    }
    if(customer.authProvider!=="anonymous") try{ await setDoc(doc(db,"customers",customer.id),{lastMessage:reply,lastMessageAt:serverTimestamp()},{merge:true}); }catch(_){}
  }catch(error){
    console.warn("auto answer:",error);
    noorAaLog('write-failed', String(error && (error.code||error.message) || error).slice(0,120));
  }finally{
    noorAutoAnswerBusy = false;
    if(noorAaInFlightText===raw) noorAaInFlightText = "";
  }
}
window.noorMaybeAutoAnswer = noorMaybeAutoAnswer;
/* الرد التلقائي بيتشغّل من قائمة الرسائل نفسها، مش من زر الإرسال بس */
const noorAutoAnsweredIds = new Set();
function noorAutoAnswerFromSnapshot(msgs){
  /* الدردشة المدمجة: المساعد الذكي يرد محليًا في نفس الخط، والرد التلقائي القديم
     كان سيكتب ردًا ثانيًا في Firestore لنفس الرسالة، فهو متوقف هنا. */
  return;
  try{
    if(!Array.isArray(msgs) || !msgs.length) return;
    const last = msgs[msgs.length-1];
    if(!last || last.sender!=="customer" || last.auto===true) return;
    if(!last.id || noorAutoAnsweredIds.has(last.id)) return;
    const text = typeof last.text==="string" ? last.text.trim() : "";
    if(text.length<3) return;
    noorAutoAnsweredIds.add(last.id);
    const attempt = (n)=>{
      try{
        if(noorAutoAnswerBusy && n<6){ setTimeout(()=>attempt(n+1), 2000); return; }
        noorMaybeAutoAnswer(text).catch(()=>{ setTimeout(()=>{ try{ noorMaybeAutoAnswer(text).catch(()=>{}); }catch(_){} },3000); });
      }catch(e){}
    };
    setTimeout(()=>attempt(0), 700);
  }catch(e){}
}
window.noorAutoAnswerFromSnapshot = noorAutoAnswerFromSnapshot;


/* مرحلة 6 متانة: قائمة انتظار رسائل عند انقطاع النت، تُعاد عند عودته دون تكرار مقصود */
function noorChatOutboxRead(){ try{ const a=JSON.parse(localStorage.getItem("noor_chat_outbox")||"[]"); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function noorChatOutboxWrite(a){ try{ localStorage.setItem("noor_chat_outbox",JSON.stringify(a.slice(-20))); }catch(e){} }
function noorChatSendErrorKind(error){
  const code=String((error&&error.code)||"");
  const msg=String((error&&error.message)||error||"");
  const all=code+" "+msg;
  if(/legacy-chat-owner-mismatch|guest-identity-changed|chat-auth-unavailable|guest-auth-unavailable|unauthenticated/i.test(all)) return "session";
  if(/PERMISSION_DENIED|permission-denied|insufficient permissions/i.test(all)) return "permission";
  if((typeof navigator!=="undefined"&&navigator.onLine===false)||/unavailable|network|failed to fetch|deadline|timeout|offline/i.test(all)) return "network";
  return "other";
}
function noorChatSendErrorText(error){
  const kind=noorChatSendErrorKind(error);
  if(kind==="session") return "جلستك اتغيرت، فالرسالة ما اتبعتتش. سجّل دخولك تاني وجرّب تبعتها.";
  if(kind==="permission") return "الرسالة ما اتبعتتش لأن المتجر رفض حفظها دلوقتي. جرّب تاني، ولو فضلت كده كلّم المتجر على واتساب 01273248029.";
  if(kind==="network") return "الاتصال قطع أثناء الإرسال، فحفظت رسالتك وهبعتها أول ما النت يرجع.";
  return "تعذر إرسال الرسالة دلوقتي، فهي لسه مكتوبة عندك. جرّب تاني بعد شوية.";
}
window.__noorChatSendErrorTest={kind:noorChatSendErrorKind,text:noorChatSendErrorText};
function noorChatQueueOffline(text){
  const a=noorChatOutboxRead();
  if(!a.some(function(x){ return x.text===text && Date.now()-x.at<60000; })) a.push({text:text,at:Date.now()});
  noorChatOutboxWrite(a);
  try{ toast("النت مقطوع دلوقتي 📴 حفظت رسالتك وهبعتها أول ما الاتصال يرجع"); }catch(e){}
}
let noorChatFlushing=false;
async function noorChatFlushOutbox(){
  if(noorChatFlushing||!navigator.onLine) return;
  const a=noorChatOutboxRead(); if(!a.length) return;
  noorChatFlushing=true;
  try{
    for(const item of a.slice()){
      const inp=document.getElementById("chatInput");
      if(!inp) break;
      const draft=inp.value; /* v424: مسودة العميل ما تتمسحش برسالة الطابور */
      inp.value=item.text;
      const sent=await window.sendMessage();
      if(inp.value===item.text||!inp.value) inp.value=draft;
      if(!sent) break; /* فشل صلاحيات/جلسة مش نجاح: الرسالة تفضل محفوظة ومش بتضيع */
      const left=noorChatOutboxRead().filter(function(x){ return !(x.text===item.text&&x.at===item.at); });
      noorChatOutboxWrite(left);
    }
    if(!noorChatOutboxRead().length) try{ toast("اتبعتت الرسائل اللي كانت مستنية رجوع النت ✅"); }catch(e){}
  }catch(e){}finally{ noorChatFlushing=false; }
}
try{ window.addEventListener("online",function(){ setTimeout(noorChatFlushOutbox,600); }); }catch(e){}
window.__noorChatOutbox={read:noorChatOutboxRead,flush:noorChatFlushOutbox};

window.sendMessage = async function(){
    if(!noorSettingOn("customerChatEnabled")){toast("دردشة خدمة العملاء متوقفة حاليًا في هذا المتجر","error");return false;}
    if(!ensureCustomer()) return false;
    if(!NOOR_GUEST_REST && !await verifyCustomerAllowed()) return false;

    const input =
        document.getElementById(
            "chatInput"
        );

    const text =
        input.value.trim();

    if(!text) return false;

    /* مرحلة 4 أمان عميل: حدود سبام لطيفة قبل الحفظ، دون حظر عميل حقيقي */
    try{
        const nowMs = Date.now();
        window.__noorSendLog = (window.__noorSendLog||[]).filter(function(e){ return nowMs-e.at<60000; });
        const links = (text.match(/https?:\/\/|www\./gi)||[]).length;
        const shortener = /(bit\.ly|tinyurl|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd)/i.test(text);
        const prize = /(جائزة|جايزة|اربح|كسبت|فلوس مجانية|هدية مجانية|استلم جائزتك)/.test(text);
        const dup = window.__noorSendLog.filter(function(e){ return e.text===text; }).length;
        const rate = window.__noorSendLog.filter(function(e){ return nowMs-e.at<30000; }).length;
        if(links>=3 || (shortener&&prize)){
            toast("مش بنقدر نفتح روابط من بره المتجر هنا حفاظًا على أمانك. اكتب اسم المنتج أو ابعته على واتساب 01273248029");
            return false;
        }
        if(dup>=3 || rate>=10){
            toast("استنى ثواني 😊 رسائلك وصلت بسرعة، اجمع اللي محتاجه في رسالة واحدة");
            return false;
        }
        window.__noorSendLog.push({text:text, at:nowMs});
    }catch(e){}

    /* v443: هوية جوجل محفوظة على الجهاز بس جلسة Firebase ضاعت: ما نرفضش
       الرسالة ولا نمسح الهوية ولا نقول «سجّل بجوجل» وهو مسجّل أصلاً.
       دوسة الإرسال نفسها تفتح جوجل لاسترجاع الجلسة، وبعدها الرسالة
       تتبعت على طول من غير ما يعيد كتابتها. */
    if(customer && (customer.authProvider==="google" || String(customer.id||"").startsWith("google_"))){
        try{ await auth.authStateReady(); }catch(_){}
        const u=auth.currentUser;
        if(!u || u.isAnonymous){
            if(await noorIsDeletedAccount(customer.id)){ await noorEnforceDeletedAccount(); return false; }
            try{ localStorage.setItem("noor_chat_draft", text); }catch(_){}
            toast("أنت مسجّل بجوجل أصلاً، بنرجّع جلستك ونبعت رسالتك…");
            let restored=false;
            try{
                const provider=new GoogleAuthProvider();
                if(customer.email) provider.setCustomParameters({login_hint:customer.email});
                const result=await signInWithPopup(auth,provider);
                noorSessionMark();
                restored=!!(await saveGoogleCustomer(result.user));
            }catch(popupError){
                const code=popupError?.code||"";
                if(code==="auth/popup-blocked"||code==="auth/operation-not-supported-in-this-environment"||code==="auth/cancelled-popup-request"){
                    try{ await signInWithRedirect(auth,googleProvider); return false; }catch(_){}
                }
                console.warn("chat google session restore",code);
            }
            if(!restored){ toast("تعذر استرجاع جلسة جوجل دلوقتي، رسالتك لسه مكتوبة. دوس إرسال تاني.","error"); return false; }
        }
    }
    if(typeof navigator!=="undefined"&&navigator.onLine===false){
        noorChatQueueOffline(text);
        input.value="";
        try{ localStorage.removeItem("noor_chat_draft"); }catch(e){}
        try{ noorAssistantReply(text); }catch(e){}
        return false;
    }
    input.value = "";
    try{ localStorage.removeItem("noor_chat_draft"); }catch(e){}
    try{ noorWaAutoGrow(input); }catch(e){}
    const waReply = window.__noorWaReplyTo || null;
    const sentAt = Date.now();
    try{ noorWaClearReply(); }catch(e){}
    try{ noorWaTyping(true); }catch(e){}
    try{
        try{
            await saveMessageToFirestore(waReply ? {text, type:"text", replyTo:waReply} : {text, type:"text"});
        }catch(firstErr){
            if(!waReply) throw firstErr;
            /* القواعد رفضت حقل الاقتباس: نبعت الرسالة نفسها من غيره بدل ما تضيع */
            await saveMessageToFirestore({text, type:"text"});
        }
        try{ noorWaTyping(false); }catch(e){}
        try{ noorPlaySound("send"); }catch(e){}
        /* الزائر: قائمة الرسائل بتتحدّث من REST لأن الـsnapshot معلّق */
        try{
            if(NOOR_GUEST_REST){
                noorRestMessagesRead(customer.id,100).then(function(msgs){
                    window.__noorChatRendered=true;
                    renderMessages(msgs);
                }).catch(function(){});
            }
        }catch(_){}
        /* المساعد الذكي يرد فورًا في نفس خط الدردشة المدمجة */
        try{
            noorAssistantReply(text).then(function(reaction){
                try{ if(reaction) noorAssistantReactToCustomer(text,reaction,sentAt); }catch(_){}
                if(!NOOR_GUEST_REST) return;
                try{
                    noorRestMessagesRead(customer.id,100).then(function(msgs){
                        window.__noorChatRendered=true;
                        renderMessages(msgs);
                    }).catch(function(){});
                }catch(_){}
            }).catch(function(){});
        }catch(_){}
        return true;
    }catch(error){
        try{ noorWaTyping(false); }catch(e){}
        input.value = text;
        /* رفض الصلاحيات أو تغيّر الجلسة مش انقطاع نت: لا طابور أوفلاين ولا ادعاء كاذب */
        if(noorChatSendErrorKind(error)==="network") noorChatQueueOffline(text);
        else toast(noorChatSendErrorText(error),"error");
        console.warn("noor send failed", error);
        return false;
    }

};



/* ================= ملصقات GIF/CSS بصوت + حفظ + صنع ملصق v305 =================
   ملصقات متحركة خفيفة (CSS بدل ملفات GIF ثقيلة) بصوت WebAudio قصير يحترم
   كتم الصوت، وحفظ محلي عند العميل، وصنع ملصق بصورة/إيموشن وصوت قصير.
   الصوت هنا صوت ملصق فقط، وليس عودة للرسائل الصوتية العامة. */
const NOOR_GIF_STICKERS=[
  {id:"laugh",emoji:"😂",label:"ضحك",sound:"laugh",anim:"bounce"},
  {id:"heart",emoji:"❤️",label:"حب",sound:"heart",anim:"pulse"},
  {id:"fire",emoji:"🔥",label:"نار",sound:"fire",anim:"wiggle"},
  {id:"party",emoji:"🎉",label:"احتفال",sound:"party",anim:"spin"},
  {id:"clap",emoji:"👏",label:"تصفيق",sound:"clap",anim:"bounce"},
  {id:"thumb",emoji:"👍",label:"تمام",sound:"pop",anim:"pulse"},
  {id:"wow",emoji:"😍",label:"واو",sound:"wow",anim:"pulse"},
  {id:"spark",emoji:"✨",label:"لمعة",sound:"spark",anim:"spin"},
  {id:"coffee",emoji:"☕",label:"قهوة",sound:"pop",anim:"wiggle"},
  {id:"gift",emoji:"🎁",label:"هدية",sound:"party",anim:"bounce"},
  {id:"rocket",emoji:"🚀",label:"انطلاق",sound:"rocket",anim:"bounce"},
  {id:"bell",emoji:"🔔",label:"تنبيه",sound:"bell",anim:"wiggle"}
];
const NOOR_CLASSIC_STICKERS=[
  "https://em-content.zobj.net/source/apple/391/grinning-face-with-smiling-eyes_1f604.png",
  "https://em-content.zobj.net/source/apple/391/red-heart_2764-fe0f.png",
  "https://em-content.zobj.net/source/apple/391/thumbs-up_1f44d.png",
  "https://em-content.zobj.net/source/apple/391/fire_1f525.png",
  "https://em-content.zobj.net/source/apple/391/clapping-hands_1f44f.png",
  "https://em-content.zobj.net/source/apple/391/party-popper_1f389.png",
  "https://em-content.zobj.net/source/apple/391/sparkles_2728.png",
  "https://em-content.zobj.net/source/apple/391/smiling-face-with-heart-eyes_1f60d.png"
];
let noorStickerAudioEl=null;
function noorStickerPlaySound(sound,audioData){
  try{
    if(!noorSoundsEnabled()) return false;
    if(audioData && /^data:audio\//i.test(String(audioData))){
      if(noorStickerAudioEl){ try{noorStickerAudioEl.pause();}catch(_){} }
      noorStickerAudioEl=new Audio(String(audioData));
      noorStickerAudioEl.play().catch(function(){});
      return true;
    }
    noorAudioUnlocked=true;
    const ctx=noorAudioEnsure(); if(!ctx) return false;
    const t=ctx.currentTime+0.01;
    const seq={
      pop:[880,1318],laugh:[660,880,660,990],heart:[523,659,784],fire:[196,294,392,523],
      party:[523,659,784,1046],clap:[1200,900,1200,900],wow:[784,988,1318],
      spark:[1568,2093,1568],rocket:[392,523,659,880,1175],bell:[1318,1318,1568]
    }[String(sound||"pop")]||[880,1318];
    seq.forEach(function(f,i){ noorTone(ctx,f,t+i*0.09,0.11,0.045); });
    return true;
  }catch(e){ return false; }
}
window.noorStickerPlaySound=noorStickerPlaySound;
function noorSavedStickersKey(){
  let cid="guest"; try{ cid=(customer&&customer.id)||"guest"; }catch(_){}
  return "noor_saved_stickers_v1:"+cid;
}
function noorStickerNormalize(x){
  if(!x||typeof x!=="object") return null;
  const mediaUrl=String(x.mediaUrl||x.stickerUrl||"").slice(0,700000);
  const sticker=String(x.sticker||"").slice(0,16);
  if(!mediaUrl&&!sticker) return null;
  return {
    id:String(x.id||("stk_"+Math.abs((mediaUrl+sticker+String(x.stickerSound||"")).split("").reduce(function(a,c){return ((a<<5)-a+c.charCodeAt(0))|0;},0)))),
    mediaUrl:mediaUrl,sticker:sticker,
    stickerKind:String(x.stickerKind||(mediaUrl?"classic":"animated")).slice(0,24),
    stickerSound:String(x.stickerSound||"pop").slice(0,24),
    stickerAudio:String(x.stickerAudio||"").slice(0,450000),
    stickerAnim:["bounce","wiggle","pulse","spin"].includes(x.stickerAnim)?x.stickerAnim:"bounce",
    label:String(x.label||x.stickerLabel||"ملصق").slice(0,40),
    createdAt:Number(x.createdAt)||Date.now()
  };
}
function noorSavedStickers(){
  try{
    const a=JSON.parse(localStorage.getItem(noorSavedStickersKey())||"[]");
    return (Array.isArray(a)?a:[]).map(noorStickerNormalize).filter(Boolean).slice(0,40);
  }catch(e){ return []; }
}
function noorSavedStickersWrite(list){
  let items=(list||[]).map(noorStickerNormalize).filter(Boolean).slice(0,40);
  while(items.length && JSON.stringify(items).length>1400000) items.pop();
  try{ localStorage.setItem(noorSavedStickersKey(),JSON.stringify(items)); return items; }
  catch(e){
    while(items.length>1){
      items.pop();
      try{ localStorage.setItem(noorSavedStickersKey(),JSON.stringify(items)); return items; }catch(_){}
    }
    throw e;
  }
}
function noorSaveStickerObject(obj,quiet){
  const item=noorStickerNormalize(obj);
  if(!item){ if(!quiet) toast("مش قادر أحفظ الملصق ده","error"); return null; }
  const list=noorSavedStickers().filter(function(x){ return x.id!==item.id; });
  list.unshift(item);
  try{
    noorSavedStickersWrite(list);
    if(!quiet) toast("اتحفظ الملصق عندك 🔖");
    try{ noorRenderStickerPicker(); }catch(_){}
    return item;
  }catch(e){
    if(!quiet) toast("مساحة الحفظ على الجهاز مليانة، امسح ملصق محفوظ الأول","error");
    return null;
  }
}
window.noorSaveStickerObject=noorSaveStickerObject;
window.noorRemoveSavedSticker=function(id){
  try{
    noorSavedStickersWrite(noorSavedStickers().filter(function(x){ return x.id!==String(id); }));
    noorRenderStickerPicker();
    toast("اتشال من ملصقاتك المحفوظة");
  }catch(e){ toast("تعذر حذف الملصق المحفوظ","error"); }
};
function noorStickerFromMessage(m){
  return noorStickerNormalize({
    id:"msg_"+String((m&&m.id)||Date.now()),
    mediaUrl:(m&&(m.mediaUrl||m.stickerUrl))||"",
    sticker:(m&&m.sticker)||"",
    stickerKind:m&&m.stickerKind,stickerSound:m&&m.stickerSound,
    stickerAudio:m&&m.stickerAudio,stickerAnim:m&&m.stickerAnim,
    label:(m&&(m.stickerLabel||m.label))||"ملصق"
  });
}
function noorFindStickerMessage(id){
  return (window.__noorStoreMsgs||[]).find(function(m){ return String(m.id)===String(id); })||null;
}
window.noorStickerPlayMessage=function(id){
  const m=noorFindStickerMessage(id);
  if(m) noorStickerPlaySound(m.stickerSound||"pop",m.stickerAudio||"");
};
window.noorSaveStickerMessage=function(id,btn){
  const m=noorFindStickerMessage(id);
  if(!m){ toast("الملصق مش موجود دلوقتي","error"); return; }
  const saved=noorSaveStickerObject(noorStickerFromMessage(m));
  if(saved&&btn) btn.textContent="اتحفظ ✓";
};
function noorStickerMarkup(message){
  const m=message||{};
  const media=String(m.mediaUrl||m.stickerUrl||"");
  const emoji=String(m.sticker||"");
  const anim=["bounce","wiggle","pulse","spin"].includes(m.stickerAnim)?m.stickerAnim:"bounce";
  const visual=media
    ? '<img decoding="async" loading="lazy" src="'+escapeHTML(media)+'" class="chat-sticker-msg noor-anim-'+anim+'" alt="ملصق" onerror="noorChatImgFail(this)">'
    : '<span class="noor-sticker-emo noor-anim-'+anim+'">'+escapeHTML(emoji||"✨")+'</span>';
  const mid=encodeURIComponent(String(m.id||""));
  const hasSound=!!(m.stickerSound||m.stickerAudio);
  return '<span class="noor-sticker-msg-wrap">'
    +'<button type="button" class="noor-sticker-play" title="شغّل صوت الملصق" aria-label="شغّل صوت الملصق" onclick="noorStickerPlayMessage(decodeURIComponent(\''+mid+'\'))">'+visual+'</button>'
    +'<span class="noor-sticker-actions">'
    +(hasSound?'<button type="button" onclick="noorStickerPlayMessage(decodeURIComponent(\''+mid+'\'))">🔊 صوت</button>':"")
    +'<button type="button" onclick="noorSaveStickerMessage(decodeURIComponent(\''+mid+'\'),this)">🔖 حفظ</button>'
    +'</span></span>';
}
window.noorStickerMarkup=noorStickerMarkup;
async function noorSendStickerObject(obj){
  if(!ensureCustomer()) return false;
  if(!await verifyCustomerAllowed()) return false;
  const item=noorStickerNormalize(obj);
  if(!item){ toast("اختر ملصق الأول","error"); return false; }
  const picker=document.getElementById("stickerPicker");
  if(picker) picker.classList.remove("show");
  const payload={
    type:"sticker",text:"[ملصق]",
    mediaUrl:item.mediaUrl,sticker:item.sticker,
    stickerKind:item.stickerKind,stickerSound:item.stickerSound,
    stickerAudio:item.stickerAudio,stickerAnim:item.stickerAnim,
    stickerLabel:item.label
  };
  try{
    await saveMessageToFirestore(payload);
  }catch(e){
    /* حدود Firestore/القواعد: جرّب نسخة أخف من غير صوت مخصص/صورة كبيرة */
    try{
      await saveMessageToFirestore({
        type:"sticker",text:"[ملصق]",
        mediaUrl:/^data:/i.test(item.mediaUrl)?"":item.mediaUrl,
        sticker:item.sticker||"✨",stickerKind:item.stickerKind,
        stickerSound:item.stickerSound,stickerAnim:item.stickerAnim,stickerLabel:item.label
      });
      toast("اتبعت الملصق، بس الصوت/الصورة الكبيرة ما اتحفظوش في الرسالة","error");
    }catch(_){ return false; }
  }
  noorStickerPlaySound(item.stickerSound,item.stickerAudio);
  return true;
}
window.noorSendStickerObject=noorSendStickerObject;
window.noorSendGifSticker=function(id){
  const s=NOOR_GIF_STICKERS.find(function(x){ return x.id===String(id); });
  if(!s) return;
  noorSendStickerObject({sticker:s.emoji,stickerKind:"animated",stickerSound:s.sound,stickerAnim:s.anim,label:s.label});
};
window.noorSendSavedSticker=function(id){
  const s=noorSavedStickers().find(function(x){ return x.id===String(id); });
  if(s) noorSendStickerObject(s);
};
function noorStickerVisualHTML(item){
  if(item.mediaUrl) return '<img decoding="async" loading="lazy" src="'+escapeHTML(item.mediaUrl)+'" alt="">';
  return '<span class="emo noor-anim-'+escapeHTML(item.stickerAnim||"bounce")+'">'+escapeHTML(item.sticker||"✨")+'</span>';
}
const NOOR_EMOJI_CATS=[
  {id:"recent",icon:"🕘",label:"الأخيرة",items:[]},
  {id:"faces",icon:"😀",label:"Emoji & People",items:[["😂","ضحك laugh"],["😘","قبلة kiss"],["❤️","قلب heart love"],["😍","حب love"],["😄","ابتسامة smile"],["😁","فرحة grin"],["👍","تمام like thumb"],["😌","راحة relief"],["😀","سعيد happy"],["😭","بكاء cry"],["💋","قبلة lips"],["😒","ملل"],["😳","دهشة wow"],["😜","مزاح wink"],["🙈","خجل monkey"],["😊","ابتسامة smile"],["😢","حزن sad"],["😆","ضحك laugh"],["😱","خوف scream"],["😡","غضب angry"],["😏","ابتسامة smirk"],["😞","حزن"],["😅","عرق sweat"],["😚","قبلة"],["😴","نوم sleep"],["😎","نظارة cool"],["🤔","تفكير think"],["🙏","دعاء please"],["🥰","حب love"],["😇","ملاك angel"],["🤣","ضحك laugh"],["🥹","تأثر"],["😋","لذيذ yummy"]]},
  {id:"gestures",icon:"👋",label:"إيماءات",items:[["👋","سلام hello"],["👏","تصفيق clap"],["👍","تمام"],["👎","لا dislike"],["🙌","احتفال"],["🤝","اتفاق handshake"],["✌️","نصر peace"],["👌","ممتاز ok"],["💪","قوة strong"],["🫶","حب heart"]]},
  {id:"things",icon:"🎁",label:"حاجات",items:[["🔥","نار fire"],["🎉","احتفال party"],["✨","لمعة sparkles"],["💡","فكرة idea"],["🛒","سلة cart"],["🏠","بيت home"],["🍳","مطبخ kitchen"],["☕","قهوة coffee"],["📦","طلب package"],["🚚","توصيل delivery"],["💰","فلوس money"],["✅","صح done"],["❌","غلط no"],["⏰","وقت time"],["📍","مكان location"],["📞","تليفون phone"],["🌙","ليل moon"],["⭐","نجمة star"],["💯","ممتاز 100"],["🎁","هدية gift"],["🚀","انطلاق rocket"],["🔔","تنبيه bell"]]}
];
window.__noorPickerTab=window.__noorPickerTab||"stickers";
window.__noorPickerQuery=window.__noorPickerQuery||"";
window.__noorPickerCat=window.__noorPickerCat||"faces";
window.noorPickerSetTab=function(tab){ window.__noorPickerTab=["emoji","stickers","gifs"].includes(tab)?tab:"emoji"; noorRenderStickerPicker(); };
window.noorPickerSetCat=function(cat){ window.__noorPickerCat=cat; if(cat==="saved"||cat==="classic") window.__noorPickerTab="stickers"; else if(cat==="animated"||cat==="create") window.__noorPickerTab="gifs"; else window.__noorPickerTab="emoji"; noorRenderStickerPicker(); };
window.noorPickerSearch=function(input){ window.__noorPickerQuery=String(input&&input.value||""); const pos=input?input.selectionStart:0; noorRenderStickerPicker(); const el=document.getElementById("noorPickerSearch"); if(el){ el.focus(); try{ el.setSelectionRange(pos,pos); }catch(_){}} };
function noorPickerMatch(text){ const q=String(window.__noorPickerQuery||"").trim().toLowerCase(); return !q||String(text||"").toLowerCase().includes(q); }
function noorRecentEmojis(){ try{ const a=JSON.parse(localStorage.getItem("noor_recent_emojis")||"[]"); return Array.isArray(a)?a.filter(Boolean).slice(0,24):[]; }catch(_){ return []; } }
function noorPickerEmojiHTML(){
  const q=String(window.__noorPickerQuery||"").trim();
  let html="";
  const cats=q?NOOR_EMOJI_CATS.filter(c=>c.id!=="recent"):(window.__noorPickerCat==="recent"?NOOR_EMOJI_CATS.filter(c=>c.id==="recent"):NOOR_EMOJI_CATS.filter(c=>c.id!=="recent"));
  cats.forEach(function(cat){
    let items=cat.id==="recent"?noorRecentEmojis().map(e=>[e,"recent أخيرة"]):cat.items;
    items=items.filter(function(it){ return noorPickerMatch(it[0]+" "+it[1]+" "+cat.label); });
    if(!items.length) return;
    html+='<div class="noor-picker-section"><span>'+escapeHTML(cat.label)+'</span><small>'+items.length+'</small></div><div class="noor-emoji-grid">'
      +items.map(function(it){ return '<button type="button" title="'+escapeHTML(it[1])+'" aria-label="'+escapeHTML(it[1])+'" onclick="noorWaInsertEmoji(\''+it[0]+'\')">'+it[0]+'</button>'; }).join("")+'</div>';
  });
  return html||'<div class="noor-picker-empty">مفيش إيموجي بالاسم ده. جرّب «قلب» أو «ضحك» أو امسح البحث.</div>';
}
function noorPickerSavedHTML(saved){
  const list=(saved||[]).filter(function(s){ return noorPickerMatch(s.label+" "+s.sticker+" محفوظة saved"); });
  return '<div class="noor-picker-section"><span>🔖 المحفوظة عندك</span><small>'+list.length+'</small></div><div class="noor-sticker-grid">'
    +(list.length?list.map(function(s){
        return '<div class="noor-gif-sticker" role="button" tabindex="0" onclick="noorSendSavedSticker(decodeURIComponent(\''+encodeURIComponent(s.id)+'\'))" aria-label="ملصق محفوظ '+escapeHTML(s.label)+'">'
          +'<span class="snd">🔊</span>'+noorStickerVisualHTML(s)+'<small>'+escapeHTML(s.label)+'</small>'
          +'<button type="button" class="noor-sticker-remove" title="شيل من المحفوظة" aria-label="شيل من المحفوظة" onclick="event.stopPropagation();noorRemoveSavedSticker(decodeURIComponent(\''+encodeURIComponent(s.id)+'\'))">×</button></div>';
      }).join(""):'<div class="noor-sticker-empty">لسه مفيش ملصقات محفوظة. اضغط «حفظ» تحت أي ملصق يوصلك وهيتضاف هنا.</div>')
    +'</div>';
}
function noorPickerClassicHTML(){
  const list=NOOR_CLASSIC_STICKERS.filter(function(url){ return noorPickerMatch(url+" كلاسيكية classic sticker"); });
  return '<div class="noor-picker-section"><span>الكلاسيكية</span><small>'+list.length+'</small></div><div class="noor-sticker-grid">'
    +(list.length?list.map(function(url){
        return '<button type="button" class="noor-gif-sticker" onclick="sendSticker(\''+url+'\')" aria-label="ملصق كلاسيكي"><span class="snd">🔊</span><img decoding="async" loading="lazy" src="'+url+'" alt=""></button>';
      }).join(""):'<div class="noor-sticker-empty">مفيش ملصق كلاسيكي بالبحث ده.</div>')
    +'</div>';
}
function noorPickerGifHTML(){
  const list=NOOR_GIF_STICKERS.filter(function(s){ return noorPickerMatch(s.emoji+" "+s.label+" "+s.id+" gif متحركة بصوت"); });
  return '<div class="noor-picker-section"><span>🎞️ GIF متحركة بصوت</span><small>اضغط يتبعت بصوته</small></div><div class="noor-sticker-grid">'
    +(list.length?list.map(function(s){
        return '<button type="button" class="noor-gif-sticker" onclick="noorSendGifSticker(\''+s.id+'\')" aria-label="ملصق '+escapeHTML(s.label)+'"><span class="snd">🔊</span><span class="emo noor-anim-'+s.anim+'">'+s.emoji+'</span><small>'+escapeHTML(s.label)+'</small></button>';
      }).join(""):'<div class="noor-sticker-empty">مفيش GIF بالبحث ده. جرّب «حب» أو «ضحك».</div>')
    +'</div>';
}
function noorPickerCreatorHTML(){
  return '<button type="button" class="noor-sticker-create-btn" onclick="noorToggleStickerCreator()">➕ اعمل ملصق بصوت</button>'
    +'<div class="noor-sticker-creator" id="noorStickerCreator" hidden>'
    +'<strong>اعمل ملصقك</strong>'
    +'<label for="noorStickerEmoji">إيموشن</label><input type="text" id="noorStickerEmoji" maxlength="8" value="😍" oninput="noorStickerCreatorPreview()">'
    +'<label for="noorStickerImage">أو صورة / GIF من جهازك</label><input type="file" id="noorStickerImage" accept="image/*,.gif" onchange="noorStickerCreatorImage(this)">'
    +'<label for="noorStickerSound">صوت جاهز</label><select id="noorStickerSound" onchange="noorStickerCreatorPreview()">'
    +'<option value="pop">فرقعة</option><option value="laugh">ضحك</option><option value="heart">قلب</option><option value="party">احتفال</option><option value="clap">تصفيق</option><option value="spark">لمعة</option><option value="bell">جرس</option><option value="rocket">انطلاق</option></select>'
    +'<label for="noorStickerAudio">أو صوت قصير من جهازك</label><input type="file" id="noorStickerAudio" accept="audio/*" onchange="noorStickerCreatorAudio(this)">'
    +'<div class="noor-sticker-creator-row"><button type="button" id="noorStickerRecordBtn" onclick="noorStickerCreatorRecord()">🎙️ سجّل صوت ٣ ثواني</button><button type="button" onclick="noorStickerCreatorPlay()">🔊 جرّب الصوت</button></div>'
    +'<div class="noor-sticker-preview" id="noorStickerPreview"></div>'
    +'<div class="noor-sticker-creator-row"><button type="button" onclick="noorStickerCreatorSave(false)">🔖 احفظ عندي</button><button type="button" class="primary" onclick="noorStickerCreatorSave(true)">احفظ وابعت</button></div>'
    +'<small style="display:block;margin-top:8px;color:#bcd7ff;line-height:1.7">الصورة والصوت لازم يكونوا صغيرين عشان يتبعتوا في الرسالة. الحفظ على جهازك/حسابك الحالي.</small>'
    +'</div>';
}
function noorRenderStickerPicker(){
  const picker=document.getElementById("stickerPicker");
  if(!picker) return;
  const saved=noorSavedStickers();
  const tab=["emoji","stickers","gifs"].includes(window.__noorPickerTab)?window.__noorPickerTab:"stickers";
  const cat=window.__noorPickerCat||"faces";
  const body=tab==="emoji"?noorPickerEmojiHTML()
    :tab==="gifs"?noorPickerGifHTML()+noorPickerSavedHTML(saved)+noorPickerCreatorHTML()
    :noorPickerSavedHTML(saved)+noorPickerClassicHTML()+noorPickerCreatorHTML();
  picker.innerHTML=
    '<div class="noor-picker-tabs" role="tablist" aria-label="الإيموجي والملصقات وGIF">'
    +'<button type="button" role="tab" aria-selected="'+(tab==="emoji")+'" class="'+(tab==="emoji"?"active":"")+'" onclick="noorPickerSetTab(\'emoji\')">Emoji</button>'
    +'<button type="button" role="tab" aria-selected="'+(tab==="stickers")+'" class="'+(tab==="stickers"?"active":"")+'" onclick="noorPickerSetTab(\'stickers\')">Stickers</button>'
    +'<button type="button" role="tab" aria-selected="'+(tab==="gifs")+'" class="'+(tab==="gifs"?"active":"")+'" onclick="noorPickerSetTab(\'gifs\')">GIFs</button></div>'
    +'<div class="noor-picker-searchrow"><label class="noor-picker-search"><span aria-hidden="true">⌕</span><input id="noorPickerSearch" type="search" placeholder="Search" aria-label="ابحث في الإيموجي والملصقات" value="'+escapeHTML(window.__noorPickerQuery||"")+'" oninput="noorPickerSearch(this)"></label>'
    +'<div class="noor-picker-cats" aria-label="فئات سريعة">'
    +'<button type="button" title="المحفوظة" aria-label="المحفوظة" class="'+(cat==="saved"?"active":"")+'" onclick="noorPickerSetCat(\'saved\')">♡</button>'
    +'<button type="button" title="تمام" aria-label="تمام" onclick="noorWaInsertEmoji(\'👍\')">👍</button>'
    +'<button type="button" title="احتفال" aria-label="احتفال" onclick="noorPickerSetCat(\'animated\')">🎉</button>'
    +'<button type="button" title="وجوه" aria-label="وجوه" class="'+(cat==="faces"?"active":"")+'" onclick="noorPickerSetCat(\'faces\')">😀</button>'
    +'<button type="button" title="حزين" aria-label="حزين" onclick="noorWaInsertEmoji(\'😢\')">😢</button></div></div>'
    +'<div class="noor-picker-body">'+body+'</div>'
    +'<div class="noor-picker-foot" aria-label="أقسام المنتقي">'
    +'<button type="button" title="الأخيرة" aria-label="الأخيرة" class="'+(cat==="recent"?"active":"")+'" onclick="noorPickerSetCat(\'recent\')">🕘<small>أخيرة</small></button>'
    +'<button type="button" title="وجوه وناس" aria-label="وجوه وناس" class="'+(cat==="faces"?"active":"")+'" onclick="noorPickerSetCat(\'faces\')">😀<small>وجوه</small></button>'
    +'<button type="button" title="إيماءات" aria-label="إيماءات" class="'+(cat==="gestures"?"active":"")+'" onclick="noorPickerSetCat(\'gestures\')">👋<small>إيماءات</small></button>'
    +'<button type="button" title="حاجات" aria-label="حاجات" class="'+(cat==="things"?"active":"")+'" onclick="noorPickerSetCat(\'things\')">🎁<small>حاجات</small></button>'
    +'<button type="button" title="ملصقات محفوظة" aria-label="ملصقات محفوظة" class="'+(cat==="saved"?"active":"")+'" onclick="noorPickerSetCat(\'saved\')">🔖<small>محفوظة</small></button>'
    +'<button type="button" title="GIF بصوت" aria-label="GIF بصوت" class="'+(cat==="animated"?"active":"")+'" onclick="noorPickerSetCat(\'animated\')">🎞️<small>GIF</small></button>'
    +'<span class="spacer"></span>'
    +'<button type="button" title="اعمل ملصق بصوت" aria-label="اعمل ملصق بصوت" onclick="noorPickerSetCat(\'create\');setTimeout(noorToggleStickerCreator,30)">➕<small>اعمل</small></button>'
    +'<button type="button" title="إغلاق" aria-label="إغلاق المنتقي" onclick="toggleStickerPicker(window.__noorPickerTab)">×</button></div>';
  noorStickerCreatorPreview();
}
window.noorRenderStickerPicker=noorRenderStickerPicker;
window.__noorStickerCreator={image:"",audio:"",recorder:null,stream:null,timer:null};
window.noorToggleStickerCreator=function(){
  const box=document.getElementById("noorStickerCreator");
  if(!box){ noorRenderStickerPicker(); return window.noorToggleStickerCreator(); }
  box.hidden=!box.hidden;
  if(!box.hidden) box.scrollIntoView({behavior:"smooth",block:"nearest"});
};
function noorStickerCreatorObject(){
  const emoji=String(document.getElementById("noorStickerEmoji")?.value||"😍").trim().slice(0,8)||"😍";
  const sound=String(document.getElementById("noorStickerSound")?.value||"pop");
  const st=window.__noorStickerCreator||{};
  return noorStickerNormalize({
    id:"custom_"+Date.now(),
    mediaUrl:st.image||"",sticker:st.image?"":emoji,
    stickerKind:"custom",stickerSound:sound,stickerAudio:st.audio||"",
    stickerAnim:"bounce",label:"ملصقي"
  });
}
window.noorStickerCreatorPreview=function(){
  const box=document.getElementById("noorStickerPreview");
  if(!box) return;
  const item=noorStickerCreatorObject();
  box.innerHTML=(item?noorStickerVisualHTML(item):"")
    +'<small>'+(window.__noorStickerCreator.audio?"صوتك القصير جاهز 🎙️":"الصوت الجاهز هيشتغل مع الملصق 🔊")
    +'<br>هيتحفظ عندك في «المحفوظة».</small>';
};
window.noorStickerCreatorPlay=function(){
  const item=noorStickerCreatorObject();
  if(item) noorStickerPlaySound(item.stickerSound,item.stickerAudio);
};
window.noorStickerCreatorImage=async function(input){
  const file=input&&input.files?input.files[0]:null;
  if(!file) return;
  try{
    if(file.type==="image/gif" && file.size<=350000){
      window.__noorStickerCreator.image=await new Promise(function(res,rej){
        const r=new FileReader(); r.onload=function(){res(r.result);}; r.onerror=rej; r.readAsDataURL(file);
      });
    }else{
      const canvas=await noorShrinkImage(file,256);
      let data=canvas.toDataURL("image/webp",0.72);
      if(data.length>260000) data=canvas.toDataURL("image/jpeg",0.62);
      if(data.length>360000) throw new Error("image-too-large");
      window.__noorStickerCreator.image=data;
    }
    noorStickerCreatorPreview();
    toast("الصورة جاهزة للملصق ✅");
  }catch(e){ toast("الصورة كبيرة أو مش مدعومة، جرّب صورة أصغر","error"); }
  input.value="";
};
window.noorStickerCreatorAudio=async function(input){
  const file=input&&input.files?input.files[0]:null;
  if(!file) return;
  if(file.size>300000){ toast("الصوت لازم يكون قصير وصغير (أقل من ٣٠٠ كيلوبايت)","error"); input.value=""; return; }
  try{
    window.__noorStickerCreator.audio=await new Promise(function(res,rej){
      const r=new FileReader(); r.onload=function(){res(r.result);}; r.onerror=rej; r.readAsDataURL(file);
    });
    noorStickerCreatorPreview();
    toast("الصوت جاهز للملصق 🔊");
  }catch(e){ toast("تعذر قراءة الصوت","error"); }
  input.value="";
};
window.noorStickerCreatorRecord=async function(){
  const st=window.__noorStickerCreator;
  const btn=document.getElementById("noorStickerRecordBtn");
  if(st.recorder && st.recorder.state==="recording"){ st.recorder.stop(); return; }
  if(!navigator.mediaDevices||!window.MediaRecorder){ toast("التسجيل مش مدعوم في المتصفح ده، اختر صوت جاهز أو ملف صوت","error"); return; }
  try{
    st.stream=await navigator.mediaDevices.getUserMedia({audio:true});
    const chunks=[];
    st.recorder=new MediaRecorder(st.stream);
    st.recorder.ondataavailable=function(e){ if(e.data&&e.data.size) chunks.push(e.data); };
    st.recorder.onstop=async function(){
      clearTimeout(st.timer);
      try{ st.stream.getTracks().forEach(function(t){t.stop();}); }catch(_){}
      if(btn){ btn.textContent="🎙️ سجّل صوت ٣ ثواني"; btn.classList.remove("recording"); }
      const blob=new Blob(chunks,{type:st.recorder.mimeType||"audio/webm"});
      if(blob.size>300000){ toast("التسجيل كبير، جرّب أقصر","error"); return; }
      st.audio=await new Promise(function(res,rej){
        const r=new FileReader(); r.onload=function(){res(r.result);}; r.onerror=rej; r.readAsDataURL(blob);
      });
      noorStickerCreatorPreview();
      toast("اتسجل صوت الملصق 🎙️");
    };
    st.recorder.start();
    if(btn){ btn.textContent="⏹️ وقّف التسجيل"; btn.classList.add("recording"); }
    st.timer=setTimeout(function(){ if(st.recorder&&st.recorder.state==="recording") st.recorder.stop(); },3000);
  }catch(e){ toast("محتاج إذن الميكروفون عشان تسجل صوت الملصق","error"); }
};
window.noorStickerCreatorSave=async function(send){
  const item=noorStickerCreatorObject();
  if(!item){ toast("اختر إيموشن أو صورة الأول","error"); return; }
  const saved=noorSaveStickerObject(item);
  if(!saved) return;
  if(send) await noorSendStickerObject(saved);
  else noorRenderStickerPicker();
};

// إرسال ملصق
window.sendSticker = async function(stickerUrl){
    await noorSendStickerObject({mediaUrl:stickerUrl,sticker:"",stickerKind:"classic",stickerSound:"pop",label:"ملصق"});
};


// رفع واختيار صورة وإرسالها
async function compressImageToWebP(file,maxSide=1280,quality=0.76){
    if(!file.type.startsWith("image/")) throw new Error("Not an image");
    const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
    const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=dataUrl;});
    const scale=Math.min(1,maxSide/Math.max(img.width,img.height));
    const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.getContext("2d",{alpha:false}).drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/webp",quality);
}

/* تصغير الصورة قبل الحفظ: مستند فايرستور محدود بحجم 1 ميجابايت، وصورة الموبايل أكبر من ذلك */
/* v375: صورة الشات بتتحفظ base64 جوه مستند الرسالة (مفيش Storage على الخطة المجانية).
   بنصغّرها لآخر حد مقبول: أطول ضلع ١٠٠٠px، جودة ٠.٧، وسقف صارم ١٢٠ كيلوبايت. */
const NOOR_CHAT_PHOTO_MAX_BYTES = 120 * 1024;
const NOOR_CHAT_PHOTO_B64_MAX = Math.floor(NOOR_CHAT_PHOTO_MAX_BYTES * 1.37);
async function noorChatPhotoDataUrl(file){
  let canvas = await noorShrinkImage(file, 1000);
  const sides = [1000, 820, 680, 560, 460];
  const qualities = [0.7, 0.62, 0.54, 0.46, 0.38, 0.3];
  let best = "";
  for (const side of sides) {
    if (side !== 1000) canvas = await noorShrinkImage(file, side);
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL("image/jpeg", q);
      best = dataUrl;
      if (dataUrl.length <= NOOR_CHAT_PHOTO_B64_MAX) return dataUrl;
    }
  }
  const err = new Error("PHOTO_TOO_LARGE");
  err.lastLength = best ? best.length : 0;
  throw err;
}
function noorShrinkImage(file, maxSide){
    return new Promise((resolve,reject)=>{
        const url=URL.createObjectURL(file);
        const img=new Image();
        img.onload=()=>{
            try{
                const scale=Math.min(1, maxSide/Math.max(img.width||1, img.height||1));
                const w=Math.max(1, Math.round((img.width||1)*scale));
                const h=Math.max(1, Math.round((img.height||1)*scale));
                const canvas=document.createElement('canvas');
                canvas.width=w; canvas.height=h;
                const ctx=canvas.getContext('2d');
                ctx.drawImage(img,0,0,w,h);
                URL.revokeObjectURL(url);
                resolve(canvas);
            }catch(e){ URL.revokeObjectURL(url); reject(e); }
        };
        img.onerror=()=>{ URL.revokeObjectURL(url); reject(new Error("IMAGE_READ")); };
        img.src=url;
    });
}

window.handleImageUpload = async function(event){

    const file = event.target.files[0];
    if(!file) return;

    if(!ensureCustomer()) return;
    if(!await verifyCustomerAllowed()) { event.target.value=""; return; }
    if(!file.type || !file.type.startsWith("image/")){
        toast("الملف ده مش صورة","error");
        event.target.value="";
        return;
    }

    toast("جاري تجهيز الصورة...", "notification");

    try{
        const dataUrl=await noorChatPhotoDataUrl(file);
        await saveMessageToFirestore({
            mediaUrl: dataUrl,
            type: "image",
            text: "[صورة]"
        });
        try{ noorPlaySound("send"); }catch(e){}
        toast("تم إرسال الصورة بنجاح");
        try{ await noorChatImageAssistantReply(canvas,{name:file.name||"",sizeKB:Math.round((file.size||0)/1024)}); }catch(e){ console.warn("image assistant reply",e); }
    }catch(error){
        console.error("Chat image send:", error);
        toast("تعذر إرسال الصورة. جرّب صورة أصغر.","error");
    }
    event.target.value = "";

};



// حفظ الرسالة في فايبربيس
const PRIVATE_CHAT_DELETE_WINDOW_MS = 2*60*1000;

window.deleteOwnCustomerChatMessage = async function(messageId,source){
    if(!ensureCustomer()) return;
    if(!confirm("حذف رسالتك من المحادثة؟")) return;
    try{
        const id=String(messageId||"");
        if(!id) return toast("الرسالة غير موجودة","error");
        /* الرسالة المعروضة هي مصدر التحقق الأول؛ قراءة SDK إضافية كانت ممكن تعلّق أو تترفض
           رغم إن الزائر كتب وقرأ بنجاح عبر REST، فكانت سبب «تعذّر حذف الرسالة». */
        let data=(window.__noorStoreMsgs||[]).find(m=>String(m.id)===id)||null;
        if(!data && customer.authProvider==="anonymous" && NOOR_GUEST_REST){
            const rows=await noorRestMessagesRead(customer.id,100);
            data=rows.find(m=>String(m.id)===id)||null;
        }
        const ref=doc(db,"customers",customer.id,"messages",id);
        if(!data){
            const snap=await getDoc(ref);
            if(!snap.exists()) return toast("الرسالة غير موجودة","error");
            data=snap.data();
        }
        if(data.deleted===true) return toast("الرسالة اتحذفت قبل كده");
        if(data.sender!=="customer" || (data.customerId && data.customerId!==customer.id))
            return toast("يمكنك حذف رسائلك أنت فقط","error");
        const sentAt=noorChatMsgTimeMs(data);
        if(!sentAt || (Date.now()-sentAt) > (window.__noorDeleteWin || PRIVATE_CHAT_DELETE_WINDOW_MS))
            return toast("انتهت مهلة حذف الرسالة (دقيقتان)","error");
        try{ window.noorDeleteFly(source); }catch(_){}
        if(customer.authProvider==="anonymous" && NOOR_GUEST_REST){
            try{
                await noorRestMessageDelete(customer.id,id);
            }catch(hardError){
                /* لو القواعد منعت الحذف النهائي، جرّب إخفاءً محدثًا يختفي عند العميل والأدمن */
                try{
                    await noorRestMessagePatch(customer.id,id,{deleted:true,deletedAt:new Date(),deletedBy:"customer",text:"",mediaUrl:"",sticker:""});
                }catch(_){
                    await noorRestMessagePatch(customer.id,id,{deleted:true});
                }
            }
        }else{
            try{
                await deleteDoc(ref);
            }catch(hardError){
                try{
                    await updateDoc(ref,{deleted:true,deletedAt:serverTimestamp(),deletedBy:"customer",text:"",mediaUrl:"",sticker:""});
                }catch(_){
                    await updateDoc(ref,{deleted:true});
                }
            }
        }
        window.__noorStoreMsgs=(window.__noorStoreMsgs||[]).filter(m=>String(m.id)!==id);
        renderMessages(window.__noorStoreMsgs);
        toast("تم حذف رسالتك");
    }catch(error){
        console.error("Delete own chat message:",error);
        toast(noorDeleteErrorText(error),"error");
    }
};

async function saveMessageToFirestore(messageData){
    if(customer?.authProvider!=="anonymous" && !await verifyCustomerAllowed()) return;
    try{
        await noorGuestWriteMessage(
            customer.id,
            {
                ...messageData,
                sender:"customer",
                customerId:customer.id,
                customerName:customer.name||"زائر",
                createdAt:serverTimestamp(),
                readByAdmin:false
            }
        );

        if(customer.authProvider==="anonymous" && NOOR_GUEST_REST){
            try{ await noorRestPatchCustomer(customer.id,{lastMessage:messageData.text||"[محتوى مرئي]",lastMessageAt:new Date(),lastSeen:new Date()}); }
            catch(e){ console.warn("Guest inbox summary failed",e.message); }
            return true;
        }
        /* تحديث آخر رسالة مش لازم يعطّل الإرسال: لو الـSDK علّق نكمّل عادي */
        try{
            await Promise.race([
                setDoc(
                    doc(db,"customers",customer.id),
                    {
                        name:customer.name,
                        customerId:customer.id,
                        lastMessage: messageData.text || "[محتوى مرئي]",
                        lastMessageAt:serverTimestamp(),
                        lastSeen:serverTimestamp()
            },
                    {merge:true}
                ),
                new Promise(function(_,reject){ setTimeout(function(){ reject(new Error('sdk-lastmessage-stall')); }, 3000); })
            ]);
        }catch(_){ }

    }catch(error){
        console.error(error);
        throw error;
    }
    return true;
}


/* ================= SCROLL ================= */

window.scrollToProducts = function(){

    document
        .getElementById("productsSection")
        .scrollIntoView({
            behavior:"smooth"
        });

    setTimeout(()=>{
        document
            .getElementById("searchInput")
            .focus();
    },600);

};


/* ================= NOOR PUBLIC CHAT V13 ================= */
const NOOR_PUBLIC_CHAT_REACTIONS = ["❤️","👍","😂","😍","👏","🔥","😮"];
function noorChatSafeUrl(url){try{const u=new URL(String(url||""),location.href);return u.protocol==="https:"||u.protocol==="http:"?u.href:"";}catch(e){return "";}}
function noorPublicChatMessageTime(ts){return publicChatTime(ts)||"الآن";}
function noorPublicChatAttachmentMarkup(att){
    if(!att||!att.url)return "";const url=noorChatSafeUrl(att.url);if(!url)return "";
    const name=escapeHTML(att.name||"ملف مرفق");const type=String(att.type||"");
    if(type.startsWith("image/"))return `<a class="public-chat-attachment" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHTML(url)}" loading="lazy" alt="${name}"><span>${name}</span></a>`;
    return `<a class="public-chat-attachment" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-file-pdf"></i> ${name} · فتح الملف</a>`;
}
function noorPublicChatReplyMarkup(reply){if(!reply)return "";return `<div class="public-chat-reply-quote"><strong>${escapeHTML(reply.name||"عضو")}</strong>${escapeHTML(String(reply.text||"رسالة").slice(0,120))}</div>`;}
function noorPublicChatReactionMarkup(messageId){
    const rows=publicChatReactionRows.filter(r=>r.messageId===messageId);const grouped=new Map();
    rows.forEach(r=>{const key=r.emoji||"❤️";const val=grouped.get(key)||{count:0,mine:false};val.count++;if(r.customerId===customer?.id)val.mine=true;grouped.set(key,val);});
    const shown=[...grouped.entries()].slice(0,7).map(([emoji,v])=>`<button type="button" class="${v.mine?"mine":""}" onclick='togglePublicChatReaction(${JSON.stringify(messageId)},${JSON.stringify(emoji)})'>${emoji} ${v.count}</button>`).join("");
    const picker=NOOR_PUBLIC_CHAT_REACTIONS.map(e=>`<button type="button" onclick='togglePublicChatReaction(${JSON.stringify(messageId)},${JSON.stringify(e)})' aria-label="تفاعل ${e}">${e}</button>`).join("");
    return `<div class="public-chat-reactions">${shown}${picker}</div>`;
}
function noorPublicChatMessageHTML(m){
    const mine=m.sender==="customer"&&m.customerId===customer?.id;const isAdmin=m.sender==="admin";const profile=m.customerId?publicChatProfiles.get(String(m.customerId)):null;const name=isAdmin?"إدارة متجر النور":(profile?.displayName||m.customerName||"عضو");
    const canEdit=publicChatCanEditMessage(m);const id=String(m.id||"");const safeId=JSON.stringify(id).replace(/</g,"\\u003c");
    const badge=publicChatVerifiedBadge(m);const featured=m.featured===true;
    const actions=`<div class="public-chat-message-actions"><button class="reply" type="button" onclick='setPublicChatReply(${safeId})'><i class="fa-solid fa-reply"></i> رد</button>${canEdit?`<button class="edit" type="button" onclick='editOwnPublicChatMessage(${safeId})'><i class="fa-solid fa-pen"></i> تعديل</button><button class="delete" type="button" onclick='deleteOwnPublicChatMessage(${safeId},this)'><i class="fa-solid fa-trash"></i> حذف</button>`:""}${!mine&&!isAdmin?`<button class="report" type="button" onclick='reportPublicChatMessage(${safeId})'><i class="fa-regular fa-flag"></i> إبلاغ</button>`:""}</div>`;
    const profileIdArg=encodeURIComponent(String(m.customerId||"")).replace(/'/g,"%27");const profileNameArg=encodeURIComponent(String(name||"")).replace(/'/g,"%27");
    return `<div class="public-chat-line ${mine?"mine":""} ${featured?"featured":""}" data-message-id="${escapeHTML(id)}"><div class="public-chat-name"><button type="button" onclick='openPublicChatMemberProfile(decodeURIComponent("${profileIdArg}"),decodeURIComponent("${profileNameArg}"))'>${escapeHTML(name)}</button>${badge}</div>${featured?'<span class="public-chat-featured-label"><i class="fa-solid fa-bullhorn"></i> رسالة مميزة من الإدارة</span>':""}${noorPublicChatReplyMarkup(m.replyTo)}<div class="public-chat-text">${escapeHTML(m.text||"")}${m.edited?'<span class="public-chat-edited">(تم التعديل)</span>':""}</div>${noorPublicChatAttachmentMarkup(m.attachment)}<time>${noorPublicChatMessageTime(m.createdAt)}</time>${noorPublicChatReactionMarkup(id)}${actions}</div>`;
}
renderPublicChatMessages = function(messages){
    window.__noorPublicChatLatestMessages=messages;renderPublicChatDock(messages);
    const room=document.getElementById("publicRoomMessages");const legacy=document.getElementById("publicChatMessages");
    const filtered=window.__noorPublicChatFilter?messages.filter(m=>(String(m.text||"")+" "+String(publicChatProfiles.get(String(m.customerId||""))?.displayName||m.customerName||"")).toLowerCase().includes(window.__noorPublicChatFilter)):messages;
    const html=filtered.length?filtered.map(noorPublicChatMessageHTML).join(""):'<div class="public-room-empty"><i class="fa-regular fa-comments"></i><strong>لا توجد رسائل مطابقة</strong><span>جرّب كلمة بحث أخرى أو ابدأ محادثة جديدة.</span></div>';
    if(legacy)legacy.innerHTML=html;
    if(room){const near=room.scrollHeight-room.clientHeight-room.scrollTop<120;room.innerHTML=html;if(near||document.getElementById("publicChatPage")?.classList.contains("open"))room.scrollTop=room.scrollHeight;}
    const pinned=publicChatPinnedMessage;const bar=document.getElementById("publicChatPinnedBar");const label=document.getElementById("publicChatPinnedText");
    if(bar){bar.hidden=!pinned;if(label)label.textContent=pinned?`${pinned.customerName||"الإدارة"}: ${String(pinned.text||"رسالة مثبتة").slice(0,130)}`:"";}
    if(publicChatEditExpiryTimer)clearTimeout(publicChatEditExpiryTimer);const expiries=messages.filter(publicChatCanEditMessage).map(m=>PUBLIC_CHAT_EDIT_WINDOW_MS-(Date.now()-publicChatSortTime(m.createdAt))).filter(v=>v>0);if(expiries.length)publicChatEditExpiryTimer=setTimeout(()=>renderPublicChatMessages(window.__noorPublicChatLatestMessages||[]),Math.min(...expiries)+100);
};
function noorPublicChatRenderPresence(){
    const now=Date.now();const online=publicChatPresenceRows.filter(p=>p.isOnline!==false&&now-publicChatSortTime(p.lastSeen)<90000);
    const count=document.getElementById("publicRoomOnlineCount");if(count)count.textContent=`${online.length} متصل`;
    const typing=online.filter(p=>p.isTyping===true&&now-publicChatSortTime(p.typingAt)<6000&&!String(p.customerId||"").startsWith("admin_"));
    const adminTyping=online.some(p=>p.isTyping===true&&String(p.customerId||"").startsWith("admin_"));
    const hint=document.getElementById("publicChatTypingIndicator");if(hint)hint.textContent=adminTyping?"الإدارة تكتب الآن...":typing.length?`${typing.slice(0,2).map(x=>x.name||"عضو").join("، ")} يكتب الآن...`:"";
}
function noorPublicChatRenderNotifications(){
    const panel=document.getElementById("publicChatNotificationsList");const badge=document.getElementById("publicChatUnreadBadge");
    const mine=publicChatNotificationRows.filter(n=>n.targetCustomerId===customer?.id);const unread=mine.filter(n=>!n.read);
    if(badge){badge.hidden=!unread.length;badge.textContent=String(unread.length);}
    if(panel)panel.innerHTML=mine.length?mine.slice(0,30).map(n=>`<div class="public-chat-notification-item ${n.read?"":"unread"}" onclick='openPublicChatNotification(${JSON.stringify(n.id)})'>${escapeHTML(n.text||"لديك إشعار جديد") }<small>${noorPublicChatMessageTime(n.createdAt)}</small></div>`).join(""):'<div class="public-chat-notification-item">لا توجد إشعارات حتى الآن.</div>';
}
function subscribePublicChatDock(){
    if(publicChatDockUnsubscribe)return;
    publicChatDockUnsubscribe=onSnapshot(query(collection(db,"publicChatMessages"),orderBy("createdAt","desc"),limit(2)),snap=>{
        const rows=snap.docs.map(d=>({id:d.id,...d.data()})).reverse();
        renderPublicChatDock(rows);
    },err=>console.warn("Public chat dock listener:",err));
}

subscribePublicChat = function(){
    if(!publicChatUnsubscribe){publicChatUnsubscribe=onSnapshot(query(collection(db,"publicChatMessages"),orderBy("createdAt","desc"),limit(100)),snap=>{const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>publicChatSortTime(x.createdAt)-publicChatSortTime(y.createdAt));window.__noorPublicChatLatestMessages=rows;renderPublicChatMessages(rows);},err=>{console.error("Public chat listener",err);publicChatUnsubscribe=null;noorChatRetrySchedule("public");const el=document.getElementById("publicRoomMessages");if(el)el.innerHTML='<div class="public-room-empty">تعذر تحميل الرسائل. حاول مرة أخرى بعد شوية.</div>';});}
    if(!publicChatVerifiedUnsubscribe){publicChatVerifiedUnsubscribe=onSnapshot(collection(db,"publicChatVerifiedMembers"),snap=>{publicChatVerifiedMembers=new Map(snap.docs.filter(d=>d.data()?.verified===true).map(d=>[d.id,{id:d.id,...d.data()}]));renderPublicChatMessages(window.__noorPublicChatLatestMessages||[]);},err=>console.warn("Verified badge listener",err));}
    if(!publicChatReactionUnsubscribe){publicChatReactionUnsubscribe=onSnapshot(query(collection(db,"publicChatReactions"),orderBy("updatedAt","desc"),limit(180)),snap=>{publicChatReactionRows=snap.docs.map(d=>({id:d.id,...d.data()}));renderPublicChatMessages(window.__noorPublicChatLatestMessages||[]);},err=>console.warn("Public reactions listener",err));}
    if(!publicChatProfilesUnsubscribe){publicChatProfilesUnsubscribe=onSnapshot(query(collection(db,"publicChatProfiles"),orderBy("updatedAt","desc"),limit(100)),snap=>{publicChatProfiles=new Map(snap.docs.map(d=>[d.id,{id:d.id,...d.data()}]));renderPublicChatMessages(window.__noorPublicChatLatestMessages||[]);},err=>console.warn("Public profiles listener",err));}
    if(!publicChatPresenceUnsubscribe){publicChatPresenceUnsubscribe=onSnapshot(query(collection(db,"publicChatPresence"),orderBy("lastSeen","desc"),limit(60)),snap=>{publicChatPresenceRows=snap.docs.map(d=>({id:d.id,...d.data()}));noorPublicChatRenderPresence();},err=>console.warn("Presence listener",err));}
    if(customer?.id&&!publicChatModerationUnsubscribe){publicChatModerationUnsubscribe=onSnapshot(doc(db,"publicChatModeration",customer.id),snap=>{publicChatModerationState=snap.exists()?snap.data():null;updatePublicChatAvailability();const mutedUntil=publicChatModerationState?.mutedUntil?.toDate?publicChatModerationState.mutedUntil.toDate().getTime():Number(publicChatModerationState?.mutedUntil||0);if(mutedUntil>Date.now())setTimeout(updatePublicChatAvailability,Math.min(mutedUntil-Date.now()+100,2147483000));},err=>console.warn("Chat moderation listener",err));}
    if(customer?.id&&!publicChatNotifUnsubscribe){publicChatNotifUnsubscribe=onSnapshot(query(collection(db,"publicChatNotifications"),where("targetCustomerId","==",customer.id),limit(50)),snap=>{publicChatNotificationRows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>publicChatSortTime(y.createdAt)-publicChatSortTime(x.createdAt));noorPublicChatRenderNotifications();},err=>console.warn("Chat notifications listener",err));}
};
function noorPublicChatStartPresence(){
    if(!customer?.id)return;publicChatRoomIsActive=true;const update=()=>{if(!customer?.id||!publicChatRoomIsActive)return;setDoc(doc(db,"publicChatPresence",customer.id),{customerId:customer.id,name:customer.name||"عضو",isOnline:!document.hidden,isTyping:false,lastSeen:serverTimestamp()},{merge:true}).catch(e=>console.warn("Presence heartbeat",e));};
    update();if(publicChatPresenceHeartbeat)clearInterval(publicChatPresenceHeartbeat);publicChatPresenceHeartbeat=setInterval(update,30000);if(!window.__noorPresenceUiTimer)window.__noorPresenceUiTimer=setInterval(noorPublicChatRenderPresence,15000);
    if(!publicChatPresenceHandlersInstalled){document.addEventListener("visibilitychange",()=>{if(!publicChatRoomIsActive||!customer?.id)return;if(document.hidden){setDoc(doc(db,"publicChatPresence",customer.id),{isOnline:false,isTyping:false,lastSeen:serverTimestamp()},{merge:true}).catch(()=>{});}else update();});window.addEventListener("pagehide",()=>{publicChatRoomIsActive=false;if(customer?.id)setDoc(doc(db,"publicChatPresence",customer.id),{isOnline:false,isTyping:false,lastSeen:serverTimestamp()},{merge:true}).catch(()=>{});});publicChatPresenceHandlersInstalled=true;}
}
function noorPublicChatStopPresence(){publicChatRoomIsActive=false;if(publicChatPresenceHeartbeat){clearInterval(publicChatPresenceHeartbeat);publicChatPresenceHeartbeat=null;}if(window.__noorPresenceUiTimer){clearInterval(window.__noorPresenceUiTimer);window.__noorPresenceUiTimer=null;}if(customer?.id)setDoc(doc(db,"publicChatPresence",customer.id),{isOnline:false,isTyping:false,lastSeen:serverTimestamp()},{merge:true}).catch(()=>{});}
window.handlePublicRoomTyping=function(){if(!customer?.id||!publicChatEnabled)return;if(!window.__noorPublicChatTypingActive){window.__noorPublicChatTypingActive=true;setDoc(doc(db,"publicChatPresence",customer.id),{customerId:customer.id,name:customer.name||"عضو",isOnline:true,isTyping:true,lastSeen:serverTimestamp(),typingAt:serverTimestamp()},{merge:true}).catch(()=>{});}if(publicChatTypingTimer)clearTimeout(publicChatTypingTimer);publicChatTypingTimer=setTimeout(()=>{window.__noorPublicChatTypingActive=false;setDoc(doc(db,"publicChatPresence",customer.id),{isTyping:false,lastSeen:serverTimestamp()},{merge:true}).catch(()=>{});},2600);};
window.setPublicChatReply=function(id){const m=(window.__noorPublicChatLatestMessages||[]).find(x=>x.id===id);if(!m)return;publicChatCurrentReply={messageId:m.id,customerId:m.customerId||"",name:m.sender==="admin"?"إدارة متجر النور":(publicChatProfiles.get(String(m.customerId||""))?.displayName||m.customerName||"عضو"),text:String(m.text||m.attachment?.name||"مرفق").slice(0,120)};const p=document.getElementById("publicChatReplyPreview");if(p)p.hidden=false;document.getElementById("publicChatReplyName").textContent=publicChatCurrentReply.name;document.getElementById("publicChatReplyText").textContent=publicChatCurrentReply.text;document.getElementById("publicRoomInput")?.focus();};
window.clearPublicChatReply=function(){publicChatCurrentReply=null;const p=document.getElementById("publicChatReplyPreview");if(p)p.hidden=true;};
window.togglePublicChatReaction=async function(messageId,emoji){if(!ensureCustomer())return;try{const m=(window.__noorPublicChatLatestMessages||[]).find(x=>x.id===messageId);if(!m)return;const rid=encodeURIComponent(messageId)+"__"+encodeURIComponent(customer.id);const ref=doc(db,"publicChatReactions",rid);const old=publicChatReactionRows.find(x=>x.messageId===messageId&&x.customerId===customer.id);if(old?.emoji===emoji){await deleteDoc(ref);return;}await setDoc(ref,{messageId,customerId:customer.id,customerName:customer.name||"عضو",emoji,updatedAt:serverTimestamp()},{merge:true});if(m.customerId&&m.customerId!==customer.id)await addDoc(collection(db,"publicChatNotifications"),{targetCustomerId:m.customerId,type:"reaction",text:`${customer.name||"عضو"} تفاعل ${emoji} مع رسالتك`,messageId,read:false,createdAt:serverTimestamp()});}catch(e){console.error(e);toast("تعذر تسجيل التفاعل. حاول مرة أخرى بعد شوية.","error");}};
window.reportPublicChatMessage=async function(messageId){if(!ensureCustomer())return;const reason=prompt("ما سبب الإبلاغ عن هذه الرسالة؟\nمثال: إساءة، إعلان مزعج، محتوى غير مناسب");if(reason===null)return;const clean=String(reason).trim().slice(0,240);if(!clean)return toast("اكتب سبب الإبلاغ","error");const m=(window.__noorPublicChatLatestMessages||[]).find(x=>x.id===messageId);try{await addDoc(collection(db,"publicChatReports"),{messageId,reporterId:customer.id,reporterName:customer.name||"عضو",targetCustomerId:m?.customerId||"",targetName:m?.customerName||"الإدارة",reason:clean,status:"open",createdAt:serverTimestamp()});toast("تم إرسال البلاغ للإدارة للمراجعة");}catch(e){console.error(e);toast("تعذر إرسال البلاغ. حاول مرة أخرى بعد شوية.","error");}};
window.filterPublicChatMessages=function(value){window.__noorPublicChatFilter=String(value||"").trim().toLowerCase();renderPublicChatMessages(window.__noorPublicChatLatestMessages||[]);};
window.scrollToPinnedPublicMessage=function(){const id=publicChatPinnedMessage?.messageId;if(!id)return;document.querySelector(`[data-message-id="${CSS.escape(id)}"]`)?.scrollIntoView({behavior:"smooth",block:"center"});};
window.togglePublicChatNotifications=function(){publicChatNotificationsOpen=!publicChatNotificationsOpen;const p=document.getElementById("publicChatNotificationsPanel");if(p)p.hidden=!publicChatNotificationsOpen;};
window.openPublicChatNotification=async function(id){const n=publicChatNotificationRows.find(x=>x.id===id);if(n&&!n.read)await updateDoc(doc(db,"publicChatNotifications",id),{read:true,readAt:serverTimestamp()}).catch(()=>{});togglePublicChatNotifications();if(n?.messageId){const el=document.querySelector(`[data-message-id="${CSS.escape(n.messageId)}"]`);el?.scrollIntoView({behavior:"smooth",block:"center"});}};
window.openMyPublicChatProfile=async function(){if(!ensureCustomer())return;let p=publicChatProfiles.get(customer.id)||{};try{const snap=await getDoc(doc(db,"publicChatProfiles",customer.id));if(snap.exists())p=snap.data();}catch(e){}const modal=document.getElementById("publicChatProfileModal");modal.dataset.profileId=customer.id;document.getElementById("publicChatProfileTitle").textContent="ملفي الشخصي";document.getElementById("publicChatProfileSubtitle").textContent="تعديل بيانات ظهورك في محادثة الأعضاء";document.getElementById("publicChatProfileName").value=p.displayName||customer.name||"عضو";document.getElementById("publicChatProfileBio").value=p.bio||"";document.getElementById("publicChatProfileName").disabled=false;document.getElementById("publicChatProfileBio").disabled=false;document.getElementById("publicChatProfileSave").hidden=false;document.getElementById("publicChatProfileAvatar").textContent=String(customer.name||"ن").trim().charAt(0);modal.hidden=false;};
window.openPublicChatMemberProfile=async function(id,name){if(!id)return;let p=publicChatProfiles.get(id)||{};try{if(!p.displayName){const snap=await getDoc(doc(db,"publicChatProfiles",id));if(snap.exists())p=snap.data();}}catch(e){}const modal=document.getElementById("publicChatProfileModal");modal.dataset.profileId=id;modal.dataset.readonly="true";document.getElementById("publicChatProfileTitle").textContent=p.displayName||name||"عضو";document.getElementById("publicChatProfileSubtitle").textContent="عضو في مجتمع متجر النور";document.getElementById("publicChatProfileName").value=p.displayName||name||"عضو";document.getElementById("publicChatProfileBio").value=p.bio||"لم يضف نبذة بعد";document.getElementById("publicChatProfileName").disabled=true;document.getElementById("publicChatProfileBio").disabled=true;document.getElementById("publicChatProfileSave").hidden=true;document.getElementById("publicChatProfileAvatar").textContent=String(p.displayName||name||"ن").trim().charAt(0);modal.hidden=false;};
window.closePublicChatProfileModal=function(){document.getElementById("publicChatProfileModal").hidden=true;};
window.saveMyPublicChatProfile=async function(){if(!customer?.id)return;const displayName=String(document.getElementById("publicChatProfileName").value||"").trim().slice(0,40);const bio=String(document.getElementById("publicChatProfileBio").value||"").trim().slice(0,120);if(displayName.length<2)return toast("الاسم يجب أن يكون حرفين على الأقل","error");if(/admin|ادارة|إدارة|مدير|مشرف/i.test(displayName))return toast("لا يمكن استخدام أسماء توحي بأنك من الإدارة","error");try{const data={customerId:customer.id,displayName,bio,updatedAt:serverTimestamp()};await setDoc(doc(db,"publicChatProfiles",customer.id),data,{merge:true});publicChatProfiles.set(customer.id,data);document.getElementById("publicChatProfileAvatar").textContent=displayName.charAt(0);toast("تم حفظ ملفك الشخصي");closePublicChatProfileModal();}catch(e){console.error(e);toast("تعذر حفظ الملف الشخصي. حاول مرة أخرى بعد شوية.","error");}};
window.handlePublicRoomFile=async function(file){if(!file)return;if(!PUBLIC_CHAT_ALLOWED_FILE_TYPES.includes(file.type))return toast("نوع الملف غير مسموح. ارفع صورة أو PDF أو TXT.","error");if(file.size>PUBLIC_CHAT_MAX_FILE_BYTES)return toast("أقصى حجم للملف 5 ميجابايت","error");publicChatPendingFile=file;const preview=document.getElementById("publicChatFilePreview");if(preview){preview.hidden=false;preview.innerHTML=`<i class="fa-solid fa-paperclip"></i> ${escapeHTML(file.name)} · ${(file.size/1024/1024).toFixed(2)} MB <button type="button" onclick="clearPublicRoomFile()">إزالة</button>`;}};
window.clearPublicRoomFile=function(){publicChatPendingFile=null;const input=document.getElementById("publicRoomFile");if(input)input.value="";const preview=document.getElementById("publicChatFilePreview");if(preview){preview.hidden=true;preview.innerHTML="";}};
async function noorUploadPublicChatFile(file,ownerId){const safeName=String(file.name||"attachment").replace(/[^\w.\-\u0600-\u06FF]/g,"_").slice(-90);const path=`publicChatAttachments/${encodeURIComponent(ownerId)}/${Date.now()}_${safeName}`;const up=await noorStorageUpload(path,file,{contentType:file.type,customMetadata:{ownerId:String(ownerId)}});return {url:up.url,name:file.name,type:file.type,size:file.size,path};}
function noorPublicChatCheckSpam(text){const now=Date.now();if(now-publicChatLastSentAt<1700)return "انتظر قليلًا قبل إرسال رسالة أخرى";let history=[];try{history=JSON.parse(localStorage.getItem(storeLocalKey("noor_public_chat_rate_")+customer.id)||"[]");}catch(e){}history=history.filter(t=>now-t<60000);if(history.length>=6)return "أرسلت رسائل كثيرة خلال دقيقة. حاول بعد قليل";if(text&&history.length&&localStorage.getItem(storeLocalKey("noor_public_chat_last_text"))==text)return "لا ترسل الرسالة نفسها عدة مرات";history.push(now);localStorage.setItem(storeLocalKey("noor_public_chat_rate_")+customer.id,JSON.stringify(history));if(text)localStorage.setItem(storeLocalKey("noor_public_chat_last_text"),text);publicChatLastSentAt=now;return "";}
async function noorPublicChatCheckModeration(){if(!customer?.id)return "سجل دخولك أولًا";const snap=await getDoc(doc(db,"publicChatModeration",customer.id));const d=snap.exists()?snap.data():{};publicChatModerationState=d;if(d.blocked===true)return "تم منعك من استخدام المحادثة العامة";const until=d.mutedUntil?.toDate?d.mutedUntil.toDate().getTime():Number(d.mutedUntil||0);if(until>Date.now())return `أنت مكتوم حتى ${new Date(until).toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"})}`;return "";}
window.sendPublicRoomMessage=async function(){if(!noorFeatureOn("publicChat")){ try{toast("المحادثة العامة اتقفلت. استخدم مساعد المتجر.","error");}catch(_){} return;}
    if(!ensureCustomer()||!await verifyCustomerAllowed())return;if(!publicChatEnabled)return toast("المحادثة العامة متوقفة حاليًا","error");
    const input=document.getElementById("publicRoomInput");const text=String(input?.value||"").trim().slice(0,500);const file=publicChatPendingFile;if(!text&&!file)return;
    try{const settings=await getDoc(doc(db,"settings","store"));if(settings.exists()&&settings.data().publicChatEnabled===false){publicChatEnabled=false;updatePublicChatAvailability();return toast("المحادثة متوقفة من الإدارة","error");}
        const mod=await noorPublicChatCheckModeration();if(mod)return toast(mod,"error");const spam=noorPublicChatCheckSpam(text);if(spam)return toast(spam,"error");
        let attachment=null;if(file){toast("جاري رفع الملف...");attachment=await noorUploadPublicChatFile(file,customer.id);}
        const reply=publicChatCurrentReply?{...publicChatCurrentReply}:null;const publicName=publicChatProfiles.get(customer.id)?.displayName||customer.name||"عضو";
        const ref=await addDoc(collection(db,"publicChatMessages"),{sender:"customer",customerId:customer.id,customerName:publicName,text,attachment,replyTo:reply,senderDeviceHash:await noorPushDeviceHash(),createdAt:serverTimestamp()});noorInstantNotify("chat",ref.id);
        if(reply?.customerId&&reply.customerId!==customer.id)await addDoc(collection(db,"publicChatNotifications"),{targetCustomerId:reply.customerId,type:"reply",text:`${publicName} رد على رسالتك`,messageId:ref.id,read:false,createdAt:serverTimestamp()});
        input.value="";clearPublicRoomFile();clearPublicChatReply();setDoc(doc(db,"publicChatPresence",customer.id),{isTyping:false,lastSeen:serverTimestamp(),isOnline:true},{merge:true}).catch(()=>{});
    }catch(e){console.error("Send public room message",e);toast(e?.code==="storage/unauthorized"?"تعذر رفع الملف حاليًا، حاول مرة أخرى.":"تعذر إرسال الرسالة. راجع اتصال الإنترنت وحاول مرة أخرى.","error");}
};
window.openPublicChatRoom=(function(previous){return function(){if(!noorFeatureOn("publicChat")){ try{toast("المحادثة العامة اتقفلت. استخدم مساعد المتجر.","error");}catch(_){} return;}if(!ensureCustomer())return;const page=document.getElementById("publicChatPage");if(!page)return;page.classList.add("open");page.setAttribute("aria-hidden","false");document.body.classList.add("public-room-open");subscribePublicChat();noorPublicChatStartPresence();updatePublicChatAvailability();setTimeout(()=>document.getElementById("publicRoomInput")?.focus(),160);};})(window.openPublicChatRoom);
window.closePublicChatRoom=(function(previous){return function(){
    noorPublicChatStopPresence();
    const page=document.getElementById("publicChatPage");
    if(page){page.classList.remove("open");page.setAttribute("aria-hidden","true");}
    document.body.classList.remove("public-room-open");
    ["publicChatUnsubscribe","publicChatVerifiedUnsubscribe","publicChatReactionUnsubscribe","publicChatProfilesUnsubscribe","publicChatPresenceUnsubscribe","publicChatModerationUnsubscribe","publicChatNotifUnsubscribe"].forEach(key=>{
        try{if(window[key]&&typeof window[key]==="function")window[key]();}catch(e){}
    });
    if(publicChatUnsubscribe){publicChatUnsubscribe();publicChatUnsubscribe=null;}
    if(publicChatVerifiedUnsubscribe){publicChatVerifiedUnsubscribe();publicChatVerifiedUnsubscribe=null;}
    if(publicChatReactionUnsubscribe){publicChatReactionUnsubscribe();publicChatReactionUnsubscribe=null;}
    if(publicChatProfilesUnsubscribe){publicChatProfilesUnsubscribe();publicChatProfilesUnsubscribe=null;}
    if(publicChatPresenceUnsubscribe){publicChatPresenceUnsubscribe();publicChatPresenceUnsubscribe=null;}
    if(publicChatModerationUnsubscribe){publicChatModerationUnsubscribe();publicChatModerationUnsubscribe=null;}
    if(publicChatNotifUnsubscribe){publicChatNotifUnsubscribe();publicChatNotifUnsubscribe=null;}
};})(window.closePublicChatRoom);
window.handlePublicRoomKey=function(event){if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();window.sendPublicRoomMessage();}};
window.togglePublicChatNotifications=function(){publicChatNotificationsOpen=!publicChatNotificationsOpen;const p=document.getElementById("publicChatNotificationsPanel");if(p)p.hidden=!publicChatNotificationsOpen;};
window.addEventListener("keydown",e=>{if(e.key==="Escape"){const m=document.getElementById("publicChatProfileModal");if(m&&!m.hidden)closePublicChatProfileModal();}});

/* ================= INIT ================= */


/* Movable quick actions: the shopper can drag the cart and public chat grip anywhere on screen. */
function initNoorMovableWidgets(){
    const configs=[
        {id:"floatingCartWidget",key:"noor_widget_cart_pos_v1"},
        {id:"publicChatDock",key:"noor_widget_public_chat_pos_v1"}
    ];
    configs.forEach(config=>{
        const widget=document.getElementById(config.id);
        const handle=widget?.querySelector(`[data-drag-target="${config.id}"]`);
        if(!widget||!handle||handle.dataset.dragReady==="1") return;
        handle.dataset.dragReady="1";
        try{
            const saved=JSON.parse(localStorage.getItem(config.key)||"null");
            if(saved&&Number.isFinite(saved.left)&&Number.isFinite(saved.top)){
                widget.style.left=`${saved.left}px`;widget.style.top=`${saved.top}px`;widget.style.right="auto";widget.style.bottom="auto";
            }
        }catch(error){console.warn("Floating widget position restore",error);}
        let drag=null;
        handle.addEventListener("pointerdown",event=>{
            if(event.button!==undefined&&event.button!==0) return;
            const rect=widget.getBoundingClientRect();
            drag={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,left:rect.left,top:rect.top,moved:false};
            try{handle.setPointerCapture(event.pointerId);}catch(e){}
            event.preventDefault();event.stopPropagation();
        });
        handle.addEventListener("pointermove",event=>{
            if(!drag||event.pointerId!==drag.pointerId) return;
            const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
            if(Math.abs(dx)+Math.abs(dy)>3) drag.moved=true;
            if(!drag.moved) return;
            const rect=widget.getBoundingClientRect();
            const maxLeft=Math.max(4,window.innerWidth-rect.width-4);
            const maxTop=Math.max(4,window.innerHeight-rect.height-4);
            const left=Math.max(4,Math.min(maxLeft,drag.left+dx));
            const top=Math.max(4,Math.min(maxTop,drag.top+dy));
            widget.style.left=`${left}px`;widget.style.top=`${top}px`;widget.style.right="auto";widget.style.bottom="auto";widget.classList.add("is-dragging");
        });
        const finish=event=>{
            if(!drag||event.pointerId!==drag.pointerId) return;
            if(drag.moved){
                const rect=widget.getBoundingClientRect();
                try{localStorage.setItem(config.key,JSON.stringify({left:Math.round(rect.left),top:Math.round(rect.top)}));}catch(e){}
            }
            drag=null;widget.classList.remove("is-dragging");
        };
        handle.addEventListener("pointerup",finish);
        handle.addEventListener("pointercancel",finish);
        handle.addEventListener("lostpointercapture",event=>{if(drag)finish(event);});
    });
    // Keep saved floating controls inside the viewport after rotating or resizing the phone.
    window.addEventListener("resize",()=>configs.forEach(config=>{
        const widget=document.getElementById(config.id);if(!widget||!widget.style.left||!widget.style.top)return;
        const rect=widget.getBoundingClientRect();
        const left=Math.max(4,Math.min(window.innerWidth-rect.width-4,rect.left));
        const top=Math.max(4,Math.min(window.innerHeight-rect.height-4,rect.top));
        widget.style.left=`${left}px`;widget.style.top=`${top}px`;
        try{localStorage.setItem(config.key,JSON.stringify({left,top}));}catch(e){}
    }));
}

/* ================= NOOR WHEEL OF FORTUNE ================= */
let noorWheelSettings={wheelEnabled:false,wheelShowNames:true,wheelPrizes:[],wheelMaxEntries:0,wheelEndsAt:null,wheelGiftImage:"",wheelEntriesCount:0,wheelWinner:null};
let noorWheelUnsubscribe=null,noorWheelEntryUnsubscribe=null;
function noorWheelIsOpen(){
    return noorWheelSettings.wheelEnabled===true &&
      !(Number(noorWheelSettings.wheelMaxEntries)>0 && Number(noorWheelSettings.wheelEntriesCount||0)>=Number(noorWheelSettings.wheelMaxEntries)) &&
      !(Number(noorWheelSettings.wheelEndsAt)>0 && Date.now()>=Number(noorWheelSettings.wheelEndsAt));
}
function drawNoorWheel(){
    const canvas=document.getElementById("noorWheelCanvas");if(!canvas)return;
    const ctx=canvas.getContext("2d"),prizes=(Array.isArray(noorWheelSettings.wheelPrizes)&&noorWheelSettings.wheelPrizes.length?noorWheelSettings.wheelPrizes:[{name:"حظ سعيد",weight:1}]);
    const colors=["#f97316","#f59e0b","#2563eb","#16a34a","#9333ea","#db2777","#0d9488","#b45309"],cx=310,cy=310,r=292,step=Math.PI*2/prizes.length;
    ctx.clearRect(0,0,620,620);
    prizes.forEach((p,i)=>{const a=-Math.PI/2+i*step;ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,a,a+step);ctx.closePath();ctx.fillStyle=colors[i%colors.length];ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=5;ctx.stroke();if(noorWheelSettings.wheelShowNames!==false){ctx.save();ctx.translate(cx,cy);ctx.rotate(a+step/2);ctx.textAlign="right";ctx.fillStyle="#fff";ctx.font="bold 23px Cairo, sans-serif";ctx.shadowColor="#000";ctx.shadowBlur=4;let label=String(p.name||"جائزة");if(label.length>18)label=label.slice(0,17)+"…";ctx.fillText(label,r-22,8);ctx.restore();}});
    ctx.beginPath();ctx.arc(cx,cy,52,0,Math.PI*2);ctx.fillStyle="#111827";ctx.fill();ctx.strokeStyle="#fbbf24";ctx.lineWidth=8;ctx.stroke();ctx.fillStyle="#fbbf24";ctx.font="bold 22px Cairo";ctx.textAlign="center";ctx.fillText("النور",cx,cy+8);
}
function updateNoorWheelUI(){
  if(!noorFeatureOn("wheel")){ try{ const w=document.getElementById("noorWheelSection"); if(w) w.remove(); }catch(_){} return; }
    const section=document.getElementById("noorWheelSection");if(!section)return;
    /* v388: الإخفاء من اللوحة يخفي فعلًا حتى لو فيه فائز قديم */
    const wheelVisible=noorWheelSettings.wheelEnabled===true;
    section.hidden=!wheelVisible;
    section.style.display=wheelVisible?"":"none";
    if(!wheelVisible)return;
    const gift=document.getElementById("noorWheelGift"),img=document.getElementById("noorWheelGiftImg");
    if(noorWheelSettings.wheelGiftImage&&img){img.src=noorWheelSettings.wheelGiftImage;gift.style.display="block";}else if(gift)gift.style.display="none";
    const status=document.getElementById("noorWheelStatus"),btn=document.getElementById("noorWheelJoinBtn"),msg=document.getElementById("noorWheelEntryMessage"),open=noorWheelIsOpen();
    if(status)status.textContent=open?"التسجيل متاح الآن — سارع بالمشاركة":(noorWheelSettings.wheelWinner?"انتهى السحب":"انتهى وقت التسجيل أو اكتمل العدد");
    if(btn){btn.disabled=!open||!customer;btn.textContent=customer?"اشترك في السحب":"سجّل اسمك أولًا";}
    if(msg)msg.textContent=!customer?"يجب تسجيل الدخول باسمك في المتجر قبل الاشتراك.":open?"كل عميل يمكنه الاشتراك مرة واحدة فقط.":`عدد المشاركين: ${noorWheelSettings.wheelEntriesCount||0}`;
    const winner=document.getElementById("noorWheelWinner");if(winner&&noorWheelSettings.wheelWinner)winner.textContent=`🏆 الفائز: ${noorWheelSettings.wheelWinner.name||"مشارك"} — ${noorWheelSettings.wheelWinner.prize||"الجائزة"}`;
    drawNoorWheel();
}
function watchNoorWheelCustomer(){
    if(noorWheelEntryUnsubscribe){noorWheelEntryUnsubscribe();noorWheelEntryUnsubscribe=null;}
    if(!customer?.id)return;
    noorWheelEntryUnsubscribe=onSnapshot(doc(db,"wheelEntries",customer.id),snap=>{
        const btn=document.getElementById("noorWheelJoinBtn");
        if(btn&&snap.exists()){btn.disabled=true;btn.textContent="تم تسجيل اشتراكك ✓";const msg=document.getElementById("noorWheelEntryMessage");if(msg)msg.textContent="تم تسجيلك بنجاح. بالتوفيق!";}
        else updateNoorWheelUI();
    },e=>console.warn("Wheel entry listener",e));
}
function subscribeNoorWheel(){
    if(noorWheelUnsubscribe)return;
    noorWheelUnsubscribe=onSnapshot(doc(db,"settings","store"),snap=>{if(snap.exists())noorWheelSettings={...noorWheelSettings,...snap.data()};updateNoorWheelUI();},e=>console.warn("Wheel settings listener",e));
    watchNoorWheelCustomer();
}
setInterval(()=>{if(noorWheelSettings.wheelEndsAt)updateNoorWheelUI();},15000);
window.joinNoorWheel=async function(){
    if(!customer?.id){toast("سجّل اسمك في المتجر أولًا","error");return;}
    const btn=document.getElementById("noorWheelJoinBtn");if(btn)btn.disabled=true;
    try{
        const settingsRef=doc(db,"settings","store"),entryRef=doc(db,"wheelEntries",customer.id);
        await runTransaction(db,async tx=>{
            const [settingsSnap,entrySnap]=await Promise.all([tx.get(settingsRef),tx.get(entryRef)]);
            if(entrySnap.exists())throw new Error("already-entered");
            const d=settingsSnap.exists()?settingsSnap.data():{};
            if(d.wheelEnabled!==true)throw new Error("closed");
            const max=Number(d.wheelMaxEntries||0),count=Number(d.wheelEntriesCount||0),ends=Number(d.wheelEndsAt||0);
            if(max>0&&count>=max)throw new Error("full");
            if(ends>0&&Date.now()>=ends)throw new Error("expired");
            tx.set(entryRef,{customerId:customer.id,name:String(customer.name||"عميل").slice(0,60),active:true,createdAt:serverTimestamp()});
            tx.set(settingsRef,{wheelEntriesCount:count+1},{merge:true});
        });
        toast("تم تسجيل اشتراكك في عجلة الحظ 🎉");const msg=document.getElementById("noorWheelEntryMessage");if(msg)msg.textContent="تم تسجيلك بنجاح. بالتوفيق!";if(btn)btn.textContent="تم تسجيل اشتراكك ✓";
    }catch(e){
        const errors={"already-entered":"أنت مسجل بالفعل في السحب","closed":"التسجيل مغلق حاليًا","full":"اكتمل عدد المشاركين","expired":"انتهى وقت التسجيل"};
        toast(errors[e.message]||"تعذر التسجيل. حاول مرة أخرى","error");if(btn)btn.disabled=false;updateNoorWheelUI();
    }
};
function init(){

    if(isStoreChoiceLanding){
        requestAnimationFrame(()=>requestAnimationFrame(()=>document.getElementById("loader")?.classList.add("hide")));
        subscribeStoresDirectory();
        return;
    }

    initNoorMovableWidgets();

    requestAnimationFrame(()=>requestAnimationFrame(()=>{
        document.getElementById("loader")?.classList.add("hide");
    }));

    updateFavoriteCount();
    renderFavoritesSection();
    renderStoreInformation();

    renderCart();
    if(customer){
        document.getElementById("checkoutName").value=customer.name==="زائر"?"":(customer.name||"");
        document.getElementById("checkoutPhone").value=customer.phone||"";
        document.getElementById("checkoutAddress").value=customer.address||"";
        document.getElementById("applicationName").value=customer.name==="زائر"?"":(customer.name||"");
        document.getElementById("applicationPhone").value=customer.phone||"";
    }

    if(customer) watchCustomerBlockState();

(function hydrateProductsFromCache(){
    try{
        const raw=localStorage.getItem("noor_products_cache_v1");
        if(!raw) return;
        const cached=JSON.parse(raw);
        if(!cached||!Array.isArray(cached.list)||!cached.list.length) return;
        if(Number(cached.v)!==4 || cached.build!==window.NOOR_BUILD){ localStorage.removeItem("noor_products_cache_v1"); return; }
        if(Date.now()-(cached.at||0)>86400000) return;
        /* الأسعار لا تُرسم من نسخة محفوظة: الكاش للصور والأسماء فقط، وأي سعر لازم ييجي من قراءة حالية */
        localStorage.removeItem("noor_products_cache_v1");
        noorCachedShown=0;
        return;
    }catch(_){}
})();

if(noorCachedShown>0) noorPricesFreshUpdate();

subscribeProducts();

/* حارس التحميل: لو مفيش أي منتج ظهر بعد 8 ثواني (شبكة بطيئة أو قناة اتعلقت)
   منسيبش العميل قدام سطر تحميل مالوش آخر — نعرض له زرار «حاول تاني» */
window.noorRetryProducts=function(){
    try{
        noorProductsDone=false; noorProductsLastDoc=null; noorRestPageToken=null; noorProductsLoading=false; products=[];
        var g=document.getElementById('productsGrid');
        if(g) g.innerHTML='<div class="empty"><i class="fa-solid fa-box-open"></i><p>جاري تحميل المنتجات بسرعة...</p></div>';
        subscribeProducts();
    }catch(_){}
};
setTimeout(function(){
    try{
        if(noorProductsDone || (products && products.length)) return;
        if(document.querySelectorAll('.product-card').length) return;
        var g=document.getElementById('productsGrid');
        if(!g || !g.isConnected) return;
        g.innerHTML='<div class="empty"><i class="fa-solid fa-box-open"></i>'
            +'<p>التحميل بياخد وقت أطول من المعتاد.</p>'
            +'<button type="button" class="primary-btn" style="margin-top:10px" onclick="noorRetryProducts()">حاول تاني</button></div>';
    }catch(_){}
}, 8000);

    subscribeStoreSettings();
    subscribeStoreBanner();
    subscribeActiveStoreStatus();
    /* صفحة اختيار المتاجر هي صفحة الدخول: حمّل دليل المتاجر فورًا هناك */
    if(isStoreChoiceLanding){ try{ subscribeStoresDirectory(); }catch(_){} try{ noorChoiceScheduleMotion(); }catch(_){} }
    /* اشتراكات ثانوية بعد أول رسم للمنتجات، عشان ما تزاحمش تحميلها على الشبكة */
    const noorDeferSecondary=function(){
        try{ subscribeAds(); }catch(_){}
        try{ subscribeNoorAutoAnswer(); }catch(_){}
        try{ subscribeNoorWheel(); }catch(_){}
        try{ subscribePublicChatDock(); }catch(_){}
        try{ subscribeStoresDirectory(); }catch(_){}
    };
    if(window.requestIdleCallback) requestIdleCallback(noorDeferSecondary,{timeout:noorIsLowNet()?9000:2500});
    else setTimeout(noorDeferSecondary,noorIsLowNet()?5000:1200);
    if(noorChatPageMode){
        document.title = `الدردشة - ${storeSettings.name||"المتجر"}`;
        setTimeout(()=>{if(typeof window.openChat==="function")window.openChat();},80);
    }

    if(customer){
        subscribeCustomerQuoteRequests();
        watchCustomerBlockState();
        applyCustomerToUI();
    }
    startIdentityWatcher();

}


init();


/* v375: أحمد شال تثبيت المتجر (الكارت والزر) خالص. */


// تسجيل Service Worker للكاش في الزيارات القادمة، على HTTPS أو localhost فقط.
if("serviceWorker" in navigator && (location.protocol==="https:" || location.hostname==="localhost")){
    /* عامل الخدمة بياخد النسخة الجديدة لوحده (skipWaiting + clients.claim في sw.js)،
       وأول ما يسيطر بنعمل تحديث واحد للصفحة — من غير ما حد يحتاج يعمل تحديث قسري. */
    /* مفيش تحديث فوري للصفحة: ده كان بيقطع الأنيميشن، وبيقطع عميل وسط الدفع.
       بنعلّم إن فيه نسخة جديدة، وبنجيبها لما الصفحة تبقى مخفية أو العميل يبقى مشغول بحاجة تانية. */
    let noorSwPendingReload = false, noorSwLastActivity = Date.now();
    const noorSwBusy = ()=>{
        try{
            if(window.__noorIntroRunning) return true;
            if(document.querySelector(".modal.show, .cart-drawer.open, .chat-window.open, .noor-ic-sheet.open, #checkoutModal.show")) return true;
            const a=document.activeElement;
            if(a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && String(a.value||"").length>0) return true;
        }catch(_){}
        return false;
    };
    const noorSwPageOpenedAt = Date.now();
    const noorSwTakeUpdate = ()=>{
        if(!noorSwPendingReload) return;
        let hidden=false;
        try{ hidden = document.visibilityState==="hidden"; }catch(_){}
        const idle = (Date.now()-noorSwLastActivity) > 45000;
        /* v426: أول فتحة بعد نشر كانت بتشتغل بكود الصفحة
           المحفوظة القديم، وحفظ التوكن الصامت بيقع من غير ما
           يبان، والتحديث مستني الصفحة تخفى أو ٤٥ ثانية خمول.
           لو الصفحة لسه فاتحة ومش مشغولة (لا أنيميشن ولا دفع
           ولا كتابة) ناخد النسخة الجديدة على طول. */
        const justOpened = (Date.now()-noorSwPageOpenedAt) < 120000;
        if(!hidden && !(idle && !noorSwBusy()) && !(justOpened && !noorSwBusy())){ setTimeout(noorSwTakeUpdate, 5000); return; }
        try{
            const last=parseInt(sessionStorage.getItem("noor_sw_reload_at")||"0",10);
            if(Date.now()-last < 15000){ setTimeout(noorSwTakeUpdate, 5000); return; }
            sessionStorage.setItem("noor_sw_reload_at", String(Date.now()));
        }catch(_){}
        location.reload();
    };
    ["click","keydown","touchstart","scroll","pointerdown"].forEach(function(ev){
        document.addEventListener(ev, function(){ noorSwLastActivity = Date.now(); }, {passive:true});
    });
    navigator.serviceWorker.addEventListener("controllerchange", ()=>{
        noorSwPendingReload = true;
        try{ if(window.__noorIntroRunning) window.__noorPendingSwReload=true; }catch(_){}
        setTimeout(noorSwTakeUpdate, 5000);
    });
    const registerNoorWorker = () => navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(registration=>{
        registration.update().catch(()=>undefined);
        try{ if(registration.waiting) registration.waiting.postMessage({type:"SKIP_WAITING"}); }catch(_){}
        document.addEventListener("visibilitychange", ()=>{
            if(document.visibilityState === "visible" && navigator.onLine){
                registration.update().catch(()=>undefined);
            }
        });
        setInterval(()=>{ if(navigator.onLine) registration.update().catch(()=>undefined); }, 300000);
        return registration;
    }).catch(err=>console.warn("Service worker registration failed",err));
    if(document.readyState === "complete") registerNoorWorker();
    else window.addEventListener("load", registerNoorWorker, { once: true });
}
/* ================= NOOR LIVE BROADCAST VIEWER V2 ================= */
let noorLiveState=null,noorLiveStateUnsubscribe=null,noorLiveViewersUnsubscribe=null,noorLiveCommentsUnsubscribe=null;
let noorLiveViewerPc=null,noorLiveViewerDoc=null,noorLiveViewerDocUnsub=null,noorLiveAdminCandidatesUnsub=null,noorLiveStaleTimer=null;
let noorLiveViewerSessionId=null,noorLiveViewerJoined=false,noorLiveViewerRemoteStream=null;
let noorLiveCommentsRows=[],noorLiveCommentsHidden=false,noorLiveCommentLastSentAt=0;
let noorLiveSpeakerRequestRef=null,noorLiveSpeakerRequestUnsub=null,noorLiveGuestPc=null,noorLiveGuestStream=null,noorLiveGuestCandidatesUnsub=null,noorLiveGuestPendingIce=[],noorLiveGuestRemoteSet=false;
const noorLiveIceConfig={iceServers:[{urls:"stun:stun.l.google.com:19302"},{urls:"stun:stun1.l.google.com:19302"}]};
function noorLiveSetStatus(text,isError=false){const el=document.getElementById("noorLiveViewerStatus");if(el){el.textContent=text;el.classList.toggle("noor-live-error",!!isError);}}
function noorLiveUpdateCommentsAccess(){const enabled=noorLiveState?.commentsEnabled!==false;const input=document.getElementById("noorLiveCommentInput"),send=document.querySelector(".noor-live-comment-form button"),note=document.getElementById("noorLiveCommentsDisabledNote");if(input)input.disabled=!enabled;if(send)send.disabled=!enabled;if(note)note.hidden=enabled;if(input)input.placeholder=enabled?"اكتب تعليقًا للجميع...":"التعليقات مغلقة من الإدارة";const area=document.getElementById("noorLiveSpeakerArea"),request=document.getElementById("noorLiveSpeakerRequestBtn");if(area)area.hidden=!noorLiveViewerJoined||noorLiveState?.speakerEnabled===false;if(request)request.disabled=noorLiveState?.speakerEnabled===false;}
function noorLiveRenderComments(){const list=document.getElementById("noorLiveCommentList"),overlay=document.getElementById("noorLiveCommentOverlay");const rows=noorLiveCommentsRows.slice(-80);if(list){list.innerHTML=rows.length?rows.map(m=>`<div class="noor-live-comment ${m.role==="admin"?"admin":""}"><strong>${window.escapeHTML(m.name||"عضو")}${m.role==="admin"?" ✓":""}</strong>${window.escapeHTML(m.text||"")}</div>`).join(""):'<div class="noor-live-comment">لا توجد تعليقات حتى الآن. كن أول من يشارك!</div>';list.scrollTop=list.scrollHeight;}if(overlay){overlay.innerHTML=(!noorLiveCommentsHidden&&noorLiveState?.commentsEnabled!==false)?rows.slice(-4).map(m=>`<div class="noor-live-overlay-line"><b>${window.escapeHTML(m.name||"عضو")}:</b>${window.escapeHTML(m.text||"")}</div>`).join(""):"";overlay.hidden=!overlay.innerHTML;}}
function noorLiveSubscribeComments(){if(noorLiveCommentsUnsubscribe)return;noorLiveCommentsUnsubscribe=onSnapshot(query(collection(db,"liveBroadcasts","current","comments"),orderBy("createdAt","desc"),limit(80)),snap=>{noorLiveCommentsRows=snap.docs.map(d=>({id:d.id,...d.data()})).reverse();noorLiveRenderComments();},err=>{console.warn("Live comments",err);noorLiveSetStatus("تعذر تحميل تعليقات البث. حاول مرة أخرى بعد شوية.",true);});}
window.toggleNoorLiveComments=function(){noorLiveCommentsHidden=!noorLiveCommentsHidden;const box=document.getElementById("noorLiveCommentBox"),button=document.getElementById("noorLiveHideCommentsBtn");if(box)box.classList.toggle("local-hidden",noorLiveCommentsHidden);if(button)button.textContent=noorLiveCommentsHidden?"إظهار التعليقات":"إخفاء التعليقات";noorLiveRenderComments();};
window.sendNoorLiveComment=async function(){const input=document.getElementById("noorLiveCommentInput"),text=String(input?.value||"").trim();if(!text)return;if(noorLiveState?.commentsEnabled===false)return toast("التعليقات مغلقة من الإدارة","error");if(Date.now()-noorLiveCommentLastSentAt<1800)return toast("انتظر قليلًا قبل إرسال تعليق آخر","error");if(!noorLiveState?.isLive)return toast("انتهى البث المباشر","error");try{noorLiveCommentLastSentAt=Date.now();await addDoc(collection(db,"liveBroadcasts","current","comments"),{text:text.slice(0,300),name:String(customer?.name||"زائر المتجر").slice(0,40),customerId:customer?.id||null,role:"member",createdAt:serverTimestamp()});if(input)input.value="";}catch(e){console.error(e);toast("تعذر إرسال التعليق. حاول مرة أخرى بعد شوية.","error");}};
function noorLiveUpdateUI(data){noorLiveState=data||null;const banner=document.getElementById("noorLiveBanner"),title=document.getElementById("noorLiveBannerTitle"),modalTitle=document.getElementById("noorLiveViewerTitle"),live=!!(data&&data.isLive===true);if(banner)banner.hidden=!live;if(title)title.textContent=data?.title||"متجر النور مباشر الآن";if(modalTitle)modalTitle.textContent=data?.title||"بث متجر النور المباشر";noorLiveUpdateCommentsAccess();noorLiveRenderComments();if(!live&&noorLiveViewerDoc){noorLiveSetStatus("انتهى البث المباشر.");cleanupNoorLiveViewer(false);}if(!live&&noorLiveSpeakerRequestRef)cleanupNoorLiveGuest(false);}
function noorLiveSubscribeViewerCount(){
    if(noorLiveViewersUnsubscribe)return;
    noorLiveViewersUnsubscribe=onSnapshot(query(collection(db,"liveBroadcasts","current","viewers"),limit(60)),snap=>{
        const count=snap.docs.filter(d=>["requesting","offered","connected"].includes(d.data().status)).length;
        const el=document.getElementById("noorLiveViewerCount");if(el)el.textContent=String(count);
    },err=>console.warn("Live viewer count",err));
}
function initNoorLiveViewer(){
    if(noorLiveStateUnsubscribe)return;
    noorLiveStateUnsubscribe=onSnapshot(doc(db,"liveBroadcasts","current"),snap=>{
        const data=snap.exists()?snap.data():null;noorLiveUpdateUI(data);
        if(noorLiveState?.isLive){
            const t=noorLiveState.heartbeatAt?.toMillis?noorLiveState.heartbeatAt.toMillis():(noorLiveState.startedAt?.toMillis?noorLiveState.startedAt.toMillis():Date.now());
            if(Date.now()-t>75000)noorLiveSetStatus("انقطع البث؛ يبدو أن جهاز الإدارة توقف عن الإرسال.",true);
        }
    },err=>console.warn("Live broadcast status",err));
}
window.openNoorLiveViewer=function(){if(!noorLiveState?.isLive){toast("لا يوجد بث مباشر حاليًا","error");return;}const modal=document.getElementById("noorLiveViewerModal");if(modal)modal.classList.add("open");noorLiveSetStatus("اضغط للانضمام إلى البث.");noorLiveSubscribeComments();noorLiveSubscribeViewerCount();noorLiveUpdateCommentsAccess();const join=document.getElementById("noorLiveJoinButton");if(join){join.hidden=false;join.disabled=false;join.textContent=noorLiveViewerJoined?"أنت تشاهد البث":"انضم للمشاهدة";}};
async function cleanupNoorLiveGuest(updateRequest=true){try{noorLiveSpeakerRequestUnsub?.();noorLiveGuestCandidatesUnsub?.();}catch(e){}noorLiveSpeakerRequestUnsub=null;noorLiveGuestCandidatesUnsub=null;if(noorLiveGuestPc){try{noorLiveGuestPc.close();}catch(e){}noorLiveGuestPc=null;}if(noorLiveGuestStream){noorLiveGuestStream.getTracks().forEach(t=>t.stop());noorLiveGuestStream=null;}const preview=document.getElementById("noorLiveGuestPreview");if(preview){preview.pause();preview.srcObject=null;preview.style.display="none";}if(updateRequest&&noorLiveSpeakerRequestRef){try{await updateDoc(noorLiveSpeakerRequestRef,{status:"left",leftAt:serverTimestamp()});}catch(e){}}noorLiveSpeakerRequestRef=null;noorLiveGuestPendingIce=[];noorLiveGuestRemoteSet=false;const req=document.getElementById("noorLiveSpeakerRequestBtn"),start=document.getElementById("noorLiveSpeakerStartBtn"),leave=document.getElementById("noorLiveSpeakerLeaveBtn");if(req){req.hidden=false;req.disabled=noorLiveState?.speakerEnabled===false;}if(start)start.hidden=true;if(leave)leave.hidden=true;}
window.requestNoorLiveSpeaker=async function(){if(!noorLiveViewerJoined)return toast("انضم للمشاهدة أولًا قبل طلب المشاركة","error");if(noorLiveState?.speakerEnabled===false)return toast("المشاركة بالصوت والصورة مغلقة من الإدارة","error");if(noorLiveSpeakerRequestRef)return toast("لديك طلب مشاركة بالفعل");const btn=document.getElementById("noorLiveSpeakerRequestBtn"),status=document.getElementById("noorLiveSpeakerStatus");if(btn)btn.disabled=true;try{noorLiveSpeakerRequestRef=await addDoc(collection(db,"liveBroadcasts","current","speakerRequests"),{name:String(customer?.name||"عضو متجر النور").slice(0,40),customerId:customer?.id||null,viewerSessionId:noorLiveViewerSessionId,status:"pending",requestedAt:serverTimestamp()});if(status)status.textContent="تم إرسال طلبك للإدارة. انتظر الموافقة.";noorLiveSpeakerRequestUnsub=onSnapshot(noorLiveSpeakerRequestRef,async snap=>{if(!snap.exists())return;const d=snap.data();if(d.status==="invited"){if(status)status.textContent="وافقت الإدارة! اضغط للانضمام بالصوت والصورة.";const b=document.getElementById("noorLiveSpeakerStartBtn");if(b)b.hidden=false;}else if(d.status==="connecting"){if(status)status.textContent="جاري توصيل الصوت والصورة بالبث...";}else if(d.status==="connected"){if(status)status.textContent=d.hostMuted?"أنت على البث، لكن الإدارة كتمت صوتك مؤقتًا.":"أنت الآن مشارك في البث المباشر.";const b=document.getElementById("noorLiveSpeakerLeaveBtn");if(b)b.hidden=false;}else if(["rejected","removed","ended"].includes(d.status)){if(status)status.textContent=d.status==="rejected"?"لم تتم الموافقة على طلب المشاركة.":"أنهت الإدارة مشاركتك.";await cleanupNoorLiveGuest(false);}if(d.answer&&!noorLiveGuestRemoteSet&&noorLiveGuestPc){try{await noorLiveGuestPc.setRemoteDescription(new RTCSessionDescription(d.answer));noorLiveGuestRemoteSet=true;for(const c of noorLiveGuestPendingIce.splice(0)){try{await noorLiveGuestPc.addIceCandidate(c);}catch(e){}}}catch(e){console.error("Apply host answer",e);if(status)status.textContent="تعذر إكمال اتصال الصوت والصورة.";}}});toast("تم إرسال طلب المشاركة");}catch(e){console.error(e);if(btn)btn.disabled=false;noorLiveSpeakerRequestRef=null;toast("تعذر إرسال طلب المشاركة. حاول مرة أخرى بعد شوية.","error");}};
window.startNoorLiveGuestParticipation=async function(){if(!noorLiveSpeakerRequestRef)return;if(noorLiveState?.speakerEnabled===false)return toast("المشاركة متوقفة من الإدارة","error");const btn=document.getElementById("noorLiveSpeakerStartBtn");if(btn){btn.disabled=true;btn.textContent="جاري تشغيل الكاميرا...";}try{if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error("secure-context");const useCamera=document.getElementById("noorLiveGuestVideoEnabled")?.checked!==false;noorLiveGuestStream=await navigator.mediaDevices.getUserMedia({video:useCamera?{width:{ideal:640},height:{ideal:360},frameRate:{ideal:20,max:24}}:false,audio:{echoCancellation:true,noiseSuppression:true}});const preview=document.getElementById("noorLiveGuestPreview");if(preview){preview.srcObject=noorLiveGuestStream;preview.style.display="block";preview.play().catch(()=>{});}noorLiveGuestPc=new RTCPeerConnection(noorLiveIceConfig);noorLiveGuestStream.getTracks().forEach(track=>noorLiveGuestPc.addTrack(track,noorLiveGuestStream));noorLiveGuestPc.onicecandidate=async ev=>{if(ev.candidate&&noorLiveSpeakerRequestRef)try{await addDoc(collection(noorLiveSpeakerRequestRef,"guestCandidates"),ev.candidate.toJSON());}catch(e){console.warn("Guest ICE",e);}};noorLiveGuestPc.onconnectionstatechange=()=>{const state=noorLiveGuestPc?.connectionState;if(state==="connected"){const status=document.getElementById("noorLiveSpeakerStatus");if(status)status.textContent="أنت الآن على الهواء مباشرة.";const leave=document.getElementById("noorLiveSpeakerLeaveBtn");if(leave)leave.hidden=false;}else if(state==="failed"||state==="disconnected"){const status=document.getElementById("noorLiveSpeakerStatus");if(status)status.textContent="انقطع اتصال المشاركة. جرّب مغادرة المشاركة وطلبها مرة أخرى.";}};let answerApplied=false;noorLiveGuestCandidatesUnsub=onSnapshot(collection(noorLiveSpeakerRequestRef,"adminCandidates"),snap=>{snap.docChanges().forEach(async change=>{if(change.type!=="added")return;const cand=new RTCIceCandidate(change.doc.data());if(noorLiveGuestRemoteSet)try{await noorLiveGuestPc.addIceCandidate(cand);}catch(e){console.warn(e);}else noorLiveGuestPendingIce.push(cand);});},e=>console.warn("Admin guest candidates",e));const offer=await noorLiveGuestPc.createOffer();await noorLiveGuestPc.setLocalDescription(offer);await updateDoc(noorLiveSpeakerRequestRef,{offer:{type:offer.type,sdp:offer.sdp},status:"connecting",connectingAt:serverTimestamp()});if(btn){btn.hidden=true;btn.disabled=false;btn.textContent="انضم بالصوت والصورة";} // process answer through request listener
}catch(e){console.error("Guest participation",e);if(noorLiveGuestStream)noorLiveGuestStream.getTracks().forEach(t=>t.stop());noorLiveGuestStream=null;if(btn){btn.disabled=false;btn.textContent="حاول الانضمام مرة أخرى";}toast("تعذر تشغيل المشاركة. تأكد من السماح بالكاميرا والميكروفون.","error");}};
window.leaveNoorLiveGuestParticipation=async function(){await cleanupNoorLiveGuest(true);const status=document.getElementById("noorLiveSpeakerStatus");if(status)status.textContent="غادرت المشاركة بالصوت والصورة.";};
async function cleanupNoorLiveViewer(updateSession=true){await cleanupNoorLiveGuest(true);try{noorLiveViewerDocUnsub?.();}catch(e){}try{noorLiveAdminCandidatesUnsub?.();}catch(e){}noorLiveViewerDocUnsub=null;noorLiveAdminCandidatesUnsub=null;if(noorLiveViewerPc){try{noorLiveViewerPc.ontrack=null;noorLiveViewerPc.close();}catch(e){}noorLiveViewerPc=null;}if(updateSession&&noorLiveViewerDoc){try{await updateDoc(noorLiveViewerDoc,{status:"left",leftAt:serverTimestamp()});}catch(e){}}const video=document.getElementById("noorLiveViewerVideo");if(video){video.pause();video.srcObject=null;}noorLiveViewerDoc=null;noorLiveViewerSessionId=null;noorLiveViewerJoined=false;noorLiveViewerRemoteStream=null;const join=document.getElementById("noorLiveJoinButton");if(join){join.hidden=false;join.disabled=false;join.textContent="انضم للمشاهدة";}const area=document.getElementById("noorLiveSpeakerArea");if(area)area.hidden=true;return true;}
window.closeNoorLiveViewer=async function(){const modal=document.getElementById("noorLiveViewerModal");if(modal)modal.classList.remove("open");await cleanupNoorLiveViewer(true);if(noorLiveCommentsUnsubscribe){noorLiveCommentsUnsubscribe();noorLiveCommentsUnsubscribe=null;}if(noorLiveViewersUnsubscribe){noorLiveViewersUnsubscribe();noorLiveViewersUnsubscribe=null;}};
window.joinNoorLiveBroadcast=async function(){if(noorLiveViewerJoined)return;if(!noorLiveState?.isLive)return toast("انتهى البث أو لم يبدأ بعد","error");const btn=document.getElementById("noorLiveJoinButton");if(btn){btn.disabled=true;btn.textContent="جاري الاتصال...";}noorLiveSetStatus("جاري الاتصال بالبث المباشر...");try{const viewersRef=collection(db,"liveBroadcasts","current","viewers");noorLiveViewerDoc=await addDoc(viewersRef,{name:customer?.name||"مشاهد",customerId:customer?.id||null,status:"requesting",joinedAt:serverTimestamp()});noorLiveViewerSessionId=noorLiveViewerDoc.id;noorLiveViewerPc=new RTCPeerConnection(noorLiveIceConfig);noorLiveViewerRemoteStream=new MediaStream();noorLiveViewerPc.addTransceiver("video",{direction:"recvonly"});noorLiveViewerPc.addTransceiver("audio",{direction:"recvonly"});noorLiveViewerPc.ontrack=event=>{const video=document.getElementById("noorLiveViewerVideo");if(!video)return;const tracks=event.streams?.[0]?.getTracks?.()||[event.track];tracks.forEach(t=>{if(!noorLiveViewerRemoteStream.getTracks().some(x=>x.id===t.id))noorLiveViewerRemoteStream.addTrack(t);});video.srcObject=noorLiveViewerRemoteStream;video.play().catch(()=>noorLiveSetStatus("اضغط تشغيل الفيديو لبدء المشاهدة."));};noorLiveViewerPc.onicecandidate=async event=>{if(event.candidate&&noorLiveViewerDoc){try{await addDoc(collection(noorLiveViewerDoc,"viewerCandidates"),event.candidate.toJSON());}catch(e){console.warn("Viewer ICE candidate",e);}}};noorLiveViewerPc.onconnectionstatechange=()=>{const state=noorLiveViewerPc?.connectionState;if(state==="connected"){noorLiveViewerJoined=true;noorLiveSetStatus("أنت تشاهد البث المباشر الآن.");if(btn){btn.disabled=false;btn.hidden=true;}noorLiveUpdateCommentsAccess();}else if(state==="failed"||state==="disconnected"){noorLiveSetStatus("انقطع الاتصال. أغلق نافذة البث وحاول الانضمام مرة أخرى.",true);if(btn){btn.disabled=false;btn.hidden=false;btn.textContent="إعادة الاتصال";}}};let appliedOffer=false;noorLiveViewerDocUnsub=onSnapshot(noorLiveViewerDoc,async snap=>{if(!snap.exists())return;const d=snap.data();if(d.status==="ended"){noorLiveSetStatus("انتهى البث المباشر.");await cleanupNoorLiveViewer(false);return;}if(d.offer&&!appliedOffer){appliedOffer=true;try{await noorLiveViewerPc.setRemoteDescription(new RTCSessionDescription(d.offer));const answer=await noorLiveViewerPc.createAnswer();await noorLiveViewerPc.setLocalDescription(answer);await updateDoc(noorLiveViewerDoc,{answer:{type:answer.type,sdp:answer.sdp},status:"offered",answeredAt:serverTimestamp()});}catch(e){console.error(e);noorLiveSetStatus("تعذر إعداد الاتصال بالبث. حاول مرة أخرى بعد شوية.",true);}}});noorLiveAdminCandidatesUnsub=onSnapshot(collection(noorLiveViewerDoc,"adminCandidates"),snap=>{snap.docChanges().forEach(async change=>{if(change.type!=="added")return;try{if(noorLiveViewerPc?.remoteDescription)await noorLiveViewerPc.addIceCandidate(new RTCIceCandidate(change.doc.data()));}catch(e){console.warn("Admin ICE candidate",e);}});},err=>console.warn("Admin ICE listener",err));}catch(error){console.error("Join live broadcast",error);await cleanupNoorLiveViewer(false);noorLiveSetStatus("تعذر الاتصال بالبث. حاول مرة أخرى بعد شوية واتصال الشبكة.",true);if(btn){btn.disabled=false;btn.textContent="حاول مرة أخرى";}toast("تعذر الانضمام للبث المباشر","error");}};
window.addEventListener("pagehide",()=>{cleanupNoorLiveViewer(true);});
initNoorLiveViewer();

/* ================= EXPOSE ================= */

window.products = products;


/* ===== NOOR NEW CUSTOMER FEATURES v1 ===== */
var noorPointsPerMoney=10;
onSnapshot(doc(db,'settings','loyalty'),snap=>{if(snap.exists())noorPointsPerMoney=Math.max(1,Number(snap.data().moneyPerPoint)||10);if(typeof updateCartSummary==='function')updateCartSummary();},e=>console.warn('Loyalty settings listener',e));

const noorExtraStyle=`<style>
.noor-extra-dock{position:fixed;left:14px;bottom:86px;z-index:9998;display:flex;flex-direction:column;gap:8px}.noor-extra-dock button,.noor-extra-card button{border:0;border-radius:12px;padding:10px 13px;background:#172554;color:#fff;font-weight:800;box-shadow:0 5px 18px #0002;cursor:pointer}.noor-extra-card{position:fixed;inset:50% auto auto 50%;transform:translate(-50%,-50%);width:min(94vw,520px);max-height:82vh;overflow:auto;z-index:10001;background:#fff;color:#172033;border-radius:18px;padding:18px;box-shadow:0 18px 60px #0005;display:none}.noor-extra-card.open{display:block}.noor-extra-card input,.noor-extra-card select,.noor-extra-card textarea{width:100%;padding:11px;border:1px solid #dbe2ea;border-radius:10px;margin:6px 0 12px;box-sizing:border-box}.noor-extra-card h3{margin:0 0 12px}.noor-extra-muted{color:#64748b;font-size:12px}.noor-extra-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.noor-extra-row>*{flex:1}.noor-points-pill{background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:12px;padding:10px;margin:8px 0}


/* ===== FLOATING UI: مفيش حاجة تغطي المنتجات =====
   الاختصارات اليسرى بقت زرار واحد صغير، وشريط محادثة الأعضاء بقى فقاعة،
   وكلهم بيختفوا وقت فتح السلة. */
.noor-extra-dock{
    left:15px;
    bottom:calc(92px + env(safe-area-inset-bottom));
    align-items:flex-start;
    gap:8px;
}
.noor-extra-actions{display:none;flex-direction:column;gap:8px;align-items:flex-start}
.noor-extra-dock.open .noor-extra-actions{display:flex}
.noor-extra-dock button.noor-extra-toggle{
    width:46px;height:46px;padding:0;border-radius:15px;
    background:rgba(23,37,84,.92);color:#fff;font-size:19px;line-height:1;
    display:grid;place-items:center;box-shadow:0 8px 22px rgba(0,0,0,.35);
    border:1px solid rgba(255,255,255,.18);
}
.noor-extra-dock.open button.noor-extra-toggle{background:#f97316}

@media (max-width:900px){
    /* شريط سفلي بيسيب مساحة للأزرار، فمفيش زرار بيغطي كارت منتج */
    body{padding-bottom:calc(70px + env(safe-area-inset-bottom))}
    .noor-widget-drag-handle{display:none!important}
    .noor-bottom-dock{
        display:block;position:fixed;left:0;right:0;bottom:0;
        height:calc(66px + env(safe-area-inset-bottom));z-index:5990;pointer-events:none;
        background:linear-gradient(180deg,rgba(8,11,18,0) 0%,rgba(8,11,18,.86) 30%,#080b12 56%);
    }
    .chat-float{
        left:10px;bottom:calc(9px + env(safe-area-inset-bottom));
        width:46px;height:46px;border-radius:15px;font-size:19px;z-index:6100;
    }
    .noor-extra-dock{
        left:auto;right:10px;bottom:calc(9px + env(safe-area-inset-bottom));
        align-items:flex-end;z-index:6100;
    }
    .noor-extra-dock button.noor-extra-toggle{width:46px;height:46px;border-radius:15px;font-size:19px}
    .noor-extra-actions{align-items:flex-end}
    .noor-extra-actions button{white-space:nowrap}
    .noor-floating-cart{
        right:64px;bottom:calc(9px + env(safe-area-inset-bottom));
        width:50px;height:50px;z-index:6100;
    }
    .noor-floating-cart-action{width:50px;height:50px;border-radius:16px;gap:2px}
    .noor-floating-cart-action i{font-size:18px}
    .noor-floating-cart-action span.label{font-size:8px}
    .public-chat-dock{
        width:46px;height:46px;border-radius:50%;
        left:64px;right:auto;bottom:calc(9px + env(safe-area-inset-bottom));
        background:linear-gradient(145deg,#0f766e,#115e59);
        border-color:rgba(255,255,255,.22);z-index:6100;
    }
    .public-chat-dock .noor-widget-drag-handle{display:none!important}
    .public-chat-dock-trigger{width:46px;height:46px;display:grid;place-items:center;padding:0;text-align:center}
    .public-chat-dock-top,.public-chat-dock-lines{display:none!important}
    .public-chat-dock-trigger::before{
        content:"\f086";font-family:"Noor Shop Icons";font-weight:900;
        font-size:18px;color:#fff;
    }
    .public-chat-dock.paused{background:#334155}
    .public-chat-dock.paused::after{
        content:"";position:absolute;top:5px;left:5px;width:9px;height:9px;
        border-radius:50%;background:#ef4444;box-shadow:0 0 0 2px rgba(12,20,29,.9);
    }
}

.noor-extra-inline{display:flex;flex-direction:column;gap:8px;margin-top:12px}
.noor-extra-inline button{width:100%;justify-content:center;display:flex;align-items:center;gap:8px}
#productsGrid{padding-bottom:104px}

body.noor-cart-open .noor-extra-dock,
body.noor-cart-open .chat-float,
body.noor-cart-open .public-chat-dock,
body.noor-cart-open .noor-floating-cart,
body.noor-cart-open .noor-bottom-dock{display:none!important}


</style>`;
document.head.insertAdjacentHTML('beforeend',noorExtraStyle);
const noorExtraDock=document.createElement('div');noorExtraDock.className='noor-extra-dock';noorExtraDock.innerHTML='<div class="noor-extra-actions"><button type="button" onclick="noorOpenExtra(\'points\')">⭐ نقاطي</button><button type="button" onclick="noorOpenExtra(\'returns\')">↩️ إرجاع / استبدال</button><button type="button" onclick="noorShareWishlist()">🎁 مشاركة قائمتي</button></div><button type="button" class="noor-extra-toggle" aria-label="اختصارات حسابي" aria-expanded="false" onclick="window.noorToggleExtraDock()">⋯</button>';
window.noorToggleExtraDock=function(){const open=noorExtraDock.classList.toggle('open');noorExtraDock.querySelector('.noor-extra-toggle')?.setAttribute('aria-expanded',open?'true':'false');};
document.body.appendChild(noorExtraDock);
const noorBottomDock=document.createElement('div');noorBottomDock.className='noor-bottom-dock';noorBottomDock.setAttribute('aria-hidden','true');document.body.appendChild(noorBottomDock);
const noorExtraModal=document.createElement('section');noorExtraModal.className='noor-extra-card';noorExtraModal.id='noorExtraModal';noorExtraModal.innerHTML='<div class="noor-extra-row"><h3 id="noorExtraTitle">حسابي</h3><button type="button" style="flex:0 0 auto" onclick="noorCloseExtra()">إغلاق ×</button></div><div id="noorExtraBody"></div>';
document.body.appendChild(noorExtraModal);
window.noorCloseExtra=()=>noorExtraModal.classList.remove('open');
window.noorOpenExtra=async function(which){
 if(!customer){if(typeof ensureCustomer==='function'&&!ensureCustomer())return;}
 const body=document.getElementById('noorExtraBody'),title=document.getElementById('noorExtraTitle');
 if(which==='points'){
  title.textContent='نقاط المكافآت';
  try{const snap=await getDoc(doc(db,'customers',customer.id));const remoteBalance=snap.exists()?snap.data().loyaltyPoints:null;const points=Math.max(0,Number(remoteBalance??customer.loyaltyPoints??0)||0);customer.loyaltyPoints=points;localStorage.setItem(storeLocalKey('noor_customer'),JSON.stringify(customer));
   const hist=await getDocs(query(collection(db,'customers',customer.id,'loyaltyHistory'),orderBy('createdAt','desc'),limit(20)));
   const pendingSnap=await getDocs(query(collection(db,'loyaltyRequests'),where('customerId','==',customer.id),limit(50)));
   const pendingPoints=pendingSnap.docs.filter(d=>d.data().status==='pending').reduce((sum,d)=>sum+Math.max(0,Number(d.data().points)||0),0);
   body.innerHTML=`<div class="noor-points-pill">رصيدك المعتمد: <strong>${points.toLocaleString('ar-EG')} نقطة</strong></div><div class="noor-points-pill" style="background:#eff6ff;border-color:#bfdbfe;color:#1e40af">نقاط بانتظار موافقة الإدارة: <strong>${pendingPoints.toLocaleString('ar-EG')} نقطة</strong></div><p class="noor-extra-muted">لا تُضاف نقاط الطلب إلى رصيدك إلا بعد مراجعة الإدارة والموافقة عليها.</p><h4>آخر الحركات المعتمدة</h4>${hist.empty?'<p>لا توجد حركات بعد.</p>':hist.docs.map(d=>{const x=d.data();return `<div style="padding:9px;border-bottom:1px solid #eee"><b style="color:${Number(x.amount)>=0?'#15803d':'#b91c1c'}">${Number(x.amount)>0?'+':''}${Number(x.amount||0)} نقطة</b> — ${escapeHTML(x.reason||'تعديل رصيد')}<div class="noor-extra-muted">${x.createdAt?.toDate?x.createdAt.toDate().toLocaleString('ar-EG'):''}</div></div>`}).join('')}`;
  }catch(e){console.error(e);body.innerHTML='<p>تعذر تحميل رصيد النقاط. حاول مرة أخرى.</p>';}
 }else{
  title.textContent='طلب إرجاع أو استبدال';
  body.innerHTML=`<p class="noor-extra-muted">أدخل رقم الطلب ورقم الهاتف المسجل، ثم اشرح سبب الطلب. الطلب يذهب للإدارة للمراجعة ولا يعني الموافقة التلقائية.</p><label>رقم الطلب</label><input id="noorReturnOrder" placeholder="رقم الطلب"><label>رقم الهاتف</label><input id="noorReturnPhone" value="${escapeHTML(customer?.phone||'')}"><label>نوع الطلب</label><select id="noorReturnType"><option value="return">إرجاع</option><option value="exchange">استبدال</option></select><label>السبب والتفاصيل</label><textarea id="noorReturnReason" rows="3" placeholder="اكتب تفاصيل الطلب"></textarea><button type="button" onclick="noorSubmitReturn()">إرسال الطلب</button>`;
 }
 noorExtraModal.classList.add('open');
};
window.noorSubmitReturn=async function(){
 const orderId=document.getElementById('noorReturnOrder')?.value.trim()||'',phone=document.getElementById('noorReturnPhone')?.value.trim()||'',reason=document.getElementById('noorReturnReason')?.value.trim()||'',type=document.getElementById('noorReturnType')?.value||'return';
 const phoneDigits=phone.replace(/\D/g,'');
 if(!customer||!orderId||phoneDigits.length<7||reason.length<5){toast('أكمل رقم الطلب والهاتف والسبب','error');return;}
 if(reason.length>700){toast('اختصر سبب الطلب إلى 700 حرف','error');return;}
 try{
  const orderSnap=await getDoc(doc(db,'orders',orderId));
  if(!orderSnap.exists()){toast('رقم الطلب غير موجود','error');return;}
  const o=orderSnap.data();
  const orderCustomerId=String(o.customerId||'');
  const orderPhone=String(o.customerPhoneNormalized||o.customerPhone||'').replace(/\D/g,'');
  const customerIdMatches=Boolean(orderCustomerId&&orderCustomerId===String(customer.id));
  const phoneMatches=Boolean(orderPhone&&orderPhone===phoneDigits);
  const savedCustomerPhone=String(customer.phone||'').replace(/\D/g,'');
  const phoneMatchesAccount=!savedCustomerPhone||savedCustomerPhone===phoneDigits;
  if(!(customerIdMatches||phoneMatches)||!phoneMatches||!phoneMatchesAccount){toast('بيانات الطلب لا تطابق حسابك ورقم الهاتف المسجل','error');return;}
  const previous=await getDocs(query(collection(db,'returnRequests'),where('orderId','==',orderId)));
  const hasActive=previous.docs.some(d=>{const x=d.data();return String(x.customerId||'')===String(customer.id)&&['pending','approved'].includes(String(x.status||'pending'));});
  if(hasActive){toast('يوجد بالفعل طلب إرجاع أو استبدال قيد المراجعة لهذا الطلب','error');return;}
  await addDoc(collection(db,'returnRequests'),{orderId,customerId:customer.id,customerName:o.customerName||customer.name||'',customerPhone:phoneDigits,type,reason,status:'pending',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  toast('تم إرسال طلبك للإدارة للمراجعة');noorCloseExtra();
 }catch(e){console.error(e);toast('تعذر إرسال الطلب. راجع اتصال الإنترنت وحاول مرة أخرى','error');}
};
window.noorShareWishlist=async function(){
 const ids=Array.isArray(favorites)?favorites:[];const list=products.map(normalizeProduct).filter(p=>ids.includes(p.id));if(!list.length){toast('قائمة المفضلة فارغة','error');return;}
 const text='قائمة الهدايا والمفضلات من متجر النور:\n'+list.map((p,i)=>`${i+1}) ${p.name} — ${money(p.price)}`).join('\n')+'\nرابط المتجر: '+location.href.split('#')[0];
 try{
  if(navigator.share){await navigator.share({title:'قائمة متجر النور',text});}
  else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);toast('تم نسخ قائمة المفضلات للمشاركة');}
  else{const field=document.createElement('textarea');field.value=text;field.setAttribute('readonly','');field.style.position='fixed';field.style.opacity='0';document.body.appendChild(field);field.select();const copied=document.execCommand('copy');field.remove();if(!copied)throw new Error('COPY_FAILED');toast('تم نسخ قائمة المفضلات للمشاركة');}
 }catch(e){if(e?.name!=='AbortError')toast('تعذرت المشاركة أو النسخ','error');}
};
// Restock notifications: subscribe from the product card only when the visitor asks.
window.noorNotifyRestock=async function(productId){if(!customer){if(typeof ensureCustomer==='function'&&!ensureCustomer())return;}try{const p=products.map(normalizeProduct).find(x=>String(x.id)===String(productId));if(!p)return;if(Number(p.stock)>0){toast('المنتج متوفر حاليًا، تقدر تضيفه للسلة');return;}const existing=await getDocs(query(collection(db,'restockAlerts'),where('productId','==',String(productId)),where('customerId','==',customer.id),where('status','==','waiting')));if(!existing.empty){toast('أنت مسجل بالفعل للتنبيه عند توفر المنتج');return;}await addDoc(collection(db,'restockAlerts'),{productId:String(productId),productName:p.name,customerId:customer.id,customerName:customer.name||'',customerPhone:customer.phone||'',status:'waiting',createdAt:serverTimestamp()});toast('تم تسجيل طلب التنبيه. سيصلك إشعار عند رجوع المنتج للمخزون');}catch(e){console.error(e);toast('تعذر تسجيل التنبيه','error');}};
// Zone-based shipping; admin-managed documents live in shippingZones.
let noorShippingZones=[];
let noorShippingZonesLoaded=false;
let noorShippingZonesLoadError=false;
let noorCheckoutInProgress=false;
window.__noorCheckoutZone=null;
const noorZoneWrap=document.createElement('div');
noorZoneWrap.id='noorShippingZoneWrap';
noorZoneWrap.style.cssText='padding:10px 0';
noorZoneWrap.innerHTML='<label for="noorShippingZone" style="display:block;font-weight:800;margin-bottom:5px">منطقة التوصيل</label><select id="noorShippingZone" style="width:100%;padding:11px;border:1px solid #ddd;border-radius:10px"><option value="">جاري تحميل المناطق...</option></select><small id="noorShippingZoneHint" aria-live="polite">سيتم حساب الشحن حسب المنطقة المحددة.</small>';
const addressField=document.getElementById('checkoutAddress');
if(addressField?.parentElement)addressField.parentElement.insertBefore(noorZoneWrap,addressField);
const noorZoneSelect=document.getElementById('noorShippingZone');
if(noorZoneSelect){
 noorZoneSelect.addEventListener('change',()=>{
  const zone=noorShippingZones.find(z=>z.id===noorZoneSelect.value);
  window.__noorCheckoutZone=zone?{id:zone.id,name:zone.name,fee:Math.max(0,Number(zone.fee)||0)}:null;
  const hint=document.getElementById('noorShippingZoneHint');
  if(hint)hint.textContent=zone?`تكلفة التوصيل إلى ${zone.name}: ${money(zone.fee||0)}`:(noorShippingZones.length?'اختر منطقة التوصيل لعرض السعر النهائي.':'سيتم تأكيد تكلفة التوصيل مع الإدارة.');
  if(typeof updateCartSummary==='function')updateCartSummary();
 });
}
try{
 /* v424: مستمع معلّق كان بيمنع إتمام الطلب للأبد؛ بعد ٨ ثواني نكمل بالشحن العام */
 setTimeout(()=>{ if(!noorShippingZonesLoaded){ noorShippingZonesLoaded=true; noorShippingZonesLoadError=true; const sel=document.getElementById('noorShippingZone'); if(sel){sel.innerHTML='<option value="">سيتم تأكيد المنطقة مع الإدارة</option>';sel.disabled=true;} } },8000);
 onSnapshot(query(collection(db,'shippingZones'),where('active','==',true)),snap=>{
  noorShippingZones=snap.docs.map(d=>({id:d.id,...d.data()}));
  noorShippingZonesLoaded=true;
  const sel=document.getElementById('noorShippingZone');
  if(sel){
   const old=sel.value;
   sel.innerHTML='<option value="">اختر منطقة التوصيل</option>'+noorShippingZones.map(z=>`<option value="${escapeHTML(z.id)}">${escapeHTML(z.name)} — ${money(z.fee||0)}</option>`).join('');
   const kept=noorShippingZones.find(z=>z.id===old);
   if(kept){sel.value=old;window.__noorCheckoutZone={id:kept.id,name:kept.name,fee:Math.max(0,Number(kept.fee)||0)};}
   else{sel.value='';window.__noorCheckoutZone=null;}
   sel.disabled=noorShippingZones.length===0;
  }
  const hint=document.getElementById('noorShippingZoneHint');
  if(hint)hint.textContent=noorShippingZones.length?'اختر منطقتك لعرض تكلفة التوصيل النهائية.':'لم تُحدد مناطق شحن خاصة؛ ستُستخدم تكلفة الشحن العامة.';
  if(typeof updateCartSummary==='function')updateCartSummary();
 },e=>{
  console.warn('Shipping zones listener',e);
  noorShippingZonesLoaded=true;noorShippingZonesLoadError=true;noorShippingZones=[];window.__noorCheckoutZone=null;
  const sel=document.getElementById('noorShippingZone');if(sel){sel.innerHTML='<option value="">سيتم تأكيد المنطقة مع الإدارة</option>';sel.disabled=true;}
  const hint=document.getElementById('noorShippingZoneHint');if(hint)hint.textContent='تعذر تحميل المناطق حاليًا؛ سيتم استخدام إعداد الشحن العام.';
  if(typeof updateCartSummary==='function')updateCartSummary();
 });
}catch(e){console.warn('Shipping zones setup',e);noorShippingZonesLoaded=true;noorShippingZonesLoadError=true;}
const originalCheckout=window.checkout;
window.checkout=async function(){
 if(noorCheckoutInProgress)return;
 /* أقل قيمة للطلب: بتتقرأ من إعدادات المتجر، ولو مش متظبطة مفيش أي تغيير */
 try{
  const min=Number((storeSettings&&storeSettings.minOrder)||0);
  if(min>0){
   const rows=getCartDetails()||[];
   const sub=rows.reduce((sum,i)=>sum+(Number(i.price)||0)*(Number(i.qty||i.quantity)||1),0);
   if(Math.round(sub*100)/100+0.001<min){
    const left=Math.round((min-sub)*100)/100;
    toast('أقل قيمة للطلب '+min+' ج.م. ناقص '+left+' ج.م عشان تكمل الطلب.','error');
    return;
   }
  }
 }catch(_){}
 const __isRest=noorIsRestaurant();
 const __sched=noorScheduledForValue();
 if(__sched===""){ toast('اختار وقت الطلب اللي يناسبك، أو اضغط «دلوقتي».','error'); return; }
 if(__isRest && noorServiceMode!=="delivery"){
   window.__noorCheckoutZone={id:null,name:(noorServiceMode==="pickup"?"استلام من الفرع":"داخل المطعم"),fee:0};
 }
 if(!noorShippingZonesLoaded && !(__isRest && noorServiceMode!=="delivery")){toast('جاري تحميل مناطق الشحن، حاول مرة أخرى بعد لحظات','error');return;}
 const sel=document.getElementById('noorShippingZone');
 const zone=noorShippingZones.find(z=>z.id===sel?.value);
 if(noorShippingZones.length&&!zone&&!(noorIsRestaurant()&&noorServiceMode!=="delivery")){toast('اختر منطقة التوصيل أولًا حتى يظهر السعر النهائي','error');sel?.focus();return;}
 window.__noorCheckoutZone=zone?{id:zone.id,name:zone.name,fee:Math.max(0,Number(zone.fee)||0)}:null;
 noorCheckoutInProgress=true;
 const button=document.getElementById('checkoutButton');
 const wasDisabled=button?.disabled;
 if(button){button.disabled=true;button.dataset.noorBusy='true';button.setAttribute('aria-busy','true');button.textContent='جاري تأكيد الطلب...';}
 try{
  /* v424: المهلة تنبيه بس، والقفل يفضل لحد ما الطلب الأصلي يخلص عشان ما يتكررش */
  const slow=setTimeout(function(){ toast("التأكيد اتأخر، استنى ومتضغطش تاني عشان الطلب ما يتكررش.","error"); },25000);
  try{ return await originalCheckout(); }finally{ clearTimeout(slow); }
 }
 finally{
  noorCheckoutInProgress=false;
  if(button){button.disabled=Boolean(wasDisabled);button.removeAttribute('aria-busy');delete button.dataset.noorBusy;button.innerHTML='<i class="fa-solid fa-check"></i> إتمام الطلب';}
 }
};
const originalShippingInfo=shippingInfo;
shippingInfo=function(subtotal){
 const base=originalShippingInfo(subtotal);
 if(noorShippingZones.length&&!window.__noorCheckoutZone)return {...base,configured:true,fee:0,free:false,zoneRequired:true};
 const z=window.__noorCheckoutZone;
 if(!z)return base;
 /* v424: حد الشحن المجاني يتنفذ حتى مع اختيار منطقة */
 if(base.free)return {...base,configured:true,fee:0,free:true,zoneId:z.id,zoneName:z.name,zoneRequired:false};
 return {...base,configured:true,fee:Math.max(0,Number(z.fee)||0),free:Number(z.fee)<=0,zoneId:z.id,zoneName:z.name,zoneRequired:false};
};

/* =========================================================
   NOOR v67 — سطور السلة من أي صفحة، التبويبات، حسابي، مين احنا، عدّاد الزوار
   ========================================================= */
function noorCartSnapshot(product){
  const fields=["id","name","description","price","image","imageThumb","category","stock","oldPrice","badge","rating","soldCount","featured","colors","sizes","sizeStock","fabric","care","weightLabel"];
  const snap={};
  if(!product) return snap;
  fields.forEach(key=>{ if(product[key]!==undefined) snap[key]=product[key]; });
  try{ const dp=window.noorDiscountedPrice?window.noorDiscountedPrice(snap.id,snap.price):null; if(dp){ snap.oldPrice=dp.old; snap.price=dp.price; } }catch(_){}
  return snap;
}
var noorCartExtraProducts=null, noorCartFetchPending=null;
function noorCartExtraStore(){ if(!noorCartExtraProducts) noorCartExtraProducts=new Map(); return noorCartExtraProducts; }
function noorCartPendingSet(){ if(!noorCartFetchPending) noorCartFetchPending=new Set(); return noorCartFetchPending; }
function noorCartProductById(id){
  const found=products.map(normalizeProduct).find(p=>String(p.id)===String(id));
  if(found) return found;
  return noorCartExtraStore().get(String(id))||null;
}
async function noorFetchCartProduct(id){
  const key=String(id);
  if(!key||noorCartPendingSet().has(key)||noorCartExtraStore().has(key)) return;
  noorCartPendingSet().add(key);
  try{
    const snap=await getDoc(doc(db,"products",key));
    if(snap.exists()){
      const data=snap.data()||{};
      if(data.active!==false&&data.hidden!==true){
        const basePrice=Number(data.price||0);
        noorCartExtraStore().set(key,normalizeProduct({id:snap.id,...data,basePrice,price:noorMarkupPrice(basePrice)}));
      }
    }
  }catch(error){ console.warn("Cart product fetch",key,error); }
  finally{
    noorCartPendingSet().delete(key);
    try{ renderCart(); }catch(_){}
  }
}
function noorCartLineFor(item){
  const live=noorCartProductById(item.id);
  if(live) return {...live,qty:item.qty,key:noorLineKey(item),color:item.color||"",size:item.size||""};
  if(item.snap&&(item.snap.name||item.snap.price!==undefined)){
    const cached=normalizeProduct({...item.snap,id:item.id});
    return {...cached,qty:item.qty,key:noorLineKey(item),color:item.color||"",size:item.size||"",noorFromSnapshot:true};
  }
  return null;
}
window.noorCartSnapshot=noorCartSnapshot;


/* --- شاشة كبيرة: السلة والأقسام وحسابي بعرض الصفحة --- */
function noorWideCartLayout(){
  const cart=document.getElementById("cart");
  if(!cart) return;
  const wide=window.innerWidth>=900;
  const full=cart.classList.contains("noor-cart-fullpage");
  const existing=document.getElementById("noorCartSideCol");
  if(!wide||!full){
    if(existing){ [...existing.children].forEach(el=>cart.appendChild(el)); existing.remove(); }
    return;
  }
  if(existing) return;
  const col=document.createElement("div");
  col.id="noorCartSideCol";
  col.className="noor-cart-side";
  const keep=["cart-header","cart-benefits","cart-steps","cart-body-scroll"];
  [...cart.children].filter(el=>!keep.some(c=>el.classList.contains(c))).forEach(el=>col.appendChild(el));
  cart.appendChild(col);
}
window.noorWideCartLayout=noorWideCartLayout;
window.addEventListener("resize",function(){ try{ noorWideCartLayout(); }catch(_){} });

/* --- الأقسام: العدد المعروف فورًا والكتالوج يكمل في الخلفية --- */
function noorKnownProductTotal(){
  let cached=0;
  try{ cached=Number(localStorage.getItem(storeLocalKey("noor_products_total"))||0)||0; }catch(_){ cached=0; }
  if(!cached){
    try{
      const raw=localStorage.getItem("noor_products_cache_v1");
      const parsed=raw?JSON.parse(raw):null;
      if(parsed&&Array.isArray(parsed.list)) cached=parsed.list.length;
    }catch(_){}
  }
  if(noorProductsDone) return {total:products.length,exact:true};
  if(noorCatalogCache.length) return {total:noorCatalogCache.length,exact:false};
  return {total:Math.max(products.length,cached),exact:false};
}
let noorCatsEnsuring=false;
async function noorCatsEnsureAll(){
  if(noorProductsDone||noorCatsEnsuring) return;
  noorCatsEnsuring=true;
  let guard=0;
  try{
    while(!noorProductsDone&&guard<80){
      guard++;
      const before=products.length;
      await noorLoadProductsPage();
      if(products.length!==before){
        if(document.getElementById("noorNavCatsPage")?.classList.contains("open")){ try{ noorNavRenderCategories(); }catch(_){} }
      }else{
        await new Promise(r=>setTimeout(r,200));
      }
    }
    if(noorProductsDone){
      try{ localStorage.setItem(storeLocalKey("noor_products_total"),String(products.length)); }catch(_){}
      try{ noorCatalogCache=noorCatalogSlim(products); noorCatalogCacheAt=Date.now(); noorCatCacheSet(noorCatalogCache); }catch(_){}
      if(document.getElementById("noorNavCatsPage")?.classList.contains("open")){ try{ noorNavRenderCategories(); }catch(_){} }
    }
  }catch(error){ console.warn("Cats load:",error); }
  noorCatsEnsuring=false;
}
window.noorCatsEnsureAll=noorCatsEnsureAll;

/* --- التبويبات: التبويب المعروض فقط هو النشط --- */
(function noorTabsState(){
  const openCart=window.openCart, closeCart=window.closeCart;
  if(typeof openCart==="function"){
    window.openCart=function(){
      try{ noorNavSetActive("cart"); }catch(_){}
      const out=openCart.apply(this,arguments);
      try{
        const panel=document.getElementById("cart");
        if(panel){ panel.classList.add("noor-cart-fullpage"); document.body.classList.add("noor-nav-page-open"); }
        try{ noorWideCartLayout(); }catch(_){}
      }catch(_){}
      return out;
    };
  }
  if(typeof closeCart==="function"){
    window.closeCart=function(){
      const out=closeCart.apply(this,arguments);
      try{
        try{ noorWideCartLayout(); }catch(_){}
        const panel=document.getElementById("cart");
        if(panel) panel.classList.remove("noor-cart-fullpage");
        document.body.classList.remove("noor-nav-page-open");
        if(noorNavActive==="cart") noorNavSetActive("home");
      }catch(_){}
      return out;
    };
  }
})();

/* --- حسابي: بياناتي + النقاط --- */
var noorNavPoints=0, noorNavPendingPoints=0, noorNavPointsLoaded=false;
/* ===== دفتر عناوين التوصيل: إضافة وتعديل وحذف وعنوان افتراضي، ومربوط بصفحة الدفع ===== */
function noorAddrKey(){ return storeLocalKey("noor_address_book"); }
function noorAddrOwner(){ try{ return (customer&&(customer.id||customer.uid))||""; }catch(_){ return ""; } }
function noorAddrAll(){
  try{ const rows=JSON.parse(localStorage.getItem(noorAddrKey())||"[]"); return Array.isArray(rows)?rows.filter(Boolean):[]; }catch(_){ return []; }
}
function noorAddressBook(){
  const owner=noorAddrOwner();
  if(!owner) return [];
  return noorAddrAll().filter(a=>a.owner===owner).sort((a,b)=>((b.isDefault?1:0)-(a.isDefault?1:0))||((a.updatedAt||0)-(b.updatedAt||0)));
}
function noorAddrWrite(rows){
  const owner=noorAddrOwner();
  try{
    const others=noorAddrAll().filter(a=>a.owner!==owner);
    localStorage.setItem(noorAddrKey(), JSON.stringify(others.concat(rows).slice(-80)));
  }catch(_){}
}
function noorAddressById(id){
  if(!id) return null;
  return noorAddressBook().find(a=>a.id===id)||null;
}
function noorAddressLine(a){
  if(!a) return "";
  return [a.street,a.city,a.gov].filter(Boolean).join("، ");
}
function noorAddressUpsert(addr){
  const owner=noorAddrOwner();
  if(!owner) return null;
  const rows=noorAddressBook();
  const id=(addr&&addr.id)||("ad-"+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
  const clean={id,owner,label:String((addr&&addr.label)||"").trim()||"عنوان",name:String((addr&&addr.name)||"").trim(),phone:String((addr&&addr.phone)||"").trim(),gov:String((addr&&addr.gov)||"").trim(),city:String((addr&&addr.city)||"").trim(),street:String((addr&&addr.street)||"").trim(),details:String((addr&&addr.details)||"").trim(),isDefault:!!(addr&&addr.isDefault),updatedAt:Date.now()};
  const i=rows.findIndex(a=>a.id===id);
  if(i>=0) rows[i]=Object.assign({},rows[i],clean); else rows.push(clean);
  if(clean.isDefault||rows.length===1) rows.forEach(a=>{ a.isDefault=(a.id===id); });
  noorAddrWrite(rows);
  return clean;
}
function noorAddressDelete(id){ noorAddrWrite(noorAddressBook().filter(a=>a.id!==id)); }
function noorAddressMakeDefault(id){ const rows=noorAddressBook(); rows.forEach(a=>{ a.isDefault=(a.id===id); }); noorAddrWrite(rows); }
function noorAddrCard(a){
  return '<div class="noor-addr-card'+(a.isDefault?" is-default":"")+'" data-noor-addr-card="'+escapeHTML(a.id)+'">'
    +'<div class="noor-addr-card-head"><strong>'+escapeHTML(a.label||"عنوان")+'</strong>'+(a.isDefault?'<span class="noor-addr-default-tag">الافتراضي</span>':'')+'</div>'
    +'<div class="noor-addr-card-line">'+escapeHTML(noorAddressLine(a)||"—")+'</div>'
    +(a.details?'<div class="noor-addr-card-note">'+escapeHTML(a.details)+'</div>':'')
    +(a.name?'<div class="noor-addr-card-meta">'+escapeHTML(a.name)+'</div>':'')
    +(a.phone?'<div class="noor-addr-card-meta" dir="ltr">'+escapeHTML(a.phone)+'</div>':'')
    +'<div class="noor-addr-card-actions">'
    +'<button type="button" class="noor-addr-btn" data-noor-addr="edit" data-id="'+escapeHTML(a.id)+'">تعديل</button>'
    +'<button type="button" class="noor-addr-btn" data-noor-addr="default" data-id="'+escapeHTML(a.id)+'"'+(a.isDefault?" disabled":"")+'>اجعله الافتراضي</button>'
    +'<button type="button" class="noor-addr-btn danger" data-noor-addr="delete" data-id="'+escapeHTML(a.id)+'">حذف</button>'
    +'</div></div>';
}
function noorAddressBookSection(){
  return '<section class="noor-account-card noor-addr-book" id="noorAccountAddresses">'
    +'<h3>العناوين</h3>'
    +'<p class="noor-nav-note">احفظ عناوين التوصيل مرة واحدة، واختار واحد منها وقت الطلب بدل ما تكتبه كل مرة.</p>'
    +'<div class="noor-addr-toolbar"><button type="button" class="noor-nav-primary" data-noor-addr="new">إضافة عنوان جديد</button></div>'
    +'<div id="noorAddrStatus" class="noor-addr-status" aria-live="polite"></div>'
    +'<div id="noorAddrList" class="noor-addr-list"><div class="noor-nav-note">جاري التحميل…</div></div>'
    +'<div id="noorAddrForm" class="noor-addr-form" hidden>'
    +'<input type="hidden" id="noorAddrId" value="">'
    +'<div class="noor-addr-form-grid">'
    +'<label>اسم العنوان<input id="noorAddrLabel" type="text" placeholder="المنزل، العمل…" maxlength="40"></label>'
    +'<label>اسم المستلم<input id="noorAddrName" type="text" autocomplete="name" maxlength="60"></label>'
    +'<label>رقم التليفون<input id="noorAddrPhone" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" maxlength="20" placeholder="01xxxxxxxxx"></label>'
    +'<label>المحافظة<input id="noorAddrGov" type="text" maxlength="40"></label>'
    +'<label>المدينة أو المنطقة<input id="noorAddrCity" type="text" maxlength="60"></label>'
    +'</div>'
    +'<label>الشارع ورقم العمارة<textarea id="noorAddrStreet" rows="2" maxlength="160" placeholder="اسم الشارع، رقم العمارة، الدور"></textarea></label>'
    +'<label>علامة مميزة أو ملاحظات (اختياري)<textarea id="noorAddrDetails" rows="2" maxlength="160"></textarea></label>'
    +'<label class="noor-addr-check"><input type="checkbox" id="noorAddrDefault"> اعمل العنوان ده الافتراضي</label>'
    +'<div class="noor-addr-form-actions">'
    +'<button type="button" class="noor-nav-primary" data-noor-addr="save">حفظ العنوان</button>'
    +'<button type="button" class="noor-addr-btn" data-noor-addr="cancel">إلغاء</button>'
    +'</div></div></section>';
}
let noorAddrDraft=null;
function noorAddrReadForm(){
  const v=id=>{ const el=document.getElementById(id); return el?String(el.value||""):""; };
  const chk=document.getElementById("noorAddrDefault");
  return {id:v("noorAddrId"),label:v("noorAddrLabel"),name:v("noorAddrName"),phone:v("noorAddrPhone"),gov:v("noorAddrGov"),city:v("noorAddrCity"),street:v("noorAddrStreet"),details:v("noorAddrDetails"),isDefault:!!(chk&&chk.checked)};
}
function noorAddrApplyDraft(d){
  if(!d) return;
  const set=(id,v)=>{ const el=document.getElementById(id); if(el) el.value=v||""; };
  set("noorAddrId",d.id||""); set("noorAddrLabel",d.label); set("noorAddrName",d.name); set("noorAddrPhone",d.phone);
  set("noorAddrGov",d.gov); set("noorAddrCity",d.city); set("noorAddrStreet",d.street); set("noorAddrDetails",d.details);
  const chk=document.getElementById("noorAddrDefault"); if(chk) chk.checked=!!d.isDefault;
  const form=document.getElementById("noorAddrForm"); if(form) form.hidden=false;
}
/* أي إعادة رسم لصفحة الحساب (تحميل الطلبات أو النقاط) بتعيد بناء الأقسام،
   فبنحتفظ بمسودة الفورم عشان مايتقفلش في إيد العميل وهو بيكتب */
document.addEventListener("input",function(ev){
  const t=ev.target; if(!t||!t.closest||!t.closest("#noorAddrForm")) return;
  noorAddrDraft=noorAddrReadForm();
},true);
document.addEventListener("change",function(ev){
  const t=ev.target; if(!t||!t.closest||!t.closest("#noorAddrForm")) return;
  noorAddrDraft=noorAddrReadForm();
},true);
window.noorAddrRender=function(){
  const list=document.getElementById("noorAddrList");
  if(!list) return;
  if(!noorAddrOwner()){ list.innerHTML='<div class="noor-nav-note">سجّل دخولك الأول عشان نحفظ عناوينك على حسابك.</div>'; return; }
  const rows=noorAddressBook();
  list.innerHTML=rows.length?rows.map(noorAddrCard).join(""):'<div class="noor-nav-note">مفيش عناوين محفوظة لسه. اضغط «إضافة عنوان جديد».</div>';
  if(noorAddrDraft){ try{ noorAddrApplyDraft(noorAddrDraft); }catch(_){} }
};
function noorAddrFillForm(a){
  noorAddrDraft={id:(a&&a.id)||"",label:(a&&a.label)||"",name:(a&&a.name)||((customer&&customer.name)||""),phone:(a&&a.phone)||((customer&&customer.phone)||""),gov:(a&&a.gov)||"",city:(a&&a.city)||"",street:(a&&a.street)||"",details:(a&&a.details)||"",isDefault:a?!!a.isDefault:(noorAddressBook().length===0)};
  noorAddrApplyDraft(noorAddrDraft);
  const st=document.getElementById("noorAddrStatus"); if(st) st.textContent="";
}
window.noorAddrSave=function(){
  const v=id=>{ const el=document.getElementById(id); return el?String(el.value||"").trim():""; };
  const status=document.getElementById("noorAddrStatus");
  const say=msg=>{ if(status) status.textContent=msg; };
  const name=v("noorAddrName"), phone=v("noorAddrPhone"), street=v("noorAddrStreet");
  if(name.length<2){ say("اكتب اسم المستلم."); return; }
  if(phone.replace(/\D/g,"").length<7){ say("اكتب رقم تليفون صحيح."); return; }
  if(street.length<5){ say("اكتب الشارع ورقم العمارة."); return; }
  const chk=document.getElementById("noorAddrDefault");
  const saved=noorAddressUpsert({id:v("noorAddrId")||undefined,label:v("noorAddrLabel")||"عنوان",name,phone,gov:v("noorAddrGov"),city:v("noorAddrCity"),street,details:v("noorAddrDetails"),isDefault:!!(chk&&chk.checked)});
  const form=document.getElementById("noorAddrForm"); if(form) form.hidden=true;
  noorAddrDraft=null;
  window.noorAddrRender();
  say(saved&&saved.isDefault?"تم حفظ العنوان وهو الافتراضي الآن.":"تم حفظ العنوان.");
  try{ window.noorCheckoutAddrRender(); }catch(_){}
  try{ toast("تم حفظ العنوان"); }catch(_){}
};
document.addEventListener("click",function(ev){
  const t=ev.target; if(!t||!t.closest) return;
  const act=t.closest("[data-noor-addr]");
  if(!act) return;
  const what=act.getAttribute("data-noor-addr");
  const id=act.getAttribute("data-id")||"";
  if(what==="new"){ ev.preventDefault(); noorAddrFillForm(null); return; }
  if(what==="cancel"){ ev.preventDefault(); noorAddrDraft=null; const f=document.getElementById("noorAddrForm"); if(f) f.hidden=true; return; }
  if(what==="save"){ ev.preventDefault(); window.noorAddrSave(); return; }
  if(what==="edit"){ ev.preventDefault(); noorAddrFillForm(noorAddressById(id)); return; }
  if(what==="default"){ ev.preventDefault(); noorAddressMakeDefault(id); window.noorAddrRender(); try{ window.noorCheckoutAddrRender(); }catch(_){} return; }
  if(what==="delete"){
    ev.preventDefault();
    if(!window.confirm("تحذف العنوان ده؟")) return;
    noorAddressDelete(id); window.noorAddrRender();
    try{ window.noorCheckoutAddrRender(); }catch(_){}
    const st=document.getElementById("noorAddrStatus"); if(st) st.textContent="تم حذف العنوان.";
    return;
  }
},false);
/* اختيار عنوان محفوظ جوه صفحة الدفع */
window.noorCheckoutAddrRender=function(){
  const box=document.getElementById("noorCheckoutAddrPicker");
  const chips=document.getElementById("noorCheckoutAddrChips");
  if(!box||!chips) return;
  const rows=noorAddressBook();
  if(!rows.length){ box.hidden=true; chips.innerHTML=""; return; }
  box.hidden=false;
  const chosen=window.__noorCheckoutAddrId||"";
  chips.innerHTML=rows.map(a=>'<button type="button" class="noor-co-addr-chip'+(a.id===chosen?" active":"")+'" data-noor-co-addr="'+escapeHTML(a.id)+'"><strong>'+escapeHTML(a.label||"عنوان")+'</strong><span>'+escapeHTML(noorAddressLine(a))+'</span></button>').join("")
    +'<button type="button" class="noor-co-addr-chip noor-co-addr-new" data-noor-co-addr="__new">+ عنوان جديد</button>';
};
window.noorCheckoutPickAddress=function(id){
  if(id==="__new"){
    window.__noorCheckoutAddrId="";
    try{ window.noorOpenAccount(); const go=document.querySelector('[data-noor-account-go="addresses"]'); if(go) go.click(); }catch(_){}
    return;
  }
  const a=noorAddressById(id); if(!a) return;
  window.__noorCheckoutAddrId=a.id;
  const set=(el,v)=>{ if(el) el.value=v||""; };
  set(document.getElementById("checkoutName"),a.name||"");
  set(document.getElementById("checkoutPhone"),a.phone||"");
  set(document.getElementById("checkoutAddress"),noorAddressLine(a));
  try{ window.noorCheckoutAddrRender(); }catch(_){}
  try{ toast("تم اختيار العنوان"); }catch(_){}
};
document.addEventListener("click",function(ev){
  const t=ev.target; if(!t||!t.closest) return;
  const chip=t.closest("[data-noor-co-addr]");
  if(!chip) return;
  ev.preventDefault();
  window.noorCheckoutPickAddress(chip.getAttribute("data-noor-co-addr"));
},false);
function noorChosenAddressFor(text){
  try{
    const a=noorAddressById(window.__noorCheckoutAddrId);
    if(!a) return null;
    return noorAddressLine(a)===String(text||"").trim()?a:null;
  }catch(_){ return null; }
}

function noorNavProfileForm(){
  const authUser=(typeof auth!=="undefined"&&auth&&auth.currentUser)||null;
  const c={...(customer||{}),name:(customer&&customer.name)||(authUser&&authUser.displayName)||"",email:(customer&&customer.email)||(authUser&&authUser.email)||"",phone:(customer&&customer.phone)||(authUser&&authUser.phoneNumber)||""};
  const parts=String(c.name||"").trim().split(/\s+/).filter(Boolean);
  const first=c.firstName||parts[0]||"";
  const last=c.lastName||parts.slice(1).join(" ")||"";
  const gender=String(c.gender||"");
  const nationalities=["مصري","سعودي","إماراتي","كويتي","قطري","أردني","فلسطيني","سوري","لبناني","عراقي","يمني","ليبي","سوداني","مغربي","جزائري","تونسي","أخرى"];
  return `<div class="noor-nav-profile" id="noorAccountProfile">
    <input id="noorProfileName" type="hidden" value="${noorAttr(c.name||"")}"><div class="noor-nav-sub">معلومات الاتصال</div>
    <div class="noor-account-grid">
      <label>البريد الإلكتروني<input id="noorProfileEmail" type="email" autocomplete="email" dir="ltr" value="${noorAttr(c.email||"")}" placeholder="name@email.com"></label>
      <label>رقم الجوال<input id="noorProfilePhone" type="tel" inputmode="tel" autocomplete="tel" value="${noorAttr(c.phone||"")}" placeholder="01xxxxxxxxx"></label>
    </div>
    <div class="noor-nav-sub">معلوماتك الشخصية</div>
    <div class="noor-account-grid">
      <label>الاسم الأول<input id="noorProfileFirstName" type="text" autocomplete="given-name" value="${noorAttr(first)}" placeholder="الاسم الأول"></label>
      <label>اسم العائلة<input id="noorProfileLastName" type="text" autocomplete="family-name" value="${noorAttr(last)}" placeholder="اسم العائلة"></label>
      <label>يوم الميلاد<input id="noorProfileBirthDate" type="date" autocomplete="bday" value="${noorAttr(c.birthDate||"")}"></label>
      <fieldset class="noor-account-gender"><legend>الجنس</legend>
        <label><input type="radio" name="noorProfileGender" value="male" ${gender==="male"?"checked":""}> ذكر</label>
        <label><input type="radio" name="noorProfileGender" value="female" ${gender==="female"?"checked":""}> أنثى</label>
      </fieldset>
      <label>الجنسية<select id="noorProfileNationality"><option value="">اختر الجنسية</option>${nationalities.map(n=>`<option value="${n}" ${c.nationality===n?"selected":""}>${n}</option>`).join("")}</select></label>
    </div>
    <label>العنوان بالتفصيل<textarea id="noorProfileAddress" rows="3" placeholder="المحافظة، المدينة، الشارع، رقم العمارة، علامة مميزة">${escapeHTML(c.address||"")}</textarea></label>
    <button type="button" class="noor-nav-primary" data-noor-save-profile="1">تحديث حسابك</button>
    <div class="noor-nav-note" id="noorProfileStatus" aria-live="polite"></div>
  </div>`;
}
async function noorNavLoadPoints(){
  noorNavPointsLoaded=true;
  try{
    const snap=await getDoc(doc(db,"customers",customer.id));
    const data=snap.exists()?(snap.data()||{}):{};
    noorNavPoints=Math.max(0,Number(data.loyaltyPoints||0)||0);
    noorWalletBalance=Math.max(0,Number(data.walletBalance||0)||0);
    const authUser=(typeof auth!=="undefined"&&auth&&auth.currentUser)||null;
    customer={...customer,
      name:customer.name||data.name||(authUser&&authUser.displayName)||"",
      firstName:customer.firstName||data.firstName||"",lastName:customer.lastName||data.lastName||"",
      email:customer.email||data.email||(authUser&&authUser.email)||"",
      phone:customer.phone||data.phone||(authUser&&authUser.phoneNumber)||"",
      address:customer.address||data.address||"",birthDate:customer.birthDate||data.birthDate||"",
      gender:customer.gender||data.gender||"",nationality:customer.nationality||data.nationality||"",
      walletBalance:noorWalletBalance};
    persistCustomer(customer);
  }catch(error){ console.warn("Account points:",error); noorNavPoints=Math.max(0,Number(customer.loyaltyPoints||0)||0); noorWalletBalance=Math.max(0,Number(customer.walletBalance||0)||0); }
  try{
    const hist=await getDocs(query(collection(db,"customers",customer.id,"walletHistory"),orderBy("createdAt","desc"),limit(20)));
    noorWalletHistory=hist.docs.map(d=>({id:d.id,...d.data()}));
  }catch(_){ noorWalletHistory=[]; }
  try{
    const pending=await getDocs(query(collection(db,"loyaltyRequests"),where("customerId","==",customer.id),where("status","==","pending")));
    noorNavPendingPoints=pending.docs.reduce((sum,d)=>sum+Math.max(0,Number(d.data().points||0)||0),0);
  }catch(_){ noorNavPendingPoints=0; }
  customer.loyaltyPoints=noorNavPoints; customer.walletBalance=noorWalletBalance;
  try{ persistCustomer(customer); }catch(_){}
  /* v424: إعادة الرسم ما تمسحش كتابة العميل لو التركيز جوه حقل */
  if(document.getElementById("noorNavAccountPage")?.classList.contains("open") && !document.getElementById("noorNavAccountPage")?.contains(document.activeElement)) noorNavRenderAccount();
}
window.noorNavSaveProfile=async function(){
  if(!ensureCustomer()) return;
  const firstName=String(document.getElementById("noorProfileFirstName")?.value||"").trim();
  const lastName=String(document.getElementById("noorProfileLastName")?.value||"").trim();
  const name=[firstName,lastName].filter(Boolean).join(" ");
  const email=String(document.getElementById("noorProfileEmail")?.value||"").trim();
  const phone=String(document.getElementById("noorProfilePhone")?.value||"").trim();
  const address=String(document.getElementById("noorProfileAddress")?.value||"").trim();
  const birthDate=String(document.getElementById("noorProfileBirthDate")?.value||"").trim();
  const gender=String(document.querySelector('input[name="noorProfileGender"]:checked')?.value||"");
  const nationality=String(document.getElementById("noorProfileNationality")?.value||"").trim();
  const status=document.getElementById("noorProfileStatus");
  if(firstName.length<2){ toast("اكتب اسمك الأول","error"); return; }
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){ toast("البريد الإلكتروني مش مظبوط","error"); return; }
  const digits=phone.replace(/\D/g,"");
  if(phone&&digits.length<8){ toast("رقم التليفون مش مظبوط","error"); return; }
  const id=(customer&&customer.id)||createCustomerId();
  const authUser=(typeof auth!=="undefined"&&auth&&auth.currentUser)||null;
  customer={...(customer||{}),id,name,firstName,lastName,email,phone,phoneE164:noorPhoneE164(phone),phoneNormalized:phone?normalizePhone(phone):"",address,birthDate,gender,nationality,createdAt:(customer&&customer.createdAt)||Date.now()};
  persistCustomer(customer);
  try{ applyCustomerToUI(); }catch(_){}
  try{ renderCart(); }catch(_){}
  const remote={name,firstName,lastName,email:email||null,phone:phone||null,phoneE164:noorPhoneE164(phone)||null,phoneNormalized:phone?normalizePhone(phone):null,address,birthDate:birthDate||null,gender:gender||null,nationality:nationality||null};
  let savedRemote=false;
  try{
    if(customer.authProvider==="anonymous" && typeof NOOR_GUEST_REST!=="undefined" && NOOR_GUEST_REST){
      await noorPrepareAnonymousCustomer(customer);
      await noorRestPatchCustomer(id,{...remote,lastSeen:new Date()});
    }else{
      await setDoc(doc(db,"customers",id),{...remote,lastSeen:serverTimestamp()},{merge:true});
    }
    savedRemote=true;
  }catch(error){ console.warn("Profile save:",error); }
  toast(savedRemote?"تم تحديث حسابك ✅":"اتحفظ على جهازك. جرّب تاني لو النت قطع.");
  noorNavRenderAccount();
  const fresh=document.getElementById("noorProfileStatus");
  if(fresh) fresh.textContent=savedRemote?"تم تحديث حسابك ✅":"اتحفظت على جهازك. جرّب الحفظ تاني لو النت قطع.";
};
document.addEventListener("click",event=>{
  const btn=event.target&&event.target.closest&&event.target.closest("[data-noor-save-profile]");
  if(btn){ event.preventDefault(); window.noorNavSaveProfile(); }
},true);

/* --- مراحل الطلب: المرحلة الحالية بالأحمر، مبنية على حالة الطلب الحقيقية --- */
function noorNavStageIndex(status){
  const s=String(status||"new").toLowerCase();
  if(["cancelled","canceled","rejected","returned","refunded","failed"].indexOf(s)>=0) return 3;
  if(["completed","delivered","done"].indexOf(s)>=0) return 2;
  if(["processing","shipping","prepared","ready","packed","out_for_delivery"].indexOf(s)>=0) return 1;
  return 0;
}
function noorNavStages(status){
  const stages=[["new","استقبال الطلب"],["processing","تجهيز طلب الشحن"],["delivered","تم التسليم"],["cancelled","ملغي"]];
  const idx=noorNavStageIndex(status);
  return `<div class="noor-nav-stages">${stages.map((stage,i)=>`<span class="noor-nav-stage${i===idx?" current":""}">${stage[1]}</span>`).join("")}</div>`;
}

/* --- صفحة مين احنا --- */
function noorAboutRows(){
  const s=storeSettings||{};
  const rows=[];
  if(s.aboutAddress) rows.push(["العنوان","fa-location-dot",escapeHTML(s.aboutAddress)]);
  if(s.aboutHours) rows.push(["مواعيد العمل","fa-clock",escapeHTML(s.aboutHours)]);
  if(s.aboutWhatsapp){
    let digits=String(s.aboutWhatsapp).replace(/\D/g,"");
    if(digits.startsWith("0")) digits="20"+digits.slice(1);
    rows.push(["واتساب","fa-whatsapp",`<a href="https://wa.me/${digits}" target="_blank" rel="noopener">${escapeHTML(s.aboutWhatsapp)}</a>`]);
  }
  if(s.aboutDelivery) rows.push(["منطقة التوصيل","fa-truck-fast",escapeHTML(s.aboutDelivery)]);
  return rows;
}
function noorRenderAbout(){
  const body=document.getElementById("noorAboutBody");
  if(!body) return;
  const story=String((storeSettings&&storeSettings.aboutStory)||"").trim();
  const rows=noorAboutRows();
  const rowsHTML=rows.map(row=>`<div class="noor-about-row"><i class="fa-solid ${row[1]}"></i><div><span>${row[0]}</span><strong>${row[2]}</strong></div></div>`).join("");
  body.innerHTML=`<div class="noor-about-card"><div class="noor-about-brand"><i class="fa-solid fa-store"></i><div><strong>${escapeHTML((storeSettings&&storeSettings.name)||"متجر النور")}</strong><span>${escapeHTML((storeSettings&&storeSettings.subtitle)||"")}</span></div></div>${story?`<p class="noor-about-story">${escapeHTML(story)}</p>`:""}${rowsHTML||'<div class="noor-nav-note">لسه مفيش بيانات للصفحة. تقدر تضيفها من لوحة التحكم.</div>'}</div>`;
}
window.noorOpenAbout=function(){
  let page=document.getElementById("noorAboutPage");
  if(!page){
    page=document.createElement("section");
    page.id="noorAboutPage";
    page.className="noor-nav-page";
    page.innerHTML='<div class="noor-nav-page-head"><strong>مين احنا</strong><button type="button" class="noor-nav-close" data-noor-page-close="1" aria-label="رجوع"><i class="fa-solid fa-xmark"></i></button></div><div class="noor-nav-page-body" id="noorAboutBody"></div>';
    document.body.appendChild(page);
  }
  noorRenderAbout();
  try{ noorNavSetActive(""); }catch(_){}
  page.classList.add("open");
  document.body.classList.add("noor-nav-page-open");
};
try{
  onSnapshot(doc(db,"settings","store"),()=>{ try{ noorRenderAbout(); }catch(_){} });
}catch(_){}

/* --- عدّاد زوار يومي للتقارير --- */
(function noorVisitCounter(){
  try{
    const key=storeLocalKey("noor_visit_session");
    if(sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key,"1");
    addDoc(collection(db,"visits"),{
      date:new Date().toISOString().slice(0,10),
      storeId:activeStoreId,
      createdAt:serverTimestamp(),
      referrer:document.referrer?String(document.referrer).slice(0,120):""
    }).catch(()=>{});
  }catch(_){}
})();



/* --- كاش الكتالوج على الجهاز (IndexedDB) --- */
const NOOR_CAT_DB="noor-catalog", NOOR_CAT_STORE="kv", NOOR_CAT_KEY="products";
function noorIdb(){
  return new Promise(function(res,rej){
    const r=indexedDB.open(NOOR_CAT_DB,1);
    r.onupgradeneeded=function(){ try{ r.result.createObjectStore(NOOR_CAT_STORE); }catch(_){} };
    r.onsuccess=function(){ res(r.result); };
    r.onerror=function(){ rej(r.error); };
  });
}
async function noorCatCacheGet(){
  try{
    const db=await noorIdb();
    return await new Promise(function(res,rej){
      const tx=db.transaction(NOOR_CAT_STORE,"readonly").objectStore(NOOR_CAT_STORE).get(NOOR_CAT_KEY);
      tx.onsuccess=function(){ res(tx.result||null); };
      tx.onerror=function(){ rej(tx.error); };
    });
  }catch(_){ return null; }
}
async function noorCatCacheSet(list){
  try{
    list=(list||[]).map(function(p){ try{ const c=Object.assign({},p); delete c.price; delete c.oldPrice; return c; }catch(_){ return p; } });
    const db=await noorIdb();
    await new Promise(function(res,rej){
      const tx=db.transaction(NOOR_CAT_STORE,"readwrite");
      tx.objectStore(NOOR_CAT_STORE).put({v:window.NOOR_BUILD,at:Date.now(),list:list},NOOR_CAT_KEY);
      tx.oncomplete=function(){ res(true); };
      tx.onerror=function(){ rej(tx.error); };
    });
  }catch(_){}
}
let noorCatalogCache=[], noorCatalogCacheAt=0;
function noorCatalog(){
  return (!noorProductsDone&&noorCatalogCache.length>products.length)?noorCatalogCache:products;
}
function noorCatalogSlim(list){
  return list.map(function(p){
    return {id:p.id,name:p.name,price:p.price,oldPrice:p.oldPrice,category:p.category,stock:p.stock,
      badge:p.badge,rating:p.rating,soldCount:p.soldCount,featured:p.featured,
      image:p.image,imageThumb:p.imageThumb,
      colors:Array.isArray(p.colors)?p.colors:null,sizes:Array.isArray(p.sizes)?p.sizes:null,
      sizeStock:(p.sizeStock&&typeof p.sizeStock==="object")?p.sizeStock:null,
      description:p.description,active:p.active!==false};
  });
}
async function noorCatalogHydrate(){
  const cached=await noorCatCacheGet();
  if(!cached||!Array.isArray(cached.list)||!cached.list.length) return false;
  noorCatalogCache=cached.list.map(function(p){ try{ const c=Object.assign({},p); c.price=null; c.oldPrice=null; return c; }catch(_){ return p; } });
  noorCatalogCacheAt=Number(cached.at||0);
  noorSearchCache={size:-1,items:[]};
  if(document.getElementById("noorNavCatsPage")&&document.getElementById("noorNavCatsPage").classList.contains("open")){
    try{ noorNavRenderCategories(); }catch(_){}
  }
  window.noorSearchCatalogChanged?.();
  return true;
}
window.noorCatalogHydrate=noorCatalogHydrate;
window.noorCatalogInfo=function(){ return {cached:noorCatalogCache.length,at:noorCatalogCacheAt,live:products.length}; };
setTimeout(function(){ try{ noorCatalogHydrate(); }catch(_){} },0);


/* --- تبويب خدمة العملاء --- */
function noorServiceContact(){
  const st=storeSettings||{};
  const name=String(st.name||"المتجر").trim();
  const phone=String(st.phone||st.storePhone||st.ownerPhone||"").trim();
  let wa=String(st.whatsapp||"").trim().replace(/\D/g,"");
  if(wa.startsWith("0")) wa="20"+wa.slice(1);
  else if(wa.length===10&&wa.startsWith("1")) wa="20"+wa;
  const text=encodeURIComponent("السلام عليكم، عايز أستفسر عن منتج من "+name);
  return {name,phone,whatsapp:wa?("https://wa.me/"+wa+"?text="+text):"",phoneHref:phone?("tel:"+phone.replace(/\s+/g,"")):""};
}
function noorChatAppearanceKey(){
  let sid="main";
  try{ sid=(new URLSearchParams(location.search)).get("store")||"main"; }catch(_){}
  return "noorChatAppearance:"+sid;
}
function noorChatAppearance(){
  let a={wallpaper:"",font:"",size:"md"};
  try{ const raw=localStorage.getItem(noorChatAppearanceKey()); if(raw) a=Object.assign(a,JSON.parse(raw)); }catch(_){}
  return a;
}
function noorChatAppearanceSave(a){
  try{ localStorage.setItem(noorChatAppearanceKey(),JSON.stringify(a)); }catch(_){}
  noorChatAppearanceApply();
}
function noorChatAppearanceApply(){
  const root=document.getElementById("noorInlineChat");
  if(!root) return;
  const a=noorChatAppearance();
  const list=document.getElementById("noorInlineChatList");
  if(list){
    if(a.wallpaper && a.wallpaper.indexOf("data:")===0){
      list.style.backgroundImage='url("'+a.wallpaper+'")';
      list.style.backgroundSize="cover";
      list.style.backgroundPosition="center";
      list.style.backgroundColor="#f3efe8";
    }else if(a.wallpaper){
      list.style.backgroundImage="";
      list.style.backgroundColor=a.wallpaper;
    }else{
      list.style.backgroundImage="";
      list.style.backgroundColor="";
    }
  }
  const fonts={cairo:'"Cairo",sans-serif',tajawal:'"Tajawal","Cairo",sans-serif',system:'system-ui,"Segoe UI",sans-serif'};
  const sizes={sm:"12.5px",md:"14px",lg:"16px"};
  root.style.fontFamily=fonts[a.font]||"";
  const bubbles=root.querySelectorAll(".noor-ic-bubble");
  bubbles.forEach(b=>{ b.style.fontSize=sizes[a.size]||"14px"; });
}
function noorChatTime(ts){
  try{
    const d=ts&&ts.toDate?ts.toDate():(ts?new Date(ts):null);
    if(!d) return "";
    return d.toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"});
  }catch(_){ return ""; }
}
function noorChatBubbles(list,messages){
  if(!list) return;
  messages=(Array.isArray(messages)?messages:[]).filter(m=>m && m.deleted!==true);
  if(!messages.length){
    list.innerHTML='<div class="noor-ic-empty">ابدأ المحادثة، رسالتك بتوصل لإدارة المتجر.</div>';
    return;
  }
  list.innerHTML=messages.map(m=>{
    const mine=m.sender==="customer" && m.auto!==true;
    const text=String(m.text||"").trim();
    const img=m.type==="image"&&(m.imageUrl||m.mediaUrl||m.url)?'<img src="'+(m.imageUrl||m.mediaUrl||m.url)+'" alt="" loading="lazy">':"";
    if(m.type==="sticker"){ return '<div class="noor-ic-row '+(mine?"mine":"store")+'"><div class="noor-ic-sticker">'+noorStickerMarkup(m)+'</div></div>'; }
    /* كارت المنتج جوه الشات: المنتج نفسه + عرض + إضافة للسلة */
    if(m.type==="product"){
      const pid=String(m.productId||"");
      let prod=null;
      try{ prod=(products||[]).map(normalizeProduct).find(x=>String(x.id)===pid)||null; }catch(_){ prod=null; }
      const nm=String(m.name||(prod&&prod.name)||"منتج");
      const pr=Number(m.price)||Number(prod&&prod.price)||0;
      const im=(prod&&(prod.image||prod.img))||"";
      return '<div class="noor-ic-row store"><div class="noor-ic-prod">'
        +(im?'<img src="'+escapeHTML(im)+'" alt="" loading="lazy">':'<span class="noor-ic-prod-noimg"><i class="fa-solid fa-box-open"></i></span>')
        +'<div class="noor-ic-prod-info"><strong>'+escapeHTML(nm)+'</strong>'+(pr>0?'<span>'+pr.toLocaleString("ar-EG-u-nu-latn")+' جنيه</span>':'')+'</div>'
        +'<div class="noor-ic-prod-btns">'
        +'<button type="button" onclick="noorOpenChatProduct(\''+escapeHTML(pid)+'\')">عرض المنتج</button>'
        +'<button type="button" class="noor-ic-prod-add" onclick="noorChatAddToCart(\''+escapeHTML(pid)+'\')">أضف للسلة</button>'
        +'</div></div></div>';
    }
    return '<div class="noor-ic-row '+(mine?"mine":"store")+'"><div class="noor-ic-bubble '+(mine?"mine":"store")+'">'+img+(mine?'<small>'+escapeHTML(m.customerName||"زائر")+'</small>':"")+(text?'<span>'+escapeHTML(text)+'</span>':"")+'<time>'+noorChatTime(m.createdAt)+'</time></div></div>';
  }).join("");
  list.scrollTop=list.scrollHeight;
}
let noorInlineChatUnsub=null;
let noorIcTries=0;
function noorChatStoreId(){ try{ return (typeof activeStoreId!=="undefined"&&activeStoreId)?String(activeStoreId):"main"; }catch(_){ return "main"; } }
/* مسار واحد لكل الشاتات: نفس اللي لوحة التحكم والشات العايم بيستخدموه.
   قبل كده شات صفحة خدمة العملاء كان بيكتب في stores/{id}/customers/{uid}/messages،
   فالرسايل ما كانتش بتوصل للوحة ولا الردود كانت بتوصل للعميل. */
function noorChatMsgsPath(uid){ return ["customers",uid,"messages"]; }
/* مسار المحادثة العلوي: نفس المسار اللي شغال للمتجر الرئيسي، عشان يشتغل للزائر في أي متجر.
   المتجر بيتسجل كحقل على مستند العميل، فالبيانات ما بتضيعش. */
/* ===== مفتاح مسار الزائر عبر REST =====
   لو حصلت مشكلة في أي وقت: غيّر القيمة دي لـ false وارجع الملف — ده كل اللي بيتغير. */
const NOOR_GUEST_REST = true;

async function noorRestAuth(){
  if(!NOOR_GUEST_REST) throw new Error('guest-rest-off');
  const u=await noorAnonSignIn();
  if(!u) throw new Error('guest-auth-unavailable');
  return {token:await u.getIdToken(),uid:u.uid};
}
function noorRestEncVal(v){
  if(v===null||v===undefined) return {nullValue:null};
  if(typeof v==='string') return {stringValue:v};
  if(typeof v==='boolean') return {booleanValue:v};
  if(typeof v==='number') return (Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v});
  if(Array.isArray(v)) return {arrayValue:{values:v.map(noorRestEncVal)}};
  if(v instanceof Date) return {timestampValue:v.toISOString()};
  if(v && typeof v==='object'){
    const f={}; Object.keys(v).forEach(function(k){ f[k]=noorRestEncVal(v[k]); });
    return {mapValue:{fields:f}};
  }
  return {nullValue:null};
}
function noorRestEncFields(o){
  const f={}; Object.keys(o||{}).forEach(function(k){ f[k]=noorRestEncVal(o[k]); });
  return f;
}
const noorGuestDocPromises=new Map();
async function noorRestEnsureCustomerDoc(cust){
  if(cust.authProvider!=="anonymous") return true;
  const {token,uid}=await noorRestAuth();
  if(uid!==cust.id || uid!==cust.uid) throw new Error('guest-identity-changed');
  return noorRestPatchCustomer(cust.id,{name:cust.name||"زائر",customerId:cust.id,storeId:activeStoreId,uid,authProvider:"anonymous"},token);
}
async function noorFirestoreRestError(response,operation){
  let detail={};
  try{ detail=(await response.json()).error||{}; }catch(_){}
  const code=String(detail.status||("HTTP_"+response.status));
  const error=new Error(operation+": "+code+(detail.message?" - "+detail.message:""));
  error.code=code;
  return error;
}
async function noorRestPatchCustomer(id,data,token,pathPrefix){
  if(!token) token=(await noorRestAuth()).token;
  const url=NOOR_REST_BASE+'/'+(pathPrefix||'')+'customers/'+encodeURIComponent(id)+'?'+Object.keys(data).map(k=>'updateMask.fieldPaths='+encodeURIComponent(k)).join('&')+'&key='+encodeURIComponent(firebaseConfig.apiKey);
  const r=await fetch(url,{method:'PATCH',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({fields:noorRestEncFields(data)})});
  if(!r.ok) throw await noorFirestoreRestError(r,'customer-profile');
  return true;
}
function noorPrepareAnonymousCustomer(cust){
  if(!noorGuestDocPromises.has(cust.id)){
    noorGuestDocPromises.set(cust.id,noorRestEnsureCustomerDoc(cust).catch(e=>{noorGuestDocPromises.delete(cust.id);throw e;}));
  }
  return noorGuestDocPromises.get(cust.id);
}
function noorRestTimeOf(m){
  try{
    if(!m) return 0;
    if(typeof m==='number') return m;
    if(m.toMillis) return m.toMillis();
    if(m.seconds) return Number(m.seconds)*1000;
    if(typeof m==='string') return new Date(m).getTime()||0;
  }catch(_){}
  return 0;
}
async function noorRestMessagesRead(custId, pageSize){
  const {token:tok}=await noorRestAuth();
  const url=NOOR_REST_BASE+'/customers/'+encodeURIComponent(custId)+'/messages?pageSize='+encodeURIComponent(String(pageSize||100))+'&orderBy=createdAt%20desc&key='+encodeURIComponent(firebaseConfig.apiKey);
  const r=await fetch(url,{headers:{'Authorization':'Bearer '+tok}});
  if(!r.ok) throw await noorFirestoreRestError(r,'message-read');
  const j=await r.json();
  const msgs=(j.documents||[]).map(noorRestDocToObj).map(function(x){ return Object.assign({id:x.id},x.data); });
  msgs.sort(function(a,b){ return noorRestTimeOf(a.createdAt)-noorRestTimeOf(b.createdAt); });
  /* الكتابة عبر SDK ممكن توصل متأخرة بعد كتابة REST: منعرضش نفس الرسالة مرتين */
  const seen=[];
  return msgs.filter(function(m){
    const key=String(m.sender||'')+'|'+String(m.text||'');
    const t=noorRestTimeOf(m.createdAt);
    for(let i=0;i<seen.length;i++){
      if(seen[i].key===key && Math.abs(seen[i].t-t)<8000) return false;
    }
    seen.push({key:key,t:t});
    return true;
  });
}
async function noorRestMessageSend(custId, data){
  const {token:tok}=await noorRestAuth();
  const url=NOOR_REST_BASE+'/customers/'+encodeURIComponent(custId)+'/messages?key='+encodeURIComponent(firebaseConfig.apiKey);
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+tok},body:JSON.stringify({fields:noorRestEncFields(data)})});
  if(!r.ok) throw await noorFirestoreRestError(r,'message-write');
  return r.json();
}
function noorDeleteErrorText(error){
  const code=String((error&&error.code)||"");
  const msg=String((error&&error.message)||"");
  if(/PERMISSION_DENIED|permission-denied|insufficient permissions/i.test(code+" "+msg))
    return "الحذف مش مسموح من قواعد المتجر حاليًا، فالرسالة لسه موجودة. جرّب بعد شوية أو كلّم صاحب المتجر.";
  if(/guest-identity-changed|legacy-chat-owner-mismatch|chat-auth-unavailable|guest-auth-unavailable/i.test(code+" "+msg))
    return "جلستك اتغيرت، فمش قادر أتأكد إن الرسالة بتاعتك. حدّث الصفحة وجرّب تاني.";
  if(/unavailable|network|failed to fetch|deadline|timeout/i.test(code+" "+msg))
    return "الاتصال قطع أثناء الحذف، فالرسالة لسه موجودة. جرّب تاني لما النت يثبت.";
  return "تعذر حذف الرسالة دلوقتي، فهي لسه موجودة. جرّب مرة تانية بعد شوية.";
}
window.noorDeleteErrorText=noorDeleteErrorText;
async function noorRestMessageDelete(custId,messageId){
  const {token:tok,uid}=await noorRestAuth();
  if(uid!==custId) throw new Error('guest-identity-changed');
  const url=NOOR_REST_BASE+'/customers/'+encodeURIComponent(custId)+'/messages/'+encodeURIComponent(messageId)+'?key='+encodeURIComponent(firebaseConfig.apiKey);
  const r=await fetch(url,{method:'DELETE',headers:{'Authorization':'Bearer '+tok}});
  if(!r.ok) throw await noorFirestoreRestError(r,'message-delete');
  return true;
}
async function noorRestMessagePatch(custId,messageId,data){
  const {token:tok,uid}=await noorRestAuth();
  if(uid!==custId) throw new Error('guest-identity-changed');
  const url=NOOR_REST_BASE+'/customers/'+encodeURIComponent(custId)+'/messages/'+encodeURIComponent(messageId)
    +'?'+Object.keys(data).map(k=>'updateMask.fieldPaths='+encodeURIComponent(k)).join('&')
    +'&key='+encodeURIComponent(firebaseConfig.apiKey);
  const r=await fetch(url,{method:'PATCH',headers:{'Content-Type':'application/json','Authorization':'Bearer '+tok},body:JSON.stringify({fields:noorRestEncFields(data)})});
  if(!r.ok) throw await noorFirestoreRestError(r,'message-delete-soft');
  return true;
}
window.__noorDeleteTest={errorText:noorDeleteErrorText};
/* New guest writes use the same Firebase user as the SDK; one transport per write. */
async function noorGuestWriteMessage(custId, data){
  const current=customer;
  const u=await auth.authStateReady().then(()=>auth.currentUser);
  if(!u || !current || current.id!==custId || customer!==current) throw new Error('chat-auth-unavailable');
  if(current.authProvider!=="anonymous" && u.isAnonymous){
    /* جلسة زائر تحت حساب مسجل: قراءة مستند العميل نفسها ممكن تترفض،
       فنحوّلها لخطأ جلسة واضح بدل «صلاحيات» تقنية بالإنجليزي. */
    let snap=null;
    try{ snap=await getDoc(noorCustomerDocGlobal(custId)); }
    catch(e){ if(noorChatSendErrorKind(e)==="permission") throw new Error('legacy-chat-owner-mismatch'); throw e; }
    if(!snap.exists() || snap.data().uid!==u.uid) throw new Error('legacy-chat-owner-mismatch');
  }
  if(!NOOR_GUEST_REST || current.authProvider!=="anonymous"){
    /* سبب رفض شائع: مستند العميل مش موجود أو uid مش مربوط فيه، فالقواعد
       ترفض رسالة تحت customers/{id}/messages. نجهّز المستند بأقل حقول
       هوية قبل الإرسال لما جلسة الدخول الحقيقية تطابق العميل. */
    const ownsDoc = !u.isAnonymous && (custId===("google_"+u.uid) || current.uid===u.uid);
    if(ownsDoc){
      try{
        await setDoc(noorCustomerDocGlobal(custId),{
          name:current.name||"عميل", customerId:custId, uid:u.uid,
          authProvider:current.authProvider||"google"
        },{merge:true});
      }catch(e){ console.warn("chat customer doc ensure", e&&(e.code||e.message)); }
    }
    try{
      return await addDoc(noorChatMsgsCol(custId),data);
    }catch(e){
      if(noorChatSendErrorKind(e)!=="permission") throw e;
      /* الرفض يعني الرسالة ما اتكتبتش، فإعادة المحاولة آمنة من التكرار:
         صيغة أبسط من غير حقول اختيارية ممكن القواعد ترفضها. */
      const minimal={sender:"customer",customerId:custId,type:data.type||"text",text:data.text||"",createdAt:serverTimestamp(),readByAdmin:false};
      if(data.mediaUrl) minimal.mediaUrl=data.mediaUrl;
      if(data.sticker) minimal.sticker=data.sticker;
      return await addDoc(noorChatMsgsCol(custId),minimal);
    }
  }
  if(current.uid!==u.uid || current.id!==u.uid || !u.isAnonymous) throw new Error('guest-identity-changed');
  await noorPrepareAnonymousCustomer(customer);
  return noorRestMessageSend(custId,{...data,createdAt:new Date()});

}

function noorChatMsgsCol(uid){ return collection(db,"customers",String(uid),"messages"); }
function noorChatMsgDoc(uid,mid){ return firestoreDoc(db,"customers",String(uid),"messages",String(mid)); }
function noorCustomerDocGlobal(uid){ return doc(db,"customers",String(uid)); }
async function noorEnsureChatCustomerDoc(cust){
  try{
    if(!cust||!cust.id) return;
    /* زائر جديد: المستند بيتكتب بتوكن REST الأول، فالـuid بيطابق من أول لحظة
       وممسار الـSDK اللي بيتعلق ما بيتمسّش. عميل مسجّل أو مستند بتوكن تاني ما يتلمسش. */
    if(cust.authProvider==="anonymous" && typeof NOOR_GUEST_REST!=="undefined" && NOOR_GUEST_REST){
      try{ await noorRestEnsureCustomerDoc(cust); return; }
      catch(e){ console.warn("rest ensure customer", e && e.message); }
    }
    const u=auth.currentUser || await noorAnonSignIn();
    if(!u) return;
    /* عميل مسجل بجلسة زائر ما نكتبش uid الزائر فوق مستنده؛ ده كان بيبوّظ الملكية */
    if(u.isAnonymous && cust.authProvider!=="anonymous") return;
    await setDoc(noorCustomerDocGlobal(cust.id),{name:cust.name||"عميل",customerId:cust.id,uid:u.uid,authProvider:cust.authProvider||(u.isAnonymous?"anonymous":"google")},{merge:true});
  }catch(e){ console.warn("chat customer doc", e&&(e.code||e.message)); }
}
/* نسخ رسايل الشات القديم لصندوق واحد. بنستخدم نفس معرّف المستند (mig_<oldId>) عشان التكرار مستحيل */
async function noorChatUnifyOldInbox(custId){
  try{
    if(!custId) return;
    const flag="noor_chat_unified_v1_"+custId;
    if(localStorage.getItem(flag)==="1") return;
    const oldPath=["stores",noorChatStoreId(),"customers",custId,"messages"];
    const snap=await getDocs(firestoreCollection(db,...oldPath));
    let copied=0;
    for(const d of snap.docs){
      try{
        await setDoc(doc(db,"customers",custId,"messages","mig_"+d.id), d.data(), {merge:true});
        copied++;
      }catch(_){}
    }
    localStorage.setItem(flag,"1");
    if(copied) console.info("noor chat unified: copied",copied,"messages");
  }catch(e){ console.warn("noor chat unify failed", e&&e.code||e); }
}
function noorInlineChatStart(){
  window.noorChatDiag=window.noorChatDiag||{startCalls:0,stage:"init",custId:null,docs:null,err:null};
  const D=window.noorChatDiag; D.startCalls++; D.stage="start";
  const list=document.getElementById("noorInlineChatList");
  if(!list) { D.stage="no-list"; return; }
  noorChatAppearanceApply();
  if(noorInlineChatUnsub){ try{ noorInlineChatUnsub(); }catch(_){} noorInlineChatUnsub=null; }
  let cust=(typeof customer!=="undefined")?customer:null;
  if(!cust||!cust.id){
    try{
      const raw=localStorage.getItem("noor_customer");
      if(raw){ const c2=JSON.parse(raw); if(c2&&c2.id) cust=c2; }
    }catch(_){}
  }
  if(!cust||!cust.id){
    try{ if(typeof ensureCustomer==="function"){ ensureCustomer(); cust=(typeof customer!=="undefined")?customer:null; } }catch(_){}
  }
  if(!cust||!cust.id){
    if((noorIcTries=noorIcTries+1)<14){ setTimeout(noorInlineChatStart,500); }
    else { list.innerHTML='<div class="noor-ic-empty">سجّل دخولك عشان تبدأ محادثة مع المتجر.</div>'; }
    return;
  }
  noorIcTries=0;
  window.noorChatDiag.custId=cust.id; window.noorChatDiag.stage="subscribing";
  /* من غير تسجيل دخول مفيش قراءة ولا كتابة: بنسجّل الزائر مجهول مرة واحدة ونربط مستنده */
  if(!auth.currentUser){
    if(!window.__noorAnonTrying){
      window.__noorAnonTrying=true;
      noorLinkCustomerUid().then(function(){ window.__noorAnonTrying=false; try{ window.noorInlineChatStart(); }catch(_){}; })
        .catch(function(){ window.__noorAnonTrying=false; });
      return;
    }
  }else if(cust && cust.id && cust.uid!==auth.currentUser.uid){
    noorLinkCustomerUid().catch(function(){});
  }
  if(cust.authProvider==="anonymous" && NOOR_GUEST_REST){
    noorRestMessagesRead(cust.id,100).then(msgs=>noorChatBubbles(list,msgs)).catch(()=>noorChatBubbles(list,[]));
  }else try{ noorChatUnifyOldInbox(cust.id); }catch(_){}
  try{
    const icQuery=query(noorChatMsgsCol(cust.id),orderBy("createdAt","desc"),limit(100));
    const icRender=function(snap){
      const msgs=snap.docs.map(d=>Object.assign({id:d.id},d.data())).reverse();
      if(window.noorChatDiag){ window.noorChatDiag.stage="docs"; window.noorChatDiag.docs=msgs.length; }
      noorChatBubbles(document.getElementById("noorInlineChatList"),msgs);
    };
    getDocs(icQuery).then(function(snap){
      if(window.noorChatDiag) window.noorChatDiag.stage="getdocs";
      icRender(snap);
    }).catch(function(err){
      if(window.noorChatDiag){ window.noorChatDiag.stage="getdocs-error"; window.noorChatDiag.err=(err&&err.code)+":"+(err&&err.message); }
      console.error("noorInlineChat getDocs failed",err&&err.code,err&&err.message);
    });
    noorInlineChatUnsub=onSnapshot(icQuery,function(snap){
      const msgs=snap.docs.map(d=>Object.assign({id:d.id},d.data())).reverse();
      if(window.noorChatDiag){ window.noorChatDiag.stage="docs"; window.noorChatDiag.docs=msgs.length; }
      noorChatBubbles(document.getElementById("noorInlineChatList"),msgs);
      try{ noorAutoAnswerFromSnapshot(msgs); }catch(_){}
    },function(err){
      if(window.noorChatDiag){ window.noorChatDiag.stage="error"; window.noorChatDiag.err=(err&&err.code)+":"+(err&&err.message); }
      console.error("noorInlineChat snapshot failed",err&&err.code,err&&err.message,"customerId:",cust&&cust.id);
      const listEl=document.getElementById("noorInlineChatList");
      if(listEl && cust.authProvider!=="anonymous"){
        listEl.innerHTML='<div class="noor-ic-empty">مش قادرين نفتح المحادثة دلوقتي. جرّب تاني بعد لحظة.<br><button type="button" class="noor-ic-signin" onclick="window.noorInlineChatRefresh&&window.noorInlineChatRefresh()">إعادة المحاولة</button></div>';
      }
    });
  }catch(e){
    if(window.noorChatDiag){ window.noorChatDiag.stage="throw"; window.noorChatDiag.err=String((e&&e.message)||e); }
    console.error("noorInlineChat subscribe threw",e);
  }
}
window.noorInlineChatRefresh=async function(){
  const cust=(typeof customer!=="undefined"&&customer&&customer.id)?customer:(function(){try{const c=JSON.parse(localStorage.getItem("noor_customer")||"null");return (c&&c.id)?c:null;}catch(_){return null;}})();
  if(!cust||!cust.id) return;
  try{
    const q=query(noorChatMsgsCol(cust.id),orderBy("createdAt","desc"),limit(100));
    const msgs=cust.authProvider==="anonymous" && NOOR_GUEST_REST
      ? await noorRestMessagesRead(cust.id,100)
      : (await getDocs(q)).docs.map(d=>Object.assign({id:d.id},d.data())).reverse();
    if(window.noorChatDiag){ window.noorChatDiag.stage="refresh"; window.noorChatDiag.docs=msgs.length; }
    noorChatBubbles(document.getElementById("noorInlineChatList"),msgs);
  }catch(e){
    if(window.noorChatDiag){ window.noorChatDiag.stage="refresh-error"; window.noorChatDiag.err=(e&&e.code)+":"+(e&&e.message); }
  }
};
const NOOR_STICKERS=["😀","😂","🥰","😍","😎","🤩","😢","😡","👍","👏","🙏","💚","🔥","🎉","☕","🛍️","📦","✨"];
window.noorInlineChatStickers=function(){
  const p=document.getElementById("noorInlineChatStickers");
  if(!p) return;
  if(p.hidden){
    p.innerHTML=NOOR_STICKERS.map(function(e){ return '<button type="button" class="noor-ic-sticker-btn" data-noor-sticker="'+e+'">'+e+'</button>'; }).join("");
    p.querySelectorAll("[data-noor-sticker]").forEach(function(b){
      b.addEventListener("click",function(){ window.noorInlineChatSendSticker(b.getAttribute("data-noor-sticker")); });
    });
  }
  p.hidden=!p.hidden;
};
window.noorInlineChatSendSticker=async function(emoji){
  const cust=(typeof customer!=="undefined"&&customer&&customer.id)?customer:(function(){try{const c=JSON.parse(localStorage.getItem("noor_customer")||"null");return (c&&c.id)?c:null;}catch(_){return null;}})();
  if(!cust||!cust.id){ toast("سجّل دخولك الأول","error"); return; }
  const p=document.getElementById("noorInlineChatStickers"); if(p) p.hidden=true;
  try{
    await saveMessageToFirestore({type:"sticker",text:emoji,sticker:emoji,stickerKind:"animated",stickerSound:"pop",stickerAnim:"bounce"});
    try{ noorStickerPlaySound("pop",""); }catch(_){}
    await window.noorInlineChatRefresh();
  }catch(e){ console.error("sticker send failed",e); toast("تعذر إرسال الملصق","error"); }
};
window.noorInlineChatImage=async function(ev){
  const file=ev&&ev.target&&ev.target.files?ev.target.files[0]:null;
  if(!file) return;
  if(!file.type||file.type.indexOf("image/")!==0){ toast("الملف ده مش صورة","error"); ev.target.value=""; return; }
  const cust=(typeof customer!=="undefined"&&customer&&customer.id)?customer:(function(){try{const c=JSON.parse(localStorage.getItem("noor_customer")||"null");return (c&&c.id)?c:null;}catch(_){return null;}})();
  if(!cust||!cust.id){ toast("سجّل دخولك الأول","error"); ev.target.value=""; return; }
  const list=document.getElementById("noorInlineChatList");
  const tmp=document.createElement("div");
  tmp.className="noor-ic-row mine";
  tmp.innerHTML='<div class="noor-ic-bubble mine noor-ic-pending">جاري إرسال الصورة...</div>';
  if(list){ list.appendChild(tmp); list.scrollTop=list.scrollHeight; }
  try{
    const dataUrl=await noorChatPhotoDataUrl(file);
    await saveMessageToFirestore({type:"image",text:"[صورة]",imageUrl:"",mediaUrl:dataUrl});
    try{ await window.noorInlineChatRefresh(); }catch(_){}
    toast("تم إرسال الصورة");
    /* تحليل محلي + مطابقة بصرية بمنتجات المتجر الحالي ورد المساعد بصدق */
    try{
      await noorChatImageAssistantReply(canvas,{name:file.name||"",sizeKB:Math.round((file.size||0)/1024)});
    }catch(e){ console.warn("image meta assistant",e); }
  }catch(e){
    console.error("noorInlineChatImage failed",e);
    if(window.noorChatDiag){ window.noorChatDiag.stage="image-error"; window.noorChatDiag.err=String((e&&e.code)||"")+":"+String((e&&e.message)||e); }
    toast("تعذر إرسال الصورة. جرّب صورة أصغر.","error");
  }finally{
    if(tmp&&tmp.parentElement) tmp.remove();
    ev.target.value="";
  }
};
/* مرحلة 8: إملاء صوتي اختياري داخل خانة الكتابة فقط، بلا فويس نوت ولا تسجيل يُرسل.
   يظهر فقط إن دعم المتصفح التعرف على الكلام، والنص يراجعه العميل قبل الإرسال. */
window.noorToggleChatPlus=function(force){
  var menu=document.getElementById('noorChatPlusMenu');
  var btn=document.getElementById('noorChatPlusBtn');
  if(!menu) return;
  var show=(typeof force==='boolean')?force:!menu.classList.contains('show');
  menu.classList.toggle('show',show);
  if(btn) btn.setAttribute('aria-expanded',show?'true':'false');
};
window.noorDictate=function(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  const input=document.getElementById("chatInput");
  if(!SR||!input){ toast("الإملاء الصوتي مش متاح في المتصفح ده، اكتب رسالتك عادي","error"); return; }
  try{
    const rec=new SR(); rec.lang="ar-EG"; rec.interimResults=false; rec.maxAlternatives=1;
    const btn=document.getElementById("noorDictateBtn");
    if(btn) btn.classList.add("listening");
    toast("اتكلم دلوقتي، وهراجع النص معاك قبل الإرسال 🎙️");
    rec.onresult=function(ev){
      const text=ev&&ev.results&&ev.results[0]&&ev.results[0][0]?String(ev.results[0][0].transcript||"").trim():"";
      if(text){ input.value=(input.value?input.value.trim()+" ":"")+text; input.focus(); try{ input.dispatchEvent(new Event("input",{bubbles:true})); }catch(e){} }
    };
    rec.onerror=function(){ toast("مقدرتش أسمع كويس، جرّب تاني أو اكتب رسالتك","error"); };
    rec.onend=function(){ if(btn) btn.classList.remove("listening"); };
    rec.start();
  }catch(e){ toast("الإملاء الصوتي مش متاح دلوقتي","error"); }
};
setTimeout(function(){
  try{
    if(!(window.SpeechRecognition||window.webkitSpeechRecognition)){
      const b=document.getElementById("noorDictateBtn"); if(b) b.style.display="none";
    }
  }catch(e){}
},1500);
/* ================= محادثة صوتية حية + كاميرا في الشات v330 =================
   اختيارية بالكامل: تعرّف صوت ورد صوتي في المتصفح، وكاميرا العميل بإذنه.
   لا رسائل صوتية محفوظة: لا تسجيل يُحفظ أو يُرسل؛ النص المفهوم فقط يدخل الشات.
   الصورة تُقارن محليًا (بصمة + ألوان) بصور منتجات المتجر الحالي فقط،
   والمطابقة الضعيفة لا تُقدَّم كتأكيد توفر أو سعر. */
const noorVcState={open:false,rec:null,listening:false,wantListen:false,speaking:false,busy:false,stream:null,facing:"environment",speak:false,lastQuery:"",lastQueryAt:0,utterSeq:0,presence:"idle",callStartedAt:0,timer:null};
try{ noorVcState.speak=localStorage.getItem(storeLocalKey("noor_vc_speak"))!=="0"; }catch(_){ noorVcState.speak=true; }
function noorVcEl(id){ return document.getElementById(id); }
function noorVcStatus(text){ const el=noorVcEl("noorVcStatus"); if(el) el.textContent=text; }
function noorVcTranscript(text){ const el=noorVcEl("noorVcTranscript"); if(el) el.textContent=text||""; }
function noorVcPresence(mode,label){
  noorVcState.presence=mode||"idle";
  const panel=noorVcEl("noorVoiceCameraPanel");
  if(panel) panel.setAttribute("data-presence",noorVcState.presence);
  const el=noorVcEl("noorVcPresenceLabel");
  const labels={idle:"جاهز أكلمك",listening:"بسمعك...",thinking:"بفكر وبدور...",speaking:"بيتكلم معاك"};
  if(el) el.textContent=label||labels[noorVcState.presence]||labels.idle;
}
function noorVcTimerStart(){
  noorVcState.callStartedAt=Date.now();
  const tick=()=>{
    const el=noorVcEl("noorVcTimer");
    if(!el||!noorVcState.open) return;
    const sec=Math.max(0,Math.floor((Date.now()-noorVcState.callStartedAt)/1000));
    el.textContent=String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0");
  };
  tick();
  if(noorVcState.timer) clearInterval(noorVcState.timer);
  noorVcState.timer=setInterval(tick,1000);
}
function noorVcSyncButtons(){
  const talk=noorVcEl("noorVcTalkBtn"), cam=noorVcEl("noorVcCameraBtn"), cap=noorVcEl("noorVcCaptureBtn"), flip=noorVcEl("noorVcFlipBtn"), sp=noorVcEl("noorVcSpeakBtn");
  if(talk){ talk.textContent=noorVcState.listening?"⏹️ وقّف السمع":(noorVcState.speaking?"🎙️ قاطع واتكلم":(noorVcState.busy?"⏳ لحظة...":"🎙️ اتكلم")); talk.classList.toggle("listening",!!noorVcState.listening); talk.disabled=!!noorVcState.busy&&!noorVcState.listening; }
  if(cam) cam.textContent=noorVcState.stream?"📷 اقفل الكاميرا":"📷 افتح الكاميرا";
  if(cap) cap.hidden=!noorVcState.stream;
  if(flip) flip.hidden=!noorVcState.stream;
  if(sp){ sp.setAttribute("aria-pressed",noorVcState.speak?"true":"false"); sp.textContent=noorVcState.speak?"🔊 صوته شغال":"🔇 صوته"; }
}
function noorVcLatestBotText(beforeCount){
  const msgs=(window.__noorAssistantMsgs||[]).filter(m=>m&&m.who==="bot"&&m.text);
  return msgs.length>beforeCount?String(msgs[msgs.length-1].text||""):"";
}
function noorVcLatestBotSpoken(beforeCount){
  const msgs=(window.__noorAssistantMsgs||[]).filter(m=>m&&m.who==="bot"&&m.text);
  if(msgs.length<=beforeCount) return "";
  const m=msgs[msgs.length-1];
  return String(m.spoken||m.text||"");
}
async function noorVcWaitBotReply(beforeCount,timeoutMs){
  const end=Date.now()+(timeoutMs||9000);
  while(Date.now()<end){
    const text=noorVcLatestBotText(beforeCount);
    if(text) return text;
    await new Promise(r=>setTimeout(r,250));
  }
  return "";
}
function noorVcBotCount(){ return (window.__noorAssistantMsgs||[]).filter(m=>m&&m.who==="bot"&&m.text).length; }
/* اختيار أفضل صوت عربي طبيعي متاح في جهاز العميل:
   مصري أولًا، ثم عربي، مع تفضيل الأصوات الطبيعية/العصبية والأسماء المعروفة.
   الصوت الفعلي يعتمد على أصوات المتصفح/الجهاز؛ لا صوت خادمي بلا مفتاح/تكلفة. */
let noorVcVoiceCache=null, noorVcVoicesReady=null;
function noorVcVoiceScore(v){
  const lang=String((v&&v.lang)||"").toLowerCase().replace("_","-");
  const name=String((v&&v.name)||"").toLowerCase();
  if(!lang.startsWith("ar")) return -1;
  let score=lang==="ar-eg"?100:lang.startsWith("ar-")?70:60;
  if(/natural|neural|online|premium|enhanced/.test(name)) score+=45;
  if(/google/.test(name)) score+=30;
  if(/microsoft/.test(name)) score+=22;
  if(/salma|hoda|amira|laila|layla|zeina|zaynab|mona|nour|maged|majed|hamdan|shakir|tariq/.test(name)) score+=25;
  if(v&&v.default) score+=4;
  if(v&&v.localService===false) score+=8; /* أصوات الشبكة غالبًا أطبيع */
  return score;
}
function noorVcPickVoice(){
  try{
    const voices=window.speechSynthesis.getVoices()||[];
    let best=null,bestScore=-1;
    voices.forEach(v=>{ const sc=noorVcVoiceScore(v); if(sc>bestScore){ bestScore=sc; best=v; } });
    if(best) noorVcVoiceCache=best;
    return noorVcVoiceCache;
  }catch(_){ return noorVcVoiceCache; }
}
function noorVcEnsureVoices(){
  if(!("speechSynthesis" in window)) return Promise.resolve(null);
  if(noorVcPickVoice()) return Promise.resolve(noorVcVoiceCache);
  if(noorVcVoicesReady) return noorVcVoicesReady;
  noorVcVoicesReady=new Promise(resolve=>{
    let done=false; const finish=()=>{ if(done) return; done=true; resolve(noorVcPickVoice()); };
    try{ window.speechSynthesis.addEventListener("voiceschanged",finish,{once:true}); }catch(_){}
    setTimeout(finish,500);
  });
  return noorVcVoicesReady;
}
try{ if("speechSynthesis" in window){ window.speechSynthesis.getVoices(); window.speechSynthesis.addEventListener("voiceschanged",function(){ noorVcVoiceCache=null; noorVcPickVoice(); }); } }catch(_){}
function noorVcSpeechChunks(clean){
  const parts=String(clean||"").match(/[^.!؟?؛\n]+[.!؟?؛]?/g)||[clean];
  const chunks=[];
  parts.forEach(part=>{
    let rest=String(part).trim();
    while(rest.length>150){
      let cut=rest.lastIndexOf("،",150); if(cut<60) cut=rest.lastIndexOf(" ",150); if(cut<60) cut=150;
      chunks.push(rest.slice(0,cut+1).trim()); rest=rest.slice(cut+1).trim();
    }
    if(rest) chunks.push(rest);
  });
  return chunks.filter(Boolean).slice(0,8);
}
async function noorVcSpeak(text){
  if(!noorVcState.speak||!("speechSynthesis" in window)) return false;
  const clean=String(text||"")
    .replace(/https?:\/\/\S+/g,"")
    .replace(/[*_#>`~|]/g," ")
    .replace(/\bEGP\b/gi,"جنيه").replace(/ج\.م\.?/g,"جنيه")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,"")
    .replace(/\s+/g," ").trim().slice(0,900);
  if(!clean) return false;
  const voice=await noorVcEnsureVoices();
  const chunks=noorVcSpeechChunks(clean);
  return new Promise(resolve=>{
    try{
      window.speechSynthesis.cancel();
      noorVcState.speaking=true; noorVcPresence("speaking"); noorVcSyncButtons();
      let done=false,pending=chunks.length;
      const finish=ok=>{ if(done) return; done=true; noorVcState.speaking=false; noorVcPresence(noorVcState.wantListen?"listening":"idle"); noorVcSyncButtons(); resolve(ok); };
      if(!pending){ finish(false); return; }
      chunks.forEach(chunk=>{
        const u=new SpeechSynthesisUtterance(chunk);
        u.lang=(voice&&voice.lang)||"ar-EG"; u.rate=0.98; u.pitch=1.02; u.volume=1;
        if(voice) u.voice=voice;
        u.onboundary=()=>{ const panel=noorVcEl("noorVoiceCameraPanel"); if(panel){ panel.classList.add("mouth-pulse"); setTimeout(()=>panel.classList.remove("mouth-pulse"),140); } };
        u.onend=()=>{ if(--pending<=0) finish(true); };
        u.onerror=()=>{ if(--pending<=0) finish(false); };
        window.speechSynthesis.speak(u);
      });
      setTimeout(()=>finish(false),30000);
    }catch(_){ noorVcState.speaking=false; resolve(false); }
  });
}
async function noorVcSendSpoken(text){
  const clean=String(text||"").trim();
  if(!clean||noorVcState.busy) return;
  noorVcState.lastQuery=clean; noorVcState.lastQueryAt=Date.now();
  /* «صوّرها/افتح الكاميرا» بصوتك: افتح الكاميرا بدل إرسال أمر نصي فقط */
  if(/(افتح الكاميرا|شغل الكاميرا|عايز اصور|عاوز اصور|اصورها لك|اوريك صوره)/.test(clean)){
    noorVcTranscript("إنت: "+clean);
    await noorVoiceCameraCamera(true);
    noorVcStatus("الكاميرا جاهزة 📷 قرّب الحاجة وصوّرها، وأنا أدور عليها في المتجر.");
    return;
  }
  noorVcState.busy=true; noorVcPresence("thinking"); noorVcSyncButtons();
  noorVcTranscript("إنت: "+clean);
  noorVcStatus("سمعتك، بدور وأرد عليك...");
  const before=noorVcBotCount();
  try{
    const input=noorVcEl("chatInput");
    if(!input) throw new Error("chat-input-missing");
    input.value=clean;
    await window.sendMessage();
    const reply=await noorVcWaitBotReply(before,9000);
    if(reply){
      noorVcTranscript("المساعد: "+reply.replace(/\s+/g," ").slice(0,300));
      noorVcStatus(noorVcState.wantListen?"أنا معاك، اتكلم تاني أو صوّر المنتج.":"تمام، دوس «اتكلم» لو عايز تكمل بصوتك.");
      await noorVcSpeak(noorVcLatestBotSpoken(before)||reply);
    }else{
      noorVcStatus("رسالتك وصلت الشات، والرد هيظهر هناك. دوس «اتكلم» لو عايز تكمل.");
    }
  }catch(e){
    console.warn("voice chat send",e);
    noorVcStatus("تعذر إرسال كلامك دلوقتي. جرّب تاني أو اكتبه في الشات.");
  }finally{
    noorVcState.busy=false; if(!noorVcState.speaking) noorVcPresence(noorVcState.wantListen?"listening":"idle"); noorVcSyncButtons();
    if(noorVcState.open&&noorVcState.wantListen&&!noorVcState.listening) setTimeout(()=>{ if(noorVcState.open&&noorVcState.wantListen) noorVcStartListening(); },450);
  }
}
function noorVcStartListening(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){ noorVcStatus("التعرف على الصوت مش متاح في المتصفح ده. تقدر تكتب، أو تفتح الكاميرا وتصوّر المنتج."); toast("المحادثة الصوتية مش متاحة في المتصفح ده","error"); return false; }
  if(noorVcState.listening||noorVcState.busy) return true;
  try{
    if("speechSynthesis" in window) window.speechSynthesis.cancel();
    const rec=new SR();
    rec.lang="ar-EG"; rec.interimResults=true; rec.maxAlternatives=1; rec.continuous=false;
    noorVcState.rec=rec;
    let finalText="";
    rec.onstart=()=>{ noorVcState.listening=true; noorVcPresence("listening"); noorVcSyncButtons(); noorVcStatus("بسمعك 🎙️ اتكلم طبيعي..."); };
    rec.onresult=ev=>{
      let interim="";
      for(let i=ev.resultIndex;i<ev.results.length;i++){
        const t=String((ev.results[i][0]&&ev.results[i][0].transcript)||"");
        if(ev.results[i].isFinal) finalText+=t; else interim+=t;
      }
      noorVcTranscript("إنت: "+(finalText||interim));
    };
    rec.onerror=ev=>{
      noorVcState.listening=false; noorVcSyncButtons();
      const code=String((ev&&ev.error)||"");
      if(code==="not-allowed"||code==="service-not-allowed"){ noorVcState.wantListen=false; noorVcStatus("محتاج إذن الميكروفون عشان أسمعك. فعّله من إعدادات المتصفح أو اكتب رسالتك."); }
      else if(code!=="aborted"&&code!=="no-speech") noorVcStatus("مقدرتش أسمع كويس، دوس «اتكلم» وجرّب تاني.");
    };
    rec.onend=()=>{
      noorVcState.listening=false; noorVcState.rec=null; noorVcSyncButtons();
      const text=finalText.trim();
      if(text&&noorVcState.open) noorVcSendSpoken(text);
      else if(noorVcState.open&&noorVcState.wantListen&&!noorVcState.busy) setTimeout(()=>{ if(noorVcState.open&&noorVcState.wantListen&&!noorVcState.listening) noorVcStartListening(); },600);
    };
    rec.start();
    return true;
  }catch(e){
    console.warn("voice recognition",e);
    noorVcStatus("تعذر تشغيل الميكروفون دلوقتي. جرّب تاني أو اكتب رسالتك.");
    return false;
  }
}
window.noorVoiceCameraOpen=function(mode){
  if(!ensureCustomer()) return;
  const panel=noorVcEl("noorVoiceCameraPanel");
  if(!panel) return;
  panel.hidden=false; if(!noorVcState.open) noorVcTimerStart(); noorVcState.open=true; noorVcPresence("idle"); noorVcSyncButtons();
  if(mode==="camera"){ noorVoiceCameraCamera(true); }
  else{
    noorVcState.wantListen=true;
    noorVcStatus("أهلًا بيك 🎙️ اتكلم طبيعي: اسأل عن منتج، أو قول «افتح الكاميرا» ووريني الحاجة.");
    noorVcStartListening();
  }
};
window.noorVoiceCameraTalk=function(){
  if(noorVcState.listening){
    noorVcState.wantListen=false;
    try{ noorVcState.rec&&noorVcState.rec.stop(); }catch(_){}
    noorVcStatus("وقفت السمع. دوس «اتكلم» لما تحب تكمل.");
    return;
  }
  noorVcState.wantListen=true;
  noorVcStartListening();
};
window.noorVoiceCameraToggleSpeak=function(){
  noorVcState.speak=!noorVcState.speak;
  try{ localStorage.setItem(storeLocalKey("noor_vc_speak"),noorVcState.speak?"1":"0"); }catch(_){}
  if(!noorVcState.speak&&"speechSynthesis" in window) window.speechSynthesis.cancel();
  noorVcSyncButtons();
  noorVcStatus(noorVcState.speak?"الرد الصوتي شغال 🔊 هرد عليك بصوت وكتابة.":"الرد الصوتي مقفول، هرد كتابة بس.");
  if(noorVcState.speak) noorVcSpeak("تمام، هرد عليك بصوت كمان.");
};
function noorVcStopCamera(){
  if(noorVcState.stream){ noorVcState.stream.getTracks().forEach(t=>{ try{t.stop();}catch(_){} }); noorVcState.stream=null; }
  const video=noorVcEl("noorVcVideo");
  if(video){ video.srcObject=null; video.classList.remove("show"); }
  const stage=noorVcEl("noorVcStage"); if(stage) stage.classList.remove("has-camera");
  noorVcSyncButtons();
}
window.noorVoiceCameraCamera=async function(forceOpen){
  if(noorVcState.stream&&!forceOpen){ noorVcStopCamera(); noorVcStatus("قفلت الكاميرا. تقدر تتكلم أو تكتب عادي."); return; }
  if(noorVcState.stream) return;
  const panel=noorVcEl("noorVoiceCameraPanel");
  if(panel){ panel.hidden=false; noorVcState.open=true; }
  if(!window.isSecureContext||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
    noorVcStatus("الكاميرا المباشرة مش متاحة هنا، هفتحلك كاميرا الموبايل لالتقاط صورة.");
    noorVcCaptureFallback();
    return;
  }
  noorVcStatus("بفتح الكاميرا... اسمح للمتصفح باستخدامها.");
  try{
    noorVcState.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:noorVcState.facing},width:{ideal:1280},height:{ideal:960}},audio:false});
    const video=noorVcEl("noorVcVideo");
    const preview=noorVcEl("noorVcPreview");
    if(preview) preview.classList.remove("show");
    if(video){ video.srcObject=noorVcState.stream; video.classList.add("show"); const stage=noorVcEl("noorVcStage"); if(stage) stage.classList.add("has-camera"); await video.play().catch(()=>{}); }
    noorVcStatus("الكاميرا شغالة 📷 قرّب الحاجة في النص ودوس «صوّر واسأل».");
  }catch(e){
    console.warn("camera",e);
    noorVcStatus("تعذر فتح الكاميرا المباشرة. هفتحلك كاميرا الموبايل، أو اسمح بالكاميرا من إعدادات المتصفح.");
    noorVcCaptureFallback();
  }finally{ noorVcSyncButtons(); }
};
window.noorVoiceCameraFlip=async function(){
  noorVcState.facing=noorVcState.facing==="environment"?"user":"environment";
  noorVcStopCamera();
  await noorVoiceCameraCamera(true);
};
function noorVcCaptureFallback(){
  const input=document.createElement("input");
  input.type="file"; input.accept="image/*"; input.setAttribute("capture","environment");
  input.style.display="none";
  input.onchange=async()=>{
    const file=input.files&&input.files[0];
    input.remove();
    if(!file) return;
    try{
      const canvas=await noorShrinkImage(file,1000);
      await noorVcSendCaptured(canvas,file.name||"camera.jpg");
    }catch(e){ console.warn("camera fallback",e); noorVcStatus("تعذر تجهيز الصورة. جرّب صورة أصغر."); }
  };
  document.body.appendChild(input);
  input.click();
}
window.noorVoiceCameraCapture=async function(){
  const video=noorVcEl("noorVcVideo");
  if(!noorVcState.stream||!video||!video.videoWidth){ await noorVoiceCameraCamera(true); return; }
  const scale=Math.min(1,1000/Math.max(video.videoWidth,video.videoHeight));
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
  canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
  const ctx=canvas.getContext("2d");
  ctx.drawImage(video,0,0,canvas.width,canvas.height);
  const preview=noorVcEl("noorVcPreview");
  if(preview){ preview.src=canvas.toDataURL("image/jpeg",0.72); preview.classList.add("show"); const stage=noorVcEl("noorVcStage"); if(stage) stage.classList.add("has-camera"); }
  await noorVcSendCaptured(canvas,"camera.jpg");
};
async function noorVcSendCaptured(canvas,name){
  if(noorVcState.busy) return;
  if(!ensureCustomer()) return;
  noorVcState.busy=true; noorVcPresence("thinking","بدور على المنتج..."); noorVcSyncButtons();
  const query=(Date.now()-noorVcState.lastQueryAt<120000)?noorVcState.lastQuery:"";
  noorVcStatus("وصلت الصورة، بقارنها بمنتجات المتجر الحالي...");
  const before=noorVcBotCount();
  try{
    let dataUrl="";
    for(const q of [0.72,0.6,0.5,0.42,0.35]){ dataUrl=canvas.toDataURL("image/jpeg",q); if(dataUrl.length<=700000) break; }
    if(dataUrl.length>700000) throw new Error("image-too-large");
    await saveMessageToFirestore({mediaUrl:dataUrl,type:"image",text:"[صورة]"});
    try{ noorPlaySound("send"); }catch(_){}
    const reply=await noorChatImageAssistantReply(canvas,{name:name||"camera.jpg",queryText:query});
    const text=reply||await noorVcWaitBotReply(before,4000);
    if(text){
      noorVcTranscript("المساعد: "+text.replace(/\s+/g," ").slice(0,300));
      noorVcStatus("رديت عليك في الشات تحت، وبطاقة المنتج ولينكه هناك لو لقيت مطابقة.");
      await noorVcSpeak(noorVcLatestBotSpoken(before)||text);
    }
  }catch(e){
    console.warn("captured image send",e);
    noorVcStatus("تعذر إرسال الصورة دلوقتي. جرّب تاني أو ابعتها من زر الصورة.");
    toast("تعذر إرسال الصورة. جرّب صورة أصغر.","error");
  }finally{ noorVcState.busy=false; if(!noorVcState.speaking) noorVcPresence(noorVcState.wantListen?"listening":"idle"); noorVcSyncButtons(); }
}
window.noorVoiceCameraClose=function(){
  noorVcState.open=false; noorVcState.wantListen=false;
  if(noorVcState.timer){ clearInterval(noorVcState.timer); noorVcState.timer=null; }
  noorVcPresence("idle");
  try{ noorVcState.rec&&noorVcState.rec.stop(); }catch(_){}
  if("speechSynthesis" in window) window.speechSynthesis.cancel();
  noorVcStopCamera();
  const panel=noorVcEl("noorVoiceCameraPanel");
  if(panel) panel.hidden=true;
  noorVcSyncButtons();
};
window.__noorVcVoiceTest={score:noorVcVoiceScore,chunks:noorVcSpeechChunks,pick:noorVcPickVoice};
try{ window.addEventListener("pagehide",function(){ try{ window.noorVoiceCameraClose(); }catch(_){} }); }catch(_){}

/* بصمة صورة محلية خفيفة: تدرج رمادي + توزيع ألوان من منتصف الصورة */
function noorImageFingerprintFromCanvas(sourceCanvas){
  try{
    const sw=sourceCanvas.width, sh=sourceCanvas.height;
    if(!sw||!sh) return null;
    const crop=0.72, cw=Math.max(1,Math.round(sw*crop)), ch=Math.max(1,Math.round(sh*crop));
    const sx=Math.round((sw-cw)/2), sy=Math.round((sh-ch)/2);
    const small=document.createElement("canvas"); small.width=9; small.height=8;
    const sctx=small.getContext("2d",{willReadFrequently:true});
    sctx.drawImage(sourceCanvas,sx,sy,cw,ch,0,0,9,8);
    const px=sctx.getImageData(0,0,9,8).data;
    const gray=[];
    for(let i=0;i<px.length;i+=4) gray.push(0.299*px[i]+0.587*px[i+1]+0.114*px[i+2]);
    let hash="";
    for(let y=0;y<8;y++) for(let x=0;x<8;x++) hash+=gray[y*9+x]>gray[y*9+x+1]?"1":"0";
    const histCanvas=document.createElement("canvas"); histCanvas.width=32; histCanvas.height=32;
    const hctx=histCanvas.getContext("2d",{willReadFrequently:true});
    hctx.drawImage(sourceCanvas,sx,sy,cw,ch,0,0,32,32);
    const hp=hctx.getImageData(0,0,32,32).data;
    const hist=new Array(64).fill(0); let counted=0;
    for(let i=0;i<hp.length;i+=4){
      if(hp[i+3]<200) continue;
      const r=Math.min(3,hp[i]>>6), g=Math.min(3,hp[i+1]>>6), b=Math.min(3,hp[i+2]>>6);
      hist[(r<<4)|(g<<2)|b]++; counted++;
    }
    if(counted) for(let i=0;i<hist.length;i++) hist[i]=Math.round((hist[i]/counted)*1000)/1000;
    return {hash:hash,hist:hist};
  }catch(_){ return null; }
}
function noorFingerprintScore(a,b){
  if(!a||!b||!a.hash||!b.hash||a.hash.length!==b.hash.length) return 0;
  let same=0;
  for(let i=0;i<a.hash.length;i++) if(a.hash[i]===b.hash[i]) same++;
  const hashSim=same/a.hash.length;
  let inter=0;
  const ha=a.hist||[], hb=b.hist||[];
  for(let i=0;i<Math.min(ha.length,hb.length);i++) inter+=Math.min(Number(ha[i])||0,Number(hb[i])||0);
  return Math.round((0.65*hashSim+0.35*Math.min(1,inter))*1000)/1000;
}
const noorProductFingerprintCache=new Map();
function noorFingerprintStoreKey(){ return storeLocalKey("noor_product_fingerprints_v1"); }
function noorFingerprintCacheRead(){
  try{ const raw=JSON.parse(localStorage.getItem(noorFingerprintStoreKey())||"{}"); return raw&&typeof raw==="object"?raw:{}; }catch(_){ return {}; }
}
function noorFingerprintCacheWrite(cache){
  try{
    const keys=Object.keys(cache).slice(-220);
    const trimmed={}; keys.forEach(k=>{ trimmed[k]=cache[k]; });
    localStorage.setItem(noorFingerprintStoreKey(),JSON.stringify(trimmed));
  }catch(_){}
}
async function noorProductFingerprint(product,persisted){
  const src=String((product&&(product.imageThumb||product.image))||"");
  if(!product||!src) return null;
  const key=String(activeStoreId)+"|"+String(product.id)+"|"+src;
  if(noorProductFingerprintCache.has(key)) return noorProductFingerprintCache.get(key);
  if(persisted&&persisted[key]&&persisted[key].hash){ noorProductFingerprintCache.set(key,persisted[key]); return persisted[key]; }
  const fp=await new Promise(resolve=>{
    const img=new Image();
    let done=false;
    const finish=value=>{ if(done) return; done=true; resolve(value); };
    const timer=setTimeout(()=>finish(null),4500);
    img.onload=()=>{
      clearTimeout(timer);
      try{
        const canvas=document.createElement("canvas");
        const scale=Math.min(1,256/Math.max(img.naturalWidth||1,img.naturalHeight||1));
        canvas.width=Math.max(1,Math.round((img.naturalWidth||1)*scale));
        canvas.height=Math.max(1,Math.round((img.naturalHeight||1)*scale));
        canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
        finish(noorImageFingerprintFromCanvas(canvas));
      }catch(_){ finish(null); }
    };
    img.onerror=()=>{ clearTimeout(timer); finish(null); };
    try{ if(/^https?:\/\//i.test(src)&&new URL(src,location.href).origin!==location.origin) img.crossOrigin="anonymous"; }catch(_){}
    img.src=src;
  });
  if(fp){ noorProductFingerprintCache.set(key,fp); if(persisted) persisted[key]=fp; }
  return fp;
}
async function noorVisualProductMatches(canvas){
  const queryFp=noorImageFingerprintFromCanvas(canvas);
  if(!queryFp) return [];
  const catalog=(typeof noorCatalog==="function"?noorCatalog():products)||[];
  const list=catalog.map(p=>{ try{return normalizeProduct(p);}catch(_){return p;} })
    .filter(p=>p&&p.id&&Number(p.price)>0&&(p.imageThumb||p.image)).slice(0,180);
  const persisted=noorFingerprintCacheRead();
  const results=[];
  let index=0;
  async function worker(){
    while(index<list.length){
      const product=list[index++];
      const fp=await noorProductFingerprint(product,persisted);
      if(fp) results.push({id:String(product.id),score:noorFingerprintScore(queryFp,fp)});
    }
  }
  await Promise.all(Array.from({length:Math.min(6,list.length||1)},()=>worker()));
  noorFingerprintCacheWrite(persisted);
  return results.sort((a,b)=>b.score-a.score).slice(0,5);
}
async function noorChatImageAssistantReply(canvas,metaBase){
  metaBase=metaBase||{};
  const rgbColors=[];
  try{
    const ctx2=canvas.getContext("2d",{willReadFrequently:true});
    if(ctx2&&canvas.width&&canvas.height){
      const sw=Math.min(48,canvas.width), sh=Math.min(48,canvas.height);
      const small=document.createElement("canvas"); small.width=sw; small.height=sh;
      const sctx=small.getContext("2d",{willReadFrequently:true});
      sctx.drawImage(canvas,0,0,sw,sh);
      const px=sctx.getImageData(0,0,sw,sh).data;
      const buckets={};
      for(let i=0;i<px.length;i+=16){
        if(px[i+3]<200) continue;
        const key=[px[i]>>5,px[i+1]>>5,px[i+2]>>5].join(",");
        if(!buckets[key]) buckets[key]={n:0,r:0,g:0,b:0};
        buckets[key].n++; buckets[key].r+=px[i]; buckets[key].g+=px[i+1]; buckets[key].b+=px[i+2];
      }
      Object.values(buckets).sort((a,b)=>b.n-a.n).slice(0,4).forEach(bk=>{
        rgbColors.push([Math.round(bk.r/bk.n),Math.round(bk.g/bk.n),Math.round(bk.b/bk.n)]);
      });
    }
  }catch(_){}
  let visualMatches=[];
  try{ visualMatches=await noorVisualProductMatches(canvas); }catch(e){ console.warn("visual match",e); }
  const meta={name:metaBase.name||"",width:canvas.width,height:canvas.height,sizeKB:metaBase.sizeKB||0,rgbColors:rgbColors,visualMatches:visualMatches,queryText:metaBase.queryText||""};
  const before=noorVcBotCount();
  const ok=await noorAssistantOpen();
  if(ok&&window.NoorChatAssistant&&typeof window.NoorChatAssistant.imageMerged==="function"){
    await window.NoorChatAssistant.imageMerged(meta);
    try{ await window.noorInlineChatRefresh(); }catch(_){}
    try{ renderMergedChatMessages(); }catch(_){}
    return noorVcLatestBotText(before);
  }
  return "";
}
window.__noorVoiceCameraTest={fingerprint:noorImageFingerprintFromCanvas,score:noorFingerprintScore,state:noorVcState};

window.noorInlineChatSend=async function(){
  const input=document.getElementById("noorInlineChatInput");
  if(!input) return;
  const text=String(input.value||"").trim();
  if(!text) return;
  if(!ensureCustomer()) return;
  input.value="";
  try{
    await saveMessageToFirestore({type:"text",text});
    noorInlineChatRefresh();
    noorMaybeAutoAnswer(text).then(()=>noorInlineChatRefresh()).catch(()=>{});
  }catch(e){ input.value=text; toast(noorChatSendErrorText(e),"error"); }

};
window.noorInlineChatToggleSettings=function(){
  const panel=document.getElementById("noorInlineChatSettings");
  if(!panel) return;
  panel.hidden=!panel.hidden;
  if(!panel.hidden) noorInlineChatRenderSettings();
};
function noorInlineChatRenderSettings(){
  const panel=document.getElementById("noorInlineChatSettings");
  if(!panel) return;
  const a=noorChatAppearance();
  const walls=[["#f3efe8","فاتح"],["#e9f4ec","أخضر"],["#eef2f8","أزرق"],["#fbf1e6","بيج"],["#f6eef3","وردي"]];
  panel.innerHTML=
    '<div class="noor-ic-set-row"><span>خلفية الشات</span><div class="noor-ic-walls">'+
      walls.map(w=>'<button type="button" class="noor-ic-wall'+(a.wallpaper===w[0]?" active":"")+'" style="background:'+w[0]+'" data-ic-wall="'+w[0]+'" title="'+w[1]+'"></button>').join("")+
      '<label class="noor-ic-upload"><i class="fa-solid fa-image"></i> ارفع صورة<input type="file" accept="image/*" id="noorIcWallFile" hidden></label>'+
    '</div></div>'+
    '<div class="noor-ic-set-row"><span>الخط</span><div class="noor-ic-opts">'+
      [["cairo","كايرو"],["tajawal","تجوال"],["system","افتراضي"]].map(f=>'<button type="button" class="noor-ic-opt'+(a.font===f[0]?" active":"")+'" data-ic-font="'+f[0]+'">'+f[1]+'</button>').join("")+
    '</div></div>'+
    '<div class="noor-ic-set-row"><span>حجم الخط</span><div class="noor-ic-opts">'+
      [["sm","صغير"],["md","متوسط"],["lg","كبير"]].map(f=>'<button type="button" class="noor-ic-opt'+(a.size===f[0]?" active":"")+'" data-ic-size="'+f[0]+'">'+f[1]+'</button>').join("")+
    '</div></div>';
  panel.querySelectorAll("[data-ic-wall]").forEach(b=>b.addEventListener("click",function(){
    const a2=noorChatAppearance(); a2.wallpaper=b.getAttribute("data-ic-wall"); noorChatAppearanceSave(a2); noorInlineChatRenderSettings();
  }));
  panel.querySelectorAll("[data-ic-font]").forEach(b=>b.addEventListener("click",function(){
    const a2=noorChatAppearance(); a2.font=b.getAttribute("data-ic-font"); noorChatAppearanceSave(a2); noorInlineChatRenderSettings();
  }));
  panel.querySelectorAll("[data-ic-size]").forEach(b=>b.addEventListener("click",function(){
    const a2=noorChatAppearance(); a2.size=b.getAttribute("data-ic-size"); noorChatAppearanceSave(a2); noorInlineChatRenderSettings();
  }));
  const file=document.getElementById("noorIcWallFile");
  if(file) file.addEventListener("change",function(){
    const f=file.files&&file.files[0];
    if(!f) return;
    const reader=new FileReader();
    reader.onload=function(){
      const img=new Image();
      img.onload=function(){
        try{
          const max=1200, scale=Math.min(1,max/Math.max(img.width,img.height));
          const cv=document.createElement("canvas");
          cv.width=Math.round(img.width*scale); cv.height=Math.round(img.height*scale);
          cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height);
          const a2=noorChatAppearance(); a2.wallpaper=cv.toDataURL("image/jpeg",0.82); noorChatAppearanceSave(a2); noorInlineChatRenderSettings();
        }catch(_){ toast("تعذر استخدام الصورة","error"); }
      };
      img.src=reader.result;
    };
    reader.readAsDataURL(f);
  });
}
window.noorInlineChatDetach=function(){
  if(noorInlineChatUnsub){ try{ noorInlineChatUnsub(); }catch(_){} noorInlineChatUnsub=null; }
};
window.noorServiceChatDetach=function(){ window.noorInlineChatDetach(); };

function noorRenderService(){
  const body=document.getElementById("noorServiceBody");
  if(!body) return;
  /* الدردشة مفتوحة كصفحة كاملة هنا: تحديث إعدادات المتجر لا يمسحها */
  if(noorMergedChatOpen && document.getElementById("noorServiceChatPage")) return;
  const c=noorServiceContact();
  const st=storeSettings||{};
  const info=[];
  if(st.aboutAddress) info.push(["العنوان","fa-location-dot",escapeHTML(st.aboutAddress)]);
  if(st.aboutHours) info.push(["مواعيد العمل","fa-clock",escapeHTML(st.aboutHours)]);
  if(st.aboutDelivery) info.push(["منطقة التوصيل","fa-truck-fast",escapeHTML(st.aboutDelivery)]);
  const infoHTML=info.map(r=>'<div class="noor-service-info-row"><i class="fa-solid '+r[1]+'"></i><div><span>'+r[0]+'</span><strong>'+r[2]+'</strong></div></div>').join("");
  const wa=c.whatsapp?'<a class="noor-service-card noor-service-wa" href="'+c.whatsapp+'" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i><span><strong>واتساب '+escapeHTML(c.name)+'</strong><small>لو تحب تكمل على واتساب رقم المتجر</small></span></a>':'';
  const phone=c.phone?'<a class="noor-service-card noor-service-wa" href="'+c.phoneHref+'"><i class="fa-solid fa-phone"></i><span><strong>اتصل بالمتجر</strong><small dir="ltr">'+escapeHTML(c.phone)+'</small></span></a>':'';
  body.innerHTML=
    '<div class="noor-service-page">'+
      '<button type="button" class="noor-service-chat-entry" onclick="openChat()"><i class="fa-solid fa-comments"></i><span><strong>دردشة متجر النور</strong><small>دردشة واحدة: المساعد يرد فورًا والمتجر يكمل معاك في نفس المكان</small></span><span class="chat-unread" id="chatUnread" style="position:static;margin-inline-start:auto">0</span><span id="chatUnreadLabel" hidden>يوجد رسالة جديدة</span></button>'+
      '<div class="noor-service-alt">'+(wa+phone)+'</div>'+
      '<div class="noor-service-info">'+(infoHTML?'<div class="noor-service-sub">بيانات المتجر</div>'+infoHTML:'')+'</div>'+
    '</div>';
  try{ updateChatUnreadUI(); }catch(_){}
}
function noorEnsureCatsStrip(){
  const navbarEl=document.querySelector(".navbar");
  const cats=document.getElementById("categories");
  if(!navbarEl||!cats) return;
  let strip=document.getElementById("noorCatsStrip");
  if(!strip){
    strip=document.createElement("div");
    strip.id="noorCatsStrip";
    strip.className="noor-cats-strip";
    navbarEl.parentElement.insertBefore(strip,navbarEl.nextSibling);
  }
  if(cats.parentElement!==strip) strip.appendChild(cats);
}
window.noorEnsureCatsStrip=noorEnsureCatsStrip;
window.noorServiceOpenChat=function(){
  try{
    if(typeof window.openChat==="function"){ window.openChat(); return; }
  }catch(_){}
  try{ if(typeof window.openDedicatedChatPage==="function") window.openDedicatedChatPage(); }catch(_){}
};
window.noorOpenService=function(){
  let page=document.getElementById("noorServicePage");
  if(!page){
    page=document.createElement("section");
    page.id="noorServicePage";
    page.className="noor-nav-page";
    page.innerHTML='<div class="noor-nav-page-head"><strong>خدمة العملاء</strong><button type="button" class="noor-nav-close" data-noor-page-close="1" aria-label="رجوع"><i class="fa-solid fa-xmark"></i></button></div><div class="noor-nav-page-body" id="noorServiceBody"></div>';
    document.body.appendChild(page);
  }
  noorRenderService();
  try{ noorNavClosePages(); }catch(_){}
  page.classList.add("open");
  document.body.classList.add("noor-nav-page-open");
};
try{ onSnapshot(doc(db,"settings","store"),function(){ try{ noorRenderService(); }catch(_){} }); }catch(_){}

/* --- البحث في كل المنتجات مع تسامح في الإملاء العربي --- */
function noorNormAr(value){
  let t=String(value==null?"":value).toLowerCase();
  t=t.replace(/[\u064B-\u0652\u0670\u0640]/g,"");
  t=t.replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/ة/g,"ه");
  t=t.replace(/[^\p{L}\p{N} ]/gu," ");
  t=t.replace(/\s+/g," ").trim();
  return t;
}
let noorSearchCache={size:-1,items:[]};
function noorSearchIndex(){
  if(noorSearchCache.size===noorCatalog().length) return noorSearchCache.items;
  const items=noorCatalog().map(normalizeProduct).filter(p=>p.active!==false).map(p=>({
    id:p.id,name:p.name,price:(p.price===null||p.price===undefined||p.price==="")?null:p.price,image:p.imageThumb||p.image,category:p.category,
    norm:noorNormAr(p.name),normCat:noorNormAr(p.category)
  }));
  noorSearchCache={size:noorCatalog().length,items};
  return items;
}
(function noorTopBar(){
  const actions=document.querySelector(".nav-actions");
  if(!actions||document.getElementById("noorTopSearch")) return;
  const wrap=document.createElement("div");
  wrap.className="noor-top-search";
  wrap.innerHTML='<i class="fa-solid fa-magnifying-glass"></i><input id="noorTopSearch" type="search" placeholder="بحث عن المنتجات" autocomplete="off" enterkeyhint="search" aria-label="بحث عن المنتجات">';
  const navbar=document.querySelector(".navbar");
  if(navbar&&actions&&actions.parentElement===navbar) navbar.insertBefore(wrap,actions);
  else if(actions) actions.insertBefore(wrap,actions.firstChild);
  // شريط الأقسام تحت البحث زي noon
  (function noorCatsStrip(){
    const navbarEl=document.querySelector(".navbar");
    const cats=document.getElementById("categories");
    if(!navbarEl||!cats) return;
    let strip=document.getElementById("noorCatsStrip");
    if(!strip){
      strip=document.createElement("div");
      strip.id="noorCatsStrip";
      strip.className="noor-cats-strip";
      navbarEl.parentElement.insertBefore(strip,navbarEl.nextSibling);
    }
    if(cats.parentElement!==strip){ strip.appendChild(cats); }
    const search=document.getElementById("noorTopSearch");
    if(search) search.placeholder="بحث عن المنتجات";
  })();
})();

/* --- ستايل العناصر الجديدة --- */
(function noorV67Styles(){
  const style=document.createElement("style");
  style.id="noor-v114-styles";
  style.textContent=`
.noor-cats-summary{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:4px 2px 10px;border-bottom:1px solid rgba(23,19,16,.10);margin-bottom:10px}
.noor-cats-summary strong{font-size:17px}
.noor-cats-summary span{font-size:11px;color:var(--muted)}
.noor-nav-points{display:flex;flex-direction:column;gap:2px;background:var(--rose);border-radius:14px;padding:12px 14px;margin:10px 0}
.noor-nav-points>div{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.noor-nav-points span{font-size:12px;color:var(--accent-deep);font-weight:800}
.noor-nav-points strong{font-size:20px;color:var(--accent-deep)}
.noor-nav-points small{font-size:11px;color:var(--muted)}
.noor-nav-profile{background:var(--paper);border:1px solid rgba(23,19,16,.10);border-radius:16px;padding:12px 14px;margin:10px 0}
.noor-nav-orders-error{grid-column:1 / -1;background:var(--paper);border:1px solid rgba(185,28,28,.22);border-radius:16px;padding:14px;text-align:center}
.noor-nav-orders-error .noor-nav-primary{background:#b91c1c}
.noor-nav-signout{grid-column:1 / -1;margin:14px 0 4px;background:var(--paper);border:1px solid rgba(185,28,28,.26);border-radius:16px;padding:14px}
.noor-nav-signout-btn{width:100%;border:1px solid rgba(185,28,28,.45);background:rgba(185,28,28,.06);color:#b91c1c;border-radius:12px;padding:12px;font-family:inherit;font-weight:900;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px}
.noor-nav-signout-confirm{margin-top:10px}
.noor-nav-signout-confirm p{margin:0 0 10px;font-size:13px;line-height:1.8;color:var(--ink-soft);font-weight:700}
.noor-nav-signout-actions{display:flex;gap:8px}
.noor-nav-signout-actions .noor-nav-primary{margin-top:0;background:#b91c1c}
.noor-nav-signout-cancel{flex:0 0 auto;border:1px solid rgba(15,23,42,.16);background:#fff;color:#334155;border-radius:12px;padding:12px 18px;font-family:inherit;font-weight:800;font-size:14px;cursor:pointer}
.noor-nav-signedout{grid-column:1 / -1;background:var(--paper);border:1px dashed rgba(23,19,16,.22);border-radius:16px;padding:16px;text-align:center}
.noor-nav-signedout strong{display:block;font-size:15px;margin-bottom:6px}
.noor-nav-signedout span{display:block;font-size:12px;color:var(--muted);line-height:1.8;margin-bottom:12px}
.noor-nav-profile label{display:block;font-size:12px;font-weight:800;margin:8px 0 4px;color:var(--ink-soft)}
.noor-nav-profile input,.noor-nav-profile textarea{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid rgba(23,19,16,.18);border-radius:10px;font-family:inherit;font-size:14px;background:#fff}
.noor-account-layout{display:grid;grid-template-columns:260px minmax(0,1fr);gap:14px;align-items:start;direction:rtl}
.noor-account-side{display:flex;flex-direction:column;gap:10px;position:sticky;top:0}
.noor-account-main{min-width:0;display:flex;flex-direction:column;gap:10px}
.noor-account-title{margin:0;font-size:22px;color:#0f172a}
.noor-account-welcome{display:flex;gap:12px;background:#fff;border:1px solid rgba(15,23,42,.08);border-radius:16px;padding:14px}
.noor-account-welcome-main{flex:1;min-width:0}
.noor-account-progress-row{display:flex;justify-content:space-between;gap:8px;font-size:11px;font-weight:800;color:#475569;margin-top:8px}
.noor-account-progress-row b{background:#facc15;border-radius:999px;padding:1px 8px;color:#422006}
.noor-account-progress{height:7px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-top:5px}
.noor-account-progress span{display:block;height:100%;background:#facc15;border-radius:999px;transition:width .4s}
.noor-account-menu{display:flex;flex-direction:column;gap:2px;background:#fff;border:1px solid rgba(15,23,42,.08);border-radius:16px;padding:8px}
.noor-account-menu button{display:flex;align-items:center;gap:10px;border:0;background:transparent;border-radius:10px;padding:10px;font-family:inherit;font-size:13px;font-weight:800;color:#334155;cursor:pointer;text-align:right}
.noor-account-menu button i{width:18px;text-align:center;color:#b45309}
.noor-account-menu button.active{background:#fef9c3;color:#0f172a}
.noor-account-menu button:hover{background:#f8fafc}
.noor-account-card{background:#fff;border:1px solid rgba(15,23,42,.08);border-radius:16px;padding:14px}
.noor-account-card h3{margin:0 0 6px;font-size:15px;color:#0f172a}
.noor-account-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.noor-nav-profile select{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid rgba(23,19,16,.18);border-radius:10px;font-family:inherit;font-size:14px;background:#fff}
.noor-account-gender{border:0;padding:0;margin:8px 0 4px;display:flex;gap:8px;align-items:center}
.noor-account-gender legend{font-size:12px;font-weight:800;color:var(--ink-soft);margin-bottom:4px}
.noor-account-gender label{display:flex!important;align-items:center;gap:6px;border:1px solid rgba(23,19,16,.18);border-radius:10px;padding:9px 14px;margin:0!important;cursor:pointer;background:#fff}
.noor-account-gender input{width:auto!important}
@media(max-width:760px){.noor-account-layout{grid-template-columns:1fr}.noor-account-side{position:static}.noor-account-menu{display:grid;grid-template-columns:1fr 1fr}.noor-account-grid{grid-template-columns:1fr}}
.noor-account-layout,.noor-account-side,.noor-account-main,.noor-account-card,.noor-nav-profile,.noor-account-welcome,.noor-account-menu{min-width:0;max-width:100%;box-sizing:border-box}
.noor-account-layout{grid-template-columns:260px minmax(0,1fr);width:100%}
.noor-account-main>*{min-width:0;max-width:100%}
.noor-account-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.noor-account-grid>label,.noor-account-grid>fieldset{min-width:0;max-width:100%}
.noor-nav-profile label{min-width:0}
.noor-nav-profile input,.noor-nav-profile textarea,.noor-nav-profile select{max-width:100%;min-width:0}
.noor-account-welcome-main .noor-nav-note{overflow-wrap:anywhere}
.noor-account-menu button{min-width:0}
.noor-account-menu button span{min-width:0;overflow-wrap:anywhere}
.noor-account-gender{flex-wrap:wrap}
.noor-wallet-balance{display:flex;align-items:baseline;justify-content:space-between;gap:10px;background:#fff7ed;border:1px solid rgba(180,83,9,.25);border-radius:14px;padding:13px 15px;margin:8px 0}
.noor-wallet-balance span{font-size:12px;font-weight:800;color:#92400e}
.noor-wallet-balance strong{font-size:24px;color:#92400e;white-space:nowrap}
.noor-wallet-op{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(15,23,42,.08);font-size:12px}
.noor-wallet-op .plus{color:#15803d}.noor-wallet-op .minus{color:#b91c1c}
.noor-wallet-op small{color:var(--muted)}
.noor-gift-amounts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:10px 0}
.noor-gift-amounts button{border:1px solid rgba(180,83,9,.35);background:#fff7ed;color:#92400e;border-radius:12px;padding:11px 6px;font-family:inherit;font-weight:900;cursor:pointer}
.noor-gift-redeem{display:block;font-size:12px;font-weight:800;margin-top:10px}
.noor-gift-amounts button.selected{outline:3px solid rgba(180,83,9,.45);background:#ffedd5}
.noor-gift-order{border:1px solid rgba(180,83,9,.25);background:#fff7ed;border-radius:14px;padding:12px;margin:10px 0}
.noor-gift-redeem select{display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:11px 12px;border:1px solid rgba(23,19,16,.18);border-radius:10px;font-family:inherit;font-size:14px;background:#fff}
.noor-gift-redeem input{display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:11px 12px;border:1px solid rgba(23,19,16,.18);border-radius:10px;font-family:inherit;font-size:14px;text-transform:uppercase}
/* Gift/account selects: explicit dark text on white (body text is light) */
.noor-account-card select,.noor-nav-profile select,.noor-gift-redeem select,#noorReturnType,#noorShippingZone{display:block;width:100%;max-width:100%;min-width:0;box-sizing:border-box;min-height:48px;margin-top:5px;padding:11px 12px;border:1px solid rgba(23,19,16,.28);border-radius:10px;font-family:inherit;font-size:16px;font-weight:800;line-height:1.5;color:#111827!important;background-color:#fff!important;color-scheme:light;appearance:auto;-webkit-appearance:menulist;cursor:pointer}
.noor-account-card select option,.noor-nav-profile select option,.noor-gift-redeem select option,#noorReturnType option,#noorShippingZone option{color:#111827!important;background-color:#fff!important;font-weight:700}
.noor-account-card select:focus,.noor-nav-profile select:focus,.noor-gift-redeem select:focus{outline:3px solid rgba(245,158,11,.55);outline-offset:1px;border-color:#d97706}
.noor-account-card input,.noor-account-card textarea,.noor-nav-profile input,.noor-nav-profile textarea,.noor-gift-redeem input{color:#111827!important;background-color:#fff!important;color-scheme:light}
.noor-account-card input::placeholder,.noor-nav-profile input::placeholder,.noor-gift-redeem input::placeholder{color:#6b7280!important;opacity:1}
@media(max-width:900px){.noor-account-layout{grid-template-columns:220px minmax(0,1fr)}}
@media(max-width:560px){.noor-gift-amounts{grid-template-columns:repeat(2,minmax(0,1fr))}}
.noor-account-back{align-self:flex-start;border:1px solid rgba(15,23,42,.14);background:#fff;color:#0f172a;border-radius:999px;padding:9px 14px;font-family:inherit;font-weight:900;cursor:pointer}
@media(max-width:760px){
 #noorNavAccountBody{display:block!important;padding:10px 10px 96px!important;overflow-x:hidden}
 .noor-account-layout{grid-template-columns:minmax(0,1fr)!important;gap:10px;width:100%}
 .noor-account-side{position:static!important}
 .noor-account-menu{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px;padding:8px}
 .noor-account-menu button{min-height:48px;padding:10px 8px;font-size:12.5px;justify-content:flex-start}
 .noor-account-menu button span{white-space:normal;line-height:1.35}
 .noor-account-main{gap:10px}
 .noor-account-card,.noor-nav-profile,.noor-account-welcome{padding:12px;border-radius:14px}
 .noor-account-grid{grid-template-columns:minmax(0,1fr)!important}
 .noor-account-welcome{gap:10px}
 .noor-wallet-balance strong{font-size:20px}
 .noor-gift-amounts{grid-template-columns:repeat(2,minmax(0,1fr))}
}

.noor-nav-primary{width:100%;margin-top:12px;border:0;border-radius:12px;padding:12px;background:var(--accent);color:#fff;font-weight:900;font-family:inherit;font-size:14px;cursor:pointer}
#floatingCartWidget{display:none !important}
.noor-top-search{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid rgba(23,19,16,.10);border-radius:999px;padding:11px 18px;position:relative;flex:1 1 620px;max-width:720px;margin:0 16px;box-shadow:0 2px 8px rgba(23,19,16,.05)}
.noor-top-search i{color:var(--accent);font-size:15px}
.noor-top-search input{border:0;outline:0;background:transparent;color:var(--ink);font-family:inherit;font-size:14px;width:100%}
.noor-top-search input::placeholder{color:#8a7f74}
.noor-char-count{display:block;font-size:11px;line-height:1.2;margin-top:4px;color:#8a7f74;text-align:end}
.noor-top-search .noor-char-count{position:absolute;left:18px;right:auto;bottom:6px;margin:0;font-size:9px;line-height:1;color:#a89c90;pointer-events:none;opacity:0;transition:opacity .15s}
.noor-top-search:focus-within .noor-char-count{opacity:1}
.noor-top-search input:placeholder-shown ~ .noor-char-count{opacity:0}

.noor-cats-strip{position:sticky;top:78px;z-index:14000;background:var(--paper);border-bottom:1px solid rgba(23,19,16,.08);padding:8px 4%;display:flex;justify-content:center;overflow-x:auto;scrollbar-width:none}
.noor-cats-strip::-webkit-scrollbar{display:none}
.noor-cats-strip #categories{display:flex;gap:8px;flex-wrap:nowrap;margin:0 auto;padding:0}
.noor-cats-strip .category{white-space:nowrap;flex:0 0 auto}
@media (max-width:900px){
  .noor-cats-strip{top:124px;padding:8px 3%;justify-content:flex-start}
}
.noor-top-results{position:absolute;top:calc(100% + 8px);right:0;left:0;background:var(--paper);border:1px solid rgba(23,19,16,.12);border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.22);padding:8px;z-index:20000;max-height:60vh;overflow:auto;min-width:280px}
.noor-top-hit{display:flex;align-items:center;gap:9px;width:100%;border:0;background:transparent;padding:7px 6px;border-radius:10px;cursor:pointer;font-family:inherit;text-align:right}
.noor-top-hit:hover{background:var(--paper-2)}
.noor-top-hit img,.noor-top-noimg{width:40px;height:40px;border-radius:9px;object-fit:cover;flex:0 0 40px;background:var(--paper-3)}
.noor-top-hit b{flex:1;font-size:12px;font-weight:800;color:var(--ink);line-height:1.5}
.noor-top-hit i{font-style:normal;font-size:12px;font-weight:900;color:var(--accent);white-space:nowrap}
.noor-top-empty{padding:14px 10px;font-size:12px;color:var(--muted);text-align:center}
.noor-service-btn{color:#25d366 !important}
.noor-service-pop{position:fixed;top:74px;left:50%;transform:translateX(-50%);z-index:20001;background:var(--paper);border:1px solid rgba(23,19,16,.12);border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.24);padding:10px;min-width:270px;display:none}
.noor-service-pop.open{display:block}
.noor-service-title{font-size:11px;font-weight:900;color:var(--muted);padding:4px 8px 8px}
.noor-service-row{display:flex;align-items:center;gap:10px;padding:10px;border-radius:12px;text-decoration:none;color:var(--ink)}
.noor-service-row:hover{background:var(--paper-2)}
.noor-service-row i{font-size:18px;color:#25d366;width:22px;text-align:center}
.noor-service-row span{display:flex;flex-direction:column;gap:2px}
.noor-service-row strong{font-size:13px}
.noor-service-row small{font-size:11px;color:var(--muted)}
@media (max-width:900px){
  .navbar{height:auto !important;flex-wrap:wrap;padding:8px 4% !important;row-gap:8px}
  .noor-top-search{order:9;flex:1 1 100%;max-width:none;min-width:0;margin:0}
  .noor-top-results{min-width:0}
  .noor-service-pop{left:8px;right:8px;transform:none;min-width:0}
}

.noor-nav-main{gap:2px}
.noor-nav-tab{padding:6px 1px !important;min-width:0;flex:1 1 0}
.noor-nav-tab span{font-size:9.5px !important;line-height:1.15;text-align:center;max-width:100%}
.noor-nav-tab i{font-size:17px !important}
.noor-service-wrap{padding:6px 2px;display:flex;flex-direction:column;gap:10px}
.noor-service-head{display:flex;flex-direction:column;gap:3px;margin-bottom:4px}
.noor-service-head strong{font-size:16px}
.noor-service-head span{font-size:11px;color:var(--muted)}
.noor-service-card{display:flex;align-items:center;gap:12px;background:var(--paper);border:1px solid rgba(23,19,16,.10);border-radius:16px;padding:14px;text-decoration:none;color:var(--ink)}
.noor-service-card i{font-size:22px;color:#25d366;width:26px;text-align:center}
.noor-service-card span{display:flex;flex-direction:column;gap:3px}
.noor-service-chat-primary{background:var(--accent);border-color:var(--accent);color:#fff;cursor:pointer;font-family:inherit;text-align:right;width:100%}
.noor-service-chat-primary i{color:#fff !important}
.noor-service-chat-primary strong{color:#fff}
.noor-service-chat-primary small{color:rgba(255,255,255,.85)}
.noor-service-card strong{font-size:14px}
.noor-ic{display:flex;flex-direction:column;background:#fff;border:1px solid rgba(23,19,16,.12);border-radius:18px;overflow:hidden;height:min(66vh,620px);box-shadow:0 10px 30px rgba(23,19,16,.08)}
.noor-ic-head{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--accent);color:#fff;padding:12px 16px;flex:0 0 auto}
.noor-ic-title{display:flex;flex-direction:column;gap:2px}
.noor-ic-title strong{font-size:15px;font-weight:900}
.noor-ic-title small{font-size:11px;color:rgba(255,255,255,.85);display:flex;align-items:center;gap:5px}
.noor-ic-gear{border:0;background:rgba(255,255,255,.16);color:#fff;width:34px;height:34px;border-radius:50%;cursor:pointer;font-size:14px}
.noor-ic-settings{background:#fbf8f4;border-bottom:1px solid rgba(23,19,16,.10);padding:10px 14px;display:flex;flex-direction:column;gap:10px;flex:0 0 auto}
.noor-ic-set-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.noor-ic-set-row>span{font-size:12px;font-weight:900;color:var(--ink-soft)}
.noor-ic-walls{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.noor-ic-wall{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer}
.noor-ic-wall.active{border-color:var(--accent)}
.noor-ic-upload{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:900;color:var(--accent-deep);background:#fff;border:1px solid rgba(23,19,16,.14);border-radius:999px;padding:6px 12px;cursor:pointer}
.noor-ic-opts{display:flex;gap:6px}
.noor-ic-opt{border:1px solid rgba(23,19,16,.14);background:#fff;border-radius:999px;padding:6px 12px;font-family:inherit;font-size:11px;font-weight:800;cursor:pointer;color:var(--ink)}
.noor-ic-opt.active{background:var(--accent);color:#fff;border-color:var(--accent)}
.noor-ic-list{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:14px;display:flex;flex-direction:column;gap:8px;background:#f3efe8}
.noor-ic-empty{margin:auto;font-size:12.5px;color:#8a7f74;text-align:center;line-height:1.9}
.noor-ic-row{display:flex}
.noor-ic-row.mine{justify-content:flex-start}
.noor-ic-row.store{justify-content:flex-end}
.noor-ic-bubble{max-width:min(78%,520px);border-radius:14px;padding:9px 12px;display:flex;flex-direction:column;gap:4px;font-size:14px;line-height:1.8;overflow-wrap:anywhere}
.noor-ic-bubble.mine{background:#e9f4ec;color:#12331c;border:1px solid #cfe4d5}
.noor-ic-bubble.store{background:#fff;color:#17130f;border:1px solid rgba(23,19,16,.14)}
.noor-ic-bubble time{font-size:10px;color:#7d8b81;align-self:flex-end}
.noor-ic-bubble img{max-width:100%;border-radius:10px}
.noor-ic-input{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid rgba(23,19,16,.10)}
.noor-ic-input input{flex:1 1 auto;min-width:0;border:1px solid rgba(23,19,16,.16);background:#fbf8f4;border-radius:999px;padding:11px 14px;font-family:inherit;font-size:14px;outline:0}
.noor-ic-signin{margin-top:10px;border:0;border-radius:999px;background:var(--accent);color:#fff;font-family:inherit;font-weight:900;font-size:12.5px;padding:10px 18px;cursor:pointer}
.noor-ic-stickers{flex:0 0 auto;display:grid;grid-template-columns:repeat(9,1fr);gap:6px;padding:10px 12px;background:#fbf8f4;border-top:1px solid rgba(23,19,16,.10);max-height:150px;overflow-y:auto}
.noor-ic-sticker-btn{font-size:20px;line-height:1;background:#fff;border:1px solid rgba(23,19,16,.10);border-radius:12px;padding:6px 0;cursor:pointer}
.noor-ic-sticker{font-size:38px;line-height:1;padding:2px 4px}
.noor-ic-tool{flex:0 0 auto;width:38px;height:38px;border-radius:50%;border:1px solid rgba(23,19,16,.16);background:#fff;color:var(--accent-deep);font-size:14px;cursor:pointer}
.noor-ic-pending{opacity:.75;font-size:12px}
.noor-ic-bubble img{max-width:100%;max-height:280px;object-fit:contain;border-radius:10px;display:block}
.noor-ic-send{flex:0 0 auto;width:42px;height:42px;border-radius:50%;border:0;background:var(--accent);color:#fff;font-size:15px;cursor:pointer}
.noor-service-alt{display:flex;flex-direction:column;gap:10px;margin-top:12px}
.noor-service-info{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin-top:12px}
.noor-service-info .noor-service-sub{grid-column:1/-1}
@media(max-width:900px){
  .noor-ic{height:min(62vh,520px);border-radius:14px}
  .noor-ic-bubble{max-width:84%}
  .noor-service-info{grid-template-columns:1fr}
}

.chat-float,#noorSearchFab,#floatingCartWidget{display:none!important}
.noor-service-grid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,.65fr);gap:16px;align-items:start}
.noor-service-chat-col{display:flex;flex-direction:column;gap:10px;min-width:0}
.noor-service-alt{display:flex;flex-direction:column;gap:10px}
#chatWindow.noor-inline-chat{position:static!important;inset:auto!important;left:auto!important;right:auto!important;bottom:auto!important;top:auto!important;width:100%!important;max-width:100%!important;height:min(62vh,620px)!important;min-height:420px!important;margin:0!important;transform:none!important;opacity:1!important;visibility:visible!important;display:flex!important;border-radius:18px!important;box-shadow:0 10px 30px rgba(23,19,16,.10)!important;border:1px solid rgba(23,19,16,.12);overflow:hidden;z-index:1!important}
#chatWindow.noor-inline-chat .close-btn{display:none!important}
#chatWindow .message.user{background:#e9f4ec!important;color:#12331c!important;border:1px solid #cfe4d5!important}
#chatWindow .message.user .message-time{color:#5f7d68!important}
#chatWindow .message.admin{background:#fff!important;color:#17130f!important;border:1px solid rgba(23,19,16,.14)!important}
#chatWindow .message.admin .message-time{color:#8a7f74!important}
#chatWindow.noor-inline-chat .chat-header{position:relative!important;z-index:6!important;background:var(--accent)!important;box-shadow:0 2px 10px rgba(0,0,0,.14)}
#chatWindow.noor-inline-chat .chat-messages{position:relative!important;z-index:1!important;padding-top:10px!important}
#chatWindow.noor-inline-chat .chat-tools{position:relative!important;z-index:6!important}
#chatWindow.noor-inline-chat{flex-direction:column!important;overflow:hidden!important}
#chatWindow.noor-inline-chat .chat-header{flex:0 0 auto!important;position:relative!important;z-index:20!important}
#chatWindow.noor-inline-chat .chat-messages{flex:1 1 auto!important;min-height:0!important;overflow-y:auto!important;overflow-x:hidden!important;margin:0!important;position:relative!important;z-index:1!important}
#chatWindow.noor-inline-chat .chat-messages{isolation:isolate;contain:none!important;clip-path:inset(0)}
#chatWindow.noor-inline-chat .chat-messages .message{transform:none!important;will-change:auto!important;filter:none!important;animation:none!important;position:relative!important}
#chatWindow.noor-inline-chat .chat-messages .message *{transform:none!important;will-change:auto!important}
#chatWindow.noor-inline-chat .chat-input-area{flex:0 0 auto!important;position:relative!important;z-index:20!important}
@media(max-width:600px){
  #chatWindow.noor-inline-chat{height:calc(100dvh - 205px)!important;min-height:360px!important;border-radius:16px!important}
  #chatWindow.noor-inline-chat .chat-input-area{flex-wrap:nowrap!important;gap:6px!important;padding:8px 8px calc(8px + env(safe-area-inset-bottom))!important}
  #chatWindow.noor-inline-chat .chat-tool-btn{width:32px!important;height:32px!important;min-width:32px!important;flex:0 0 32px!important}
  #chatWindow.noor-inline-chat .chat-send{width:40px!important;height:40px!important;min-width:40px!important;flex:0 0 40px!important}
  #chatWindow.noor-inline-chat #chatInput{font-size:13px!important;min-width:0!important;padding:0 8px!important}
  #chatWindow.noor-inline-chat .chat-header{padding:10px 12px!important;min-height:56px}
  #chatWindow.noor-inline-chat .chat-header-info strong{font-size:14px!important}
  .noor-service-hero{padding:14px!important}
}
@media(max-width:900px){
  .noor-service-grid{grid-template-columns:1fr}
  #chatWindow.noor-inline-chat{height:min(60vh,520px)!important;min-height:340px!important}
}
.noor-service-page{width:100%;display:flex;flex-direction:column;gap:14px}
.noor-service-hero{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;background:linear-gradient(135deg,var(--accent),var(--accent-deep));color:#fff;border-radius:18px;padding:20px 22px}
.noor-service-hero-text{display:flex;flex-direction:column;gap:6px;max-width:620px}
.noor-service-hero-text strong{font-size:20px;font-weight:900}
.noor-service-hero-text span{font-size:13px;line-height:1.9;color:rgba(255,255,255,.9)}
.noor-service-cta{border:0;border-radius:999px;padding:13px 22px;background:#fff;color:var(--accent-deep);font-family:inherit;font-weight:900;font-size:14px;cursor:pointer;display:inline-flex;align-items:center;gap:8px;white-space:nowrap}
.noor-service-grid{display:grid;grid-template-columns:1.05fr .95fr;gap:14px;align-items:start}
.noor-service-col{display:flex;flex-direction:column;gap:10px}
.noor-service-sub{font-size:12px;font-weight:900;color:var(--muted);margin:2px 2px 0}
.noor-service-info-row{display:flex;align-items:flex-start;gap:11px;background:var(--paper);border:1px solid rgba(23,19,16,.10);border-radius:14px;padding:12px 14px}
.noor-service-info-row i{color:var(--accent);font-size:15px;margin-top:2px}
.noor-service-info-row div{display:flex;flex-direction:column;gap:3px}
.noor-service-info-row span{font-size:11px;color:var(--muted);font-weight:800}
.noor-service-info-row strong{font-size:13px;color:var(--ink);font-weight:800;line-height:1.7}
@media(max-width:900px){.noor-service-grid{grid-template-columns:1fr}.noor-service-hero{padding:16px 16px}.noor-service-hero-text strong{font-size:17px}}
.chat-float{display:none!important}
.noor-top-results{display:none!important}
.noor-inline-head{display:flex;align-items:center;gap:10px;background:var(--paper);border:1px solid rgba(23,19,16,.12);border-radius:14px;padding:10px 14px;margin:0 0 12px;font-family:inherit}
.noor-inline-head i{color:var(--accent);font-size:13px}
.noor-inline-head strong{font-size:14px;color:var(--ink);font-weight:900}
.noor-inline-head .noor-inline-count{font-size:12px;color:var(--muted);font-weight:800}
.noor-inline-head .noor-inline-clear{margin-inline-start:auto;border:0;background:var(--accent);color:#fff;border-radius:999px;padding:8px 15px;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer}
section.noor-products-section{scroll-margin-top:130px}

.noor-service-card small{font-size:11px;color:var(--muted)}
.noor-search-box{display:flex;align-items:center;gap:9px;background:var(--paper);border:1px solid rgba(23,19,16,.14);border-radius:14px;padding:11px 14px;margin:0 0 14px}
.noor-search-box i{color:var(--muted)}
.noor-search-box input{border:0;outline:0;flex:1;font-family:inherit;font-size:15px;background:transparent;color:var(--ink)}
.noor-search-count{font-size:12px;color:var(--muted);font-weight:800;margin:0 0 10px}
.noor-search-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.noor-search-tile{display:flex;flex-direction:column;gap:6px;align-items:stretch;text-align:right;background:var(--paper);border:1px solid rgba(23,19,16,.10);border-radius:16px;padding:9px;cursor:pointer;font-family:inherit}
.noor-search-tile img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px;background:var(--paper-3)}
.noor-search-tile b{font-size:12px;font-weight:800;line-height:1.5;color:var(--ink)}
.noor-search-tile i{font-style:normal;font-size:13px;font-weight:900;color:var(--accent)}
.noor-search-empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:40px 18px;color:var(--muted)}
.noor-search-empty i{font-size:26px;color:var(--accent);opacity:.5}
.noor-search-empty strong{font-size:15px;color:var(--ink)}
.noor-search-empty span{font-size:12px;line-height:1.8}

@media (min-width:900px){
  .noor-nav-page{max-width:1200px;margin:0 auto;left:0;right:0;width:100%}
  .noor-nav-page-body{max-width:1180px;margin:0 auto;width:100%}
  #noorNavAccountBody{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
  #noorNavAccountBody>.noor-nav-account-head{grid-column:1 / -1}
  #noorNavAccountBody>.noor-nav-order,#noorNavAccountBody>.noor-nav-sub{grid-column:1 / -1}
  .noor-cats-split{grid-template-columns:280px minmax(0,1fr)}
  .noor-cats-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
  #cart.noor-cart-fullpage{max-width:1200px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) 400px;column-gap:26px;align-items:start;padding-bottom:40px}
  #cart.noor-cart-fullpage .cart-header,#cart.noor-cart-fullpage .cart-benefits{grid-column:1 / -1}
  #cart.noor-cart-fullpage .cart-body-scroll{grid-column:1;max-height:none;overflow:visible}
  #cart.noor-cart-fullpage #noorCartSideCol{grid-column:2;position:sticky;top:12px;display:flex;flex-direction:column;gap:12px}
  #cart.noor-cart-fullpage .cart-item img{width:104px;height:104px;flex-basis:104px}
}
#cart.noor-cart-fullpage{position:fixed;inset:0;width:100vw;max-width:100vw;height:100vh;height:100dvh;border-radius:0;z-index:100000;margin:0;padding-bottom:70px;box-sizing:border-box;overflow-y:auto}
#cart.noor-cart-fullpage .cart-header{position:sticky;top:0;z-index:2}
.cart-item-line-total,.cart-item-line-total span{color:var(--ink-soft) !important}
.cart-item-line-total strong{color:var(--accent) !important}
.qty-label{color:var(--muted)}
.noor-nav-stages{display:flex;flex-wrap:wrap;gap:6px;margin:9px 0}
.noor-nav-stage{font-size:11px;font-weight:800;padding:6px 10px;border-radius:999px;background:var(--paper-3);color:var(--muted)}
.noor-nav-stage.current{background:#b91c1c;color:#fff}
.noor-about-card{background:var(--paper);border:1px solid rgba(23,19,16,.10);border-radius:18px;padding:16px}
.noor-about-brand{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.noor-about-brand i{width:44px;height:44px;border-radius:14px;background:var(--accent);color:#fff;display:flex;align-items:center;justify-content:center;font-size:19px}
.noor-about-brand div{display:flex;flex-direction:column}
.noor-about-brand strong{font-size:16px}
.noor-about-brand span{font-size:12px;color:var(--muted)}
.noor-about-story{font-size:13px;line-height:1.9;color:var(--ink-soft);margin:0 0 12px}
.noor-about-row{display:flex;gap:12px;align-items:flex-start;padding:11px 0;border-top:1px solid rgba(23,19,16,.08)}
.noor-about-row i{color:var(--accent);font-size:15px;margin-top:3px;width:18px;text-align:center}
.noor-about-row div{display:flex;flex-direction:column;gap:2px}
.noor-about-row span{font-size:11px;color:var(--muted);font-weight:700}
.noor-about-row strong{font-size:14px;font-weight:800;line-height:1.7}
.noor-about-row a{color:var(--accent);text-decoration:none;font-weight:900}
`;
  document.head.appendChild(style);
})();


setInterval(function(){
  const page=document.getElementById("noorServicePage");
  if(page&&page.classList.contains("open")){ try{ window.noorInlineChatRefresh(); }catch(_){} }
},8000);
(function noorServiceChatWatch(){
  try{
    const mo=new MutationObserver(function(recs){
      var relevant=false;
      for(var i=0;i<recs.length&&!relevant;i++){ var ns=recs[i].addedNodes; for(var j=0;j<ns.length;j++){ var n=ns[j]; if(n&&n.nodeType===1&&(n.id==="chatWindow"||n.id==="noorServicePage"||n.id==="noorServiceChatHost"||(n.querySelector&&n.querySelector("#chatWindow,#noorServiceChatHost")))){relevant=true;break;} } }
      if(!relevant) return;
      const page=document.getElementById("noorServicePage");
      if(!page||!page.classList.contains("open")) return;
      const host=document.getElementById("noorServiceChatHost");
      const win=document.getElementById("chatWindow");
      if(!host||!win) return;
      if(win.parentElement!==host||!win.classList.contains("noor-inline-chat")){
        try{ noorServiceChatAttach(); }catch(_){}
      }
    });
    mo.observe(document.body,{childList:true,subtree:true});
  }catch(_){}
})();

(function noorSearchPanel(){
  const wrap=document.querySelector('.noor-top-search'), input=document.getElementById('noorTopSearch');
  if(!wrap||!input) return;
  const panel=document.createElement('div');
  panel.id='noorSearchPanel'; panel.className='noor-sp'; panel.hidden=true;
  wrap.appendChild(panel);
  const clear=document.createElement('button');
  clear.type='button'; clear.className='noor-sp-clear'; clear.textContent='×'; clear.hidden=true;
  clear.setAttribute('aria-label','مسح البحث'); wrap.insertBefore(clear,panel);
  input.setAttribute('aria-controls',panel.id);

  const recKey=()=>storeLocalKey('noor_recent_searches');
  function recLoad(){
    try{ const list=JSON.parse(localStorage.getItem(recKey())||'[]'); return Array.isArray(list)?list.filter(x=>typeof x?.q==='string'&&x.q):[]; }
    catch(_){ return []; }
  }
  function recSave(list){
    try{ localStorage.setItem(recKey(),JSON.stringify(list.map(({q,pid})=>({q,pid:pid||''})))); }catch(_){}
  }
  function recAdd(q,item){
    const text=q.trim().slice(0,120), norm=noorNormAr(text);
    if(!norm) return;
    recSave([{q:text,pid:item?.id||''},...recLoad().filter(r=>noorNormAr(r.q)!==norm)]);
  }
  function matches(q){
    const query=noorNormAr(q);
    if(!query) return [];
    const tokens=query.split(' ');
    function score(item){
      if(item.norm===query) return 10000;
      if(item.norm.startsWith(query+' ')) return 9000-Math.min(100,item.norm.length-query.length);
      if(item.norm.startsWith(query)) return 8500;
      if(item.norm.includes(query)) return 8000;
      return tokens.reduce((n,t)=>n+(item.norm.includes(t)?100:0),0)+(item.normCat===query?1:0);
    }
    return noorSearchIndex().filter(p=>tokens.every(t=>p.norm.includes(t)||p.normCat.includes(t))).sort((a,b)=>score(b)-score(a)||a.norm.localeCompare(b.norm,'ar'));
  }
  function image(src,cls){
    return /^(https?:\/\/|data:image\/|\.\.?\/|\/|products\/(?:thumbs|full)\/)/i.test(String(src||'')) ? `<img class="${cls}" src="${noorAttr(src)}" alt="" loading="lazy">` : `<span class="${cls} noor-sp-noimg" aria-hidden="true"></span>`;
  }
  function hidePanel(){ panel.hidden=true; }
  function renderPanel(){
    if(panel.hidden) return;
    const q=input.value.trim(); clear.hidden=!q;
    if(!noorNormAr(q)){
      const recent=recLoad();
      panel.innerHTML=recent.length?`<div class="noor-sp-head">آخر حاجات دورت عليها</div><div class="noor-sp-chips">${recent.map(r=>{
        const item=noorSearchIndex().find(x=>x.id===r.pid)||matches(r.q)[0];
        return `<div class="noor-sp-chip"><button type="button" data-sp-recent="${noorAttr(r.q)}">${image(item?.image,'noor-sp-thumb')}<b>${escapeHTML(r.q)}</b></button><button type="button" class="noor-sp-del" data-sp-del="${noorAttr(r.q)}" aria-label="مسح البحث عن ${noorAttr(r.q)}">×</button></div>`;
      }).join('')}</div>`:'<div class="noor-sp-empty">آخر عمليات البحث هتظهر هنا.</div>';
      return;
    }
    const hits=matches(q);
    panel.innerHTML=`<button type="button" class="noor-sp-row noor-sp-row-all" data-sp-run="${noorAttr(q)}"><span class="noor-sp-ic"><i class="fa-solid fa-magnifying-glass"></i></span><b>دوّر على «${escapeHTML(q)}»</b></button>`+hits.map(item=>`<button type="button" class="noor-sp-row" data-sp-product="${noorAttr(item.id)}">${image(item.image,'noor-sp-thumb')}<b>${escapeHTML(item.name)}</b></button>`).join('')+(!noorProductsDone?'<div class="noor-sp-empty">بنحمّل باقي المنتجات…</div>':!hits.length?'<div class="noor-sp-empty">مفيش منتج بالاسم ده.</div>':'');
  }
  function showPanel(){ panel.hidden=false; renderPanel(); noorCatsEnsureAll(); }
  const state={query:'',category:'',sort:''};
  function page(){
    let el=document.getElementById('noorSearchPage'); if(el) return el;
    el=document.createElement('section'); el.className='noor-nav-page'; el.id='noorSearchPage';
    el.innerHTML=`<div class="noor-nav-page-head"><strong>نتائج البحث</strong><button type="button" class="noor-nav-close" data-noor-page-close="1" aria-label="رجوع"><i class="fa-solid fa-xmark"></i></button></div><div class="noor-nav-page-body"><form class="noor-search-box"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input id="noorSearchInput" type="search" aria-label="بحث عن المنتجات" placeholder="بحث عن المنتجات" maxlength="120" autocomplete="off" enterkeyhint="search"><button type="submit" class="noor-sp-submit">بحث</button></form><div class="noor-sp-layout"><aside class="noor-sp-filters" aria-label="تصفية النتائج"><label>القسم<select id="noorSearchCategory"></select></label><label>الترتيب<select id="noorSearchSort"><option value="">أفضل تطابق</option><option value="asc">الأقل سعراً</option><option value="desc">الأعلى سعراً</option></select></label></aside><div id="noorSearchResults" aria-live="polite"></div></div></div>`;
    document.body.appendChild(el);
    el.querySelector('form').addEventListener('submit',e=>{ e.preventDefault(); runSearch(el.querySelector('input').value); });
    el.querySelector('#noorSearchCategory').addEventListener('change',e=>{ state.category=e.target.value; renderResults(); });
    el.querySelector('#noorSearchSort').addEventListener('change',e=>{ state.sort=e.target.value; renderResults(); });
    el.addEventListener('click',e=>{ const result=e.target.closest('[data-sp-product]'); if(result) openMatch(result.dataset.spProduct,state.query,false); });
    return el;
  }
  function renderResults(){
    const el=document.getElementById('noorSearchPage'); if(!el?.classList.contains('open')) return;
    const all=matches(state.query), body=el.querySelector('#noorSearchResults'), select=el.querySelector('#noorSearchCategory');
    const categories=[...new Set(all.map(x=>x.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
    select.innerHTML='<option value="">كل الأقسام</option>'+categories.map(x=>`<option value="${noorAttr(x)}">${escapeHTML(x)}</option>`).join('');
    if(state.category&&!categories.includes(state.category)) state.category='';
    select.value=state.category; el.querySelector('#noorSearchSort').value=state.sort;
    const hits=all.filter(x=>!state.category||x.category===state.category);
    if(state.sort) hits.sort((a,b)=>state.sort==='asc'?a.price-b.price:b.price-a.price);
    const card=(item,best)=>`<button type="button" class="noor-search-tile${best?' noor-sp-best-card':''}" data-sp-product="${noorAttr(item.id)}">${image(item.image,'noor-sp-result-img')}<b>${escapeHTML(item.name)}</b><i>${noorNavMoney(item.price)}</i>${best&&!state.sort?'<small class="noor-sp-best-tag">أفضل نتيجة</small>':''}</button>`;
    const count=`<div class="noor-search-count">${hits.length.toLocaleString('ar-EG')} نتيجة عن «${escapeHTML(state.query)}»${noorProductsDone?'':' · جاري تحميل باقي المنتجات'}</div>`;
    if(!hits.length){ body.innerHTML=count+`<div class="noor-search-empty"><strong>${noorProductsDone?'مفيش منتج بالاسم ده':'بندور في المنتجات…'}</strong></div>`; return; }
    body.innerHTML=count+`<div class="noor-search-grid noor-sp-results-grid"><div class="noor-sp-result-first">${card(hits[0],true)}</div>${hits.length>1?'<h3 class="noor-sp-near-head">منتجات قريبة</h3>'+hits.slice(1).map(item=>card(item,false)).join(''):''}</div>`;
  }
  function runSearch(value){
    const q=String(value||'').trim().slice(0,120); if(!noorNormAr(q)) return;
    recAdd(q,matches(q)[0]); state.query=q; state.category=''; state.sort='';
    hidePanel(); input.value=''; clear.hidden=true; document.activeElement?.blur();
    const el=page(); el.querySelector('input').value=q; noorNavShowPage(el.id);
    el.querySelector('.noor-nav-page-body').scrollTop=0; renderResults(); noorCatsEnsureAll();
  }
  async function openMatch(id,q,remember){
    const item=noorSearchIndex().find(x=>String(x.id)===id);
    if(remember) recAdd(q,item);
    if(!products.some(p=>String(p.id)===id)) await noorFetchCartProduct(id);
    if(!noorCartProductById(id)){ toast('المنتج مش متاح دلوقتي','error'); return; }
    hidePanel(); input.value=''; clear.hidden=true; document.activeElement?.blur();
    noorNavClosePages(); noorNavSetActive('home'); window.openProduct(id);
  }
  window.noorSearchCatalogChanged=function(){ noorSearchCache={size:-1,items:[]}; renderPanel(); renderResults(); };
  input.maxLength=120;
  input.addEventListener('focus',showPanel);
  input.addEventListener('click',()=>{ if(panel.hidden) showPanel(); });
  input.addEventListener('input',showPanel);
  input.addEventListener('keydown',e=>{
    if(e.isComposing) return;
    if(e.key==='Enter'){ e.preventDefault(); runSearch(input.value); }
    if(e.key==='Escape'){ hidePanel(); input.blur(); }
  });
  clear.addEventListener('click',()=>{ input.value=''; input.focus(); showPanel(); });
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.spDel!==undefined){ recSave(recLoad().filter(r=>r.q!==b.dataset.spDel)); renderPanel(); }
    else if(b.dataset.spProduct) openMatch(b.dataset.spProduct,input.value,true);
    else if(b.dataset.spRecent||b.dataset.spRun) runSearch(b.dataset.spRecent||b.dataset.spRun);
  });
  document.addEventListener('pointerdown',e=>{ if(!wrap.contains(e.target)) hidePanel(); },true);
  const style=document.createElement('style'); style.id='noor-sp-styles';
  style.textContent=`
.noor-top-search:focus-within{z-index:3}
.noor-sp[hidden],.noor-sp-clear[hidden]{display:none!important}
.noor-sp-clear{border:0;background:transparent;font:22px/1 system-ui;color:#766a60;cursor:pointer;padding:0 4px}
.noor-sp{position:absolute;top:calc(100% + 5px);inset-inline:0;background:#fff;border:1px solid #e7e0da;border-radius:14px;box-shadow:0 18px 42px #261b193d;padding:12px;z-index:1200;max-height:min(62vh,520px);overflow:auto;text-align:start;overscroll-behavior:contain}
.noor-sp-head{font-size:14px;font-weight:900;color:var(--ink);margin:2px 2px 10px}
.noor-sp-chips{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
@media(max-width:850px){.noor-sp-chips{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:500px){.noor-sp-chips{grid-template-columns:minmax(0,1fr)}}
.noor-sp-chip{display:flex;align-items:center;background:#f6f2ed;border:1px solid #eee6dc;border-radius:10px;min-width:0}
.noor-sp-chip button{display:flex;align-items:center;gap:8px;border:0;background:transparent;padding:5px 8px;font-family:inherit;cursor:pointer;min-width:0}
.noor-sp-chip button:first-child{flex:1;text-align:start}
.noor-sp-chip b,.noor-sp-row b{font-size:13px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.noor-sp-thumb,.noor-sp-ic{width:36px;height:36px;border-radius:7px;object-fit:contain;background:#f6f2ed;flex:0 0 auto;display:block}
.noor-sp-ic{display:grid;place-items:center}
.noor-sp-chip .noor-sp-del{font:20px/1 system-ui;color:#786e63;min-width:40px;min-height:42px;justify-content:center}
.noor-sp-row{display:flex;align-items:center;gap:10px;width:100%;background:transparent;border:0;padding:7px 6px;cursor:pointer;font-family:inherit;text-align:start}
.noor-sp-row:hover,.noor-sp-chip button:hover{background:#ece6df}
.noor-sp-row-all{border-bottom:1px solid #eee6dc;margin-bottom:4px}
.noor-sp-empty{padding:12px 8px;font-size:13px;color:#655950;text-align:center}
body:has(#noorSearchPage.open) .noor-nav-bar{min-height:64px}
#noorSearchPage,#noorSearchPage .noor-nav-page-body{max-width:none;width:100%;box-sizing:border-box}
#noorSearchPage .noor-nav-page-body{padding:14px clamp(12px,2.8vw,44px) 32px}
#noorSearchPage .noor-search-box input{flex:1;min-width:0}
.noor-sp-submit{border:0;border-radius:8px;padding:6px 15px;background:var(--accent);color:#fff;font:inherit;cursor:pointer}
.noor-sp-layout{display:grid;grid-template-columns:1fr;gap:15px;align-items:start}
.noor-sp-filters{display:flex;gap:10px;padding:10px;border-radius:12px;background:#fff}
.noor-sp-filters label{display:flex;flex:1;flex-direction:column;gap:4px;min-width:0;font-size:12px;font-weight:800;color:var(--ink)}
.noor-sp-filters select{font:inherit;padding:7px;border:1px solid #e7dfd7;background:white;border-radius:8px;color:var(--ink);width:100%}
.noor-sp-results-grid{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
.noor-sp-result-first{grid-column:1/-1}
.noor-sp-result-first .noor-sp-best-card{position:relative;display:grid;grid-template-columns:92px minmax(0,1fr);grid-template-rows:auto auto;align-items:center;text-align:start;width:100%;padding:12px;background:#fff}
.noor-sp-best-card .noor-sp-result-img{grid-row:1/4;max-width:92px}
.noor-sp-best-tag{font-size:11px;color:var(--accent);font-weight:900}
.noor-sp-near-head{grid-column:1/-1;font-size:15px;margin:8px 0 0;color:var(--ink)}
.noor-search-tile .noor-sp-result-img{display:block;width:100%;aspect-ratio:1;object-fit:contain;background:#f8f4ef;border-radius:10px}
@media(min-width:900px){.noor-sp-layout{grid-template-columns:190px minmax(0,1fr);gap:20px}.noor-sp-filters{flex-direction:column}.noor-sp-results-grid{grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px}}
`;
  document.head.appendChild(style);
})();

(function noorStoreOffers(){
  const visibleOffers=new Map();
  let epoch=0;
  function available(product){return product&&product.active!==false&&product.hidden!==true;}
  const onlyIds=o=>Array.isArray(o?.productIds)?[...new Set(o.productIds.filter(id=>typeof id==='string'&&id.length>0&&id.length<=120&&!id.includes('/')))]:[];
  window.noorRememberStoreOffers=function(ads){
    visibleOffers.clear();
    ads.filter(a=>a.kind==='offerCollection'&&a.active===true&&onlyIds(a).length).forEach(a=>visibleOffers.set(a.id,a));
    const el=document.getElementById('noorOfferPage');
    if(el?.classList.contains('open')&&!visibleOffers.has(el.dataset.offerId)){
      ++epoch;noorNavClosePages();toast('العرض لم يعد متاحًا','error');
    }
  };
  function page(){
    let el=document.getElementById('noorOfferPage');if(el)return el;
    el=document.createElement('section');el.className='noor-nav-page';el.id='noorOfferPage';
    el.innerHTML='<div class="noor-nav-page-head"><strong id="noorOfferPageTitle"></strong><button type="button" class="noor-nav-close" data-noor-page-close="1" aria-label="رجوع"><i class="fa-solid fa-xmark"></i></button></div><div class="noor-nav-page-body" id="noorOfferPageBody"></div>';
    document.body.append(el);return el;
  }
  async function open(id){
    if(window.__noorGateLocked||!customer?.id||!storeIsOpen)return;
    const offer=visibleOffers.get(id);if(!offer)return;
    const el=page(), body=el.querySelector('#noorOfferPageBody'), current=++epoch;
    el.dataset.offerId=id;el.querySelector('#noorOfferPageTitle').textContent=offer.title||'مجموعة عروض';
    body.textContent='جاري تحميل منتجات المجموعة…';noorNavShowPage(el.id);
    const picked=onlyIds(offer), output=[];let failed=false;
    for(let i=0;i<picked.length;i+=12){
      const items=await Promise.all(picked.slice(i,i+12).map(async key=>{
        const found=products.find(p=>p.id===key);
        if(found)return available(found)?normalizeProduct(found):null;
        try{
          const snap=await getDoc(doc(db,'products',key));
          if(!snap.exists()||!available(snap.data()))return null;
          const raw=snap.data(), basePrice=Number(raw.price||0);
          const item=normalizeProduct({...raw,id:snap.id,basePrice,price:noorMarkupPrice(basePrice)});
          noorCartExtraStore().set(key,item);return item;
        }catch(_){failed=true;return null;}
      }));
      if(current!==epoch||!el.classList.contains('open')||!visibleOffers.has(id))return;
      output.push(...items.filter(Boolean));
    }
    const live=visibleOffers.get(id);
    if(JSON.stringify(onlyIds(live))!==JSON.stringify(picked)){open(id);return;}
    el.querySelector('#noorOfferPageTitle').textContent=live.title||'مجموعة عروض';
    body.replaceChildren();
    if(output.length){
      const grid=document.createElement('div');grid.className='noor-search-grid';
      for(const item of output){
        const tile=document.createElement('button');tile.type='button';tile.className='noor-search-tile';tile.dataset.noorProdtile=item.id;
        const src=String(noorProductThumbUrl(item.id)||item.imageThumb||item.image||'');
        if(/^(https?:\/\/|data:image\/|\.\.?\/|\/|products\/(?:thumbs|full)\/)/i.test(src)){const img=document.createElement('img');img.src=src;img.alt='';img.loading='lazy';tile.append(img);}
        const name=document.createElement('b');name.textContent=item.name;
        const amount=document.createElement('i');const dpT=noorDiscountedPrice(item.id,item.price);
        if(dpT){amount.textContent=noorNavMoney(dpT.price);const oldT=document.createElement('s');oldT.style.cssText='opacity:.65;margin-inline-start:6px;font-size:.85em';oldT.textContent=noorNavMoney(dpT.old);amount.append(' ',oldT);}else{amount.textContent=noorNavMoney(item.price);}
        tile.append(name,amount);grid.append(tile);
      }
      body.append(grid);
    }
    if(failed||!output.length){
      const note=document.createElement('p');note.textContent=failed?'تعذّر تحميل بعض المنتجات.':'مفيش منتجات متاحة في المجموعة دلوقتي.';body.append(note);
      if(failed){const retry=document.createElement('button');retry.type='button';retry.className='primary-btn';retry.textContent='إعادة المحاولة';retry.onclick=()=>open(id);body.append(retry);}
    }
  }
  document.addEventListener('click',e=>{
    const ad=e.target.closest?.('[data-noor-offer]');if(!ad)return;
    e.preventDefault();open(ad.dataset.noorOffer);
  });
  window.noorOfferDiscountMap=function(){ const m={}; try{ visibleOffers.forEach(function(o){ const t=String(o.discountType||''); const v=Number(o.discountValue||0); if(!(v>0)) return; if(t!=='percent'&&t!=='fixed') return; onlyIds(o).forEach(function(id){ m[String(id)]={type:t,value:v}; }); }); }catch(_){ } return m; };
  const styles=document.createElement('style');styles.textContent=`#noorOfferPage,#noorOfferPage .noor-nav-page-body{max-width:none;width:100%;box-sizing:border-box}#noorOfferPage .noor-search-grid{grid-template-columns:repeat(2,minmax(0,1fr))}@media(min-width:760px){#noorOfferPage .noor-search-grid{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}}body:has(#noorOfferPage.open) .noor-nav-bar{min-height:64px}.noor-offer-ad--cover .ad-poster-link{display:block;width:100%;height:100%}.noor-offer-ad--cover .ad-image{position:absolute;inset:0;width:100%;height:100%}
.noor-offer-ad .ad-content h3{color:#fff!important;overflow-wrap:anywhere}.noor-offer-ad .ad-content small{color:#ffe2b7!important}.noor-offer-ad .ad-content .ad-btn{color:#fff!important}`;document.head.append(styles);
})();

// متابعة حالة الدفع من Firestore عند العودة من بوابة الدفع؛ لا نعتمد على redirect وحده.
try { noorWatchGatewayReturn(); } catch(e) { console.warn("Gateway return handler:",e); }


/* ===== ترقية بصرية وحركية «نور دافئ» v230: ظهور عند التمرير + ظل الهيدر =====
   حركات transform/opacity فقط، بدون مكتبات، وتحترم prefers-reduced-motion.
   لا تلمس منطق الطلب/السلة/Firebase ولا بوابة الدخول. */
(function(){
  try{
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ظل الهيدر عند التمرير */
    var navbar = document.querySelector(".navbar");
    if(navbar){
      var ticking = false;
      var onScroll = function(){
        if(ticking) return;
        ticking = true;
        requestAnimationFrame(function(){
          navbar.classList.toggle("noor-scrolled", window.scrollY > 24);
          ticking = false;
        });
      };
      window.addEventListener("scroll", onScroll, {passive:true});
      onScroll();
    }

    if(reduceMotion || !("IntersectionObserver" in window)) return;
    document.documentElement.classList.add("noor-motion");

    var SELECTOR = ".section-head,.ad-card,.shop-info-card,.closing-panel,.image-quote-card,.application-card,.track-card,.shop-mini-head";
    var observer = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if(entry.isIntersecting){
          entry.target.classList.add("noor-inview");
          observer.unobserve(entry.target);
        }
      });
    }, {threshold:0.12, rootMargin:"0px 0px -40px 0px"});

    var register = function(root){
      (root || document).querySelectorAll(SELECTOR).forEach(function(el){
        if(el.dataset.noorReveal) return;
        el.dataset.noorReveal = "1";
        el.classList.add("noor-reveal");
        observer.observe(el);
      });
    };
    register(document);

    /* عناصر تُبنى لاحقًا من Firebase (إعلانات/أقسام) تدخل نفس الحركة */
    var pendingRoots = [];
    new MutationObserver(function(recs){
      recs.forEach(function(r){ r.addedNodes.forEach(function(n){ if(n&&n.nodeType===1) pendingRoots.push(n); }); });
      if(pendingRoots.length===0 || pendingRoots.__scheduled) return;
      pendingRoots.__scheduled = true;
      requestAnimationFrame(function(){
        var roots = pendingRoots; pendingRoots = [];
        roots.forEach(function(root){
          if(root.matches && root.matches(SELECTOR) && !root.dataset.noorReveal){
            root.dataset.noorReveal = "1"; root.classList.add("noor-reveal"); observer.observe(root);
          }
          register(root);
        });
      });
    }).observe(document.body, {childList:true, subtree:true});
  }catch(e){ /* الحركة تحسين بصري فقط؛ أي خطأ هنا لا يجب أن يعطّل المتجر */ }
})();


/* ===== جولة تفاصيل v231: لمسات واجهة ووصول آمنة =====
   لا تلمس منطق الطلب/الدفع/Firebase ولا بوابة الدخول؛ تحسينات DOM دفاعية فقط. */
(function(){
  try{
    var $=function(s,r){return (r||document).querySelector(s)};
    var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
    var reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* رابط تخطي للمحتوى */
    var skip=document.createElement("a");skip.className="noor-skip-link";skip.href="#productsSection";skip.textContent="تخطي إلى المنتجات";
    document.body.insertBefore(skip,document.body.firstChild);

    /* شريط تقدم التمرير + زر العودة للأعلى */
    var bar=document.createElement("div");bar.className="noor-scroll-progress";bar.setAttribute("aria-hidden","true");document.body.appendChild(bar);
    var top=document.createElement("button");top.type="button";top.className="noor-backtop";top.innerHTML="↑";
    top.setAttribute("aria-label","العودة إلى أعلى الصفحة");top.title="العودة للأعلى";
    top.addEventListener("click",function(){window.scrollTo({top:0,behavior:reduce?"auto":"smooth"})});
    document.body.appendChild(top);
    var ticking=false;
    window.addEventListener("scroll",function(){
      if(ticking)return;ticking=true;
      requestAnimationFrame(function(){
        ticking=false;
        var max=document.documentElement.scrollHeight-innerHeight;
        bar.style.width=(max>0?Math.min(100,scrollY/max*100):0)+"%";
        top.classList.toggle("show",scrollY>700);
      });
    },{passive:true});

    /* بحث: زر مسح + اختصار / + Escape */
    var search=$("#searchInput");
    if(search){
      var clear=document.createElement("button");clear.type="button";clear.className="noor-search-clear";clear.textContent="✕";
      clear.setAttribute("aria-label","مسح البحث");clear.title="مسح البحث";clear.hidden=true;
      search.parentNode.appendChild(clear);
      var syncClear=function(){clear.hidden=!search.value};
      search.addEventListener("input",syncClear);syncClear();
      clear.addEventListener("click",function(){search.value="";syncClear();search.dispatchEvent(new Event("input",{bubbles:true}));search.focus()});
      document.addEventListener("keydown",function(e){
        var t=e.target,typing=t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable);
        if(e.key==="/"&&!typing){e.preventDefault();search.scrollIntoView({behavior:reduce?"auto":"smooth",block:"center"});search.focus()}
        if(e.key==="Escape"&&t===search&&search.value){search.value="";syncClear();search.dispatchEvent(new Event("input",{bubbles:true}))}
      });
    }

    /* زر مسح كل الفلاتر + تنبيه نطاق السعر */
    var toolbar=$(".shop-toolbar"),minP=$("#minPriceFilter"),maxP=$("#maxPriceFilter"),sort=$("#sortProducts");
    if(toolbar&&!$(".noor-clear-filters",toolbar)){
      var cf=document.createElement("button");cf.type="button";cf.className="noor-clear-filters";cf.textContent="مسح الفلاتر";
      cf.title="إعادة البحث والترتيب والأسعار والتصنيف للوضع الافتراضي";
      cf.addEventListener("click",function(){
        if(search){search.value="";search.dispatchEvent(new Event("input",{bubbles:true}))}
        if(minP)minP.value="";if(maxP)maxP.value="";if(sort)sort.value="popular";
        var all=$('#categories .category');if(all)all.click();
        else if(window.filterProducts)window.filterProducts();
        validatePrices();
      });
      toolbar.appendChild(cf);
    }
    var hint=null;
    function validatePrices(){
      if(!minP||!maxP)return;
      var a=parseFloat(minP.value),b=parseFloat(maxP.value),bad=isFinite(a)&&isFinite(b)&&a>b;
      minP.classList.toggle("noor-invalid",bad);maxP.classList.toggle("noor-invalid",bad);
      minP.setAttribute("aria-invalid",bad?"true":"false");maxP.setAttribute("aria-invalid",bad?"true":"false");
      if(bad&&!hint){hint=document.createElement("div");hint.className="noor-field-hint";hint.setAttribute("role","alert");
        hint.textContent="أقل سعر أكبر من أعلى سعر — راجع الأرقام عشان تظهر نتائج.";toolbar&&toolbar.appendChild(hint)}
      if(!bad&&hint){hint.remove();hint=null}
    }
    if(minP)minP.addEventListener("input",validatePrices);
    if(maxP)maxP.addEventListener("input",validatePrices);

    /* عدّاد أحرف للحقول ذات الحد الأقصى */
    $$("textarea[maxlength],input[maxlength]").forEach(function(el){
      if(el.type==="file"||el.dataset.noorCounted)return;el.dataset.noorCounted="1";
      var c=document.createElement("span");c.className="noor-char-count";c.setAttribute("aria-hidden","true");c.setAttribute("dir","ltr");
      el.insertAdjacentElement("afterend",c);
      var upd=function(){c.textContent=el.value.length+" / "+el.maxLength};
      el.addEventListener("input",upd);upd();
    });

    /* هواتف: تلميح وتنظيف مسافات عند الخروج دون تغيير المنطق */
    $$('input[type="tel"]').forEach(function(el){
      el.title=el.title||"اكتب رقم موبايل صحيح لاستلام الطلب والتواصل";
      el.addEventListener("blur",function(){el.value=el.value.replace(/[\s-]/g,"")});
    });

    /* أزرار أيقونية بلا اسم: اسم من العنوان أو الأيقونة */
    $$("button").forEach(function(b){
      if(!b.getAttribute("type"))b.type="button";
      if(!b.getAttribute("aria-label")&&!b.textContent.trim()&&b.title)b.setAttribute("aria-label",b.title);
    });

    /* روابط خارجية آمنة + صور كسولة غير الأساسية */
    $$('a[target="_blank"]').forEach(function(a){a.rel="noopener noreferrer"});
    $$("img").forEach(function(img){
      img.decoding="async";
      if(img.id!=="storeLogo"&&!img.getAttribute("loading"))img.loading="lazy";
    });

    /* تصنيفات: aria-pressed متزامن */
    var syncCats=function(){$$("#categories .category").forEach(function(c){
      c.setAttribute("aria-pressed",c.classList.contains("active")?"true":"false")})};
    document.addEventListener("click",function(e){
      if(e.target.closest&&e.target.closest("#categories .category"))setTimeout(syncCats,30);
      var fav=e.target.closest&&e.target.closest(".product-action");
      if(fav)setTimeout(function(){fav.setAttribute("aria-pressed",fav.classList.contains("liked")?"true":"false")},30);
      var star=e.target.closest&&e.target.closest(".review-stars button");
      if(star){var val=+star.dataset.rating||0;
        $$(".review-stars button").forEach(function(s){s.setAttribute("aria-pressed",(+s.dataset.rating||0)<=val?"true":"false")})}
    });
    syncCats();
    $$(".review-stars button").forEach(function(s){
      s.setAttribute("aria-label","تقييم "+s.dataset.rating+" من 5");s.setAttribute("aria-pressed","false");s.title=s.getAttribute("aria-label")});

    /* منطقة السحب للتسعير بالصورة */
    var drop=$(".image-quote-drop");
    if(drop){
      ["dragenter","dragover"].forEach(function(ev){drop.addEventListener(ev,function(){drop.classList.add("noor-dragover")})});
      ["dragleave","drop"].forEach(function(ev){drop.addEventListener(ev,function(){drop.classList.remove("noor-dragover")})});
    }

    /* نسخ رقم التحويل بالضغط */
    var tn=$("#cartTransferNumber");
    if(tn){tn.title="اضغط لنسخ الرقم";tn.setAttribute("role","button");tn.tabIndex=0;
      var copyNum=function(){var v=tn.textContent.trim();if(v&&v!=="—"&&navigator.clipboard)navigator.clipboard.writeText(v).catch(function(){})};
      tn.addEventListener("click",copyNum);
      tn.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();copyNum()}});
    }

    /* رسالة كود الخصم: لون نجاح/خطأ حسب النص */
    var dm=$("#discountMessage");
    if(dm)new MutationObserver(function(){
      var t=dm.textContent||"";
      dm.classList.toggle("noor-ok",/تم|نجاح|خصم/.test(t)&&!/غير|خطأ|منتهي/.test(t));
      dm.classList.toggle("noor-bad",/غير|خطأ|منتهي|لا يوجد/.test(t));
    }).observe(dm,{childList:true,characterData:true,subtree:true});

    /* شارات: نبضة عند تغيّر العدد + إعلان قارئ شاشة للسلة */
    var announcer=document.createElement("div");announcer.className="noor-visually-hidden";
    announcer.setAttribute("aria-live","polite");document.body.appendChild(announcer);
    ["cartCount","favoriteCount","notificationCount"].forEach(function(id){
      var el=document.getElementById(id);if(!el)return;var last=el.textContent;
      new MutationObserver(function(){
        if(el.textContent===last)return;last=el.textContent;
        el.classList.remove("noor-pop");void el.offsetWidth;el.classList.add("noor-pop");
        if(id==="cartCount")announcer.textContent="عدد منتجات السلة الآن "+last;
      }).observe(el,{childList:true,characterData:true,subtree:true});
    });

    /* فوتر: عناصر قابلة للنقر بلوحة المفاتيح */
    $$("footer li[onclick]").forEach(function(li){
      li.tabIndex=0;li.setAttribute("role","button");
      li.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();li.click()}});
    });

    /* عناصر ديناميكية: أسماء لأزرار الكمية ونقاط المعرض وصور فك تشفير */
    var enhanceDynamic=function(root){
      $$(".cart-item-controls button,.product-quick-qty button",root).forEach(function(b){
        if(b.getAttribute("aria-label"))return;
        var t=b.textContent.trim();
        if(t==="+"||t==="＋")b.setAttribute("aria-label","زيادة الكمية");
        else if(t==="-"||t==="−"||t==="–")b.setAttribute("aria-label","تقليل الكمية");
        else if(!t)b.setAttribute("aria-label","حذف من السلة");
      });
      $$(".gallery-dot",root).forEach(function(d,i){d.setAttribute("aria-label","الصورة رقم "+(i+1))});
      $$("img",root).forEach(function(img){img.decoding="async"});
      $$('a[target="_blank"]',root).forEach(function(a){a.rel="noopener noreferrer"});
    };
    enhanceDynamic(document);
    var pendingRoots=[];
    new MutationObserver(function(recs){
      var catsTouched=false;
      recs.forEach(function(r){
        if(r.target&&r.target.id==="categories"){catsTouched=true;pendingRoots.__cats=true;}
        r.addedNodes.forEach(function(n){ if(n&&n.nodeType===1)pendingRoots.push(n); });
      });
      if(!pendingRoots.length&&!catsTouched)return;
      if(pendingRoots.__scheduled)return;pendingRoots.__scheduled=true;
      requestAnimationFrame(function(){
        var roots=pendingRoots;pendingRoots=[];
        roots.forEach(function(root){enhanceDynamic(root);});
        if(catsTouched||roots.__cats)syncCats();
      });
    }).observe(document.body,{childList:true,subtree:true});
  }catch(e){/* لمسات واجهة فقط؛ لا تعطل المتجر أبدًا */}
})();



/* ===== نظام 2026: بحث واكتشاف وPWA وقياس آمن =====
   إضافات دفاعية فقط: لا تغيّر الأسعار أو الطلب أو الدفع أو بوابة الدخول أو الدردشة. */
(function noorSystem2026(){
  try{
    const idle=fn=>{ if(window.scheduler&&scheduler.postTask)scheduler.postTask(fn,{priority:"background"}).catch(()=>fn());
      else if(window.requestIdleCallback)requestIdleCallback(fn,{timeout:2500}); else setTimeout(fn,300); };
    window.noorYieldToMain=async function(){
      if(window.scheduler&&scheduler.yield)return scheduler.yield();
      return new Promise(resolve=>setTimeout(resolve,0));
    };
    const search=document.getElementById("searchInput");
    const list=document.getElementById("noorSearchSuggestions");
    const recent=document.getElementById("noorRecentSearches");
    const recentKey="noor-recent-searches-v1";
    const readRecent=()=>{try{const v=JSON.parse(localStorage.getItem(recentKey)||"[]");return Array.isArray(v)?v.slice(0,5):[]}catch(_){return[]}};
    const renderRecent=()=>{
      if(!recent||!search)return;
      const items=readRecent().filter(Boolean);
      recent.hidden=!items.length;
      recent.innerHTML="";
      items.forEach(term=>{
        const b=document.createElement("button");b.type="button";b.textContent=term;
        b.setAttribute("aria-label","ابحث عن "+term);
        b.addEventListener("click",()=>{search.value=term;search.dispatchEvent(new Event("input",{bubbles:true}));search.focus();});
        recent.appendChild(b);
      });
    };
    const remember=()=>{
      if(!search)return;
      const term=search.value.trim().replace(/\s+/g," ").slice(0,80);
      if(term.length<2)return;
      try{localStorage.setItem(recentKey,JSON.stringify([term,...readRecent().filter(x=>x!==term)].slice(0,5)));}catch(_){}
      renderRecent();
      try{noorTrack("search",{search_term_length:term.length,results_count:Array.isArray(filteredProducts)?filteredProducts.length:0});}catch(_){}
    };
    if(search){
      search.addEventListener("change",remember);
      search.addEventListener("keydown",e=>{if(e.key==="Enter")remember();});
      renderRecent();
      const shared=new URLSearchParams(location.search).get("q")||new URLSearchParams(location.search).get("text")||"";
      if(shared&&!search.value){search.value=shared.slice(0,80);setTimeout(()=>search.dispatchEvent(new Event("input",{bubbles:true})),600);}
    }
    const fillSuggestions=()=>{
      if(!list||typeof products==="undefined"||!Array.isArray(products)||!products.length)return;
      const values=new Set();
      products.slice(0,300).forEach(p=>{if(p&&p.name)values.add(String(p.name).slice(0,80));if(p&&p.category)values.add(String(p.category).slice(0,80));});
      ["كنكة قهوة","حلل","صواني","لمبات","تجهيز عرايس","أدوات مطبخ"].forEach(v=>values.add(v));
      list.innerHTML="";
      [...values].slice(0,160).forEach(v=>{const o=document.createElement("option");o.value=v;list.appendChild(o);});
    };
    idle(fillSuggestions);
    const count=document.getElementById("productsCount");
    if(count)new MutationObserver(()=>idle(fillSuggestions)).observe(count,{childList:true,characterData:true,subtree:true});

    const banner=document.createElement("div");
    banner.className="noor-offline-banner";banner.setAttribute("role","status");banner.setAttribute("aria-live","polite");
    banner.textContent="إنت أوفلاين دلوقتي — تقدر تتصفح آخر منتجات محفوظة، والطلب هيكمل لما النت يرجع.";
    banner.hidden=navigator.onLine!==false;document.body.appendChild(banner);
    window.addEventListener("offline",()=>{banner.hidden=false;try{noorTrack("offline_mode",{});}catch(_){}});
    window.addEventListener("online",()=>{banner.hidden=true;try{noorTrack("online_restored",{});}catch(_){}});

    document.addEventListener("click",e=>{
      const cat=e.target.closest&&e.target.closest("#categories .category");
      if(cat)try{noorTrack("select_category",{category_length:String(cat.textContent||"").trim().length});}catch(_){}
    },{passive:true});
  }catch(_){/* تحسينات 2026 لا تعطّل المتجر أبدًا */}
})();
