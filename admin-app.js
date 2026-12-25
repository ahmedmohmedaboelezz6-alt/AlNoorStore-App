

import {
    initializeApp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";

import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";

import {
    getCountFromServer,
    getFirestore,
    initializeFirestore,
    persistentLocalCache,
    persistentMultipleTabManager,
    getDoc,
    getDocs,
    getDocsFromServer,
    runTransaction,
    writeBatch,
    where,
    limit,
    collection as firestoreCollection,
    doc as firestoreDoc,
    addDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    query,
    orderBy,
    startAfter,
    serverTimestamp,
    collectionGroup
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";


/* =========================================================
   ضع Firebase Config الكامل لمشروعك هنا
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

const app =
    initializeApp(firebaseConfig);

// ذاكرة محلية دائمة: تسرّع فتح اللوحة مرة أخرى وتعرض آخر بيانات محفوظة
// فورًا ثم تزامن التغييرات الجديدة من Firebase في الخلفية.
let db;
try {
    /* v366: قناة البث العادية بتتعلق على شبكات كتير فمستمعات اللوحة
       ما يوصلها أي لقطة ولا خطأ، وقائمة الدردشة تفضل «جاري تحميل»
       للأبد. المتجر بيفرض long-polling من زمان لنفس السبب؛ اللوحة
       كمان، مع نفس الكاش المحلي. */
    db = initializeFirestore(app, {
        localCache: persistentLocalCache({
            tabManager: persistentMultipleTabManager()
        }),
        experimentalForceLongPolling: true
    });
} catch (cacheError) {
    console.warn("Persistent cache unavailable; using long-polling Firestore.", cacheError);
    try {
        db = initializeFirestore(app, { experimentalForceLongPolling: true });
    } catch (_) {
        db = getFirestore(app);
    }
}

const noorAdminChatStorage = getStorage(app);
/* v415: auth من بدري عشان تحميل اللوحة يستنى الجلسة والتسجيل،
   بدل ما المستمعات تبدأ قبل الدخول وتفضل صفر/جاري التحميل. */
const auth = getAuth(app);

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

/* ================= MULTI-STORE ADMIN ISOLATION ================= */
const adminUrlParams = new URLSearchParams(location.search);
const isDedicatedStoreAdmin = adminUrlParams.get("storeAdmin") === "1";
const hasAdminStoreRoute = adminUrlParams.has("store") || adminUrlParams.has("storeId") || adminUrlParams.has("store_id");
// The main dashboard keeps the legacy root collections. A dedicated store-admin
// page must always receive an explicit tenant ID; it must never silently fall
// back to the Noor main store if the query string is missing or malformed.
const requestedAdminStoreId = String(adminUrlParams.get("store") || adminUrlParams.get("storeId") || adminUrlParams.get("store_id") || (isDedicatedStoreAdmin ? "" : "main")).trim();
const activeAdminStoreId = isDedicatedStoreAdmin
    ? (hasAdminStoreRoute && /^[A-Za-z0-9_-]{1,150}$/.test(requestedAdminStoreId) && requestedAdminStoreId !== "main" ? requestedAdminStoreId : "invalid")
    : (requestedAdminStoreId === "main" ? "main" : (/^[A-Za-z0-9_-]{1,150}$/.test(requestedAdminStoreId) ? requestedAdminStoreId : "invalid"));
function collection(database, ...segments){
    if(database !== db || activeAdminStoreId === "main") return firestoreCollection(database, ...segments);
    const tenantId = activeAdminStoreId === "invalid" ? "__invalid_store_route__" : activeAdminStoreId;
    return firestoreCollection(database, "stores", tenantId, ...segments);
}
function doc(databaseOrCollection, ...segments){
    if(databaseOrCollection !== db || activeAdminStoreId === "main") return firestoreDoc(databaseOrCollection, ...segments);
    const tenantId = activeAdminStoreId === "invalid" ? "__invalid_store_route__" : activeAdminStoreId;
    return firestoreDoc(databaseOrCollection, "stores", tenantId, ...segments);
}

/* ===== إشعارات فورية: بعد حفظ رسالة/إعلان ننادي Worker على Cloudflare
   برقم المستند بس (من غير مفاتيح) فيبعت Push في ثواني، وجدولة GitHub
   احتياطي لو الـWorker مش منشور أو وقع. ===== */
const NOOR_INSTANT_PUSH_URL="https://alnoor-push.ahmedmohmedaboelezz6.workers.dev/notify";
function noorInstantNotify(kind,id,storeId,attempt){
    /* v359: ما نسيبش الإرسال يفشل بصمت. لو الـWorker رد إن المستند
       لسه مش باين أو مفيش توكنات لسه، نعيد المحاولة كذا مرة بفواصل
       متزايدة، وجدولة GitHub تفضل احتياطي أخير. */
    try{
        if(!id||activeAdminStoreId==="invalid")return Promise.resolve(null);
        const tries=Number(attempt||0);
        /* v366: نرجّع نتيجة أول محاولة للي نادى، عشان الإدارة تشوف
           الإشعار اتبعت لكام جهاز فعلًا بدل «تم» صامتة والرسالة
           ما توصلش حد. إعادة المحاولة في الخلفية زي ما هي. */
        /* v367: مهلة صريحة ورد الـWorker يرجع بحالته، عشان اللوحة تقول
           السبب الحقيقي (مفيش توكنات/محجوز/خطأ HTTP/CORS) بدل «بيتحاول». */
        const noorPushCtl=(typeof AbortController!=="undefined")?new AbortController():null;
        /* v400: ١٥ ثانية كانت بتقطع النداء والـWorker لسه بيجهز (OAuth+استعلامات)، فالإشعار يضيع بصمت. */
        const noorPushTimer=noorPushCtl?setTimeout(()=>{try{noorPushCtl.abort();}catch(_){}},40000):null;
        /* v369: text/plain يخلي الطلب simple من غير preflight OPTIONS،
           فلو CORS الـWorker المنشور اتكسر في تعديل، النداء يوصل برضه.
           وkeepalive مع AbortSignal كان بيوقع fetch في متصفحات. */
        const noorPushBody=JSON.stringify({kind:kind==="chat"?"chat":"notification",id:String(id),storeId:String(storeId||activeAdminStoreId||"main")});
        return fetch(NOOR_INSTANT_PUSH_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},signal:noorPushCtl?noorPushCtl.signal:undefined,
            body:noorPushBody})
        .then(async r=>{if(noorPushTimer)clearTimeout(noorPushTimer);const res=await r.json().catch(()=>({}));return Object.assign({_http:r.status},res);}).then(res=>{
            const sent=Number(res&&res.sent||0)>0;
            /* v360: نجاح جزئي مش «خلص»: اللي فشل يتعاد له لوحده */
            const done=(sent&&Number(res&&res.failed||0)===0)||(res&&res.skipped==="already sent");
            /* v370: 429 حصة خلصت — محاولة واحدة بعد ١٠ دقائق بس،
               وغير كده ٤ محاولات متباعدة بدل ٧ بتحرق قراءات. */
            if(res&&(res.quota||res._http===429)){ if(tries===0)setTimeout(()=>noorInstantNotify(kind,id,storeId,99),600000); }
            else if(!done&&tries<4)
                setTimeout(()=>noorInstantNotify(kind,id,storeId,tries+1),[3000,15000,60000,180000][tries]);
            return res;
        }).catch(async err=>{
            if(noorPushTimer)clearTimeout(noorPushTimer);
            /* v369: Failed to fetch ممكن يكون رد من غير CORS (خطأ داخلي
               في الـWorker) — الطلب نفسه ممكن يكون وصل أو لا. نعيد
               الإرسال no-cors: الـWorker بيشتغل ويبعت حتى لو الرد
               opaque ومش عارفين نقرأ عدد الأجهزة، ومنع التكرار عنده. */
            try{await fetch(NOOR_INSTANT_PUSH_URL,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:noorPushBody});
                if(tries<4)setTimeout(()=>noorInstantNotify(kind,id,storeId,tries+1),[15000,60000,180000,180000][tries]);
                return {opaque:true};
            }catch(_){}
            if(tries<4)setTimeout(()=>noorInstantNotify(kind,id,storeId,tries+1),[3000,15000,60000,180000][tries]);
            return {error:String(err?.name||"fetch")+" "+String(err?.message||err||"")};
        });
    }catch(_){ return Promise.resolve(null); }
}
/* إشعار Push فوري موحّد: أي إعلان/رسالة لعميل معين يتحفظ مستند إشعار
   (للكل أو للعميل ده بس) وننادي الـWorker على طول، وجدولة GitHub احتياطي.
   collection() هنا معزولة بالمتجر الحالي، فبيشتغل في الرئيسي وكل مستقل. */
async function noorPushDoc(payload){
    const ref=await noorAddNotificationDoc(collection(db,"notifications"),Object.assign(
        {read:false,readByCustomer:false,createdBy:"admin",
         storeId:String(activeAdminStoreId||"main"),createdAt:serverTimestamp(),
         createdAtMs:Date.now(),sound:"notification-sound.wav"},
        payload||{}),String(activeAdminStoreId||"main"));
    /* v426: نتيجة الـWorker لازم ترجع للي نادى، وإلا مسارات
       (إعادة إرسال/إعلان/شات الإدارة) تقول «تم الإرسال» من غير
       عدد أجهزة ولا سبب، وأحمد ما يعرفش وصل ولا وقف ليه. */
    ref.pushResult=await noorInstantNotify("notification",ref.id);
    return ref;
}
async function noorPushToCustomer(customerId,title,message,type,extra){
    if(!customerId)return null;
    try{
        return await noorPushDoc(Object.assign(
            {target:"customer",targetId:customerId,customerId:customerId,
             title:title||"إشعار جديد",message:String(message||"").slice(0,300),
             type:type||"general"},extra||{}));
    }catch(e){console.warn("Customer push notification",e);return null;}
}
async function noorPushToAll(title,message,type,extra){
    try{
        return await noorPushDoc(Object.assign(
            {target:"all",targetId:null,customerId:null,
             title:title||"إشعار جديد",message:String(message||"").slice(0,300),
             type:type||"general"},extra||{}));
    }catch(e){console.warn("All push notification",e);return null;}
}
/* v400: اللوحة كانت بتقول «تم الإرسال» من غير ما تستنى نتيجة
   الـWorker، فأحمد ما يعرفش وصل لكام جهاز ولا وقف ليه. دلوقتي
   نتيجة الإرسال الحقيقية بتتقال زي ما هي. */
function noorPushResultText(res){
    if(!res)return "اتحفظ الإشعار، ونتيجة الإرسال لبره التليفون لسه مش مؤكدة";
    if(res.quota||res._http===429)return "اتحفظ الإشعار، بس حصة Firestore خلصت النهارده فمش هيوصل بره التليفون غير لما تتجدد";
    const sent=Number(res.sent||0), failed=Number(res.failed||0);
    if(sent>0)return "وصل الإشعار بره التليفون لـ "+sent+" جهاز 🔔"+(failed?" (وفشل "+failed+" وهيتعاد لهم)":"");
    if(res.skipped==="no tokens yet")return "اتحفظ الإشعار بس ما وصلش بره: مفيش أجهزة مسجلة إشعارات في المتجر ده لسه";
    if(res.skipped==="claimed")return "الإشعار بيتبعت دلوقتي وبيتعاد تلقائيًا لحد ما يوصل";
    if(res.skipped==="already sent")return "الإشعار ده اتبعت قبل كده";
    if(failed>0)return "اتحفظ الإشعار بس ما وصلش بره لأي جهاز (فشل "+failed+") وبيتعاد تلقائيًا";
    if(res.skipped==="old"||res.skipped==="empty")return "اتحفظ الإشعار بس مرسِل الإشعارات رفضه ("+res.skipped+")";
    if(res.opaque)return "اتحفظ الإشعار واتنادى مرسِل الإشعارات، وعدد الأجهزة مش باين من الرد";
    if(res.error)return "اتحفظ الإشعار بس مرسِل الإشعارات ما ردش ("+String(res.error).slice(0,80)+") وبيتعاد تلقائيًا";
    return "اتحفظ الإشعار، ولسه بيتحاول يتبعت بره التليفون";
}
/* v409: رسالة «تعذر إرسال الإشعار، راجع اتصال Firebase» كانت بتخفي
   السبب الحقيقي وبتتكرر من غير إصلاح. الإرسال دلوقتي يتأكد إن فيه
   جلسة إدارة حقيقية (مش زائر مجهول)، يسجّل الحساب في admins/staff
   للمتجر المستهدف قبل الكتابة، يجدد التوكن ويعيد مرة عند رفض
   الصلاحية، وبعدين يجرب أشكال أبسط لو القواعد رفضت حقول اختيارية.
   والخطأ اللي يفضل يظهر بنصه وكوده بدل رسالة عامة. */
function noorNotificationErrorText(error){
    const code=String((error&&error.code)||"");
    if(code==="noor/anonymous-admin"||code==="unauthenticated")
        return "الإشعار ما اتبعتش: مفيش جلسة للوحة. اقفل اللوحة وافتحها تاني";
    if(code==="permission-denied")
        return "الإشعار ما اتبعتش: قواعد Firebase رافضة تسجيل اللوحة إدارة في المتجر ده (permission-denied)";
    if(code==="resource-exhausted")
        return "الإشعار ما اتبعتش: حصة Firestore خلصت النهارده، هيشتغل لما تتجدد (resource-exhausted)";
    if(code==="unavailable"||code==="deadline-exceeded")
        return "الإشعار ما اتبعتش: الاتصال بـFirebase وقع. جرّب تاني ("+code+")";
    if(code==="invalid-argument")
        return "الإشعار ما اتبعتش: بيانات الإشعار اترفضت (invalid-argument)";
    return "تعذر إرسال الإشعار"+(code?" ("+code+")":"")+"، راجع اتصال Firebase";
}
async function noorWaitAdminUser(){
    if(typeof auth!=="undefined"&&auth.currentUser)return auth.currentUser;
    return await new Promise(resolve=>{
        let done=false;
        const finish=user=>{ if(done)return; done=true; try{unsub();}catch(_){} resolve(user||null); };
        const unsub=onAuthStateChanged(auth,user=>{ if(user)finish(user); },()=>finish(null));
        setTimeout(()=>finish((typeof auth!=="undefined"&&auth.currentUser)||null),5000);
    });
}
const noorNotificationAdminRegistered=new Set();
/* v411: التسجيل كان بيروح لمكان واحد بس (admins للرئيسي أو staff
   للمستقل) وبشكل واحد فيه addedAt بيتجدد كل مرة؛ لو قواعد المتجر
   بتعرف admins بس، أو رفضت تحديث مستند موجود/حقل زيادة، الإرسال
   يقع permission-denied رغم الدخول الحقيقي. دلوقتي بنسجّل في
   admins دايمًا + staff المتجر المستهدف، من غير ما نلمس مستند
   موجود سليم، وبأشكال أبسط تدريجيًا، ونتأكد بقراءة راجعة. */
async function noorRegisterAdminDoc(ref,role,user,extra){
    try{
        const snap=await getDoc(ref);
        if(snap.exists()){
            const data=snap.data()||{};
            if(String(data.role||"")===role)return true;
            try{ await setDoc(ref,{role},{merge:true}); return true; }catch(_){ return true; }
        }
    }catch(_){ /* القراءة ممكن تترفض قبل التسجيل؛ جرّب الكتابة */ }
    const shapes=[
        Object.assign({role,email:String(user.email||""),name:String(user.displayName||""),addedAt:serverTimestamp()},extra||{}),
        Object.assign({role,email:String(user.email||"")},extra||{}),
        {role},
        {}
    ];
    for(const shape of shapes){
        try{
            await setDoc(ref,shape,{merge:true});
            try{ const back=await getDoc(ref); if(back.exists())return true; }catch(_){ return true; }
        }catch(_){}
    }
    return false;
}
async function noorRegisterNotificationAdmin(storeId,user,force){
    if(!user)return false;
    const target=String(storeId||"main");
    const key=target+":"+user.uid;
    if(!force&&noorNotificationAdminRegistered.has(key))return true;
    const mainOk=await noorRegisterAdminDoc(
        firestoreDoc(db,"admins",user.uid),"admin",user,{storeId:"main"});
    let storeOk=true;
    if(target&&target!=="main"&&target!=="invalid"){
        storeOk=await noorRegisterAdminDoc(
            firestoreDoc(db,"stores",target,"staff",user.uid),"owner",user,{});
    }
    const ok=mainOk||storeOk;
    if(ok)noorNotificationAdminRegistered.add(key);
    return ok;
}
let noorAdminSessionPromise=null;
function noorAdminSessionReady(force){
    if(noorAdminSessionPromise && !force) return noorAdminSessionPromise;
    noorAdminSessionPromise=(async()=>{
        /* v415: ما نعملش جلسة زائر قبل ما Firebase يخلص استرجاع
           جلسة موجودة؛ الدخول المجهول المبكر كان ممكن يبدّل جلسة
           أحمد الحقيقية وبعدها قواعد البيانات ترفض تحميل اللوحة. */
        let authReady=true;
        try{
            if(auth && typeof auth.authStateReady==="function"){
                authReady=await Promise.race([
                    auth.authStateReady().then(()=>true),
                    new Promise(r=>setTimeout(()=>r(false),8000))
                ]);
            }
        }catch(_){}
        let user=auth.currentUser||null;
        if(!user && authReady){
            try{ user=(await signInAnonymously(auth)).user; }catch(_){}
        }
        let registered=false;
        if(user){
            try{
                registered=await Promise.race([
                    noorRegisterNotificationAdmin(activeAdminStoreId,user,true),
                    new Promise(r=>setTimeout(()=>r(false),6000))
                ]);
            }catch(_){}
        }
        return {user,registered,authReady};
    })();
    return noorAdminSessionPromise;
}
window.__noorAdminSessionReady=noorAdminSessionReady();
async function noorEnsureNotificationSession(storeId){
    const session=await noorAdminSessionReady();
    let user=(session&&session.user)||auth.currentUser||await noorWaitAdminUser();
    if(!user){
        try{ user=(await signInAnonymously(auth)).user; }catch(_){}
    }
    if(!user){
        const err=new Error("no admin session"); err.code="noor/anonymous-admin"; throw err;
    }
    await noorRegisterNotificationAdmin(storeId,user);
    return user;
}
async function noorAddNotificationDoc(collectionRef,payload,storeId){
    const user=await noorEnsureNotificationSession(storeId);
    try{
        return await addDoc(collectionRef,payload);
    }catch(firstError){
        const code=String((firstError&&firstError.code)||"");
        if(code!=="permission-denied"&&code!=="invalid-argument")throw firstError;
        if(code==="permission-denied"){
            try{ await user.getIdToken(true); }catch(_){}
            await noorRegisterNotificationAdmin(storeId,user,true);
            try{ return await addDoc(collectionRef,payload); }catch(_){}
        }
        const simpler={...payload};
        ["targetUid","sound","scope","targetType","remindAfterMinutes","readByCustomer","createdAtMs","resentFrom"]
            .forEach(k=>delete simpler[k]);
        try{ return await addDoc(collectionRef,simpler); }catch(_){}
        const essential={};
        ["target","targetId","customerId","title","message","type","storeId","read","createdBy","createdAt"]
            .forEach(k=>{ if(k in payload)essential[k]=payload[k]; });
        return await addDoc(collectionRef,essential);
    }
}
function adminStoreLocalKey(key){ return activeAdminStoreId === "main" ? key : `${key}__${activeAdminStoreId}`; }
function adminStoragePath(path){
    const cleanPath = String(path || "").replace(/^\/+/, "");
    return activeAdminStoreId === "main" ? cleanPath : `stores/${activeAdminStoreId === "invalid" ? "__invalid_store_route__" : activeAdminStoreId}/${cleanPath}`;
}
function adminStorageRef(path){ return storageRef(noorAdminChatStorage, adminStoragePath(path)); }

/* ===== NOOR PRODUCT VARIANTS (fashion store only) ===== */
const NOOR_VARIANTS_STORE_ID="JJpsrQgV58AiQN8gWQXe";
function noorAdminVariantsOn(){ return activeAdminStoreId===NOOR_VARIANTS_STORE_ID; }
function noorAdminEsc(v){ return String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
let noorColorRows=[], noorSizeRows=[];
function noorRenderColorRows(){
    const host=document.getElementById("noorColorRows");
    if(!host) return;
    host.innerHTML=noorColorRows.length?noorColorRows.map((c,i)=>`<div class="noor-row"><input type="color" value="${noorAdminEsc(c.hex||"#d4d4d8")}" oninput="noorSetColorHex(${i},this.value)" aria-label="لون ${i+1}"><input class="form-control" placeholder="اسم اللون (مثال: أحمر)" value="${noorAdminEsc(c.name)}" oninput="noorSetColorName(${i},this.value)"><button type="button" class="btn btn-secondary btn-sm" onclick="noorRemoveColorRow(${i})"><i class="fa-solid fa-trash"></i> حذف</button></div>`).join(""):`<div class="noor-empty">لا توجد ألوان لهذا المنتج</div>`;
}
function noorRenderSizeRows(){
    const host=document.getElementById("noorSizeRows");
    if(!host) return;
    host.innerHTML=noorSizeRows.length?noorSizeRows.map((s,i)=>`<div class="noor-row"><input class="form-control" placeholder="المقاس (مثال: M أو 38)" value="${noorAdminEsc(s.name)}" oninput="noorSetSizeName(${i},this.value)"><input class="form-control noor-stock" type="number" min="0" step="1" placeholder="المتاح" value="${noorAdminEsc(s.stock)}" oninput="noorSetSizeStock(${i},this.value)"><button type="button" class="btn btn-secondary btn-sm" onclick="noorRemoveSizeRow(${i})"><i class="fa-solid fa-trash"></i> حذف</button></div>`).join(""):`<div class="noor-empty">لا توجد مقاسات لهذا المنتج</div>`;
}
window.noorAddColorRow=function(){ noorColorRows.push({name:"",hex:"#b91c1c"}); noorRenderColorRows(); };
window.noorRemoveColorRow=function(i){ noorColorRows.splice(i,1); noorRenderColorRows(); };
window.noorSetColorName=function(i,v){ if(noorColorRows[i]) noorColorRows[i].name=String(v||""); };
window.noorSetColorHex=function(i,v){ if(noorColorRows[i]) noorColorRows[i].hex=String(v||"#d4d4d8"); };
window.noorAddSizeRow=function(){ noorSizeRows.push({name:"",stock:""}); noorRenderSizeRows(); };
window.noorRemoveSizeRow=function(i){ noorSizeRows.splice(i,1); noorRenderSizeRows(); };
window.noorSetSizeName=function(i,v){ if(noorSizeRows[i]) noorSizeRows[i].name=String(v||""); };
window.noorSetSizeStock=function(i,v){ if(noorSizeRows[i]) noorSizeRows[i].stock=String(v??""); };
function noorFormColors(){ return noorColorRows.map(c=>({name:String(c.name||"").trim(),hex:String(c.hex||"#d4d4d8")})).filter(c=>c.name); }
function noorFormSizes(){ return noorSizeRows.map(s=>String(s.name||"").trim()).filter(Boolean); }
function noorFormSizeStock(){
    const out={};
    noorSizeRows.forEach(s=>{
        const name=String(s.name||"").trim();
        if(!name) return;
        if(String(s.stock??"").trim()==="") return;
        const n=Number(s.stock);
        if(Number.isFinite(n)) out[name]=Math.max(0,Math.floor(n));
    });
    return out;
}
window.noorFillVariantEditors=function(product){
    const group=document.getElementById("noorVariantsGroup");
    if(group) group.hidden=!noorAdminVariantsOn();
    if(!noorAdminVariantsOn()) return;
    noorColorRows=(Array.isArray(product&&product.colors)?product.colors:[]).map(c=>({name:String((c&&c.name)||""),hex:String((c&&c.hex)||"#d4d4d8")}));
    const sizes=Array.isArray(product&&product.sizes)?product.sizes.map(s=>String(s||"").trim()).filter(Boolean):[];
    const sizeStock=(product&&product.sizeStock&&typeof product.sizeStock==="object")?product.sizeStock:{};
    noorSizeRows=sizes.map(s=>({name:s,stock:(s in sizeStock)?String(sizeStock[s]):""}));
    const fabric=document.getElementById("productFabric"); if(fabric) fabric.value=String((product&&product.fabric)||"");
    const care=document.getElementById("productCare"); if(care) care.value=String((product&&product.care)||"");
    noorRenderColorRows();
    noorRenderSizeRows();
};
window.noorResetVariantEditors=function(){
    const group=document.getElementById("noorVariantsGroup");
    if(group) group.hidden=!noorAdminVariantsOn();
    noorColorRows=[]; noorSizeRows=[];
    const fabric=document.getElementById("productFabric"); if(fabric) fabric.value="";
    const care=document.getElementById("productCare"); if(care) care.value="";
    noorRenderColorRows();
    noorRenderSizeRows();
};
window.noorOpenSizeGuideEditor=async function(){
    if(!noorAdminVariantsOn()){ toast("دليل المقاسات متاح من لوحة متجر الملابس","error"); return; }
    const modal=document.getElementById("noorSizeGuideModal");
    if(!modal) return;
    modal.classList.add("show");
    const box=document.getElementById("noorSizeGuideText");
    if(box) box.value="";
    try{
        const snap=await getDoc(firestoreDoc(db,"settings","store"));
        if(snap.exists()&&box) box.value=String(snap.data().sizeGuide||"");
    }catch(error){ console.warn("Size guide load:",error); }
};
window.noorSaveSizeGuide=async function(){
    const box=document.getElementById("noorSizeGuideText");
    const text=String((box&&box.value)||"");
    try{
        await setDoc(firestoreDoc(db,"settings","store"),{sizeGuide:text,updatedAt:serverTimestamp()},{merge:true});
        toast("تم حفظ دليل المقاسات");
        closeModal("noorSizeGuideModal");
    }catch(error){ console.error(error); toast("تعذر حفظ دليل المقاسات","error"); }
};
(function noorInitVariantEditors(){
    const btn=document.getElementById("noorSizeGuideBtn");
    if(btn) btn.hidden=!noorAdminVariantsOn();
    const group=document.getElementById("noorVariantsGroup");
    if(group) group.hidden=!noorAdminVariantsOn();
})();


/* ================= STATE ================= */

let products = [];

let orders = [];
let installmentRequests = [];
let installmentAccounts = [];
let installmentPayments = [];
let quoteRequests = [];

let customers = [];
let baseCustomers = [];
/* v422: صفحة العملاء كانت بتقرأ مجموعة المتجر الحالي بس، فعميل
   عنده حساب ومسجل في مصدر تاني (متجر مستقل، أو مجموعة عامة
   بحقل storeId، أو طلب بس) ما يظهرش فيها رغم إنه ظاهر في
   اختيار إشعارات v407. بنجمع نفس المصادر هنا من غير تكرار. */
function noorRecomputeCustomers(){
    try{ customers=notificationCustomerRows(); }
    catch(_){ customers=baseCustomers.slice(); }
    customers.sort((a,b)=>getTime(b.lastMessageAt)-getTime(a.lastMessageAt));
}
function noorCustomerSourceRef(c){
    if(c&&c.__fromStore==="root") return firestoreDoc(db,"customers",c.id);
    if(c&&c.__fromStore&&c.__fromStore!=="order") return firestoreDoc(db,"stores",String(c.__fromStore),"customers",c.id);
    return doc(db,"customers",c.id);
}
/* v424: رسائل عميل من متجر تاني في مستنده الأصلي، مش في مجموعة المتجر الحالي */
function noorCustomerMessagesRef(c){ return firestoreCollection(db,...noorCustomerSourceRef(c).path.split("/"),"messages"); }

let ads = [];

let coupons = [];

let selectedCustomer = null;
let currentCustomerProfileId = null;

let chatUnsubscribe = null;
let publicChatAdminUnsubscribe = null;
let publicChatSettingsUnsubscribe = null;
let publicChatVerifiedMembersUnsubscribe = null;
let publicChatVerifiedMembers = new Map();
let publicChatAdminBadgeStyle = "gold";
window.__noorPublicChatBadgeDrafts = new Map();
const ADMIN_PUBLIC_CHAT_EDIT_WINDOW_MS = 2 * 60 * 1000;
let publicChatAdminEnabled = true;
let publicChatAdminReactionRows = [];
let publicChatAdminPresenceRows = [];
let publicChatAdminReports = [];
let publicChatAdminModeration = new Map();
let publicChatAdminProfiles = new Map();
let publicChatAdminPinnedMessage = null;
let publicChatAdminReplyTo = null;
let publicChatAdminPendingFile = null;
let publicChatAdminUnsubs = [];
let publicChatAdminOnlineCount = 0;
const ADMIN_PUBLIC_CHAT_ALLOWED_TYPES = ["image/jpeg","image/png","image/webp","image/gif","application/pdf","text/plain"];
const ADMIN_PUBLIC_CHAT_MAX_FILE = 5 * 1024 * 1024;

let notificationTarget = "all";

let mediaRecorder = null;
let audioChunks = [];
let isRecording = false;

// لا نحمّل أقسام الإدارة غير الضرورية عند فتح الصفحة الرئيسية.
const lazySectionsLoaded = { products:false, ads:false, coupons:false, notifications:false, settings:false, chat:false, orders:false, customers:false, installments:false, quotes:false };
let productsLoaded = false;
let ordersLoaded = false;
let customersLoaded = false;
let customersSubscriptionStarted = false;
let productsUnsubscribe = null;
let ordersUnsubscribe = null;
let customersUnsubscribe = null;
let customersWatchdog = null;
let customersSubStartedAt = 0;
let customersWatchdogTries = 0;
const noorCoreRetry = {products:0,orders:0,customers:0};
function noorScheduleCoreRetry(kind,fn){
    const attempt=++noorCoreRetry[kind];
    if(attempt>12) return;
    setTimeout(async()=>{
        try{ await noorAdminSessionReady(true); }catch(_){}
        try{ fn(); }catch(e){ console.warn("core retry",kind,e); }
    },Math.min(30000,1500*attempt));
}


/* ================= HELPERS ================= */

window.money = function(value){

    return Number(value || 0)
        .toLocaleString("ar-EG-u-nu-latn") +
        " ج.م";

};


window.escapeHTML = function(text){

    const div =
        document.createElement("div");

    div.textContent =
        text ?? "";

    return div.innerHTML;

};


window.toast = function(message,type="success"){

    const container =
        document.getElementById(
            "toastContainer"
        );

    const el =
        document.createElement("div");

    el.className =
        "toast " + type;

    el.innerHTML =
        message;

    container.appendChild(el);

    setTimeout(()=>{
        el.remove();
    },3500);

};


/* ================= FILE UPLOAD HELPERS ================= */

async function noorCompressImageFile(file,maxSide=850,maxBytes=100*1024){
    if(!file||!file.type?.startsWith("image/"))throw new Error("اختر ملف صورة صالحًا");
    if(file.size>12*1024*1024)throw new Error("حجم الصورة الأصلية يجب أن يكون أقل من 12 ميجابايت");
    const objectUrl=URL.createObjectURL(file);
    try{
        const image=new Image();image.decoding="async";image.src=objectUrl;
        if(image.decode)await image.decode();else await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});
        let scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
        for(let attempt=0;attempt<6;attempt++){
            const canvas=document.createElement("canvas");
            canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
            canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
            const ctx=canvas.getContext("2d",{alpha:false});
            if(!ctx)throw new Error("المتصفح لا يدعم تجهيز الصورة");
            ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
            ctx.fillStyle="#ffffff";ctx.fillRect(0,0,canvas.width,canvas.height);
            ctx.drawImage(image,0,0,canvas.width,canvas.height);
            let blob=null;
            for(const quality of [.82,.72,.62,.52,.42]){
                blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
                if(blob&&blob.size<=maxBytes)break;
            }
            if(blob&&blob.size<=maxBytes)return {blob,width:canvas.width,height:canvas.height};
            scale*=.78;
        }
        throw new Error("تعذر ضغط الصورة للحجم المناسب. جرّب صورة أصغر.");
    }finally{URL.revokeObjectURL(objectUrl);}
}
async function noorBlobToDataUrl(blob){return await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error("تعذر قراءة الصورة"));r.readAsDataURL(blob);});}
window.handleProductImageUpload = async function(event) {
    const file=event.target.files?.[0];if(!file)return;
    const input=document.getElementById("productImage");const previous=input.value;
    try{
        if(activeAdminStoreId==="invalid")throw new Error("رابط لوحة المتجر غير صالح؛ افتح لوحة المتجر الصحيحة أولًا");
        toast("جاري ضغط الصورة وحفظها بالطريقة المجانية...");
        const {blob,width,height}=await noorCompressImageFile(file,850,100*1024);
        // Storage غير مفعّل في مشروع Firebase الحالي؛ نخزن الصورة المضغوطة داخل مستند المنتج.
        // collection(db,"products") تحفظها تلقائيًا في مسار المتجر الحالي stores/{storeId}/products.
        const dataUrl=await noorBlobToDataUrl(blob);
        if(dataUrl.length>350000)throw new Error("الصورة ما زالت كبيرة بعد الضغط. اختر صورة أصغر.");
        input.value=dataUrl;
        input.dataset.imageWidth=String(width);
        input.dataset.imageHeight=String(height);
        toast(`تم تجهيز الصورة بنجاح (${Math.round(blob.size/1024)} كيلوبايت)`);
    }catch(error){
        input.value=previous;
        console.error("Product image preparation failed:",error);
        toast(error.message||"تعذر تجهيز صورة المنتج","error");
    }
};

window.optimizeExistingProductImages=async function(){
    const targets=products.filter(p=>typeof p.image==="string"&&p.image.startsWith("data:image/"));
    if(!targets.length)return toast("كل صور المنتجات محفوظة بروابط أو لا تحتاج إلى تحسين");
    if(!confirm(`سيتم ضغط ونقل صور ${targets.length} منتجًا إلى Firebase Storage ثم تحديث رابط الصورة في سجل المنتج. احتفظ بنسخة احتياطية من Firebase قبل البدء. هل تريد المتابعة؟`))return;
    const progress=document.getElementById("productImageOptimizeStatus"),button=document.getElementById("optimizeProductImagesBtn");
    if(button)button.disabled=true;let done=0,failed=0;let pendingUpdates=[];
    const commitUpdates=async()=>{
        if(!pendingUpdates.length)return;
        const batch=writeBatch(db);
        pendingUpdates.forEach(item=>batch.update(doc(db,"products",item.id),{image:item.url,imageStoragePath:item.path,imageOptimizedAt:serverTimestamp()}));
        await batch.commit();
        pendingUpdates.forEach(item=>{const local=products.find(p=>p.id===item.id);if(local){local.image=item.url;local.imageStoragePath=item.path;}});
        pendingUpdates=[];
    };
    for(let i=0;i<targets.length;i++){
        const product=targets[i];
        try{
            const blobSource=await (async()=>{const res=await fetch(product.image);return await res.blob();})();
            const {blob}=await noorCompressImageFile(blobSource,1100,220*1024);
            const path=`productImages/optimized/${encodeURIComponent(product.id)}_${Date.now()}.jpg`;
            const uploaded=await uploadBytes(adminStorageRef(path),blob,{contentType:"image/jpeg",customMetadata:{optimized:"true",migrated:"true"}});
            const url=await getDownloadURL(uploaded.ref);
            pendingUpdates.push({id:product.id,url,path});done++;
            if(pendingUpdates.length>=15||i===targets.length-1)await commitUpdates();
        }catch(error){failed++;console.warn("Image optimization skipped",product.id,error);}
        if(progress)progress.textContent=`تم تجهيز ${done} من ${targets.length} · تعذر ${failed}`;
        await new Promise(resolve=>setTimeout(resolve,20));
    }
    try{await commitUpdates();}catch(error){failed+=pendingUpdates.length;console.error("Image URL batch update failed",error);}
    if(button)button.disabled=false;
    renderProductsTable();
    toast(`انتهى تحسين الصور: ${Math.max(0,done-failed)} ناجحة · ${failed} لم تكتمل`,failed?"error":"success");
};

window.handleAdImageUpload = async function(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast("اختر ملف صورة صالحًا", "error"); return; }
    try {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.src = objectUrl;
        await new Promise((resolve,reject)=>{ img.onload=resolve; img.onerror=reject; });
        const maxWidth = 1800, maxHeight = 1100;
        const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const context = canvas.getContext("2d");
        context.fillStyle = "#ffffff";
        context.fillRect(0,0,canvas.width,canvas.height);
        context.drawImage(img,0,0,canvas.width,canvas.height);
        URL.revokeObjectURL(objectUrl);
        let blob = null;
        for (const quality of [0.84,0.76,0.68,0.58,0.48]) {
            blob = await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
            if (blob && blob.size <= 600 * 1024) break;
        }
        if (!blob) throw new Error("تعذر ضغط الصورة");
        const dataUrl = await new Promise((resolve,reject)=>{
            const reader = new FileReader();
            reader.onload = ()=>resolve(reader.result);
            reader.onerror = ()=>reject(new Error("تعذر قراءة الصورة"));
            reader.readAsDataURL(blob);
        });
        if (blob.size > 620 * 1024) throw new Error("الصورة كبيرة جدًا، اختر صورة أصغر");
        document.getElementById("adImage").value = dataUrl;
        updateAdPreview();
        toast("تم تجهيز صورة الإعلان وضغطها بنجاح");
    } catch (error) {
        console.error(error);
        toast(error.message || "تعذر رفع صورة الإعلان", "error");
    }
};


/* ================= MULTI STORE MANAGER ================= */
let managedStoresUnsubscribe = null;
function resetManagedStoreForm(){
    const form=document.getElementById("multiStoreForm");
    if(form)form.reset();
    const id=document.getElementById("managedStoreId");if(id)id.value="";
}
window.resetManagedStoreForm=resetManagedStoreForm;
/* ===== روابط كل متجر ولوحة تحكمه في «إدارة المتاجر» ===== */
function managedStoreLinks(store){
    if(!store||String(store.id)==="main"){
      return {storeUrl:new URL("./index.html",window.location.href).href,
              adminUrl:new URL("./5-admin-v2.html",window.location.href).href};
    }
    const storeUrl=new URL("./index.html",window.location.href);
    storeUrl.searchParams.set("store",String(store.id));
    storeUrl.searchParams.set("storeName",String(store.name||"متجر مستقل"));
    storeUrl.searchParams.set("storeSubtitle",String(store.subtitle||store.name||"متجر مستقل"));
    const adminUrl=new URL("./5-admin-v2.html",window.location.href);
    adminUrl.searchParams.set("store",String(store.id));
    adminUrl.searchParams.set("storeAdmin","1");
    return {storeUrl:storeUrl.href,adminUrl:adminUrl.href};
}
window.copyManagedStoreLink=async function(url,label){
    const text=String(url||"");if(!text)return;
    try{await navigator.clipboard.writeText(text);}
    catch(_){
      const ta=document.createElement("textarea");ta.value=text;ta.style.position="fixed";ta.style.opacity="0";
      document.body.appendChild(ta);ta.select();
      try{document.execCommand("copy");}catch(__){}
      ta.remove();
    }
    toast("تم نسخ "+(label||"الرابط")+" ✅");
};
function managedStoreLinksHTML(store){
    const links=managedStoreLinks(store);
    const row=(label,url,icon)=>`<div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-top:8px">
        <span style="min-width:118px;font-size:12px;font-weight:800"><i class="fa-solid ${icon}"></i> ${label}</span>
        <input class="form-control" readonly dir="ltr" value="${window.escapeHTML(url)}" onclick="this.select()" style="flex:1;min-width:200px;font-size:11px;text-align:left">
        <button type="button" class="btn btn-secondary btn-sm" onclick='copyManagedStoreLink(${JSON.stringify(url)},${JSON.stringify(label)})'><i class="fa-solid fa-copy"></i> نسخ</button>
        <a class="btn btn-primary btn-sm" href="${window.escapeHTML(url)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square"></i> فتح</a>
      </div>`;
    return `<div style="flex-basis:100%;border-top:1px dashed var(--border);padding-top:6px;margin-top:4px">
      ${row("لينك المتجر",links.storeUrl,"fa-store")}
      ${row("لينك لوحة التحكم",links.adminUrl,"fa-sliders")}
    </div>`;
}
function renderManagedStores(rows=[]){
    const host=document.getElementById("managedStoresList");if(!host)return;
    const mainCard=`<article style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:14px;border:1px solid var(--border);border-radius:14px;margin:10px 0;background:rgba(255,255,255,.025)">
        <div style="min-width:180px;flex:1"><strong>متجر النور (الرئيسي)</strong><div style="font-size:11px;color:var(--muted);margin-top:4px">اللينك الافتراضي بيفتح على متجر النور على طول</div><small style="color:#4ade80">نشط ويظهر للزوار</small></div>
        ${managedStoreLinksHTML({id:"main",name:"متجر النور"})}
      </article>`;
    if(!rows.length){host.innerHTML=mainCard+'<div class="empty">لا توجد متاجر إضافية حتى الآن. أضف أول متجر من النموذج بالأعلى، وهيظهر هنا بلينك المتجر ولينك لوحة تحكمه على طول.</div>';return;}
    host.innerHTML=mainCard+rows.map(store=>{
      const active=store.active!==false&&store.status!=="inactive";
      const id=String(store.id);
      return `<article style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:14px;border:1px solid var(--border);border-radius:14px;margin:10px 0;background:rgba(255,255,255,.025)">
        <div style="min-width:180px;flex:1"><strong>${window.escapeHTML(store.name||"متجر بدون اسم")}</strong><div style="font-size:11px;color:var(--muted);margin-top:4px">${window.escapeHTML(store.description||store.subtitle||"بدون وصف")}</div><small style="color:${active?'#4ade80':'#fbbf24'}">${active?'نشط ويظهر للزوار':'متوقف'}</small></div>
        <div style="display:flex;gap:7px;flex-wrap:wrap"><button type="button" class="btn btn-primary btn-sm" onclick='openManagedStore(${JSON.stringify(id)})'><i class="fa-solid fa-arrow-up-right-from-square"></i> فتح المتجر</button><button type="button" class="btn btn-secondary btn-sm" onclick='openManagedStoreAdmin(${JSON.stringify(id)})'><i class="fa-solid fa-sliders"></i> إدارة المتجر</button><button type="button" class="btn btn-secondary btn-sm" onclick='editManagedStore(${JSON.stringify(id)})'>تعديل</button><button type="button" class="btn btn-secondary btn-sm" onclick='noorSetStoreOwner(${JSON.stringify(id)})'><i class="fa-solid fa-user-shield"></i> صاحب المتجر</button><button type="button" class="btn btn-secondary btn-sm" onclick='toggleManagedStore(${JSON.stringify(id)},${!active})'>${active?'إيقاف':'تفعيل'}</button><button type="button" class="btn btn-danger btn-sm" onclick='deleteManagedStore(${JSON.stringify(id)})'>حذف</button></div>
        ${managedStoreLinksHTML(store)}
      </article>`;
    }).join("");
}
function loadManagedStores(){
    if(activeAdminStoreId!=="main")return;
    if(managedStoresUnsubscribe)return;
    const host=document.getElementById("managedStoresList");if(host)host.innerHTML='<div class="empty">جاري تحميل المتاجر...</div>';
    managedStoresUnsubscribe=onSnapshot(firestoreCollection(db,"stores"),snap=>{
      const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"ar"));
      window.__managedStoreRows=rows;renderManagedStores(rows); noorRefreshFeatureStoreOptions(); renderStoresPromoChoices(rows); loadStoresPromoSettings();
    },err=>{console.error("Load stores",err);if(host)host.innerHTML='<div class="empty">تعذر تحميل المتاجر. راجع صلاحيات قراءة مجموعة stores في Firebase.</div>';});
}

/* ===== إعلان المتاجر التانية: يتحكم فيه الأدمن من إدارة المتاجر ===== */
let storesPromoSettingsLoaded=false;
function renderStoresPromoChoices(rows=[]){
    const host=document.getElementById("storesPromoChoices");if(!host)return;
    const selected=new Set((window.__storesPromoSelectedIds||[]).map(String));
    if(!rows.length){host.innerHTML='<div class="empty">لا توجد متاجر إضافية بعد. أضف متجرًا الأول وبعدين اعمل له إعلان.</div>';return;}
    host.innerHTML=rows.map(store=>{
      const active=store.active!==false&&store.status!=="inactive";
      return `<label class="check-row" style="display:flex;gap:8px;align-items:center"><input type="checkbox" class="stores-promo-store" value="${window.escapeHTML(String(store.id))}" ${selected.has(String(store.id))?"checked":""} ${active?"":"disabled"}> ${window.escapeHTML(store.name||"متجر بدون اسم")}${active?"":" (متوقف)"}</label>`;
    }).join("");
}
async function loadStoresPromoSettings(){
    if(storesPromoSettingsLoaded||activeAdminStoreId!=="main")return;
    storesPromoSettingsLoaded=true;
    try{
      const snap=await getDoc(firestoreDoc(db,"settings","store"));
      const d=snap.exists()?snap.data():{};
      window.__storesPromoSelectedIds=Array.isArray(d.storesPromoStoreIds)?d.storesPromoStoreIds:[];
      window.__storesPromoVersion=d.storesPromoVersion||d.storesPromoUpdatedAt||"";
      const enabled=document.getElementById("storesPromoEnabled");if(enabled)enabled.checked=d.storesPromoEnabled===true;
      const title=document.getElementById("storesPromoTitle");if(title&&d.storesPromoTitle)title.value=String(d.storesPromoTitle).slice(0,80);
      const subtitle=document.getElementById("storesPromoSubtitle");if(subtitle&&d.storesPromoSubtitle)subtitle.value=String(d.storesPromoSubtitle).slice(0,180);
      window.__storesPromoWasEnabled=d.storesPromoEnabled===true;
      const vapid=document.getElementById("fcmVapidKey");if(vapid&&d.fcmVapidKey)vapid.value=String(d.fcmVapidKey).trim();
      renderStoresPromoChoices(window.__managedStoreRows||[]);
    }catch(err){console.warn("Load stores promo",err);storesPromoSettingsLoaded=false;}
}
window.saveStoresPromo=async function(event,resend=false){
    event?.preventDefault();
    if(activeAdminStoreId!=="main")return toast("إعلان المتاجر متاح من لوحة المتجر الرئيسي فقط","error");
    const enabled=resend?true:document.getElementById("storesPromoEnabled")?.checked===true;
    const title=String(document.getElementById("storesPromoTitle")?.value||"سيب الحيرة علينا").trim().slice(0,80)||"سيب الحيرة علينا";
    const subtitle=String(document.getElementById("storesPromoSubtitle")?.value||"").trim().slice(0,180);
    const ids=[...document.querySelectorAll(".stores-promo-store:checked")].map(el=>String(el.value));
    const now=Date.now();
    /* الحفظ العادي يحتفظ بنفس النسخة فما يظهرش تاني للي شافه؛ إعادة الإرسال بس تعمل نسخة جديدة */
    let version=resend?now:window.__storesPromoVersion;
    try{
      if(!version){
        /* لو إعدادات الإعلان ما اتحملتش، اقرا النسخة الحالية عشان الحفظ العادي ما يعيدش الإرسال بالغلط */
        try{const current=await getDoc(firestoreDoc(db,"settings","store"));const d=current.exists()?current.data():{};version=d.storesPromoVersion||d.storesPromoUpdatedAt||now;}catch(_){version=now;}
      }
      await setDoc(firestoreDoc(db,"settings","store"),{
        storesPromoEnabled:enabled,
        storesPromoTitle:title,
        storesPromoSubtitle:subtitle,
        storesPromoStoreIds:ids,
        storesPromoVersion:version,
        storesPromoUpdatedAt:now,
        updatedAt:serverTimestamp()
      },{merge:true});
      window.__storesPromoSelectedIds=ids;
      window.__storesPromoVersion=version;
      /* نشر الإعلان أو إعادة إرساله يولّد إشعارًا عامًا، ومرسِل Push يوصّله
         لأجهزة العملاء المشتركين. معرّف ثابت لكل نسخة يمنع التكرار عند الحفظ العادي. */
      const publishing=resend||(enabled&&window.__storesPromoWasEnabled!==true);
      window.__storesPromoWasEnabled=enabled;
      if(publishing){
        try{
          const notifRef=firestoreDoc(db,"notifications","stores-promo-"+String(version));
          const existing=await getDoc(notifRef);
          if(!existing.exists()){
            await setDoc(notifRef,{
              target:"all",targetId:null,customerId:null,
              title:title,message:subtitle||"شوف أحدث عروض ومتاجر متجر النور",
              type:"stores_promo",targetType:"all",scope:"store",storeId:"main",
              promoVersion:String(version),remindAfterMinutes:0,
              read:false,readByCustomer:false,createdBy:"admin",
              createdAt:serverTimestamp()
            });
            noorInstantNotify("notification",notifRef.id,"main");
          }
        }catch(pushErr){console.warn("Stores promo push notification",pushErr);toast("اتحفظ الإعلان، بس تعذر تجهيز إشعار الجهاز. راجع صلاحيات Firebase","error");}
      }
      const enabledBox=document.getElementById("storesPromoEnabled");if(enabledBox)enabledBox.checked=enabled;
      toast(resend?"تمت إعادة إرسال إعلان المتاجر، هيظهر مرة واحدة لكل عميل ويوصل إشعار لجهاز المشتركين 📢":(enabled?"تم حفظ إعلان المتاجر من غير ما يظهر تاني للي شافه":"تم إخفاء إعلان المتاجر"));
    }catch(err){console.error("Save stores promo",err);toast("تعذر حفظ إعلان المتاجر. راجع صلاحيات الكتابة في Firebase","error");}
};
window.resendStoresPromo=function(event){return window.saveStoresPromo(event,true);};
/* مفتاح Web Push العام (VAPID) يتحط من الإدارة بدل وحدة تحكم Firebase؛
   ده مفتاح عام مش سر، والسر الوحيد للإرسال في GitHub Secrets. */
window.saveFcmVapidKey=async function(event){
    event?.preventDefault();
    if(activeAdminStoreId!=="main")return toast("إعداد إشعارات الجهاز متاح من لوحة المتجر الرئيسي فقط","error");
    const key=String(document.getElementById("fcmVapidKey")?.value||"").trim();
    if(key&&!/^[A-Za-z0-9_-]{80,200}$/.test(key))return toast("شكل المفتاح مش سليم، انسخه كامل من Firebase Cloud Messaging","error");
    try{
      await setDoc(firestoreDoc(db,"settings","store"),{fcmVapidKey:key,updatedAt:serverTimestamp()},{merge:true});
      toast(key?"اتحفظ مفتاح إشعارات الجهاز، العملاء يقدروا يفعّلوها من المتجر 🔔":"اتشال مفتاح إشعارات الجهاز");
    }catch(err){console.error("Save VAPID",err);toast("تعذر حفظ المفتاح. راجع صلاحيات الكتابة في Firebase","error");}
};

window.saveManagedStore=async function(event){
    event?.preventDefault();
    if(activeAdminStoreId!=="main")return toast("إدارة المتاجر متاحة من لوحة المتجر الرئيسي فقط","error");
    const name=String(document.getElementById("managedStoreName")?.value||"").trim();
    const subtitle=String(document.getElementById("managedStoreSubtitle")?.value||"").trim();
    const description=String(document.getElementById("managedStoreDescription")?.value||"").trim();
    const existingId=String(document.getElementById("managedStoreId")?.value||"").trim();
    if(name.length<2)return toast("اكتب اسمًا واضحًا للمتجر","error");
    try{
      const normalizedSubtitle=subtitle||name;
      const data={name,subtitle:normalizedSubtitle,description:description||normalizedSubtitle,active:true,status:"active",storefrontFile:"index.html",updatedAt:serverTimestamp()};
      let storeId=existingId;
      if(existingId){
        await setDoc(firestoreDoc(db,"stores",existingId),data,{merge:true});
      }else{
        const storeRef=firestoreDoc(firestoreCollection(db,"stores"));
        storeId=storeRef.id;
        await setDoc(storeRef,{...data,createdAt:serverTimestamp()});
      }
      // جهّز إعدادات الواجهة للمتجر الجديد بدل ما يرث اسم وإعدادات متجر النور الافتراضية.
      await setDoc(firestoreDoc(db,"stores",storeId,"settings","store"),{
        name,subtitle:normalizedSubtitle,open:true,updatedAt:serverTimestamp()
      },{merge:true});
      toast(existingId?"تم تحديث المتجر وإعدادات واجهته":"تم إنشاء المتجر ✅ لينك المتجر ولينك لوحة تحكمه ظهروا تحت في قائمة المتاجر");
      resetManagedStoreForm();
    }catch(err){console.error("Save managed store:",err);toast("تعذر حفظ المتجر أو إعداداته. راجع صلاحيات الكتابة في Firebase","error");}
};
window.editManagedStore=function(id){
    const store=(window.__managedStoreRows||[]).find(x=>x.id===id);if(!store)return;
    document.getElementById("managedStoreId").value=store.id;
    document.getElementById("managedStoreName").value=store.name||"";
    document.getElementById("managedStoreSubtitle").value=store.subtitle||"";
    document.getElementById("managedStoreDescription").value=store.description||"";
    document.getElementById("multiStoreForm")?.scrollIntoView({behavior:"smooth",block:"center"});
};
window.openManagedStore=function(id){
    const store=(window.__managedStoreRows||[]).find(x=>String(x.id)===String(id));
    if(!store){toast("لم يتم العثور على بيانات المتجر المختار","error");return;}
    // افتح قالب المتجر العام مع معرّف المتجر واسمه؛ لا تستخدم مسار متجر النور الرئيسي.
    // استخدم صفحة العرض المخصصة للمتاجر المستقلة، وليس index.html الخاص بالواجهة الرئيسية.
    window.open(managedStoreLinks(store).storeUrl,"_blank","noopener,noreferrer");
};
window.openManagedStoreAdmin=function(id){
    const cleanId=String(id||"").trim();
    if(!/^[A-Za-z0-9_-]{1,150}$/.test(cleanId))return toast("معرّف المتجر غير صالح، لم يتم فتح لوحة الإدارة","error");
    // A separate admin entry point makes the selected tenant explicit and
    // prevents an absent query parameter from opening the main Noor dashboard.
    window.open(managedStoreLinks({id:cleanId}).adminUrl,"_blank","noopener,noreferrer");
};
window.toggleManagedStore=async function(id,activate){
    try{await updateDoc(firestoreDoc(db,"stores",id),{active:!!activate,status:activate?"active":"inactive",updatedAt:serverTimestamp()});toast(activate?"تم تفعيل المتجر":"تم إيقاف المتجر");}
    catch(err){console.error(err);toast("تعذر تغيير حالة المتجر","error");}
};
window.deleteManagedStore=async function(id){
    if(!confirm("حذف سجل هذا المتجر من قائمة المتاجر؟ لن يتم حذف منتجاته وطلباته الفرعية تلقائيًا."))return;
    try{await deleteDoc(firestoreDoc(db,"stores",id));toast("تم حذف المتجر من القائمة");}
    catch(err){console.error(err);toast("تعذر حذف المتجر","error");}
};
function configureAdminStoreMode(){
    const isTenant = activeAdminStoreId !== "main";
    const nav=document.getElementById("storesManagerNav");
    if(nav)nav.style.display=isTenant?"none":"flex";
    const page=document.getElementById("page-stores");if(page&&isTenant)page.remove();
    const title=document.getElementById("pageTitle");
    const visit=document.querySelector('.menu-item[onclick="visitStore()"]');
    if(visit&&isTenant)visit.innerHTML='<i class="fa-solid fa-store"></i> زيارة هذا المتجر';
    if(activeAdminStoreId==="invalid"){
      document.title="رابط إدارة متجر غير صالح";
      if(title)title.textContent="رابط إدارة المتجر غير صالح";
      const content=document.querySelector(".content");
      if(content)content.insertAdjacentHTML("afterbegin",'<div class="panel" style="margin:16px 0;border:1px solid #dc2626"><div class="panel-body" style="padding:20px;color:#991b1b;font-weight:800">تعذر تحديد المتجر المطلوب. افتح لوحة الإدارة من زر «إدارة المتجر» داخل لوحة المتجر الرئيسي، ولا تحذف أو تعدّل بيانات المتجر الرئيسي.</div></div>');
      toast("رابط إدارة المتجر غير صالح؛ لم يتم توجيهك إلى متجر النور الرئيسي","error");
      return;
    }
    if(isTenant){
      if(title)title.textContent="جاري تحميل إدارة المتجر...";
      onSnapshot(firestoreDoc(db,"stores",activeAdminStoreId),snap=>{
        if(!snap.exists()){
          if(title)title.textContent="المتجر غير موجود";
          document.title="المتجر غير موجود";
          return;
        }
        window.__activeManagedStoreData={id:activeAdminStoreId,...snap.data()};
        const name=String(snap.data().name||"متجر مستقل");
        document.title="لوحة تحكم "+name;
        const pageTitle=document.getElementById("pageTitle");if(pageTitle)pageTitle.textContent="إدارة "+name;
      },err=>{
        console.error("Store admin metadata",err);
        if(title)title.textContent="تعذر تحميل بيانات المتجر";
        toast("تعذر التحقق من المتجر. راجع صلاحيات قراءة stores في Firebase","error");
      });
    }
}

/* ================= NAVIGATION ================= */

const pageNames = {

    dashboard:"الإحصائيات",

    reservations:"الحجوزات",

    products:"المنتجات والمخزون",

    orders:"الطلبات والشحن",

    installments:"طلبات التقسيط",

    customers:"العملاء",

    chat:"خدمة العملاء",

    ads:"الإعلانات",

    coupons:"أكواد الخصم",

    notifications:"الإشعارات",

    office:"المكتب الذكي",

    settings:"إعدادات المتجر",
    stores:"إدارة المتاجر"

};


document
.querySelectorAll(".menu-item[data-page]")
.forEach(button=>{

    button.addEventListener(
        "click",
        ()=>{

            showPage(
                button.dataset.page
            );

            document
                .querySelectorAll(".menu-item")
                .forEach(x=>
                    x.classList.remove("active")
                );

            button.classList.add("active");

            document
                .getElementById("sidebar")
                .classList.remove("open");

        }
    );

});


window.showPage = async function(page){

    if(!(await verifyAdminPageAccess(page))) return;

    document
        .querySelectorAll(".page")
        .forEach(el=>
            el.classList.remove("active")
        );

    const target =
        document.getElementById(
            "page-" + page
        );

    if(target)
        target.classList.add("active");

    // تحميل القسم عند الحاجة بدل تنزيل كل مجموعات البيانات في نفس اللحظة.
    if(page === "products" && !lazySectionsLoaded.products){ lazySectionsLoaded.products = true; subscribeProducts(); }
    if(page === "ads" && !lazySectionsLoaded.ads){ lazySectionsLoaded.ads = true; subscribeAds(); try{ noorLoadBanner(); }catch(_){} }
    if(page === "coupons" && !lazySectionsLoaded.coupons){ lazySectionsLoaded.coupons = true; subscribeCoupons(); }
    if(page === "notifications" && !lazySectionsLoaded.notifications){ lazySectionsLoaded.notifications = true; subscribeNotifications(); }
    if(page === "notifications"){ ensureCustomersSubscription(); populateNotificationCustomers(); }
    if(page === "settings" && !lazySectionsLoaded.settings){ lazySectionsLoaded.settings = true; loadStoreSettings(); }
    if(page === "stores" && activeAdminStoreId === "main"){ loadManagedStores(); }
    if(page === "chat"){ if(!customersSubscriptionStarted){customersSubscriptionStarted=true;subscribeCustomers();} /* v366: لو المستمع مات أو ما حمّلش ولا رسالة، دخول الصفحة يعيد التهيئة بدل ما تفضل عالقة على «جاري تحميل» */ if(!lazySectionsLoaded.chat || !publicChatAdminUnsubscribe || !(window.__noorAdminPublicChatLatestMessages||[]).length){ lazySectionsLoaded.chat = true; initPublicChatAdmin(); } }
    if(page === "orders" && !lazySectionsLoaded.orders){ lazySectionsLoaded.orders = true; subscribeOrders(); }
    if(page === "customers"){ lazySectionsLoaded.customers = true; ensureCustomersSubscription(); loadNotificationExtraCustomers(); renderCustomers(); }
    if(page === "installments" && !lazySectionsLoaded.installments){ lazySectionsLoaded.installments = true; subscribeInstallmentRequests(); subscribeInstallmentAccounts(); }
    if(page === "reservations" && !lazySectionsLoaded.reservations){ lazySectionsLoaded.reservations = true; subscribeReservations(); }
    if(page === "quotes" && !lazySectionsLoaded.quotes){ lazySectionsLoaded.quotes = true; subscribeQuoteRequests(); }

    document.getElementById("pageTitle")
        .textContent =
        pageNames[page] || page;

};


window.toggleSidebar = function(){

    document
        .getElementById("sidebar")
        .classList.toggle("open");

};


window.visitStore = function(){
    if(activeAdminStoreId==="invalid")return toast("رابط المتجر غير صالح؛ لم يتم فتح متجر النور بالخطأ","error");
    const targetStoreId = activeAdminStoreId;
    const targetFile = "index.html";
    const url = new URL("./" + targetFile, window.location.href);
    url.searchParams.set("store", targetStoreId);
    if(targetStoreId !== "main"){
        const store = (window.__activeManagedStoreData || {});
        if(store.name) url.searchParams.set("storeName", store.name);
        if(store.subtitle) url.searchParams.set("storeSubtitle", store.subtitle);
    }
    window.open(url.href, "_blank", "noopener,noreferrer");
};


window.closeModal = function(id){

    document
        .getElementById(id)
        .classList.remove("show");

};


/* ================= PRODUCTS ================= */

function subscribeProducts(){
    if(productsUnsubscribe) return;
    productsUnsubscribe=onSnapshot(
        collection(db,"products"),
        snapshot=>{
            noorCoreRetry.products=0;

            products =
                snapshot.docs.map(
                    d=>({
                        id:d.id,
                        ...d.data()
                    })
                );
            productsLoaded = true;

            renderProductsTable();
            updateStats();
            renderLowStockAlerts();

        },
        err=>{
            productsUnsubscribe=null;
            lazySectionsLoaded.products=false;
            console.error("noor products snapshot",err);
            noorScheduleCoreRetry("products",()=>{
                lazySectionsLoaded.products=true;
                subscribeProducts();
            });
        }
    );

}


window.openProductForm = function(product=null){

    document
        .getElementById("productModal")
        .classList.add("show");

    if(product){

        document.getElementById("productModalTitle")
            .textContent =
            "تعديل المنتج";

        document.getElementById("productId")
            .value =
            product.id;

        document.getElementById("productName")
            .value =
            product.name || "";

        document.getElementById("productCategory")
            .value =
            product.category || "";

        document.getElementById("productPrice")
            .value =
            product.price || 0;

        document.getElementById("productOldPrice")
            .value =
            product.oldPrice || 0;

        document.getElementById("productStock")
            .value =
            product.stock || 0;

        document.getElementById("productRating")
            .value =
            product.rating || 5;

        document.getElementById("productBadge")
            .value =
            product.badge || "";

        document.getElementById("productImage")
            .value =
            product.image || "";

        document.getElementById("productImageFile")
            .value = "";

        const vLink=document.getElementById("productVideoLink"); if(vLink) vLink.value = product.videoUrl || "";
        document.getElementById("productVideoUrl").value = product.videoUrl || "";
        document.getElementById("productVideoId").value = product.videoId || noorYoutubeVideoId(product.videoUrl||"");
        renderProductVideoPreview(product.videoUrl || "");

        document.getElementById("productDescription")
            .value =
            product.description || "";

        document.getElementById("productFeatured")
            .checked =
            Boolean(product.featured);

        noorFillVariantEditors(product);
        noorExtraMount(); noorExtraSetFromProduct(product);

    }else{

        resetProductForm();

    }

};


function resetProductForm(){

    document
        .getElementById("productForm")
        .reset();

    document.getElementById("productId")
        .value = "";

    document.getElementById("productImage")
        .value = "";

    document.getElementById("productRating")
        .value = 5;

    const vu=document.getElementById("productVideoUrl"); if(vu) vu.value="";
    const vi=document.getElementById("productVideoId"); if(vi) vi.value="";
    const vl=document.getElementById("productVideoLink"); if(vl) vl.value="";
    renderProductVideoPreview("");

    noorResetVariantEditors();
    noorExtraReset();

}


function noorYoutubeVideoId(url){
    const v=String(url||"").trim();
    if(!v) return "";
    const m=v.match(/^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/i);
    return m?m[1]:"";
}

function renderProductVideoPreview(url){
    const host=document.getElementById("productVideoPreview");
    if(!host) return;
    const id=noorYoutubeVideoId(url);
    if(!id){ host.innerHTML=""; return; }
    host.innerHTML='<iframe width="320" height="180" style="border:0;border-radius:12px;display:block" src="https://www.youtube.com/embed/'+id+'" title="معاينة فيديو المنتج" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe>';
}

window.applyProductVideoLink=function(value){
    const raw=String(value||"").trim();
    const urlField=document.getElementById("productVideoUrl");
    const idField=document.getElementById("productVideoId");
    if(!urlField||!idField) return;
    if(!raw){
        urlField.value=""; idField.value=""; renderProductVideoPreview(""); return;
    }
    const id=noorYoutubeVideoId(raw);
    if(!id){
        urlField.value=""; idField.value=""; renderProductVideoPreview("");
        toast("الرابط لازم يكون رابط فيديو يوتيوب. انسخه من يوتيوب والصقه هنا","error");
        return;
    }
    idField.value=id;
    urlField.value="https://www.youtube.com/watch?v="+id;
    renderProductVideoPreview(urlField.value);
};

window.clearProductVideo=function(){
    const u=document.getElementById("productVideoUrl");
    const i=document.getElementById("productVideoId");
    const link=document.getElementById("productVideoLink");
    if(u) u.value="";
    if(i) i.value="";
    if(link) link.value="";
    renderProductVideoPreview("");
};

document
.getElementById("productForm")
.addEventListener(
    "submit",
    async event=>{

        event.preventDefault();

        if(activeAdminStoreId==="invalid"){
            toast("رابط لوحة المتجر غير صالح؛ لم يتم حفظ المنتج","error");
            return;
        }

        const id =
            document
                .getElementById("productId")
                .value;
        const productImageValue=document.getElementById("productImage").value.trim();
        if(productImageValue.startsWith("data:image/") && productImageValue.length>350000){
            toast("حجم صورة المنتج كبير جدًا. أعد اختيار الصورة ليتم ضغطها","error");
            return;
        }

        const data = {

            name:
                document
                .getElementById("productName")
                .value.trim(),

            category:
                document
                .getElementById("productCategory")
                .value.trim(),

            price:
                Number(
                    document
                    .getElementById("productPrice")
                    .value
                ),

            oldPrice:
                Math.max(0,
                Number(
                    document
                    .getElementById("productOldPrice")
                    .value
                )||0),

            stock:
                Math.max(0,Math.floor(
                Number(
                    document
                    .getElementById("productStock")
                    .value
                )||0)),

            rating:
                Number(
                    document
                    .getElementById("productRating")
                    .value
                ),

            badge:
                document
                .getElementById("productBadge")
                .value.trim(),

            image:
                productImageValue,

            description:
                document
                .getElementById("productDescription")
                .value.trim(),

            featured:
                document
                .getElementById("productFeatured")
                .checked,

            videoUrl:
                (document.getElementById("productVideoUrl")?.value || "").trim(),

            videoId:
                (document.getElementById("productVideoId")?.value || "").trim(),

            videoPoster: "",

            ...(noorAdminVariantsOn()?{colors:noorFormColors(),sizes:noorFormSizes(),sizeStock:noorFormSizeStock(),fabric:String(document.getElementById("productFabric")?.value||"").trim(),care:String(document.getElementById("productCare")?.value||"").trim()}:{}),

            kind: document.getElementById("adKind")?.value==="companyAd" ? "companyAd" : "store",
            company: String(document.getElementById("adCompany")?.value||"").trim(),
            placement: document.getElementById("adPlacement")?.value==="featured" ? "featured" : "top",
            startDate: document.getElementById("adStartDate")?.value || "",
            endDate: document.getElementById("adEndDate")?.value || "",
            price: Number(document.getElementById("adPrice")?.value || 0),
            updatedAt:
                serverTimestamp()

        };
        if(data.kind==="companyAd"){
            if(!data.company){ toast("اكتب اسم الشركة للإعلان المدفوع","error"); return; }
            if(data.startDate && data.endDate && data.endDate < data.startDate){ toast("تاريخ الانتهاء قبل تاريخ البداية","error"); return; }
            if(data.buttonLink && !/^https?:\/\//i.test(data.buttonLink)){ toast("رابط إعلان الشركة لازم يبدأ بـ https://","error"); return; }
        }

        try{

            if(id){

                await updateDoc(
                    doc(db,"products",id),
                    data
                );

                toast(
                    "تم تعديل المنتج بنجاح"
                );

            }else{

                data.createdAt =
                    serverTimestamp();

                await addDoc(
                    collection(db,"products"),
                    data
                );

                toast(
                    "تم إضافة المنتج بنجاح"
                );

            }

            closeModal("productModal");

            resetProductForm();

        }catch(error){

            console.error(error);

            toast(
                "حدث خطأ أثناء حفظ المنتج",
                "error"
            );

        }

    }
);


window.editProduct = function(id){

    const product =
        products.find(
            p=>p.id===id
        );

    if(product)
        openProductForm(product);

};


window.deleteProduct = async function(id){

    if(!confirm(
        "هل تريد حذف هذا المنتج؟"
    ))
        return;

    try{

        await deleteDoc(
            doc(db,"products",id)
        );

        toast(
            "تم حذف المنتج"
        );

    }catch(error){

        console.error(error);

        toast(
            "تعذر حذف المنتج",
            "error"
        );

    }

};


function renderProductsTable(){

    const tbody =
        document.getElementById(
            "productsTable"
        );

    const search =
        (
            document
            .getElementById("productSearch")
            ?.value ||
            ""
        )
        .toLowerCase();

    const list =
        products.filter(p=>
            `${String(p.name || "")} ${String(p.category || "")} ${String(p.badge || "")}`
            .toLowerCase()
            .includes(search)
        );

    if(!list.length){

        tbody.innerHTML = `
            <tr>
                <td colspan="6">
                    لا توجد منتجات
                </td>
            </tr>
        `;

        return;
    }

    tbody.innerHTML =
        list.map(p=>`

            <tr class="${Number(p.stock || 0) <= 5 ? "low-stock-row" : ""}">

                <td>

                    <div class="product-mini">

                        <img loading="lazy" decoding="async" width="56" height="56"
                            src="${escapeHTML(
                                p.image ||
                                "https://via.placeholder.com/100"
                            )}"
                        >

                        <div>

                            <strong>
                                ${escapeHTML(
                                    p.name ||
                                    "بدون اسم"
                                )}
                            </strong>

                            <small>
                                ${escapeHTML(p.badge || "")}
                            </small>
                            <small style="display:block;color:#94a3b8;margin-top:4px">طلبات مسجلة: ${Number(p.soldCount||0).toLocaleString("ar-EG")}</small>

                        </div>

                    </div>

                </td>


                <td>
                    ${escapeHTML(
                        p.category || "-"
                    )}
                </td>


                <td>
                    ${money(p.price)}
                </td>


                <td>
                    ${Number(p.stock || 0)}
                </td>


                <td>

                    ${
                        Number(p.stock || 0)<=0
                        ? `<span class="status red">● نفد المخزون</span>`
                        : Number(p.stock || 0)<=5
                            ? `<span class="status orange">● مخزون منخفض</span>`
                            : `<span class="status green">● متاح</span>`
                    }

                </td>


                <td>

                    <div class="actions">

                        <button
                            class="btn btn-blue btn-sm"
                            aria-label="تعديل المنتج"
                            title="تعديل المنتج"
                            onclick="editProduct('${p.id}')">

                            <i class="fa-solid fa-pen" aria-hidden="true"></i>

                        </button>


                        <button
                            class="btn btn-secondary btn-sm"
                            aria-label="${p.active === false || p.hidden === true ? 'إظهار المنتج في المتجر' : 'إخفاء المنتج من المتجر'}"
                            title="${p.active === false || p.hidden === true ? 'إظهار المنتج في المتجر' : 'إخفاء المنتج من المتجر'}"
                            onclick="noorToggleProductHidden('${p.id}', ${p.active === false || p.hidden === true})">

                            <i class="fa-solid ${p.active === false || p.hidden === true ? 'fa-eye' : 'fa-eye-slash'}" aria-hidden="true"></i>

                        </button>


                        <button
                            class="btn btn-danger btn-sm"
                            aria-label="حذف المنتج"
                            title="حذف المنتج"
                            onclick="deleteProduct('${p.id}')">

                            <i class="fa-solid fa-trash" aria-hidden="true"></i>

                        </button>

                    </div>

                </td>

            </tr>

        `)
        .join("");

}
window.renderProductsTable = renderProductsTable;


/* ================= ORDERS ================= */

function subscribeOrders(){
    if(ordersUnsubscribe) return;
    ordersUnsubscribe=onSnapshot(
        collection(db,"orders"),
        snapshot=>{
            noorCoreRetry.orders=0;
            ordersLoaded=true;

            orders =
                snapshot.docs.map(
                    d=>({
                        id:d.id,
                        ...d.data()
                    })
                );

            orders.sort(
                (a,b)=>
                    getTime(b.createdAt) -
                    getTime(a.createdAt)
            );

            noorRecomputeCustomers();
            renderOrders();
            renderCustomers();
            updateStats();
            renderDashboardOrders();
            renderMonthlySalesChart();

        },
        err=>{
            ordersUnsubscribe=null;
            lazySectionsLoaded.orders=false;
            console.error("noor orders snapshot",err);
            const box=document.getElementById("dashboardOrders");
            if(box && !ordersLoaded) box.textContent="بنعيد تحميل الطلبات…";
            noorScheduleCoreRetry("orders",()=>{
                lazySectionsLoaded.orders=true;
                subscribeOrders();
            });
        }
    );

}


function getTime(timestamp){
    if(timestamp?.toDate) return timestamp.toDate().getTime();
    if(timestamp instanceof Date) return timestamp.getTime();
    if(typeof timestamp === "number" && Number.isFinite(timestamp)) return timestamp;
    if(typeof timestamp === "string"){
        const parsed = Date.parse(timestamp);
        return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
}


function formatDate(timestamp){

    if(!timestamp?.toDate)
        return "-";

    return timestamp
        .toDate()
        .toLocaleString("ar-EG");

}


/* رقم التتبع: بيتكتب مرة على الطلب ويظهر للعميل في شاشة تتبع الطلب وفي رد الشات */
window.noorSaveTracking = async function(orderId){
  const input=document.getElementById("noorTrack_"+orderId);
  const state=document.getElementById("noorTrackState_"+orderId);
  const value=input?String(input.value||"").trim().slice(0,60):"";
  if(!orderId) return;
  if(input) input.disabled=true;
  try{
    await updateDoc(doc(db,"orders",String(orderId)),{trackingNumber:value,trackingUpdatedAt:serverTimestamp()});
    try{ await setDoc(doc(db,"orderStatus",String(orderId)),{trackingNumber:value,updatedAt:serverTimestamp()},{merge:true}); }catch(_){}
    if(state) state.textContent=value?("محفوظ: "+value):"اتشال رقم التتبع";
    try{ if(typeof toast==="function") toast(value?"تم حفظ رقم التتبع":"تم مسح رقم التتبع"); }catch(_){}
  }catch(e){
    if(state) state.textContent="تعذر الحفظ: "+String((e&&(e.code||e.message))||e).slice(0,60);
  }finally{ if(input) input.disabled=false; }
};
function noorTrackingStyles(){
  if(document.getElementById("noorTrackStyle")) return;
  const st=document.createElement("style"); st.id="noorTrackStyle";
  st.textContent='.noor-track-row{display:flex;gap:6px;align-items:center;margin-top:8px}'
    +'.noor-track-row input{width:118px;padding:6px 8px;border-radius:8px;border:1px solid rgba(148,163,184,.35);background:#0b1220;color:#e2e8f0;font-size:11px;font-family:inherit}'
    +'.noor-track-row input::placeholder{color:#64748b}'
    +'.noor-track-row .btn{white-space:nowrap}'
    +'.noor-track-state{font-size:10px;color:#94a3b8;margin-top:4px}';
  document.head.appendChild(st);
}
function renderOrders(){

    try{ noorTrackingStyles(); }catch(_){}
    const tbody =
        document.getElementById(
            "ordersTable"
        );

    const search =
        (
            document
            .getElementById("orderSearch")
            ?.value ||
            ""
        )
        .toLowerCase();

    const statusFilter = document.getElementById("orderStatusFilter")?.value || "all";
    const dateFromValue = document.getElementById("orderDateFrom")?.value || "";
    const dateToValue = document.getElementById("orderDateTo")?.value || "";
    const dateFrom = dateFromValue ? new Date(`${dateFromValue}T00:00:00`).getTime() : null;
    const dateTo = dateToValue ? new Date(`${dateToValue}T23:59:59.999`).getTime() : null;

    const list = orders.filter(order=>{
        const searchText = [order.customerName, order.customerPhone, order.phone, order.id]
            .map(value=>String(value || "").toLowerCase()).join(" ");
        const matchesSearch = searchText.includes(search);
        const matchesStatus = statusFilter === "all" || (order.status || "new") === statusFilter;
        const orderTime = getTime(order.createdAt);
        const matchesFrom = dateFrom === null || (orderTime > 0 && orderTime >= dateFrom);
        const matchesTo = dateTo === null || (orderTime > 0 && orderTime <= dateTo);
        return matchesSearch && matchesStatus && matchesFrom && matchesTo;
    });

    const summary = document.getElementById("ordersFilterSummary");
    if(summary){
        const shownTotal = list.reduce((sum,order)=>sum + ((order.status === "cancelled" || ((order.paymentMethod === "vodafone_cash"||order.paymentMethod === "paymob_vodafone_cash") && order.paymentStatus !== "paid")) ? 0 : Number(order.total || 0)),0);
        summary.textContent = `المعروض ${list.length} من ${orders.length} طلب · إجمالي غير الملغي في النتائج: ${money(shownTotal)}`;
    }

    if(!list.length){

        tbody.innerHTML = `
            <tr>
                <td colspan="7">
                    لا توجد طلبات
                </td>
            </tr>
        `;

        return;
    }

    tbody.innerHTML =
        list.map(order=>`

            <tr>

                <td>

                    <strong>
                        ${escapeHTML(
                            order.customerName ||
                            "عميل"
                        )}
                    </strong>

                </td>


                <td>

                    ${
                        Array.isArray(order.items)

                        ?
                        order.items
                            .map(
                                x=>
                                escapeHTML(
                                    x.name
                                ) +
                                " × " +
                                x.quantity +
                                ((x.color||x.size)
                                    ? `<div style="font-size:10px;color:#94a3b8;margin-top:2px">${x.color?"اللون: "+escapeHTML(x.color):""}${x.color&&x.size?" · ":""}${x.size?"المقاس: "+escapeHTML(x.size):""}</div>`
                                    : "")
                            )
                            .join("<br>") +
                            (order.paymentPlan === "installment" ? `<div style="margin-top:7px;padding:6px 8px;border-radius:8px;background:rgba(34,197,94,.08);color:#86efac;font-size:10px">تقسيط معتمد: ${Number(order.installmentMonths)===2?"شهران":"شهر واحد"} · ${money(order.installmentMonthlyAmount||0)} شهريًا</div>` : "")

                        :
                        "-"
                    }

                </td>


                <td>
                    ${money(order.total)}
                    ${(order.paymentMethod === "vodafone_cash"||order.paymentMethod === "paymob_vodafone_cash") ? `<div style="margin-top:6px"><span class="status ${order.paymentStatus === "paid" ? "green" : (order.paymentStatus === "failed" ? "red" : "orange")}">${order.paymentStatus === "paid" ? (order.paymentMethod==="paymob_vodafone_cash"?"مدفوع Paymob — تأكيد تلقائي":"مدفوع إلكترونيًا") : (order.paymentStatus === "failed" ? "فشل الدفع" : (order.paymentMethod==="paymob_vodafone_cash"?"بانتظار تأكيد Paymob التلقائي":"بانتظار تأكيد فودافون كاش"))}</span></div>` : `<div style="margin-top:6px;color:#94a3b8;font-size:10px">الدفع عند الاستلام</div>`}
                    ${order.refundStatus==="refunded" ? `<div style="margin-top:6px"><span class="status green">رجع للعميل ${money(order.refundAmount||0)} رصيد</span></div>` : (order.refundStatus==="needs_customer" ? `<div style="margin-top:6px"><span class="status red">استرداد ${money(order.refundAmount||0)} محتاج حساب عميل</span></div>` : "")}
                </td>


                <td>
                    ${escapeHTML(
                        order.coupon || "-"
                    )}
                </td>


                <td>

                    <select
                        class="form-control"
                        style="height:35px;width:130px"
                        onchange="changeOrderStatus('${order.id}',this.value)">

                        <option
                            value="new"
                            ${order.status==="new"?"selected":""}>
                            جديد
                        </option>

                        <option
                            value="processing"
                            ${order.status==="processing"?"selected":""}
                            ${(order.paymentMethod === "vodafone_cash"||order.paymentMethod === "paymob_vodafone_cash") && order.paymentStatus !== "paid" ? "disabled" : ""}>
                            جاري التجهيز
                        </option>

                        <option
                            value="shipping"
                            ${order.status==="shipping"?"selected":""}
                            ${(order.paymentMethod === "vodafone_cash"||order.paymentMethod === "paymob_vodafone_cash") && order.paymentStatus !== "paid" ? "disabled" : ""}>
                            تم الشحن
                        </option>

                        <option
                            value="completed"
                            ${order.status==="completed"?"selected":""}
                            ${(order.paymentMethod === "vodafone_cash"||order.paymentMethod === "paymob_vodafone_cash") && order.paymentStatus !== "paid" ? "disabled" : ""}>
                            مكتمل
                        </option>

                        <option
                            value="cancelled"
                            ${order.status==="cancelled"?"selected":""}>
                            ملغي
                        </option>

                        <option
                            value="rejected"
                            ${order.status==="rejected"?"selected":""}>
                            مرفوض
                        </option>

                        <option
                            value="returned"
                            ${order.status==="returned"?"selected":""}>
                            مرتجع
                        </option>

                    </select>
                    <div class="noor-track-row">
                        <input type="text" dir="ltr" id="noorTrack_${escapeHTML(order.id)}" value="${escapeHTML(order.trackingNumber||order.trackingNo||"")}" placeholder="رقم التتبع" aria-label="رقم التتبع">
                        <button type="button" class="btn btn-sm" onclick="noorSaveTracking('${escapeHTML(order.id)}')">حفظ</button>
                    </div>
                    <div class="noor-track-state" id="noorTrackState_${escapeHTML(order.id)}">${order.trackingNumber?("محفوظ: "+escapeHTML(order.trackingNumber)):"مفيش رقم تتبع لسه"}</div>

                </td>


                <td>
                    ${formatDate(order.createdAt)}
                </td>


                <td>

                    <button
                        class="btn btn-blue btn-sm"
                        onclick="openOrderChat('${order.customerId}')">

                        <i class="fa-solid fa-comments"></i>

                    </button>
                    ${(order.paymentMethod === "vodafone_cash"||order.paymentMethod === "paymob_vodafone_cash") && order.paymentStatus !== "paid" ? `<button class="btn btn-sm" style="margin-top:6px" onclick="noorConfirmTransfer('${order.id}')"><i class="fa-solid fa-check"></i> وصل التحويل</button>` : ""}

                </td>

            </tr>

        `)
        .join("");

}
window.renderOrders = renderOrders;



/* ===== رجوع فلوس الطلب الملغي/المرفوض زي ما كانت (v323) =====
   الرصيد المستخدم + قيمة بطاقة الهدايا المستخدمة يرجعوا لرصيد العميل
   مرة واحدة فقط بمعاملة واحدة وسجل حتمي، وفائض البطاقة يفضل في الرصيد
   زي ما هو، فالعميل يرجع لقيمته قبل الطلب بالكامل. */
const NOOR_ORDER_REFUND_STATUSES = ["cancelled","canceled","rejected","returned"];
function noorOrderRefundAmounts(order){
    const round = v => Math.round(Math.max(0, Number(v) || 0) * 100) / 100;
    const wallet = round(order && order.walletUsed);
    const gift = round(order && order.giftCardUsed);
    return { wallet, gift, total: Math.round((wallet + gift) * 100) / 100 };
}
window.noorSetOrderStatusWithRefund = async function(id, status, opts){
    opts = opts || {};
    const orderRef = doc(db,"orders",id);
    const statusRef = doc(db,"orderStatus",id);
    const isRefundStatus = NOOR_ORDER_REFUND_STATUSES.includes(String(status || ""));
    let result = { refunded:false, already:false, amount:0, wallet:0, gift:0, customerId:null, needsCustomer:false };
    await runTransaction(db, async tx => {
        const snap = await tx.get(orderRef);
        if(!snap.exists()) throw new Error("ORDER_NOT_FOUND");
        const order = snap.data() || {};
        const amounts = noorOrderRefundAmounts(order);
        result = { refunded:false, already:false, amount:amounts.total, wallet:amounts.wallet, gift:amounts.gift, customerId:order.customerId || null, needsCustomer:false };
        const alreadyRefunded = String(order.refundStatus || "") === "refunded";
        if(alreadyRefunded && !isRefundStatus) throw new Error("REFUNDED_ORDER_CANNOT_REACTIVATE");
        const patch = { status, statusUpdatedAt:serverTimestamp(), updatedAt:serverTimestamp() };
        if(opts.source) patch.updatedFrom = opts.source;
        if(!isRefundStatus){
            tx.update(orderRef, patch);
            tx.set(statusRef, { status, updatedAt:serverTimestamp() }, { merge:true });
            return;
        }
        if(amounts.total <= 0){
            patch.refundStatus = alreadyRefunded ? "refunded" : "not_needed";
            patch.refundAmount = alreadyRefunded ? (Number(order.refundAmount) || 0) : 0;
            tx.update(orderRef, patch);
            tx.set(statusRef, { status, refundStatus:patch.refundStatus, refundAmount:patch.refundAmount, updatedAt:serverTimestamp() }, { merge:true });
            result.already = alreadyRefunded;
            return;
        }
        if(!order.customerId){
            patch.refundStatus = "needs_customer";
            patch.refundAmount = amounts.total;
            patch.refundWalletAmount = amounts.wallet;
            patch.refundGiftCardAmount = amounts.gift;
            patch.refundGiftCardCode = order.giftCardCode || null;
            tx.update(orderRef, patch);
            tx.set(statusRef, { status, refundStatus:"needs_customer", refundAmount:amounts.total, updatedAt:serverTimestamp() }, { merge:true });
            result.needsCustomer = true;
            return;
        }
        const customerRef = doc(db,"customers",order.customerId);
        const historyId = "order-refund-" + id;
        const historyRef = doc(db,"customers",order.customerId,"walletHistory",historyId);
        const customerSnap = await tx.get(customerRef);
        const historySnap = await tx.get(historyRef);
        if(alreadyRefunded || historySnap.exists()){
            patch.refundStatus = "refunded";
            patch.refundAmount = Number(order.refundAmount) || amounts.total;
            patch.refundWalletAmount = Number(order.refundWalletAmount) || amounts.wallet;
            patch.refundGiftCardAmount = Number(order.refundGiftCardAmount) || amounts.gift;
            patch.refundGiftCardCode = order.refundGiftCardCode || order.giftCardCode || null;
            patch.refundHistoryId = historyId;
            tx.update(orderRef, patch);
            tx.set(statusRef, { status, refundStatus:"refunded", refundAmount:patch.refundAmount, updatedAt:serverTimestamp() }, { merge:true });
            result.already = true;
            return;
        }
        const oldBalance = Math.round(Math.max(0, Number(customerSnap.exists() ? customerSnap.data().walletBalance : 0) || 0) * 100) / 100;
        const newBalance = Math.round((oldBalance + amounts.total) * 100) / 100;
        const uid = (typeof auth !== "undefined" && auth.currentUser && auth.currentUser.uid) || null;
        tx.set(customerRef, { walletBalance:newBalance, walletUpdatedAt:serverTimestamp(), updatedAt:serverTimestamp() }, { merge:true });
        tx.set(historyRef, {
            amount:amounts.total, oldBalance, newBalance,
            reason:"رجوع فلوس طلب ملغي/مرفوض " + id,
            source:"order_refund", orderId:id,
            walletRefunded:amounts.wallet, giftCardRefunded:amounts.gift,
            giftCardCode:order.giftCardCode || null,
            storeId:activeAdminStoreId, createdAt:serverTimestamp(), createdBy:uid
        });
        patch.refundStatus = "refunded";
        patch.refundAmount = amounts.total;
        patch.refundWalletAmount = amounts.wallet;
        patch.refundGiftCardAmount = amounts.gift;
        patch.refundGiftCardCode = order.giftCardCode || null;
        patch.refundHistoryId = historyId;
        patch.refundedAt = serverTimestamp();
        patch.refundedBy = uid;
        if(String(order.paymentStatus || "") === "paid_wallet") patch.paymentStatus = "refunded";
        tx.update(orderRef, patch);
        tx.set(statusRef, { status, refundStatus:"refunded", refundAmount:amounts.total, updatedAt:serverTimestamp() }, { merge:true });
        tx.set(doc(db,"notifications","order-refund-" + id), {
            target:"customer", targetId:order.customerId, customerId:order.customerId,
            title:"رجعت فلوس طلبك",
            message:"طلبك اتلغى، ورجعنا " + amounts.total + " جنيه لرصيد حسابك زي ما كانت.",
            type:"order_refund", orderId:id, refundAmount:amounts.total,
            storeId:activeAdminStoreId, read:false, readByCustomer:false,
            createdBy:"admin", createdAt:serverTimestamp()
        }, { merge:true });
        result.refunded = true;
    });
    if(result.refunded && !result.already) noorInstantNotify("notification","order-refund-"+id);
    return result;
};

window.changeOrderStatus =
async function(id,status){

    try{

        const order =
            orders.find(
                x=>x.id===id
            );
        if(order?.paymentMethod === "vodafone_cash" && order.paymentStatus !== "paid" && status !== "cancelled"){
            toast("لا يمكن تجهيز الطلب قبل تأكيد الدفع الإلكتروني من Paymob.","error");
            renderOrders();
            return;
        }

        const refundAmounts = noorOrderRefundAmounts(order || {});
        if(NOOR_ORDER_REFUND_STATUSES.includes(String(status)) && refundAmounts.total > 0 && ["completed","delivered"].includes(String(order?.status || ""))){
            if(!confirm("الطلب ده اتسلّم، وإلغاؤه هيرجّع " + refundAmounts.total + " جنيه لرصيد العميل. متأكد؟")){ renderOrders(); return; }
        }
        const refundResult = await window.noorSetOrderStatusWithRefund(id, status, { source:"admin_panel" });

        if(order?.customerId && !refundResult.refunded){

            await addCustomerNotification(
                order.customerId,
                "تحديث الطلب",
                getStatusText(status),
                "order"
            );

        }

        toast(
            refundResult.refunded ? ("تم إلغاء الطلب ورجعنا " + refundResult.amount + " جنيه لرصيد العميل") :
            refundResult.needsCustomer ? "اتلغى الطلب، بس مفيش حساب عميل نرجّع له الفلوس" :
            "تم تحديث حالة الطلب"
        );

    }catch(error){

        console.error(error);

        toast(
            error && error.message === "REFUNDED_ORDER_CANNOT_REACTIVATE" ? "الطلب ده فلوسه رجعت للعميل، فمينفعش يرجع يشتغل تاني" : "تعذر تحديث الطلب",
            "error"
        );
        renderOrders();

    }

};


function getStatusText(status){

    const map = {

        new:
            "تم استلام طلبك بنجاح.",

        processing:
            "طلبك الآن قيد التجهيز.",

        shipping:
            "تم شحن طلبك وهو في الطريق إليك.",

        completed:
            "تم إكمال طلبك بنجاح.",

        cancelled:
            "تم إلغاء الطلب."

    };

    return map[status] ||
        "تم تحديث حالة طلبك.";

}


window.openOrderChat = function(customerId){

    showPage("chat");

    const customer =
        customers.find(
            c=>c.id===customerId
        );

    if(customer)
        selectCustomer(customer);

};


/* ================= CUSTOMERS ================= */

function ensureCustomersSubscription(){
    /* v421: مستمع علّق من غير لقطة ولا خطأ كان يسيب العملاء
       «مش موجودين» للأبد، وفتح الصفحة تاني ما كانش يعيد المحاولة.
       لو عدّى ١٢ ثانية من غير تحميل، نعيد الاشتراك من جديد. */
    if(customersSubscriptionStarted){
        if(!customersLoaded && Date.now()-customersSubStartedAt>12000){
            if(customersUnsubscribe){ try{customersUnsubscribe();}catch(_){} customersUnsubscribe=null; }
            customersSubscriptionStarted=false;
        }else return;
    }
    customersSubscriptionStarted=true;
    subscribeCustomers();
}
async function noorFetchCustomersFromServer(){
    /* بديل مباشر لو المستمع علّق: قراءة واحدة من السيرفر تملأ
       القائمة وقائمة اختيار الإشعارات، والمستمع يكمل بعدها. */
    try{
        await noorAdminSessionReady(true);
        const snap=await getDocsFromServer(collection(db,"customers"));
        baseCustomers=snap.docs.map(d=>({id:d.id,...d.data()}));
        noorRecomputeCustomers();
        customersLoaded=true;
        window.__noorCustomersErr=null;
        renderCustomers(); renderChatCustomers(); populateNotificationCustomers(); updateStats(); renderDashboardCustomers();
    }catch(err){
        window.__noorCustomersErr=String(err&&err.code||err);
        renderCustomers(); populateNotificationCustomers();
    }
}
window.noorFetchCustomersFromServer=noorFetchCustomersFromServer;
window.ensureCustomersSubscription=ensureCustomersSubscription;

function subscribeCustomers(){
    if(customersUnsubscribe) return;
    customersSubStartedAt=Date.now();
    if(customersWatchdog)clearTimeout(customersWatchdog);
    customersWatchdog=setTimeout(()=>{
        if(customersLoaded||customersWatchdogTries>=5)return;
        customersWatchdogTries++;
        if(customersUnsubscribe){ try{customersUnsubscribe();}catch(_){} customersUnsubscribe=null; }
        customersSubscriptionStarted=false;
        ensureCustomersSubscription();
        noorFetchCustomersFromServer();
    },12000);
    customersUnsubscribe=onSnapshot(
        collection(db,"customers"),
        snapshot=>{
            noorCoreRetry.customers=0;

            baseCustomers =
                snapshot.docs.map(
                    d=>({
                        id:d.id,
                        ...d.data()
                    })
                );

            noorRecomputeCustomers();
            customersLoaded=true;
            customersWatchdogTries=0;
            if(customersWatchdog){clearTimeout(customersWatchdog);customersWatchdog=null;}

            renderCustomers();
            if(typeof renderPublicChatVerifiedMembers === "function") renderPublicChatVerifiedMembers();
            if(typeof renderAdminPublicChatModeration === "function") renderAdminPublicChatModeration();

            renderChatCustomers();
            try{ noorRenderChatDashboard(); }catch(e){}

            populateNotificationCustomers();
            try{ if(typeof window.noorRenderLoyaltyCustomers==="function") window.noorRenderLoyaltyCustomers(); }catch(e){}

            updateStats();

            renderDashboardCustomers();
            window.__noorCustomersErr = null;

        },
        err=>{
            /* v407: فشل الاشتراك مرة (قبل اكتمال الدخول مثلًا) ما يقفلش
               القائمة للأبد؛ نسمح بإعادة المحاولة عند فتح الإشعارات تاني */
            customersUnsubscribe=null;
            customersSubscriptionStarted=false;
            window.__noorCustomersErr = String(err && err.code || err) + " :: " + String(err && err.message || "");
            noorScheduleCoreRetry("customers",ensureCustomersSubscription);
            noorFetchCustomersFromServer();
            renderCustomers(); populateNotificationCustomers();
            console.error("noor customers snapshot", err);
            const box = document.getElementById("chatCustomersList");
            if(box) box.innerHTML = '<div class="empty" style="padding:14px 8px"><small>تعذر تحميل قائمة العملاء: '+String(err && err.code || "خطأ")+'</small></div>';
        }
    );

}
/* تشخيص: قائمة العملاء كما وصلت، ومقارنة أسعار المنتجات الحالية */
window.__noorDiag = async function(){
  const out = {customersInMemory: (typeof customers!=="undefined"?customers.length:null), err: window.__noorCustomersErr||null};
  try{ const snap = await getDocs(collection(db,"customers")); out.freshCustomers = snap.size; }catch(e){ out.freshErr = String(e.code||e); }
  try{ const snap = await getDocs(collection(db,"products")); out.freshProducts = snap.size;
       const list = snap.docs.map(d=>({id:d.id,...d.data()}));
       out.sample = list.slice(0,3).map(x=>({name:x.name, price:x.price, stock:x.stock}));
       window.__noorFreshProducts = list;
  }catch(e){ out.freshProdErr = String(e.code||e); }
  return out;
};


function renderCustomers(){
    const tbody = document.getElementById("customersTable");
    if(!tbody) return;
    const search = (document.getElementById("customerSearch")?.value || "").trim().toLowerCase();
    const statusFilter = document.getElementById("customerStatusFilter")?.value || "all";
    const list = customers.filter(c=>{
        const searchable = [c.name, c.customerName, c.displayName, c.phone, c.customerPhone, c.mobile, c.email, c.id, c.lastMessage, c.__storeName]
            .map(v=>String(v || "").toLowerCase()).join(" ");
        const matchesSearch = searchable.includes(search);
        const blocked = c.blocked === true;
        const matchesStatus = statusFilter === "all" || (statusFilter === "blocked" ? blocked : !blocked);
        return matchesSearch && matchesStatus;
    });

    if(!list.length){
        const msg=!customersLoaded
            ? (window.__noorCustomersErr ? "تعذر تحميل العملاء ("+escapeHTML(String(window.__noorCustomersErr).split(" ::")[0])+") — بنعيد المحاولة تلقائيًا" : "جاري تحميل العملاء…")
            : "لا توجد نتائج مطابقة للبحث.";
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:28px;color:var(--muted)">${msg}</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(c=>{
        const blocked = c.blocked === true;
        const safeId = escapeHTML(c.id || "");
        const idArg = JSON.stringify(String(c.id || "")).replace(/</g,"\\u003c");
        const name = escapeHTML(c.name || c.customerName || c.displayName || "عميل") + (c.__storeName ? ` <small>(${escapeHTML(c.__storeName)})</small>` : "");
        const phone = escapeHTML(c.phone || c.customerPhone || c.mobile || "غير مسجل");
        const note = String(c.adminNote || "").trim();
        return `
            <tr>
                <td>
                    <div class="product-mini">
                        <div class="customer-avatar"><i class="fa-solid fa-user"></i></div>
                        <div>
                            <strong>${name}</strong>
                            <small>${phone}</small>
                            <div><span class="customer-status ${blocked ? "blocked" : "active"}"><i class="fa-solid ${blocked ? "fa-ban" : "fa-circle-check"}"></i>${blocked ? "محظور" : "نشط"}</span></div>
                            ${note ? `<small title="${escapeHTML(note)}"><i class="fa-solid fa-note-sticky"></i> ${escapeHTML(note.length > 52 ? note.slice(0,52)+"…" : note)}</small>` : ""}
                        </div>
                    </div>
                </td>
                <td><small dir="ltr">${safeId}</small></td>
                <td>${escapeHTML(c.lastMessage || "-")}</td>
                <td>${formatDate(c.lastMessageAt || c.lastSeen)}</td>
                <td>
                    <div class="actions">
                        <button class="btn btn-secondary btn-sm" onclick='openCustomerProfile(${idArg})' title="ملف العميل"><i class="fa-solid fa-id-card"></i> الملف</button>
                        <button class="btn btn-primary btn-sm" onclick='openCustomerChat(${idArg})' title="فتح الدردشة"><i class="fa-solid fa-comments"></i> دردشة</button>
                        <button class="btn ${blocked ? "btn-success" : "btn-danger"} btn-sm" onclick='toggleCustomerBlock(${idArg})' title="${blocked ? "فك الحظر" : "حظر العميل"}"><i class="fa-solid ${blocked ? "fa-unlock" : "fa-ban"}"></i> ${blocked ? "فك الحظر" : "حظر"}</button>
                        <button class="btn btn-warning btn-sm" onclick='editCustomerNote(${idArg})' title="ملاحظة إدارية"><i class="fa-solid fa-note-sticky"></i> ملاحظة</button>
                        <button class="btn btn-whatsapp btn-sm" onclick='contactCustomerWhatsApp(${idArg})' title="التواصل عبر واتساب"><i class="fa-brands fa-whatsapp"></i> واتساب</button>
                        <button class="btn btn-copy btn-sm" onclick='copyCustomerDetails(${idArg})' title="نسخ بيانات العميل"><i class="fa-solid fa-copy"></i> نسخ البيانات</button>
                        <button class="btn btn-danger btn-sm" onclick='deleteCustomer(${idArg})' title="حذف العميل نهائيًا"><i class="fa-solid fa-trash"></i> حذف</button>
                    </div>
                </td>
            </tr>`;
    }).join("");
}
window.renderCustomers = renderCustomers;

// ملف العميل: يجمع الطلبات وحسابات التقسيط والرصيد في شاشة واحدة.
window.openCustomerProfile = function(id){
    currentCustomerProfileId=id;
    const customer=customers.find(c=>c.id===id);
    if(!customer) return toast("لم يتم العثور على العميل","error");
    const customerOrders=orders.filter(o=>o.customerId===id);
    const accounts=installmentAccounts.filter(x=>x.customerId===id);
    const totalPurchases=customerOrders.reduce((s,o)=>s+Number(o.total||0),0);
    const paid=accounts.reduce((s,x)=>s+Number(x.paidAmount||0),0);
    const remaining=accounts.reduce((s,x)=>s+Math.max(0,Number(x.remainingAmount ?? (Number(x.total||0)-Number(x.paidAmount||0)))),0);
    document.getElementById("customerProfileTitle").textContent=`ملف العميل: ${customer.name||"عميل"}`;
    const ordersHtml=customerOrders.length?customerOrders.slice().sort((x,y)=>getTime(y.createdAt)-getTime(x.createdAt)).map(o=>`<tr><td>${escapeHTML(o.id)}</td><td>${formatDate(o.createdAt)}</td><td>${money(o.total||0)}</td><td>${escapeHTML(o.status||"جديد")}</td><td>${o.paymentPlan==="installment"?"تقسيط":"كامل"}</td></tr>`).join(""):`<tr><td colspan="5">لا توجد مشتريات مسجلة.</td></tr>`;
    const accountsHtml=accounts.length?accounts.map(x=>{const left=Math.max(0,Number(x.remainingAmount ?? (Number(x.total||0)-Number(x.paidAmount||0))));const schedule=Array.isArray(x.schedule)?x.schedule:[];return `<div class="installment-account"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><strong>طلب #${escapeHTML(x.orderId||x.id)}</strong><span class="status ${left<=0?"green":"orange"}">${left<=0?"مكتمل السداد":"قيد السداد"}</span></div><div class="customer-profile-grid"><div class="customer-profile-stat"><small>الإجمالي</small><strong>${money(x.total||0)}</strong></div><div class="customer-profile-stat"><small>المدفوع</small><strong style="color:var(--green)">${money(x.paidAmount||0)}</strong></div><div class="customer-profile-stat"><small>المتبقي</small><strong style="color:var(--red)">${money(left)}</strong></div></div><div style="font-size:11px;color:var(--muted);margin-bottom:8px">${schedule.map(s=>`القسط ${s.number}: ${money(s.amount)} — ${escapeHTML(s.status==="paid"?"مدفوع":s.status==="partial"?"مدفوع جزئيًا":"مستحق")}`).join(" · ")}</div>${left>0?`<button class="btn btn-success btn-sm" onclick="recordInstallmentPayment('${String(x.id).replace(/'/g,"&#39;")}')"><i class="fa-solid fa-money-bill-wave"></i> تسجيل دفعة</button>`:""}</div>`}).join(""):`<div class="empty">لا توجد حسابات تقسيط مسجلة لهذا العميل.</div>`;
    document.getElementById("customerProfileBody").innerHTML=`<div class="customer-profile-grid"><div class="customer-profile-stat"><small>الاسم</small><strong>${escapeHTML(customer.name||"-")}</strong></div><div class="customer-profile-stat"><small>رقم الهاتف</small><strong>${escapeHTML(customer.phone||"-")}</strong></div><div class="customer-profile-stat"><small>عدد الطلبات</small><strong>${customerOrders.length}</strong></div><div class="customer-profile-stat"><small>إجمالي المشتريات</small><strong>${money(totalPurchases)}</strong></div><div class="customer-profile-stat"><small>إجمالي المدفوع للأقساط</small><strong style="color:var(--green)">${money(paid)}</strong></div><div class="customer-profile-stat"><small>الديون المتبقية</small><strong style="color:var(--red)">${money(remaining)}</strong></div></div><div class="profile-section"><h3><i class="fa-solid fa-receipt"></i> سجل المشتريات</h3><div class="table-wrapper"><table class="profile-table"><thead><tr><th>رقم الطلب</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th><th>الدفع</th></tr></thead><tbody>${ordersHtml}</tbody></table></div></div><div class="profile-section"><h3><i class="fa-solid fa-calendar-check"></i> الأقساط والديون</h3>${accountsHtml}</div><div class="profile-section"><h3><i class="fa-solid fa-note-sticky"></i> ملاحظات الإدارة</h3><p style="font-size:12px;color:var(--muted);white-space:pre-wrap">${escapeHTML(customer.adminNote||"لا توجد ملاحظات")}</p><button class="btn btn-warning btn-sm" onclick='editCustomerNote(${JSON.stringify(String(id))});openCustomerProfile(${JSON.stringify(String(id))})'>تعديل الملاحظة</button></div>`;
    document.getElementById("customerProfileModal").classList.add("show");
};

function subscribeInstallmentAccounts(){
    onSnapshot(collection(db,"installmentAccounts"),snapshot=>{
        installmentAccounts=snapshot.docs.map(d=>({id:d.id,...d.data()}));
        if(document.getElementById("customerProfileModal")?.classList.contains("show") && currentCustomerProfileId) openCustomerProfile(currentCustomerProfileId);
    },error=>console.warn("Installment accounts listener:",error));
}

window.recordInstallmentPayment=async function(accountId){
    const account=installmentAccounts.find(x=>x.id===accountId);if(!account)return toast("حساب التقسيط غير موجود","error");
    const remaining=Math.max(0,Number(account.remainingAmount ?? (Number(account.total||0)-Number(account.paidAmount||0))));if(remaining<=0)return toast("هذا الحساب مكتمل السداد");
    const raw=prompt(`المبلغ المتبقي ${money(remaining)}. اكتب قيمة الدفعة:`);if(raw===null)return;const amount=Number(raw);if(!Number.isFinite(amount)||amount<=0||amount>remaining)return toast("اكتب مبلغًا صحيحًا لا يتجاوز المتبقي","error");
    const paymentRef=doc(collection(db,"installmentPayments"));const accountRef=doc(db,"installmentAccounts",accountId);
    try{await runTransaction(db,async tx=>{const snap=await tx.get(accountRef);if(!snap.exists())throw new Error("ACCOUNT_NOT_FOUND");const current=snap.data();const currentPaid=Number(current.paidAmount||0);const currentRemaining=Math.max(0,Number(current.total||0)-currentPaid);if(amount>currentRemaining)throw new Error("AMOUNT_EXCEEDS_REMAINING");let left=amount;const schedule=(Array.isArray(current.schedule)?current.schedule:[]).map(item=>{const due=Math.max(0,Number(item.amount||0)-Number(item.paidAmount||0));const allocation=Math.min(left,due);left-=allocation;const paidForItem=Number(item.paidAmount||0)+allocation;return {...item,paidAmount:paidForItem,status:paidForItem>=Number(item.amount||0)?"paid":paidForItem>0?"partial":"unpaid",paidAt:paidForItem>=Number(item.amount||0)?new Date().toISOString():(item.paidAt||null)};});const newPaid=currentPaid+amount;tx.update(accountRef,{paidAmount:newPaid,remainingAmount:Math.max(0,Number(current.total||0)-newPaid),schedule,status:newPaid>=Number(current.total||0)?"paid":"active",updatedAt:serverTimestamp()});tx.set(paymentRef,{accountId,orderId:current.orderId||accountId,customerId:current.customerId,customerName:current.customerName||"",amount,createdAt:serverTimestamp(),createdBy:"admin"});});toast("تم تسجيل الدفعة وتحديث الرصيد");}catch(error){console.error(error);toast("تعذر تسجيل الدفعة: "+(error.message||"خطأ Firebase"),"error");}
};

window.toggleCustomerBlock = async function(id){
    const customer = customers.find(c=>c.id===id);
    if(!customer) return toast("لم يتم العثور على العميل","error");
    const willBlock = customer.blocked !== true;
    const actionText = willBlock ? "حظر" : "فك الحظر عن";
    if(!confirm(`هل تريد ${actionText} العميل «${customer.name || "عميل"}»؟`)) return;
    try{
        const payload = willBlock
            ? {blocked:true, blockedAt:serverTimestamp(), blockedBy:"admin"}
            : {blocked:false, blockedAt:null, blockedBy:null};
        await setDoc(noorCustomerSourceRef(customer), {...payload,name:customer.name||"عميل",customerId:id},{merge:true});
        customer.blocked=willBlock;
        toast(willBlock ? "تم حظر العميل في سجل المتجر" : "تم فك الحظر عن العميل");
        renderCustomers();
        renderChatCustomers();
    }catch(error){
        console.error("Customer block update failed:",error);
        toast("تعذر تحديث حالة الحظر. تأكد من صلاحيات Firebase.","error");
    }
};

/* حذف عميل نهائيًا من مستنده الأصلي بس (طلباته ودردشته وإشعاراته
   ما يتمسحوش). المصدر معروف من __fromStore: "root" يعني مجموعة
   العملاء العامة، وأي قيمة تانية هي معرّف متجر. لو المصدر مش
   معروف (صف جاي من طلب/شات) بنتحقق من الوجود في العامة الأول
   وبعدين مجموعة المتجر الحالي، ونمسح الموجود بس. */
let noorPendingDeleteCustomer = null;

window.deleteCustomer = function(id){
    const customer = customers.find(c=>c.id===id);
    if(!customer) return toast("لم يتم العثور على العميل","error");
    const name = customer.name || customer.customerName || customer.displayName || "عميل";
    noorPendingDeleteCustomer = {id, customer, name};
    document.getElementById("deleteCustomerConfirmText").textContent = `حذف العميل «${name}» نهائيًا؟`;
    document.getElementById("deleteCustomerConfirmModal").classList.add("show");
};

window.cancelDeleteCustomer = function(){
    noorPendingDeleteCustomer = null;
    closeModal("deleteCustomerConfirmModal");
};

window.confirmDeleteCustomer = async function(){
    const pending = noorPendingDeleteCustomer;
    if(!pending) return;
    noorPendingDeleteCustomer = null;
    closeModal("deleteCustomerConfirmModal");
    const {id, customer, name} = pending;
    try{
        let ref = null;
        if(customer.__fromStore && customer.__fromStore!=="order"){
            const knownRef = noorCustomerSourceRef(customer);
            if((await getDoc(knownRef)).exists()) ref = knownRef;
        }
        if(!ref){
            const rootRef = firestoreDoc(db,"customers",id);
            if((await getDoc(rootRef)).exists()) ref = rootRef;
            else{
                const storeRef = firestoreDoc(db,"stores",String(activeAdminStoreId||"main"),"customers",id);
                if((await getDoc(storeRef)).exists()) ref = storeRef;
            }
        }
        if(!ref) return toast("لم يتم العثور على مستند العميل لحذفه","error");
        /* v432: الحذف بيقفل الحساب نهائيًا، مش بس بيشيل الصف: بنسيب
           مستند حظر دائم في customers/{id} لكل هويات العميل المدمجة
           (google_ والقديمة المرتبطة) فيه blocked+deleted، والمتجر
           بيتحقق منه قبل الدخول فما يقدرش يرجع بنفس الحساب ولا
           يتعمل له ملف جديد. الصفوف المحذوفة بتتخفى من القائمة. */
        const identityIds=[...new Set([id,
            ...(Array.isArray(customer.__mergedIds)?customer.__mergedIds:[]),
            ...(Array.isArray(customer.linkedCustomerIds)?customer.linkedCustomerIds:[]),
            customer.uid?("google_"+customer.uid):null
        ].filter(Boolean).map(String))];
        const phoneDigits=String(customer.phone||customer.customerPhone||customer.mobile||"").replace(/\D/g,"");
        for(const identityId of identityIds){
            await setDoc(firestoreDoc(db,"customers",identityId),{
                customerId:identityId,
                uid:customer.uid||null,
                name,
                email:String(customer.email||"").trim().toLowerCase()||null,
                phone:customer.phone||customer.customerPhone||customer.mobile||null,
                phoneNormalized:phoneDigits||null,
                blocked:true, deleted:true,
                blockedAt:serverTimestamp(), deletedAt:serverTimestamp(),
                blockedBy:"admin-delete"
            });
        }
        if(ref.path!==firestoreDoc(db,"customers",id).path) await deleteDoc(ref);
        baseCustomers = baseCustomers.filter(c=>c.id!==id);
        notificationExtraCustomers = notificationExtraCustomers.filter(c=>c.id!==id);
        noorRecomputeCustomers();
        toast(`تم حذف العميل «${name}» وقفل حسابه نهائيًا`);
        renderCustomers();
        renderChatCustomers();
        populateNotificationCustomers();
        updateStats();
    }catch(error){
        console.error("Customer delete failed:",error);
        toast("تعذر حذف العميل. تأكد من صلاحيات Firebase.","error");
    }
};

window.editCustomerNote = async function(id){
    const customer = customers.find(c=>c.id===id);
    if(!customer) return toast("لم يتم العثور على العميل","error");
    const note = prompt("اكتب ملاحظة إدارية لهذا العميل (لن تظهر للعميل):", customer.adminNote || "");
    if(note === null) return;
    try{
        await setDoc(noorCustomerSourceRef(customer), {adminNote:note.trim(),name:customer.name||"عميل",customerId:id},{merge:true});
        customer.adminNote=note.trim();
        toast(note.trim() ? "تم حفظ الملاحظة الإدارية" : "تم مسح الملاحظة");
    }catch(error){
        console.error(error);
        toast("تعذر حفظ الملاحظة","error");
    }
};

function normalizePhoneForWhatsApp(phone){
    let digits = String(phone || "").replace(/[^0-9]/g,"");
    if(digits.startsWith("00")) digits = digits.slice(2);
    if(digits.startsWith("0")) digits = "20" + digits.slice(1);
    return digits;
}

window.contactCustomerWhatsApp = function(id){
    const customer = customers.find(c=>c.id===id);
    const phone = normalizePhoneForWhatsApp(customer?.phone);
    if(!phone) return toast("لا يوجد رقم هاتف مسجل لهذا العميل","error");
    window.open(`https://wa.me/${phone}`,"_blank","noopener,noreferrer");
};

window.copyCustomerDetails = async function(id){
    const customer = customers.find(c=>c.id===id);
    if(!customer) return toast("لم يتم العثور على العميل","error");
    const details = `الاسم: ${customer.name || "عميل"}\nالموبايل: ${customer.phone || "غير مسجل"}\nالمعرّف: ${customer.id}`;
    try{
        if(navigator.clipboard && window.isSecureContext){
            await navigator.clipboard.writeText(details);
        }else{
            const area = document.createElement("textarea");
            area.value = details;
            area.style.position = "fixed";
            area.style.opacity = "0";
            document.body.appendChild(area);
            area.select();
            const copied = document.execCommand("copy");
            area.remove();
            if(!copied) throw new Error("copy failed");
        }
        toast("تم نسخ بيانات العميل");
    }catch(error){
        console.error(error);
        toast("لم نتمكن من نسخ البيانات تلقائيًا","error");
    }
};

window.exportCustomersCSV = function(){
    const rows = [["الاسم","الموبايل","المعرّف","الحالة","آخر رسالة","ملاحظة إدارية","آخر نشاط"]];
    customers.forEach(c=>rows.push([
        c.name || "", c.phone || "", c.id || "", c.blocked ? "محظور" : "نشط",
        c.lastMessage || "", c.adminNote || "", c.lastSeen?.toDate ? c.lastSeen.toDate().toLocaleString("ar-EG") : ""
    ]));
    const csv = "\uFEFF" + rows.map(row=>row.map(value=>`"${String(value ?? "").replace(/"/g,'""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv],{type:"text/csv;charset=utf-8;"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `noor-customers-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast("تم تجهيز ملف العملاء للتنزيل");
};

window.openCustomerChat = function(id){

    const customer =
        customers.find(
            c=>c.id===id
        );

    if(!customer) return;

    showPage("chat");

    selectCustomer(customer);

};


function renderChatCustomers(){

    const container =
        document.getElementById(
            "chatCustomersList"
        );

    if(!customers.length){

        container.innerHTML =
            customersLoaded ? "لا يوجد عملاء" : "جاري تحميل العملاء…";

        return;
    }

    container.innerHTML =
        customers.slice().sort(function(a,b){
            const d = noorChatPriority(b).score - noorChatPriority(a).score;
            if(d) return d;
            const ta = a.lastMessageAt && a.lastMessageAt.toMillis ? a.lastMessageAt.toMillis() : 0;
            const tb = b.lastMessageAt && b.lastMessageAt.toMillis ? b.lastMessageAt.toMillis() : 0;
            return tb - ta;
        }).map(c=>`

            <div
                class="customer-item
                ${selectedCustomer?.id===c.id?"active":""}"
                onclick="openCustomerChat('${c.id}')">

                <div class="customer-avatar">

                    <i class="fa-solid fa-user"></i>

                </div>

                <div class="customer-info">

                    <strong>
                        ${escapeHTML(
                            c.name || "عميل"
                        )}
                    </strong>

                    <small>
                        ${c.blocked === true ? "⛔ هذا العميل محظور" : escapeHTML(c.lastMessage || "لا توجد رسائل")}${Array.isArray(c.complaintTickets)&&c.complaintTickets.some(t=>t&&t.status!=="تم الحل")?" · 🎫 شكوى مفتوحة":""}${noorPriorityBadge(c)}
                    </small>

                </div>

            </div>

        `)
        .join("");

}


/* ===== مرحلة 2: حضور الموظف + تذاكر الشكاوى =====
   الحضور العام في settings/store.chatPresence، و«بيكتب الآن» على مستند العميل.
   التذاكر محفوظة على مستند العميل complaintTickets، وتحديث حالتها من هنا. */
let noorAdminPresenceTimer=null, noorAdminTypingLast=0;
async function noorAdminPresenceBeat(){
    try{
        await setDoc(doc(db,"settings","store"),
            {chatPresence:{online:!document.hidden,lastSeenAt:Date.now()}},{merge:true});
    }catch(e){ /* قبل تسجيل الدخول أو بلا صلاحية: نتدهور بهدوء ونعيد المحاولة */ }
}
function noorAdminPresenceStart(){
    if(noorAdminPresenceTimer) return;
    noorAdminPresenceBeat();
    noorAdminPresenceTimer=setInterval(noorAdminPresenceBeat,45000);
    document.addEventListener("visibilitychange",noorAdminPresenceBeat);
    window.addEventListener("pagehide",function(){
        try{ setDoc(doc(db,"settings","store"),{chatPresence:{online:false,lastSeenAt:Date.now()}},{merge:true}).catch(function(){}); }catch(e){}
    });
}
setTimeout(noorAdminPresenceStart,3000);
window.noorAdminTyping=function(){
    try{
        if(!selectedCustomer||!selectedCustomer.id) return;
        const now=Date.now();
        if(now-noorAdminTypingLast<2500) return;
        noorAdminTypingLast=now;
        updateDoc(noorCustomerSourceRef(selectedCustomer),{adminTypingAt:now}).catch(function(){});
    }catch(e){}
};
function noorRenderComplaintTickets(customer){
    const box=document.getElementById("adminComplaintTickets");
    if(!box) return;
    const list=(customer&&Array.isArray(customer.complaintTickets))?customer.complaintTickets:[];
    if(!list.length){ box.innerHTML=""; return; }
    const statuses=["جديدة","قيد المتابعة","تم الحل"];
    box.innerHTML='<div style="border:1px solid rgba(245,158,11,.45);background:rgba(245,158,11,.08);border-radius:12px;padding:10px 12px;margin:10px 0">'
        +'<strong style="font-size:13px">🎫 تذاكر شكاوى العميل ('+list.length+')</strong>'
        +list.slice().reverse().map(function(t){
            const opts=statuses.map(function(st){
                return '<option value="'+st+'"'+(t.status===st?" selected":"")+'>'+st+'</option>';
            }).join("");
            return '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;font-size:12px">'
                +'<strong dir="ltr">'+escapeHTML(t.id||"")+'</strong>'
                +'<span style="flex:1;min-width:140px">'+escapeHTML(String(t.details||"").slice(0,160))+'</span>'
                +'<select onchange="noorUpdateComplaintStatus(\''+escapeHTML(String(t.id||""))+'\',this.value)" style="padding:5px 8px;border-radius:8px">'+opts+'</select></div>';
        }).join("")+'</div>';
}


/* ===== مرحلة 5: طابور أولوية المحادثات + ردود مقترحة للموظف =====
   الأولوية من بيانات حقيقية على مستند العميل: شكوى مفتوحة، تنبيهات،
   أسئلة لم تُفهم، كلمات عاجلة في آخر رسالة، ومدة الانتظار. */
function noorChatPriority(c, nowMs){
    const now = Number(nowMs) || Date.now();
    let score = 0; const reasons = [];
    if(!c || c.blocked === true) return {score:-100, level:"عادي", reasons:[]};
    const openTickets = (Array.isArray(c.complaintTickets)?c.complaintTickets:[]).filter(t=>t&&t.status!=="تم الحل").length;
    if(openTickets){ score += 50 + openTickets*5; reasons.push("🎫 شكوى مفتوحة"); }
    (Array.isArray(c.assistantTraining)?c.assistantTraining:[]).slice(-10).forEach(function(e){
        if(!e) return;
        if(e.kind==="spam_alert"){ score += 15; if(!reasons.includes("⚠️ تنبيه سبام")) reasons.push("⚠️ تنبيه سبام"); }
        else if(e.kind==="bad_reply"){ score += 10; if(!reasons.includes("👎 رد غير مفيد")) reasons.push("👎 رد غير مفيد"); }
        else if(e.kind==="unknown"){ score += 6; if(!reasons.includes("❓ سؤال لم يُفهم")) reasons.push("❓ سؤال لم يُفهم"); }
    });
    const last = String(c.lastMessage||"");
    if(/(شكوى|شكوي|زعلان|غضبان|مكسور|تالف|بايظ|غلط|اتأخر|تأخير)/.test(last)){ score += 25; reasons.push("رسالة عاجلة"); }
    else if(/(بكام|سعر|اطلب|طلب|موجود|متوفر|توصيل|شحن)/.test(last)){ score += 12; reasons.push("نية شراء"); }
    const at = c.lastMessageAt && c.lastMessageAt.toMillis ? c.lastMessageAt.toMillis()
        : (c.lastMessageAt ? new Date(c.lastMessageAt).getTime() : 0);
    if(at && last){
        const waitH = (now - at) / 36e5;
        if(waitH >= 1){ score += Math.min(20, Math.floor(waitH)*2); reasons.push("مستني من " + (waitH>=24?Math.floor(waitH/24)+" يوم":Math.floor(waitH)+" ساعة")); }
    }
    return {score:score, level: score>=50?"عاجل":score>=15?"مهم":"عادي", reasons:reasons.slice(0,3)};
}
function noorPriorityBadge(c){
    const pr = noorChatPriority(c);
    if(pr.level==="عادي") return "";
    const icon = pr.level==="عاجل" ? "🔴" : "🟡";
    return ' <span class="noor-tag-mini" title="'+escapeHTML(pr.reasons.join(" · "))+'">'+icon+" "+pr.level+(pr.reasons.length?" · "+escapeHTML(pr.reasons[0]):"")+"</span>";
}
window.__noorChatPriority = noorChatPriority;
/* ردود مقترحة من سياق آخر رسالة عميل: تملأ خانة الكتابة ولا تُرسل وحدها */
function noorSuggestedReplies(customer, messages){
    const msgs = Array.isArray(messages) ? messages : [];
    const lastCust = msgs.slice().reverse().find(m=>m && m.sender==="customer" && !m.auto && m.text);
    const t = String((lastCust && lastCust.text) || (customer && customer.lastMessage) || "");
    const name = String((customer && customer.name) || "").trim().split(" ")[0];
    const hello = name ? ("أهلًا يا " + name + " 😊 ") : "أهلًا بيك 😊 ";
    const out = [];
    if(/(شكوى|شكوي|زعلان|مكسور|تالف|بايظ|غلط|اتأخر)/.test(t)){
        out.push(hello + "أنا آسف جدًا على اللي حصل 🙏 دي مش تجربتنا المعتادة. ابعتلي صورة المشكلة ورقم الطلب، وهنحلها معاك على طول.");
        out.push("حقك عليا، سجلت شكواك وبتابعها بنفسي. هرد عليك هنا أول ما أوصل لحل.");
    } else if(/(بكام|سعر|كام تمن|ثمن)/.test(t)){
        out.push(hello + "السعر الحالي هأكدهولك دلوقتي من صفحة المنتج. تحب أضيفهولك للسلة ولا تدور على مقاس/لون معين؟");
        out.push("لو تبعت صورة المنتج أو اسمه بالظبط، أقولك سعره ومتوفر ولا لأ على طول 📷");
    } else if(/(توصيل|شحن|بتوصلوا|يوصل)/.test(t)){
        out.push(hello + "بنوصل في المحلة والغربية، ورسوم التوصيل حسب المنطقة وبتظهر قبل تأكيد الطلب. إنت منين وأقولك الرقم بالظبط؟");
    } else if(/(عنوان|موقعكم|مكانكم|منين|المحل فين)/.test(t)){
        out.push(hello + "إحنا في كفر الثعبانية بجانب مكتبة الشحات – المحلة الكبرى، وشغالين يوميًا من 9 الصبح لحد 11 بالليل. تنورنا في المحل أو نجهزلك طلب توصيل.");
    } else if(/(مواعيد|بتفتحوا|بتقفلوا|فاتحين)/.test(t)){
        out.push(hello + "شغالين يوميًا من 9 الصبح لحد 11 بالليل. أقدر أساعدك في إيه؟");
    } else if(/(دفع|ادفع|كاش|فيزا|فودافون)/.test(t)){
        out.push(hello + "الدفع كاش عند الاستلام، أو فودافون كاش لو تحب تحوّل قبلها. تحب نكمل الطلب؟");
    } else if(/(طلب|اوردر|وصل|متابعه|حاله)/.test(t)){
        out.push(hello + "ابعتلي رقم الطلب وأراجعلك حالته على طول. ولو طلبت من الشات هنا، الرقم بيبدأ بـ chat_.");
    } else if(/(صوره|صورة|اسعر|تسعير)/.test(t)){
        out.push(hello + "ابعت صورة واضحة للمنتج هنا أو على واتساب، ولو فيه مقاس اكتبه معاها، وهنقولك سعره ومتوفر ولا لأ 📷");
    } else if(/(شكرا|تسلم|جزاك)/.test(t)){
        out.push("العفو، تحت أمرك دايمًا 😊 نورت متجر النور، ولو احتجت أي حاجة إحنا موجودين.");
    } else if(/(سلام|اهلا|ازيك|عامل ايه|صباح|مساء)/.test(t)){
        out.push(hello + "نورت متجر النور. بتدور على حاجة معينة ولا أوريك أقسام المتجر؟");
    }
    out.push(hello + "تحت أمرك، قولي أقدر أساعدك في إيه بالظبط؟");
    return out.slice(0,3);
}
window.__noorSuggestedReplies = noorSuggestedReplies;
let noorSuggestedCache = [];
function noorRenderSuggestedReplies(customer, messages){
    const box = document.getElementById("adminSuggestedReplies");
    if(!box) return;
    if(!customer){ box.innerHTML=""; return; }
    noorSuggestedCache = noorSuggestedReplies(customer, messages);
    box.innerHTML = '<span style="font-size:11px;color:#64748b;font-weight:700">💡 ردود مقترحة (تملأ الخانة، راجعها قبل الإرسال):</span> '
        + noorSuggestedCache.map(function(t,i){
            return '<button type="button" onclick="noorUseSuggestedReply('+i+')" title="'+escapeHTML(t)+'" style="margin:2px;padding:5px 10px;border-radius:999px;border:1px solid rgba(245,158,11,.5);background:rgba(245,158,11,.08);font-size:11px;cursor:pointer;max-width:100%">'+escapeHTML(t.length>60?t.slice(0,60)+"…":t)+"</button>";
        }).join("");
}
window.noorUseSuggestedReply = function(i){
    const inp = document.getElementById("adminChatInput");
    if(!inp || !noorSuggestedCache[i]) return;
    inp.value = noorSuggestedCache[i];
    inp.focus();
    try{ window.noorAdminTyping(); }catch(e){}
};
window.noorRenderSuggestedReplies = noorRenderSuggestedReplies;

function noorRenderAssistantTraining(customer){
    const box=document.getElementById("adminAssistantTraining");
    if(!box) return;
    const list=(customer&&Array.isArray(customer.assistantTraining))?customer.assistantTraining:[];
    if(!list.length){ box.innerHTML=""; return; }
    const labels={unknown:"سؤال لم يفهمه المساعد",rating:"تقييم رد",bad_reply:"رد غير مفيد",correction:"تصحيح من العميل",spam_alert:"⚠️ تنبيه سبام/رابط مشبوه",product_ask:"سؤال عن منتج",welcome_ab:"تفاعل مع الترحيب",internet_answer:"🌐 إجابة من الإنترنت (راجعها قبل تعليمها)",sensitive:"⚠️ سؤال حساس"};
    box.innerHTML='<div style="border:1px solid rgba(37,99,235,.4);background:rgba(37,99,235,.07);border-radius:12px;padding:10px 12px;margin:10px 0">'
        +'<strong style="font-size:13px">🧠 تدريب المساعد ('+list.length+')</strong>'
        +list.slice().reverse().slice(0,15).map(function(e){
            return '<div style="margin-top:7px;font-size:12px;line-height:1.7"><strong>'+escapeHTML(labels[e.kind]||e.kind||"ملاحظة")+(e.stars?" "+escapeHTML(String(e.stars))+"/5":"")+':</strong> '+escapeHTML(String(e.text||"").slice(0,220))
              +(e.answer?'<div style="color:#475569">الرد: '+escapeHTML(String(e.answer).slice(0,300))+'</div>':"")
              +(e.source?'<div style="color:#64748b;font-size:11px">المصدر: '+escapeHTML(String(e.source).slice(0,200))+'</div>':"")+'</div>';
        }).join("")+'</div>';
}
/* ===== مرحلة 4: لوحة تحكم الدردشة الذكية =====
   إحصاءات من البيانات المحفوظة فعليًا على مستندات العملاء فقط:
   محادثات، تذاكر مفتوحة، تقييمات، أسئلة غير مفهومة، تنبيهات سبام،
   أكثر منتجات سُئل عنها، وتفاعل ترحيب A/B. بلا أي أرقام مخترعة. */
function noorChatDashboardStats(list){
    const rows=Array.isArray(list)?list:[];
    const stats={customers:rows.length,conversations:0,openTickets:0,totalTickets:0,
        ratings:0,ratingSum:0,unknown:0,spam:0,badReplies:0,products:{},welcomeA:0,welcomeB:0};
    rows.forEach(function(c){
        if(!c) return;
        if(c.lastMessage||c.lastMessageAt) stats.conversations++;
        (Array.isArray(c.complaintTickets)?c.complaintTickets:[]).forEach(function(t){
            if(!t) return; stats.totalTickets++;
            if(t.status!=="تم الحل") stats.openTickets++;
        });
        (Array.isArray(c.assistantTraining)?c.assistantTraining:[]).forEach(function(e){
            if(!e) return;
            if(e.kind==="rating"&&Number(e.stars)){ stats.ratings++; stats.ratingSum+=Number(e.stars); }
            else if(e.kind==="unknown") stats.unknown++;
            else if(e.kind==="spam_alert") stats.spam++;
            else if(e.kind==="bad_reply") stats.badReplies++;
            else if(e.kind==="product_ask"&&(e.product||e.text)){
                const name=String(e.product||e.text).slice(0,80);
                stats.products[name]=(stats.products[name]||0)+1;
            }
            else if(e.kind==="welcome_ab"){
                if(e.variant==="A") stats.welcomeA++;
                else if(e.variant==="B") stats.welcomeB++;
            }
        });
    });
    stats.avgRating=stats.ratings?Math.round(stats.ratingSum/stats.ratings*10)/10:null;
    stats.topProducts=Object.keys(stats.products).map(function(name){return {name:name,count:stats.products[name]};})
        .sort(function(a,b){return b.count-a.count;}).slice(0,5);
    return stats;
}
function noorRenderChatDashboard(){
    const box=document.getElementById("noorChatDashboardBody");
    if(!box) return;
    const s=noorChatDashboardStats(typeof customers!=="undefined"?customers:[]);
    const card=function(label,value,sub){
        return '<div style="flex:1;min-width:130px;border:1px solid rgba(148,163,184,.35);border-radius:12px;padding:10px 12px">'
            +'<div style="font-size:20px;font-weight:900">'+escapeHTML(String(value))+'</div>'
            +'<div style="font-size:12px;font-weight:700;margin-top:2px">'+escapeHTML(label)+'</div>'
            +(sub?'<div style="font-size:11px;color:#64748b;margin-top:2px">'+escapeHTML(sub)+'</div>':'')+'</div>';
    };
    box.innerHTML='<div style="display:flex;gap:10px;flex-wrap:wrap">'
        +card("محادثات عملاء",s.conversations,"من "+s.customers+" عميل مسجل")
        +card("🎫 تذاكر مفتوحة",s.openTickets,"من "+s.totalTickets+" تذكرة")
        +card("⭐ متوسط التقييم",s.avgRating===null?"—":s.avgRating+"/5",s.ratings+" تقييم")
        +card("❓ أسئلة لم يفهمها",s.unknown,"في قائمة تدريب المساعد")
        +card("⚠️ تنبيهات سبام",s.spam,"روابط/تكرار/إساءة")
        +card("👎 ردود غير مفيدة",s.badReplies,"تحتاج مراجعة")
        +'</div>'
        +'<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">'
        +'<div style="flex:2;min-width:220px;border:1px solid rgba(148,163,184,.35);border-radius:12px;padding:10px 12px">'
        +'<strong style="font-size:13px">🔎 أكثر منتجات سُئل عنها في الدردشة</strong>'
        +(s.topProducts.length
            ? s.topProducts.map(function(p,i){return '<div style="font-size:12px;margin-top:6px">'+(i+1)+") "+escapeHTML(p.name)+" — "+p.count+" سؤال</div>";}).join("")
            : '<div style="font-size:12px;color:#64748b;margin-top:6px">لسه مفيش أسئلة منتجات مسجلة من الدردشة.</div>')
        +'</div>'
        +'<div style="flex:1;min-width:180px;border:1px solid rgba(148,163,184,.35);border-radius:12px;padding:10px 12px">'
        +'<strong style="font-size:13px">🧪 اختبار رسالة الترحيب</strong>'
        +'<div style="font-size:12px;margin-top:6px">نسخة A: '+s.welcomeA+" تفاعل</div>"
        +'<div style="font-size:12px;margin-top:4px">نسخة B: '+s.welcomeB+" تفاعل</div>"
        +'<div style="font-size:11px;color:#64748b;margin-top:6px">التفاعل = أول رسالة من العميل بعد رؤية الترحيب.</div>'
        +'</div></div>'
        +noorPhase6DashboardHtml()
        +noorPhase10DashboardHtml(typeof customers!=="undefined"?customers:[])
        +noorPhase15DashboardHtml(typeof customers!=="undefined"?customers:[]);
}

/* ===== مرحلة 6: شرائح عملاء + تعلّم من الأسئلة غير المفهومة =====
   الشرائح من بيانات حقيقية على مستند العميل فقط، بلا توقع شراء.
   الرد المتعلم يُحفظ في settings/store.assistantLearnedReplies (إعدادات عامة
   يقرأها المساعد) فلا تضع فيه أي بيانات خاصة. */
function noorCustomerSegments(list, nowMs){
    const now=Number(nowMs)||Date.now();
    const seg={fresh:0,returning:0,openTicket:0,cartReminder:0,categories:{},total:0};
    (Array.isArray(list)?list:[]).forEach(function(c){
        if(!c) return; seg.total++;
        const created=c.createdAt&&c.createdAt.toMillis?c.createdAt.toMillis():(c.createdAt?new Date(c.createdAt).getTime():0);
        const last=c.lastMessageAt&&c.lastMessageAt.toMillis?c.lastMessageAt.toMillis():(c.lastMessageAt?new Date(c.lastMessageAt).getTime():0);
        if(created&&now-created<7*24*36e5) seg.fresh++;
        else if(last&&now-last<30*24*36e5) seg.returning++;
        if((Array.isArray(c.complaintTickets)?c.complaintTickets:[]).some(t=>t&&t.status!=="تم الحل")) seg.openTicket++;
        const mem=c.assistantMemory||{};
        if(mem.cartReminderOptIn) seg.cartReminder++;
        const cat=mem.prefCategory||"";
        if(cat) seg.categories[cat]=(seg.categories[cat]||0)+1;
    });
    seg.topCategories=Object.keys(seg.categories).map(function(name){return {name:name,count:seg.categories[name]};})
        .sort(function(a,b){return b.count-a.count;}).slice(0,5);
    return seg;
}
function noorUnknownGroups(list){
    const groups={};
    (Array.isArray(list)?list:[]).forEach(function(c){
        (Array.isArray(c&&c.assistantTraining)?c.assistantTraining:[]).forEach(function(e){
            if(!e||e.kind!=="unknown"||!e.text) return;
            const key=String(e.text).trim().replace(/\s+/g," ").slice(0,160);
            if(!key) return;
            if(!groups[key]) groups[key]={question:key,count:0,lastAt:0};
            groups[key].count++;
            groups[key].lastAt=Math.max(groups[key].lastAt,Number(e.at)||0);
        });
    });
    return Object.values(groups).sort(function(a,b){return b.count-a.count||b.lastAt-a.lastAt;}).slice(0,8);
}
let noorUnknownCache=[];
function noorPhase6DashboardHtml(){
    const rows=typeof customers!=="undefined"?customers:[];
    const seg=noorCustomerSegments(rows);
    noorUnknownCache=noorUnknownGroups(rows);
    const chip=function(label,value){return '<span style="display:inline-block;margin:2px;padding:5px 10px;border-radius:999px;border:1px solid rgba(148,163,184,.4);font-size:12px"><strong>'+escapeHTML(String(value))+'</strong> '+escapeHTML(label)+'</span>';};
    let html='<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">'
      +'<div style="flex:1;min-width:240px;border:1px solid rgba(148,163,184,.35);border-radius:12px;padding:10px 12px">'
      +'<strong style="font-size:13px">👥 شرائح العملاء (بيانات حقيقية)</strong><div style="margin-top:6px">'
      +chip("جديد آخر 7 أيام",seg.fresh)+chip("راجع آخر 30 يوم",seg.returning)
      +chip("🎫 عنده تذكرة مفتوحة",seg.openTicket)+chip("🛒 مفعّل تذكير السلة",seg.cartReminder)
      +'</div>'
      +(seg.topCategories.length?'<div style="font-size:12px;margin-top:6px">أقسام مهتمين بيها: '+seg.topCategories.map(function(c){return escapeHTML(c.name)+" ("+c.count+")";}).join(" · ")+'</div>':'<div style="font-size:12px;color:#64748b;margin-top:6px">لسه مفيش قسم مفضل مسجل من الدردشة.</div>')
      +'</div>'
      +'<div style="flex:2;min-width:280px;border:1px solid rgba(37,99,235,.35);border-radius:12px;padding:10px 12px">'
      +'<strong style="font-size:13px">🧠 علّم المساعد: أسئلة لم يفهمها</strong>'
      +'<div style="font-size:11px;color:#64748b;margin-top:2px">اكتب الرد الصح واحفظه، والمساعد هيستخدمه لما نفس السؤال يتكرر. لا تكتب بيانات خاصة هنا.</div>';
    if(!noorUnknownCache.length) html+='<div style="font-size:12px;color:#64748b;margin-top:6px">لسه مفيش أسئلة غير مفهومة مسجلة.</div>';
    html+=noorUnknownCache.map(function(g,i){
        return '<div style="margin-top:10px;font-size:12px"><strong>«'+escapeHTML(g.question)+'»</strong> <span style="color:#64748b">× '+g.count+'</span>'
          +'<div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap"><input id="noorLearnedReply'+i+'" class="form-control" style="flex:1;min-width:200px" placeholder="اكتب الرد الجاهز هنا">'
          +'<button type="button" onclick="noorSaveLearnedReply('+i+')" style="padding:6px 12px;border-radius:8px;cursor:pointer">حفظ الرد</button></div></div>';
    }).join("");
    html+='</div></div>';
    html+=noorPhase7DashboardHtml(rows);
    html+=noorPhase8DashboardHtml(rows);
    return html;
}
/* ===== مرحلة 7: إجابات إنترنت بانتظار مراجعة الإدارة قبل تعليمها =====
   إجابة الإنترنت لا تُحفظ كحقيقة متجر تلقائيًا؛ أحمد يراجعها ويحررها
   ثم يحفظها ردًا متعلمًا بنفس آلية المرحلة السادسة. */
function noorInternetGroups(list){
    const groups={};
    (Array.isArray(list)?list:[]).forEach(function(c){
        (Array.isArray(c&&c.assistantTraining)?c.assistantTraining:[]).forEach(function(e){
            if(!e||e.kind!=="internet_answer"||!e.text) return;
            const key=String(e.text).trim().replace(/\s+/g," ").slice(0,160);
            if(!key) return;
            if(!groups[key]) groups[key]={question:key,answer:String(e.answer||"").slice(0,420),source:String(e.source||"").slice(0,300),count:0,lastAt:0};
            groups[key].count++;
            if(Number(e.at)>=groups[key].lastAt){ groups[key].lastAt=Number(e.at)||0; if(e.answer) groups[key].answer=String(e.answer).slice(0,420); if(e.source) groups[key].source=String(e.source).slice(0,300); }
        });
    });
    return Object.values(groups).sort(function(a,b){return b.count-a.count||b.lastAt-a.lastAt;}).slice(0,8);
}
let noorInternetCache=[];
function noorPhase7DashboardHtml(rows){
    noorInternetCache=noorInternetGroups(rows);
    let html='<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">'
      +'<div style="flex:1;min-width:280px;border:1px solid rgba(22,163,74,.4);border-radius:12px;padding:10px 12px">'
      +'<strong style="font-size:13px">🌐 إجابات جابها المساعد من الإنترنت — راجعها قبل ما تعلّمها</strong>'
      +'<div style="font-size:11px;color:#64748b;margin-top:2px">دي مش حقائق متجر. عدّل الرد لو حابب واحفظه، والمساعد هيستخدمه لما السؤال يتكرر من غير ما يدور تاني.</div>';
    if(!noorInternetCache.length) html+='<div style="font-size:12px;color:#64748b;margin-top:6px">لسه مفيش إجابات إنترنت مسجلة.</div>';
    html+=noorInternetCache.map(function(g,i){
        return '<div style="margin-top:10px;font-size:12px"><strong>«'+escapeHTML(g.question)+'»</strong> <span style="color:#64748b">× '+g.count+'</span>'
          +(g.source?'<div style="color:#64748b;font-size:11px">المصدر: '+escapeHTML(g.source)+'</div>':"")
          +'<div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap"><input id="noorInternetReply'+i+'" class="form-control" style="flex:1;min-width:220px" value="'+escapeHTML(g.answer)+'" placeholder="راجع الرد وعدّله هنا">'
          +'<button type="button" onclick="noorSaveInternetReply('+i+')" style="padding:6px 12px;border-radius:8px;cursor:pointer">احفظ الرد ده؟</button></div></div>';
    }).join("");
    html+='</div></div>';
    return html;
}
window.noorSaveInternetReply=async function(i){
    try{
        const g=noorInternetCache[i]; const inp=document.getElementById("noorInternetReply"+i);
        const answer=String((inp&&inp.value)||"").trim().slice(0,900);
        if(!g||!answer) return toast("راجع الرد الأول","error");
        const ref=doc(db,"settings","store");
        const snap=await getDoc(ref);
        const existing=snap.exists()&&Array.isArray(snap.data().assistantLearnedReplies)?snap.data().assistantLearnedReplies:[];
        const list=existing.filter(function(x){return x&&x.q!==g.question;}).concat([{q:g.question,a:answer,at:Date.now(),source:g.source||null}]).slice(-60);
        await setDoc(ref,{assistantLearnedReplies:list,updatedAt:serverTimestamp()},{merge:true});
        toast("اتحفظ الرد بعد مراجعتك ✅");
    }catch(e){ console.error(e); toast("تعذر حفظ الرد","error"); }
};
window.__noorInternetGroups=noorInternetGroups;
/* ===== مرحلة 8: لوحة جودة ردود من بيانات حقيقية =====
   نسبة فهم تقريبية من أحداث التدريب المسجلة فقط: أحداث مفهومة
   (سؤال منتج/إجابة إنترنت/تقييم) مقابل أسئلة لم يفهمها. ليست قياسًا
   لكل الرسائل، وتُعرض بصراحة بهذا الحد. */
function noorReplyQuality(list){
    const q={unknown:0,internet:0,productAsk:0,ratings:0,ratingSum:0,bad:0,sensitive:0,questions:{}};
    (Array.isArray(list)?list:[]).forEach(function(c){
        (Array.isArray(c&&c.assistantTraining)?c.assistantTraining:[]).forEach(function(e){
            if(!e) return;
            if(e.kind==="unknown"){ q.unknown++; }
            else if(e.kind==="internet_answer"){ q.internet++; }
            else if(e.kind==="product_ask"){ q.productAsk++; }
            else if(e.kind==="rating"&&Number(e.stars)){ q.ratings++; q.ratingSum+=Number(e.stars); }
            else if(e.kind==="bad_reply"){ q.bad++; }
            else if(e.kind==="sensitive"){ q.sensitive++; }
            if((e.kind==="unknown"||e.kind==="internet_answer")&&e.text){
                const key=String(e.text).trim().replace(/\s+/g," ").slice(0,120);
                if(key) q.questions[key]=(q.questions[key]||0)+1;
            }
        });
    });
    const understood=q.productAsk+q.internet+q.ratings;
    const total=understood+q.unknown;
    q.understood=understood; q.total=total;
    q.understandPct=total?Math.round(understood/total*100):null;
    q.avgRating=q.ratings?Math.round(q.ratingSum/q.ratings*10)/10:null;
    q.topQuestions=Object.keys(q.questions).map(function(k){return {question:k,count:q.questions[k]};})
        .sort(function(a,b){return b.count-a.count;}).slice(0,5);
    return q;
}
function noorPhase8DashboardHtml(rows){
    const q=noorReplyQuality(rows);
    const chip=function(label,value){return '<span style="display:inline-block;margin:2px;padding:5px 10px;border-radius:999px;border:1px solid rgba(148,163,184,.4);font-size:12px"><strong>'+escapeHTML(String(value))+'</strong> '+escapeHTML(label)+'</span>';};
    let html='<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">'
      +'<div style="flex:1;min-width:280px;border:1px solid rgba(245,158,11,.45);border-radius:12px;padding:10px 12px">'
      +'<strong style="font-size:13px">📊 جودة ردود المساعد (بيانات حقيقية)</strong>'
      +'<div style="font-size:11px;color:#64748b;margin-top:2px">نسبة الفهم تقريبية من أحداث التدريب المسجلة فقط، مش من كل الرسائل.</div>'
      +'<div style="margin-top:6px">'
      +chip("نسبة فهم تقريبية",q.understandPct===null?"—":q.understandPct+"%")
      +chip("❓ لم يفهمها",q.unknown)
      +chip("🌐 إجابات إنترنت",q.internet)
      +chip("🛒 أسئلة منتجات",q.productAsk)
      +chip("⭐ متوسط التقييم",q.avgRating===null?"—":q.avgRating+"/5 ("+q.ratings+")")
      +chip("👎 ردود غير مفيدة",q.bad)
      +chip("⚠️ أسئلة حساسة",q.sensitive)
      +'</div>';
    if(q.topQuestions.length){
        html+='<div style="font-size:12px;margin-top:8px"><strong>أكثر أسئلة تعثر فيها أو دور لها على النت:</strong>'
          +q.topQuestions.map(function(x,i){return '<div style="margin-top:4px">'+(i+1)+') «'+escapeHTML(x.question)+'» × '+x.count+'</div>';}).join("")
          +'</div>';
    } else {
        html+='<div style="font-size:12px;color:#64748b;margin-top:6px">لسه مفيش أسئلة متعثرة مسجلة.</div>';
    }
    html+='</div></div>';
    return html;
}
window.__noorReplyQuality=noorReplyQuality;

/* ===== مرحلة 10: تنبيهات لوحة الإدارة + تصدير تقرير دردشة/تذاكر =====
   من بيانات العملاء المحفوظة فعليًا فقط، بلا أرقام مخترعة. */
function noorAdminChatAlerts(list){
    const rows=Array.isArray(list)?list:[];
    const alerts={openTickets:0,spam:0,badReplies:0,urgent:0,repeatedUnknown:[],topUrgent:[]};
    const unknownCounts={};
    rows.forEach(function(c){
        if(!c) return;
        const tickets=(Array.isArray(c.complaintTickets)?c.complaintTickets:[]).filter(t=>t&&t.status!=="تم الحل");
        alerts.openTickets+=tickets.length;
        (Array.isArray(c.assistantTraining)?c.assistantTraining:[]).forEach(function(e){
            if(!e) return;
            if(e.kind==="spam_alert") alerts.spam++;
            else if(e.kind==="bad_reply") alerts.badReplies++;
            else if(e.kind==="unknown"&&e.text){
                const key=String(e.text).trim().replace(/\s+/g," ").slice(0,140);
                if(key) unknownCounts[key]=(unknownCounts[key]||0)+1;
            }
        });
        const pr=(typeof noorChatPriority==="function")?noorChatPriority(c):{score:0,level:"عادي",reasons:[]};
        if(pr.level==="عاجل"){
            alerts.urgent++;
            alerts.topUrgent.push({id:c.id,name:c.name||"عميل",score:pr.score,reasons:pr.reasons||[]});
        }
    });
    alerts.repeatedUnknown=Object.keys(unknownCounts)
        .map(function(k){return {question:k,count:unknownCounts[k]};})
        .filter(function(x){return x.count>=2;})
        .sort(function(a,b){return b.count-a.count;}).slice(0,5);
    alerts.topUrgent.sort(function(a,b){return b.score-a.score;});
    alerts.topUrgent=alerts.topUrgent.slice(0,5);
    return alerts;
}
function noorPhase10DashboardHtml(rows){
    const a=noorAdminChatAlerts(rows);
    const chip=function(label,value){return '<span style="display:inline-block;margin:2px;padding:5px 10px;border-radius:999px;border:1px solid rgba(148,163,184,.4);font-size:12px"><strong>'+escapeHTML(String(value))+'</strong> '+escapeHTML(label)+'</span>';};
    let html='<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">'
      +'<div style="flex:1;min-width:280px;border:1px solid rgba(220,38,38,.4);border-radius:12px;padding:10px 12px">'
      +'<strong style="font-size:13px">🔔 تنبيهات الإدارة</strong>'
      +'<div style="margin-top:6px">'
      +chip("🎫 تذاكر مفتوحة",a.openTickets)
      +chip("🔴 محادثات عاجلة",a.urgent)
      +chip("⚠️ تنبيهات سبام",a.spam)
      +chip("👎 ردود غير مفيدة",a.badReplies)
      +chip("❓ أسئلة متكررة لم تُفهم",a.repeatedUnknown.length)
      +'</div>';
    if(a.topUrgent.length){
        html+='<div style="font-size:12px;margin-top:8px"><strong>أولوية الرد:</strong>'
          +a.topUrgent.map(function(c){
              return '<div style="margin-top:5px;display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span>🔴 '+escapeHTML(c.name)
                +(c.reasons.length?' — '+escapeHTML(c.reasons.join(" · ")):"")+'</span>'
                +'<button type="button" onclick="openCustomerChat(\''+escapeHTML(String(c.id||""))+'\')" style="padding:4px 10px;border-radius:8px;cursor:pointer">افتح المحادثة</button></div>';
          }).join("")+'</div>';
    }
    if(a.repeatedUnknown.length){
        html+='<div style="font-size:12px;margin-top:8px"><strong>أسئلة متكررة محتاجة تعليم:</strong>'
          +a.repeatedUnknown.map(function(x,i){return '<div style="margin-top:4px">'+(i+1)+') «'+escapeHTML(x.question)+'» × '+x.count+'</div>';}).join("")
          +'</div>';
    }
    if(!a.topUrgent.length&&!a.repeatedUnknown.length)
        html+='<div style="font-size:12px;color:#64748b;margin-top:6px">مفيش تنبيهات عاجلة دلوقتي.</div>';
    html+='<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">'
      +'<button type="button" onclick="noorExportChatReport()" style="padding:7px 14px;border-radius:9px;cursor:pointer">📄 تصدير تقرير الدردشة والتذاكر</button>'
      +'<button type="button" onclick="noorExportSelectedChat()" style="padding:7px 14px;border-radius:9px;cursor:pointer">💬 تصدير المحادثة المفتوحة</button>'
      +'</div></div></div>';
    return html;
}

/* ===== مرحلة 15: إدارة وتدريب وجودة وأمان عميل =====
   اتجاه جودة بالأيام، تجميع أسئلة متشابهة بعد تطبيع عربي، تصدير تدريب CSV،
   وإدارة الردود المتعلمة (تفعيل/إيقاف دون حذفها) من إعدادات المتجر. */
function noorTrainingNorm(value){
    return String(value||"").replace(/[٠-٩]/g,function(d){return "٠١٢٣٤٥٦٧٨٩".indexOf(d);})
      .replace(/[\u064B-\u0652\u0670\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي")
      .replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي")
      .replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim().toLowerCase();
}
function noorPhase15Quality(list, nowMs){
    const now=Number(nowMs)||Date.now();
    const days=[];
    for(let i=6;i>=0;i--){
        const d=new Date(now-i*86400000);
        days.push({key:d.toISOString().slice(0,10),label:d.toLocaleDateString("ar-EG",{weekday:"short"}),unknown:0,understood:0,bad:0,spam:0,sensitive:0});
    }
    const byDay={}; days.forEach(function(d){byDay[d.key]=d;});
    const groups={}; const kinds={};
    (Array.isArray(list)?list:[]).forEach(function(c){
        (Array.isArray(c&&c.assistantTraining)?c.assistantTraining:[]).forEach(function(e){
            if(!e) return;
            kinds[e.kind||"other"]=(kinds[e.kind||"other"]||0)+1;
            const at=Number(e.at)||0;
            const day=at?byDay[new Date(at).toISOString().slice(0,10)]:null;
            if(day){
                if(e.kind==="unknown") day.unknown++;
                else if(e.kind==="product_ask"||e.kind==="internet_answer"||e.kind==="rating") day.understood++;
                else if(e.kind==="bad_reply") day.bad++;
                else if(e.kind==="spam_alert") day.spam++;
                else if(e.kind==="sensitive") day.sensitive++;
            }
            if(e.kind==="unknown"&&e.text){
                const key=noorTrainingNorm(e.text).slice(0,160);
                if(key){
                    if(!groups[key]) groups[key]={question:String(e.text).slice(0,160),count:0,lastAt:0};
                    groups[key].count++; groups[key].lastAt=Math.max(groups[key].lastAt,at);
                }
            }
        });
    });
    days.forEach(function(d){
        const total=d.understood+d.unknown;
        d.understandPct=total?Math.round(d.understood/total*100):null;
    });
    return {days:days,kinds:kinds,
      similarUnknown:Object.values(groups).sort(function(a,b){return b.count-a.count||b.lastAt-a.lastAt;}).slice(0,8)};
}
function noorTrainingCsv(list){
    const esc=function(v){return '"'+String(v==null?"":v).replace(/"/g,'""')+'"';};
    const lines=[["customer","kind","text","answer","source","stars","at"].join(",")];
    (Array.isArray(list)?list:[]).forEach(function(c){
        (Array.isArray(c&&c.assistantTraining)?c.assistantTraining:[]).forEach(function(e){
            if(!e) return;
            lines.push([c&&c.name||"",e.kind||"",String(e.text||"").slice(0,500),String(e.answer||"").slice(0,500),
              String(e.source||"").slice(0,300),e.stars||"",e.at?new Date(Number(e.at)).toISOString():""].map(esc).join(","));
        });
    });
    return lines.join("\n");
}
let noorLearnedAdminCache=[];
function noorPhase15DashboardHtml(rows){
    const q=noorPhase15Quality(rows);
    const learned=(typeof storeSettings!=="undefined"&&Array.isArray(storeSettings.assistantLearnedReplies))
      ? storeSettings.assistantLearnedReplies.filter(function(x){return x&&x.q&&x.a;}).slice(-60) : [];
    noorLearnedAdminCache=learned;
    const chip=function(label,value){return '<span style="display:inline-block;margin:2px;padding:5px 10px;border-radius:999px;border:1px solid rgba(148,163,184,.4);font-size:12px"><strong>'+escapeHTML(String(value))+'</strong> '+escapeHTML(label)+'</span>';};
    let html='<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">'
      +'<div style="flex:2;min-width:300px;border:1px solid rgba(124,58,237,.4);border-radius:12px;padding:10px 12px">'
      +'<strong style="font-size:13px">🧭 جودة المساعد آخر 7 أيام</strong>'
      +'<div style="font-size:11px;color:#64748b;margin-top:2px">من أحداث التدريب المسجلة فقط. اليوم بلا أحداث يظهر — لا صفر مخترع.</div>'
      +'<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">'
      +q.days.map(function(d){
          return '<div style="flex:1;min-width:74px;text-align:center;border:1px solid rgba(148,163,184,.3);border-radius:10px;padding:7px 4px">'
            +'<div style="font-size:11px;color:#64748b">'+escapeHTML(d.label)+'</div>'
            +'<div style="font-weight:900">'+(d.understandPct===null?"—":d.understandPct+"%")+'</div>'
            +'<div style="font-size:10px;color:#64748b">❓ '+d.unknown+' · 👎 '+d.bad+' · ⚠️ '+(d.spam+d.sensitive)+'</div></div>';
      }).join("")+'</div>'
      +'<div style="margin-top:8px">'+chip("أنواع أحداث التدريب",Object.keys(q.kinds).length)
      +chip("⚠️ حساسة/سبام",(q.kinds.spam_alert||0)+(q.kinds.sensitive||0))
      +chip("🧠 ردود متعلمة",learned.length)+'</div>';
    if(q.similarUnknown.length){
        html+='<div style="font-size:12px;margin-top:8px"><strong>أسئلة متشابهة بعد التطبيع العربي:</strong>'
          +q.similarUnknown.map(function(x,i){return '<div style="margin-top:4px">'+(i+1)+') «'+escapeHTML(x.question)+'» × '+x.count+'</div>';}).join("")+'</div>';
    }
    html+='<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">'
      +'<button type="button" onclick="noorExportTrainingCsv()" style="padding:7px 14px;border-radius:9px;cursor:pointer">📊 تصدير التدريب CSV</button>'
      +'</div></div>'
      +'<div style="flex:1;min-width:280px;border:1px solid rgba(22,163,74,.4);border-radius:12px;padding:10px 12px">'
      +'<strong style="font-size:13px">🧠 الردود المتعلمة</strong>'
      +'<div style="font-size:11px;color:#64748b;margin-top:2px">إيقاف الرد لا يحذفه؛ تقدر ترجّعه في أي وقت.</div>';
    if(!learned.length) html+='<div style="font-size:12px;color:#64748b;margin-top:6px">لسه مفيش ردود متعلمة محفوظة.</div>';
    html+=learned.slice().reverse().slice(0,10).map(function(x,revIdx){
        const idx=learned.length-1-revIdx;
        const active=x.active!==false;
        return '<div style="margin-top:9px;font-size:12px;line-height:1.7"><strong>«'+escapeHTML(String(x.q).slice(0,140))+'»</strong>'
          +'<div style="color:#475569">'+escapeHTML(String(x.a).slice(0,220))+'</div>'
          +'<button type="button" onclick="noorToggleLearnedReply('+idx+')" style="margin-top:3px;padding:4px 10px;border-radius:8px;cursor:pointer">'
          +(active?'⏸ إيقاف الرد':'▶️ تفعيل الرد')+'</button>'
          +'<span style="color:#64748b"> '+(active?'شغال':'موقوف')+'</span></div>';
    }).join("");
    html+='</div></div>';
    return html;
}
window.noorExportTrainingCsv=function(){
    try{
        const blob=new Blob(["\uFEFF"+noorTrainingCsv(typeof customers!=="undefined"?customers:[])],{type:"text/csv;charset=utf-8"});
        const url=URL.createObjectURL(blob); const a=document.createElement("a");
        a.href=url; a.download="alnoor-assistant-training-"+new Date().toISOString().slice(0,10)+".csv";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function(){URL.revokeObjectURL(url);},1000);
    }catch(e){ console.error(e); toast("تعذر تصدير التدريب","error"); }
};
window.noorToggleLearnedReply=async function(idx){
    try{
        const ref=doc(db,"settings","store");
        const snap=await getDoc(ref);
        const list=snap.exists()&&Array.isArray(snap.data().assistantLearnedReplies)?snap.data().assistantLearnedReplies.slice():[];
        if(!list[idx]) return toast("الرد مش موجود دلوقتي","error");
        list[idx]=Object.assign({},list[idx],{active:list[idx].active===false});
        await setDoc(ref,{assistantLearnedReplies:list,updatedAt:serverTimestamp()},{merge:true});
        if(typeof storeSettings!=="undefined") storeSettings.assistantLearnedReplies=list;
        toast(list[idx].active?"اتفعّل الرد المتعلم ✅":"اتوقف الرد المتعلم، ولسه محفوظ");
        try{ noorRenderChatDashboard(); }catch(_){}
    }catch(e){ console.error(e); toast("تعذر تحديث الرد المتعلم","error"); }
};
window.__noorPhase15Quality=noorPhase15Quality;
window.__noorTrainingCsv=noorTrainingCsv;

function noorChatReportText(list, nowMs){
    const rows=Array.isArray(list)?list:[];
    const stats=(typeof noorChatDashboardStats==="function")?noorChatDashboardStats(rows):{};
    const quality=(typeof noorReplyQuality==="function")?noorReplyQuality(rows):{};
    const alerts=noorAdminChatAlerts(rows);
    const lines=[
        "تقرير دردشة وتذاكر متجر النور",
        "تم التصدير: "+new Date(Number(nowMs)||Date.now()).toLocaleString("ar-EG"),
        "",
        "ملخص:",
        "- عملاء مسجلون: "+(stats.customers||rows.length),
        "- محادثات: "+(stats.conversations||0),
        "- تذاكر مفتوحة: "+(stats.openTickets||0)+" من "+(stats.totalTickets||0),
        "- متوسط التقييم: "+(stats.avgRating==null?"—":stats.avgRating+"/5")+" ("+(stats.ratings||0)+" تقييم)",
        "- أسئلة لم يفهمها المساعد: "+(stats.unknown||0),
        "- تنبيهات سبام: "+(stats.spam||0),
        "- ردود غير مفيدة: "+(stats.badReplies||0),
        "- نسبة فهم تقريبية: "+(quality.understandPct==null?"—":quality.understandPct+"%"),
        "- محادثات عاجلة: "+alerts.urgent,
        "",
        "التذاكر:"
    ];
    let ticketCount=0;
    rows.forEach(function(c){
        (Array.isArray(c&&c.complaintTickets)?c.complaintTickets:[]).forEach(function(t){
            if(!t) return; ticketCount++;
            lines.push("- "+(t.id||"")+" | "+(c.name||"عميل")+" | الحالة: "+(t.status||"")+" | "+String(t.details||"").slice(0,220));
        });
    });
    if(!ticketCount) lines.push("- لا توجد تذاكر مسجلة.");
    lines.push("","أسئلة متكررة لم يفهمها المساعد:");
    if(alerts.repeatedUnknown.length) alerts.repeatedUnknown.forEach(function(x,i){ lines.push((i+1)+") «"+x.question+"» × "+x.count); });
    else lines.push("- لا توجد أسئلة متكررة.");
    lines.push("","أكثر منتجات سُئل عنها:");
    if(Array.isArray(stats.topProducts)&&stats.topProducts.length) stats.topProducts.forEach(function(p,i){ lines.push((i+1)+") "+p.name+" — "+p.count+" سؤال"); });
    else lines.push("- لا توجد أسئلة منتجات مسجلة.");
    return lines.join("\n");
}
function noorDownloadTextFile(filename, text){
    const blob=new Blob(["\uFEFF"+String(text||"")],{type:"text/plain;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url; a.download=filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); },1000);
}
window.noorExportChatReport=function(){
    try{
        noorDownloadTextFile("alnoor-chat-report-"+new Date().toISOString().slice(0,10)+".txt",
            noorChatReportText(typeof customers!=="undefined"?customers:[]));
        toast("تم تصدير تقرير الدردشة والتذاكر 📄");
    }catch(e){ console.error(e); toast("تعذر تصدير التقرير","error"); }
};
window.__noorAdminChatAlerts=noorAdminChatAlerts;
window.__noorChatReportText=noorChatReportText;

window.noorSaveLearnedReply=async function(i){
    try{
        const g=noorUnknownCache[i]; const inp=document.getElementById("noorLearnedReply"+i);
        const answer=String((inp&&inp.value)||"").trim().slice(0,900);
        if(!g||!answer) return toast("اكتب الرد الأول","error");
        const ref=doc(db,"settings","store");
        const snap=await getDoc(ref);
        const existing=snap.exists()&&Array.isArray(snap.data().assistantLearnedReplies)?snap.data().assistantLearnedReplies:[];
        const list=existing.filter(function(x){return x&&x.q!==g.question;}).concat([{q:g.question,a:answer,at:Date.now()}]).slice(-60);
        await setDoc(ref,{assistantLearnedReplies:list,updatedAt:serverTimestamp()},{merge:true});
        toast("اتحفظ الرد، والمساعد هيستخدمه لما السؤال يتكرر ✅");
    }catch(e){ console.error(e); toast("تعذر حفظ الرد المتعلم","error"); }
};
window.__noorCustomerSegments=noorCustomerSegments;
window.__noorUnknownGroups=noorUnknownGroups;
window.noorRenderChatDashboard=noorRenderChatDashboard;
window.__noorChatDashboardStats=noorChatDashboardStats;
setTimeout(function(){ try{ noorRenderChatDashboard(); }catch(e){} },2500);
window.noorUpdateComplaintStatus=async function(ticketId,status){
    try{
        if(!selectedCustomer||!selectedCustomer.id) return;
        const fresh=customers.find(c=>c.id===selectedCustomer.id)||selectedCustomer;
        const list=(Array.isArray(fresh.complaintTickets)?fresh.complaintTickets:[]).map(function(t){
            return t&&t.id===ticketId?Object.assign({},t,{status:status,updatedAt:Date.now()}):t;
        });
        await updateDoc(noorCustomerSourceRef(selectedCustomer),{complaintTickets:list});
        selectedCustomer=Object.assign({},selectedCustomer,{complaintTickets:list});
        toast("اتحدثت حالة التذكرة "+ticketId+" إلى: "+status);
        try{
            const complaintNotifRef=await addDoc(collection(db,"notifications"),{
                targetId:selectedCustomer.id,target:"customer",type:"complaint",
                title:"تحديث شكواك "+ticketId,
                message:"حالة شكواك رقم "+ticketId+" بقت: "+status,
                createdAt:serverTimestamp()
            });
            noorInstantNotify("notification",complaintNotifRef.id);
        }catch(e){}
    }catch(e){ console.error(e); toast("تعذر تحديث حالة التذكرة","error"); }
};

window.selectCustomer = function(customer){

    selectedCustomer = customer;

    renderChatCustomers();
    try{ noorRenderComplaintTickets(customer); }catch(e){}
    try{ noorRenderAssistantTraining(customer); }catch(e){}
    try{ noorRenderSuggestedReplies(customer, []); }catch(e){}

    document.getElementById(
        "selectedCustomerInfo"
    ).innerHTML = `

        <div>

            <strong>
                ${escapeHTML(
                    customer.name
                )}
            </strong>

            <small
                style="display:block;color:#64748b">

                ${escapeHTML(
                    customer.id
                )}

            </small>

        </div>

    `;

    if(chatUnsubscribe)
        chatUnsubscribe();

    const messagesRef = noorCustomerMessagesRef(customer);

    const q =
        query(
            messagesRef,
            orderBy("createdAt","asc")
        );

    chatUnsubscribe =
        onSnapshot(
            q,
            snapshot=>{

                renderAdminMessages(
                    snapshot.docs.map(
                        d=>({
                            id:d.id,
                            ...d.data()
                        })
                    )
                );

            }
        );

};



/* ملصقات بصوت في لوحة التحكم v305: عرض أصغر وتشغيل صوت الملصق عند الضغط */
let noorAdminStickerAudioEl=null;
function noorAdminStickerPlay(sound,audioData){
  try{
    if(audioData && /^data:audio\//i.test(String(audioData))){
      if(noorAdminStickerAudioEl){ try{noorAdminStickerAudioEl.pause();}catch(_){} }
      noorAdminStickerAudioEl=new Audio(String(audioData));
      noorAdminStickerAudioEl.play().catch(function(){});
      return;
    }
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
    const ctx=noorAdminStickerPlay._ctx||(noorAdminStickerPlay._ctx=new AC());
    if(ctx.state==="suspended") ctx.resume().catch(function(){});
    const seq={pop:[880,1318],laugh:[660,880,660,990],heart:[523,659,784],fire:[196,294,392,523],party:[523,659,784,1046],clap:[1200,900,1200,900],wow:[784,988,1318],spark:[1568,2093,1568],rocket:[392,523,659,880,1175],bell:[1318,1318,1568]}[String(sound||"pop")]||[880,1318];
    seq.forEach(function(f,i){
      const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+0.01+i*0.09;
      o.type="sine"; o.frequency.setValueAtTime(f,t);
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.045,t+0.015); g.gain.exponentialRampToValueAtTime(0.0001,t+0.11);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t+0.16);
    });
  }catch(e){}
}
window.noorAdminStickerPlayMessage=function(id){
  const m=(window.__noorAdminChatMsgs||[]).find(function(x){ return String(x.id)===String(id); });
  if(m) noorAdminStickerPlay(m.stickerSound||"pop",m.stickerAudio||"");
};
function noorAdminStickerMarkup(message){
  const media=String(message.mediaUrl||message.stickerUrl||"");
  const emoji=String(message.sticker||"");
  const visual=media
    ? `<img src="${escapeHTML(media)}" class="noor-sticker" alt="ملصق" style="width:72px;height:72px;max-width:72px;max-height:72px;object-fit:contain" onerror="noorChatImgFail(this)">`
    : `<span style="font-size:48px;line-height:1.1;display:block">${escapeHTML(emoji||"✨")}</span>`;
  const mid=encodeURIComponent(String(message.id||""));
  return `<span style="display:inline-flex;flex-direction:column;align-items:center;gap:3px">`
    +`<button type="button" title="شغّل صوت الملصق" aria-label="شغّل صوت الملصق" style="border:0;background:transparent;cursor:pointer;padding:2px" onclick="noorAdminStickerPlayMessage(decodeURIComponent('${mid}'))">${visual}</button>`
    +((message.stickerSound||message.stickerAudio)?`<button type="button" style="border:1px solid rgba(59,130,246,.4);background:rgba(59,130,246,.12);color:#2563eb;border-radius:999px;padding:3px 9px;font-family:inherit;font-size:11px;font-weight:900;cursor:pointer" onclick="noorAdminStickerPlayMessage(decodeURIComponent('${mid}'))">🔊 صوت</button>`:"")
    +`</span>`;
}
window.noorAdminStickerMarkup=noorAdminStickerMarkup;

function renderAdminMessages(messages){
    messages=(Array.isArray(messages)?messages:[]).filter(m=>m && m.deleted!==true);
    window.__noorAdminChatMsgs = messages;

    const container =
        document.getElementById(
            "adminChatMessages"
        );

    if(!messages.length){

        container.innerHTML = `
            <div class="empty">
                <i class="fa-regular fa-comments"></i>
                <p>
                    لا توجد رسائل بعد
                </p>
            </div>
        `;

        return;
    }

    container.innerHTML =
        messages.map(message=>{

            const admin =
                message.sender==="admin" || message.auto===true;

            let contentHTML = "";
            if(message.type === "sticker") {
                contentHTML = noorAdminStickerMarkup(message);
            } else if(message.type === "voice" && (message.audioUrl || message.mediaUrl)) {
                contentHTML = `<audio controls src="${escapeHTML(message.audioUrl || message.mediaUrl)}" style="max-width:100%;width:100%;height:36px;display:block;"></audio>`;
            } else if((message.type === "image" || message.mediaUrl) && (message.mediaUrl || message.imageUrl)) {
                const src = message.mediaUrl || message.imageUrl;
                contentHTML = `<img src="${escapeHTML(src)}" class="noor-chat-photo" alt="صورة من العميل" loading="lazy" onerror="noorChatImgFail(this)" onclick="noorOpenChatPhoto(this.src)">`;
            } else {
                contentHTML = escapeHTML(message.text || "");
            }

            return `<div class="chat-msg ${admin?"admin":"customer"}">${message.auto?`<span style="display:inline-block;margin:0 0 6px;padding:2px 8px;border-radius:999px;background:rgba(14,165,233,.16);color:#38bdf8;font-size:10px;font-weight:800">رد تلقائي</span>`:""}<button type="button" class="chat-msg-del" title="حذف الرسالة" aria-label="حذف الرسالة" onclick="noorDeleteChatMessage('${escapeHTML(String(message.id||""))}',this)"><i class="fa-solid fa-trash"></i></button>${contentHTML}<small>${message.createdAt?.toDate ? message.createdAt.toDate().toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"}) : ""}</small></div>`;

        })
        .join("");

    container.scrollTop =
        container.scrollHeight;

}


window.adminChatKey =
function(event){

    if(event.key==="Enter"){

        event.preventDefault();

        sendAdminMessage();

    }

};


window.sendAdminMessage =
async function(){

    if(!selectedCustomer){

        toast(
            "اختر عميلًا أولًا",
            "error"
        );

        return;
    }

    const input =
        document.getElementById(
            "adminChatInput"
        );

    const text =
        input.value.trim();

    if(!text) return;
    const targetCustomerId=selectedCustomer.id;
    const targetUid=selectedCustomer.uid||null;

    input.value = "";

    try{

        await addDoc(
            noorCustomerMessagesRef(selectedCustomer),
            {

                text,
                type: "text",
                sender:"admin",

                customerId:
                    selectedCustomer.id,

                createdAt:
                    serverTimestamp(),

                readByCustomer:false

            }
        );

        await updateDoc(
            noorCustomerSourceRef(selectedCustomer),
            {

                lastMessage:text,

                lastMessageAt:
                    serverTimestamp(),

                adminTypingAt:0

            }
        );

        /* رسالة لعميل معين توصل إشعار بره التليفون لجهازه هو بس على طول */
        const __msgPush=await noorPushToCustomer(targetCustomerId,"رسالة من إدارة المتجر",text,"admin_message",{targetUid});
        if(!__msgPush)toast("الرسالة اتبعتت بس إشعارها ما وصلش للعميل","error");

    }catch(error){

        console.error(error);

        toast(
            "تعذر إرسال الرسالة",
            "error"
        );

    }

};


/* ================= STICKERS & VOICE FEATURES ================= */

window.toggleStickersPicker = function(){
    const picker = document.getElementById("stickersPicker");
    picker.classList.toggle("show");
};

window.sendSticker = async function(stickerUrl) {
    document.getElementById("stickersPicker").classList.remove("show");
    if(!selectedCustomer) {
        toast("اختر عميلًا أولًا", "error");
        return;
    }

    try {
        await addDoc(
            noorCustomerMessagesRef(selectedCustomer),
            {
                stickerUrl,
                type: "sticker",
                sender: "admin",
                customerId: selectedCustomer.id,
                createdAt: serverTimestamp(),
                readByCustomer: false
            }
        );

        await updateDoc(
            noorCustomerSourceRef(selectedCustomer),
            {
                lastMessage: "استيكر 🖼️",
                lastMessageAt: serverTimestamp()
            }
        );
        await noorPushToCustomer(selectedCustomer.id,"رسالة من إدارة المتجر","بعتتلك إدارة المتجر استيكر 🖼️","admin_message",{targetUid:selectedCustomer.uid||null});
        toast("تم إرسال الملصق بنجاح");
    } catch(err) {
        console.error(err);
        toast("تعذر إرسال الملصق", "error");
    }
};

window.toggleVoiceRecording = async function() {
    if(!selectedCustomer) {
        toast("اختر عميلًا أولًا", "error");
        return;
    }

    const btn = document.getElementById("voiceRecordBtn");

    if(!isRecording) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            noorRecStartUI();
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];

            mediaRecorder.ondataavailable = event => {
                audioChunks.push(event.data);
            };

            mediaRecorder.onstop = async () => {
                noorRecStopUI();
                const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
                const reader = new FileReader();
                reader.onloadend = async function() {
                    const base64Audio = reader.result;
                    
                    try {
                        await addDoc(
                            noorCustomerMessagesRef(selectedCustomer),
                            {
                                audioUrl: base64Audio,
                                mediaUrl: base64Audio,
                                type: "voice",
                                sender: "admin",
                                customerId: selectedCustomer.id,
                                createdAt: serverTimestamp(),
                                readByCustomer: false
                            }
                        );

                        await updateDoc(
                            noorCustomerSourceRef(selectedCustomer),
                            {
                                lastMessage: "رسالة صوتية 🎤",
                                lastMessageAt: serverTimestamp()
                            }
                        );
                        await noorPushToCustomer(selectedCustomer.id,"رسالة من إدارة المتجر","بعتتلك إدارة المتجر رسالة صوتية 🎤","admin_message",{targetUid:selectedCustomer.uid||null});
                        toast("تم إرسال الرسالة الصوتية بنجاح");
                    } catch(e) {
                        console.error(e);
                        toast("تعذر إرسال الصوت", "error");
                    }
                };
                reader.readAsDataURL(audioBlob);

                // Stop all tracks
                stream.getTracks().forEach(track => track.stop());
            };

            mediaRecorder.start();
            isRecording = true;
            btn.classList.add("recording");
            btn.innerHTML = `<i class="fa-solid fa-stop"></i>`;
            toast("جاري التسجيل... انقر مرة أخرى للإيقاف والإرسال");
        } catch(err) {
            console.error(err);
            toast("تعذر الوصول إلى الميكروفون", "error");
        }
    } else {
        mediaRecorder.stop();
        isRecording = false;
        btn.classList.remove("recording");
        btn.innerHTML = `<i class="fa-solid fa-microphone"></i>`;
    }
};


/* ================= ADS ================= */

function subscribeAds(){

    onSnapshot(
        collection(db,"ads"),
        snapshot=>{

            ads =
                snapshot.docs.map(
                    d=>({
                        id:d.id,
                        ...d.data()
                    })
                );

            renderAdsTable();

        },
        e=>{ console.error("Ads listener",e); lazySectionsLoaded.ads=false; }
    );

}


document
.getElementById("adForm")
.addEventListener(
    "submit",
    async event=>{

        event.preventDefault();

        /* الكانفس بيرسم دايمًا حاجة، فالحفظ كان بيعدّي بإعلان فاضي. امنع النشر من غير أي محتوى. */
        const __adT = String(document.getElementById("adTitle")?.value||"").trim();
        const __adM = String(document.getElementById("adMessage")?.value||"").trim();
        const __adI = String(document.getElementById("adImage")?.value||"").trim();
        if(!__adT && !__adM && !__adI){
            noorInlineError("adForm","أضف صورة أو عنوانًا أو نصًا للإعلان");
            document.getElementById("adTitle")?.focus();
            return;
        }

        const id =
            document
            .getElementById("adId")
            .value;

        /* لو مفيش صورة مرفوعة، الإعلان المنشور يبقى نفس الصورة اللي في المعاينة بالظبط:
           النص محروق جوّه الصورة، ومفيش نص عائم فوقها في المتجر */
        let adImageValue = document.getElementById("adImage").value.trim() || String(document.getElementById("adImageUrl")?.value||"").trim();
        let adShowTextValue = document.getElementById("adShowText").value === "true";
        const adCanvas = document.getElementById("adCreativeCanvas");
        if(!adImageValue && adCanvas){
            const fmt = document.getElementById("adCreativeFormat")?.value || "1080x1080";
            noorDrawAdCreative(adCanvas, fmt, 1080);
            adImageValue = adCanvas.toDataURL("image/jpeg", 0.9);
            if(adImageValue.length > 900000) adImageValue = adCanvas.toDataURL("image/jpeg", 0.72);
            adShowTextValue = false;
        }

        const data = {

            title:
                document
                .getElementById("adTitle")
                .value.trim(),

            message:
                document
                .getElementById("adMessage")
                .value.trim(),

            image: adImageValue,

            buttonText:
                document
                .getElementById("adButtonText")
                .value.trim(),

            buttonLink:
                document
                .getElementById("adButtonLink")
                .value.trim(),

            priority:
                Number(document.getElementById("adPriority").value || 0),

            layout: document.getElementById("adLayout").value || "wide",
            imageFit: document.getElementById("adImageFit").value || "cover",
            showText: adShowTextValue,

            active:
                document
                .getElementById("adActive")
                .value==="true",

            kind: document.getElementById("adKind")?.value==="companyAd" ? "companyAd" : "store",
            company: String(document.getElementById("adCompany")?.value||"").trim(),
            placement: document.getElementById("adPlacement")?.value==="featured" ? "featured" : "top",
            startDate: document.getElementById("adStartDate")?.value || "",
            endDate: document.getElementById("adEndDate")?.value || "",
            price: Number(document.getElementById("adPrice")?.value || 0),

            effect:
                document.getElementById("adEffect").value,

            speed:
                document.getElementById("adSpeed").value,

            color1:
                document.getElementById("adColor1").value,

            color2:
                document.getElementById("adColor2").value,

            updatedAt:
                serverTimestamp()

        };

        if (!data.image && !data.title && !data.message) {
            toast("أضف صورة أو عنوانًا أو نصًا للإعلان", "error");
            return;
        }
        if(data.kind==="companyAd"){
            if(!data.company){ toast("اكتب اسم الشركة للإعلان المدفوع","error"); document.getElementById("adCompany")?.focus(); return; }
            if(data.startDate && data.endDate && data.endDate < data.startDate){ toast("تاريخ الانتهاء قبل تاريخ البداية","error"); return; }
            if(data.buttonLink && !/^https?:\/\//i.test(data.buttonLink)){ toast("رابط إعلان الشركة لازم يبدأ بـ https://","error"); return; }
        }

        try{

            if(id){

                const previousAd=(typeof ads!=="undefined"?ads:[]).find(x=>x.id===id);
                await updateDoc(
                    doc(db,"ads",id),
                    data
                );

                /* إعادة تشغيل إعلان كان مخفي = نشر من جديد: إشعار بره للكل */
                if(data.kind!=="companyAd" && data.active && previousAd && previousAd.active===false){
                    const __adPush=await noorPushToAll(data.title||"إعلان جديد 📢",data.message||"شوف أحدث إعلانات المتجر","ad",{adId:id});
                    if(!__adPush)toast("الإعلان اتعدل بس إشعاره ما اتبعتش، جرّب إعادة إرسال","error");
                }
                toast(
                    "تم تعديل الإعلان"
                );

            }else{

                data.createdAt =
                    serverTimestamp();

                const adRef=await addDoc(
                    collection(db,"ads"),
                    data
                );

                /* نشر إعلان جديد يوصل إشعار بره التليفون لكل مفعّل على طول (إعلان الشركة المدفوع من غير إشعار) */
                if(data.kind!=="companyAd" && data.active){
                    const __adPush=await noorPushToAll(data.title||"إعلان جديد 📢",data.message||"شوف أحدث إعلانات المتجر","ad",{adId:adRef.id});
                    if(!__adPush)toast("الإعلان اتنشر بس إشعاره ما اتبعتش، جرّب إعادة إرسال","error");
                }
                toast(
                    "تم نشر الإعلان بنجاح 📢"
                );

            }

            resetAdForm();

        }catch(error){

            console.error(error);

            toast(
                "تعذر حفظ الإعلان",
                "error"
            );

        }

    }
);


function renderAdsTable(){
    const tbody=document.getElementById("adsTable");
    if(!ads.length){ tbody.innerHTML=`<tr><td colspan="6">لا توجد إعلانات</td></tr>`; return; }
    const today=new Date(); today.setHours(0,0,0,0);
    tbody.innerHTML=ads.map(ad=>{
        const isCompany=ad.kind==="companyAd";
        const expired=isCompany&&ad.endDate&&Date.parse(ad.endDate+"T23:59:59")<Date.now();
        const scheduled=isCompany&&ad.startDate&&Date.parse(ad.startDate+"T00:00:00")>Date.now();
        const status=ad.active===false?`<span class="status red">مخفي</span>`:expired?`<span class="status red">منتهي</span>`:scheduled?`<span class="status">مجدول</span>`:`<span class="status green">منشور</span>`;
        const meta=isCompany?`${ad.placement==="featured"?"عند الأكثر طلبًا":"بانر أعلى المتجر"}<br>${escapeHTML(ad.startDate||"—")} ← ${escapeHTML(ad.endDate||"—")}<br>${Number(ad.price||0)?Number(ad.price).toLocaleString("ar-EG")+" جنيه":"من غير سعر"}`:"إعلان متجر";
        return `<tr>
            <td><strong>${escapeHTML(ad.title||"-")}</strong>${isCompany?`<br><small>💰 ${escapeHTML(ad.company||"شركة")}</small>`:""}</td>
            <td>${meta}</td>
            <td>${isCompany?`${Number(ad.views||0).toLocaleString("ar-EG")} / ${Number(ad.clicks||0).toLocaleString("ar-EG")}`:"—"}</td>
            <td>${status}</td>
            <td>${ad.priority||0}</td>
            <td><div class="actions">
                <button class="btn btn-blue btn-sm" onclick="editAd('${ad.id}')"><i class="fa-solid fa-pen"></i></button>
                <button class="btn btn-sm" onclick="toggleAdActive('${ad.id}')">${ad.active===false?"إظهار":"إخفاء"}</button>
                ${isCompany?"":`<button class="btn btn-sm" title="إعادة إرسال الإعلان إشعارًا لكل العملاء" onclick="resendAd('${ad.id}')">📢 إعادة إرسال</button>`}
                <button class="btn btn-danger btn-sm" onclick="deleteAd('${ad.id}')"><i class="fa-solid fa-trash"></i></button>
            </div></td>
        </tr>`;
    }).join("");
}
window.toggleAdActive=async function(id){
    const ad=ads.find(x=>x.id===id); if(!ad) return;
    try{ await updateDoc(doc(db,"ads",id),{active:ad.active===false,updatedAt:serverTimestamp()}); toast(ad.active===false?"الإعلان ظهر":"الإعلان اتخفى"); }
    catch(e){ console.error(e); toast("تعذر تغيير حالة الإعلان","error"); }
};

window.editAd = function(id){

    const ad =
        ads.find(
            x=>x.id===id
        );

    if(!ad) return;

    document.getElementById("adId")
        .value = ad.id;

    document.getElementById("adTitle")
        .value = ad.title || "";

    document.getElementById("adMessage")
        .value = ad.message || "";

    document.getElementById("adImage")
        .value = ad.image || "";

    document.getElementById("adImageFile")
        .value = "";

    document.getElementById("adButtonText")
        .value = ad.buttonText || "";

    document.getElementById("adButtonLink")
        .value = ad.buttonLink || "";

    document.getElementById("adKind").value = ad.kind==="companyAd" ? "companyAd" : "store";
    document.getElementById("adCompany").value = ad.company || "";
    document.getElementById("adPlacement").value = ad.placement==="featured" ? "featured" : "top";
    document.getElementById("adImageUrl").value = /^https?:\/\//i.test(ad.image||"") ? ad.image : "";
    document.getElementById("adStartDate").value = ad.startDate || "";
    document.getElementById("adEndDate").value = ad.endDate || "";
    document.getElementById("adPrice").value = ad.price || "";
    document.getElementById("adPriority")
        .value = ad.priority || 0;
    document.getElementById("adLayout").value = ad.layout || "wide";
    document.getElementById("adImageFit").value = ad.imageFit || "cover";
    document.getElementById("adShowText").value = ad.showText === false ? "false" : "true";

    document.getElementById("adActive")
        .value = ad.active===false ? "false" : "true";

    document.getElementById("adEffect").value = ad.effect || "aurora";
    document.getElementById("adSpeed").value = ad.speed || "normal";
    document.getElementById("adColor1").value = ad.color1 || "#f97316";
    document.getElementById("adColor2").value = ad.color2 || "#f59e0b";

    showPage("ads");

    updateAdPreview();

};


window.resendAd = async function(id){
    const ad=(typeof ads!=="undefined"?ads:[]).find(x=>x.id===id);
    if(!ad) return toast("الإعلان غير موجود","error");
    if(ad.active===false) return toast("الإعلان مخفي، فعّله الأول قبل إعادة إرساله","error");
    const ref=await noorPushToAll(ad.title||"إعلان جديد 📢",ad.message||"شوف أحدث إعلانات المتجر","ad",{adId:id,resent:true});
    toast(ref?noorPushResultText(ref.pushResult):"تعذرت إعادة إرسال الإعلان",ref?"":"error");
};

window.deleteAd = async function(id){

    if(!confirm(
        "هل تريد حذف الإعلان؟"
    ))
        return;

    try{

        await deleteDoc(
            doc(db,"ads",id)
        );

        toast(
            "تم حذف الإعلان"
        );

    }catch(error){

        console.error(error);

        toast(
            "تعذر حذف الإعلان",
            "error"
        );

    }

};


window.resetAdForm = function(){
    document.getElementById("adForm").reset();
    document.getElementById("adId").value = "";
    document.getElementById("adImage").value = "";
    document.getElementById("adImageFile").value = "";
    document.getElementById("adLayout").value = "wide";
    document.getElementById("adImageFit").value = "cover";
    document.getElementById("adShowText").value = "true";
    const __k=document.getElementById("adKind"); if(__k) __k.value="store";
    updateAdPreview();
};


function noorAdCreativeText(v){
    return (v||"").toString().replace(/\s+/g," ").trim();
}

let noorAdLogoCache=null, noorAdLogoKey="";
/* اللوجو في مولّد الإعلانات بقى بتاع المتجر اللي بنعمل له الإعلان، مش لوجو متجر النور دايمًا */
function noorAdLogo(){
    const key=String(activeAdminStoreId||"main");
    if(noorAdLogoCache && noorAdLogoKey===key) return noorAdLogoCache;
    const own=String(((window.__noorAdminStoreSettings||{}).logoUrl||(window.__noorAdminStoreSettings||{}).logo||"")).trim();
    const img=new Image();
    if(own) img.src=own;
    else if(key==="main") img.src="intro-logo.webp";
    else if(/^[A-Za-z0-9_-]{1,150}$/.test(key)) img.src="./logos/"+key+".webp";
    /* متجر من غير لوجو: مفيش صورة خالص، والاسم هو اللي بيتكتب */
    noorAdLogoKey=key; noorAdLogoCache=img;
    return img;
}

/* ===== بانر المتجر: صورة واحدة في إعدادات المتجر، بنفس طريقة صور المنتجات (data URL مضغوط) ===== */
let noorBannerValue;
let noorBannerSize="medium";
let noorBannerStoreName="";
let noorAdsStripSize="medium";

function noorRenderAdsSizes(){
    document.querySelectorAll(".noor-ads-size").forEach(function(b){
        const on = b.getAttribute("data-size")===noorAdsStripSize;
        b.classList.toggle("btn-primary",on);
        b.classList.toggle("btn-secondary",!on);
    });
    const st=document.getElementById("noorAdsSizeStatus");
    if(st){
        const labels={small:"صغير",medium:"متوسط",large:"كبير"};
        st.textContent="حجم قسم أحدث الإعلانات دلوقتي: "+(labels[noorAdsStripSize]||"متوسط")+" (مش البانر).";
    }
}

window.noorSetAdsSize = async function(size){
    if(["small","medium","large"].indexOf(size)===-1) return;
    try{
        await setDoc(noorBannerDocRef(),{adsStripSize:size,updatedAt:serverTimestamp()},{merge:true});
        noorAdsStripSize=size;
        noorRenderAdsSizes();
        toast("تم تغيير حجم قسم أحدث الإعلانات");
    }catch(error){
        console.error("Ads strip size:",error);
        toast("تعذر تغيير حجم قسم الإعلانات","error");
    }
};

/* البانر بيتحفظ للمتجر المفتوح في اللوحة: main في settings/store، وأي متجر تاني في stores/{id}/settings/store */
function noorBannerStoreId(){
    return (typeof activeAdminStoreId!=="undefined" && activeAdminStoreId) ? String(activeAdminStoreId) : "main";
}
function noorBannerDocRef(){
    const id=noorBannerStoreId();
    return id==="main" ? firestoreDoc(db,"settings","store") : firestoreDoc(db,"stores",id,"settings","store");
}

function noorRenderBannerSizes(){
    document.querySelectorAll(".noor-banner-size").forEach(function(b){
        const on = b.getAttribute("data-size")===noorBannerSize;
        b.classList.toggle("btn-primary",on);
        b.classList.toggle("btn-secondary",!on);
    });
}

window.noorSetBannerSize = async function(size){
    if(["small","medium","large"].indexOf(size)===-1) return;
    try{
        await setDoc(noorBannerDocRef(),{bannerSize:size,updatedAt:serverTimestamp()},{merge:true});
        noorBannerSize=size;
        noorRenderBannerSizes();
        const labels={small:"صغير",medium:"متوسط",large:"كبير"};
        const status=document.getElementById("noorBannerStatus");
        if(status) status.textContent="حجم البانر في المتجر: "+labels[size]+".";
        toast("تم تغيير حجم البانر");
    }catch(error){
        console.error("Banner size:",error);
        toast("تعذر تغيير حجم البانر","error");
    }
};

function noorRenderBannerPanel(){
    const img=document.getElementById("noorBannerPreview");
    const empty=document.getElementById("noorBannerEmpty");
    if(!img||!empty) return;
    let src="";
    if(noorBannerValue===undefined) src=(noorBannerStoreId()==="main" ? "ad-square-1080.jpg" : "");
    else if(noorBannerValue) src=noorBannerValue;
    if(src){
        img.src=src;
        img.style.display="block";
        empty.style.display="none";
    }else{
        img.removeAttribute("src");
        img.style.display="none";
        empty.style.display="block";
    }
    const status=document.getElementById("noorBannerStatus");
    const storeLabel=document.getElementById("noorBannerStore");
    if(storeLabel){
        const isMain=noorBannerStoreId()==="main";
        storeLabel.textContent="بيتحفظ على متجر: "+(isMain ? "متجر النور" : (noorBannerStoreName||"المتجر المفتوح في اللوحة"));
    }
    noorRenderBannerSizes();
    if(status){
        const isMainStore=noorBannerStoreId()==="main";
        status.textContent = noorBannerValue===undefined
            ? (isMainStore ? "المعروض دلوقتي هو البانر الافتراضي." : "مفيش بانر متسجل للمتجر ده، والمنتجات بتظهر على طول.")
            : (noorBannerValue ? "المعروض دلوقتي هو الصورة اللي رفعتها." : "البانر متشال من المتجر.");
    }
}

async function noorLoadBanner(){
    try{
        const snap=await getDoc(noorBannerDocRef());
        const data=snap.exists()?snap.data():{};
        const sid=noorBannerStoreId();
        if(sid!=="main"){
            try{
                const sdoc=await getDoc(firestoreDoc(db,"stores",sid));
                noorBannerStoreName=(sdoc.exists() && sdoc.data().name) ? sdoc.data().name : "";
            }catch(_){ noorBannerStoreName=""; }
        }else{
            noorBannerStoreName="";
        }
        noorBannerValue = Object.prototype.hasOwnProperty.call(data,"bannerImage") ? data.bannerImage : undefined;
        noorBannerSize = (data.bannerSize==="small"||data.bannerSize==="large") ? data.bannerSize : "medium";
        noorAdsStripSize = (data.adsStripSize==="small"||data.adsStripSize==="large") ? data.adsStripSize : "medium";
        noorRenderAdsSizes();
    }catch(error){
        console.warn("Banner load:",error);
        noorBannerValue = undefined;
    }
    noorRenderBannerPanel();
}

window.noorSaveBannerFile = async function(file){
    if(!file) return;
    const status=document.getElementById("noorBannerStatus");
    if(!file.type || !file.type.startsWith("image/")){ toast("اختار ملف صورة صالح","error"); return; }
    try{
        if(status) status.textContent="جاري تجهيز الصورة...";
        /* نفس مسار صور المنتجات: ضغط في المتصفح وحفظ data URL — مفيش Storage في المشروع */
        const compressed=await noorCompressImageFile(file,1400,200*1024);
        const dataUrl=await noorBlobToDataUrl(compressed.blob);
        if(!dataUrl || dataUrl.length>700000) throw new Error("BANNER_TOO_BIG");
        await setDoc(noorBannerDocRef(),{bannerImage:dataUrl,updatedAt:serverTimestamp()},{merge:true});
        noorBannerValue=dataUrl;
        noorRenderBannerPanel();
        toast("تم تحديث بانر المتجر","success");
    }catch(error){
        console.error("Banner save:",error);
        if(status) status.textContent="";
        toast(error && error.message==="BANNER_TOO_BIG" ? "الصورة كبيرة جدًا بعد الضغط، جرّب صورة أبسط" : "تعذر حفظ البانر","error");
    }
};

window.noorBannerUseDefault = async function(){
    try{
        const fallback=noorBannerStoreId()==="main" ? "ad-square-1080.jpg" : "";
        await setDoc(noorBannerDocRef(),{bannerImage:fallback,updatedAt:serverTimestamp()},{merge:true});
        noorBannerValue=fallback;
        noorRenderBannerPanel();
        toast("تم الرجوع للبانر الافتراضي");
    }catch(error){
        console.error("Banner default:",error);
        toast("تعذر الرجوع للبانر الافتراضي","error");
    }
};

window.noorRemoveBanner = async function(){
    if(!confirm("إزالة البانر من المتجر؟")) return;
    try{
        await setDoc(noorBannerDocRef(),{bannerImage:"",updatedAt:serverTimestamp()},{merge:true});
        noorBannerValue="";
        noorRenderBannerPanel();
        toast("تمت إزالة البانر");
    }catch(error){
        console.error("Banner remove:",error);
        toast("تعذر إزالة البانر","error");
    }
};

document.addEventListener("change", function(ev){
    if(ev.target && ev.target.id==="noorBannerFile"){
        const file=ev.target.files && ev.target.files[0];
        if(file) window.noorSaveBannerFile(file);
        ev.target.value="";
    }
});

/* يرسم الإعلان كصورة واحدة: خلفية كريمي، اللوجو، والكلام محروق جوّه الصورة بلون المارون والخط الذهبي */
function noorAdWrap(ctx, text, maxw){
    const words = String(text||"").split(/\s+/).filter(Boolean);
    if(!words.length) return [];
    const lines=[]; let cur="";
    words.forEach(w=>{
        const cand = cur ? cur+" "+w : w;
        if(ctx.measureText(cand).width <= maxw || !cur) cur=cand;
        else { lines.push(cur); cur=w; }
    });
    if(cur) lines.push(cur);
    return lines;
}

function noorAdWrapBalanced(ctx, text, maxw){
    const words = String(text||"").split(/\s+/).filter(Boolean);
    if(words.length < 3) return noorAdWrap(ctx, text, maxw);
    let best=null;
    for(let i=1;i<words.length;i++){
        const a=words.slice(0,i).join(" "), b=words.slice(i).join(" ");
        const wa=ctx.measureText(a).width, wb=ctx.measureText(b).width;
        if(wa>maxw || wb>maxw) continue;
        const score=Math.abs(wa-wb);
        if(!best || score<best.score) best={score,lines:[a,b]};
    }
    return best ? best.lines : noorAdWrap(ctx, text, maxw);
}

let noorAdExportSize = 1080;
try{ const saved=parseInt(localStorage.getItem("noor_ad_export_size")||"",10); if([600,1080,1440].indexOf(saved)>=0) noorAdExportSize=saved; }catch(_){}

function noorRenderAdSizes(){
    document.querySelectorAll(".noor-ad-size").forEach(function(b){
        const on = parseInt(b.getAttribute("data-size"),10)===noorAdExportSize;
        b.classList.toggle("btn-primary",on);
        b.classList.toggle("btn-secondary",!on);
    });
}

window.noorSetAdSize = function(n){
    n=parseInt(n,10);
    if([600,1080,1440].indexOf(n)<0) return;
    noorAdExportSize=n;
    try{ localStorage.setItem("noor_ad_export_size", String(n)); }catch(_){}
    noorRenderAdSizes();
    if(typeof updateAdPreview==="function") updateAdPreview();
};

function noorDrawAdCreative(canvas, format, exportSize){
    const square = format !== "1080x1920";
    const base = ([600,1080,1440].indexOf(parseInt(exportSize,10))>=0) ? parseInt(exportSize,10) : noorAdExportSize;
    const k = base/1080;
    const W = base, H = square ? base : Math.round(base*1920/1080);
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    const title = noorAdCreativeText(document.getElementById("adTitle").value);
    const message = noorAdCreativeText(document.getElementById("adMessage").value);
    ctx.clearRect(0,0,W,H);
    const bg = ctx.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,"#f7f1e4"); bg.addColorStop(1,"#f0e7d5");
    ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);
    const m = Math.round(W*0.035);
    ctx.strokeStyle = "#c9a227"; ctx.lineWidth = Math.max(2,Math.round(4*k));
    const r = Math.round(W*0.02);
    const rr = (x,y,w,hh,rad)=>{ ctx.beginPath(); ctx.moveTo(x+rad,y); ctx.lineTo(x+w-rad,y); ctx.quadraticCurveTo(x+w,y,x+w,y+rad);
        ctx.lineTo(x+w,y+hh-rad); ctx.quadraticCurveTo(x+w,y+hh,x+w-rad,y+hh); ctx.lineTo(x+rad,y+hh);
        ctx.quadraticCurveTo(x,y+hh,x,y+hh-rad); ctx.lineTo(x,y+rad); ctx.quadraticCurveTo(x,y,x+rad,y); ctx.closePath(); };
    rr(m,m,W-2*m,H-2*m,r); ctx.stroke();
    ctx.lineWidth = Math.max(1,Math.round(2*k)); ctx.strokeStyle = "rgba(201,162,39,.55)";
    const m2 = Math.round(W*0.052);
    rr(m2,m2,W-2*m2,H-2*m2,Math.round(W*0.016)); ctx.stroke();
    const logo = noorAdLogo();
    const lw = Math.round(W*(square?0.26:0.32));
    const lh = logo.naturalWidth ? Math.round(logo.naturalHeight*lw/logo.naturalWidth) : lw;
    const ly = Math.round(H*(square?0.105:0.185));
    if(logo.complete && logo.naturalWidth) ctx.drawImage(logo,(W-lw)/2,ly,lw,lh);
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.direction="rtl";
    const maxw = W*0.80;
    let sizeH = Math.round(W*(square?0.100:0.104));
    let lines = title ? [title] : [];
    while(sizeH > Math.round(W*0.040)){
        ctx.font = "900 "+sizeH+"px Cairo, sans-serif";
        lines = title ? noorAdWrapBalanced(ctx, title, maxw) : [];
        const widest = lines.length ? Math.max(...lines.map(l=>ctx.measureText(l).width)) : 0;
        if(lines.length<=2 && widest<=maxw) break;
        sizeH -= 4;
    }
    ctx.font = "900 "+sizeH+"px Cairo, sans-serif";
    lines = title ? noorAdWrapBalanced(ctx, title, maxw) : [];
    const sizeS = Math.round(W*(square?0.050:0.052));
    ctx.font = "600 "+sizeS+"px Cairo, sans-serif";
    const lines2 = message ? noorAdWrap(ctx, message, maxw) : [];
    const lh1 = Math.round(sizeH*1.40), lh2 = Math.round(sizeS*1.55);
    const gap1 = Math.round(H*(square?0.030:0.026));
    const gap2 = Math.round(H*(square?0.042:0.036));
    const gap3 = Math.round(H*(square?0.030:0.026));
    const top = ly + (lh||lw) + Math.round(H*(square?0.050:0.045));
    const bottom = H - m - Math.round(H*(square?0.050:0.045));
    const rule1 = Math.max(3,Math.round(5*k)), rule2 = Math.max(2,Math.round(4*k));
    const total = rule1+gap1+lines.length*lh1+gap2+rule2+gap3+lines2.length*lh2;
    let y = top + Math.max(0, Math.round((bottom-top-total)/2));
    ctx.fillStyle = "#c9a227";
    ctx.fillRect(W/2-W*0.09, y, W*0.18, rule1);
    y += rule1+gap1;
    ctx.fillStyle = "#6e1a26";
    ctx.font = "900 "+sizeH+"px Cairo, sans-serif";
    lines.forEach(l=>{ ctx.fillText(l, W/2, y+lh1/2); y+=lh1; });
    y += gap2;
    ctx.fillStyle = "#c9a227";
    ctx.fillRect(W/2-W*0.05, y, W*0.10, rule2);
    y += rule2+gap3;
    ctx.fillStyle = "#8a4a3a";
    ctx.font = "600 "+sizeS+"px Cairo, sans-serif";
    lines2.forEach(l=>{ ctx.fillText(l, W/2, y+lh2/2); y+=lh2; });
}

function updateAdPreview(){
    const canvas = document.getElementById("adCreativeCanvas");
    if(!canvas) return;
    const format = document.getElementById("adCreativeFormat")?.value || "1080x1080";
    noorRenderAdSizes();
    const draw = ()=>noorDrawAdCreative(canvas, format, noorAdExportSize);
    if(document.fonts && document.fonts.load){
        Promise.all([
            document.fonts.load('900 100px Cairo'),
            document.fonts.load('700 40px Cairo'),
            document.fonts.load('600 40px Cairo'),
            document.fonts.load('500 40px Cairo')
        ]).then(draw).catch(draw);
    } else draw();
    const logo = noorAdLogo();
    if(!logo.complete) logo.addEventListener("load", draw, {once:true});
}

window.noorDownloadAdCreative = function(){
    const canvas = document.getElementById("adCreativeCanvas");
    if(!canvas) return;
    const format = document.getElementById("adCreativeFormat")?.value || "1080x1080";
    noorDrawAdCreative(canvas, format, noorAdExportSize);
    canvas.toBlob(blob=>{
        if(!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "noor-ad-" + format + "-" + noorAdExportSize + ".jpg";
        document.body.appendChild(a); a.click();
        setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        toast("تم تحميل صورة الإعلان", "success");
    }, "image/jpeg", 0.95);
};


[
    "adTitle",
    "adMessage",
    "adLayout",
    "adImageFit",
    "adShowText"
]
.forEach(id=>{

    document
    .getElementById(id)
    .addEventListener("input", updateAdPreview);
    document.getElementById(id).addEventListener("change", updateAdPreview);
});

document.getElementById("adCreativeFormat").addEventListener("change", updateAdPreview);
document.getElementById("adCreativeDownload").addEventListener("click", window.noorDownloadAdCreative);
if(document.readyState!=="loading") setTimeout(updateAdPreview, 400);
else document.addEventListener("DOMContentLoaded", ()=>setTimeout(updateAdPreview,400));


/* ================= COUPONS ================= */

/* نسخة الكود العامة: تُقرأ بالكود نفسه كمستند (get) وممنوع تعدادها (list).
   بدونها المتجر مش هيقدر يتحقق من أي كود، لأن coupons مقفولة على المدير. */
function noorCouponMirrorPayload(c){
    try{
        const code=String((c&&c.code)||"").trim().toUpperCase();
        if(!code) return null;
        return {
            code:code,
            type:String(c.type||"fixed"),
            value:Number(c.value)||0,
            minOrder:Number(c.minOrder)||0,
            maxDiscount:(c.maxDiscount==null?null:(Number(c.maxDiscount)||0)),
            active:c.active!==false,
            customerId:c.customerId||null,
            storeId:c.storeId||activeAdminStoreId,
            startDate:c.startDate||null,
            endDate:c.endDate||null,
            usageLimit:Number(c.usageLimit)||0,
            usedCount:Number(c.usedCount)||0,
            updatedAt:serverTimestamp()
        };
    }catch(_){ return null; }
}
async function noorMirrorCoupon(c){
    try{
        const p=noorCouponMirrorPayload(c);
        if(!p) return false;
        await setDoc(doc(db,"couponCodes",p.code),p,{merge:true});
        return true;
    }catch(e){ console.warn("coupon mirror",e&&(e.code||e.message)); return false; }
}
async function noorUnmirrorCoupon(c){
    try{
        const code=String((c&&c.code)||"").trim().toUpperCase();
        if(!code) return false;
        await deleteDoc(doc(db,"couponCodes",code));
        return true;
    }catch(e){ console.warn("coupon unmirror",e&&(e.code||e.message)); return false; }
}
function noorCouponMirrorBackfill(list){
    try{
        if(window.__noorCouponMirrorDone) return;
        window.__noorCouponMirrorDone=true;
        (list||[]).filter(function(c){ return c&&c.type!=='gift_card'; }).forEach(function(c){ noorMirrorCoupon(c); });
    }catch(_){}
}
/* مرة كل يوم: يتأكد إن كل كوبون قديم له نسخة عامة، من غير ما حد يفتح صفحة الكوبونات */
setTimeout(function(){
    try{
        const today=new Date().toISOString().slice(0,10);
        if(localStorage.getItem("noorCouponMirrorDay")===today) return;
        getDocs(collection(db,"coupons")).then(function(s){
            try{ localStorage.setItem("noorCouponMirrorDay",today); }catch(_){}
            noorCouponMirrorBackfill(s.docs.map(function(d){ return Object.assign({id:d.id},d.data()); }));
        }).catch(function(){});
    }catch(_){}
},4500);

function subscribeCoupons(){

    onSnapshot(
        collection(db,"coupons"),
        snapshot=>{

            coupons =
                snapshot.docs.map(
                    d=>({
                        id:d.id,
                        ...d.data()
                    })
                );

            renderCoupons();
            noorCouponMirrorBackfill(coupons);

        },
        e=>{ console.error("Coupons listener",e); lazySectionsLoaded.coupons=false; }
    );

}


window.openCouponForm = function(){

    document
        .getElementById("couponForm")
        .reset();

    document
        .getElementById("couponModal")
        .classList.add("show");

};


document
.getElementById("couponForm")
.addEventListener(
    "submit",
    async event=>{

        event.preventDefault();

        const code =
            document
            .getElementById("couponCode")
            .value
            .trim()
            .toUpperCase();

        if(!code){
            noorInlineError("couponForm","اكتب كود الخصم الأول");
            document.getElementById("couponCode")?.focus();
            return;
        }
        const __cpv = Number(document.getElementById("couponValue")?.value||0);
        if(!(__cpv>0)){
            noorInlineError("couponForm","حدد قيمة الخصم");
            document.getElementById("couponValue")?.focus();
            return;
        }
        if(document.getElementById("couponType")?.value==="percent" && __cpv>100){
            noorInlineError("couponForm","نسبة الخصم لازم تكون من 1 إلى 100");
            document.getElementById("couponValue")?.focus();
            return;
        }

        const data = {

            code,

            type:
                document
                .getElementById("couponType")
                .value,

            value:
                Number(
                    document
                    .getElementById("couponValue")
                    .value
                ),

            minOrder:
                Math.max(0,
                Number(
                    document
                    .getElementById("couponMinOrder")
                    .value
                )||0),

            maxDiscount:
                Math.max(0,
                Number(
                    document
                    .getElementById("couponMaxDiscount")
                    .value
                )||0),

            active:
                document
                .getElementById("couponActive")
                .value==="true",

            createdAt:
                serverTimestamp()

        };

        try{

            await addDoc(
                collection(db,"coupons"),
                data
            );

            await noorMirrorCoupon(data);

            toast(
                "تم إنشاء كود الخصم"
            );

            closeModal("couponModal");

        }catch(error){

            console.error(error);

            toast(
                "تعذر إنشاء الكود",
                "error"
            );

        }

    }
);


function renderCoupons(){

    const tbody =
        document.getElementById(
            "couponsTable"
        );

    if(!coupons.length){

        tbody.innerHTML = `
            <tr>
                <td colspan="6">
                    لا توجد أكواد خصم
                </td>
            </tr>
        `;

        return;
    }

    tbody.innerHTML =
        coupons.map(c=>`

            <tr>

                <td>

                    <strong>
                        ${escapeHTML(
                            c.code || "-"
                        )}
                    </strong>

                </td>

                <td>
                    ${
                        c.type==="percent"
                        ?
                        "نسبة مئوية"
                        :
                        "مبلغ ثابت"
                    }
                </td>

                <td>
                    ${
                        c.type==="percent"
                        ?
                        c.value + "%"
                        :
                        money(c.value)
                    }
                </td>

                <td>
                    ${money(c.minOrder)}
                </td>

                <td>

                    ${
                        c.active !== false

                        ?

                        `<span class="status green">
                            مفعل
                        </span>`

                        :

                        `<span class="status red">
                            متوقف
                        </span>`
                    }

                </td>

                <td>

                    <button
                        class="btn btn-danger btn-sm"
                        onclick="deleteCoupon('${c.id}')">

                        <i class="fa-solid fa-trash"></i>

                    </button>

                </td>

            </tr>

        `)
        .join("");

}


window.deleteCoupon = async function(id){

    if(!confirm(
        "هل تريد حذف كود الخصم؟"
    ))
        return;

    try{

        await deleteDoc(
            doc(db,"coupons",id)
        );

        try{ const gone=(coupons||[]).find(function(c){ return c.id===id; }); if(gone) await noorUnmirrorCoupon(gone); }catch(_){}

        toast(
            "تم حذف كود الخصم"
        );

    }catch(error){

        console.error(error);

        toast(
            "تعذر حذف الكود",
            "error"
        );

    }

};



/* ===== بطاقات هدايا منشورة + منح المشترين الكتير (لكل متجر لوحده) ===== */
let noorGiftOffersCache=[];
async function noorLoadGiftOffers(){
  try{ const snap=await getDoc(doc(db,"settings","store")); noorGiftOffersCache=Array.isArray(snap.exists()&&snap.data().giftCardOffers)?snap.data().giftCardOffers:[]; }catch(_){ noorGiftOffersCache=[]; }
  const host=document.getElementById("giftOffersList"); if(!host) return;
  host.innerHTML=noorGiftOffersCache.length?noorGiftOffersCache.map((o,i)=>`<article class="installment-account" style="margin:9px 0"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><strong>${escapeHTML(o.title||"بطاقة هدايا")}</strong><div class="noor-admin-muted">قيمتها ${money(o.value||0)} · سعرها ${money(o.price||o.value||0)} · العدد ${Number(o.quantity||0)||"بلا حد"}${o.expiresAt?" · حتى "+escapeHTML(o.expiresAt):""}</div></div><span class="status ${o.active===false?"red":"green"}">${o.active===false?"متوقفة":"منشورة"}</span><button class="btn btn-secondary btn-sm" type="button" onclick="noorToggleGiftOffer(${i})">${o.active===false?"نشر":"إيقاف"}</button><button class="btn btn-danger btn-sm" type="button" onclick="noorDeleteGiftOffer(${i})">حذف</button></div></article>`).join(""):'<div class="empty">لا توجد بطاقات هدايا منشورة في هذا المتجر بعد.</div>';
}
async function noorSaveGiftOffers(){ await setDoc(doc(db,"settings","store"),{giftCardOffers:noorGiftOffersCache,updatedAt:serverTimestamp()},{merge:true}); await noorLoadGiftOffers(); }
window.noorToggleGiftOffer=async function(i){ if(!noorGiftOffersCache[i])return; noorGiftOffersCache[i].active=noorGiftOffersCache[i].active===false; try{await noorSaveGiftOffers();toast("تم تحديث بطاقة الهدايا");}catch(e){console.error(e);toast("تعذر تحديث البطاقة","error");} };
window.noorDeleteGiftOffer=async function(i){ if(!confirm("حذف بطاقة الهدايا المنشورة؟"))return; noorGiftOffersCache.splice(i,1); try{await noorSaveGiftOffers();toast("تم حذف البطاقة المنشورة");}catch(e){console.error(e);toast("تعذر حذف البطاقة","error");} };
document.getElementById("giftOfferForm")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const title=String(document.getElementById("giftOfferTitle")?.value||"").trim();
  const value=Number(document.getElementById("giftOfferValue")?.value||0);
  const price=Number(document.getElementById("giftOfferPrice")?.value||0);
  const quantity=Math.max(0,Math.floor(Number(document.getElementById("giftOfferQuantity")?.value||0)));
  const expiresAt=String(document.getElementById("giftOfferExpiry")?.value||"");
  if(!title||!(value>0)||price<0){toast("اكتب اسم البطاقة وقيمتها وسعرها","error");return;}
  await noorLoadGiftOffers();
  noorGiftOffersCache.unshift({id:"gift_"+Date.now(),title,value,price,quantity,expiresAt,active:true,storeId:activeAdminStoreId,createdAt:new Date().toISOString()});
  try{await noorSaveGiftOffers();event.target.reset();toast("تم نشر بطاقة الهدايا في هذا المتجر");}catch(e){console.error(e);toast("تعذر نشر البطاقة. راجع صلاحيات إعدادات المتجر","error");}
});
document.getElementById("frequentRewardForm")?.addEventListener("submit",async event=>{
  event.preventDefault();
  const minOrders=Math.max(1,Math.floor(Number(document.getElementById("frequentMinOrders")?.value||1)));
  const minSpend=Math.max(0,Number(document.getElementById("frequentMinSpend")?.value||0));
  const reward=Math.round(Number(document.getElementById("frequentRewardValue")?.value||0)*100)/100;
  const status=document.getElementById("frequentRewardStatus");
  if(!(reward>0)){toast("حدد قيمة القسيمة","error");return;}
  if(status)status.textContent="جاري حساب المستحقين في هذا المتجر…";
  try{
    const [orderSnap,customerSnap]=await Promise.all([getDocs(collection(db,"orders")),getDocs(collection(db,"customers"))]);
    const stats=new Map();
    orderSnap.docs.forEach(d=>{const o=d.data()||{}; if(!o.customerId||["cancelled","canceled","rejected","returned"].includes(String(o.status||"")))return; const cur=stats.get(o.customerId)||{orders:0,spend:0}; cur.orders++; cur.spend+=Math.max(0,Number(o.total)||0); stats.set(o.customerId,cur);});
    const eligible=customerSnap.docs.filter(d=>{const st=stats.get(d.id); return st&&(st.orders>=minOrders||(minSpend>0&&st.spend>=minSpend));});
    let granted=0;
    for(const d of eligible){
      const customerRef=doc(db,"customers",d.id); const historyRef=doc(collection(db,"customers",d.id,"walletHistory"));
      await runTransaction(db,async tx=>{const snap=await tx.get(customerRef); if(!snap.exists())return; const oldBalance=Math.max(0,Number(snap.data().walletBalance)||0); const newBalance=Math.round((oldBalance+reward)*100)/100; tx.update(customerRef,{walletBalance:newBalance,walletUpdatedAt:serverTimestamp(),lastFrequentRewardAt:serverTimestamp()}); tx.set(historyRef,{amount:reward,oldBalance,newBalance,reason:"قسيمة مشتري كثير",source:"frequent_buyer",storeId:activeAdminStoreId,createdAt:serverTimestamp()});});
      try{const __n1=await addDoc(collection(db,"notifications"),{target:"customer",targetId:d.id,title:"قسيمة هدية 🎁",message:`مبروك! اتضاف ${money(reward)} لرصيد حسابك لأنك من عملائنا المميزين.`,type:"frequent_reward",storeId:activeAdminStoreId,createdAt:serverTimestamp()});noorInstantNotify("notification",__n1.id);}catch(_){}
      granted++;
    }
    if(status)status.textContent=granted?`تم منح ${money(reward)} لعدد ${granted} عميل مستحق في هذا المتجر.`:"لا يوجد عملاء مستحقون بالشروط دي في هذا المتجر.";
    toast(granted?`تم منح القسيمة لعدد ${granted} عميل`:"لا يوجد مستحقون");
  }catch(e){console.error(e); if(status)status.textContent="تعذر المنح. راجع صلاحيات الطلبات والعملاء والرصيد."; toast("تعذر منح القسيمة","error");}
});
setTimeout(()=>{try{noorLoadGiftOffers();}catch(_){}},1200);
/* ===== طلبات بطاقات الهدايا: انتظار دفع ثم تأكيد ثم تفعيل (لكل متجر لوحده) ===== */
function noorGiftOrderStatusLabel(status){
  return {pending_payment:"بانتظار الدفع",paid:"تم تأكيد الدفع وبانتظار التفعيل",activated:"تم التفعيل",rejected:"مرفوض",cancelled:"ملغي"}[String(status||"")]||"قيد المراجعة";
}
function noorGiftPaymentLabel(method){
  return {vodafone_cash:"فودافون كاش",instapay:"إنستاباي",cash_at_store:"كاش في المحل",bank_transfer:"تحويل بنكي / محفظة"}[String(method||"")]||String(method||"");
}
async function noorNotifyGiftOrder(order,title,message){
  try{ const __n2=await addDoc(collection(db,"notifications"),{target:"customer",targetId:order.customerId,title,message,type:"gift_card_order",giftOrderId:order.id||"",storeId:activeAdminStoreId,createdAt:serverTimestamp()}); noorInstantNotify("notification",__n2.id); }catch(e){ console.warn("Gift order notification failed:",e); }
}
window.noorLoadGiftOrders=async function(){
  const host=document.getElementById("giftOrdersList"); if(!host) return;
  host.innerHTML='<div class="empty">جاري تحميل طلبات بطاقات الهدايا…</div>';
  try{
    const snap=await getDocs(collection(db,"giftCardOrders"));
    const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>((b.createdAt&&b.createdAt.toMillis)?b.createdAt.toMillis():0)-((a.createdAt&&a.createdAt.toMillis)?a.createdAt.toMillis():0));
    host.innerHTML=rows.length?rows.map(o=>{
      const status=String(o.status||"pending_payment");
      const actions=status==="pending_payment"
        ? `<button class="btn btn-success btn-sm" type="button" onclick="noorConfirmGiftOrderPayment('${o.id}')">تأكيد الدفع</button><button class="btn btn-danger btn-sm" type="button" onclick="noorRejectGiftOrder('${o.id}')">رفض / إلغاء</button>`
        : status==="paid"
        ? `<button class="btn btn-success btn-sm" type="button" onclick="noorActivateGiftOrder('${o.id}')">تفعيل ${o.fulfillment==="code"?"وإصدار الكود":"وإضافة الرصيد"}</button><button class="btn btn-danger btn-sm" type="button" onclick="noorRejectGiftOrder('${o.id}')">رفض / إلغاء</button>`
        : "";
      return `<article class="installment-account" style="margin:9px 0"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><strong>${escapeHTML(o.offerTitle||"بطاقة هدايا")}</strong><div class="noor-admin-muted">العميل: ${escapeHTML(o.customerName||"")} · <span dir="ltr">${escapeHTML(o.customerPhone||"")}</span>${o.customerEmail?` · <span dir="ltr">${escapeHTML(o.customerEmail)}</span>`:""}</div><div class="noor-admin-muted">قيمتها ${money(o.value||0)} · سعرها ${money(o.price||0)} · الدفع: ${escapeHTML(noorGiftPaymentLabel(o.paymentMethod))} · بعد التفعيل: ${o.fulfillment==="code"?"كود بطاقة":"رصيد في حساب العميل"}${o.giftCardCode?` · الكود: <span dir="ltr">${escapeHTML(o.giftCardCode)}</span>`:""}${o.note?` · ملحوظة: ${escapeHTML(o.note)}`:""}${o.rejectReason?` · سبب الرفض: ${escapeHTML(o.rejectReason)}`:""}</div></div><span class="status ${status==="activated"?"green":(status==="rejected"||status==="cancelled"?"red":"")}">${escapeHTML(noorGiftOrderStatusLabel(status))}</span>${actions}</div></article>`;
    }).join(""):'<div class="empty">لا توجد طلبات بطاقات هدايا في هذا المتجر بعد.</div>';
  }catch(e){ console.error(e); host.innerHTML='<div class="empty">تعذر تحميل طلبات بطاقات الهدايا. راجع صلاحيات مجموعة giftCardOrders في هذا المتجر.</div>'; }
};
window.noorConfirmGiftOrderPayment=async function(orderId){
  if(!confirm("تأكيد إن العميل دفع سعر بطاقة الهدايا؟")) return;
  try{
    const ref=doc(db,"giftCardOrders",orderId); let order=null;
    await runTransaction(db,async tx=>{
      const snap=await tx.get(ref); if(!snap.exists()) throw new Error("GIFT_ORDER_NOT_FOUND");
      order={id:orderId,...snap.data()};
      if(order.status==="activated") throw new Error("GIFT_ORDER_ACTIVATED");
      if(order.status==="rejected"||order.status==="cancelled") throw new Error("GIFT_ORDER_CLOSED");
      if(order.status==="paid") return;
      tx.update(ref,{status:"paid",paymentStatus:"paid",paidAt:serverTimestamp(),paymentConfirmedBy:(auth.currentUser&&auth.currentUser.uid)||null,updatedAt:serverTimestamp()});
    });
    if(order) await noorNotifyGiftOrder(order,"تم تأكيد دفع بطاقة الهدايا 🎁",`تم تأكيد دفع ${order.offerTitle||"بطاقة الهدايا"}، وهيتم تفعيلها قريبًا على حسب اختيارك.`);
    toast("تم تأكيد الدفع. فعّل البطاقة دلوقتي");
    await window.noorLoadGiftOrders();
  }catch(e){ console.error(e); toast(e.message==="GIFT_ORDER_ACTIVATED"?"الطلب ده اتفعّل قبل كده":e.message==="GIFT_ORDER_CLOSED"?"الطلب ده مرفوض أو ملغي":"تعذر تأكيد الدفع","error"); }
};
window.noorActivateGiftOrder=async function(orderId){
  if(!confirm("تفعيل بطاقة الهدايا للعميل على حسب اختياره؟")) return;
  try{
    const orderRef=doc(db,"giftCardOrders",orderId);
    const preSnap=await getDoc(orderRef); if(!preSnap.exists()) throw new Error("GIFT_ORDER_NOT_FOUND");
    const pre={id:orderId,...preSnap.data()};
    if(pre.status==="activated") throw new Error("GIFT_ORDER_ACTIVATED");
    if(pre.status!=="paid") throw new Error("GIFT_ORDER_NOT_PAID");
    let code="";
    if(pre.fulfillment==="code"){
      let exists=true;
      for(let i=0;i<6&&exists;i++){
        code=`NOOR-GIFT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`;
        const check=await getDoc(doc(db,"couponCodes",code)); exists=check.exists();
      }
      if(exists) throw new Error("GIFT_CODE_GENERATION_FAILED");
    }
    let activatedOrder=null;
    await runTransaction(db,async tx=>{
      const snap=await tx.get(orderRef); if(!snap.exists()) throw new Error("GIFT_ORDER_NOT_FOUND");
      const order={id:orderId,...snap.data()}; activatedOrder=order;
      if(order.status==="activated") throw new Error("GIFT_ORDER_ACTIVATED");
      if(order.status!=="paid") throw new Error("GIFT_ORDER_NOT_PAID");
      const value=Math.round((Number(order.value)||0)*100)/100;
      if(!(value>0)||!order.customerId) throw new Error("GIFT_ORDER_INVALID");
      if(order.fulfillment==="code"){
        const giftData={code,type:"gift_card",storeId:activeAdminStoreId,value,minOrder:0,maxDiscount:null,active:true,customerId:order.customerId,customerName:order.customerName||"",source:"gift_card_order",giftOrderId:orderId,note:order.note||"",usageLimit:1,usedCount:0,createdAt:serverTimestamp()};
        tx.set(doc(collection(db,"coupons")),giftData);
        const mirror=noorCouponMirrorPayload(giftData); if(!mirror) throw new Error("GIFT_CODE_GENERATION_FAILED");
        tx.set(doc(db,"couponCodes",code),mirror);
        tx.update(orderRef,{status:"activated",paymentStatus:"paid",giftCardCode:code,activatedAt:serverTimestamp(),activatedBy:(auth.currentUser&&auth.currentUser.uid)||null,updatedAt:serverTimestamp()});
      }else{
        const customerRef=doc(db,"customers",order.customerId);
        const customerSnap=await tx.get(customerRef);
        const oldBalance=Math.max(0,Number(customerSnap.exists()?customerSnap.data().walletBalance:0)||0);
        const newBalance=Math.round((oldBalance+value)*100)/100;
        const historyRef=doc(collection(db,"customers",order.customerId,"walletHistory"));
        tx.set(customerRef,{walletBalance:newBalance,walletUpdatedAt:serverTimestamp()},{merge:true});
        tx.set(historyRef,{amount:value,oldBalance,newBalance,reason:"تفعيل طلب بطاقة هدايا "+(order.offerTitle||""),source:"gift_card_order",giftOrderId:orderId,storeId:activeAdminStoreId,createdAt:serverTimestamp()});
        tx.update(orderRef,{status:"activated",paymentStatus:"paid",creditedValue:value,activatedAt:serverTimestamp(),activatedBy:(auth.currentUser&&auth.currentUser.uid)||null,updatedAt:serverTimestamp()});
      }
    });
    if(activatedOrder){
      const msg=activatedOrder.fulfillment==="code"
        ? `تم تفعيل بطاقة الهدايا بقيمة ${money(activatedOrder.value||0)}. الكود: ${code}. استرده من حسابي > بطاقة الهدايا وقيمته هتتضاف لرصيدك.`
        : `تم تفعيل بطاقة الهدايا واتضاف ${money(activatedOrder.value||0)} لرصيد حسابك.`;
      await noorNotifyGiftOrder(activatedOrder,"تم تفعيل بطاقة الهدايا 🎁",msg);
    }
    toast(code?`تم التفعيل وإصدار الكود ${code}`:"تم التفعيل وإضافة الرصيد لحساب العميل");
    await window.noorLoadGiftOrders();
  }catch(e){
    console.error(e);
    const messages={GIFT_ORDER_ACTIVATED:"الطلب ده اتفعّل قبل كده، ومش هيتفعّل مرتين",GIFT_ORDER_NOT_PAID:"أكّد الدفع الأول قبل التفعيل",GIFT_ORDER_NOT_FOUND:"طلب بطاقة الهدايا غير موجود",GIFT_ORDER_INVALID:"بيانات طلب البطاقة غير صحيحة"};
    toast(messages[e.message]||"تعذر تفعيل بطاقة الهدايا. راجع صلاحيات الطلبات والرصيد والأكواد","error");
  }
};
window.noorRejectGiftOrder=async function(orderId){
  const reason=prompt("سبب رفض / إلغاء طلب بطاقة الهدايا؟\nمثال: العميل ما دفعش");
  if(reason===null) return;
  const clean=String(reason).trim().slice(0,240)||"لم يتم تأكيد الدفع";
  try{
    const ref=doc(db,"giftCardOrders",orderId); let order=null;
    await runTransaction(db,async tx=>{
      const snap=await tx.get(ref); if(!snap.exists()) throw new Error("GIFT_ORDER_NOT_FOUND");
      order={id:orderId,...snap.data()};
      if(order.status==="activated") throw new Error("GIFT_ORDER_ACTIVATED");
      tx.update(ref,{status:"rejected",paymentStatus:order.paymentStatus==="paid"?"paid":"unpaid",rejectReason:clean,rejectedAt:serverTimestamp(),rejectedBy:(auth.currentUser&&auth.currentUser.uid)||null,updatedAt:serverTimestamp()});
    });
    if(order) await noorNotifyGiftOrder(order,"طلب بطاقة الهدايا",`تم رفض طلب بطاقة الهدايا. السبب: ${clean}. كلّم خدمة العملاء لو محتاج مساعدة.`);
    toast("تم رفض طلب بطاقة الهدايا");
    await window.noorLoadGiftOrders();
  }catch(e){ console.error(e); toast(e.message==="GIFT_ORDER_ACTIVATED"?"الطلب ده اتفعّل قبل كده ومينفعش يترفض":"تعذر رفض الطلب","error"); }
};
setTimeout(()=>{try{window.noorLoadGiftOrders();}catch(_){}},1600);


/* ================= NOTIFICATIONS ================= */

let notificationScope = "store";


/* ===== نصيبي: نصيب صاحب المتجر من كل متجر — في لوحة الإدارة الرئيسية فقط ===== */
const noorEarnEsc=(t)=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const noorEarnMoney=(n)=>{ const v=Math.round((Number(n)||0)*100)/100; return v.toLocaleString("en-EG")+" ج.م"; };
const noorEarnToMs=(v)=>{ try{ if(!v) return 0; if(typeof v==="number") return v; if(v.toMillis) return v.toMillis(); if(v.seconds) return v.seconds*1000; }catch(_){} return 0; };
const noorEarnItemsOf=(o)=>{ if(Number.isFinite(Number(o.itemCount))) return Number(o.itemCount); try{ return (Array.isArray(o.items)?o.items:[]).reduce((s,i)=>s+(Number(i.quantity||i.qty)||1),0); }catch(_){ return 0; } };
const noorEarnCutOf=(o)=>{ if(Number.isFinite(Number(o.platformCut))) return Number(o.platformCut); if(Number.isFinite(Number(o.markupTotal))) return Number(o.markupTotal); try{ return (Array.isArray(o.items)?o.items:[]).reduce((s,i)=>s+((Number(i.markup)||0)*(Number(i.quantity||i.qty)||1)),0); }catch(_){ return 0; } };
let noorEarnRange="all", noorEarnCache=null, noorEarnNames={};
function noorEarnStoreName(id){
  const k=String(id||"main");
  if(noorEarnNames[k]) return noorEarnNames[k];
  return k==="main" ? "المتجر الرئيسي" : ("متجر "+k.slice(0,6));
}
const NOOR_EARN_BASE="https://firestore.googleapis.com/v1/projects/al-amair/databases/(default)/documents";
const noorEarnVal=(f)=>{ if(!f) return null;
  if(f.integerValue!==undefined) return Number(f.integerValue);
  if(f.doubleValue!==undefined) return Number(f.doubleValue);
  if(f.stringValue!==undefined) return f.stringValue;
  if(f.timestampValue!==undefined) return Date.parse(f.timestampValue);
  if(f.booleanValue!==undefined) return f.booleanValue;
  return null; };
function noorEarnIdbToken(){
  const hard = new Promise(res=>setTimeout(()=>res(null), 3000));
  return Promise.race([hard, new Promise(res=>{
    try{
      const rq=indexedDB.open("firebaseLocalStorageDb");
      rq.onsuccess=()=>{ try{
        const t=rq.result.transaction("firebaseLocalStorage","readonly").objectStore("firebaseLocalStorage").getAll();
        t.onsuccess=()=>{ const v=(t.result||[]).map(x=>x&&x.value).find(x=>x&&x.stsTokenManager&&x.stsTokenManager.accessToken); res(v?v.stsTokenManager.accessToken:null); };
        t.onerror=()=>res(null);
      }catch(_){ res(null); } };
      rq.onerror=()=>res(null);
    }catch(_){ res(null); }
  })]);
}
async function noorEarnToken(){
  try{
    if(auth && auth.currentUser){
      const t=await Promise.race([ auth.currentUser.getIdToken(), new Promise(r=>setTimeout(()=>r(null), 3500)) ]);
      if(t) return t;
    }
  }catch(_){}
  return await noorEarnIdbToken();
}
async function noorEarnRest(path, init){
  const tok=await noorEarnToken();
  if(!tok) throw new Error("NO_AUTH");
  const ctl=new AbortController();
  const t=setTimeout(()=>ctl.abort(), 15000);
  try{
    const r=await fetch(NOOR_EARN_BASE+path, Object.assign({}, init, {headers:Object.assign({"Authorization":"Bearer "+tok,"Content-Type":"application/json"}, (init&&init.headers)||{}), signal:ctl.signal}));
    const txt=await r.text();
    if(!r.ok) throw new Error("HTTP "+r.status+" "+(txt||"").slice(0,120));
    return txt?JSON.parse(txt):null;
  } finally { clearTimeout(t); }
}
async function noorEarnLoadStores(){
  try{
    const j=await noorEarnRest("/stores?pageSize=100");
    ((j&&j.documents)||[]).forEach(d=>{
      const id=String(d.name||"").split("/").pop();
      const nm=noorEarnVal((d.fields||{}).name);
      if(id && nm) noorEarnNames[id]=String(nm);
    });
  }catch(e){ noorEarnLog("stores "+String(e&&e.message||e).slice(0,80)); }
}
async function noorEarnLoadOrders(){
  const body={structuredQuery:{from:[{collectionId:"orders",allDescendants:true}],limit:1000}};
  const res=await noorEarnRest(":runQuery",{method:"POST",body:JSON.stringify(body)});
  const rows=[];
  (Array.isArray(res)?res:[]).forEach(entry=>{
    const d=entry&&entry.document; if(!d) return;
    const f=d.fields||{};
    const parts=String(d.name||"").split("/documents/")[1]||"";
    const seg=parts.split("/");
    let sid=String(noorEarnVal(f.storeId)||"main");
    if(!noorEarnVal(f.storeId) && seg[0]==="stores" && seg[1]) sid=seg[1];
    rows.push({id:seg[seg.length-1], storeId:sid, at:Number(noorEarnVal(f.createdAt))||0,
      items:Number(noorEarnVal(f.itemCount))||((Array.isArray(f.items)?0:0)),
      cut:Number(noorEarnVal(f.platformCut))||Number(noorEarnVal(f.markupTotal))||0,
      total:Number(noorEarnVal(f.total))||0, name:String(noorEarnVal(f.customerName)||"")});
  });
  rows.sort((a,b)=>b.at-a.at);
  return rows;
}
function noorEarnLog(m){ try{ console.info("[نصيبي] "+m); }catch(_){} }
function noorEarnPaint(rows){
  const box=document.getElementById("noorEarnBody");
  if(!box) return;
  const now=Date.now();
  const from = noorEarnRange==="today" ? new Date(new Date().setHours(0,0,0,0)).getTime()
             : noorEarnRange==="week" ? now-7*86400000
             : noorEarnRange==="month" ? now-30*86400000 : 0;
  const picked=rows.filter(r=>r.at>=from);
  const by={};
  picked.forEach(r=>{ const k=r.storeId; by[k]=by[k]||{orders:0,items:0,cut:0}; by[k].orders++; by[k].items+=r.items; by[k].cut+=r.cut; });
  const keys=Object.keys(by).sort((a,b)=>by[b].cut-by[a].cut);
  let tO=0,tI=0,tC=0;
  let html='<table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="text-align:right;color:#94a3b8"><th style="padding:6px">المتجر</th><th style="padding:6px">الطلبات</th><th style="padding:6px">الأصناف</th><th style="padding:6px">نصيبك</th></tr></thead><tbody>';
  keys.forEach(k=>{ const r=by[k]; tO+=r.orders; tI+=r.items; tC+=r.cut;
    html+='<tr style="border-top:1px solid rgba(148,163,184,.2)"><td style="padding:6px">'+noorEarnEsc(noorEarnStoreName(k))+'</td><td style="padding:6px">'+r.orders+'</td><td style="padding:6px">'+r.items+'</td><td style="padding:6px;font-weight:700">'+noorEarnEsc(noorEarnMoney(r.cut))+'</td></tr>';
  });
  if(!keys.length) html+='<tr><td colspan="4" style="padding:10px;color:#94a3b8">مفيش طلبات في الفترة دي.</td></tr>';
  html+='</tbody><tfoot><tr style="border-top:2px solid rgba(148,163,184,.45);font-weight:800"><td style="padding:6px">الإجمالي</td><td style="padding:6px">'+tO+'</td><td style="padding:6px">'+tI+'</td><td style="padding:6px">'+noorEarnEsc(noorEarnMoney(tC))+'</td></tr></tfoot></table>';
  box.innerHTML=html;
  const note=document.getElementById("noorEarnNotice");
  if(note){
    const day=picked.filter(r=>r.at>=now-86400000 && r.cut>0);
    if(!day.length){ note.innerHTML='<div style="color:#94a3b8">مفيش مبيعات في آخر ٢٤ ساعة.</div>'; }
    else{
      note.innerHTML=day.slice(0,20).map(r=>'<div style="padding:8px 0;border-bottom:1px solid rgba(148,163,184,.18)">باع <strong>'+noorEarnEsc(noorEarnStoreName(r.storeId))+'</strong> — '+r.items+' صنف — نصيبك <strong>'+noorEarnEsc(noorEarnMoney(r.cut))+'</strong></div>').join("");
    }
  }
}
window.noorEarnRender=function(force){
  const box=document.getElementById("noorEarnBody");
  if(!box) return;
  if(noorEarnCache && !force){ noorEarnPaint(noorEarnCache); return; }
  box.textContent="جاري الحساب…";
  let settled=false, tries=0;
  const fail=(e)=>{ if(tries<2){ tries++; setTimeout(()=>attempt(), 2000); return; }
    box.textContent="تعذر قراءة الطلبات: "+String((e&&(e.code||e.message))||e||"").slice(0,140)+" — جرّب زر تحديث."; };
  const attempt=()=>{
    tries++;
    let done=false;
    Promise.all([noorEarnLoadStores(), noorEarnLoadOrders()])
      .then(([,rows])=>{ done=true; settled=true; noorEarnCache=rows; noorEarnPaint(rows); })
      .catch(e=>{ done=true; fail(e); });
    setTimeout(()=>{ if(!done && !settled && tries<3) attempt(); }, 9000);
  };
  attempt();
  setTimeout(function(){
    try{
      if(!settled && box && /جاري الحساب/.test(String(box.textContent||""))){
        box.innerHTML='<div style="color:#94a3b8;padding:8px 0">تعذر تحميل الأرقام دلوقتي.</div><button type="button" onclick="noorEarnRender(true)" style="margin-top:8px;border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:7px 12px;font-size:12px;background:#1e293b;color:#e2e8f0">جرّب تاني</button>';
      }
    }catch(_){}
  }, 18000);
};
window.noorEarnRange=function(r){ noorEarnRange=String(r||"all");
  if(!noorEarnCache){ try{ window.noorEarnRender(true); }catch(_){} }
  document.querySelectorAll("[data-earn-range]").forEach(b=>{ b.style.background = b.getAttribute("data-earn-range")===noorEarnRange ? "#0f766e" : "transparent"; b.style.color = b.getAttribute("data-earn-range")===noorEarnRange ? "#fff" : "#cbd5e1"; });
  if(noorEarnCache) noorEarnPaint(noorEarnCache);
};
function noorEarnMount(){
  try{
    const dash=document.getElementById("page-dashboard");
    if(!dash || document.getElementById("noorEarnCard")) return;
    const card=document.createElement("div");
    card.id="noorEarnCard";
    card.className="panel";
    card.style.marginTop="18px";
    card.innerHTML='<div class="panel-header"><div><div class="panel-title">نصيبي من المتاجر</div><div class="panel-subtitle">نصيبك على كل صنف اتباع، محسوب من الطلبات نفسها ومحفوظ مع كل طلب وقت البيع</div></div></div><div class="panel-body"><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">'
      +'<button type="button" data-earn-range="today" onclick="noorEarnRange(\'today\')" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:6px 12px;font-size:12px;background:transparent;color:#cbd5e1">النهارده</button>'
      +'<button type="button" data-earn-range="week" onclick="noorEarnRange(\'week\')" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:6px 12px;font-size:12px;background:transparent;color:#cbd5e1">الأسبوع</button>'
      +'<button type="button" data-earn-range="month" onclick="noorEarnRange(\'month\')" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:6px 12px;font-size:12px;background:transparent;color:#cbd5e1">الشهر</button>'
      +'<button type="button" data-earn-range="all" onclick="noorEarnRange(\'all\')" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:6px 12px;font-size:12px;background:transparent;color:#cbd5e1">الكل</button>'
      +'<button type="button" onclick="noorEarnRender(true)" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:6px 12px;font-size:12px;background:#1e293b;color:#e2e8f0">تحديث</button></div>'
      +'<div id="noorEarnBody" style="color:#e2e8f0">جاري الحساب…</div><div id="noorEarnNotice" style="margin-top:14px;font-size:13px;color:#cbd5e1"></div></div>';
    dash.appendChild(card);
    noorEarnRange("all");
    /* أول ثواني الصفحة الـSDK والتوكن مش جاهزين، والنداء بيفضل معلّق. بنعيد المحاولة على مهل
       وبعد آخر محاولة بنعرض خطأ واضح وزر تحديث، مش لودينج للأبد. */
    /* مبنحسبش لوحدنا وقت التحميل: أول ثواني الصفحة الحساب بيفضل معلّق فيطلع لودينج كدّاب.
       الحساب بيبدأ بضغطة، والنتيجة اللي بتظهر هي اللي اتأكدنا منها. */
    try{
      const bx=document.getElementById("noorEarnBody");
      if(bx) bx.innerHTML='<div style="color:#94a3b8;padding:6px 0 10px">اضغط لعرض نصيبك من الطلبات.</div><button type="button" onclick="noorEarnRender(true)" style="border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:8px 14px;font-size:13px;background:#0f766e;color:#fff">احسب نصيبي</button>';
    }catch(_){}
    setTimeout(function(){
      try{
        const bx=document.getElementById("noorEarnBody");
        if(bx && /جاري الحساب/.test(String(bx.textContent||""))){
          bx.innerHTML='<div style="color:#94a3b8;padding:8px 0">تعذر تحميل الأرقام دلوقتي.</div><button type="button" onclick="noorEarnRender(true)" style="margin-top:8px;border:1px solid rgba(148,163,184,.4);border-radius:10px;padding:7px 12px;font-size:12px;background:#1e293b;color:#e2e8f0">جرّب تاني</button>';
        }
      }catch(_){}
    }, 40000);
    try{ document.addEventListener("visibilitychange", function(){ if(document.visibilityState==="visible"){ try{ window.noorEarnRender(false); }catch(_){} } }); }catch(_){}
  }catch(e){ console.warn("earn mount", e); }
}
setTimeout(noorEarnMount, 1200);
setTimeout(noorEarnMount, 4000);
/* كل كارت في الرئيسية لازم يوصل لحالة واضحة: يا بيانات، يا رسالة خطأ وزر محاولة تانية. مفيش لودينج للأبد. */
window.noorRetryDashboard=function(){
  try{ if(typeof noorLoadProducts==="function") noorLoadProducts(); }catch(_){}
  try{ renderLowStockAlerts(); }catch(_){}
  try{ window.noorEarnRender(true); }catch(_){}
  try{ renderMonthlySalesChart(); }catch(_){}
};
function noorDashboardGuard(){
  try{
    const ls=document.getElementById("lowStockAlerts");
    if(ls && /جاري فحص المخزون/.test(String(ls.textContent||""))){
      if(Array.isArray(products) && products.length){ renderLowStockAlerts(); }
      else{
        ls.innerHTML='<div class="chart-placeholder"><div>تعذر تحميل المنتجات، فمش قادرين نعرض تنبيهات المخزون دلوقتي.</div><button class="btn btn-secondary btn-sm" style="margin-top:10px" onclick="noorRetryDashboard()">جرّب تاني</button></div>';
      }
    }
    const mc=document.getElementById("monthlySalesChart");
    if(mc && !String(mc.textContent||"").trim()){
      mc.innerHTML='<div class="chart-placeholder"><div>تعذر تحميل المبيعات.</div><button class="btn btn-secondary btn-sm" style="margin-top:10px" onclick="noorRetryDashboard()">جرّب تاني</button></div>';
    }
  }catch(_){}
}
setTimeout(noorDashboardGuard, 9000);
setTimeout(noorDashboardGuard, 20000);


/* ===== إعدادات المطعم: مواعيد العمل، أقل قيمة للطلب، وقت التوصيل ===== */
const NOOR_RH_DAYS=[["sun","الأحد"],["mon","الاثنين"],["tue","الثلاثاء"],["wed","الأربعاء"],["thu","الخميس"],["fri","الجمعة"],["sat","السبت"]];
const noorRhEsc=(t)=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function noorRhMount(){
  try{
    const page=document.getElementById("page-settings");
    if(!page || document.getElementById("noorRhCard")) return;
    const card=document.createElement("div");
    card.id="noorRhCard";
    card.className="panel";
    card.style.marginBottom="18px";
    const rows=NOOR_RH_DAYS.map(([k,label])=>
      '<div class="noor-rh-row" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid rgba(148,163,184,.15)">'
      +'<label style="min-width:80px;font-weight:700">'+label+'</label>'
      +'<label style="display:flex;align-items:center;gap:5px;font-size:12px"><input type="checkbox" data-rh-open="'+k+'" checked> مفتوح</label>'
      +'<input type="time" data-rh-from="'+k+'" value="10:00" style="padding:6px;border-radius:8px;border:1px solid rgba(148,163,184,.4);background:#0f172a;color:#e2e8f0">'
      +'<span style="color:#94a3b8">إلى</span>'
      +'<input type="time" data-rh-to="'+k+'" value="23:00" style="padding:6px;border-radius:8px;border:1px solid rgba(148,163,184,.4);background:#0f172a;color:#e2e8f0">'
      +'</div>').join("");
    card.innerHTML='<div class="panel-header"><div><div class="panel-title">إعدادات المطعم</div>'
      +'<div class="panel-subtitle">مواعيد العمل وأقل قيمة للطلب ووقت التوصيل — المتجر بيقفل ويفتح لوحده على المواعيد دي</div></div></div>'
      +'<div class="panel-body"><div id="noorRhDays">'+rows+'</div>'
      +'<div class="noor-admin-grid" style="margin-top:14px">'
      +'<div><label>لوجو المتجر</label><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">'
      +'<img id="noorRhLogoPrev" alt="" style="width:56px;height:56px;border-radius:50%;object-fit:cover;background:#0f172a;display:none">'
      +'<input type="file" id="noorRhLogoFile" accept="image/*" style="display:none">'
      +'<button type="button" class="btn btn-secondary btn-sm" id="noorRhLogoPick">اختار صورة</button>'
      +'<button type="button" class="btn btn-danger btn-sm" id="noorRhLogoClear">حذف</button>'
      +'<input type="hidden" id="noorRhLogo" value="">'
      +'</div><div style="font-size:11px;color:#94a3b8;margin-top:4px">صورة مربعة أفضل. بتتصغّر لـ256 بكسل وتتحفظ مع إعدادات المتجر.</div></div>'
      +'<div><label>نوع المتجر</label><select id="noorRhVertical" style="width:100%;padding:9px;border-radius:10px;border:1px solid rgba(148,163,184,.4);background:#0f172a;color:#e2e8f0"><option value="">متجر عادي</option><option value="restaurant">مطعم</option></select></div>'
      +'<div><label>أقل قيمة للطلب (ج.م)</label><input id="noorRhMin" type="number" min="0" step="1" placeholder="مثال: 50"></div>'
      +'<div><label>رابط Worker للدفع الإلكتروني (Paymob)</label><input id="noorRhPaymobWorker" type="url" dir="ltr" placeholder="https://alnoor-paymob.xxxx.workers.dev"><div style="font-size:11px;color:#94a3b8;margin-top:4px">لازم يبدأ بـ https. لو المربع فاضي، الدفع الإلكتروني بيختفي من المتجر.</div></div>'
      +'<div><label>وقت التوصيل المتوقع (دقيقة)</label><input id="noorRhDelivery" type="number" min="0" step="1" placeholder="مثال: 45"></div>'
      +'</div>'
      +'<button type="button" class="btn btn-primary" id="noorRhSave" style="margin-top:12px">حفظ إعدادات المطعم</button>'
      +'<div id="noorRhStatus" style="margin-top:8px;font-size:12px;color:#94a3b8"></div></div>';
    page.insertBefore(card, page.firstChild);
    document.getElementById("noorRhSave").addEventListener("click", noorRhSave);
    noorRhLoad();
  }catch(e){ console.warn("rh mount", e); }
}
async function noorRhLoad(){
  try{
    const snap=await getDoc(doc(db,"settings","store"));
    const d=snap&&snap.exists()?snap.data():{};
    window.__noorAdminStoreSettings=d;
    const h=(d&&d.hours&&typeof d.hours==="object")?d.hours:null;
    if(h){
      NOOR_RH_DAYS.forEach(([k])=>{
        const row=h[k]; if(!row) return;
        const cb=document.querySelector('[data-rh-open="'+k+'"]');
        if(cb) cb.checked = row.open!==false;
        const f=document.querySelector('[data-rh-from="'+k+'"]');
        const t=document.querySelector('[data-rh-to="'+k+'"]');
        if(f&&row.from) f.value=row.from;
        if(t&&row.to) t.value=row.to;
      });
    }
    const minEl=document.getElementById("noorRhMin"), delEl=document.getElementById("noorRhDelivery");
    const pwEl=document.getElementById("noorRhPaymobWorker"); if(pwEl) pwEl.value=String(d.paymobWorkerUrl||"");
    const logoEl2=document.getElementById("noorRhLogo");
    if(logoEl2) logoEl2.value=String(d.logoUrl||d.logo||"");
    noorRhPaintLogo();
    const vEl=document.getElementById("noorRhVertical");
    if(vEl) vEl.value = String(d.vertical||"");
    if(minEl && Number(d.minOrder)>0) minEl.value=String(Number(d.minOrder));
    if(delEl && Number(d.deliveryMinutes)>0) delEl.value=String(Number(d.deliveryMinutes));
    const st=document.getElementById("noorRhStatus"); if(st) st.textContent="";
  }catch(e){
    const st=document.getElementById("noorRhStatus");
    if(st) st.textContent="تعذر تحميل الإعدادات الحالية: "+String((e&&(e.code||e.message))||e).slice(0,90);
  }
}
/* نسخة احتياطية من إعدادات المتجر على مستند المتجر نفسه: المسار ده اللوحة بتكتبه وقت إنشاء المتجر */
async function noorMirrorStoreSettings(patch){
  try{
    const id=String(typeof activeAdminStoreId!=="undefined"?activeAdminStoreId:"main");
    if(!id||id==="main"||id==="invalid") return false;
    await setDoc(firestoreDoc(db,"stores",id),{settings:patch},{merge:true});
    return true;
  }catch(e){ console.warn("mirror store settings",e); return false; }
}
window.noorMirrorStoreSettings=noorMirrorStoreSettings;
async function noorRhSave(){
  const btn=document.getElementById("noorRhSave"), st=document.getElementById("noorRhStatus");
  const hours={};
  NOOR_RH_DAYS.forEach(([k])=>{
    const cb=document.querySelector('[data-rh-open="'+k+'"]');
    const f=document.querySelector('[data-rh-from="'+k+'"]');
    const t=document.querySelector('[data-rh-to="'+k+'"]');
    hours[k]={open:cb?!!cb.checked:true, from:f?f.value:"10:00", to:t?t.value:"23:00"};
  });
  const paymobWorkerRaw=String((document.getElementById("noorRhPaymobWorker")||{}).value||"").trim().replace(/\/$/,"");
  let paymobWorkerUrl="";
  if(paymobWorkerRaw){
    try{ const u=new URL(paymobWorkerRaw); if(u.protocol==="https:") paymobWorkerUrl=u.origin+u.pathname.replace(/\/$/,""); }catch(_){ paymobWorkerUrl=""; }
    if(!paymobWorkerUrl){
      if(st){ st.style.color="#fca5a5"; st.textContent="رابط الـ Worker لازم يبدأ بـ https ويكون رابط كامل. اتحفظ فاضي."; }
    }
  }
  const minOrder=Math.max(0,Number((document.getElementById("noorRhMin")||{}).value)||0);
  const deliveryMinutes=Math.max(0,Number((document.getElementById("noorRhDelivery")||{}).value)||0);
  if(btn){ btn.disabled=true; btn.textContent="جاري الحفظ..."; }
  try{
    const vertical=String((document.getElementById("noorRhVertical")||{}).value||"");
    const logoUrl=String((document.getElementById("noorRhLogo")||{}).value||"").trim();
    let primaryOk=true, primaryErr=null;
    try{
      await setDoc(doc(db,"settings","store"),{hours, hoursCustom:true, minOrder, deliveryMinutes, vertical, logoUrl, paymobWorkerUrl, updatedAt:serverTimestamp()},{merge:true});
    }catch(e){ primaryOk=false; primaryErr=e; }
    const mirrorOk=await noorMirrorStoreSettings({hours, hoursCustom:true, minOrder, deliveryMinutes, vertical, logoUrl, paymobWorkerUrl});
    if(primaryOk||mirrorOk){
      if(st){ st.style.color="#34d399"; st.textContent=primaryOk?"تم حفظ إعدادات المطعم.":"تم الحفظ على مستند المتجر (مسار الإعدادات مرفوض من القواعد)."; }
      try{ if(typeof toast==="function") toast("تم حفظ إعدادات المطعم"); }catch(_){}
    }else{
      if(st){
        let who="غير مسجّل";
        try{ const u=(window.firebase&&firebase.auth&&firebase.auth().currentUser)||null; who=u?(u.uid+" / "+(u.email||"")):"غير مسجّل"; }catch(_){}
        let where="?"; try{ where=doc(db,"settings","store").path; }catch(_){}
        st.style.color="#fca5a5";
        st.textContent="تعذر الحفظ: "+String((primaryErr&&(primaryErr.code||primaryErr.message))||primaryErr).slice(0,80)+" — الحساب: "+who+" — المسار: "+where;
      }
    }
  }catch(e){
    if(st){ st.style.color="#fca5a5"; st.textContent="تعذر الحفظ: "+String((e&&(e.code||e.message))||e).slice(0,100); }
  }finally{
    if(btn){ btn.disabled=false; btn.textContent="حفظ إعدادات المطعم"; }
  }
}
function noorRhPaintLogo(){
  try{
    const v=String((document.getElementById("noorRhLogo")||{}).value||"");
    const prev=document.getElementById("noorRhLogoPrev");
    if(!prev) return;
    if(v){ prev.src=v; prev.style.display=""; } else { prev.removeAttribute("src"); prev.style.display="none"; }
  }catch(_){}
}
function noorRhWireLogo(){
  try{
    const pick=document.getElementById("noorRhLogoPick"), file=document.getElementById("noorRhLogoFile"), clear=document.getElementById("noorRhLogoClear");
    if(!pick||!file||pick.__wired) return;
    pick.__wired=true;
    pick.addEventListener("click",function(){ file.click(); });
    file.addEventListener("change",async function(ev){
      const f=(ev.target.files||[])[0]; ev.target.value="";
      if(!f) return;
      try{
        const {blob}=await noorCompressImageFile(f,256,30*1024);
        const dataUrl=await noorBlobToDataUrl(blob);
        document.getElementById("noorRhLogo").value=dataUrl;
        noorRhPaintLogo();
        const st=document.getElementById("noorRhStatus"); if(st){ st.style.color="#94a3b8"; st.textContent="الصورة جاهزة. اضغط «حفظ إعدادات المطعم»."; }
      }catch(e){ const st=document.getElementById("noorRhStatus"); if(st){ st.style.color="#fca5a5"; st.textContent="تعذر تجهيز الصورة: "+((e&&e.message)||""); } }
    });
    if(clear) clear.addEventListener("click",function(){ document.getElementById("noorRhLogo").value=""; noorRhPaintLogo(); });
  }catch(_){}
}
setTimeout(noorRhWireLogo,1600);
setTimeout(noorRhWireLogo,5200);
setTimeout(noorRhMount, 1500);
setTimeout(noorRhMount, 5000);

/* ===== مميزات المتجر: سويتش لكل ميزة، وغياب المفتاح = الميزة مفعّلة ===== */
const NOOR_FEATURES=[["wheel","عجلة الحظ"],["ads","الإعلانات"],["photoQuotes","طلبات تسعير الصور"],["loyalty","نقاط الولاء"],["instalments","التقسيط"],["reservations","الحجوزات"],["coupons","الكوبونات"],["publicChat","المحادثة العامة"],["serviceMode","نوع الخدمة (المطاعم)"],["scheduledOrders","الطلب لوقت لاحق"],["returns","الاسترجاع"]];
const NOOR_FEATURE_PAGE={wheel:"",ads:"ads",photoQuotes:"quotes",loyalty:"loyalty",instalments:"installments",reservations:"reservations",coupons:"coupons",publicChat:"chat",serviceMode:"",scheduledOrders:"",returns:"",complaints:""};
function noorFeatureOnAdmin(features,key){
  try{
    if(!features||typeof features!=="object") return true;
    if(!Object.prototype.hasOwnProperty.call(features,key)) return true;
    const v=features[key];
    return !(v===false||v==="false"||v===0||v==="0");
  }catch(_){ return true; }
}
function noorApplyFeatureMenu(features){
  try{
    Object.keys(NOOR_FEATURE_PAGE).forEach(function(k){
      const page=NOOR_FEATURE_PAGE[k]; if(!page) return;
      const on=noorFeatureOnAdmin(features,k);
      document.querySelectorAll('.menu-item[data-page="'+page+'"]').forEach(function(b){ b.style.display= on? "" : "none"; });
    });
  }catch(_){}
}
function noorFeaturesMount(){
  try{
    /* اللوحة الرئيسية: الكارت مكانه «إدارة المتاجر» مش صفحة إعدادات متجر واحد */
    if(activeAdminStoreId==="main") return;
    const page=document.getElementById("page-settings");
    if(!page||document.getElementById("noorFeaturesCard")) return;
    const card=document.createElement("div");
    card.id="noorFeaturesCard";
    card.className="panel";
    card.style.marginBottom="18px";
    const rows=NOOR_FEATURES.map(function(pair){
      return '<label style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(148,163,184,.14)">'
        +'<span style="font-size:13px">'+pair[1]+'</span>'
        +'<input type="checkbox" data-feat="'+pair[0]+'" checked style="width:18px;height:18px;accent-color:#0f766e">'
        +'</label>';
    }).join("");
    card.innerHTML='<h3 style="margin:0 0 6px"><i class="fa-solid fa-sliders"></i> مميزات المتجر</h3>'
      +'<p style="font-size:12px;color:#94a3b8;margin:0 0 12px">اقفل أي ميزة وهي بتتشال من المتجر نفسه، مش بتتخفي بس. الميزة اللي من غير علامة = مقفولة.</p>'
      +rows
      +'<button type="button" class="btn btn-primary" id="noorFeatSave" style="margin-top:12px">حفظ المميزات</button>'
      +'<div id="noorFeatStatus" style="font-size:12px;margin-top:8px;color:#94a3b8"></div>';
    const rh=document.getElementById("noorRhCard");
    if(rh&&rh.parentNode===page){ page.insertBefore(card,rh); } else { page.appendChild(card); }
    document.getElementById("noorFeatSave").addEventListener("click",noorFeaturesSave);
    noorFeaturesLoad();
  }catch(e){ console.warn("features mount",e); }
}
async function noorFeaturesLoad(){
  const st=document.getElementById("noorFeatStatus");
  try{
    const snap=await getDoc(doc(db,"settings","store"));
    const d=snap&&snap.exists()?snap.data():{};
    const f=(d&&d.features&&typeof d.features==="object")?d.features:{};
    document.querySelectorAll("#noorFeaturesCard [data-feat]").forEach(function(cb){
      cb.checked=noorFeatureOnAdmin(f,cb.getAttribute("data-feat"));
    });
    noorApplyFeatureMenu(f);
    const offCount=Object.keys(f).filter(function(k){ return !noorFeatureOnAdmin(f,k); }).length;
    if(st){ st.style.color="#94a3b8"; st.textContent = offCount ? ("مقفول حاليًا: "+offCount+" ميزة.") : "كل المميزات مفعّلة."; }
  }catch(e){
    if(st){ st.style.color="#fca5a5"; st.textContent="تعذر قراءة المميزات: "+String((e&&(e.code||e.message))||e).slice(0,80); }
  }
}
async function noorFeaturesSave(){
  const btn=document.getElementById("noorFeatSave"), st=document.getElementById("noorFeatStatus");
  const map={};
  document.querySelectorAll("#noorFeaturesCard [data-feat]").forEach(function(cb){ map[cb.getAttribute("data-feat")]=!!cb.checked; });
  if(btn){ btn.disabled=true; btn.textContent="جاري الحفظ..."; }
  try{
    let okA=true;
    try{ await setDoc(doc(db,"settings","store"),{features:map,updatedAt:serverTimestamp()},{merge:true}); }catch(e){ okA=false; }
    const okB=await noorMirrorStoreSettings({features:map});
    if(okA||okB){ if(st){ st.style.color="#34d399"; st.textContent=okA?"تم حفظ المميزات.":"تم حفظ المميزات على مستند المتجر."; } }
    try{ if(typeof toast==="function") toast("تم حفظ مميزات المتجر"); }catch(_){}
    noorApplyFeatureMenu(map);
  }catch(e){
    if(st){ st.style.color="#fca5a5"; st.textContent="تعذر الحفظ: "+String((e&&(e.code||e.message))||e).slice(0,100); }
  }finally{
    if(btn){ btn.disabled=false; btn.textContent="حفظ المميزات"; }
  }
}
setTimeout(noorFeaturesMount,1600);
setTimeout(noorFeaturesMount,5200);


/* ================= نسخة احتياطية للبيانات (تصدير) ================= */
function noorBackupStamp(){ const d=new Date(); const p=n=>String(n).padStart(2,'0'); return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes()); }
function noorBackupValue(v){
  if(v===null||v===undefined) return v;
  if(typeof v.toDate==='function'){ try{ return v.toDate().toISOString(); }catch(_){ return null; } }
  if(Array.isArray(v)) return v.map(noorBackupValue);
  if(typeof v==='object'){
    if(v.constructor && v.constructor.name==='DocumentReference') return {__ref:v.path||String(v)};
    const out={}; Object.keys(v).forEach(function(k){ out[k]=noorBackupValue(v[k]); }); return out;
  }
  return v;
}
async function noorBackupCollection(path){
  const col=firestoreCollection(db, ...String(path).split('/'));
  const rows=[]; let last=null;
  for(;;){
    const q=last?query(col, orderBy('__name__'), startAfter(last), limit(200)):query(col, orderBy('__name__'), limit(200));
    const snap=await getDocs(q);
    snap.forEach(function(d){ rows.push({id:d.id, data:noorBackupValue(d.data()||{})}); });
    if(snap.size<200) break;
    last=snap.docs[snap.docs.length-1];
    if(rows.length>5000) break;
  }
  return rows;
}
window.noorExportBackup=async function(){
  const st=document.getElementById('noorBackupStatus');
  const btn=document.getElementById('noorBackupBtn');
  const paths=['products','orders','customers','coupons','ads','shippingZones','installmentRequests','loyaltyRequests'];
  if(btn){ btn.disabled=true; btn.textContent='جاري التجهيز…'; }
  const dump={storeId:activeAdminStoreId,exportedAt:new Date().toISOString(),build:window.NOOR_BUILD||'',collections:{},errors:{}};
  for(const path of paths){
    try{ dump.collections[path]=await noorBackupCollection(path); }
    catch(e){ dump.errors[path]=String((e&&(e.code||e.message))||e).slice(0,120); }
    if(st) st.textContent='بيتجمّع: '+path;
  }
  try{
    const snap=await getDoc(firestoreDoc(db,'settings','store'));
    if(snap&&snap.exists()) dump.settings=noorBackupValue(snap.data());
  }catch(e){ dump.errors.settings=String((e&&(e.code||e.message))||e).slice(0,120); }
  const blob=new Blob([JSON.stringify(dump,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='noor-backup-'+activeAdminStoreId+'-'+noorBackupStamp()+'.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(a.href); },4000);
  const counts=Object.keys(dump.collections).map(function(k){ return k+' '+dump.collections[k].length; }).join(' · ');
  const failed=Object.keys(dump.errors);
  if(st){ st.style.color=failed.length?'#fbbf24':'#34d399'; st.textContent=(failed.length?'ناقص: '+failed.join(', ')+' — ':'')+'اتنزل الملف. '+counts; }
  if(btn){ btn.disabled=false; btn.textContent='نزّل نسخة احتياطية'; }
};
function noorBackupMount(){
  try{
    const page=document.getElementById('page-stores');
    if(!page||document.getElementById('noorBackupCard')||activeAdminStoreId!=='main') return;
    const card=document.createElement('div');
    card.id='noorBackupCard'; card.className='panel'; card.style.marginBottom='18px'; card.style.color='#f8fafc';
    card.innerHTML='<h3 style="margin:0 0 6px">نسخة احتياطية</h3>'
      +'<p style="font-size:12px;color:#94a3b8;margin:0 0 10px">بتنزّل ملف JSON فيه المنتجات والطلبات والعملاء والكوبونات والإعلانات ومناطق الشحن وطلبات التقسيط والنقاط وإعدادات المتجر. الملف بيتحفظ عندك، والاسترجاع منه يدوي.</p>'
      +'<button type="button" class="btn btn-primary" id="noorBackupBtn">نزّل نسخة احتياطية</button>'
      +'<div id="noorBackupStatus" style="font-size:12px;margin-top:8px;color:#94a3b8"></div>';
    page.insertBefore(card,page.firstChild);
    document.getElementById('noorBackupBtn').addEventListener('click',window.noorExportBackup);
  }catch(e){ console.warn('backup mount',e); }
}
setTimeout(noorBackupMount,1800);
setTimeout(noorBackupMount,5200);

/* ===== مميزات المتاجر في «إدارة المتاجر»: اختار متجر وشغّل/اقفل ميزاته ===== */
function noorFeatureStoreRef(id){
  try{
    return (String(id)==="main") ? firestoreDoc(db,"settings","store") : firestoreDoc(db,"stores",String(id),"settings","store");
  }catch(_){ return firestoreDoc(db,"settings","store"); }
}
function noorFeaturesStoresMount(){
  try{
    if(activeAdminStoreId!=="main") return;
    const page=document.getElementById("page-stores");
    if(!page||document.getElementById("noorFeaturesStoresCard")) return;
    const card=document.createElement("div");
    card.id="noorFeaturesStoresCard";
    card.className="panel";
    card.style.color="var(--text,#f8fafc)";
    card.style.marginBottom="18px";
    const featRows=NOOR_FEATURES.map(function(pair){
      return '<label style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(148,163,184,.14)">'
        +'<span style="font-size:13px">'+pair[1]+'</span>'
        +'<input type="checkbox" data-feat="'+pair[0]+'" checked style="width:18px;height:18px;accent-color:#0f766e">'
        +'</label>';
    }).join("");
    card.innerHTML='<h3 style="margin:0 0 6px"><i class="fa-solid fa-sliders"></i> مميزات المتاجر</h3>'
      +'<p style="font-size:12px;color:#94a3b8;margin:0 0 12px">اختار المتجر، واقفل أي ميزة وهي بتتشال من متجره نفسه. الميزة اللي من غير علامة = مقفولة.</p>'
      +'<label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:6px">المتجر</label>'
      +'<select id="noorFeatStoreSel" class="form-control" style="margin-bottom:10px">'
      +'</select>'
      +featRows
      +'<button type="button" class="btn btn-primary" id="noorFeatStoresSave" style="margin-top:12px">حفظ مميزات المتجر</button>'
      +'<div id="noorFeatStoresStatus" style="font-size:12px;margin-top:8px;color:#94a3b8"></div>';
    page.insertBefore(card, page.firstChild);
    document.getElementById("noorFeatStoreSel").addEventListener("change", noorFeaturesStoresLoad);
    document.getElementById("noorFeatStoresSave").addEventListener("click", noorFeaturesStoresSave);
    noorRefreshFeatureStoreOptions();
  }catch(e){ console.warn("features stores mount",e); }
}
function noorRefreshFeatureStoreOptions(){
  const sel=document.getElementById("noorFeatStoreSel"); if(!sel) return;
  const previous=sel.value;
  const rows=(window.__managedStoreRows||[]).filter(x=>x.id!=="main" && /^[A-Za-z0-9_-]{1,150}$/.test(x.id));
  sel.replaceChildren(new Option("متجر النور","main"),...rows.map(x=>new Option(String(x.name||x.id)+(x.active===false||x.status==="inactive"?" (متوقف)":""),x.id)));
  if(Array.from(sel.options).some(o=>o.value===previous)) sel.value=previous;
  if(sel.value!==previous) noorFeaturesStoresLoad();
}
let noorFeatureLoadedFor="", noorFeatureLoadSeq=0;
async function noorFeaturesStoresLoad(){
  const st=document.getElementById("noorFeatStoresStatus");
  try{
    const sel=document.getElementById("noorFeatStoreSel"); if(!sel) return;
    const id=sel.value, seq=++noorFeatureLoadSeq;
    noorFeatureLoadedFor=""; document.getElementById("noorFeatStoresSave").disabled=true;
    const snap=await getDoc(noorFeatureStoreRef(id));
    if(seq!==noorFeatureLoadSeq||sel.value!==id) return;
    noorFeatureLoadedFor=id; document.getElementById("noorFeatStoresSave").disabled=false;
    const d=snap&&snap.exists()?snap.data():{};
    const f=(d&&d.features&&typeof d.features==="object")?d.features:{};
    document.querySelectorAll("#noorFeaturesStoresCard [data-feat]").forEach(function(cb){
      cb.checked=noorFeatureOnAdmin(f,cb.getAttribute("data-feat"));
    });
    const off=Object.keys(f).filter(function(k){ return !noorFeatureOnAdmin(f,k); }).length;
    if(st){ st.style.color="#94a3b8"; st.textContent = off ? ("مقفول حاليًا: "+off+" ميزة.") : "كل المميزات مفعّلة."; }
  }catch(e){
    if(st){ st.style.color="#fca5a5"; st.textContent="تعذر قراءة المميزات: "+String((e&&(e.code||e.message))||e).slice(0,80); }
  }
}
async function noorFeaturesStoresSave(){
  const btn=document.getElementById("noorFeatStoresSave"), st=document.getElementById("noorFeatStoresStatus");
  const sel=document.getElementById("noorFeatStoreSel"); if(!sel) return;
  const id=sel.value, map={};
  if(id!==noorFeatureLoadedFor) return;
  document.querySelectorAll("#noorFeaturesStoresCard [data-feat]").forEach(function(cb){ map[cb.getAttribute("data-feat")]=!!cb.checked; });
  if(btn){ btn.disabled=true; btn.textContent="جاري الحفظ..."; }
  try{
    let okA=true;
    try{ await setDoc(noorFeatureStoreRef(id),{features:map,updatedAt:serverTimestamp()},{merge:true}); }catch(e){ okA=false; }
    let okB=false;
    try{ if(id!=="main"&&id!=="invalid"){ await setDoc(firestoreDoc(db,"stores",String(id)),{settings:{features:map}},{merge:true}); okB=true; } }catch(e){ console.warn("mirror features",e); }
    if(!okA&&!okB) throw new Error("تعذّر حفظ إعدادات المتجر المحدد");
    if(st && sel.value===id){ st.style.color="#34d399"; st.textContent=okA?"تم حفظ المميزات للمتجر المختار.":"تم حفظ المميزات على مستند المتجر."; }
    try{ if(typeof toast==="function") toast("تم حفظ مميزات المتجر"); }catch(_){}
  }catch(e){
    if(st){ st.style.color="#fca5a5"; st.textContent="تعذر الحفظ: "+String((e&&(e.code||e.message))||e).slice(0,100); }
  }finally{
    if(btn){ btn.disabled=false; btn.textContent="حفظ مميزات المتجر"; }
  }
}
setTimeout(noorFeaturesStoresMount,1600);
setTimeout(noorFeaturesStoresMount,5200);

/* ===== مسح بيانات العملاء (بأمر صاحب المتجر، بتأكيد مكتوب) ===== */
async function noorWipeCollection(path, onProgress){
  let total=0;
  try{
    const col=firestoreCollection(db, ...path.split("/"));
    for(;;){
      const snap=await getDocs(query(col, limit(200)));
      if(snap.empty) break;
      const batch=writeBatch(db);
      snap.forEach(function(docSnap){
        /* امسح المجموعات الفرعية الأول (رسائل العميل وسجل النقاط) */
        batch.delete(docSnap.ref);
      });
      await batch.commit();
      total+=snap.size;
      if(onProgress) onProgress(total);
      if(snap.size<200) break;
    }
  }catch(e){ console.warn("wipe",path,e&&(e.code||e.message)); throw e; }
  return total;
}
async function noorWipeSubcollection(parentPath, sub, onProgress){
  let total=0;
  try{
    const col=firestoreCollection(db, ...(parentPath+"/"+sub).split("/"));
    for(;;){
      const snap=await getDocs(query(col, limit(200)));
      if(snap.empty) break;
      const batch=writeBatch(db);
      snap.forEach(function(docSnap){ batch.delete(docSnap.ref); });
      await batch.commit();
      total+=snap.size;
      if(onProgress) onProgress(total);
      if(snap.size<200) break;
    }
  }catch(e){ console.warn("wipe sub",parentPath,sub,e&&(e.code||e.message)); }
  return total;
}
async function noorWipeCustomers(log){
  let total=0, subs=0;
  for(;;){
    const snap=await getDocs(query(firestoreCollection(db,'customers'), limit(100)));
    if(snap.empty) break;
    for(const docSnap of snap.docs){
      subs+=await noorWipeSubcollection("customers/"+docSnap.id,"messages");
      subs+=await noorWipeSubcollection("customers/"+docSnap.id,"loyaltyHistory");
      await deleteDoc(docSnap.ref);
      total++;
      if(log && total%20===0) log("العملاء: "+total+" — الرسائل والنقاط: "+subs);
    }
    if(snap.size<100) break;
  }
  return {customers:total, subdocs:subs};
}
function noorWipeMount(){
  try{
    if(activeAdminStoreId!=="main") return;
    const page=document.getElementById("page-stores");
    if(!page||document.getElementById("noorWipeCard")) return;
    const card=document.createElement("div");
    card.id="noorWipeCard";
    card.className="panel";
    card.style.cssText="margin:18px 0;border:1px solid #7f1d1d";
    card.innerHTML='<h3 style="margin:0 0 6px;color:#fca5a5"><i class="fa-solid fa-triangle-exclamation"></i> مسح بيانات العملاء</h3>'
      +'<p style="font-size:12px;color:#94a3b8;margin:0 0 10px">بيمسح: العملاء ورسائلهم وسجل نقاطهم، الطلبات (بما فيها طلبات المتاجر)، رسائل الدردشة العامة، إشعارات الدردشة، طلبات النقاط، عجلة الحظ، طلبات التقسيط، تنبيهات التوفر، وطلبات الوظائف. <b>مش بيمس</b> المنتجات ولا المتاجر ولا الإعدادات ولا الموظفين ولا القواعد. مفيش رجوع بعد التنفيذ.</p>'
      +'<label style="display:block;font-size:12px;color:#94a3b8;margin-bottom:4px">اكتب كلمة «امسح» للتأكيد</label>'
      +'<input id="noorWipeConfirm" class="form-control" style="max-width:220px" placeholder="امسح">'
      +'<div style="margin-top:10px"><button type="button" class="btn btn-danger" id="noorWipeBtn">امسح البيانات دلوقتي</button></div>'
      +'<div id="noorWipeLog" style="font-size:12px;color:#94a3b8;margin-top:10px;white-space:pre-line"></div>'
      +'';
    page.insertBefore(card, page.firstChild);
    document.getElementById("noorWipeBtn").addEventListener("click", noorWipeRun);
  }catch(e){ console.warn("wipe mount",e); }
}
async function noorWipeRun(){
  const btn=document.getElementById("noorWipeBtn"), logEl=document.getElementById("noorWipeLog"), conf=document.getElementById("noorWipeConfirm");
  if(!conf || String(conf.value||"").trim()!=="امسح"){ if(logEl) logEl.textContent="اكتب «امسح» في الخانة الأول."; return; }
  const log=function(t){ if(logEl) logEl.textContent=String(t); };
  if(btn){ btn.disabled=true; btn.textContent="جاري المسح..."; }
  const result={};
  try{
    log("بيمسح العملاء ورسائلهم...");
    result.customers=await noorWipeCustomers(log);
    const targets=["orders","publicChatMessages","publicChatNotifications","loyaltyRequests","wheelEntries","installmentRequests","restockAlerts","applications"];
    for(const name of targets){
      log("بيمسح "+name+"...");
      result[name]=await noorWipeCollection(name);
    }
    try{
      const storesSnap=await getDocs(firestoreCollection(db,'stores'));
      for(const s of storesSnap.docs){
        const n=await noorWipeCollection("stores/"+s.id+"/orders");
        if(n) result["stores/"+s.id+"/orders"]=n;
      }
    }catch(e){ console.warn("store orders wipe",e); }
    const lines=Object.keys(result).map(function(k){
      const v=result[k];
      return k+": "+(typeof v==="object"?("عملاء "+v.customers+"، رسائل ونقاط "+v.subdocs):v);
    });
    log("خلص.\n"+lines.join("\n"));
    try{ if(typeof toast==="function") toast("تم مسح بيانات العملاء"); }catch(_){}
  }catch(e){
    log("وقف بسبب: "+String((e&&(e.code||e.message))||e)+"\nاللي اتمسح لحد دلوقتي: "+JSON.stringify(result));
  }finally{
    if(btn){ btn.disabled=false; btn.textContent="امسح البيانات دلوقتي"; }
  }
}
setTimeout(noorWipeMount,1600);
setTimeout(noorWipeMount,5200);

/* ===== اسم المتجر في هيكل اللوحة: القائمة والعنوان والرأس بياخدوا اسم المتجر نفسه ===== */
let noorAdminNameCache="";
async function noorAdminStoreNameResolve(){
  try{
    if(activeAdminStoreId==="main") return "متجر النور";
    if(noorAdminNameCache) return noorAdminNameCache;
    const row=(window.__managedStoreRows||[]).find(function(x){ return String(x.id)===String(activeAdminStoreId); });
    if(row&&row.name){ noorAdminNameCache=String(row.name); return noorAdminNameCache; }
    const nm=String((storeSettings&&storeSettings.name)||"").trim();
    if(nm&&nm!=="متجر النور"){ noorAdminNameCache=nm; return nm; }
    const snap=await getDoc(firestoreDoc(db,"stores",String(activeAdminStoreId)));
    if(snap&&snap.exists()){ const d=snap.data()||{}; if(d.name){ noorAdminNameCache=String(d.name); } }
  }catch(_){}
  return noorAdminNameCache||String((storeSettings&&storeSettings.name)||"").trim()||"المتجر";
}
function noorAdminStoreNameSync(){ return noorAdminNameCache||String((storeSettings&&storeSettings.name)||"").trim()||"المتجر"; }
window.noorAdminStoreName=noorAdminStoreNameSync;
async function noorAdminApplyStoreNameBranding(){
  try{
    if(activeAdminStoreId==="main") return;
    const name=await noorAdminStoreNameResolve();
    if(!name||name==="متجر النور") return;
    const bare=name.replace(/^متجر\s+/,"").trim()||name;
    const fix=function(t){ return String(t).split("متجر النور").join(name).split("النور").join(bare); };
    const skip={SCRIPT:1,STYLE:1,NOSCRIPT:1,TEXTAREA:1};
    const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null);
    const nodes=[]; let n; while((n=w.nextNode())) nodes.push(n);
    nodes.forEach(function(node){
      const p=node.parentNode; if(!p||skip[p.nodeName]) return;
      const v=node.nodeValue; if(!v||v.indexOf("النور")<0) return;
      const nv=fix(v); if(nv!==v) node.nodeValue=nv;
    });
    document.querySelectorAll("[alt],[title],[aria-label],[placeholder]").forEach(function(el){
      ["alt","title","aria-label","placeholder"].forEach(function(a){
        const v=el.getAttribute(a); if(!v||v.length>200||v.indexOf("النور")<0) return;
        el.setAttribute(a,fix(v));
      });
    });
    if(document.title.indexOf("النور")>=0) document.title=fix(document.title);
  }catch(_){}
}
window.noorAdminApplyStoreNameBranding=noorAdminApplyStoreNameBranding;
setTimeout(noorAdminApplyStoreNameBranding,1200);
setTimeout(noorAdminApplyStoreNameBranding,3000);
setTimeout(noorAdminApplyStoreNameBranding,6000);
/* إعدادات المتجر لازم تكون متاحة لمولّد الإعلانات حتى لو كارت المطعم مش ظاهر */
try{ getDoc(doc(db,"settings","store")).then(function(sn){ if(sn&&sn.exists()) window.__noorAdminStoreSettings=sn.data(); }).catch(function(){}); }catch(_){}


/* ===== صور إضافية للمنتج (حتى صورتين زيادة): مستند منفصل عن المنتج ===== */
let noorExtraImgs=[], noorExtraReady=false, noorExtraDirty=false;
const NOOR_EXTRA_MAX=2, NOOR_EXTRA_BYTES=80*1024;
const noorExtraSafe=src=>typeof src==='string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(src);
function noorExtraMount(){
  try{
    const form=document.getElementById('productForm');
    if(!form || document.getElementById('noorExtraCard')) return;
    const card=document.createElement('div');
    card.id='noorExtraCard';
    card.className='panel';
    card.style.margin='14px 0';
    card.style.color='#f8fafc';
    card.innerHTML='<div class="panel-header"><div><div class="panel-title">صور إضافية للمنتج</div>'
      +'<div class="panel-subtitle">لحد صورتين زيادة غير الصورة الأساسية. الصور بتظهر في تفاصيل المنتج بس، عشان المتجر يفضل سريع.</div></div></div>'
      +'<div class="panel-body"><div id="noorExtraSlots" style="display:flex;gap:10px;flex-wrap:wrap"></div>'
      +'<input type="file" id="noorExtraInput" accept="image/*" multiple style="display:none">'
      +'<button type="button" class="btn btn-secondary" id="noorExtraAdd" style="margin-top:10px">إضافة صورة</button> '
      +'<button type="button" class="btn btn-primary" id="noorExtraSave" style="margin-top:10px">حفظ الصور الإضافية</button>'
      +'<div id="noorExtraMsg" style="margin-top:8px;font-size:12px;color:#94a3b8"></div></div>';
    const actions=form.querySelector('.form-actions');
    if(actions) form.insertBefore(card, actions); else form.appendChild(card);
    document.getElementById('noorExtraAdd').addEventListener('click',function(){ document.getElementById('noorExtraInput').click(); });
    document.getElementById('noorExtraInput').addEventListener('change',noorExtraPick);
    document.getElementById('noorExtraSave').addEventListener('click',noorExtraSave);
    noorExtraPaint();
  }catch(e){ console.warn('extra mount',e); }
}
function noorExtraPaint(){
  const host=document.getElementById('noorExtraSlots'); if(!host) return;
  document.getElementById('noorExtraAdd').disabled=!noorExtraReady;
  document.getElementById('noorExtraSave').disabled=!noorExtraReady;
  host.innerHTML=noorExtraImgs.length?noorExtraImgs.map(function(src,i){
    return '<div style="border:1px solid rgba(148,163,184,.35);border-radius:12px;padding:8px;text-align:center">'
      +'<img src="'+(noorExtraSafe(src)?src:'')+'" alt="" style="width:96px;height:96px;object-fit:cover;border-radius:10px">'
      +'<div style="display:flex;gap:4px;margin-top:6px;justify-content:center">'
      +'<button type="button" class="btn btn-secondary btn-sm" onclick="noorExtraMove('+i+',-1)">قدّم</button>'
      +'<button type="button" class="btn btn-secondary btn-sm" onclick="noorExtraMove('+i+',1)">أخّر</button>'
      +'<button type="button" class="btn btn-danger btn-sm" onclick="noorExtraRemove('+i+')">حذف</button>'
      +'</div></div>';
  }).join(''):'<div style="color:#94a3b8;font-size:12px">مفيش صور إضافية.</div>';
}
window.noorExtraRemove=function(i){ noorExtraImgs.splice(i,1); noorExtraDirty=true; noorExtraPaint(); };
window.noorExtraMove=function(i,dir){ const j=i+dir; if(j<0||j>=noorExtraImgs.length) return; const t=noorExtraImgs[i]; noorExtraImgs[i]=noorExtraImgs[j]; noorExtraImgs[j]=t; noorExtraDirty=true; noorExtraPaint(); };
async function noorExtraPick(ev){
  const msg=document.getElementById('noorExtraMsg');
  const files=[...(ev.target.files||[])];
  ev.target.value='';
  if(!noorExtraReady) return;
  for(const f of files){
    if(noorExtraImgs.length>=NOOR_EXTRA_MAX){ if(msg) msg.textContent='الحد صورتين زيادة.'; break; }
    try{
      const {blob}=await noorCompressImageFile(f,600,NOOR_EXTRA_BYTES);
      const dataUrl=await noorBlobToDataUrl(blob);
      if(noorExtraImgs.length<NOOR_EXTRA_MAX && noorExtraSafe(dataUrl)){ noorExtraImgs.push(dataUrl); noorExtraDirty=true; }
    }catch(e){ if(msg) msg.textContent='تعذر ضغط الصورة: '+((e&&e.message)||''); }
  }
  noorExtraPaint();
}
async function noorExtraSave(){
  const msg=document.getElementById('noorExtraMsg');
  const id=String((document.getElementById('productId')||{}).value||'').trim();
  if(!id){ if(msg) msg.textContent='افتح منتج موجود الأول (الصور الإضافية بتتحفظ على منتج محفوظ).'; return; }
  try{
    if(!noorExtraReady||activeAdminStoreId==='invalid') return;
    if(!noorExtraDirty){ if(msg) msg.textContent='مفيش تغيير في الصور الإضافية.'; return; }
    const images=noorExtraImgs.slice(0,NOOR_EXTRA_MAX);
    if(images.some(src=>src.length>Math.ceil(NOOR_EXTRA_BYTES/3)*4+32)) throw new Error('إحدى الصور أكبر من ٨٠ كيلوبايت؛ اخترها مرة أخرى للضغط.');
    await updateDoc(doc(db,'products',id),{extraImages:images});
    noorExtraDirty=false;
    if(msg){ msg.style.color='#34d399'; msg.textContent='تم حفظ الصور الإضافية.'; }
  }catch(e){ if(msg){ msg.style.color='#fca5a5'; msg.textContent='تعذر الحفظ: '+String((e&&(e.code||e.message))||e).slice(0,90); } }
}
function noorExtraSetFromProduct(product){
  noorExtraImgs=(product && Array.isArray(product.extraImages))?product.extraImages.filter(noorExtraSafe).slice(0,NOOR_EXTRA_MAX):[];
  noorExtraDirty=false; noorExtraReady=true;
  const msg=document.getElementById('noorExtraMsg'); if(msg) msg.textContent='';
  noorExtraPaint();
}
function noorExtraReset(){
  noorExtraImgs=[]; noorExtraReady=false; noorExtraDirty=false;
  const msg=document.getElementById('noorExtraMsg'); if(msg) msg.textContent='احفظ المنتج الأول، ثم افتحه لإضافة الصور.';
  noorExtraPaint();
}
setTimeout(noorExtraMount,1800);
setTimeout(noorExtraMount,5000);

function notificationPayload(title,message,type,targetType,storeId,remindAfterMinutes){
    return {
        target:"all",
        targetId:null,
        customerId:null,
        title:title || "إشعار جديد",
        message:message || "",
        type:type || "general",
        targetType:targetType || "all",
        scope:"all",
        storeId:storeId || null,
        remindAfterMinutes: Number(remindAfterMinutes)||0,
        read:false,
        readByCustomer:false,
        createdBy:"admin",
        createdAt:serverTimestamp(),
        createdAtMs:Date.now()
    };
}

function activeManagedStoreRows(){
    return (window.__managedStoreRows || [])
        .filter(s => s && s.id && s.active !== false && s.status !== "inactive");
}

function updateNotificationScopeHint(){
    const hint = document.getElementById("notificationScopeHint");
    if(!hint) return;
    const rows = activeManagedStoreRows();
    if(notificationScope === "all"){
        hint.textContent = "سيصل الإشعار إلى عملاء " + rows.length + " متجر إضافة إلى المتجر الرئيسي.";
        return;
    }
    if(activeAdminStoreId === "main"){
        hint.textContent = "سيصل إلى عملاء المتجر الرئيسي فقط. لإرسال إشعار لمتجر آخر افتح لوحة ذلك المتجر.";
        return;
    }
    const mine = rows.find(s => String(s.id) === String(activeAdminStoreId));
    hint.textContent = "سيصل إلى عملاء " + (mine && mine.name ? mine.name : "هذا المتجر") + " فقط.";
}

window.selectNotificationScope = function(scope){
    notificationScope = scope === "all" ? "all" : "store";
    document.getElementById("scopeStore")?.classList.toggle("active", notificationScope === "store");
    document.getElementById("scopeAll")?.classList.toggle("active", notificationScope === "all");
    updateNotificationScopeHint();
};

function initNotificationScope(){
    const allCard = document.getElementById("scopeAll");
    if(allCard) allCard.style.display = activeAdminStoreId === "main" ? "" : "none";
    if(activeAdminStoreId !== "main" && notificationScope === "all") notificationScope = "store";
    window.selectNotificationScope(notificationScope);
}

async function sendNotificationToEveryStore(title,message,type,targetType,remindAfterMinutes){
    /* v409: فشل متجر واحد ما يوقعش الإرسال كله ولا يخلي إعادة الضغط
       تكرر اللي وصل. كل متجر لوحده، والفشل يتقال بعدده وسببه. */
    const rows = activeManagedStoreRows();
    const targets=[{id:"main",ref:firestoreCollection(db,"notifications"),storeId:null}]
        .concat(rows.map(row=>({id:String(row.id),
            ref:firestoreCollection(db,"stores",String(row.id),"notifications"),
            storeId:String(row.id)})));
    const results=[]; const failures=[]; let succeeded=0; let firstError=null;
    for(const target of targets){
        try{
            const rowRef=await noorAddNotificationDoc(target.ref,
                notificationPayload(title,message,type,targetType,target.storeId,remindAfterMinutes),
                target.id);
            succeeded++;
            results.push(await noorInstantNotify("notification",rowRef.id,target.id));
        }catch(error){
            console.error("Notification store failed",target.id,error);
            if(!firstError)firstError=error;
            failures.push({storeId:target.id,code:String((error&&error.code)||"")});
        }
    }
    return {stores:succeeded,total:targets.length,failures,firstError,results};
}

function noorYoutubeId(url){
    const v=String(url||"").trim();
    const m=v.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/i);
    return m?m[1]:"";
}
window.updateStoreMusicPreview=function(url){
    const host=document.getElementById("storeMusicPreview");
    if(!host) return;
    const clean=String(url||"").trim();
    if(!clean){ host.innerHTML=""; return; }
    const yt=noorYoutubeId(clean);
    if(yt){
        host.innerHTML='<div style="font-size:12px;color:var(--muted);margin-bottom:6px">مشغل يوتيوب — يعيد التشغيل تلقائيًا</div>'+
            '<iframe width="100%" height="180" style="border:0;border-radius:12px" src="https://www.youtube.com/embed/'+yt+'?loop=1&playlist='+yt+'&rel=0" title="معاينة الموسيقى" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
        return;
    }
    host.innerHTML='<div style="font-size:12px;color:var(--muted);margin-bottom:6px">معاينة الملف الصوتي — يعيد التشغيل تلقائيًا</div>'+
        '<audio id="storeMusicPreviewAudio" controls loop preload="none" style="width:100%;height:40px" src="'+clean.replace(/"/g,"&quot;")+'"></audio>';
};

window.selectNotificationTarget =
function(target){

    notificationTarget =
        target;

    document
        .querySelectorAll(".target-card")
        .forEach(el=>
            el.classList.remove("active")
        );

    if(target==="all"){

        document
            .getElementById("targetAll")
            .classList.add("active");

    }

    if(target==="customer"){

        document
            .getElementById("targetCustomer")
            .classList.add("active");

    }

    if(target==="announcement"){

        document
            .getElementById("targetAnnouncement")
            .classList.add("active");

    }

    document
        .getElementById(
            "notificationCustomerGroup"
        )
        .style.display =
        target==="customer"
        ?
        "flex"
        :
        "none";
    if(target==="customer")populateNotificationCustomers();

};


/* v407: عملاء مسجلين ما كانوش بيظهروا في اختيار الإشعارات لأن القائمة
   كانت بتقرأ مصدر واحد بس (مجموعة عملاء المتجر الحالي)، بينما التسجيل
   متوزع: عميل الاسم بيتحفظ في مجموعة العملاء العامة بحقل storeId،
   وعميل جوجل في مجموعة متجره، واللي طلب ومستنده ما اتكتبش موجود في
   الطلبات. بنجمع المصادر دي كلها في قائمة الاختيار من غير تكرار. */
let notificationExtraCustomers=[];
let notificationExtraLoaded=false;
let notificationExtraPromise=null;
let notificationExtraAt=0;
function loadNotificationExtraCustomers(){
    if(notificationExtraPromise) return notificationExtraPromise;
    if(notificationExtraLoaded && Date.now()-notificationExtraAt<900000) return Promise.resolve();
    notificationExtraPromise=(async()=>{
        const out=[];
        let extraOk=true;
        try{
            if(activeAdminStoreId==="main"){
                const storesSnap=await getDocs(firestoreCollection(db,"stores"));
                await Promise.all(storesSnap.docs.map(async storeDoc=>{
                    try{
                        const snap=await getDocs(firestoreCollection(db,"stores",storeDoc.id,"customers"));
                        const storeName=(storeDoc.data()||{}).name||storeDoc.id;
                        snap.docs.forEach(d=>out.push({id:d.id,...d.data(),__storeName:storeName,__fromStore:storeDoc.id}));
                    }catch(_){ extraOk=false; }
                }));
            }else{
                const snap=await getDocs(query(firestoreCollection(db,"customers"),where("storeId","==",String(activeAdminStoreId))));
                snap.docs.forEach(d=>out.push({id:d.id,...d.data(),__fromStore:"root"}));
            }
        }catch(e){ extraOk=false; console.warn("Notification extra customers",e); }
        notificationExtraCustomers=out;
        /* v421: فشل التحميل ما يتسجلش «اتحمّل» ربع ساعة؛
           فتح الاختيار تاني يعيد المحاولة. */
        notificationExtraLoaded=extraOk;
        notificationExtraAt=extraOk?Date.now():0;
        if(!customersLoaded)noorFetchCustomersFromServer();
    })().finally(()=>{ notificationExtraPromise=null; noorRecomputeCustomers(); renderCustomers(); updateStats(); renderDashboardCustomers(); populateNotificationCustomers(); });
    return notificationExtraPromise;
}
const noorCustomerBackfilled=new Set();
function noorRealCustomerName(v){
    const s=String(v||"").trim();
    return ["","عميل","عميل متجر النور","زائر","غير مسجل"].includes(s)?"":s;
}
function notificationCustomerRows(){
    /* v425: الدمج كان بالمعرّف بس، فالشخص الواحد اللي هويته
       متوزعة على مستندات (customer_ قديم، google_، uid بديل
       اتحفظ فيه التوكن) كان بيظهر كذا صف، واحد باسمه وواحد
       «عميل / غير مسجل». دلوقتي بنجمع بالهوية كلها: أي مستند
       يشارك معرّفًا أو إيميلًا أو رقمًا مع التاني يندمج معاه،
       والاسم والرقم يتاخدوا من أي مصدر في المجموعة. */
    const nodes=[];
    const pushNode=(c,extra,base)=>{ if(c&&c.id)nodes.push({...c,id:String(c.id),__extra:!!extra,__base:!!base}); };
    (baseCustomers||[]).forEach(c=>pushNode(c,false,true));
    (notificationExtraCustomers||[]).forEach(c=>pushNode(c,true,false));
    (orders||[]).forEach(o=>{
        if(o&&o.customerId)pushNode({id:o.customerId,name:o.customerName||o.name||"",phone:o.customerPhone||o.phone||"",email:o.customerEmail||o.email||"",__fromStore:"order"},true,false);
    });
    (window.__noorAdminPublicChatLatestMessages||[]).forEach(m=>{
        if(m&&m.customerId&&m.sender!=="admin")pushNode({id:m.customerId,name:m.customerName||m.senderName||""},true,false);
    });
    const phoneKey=v=>{ let d=String(v||"").replace(/\D/g,""); if(d.startsWith("0020"))d=d.slice(4); else if(d.startsWith("20")&&d.length>10)d=d.slice(2); if(d.startsWith("0"))d=d.slice(1); return d.length>=8?"phone:"+d:""; };
    const keysOf=c=>[c.id,c.customerId,c.uid,c.uid?"google_"+c.uid:null,
        ...(Array.isArray(c.linkedCustomerIds)?c.linkedCustomerIds:[]),
        c.email?"email:"+String(c.email).trim().toLowerCase():null,
        phoneKey(c.phone||c.customerPhone||c.mobile),
        phoneKey(c.phoneNormalized)
    ].filter(Boolean).map(String);
    const parent=nodes.map((_,i)=>i);
    const find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
    const byKey=new Map();
    nodes.forEach((c,i)=>{ keysOf(c).forEach(k=>{ if(byKey.has(k)){ const a=find(i),b=find(byKey.get(k)); if(a!==b)parent[a]=b; } else byKey.set(k,i); }); });
    const groups=new Map();
    nodes.forEach((c,i)=>{ const r=find(i); if(!groups.has(r))groups.set(r,[]); groups.get(r).push(c); });
    const rows=[];
    groups.forEach(group=>{
        /* v432: مجموعة فيها مستند حظر محذوف ما تظهرش في العملاء */
        if(group.some(c=>c.deleted===true&&c.blocked===true)) return;
        /* الصف الأساسي: مستند المتجر الحالي أولًا، وبعده اللي
           عنده اسم حقيقي، عشان الحظر والملاحظة والكتابة ترجع
           لمستند حقيقي مش لصف طلب/شات. */
        const sorted=group.slice().sort((a,b)=>
            (Number(b.__base)-Number(a.__base))||
            (Number(!!noorRealCustomerName(b.name||b.customerName||b.displayName))-Number(!!noorRealCustomerName(a.name||a.customerName||a.displayName))));
        const row={...sorted[0]};
        group.forEach(c=>{
            if(!noorRealCustomerName(row.name)){
                const real=noorRealCustomerName(c.name)||noorRealCustomerName(c.customerName)||noorRealCustomerName(c.displayName);
                if(real)row.name=real;
            }
            ["customerName","displayName","phone","customerPhone","mobile","email","uid","__storeName","adminNote","lastMessage"].forEach(k=>{
                if(!row[k]&&c[k])row[k]=c[k];
            });
            if(c.blocked===true)row.blocked=true;
            if(!row.__fromStore&&c.__fromStore&&c.__fromStore!=="order")row.__fromStore=c.__fromStore;
            if(getTime(c.lastMessageAt)>getTime(row.lastMessageAt))row.lastMessageAt=c.lastMessageAt;
            if(getTime(c.lastSeen)>getTime(row.lastSeen))row.lastSeen=c.lastSeen;
        });
        if(!noorRealCustomerName(row.name))row.name=noorRealCustomerName(row.customerName)||noorRealCustomerName(row.displayName)||row.name||"";
        if(!row.phone)row.phone=row.customerPhone||row.mobile||"";
        row.__mergedIds=[...new Set(group.map(c=>String(c.id)))];
        /* الاسم/الرقم اللي لقيناهم في مصدر تاني يتكتبوا مرة
           واحدة في مستند العميل الأساسي نفسه. */
        const real=noorRealCustomerName(row.name);
        const base=group.find(c=>c.__base);
        if(base&&(real&&!noorRealCustomerName(base.name)||row.phone&&!base.phone||row.email&&!base.email)
           &&!noorCustomerBackfilled.has(String(base.id))){
            noorCustomerBackfilled.add(String(base.id));
            const fields={};
            if(real&&!noorRealCustomerName(base.name))fields.name=real;
            if(row.phone&&!base.phone)fields.phone=row.phone;
            if(row.email&&!base.email)fields.email=row.email;
            setDoc(noorCustomerSourceRef(base),fields,{merge:true}).catch(()=>noorCustomerBackfilled.delete(String(base.id)));
        }
        rows.push(row);
    });
    return rows;
}
function populateNotificationCustomers(){
    const select=document.getElementById("notificationCustomer");
    if(!select) return;
    ensureCustomersSubscription();
    /* v409: تحميل عملاء كل المتاجر كان بيحصل مع كل تحديث عميل بعد
       دقيقة وبيحرق حصة Firestore. بيحصل بس عند اختيار عميل معين. */
    if(notificationTarget==="customer")loadNotificationExtraCustomers();
    const keep=select.value;
    const q=String(document.getElementById("notificationCustomerSearch")?.value||"").trim().toLowerCase();
    const rows=notificationCustomerRows();
    const list=rows.filter(c=>!q||[c.name,c.customerName,c.displayName,c.phone,c.customerPhone,c.mobile,c.email,c.id,c.__storeName].some(v=>String(v||"").toLowerCase().includes(q)))
        .slice().sort((a,b)=>String(a.name||a.customerName||a.displayName||"").localeCompare(String(b.name||b.customerName||b.displayName||""),"ar"));
    select.innerHTML="";
    const head=document.createElement("option"); head.value="";
    head.textContent=(!customersLoaded&&!notificationExtraLoaded&&!rows.length)?(window.__noorCustomersErr?"تعذر تحميل العملاء — بنعيد المحاولة":"جاري تحميل العملاء…"):(list.length?"اختر العميل ("+list.length+")":"لا يوجد عملاء مطابقون");
    select.appendChild(head);
    list.forEach(c=>{
        const option=document.createElement("option");
        option.value=c.id;
        const phone=c.phone||c.customerPhone||c.mobile||"";
        const storeLabel=c.__storeName?(" — "+c.__storeName):((c.storeId&&String(c.storeId)!==String(activeAdminStoreId))?(" — متجر: "+c.storeId):"");
        option.textContent=(c.name||c.customerName||c.displayName||"عميل")+(phone?" — "+phone:"")+storeLabel;
        select.appendChild(option);
    });
    if(keep && list.some(c=>String(c.id)===String(keep))) select.value=keep;
}
window.populateNotificationCustomers=populateNotificationCustomers;


let noorNotificationSending=false;
document
.getElementById("notificationForm")
.addEventListener(
    "submit",
    async event=>{

        event.preventDefault();
        /* v409: ضغطة متكررة أثناء الإرسال كانت تكرر المحاولة والرسالة */
        if(noorNotificationSending)return;
        noorNotificationSending=true;
        const submitBtn=event.target.querySelector(".form-actions button");
        if(submitBtn)submitBtn.disabled=true;
        try{ await noorSubmitNotificationForm(event); }
        finally{
            noorNotificationSending=false;
            if(submitBtn)submitBtn.disabled=false;
        }
    }
);
async function noorSubmitNotificationForm(event){

        const title =
            document
            .getElementById(
                "notificationTitle"
            )
            .value
            .trim();

        const message =
            document
            .getElementById(
                "notificationMessage"
            )
            .value
            .trim();

        const type =
            document
            .getElementById(
                "notificationType"
            )
            .value;

        const remindAfterMinutes =
            Number(document.getElementById("notificationRemindAfter")?.value || 0) || 0;

        if(!title || !message){
            toast("اكتب عنوان الإشعار ورسالة الإشعار", "error");
            return;
        }

        try{

            if(notificationTarget==="customer"){

                if(notificationScope==="all"){
                    toast("لإرسال إشعار لعميل واحد اختر «هذا المتجر فقط» ثم افتح متجره","error");
                    return;
                }

                const customerId =
                    document.getElementById("notificationCustomer").value;

                if(!customerId){
                    toast("اختر العميل", "error");
                    return;
                }

                const customerResult = await addCustomerNotification(
                    customerId,
                    title,
                    message,
                    type,
                    remindAfterMinutes
                );

                toast(noorPushResultText(customerResult));

            }else{

                const targetType =
                    notificationTarget==="announcement"
                    ? "announcement"
                    : "all";

                if(notificationScope==="all" && activeAdminStoreId==="main"){

                    const every = await sendNotificationToEveryStore(
                        title,
                        message,
                        type,
                        targetType,
                        remindAfterMinutes
                    );
                    const devices = (every.results||[]).reduce((a,r)=>a+Number(r&&r.sent||0),0);
                    const failedStores=(every.failures||[]).length;
                    if(!every.stores)throw every.firstError||new Error("notification failed");
                    toast((devices>0
                        ? "وصل الإشعار بره التليفون لـ " + devices + " جهاز في " + every.stores + " متجر 🔔"
                        : noorPushResultText((every.results||[])[0]))
                        +(failedStores?"، ووقف الإرسال في "+failedStores+" متجر: "+noorNotificationErrorText(every.firstError):""));

                }else{

                    const allResult = await sendNotificationToAll(
                        title,
                        message,
                        type,
                        targetType,
                        remindAfterMinutes
                    );

                    toast(noorPushResultText(allResult));

                }

            }

        }catch(error){

            console.error("Notification send error:",error);
            toast(noorNotificationErrorText(error), "error");
            return;

        }

        document
            .getElementById(
                "notificationForm"
            )
            .reset();

}


async function addCustomerNotification(
    customerId,
    title,
    message,
    type="general",
    remindAfterMinutes=0
){

    /*
       مهم: صفحة المتجر تستقبل الإشعارات من المجموعة الرئيسية
       notifications، لذلك لا نحفظ الإشعار داخل customers فقط.
       نحفظه هنا بصيغة موحدة يفهمها المتجر فورًا:
       - target = all للإشعار العام
       - target = customer + targetId للعميل المحدد
    */
    const knownCustomer=notificationCustomerRows().find(c=>String(c.id)===String(customerId));
    /* v409: عميل متجر تاني (من قائمة v407 المدمجة) إشعاره يتحفظ في
       متجره هو، مش في الرئيسي، عشان يوصله جوه وبره. */
    const fromStore=knownCustomer&&knownCustomer.__fromStore;
    const customerStore=(fromStore&&fromStore!=="root"&&fromStore!=="order")?String(fromStore)
        :((knownCustomer&&knownCustomer.storeId&&String(knownCustomer.storeId)!=="main")
            ?String(knownCustomer.storeId):String(activeAdminStoreId||"main"));
    const notifCollection=customerStore==="main"
        ?firestoreCollection(db,"notifications")
        :firestoreCollection(db,"stores",customerStore,"notifications");
    const notifRef=await noorAddNotificationDoc(
        notifCollection,
        {
            target:"customer",
            targetId:customerId,
            customerId:customerId,
            targetUid:(knownCustomer&&knownCustomer.uid)||null,
            storeId:customerStore,
            title:title || "إشعار جديد",
            message:message || "",
            type:type || "general",
            remindAfterMinutes: Number(remindAfterMinutes)||0,
            read:false,
            readByCustomer:false,
            createdBy:"admin",
            createdAt:serverTimestamp(),
            createdAtMs:Date.now()
        },
        customerStore
    );
    return noorInstantNotify("notification",notifRef.id,customerStore);
}


async function sendNotificationToAll(
    title,
    message,
    type,
    targetType="all",
    remindAfterMinutes=0
){

    /*
       إشعار واحد فقط للكل، بدل إنشاء مستند منفصل لكل عميل.
       صفحة المتجر تستمع إلى target == all مباشرة.
    */
    const notifRef=await noorAddNotificationDoc(
        collection(db,"notifications"),
        {
            target:"all",
            targetId:null,
            customerId:null,
            title:title || "إشعار جديد",
            message:message || "",
            type:type || "general",
            targetType:targetType || "all",
            remindAfterMinutes: Number(remindAfterMinutes)||0,
            read:false,
            readByCustomer:false,
            createdBy:"admin",
            storeId:String(activeAdminStoreId||"main"),
            /* v400: كان ناقص createdAtMs والصوت عن باقي مسارات الإرسال */
            createdAt:serverTimestamp(),
            createdAtMs:Date.now(),
            sound:"notification-sound.wav"
        },
        String(activeAdminStoreId||"main")
    );
    return noorInstantNotify("notification",notifRef.id);
}


function subscribeNotifications(){

    initNotificationScope();

    onSnapshot(
        query(collection(db,"notifications"), orderBy("createdAt","desc"), limit(20)),
        snapshot=>{

            renderGlobalNotifications(
                snapshot.docs.map(
                    d=>({
                        id:d.id,
                        ...d.data()
                    })
                )
            );

        },
        ()=>{
            document
                .getElementById(
                    "notificationsList"
                )
                .innerHTML = `
                    <div style="color:#64748b">
                        الإشعارات الخاصة بالعملاء
                        تُحفظ داخل حساب كل عميل.
                    </div>
                `;
        }
    );

}


function renderGlobalNotifications(list){

    const container =
        document.getElementById(
            "notificationsList"
        );

    if(!list.length){

        container.innerHTML = `
            <div style="color:#64748b">
                لا توجد إشعارات عامة.
            </div>
        `;

        return;
    }

    container.innerHTML =
        list
        .slice(0,20)
        .map(n=>`

            <div class="notification-item">

                <div class="notification-icon">
                    <i class="fa-solid fa-bell"></i>
                </div>

                <div style="flex:1;min-width:0">
                    <strong>${escapeHTML(n.title || "إشعار")}</strong>
                    <p>${escapeHTML(n.message || "")}</p>
                    <small style="color:var(--muted)">${n.target==="all"?"كل العملاء":"عميل محدد"} · ${formatDate(n.createdAt)}</small>
                    <div class="notification-actions">
                      <button class="btn btn-secondary" onclick="editNotification('${String(n.id).replace(/'/g,"&#39;")}')"><i class="fa-solid fa-pen"></i> تعديل</button>
                      <button class="btn btn-primary" onclick="resendNotification('${String(n.id).replace(/'/g,"&#39;")}')"><i class="fa-solid fa-rotate"></i> إعادة إرسال / تذكير</button>
                      <button class="btn btn-danger" onclick="deleteNotification('${String(n.id).replace(/'/g,"&#39;")}')"><i class="fa-solid fa-trash"></i> حذف</button>
                    </div>
                </div>
            </div>

        `)
        .join("");

}


window.editNotification=async function(id){
    const ref=doc(db,"notifications",id);try{const snap=await getDoc(ref);if(!snap.exists())return toast("الإشعار غير موجود","error");const n=snap.data();const title=prompt("تعديل عنوان الإشعار:",n.title||"");if(title===null)return;const message=prompt("تعديل محتوى الإشعار:",n.message||"");if(message===null)return;if(!title.trim()||!message.trim())return toast("العنوان والمحتوى مطلوبان","error");await updateDoc(ref,{title:title.trim(),message:message.trim(),updatedAt:serverTimestamp(),editedBy:"admin"});toast("تم تعديل الإشعار");}catch(e){console.error(e);toast("تعذر تعديل الإشعار","error");}
};
window.deleteNotification=async function(id){if(!confirm("هل تريد حذف هذا الإشعار من سجل المتجر؟"))return;try{await deleteDoc(doc(db,"notifications",id));toast("تم حذف الإشعار");}catch(e){console.error(e);toast("تعذر حذف الإشعار","error");}};


/* ===== مفتاح الرد التلقائي في محادثة المتجر ===== */
function noorAutoAnswerDocRef(){
    return activeAdminStoreId === "main"
        ? doc(db,"settings","store")
        : doc(db,"stores",String(activeAdminStoreId),"settings","store");
}
let noorAutoAnswerValue = true;
function noorRenderAutoAnswerBtn(){
    const btn = document.getElementById("noorAutoAnswerBtn");
    if(!btn) return;
    btn.textContent = noorAutoAnswerValue ? "الرد التلقائي: مفعّل" : "الرد التلقائي: متوقف";
    btn.className = "btn " + (noorAutoAnswerValue ? "btn-success" : "btn-secondary");
    btn.disabled = false;
}
window.noorToggleAutoAnswer = async function(){
    const btn = document.getElementById("noorAutoAnswerBtn");
    if(btn) btn.disabled = true;
    try{
        const next = !noorAutoAnswerValue;
        await setDoc(noorAutoAnswerDocRef(), { autoAnswer: next }, { merge:true });
        noorAutoAnswerValue = next;
        toast(next ? "الرد التلقائي اتفعّل" : "الرد التلقائي اتوقف");
    }catch(e){
        console.error(e);
        toast("تعذر حفظ الإعداد","error");
    }
    noorRenderAutoAnswerBtn();
};
function noorMountAutoAnswerBar(){
    const host = document.getElementById("page-chat");
    if(!host || document.getElementById("noorAutoAnswerBar")) return;
    const bar = document.createElement("div");
    bar.id = "noorAutoAnswerBar";
    bar.className = "panel";
    bar.style.cssText = "margin:0 0 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 16px";
    bar.innerHTML = '<div><strong>الرد التلقائي في محادثة المتجر</strong><div style="font-size:12px;color:var(--muted);line-height:1.7">لو العميل سأل عن منتج، المحادثة بترد من بيانات المتجر الحقيقية. أي سؤال تاني بيوصلك هنا وبياخد رد انتظار.</div></div><button type="button" id="noorAutoAnswerBtn" class="btn btn-secondary" onclick="noorToggleAutoAnswer()">جاري التحميل...</button>';
    host.insertBefore(bar, host.firstChild);
    try{
        onSnapshot(noorAutoAnswerDocRef(), snap=>{
            const d = snap.exists() ? snap.data() : {};
            noorAutoAnswerValue = d.autoAnswer !== false;
            noorRenderAutoAnswerBtn();
        }, ()=>{ noorAutoAnswerValue = true; noorRenderAutoAnswerBtn(); });
    }catch(_){ noorAutoAnswerValue = true; noorRenderAutoAnswerBtn(); }
}
if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", ()=>setTimeout(noorMountAutoAnswerBar, 1200));
}else{
    setTimeout(noorMountAutoAnswerBar, 1200);
}
/* مظهر المتجر (المناسبات) — لكل متجر، بيحفظ في إعدادات المتجر */
window.noorSetSeason=async function(v){
  try{
    const id=String((typeof activeAdminStoreId!=="undefined" && activeAdminStoreId) || "main");
    const ref = id==="main" ? firestoreDoc(db,"settings","store") : firestoreDoc(db,"stores",id,"settings","store");
    await setDoc(ref,{seasonTheme:v,updatedAt:serverTimestamp()},{merge:true});
    document.querySelectorAll("#noorSeasonBar button").forEach(b=>b.classList.toggle("btn-secondary", b.dataset.v!==v));
    toast(v==="ramadan"?"تم تفعيل زينة رمضان":(v==="eid"?"تم تفعيل زينة العيد":"تم الرجوع للمظهر العادي"));
  }catch(e){ console.error(e); toast("تعذر حفظ المظهر. راجع صلاحيات Firebase","error"); }
};
function noorMountSeasonBar(){
  const host=document.getElementById("page-settings");
  if(!host || document.getElementById("noorSeasonBar")) return;
  const bar=document.createElement("div");
  bar.id="noorSeasonBar"; bar.className="panel";
  bar.style.cssText="margin:0 0 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 16px";
  bar.innerHTML='<div><strong>مظهر المتجر (المناسبات)</strong><div style="font-size:12px;color:var(--muted);line-height:1.7">زينة بس: مش بتغيّر المنتجات ولا الأسعار ولا المحادثات، وبتتحفظ لكل متجر لوحده.</div></div>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap">'
    +'<button type="button" class="btn btn-secondary" data-v="normal" onclick="noorSetSeason(\'normal\')">عادي</button>'
    +'<button type="button" class="btn btn-secondary" data-v="ramadan" onclick="noorSetSeason(\'ramadan\')">رمضان</button>'
    +'<button type="button" class="btn btn-secondary" data-v="eid" onclick="noorSetSeason(\'eid\')">العيد</button></div>';
  host.insertBefore(bar, host.firstChild);
  try{
    const id=String((typeof activeAdminStoreId!=="undefined" && activeAdminStoreId) || "main");
    const ref = id==="main" ? firestoreDoc(db,"settings","store") : firestoreDoc(db,"stores",id,"settings","store");
    onSnapshot(ref, snap=>{
      const v = (snap.exists() && snap.data().seasonTheme) || "normal";
      document.querySelectorAll("#noorSeasonBar button").forEach(b=>b.classList.toggle("btn-secondary", b.dataset.v!==v));
    }, ()=>{});
  }catch(_){}
}
if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", ()=>setTimeout(noorMountSeasonBar, 1300));
}else{
    setTimeout(noorMountSeasonBar, 1300);
}

/* ===== noor chat pack v102 (dashboard): per-store chat settings, tags, notes, archive, canned replies, product send, sound ===== */
(function(){
  const ST = window.__noorAdmChat = {cfg:{}, meta:{convos:{}}, search:"", filter:"all", msgSearch:"", msgSender:"all", sort:"priority", lastMsgId:"", muted:false};
  try{ ST.muted = localStorage.getItem("noorChatMuted")==="1"; }catch(e){}
  function cfgRef(){ try{ return activeAdminStoreId==="main" ? firestoreDoc(db,"settings","store") : firestoreDoc(db,"stores",String(activeAdminStoreId),"settings","store"); }catch(e){ return firestoreDoc(db,"settings","store"); } }
  const TAGS = ["طلب جديد","استفسار سعر","محتاج متابعة","تم الحل"];

  function injectPanel(){
    const page = document.getElementById("page-chat");
    if(!page || document.getElementById("noorChatSettingsPanel")) return;
    const firstPanel = page.querySelector(".panel");
    if(!firstPanel) return;
    const div = document.createElement("div");
    div.id = "noorChatSettingsPanel";
    div.className = "panel";
    div.style.margin = "16px 0";
    div.innerHTML = ''
      + '<div class="panel-header"><div><div class="panel-title">إعدادات المحادثة (لكل متجر)</div>'
      + '<div class="panel-subtitle">كل ما تحفظه هنا يظهر فورًا في محادثة العملاء على هذا المتجر.</div></div>'
      + '<span id="noorChatCfgState" class="status gray">جاري التحميل</span></div>'
      + '<div class="panel-body">'
      + '<div class="form-grid">'
      + '<div class="form-group"><label>رسالة الترحيب</label><input class="form-control" id="noorCfgWelcome" placeholder="أهلاً {name} 👋 اكتب رسالتك وهنرد عليك"><small style="color:var(--muted)">اكتب {name} ليظهر اسم العميل.</small></div>'
      + '<div class="form-group"><label>متوسط وقت الرد</label><input class="form-control" id="noorCfgAvg" placeholder="مثال: بنرد خلال ساعة"></div>'
      + '<div class="form-group" style="grid-column:1/-1"><label>الردود السريعة (سطر لكل رد)</label><textarea class="form-control" id="noorCfgQuick" rows="5"></textarea><small style="color:var(--muted)">تظهر كأزرار جاهزة للعميل في المحادثة، وكتابة سريعة لك في لوحة التحكم. متغيرات الردود الجاهزة في اللوحة: {name} الاسم، {phone} التليفون، {order} رقم الطلب، {product} آخر منتج، {ticket} رقم التذكرة، {store} اسم المتجر.</small></div>'
      + '<div class="form-group"><label>مدة حذف رسالة العميل (دقائق، 0 = مقفول)</label><input type="number" min="0" step="1" class="form-control" id="noorCfgDelWin" value="2"></div>'
      + '<div class="form-group"><label class="check-row"><input type="checkbox" id="noorCfgReceipts"> إظهار «تم القراءة» للعميل</label>'
      + '<label class="check-row"><input type="checkbox" id="noorCfgShowName" checked> إظهار اسم المتجر في المحادثة</label>'
      + '<label class="check-row"><input type="checkbox" id="noorCfgShowPhoto" checked> إظهار صورة المتجر</label>'
      + '<label class="check-row"><input type="checkbox" id="noorCfgSound" checked> صوت تنبيه عند رسالة جديدة</label>'
      + '<label class="check-row"><input type="checkbox" id="noorCfgMute"> كتم صوت التنبيه على هذا الجهاز</label></div>'
      + '</div>'
      + '<button type="button" class="btn btn-primary" onclick="noorSaveChatCfg()"><i class="fa-solid fa-floppy-disk"></i> حفظ إعدادات المحادثة</button>'
      + '</div>';
    firstPanel.parentNode.insertBefore(div, firstPanel);
  }

  function fillPanel(d){
    d = d || {};
    const set=(id,v)=>{ const el=document.getElementById(id); if(el) el.value = v; };
    const chk=(id,v)=>{ const el=document.getElementById(id); if(el) el.checked = !!v; };
    set("noorCfgWelcome", typeof d.chatWelcome==="string" ? d.chatWelcome : "");
    set("noorCfgAvg", typeof d.chatAvgReply==="string" ? d.chatAvgReply : "");
    set("noorCfgQuick", Array.isArray(d.chatQuickReplies) ? d.chatQuickReplies.join("\n") : "");
    set("noorCfgDelWin", Number.isFinite(Number(d.chatDeleteWindow)) ? Number(d.chatDeleteWindow) : 2);
    chk("noorCfgReceipts", d.chatReadReceipts===true);
    chk("noorCfgShowName", d.chatShowName!==false);
    chk("noorCfgShowPhoto", d.chatShowPhoto!==false);
    chk("noorCfgSound", d.chatSound!==false);
    chk("noorCfgMute", ST.muted);
    const st=document.getElementById("noorChatCfgState");
    if(st){ st.textContent="محفوظة"; st.className="status green"; }
  }

  window.noorSaveChatCfg = async function(){
    const val=id=>{ const el=document.getElementById(id); return el?el.value:""; };
    const on=id=>{ const el=document.getElementById(id); return !!(el&&el.checked); };
    const quick = String(val("noorCfgQuick")||"").split("\n").map(s=>s.trim()).filter(Boolean).slice(0,12);
    const data = {
      chatWelcome: String(val("noorCfgWelcome")||"").slice(0,300),
      chatAvgReply: String(val("noorCfgAvg")||"").slice(0,80),
      chatQuickReplies: quick,
      chatDeleteWindow: Math.max(0, Math.min(1440, Number(val("noorCfgDelWin"))||0)),
      chatReadReceipts: on("noorCfgReceipts"),
      chatShowName: on("noorCfgShowName"),
      chatShowPhoto: on("noorCfgShowPhoto"),
      chatSound: on("noorCfgSound"),
      chatUpdatedAt: serverTimestamp()
    };
    ST.muted = on("noorCfgMute");
    try{ localStorage.setItem("noorChatMuted", ST.muted?"1":"0"); }catch(e){}
    const st=document.getElementById("noorChatCfgState");
    try{
      await setDoc(cfgRef(), data, {merge:true});
      ST.cfg = Object.assign({}, ST.cfg, data);
      if(st){ st.textContent="تم الحفظ"; st.className="status green"; }
      toast("تم حفظ إعدادات المحادثة");
      renderCanned();
      renderChatCustomers();
    }catch(e){
      console.error(e);
      if(st){ st.textContent="تعذر الحفظ"; st.className="status red"; }
      toast("تعذر حفظ إعدادات المحادثة. راجع صلاحيات settings/store","error");
    }
  };

  /* ---- per-conversation meta: tags, private notes, archive (admin-only doc) ---- */
  function metaRef(){ return firestoreDoc(db,"adminConfig","chatMeta"); }
  async function saveMeta(cid, patch){
    const cur = (ST.meta.convos && ST.meta.convos[cid]) || {};
    const next = Object.assign({}, cur, patch, {updatedAt: Date.now()});
    ST.meta.convos[cid] = next;
    try{
      await setDoc(metaRef(), {convos:{[cid]: next}}, {merge:true});
    }catch(e){
      console.error(e);
      toast("تعذر حفظ التصنيف/الملاحظة (adminConfig)","error");
    }
    renderChatTools();
    renderChatCustomers();
  }
  window.noorToggleTag = function(tag){
    if(!selectedCustomer) return;
    const cid = selectedCustomer.id;
    const cur = ((ST.meta.convos[cid]||{}).tags||[]).slice();
    const i = cur.indexOf(tag);
    if(i>=0) cur.splice(i,1); else cur.push(tag);
    saveMeta(cid,{tags:cur});
  };
  window.noorToggleArchive = function(){
    if(!selectedCustomer) return;
    const cid = selectedCustomer.id;
    const cur = !!(ST.meta.convos[cid]||{}).archived;
    saveMeta(cid,{archived:!cur});
    toast(cur?"تم إرجاع المحادثة من الأرشيف":"تم أرشفة المحادثة");
  };
  window.noorSaveNote = function(){
    if(!selectedCustomer) return;
    const el = document.getElementById("noorChatNote");
    saveMeta(selectedCustomer.id,{note: el?String(el.value).slice(0,600):""});
    toast("تم حفظ الملاحظة الخاصة");
  };

  /* ---- chat tools bar inside the open conversation ---- */
  function renderChatTools(){
    const host = document.querySelector(".chat-admin-header");
    if(!host) return;
    let box = document.getElementById("noorChatTools");
    if(!box){
      box = document.createElement("div");
      box.id = "noorChatTools";
      box.className = "noor-chat-tools";
      host.parentNode.insertBefore(box, host.nextSibling);
    }
    if(!selectedCustomer){ box.innerHTML=""; return; }
    const m = (ST.meta.convos && ST.meta.convos[selectedCustomer.id]) || {};
    const tags = Array.isArray(m.tags)?m.tags:[];
    box.innerHTML = '<div class="noor-chat-tags">'
      + TAGS.map(t=>'<button type="button" class="noor-tag'+(tags.indexOf(t)>=0?' on':'')+'" onclick="noorToggleTag(\''+t+'\')">'+t+'</button>').join("")
      + '<button type="button" class="noor-tag arch'+(m.archived?' on':'')+'" onclick="noorToggleArchive()"><i class="fa-solid fa-box-archive"></i> '+(m.archived?'إرجاع من الأرشيف':'أرشفة')+'</button>'
      + '<button type="button" class="noor-tag prod" onclick="noorOpenProductPicker()"><i class="fa-solid fa-tag"></i> إرسال منتج</button>'
      + '</div>'
      + '<div class="noor-chat-note"><input class="form-control" id="noorChatNote" maxlength="600" placeholder="ملاحظة خاصة لا يراها العميل" value="'+escapeHTML(m.note||"")+'"><button type="button" class="btn btn-secondary btn-sm" onclick="noorSaveNote()">حفظ الملاحظة</button>'
      + '<button type="button" class="btn btn-secondary btn-sm" onclick="noorExportSelectedChat()">📄 تصدير المحادثة</button></div>';
  }
  window.noorRenderChatTools = renderChatTools;

  /* ---- canned replies row above the composer ---- */
  function renderCanned(){
    const input = document.querySelector(".chat-admin-input");
    if(!input) return;
    let row = document.getElementById("noorCannedRow");
    if(!row){
      row = document.createElement("div");
      row.id = "noorCannedRow";
      row.className = "noor-canned-row";
      input.parentNode.insertBefore(row, input);
    }
    const list = Array.isArray(ST.cfg.chatQuickReplies) ? ST.cfg.chatQuickReplies : [];
    row.innerHTML = list.length
      ? '<span>ردود سريعة:</span>' + list.map(t=>'<button type="button" onclick="noorUseCanned(this)" data-t="'+escapeHTML(t)+'">'+escapeHTML(t)+'</button>').join("")
      : '';
    row.style.display = list.length ? "flex" : "none";
  }
  function noorCannedVariables(text){
    const c = selectedCustomer || {};
    const mem = c.assistantMemory || {};
    const tickets = Array.isArray(c.complaintTickets) ? c.complaintTickets : [];
    const openTicket = tickets.slice().reverse().find(t=>t&&t.status!=="تم الحل") || tickets[tickets.length-1] || {};
    const values = {
      name: String(c.name||"").trim().split(" ")[0] || "حضرتك",
      phone: String(c.phone||mem.phone||""),
      order: String(mem.orderKey||c.lastOrderId||c.orderId||""),
      product: String((mem.lastProduct&&mem.lastProduct.name)||""),
      ticket: String(openTicket.id||""),
      store: String((ST.cfg&&ST.cfg.name)||"متجر النور")
    };
    return String(text||"").replace(/\{(name|phone|order|product|ticket|store)\}/g,function(_,key){ return values[key]||""; })
      .replace(/\s{2,}/g," ").trim();
  }
  window.__noorCannedVariables = noorCannedVariables;
  window.noorUseCanned = function(btn){
    const t = btn && btn.getAttribute("data-t");
    const inp = document.getElementById("adminChatInput");
    if(!t || !inp) return;
    inp.value = noorCannedVariables(t);
    inp.focus();
    try{ window.noorAdminTyping(); }catch(e){}
  };
  window.noorExportSelectedChat = function(){
    try{
      if(!selectedCustomer){ toast("اختر عميلًا الأول عشان تصدّر محادثته","error"); return; }
      const msgs = Array.isArray(ST.lastMsgs) ? ST.lastMsgs : [];
      const lines = ["محادثة "+String(selectedCustomer.name||"عميل")+" — متجر النور",
        "تم التصدير: "+new Date().toLocaleString("ar-EG"),""];
      msgs.forEach(function(m){
        const who = m.sender==="admin" ? "المتجر" : (m.auto===true ? "المساعد" : "العميل");
        const at = m.createdAt&&m.createdAt.toMillis ? m.createdAt.toMillis() : (m.createdAt?new Date(m.createdAt).getTime():0);
        let text = String(m.text||"").trim();
        if(m.type==="image") text="[صورة]";
        else if(m.type==="sticker") text="[ملصق]";
        else if(m.type==="voice") text="[رسالة صوتية]";
        else if(m.type==="product") text="[منتج] "+String(m.name||text||"");
        lines.push("["+(at?new Date(at).toLocaleString("ar-EG"):"")+"] "+who+": "+text);
      });
      if(!msgs.length) lines.push("لسه مفيش رسائل محمّلة في المحادثة دي.");
      if(typeof noorDownloadTextFile==="function")
        noorDownloadTextFile("alnoor-chat-"+String(selectedCustomer.id||"customer").slice(0,24)+"-"+new Date().toISOString().slice(0,10)+".txt",lines.join("\n"));
      toast("تم تصدير المحادثة المفتوحة 📄");
    }catch(e){ console.error(e); toast("تعذر تصدير المحادثة","error"); }
  };

  /* ---- conversation list: search + tag filter + archive section ---- */
  const noorOrigList = renderChatCustomers;
  renderChatCustomers = function(){
    const container = document.getElementById("chatCustomersList");
    if(!container) return;
    const q = (ST.search||"").trim();
    let rows = (Array.isArray(customers)?customers:[]).map(c=>({c, m:(ST.meta.convos&&ST.meta.convos[c.id])||{}}));
    if(ST.filter==="archived") rows = rows.filter(r=>r.m.archived===true);
    else rows = rows.filter(r=>r.m.archived!==true);
    if(TAGS.indexOf(ST.filter)>=0) rows = rows.filter(r=>Array.isArray(r.m.tags)&&r.m.tags.indexOf(ST.filter)>=0);
    if(ST.filter==="urgent") rows = rows.filter(r=>noorChatPriority(r.c).level==="عاجل");
    else if(ST.filter==="ticket") rows = rows.filter(r=>(Array.isArray(r.c.complaintTickets)?r.c.complaintTickets:[]).some(t=>t&&t.status!=="تم الحل"));
    else if(ST.filter==="spam") rows = rows.filter(r=>(Array.isArray(r.c.assistantTraining)?r.c.assistantTraining:[]).some(e=>e&&e.kind==="spam_alert"));
    else if(ST.filter==="unknown") rows = rows.filter(r=>(Array.isArray(r.c.assistantTraining)?r.c.assistantTraining:[]).some(e=>e&&e.kind==="unknown"));
    else if(ST.filter==="recent"){
      const dayAgo = Date.now()-24*36e5;
      rows = rows.filter(r=>{
        const at=r.c.lastMessageAt&&r.c.lastMessageAt.toMillis?r.c.lastMessageAt.toMillis():(r.c.lastMessageAt?new Date(r.c.lastMessageAt).getTime():0);
        return at>=dayAgo;
      });
    }
    if(q){
      const qn=q.toLowerCase();
      rows = rows.filter(r=>{
        const training=(Array.isArray(r.c.assistantTraining)?r.c.assistantTraining:[]).map(e=>e&&e.text||"").join(" ");
        const tickets=(Array.isArray(r.c.complaintTickets)?r.c.complaintTickets:[]).map(t=>(t&&t.id||"")+" "+(t&&t.details||"")).join(" ");
        const hay=[r.c.name,r.c.phone,r.c.id,r.c.lastMessage,training,tickets].map(v=>String(v||"").toLowerCase()).join(" ");
        return hay.indexOf(qn)>=0;
      });
    }
    const timeOf=function(c){ return c.lastMessageAt&&c.lastMessageAt.toMillis?c.lastMessageAt.toMillis():(c.lastMessageAt?new Date(c.lastMessageAt).getTime():0); };
    if(ST.sort==="recent") rows.sort(function(x,y){ return timeOf(y.c)-timeOf(x.c); });
    else if(ST.sort==="name") rows.sort(function(x,y){ return String(x.c.name||"").localeCompare(String(y.c.name||""),"ar"); });
    else rows.sort(function(x,y){ return noorChatPriority(y.c).score - noorChatPriority(x.c).score || timeOf(y.c)-timeOf(x.c); });
    if(!rows.length){
      container.innerHTML = '<div class="empty" style="padding:18px 8px"><small>لا توجد محادثات مطابقة</small></div>';
      return;
    }
    container.innerHTML = rows.map(({c,m})=>{
      const tags = Array.isArray(m.tags)?m.tags:[];
      return '<div class="customer-item '+(selectedCustomer&&selectedCustomer.id===c.id?"active":"")+'" onclick="openCustomerChat(\''+c.id+'\')">'
        + '<div class="customer-avatar"><i class="fa-solid fa-user"></i></div>'
        + '<div class="customer-info"><strong>'+escapeHTML(c.name||"عميل")+'</strong>'
        + '<small>'+(c.blocked===true?"⛔ هذا العميل محظور":escapeHTML(c.lastMessage||"لا توجد رسائل"))+noorPriorityBadge(c)+'</small>'
        + (tags.length?'<span class="noor-tag-mini">'+tags.map(t=>escapeHTML(t)).join(" · ")+'</span>':'')
        + (m.archived?'<span class="noor-tag-mini arch">مؤرشفة</span>':'')
        + '</div></div>';
    }).join("");
  };

  function injectFilters(){
    const list = document.getElementById("chatCustomersList");
    if(!list || document.getElementById("noorChatFilters")) return;
    const box = document.createElement("div");
    box.id = "noorChatFilters";
    box.className = "noor-chat-filters";
    const filterLabels={all:"الكل",archived:"المؤرشفة",urgent:"🔴 عاجل",ticket:"🎫 تذكرة مفتوحة",spam:"⚠️ سبام",unknown:"❓ لم تُفهم",recent:"🕐 آخر يوم"};
    box.innerHTML = '<input class="form-control" id="noorChatSearch" aria-label="ابحث في المحادثات" placeholder="ابحث بالاسم أو التليفون أو الرسالة أو رقم التذكرة..." oninput="noorChatSearchChanged(this.value)">'
      + '<input class="form-control" id="noorChatMsgSearch" aria-label="ابحث داخل رسائل المحادثة المفتوحة" placeholder="ابحث داخل الرسائل..." oninput="noorChatMsgSearchChanged(this.value)">'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap">'
      + '<select class="form-control" id="noorChatMsgSender" aria-label="تصفية الرسائل حسب المرسل" onchange="noorChatMsgSenderChanged(this.value)"><option value="all">كل المرسلين</option><option value="customer">العميل</option><option value="admin">المتجر</option><option value="assistant">المساعد</option></select>'
      + '<select class="form-control" id="noorChatSort" aria-label="ترتيب المحادثات" onchange="noorChatSortChanged(this.value)"><option value="priority">الأولوية</option><option value="recent">الأحدث</option><option value="name">الاسم</option></select>'
      + '</div>'
      + '<div class="noor-chat-filter-chips" role="group" aria-label="فلترة المحادثات">'
      + ['all','urgent','ticket','spam','unknown','recent'].concat(TAGS).concat(['archived']).map(v=>'<button type="button" class="noor-fchip'+(ST.filter===v?' on':'')+'" data-v="'+v+'" aria-pressed="'+(ST.filter===v)+'" onclick="noorChatFilterSet(\''+v+'\')">'+(filterLabels[v]||v)+'</button>').join("")
      + '</div>';
    list.parentNode.insertBefore(box, list);
  }
  let noorChatSearchTimer=null, noorChatMsgSearchTimer=null;
  window.noorChatSearchChanged = function(v){
    clearTimeout(noorChatSearchTimer);
    noorChatSearchTimer=setTimeout(function(){ ST.search = v||""; renderChatCustomers(); },140);
  };
  window.noorChatMsgSearchChanged = function(v){
    clearTimeout(noorChatMsgSearchTimer);
    noorChatMsgSearchTimer=setTimeout(function(){ ST.msgSearch = v||""; const ms = ST.lastMsgs||[]; renderAdminMessages(ms); },140);
  };
  window.noorChatMsgSenderChanged = function(v){ ST.msgSender = v||"all"; renderAdminMessages(ST.lastMsgs||[]); };
  window.noorChatSortChanged = function(v){ ST.sort = v||"priority"; renderChatCustomers(); };
  window.noorChatFilterSet = function(v){
    ST.filter = v||"all";
    document.querySelectorAll("#noorChatFilters .noor-fchip").forEach(b=>{ const on=b.getAttribute("data-v")===ST.filter; b.classList.toggle("on",on); b.setAttribute("aria-pressed",on?"true":"false"); });
    renderChatCustomers();
  };

  /* ---- message render: search filter, read receipts, notification sound ---- */
  const noorOrigRender = renderAdminMessages;
  renderAdminMessages = function(messages){
    messages = Array.isArray(messages) ? messages : [];
    ST.lastMsgs = messages;
    const q = (ST.msgSearch||"").trim();
    const sender = ST.msgSender||"all";
    const shown = messages.filter(m=>m && m.deleted!==true).filter(m=>{
      const kind = m.sender==="admin" ? "admin" : (m.auto===true ? "assistant" : "customer");
      return (!q || String(m.text||"").indexOf(q)>=0) && (sender==="all" || sender===kind);
    });
    noorOrigRender(shown);
    try{ noorRenderSuggestedReplies(selectedCustomer, messages); }catch(e){}
    const last = messages[messages.length-1];
    if(last && last.sender==="customer" && last.id && last.id!==ST.lastMsgId){
      const first = !ST.lastMsgId;
      ST.lastMsgId = last.id;
      if(!first && !ST.muted && ST.cfg.chatSound!==false) noorBeep();
    } else if(last && last.id){ ST.lastMsgId = last.id; }
    if(ST.cfg.chatReadReceipts && selectedCustomer){
      const unread = messages.filter(m=>m.deleted!==true && m.sender==="customer" && m.readByAdmin!==true && m.id);
      unread.slice(-30).forEach(m=>{ try{ updateDoc(firestoreDoc(db,...noorCustomerSourceRef(selectedCustomer).path.split("/"),"messages",m.id),{readByAdmin:true,readByAdminAt:serverTimestamp()}); }catch(e){} });
    }
  };

  let noorAudioCtx = null;
  function noorBeep(){
    try{
      noorAudioCtx = noorAudioCtx || new (window.AudioContext||window.webkitAudioContext)();
      const ctx = noorAudioCtx, t = ctx.currentTime;
      [880,1180].forEach((f,i)=>{
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type="sine"; o.frequency.value=f;
        g.gain.setValueAtTime(0.0001, t+i*0.16);
        g.gain.exponentialRampToValueAtTime(0.16, t+i*0.16+0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t+i*0.16+0.14);
        o.connect(g); g.connect(ctx.destination);
        o.start(t+i*0.16); o.stop(t+i*0.16+0.16);
      });
    }catch(e){}
  }
  window.noorTestChatSound = function(){ noorBeep(); };

  /* ---- send a product card into the chat ---- */
  window.noorOpenProductPicker = function(){
    if(!selectedCustomer) return toast("اختر عميلًا أولًا","error");
    let box = document.getElementById("noorProductPicker");
    if(box) box.remove();
    box = document.createElement("div");
    box.id = "noorProductPicker";
    box.className = "noor-prod-picker";
    box.innerHTML = '<div class="noor-prod-picker-box"><div class="noor-prod-picker-head"><strong>إرسال منتج في المحادثة</strong><button type="button" onclick="document.getElementById(\'noorProductPicker\').remove()">✕</button></div>'
      + '<input class="form-control" id="noorProdSearch" placeholder="ابحث عن منتج..." oninput="noorRenderProductPicker(this.value)">'
      + '<div id="noorProdList" class="noor-prod-list"><small>جاري التحميل...</small></div></div>';
    document.body.appendChild(box);
    noorLoadProducts();
  };
  async function noorLoadProducts(){
    let list = [];
    try{ if(typeof products!=="undefined" && Array.isArray(products)) list = products; }catch(e){}
    if(!list.length && window.products) list = window.products;
    if(!list.length){
      try{ const snap = await getDocs(collection(db,"products")); list = snap.docs.map(d=>Object.assign({id:d.id}, d.data())); }catch(e){ console.warn(e); }
    }
    window.__noorProdPickList = list.filter(p=>p && p.active!==false && p.hidden!==true);
    noorRenderProductPicker("");
  }
  window.noorRenderProductPicker = function(q){
    const host = document.getElementById("noorProdList");
    if(!host) return;
    const list = (window.__noorProdPickList||[]).filter(p=>!q || String(p.name||"").indexOf(q)>=0).slice(0,40);
    host.innerHTML = list.length ? list.map(p=>'<button type="button" class="noor-prod-row" onclick="noorSendProductCard(\''+p.id+'\')">'
      + (p.image? '<img src="'+escapeHTML(p.image)+'" alt="">':'<span class="ph"></span>')
      + '<span class="nm">'+escapeHTML(p.name||"منتج")+'</span>'
      + '<span class="pr">'+(Number(p.price)>0? Number(p.price).toLocaleString("ar-EG-u-nu-latn")+" جنيه" : "—")+'</span></button>').join("")
      : '<small>لا توجد منتجات مطابقة</small>';
  };
  window.noorSendProductCard = async function(pid){
    if(!selectedCustomer) return;
    let p = (window.__noorProdPickList||[]).find(x=>x.id===pid);
    if(!p) return;
    /* السعر بيتقري من مستند المنتج الحالي قبل الإرسال، مش من نسخة اللوحة */
    try{
      const live = await getDoc(firestoreDoc(db,"products",pid));
      if(live.exists()){
        const d = live.data()||{};
        p = Object.assign({}, p, {name: d.name||p.name, price: (d.price!==undefined? Number(d.price) : p.price), image: d.image||p.image});
      }
    }catch(e){ console.warn("product live price", e); }
    const text = (p.name||"منتج") + (Number(p.price)>0 ? " - " + Number(p.price).toLocaleString("ar-EG-u-nu-latn") + " جنيه" : "");
    try{
      await addDoc(noorCustomerMessagesRef(selectedCustomer), {
        sender:"admin", type:"product", productId:p.id, name:p.name||"", price:Number(p.price)||0,
        image:p.image||"", text:text, readByCustomer:false, createdAt:serverTimestamp()
      });
      await noorPushToCustomer(selectedCustomer.id,"رسالة من إدارة المتجر",text,"admin_message",{targetUid:selectedCustomer.uid||null});
      const box = document.getElementById("noorProductPicker"); if(box) box.remove();
      toast("تم إرسال المنتج في المحادثة");
    }catch(e){ console.error(e); toast("تعذر إرسال المنتج","error"); }
  };

  /* ---- boot ---- */
  function boot(){
    injectPanel();
    injectFilters();
    renderCanned();
    renderChatTools();
    try{ noorOrigList(); }catch(e){}
    try{
      onSnapshot(cfgRef(), snap=>{ ST.cfg = snap.exists()?snap.data():{}; fillPanel(ST.cfg); renderCanned(); }, e=>console.warn("chat cfg", e));
    }catch(e){}
    try{
      onSnapshot(metaRef(), snap=>{ ST.meta = snap.exists()? (snap.data()||{}) : {}; ST.meta.convos = ST.meta.convos||{}; renderChatTools(); renderChatCustomers(); }, e=>console.warn("chat meta", e));
    }catch(e){}
  }
  const origOpen = window.openCustomerChat;
  if(typeof origOpen === "function"){
    window.openCustomerChat = function(){
      const r = origOpen.apply(this, arguments);
      setTimeout(()=>{ renderChatTools(); renderCanned(); }, 80);
      return r;
    };
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", ()=>setTimeout(boot,1400), {once:true});
  else setTimeout(boot,1400);
  setTimeout(boot,2600);
})();


/* ===== noor chat safety v105: image caps, broken-image fallback, recording state ===== */
(function(){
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
  let recTimer=null, recPill=null, recSecs=0;
  window.noorRecStartUI = function(){
    noorRecStopUI();
    recSecs=0;
    recPill=document.createElement("div");
    recPill.className="noor-rec-pill";
    recPill.innerHTML='<span class="dot"></span> جاري التسجيل <b id="noorRecSecs">0</b> ثانية <small>اضغط المايك تاني للإرسال</small>';
    document.body.appendChild(recPill);
    recTimer=setInterval(function(){
      recSecs++;
      const el=document.getElementById("noorRecSecs");
      if(el) el.textContent=String(recSecs);
      if(recSecs>=35){
        noorRecStopUI();
        try{ toast("تم إيقاف التسجيل عند 35 ثانية (حد حجم الرسالة)","notification"); }catch(e){}
        const btn=document.getElementById("voiceRecordBtn");
        if(btn) btn.click();
      }
    },1000);
  };
  window.noorRecStopUI = function(){
    if(recTimer){ clearInterval(recTimer); recTimer=null; }
    if(recPill && recPill.parentNode) recPill.parentNode.removeChild(recPill);
    recPill=null;
  };
})();

/* رسالة الخطأ تظهر جوّه النافذة نفسها، مش طايرة على طرف الشاشة */
function noorInlineError(formId, msg){
  try{
    const form=document.getElementById(formId); if(!form) return;
    const id=formId+"Error";
    let box=document.getElementById(id);
    if(!box){
      box=document.createElement("div");
      box.id=id; box.className="noor-form-error";
      /* فوق الفورم مش تحت: النافذة طويلة والرسالة تحت كانت بتطلع بره الشاشة */
      form.insertBefore(box, form.firstChild);
    }
    box.textContent=msg; box.style.display="block";
    try{
      box.scrollIntoView({block:"center"});
      let sc=box.parentElement;
      while(sc && sc!==document.body){
        const st=getComputedStyle(sc);
        if(/(auto|scroll)/.test(st.overflowY)){ sc.scrollTop=0; break; }
        sc=sc.parentElement;
      }
    }catch(_){}
  }catch(e){}
}
window.noorInlineError=noorInlineError;
function noorClearInlineError(formId){
  try{ const b=document.getElementById(formId+"Error"); if(b){ b.style.display="none"; b.textContent=""; } }catch(e){}
}
document.addEventListener("input", function(ev){
  try{
    const f=ev.target && ev.target.form;
    if(f && f.id) noorClearInlineError(f.id);
  }catch(e){}
}, true);

document.addEventListener("submit", function(ev){
  try{
    const form = ev.target;
    if(!form || form.id!=="productForm") return;
    const nameEl = form.querySelector("#productName") || document.getElementById("productName");
    const priceEl = form.querySelector("#productPrice") || document.getElementById("productPrice");
    const name = nameEl ? String(nameEl.value||"").trim() : "";
    const price = priceEl ? String(priceEl.value||"").trim() : "";
    if(!name || !price || !(Number(price)>0)){
      ev.preventDefault(); ev.stopImmediatePropagation();
      noorInlineError("productForm", !name ? "اكتب اسم المنتج قبل الحفظ" : "اكتب سعر المنتج قبل الحفظ");
      if(!name && nameEl) nameEl.focus(); else if(priceEl) priceEl.focus();
    }
  }catch(e){}
}, true);
window.resendNotification=async function(id){try{const snap=await getDoc(doc(db,"notifications",id));if(!snap.exists())return toast("الإشعار غير موجود","error");const n=snap.data();const resentRef=await noorAddNotificationDoc(collection(db,"notifications"),{target:n.target||"all",targetId:n.targetId||null,customerId:n.customerId||null,targetUid:n.targetUid||null,storeId:String(activeAdminStoreId||"main"),targetType:n.targetType||null,title:n.title||"إشعار جديد",message:n.message||"",type:n.type||"general",read:false,readByCustomer:false,createdBy:"admin",resentFrom:id,remindAfterMinutes:Number(n.remindAfterMinutes)||0,createdAt:serverTimestamp(),createdAtMs:Date.now()},String(activeAdminStoreId||"main"));toast(noorPushResultText(await noorInstantNotify("notification",resentRef.id)));}catch(e){console.error(e);toast(noorNotificationErrorText(e),"error");}};

/* حقول رفع الملفات بتظهر بالإنجليزي من المتصفح: بنستبدلها بزر عربي واسم الملف المختار */
(function noorArabicFileInputs(){
  const AR_EMPTY='لم يتم اختيار ملف', AR_PICK='اختيار ملف';
  function wrap(inp){
    try{
      if(!inp || inp.dataset.noorArFile==="1") return;
      if(inp.hidden) return;
      const cs=getComputedStyle(inp);
      if(cs.opacity==="0" || cs.position==="absolute") return;
      inp.dataset.noorArFile="1";
      const box=document.createElement("div"); box.className="noor-file-box";
      const btn=document.createElement("button");
      btn.type="button"; btn.className="btn btn-secondary noor-file-btn";
      btn.innerHTML='<i class="fa-solid fa-folder-open"></i> '+AR_PICK;
      const name=document.createElement("span"); name.className="noor-file-name"; name.textContent=AR_EMPTY;
      inp.parentNode.insertBefore(box, inp);
      inp.style.display="none";
      box.appendChild(btn); box.appendChild(name); box.appendChild(inp);
      btn.addEventListener("click", function(){ try{ inp.click(); }catch(_){} });
      inp.addEventListener("change", function(){
        const f=inp.files && inp.files[0];
        name.textContent = f ? f.name : AR_EMPTY;
      });
    }catch(_){}
  }
  function scan(){ try{ document.querySelectorAll('input[type=file]').forEach(wrap); }catch(_){} }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", scan, {once:true});
  setTimeout(scan,800); setTimeout(scan,2500);
})();

/* ================= STORE SETTINGS ================= */

let storeSettings = { open:true, logo:"", name:"متجر النور", subtitle:"أدوات منزلية فاخرة", showClosedMessage:true, closedMessage:"المتجر مغلق مؤقتًا حاليًا. سنعود إليكم قريبًا ❤️", whatsapp:"", facebook:"", shippingFee:null, freeShippingThreshold:1000, shippingPolicy:"", returnPolicy:"", faqText:"", seasonTheme:"normal", publicChatEnabled:true , wheelEnabled:false, musicUrl:"", wheelShowNames:true, wheelMaxEntries:0, wheelEndsAt:null, wheelPrizes:[{name:"هدية مجانية",weight:1}], wheelGiftImage:"", wheelEntriesCount:0, wheelWinner:null };

window.loadStoreSettings = async function loadStoreSettings(){
    window.__noorSettingsLoaded=false;
    document.getElementById("storeSeasonTheme").value = ["normal","ramadan","eid"].includes(storeSettings.seasonTheme)?storeSettings.seasonTheme:"normal";
    document.getElementById("storePublicChatEnabled").value = String(storeSettings.publicChatEnabled!==false);
    try{
        const storeDoc = await getDoc(doc(db,"settings","store"));
        if(storeDoc.exists()){
            storeSettings = {...storeSettings,...storeDoc.data()};
            document.getElementById("storeOpen").value = String(storeSettings.open !== false);
            document.getElementById("storeName").value = storeSettings.name || "متجر النور";
            document.getElementById("storeSubtitle").value = storeSettings.subtitle || "أدوات منزلية فاخرة";
            document.getElementById("storeVerified").checked = storeSettings.verifiedBadge === true;
            if(document.getElementById("adminPagePin")) document.getElementById("adminPagePin").value = "";
            if(document.getElementById("adminPagePinConfirm")) document.getElementById("adminPagePinConfirm").value = "";
            if(document.getElementById("adminPagePinEnabled")) document.getElementById("adminPagePinEnabled").checked = false;
            document.getElementById("showClosedMessage").checked = storeSettings.showClosedMessage !== false;
            document.getElementById("closedMessage").value = storeSettings.closedMessage || "المتجر مغلق مؤقتًا حاليًا. سنعود إليكم قريبًا ❤️";
            document.getElementById("storeWhatsapp").value = storeSettings.whatsapp || "";
            document.getElementById("storeFacebook").value = storeSettings.facebook || "";
            document.getElementById("storeShippingFee").value = storeSettings.shippingFee ?? "";
            document.getElementById("storeFreeShippingThreshold").value = storeSettings.freeShippingThreshold ?? 1000;
            document.getElementById("storeShippingPolicy").value = storeSettings.shippingPolicy || "";
            document.getElementById("storeReturnPolicy").value = storeSettings.returnPolicy || "";
            document.getElementById("storeFaqText").value = storeSettings.faqText || "";
            document.getElementById("storeSeasonTheme").value = ["normal","ramadan","eid"].includes(storeSettings.seasonTheme)?storeSettings.seasonTheme:"normal";
            document.getElementById("storeMusicUrl").value = storeSettings.musicUrl || "";
            if(window.updateStoreMusicPreview) window.updateStoreMusicPreview(storeSettings.musicUrl || "");
            document.getElementById("storePublicChatEnabled").value = String(storeSettings.publicChatEnabled!==false);
            document.getElementById("wheelEnabled").value=String(storeSettings.wheelEnabled===true);
            document.getElementById("wheelShowNames").value=String(storeSettings.wheelShowNames!==false);
            document.getElementById("wheelMaxEntries").value=Number(storeSettings.wheelMaxEntries||0);
            document.getElementById("wheelEndsAt").value=storeSettings.wheelEndsAt?new Date(Number(storeSettings.wheelEndsAt)).toISOString().slice(0,16):"";
            document.getElementById("wheelPrizes").value=(Array.isArray(storeSettings.wheelPrizes)?storeSettings.wheelPrizes:[]).map(p=>`${p.name||""} | ${p.weight||1}`).join("\\n");
            renderWheelGiftImagePreview(storeSettings.wheelGiftImage||"");
            renderWheelAdminCount();
            renderStoreLogoPreview(storeSettings.logo || storeSettings.logoUrl || "");
            renderStoreIntroAdmin();
            updateStoreStatusBadge();
            if(window.renderStoreOpenToggle) window.renderStoreOpenToggle();
        }
        window.__noorSettingsLoaded=true;
    }catch(e){ console.error(e); lazySectionsLoaded.settings=false; toast("تعذر تحميل إعدادات المتجر، افتح الصفحة تاني قبل الحفظ","error"); }
}

let wheelAdminSettingsUnsub=null,wheelAdminEntriesUnsub=null;
function subscribeWheelAdmin(){
    if(wheelAdminSettingsUnsub)wheelAdminSettingsUnsub();
    wheelAdminSettingsUnsub=onSnapshot(doc(db,"settings","store"),snap=>{if(snap.exists()){storeSettings={...storeSettings,...snap.data()};renderWheelAdminCount();}},e=>console.warn("Wheel admin settings",e));
    if(wheelAdminEntriesUnsub)wheelAdminEntriesUnsub();
    wheelAdminEntriesUnsub=onSnapshot(collection(db,"wheelEntries"),snap=>{storeSettings.wheelEntriesCount=snap.size;renderWheelAdminCount();},e=>console.warn("Wheel entries",e));
}
window.__noorAdminSessionReady.finally(()=>subscribeWheelAdmin());

const ADMIN_PROTECTABLE_PAGES=[...document.querySelectorAll(".menu-item[data-page]")]
    .map(b=>({id:b.dataset.page,name:(b.textContent||"").replace(/\s+/g," ").trim()}))
    .filter(p=>p.id && p.id!=="settings");
function renderProtectedPageChoices(selected=[]){
    const host=document.getElementById("protectedPagesList");if(!host)return;
    const chosen=new Set(Array.isArray(selected)?selected:[]);
    host.innerHTML=ADMIN_PROTECTABLE_PAGES.map(p=>`<label class="check-row"><input type="checkbox" class="protected-page-choice" value="${escapeHTML(p.id)}" ${chosen.has(p.id)?"checked":""}> ${escapeHTML(p.name||p.id)}</label>`).join("");
}
async function adminPinHash(pin){
    const bytes=new TextEncoder().encode(String(pin));
    const digest=await crypto.subtle.digest("SHA-256",bytes);
    return Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,"0")).join("");
}
async function buildAdminPageProtectionData(){
    // رمز الحماية اتشال من اللوحة؛ نحافظ على أي إعداد قديم بدون تغييره.
    const old=storeSettings.adminPageProtection||{};
    return {enabled:false,pages:[],pinHash:old.pinHash||"",updatedAt:Date.now()};
}
async function verifyAdminPageAccess(page){
    // رمز الحماية اتشال: الدخول للوحة بقى مباشر.
    return true;
}

function renderStoreLogoPreview(src){
    const el=document.getElementById("storeLogoPreview");
    el.innerHTML = src ? `<img src="${escapeHTML(src)}" style="max-height:90px;max-width:220px;object-fit:contain;border-radius:14px">` : "لا يوجد لوجو مرفوع";
}

function updateStoreStatusBadge(){
    const open = document.getElementById("storeOpen").value === "true";
    const b=document.getElementById("storeStatusBadge");
    b.className="status " + (open ? "green":"red");
    b.textContent=open ? "المتجر مفتوح" : "المتجر مغلق";
    if(window.renderStoreOpenToggle && !document.getElementById("storeOpenToggleBtn")?.classList.contains("is-saving")) window.renderStoreOpenToggle();
}

/* ===== v438: دوسة واحدة تفتح/تقفل المتجر فعليًا مع ستارة ولافتة حية ===== */
window.renderStoreOpenToggle=function renderStoreOpenToggle(saving){
    const btn=document.getElementById("storeOpenToggleBtn");
    if(!btn) return;
    const open=document.getElementById("storeOpen")?.value==="true";
    btn.classList.toggle("is-open",open);
    btn.classList.toggle("is-saving",!!saving);
    btn.disabled=!!saving;
    btn.setAttribute("aria-pressed",open?"true":"false");
    const sign=document.getElementById("storeOpenToggleSign");
    const title=document.getElementById("storeOpenToggleTitle");
    const hint=document.getElementById("storeOpenToggleHint");
    const state=document.getElementById("storeOpenToggleState");
    if(sign) sign.textContent=open?"مفتوح":"مغلق";
    if(title) title.textContent=saving?(open?"بنفتح المتجر…":"بنقفل المتجر…"):(open?"المتجر مفتوح حاليًا":"المتجر مغلق حاليًا");
    if(hint) hint.textContent=saving?"استنى ثانية، بنحفظ الحالة عند العملاء…":(open?"دوس هنا مرة واحدة والمتجر هيقفل عند العملاء على طول، والستارة هتنزل قدامهم.":"دوس هنا مرة واحدة والمتجر هيفتح عند العملاء على طول، والستارة هتطلع قدامهم.");
    if(state) state.textContent=saving?"⏳ بيتحفظ…":(open?"🟢 مفتوح — دوس للقفل":"🔴 مغلق — دوس للفتح");
};
window.toggleStoreOpenNow=async function toggleStoreOpenNow(){
    const btn=document.getElementById("storeOpenToggleBtn");
    const errBox=document.getElementById("storeOpenToggleError");
    if(errBox){ errBox.hidden=true; errBox.textContent=""; }
    if(!window.__noorSettingsLoaded){
        const msg="استنى تحميل إعدادات المتجر الأول، أو افتح الصفحة تاني وبعدين دوس.";
        if(errBox){ errBox.textContent="⚠️ "+msg; errBox.hidden=false; }
        toast(msg,"error");
        return;
    }
    const select=document.getElementById("storeOpen");
    const wasOpen=select?.value==="true";
    const nextOpen=!wasOpen;
    /* شكل فوري: الستارة واللافتة يتحركوا مع الدوسة، والحفظ يأكد بعدها */
    if(select) select.value=String(nextOpen);
    updateStoreStatusBadge();
    if(btn){ btn.classList.remove("is-flipping"); void btn.offsetWidth; btn.classList.add("is-flipping"); }
    window.renderStoreOpenToggle(true);
    try{
        await setDoc(doc(db,"settings","store"),{open:nextOpen,updatedAt:serverTimestamp()},{merge:true});
        const verify=await getDoc(doc(db,"settings","store"));
        if(!verify.exists() || verify.data().open!==nextOpen) throw new Error("الحفظ ما اتأكدش من قاعدة البيانات");
        storeSettings={...storeSettings,open:nextOpen};
        window.renderStoreOpenToggle(false);
        toast(nextOpen?"اتفتح المتجر عند العملاء 🎉":"اتقفل المتجر عند العملاء 🔴");
    }catch(err){
        console.error("Toggle store open",err);
        if(select) select.value=String(wasOpen);
        updateStoreStatusBadge();
        window.renderStoreOpenToggle(false);
        const why=String(err?.code||err?.message||err||"");
        const msg="معرفناش "+(nextOpen?"نفتح":"نقفل")+" المتجر، الحالة زي ما هي. "+(why.includes("permission")?"راجع صلاحيات Firebase.":"راجع النت وحاول تاني.")+(why?" ("+why+")":"");
        if(errBox){ errBox.textContent="⚠️ "+msg; errBox.hidden=false; }
        toast(msg,"error");
    }finally{
        setTimeout(function(){ btn?.classList.remove("is-flipping"); },900);
    }
};

/* ===== فيديو مقدمة المتجر: رفع/تبديل/حذف/افتراضي من الإدارة =====
   الفيديو بيتخزن مجزأ base64 في storeIntroVideo (نفس أسلوب تطبيق
   الامتحانات) لأن Firebase Storage مش مفعّل، والإعدادات في settings/store. */
const NOOR_INTRO_CHUNK_BYTES=450*1024;
const NOOR_INTRO_MAX_BYTES=12*1024*1024;
function renderStoreIntroAdmin(extra){
    const el=document.getElementById("introVideoStatus");if(!el)return;
    const box=document.getElementById("introVideoEnabled");if(box)box.checked=storeSettings.introVideoEnabled!==false;
    const src=String(storeSettings.introVideoSource||"default");
    el.textContent=extra||(storeSettings.introVideoEnabled===false?"فيديو المقدمة مخفي من العملاء دلوقتي":src==="none"?"مفيش فيديو مقدمة حاليًا (اتشال)":src==="custom"?("الفيديو الحالي: اللي رفعته انت"+(storeSettings.introVideoName?" ("+storeSettings.introVideoName+")":"")):"الفيديو الحالي: الافتراضي");
}
async function noorDeleteIntroVideo(videoId){
    if(!videoId)return;
    const ref=doc(db,"storeIntroVideo",String(videoId));
    const chunks=await getDocs(collection(db,"storeIntroVideo",String(videoId),"chunks"));
    for(const c of chunks.docs)await deleteDoc(c.ref);
    await deleteDoc(ref);
}
async function noorApplyIntroSettings(source,videoId,extra={}){
    const data={introVideoSource:source,introVideoId:videoId||"",introVideoUrl:"",introVideoUpdatedAt:Date.now(),updatedAt:serverTimestamp(),...extra};
    if(source!=="none")data.introVideoEnabled=document.getElementById("introVideoEnabled")?.checked!==false;
    await setDoc(doc(db,"settings","store"),data,{merge:true});
    storeSettings={...storeSettings,...data};
    renderStoreIntroAdmin();
}
window.uploadStoreIntroVideo=async function(){
    const input=document.getElementById("introVideoFile");
    const file=input?.files?.[0];
    if(!file)return toast("اختر فيديو الأول","error");
    if(!String(file.type||"").startsWith("video/")&&!/\.(mp4|webm|mov|m4v)$/i.test(file.name||""))return toast("الملف ده مش فيديو","error");
    if(file.size>NOOR_INTRO_MAX_BYTES)return toast("الفيديو أكبر من 12 ميجا، اختر فيديو أقصر أو أخف عشان يفتح بسرعة عند العملاء","error");
    const oldId=String(storeSettings.introVideoSource)==="custom"?String(storeSettings.introVideoId||""):"";
    const videoId="intro-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
    const chunkCount=Math.max(1,Math.ceil(file.size/NOOR_INTRO_CHUNK_BYTES));
    try{
        const ref=doc(db,"storeIntroVideo",videoId);
        await setDoc(ref,{fileName:String(file.name||"intro.mp4").slice(0,160),mimeType:file.type||"video/mp4",size:file.size,chunkCount,chunkBytes:NOOR_INTRO_CHUNK_BYTES,createdAt:serverTimestamp()});
        for(let i=0;i<chunkCount;i++){
            renderStoreIntroAdmin("بنرفع الفيديو… جزء "+(i+1)+" من "+chunkCount);
            const slice=file.slice(i*NOOR_INTRO_CHUNK_BYTES,Math.min(file.size,(i+1)*NOOR_INTRO_CHUNK_BYTES));
            const dataUrl=await noorBlobToDataUrl(slice);
            await setDoc(doc(db,"storeIntroVideo",videoId,"chunks",String(i)),{index:i,data:String(dataUrl).split(",")[1]||""});
        }
        await noorApplyIntroSettings("custom",videoId,{introVideoName:String(file.name||"").slice(0,160),introVideoMime:file.type||"video/mp4",introVideoSize:file.size});
        /* v386: تحقق فعلي إن الإعداد والأجزاء اتحفظوا قبل ما نقول اترفع */
        const verifySettings=await getDoc(doc(db,"settings","store"));
        const verifyChunks=await getDocs(collection(db,"storeIntroVideo",videoId,"chunks"));
        if(!verifySettings.exists()||String(verifySettings.data().introVideoId||"")!==videoId||verifyChunks.size!==chunkCount)
            throw new Error("الرفع ما اتأكدش: الإعدادات="+String(verifySettings.exists()&&verifySettings.data().introVideoId||"فاضية")+" والأجزاء="+verifyChunks.size+"/"+chunkCount);
        if(input)input.value="";
        if(oldId&&oldId!==videoId){try{await noorDeleteIntroVideo(oldId);}catch(_){}}
        toast("اترفع الفيديو وبقى مقدمة المتجر عند العملاء 🎬");
    }catch(err){
        console.error("Upload intro video",err);
        try{await noorDeleteIntroVideo(videoId);}catch(_){}
        renderStoreIntroAdmin();
        const why=String(err?.code||err?.message||err||"");
        renderStoreIntroAdmin("فشل رفع الفيديو: "+why+(String(why).includes("permission")?" — قواعد Firebase محتاجة تفعيل مجموعة storeIntroVideo (النص في docs/store-intro-video-rules.txt)":""));
        toast("تعذر رفع الفيديو: "+why,"error");
    }
};
window.previewStoreIntroVideo=async function(){
    const box=document.getElementById("introVideoPreview");if(!box)return;
    const src=String(storeSettings.introVideoSource||"default");
    if(src==="none"){box.innerHTML="مفيش فيديو مقدمة حاليًا";return;}
    if(src!=="custom"||!storeSettings.introVideoId){
        const def=activeAdminStoreId==="main"?"intro-v3.mp4":"";
        box.innerHTML=def?`<video controls playsinline preload="metadata" src="${def}" style="width:100%;max-height:320px;border-radius:14px;background:#000"></video>`:"الفيديو الحالي: الافتراضي بتاع المتجر ده";
        return;
    }
    box.textContent="بنجهّز المعاينة…";
    try{
        const snap=await getDocs(collection(db,"storeIntroVideo",String(storeSettings.introVideoId),"chunks"));
        const parts=snap.docs.map(d=>d.data()).sort((a,b)=>Number(a.index)-Number(b.index));
        if(!parts.length){box.textContent="⚠️ الفيديو المرفوع مش موجود في Firebase (مفيش أجزاء) — ارفعه تاني";return;}
        const bin=parts.map(part=>{const s=atob(String(part.data||""));const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;});
        const url=URL.createObjectURL(new Blob(bin,{type:storeSettings.introVideoMime||"video/mp4"}));
        box.innerHTML=`<video controls playsinline preload="metadata" src="${url}" style="width:100%;max-height:320px;border-radius:14px;background:#000"></video>`;
    }catch(e){box.textContent="تعذر تحميل المعاينة: "+String(e?.code||e?.message||e);}
};
window.removeStoreIntroVideo=async function(){
    if(!confirm("تشيل فيديو المقدمة من عند العملاء خالص؟"))return;
    const oldId=String(storeSettings.introVideoSource)==="custom"?String(storeSettings.introVideoId||""):"";
    try{
        await noorApplyIntroSettings("none","",{introVideoName:""});
        if(oldId){try{await noorDeleteIntroVideo(oldId);}catch(_){}}
        toast("اتشالت مقدمة المتجر");
    }catch(err){console.error(err);toast("تعذر شيل المقدمة. راجع صلاحيات Firebase","error");}
};
window.restoreStoreIntroVideo=async function(){
    const oldId=String(storeSettings.introVideoSource)==="custom"?String(storeSettings.introVideoId||""):"";
    try{
        await noorApplyIntroSettings("default","",{introVideoName:""});
        if(oldId){try{await noorDeleteIntroVideo(oldId);}catch(_){}}
        toast("رجع فيديو المقدمة الافتراضي");
    }catch(err){console.error(err);toast("تعذر رجوع الافتراضي. راجع صلاحيات Firebase","error");}
};
document.getElementById("introVideoEnabled")?.addEventListener("change",async e=>{
    try{
        const data={introVideoEnabled:e.target.checked===true,introVideoUpdatedAt:Date.now(),updatedAt:serverTimestamp()};
        await setDoc(doc(db,"settings","store"),data,{merge:true});
        storeSettings={...storeSettings,...data};renderStoreIntroAdmin();
        toast(data.introVideoEnabled?"المقدمة هتظهر للعملاء":"المقدمة اتخفت من العملاء");
    }catch(err){console.error(err);e.target.checked=!e.target.checked;toast("تعذر حفظ إعداد المقدمة","error");}
});
document.getElementById("storeLogoFile")?.addEventListener("change",e=>{
    const file=e.target.files[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=ev=>{ storeSettings.logo=ev.target.result; renderStoreLogoPreview(storeSettings.logo); };
    reader.readAsDataURL(file);
});

document.getElementById("storeOpen")?.addEventListener("change",function(){ updateStoreStatusBadge(); if(window.renderStoreOpenToggle) window.renderStoreOpenToggle(); });

if(window.renderStoreOpenToggle) window.renderStoreOpenToggle();
document.getElementById("storeSettingsForm")?.addEventListener("submit",async e=>{
    e.preventDefault();
    /* v424: الحفظ قبل نجاح التحميل كان بيكتب افتراضيات فاضية فوق الإعدادات الحقيقية */
    if(!window.__noorSettingsLoaded){ toast("استنى تحميل الإعدادات الأول، أو افتح الصفحة تاني","error"); return; }
    try{
        if(document.getElementById("wheelEnabled").value==="true"){
            const wheelErr=noorWheelPrizesError();
            if(wheelErr){ noorInlineError("storeSettingsForm",wheelErr); document.getElementById("wheelPrizes")?.focus(); return; }
        }
        const data={
            open:document.getElementById("storeOpen").value === "true",
            name:document.getElementById("storeName").value.trim() || "متجر النور",
            subtitle:document.getElementById("storeSubtitle").value.trim() || "أدوات منزلية فاخرة",
            logo:storeSettings.logo || "",
            verifiedBadge:document.getElementById("storeVerified").checked,
            /* adminPageProtection اتشال من مستند الإعدادات العام: مكانه adminConfig (أدمن فقط) */
            showClosedMessage:document.getElementById("showClosedMessage").checked,
            closedMessage:document.getElementById("closedMessage").value.trim(),
            whatsapp:document.getElementById("storeWhatsapp").value.trim(),
            facebook:document.getElementById("storeFacebook").value.trim(),
            shippingFee:document.getElementById("storeShippingFee").value.trim()===""?null:Math.max(0,Number(document.getElementById("storeShippingFee").value)||0),
            freeShippingThreshold:Math.max(0,Number(document.getElementById("storeFreeShippingThreshold").value)||0),
            shippingPolicy:document.getElementById("storeShippingPolicy").value.trim(),
            returnPolicy:document.getElementById("storeReturnPolicy").value.trim(),
            faqText:document.getElementById("storeFaqText").value.trim(),
            seasonTheme:["normal","ramadan","eid"].includes(document.getElementById("storeSeasonTheme").value)?document.getElementById("storeSeasonTheme").value:"normal",
            musicUrl:document.getElementById("storeMusicUrl").value.trim(),
            publicChatEnabled:document.getElementById("storePublicChatEnabled").value==="true",
            wheelEnabled:document.getElementById("wheelEnabled").value==="true",
            wheelRegistrationOpen:document.getElementById("wheelEnabled").value==="true",
            wheelShowNames:document.getElementById("wheelShowNames").value==="true",
            wheelMaxEntries:Math.max(0,Number(document.getElementById("wheelMaxEntries").value)||0),
            wheelEndsAt:document.getElementById("wheelEndsAt").value?new Date(document.getElementById("wheelEndsAt").value).getTime():null,
            wheelPrizes:parseWheelPrizes(),
            wheelGiftImage:storeSettings.wheelGiftImage||"",
            updatedAt:serverTimestamp()
        };
        await setDoc(doc(db,"settings","store"),data,{merge:true});
        storeSettings={...storeSettings,...data};
        updateStoreStatusBadge();
        toast(data.open ? "تم فتح المتجر ونشر الإعدادات ✅" : "تم إغلاق المتجر 🔴");
    }catch(err){ console.error(err); toast(err?.message||"تعذر حفظ إعدادات المتجر","error"); }
});

/* إعدادات عجلة الحظ */
function parseWheelPrizes(){
    const rows=String(document.getElementById("wheelPrizes")?.value||"").split(/\r?\n/).map(line=>{
        const parts=line.split("|");const name=(parts[0]||"").trim();const weight=Math.max(0.01,Number((parts[1]||"1").trim())||1);
        return name?{name:name.slice(0,50),weight}:null;
    }).filter(Boolean);
    return rows;
}
function noorWheelPrizesError(){
    try{
        const raw=String(document.getElementById("wheelPrizes")?.value||"");
        const any=raw.split(/\r?\n/).some(l=>l.split("|")[0].trim());
        return any?"":"اكتب جائزة واحدة على الأقل في خانة الجوائز";
    }catch(_){ return ""; }
}
function renderWheelGiftImagePreview(src){
    const el=document.getElementById("wheelGiftImagePreview");if(!el)return;
    el.innerHTML=src?`<img src="${escapeHTML(src)}" style="max-width:150px;max-height:100px;object-fit:contain;border-radius:10px">`:"لا توجد صورة هدية";
}
document.getElementById("wheelGiftImageFile")?.addEventListener("change",e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(file.size>900*1024){toast("اختر صورة أصغر من 900 كيلوبايت","error");e.target.value="";return;}
    const reader=new FileReader();reader.onload=ev=>{storeSettings.wheelGiftImage=String(ev.target.result||"");renderWheelGiftImagePreview(storeSettings.wheelGiftImage);};reader.readAsDataURL(file);
});
async function saveWheelSettingsOnly(){
    try{
        if(document.getElementById("wheelEnabled").value==="true"){
            const wheelErr=noorWheelPrizesError();
            if(wheelErr){ toast(wheelErr,"error"); document.getElementById("wheelPrizes")?.focus(); return; }
        }
        const data={wheelEnabled:document.getElementById("wheelEnabled").value==="true",wheelRegistrationOpen:document.getElementById("wheelEnabled").value==="true",wheelShowNames:document.getElementById("wheelShowNames").value==="true",wheelMaxEntries:Math.max(0,Number(document.getElementById("wheelMaxEntries").value)||0),wheelEndsAt:document.getElementById("wheelEndsAt").value?new Date(document.getElementById("wheelEndsAt").value).getTime():null,wheelPrizes:parseWheelPrizes(),wheelGiftImage:storeSettings.wheelGiftImage||"",updatedAt:serverTimestamp()};
        await setDoc(doc(db,"settings","store"),data,{merge:true});const verify=await getDoc(doc(db,"settings","store"));if(!verify.exists()||verify.data().wheelEnabled!==data.wheelEnabled)throw new Error("الحفظ ما اتأكدش");storeSettings={...storeSettings,...data};toast(data.wheelEnabled?"تم حفظ إعدادات عجلة الحظ وهي ظاهرة في المتجر":"تم حفظ إعدادات عجلة الحظ وهي مخفية من المتجر");
    }catch(e){console.error(e);toast("تعذر حفظ إعدادات العجلة","error");}
}
window.saveWheelSettingsOnly=saveWheelSettingsOnly;
/* v388: تغيير إظهار/إخفاء العجلة يتحفظ فورًا ويتأكد منه، من غير ما يستنى زرار الحفظ */
document.getElementById("wheelEnabled")?.addEventListener("change",async e=>{
    const wanted=e.target.value==="true";
    try{
        const data={wheelEnabled:wanted,wheelRegistrationOpen:wanted,updatedAt:serverTimestamp()};
        await setDoc(doc(db,"settings","store"),data,{merge:true});
        const verify=await getDoc(doc(db,"settings","store"));
        if(!verify.exists()||verify.data().wheelEnabled!==wanted)throw new Error("الحفظ ما اتأكدش");
        storeSettings={...storeSettings,...data};
        toast(wanted?"عجلة الحظ ظهرت في المتجر":"عجلة الحظ اتخفت من المتجر");
    }catch(err){console.error(err);e.target.value=String(!wanted);toast("تعذر حفظ ظهور العجلة: "+String(err?.code||err?.message||err),"error");}
});
function renderWheelAdminCount(){
    const el=document.getElementById("wheelAdminCount");if(el)el.textContent=String(storeSettings.wheelEntriesCount||0);
    const result=document.getElementById("wheelAdminResult");if(result&&storeSettings.wheelWinner)result.textContent=`الفائز: ${storeSettings.wheelWinner.name||"مشارك"} — ${storeSettings.wheelWinner.prize||""}`;
}
function drawAdminWheel(){
    const canvas=document.getElementById("wheelAdminCanvas");if(!canvas)return;
    const ctx=canvas.getContext("2d"),prizes=parseWheelPrizes(),total=prizes.reduce((n,p)=>n+p.weight,0);
    const colors=["#f97316","#f59e0b","#2563eb","#16a34a","#9333ea","#db2777","#0d9488","#b45309"];
    let angle=-Math.PI/2;ctx.clearRect(0,0,620,620);
    prizes.forEach((p,i)=>{const span=Math.PI*2*p.weight/total;ctx.beginPath();ctx.moveTo(310,310);ctx.arc(310,310,292,angle,angle+span);ctx.closePath();ctx.fillStyle=colors[i%colors.length];ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=5;ctx.stroke();if(document.getElementById("wheelShowNames")?.value!=="false"){ctx.save();ctx.translate(310,310);ctx.rotate(angle+span/2);ctx.textAlign="right";ctx.fillStyle="#fff";ctx.font="bold 22px Cairo";ctx.shadowColor="#000";ctx.shadowBlur=4;ctx.fillText(String(p.name).slice(0,18),270,8);ctx.restore();}angle+=span;});
    ctx.beginPath();ctx.arc(310,310,52,0,Math.PI*2);ctx.fillStyle="#111827";ctx.fill();ctx.strokeStyle="#fbbf24";ctx.lineWidth=8;ctx.stroke();
}
document.getElementById("wheelPrizes")?.addEventListener("input",drawAdminWheel);
document.getElementById("wheelShowNames")?.addEventListener("change",drawAdminWheel);
window.resetWheelEntries=async function(){
    if(!confirm("سيتم حذف قائمة المشاركين وبدء سحب جديد. هل تريد المتابعة؟"))return;
    try{
        const snap=await getDocs(collection(db,"wheelEntries"));const batch=writeBatch(db);
        snap.docs.forEach(d=>batch.delete(d.ref));
        batch.set(doc(db,"settings","store"),{wheelEntriesCount:0,wheelWinner:null,wheelWinnerAt:null,wheelRegistrationOpen:true},{merge:true});
        await batch.commit();storeSettings.wheelEntriesCount=0;storeSettings.wheelWinner=null;renderWheelAdminCount();toast("تم تصفير المشاركين");
    }catch(e){console.error(e);toast("تعذر تصفير المشاركين","error");}
};
function noorWheelPrizeAmount(prizeName){
    const raw=String(prizeName||'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    if(!/(بطاقة\s*هدايا|رصيد|هدايا|جائزة\s*مالية|كاش)/.test(raw)) return 0;
    const words={'ألف':1000,'الف':1000,'خمسمية':500,'خمسمائة':500,'ميتين':200,'مئتين':200,'مية':100,'مائة':100};
    for(const word of Object.keys(words)){ if(raw.includes(word)) return words[word]; }
    const match=raw.match(/(\d+(?:\.\d+)?)\s*(?:جنيه|ج\.م|ج(?![\w]))/);
    return match?Math.round((Number(match[1])||0)*100)/100:0;
}
async function noorCreditWheelPrize(winner,prizeName,stamp){
    const amount=noorWheelPrizeAmount(prizeName);
    const customerId=winner&&(winner.customerId||winner.id);
    if(!(amount>0)||!customerId) return 0;
    const customerRef=doc(db,'customers',String(customerId));
    const historyRef=doc(db,'customers',String(customerId),'walletHistory','wheel_'+String(stamp));
    const notificationRef=doc(collection(db,'notifications'));
    let credited=0;
    await runTransaction(db,async tx=>{
        const historySnap=await tx.get(historyRef);
        if(historySnap.exists()){ credited=Number(historySnap.data().amount)||amount; return; }
        const snap=await tx.get(customerRef);
        if(!snap.exists()) throw new Error('WHEEL_WINNER_NOT_FOUND');
        const oldBalance=Math.max(0,Number(snap.data().walletBalance)||0);
        const newBalance=Math.round((oldBalance+amount)*100)/100;
        credited=amount;
        tx.update(customerRef,{walletBalance:newBalance,walletUpdatedAt:serverTimestamp()});
        tx.set(historyRef,{amount,oldBalance,newBalance,reason:'جائزة سحب: '+String(prizeName||'بطاقة هدايا'),source:'wheel_prize',createdAt:serverTimestamp()});
        tx.set(notificationRef,{target:'customer',targetId:String(customerId),title:'مبروك 🎉 كسبت في السحب',message:`تمت إضافة ${money(amount)} إلى رصيد حسابك من جائزة السحب: ${prizeName}. رصيدك الحالي ${money(newBalance)}.`,type:'wallet',createdAt:serverTimestamp()});
    });
    if(credited>0) noorInstantNotify('notification',notificationRef.id);
    const c=(customers||[]).find(x=>String(x.id)===String(customerId));
    if(c) c.walletBalance=Math.max(0,Number(c.walletBalance)||0)+credited;
    return credited;
}
window.adminSpinWheel=async function(){
    const btn=document.querySelector('[onclick="adminSpinWheel()"]');if(btn)btn.disabled=true;
    try{
        const snap=await getDocs(collection(db,"wheelEntries"));const entries=snap.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.active!==false);
        if(!entries.length){toast("لا يوجد مشاركون حتى الآن","error");return;}
        const prizes=parseWheelPrizes(),total=prizes.reduce((n,p)=>n+p.weight,0);
        if(!prizes.length||!(total>0)){toast("اكتب جائزة واحدة على الأقل في إعدادات العجلة قبل السحب","error");return;}let roll=Math.random()*total,prizeIndex=0;
        for(let i=0;i<prizes.length;i++){roll-=prizes[i].weight;if(roll<=0){prizeIndex=i;break;}}
        const prize=prizes[prizeIndex],winner=entries[Math.floor(Math.random()*entries.length)];
        let before=0;for(let i=0;i<prizeIndex;i++)before+=prizes[i].weight;
        const mid=(before+prize.weight/2)/total*360,target=(360-(mid%360)+360)%360;
        const canvas=document.getElementById("wheelAdminCanvas");
        if(canvas){canvas.style.transform="rotate(0deg)";void canvas.offsetWidth;canvas.style.transform=`rotate(${360*7+target}deg)`;}
        const result={name:winner.name||"مشارك",customerId:winner.customerId||winner.id,prize:prize.name,entryId:winner.id};
        await new Promise(resolve=>setTimeout(resolve,5100));
        const stamp=Date.now();
        try{ result.walletCredited=await noorCreditWheelPrize(winner,prize.name,stamp); }
        catch(creditError){ console.error('Wheel prize credit:',creditError); result.walletCredited=0; result.walletCreditError=true; }
        await setDoc(doc(db,"settings","store"),{wheelWinner:result,wheelWinnerAt:stamp,wheelRegistrationOpen:false,updatedAt:serverTimestamp()},{merge:true});
        storeSettings={...storeSettings,wheelWinner:result,wheelRegistrationOpen:false};renderWheelAdminCount();
        toast(result.walletCredited>0?`تم اختيار ${result.name} — ${result.prize}، واتضاف ${money(result.walletCredited)} لرصيد حسابه`:result.walletCreditError?`تم اختيار ${result.name} — ${result.prize}، لكن تعذر إضافة الرصيد تلقائيًا. ضيفه يدويًا من ملف العميل.`:`تم اختيار ${result.name} — ${result.prize}`);
    }catch(e){console.error(e);toast("تعذر إجراء السحب. راجع صلاحيات Firebase","error");}
    finally{if(btn)btn.disabled=false;}
};

/* إعدادات المتجر تُحمّل عند فتح قسم الإعدادات فقط. */

/* ================= STATS ================= */

function updateStats(){

    document.getElementById(
        "statProducts"
    ).textContent =
        productsLoaded ? products.length : ((window.__noorOverviewCounts && typeof window.__noorOverviewCounts.products === 'number') ? window.__noorOverviewCounts.products : "—");

    document.getElementById(
        "statOrders"
    ).textContent =
        ordersLoaded ? orders.length : "—";

    document.getElementById(
        "statCustomers"
    ).textContent =
        customersLoaded ? customers.length : ((window.__noorOverviewCounts && typeof window.__noorOverviewCounts.customers === 'number') ? window.__noorOverviewCounts.customers : "—");

    const sales =
        orders
        .filter(
            o=>o.status!=="cancelled"
        )
        .reduce(
            (sum,o)=>
                sum + Number(o.total || 0),
            0
        );

    document.getElementById(
        "statSales"
    ).textContent =
        ordersLoaded ? money(sales) : "—";

    document.getElementById(
        "ordersBadge"
    ).textContent =
        ordersLoaded ? orders.filter(
            o=>o.status==="new"
        ).length : "—";

}


function renderDashboardOrders(){

    const container =
        document.getElementById(
            "dashboardOrders"
        );

    if(!ordersLoaded){
        container.textContent="جاري تحميل الطلبات…";
        return;
    }
    const list =
        orders.slice(0,5);

    if(!list.length){

        container.innerHTML =
            "لا توجد طلبات حتى الآن.";

        return;

    }

    container.innerHTML =
        list.map(order=>`

            <div
                style="
                    padding:12px 0;
                    border-bottom:1px solid var(--border);
                    display:flex;
                    justify-content:space-between;
                    gap:10px;
                ">

                <div>

                    <strong
                        style="
                            display:block;
                            font-size:12px;
                        ">

                        ${escapeHTML(
                            order.customerName ||
                            "عميل"
                        )}

                    </strong>

                    <small
                        style="
                            color:#64748b;
                            font-size:9px;
                        ">

                        ${formatDate(
                            order.createdAt
                        )}

                    </small>

                </div>

                <strong>
                    ${money(order.total)}
                </strong>

            </div>

        `)
        .join("");

}


function renderDashboardCustomers(){

    const container =
        document.getElementById(
            "dashboardCustomers"
        );
    if(!customersLoaded){if(container)container.textContent="جاري تحميل العملاء…";return;}

    const list =
        customers.slice(0,5);

    if(!list.length){

        container.innerHTML =
            "لا يوجد عملاء حتى الآن.";

        return;

    }

    container.innerHTML =
        list.map(c=>`

            <div
                style="
                    display:flex;
                    align-items:center;
                    gap:10px;
                    padding:10px 0;
                    border-bottom:1px solid var(--border);
                ">

                <div class="customer-avatar">

                    <i class="fa-solid fa-user"></i>

                </div>

                <div>

                    <strong
                        style="
                            display:block;
                            font-size:12px;
                        ">

                        ${escapeHTML(
                            c.name || "عميل"
                        )}

                    </strong>

                    <small
                        style="
                            color:#64748b;
                            font-size:9px;
                        ">

                        ${formatDate(
                            c.lastSeen
                        )}

                    </small>

                </div>

            </div>

        `)
        .join("");

}




/* ================= ENHANCED DASHBOARD WIDGETS ================= */
function renderLowStockAlerts(){
    const container = document.getElementById("lowStockAlerts");
    if(!container) return;
    const inventoryCount = document.getElementById("inventorySummary");
    const low = products.filter(product=>Number(product.stock || 0) <= 5)
        .sort((a,b)=>Number(a.stock || 0)-Number(b.stock || 0));
    if(inventoryCount){
        const out = products.filter(product=>Number(product.stock || 0) <= 0).length;
        inventoryCount.textContent = `إجمالي المنتجات ${products.length} · مخزون منخفض ${low.length} · نفد ${out}`;
    }
    if(!products.length){
        container.innerHTML='<div class="chart-placeholder">لم يتم تحميل المنتجات بعد.</div>';
        return;
    }
    if(!low.length){
        container.innerHTML='<div class="chart-placeholder"><div><i class="fa-solid fa-circle-check" style="font-size:28px;color:var(--green);display:block;margin-bottom:9px"></i>المخزون جيد حاليًا، لا توجد منتجات منخفضة الكمية.</div></div>';
        return;
    }
    container.innerHTML = low.slice(0,7).map(product=>{
        const stock = Number(product.stock || 0);
        const imageValue = String(product.image || "");
        const safeImage = imageValue.startsWith("https://") || imageValue.startsWith("http://") || imageValue.startsWith("data:image/") ? imageValue : "";
        return `<div class="stock-alert-item">
            <div class="stock-alert-name">
                ${safeImage ? `<img loading="lazy" src="${escapeHTML(safeImage)}" alt="">` : `<div class="customer-avatar"><i class="fa-solid fa-box"></i></div>`}
                <div><strong>${escapeHTML(product.name || "منتج بدون اسم")}</strong><small>${escapeHTML(product.category || "بدون قسم")}</small></div>
            </div>
            <span class="stock-pill ${stock <= 0 ? "empty" : ""}">${stock <= 0 ? "نفد" : `${stock} قطعة`}</span>
        </div>`;
    }).join("") + (low.length > 7 ? `<button class="btn btn-secondary btn-sm" style="width:100%;margin-top:12px" onclick="showPage('products')">عرض ${low.length-7} منتجات أخرى</button>` : "");
}

function renderMonthlySalesChart(){
    const container = document.getElementById("monthlySalesChart");
    if(!container) return;
    const now = new Date();
    const months = [];
    for(let offset=5; offset>=0; offset--){
        const date = new Date(now.getFullYear(), now.getMonth()-offset, 1);
        months.push({year:date.getFullYear(), month:date.getMonth(), label:date.toLocaleDateString("ar-EG",{month:"short"}), total:0});
    }
    orders.forEach(order=>{
        if(order.status === "cancelled") return;
        const time = getTime(order.createdAt);
        if(!time) return;
        const date = new Date(time);
        const found = months.find(item=>item.year===date.getFullYear() && item.month===date.getMonth());
        if(found) found.total += Number(order.total || 0);
    });
    const max = Math.max(1, ...months.map(item=>item.total));
    const sum = months.reduce((total,item)=>total+item.total,0);
    container.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;flex-wrap:wrap"><span style="color:var(--muted);font-size:11px">إجمالي الفترة</span><strong style="font-size:18px">${money(sum)}</strong></div>
        <div class="chart-bars">${months.map(item=>{
            const height = item.total > 0 ? Math.max(5, Math.round(item.total/max*100)) : 2;
            return `<div class="chart-column" title="${escapeHTML(item.label)}: ${escapeHTML(money(item.total))}"><div class="chart-value">${item.total > 0 ? escapeHTML(item.total.toLocaleString("ar-EG",{notation:"compact",maximumFractionDigits:1})) : "—"}</div><div class="chart-track"><div class="chart-bar" style="height:${height}%" aria-label="${escapeHTML(item.label)} ${escapeHTML(money(item.total))}"></div></div><div class="chart-month">${escapeHTML(item.label)}</div></div>`;
        }).join("")}</div>`;
}

window.resetOrderFilters = function(){
    ["orderSearch","orderStatusFilter","orderDateFrom","orderDateTo"].forEach(id=>{
        const field=document.getElementById(id);
        if(field) field.value = id === "orderStatusFilter" ? "all" : "";
    });
    renderOrders();
};

function downloadCSV(rows, filename){
    const csv = "\uFEFF" + rows.map(row=>row.map(value=>`"${String(value ?? "").replace(/"/g,'""')}"`).join(",")).join("\r\n");
    const blob = new Blob([csv],{type:"text/csv;charset=utf-8;"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href=url; link.download=filename;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
}

window.exportOrdersCSV = function(){
    const search=(document.getElementById("orderSearch")?.value||"").trim().toLowerCase();
    const statusFilter=document.getElementById("orderStatusFilter")?.value||"all";
    const fromValue=document.getElementById("orderDateFrom")?.value||"";
    const toValue=document.getElementById("orderDateTo")?.value||"";
    const from=fromValue?new Date(`${fromValue}T00:00:00`).getTime():null;
    const to=toValue?new Date(`${toValue}T23:59:59.999`).getTime():null;
    const list=orders.filter(order=>{
        const searchable=[order.customerName,order.customerPhone,order.phone,order.id].map(v=>String(v||"").toLowerCase()).join(" ");
        const t=getTime(order.createdAt);
        return searchable.includes(search) && (statusFilter==="all"||(order.status||"new")===statusFilter) && (from===null||(t>0&&t>=from)) && (to===null||(t>0&&t<=to));
    });
    const rows=[["رقم الطلب","اسم العميل","الهاتف","المنتجات","الإجمالي (جنيه)","الحالة","كود الخصم","تاريخ الطلب"]];
    list.forEach(order=>rows.push([order.id,order.customerName||"",order.customerPhone||order.phone||"",Array.isArray(order.items)?order.items.map(item=>`${item.name||"منتج"} × ${item.quantity||1}${item.color?" ["+item.color+"]":""}${item.size?" ["+item.size+"]":""}`).join(" | "):"",Number(order.total||0),getStatusText(order.status||"new"),order.coupon||"",formatDate(order.createdAt)]));
    downloadCSV(rows,`noor-orders-${new Date().toISOString().slice(0,10)}.csv`);
    toast(`تم تصدير ${list.length} طلب إلى CSV`);
};

window.exportProductsCSV = function(){
    const search=(document.getElementById("productSearch")?.value||"").trim().toLowerCase();
    const list=products.filter(product=>`${product.name||""} ${product.category||""} ${product.badge||""}`.toLowerCase().includes(search));
    const rows=[["معرف المنتج","اسم المنتج","القسم","السعر","السعر السابق","المخزون","الحالة"]];
    list.forEach(product=>{const stock=Number(product.stock||0);rows.push([product.id,product.name||"",product.category||"",Number(product.price||0),Number(product.oldPrice||0),stock,stock<=0?"نفد المخزون":stock<=5?"مخزون منخفض":"متاح"]);});
    downloadCSV(rows,`noor-products-${new Date().toISOString().slice(0,10)}.csv`);
    toast(`تم تصدير ${list.length} منتج إلى CSV`);
};


/* ================= INSTALLMENT REQUESTS ================= */
function subscribeInstallmentRequests(){
    onSnapshot(collection(db,"installmentRequests"), snapshot=>{
        installmentRequests=snapshot.docs.map(d=>({id:d.id,...d.data()}));
        installmentRequests.sort((a,b)=>getTime(b.createdAt)-getTime(a.createdAt));
        renderInstallmentRequests();
    }, error=>{
        console.error("Installment requests listener:",error);
        const el=document.getElementById("installmentRequestsList");
        if(el) el.innerHTML='<div class="chart-placeholder">تعذر تحميل طلبات التقسيط. راجع صلاحيات Firebase.</div>';
        toast("تعذر تحميل طلبات التقسيط. راجع صلاحيات Firebase.","error");
    });
}

function renderInstallmentRequests(){
    const container=document.getElementById("installmentRequestsList");
    if(!container) return;
    const pending=installmentRequests.filter(r=>r.status==="pending").length;
    const badge=document.getElementById("installmentsBadge");
    const summary=document.getElementById("installmentsPendingSummary");
    if(badge) badge.textContent=String(pending);
    if(summary) summary.textContent=`${pending} طلب بانتظار المراجعة`;
    if(!installmentRequests.length){container.innerHTML='<div class="empty"><i class="fa-solid fa-calendar-check"></i><p>لا توجد طلبات تقسيط حتى الآن.</p></div>';return;}
    const statusInfo={pending:{label:"بانتظار الموافقة",className:"orange"},approved:{label:"تمت الموافقة — بانتظار إكمال الشراء",className:"green"},rejected:{label:"مرفوض",className:"red"},converted:{label:"تم إنشاء الطلب",className:"blue"}};
    container.innerHTML=installmentRequests.map(r=>{
        const info=statusInfo[r.status]||{label:r.status||"غير معروف",className:"orange"};
        const items=Array.isArray(r.items)?r.items.map(item=>`${escapeHTML(item.name||"منتج")} × ${Number(item.quantity||1)} (${money(item.price||0)})${item.color?` · اللون: ${escapeHTML(item.color)}`:""}${item.size?` · المقاس: ${escapeHTML(item.size)}`:""}`).join("<br>"):"-";
        const months=Number(r.months)===2?2:1;
        const actions=r.status==="pending"?`<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn btn-success" onclick="reviewInstallmentRequest('${r.id}','approved')"><i class="fa-solid fa-check"></i> موافقة</button><button class="btn btn-danger" onclick="reviewInstallmentRequest('${r.id}','rejected')"><i class="fa-solid fa-xmark"></i> رفض</button><button class="btn btn-secondary" onclick="openCustomerChatFromQuote('${String(r.customerId||"").replace(/'/g,"&#39;")}')"><i class="fa-solid fa-comments"></i> محادثة العميل</button></div>`:r.status==="approved"?`<div style="margin-top:10px;color:var(--green);font-size:12px">تمت الموافقة. بانتظار عودة العميل للسلة لإكمال الشراء.</div>`:r.status==="converted"?`<div style="margin-top:10px;color:#93c5fd;font-size:12px">رقم الطلب الناتج: ${escapeHTML(r.orderId||"-")}</div>`:"";
        return `<article class="panel" style="margin:0 0 14px;border-color:${r.status==="pending"?"rgba(249,115,22,.38)":"var(--border)"}"><div class="panel-body"><div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap"><div style="min-width:200px;flex:1"><h3 style="font-size:15px;margin:0 0 7px">${escapeHTML(r.customerName||"عميل")}</h3><div style="font-size:12px;color:var(--muted);line-height:1.9">الهاتف: ${escapeHTML(r.customerPhone||"-")}<br>العنوان: ${escapeHTML(r.customerAddress||"-")}<br>تاريخ الطلب: ${escapeHTML(formatDate(r.createdAt))}</div></div><span class="status ${info.className}">${info.label}</span></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin:14px 0"><div style="padding:12px;border-radius:12px;background:rgba(148,163,184,.07)"><small style="color:var(--muted)">إجمالي السلة</small><div style="font-weight:900;font-size:16px">${money(r.total||0)}</div></div><div style="padding:12px;border-radius:12px;background:rgba(34,197,94,.07)"><small style="color:var(--muted)">مدة التقسيط</small><div style="font-weight:900;font-size:16px">${months===1?"شهر واحد":"شهران"}</div></div><div style="padding:12px;border-radius:12px;background:rgba(34,197,94,.07)"><small style="color:var(--muted)">القسط الشهري المبدئي</small><div style="font-weight:900;font-size:16px;color:#86efac">${money(r.monthlyAmount||((Number(r.total)||0)/months))}</div></div></div><div style="font-size:12px;line-height:1.9;padding:12px;border-radius:12px;background:rgba(148,163,184,.05)"><strong>المنتجات المطلوبة</strong><div style="margin-top:6px">${items}</div>${Number(r.discount||0)>0?`<div style="margin-top:7px">الخصم: ${money(r.discount)}</div>`:""}${r.coupon?`<div>كود الخصم: ${escapeHTML(r.coupon)}</div>`:""}</div>${actions}</div></article>`;
    }).join("");
}

window.reviewInstallmentRequest=async function(id,decision){
    if(!["approved","rejected"].includes(decision)) return;
    const request=installmentRequests.find(r=>r.id===id);
    if(!request){toast("طلب التقسيط غير موجود","error");return;}
    if(request.status!=="pending"){toast("تمت مراجعة هذا الطلب بالفعل","error");return;}
    const action=decision==="approved"?"الموافقة على التقسيط":"رفض طلب التقسيط";
    if(!window.confirm(`هل تريد ${action} للعميل ${request.customerName||""}؟`)) return;
    try{
        await updateDoc(doc(db,"installmentRequests",id),{status:decision,reviewedAt:serverTimestamp(),updatedAt:serverTimestamp(),reviewedBy:"admin"});
        const months=Number(request.months)===2?2:1;
        const text=decision==="approved"
            ?`تمت الموافقة على طلب تقسيط سلتك لمدة ${months===1?"شهر واحد":"شهرين"} بقسط مبدئي ${money(request.monthlyAmount||((Number(request.total)||0)/months))} شهريًا. ارجع إلى السلة بنفس المنتجات واضغط إتمام الطلب. الموافقة على التقسيط لا تنشئ الطلب النهائي تلقائيًا.`
            :"نعتذر، لم تتم الموافقة على طلب التقسيط. يمكنك التواصل مع الإدارة أو اختيار الدفع الكامل من السلة.";
        try{
            const __n3=await addDoc(collection(db,"notifications"),{target:"customer",targetId:request.customerId,customerId:request.customerId,title:decision==="approved"?"تمت الموافقة على طلب التقسيط":"تحديث طلب التقسيط",message:text,type:"installment",read:false,readByCustomer:false,createdBy:"admin",installmentRequestId:id,createdAt:serverTimestamp()});noorInstantNotify("notification",__n3.id);
            toast(decision==="approved"?"تمت الموافقة وإشعار العميل":"تم رفض الطلب وإشعار العميل");
        }catch(notificationError){
            console.error("Installment decision saved but notification failed:",notificationError);
            toast(decision==="approved"?"تم حفظ الموافقة، لكن تعذر إرسال إشعار العميل":"تم حفظ الرفض، لكن تعذر إرسال إشعار العميل","error");
        }
    }catch(error){
        console.error("Review installment request:",error);
        toast("تعذر حفظ قرار التقسيط. راجع اتصال وصلاحيات Firebase.","error");
    }
};

/* ================= PUBLIC LIVE CHAT ================= */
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

function publicChatAdminTime(value){try{return value?.toDate?value.toDate().toLocaleString("ar-EG",{dateStyle:"short",timeStyle:"short"}):"";}catch(e){return "";}}
function setPublicChatAdminState(enabled){
    publicChatAdminEnabled=enabled!==false;
    const badge=document.getElementById("publicChatAdminBadge");
    const button=document.getElementById("publicChatAdminToggle");
    const hint=document.getElementById("publicChatAdminHint");
    const input=document.getElementById("adminPublicChatInput");
    if(badge){badge.className="status "+(publicChatAdminEnabled?"green":"red");badge.textContent=publicChatAdminEnabled?"مفتوحة":"متوقفة";}
    if(button){button.className="btn "+(publicChatAdminEnabled?"btn-danger":"btn-success");button.textContent=publicChatAdminEnabled?"إيقاف المحادثة العامة":"تشغيل المحادثة العامة";}
    if(hint)hint.textContent=publicChatAdminEnabled?"المحادثة العامة مفعّلة ويمكن للعملاء القراءة والكتابة.":"المحادثة العامة متوقفة للعملاء. الرسائل السابقة محفوظة.";
    if(input)input.placeholder=publicChatAdminEnabled?"اكتب رسالة تظهر لكل العملاء...":"المحادثة متوقفة؛ شغّلها لإرسال رسالة عامة";
    const setting=document.getElementById("storePublicChatEnabled");if(setting)setting.value=String(publicChatAdminEnabled);
}
/* v386: زر إيقاف/تشغيل المحادثة العامة كان بينادي دالة مش موجودة */
window.togglePublicChatFromAdmin=async function(){
    const next=!publicChatAdminEnabled;
    try{
        await setDoc(doc(db,"settings","store"),{publicChatEnabled:next,updatedAt:serverTimestamp()},{merge:true});
        setPublicChatAdminState(next);
        toast(next?"اتشغّلت المحادثة العامة":"اتوقفت المحادثة العامة");
    }catch(e){console.error(e);toast("تعذر تغيير حالة المحادثة العامة: "+String(e?.code||e?.message||e),"error");}
};
/* v367: كان فيه تعريفان لـinitPublicChatAdmin؛ التعيين القديم كان بيغطي
   تعريف v366 (function declaration بتترفع وبعدين التعيين يكتب فوقها)
   فإصلاح التحميل الفوري والـwatchdog عمره ما اشتغل. اتشال التعيين
   واتدمج مستمع الأعضاء الموثّقين في التعريف الوحيد تحت. */
function setPublicChatAdminBadgeStyle(style,paintOnly=true){
    publicChatAdminBadgeStyle=noorNormalizeChatBadgeStyle(style);
    const root=document.getElementById("publicChatAdminBadgePicker");
    if(root){root.querySelectorAll("[data-badge-style]").forEach(button=>button.classList.toggle("selected",button.dataset.badgeStyle===publicChatAdminBadgeStyle));}
    const hint=document.getElementById("publicChatAdminBadgePreview");
    if(hint)hint.innerHTML=noorChatBadgeMarkup(publicChatAdminBadgeStyle,"admin");
}
function renderPublicChatAdminBadgePicker(){
    const root=document.getElementById("publicChatAdminBadgePicker");if(!root)return;
    root.innerHTML=NOOR_CHAT_BADGE_STYLES.map(item=>`<button type="button" class="public-chat-badge-choice ${item.id===publicChatAdminBadgeStyle?"selected":""}" data-badge-style="${item.id}" onclick="selectPublicChatAdminBadgeStyle('${item.id}')">${noorChatBadgeMarkup(item.id,"admin")}<span>${item.label}</span></button>`).join("");
}
window.selectPublicChatAdminBadgeStyle=async function(style){
    const chosen=noorNormalizeChatBadgeStyle(style);
    const old=publicChatAdminBadgeStyle;
    setPublicChatAdminBadgeStyle(chosen);
    try{
        await setDoc(doc(db,"settings","store"),{adminVerifiedBadgeStyle:chosen,updatedAt:serverTimestamp()},{merge:true});
        toast("تم حفظ شكل شارة توثيق الإدارة");
    }catch(error){
        console.error("Save admin badge style:",error);setPublicChatAdminBadgeStyle(old);
        toast("تعذر حفظ شكل الشارة. راجع صلاحيات Firebase.","error");
    }
};
window.handlePublicChatMemberBadgeStyleChange=async function(customerId,style){
    const id=String(customerId||""),chosen=noorNormalizeChatBadgeStyle(style);
    if(!id)return;
    if(!publicChatVerifiedMembers.has(id)){
        window.__noorPublicChatBadgeDrafts.set(id,chosen);
        return;
    }
    try{
        await updateDoc(doc(db,"publicChatVerifiedMembers",id),{badgeStyle:chosen,updatedAt:serverTimestamp()});
        const old=publicChatVerifiedMembers.get(id)||{};
        publicChatVerifiedMembers.set(id,{...old,badgeStyle:chosen});
        if(window.__noorAdminPublicChatLatestMessages)renderAdminPublicChat(window.__noorAdminPublicChatLatestMessages);
        toast("تم تحديث شكل شارة العضو");
    }catch(error){console.error("Update member badge style:",error);toast("تعذر تحديث الشارة. راجع صلاحيات Firestore.","error");}
};
function renderPublicChatVerifiedMembers(){
    const el=document.getElementById("publicChatVerifiedMembers");if(!el)return;
    const q=String(document.getElementById("publicChatVerifiedSearch")?.value||"").trim().toLowerCase();
    const list=(Array.isArray(customers)?customers:[]).filter(c=>[c.name,c.phone,c.id].some(v=>String(v||"").toLowerCase().includes(q))).slice(0,80);
    if(!list.length){el.innerHTML='<div class="empty">لا يوجد عملاء مطابقون للبحث حاليًا.</div>';return;}
    el.innerHTML=list.map(c=>{
        const id=String(c.id||"");
        const verifiedData=publicChatVerifiedMembers.get(id);
        const isVerified=!!verifiedData;
        const draft=window.__noorPublicChatBadgeDrafts.get(id);
        const selectedStyle=noorNormalizeChatBadgeStyle(verifiedData?.badgeStyle||draft||"blue");
        const safeName=escapeHTML(c.name||"عميل");
        const safePhone=escapeHTML(c.phone||"بدون رقم هاتف");
        const idArg=JSON.stringify(id).replace(/</g,"\\u003c");
        const selectId="publicChatMemberBadgeStyle_"+encodeURIComponent(id);
        const selectIdArg=JSON.stringify(selectId);
        const options=NOOR_CHAT_BADGE_STYLES.map(s=>`<option value="${s.id}" ${selectedStyle===s.id?"selected":""}>${s.label}</option>`).join("");
        return `<div class="public-chat-verified-member"><div style="min-width:120px"><strong>${safeName} ${isVerified?noorChatBadgeMarkup(selectedStyle,"member","موثّق"):""}</strong><small>${safePhone}</small></div><select class="public-chat-member-style" id="${selectId}" aria-label="اختيار شارة ${safeName}" onchange='handlePublicChatMemberBadgeStyleChange(${idArg},this.value)'>${options}</select><button type="button" class="btn ${isVerified?"btn-danger":"btn-success"} btn-sm" onclick='togglePublicChatMemberVerification(${idArg},document.getElementById(${selectIdArg}).value)'>${isVerified?"إلغاء التوثيق":"منح التوثيق"}</button></div>`;
    }).join("");
}
window.renderPublicChatVerifiedMembers=renderPublicChatVerifiedMembers;
window.togglePublicChatMemberVerification=async function(customerId,badgeStyle="blue"){
    const id=String(customerId||"");
    const member=customers.find(c=>String(c.id)===id);
    if(!id||!member)return toast("تعذر العثور على العضو","error");
    const already=publicChatVerifiedMembers.has(id);
    const action=already?"إلغاء شارة التوثيق عن":"منح شارة التوثيق إلى";
    if(!confirm(`${action} ${member.name||"هذا العضو"}؟`))return;
    try{
        const ref=doc(db,"publicChatVerifiedMembers",id);
        if(already){await deleteDoc(ref);publicChatVerifiedMembers.delete(id);toast("تم إلغاء توثيق العضو");}
        else{
            const chosen=noorNormalizeChatBadgeStyle(badgeStyle||window.__noorPublicChatBadgeDrafts.get(id)||"blue");
            const data={customerId:id,customerName:String(member.name||"عضو").slice(0,80),verified:true,badgeStyle:chosen,updatedAt:serverTimestamp()};
            await setDoc(ref,data,{merge:true});publicChatVerifiedMembers.set(id,{...data,id});window.__noorPublicChatBadgeDrafts.delete(id);
            toast("تم توثيق العضو بالرمز الذي اخترته");
        }
        renderPublicChatVerifiedMembers();
        if(window.__noorAdminPublicChatLatestMessages)renderAdminPublicChat(window.__noorAdminPublicChatLatestMessages);
    }catch(error){console.error("Toggle verified member:",error);toast("تعذر تغيير شارة التوثيق. راجع صلاحيات Firestore.","error");}
};
/* v367: التعيين القديم لـrenderAdminPublicChat كان بيغطي التعريف الأغنى
   وبيستخدم profile غير معرّفة، فأول رسالة عميل ترمي ReferenceError
   جوه مستمع اللقطة والقائمة تفضل «جاري تحميل 0» من غير أي خطأ باين. */
/* v369: الدوال الأربع دي كانت مستدعاة في العرض ومش معرّفة أصلًا،
   فأول سطر في renderAdminPublicChat كان بيرمي ReferenceError والقائمة
   تفضل «جاري تحميل 0» مهما وصلت لقطات — ده سبب الصفر بعد v367. */
function v13UpdateAdminChatStats(messages){
    const rows=Array.isArray(messages)?messages:[];
    const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=String(v);};
    set("adminChatMessagesStat",rows.filter(m=>m&&m.deleted!==true).length);
    set("adminChatOnlineStat",Number(publicChatAdminOnlineCount||0));
    set("adminChatReportsStat",(Array.isArray(publicChatAdminReports)?publicChatAdminReports:[]).filter(r=>r&&r.status!=="closed").length);
    set("adminChatMembersStat",new Set(rows.map(m=>String(m?.customerId||m?.customerName||"")).filter(Boolean)).size);
}
function v13FilterAdminMessages(messages){
    const rows=Array.isArray(messages)?messages:[];
    const q=String(document.getElementById("adminPublicChatSearch")?.value||"").trim().toLowerCase();
    if(!q)return rows;
    return rows.filter(m=>[m?.text,m?.customerName,m?.senderName,m?.customerId].some(v=>String(v||"").toLowerCase().includes(q)));
}
function v13AdminChatAttachmentMarkup(attachment){
    const url=String(attachment?.url||"");
    if(!url||!/^https:\/\//i.test(url))return "";
    const name=escapeHTML(attachment?.name||"مرفق");
    if(String(attachment?.type||"").startsWith("image/"))
        return `<div class="public-chat-attachment"><a href="${escapeHTML(url)}" target="_blank" rel="noopener"><img src="${escapeHTML(url)}" alt="${name}" loading="lazy" style="max-width:220px;max-height:220px;border-radius:12px"></a></div>`;
    return `<div class="public-chat-attachment"><a href="${escapeHTML(url)}" target="_blank" rel="noopener">📎 ${name}</a></div>`;
}
function v13AdminReactionMarkup(messageId){
    const rows=(Array.isArray(publicChatAdminReactionRows)?publicChatAdminReactionRows:[]).filter(r=>String(r?.messageId||"")===String(messageId||"")&&r?.emoji);
    if(!rows.length)return "";
    const counts=new Map();
    for(const r of rows)counts.set(String(r.emoji),(counts.get(String(r.emoji))||0)+1);
    return `<div class="public-chat-reactions">${[...counts.entries()].map(([e,n])=>`<span>${escapeHTML(e)} ${n}</span>`).join(" ")}</div>`;
}
function renderAdminPublicChat(messages){
    window.__noorAdminPublicChatLatestMessages=messages;const el=document.getElementById("adminPublicChatMessages");if(!el)return;v13UpdateAdminChatStats(messages);const shown=v13FilterAdminMessages((Array.isArray(messages)?messages:[]).filter(m=>m && m.deleted!==true));
    if(!shown.length){el.innerHTML='<div class="empty">لا توجد رسائل مطابقة.</div>';return;}
    el.innerHTML=shown.map(m=>{const isAdmin=m.sender==="admin";const profile=m.customerId?publicChatAdminProfiles.get(String(m.customerId)):null;const memberBadge=publicChatVerifiedMembers.get(String(m.customerId||""));const verified=(isAdmin&&m.adminVerified===true)?noorChatBadgeMarkup(m.adminBadgeStyle||publicChatAdminBadgeStyle,"admin","إدارة موثّقة"):(memberBadge?.verified===true?noorChatBadgeMarkup(memberBadge.badgeStyle||"blue","member","موثّق"):"");const age=Date.now()-getTime(m.createdAt);const canEdit=isAdmin&&age>=0&&age<=ADMIN_PUBLIC_CHAT_EDIT_WINDOW_MS;const id=JSON.stringify(String(m.id||"")).replace(/</g,"\\u003c");const target=String(m.customerId||"");
        const replyMarkup=m.replyTo?`<div class="public-chat-reply-quote"><strong>${escapeHTML(m.replyTo.name||"عضو")}</strong>${escapeHTML(m.replyTo.text||"")}</div>`:"";
        const actions=`<div class="v13-admin-message-actions"><button onclick='setAdminPublicChatReply(${id})'>رد</button><button onclick='pinAdminPublicChatMessage(${id})'>تثبيت</button>${canEdit?`<button onclick='editAdminPublicChatMessage(${id})'>تعديل</button>`:""}<button onclick='deletePublicChatMessage(${id},this)'>حذف</button>${!isAdmin&&target?`<button onclick='adminMutePublicChatMember(${JSON.stringify(target)},10)'>كتم 10 د</button><button onclick='adminBlockPublicChatMember(${JSON.stringify(target)})'>حظر</button>`:""}</div>`;
        return `<div class="public-chat-admin-message ${isAdmin?"admin":"customer"} ${m.featured?"featured":""}" data-message-id="${escapeHTML(m.id)}"><strong>${escapeHTML(isAdmin?"إدارة متجر النور":profile?.displayName||m.customerName||"عميل")}${verified}</strong>${m.featured?'<div class="public-chat-featured-label">✦ رسالة مميزة من الإدارة</div>':""}${replyMarkup}<p>${escapeHTML(m.text||"")}${m.edited?'<small>(تم التعديل)</small>':""}</p>${v13AdminChatAttachmentMarkup(m.attachment)}<small>${escapeHTML(publicChatAdminTime(m.createdAt))}</small>${v13AdminReactionMarkup(String(m.id||""))}${actions}</div>`;
    }).join("");el.scrollTop=el.scrollHeight;
};
function clearAdminPublicChatSearch(){const i=document.getElementById("adminPublicChatSearch");if(i)i.value="";renderAdminPublicChat(window.__noorAdminPublicChatLatestMessages||[]);}window.clearAdminPublicChatSearch=clearAdminPublicChatSearch;
window.setAdminPublicChatReply=function(id){const m=(window.__noorAdminPublicChatLatestMessages||[]).find(x=>x.id===id);if(!m)return;publicChatAdminReplyTo={messageId:m.id,customerId:m.customerId||"",name:m.sender==="admin"?"إدارة متجر النور":(publicChatAdminProfiles.get(String(m.customerId||""))?.displayName||m.customerName||"عضو"),text:String(m.text||m.attachment?.name||"مرفق").slice(0,120)};const h=document.getElementById("adminPublicChatReplyHint");if(h)h.textContent=`رد على: ${publicChatAdminReplyTo.name} — ${publicChatAdminReplyTo.text}`;document.getElementById("adminPublicChatInput")?.focus();};
window.clearAdminPublicChatReply=function(){publicChatAdminReplyTo=null;const h=document.getElementById("adminPublicChatReplyHint");if(h)h.textContent="لا يوجد رد محدد";};
window.pinAdminPublicChatMessage=async function(id){const m=(window.__noorAdminPublicChatLatestMessages||[]).find(x=>x.id===id);if(!m)return toast("الرسالة غير موجودة");try{await setDoc(doc(db,"settings","store"),{publicChatPinnedMessage:{messageId:m.id,customerName:m.sender==="admin"?"الإدارة":m.customerName||"عضو",text:m.text||m.attachment?.name||"مرفق",pinnedAt:serverTimestamp()},updatedAt:serverTimestamp()},{merge:true});toast("تم تثبيت الرسالة أعلى المحادثة");}catch(e){console.error(e);toast("تعذر تثبيت الرسالة. راجع صلاحيات Firebase","error");}};
window.pinSelectedAdminPublicMessage=async function(){const m=(window.__noorAdminPublicChatLatestMessages||[]).slice(-1)[0];if(m)await pinAdminPublicChatMessage(m.id);else toast("لا توجد رسالة لتثبيتها","error");};
window.unpinAdminPublicChatMessage=async function(){try{await setDoc(doc(db,"settings","store"),{publicChatPinnedMessage:null,updatedAt:serverTimestamp()},{merge:true});toast("تم إلغاء تثبيت الرسالة");}catch(e){toast("تعذر إلغاء التثبيت","error");}};
/* v424: زرارا حذف/تعديل رسالة الشات العام كانوا بينادوا دوال مش موجودة */
window.deletePublicChatMessage=async function(id,source){if(!confirm("حذف الرسالة دي من المحادثة العامة؟"))return;try{try{window.noorDeleteFly(source);}catch(_){}await noorAdminHardOrSoftDelete(doc(db,"publicChatMessages",String(id)),"admin");toast("تم حذف الرسالة");}catch(e){console.error(e);toast(noorAdminDeleteErrorText(e),"error");}};
window.editAdminPublicChatMessage=async function(id){const m=(window.__noorAdminPublicChatLatestMessages||[]).find(x=>x.id===id);if(!m)return toast("الرسالة غير موجودة","error");const text=prompt("تعديل الرسالة:",m.text||"");if(text===null)return;const clean=text.trim().slice(0,500);if(!clean)return toast("الرسالة فاضية","error");try{await updateDoc(doc(db,"publicChatMessages",String(id)),{text:clean,edited:true,editedAt:serverTimestamp()});toast("تم تعديل الرسالة");}catch(e){console.error(e);toast("تعذر تعديل الرسالة. راجع صلاحيات Firebase","error");}};
window.adminTogglePublicChatReaction=async function(messageId,emoji){try{const id=encodeURIComponent(messageId)+"__admin_store";const ref=doc(db,"publicChatReactions",id);const existing=publicChatAdminReactionRows.find(r=>r.messageId===messageId&&r.customerId==="admin_store");if(existing?.emoji===emoji){await deleteDoc(ref);}else{await setDoc(ref,{messageId,customerId:"admin_store",customerName:"الإدارة",emoji,updatedAt:serverTimestamp()},{merge:true});const m=(window.__noorAdminPublicChatLatestMessages||[]).find(x=>x.id===messageId);if(m?.customerId)await addDoc(collection(db,"publicChatNotifications"),{targetCustomerId:m.customerId,type:"reaction",text:`تفاعلت إدارة متجر النور ${emoji} مع رسالتك`,messageId,read:false,createdAt:serverTimestamp()});}}catch(e){console.error(e);toast("تعذر تسجيل التفاعل","error");}};
window.handleAdminPublicChatFile=function(file){if(!file)return;if(!ADMIN_PUBLIC_CHAT_ALLOWED_TYPES.includes(file.type))return toast("نوع الملف غير مسموح","error");if(file.size>ADMIN_PUBLIC_CHAT_MAX_FILE)return toast("أقصى حجم 5 ميجابايت","error");publicChatAdminPendingFile=file;const p=document.getElementById("adminPublicChatFilePreview");if(p){p.hidden=false;p.textContent=`مرفق: ${file.name} (${(file.size/1024/1024).toFixed(2)} MB)`;}};
async function v13UploadAdminChatFile(file){const name=String(file.name||"file").replace(/[^\w.\-\u0600-\u06FF]/g,"_").slice(-90);const ref=adminStorageRef(`publicChatAttachments/admin/admin_${Date.now()}_${name}`);const snap=await uploadBytes(ref,file,{contentType:file.type,customMetadata:{ownerId:"admin_store"}});return {url:await getDownloadURL(snap.ref),name:file.name,type:file.type,size:file.size,path:snap.ref.fullPath};}
window.adminPublicChatTyping=function(){if(!window.__noorAdminIsTyping){window.__noorAdminIsTyping=true;setDoc(doc(db,"publicChatPresence","admin_store"),{customerId:"admin_store",name:"الإدارة",isOnline:true,isTyping:true,lastSeen:serverTimestamp(),typingAt:serverTimestamp()},{merge:true}).catch(()=>{});}clearTimeout(window.__noorAdminTypingTimer);window.__noorAdminTypingTimer=setTimeout(()=>{window.__noorAdminIsTyping=false;setDoc(doc(db,"publicChatPresence","admin_store"),{isTyping:false,lastSeen:serverTimestamp()},{merge:true}).catch(()=>{});},2500);};
window.adminPublicChatKey=function(event){if(event.key==="Enter"){event.preventDefault();window.sendAdminPublicChatMessage();}};
window.sendAdminPublicChatMessage=async function(){const input=document.getElementById("adminPublicChatInput");const text=String(input?.value||"").trim().slice(0,500);const file=publicChatAdminPendingFile;if(!text&&!file)return;try{let attachment=null;if(file)attachment=await v13UploadAdminChatFile(file);const reply=publicChatAdminReplyTo?{...publicChatAdminReplyTo}:null;const featured=document.getElementById("adminPublicChatFeatured")?.checked===true;const ref=await addDoc(collection(db,"publicChatMessages"),{sender:"admin",senderRole:"admin",adminVerified:true,adminBadgeStyle:publicChatAdminBadgeStyle,customerName:"إدارة متجر النور",text,attachment,replyTo:reply,featured,storeId:String(activeAdminStoreId||"main"),createdAt:serverTimestamp(),createdAtMs:Date.now()});const pushResult=noorInstantNotify("chat",ref.id);try{const rows=(window.__noorAdminPublicChatLatestMessages||[]).filter(m=>String(m.id)!==String(ref.id));rows.push({id:ref.id,sender:"admin",senderRole:"admin",adminVerified:true,adminBadgeStyle:publicChatAdminBadgeStyle,customerName:"إدارة متجر النور",text,attachment,replyTo:reply,featured,createdAt:Date.now(),createdAtMs:Date.now()});renderAdminPublicChat(rows);}catch(_){}Promise.resolve(pushResult).then(res=>{const sent=Number(res&&res.sent||0);if(sent>0)toast("وصل الإشعار بره التليفون لـ "+sent+" جهاز 🔔");else if(res&&res.opaque)toast("الإشعار اتبعت لخادم الإشعارات وبيتوصل للأجهزة 🔔");else{const why=res?(res.skipped||res.error||(res.claimed?"محجوز لإرسال تاني":"")||(Number(res.failed||0)>0?"فشل الإرسال لـ "+res.failed+" جهاز":"")||("HTTP "+(res._http||"?"))):"مفيش رد";toast("الرسالة اتبعتت، والإشعار ما وصلش لسه: "+why+" — بيتحاول تاني في الخلفية","error");}}).catch(()=>{});if(reply?.customerId&&reply.customerId!=="admin_store")await addDoc(collection(db,"publicChatNotifications"),{targetCustomerId:reply.customerId,type:"admin_reply",text:"ردّت إدارة متجر النور على رسالتك",messageId:ref.id,read:false,createdAt:serverTimestamp()});input.value="";if(document.getElementById("adminPublicChatFeatured"))document.getElementById("adminPublicChatFeatured").checked=false;publicChatAdminPendingFile=null;const fi=document.getElementById("adminPublicChatFile");if(fi)fi.value="";const pv=document.getElementById("adminPublicChatFilePreview");if(pv){pv.hidden=true;pv.textContent="";}clearAdminPublicChatReply();toast("تم إرسال الرسالة العامة");}catch(e){console.error(e);toast(e?.code==="storage/unauthorized"?"رفع الملفات غير مفعّل في Firebase Storage":"تعذر إرسال الرسالة العامة. راجع صلاحيات Firebase","error");}};
window.adminResolvePublicChatReport=async function(id){try{await updateDoc(doc(db,"publicChatReports",id),{status:"closed",closedAt:serverTimestamp()});toast("تم إغلاق البلاغ");}catch(e){toast("تعذر تحديث البلاغ","error");}};
window.adminDeleteReportedPublicMessage=async function(id,messageId,source){if(!confirm("حذف الرسالة المُبلّغ عنها؟"))return;try{try{window.noorDeleteFly(source);}catch(_){}await noorAdminHardOrSoftDelete(doc(db,"publicChatMessages",String(messageId)),"admin");await updateDoc(doc(db,"publicChatReports",id),{status:"closed",action:"message_deleted",closedAt:serverTimestamp()});toast("تم حذف الرسالة وإغلاق البلاغ");}catch(e){console.error(e);toast(noorAdminDeleteErrorText(e),"error");}};
window.adminMutePublicChatMember=async function(customerId,minutes=10){const n=Math.max(1,Math.min(10080,Number(minutes)||10));try{const until=new Date(Date.now()+n*60000);await setDoc(doc(db,"publicChatModeration",customerId),{customerId,mutedUntil:until,updatedAt:serverTimestamp(),reason:`كتم لمدة ${n} دقيقة`},{merge:true});toast(`تم كتم العضو لمدة ${n} دقيقة`);loadAdminPublicChatModeration();}catch(e){console.error(e);toast("تعذر كتم العضو","error");}};
window.adminBlockPublicChatMember=async function(customerId){if(!confirm("حظر هذا العضو من المحادثة العامة؟"))return;try{await setDoc(doc(db,"publicChatModeration",customerId),{customerId,blocked:true,updatedAt:serverTimestamp(),reason:"حظر من إدارة المحادثة"},{merge:true});toast("تم حظر العضو من المحادثة العامة");loadAdminPublicChatModeration();}catch(e){console.error(e);toast("تعذر حظر العضو","error");}};
window.adminUnblockPublicChatMember=async function(customerId){try{await setDoc(doc(db,"publicChatModeration",customerId),{customerId,blocked:false,mutedUntil:null,updatedAt:serverTimestamp(),reason:"تم رفع الإجراء"},{merge:true});toast("تم رفع الحظر والكتم");loadAdminPublicChatModeration();}catch(e){toast("تعذر رفع الإجراء","error");}};
function renderAdminPublicChatReports(){const el=document.getElementById("adminPublicChatReports");if(!el)return;const open=publicChatAdminReports.filter(r=>r.status!=="closed");if(!open.length){el.innerHTML='<small style="color:var(--muted)">لا توجد بلاغات مفتوحة.</small>';return;}el.innerHTML=open.slice(0,40).map(r=>`<div class="v13-report-item"><strong>${escapeHTML(r.reporterName||"عضو")} أبلغ عن ${escapeHTML(r.targetName||"رسالة")}</strong><div>${escapeHTML(r.reason||"")}</div><small>رقم الرسالة: ${escapeHTML(r.messageId||"-")}</small><div class="v13-report-actions"><button class="btn btn-secondary btn-sm" onclick='adminResolvePublicChatReport(${JSON.stringify(r.id)})'>إغلاق البلاغ</button><button class="btn btn-danger btn-sm" onclick='adminDeleteReportedPublicMessage(${JSON.stringify(r.id)},${JSON.stringify(r.messageId)},this)'>حذف الرسالة</button>${r.targetCustomerId?`<button class="btn btn-warning btn-sm" onclick='adminMutePublicChatMember(${JSON.stringify(r.targetCustomerId)},60)'>كتم ساعة</button><button class="btn btn-danger btn-sm" onclick='adminBlockPublicChatMember(${JSON.stringify(r.targetCustomerId)})'>حظر العضو</button>`:""}</div></div>`).join("");}
function renderAdminPublicChatModeration(){const el=document.getElementById("adminPublicChatModerationList");if(!el)return;const q=String(document.getElementById("adminPublicChatMemberSearch")?.value||"").trim().toLowerCase();let list=customers.filter(c=>[c.name,c.phone,c.id].some(v=>String(v||"").toLowerCase().includes(q))).slice(0,40);if(!list.length){el.innerHTML='<small>لا يوجد أعضاء مطابقون.</small>';return;}el.innerHTML=list.map(c=>{const m=publicChatAdminModeration.get(String(c.id))||{};const mutedUntil=m.mutedUntil?.toDate?m.mutedUntil.toDate().getTime():Number(m.mutedUntil||0);const status=m.blocked?"محظور":mutedUntil>Date.now()?"مكتوم حتى "+new Date(mutedUntil).toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"}):"نشط";return `<div class="v13-member-item"><div><strong>${escapeHTML(c.name||"عضو")}</strong><div>${escapeHTML(c.phone||"")} · ${status}</div></div><div class="v13-member-actions"><button class="btn btn-warning btn-sm" onclick='adminMutePublicChatMember(${JSON.stringify(String(c.id))},10)'>كتم 10د</button><button class="btn btn-warning btn-sm" onclick='adminMutePublicChatMember(${JSON.stringify(String(c.id))},60)'>كتم ساعة</button>${m.blocked?`<button class="btn btn-success btn-sm" onclick='adminUnblockPublicChatMember(${JSON.stringify(String(c.id))})'>رفع الحظر</button>`:`<button class="btn btn-danger btn-sm" onclick='adminBlockPublicChatMember(${JSON.stringify(String(c.id))})'>حظر</button>`}<button class="btn btn-secondary btn-sm" onclick='adminUnblockPublicChatMember(${JSON.stringify(String(c.id))})'>رفع الكتم</button></div></div>`;}).join("");}
async function loadAdminPublicChatModeration(){try{const snap=await getDocs(query(collection(db,"publicChatModeration"),limit(300)));publicChatAdminModeration=new Map(snap.docs.map(d=>[d.id,{id:d.id,...d.data()}]));renderAdminPublicChatModeration();}catch(e){console.warn("Moderation list",e);}}
window.renderAdminPublicChatModeration=renderAdminPublicChatModeration;
function initPublicChatAdmin(){
    initNoorAdminLiveBroadcast();
    renderPublicChatAdminBadgePicker();const settingsRef=doc(db,"settings","store");getDoc(settingsRef).then(initial=>{setPublicChatAdminState(initial.exists()?initial.data().publicChatEnabled!==false:true);setPublicChatAdminBadgeStyle(initial.exists()?initial.data().adminVerifiedBadgeStyle||"gold":"gold",false);});
    if(publicChatSettingsUnsubscribe)publicChatSettingsUnsubscribe();publicChatSettingsUnsubscribe=onSnapshot(settingsRef,snap=>{const d=snap.exists()?snap.data():{};setPublicChatAdminState(d.publicChatEnabled!==false);setPublicChatAdminBadgeStyle(d.adminVerifiedBadgeStyle||"gold",false);publicChatAdminPinnedMessage=d.publicChatPinnedMessage||null;});
    /* v366: تحميل فوري مرة واحدة + مستمع حي + watchdog. قبل كده القائمة
       معتمدة على المستمع بس؛ لو قناة البث علّقت أو الجلسة اتبدلت
       (خروج/دخول) المستمع يموت بصمت والقائمة تفضل «جاري تحميل 0»،
       وإعادة المحاولة كانت بتدوس زرار الصفحة اللي ما بيعيدش التهيئة
       أصلًا عشان علامة التحميل الكسول. دلوقتي: getDocs يعرض الرسائل
       فورًا، ولو المستمع ما جابش لقطة في ٨ ثواني نعيد التهيئة. */
    const noorAdminChatQuery=()=>query(collection(db,"publicChatMessages"),orderBy("createdAt","desc"),limit(300));
    const noorAdminChatRows=snap=>snap.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>getTime(x.createdAt||x.createdAtMs)-getTime(y.createdAt||y.createdAtMs));
    /* v367: أي فشل يظهر بنصه الحقيقي (الكود والرسالة) في القائمة نفسها
       بدل «جاري تحميل 0» الصامتة، عشان نعرف هو قواعد ولا فهرس ولا شبكة. */
    const noorAdminChatShowError=(where,err)=>{console.error("Admin public chat "+where,err);const el=document.getElementById("adminPublicChatMessages");if(el&&!(window.__noorAdminPublicChatLatestMessages||[]).length)el.innerHTML='<div class="empty">تعذر تحميل المحادثة العامة ('+escapeHTML(where)+'): '+escapeHTML(String(err?.code||""))+" "+escapeHTML(String(err?.message||err||""))+'<br>جاري إعادة المحاولة تلقائيًا.</div>';};
    const noorAdminChatRender=snap=>{try{renderAdminPublicChat(noorAdminChatRows(snap));}catch(err){noorAdminChatShowError("عرض",err);}};
    /* تحميل فوري؛ لو الاستعلام المرتب فشل (فهرس/حقل) نجرب من غير ترتيب
       ونرتب محليًا، بدل ما القائمة تفضل صفر. */
    getDocs(noorAdminChatQuery()).then(snap=>{window.__noorAdminChatRetry=0;noorAdminChatRender(snap);}).catch(err=>{noorAdminChatShowError("تحميل",err);getDocs(query(collection(db,"publicChatMessages"),limit(300))).then(snap=>noorAdminChatRender(snap)).catch(err2=>noorAdminChatShowError("تحميل بديل",err2));});
    if(publicChatVerifiedMembersUnsubscribe)publicChatVerifiedMembersUnsubscribe();
    publicChatVerifiedMembersUnsubscribe=onSnapshot(collection(db,"publicChatVerifiedMembers"),snapshot=>{publicChatVerifiedMembers=new Map(snapshot.docs.filter(d=>d.data()?.verified===true).map(d=>[d.id,{id:d.id,...d.data()}]));renderPublicChatVerifiedMembers();if(window.__noorAdminPublicChatLatestMessages)renderAdminPublicChat(window.__noorAdminPublicChatLatestMessages);},error=>{console.error("Verified members listener:",error);const el=document.getElementById("publicChatVerifiedMembers");if(el)el.innerHTML='<small style="color:#ef4444">تعذر تحميل بيانات التوثيق: '+escapeHTML(String(error?.code||error?.message||error))+'</small>';});
    if(publicChatAdminUnsubscribe)publicChatAdminUnsubscribe();
    let noorAdminChatSnapSeen=false;
    publicChatAdminUnsubscribe=onSnapshot(noorAdminChatQuery(),snap=>{noorAdminChatSnapSeen=true;window.__noorAdminChatRetry=0;noorAdminChatRender(snap);},err=>{noorAdminChatShowError("مستمع",err);publicChatAdminUnsubscribe=null;window.__noorAdminChatRetry=(window.__noorAdminChatRetry||0)+1;if(window.__noorAdminChatRetry<=8)setTimeout(()=>{try{initPublicChatAdmin();}catch(_){}},Math.min(20000,3000*window.__noorAdminChatRetry));});
    clearTimeout(window.__noorAdminChatWatchdog);
    window.__noorAdminChatWatchdog=setTimeout(()=>{if(!noorAdminChatSnapSeen){window.__noorAdminChatRetry=(window.__noorAdminChatRetry||0)+1;if(window.__noorAdminChatRetry<=8){try{initPublicChatAdmin();}catch(_){}}}},8000);
    for(const fn of publicChatAdminUnsubs){try{fn();}catch(e){}}publicChatAdminUnsubs=[];
    publicChatAdminUnsubs.push(onSnapshot(query(collection(db,"publicChatReactions"),orderBy("updatedAt","desc"),limit(900)),snap=>{publicChatAdminReactionRows=snap.docs.map(d=>({id:d.id,...d.data()}));renderAdminPublicChat(window.__noorAdminPublicChatLatestMessages||[]);}));
    publicChatAdminUnsubs.push(onSnapshot(query(collection(db,"publicChatPresence"),orderBy("lastSeen","desc"),limit(120)),snap=>{publicChatAdminPresenceRows=snap.docs.map(d=>({id:d.id,...d.data()}));publicChatAdminOnlineCount=publicChatAdminPresenceRows.filter(p=>p.isOnline!==false&&Date.now()-getTime(p.lastSeen)<90000).length;v13UpdateAdminChatStats(window.__noorAdminPublicChatLatestMessages||[]);}));
    publicChatAdminUnsubs.push(onSnapshot(query(collection(db,"publicChatReports"),orderBy("createdAt","desc"),limit(200)),snap=>{publicChatAdminReports=snap.docs.map(d=>({id:d.id,...d.data()}));renderAdminPublicChatReports();v13UpdateAdminChatStats(window.__noorAdminPublicChatLatestMessages||[]);}));
    publicChatAdminUnsubs.push(onSnapshot(query(collection(db,"publicChatModeration"),limit(300)),snap=>{publicChatAdminModeration=new Map(snap.docs.map(d=>[d.id,{id:d.id,...d.data()}]));renderAdminPublicChatModeration();}));
    publicChatAdminUnsubs.push(onSnapshot(query(collection(db,"publicChatProfiles"),orderBy("updatedAt","desc"),limit(250)),snap=>{publicChatAdminProfiles=new Map(snap.docs.map(d=>[d.id,{id:d.id,...d.data()}]));renderAdminPublicChat(window.__noorAdminPublicChatLatestMessages||[]);}));
    loadAdminPublicChatModeration();const rpt=document.getElementById("adminPublicChatMemberSearch");if(rpt)rpt.addEventListener("input",renderAdminPublicChatModeration);if(window.__noorAdminChatStatsTimer)clearInterval(window.__noorAdminChatStatsTimer);window.__noorAdminChatStatsTimer=setInterval(()=>{publicChatAdminOnlineCount=publicChatAdminPresenceRows.filter(p=>p.isOnline!==false&&Date.now()-getTime(p.lastSeen)<90000).length;v13UpdateAdminChatStats(window.__noorAdminPublicChatLatestMessages||[]);},15000);
}


/* ================= NOOR LIVE BROADCAST ADMIN V2 ================= */
let noorAdminLiveStream=null,noorAdminLiveOutputStream=null,noorAdminLiveDocUnsub=null,noorAdminLiveViewersUnsub=null,noorAdminLiveSpeakersUnsub=null,noorAdminLiveCommentsUnsub=null,noorAdminLiveViewerRows=[],noorAdminLiveSpeakerRows=[],noorAdminLiveCommentRows=[],noorAdminLiveHeartbeatTimer=null;
const noorAdminLivePeers=new Map(),noorAdminLiveSpeakerPeers=new Map(),noorAdminLiveGuestMedia=new Map(),noorAdminLiveGuestAudioSources=new Map();
const noorAdminLiveIceConfig={iceServers:[{urls:"stun:stun.l.google.com:19302"},{urls:"stun:stun1.l.google.com:19302"}]};
let noorAdminLiveCanvas=null,noorAdminLiveCanvasCtx=null,noorAdminLiveCanvasStream=null,noorAdminLiveCanvasFrame=0,noorAdminLiveHostVideo=null,noorAdminLiveAudioContext=null,noorAdminLiveAudioDestination=null,noorAdminLiveCommentsEnabled=true;
function noorAdminLiveSetStatus(text,isLive=false){const el=document.getElementById("noorAdminLiveStatus");if(el){el.textContent=text;el.classList.toggle("live",!!isLive);}const badge=document.getElementById("noorAdminLiveBadge");if(badge){badge.textContent=isLive?"مباشر الآن":"غير مباشر";badge.className="status "+(isLive?"red":"gray");}}
function noorAdminLiveUpdateCount(){const el=document.getElementById("noorAdminLiveViewerCount");if(el)el.textContent=String(noorAdminLiveViewerRows.filter(v=>["requesting","offered","connected"].includes(v.status)).length);}
function noorAdminLiveActiveSpeakerCount(){return noorAdminLiveSpeakerRows.filter(x=>["invited","connecting","connected"].includes(x.status)).length;}
function noorAdminLiveDrawCover(ctx,video,x,y,w,h){if(!video||video.readyState<2)return;const vw=video.videoWidth||w,vh=video.videoHeight||h,scale=Math.max(w/vw,h/vh),sw=w/scale,sh=h/scale,sx=(vw-sw)/2,sy=(vh-sh)/2;try{ctx.drawImage(video,sx,sy,sw,sh,x,y,w,h);}catch(e){}}
function noorAdminLiveDrawFrame(){if(!noorAdminLiveCanvasCtx||!noorAdminLiveCanvas)return;const c=noorAdminLiveCanvasCtx,W=noorAdminLiveCanvas.width,H=noorAdminLiveCanvas.height,guests=[...noorAdminLiveGuestMedia.entries()].filter(([id,g])=>g.video&&g.video.readyState>=2);c.fillStyle="#07111f";c.fillRect(0,0,W,H);if(!guests.length){noorAdminLiveDrawCover(c,noorAdminLiveHostVideo,0,0,W,H);}else{const hostW=Math.round(W*.70);noorAdminLiveDrawCover(c,noorAdminLiveHostVideo,0,0,hostW,H);c.fillStyle="#101827";c.fillRect(hostW,0,W-hostW,H);const tileW=W-hostW,tileH=H/Math.min(4,guests.length);guests.slice(0,4).forEach(([id,g],i)=>{const y=i*tileH;c.fillStyle="#182438";c.fillRect(hostW,y,tileW,tileH);noorAdminLiveDrawCover(c,g.video,hostW+7,y+7,tileW-14,tileH-34);c.fillStyle="rgba(2,6,23,.78)";c.fillRect(hostW+7,y+tileH-27,tileW-14,20);c.fillStyle="#fff";c.font="bold 18px Arial";c.textAlign="right";c.fillText(String(g.name||"ضيف").slice(0,24),W-18,y+tileH-12);});}
 c.fillStyle="rgba(127,29,29,.92)";c.fillRect(22,22,112,38);c.fillStyle="#fff";c.font="bold 20px Arial";c.textAlign="center";c.fillText("● LIVE",78,48);noorAdminLiveCanvasFrame=setTimeout(noorAdminLiveDrawFrame,50);}
function noorAdminLiveAddAudioStream(stream,key){if(!noorAdminLiveAudioContext||!noorAdminLiveAudioDestination||!stream?.getAudioTracks?.().length||noorAdminLiveGuestAudioSources.has(key))return;try{const audioOnly=new MediaStream(stream.getAudioTracks());const source=noorAdminLiveAudioContext.createMediaStreamSource(audioOnly),gain=noorAdminLiveAudioContext.createGain();gain.gain.value=key==="host"?0.8:0.55;source.connect(gain);gain.connect(noorAdminLiveAudioDestination);noorAdminLiveGuestAudioSources.set(key,{source,gain});}catch(e){console.warn("Live audio mix",e);}}
async function noorAdminLiveBuildOutput(){if(!noorAdminLiveStream)return;const preview=document.getElementById("noorAdminLivePreview");noorAdminLiveHostVideo=document.createElement("video");noorAdminLiveHostVideo.autoplay=true;noorAdminLiveHostVideo.muted=true;noorAdminLiveHostVideo.playsInline=true;noorAdminLiveHostVideo.style.cssText="position:fixed;left:-10000px;top:0;width:2px;height:2px;opacity:.01;pointer-events:none";noorAdminLiveHostVideo.srcObject=noorAdminLiveStream;document.body.appendChild(noorAdminLiveHostVideo);try{await noorAdminLiveHostVideo.play();}catch(e){}
 try{noorAdminLiveCanvas=document.createElement("canvas");noorAdminLiveCanvas.width=960;noorAdminLiveCanvas.height=540;noorAdminLiveCanvasCtx=noorAdminLiveCanvas.getContext("2d",{alpha:false,desynchronized:true});noorAdminLiveCanvasStream=noorAdminLiveCanvas.captureStream(20);const AudioCtx=window.AudioContext||window.webkitAudioContext;if(AudioCtx){noorAdminLiveAudioContext=new AudioCtx();await noorAdminLiveAudioContext.resume();noorAdminLiveAudioDestination=noorAdminLiveAudioContext.createMediaStreamDestination();noorAdminLiveAddAudioStream(noorAdminLiveStream,"host");}noorAdminLiveOutputStream=new MediaStream([...noorAdminLiveCanvasStream.getVideoTracks(),...(noorAdminLiveAudioDestination?noorAdminLiveAudioDestination.stream.getAudioTracks():noorAdminLiveStream.getAudioTracks())]);noorAdminLiveDrawFrame();if(preview){preview.srcObject=noorAdminLiveOutputStream;preview.muted=true;preview.play().catch(()=>{});}}catch(e){console.warn("Canvas live composition unavailable; falling back to camera stream",e);noorAdminLiveOutputStream=noorAdminLiveStream;if(preview)preview.srcObject=noorAdminLiveStream;}}
async function noorAdminLiveCleanupOutput(){if(noorAdminLiveCanvasFrame)clearTimeout(noorAdminLiveCanvasFrame);noorAdminLiveCanvasFrame=0;for(const node of noorAdminLiveGuestAudioSources.values()){try{node.source?.disconnect();node.gain?.disconnect();}catch(e){}}noorAdminLiveGuestAudioSources.clear();for(const g of noorAdminLiveGuestMedia.values()){try{g.video?.pause();g.video?.remove();}catch(e){}}noorAdminLiveGuestMedia.clear();if(noorAdminLiveOutputStream&&noorAdminLiveOutputStream!==noorAdminLiveStream)noorAdminLiveOutputStream.getTracks().forEach(t=>{try{t.stop();}catch(e){}});if(noorAdminLiveCanvasStream)noorAdminLiveCanvasStream.getTracks().forEach(t=>{try{t.stop();}catch(e){}});try{await noorAdminLiveAudioContext?.close();}catch(e){}noorAdminLiveOutputStream=null;noorAdminLiveCanvasStream=null;noorAdminLiveCanvas=null;noorAdminLiveCanvasCtx=null;noorAdminLiveAudioContext=null;noorAdminLiveAudioDestination=null;if(noorAdminLiveHostVideo){noorAdminLiveHostVideo.pause();noorAdminLiveHostVideo.srcObject=null;noorAdminLiveHostVideo.remove();noorAdminLiveHostVideo=null;}}
function noorAdminLiveAttachGuest(id,stream,name){let item=noorAdminLiveGuestMedia.get(id);if(!item){const video=document.createElement("video");video.autoplay=true;video.muted=true;video.playsInline=true;video.style.cssText="position:fixed;left:-10000px;top:0;width:2px;height:2px;opacity:.01;pointer-events:none";document.body.appendChild(video);item={video,stream:new MediaStream(),name};noorAdminLiveGuestMedia.set(id,item);}item.name=name||item.name;for(const track of stream.getTracks()){if(!item.stream.getTracks().some(t=>t.id===track.id))item.stream.addTrack(track);}item.video.srcObject=item.stream;item.video.play().catch(()=>{});noorAdminLiveAddAudioStream(item.stream,id);}
function noorAdminLiveRemoveGuest(id){const item=noorAdminLiveGuestMedia.get(id);if(item){try{item.video.pause();item.video.srcObject=null;item.video.remove();}catch(e){}noorAdminLiveGuestMedia.delete(id);}const source=noorAdminLiveGuestAudioSources.get(id);if(source){try{source.source?.disconnect();source.gain?.disconnect();}catch(e){}noorAdminLiveGuestAudioSources.delete(id);}}
function noorAdminLiveRenderSpeakers(){const el=document.getElementById("noorAdminLiveSpeakerRequests"),count=document.getElementById("noorAdminLiveSpeakerCount");if(count)count.textContent=String(noorAdminLiveActiveSpeakerCount());if(!el)return;const rows=noorAdminLiveSpeakerRows.slice().sort((a,b)=>(a.status==="pending"?-1:0)-(b.status==="pending"?-1:0));if(!rows.length){el.innerHTML='<small style="color:var(--muted)">لا توجد طلبات مشاركة بعد.</small>';return;}el.innerHTML=rows.slice(0,35).map(r=>{const active=["invited","connecting","connected"].includes(r.status),state=r.status==="pending"?"بانتظار موافقتك":r.status==="invited"?"تمت الدعوة":r.status==="connecting"?"جاري الاتصال":r.status==="connected"?"على الهواء":r.status==="rejected"?"مرفوض":r.status==="removed"?"تم إخراجه":r.status==="left"?"غادر":"انتهى";return `<div class="noor-admin-live-speaker-row"><strong>${window.escapeHTML(r.name||"ضيف")}</strong> <span style="color:var(--muted)">· ${state}</span>${r.status==="pending"?`<div class="noor-admin-live-row-actions"><button class="btn btn-success btn-sm" onclick='approveNoorAdminLiveSpeaker(${JSON.stringify(r.id)})'>قبول وإدخال</button><button class="btn btn-danger btn-sm" onclick='rejectNoorAdminLiveSpeaker(${JSON.stringify(r.id)})'>رفض</button></div>`:active?`<div class="noor-admin-live-row-actions"><button class="btn btn-warning btn-sm" onclick='toggleNoorAdminLiveSpeakerMute(${JSON.stringify(r.id)},${!r.hostMuted})'>${r.hostMuted?"إلغاء كتم الصوت":"كتم الصوت"}</button><button class="btn btn-danger btn-sm" onclick='removeNoorAdminLiveSpeaker(${JSON.stringify(r.id)})'>إخراج من البث</button></div>`:""}</div>`;}).join("");}
function noorAdminLiveRenderComments(){const el=document.getElementById("noorAdminLiveComments");if(!el)return;if(!noorAdminLiveCommentRows.length){el.innerHTML='<small style="color:var(--muted)">لا توجد تعليقات بعد.</small>';return;}el.innerHTML=noorAdminLiveCommentRows.slice(-70).map(m=>`<div class="noor-admin-live-comment-row"><strong>${window.escapeHTML(m.name||"عضو")}${m.role==="admin"?" ✓":""}</strong><div>${window.escapeHTML(m.text||"")}</div>${m.role!=="admin"?`<div class="noor-admin-live-row-actions"><button class="btn btn-secondary btn-sm" onclick='replyNoorAdminLiveComment(${JSON.stringify(String(m.name||"عضو"))})'>رد على التعليق</button></div>`:""}</div>`).join("");el.scrollTop=el.scrollHeight;}
window.approveNoorAdminLiveSpeaker=async function(id){const allow=document.getElementById("noorAdminLiveAllowSpeakers")?.checked!==false;if(!allow)return toast("طلبات المشاركة مغلقة حاليًا","error");const max=Math.max(1,Math.min(4,Number(document.getElementById("noorAdminLiveSpeakerLimit")?.value||2)));if(noorAdminLiveActiveSpeakerCount()>=max)return toast(`وصلت للحد الأقصى وهو ${max} ضيف` ,"error");try{await updateDoc(doc(db,"liveBroadcasts","current","speakerRequests",id),{status:"invited",invitedAt:serverTimestamp()});toast("تم قبول طلب المشاركة");}catch(e){console.error(e);toast("تعذر قبول طلب المشاركة","error");}};
window.rejectNoorAdminLiveSpeaker=async function(id){try{await updateDoc(doc(db,"liveBroadcasts","current","speakerRequests",id),{status:"rejected",rejectedAt:serverTimestamp()});toast("تم رفض طلب المشاركة");}catch(e){toast("تعذر تحديث الطلب","error");}};
window.toggleNoorAdminLiveSpeakerMute=async function(id,muted){try{await updateDoc(doc(db,"liveBroadcasts","current","speakerRequests",id),{hostMuted:!!muted,updatedAt:serverTimestamp()});const g=noorAdminLiveGuestMedia.get(id);g?.stream.getAudioTracks().forEach(t=>t.enabled=!muted);toast(muted?"تم كتم صوت الضيف":"تم فتح صوت الضيف");}catch(e){toast("تعذر تغيير حالة الصوت","error");}};
window.removeNoorAdminLiveSpeaker=async function(id){try{await updateDoc(doc(db,"liveBroadcasts","current","speakerRequests",id),{status:"removed",removedAt:serverTimestamp()});noorAdminLiveCloseSpeaker(id);toast("تم إخراج الضيف من البث");}catch(e){toast("تعذر إخراج الضيف","error");}};
window.saveNoorAdminLiveSettings=async function(){if(!noorAdminLiveStream)return;const speakerEnabled=document.getElementById("noorAdminLiveAllowSpeakers")?.checked!==false,speakerLimit=Math.max(1,Math.min(4,Number(document.getElementById("noorAdminLiveSpeakerLimit")?.value||2))),commentsEnabled=document.getElementById("noorAdminLiveCommentsEnabled")?.checked!==false;try{await updateDoc(doc(db,"liveBroadcasts","current"),{speakerEnabled,speakerLimit,commentsEnabled,settingsUpdatedAt:serverTimestamp()});noorAdminLiveCommentsEnabled=commentsEnabled;toast("تم حفظ إعدادات البث");}catch(e){console.error(e);toast("تعذر حفظ الإعدادات. ابدأ البث أولًا أو راجع Firebase.","error");}};
window.replyNoorAdminLiveComment=function(name){const input=document.getElementById("noorAdminLiveCommentInput");if(!input)return;input.value=`@${String(name||"عضو").slice(0,35)} `;input.focus();};
window.sendNoorAdminLiveComment=async function(){const input=document.getElementById("noorAdminLiveCommentInput"),text=String(input?.value||"").trim();if(!text)return;if(noorAdminLiveCommentsEnabled===false)return toast("تعليقات البث مغلقة","error");try{await addDoc(collection(db,"liveBroadcasts","current","comments"),{text:text.slice(0,300),name:"إدارة متجر النور",customerId:"admin_store",role:"admin",verified:true,featured:true,createdAt:serverTimestamp()});if(input)input.value="";}catch(e){console.error(e);toast("تعذر إرسال رد الإدارة","error");}};
async function noorAdminLiveHandleViewer(viewerDoc){const id=viewerDoc.id;if(noorAdminLivePeers.has(id)||!noorAdminLiveStream)return;const viewerRef=doc(db,"liveBroadcasts","current","viewers",id),pc=new RTCPeerConnection(noorAdminLiveIceConfig),state={pc,viewerUnsub:null,candidateUnsub:null,remoteSet:false,pending:[]};noorAdminLivePeers.set(id,state);(noorAdminLiveOutputStream||noorAdminLiveStream).getTracks().forEach(track=>pc.addTrack(track,noorAdminLiveOutputStream||noorAdminLiveStream));await noorAdminLiveTunePeer(pc);pc.onicecandidate=async event=>{if(event.candidate)try{await addDoc(collection(viewerRef,"adminCandidates"),event.candidate.toJSON());}catch(e){console.warn("Publisher ICE candidate",e);}};pc.onconnectionstatechange=()=>{if(pc.connectionState==="connected")updateDoc(viewerRef,{status:"connected",connectedAt:serverTimestamp()}).catch(()=>{});if(pc.connectionState==="failed"||pc.connectionState==="closed")updateDoc(viewerRef,{status:"disconnected"}).catch(()=>{});};state.candidateUnsub=onSnapshot(collection(viewerRef,"viewerCandidates"),snap=>{snap.docChanges().forEach(async change=>{if(change.type!=="added")return;const candidate=new RTCIceCandidate(change.doc.data());if(state.remoteSet)try{await pc.addIceCandidate(candidate);}catch(e){console.warn("Viewer ICE candidate",e);}else state.pending.push(candidate);});},err=>console.warn("Viewer candidate listener",err));const offer=await pc.createOffer();await pc.setLocalDescription(offer);await updateDoc(viewerRef,{offer:{type:offer.type,sdp:offer.sdp},status:"offered",offeredAt:serverTimestamp()});state.viewerUnsub=onSnapshot(viewerRef,async snap=>{if(!snap.exists()){noorAdminLiveClosePeer(id);return;}const d=snap.data();if(["left","ended"].includes(d.status)){noorAdminLiveClosePeer(id);return;}if(d.answer&&!state.remoteSet)try{await pc.setRemoteDescription(new RTCSessionDescription(d.answer));state.remoteSet=true;for(const c of state.pending.splice(0)){try{await pc.addIceCandidate(c);}catch(e){}}}catch(e){console.error("Apply live viewer answer",e);}});}
async function noorAdminLiveTunePeer(pc){
    // A modest per-viewer cap helps avoid saturating a home upload connection.
    for(const sender of pc.getSenders()){
        if(sender.track?.kind!="video")continue;
        try{
            const params=sender.getParameters();
            if(!params.encodings||!params.encodings.length)params.encodings=[{}];
            params.encodings[0].maxBitrate=900000;
            params.encodings[0].maxFramerate=20;
            await sender.setParameters(params);
        }catch(error){console.warn("Live sender bitrate tuning unavailable",error);}
    }
}
function noorAdminLiveClosePeer(id){const state=noorAdminLivePeers.get(id);if(!state)return;try{state.viewerUnsub?.();state.candidateUnsub?.();state.pc.close();}catch(e){}noorAdminLivePeers.delete(id);}
function noorAdminLiveCloseSpeaker(id){const state=noorAdminLiveSpeakerPeers.get(id);if(state){try{state.requestUnsub?.();state.candidateUnsub?.();state.pc.close();}catch(e){}noorAdminLiveSpeakerPeers.delete(id);}noorAdminLiveRemoveGuest(id);}
async function noorAdminLiveHandleSpeakerRequest(row){const id=row.id;if(noorAdminLiveSpeakerPeers.has(id)||!noorAdminLiveStream||!row.offer||row.status!=="connecting")return;const requestRef=doc(db,"liveBroadcasts","current","speakerRequests",id),pc=new RTCPeerConnection(noorAdminLiveIceConfig),state={pc,requestUnsub:null,candidateUnsub:null,remoteSet:false,pending:[]};noorAdminLiveSpeakerPeers.set(id,state);pc.onicecandidate=async ev=>{if(ev.candidate)try{await addDoc(collection(requestRef,"adminCandidates"),ev.candidate.toJSON());}catch(e){console.warn("Admin speaker ICE",e);}};pc.ontrack=ev=>{const stream=ev.streams?.[0]||new MediaStream([ev.track]);noorAdminLiveAttachGuest(id,stream,row.name||"ضيف");if(row.hostMuted)stream.getAudioTracks().forEach(t=>t.enabled=false);};pc.onconnectionstatechange=()=>{if(pc.connectionState==="connected")updateDoc(requestRef,{status:"connected",connectedAt:serverTimestamp()}).catch(()=>{});if(["failed","closed"].includes(pc.connectionState)){noorAdminLiveRemoveGuest(id);}};state.candidateUnsub=onSnapshot(collection(requestRef,"guestCandidates"),snap=>{snap.docChanges().forEach(async change=>{if(change.type!=="added")return;const c=new RTCIceCandidate(change.doc.data());if(state.remoteSet)try{await pc.addIceCandidate(c);}catch(e){console.warn(e);}else state.pending.push(c);});},e=>console.warn("Guest ICE listener",e));await pc.setRemoteDescription(new RTCSessionDescription(row.offer));state.remoteSet=true;for(const c of state.pending.splice(0)){try{await pc.addIceCandidate(c);}catch(e){}}const answer=await pc.createAnswer();await pc.setLocalDescription(answer);await updateDoc(requestRef,{answer:{type:answer.type,sdp:answer.sdp},status:"connecting",answerAt:serverTimestamp()});state.requestUnsub=onSnapshot(requestRef,snap=>{if(!snap.exists())return;const d=snap.data();if(["removed","left","ended","rejected"].includes(d.status)){noorAdminLiveCloseSpeaker(id);return;}if(d.hostMuted!==undefined){const g=noorAdminLiveGuestMedia.get(id);g?.stream.getAudioTracks().forEach(t=>t.enabled=!d.hostMuted);}});}
function initNoorAdminLiveBroadcast(){if(noorAdminLiveDocUnsub)return;const liveRef=doc(db,"liveBroadcasts","current");noorAdminLiveDocUnsub=onSnapshot(liveRef,snap=>{const d=snap.exists()?snap.data():{},live=d.isLive===true;noorAdminLiveSetStatus(live?`البث نشط: ${d.title||"متجر النور مباشر"}`:"لا يوجد بث نشط حاليًا.",live);const title=document.getElementById("noorAdminLiveTitle");if(title&&d.title&&!title.value)title.value=d.title;const start=document.getElementById("noorAdminLiveStart"),stop=document.getElementById("noorAdminLiveStop");if(start)start.disabled=live||!!noorAdminLiveStream;if(stop)stop.disabled=!live&&!noorAdminLiveStream;const allow=document.getElementById("noorAdminLiveAllowSpeakers"),limitEl=document.getElementById("noorAdminLiveSpeakerLimit"),comments=document.getElementById("noorAdminLiveCommentsEnabled");if(allow&&typeof d.speakerEnabled==="boolean")allow.checked=d.speakerEnabled;if(limitEl&&d.speakerLimit)limitEl.value=String(Math.max(1,Math.min(4,d.speakerLimit)));if(comments&&typeof d.commentsEnabled==="boolean")comments.checked=d.commentsEnabled;noorAdminLiveCommentsEnabled=d.commentsEnabled!==false;if(live&&!noorAdminLiveStream)noorAdminLiveSetStatus("يوجد بث معلن، لكن الكاميرا غير متصلة من هذه الصفحة. أنهِ البث ثم ابدأه مجددًا.",true);},err=>{console.error("Live broadcast listener",err);noorAdminLiveSetStatus("تعذر قراءة حالة البث. راجع صلاحيات Firestore.",true);});
noorAdminLiveViewersUnsub=onSnapshot(query(collection(db,"liveBroadcasts","current","viewers"),limit(80)),snap=>{noorAdminLiveViewerRows=snap.docs.map(d=>({id:d.id,...d.data()}));noorAdminLiveUpdateCount();if(noorAdminLiveStream)snap.docChanges().forEach(change=>{if(change.type==="added"||change.type==="modified"){const v={id:change.doc.id,...change.doc.data()};if(v.status==="requesting")noorAdminLiveHandleViewer(v).catch(e=>{console.error("Viewer peer",e);updateDoc(doc(db,"liveBroadcasts","current","viewers",v.id),{status:"connection_error"}).catch(()=>{});});if(v.status==="left"||v.status==="ended")noorAdminLiveClosePeer(v.id);}});},err=>console.warn("Live viewers listener",err));
noorAdminLiveSpeakersUnsub=onSnapshot(query(collection(db,"liveBroadcasts","current","speakerRequests"),limit(40)),snap=>{noorAdminLiveSpeakerRows=snap.docs.map(d=>({id:d.id,...d.data()}));noorAdminLiveRenderSpeakers();snap.docChanges().forEach(change=>{const r={id:change.doc.id,...change.doc.data()};if(r.status==="connecting"&&r.offer&&noorAdminLiveStream)noorAdminLiveHandleSpeakerRequest(r).catch(e=>{console.error("Speaker connection",e);updateDoc(doc(db,"liveBroadcasts","current","speakerRequests",r.id),{status:"connection_error"}).catch(()=>{});});if(["removed","left","ended","rejected"].includes(r.status))noorAdminLiveCloseSpeaker(r.id);});},err=>console.warn("Speaker requests listener",err));
noorAdminLiveCommentsUnsub=onSnapshot(query(collection(db,"liveBroadcasts","current","comments"),orderBy("createdAt","desc"),limit(60)),snap=>{noorAdminLiveCommentRows=snap.docs.map(d=>({id:d.id,...d.data()})).reverse();noorAdminLiveRenderComments();},err=>console.warn("Live comments listener",err));}
window.startNoorAdminLiveBroadcast=async function(){const start=document.getElementById("noorAdminLiveStart"),stop=document.getElementById("noorAdminLiveStop"),preview=document.getElementById("noorAdminLivePreview"),title=String(document.getElementById("noorAdminLiveTitle")?.value||"").trim().slice(0,90)||"متجر النور مباشر الآن";if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){toast("البث يحتاج فتح لوحة التحكم من HTTPS أو localhost","error");return;}if(noorAdminLiveStream)return toast("البث يعمل بالفعل");if(start)start.disabled=true;noorAdminLiveSetStatus("جاري طلب إذن الكاميرا والميكروفون...");try{noorAdminLiveStream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:960},height:{ideal:540},frameRate:{ideal:20,max:24}},audio:{echoCancellation:true,noiseSuppression:true}});await noorAdminLiveBuildOutput();const speakerEnabled=document.getElementById("noorAdminLiveAllowSpeakers")?.checked!==false,speakerLimit=Math.max(1,Math.min(4,Number(document.getElementById("noorAdminLiveSpeakerLimit")?.value||2))),commentsEnabled=document.getElementById("noorAdminLiveCommentsEnabled")?.checked!==false;await setDoc(doc(db,"liveBroadcasts","current"),{isLive:true,title,startedAt:serverTimestamp(),startedBy:"admin",status:"live",speakerEnabled,speakerLimit,commentsEnabled,updatedAt:serverTimestamp()},{merge:true});const waiting=await getDocs(collection(db,"liveBroadcasts","current","viewers"));waiting.docs.forEach(d=>{const v={id:d.id,...d.data()};if(v.status==="requesting")noorAdminLiveHandleViewer(v).catch(e=>console.warn("Waiting viewer connect",e));});noorAdminLiveSetStatus("البث مباشر الآن. يمكنك قبول طلبات الضيوف والرد على تعليقات المشاهدين.",true);if(noorAdminLiveHeartbeatTimer)clearInterval(noorAdminLiveHeartbeatTimer);noorAdminLiveHeartbeatTimer=setInterval(()=>updateDoc(doc(db,"liveBroadcasts","current"),{heartbeatAt:serverTimestamp()}).catch(e=>console.warn("Live heartbeat",e)),15000);if(start)start.disabled=true;if(stop)stop.disabled=false;toast("بدأ البث المباشر لمتجر النور");}catch(error){console.error("Start live",error);if(noorAdminLiveStream){noorAdminLiveStream.getTracks().forEach(t=>t.stop());noorAdminLiveStream=null;}await noorAdminLiveCleanupOutput();if(preview)preview.srcObject=null;if(start)start.disabled=false;if(stop)stop.disabled=true;noorAdminLiveSetStatus(error?.name==="NotAllowedError"?"لم يتم السماح باستخدام الكاميرا أو الميكروفون.":"تعذر بدء البث. تحقق من الأذونات واتصال Firebase.",true);toast("تعذر بدء البث المباشر","error");}};
window.stopNoorAdminLiveBroadcast=async function(){const stop=document.getElementById("noorAdminLiveStop"),start=document.getElementById("noorAdminLiveStart"),preview=document.getElementById("noorAdminLivePreview");if(stop)stop.disabled=true;try{await setDoc(doc(db,"liveBroadcasts","current"),{isLive:false,status:"ended",endedAt:serverTimestamp(),updatedAt:serverTimestamp()},{merge:true});const snap=await getDocs(collection(db,"liveBroadcasts","current","viewers"));await Promise.all(snap.docs.map(d=>updateDoc(d.ref,{status:"ended",endedAt:serverTimestamp()}).catch(()=>{})));const speakers=await getDocs(collection(db,"liveBroadcasts","current","speakerRequests"));await Promise.all(speakers.docs.map(d=>updateDoc(d.ref,{status:"ended",endedAt:serverTimestamp()}).catch(()=>{})));}catch(error){console.error("Stop broadcast",error);toast("تعذر تحديث حالة البث في Firebase","error");}if(noorAdminLiveHeartbeatTimer){clearInterval(noorAdminLiveHeartbeatTimer);noorAdminLiveHeartbeatTimer=null;}for(const id of [...noorAdminLivePeers.keys()])noorAdminLiveClosePeer(id);for(const id of [...noorAdminLiveSpeakerPeers.keys()])noorAdminLiveCloseSpeaker(id);if(noorAdminLiveStream){noorAdminLiveStream.getTracks().forEach(t=>t.stop());noorAdminLiveStream=null;}await noorAdminLiveCleanupOutput();if(preview)preview.srcObject=null;if(start)start.disabled=false;if(stop)stop.disabled=true;noorAdminLiveSetStatus("تم إنهاء البث.");toast("تم إنهاء البث المباشر");};

/* ================= PRODUCT QUOTE REQUESTS ================= */
/* ===== الحجوزات: كل حجز من الشات بيظهر هنا ===== */
let noorReservationsCache = [];
let noorResvFilter = "new";
function noorResvFmt(ts){
    try{
        const d = ts && ts.toDate ? ts.toDate() : (ts ? new Date(ts) : null);
        if(!d || isNaN(d)) return "";
        return d.toLocaleString("ar-EG",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
    }catch(_){ return ""; }
}
function noorResvWa(phone){
    const n = String(phone||"").replace(/\D/g,"").replace(/^0/,"20");
    return "https://wa.me/" + n;
}
function renderReservations(){
    const box = document.getElementById("reservationsList");
    if(!box) return;
    const all = noorReservationsCache;
    const fresh = all.filter(function(r){ return (r.status||"new") === "new"; });
    const badge = document.getElementById("reservationsBadge");
    if(badge){ badge.hidden = fresh.length === 0; badge.textContent = String(fresh.length); }
    const list = noorResvFilter === "all" ? all : all.filter(function(r){ return (r.status||"new") === noorResvFilter; });
    if(!list.length){ box.innerHTML = '<div class="empty-note">مفيش حجوزات في القسم ده.</div>'; return; }
    box.innerHTML = list.map(function(r){
        const st = r.status || "new";
        const stLabel = st === "new" ? "جديد" : st === "told" ? "اتكلمنا معاه" : st === "done" ? "تم" : st === "cancelled" ? "ملغي" : st;
        const phone = String(r.phone||"");
        return '<div class="resv-row" data-resv-id="'+r.id+'">'
            + '<div class="resv-main"><strong>'+ (r.customerName||"عميل") +'</strong>'
            + ' <span class="resv-prod">'+ (r.productName||"صنف غير محدد") +'</span></div>'
            + '<div class="resv-meta"><span class="resv-st resv-st-'+st+'">'+stLabel+'</span>'
            + ' <span class="muted">'+ noorResvFmt(r.createdAt) +'</span>'
            + (r.holdUntil ? ' <span class="muted">⏳ '+(Number(r.holdUntil)>Date.now() ? "محجوز لحد "+noorResvFmt(Number(r.holdUntil)) : "انتهت مهلة الحجز")+'</span>' : (r.note ? ' <span class="muted">'+escapeHTML(String(r.note).slice(0,80))+'</span>' : ''))
            + '</div>'
            + '<div class="resv-actions">'
            + '<a class="btn btn-secondary btn-sm" href="tel:'+phone+'">اتصال</a>'
            + '<a class="btn btn-secondary btn-sm" target="_blank" rel="noopener" href="'+noorResvWa(phone)+'">واتساب</a>'
            + (st === "new" ? '<button class="btn btn-secondary btn-sm" data-resv-set="told" data-resv-id="'+r.id+'">اتكلمنا معاه</button>' : '')
            + (st !== "done" && st !== "cancelled" ? '<button class="btn btn-primary btn-sm" data-resv-set="done" data-resv-id="'+r.id+'">تم</button>' : '')
            + (st !== "cancelled" ? '<button class="btn btn-secondary btn-sm" data-resv-set="cancelled" data-resv-id="'+r.id+'">إلغاء</button>' : '')
            + '</div></div>';
    }).join("");
    box.querySelectorAll("[data-resv-set]").forEach(function(b){
        b.addEventListener("click", function(){ setReservationStatus(b.getAttribute("data-resv-id"), b.getAttribute("data-resv-set")); });
    });
}
async function setReservationStatus(id, status){
    try{
        await updateDoc(doc(db,"reservations",id),{ status: status, handledAt: serverTimestamp(), handledBy: (auth.currentUser && auth.currentUser.email) || "" });
    }catch(e){ alert("تعذر تحديث الحجز: " + (e && (e.code||e.message))); }
}
function subscribeReservations(){
    try{
        onSnapshot(collection(db,"reservations"), snapshot=>{
            noorReservationsCache = snapshot.docs.map(function(d){ return Object.assign({id:d.id}, d.data()); })
                .sort(function(a,b){ const ta=a.createdAt&&a.createdAt.toMillis?a.createdAt.toMillis():0; const tb=b.createdAt&&b.createdAt.toMillis?b.createdAt.toMillis():0; return tb-ta; });
            renderReservations();
        }, function(err){
            const box = document.getElementById("reservationsList");
            if(box) box.innerHTML = '<div class="empty-note">تعذر تحميل الحجوزات: '+ (err && (err.code||err.message)) +'</div>';
        });
        document.querySelectorAll("[data-resv-filter]").forEach(function(b){
            b.addEventListener("click", function(){ noorResvFilter = b.getAttribute("data-resv-filter"); renderReservations(); });
        });
    }catch(e){ console.warn("subscribeReservations", e); }
}
function subscribeQuoteRequests(){
    onSnapshot(collection(db,"quoteRequests"), snapshot=>{
        quoteRequests=snapshot.docs.map(d=>({id:d.id,...d.data()}));
        quoteRequests.sort((a,b)=>getTime(b.createdAt)-getTime(a.createdAt));
        renderQuoteRequests();
    }, error=>{
        console.error("Quote requests listener:",error);
        const el=document.getElementById("quoteRequestsList");
        if(el) el.textContent="تعذر تحميل طلبات التسعير. تأكد من صلاحيات Firebase.";
    });
}

function renderQuoteRequests(){
    const container=document.getElementById("quoteRequestsList");
    if(!container) return;
    const pending=quoteRequests.filter(q=>q.status==="new").length;
    const badge=document.getElementById("quotesBadge");
    if(badge) badge.textContent=String(pending);
    if(!quoteRequests.length){container.innerHTML='<div class="empty"><i class="fa-solid fa-tags"></i><p>لا توجد طلبات تسعير حتى الآن.</p></div>';return;}
    container.innerHTML=quoteRequests.map(q=>{
        const status=q.status==="priced"?"تم تحديد السعر":q.status==="accepted"?"وافق العميل":q.status==="rejected"?"رفض العميل":"بانتظار التسعير";
        const customerImageRequest=q.requestType==="customer_image";
        const img=q.productImage && /^https?:/i.test(q.productImage) ? `<a href="${q.productImage}" target="_blank" rel="noopener"><img src="${q.productImage}" alt="صورة المنتج" loading="lazy" style="width:100px;height:100px;object-fit:contain;border-radius:12px;background:#f8fafc"></a>` : q.productImage && /^data:image\//i.test(q.productImage) ? `<img src="${q.productImage}" alt="صورة المنتج" loading="lazy" style="width:100px;height:100px;object-fit:contain;border-radius:12px;background:#f8fafc">` : '<div style="width:100px;height:100px;display:grid;place-items:center;background:#f1f5f9;border-radius:12px">لا توجد صورة</div>';
        return `<div class="panel" style="margin-bottom:14px;border:1px solid var(--border);padding:16px"><div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">${img}<div style="flex:1;min-width:180px"><h3 style="margin:0 0 8px">${escapeHTML(q.productName||(customerImageRequest?"صورة من العميل":"منتج"))}</h3><div>العميل: <strong>${escapeHTML(q.customerName||"عميل")}</strong></div><div style="font-size:12px;color:#64748b;margin:5px 0">${customerImageRequest?"نوع الطلب: تسعير صورة أرسلها العميل":`السعر المعروض: ${money(q.listedPrice||0)}`} · الحالة: ${status}</div>${q.customerNote?`<div style="margin:8px 0;padding:9px 11px;background:rgba(100,116,139,.08);border-radius:10px;line-height:1.8">تفاصيل العميل: ${escapeHTML(q.customerNote)}</div>`:""}<div style="margin:8px 0;color:${q.status==="priced"&&q.price!==undefined?'#15803d':'#64748b'};font-weight:800">السعر المرسل للعميل: ${q.status==="priced"&&q.price!==undefined?money(q.price):"----"}</div><label style="display:block;margin:10px 0 5px">السعر النهائي (جنيه)</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="quote-price-${q.id}" type="number" min="0" step="0.01" value="${q.price!==undefined?Number(q.price):""}" placeholder="اكتب السعر" class="form-control" style="max-width:220px"><button class="btn btn-primary" onclick="saveQuotePrice('${q.id}')"><i class="fa-solid fa-paper-plane"></i> إرسال السعر للعميل</button><button class="btn btn-secondary" onclick="openCustomerChatFromQuote('${q.customerId||""}')">فتح دردشة العميل</button></div></div></div></div>`;
    }).join("");
}

window.saveQuotePrice=async function(id){
    const q=quoteRequests.find(item=>item.id===id); if(!q) return;
    const input=document.getElementById("quote-price-"+id); const price=Number(input?.value);
    if(!Number.isFinite(price)||price<0){toast("اكتب سعرًا صحيحًا", "error");return;}
    try{
        await updateDoc(doc(db,"quoteRequests",id),{price,status:"priced",updatedAt:serverTimestamp(),pricedBy:"admin"});
        const pricedItemLabel=q.requestType==="customer_image"?"الصورة التي أرسلتها":(q.productName||"المنتج الذي طلبته");
        const __n4=await addDoc(collection(db,"notifications"),{target:"customer",targetId:q.customerId,customerId:q.customerId,title:"تم تحديد السعر",message:`السعر النهائي لـ ${pricedItemLabel} هو ${money(price)}. افتح المتجر لمراجعة التفاصيل.`,type:"general",read:false,readByCustomer:false,createdBy:"admin",createdAt:serverTimestamp(),quoteRequestId:id});noorInstantNotify("notification",__n4.id);
        if(q.customerId){await addDoc(collection(db,"customers",q.customerId,"messages"),{sender:"admin",type:"text",text:`تم تحديد السعر النهائي لـ ${pricedItemLabel}: ${money(price)}`,quoteRequestId:id,readByCustomer:false,createdAt:serverTimestamp()}); await setDoc(doc(db,"customers",q.customerId),{lastMessage:`تم تحديد السعر: ${money(price)}`,lastMessageAt:serverTimestamp()},{merge:true});}
        toast("تم حفظ السعر وإرساله للعميل بنجاح");
    }catch(error){console.error(error);toast("تعذر إرسال السعر. راجع اتصال وصلاحيات Firebase", "error");}
};

window.openCustomerChatFromQuote=function(customerId){
    if(!customerId){toast("لا يوجد معرّف للعميل", "error");return;}
    const chatNav=document.querySelector('[data-page="chat"]'); if(chatNav) chatNav.click();
    const found=customers.find(c=>c.id===customerId);
    if(found && typeof window.selectCustomer==="function") window.selectCustomer(found);
    else toast("لم يتم العثور على حساب العميل في القائمة", "error");
};

/* ================= INIT ================= */
configureAdminStoreMode();

// Products are fetched only when the Products page is opened; keep first dashboard load light.
/* v415: الطلبات والعملاء ما يبدأوش قبل الجلسة وتسجيل الإدارة؛
   البدء المبكر كان بيخلي المستمع يفشل مرة ويفضل صفر/جاري التحميل. */
let noorCoreDashboardStarted=false;
function noorStartCoreDashboard(){
    if(noorCoreDashboardStarted) return;
    noorCoreDashboardStarted=true;
    lazySectionsLoaded.orders=true;
    subscribeOrders();
    ensureCustomersSubscription();
}
Promise.race([
    window.__noorAdminSessionReady,
    new Promise(r=>setTimeout(r,9000))
]).finally(noorStartCoreDashboard);
setTimeout(noorStartCoreDashboard,10000);
// الأقسام الثقيلة (العملاء، الأقساط، طلبات التسعير) تُحمّل عند فتحها لأول مرة.
// هذا يقلل قراءات Firestore المتزامنة ويجعل لوحة التحكم الرئيسية أسرع.


/* ===== NOOR ADMIN OPERATIONS SUITE v1 ===== */
let noorLastStockSnapshot=new Map();let noorRestockWatcherStarted=false;
function noorStartRestockWatcher(){if(noorRestockWatcherStarted)return;noorRestockWatcherStarted=true;onSnapshot(collection(db,'products'),async snap=>{for(const change of snap.docChanges()){const d=change.doc.data(),id=change.doc.id,previous=noorLastStockSnapshot.get(id);const stock=Number(d.stock||0);if(change.type==='modified'&&previous!==undefined&&previous<=0&&stock>0){try{const alerts=await getDocs(query(collection(db,'restockAlerts'),where('productId','==',id),where('status','==','waiting')));for(const alert of alerts.docs){const x=alert.data();const __n5=await addDoc(collection(db,'notifications'),{target:'customer',targetId:x.customerId,title:'المنتج رجع متاح 🎉',message:`المنتج ${d.name||x.productName||'الذي تتابعه'} أصبح متاحًا الآن في المتجر.`,type:'restock',productId:id,createdAt:serverTimestamp()});noorInstantNotify('notification',__n5.id);await updateDoc(alert.ref,{status:'notified',notifiedAt:serverTimestamp()});}}catch(e){console.warn('Restock notification failed',e);}}noorLastStockSnapshot.set(id,stock);}},e=>console.warn('Restock watcher',e));}
window.__noorAdminSessionReady.finally(()=>noorStartRestockWatcher());

const noorAdminExtraCSS=document.createElement('style');noorAdminExtraCSS.textContent=`.noor-admin-extra{padding:18px}.noor-admin-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}.noor-admin-card{background:var(--card,#fff);border:1px solid var(--border,#e5e7eb);border-radius:14px;padding:14px;margin:10px 0}.noor-admin-card input,.noor-admin-card select,.noor-admin-card textarea{width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:9px;margin:5px 0 10px;box-sizing:border-box}.noor-admin-card button{border:0;border-radius:9px;padding:9px 12px;background:var(--primary,#f97316);color:#fff;font-weight:800;cursor:pointer}.noor-kanban{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}.noor-kanban-col{background:#f1f5f9;border-radius:13px;padding:10px;min-height:120px}.noor-kanban-item{background:#fff;border-radius:10px;padding:10px;margin:8px 0;box-shadow:0 2px 7px #0001;font-size:12px}.noor-admin-muted{font-size:12px;color:#64748b}`;document.head.appendChild(noorAdminExtraCSS);
const noorAdminNav=document.querySelector('.menu-item[data-page="orders"]');
if(noorAdminNav){const b=noorAdminNav.cloneNode(true);b.dataset.page='loyalty';b.innerHTML='<i class="fa-solid fa-star"></i><span>النقاط والمكافآت</span>';b.addEventListener('click',()=>{document.querySelectorAll('.menu-item').forEach(x=>x.classList.remove('active'));b.classList.add('active');window.showPage('loyalty');document.getElementById('sidebar')?.classList.remove('open');});noorAdminNav.parentElement.insertBefore(b,noorAdminNav.nextSibling);}
const extraPages=`
<section class="page" id="page-loyalty"><div class="panel"><div class="panel-header"><div><div class="panel-title">نظام النقاط والمكافآت</div><div class="panel-subtitle">إضافة وخصم النقاط يدويًا، مع تسجيل السبب وسجل العمليات</div></div></div><div class="panel-body noor-admin-extra"><div class="noor-admin-grid"><div class="noor-admin-card"><h3>إعدادات المكافآت</h3><label>كل كام جنيه = نقطة واحدة</label><input id="noorPointsPerMoney" type="number" min="1" value="10"><label>عدد النقاط المطلوبة للخصم</label><input id="noorRedeemPoints" type="number" min="1" value="100"><label>قيمة الخصم بالجنيه</label><input id="noorRedeemValue" type="number" min="1" value="10"><button onclick="noorSaveLoyaltySettings()">حفظ الإعدادات</button></div><div class="noor-admin-card"><h3>تعديل رصيد عميل</h3><input id="noorLoyaltyCustomerSearch" placeholder="ابحث بالاسم أو الهاتف" oninput="noorRenderLoyaltyCustomers()"><div id="noorLoyaltyCustomers">جاري تحميل العملاء…</div><input id="noorLoyaltyAmount" type="number" min="1" placeholder="عدد النقاط"><select id="noorLoyaltyAction"><option value="add">إضافة نقاط</option><option value="subtract">خصم نقاط</option><option value="set">تحديد الرصيد</option></select><input id="noorLoyaltyReason" placeholder="سبب الإضافة أو الخصم"><button onclick="noorApplyLoyaltyChange()">تنفيذ العملية</button><hr><button type="button" onclick="noorRedeemCustomerPoints()" style="background:#0f766e">استبدال نقاط العميل بكود خصم</button><p class="noor-admin-muted">لا يمكن أن يصبح رصيد العميل أقل من صفر. كل حركة تُسجل في سجل مستقل.</p></div></div><div class="noor-admin-card"><h3>طلبات نقاط بانتظار الموافقة</h3><p class="noor-admin-muted">لن تُضاف أي نقاط لرصيد العميل قبل موافقتك هنا.</p><div id="noorPendingLoyaltyRequests">جاري تحميل الطلبات...</div></div><div class="noor-admin-card"><h3>سجل أحدث حركات النقاط</h3><div id="noorLoyaltyLog">اختر عميلًا لعرض سجله.</div></div></div></div></section>
<section class="page" id="page-shippingzones"><div class="panel"><div class="panel-header"><div><div class="panel-title">مناطق الشحن</div><div class="panel-subtitle">أضف مناطق التوصيل وحدد سعر كل منطقة</div></div></div><div class="panel-body noor-admin-extra"><div class="noor-admin-card"><div class="noor-admin-grid"><div><label>اسم المنطقة</label><input id="noorZoneName" placeholder="مثال: المحلة الكبرى"></div><div><label>سعر الشحن</label><input id="noorZoneFee" type="number" min="0" placeholder="السعر بالجنيه"></div></div><button onclick="noorAddShippingZone()">إضافة المنطقة</button></div><div id="noorZonesList"></div></div></div></section>
<section class="page" id="page-returns"><div class="panel"><div class="panel-header"><div><div class="panel-title">طلبات الإرجاع والاستبدال</div><div class="panel-subtitle">راجع الطلب والسبب ثم حدّث حالة الطلب</div></div></div><div class="panel-body noor-admin-extra"><div id="noorReturnRequests">جاري تحميل الطلبات...</div></div></div></section>
<section class="page" id="page-paymob-money"><div class="panel"><div class="panel-header"><div><div class="panel-title">أموال Paymob</div><div class="panel-subtitle">معاملات فودافون كاش المؤكدة تلقائيًا من طلبات المتجر</div></div></div><div class="panel-body noor-admin-extra"><div id="noorPaymobMoney">جاري حساب الأموال…</div><div class="noor-admin-card"><h3>السحب</h3><p class="noor-admin-muted">السحب الفعلي يتم من لوحة Paymob إلى الحساب أو المحفظة المسجلة عندهم، وليس من كود المتجر. المتجر لا يخزن بيانات بنكية ولا مفاتيح سرية. الرصيد القابل للسحب والرسوم ومواعيد التسوية تظهر في Paymob وقد تختلف عن إجمالي الطلبات هنا.</p><label>مبلغ طلب السحب (جنيه)</label><input id="noorPaymobWithdrawAmount" type="number" min="1" step="0.01" placeholder="مثال: 500"><button type="button" onclick="noorCreatePaymobWithdrawal()">إنشاء طلب سحب وإتمام في Paymob</button> <button type="button" style="background:#0f766e" onclick="noorRenderPaymobMoney()">تحديث الأرقام</button><div id="noorPaymobWithdrawals" style="margin-top:14px">جاري تحميل طلبات السحب…</div></div></div></div></section>
<section class="page" id="page-fulfillment"><div class="panel"><div class="panel-header"><div><div class="panel-title">لوحة تجهيز الطلبات</div><div class="panel-subtitle">تابع كل طلب من الجديد حتى التسليم</div></div></div><div class="panel-body noor-admin-extra"><div id="noorFulfillmentBoard" class="noor-kanban"></div></div></div></section>`;
document.querySelector('main')?.insertAdjacentHTML('beforeend',extraPages);
const noorExtraMenuItems=[['paymob-money','أموال Paymob','fa-wallet'],['fulfillment','مراحل تجهيز الطلبات','fa-boxes-stacked'],['shippingzones','مناطق الشحن','fa-map-location-dot'],['returns','الإرجاع والاستبدال','fa-rotate-left']];
const anchor=document.querySelector('.menu-item[data-page="orders"]');if(anchor){let after=anchor;for(const [page,label,ico] of noorExtraMenuItems){const b=anchor.cloneNode(true);b.dataset.page=page;b.innerHTML=`<i class="fa-solid ${ico}"></i><span>${label}</span>`;b.addEventListener('click',()=>{document.querySelectorAll('.menu-item').forEach(x=>x.classList.remove('active'));b.classList.add('active');window.showPage(page);document.getElementById('sidebar')?.classList.remove('open');});after.parentElement.insertBefore(b,after.nextSibling);after=b;}}
const oldShowPage=window.showPage;window.showPage=function(page){oldShowPage(page);if(page==='loyalty'){if(!customersSubscriptionStarted){customersSubscriptionStarted=true;subscribeCustomers();}noorLoadLoyaltySettings();noorSubscribePendingLoyaltyRequests();}if(page==='shippingzones')noorSubscribeZones();if(page==='returns')noorSubscribeReturns();if(page==='fulfillment')noorRenderFulfillment();if(page==='paymob-money'){noorRenderPaymobMoney();noorSubscribePaymobWithdrawals();}};
const oldPageTitle=document.getElementById('pageTitle');
let noorSelectedLoyaltyCustomer=null,noorZoneUnsub=null,noorReturnsUnsub=null,noorZoneRows=[];
let noorPendingLoyaltyUnsub=null;
window.noorSubscribePendingLoyaltyRequests=function(){
 if(noorPendingLoyaltyUnsub)return;
 const host=document.getElementById('noorPendingLoyaltyRequests');
 noorPendingLoyaltyUnsub=onSnapshot(query(collection(db,'loyaltyRequests'),where('status','==','pending'),limit(100)),snap=>{
  const el=document.getElementById('noorPendingLoyaltyRequests');if(!el)return;
  if(snap.empty){el.innerHTML='<p class="noor-admin-muted">لا توجد طلبات نقاط معلّقة.</p>';return;}
  const rows=snap.docs.slice().sort((x,y)=>{const a=x.data().createdAt?.toMillis?.()||0,b=y.data().createdAt?.toMillis?.()||0;return b-a;});
  el.innerHTML=rows.map(d=>{const r=d.data();return `<div class="noor-admin-card" style="border-right:4px solid #f59e0b"><b>${escapeHTML(r.customerName||'عميل')}</b> — ${escapeHTML(r.customerPhone||'')}<p>طلب رقم: <strong>${escapeHTML(r.orderId||'-')}</strong></p><p>قيمة الطلب: ${money(r.orderTotal||0)} · النقاط المطلوبة: <strong>${Number(r.points||0)}</strong></p><div class="noor-admin-muted">${escapeHTML(r.reason||'نقاط طلب')}</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button type="button" style="background:#15803d" onclick="noorReviewLoyaltyRequest('${d.id}','approved')">موافقة وإضافة النقاط</button><button type="button" style="background:#b91c1c" onclick="noorReviewLoyaltyRequest('${d.id}','rejected')">رفض الطلب</button></div></div>`;}).join('');
 },err=>{console.error('Pending loyalty requests',err);const el=document.getElementById('noorPendingLoyaltyRequests');if(el)el.innerHTML='<p class="noor-admin-muted">تعذر تحميل طلبات النقاط. راجع صلاحيات Firebase.</p>';});
};
window.noorReviewLoyaltyRequest=async function(requestId,decision){
 if(!['approved','rejected'].includes(decision))return;
 try{
  const requestRef=doc(db,'loyaltyRequests',requestId);
  let customerId='',points=0,customerName='',orderId='';
  await runTransaction(db,async tx=>{
   const reqSnap=await tx.get(requestRef);if(!reqSnap.exists())throw new Error('REQUEST_NOT_FOUND');
   const r=reqSnap.data();if(r.status!=='pending')throw new Error('ALREADY_REVIEWED');
   customerId=r.customerId;points=Math.max(0,Math.floor(Number(r.points)||0));customerName=r.customerName||'';orderId=r.orderId||'';
   if(decision==='approved'){
    const customerRef=doc(db,'customers',customerId);const customerSnap=await tx.get(customerRef);
    const oldBalance=Math.max(0,Number(customerSnap.data()?.loyaltyPoints)||0),newBalance=oldBalance+points;
    const historyRef=doc(collection(db,'customers',customerId,'loyaltyHistory'));
    tx.set(customerRef,{loyaltyPoints:newBalance,loyaltyPointsUpdatedAt:serverTimestamp()},{merge:true});
    tx.set(historyRef,{amount:points,oldBalance,newBalance,reason:`اعتماد مكافأة طلب رقم ${orderId}`,action:'earn',orderId,requestId,createdAt:serverTimestamp(),approvedBy:'admin'});
   }
   tx.update(requestRef,{status:decision,reviewedAt:serverTimestamp(),reviewedBy:'admin'});
  });
  try{const __n6=await addDoc(collection(db,'notifications'),{target:'customer',targetId:customerId,customerId,title:decision==='approved'?'تم اعتماد نقاط المكافأة ⭐':'تم رفض نقاط المكافأة',message:decision==='approved'?`تم اعتماد ${points} نقطة وإضافتها إلى رصيدك عن الطلب رقم ${orderId}.`:`لم تتم الموافقة على نقاط الطلب رقم ${orderId}. يمكنك التواصل مع المتجر للاستفسار.`,type:'loyalty',read:false,readByCustomer:false,createdAt:serverTimestamp()});noorInstantNotify('notification',__n6.id);}catch(e){console.warn('Loyalty notification failed',e);}
  const c=(customers||[]).find(x=>x.id===customerId);if(c&&decision==='approved')c.loyaltyPoints=Math.max(0,Number(c.loyaltyPoints)||0)+points;
  noorRenderLoyaltyCustomers();if(noorSelectedLoyaltyCustomer?.id===customerId)await noorSelectLoyaltyCustomer(customerId);
  toast(decision==='approved'?`تم اعتماد ${points} نقطة وإضافتها للعميل`:'تم رفض طلب النقاط');
 }catch(e){console.error(e);toast(e.message==='ALREADY_REVIEWED'?'تمت مراجعة هذا الطلب من قبل':'تعذر مراجعة طلب النقاط','error');}
};
async function noorLoadLoyaltySettings(){try{const snap=await getDoc(doc(db,'settings','loyalty'));const d=snap.exists()?snap.data():{};document.getElementById('noorPointsPerMoney').value=d.moneyPerPoint||10;document.getElementById('noorRedeemPoints').value=d.redeemPoints||100;document.getElementById('noorRedeemValue').value=d.redeemValue||10;noorRenderLoyaltyCustomers();}catch(e){console.error(e);}}
window.noorSaveLoyaltySettings=async function(){try{await setDoc(doc(db,'settings','loyalty'),{moneyPerPoint:Math.max(1,Number(document.getElementById('noorPointsPerMoney').value)||10),redeemPoints:Math.max(1,Number(document.getElementById('noorRedeemPoints').value)||100),redeemValue:Math.max(1,Number(document.getElementById('noorRedeemValue').value)||10),updatedAt:serverTimestamp()},{merge:true});toast('تم حفظ إعدادات النقاط');}catch(e){console.error(e);toast('تعذر حفظ الإعدادات','error');}};
window.noorRenderLoyaltyCustomers=function(){const q=(document.getElementById('noorLoyaltyCustomerSearch')?.value||'').toLowerCase();const list=(customers||[]).filter(c=>[c.name,c.phone,c.id].some(v=>String(v||'').toLowerCase().includes(q))).slice(0,60);const el=document.getElementById('noorLoyaltyCustomers');if(!el)return;el.innerHTML=list.length?list.map(c=>`<button type="button" style="display:block;width:100%;margin:4px 0;background:${noorSelectedLoyaltyCustomer?.id===c.id?'#0f766e':'#475569'}" onclick="noorSelectLoyaltyCustomer('${c.id}')">${escapeHTML(c.name||'عميل')} — ${escapeHTML(c.phone||'بدون هاتف')} · ${Number(c.loyaltyPoints||0)} نقطة</button>`).join(''):'<span class="noor-admin-muted">لا توجد نتائج مطابقة.</span>';};
window.noorSelectLoyaltyCustomer=async function(id){noorSelectedLoyaltyCustomer=(customers||[]).find(c=>c.id===id)||null;if(!noorSelectedLoyaltyCustomer)return;noorRenderLoyaltyCustomers();try{const snap=await getDocs(query(collection(db,'customers',id,'loyaltyHistory'),orderBy('createdAt','desc'),limit(30)));document.getElementById('noorLoyaltyLog').innerHTML=snap.empty?'لا توجد حركات مسجلة.':snap.docs.map(d=>{const x=d.data();return `<div class="noor-admin-card"><b>${Number(x.amount)>0?'+':''}${Number(x.amount||0)} نقطة</b> — ${escapeHTML(x.reason||'تعديل')}<div class="noor-admin-muted">${x.createdAt?.toDate?x.createdAt.toDate().toLocaleString('ar-EG'):''}</div></div>`}).join('');}catch(e){console.warn(e);}};
window.noorApplyLoyaltyChange=async function(){
 const c=noorSelectedLoyaltyCustomer;
 const raw=Number(document.getElementById('noorLoyaltyAmount')?.value);
 const action=document.getElementById('noorLoyaltyAction')?.value||'add';
 const reason=document.getElementById('noorLoyaltyReason')?.value.trim()||'';
 if(!c||!Number.isFinite(raw)||raw<0||!reason){toast('اختر عميلًا وأدخل عدد النقاط والسبب','error');return;}
 try{
  const ref=doc(db,'customers',c.id),historyRef=doc(collection(db,'customers',c.id,'loyaltyHistory'));
  let delta=0,newBalance=0,oldBalance=0;
  await runTransaction(db,async tx=>{
   const snap=await tx.get(ref);
   oldBalance=Math.max(0,Number(snap.data()?.loyaltyPoints)||0);
   newBalance=action==='set'?raw:action==='subtract'?Math.max(0,oldBalance-raw):oldBalance+raw;
   delta=newBalance-oldBalance;
   tx.set(ref,{loyaltyPoints:newBalance,loyaltyPointsUpdatedAt:serverTimestamp()},{merge:true});
   tx.set(historyRef,{amount:delta,oldBalance,newBalance,reason,action,source:'admin',createdAt:serverTimestamp()});
  });
  c.loyaltyPoints=newBalance;
  toast(`تم تحديث رصيد العميل إلى ${newBalance} نقطة`);
  noorRenderLoyaltyCustomers();
  await noorSelectLoyaltyCustomer(c.id);
 }catch(e){console.error(e);toast('تعذر تعديل النقاط','error');}
};
window.noorRedeemCustomerPoints=async function(){
 const c=noorSelectedLoyaltyCustomer;
 if(!c){toast('اختر العميل أولًا','error');return;}
 try{
  const settingsSnap=await getDoc(doc(db,'settings','loyalty'));
  const cfg=settingsSnap.exists()?settingsSnap.data():{};
  const required=Math.max(1,Number(cfg.redeemPoints)||100),value=Math.max(1,Number(cfg.redeemValue)||10);
  const code='NOOR'+Math.random().toString(36).slice(2,9).toUpperCase();
  const customerRef=doc(db,'customers',c.id),couponRef=doc(collection(db,'coupons'));
  const historyRef=doc(collection(db,'customers',c.id,'loyaltyHistory'));
  let newBalance=0;
  await runTransaction(db,async tx=>{
   const snap=await tx.get(customerRef);
   const balance=Math.max(0,Number(snap.data()?.loyaltyPoints)||0);
   if(balance<required)throw new Error('NOT_ENOUGH_POINTS');
   newBalance=balance-required;
   tx.update(customerRef,{loyaltyPoints:newBalance,loyaltyPointsUpdatedAt:serverTimestamp()});
   tx.set(couponRef,{code,type:'fixed',value,minOrder:0,maxDiscount:value,active:true,customerId:c.id,customerName:c.name||'',source:'loyalty',usageLimit:1,usedCount:0,createdAt:serverTimestamp()});
   tx.set(historyRef,{amount:-required,oldBalance:balance,newBalance,reason:`استبدال ${required} نقطة بكود خصم ${value} جنيه`,action:'redeem',source:'admin',createdAt:serverTimestamp()});
  });
  try{const __n7=await addDoc(collection(db,'notifications'),{target:'customer',targetId:c.id,title:'مكافأة نقاط جديدة 🎁',message:`تم استبدال ${required} نقطة بكود خصم بقيمة ${value} جنيه. كودك: ${code} (مخصص لحسابك ويُستخدم مرة واحدة).`,type:'coupon',createdAt:serverTimestamp()});noorInstantNotify('notification',__n7.id);}catch(notificationError){console.warn('Loyalty coupon notification failed',notificationError);}
  c.loyaltyPoints=newBalance;
  toast(`تم إصدار الكود ${code} وخصم ${required} نقطة`);
  noorRenderLoyaltyCustomers();
  await noorSelectLoyaltyCustomer(c.id);
 }catch(e){console.error(e);toast(e.message==='NOT_ENOUGH_POINTS'?'رصيد العميل لا يكفي لاستبدال النقاط':'تعذر إصدار كود الخصم','error');}
};
window.noorSubscribeZones=function(){if(noorZoneUnsub)return;noorZoneUnsub=onSnapshot(collection(db,'shippingZones'),snap=>{noorZoneRows=snap.docs.map(d=>({id:d.id,...d.data()}));const el=document.getElementById('noorZonesList');if(el)el.innerHTML=noorZoneRows.map(z=>`<div class="noor-admin-card"><div class="noor-admin-grid"><div><b>${escapeHTML(z.name||'منطقة')}</b><div class="noor-admin-muted">${money(z.fee||0)} ${z.active===false?'· متوقفة':'· مفعلة'}</div></div><div><button onclick="noorToggleZone('${z.id}',${z.active!==false})">${z.active===false?'تفعيل':'إيقاف'}</button> <button onclick="noorEditZone('${z.id}')" style="background:#0f766e">تعديل</button> <button onclick="noorDeleteZone('${z.id}')" style="background:#b91c1c">حذف</button></div></div></div>`).join('')||'لا توجد مناطق بعد.';});};
window.noorAddShippingZone=async function(){const name=document.getElementById('noorZoneName').value.trim(),fee=Number(document.getElementById('noorZoneFee').value);if(!name||!Number.isFinite(fee)||fee<0){toast('أدخل اسم المنطقة وسعرًا صحيحًا','error');return;}try{await addDoc(collection(db,'shippingZones'),{name,fee,active:true,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});document.getElementById('noorZoneName').value='';document.getElementById('noorZoneFee').value='';toast('تمت إضافة منطقة الشحن');}catch(e){console.error(e);toast('تعذرت إضافة المنطقة','error');}};
window.noorToggleZone=async function(id,active){try{await updateDoc(doc(db,'shippingZones',id),{active:!active,updatedAt:serverTimestamp()});}catch(e){toast('تعذر تحديث المنطقة','error');}};
window.noorDeleteZone=async function(id){if(!confirm('حذف منطقة الشحن؟'))return;try{await deleteDoc(doc(db,'shippingZones',id));toast('تم حذف المنطقة');}catch(e){toast('تعذر الحذف','error');}};
window.noorEditZone=async function(id){const zone=noorZoneRows.find(z=>z.id===id);if(!zone)return;const name=prompt('اسم منطقة الشحن:',zone.name||'');if(name===null)return;const cleanName=name.trim();if(!cleanName){toast('اكتب اسم المنطقة','error');return;}const rawFee=prompt('تكلفة الشحن بالجنيه:',String(zone.fee??0));if(rawFee===null)return;const fee=Number(rawFee);if(!Number.isFinite(fee)||fee<0){toast('أدخل سعر شحن صحيحًا','error');return;}try{await updateDoc(doc(db,'shippingZones',id),{name:cleanName,fee,updatedAt:serverTimestamp()});toast('تم تحديث منطقة الشحن');}catch(e){console.error(e);toast('تعذر تعديل منطقة الشحن','error');}};
window.noorSubscribeReturns=function(){if(noorReturnsUnsub)return;noorReturnsUnsub=onSnapshot(query(collection(db,'returnRequests'),orderBy('createdAt','desc'),limit(150)),snap=>{const el=document.getElementById('noorReturnRequests');if(!el)return;el.innerHTML=snap.empty?'لا توجد طلبات إرجاع أو استبدال.':snap.docs.map(d=>{const x=d.data();return `<div class="noor-admin-card"><b>${x.type==='exchange'?'استبدال':'إرجاع'} · طلب #${escapeHTML(x.orderId||d.id)}</b><p>${escapeHTML(x.customerName||'')} — ${escapeHTML(x.customerPhone||'')}</p><p>${escapeHTML(x.reason||'')}</p><div class="noor-admin-muted">الحالة: ${escapeHTML(x.status||'pending')}</div><select id="noorRetStatus-${d.id}">${[['pending','قيد المراجعة'],['approved','مقبول'],['rejected','مرفوض'],['completed','تم التنفيذ']].map(([v,l])=>`<option value="${v}"${(x.status||'pending')===v?' selected':''}>${l}</option>`).join('')}</select><button onclick="noorUpdateReturn('${d.id}')">حفظ الحالة</button></div>`}).join('');});};
window.noorUpdateReturn=async function(id){
 const status=document.getElementById('noorRetStatus-'+id)?.value||'pending';
 const labels={pending:'قيد المراجعة',approved:'تم قبول الطلب',rejected:'تم رفض الطلب',completed:'تم تنفيذ الطلب'};
 if(!Object.prototype.hasOwnProperty.call(labels,status)){toast('حالة غير صحيحة','error');return;}
 try{
  const ref=doc(db,'returnRequests',id),snap=await getDoc(ref);
  if(!snap.exists()){toast('طلب الإرجاع غير موجود','error');return;}
  const data=snap.data();
  await updateDoc(ref,{status,updatedAt:serverTimestamp()});
  let refundNote='';
  if(status==='completed'&&data.type!=='exchange'&&data.orderId){
   try{const rr=await window.noorSetOrderStatusWithRefund(String(data.orderId),'returned',{source:'admin_return',confirmed:true});if(rr.refunded)refundNote=' ورجعنا '+rr.amount+' جنيه لرصيد العميل.';}
   catch(refundError){console.warn('Return refund',refundError);refundNote=' بس تعذر إرجاع رصيد/بطاقة الطلب تلقائيًا، راجعه من الطلبات.';}
  }
  if(data.customerId){
   try{const __n8=await addDoc(collection(db,'notifications'),{target:'customer',targetId:data.customerId,title:'تحديث طلب الإرجاع / الاستبدال',message:`تم تحديث حالة طلبك رقم ${data.orderId||''} إلى: ${labels[status]}.`,type:'return',orderId:data.orderId||null,createdAt:serverTimestamp()});noorInstantNotify('notification',__n8.id);}
   catch(notificationError){console.warn('Return status notification failed',notificationError);}
  }
  toast('تم تحديث حالة الطلب وإبلاغ العميل'+refundNote);
 }catch(e){console.error(e);toast('تعذر تحديث الحالة','error');}
};
window.noorRenderFulfillment=function(){const el=document.getElementById('noorFulfillmentBoard');if(!el)return;const stages=[['new','طلبات جديدة'],['processing','قيد التجهيز'],['shipping','تم الشحن'],['completed','تم التسليم']];el.innerHTML=stages.map(([status,label])=>`<div class="noor-kanban-col"><h3>${label}</h3>${(orders||[]).filter(o=>(o.status||'new')===status&&!((o.paymentMethod==='vodafone_cash'||o.paymentMethod==='paymob_vodafone_cash')&&o.paymentStatus!=='paid')).map(o=>`<div class="noor-kanban-item"><b>${escapeHTML(o.customerName||'عميل')}</b><div>طلب #${escapeHTML(o.id)}</div><div>${money(o.total||0)}</div><div class="noor-admin-muted">${(o.items||[]).map(i=>`${escapeHTML(i.name)} × ${Number(i.quantity||1)}`).join('، ')}</div><select onchange="noorSetOrderStage('${o.id}',this.value)"><option value="new" ${status==='new'?'selected':''}>جديد</option><option value="processing" ${status==='processing'?'selected':''}>قيد التجهيز</option><option value="shipping" ${status==='shipping'?'selected':''}>تم الشحن</option><option value="completed" ${status==='completed'?'selected':''}>تم التسليم</option></select><button onclick="noorPrintInvoice('${o.id}')">فاتورة PDF / طباعة</button></div>`).join('')||'<div class="noor-admin-muted">لا توجد طلبات</div>'}</div>`).join('');};
window.noorRenderPaymobMoney=function(){
 const el=document.getElementById('noorPaymobMoney');if(!el)return;
 const rows=(orders||[]).filter(o=>o.paymentMethod==='paymob_vodafone_cash'||o.paymentProvider==='paymob');
 const paid=rows.filter(o=>o.paymentStatus==='paid');
 const pending=rows.filter(o=>o.paymentStatus==='pending'||o.paymentStatus==='awaiting_transfer');
 const failed=rows.filter(o=>o.paymentStatus==='failed');
 const sum=list=>list.reduce((a,o)=>a+(Number(o.total)||0),0);
 const today=new Date();today.setHours(0,0,0,0);
 const paidToday=paid.filter(o=>{const t=o.paymentConfirmedAt?.toDate?o.paymentConfirmedAt.toDate().getTime():(Date.parse(o.paymentConfirmedAt||o.createdAt||0)||0);return t>=today.getTime();});
 const recent=rows.slice().sort((a,b)=>String(b.paymentUpdatedAt||b.createdAt||'').localeCompare(String(a.paymentUpdatedAt||a.createdAt||''))).slice(0,30);
 el.innerHTML=`<div class="noor-admin-grid">
  <div class="noor-admin-card"><h3>إجمالي مؤكد في المتجر</h3><strong style="font-size:24px">${money(sum(paid))}</strong><p class="noor-admin-muted">${paid.length} معاملة مدفوعة مؤكدة تلقائيًا. ده إجمالي طلبات، مش رصيد سحب نهائي.</p></div>
  <div class="noor-admin-card"><h3>مؤكد اليوم</h3><strong style="font-size:24px">${money(sum(paidToday))}</strong><p class="noor-admin-muted">${paidToday.length} معاملة اليوم.</p></div>
  <div class="noor-admin-card"><h3>قيد التأكيد</h3><strong style="font-size:24px">${money(sum(pending))}</strong><p class="noor-admin-muted">${pending.length} معاملة بانتظار webhook.</p></div>
  <div class="noor-admin-card"><h3>فشل</h3><strong style="font-size:24px">${money(sum(failed))}</strong><p class="noor-admin-muted">${failed.length} محاولة فاشلة.</p></div></div>
  <div class="noor-admin-card"><h3>أحدث معاملات Paymob</h3>${recent.length?recent.map(o=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #e5e7eb"><span>طلب #${escapeHTML(o.id)}<br><small class="noor-admin-muted">${escapeHTML(o.customerName||'عميل')} · ${escapeHTML(o.paymentTransactionId||'بدون رقم معاملة بعد')}</small></span><span><strong>${money(o.total||0)}</strong><br><small>${o.paymentStatus==='paid'?'مدفوع ✅':o.paymentStatus==='failed'?'فشل ❌':'بانتظار التأكيد ⏳'}</small></span></div>`).join(''):'<p class="noor-admin-muted">لا توجد معاملات Paymob بعد. فعّل رابط Worker في إعدادات المتجر أولًا.</p>'}</div>`;
};
window.noorOpenPaymobWithdraw=function(){window.open('https://accept.paymob.com/','_blank','noopener,noreferrer');toast('افتح قسم التسويات/السحب في Paymob لإتمام السحب لحسابك المسجل');};
let noorPaymobWithdrawalsUnsub=null;
window.noorSubscribePaymobWithdrawals=function(){
 if(noorPaymobWithdrawalsUnsub)return;
 noorPaymobWithdrawalsUnsub=onSnapshot(query(collection(db,'paymobWithdrawals'),orderBy('createdAt','desc'),limit(50)),snap=>{
  const el=document.getElementById('noorPaymobWithdrawals');if(!el)return;
  if(snap.empty){el.innerHTML='<p class="noor-admin-muted">لا توجد طلبات سحب مسجلة بعد.</p>';return;}
  const labels={requested:'تم إنشاء الطلب',in_paymob:'قيد التنفيذ في Paymob',completed:'تم السحب',rejected:'مرفوض',cancelled:'ملغي'};
  el.innerHTML='<h3>طلبات السحب</h3>'+snap.docs.map(d=>{const r=d.data();const date=r.createdAt?.toDate?r.createdAt.toDate().toLocaleString('ar-EG'):'';return `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 0;border-bottom:1px solid #e5e7eb"><span><strong>${money(r.amount||0)}</strong><br><small class="noor-admin-muted">${escapeHTML(date)} · ${escapeHTML(labels[r.status]||r.status||'requested')}</small></span><span style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" onclick="noorUpdatePaymobWithdrawal('${d.id}','in_paymob')">قيد التنفيذ</button><button type="button" style="background:#15803d" onclick="noorUpdatePaymobWithdrawal('${d.id}','completed')">تم السحب</button><button type="button" style="background:#b91c1c" onclick="noorUpdatePaymobWithdrawal('${d.id}','rejected')">مرفوض</button></span></div>`;}).join('');
 },err=>{console.error('Paymob withdrawals',err);const el=document.getElementById('noorPaymobWithdrawals');if(el)el.innerHTML='<p class="noor-admin-muted">تعذر تحميل طلبات السحب. راجع صلاحيات Firestore لمجموعة paymobWithdrawals.</p>';});
};
window.noorCreatePaymobWithdrawal=async function(){
 const input=document.getElementById('noorPaymobWithdrawAmount');
 const amount=Math.round((Number(input?.value)||0)*100)/100;
 if(amount<=0)return toast('اكتب مبلغ السحب أولًا','error');
 const paidTotal=(orders||[]).filter(o=>(o.paymentMethod==='paymob_vodafone_cash'||o.paymentProvider==='paymob')&&o.paymentStatus==='paid').reduce((a,o)=>a+(Number(o.total)||0),0);
 if(amount>paidTotal&&!confirm('المبلغ أكبر من إجمالي معاملات Paymob المؤكدة في المتجر. إنشاء الطلب على أي حال؟'))return;
 try{
  const ref=await addDoc(collection(db,'paymobWithdrawals'),{amount,currency:'EGP',provider:'paymob',status:'requested',createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:'admin',note:'طلب سحب مسجل في المتجر؛ التنفيذ الفعلي من Paymob'});
  if(input)input.value='';
  toast('تم إنشاء طلب السحب رقم '+ref.id);
  window.noorOpenPaymobWithdraw();
 }catch(e){console.error(e);toast('تعذر إنشاء طلب السحب. راجع صلاحيات Firestore لمجموعة paymobWithdrawals','error');}
};
window.noorUpdatePaymobWithdrawal=async function(id,status){
 if(!['in_paymob','completed','rejected','cancelled'].includes(status))return;
 try{await updateDoc(doc(db,'paymobWithdrawals',id),{status,updatedAt:serverTimestamp(),updatedBy:'admin'});toast('تم تحديث حالة طلب السحب');}
 catch(e){console.error(e);toast('تعذر تحديث حالة طلب السحب','error');}
};
window.noorSetOrderStage=async function(id,status){try{await updateDoc(doc(db,'orders',id),{status,fulfillmentUpdatedAt:serverTimestamp()});toast('تم تحديث مرحلة الطلب');}catch(e){toast('تعذر تحديث الطلب','error');}};
window.noorPrintInvoice=function(id){const o=(orders||[]).find(x=>x.id===id);if(!o)return;const rows=(o.items||[]).map(i=>`<tr><td>${escapeHTML(i.name)}</td><td>${Number(i.quantity||1)}</td><td>${money(i.price||0)}</td><td>${money(Number(i.price||0)*Number(i.quantity||1))}</td></tr>`).join('');const w=window.open('','_blank','width=800,height=900');if(!w){toast('اسمح بالنوافذ المنبثقة لطباعة الفاتورة','error');return;}w.document.write(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>فاتورة متجر النور</title><h1>متجر النور</h1><h2>فاتورة طلب رقم ${escapeHTML(o.id)}</h2><p>العميل: ${escapeHTML(o.customerName||'')}</p><p>الهاتف: ${escapeHTML(o.customerPhone||'')}</p><p>العنوان: ${escapeHTML(o.customerAddress||'')}</p><table><thead><tr><th>المنتج</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>${rows}</tbody></table><p>الإجمالي الفرعي: ${money(o.subtotal||0)}</p><p>الشحن: ${money(o.shippingFee||0)}</p><p>الخصم: ${money(o.discount||0)}</p><div class="total">الإجمالي النهائي: ${money(o.total||0)}</div><button onclick="window.print()">طباعة / حفظ PDF</button></html>`);w.document.close();};
// Refresh kanban whenever live order data changes.
const noorOldSubscribeOrders=subscribeOrders;

const noorOriginalRenderOrders=renderOrders;
renderOrders=function(){noorOriginalRenderOrders();if(document.getElementById('page-fulfillment')?.classList.contains('active'))noorRenderFulfillment();};


const noorRenderOrdersBase=renderOrders;
renderOrders=function(){noorRenderOrdersBase();const body=document.getElementById('ordersTable');if(body)body.querySelectorAll('tr').forEach(tr=>{if(tr.querySelector('.noor-invoice-row-btn'))return;const sel=tr.querySelector('select[onchange*="changeOrderStatus"]');const match=sel?.getAttribute('onchange')?.match(/changeOrderStatus\('([^']+)'/);const id=match?.[1];if(!id)return;const cell=tr.lastElementChild;if(cell)cell.insertAdjacentHTML('beforeend',` <button type="button" class="noor-invoice-row-btn" onclick="noorPrintInvoice('${id}')" style="padding:5px 8px;margin:3px">فاتورة PDF</button>`);});};


/* ===== CUSTOMER PROFILE: ADVANCED POINTS & DISCOUNT CONTROL ===== */
const noorBaseOpenCustomerProfile = window.openCustomerProfile;
window.openCustomerProfile = function(customerId){
    noorBaseOpenCustomerProfile(customerId);
    noorLoadCustomerDiscountPanel(customerId);
};

function noorCustomerSafeDate(value){
    try {
        if(value?.toDate) return value.toDate().toLocaleString('ar-EG');
        if(value) return new Date(value).toLocaleString('ar-EG');
    } catch(_) {}
    return '—';
}

async function noorLoadCustomerDiscountPanel(customerId){
    const body=document.getElementById('customerProfileBody');
    const customer=(customers||[]).find(c=>c.id===customerId);
    if(!body||!customer) return;
    let host=document.getElementById('noorCustomerRewardsPanel');
    if(!host){
        host=document.createElement('div');
        host.id='noorCustomerRewardsPanel';
        body.appendChild(host);
    }
    host.innerHTML='<div class="profile-section"><h3><i class="fa-solid fa-gift"></i> النقاط والخصومات الخاصة بالعميل</h3><p>جاري تحميل النقاط وأكواد الخصم...</p></div>';
    try{
        const [couponSnap,historySnap,walletSnap]=await Promise.all([
            getDocs(query(collection(db,'coupons'),where('customerId','==',customerId),limit(100))),
            getDocs(query(collection(db,'customers',customerId,'loyaltyHistory'),orderBy('createdAt','desc'),limit(30))),
            getDocs(query(collection(db,'customers',customerId,'walletHistory'),orderBy('createdAt','desc'),limit(30))).catch(()=>({empty:true,docs:[]}))
        ]);
        if(currentCustomerProfileId!==customerId || !document.getElementById('customerProfileModal')?.classList.contains('show')) return;
        const freshCustomer=(customers||[]).find(c=>c.id===customerId)||customer;
        const allCouponRows=couponSnap.docs.map(d=>({id:d.id,...d.data()})); const giftRows=allCouponRows.filter(c=>c.type==='gift_card'); const couponRows=allCouponRows.filter(c=>c.type!=='gift_card').sort((a,b)=>{
            const at=a.createdAt?.toDate?a.createdAt.toDate().getTime():new Date(a.createdAt||0).getTime();
            const bt=b.createdAt?.toDate?b.createdAt.toDate().getTime():new Date(b.createdAt||0).getTime();
            return bt-at;
        });
        const couponHtml=couponRows.length?couponRows.map(c=>{
            const used=Math.max(0,Number(c.usedCount)||0),limitCount=Math.max(0,Number(c.usageLimit)||0);
            const usage=limitCount?`${used} / ${limitCount}`:`${used} استخدام`;
            const valueLabel=c.type==='percent'?`${Number(c.value)||0}%`:`${money(c.value||0)}`;
            return `<article class="installment-account" style="margin:9px 0">
                <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
                    <div><strong style="font-size:15px;letter-spacing:.5px">${escapeHTML(c.code||'بدون كود')}</strong><div class="noor-admin-muted">${c.type==='percent'?'خصم نسبة':'خصم مبلغ ثابت'}: ${escapeHTML(valueLabel)} · الاستخدام: ${escapeHTML(usage)}</div></div>
                    <span class="status ${c.active===false?'red':'green'}">${c.active===false?'متوقف':(limitCount>0&&used>=limitCount?'مستخدم':'مفعل')}</span>
                </div>
                <div class="noor-admin-muted" style="margin:7px 0">الحد الأدنى: ${money(c.minOrder||0)}${c.maxDiscount?` · أقصى خصم: ${money(c.maxDiscount)}`:''} · المصدر: ${escapeHTML(c.source||'كود عادي')}</div>
                <div class="actions" style="display:flex;gap:6px;flex-wrap:wrap">
                    <button class="btn btn-warning btn-sm" onclick="noorEditCustomerCoupon('${c.id}')"><i class="fa-solid fa-pen"></i> تعديل الخصم</button>
                    <button class="btn btn-secondary btn-sm" onclick="noorToggleCustomerCoupon('${c.id}',${c.active!==false})"><i class="fa-solid fa-power-off"></i> ${c.active===false?'تفعيل':'إيقاف'}</button>
                    <button class="btn btn-danger btn-sm" onclick="noorDeleteCustomerCoupon('${c.id}')"><i class="fa-solid fa-trash"></i> حذف من حسابه</button>
                </div>
            </article>`;
        }).join(''):'<div class="empty">لا توجد أكواد خصم مخصصة لهذا العميل حتى الآن.</div>';
        const historyHtml=historySnap.empty?'<div class="empty">لا يوجد سجل نقاط بعد.</div>':historySnap.docs.map(d=>{
            const h=d.data(),amount=Number(h.amount)||0;
            return `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 0;border-bottom:1px solid var(--border)"><div><strong style="color:${amount<0?'var(--red)':'var(--green)'}">${amount>0?'+':''}${amount} نقطة</strong><div style="font-size:12px">${escapeHTML(h.reason||'حركة نقاط')}</div><small style="color:var(--muted)">${escapeHTML(noorCustomerSafeDate(h.createdAt))}</small></div><div style="text-align:left;font-size:11px;color:var(--muted)">الرصيد بعد العملية<br><strong>${Number(h.newBalance??0)} نقطة</strong></div></div>`;
        }).join('');
        const walletRows=walletSnap.docs.map(d=>({id:d.id,...d.data()}));
        const walletHtml=walletRows.length?walletRows.map(h=>{const amount=Number(h.amount)||0;return `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 0;border-bottom:1px solid var(--border)"><div><strong style="color:${amount<0?'var(--red)':'var(--green)'}">${amount>0?'+':''}${money(amount)}</strong><div style="font-size:12px">${escapeHTML(h.reason||'عملية رصيد')}</div><small style="color:var(--muted)">${escapeHTML(noorCustomerSafeDate(h.createdAt))}</small></div><div style="text-align:left;font-size:11px;color:var(--muted)">الرصيد بعد العملية<br><strong>${money(h.newBalance||0)}</strong></div></div>`;}).join(''):'<div class="empty">لا توجد عمليات رصيد بعد.</div>';
        for(const g of giftRows){ try{ const ms=await getDoc(doc(db,'couponCodes',String(g.code||'').toUpperCase())); if(ms.exists()) g.usedCount=Number(ms.data().usedCount||0); }catch(_){} }
        const giftHtml=giftRows.length?giftRows.map(c=>{const used=Number(c.usedCount||0)>=Number(c.usageLimit||1);return `<article class="installment-account" style="margin:9px 0"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><strong style="font-size:15px;letter-spacing:.5px" dir="ltr">${escapeHTML(c.code||'')}</strong><div class="noor-admin-muted">بطاقة هدايا بقيمة ${money(c.value||0)} · ${used?'تم استردادها':'لسه ما اتستردتش'}</div></div><span class="status ${used?'red':'green'}">${used?'مستخدمة':'فعالة'}</span></div></article>`;}).join(''):'<div class="empty">لا توجد بطاقات هدايا لهذا العميل بعد.</div>';
        host.innerHTML=`
        <section class="profile-section" id="noorProfileWalletSection">
            <h3><i class="fa-solid fa-money-bill-wave"></i> رصيد حساب العميل وبطاقات الهدايا</h3>
            <div class="customer-profile-grid" style="margin-top:8px">
                <div class="customer-profile-stat"><small>رصيد الحساب الحالي</small><strong id="noorProfileWalletBalance">${money(freshCustomer.walletBalance||0)}</strong></div>
                <div class="customer-profile-stat"><small>بطاقات هدايا العميل</small><strong>${giftRows.length}</strong></div>
                <div class="customer-profile-stat"><small>عمليات الرصيد</small><strong>${walletRows.length}</strong></div>
            </div>
            <div class="noor-admin-grid" style="align-items:end">
                <div><label>نوع تعديل الرصيد</label><select id="noorProfileWalletAction" class="form-control"><option value="add">إضافة رصيد / جائزة</option><option value="subtract">خصم رصيد</option><option value="set">تحديد الرصيد النهائي</option></select></div>
                <div><label>المبلغ (جنيه)</label><input id="noorProfileWalletAmount" class="form-control" type="number" min="0" step="0.01" placeholder="مثال: 1000"></div>
                <div><label>سبب العملية</label><input id="noorProfileWalletReason" class="form-control" maxlength="180" placeholder="مثال: جائزة سحب بطاقة هدايا"></div>
                <div><button class="btn btn-primary" type="button" onclick="noorApplyProfileWallet('${customerId}')"><i class="fa-solid fa-floppy-disk"></i> حفظ الرصيد</button></div>
            </div>
            <p class="noor-admin-muted">مثال: لو العميل كسب سحب بطاقة هدايا ١٠٠٠ جنيه، اختر «إضافة رصيد / جائزة» واكتب 1000 وهيتضاف لحسابه فورًا ويقدر يشتري بيه.</p>
            <div class="noor-admin-grid" style="align-items:end;margin-top:12px">
                <div><label>قيمة بطاقة الهدايا (جنيه)</label><input id="noorProfileGiftAmount" class="form-control" type="number" min="1" step="0.01" placeholder="مثال: 1000"></div>
                <div><label>ملحوظة البطاقة</label><input id="noorProfileGiftNote" class="form-control" maxlength="180" placeholder="مثال: بطاقة مدفوعة / جائزة سحب"></div>
                <div><button class="btn btn-success" type="button" onclick="noorCreateGiftCard('${customerId}')"><i class="fa-solid fa-gift"></i> إنشاء بطاقة هدايا</button></div>
            </div>
            <h4 style="margin:15px 0 8px">بطاقات هدايا العميل</h4>${giftHtml}
            <h4 style="margin:15px 0 8px">عمليات الرصيد</h4>${walletHtml}
        </section>
        <section class="profile-section" id="noorProfilePointsSection">
            <h3><i class="fa-solid fa-star"></i> رصيد نقاط العميل</h3>
            <div class="customer-profile-grid" style="margin-top:8px">
                <div class="customer-profile-stat"><small>الرصيد الحالي</small><strong id="noorProfilePointsBalance">${Math.max(0,Number(freshCustomer.loyaltyPoints)||0).toLocaleString('ar-EG')} نقطة</strong></div>
                <div class="customer-profile-stat"><small>عدد أكواد الخصم الخاصة</small><strong>${couponRows.length}</strong></div>
                <div class="customer-profile-stat"><small>الأكواد المستخدمة</small><strong>${couponRows.filter(c=>Number(c.usageLimit)>0&&Number(c.usedCount||0)>=Number(c.usageLimit)).length}</strong></div>
            </div>
            <div class="noor-admin-grid" style="align-items:end">
                <div><label>نوع تعديل الرصيد</label><select id="noorProfilePointsAction" class="form-control"><option value="set">تحديد الرصيد النهائي</option><option value="add">إضافة نقاط</option><option value="subtract">خصم نقاط</option></select></div>
                <div><label>عدد النقاط</label><input id="noorProfilePointsAmount" class="form-control" type="number" min="0" step="1" placeholder="مثال: 30"></div>
                <div><label>سبب التعديل</label><input id="noorProfilePointsReason" class="form-control" maxlength="180" placeholder="اكتب سبب العملية"></div>
                <div><button class="btn btn-primary" type="button" onclick="noorApplyProfilePoints('${customerId}')"><i class="fa-solid fa-floppy-disk"></i> حفظ رصيد النقاط</button></div>
            </div>
            <p class="noor-admin-muted">مثال: لتغيير 130 نقطة إلى 30، اختر «تحديد الرصيد النهائي» واكتب 30. سيتم حفظ الحركة في سجل العميل.</p>
            <h4 style="margin:15px 0 8px">سجل النقاط</h4>${historyHtml}
        </section>
        <section class="profile-section">
            <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h3 style="margin:0"><i class="fa-solid fa-ticket"></i> أكواد الخصم الخاصة بالعميل</h3><span class="noor-admin-muted">${couponRows.length} كود</span></div>
            <div class="noor-admin-grid" style="margin:12px 0;align-items:end">
                <div><label>نوع الخصم</label><select id="noorProfileCouponType" class="form-control"><option value="fixed">مبلغ ثابت بالجنيه</option><option value="percent">نسبة مئوية</option></select></div>
                <div><label>قيمة الخصم</label><input id="noorProfileCouponValue" class="form-control" type="number" min="0.01" step="0.01" placeholder="مثال: 20"></div>
                <div><label>الحد الأدنى للطلب (جنيه)</label><input id="noorProfileCouponMin" class="form-control" type="number" min="0" step="0.01" value="0"></div>
                <div><label>أقصى خصم للنسبة (اختياري)</label><input id="noorProfileCouponMax" class="form-control" type="number" min="0" step="0.01" placeholder="اتركه فارغًا بدون حد"></div>
            </div>
            <button class="btn btn-success" type="button" onclick="noorCreateCustomerCoupon('${customerId}')"><i class="fa-solid fa-plus"></i> إصدار كود خصم لهذا العميل</button>
            <div style="margin-top:12px">${couponHtml}</div>
        </section>`;
    }catch(error){
        console.error('Customer discount profile load failed:',error);
        if(currentCustomerProfileId===customerId){
            host.innerHTML='<div class="profile-section"><h3>النقاط والخصومات</h3><p class="noor-admin-muted">تعذر تحميل سجل النقاط أو أكواد العميل. راجع صلاحيات Firestore.</p></div>';
        }
    }
}

window.noorApplyProfileWallet=async function(customerId){
    const action=document.getElementById('noorProfileWalletAction')?.value||'add';
    const amountRaw=document.getElementById('noorProfileWalletAmount')?.value;
    const amount=Math.round((Number(amountRaw)||0)*100)/100;
    const reason=String(document.getElementById('noorProfileWalletReason')?.value||'').trim();
    if(amountRaw===''||!Number.isFinite(amount)||amount<0||!reason){toast('أدخل مبلغًا صحيحًا وسبب العملية','error');return;}
    if(action!=='set'&&amount===0){toast('أدخل مبلغًا أكبر من صفر للإضافة أو الخصم','error');return;}
    try{
        const customerRef=doc(db,'customers',customerId);
        const historyRef=doc(collection(db,'customers',customerId,'walletHistory'));
        const notificationRef=doc(collection(db,'notifications'));
        let oldBalance=0,newBalance=0,delta=0;
        await runTransaction(db,async tx=>{
            const snap=await tx.get(customerRef);
            if(!snap.exists()) throw new Error('CUSTOMER_NOT_FOUND');
            oldBalance=Math.max(0,Number(snap.data().walletBalance)||0);
            newBalance=action==='set'?amount:action==='add'?Math.round((oldBalance+amount)*100)/100:Math.max(0,Math.round((oldBalance-amount)*100)/100);
            delta=Math.round((newBalance-oldBalance)*100)/100;
            tx.update(customerRef,{walletBalance:newBalance,walletUpdatedAt:serverTimestamp()});
            tx.set(historyRef,{amount:delta,oldBalance,newBalance,reason,action,source:'admin_wallet',createdAt:serverTimestamp()});
            if(delta>0) tx.set(notificationRef,{target:'customer',targetId:customerId,title:'اتضاف رصيد لحسابك 🎁',message:`تمت إضافة ${money(delta)} إلى رصيد حسابك. رصيدك الحالي ${money(newBalance)}. السبب: ${reason}`,type:'wallet',createdAt:serverTimestamp()});
        });
        if(delta>0) noorInstantNotify('notification',notificationRef.id);
        const c=(customers||[]).find(x=>x.id===customerId);if(c)c.walletBalance=newBalance;
        toast(`تم تحديث رصيد العميل إلى ${money(newBalance)}`);
        await noorLoadCustomerDiscountPanel(customerId);
    }catch(error){console.error(error);toast('تعذر تعديل رصيد العميل. تأكد من صلاحيات Firebase.','error');}
};
window.noorCreateGiftCard=async function(customerId){
    const c=(customers||[]).find(x=>x.id===customerId);if(!c)return toast('لم يتم العثور على العميل','error');
    const amount=Math.round((Number(document.getElementById('noorProfileGiftAmount')?.value)||0)*100)/100;
    const note=String(document.getElementById('noorProfileGiftNote')?.value||'').trim();
    if(!Number.isFinite(amount)||amount<=0){toast('اكتب قيمة بطاقة الهدايا بالجنيه','error');return;}
    try{
        let code='',exists=true;
        for(let i=0;i<6&&exists;i++){
            code=`NOOR-GIFT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`;
            const check=await getDoc(doc(db,'couponCodes',code));
            exists=check.exists();
        }
        if(exists) throw new Error('GIFT_CODE_GENERATION_FAILED');
        const giftData={code,type:'gift_card',storeId:activeAdminStoreId,value:amount,minOrder:0,maxDiscount:null,active:true,customerId,customerName:c.name||'',source:'admin_gift_card',note,usageLimit:1,usedCount:0,createdAt:serverTimestamp()};
        const giftRef=await addDoc(collection(db,'coupons'),giftData);
        const mirrored=await noorMirrorCoupon(giftData);
        if(!mirrored){ try{ await deleteDoc(giftRef); }catch(_){} throw new Error('GIFT_MIRROR_FAILED'); }
        try{const __n9=await addDoc(collection(db,'notifications'),{target:'customer',targetId:customerId,title:'بطاقة هدايا من متجر النور 🎁',message:`تم إصدار بطاقة هدايا بقيمة ${money(amount)}. الكود: ${code}. استردها من حسابي > بطاقة الهدايا وقيمتها هتتضاف لرصيدك.`,type:'gift_card',createdAt:serverTimestamp()});noorInstantNotify('notification',__n9.id);}catch(notificationError){console.warn('Gift card notification failed:',notificationError);}
        toast(`تم إنشاء بطاقة هدايا ${money(amount)} — الكود ${code}`);
        await noorLoadCustomerDiscountPanel(customerId);
    }catch(error){console.error(error);toast('تعذر إنشاء بطاقة الهدايا. راجع صلاحيات Firebase لمجموعتي coupons وcouponCodes.','error');}
};
window.noorApplyProfilePoints=async function(customerId){
    const action=document.getElementById('noorProfilePointsAction')?.value||'set';
    const amountRaw=document.getElementById('noorProfilePointsAmount')?.value;
    const amount=Number(amountRaw);
    const reason=String(document.getElementById('noorProfilePointsReason')?.value||'').trim();
    if(amountRaw===''||!Number.isFinite(amount)||amount<0||!Number.isInteger(amount)||!reason){toast('أدخل عدد نقاط صحيحًا وسبب التعديل','error');return;}
    if(action!=='set'&&amount===0){toast('أدخل عدد نقاط أكبر من صفر للإضافة أو الخصم','error');return;}
    try{
        const customerRef=doc(db,'customers',customerId);
        const historyRef=doc(collection(db,'customers',customerId,'loyaltyHistory'));
        let oldBalance=0,newBalance=0,delta=0;
        await runTransaction(db,async tx=>{
            const snap=await tx.get(customerRef);
            if(!snap.exists()) throw new Error('CUSTOMER_NOT_FOUND');
            oldBalance=Math.max(0,Number(snap.data().loyaltyPoints)||0);
            newBalance=action==='set'?amount:action==='add'?oldBalance+amount:Math.max(0,oldBalance-amount);
            delta=newBalance-oldBalance;
            tx.update(customerRef,{loyaltyPoints:newBalance,loyaltyPointsUpdatedAt:serverTimestamp()});
            tx.set(historyRef,{amount:delta,oldBalance,newBalance,reason,action,source:'admin_profile',createdAt:serverTimestamp()});
        });
        const c=(customers||[]).find(x=>x.id===customerId);if(c)c.loyaltyPoints=newBalance;
        toast(`تم تحديث رصيد العميل إلى ${newBalance} نقطة`);
        await noorLoadCustomerDiscountPanel(customerId);
        if(noorSelectedLoyaltyCustomer?.id===customerId){noorSelectedLoyaltyCustomer.loyaltyPoints=newBalance;noorRenderLoyaltyCustomers();await noorSelectLoyaltyCustomer(customerId);}
    }catch(error){console.error(error);toast('تعذر تعديل نقاط العميل. تأكد من صلاحيات Firebase.','error');}
};

window.noorCreateCustomerCoupon=async function(customerId){
    const c=(customers||[]).find(x=>x.id===customerId);if(!c)return toast('لم يتم العثور على العميل','error');
    const type=document.getElementById('noorProfileCouponType')?.value||'fixed';
    const value=Number(document.getElementById('noorProfileCouponValue')?.value);
    const minOrder=Number(document.getElementById('noorProfileCouponMin')?.value||0);
    const maxRaw=document.getElementById('noorProfileCouponMax')?.value;
    const maxDiscount=maxRaw===''?null:Number(maxRaw);
    if(!Number.isFinite(value)||value<=0||(type==='percent'&&value>100)||!Number.isFinite(minOrder)||minOrder<0||(maxDiscount!==null&&(!Number.isFinite(maxDiscount)||maxDiscount<0))){toast('راجع قيمة الخصم والحد الأدنى','error');return;}
    try{
        let code='',exists=true;
        for(let i=0;i<5&&exists;i++){
            code=`NOOR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,5).toUpperCase()}`;
            const check=await getDocs(query(collection(db,'coupons'),where('code','==',code),limit(1)));
            exists=!check.empty;
        }
        if(exists) throw new Error('COUPON_CODE_GENERATION_FAILED');
        const couponData={code,type,value,minOrder,maxDiscount,active:true,customerId,customerName:c.name||'',source:'admin_customer',usageLimit:1,usedCount:0,createdAt:serverTimestamp()};
        await addDoc(collection(db,'coupons'),couponData);
        try{const __n10=await addDoc(collection(db,'notifications'),{target:'customer',targetId:customerId,title:'كود خصم خاص من متجر النور 🎁',message:`تم إصدار كود خصم خاص بك: ${code} — ${type==='percent'?value+'%':money(value)}. الكود صالح لاستخدام واحد.`,type:'coupon',createdAt:serverTimestamp()});noorInstantNotify('notification',__n10.id);}catch(notificationError){console.warn('Coupon notification failed:',notificationError);}
        toast(`تم إصدار الكود ${code} للعميل`);
        await noorLoadCustomerDiscountPanel(customerId);
    }catch(error){console.error(error);toast('تعذر إصدار كود الخصم. راجع صلاحيات Firebase.','error');}
};

window.noorEditCustomerCoupon=async function(couponId){
    try{
        const ref=doc(db,'coupons',couponId),snap=await getDoc(ref);
        if(!snap.exists())return toast('كود الخصم غير موجود','error');
        const c=snap.data();
        const typeInput=prompt('نوع الخصم: اكتب fixed للمبلغ الثابت أو percent للنسبة:',c.type==='percent'?'percent':'fixed');if(typeInput===null)return;
        const type=typeInput.trim().toLowerCase();if(!['fixed','percent'].includes(type))return toast('النوع يجب أن يكون fixed أو percent','error');
        const valueInput=prompt(type==='percent'?'نسبة الخصم (من 1 إلى 100):':'قيمة الخصم بالجنيه:',String(c.value??0));if(valueInput===null)return;
        const value=Number(valueInput);if(!Number.isFinite(value)||value<=0||(type==='percent'&&value>100))return toast('قيمة الخصم غير صحيحة','error');
        const minInput=prompt('الحد الأدنى للطلب بالجنيه:',String(c.minOrder??0));if(minInput===null)return;
        const minOrder=Number(minInput);if(!Number.isFinite(minOrder)||minOrder<0)return toast('الحد الأدنى غير صحيح','error');
        let maxDiscount=null;
        if(type==='percent'){
            const maxInput=prompt('أقصى قيمة للخصم بالجنيه (اكتب 0 بدون حد):',String(c.maxDiscount??0));if(maxInput===null)return;
            maxDiscount=Number(maxInput);if(!Number.isFinite(maxDiscount)||maxDiscount<0)return toast('أقصى خصم غير صحيح','error');if(maxDiscount===0)maxDiscount=null;
        }
        await updateDoc(ref,{type,value,minOrder,maxDiscount,updatedAt:serverTimestamp()});
        try{ await noorMirrorCoupon(Object.assign({},c,{type:type,value:value,minOrder:minOrder,maxDiscount:maxDiscount})); }catch(_){}
        toast('تم تعديل كود الخصم');
        const customerId=c.customerId||currentCustomerProfileId;if(customerId)await noorLoadCustomerDiscountPanel(customerId);
    }catch(error){console.error(error);toast('تعذر تعديل كود الخصم','error');}
};

window.noorToggleCustomerCoupon=async function(couponId,currentlyActive){
    try{
        await updateDoc(doc(db,'coupons',couponId),{active:!currentlyActive,updatedAt:serverTimestamp()});
        try{ const s=await getDoc(doc(db,'coupons',couponId)); if(s.exists()) await noorMirrorCoupon(s.data()); }catch(_){}
        toast(currentlyActive?'تم إيقاف كود الخصم':'تم تفعيل كود الخصم');
        if(currentCustomerProfileId)await noorLoadCustomerDiscountPanel(currentCustomerProfileId);
    }catch(error){console.error(error);toast('تعذر تغيير حالة الكود','error');}
};

window.noorDeleteCustomerCoupon=async function(couponId){
    if(!confirm('هل تريد حذف كود الخصم من حساب هذا العميل نهائيًا؟ لن يستطيع استخدامه بعد الحذف.'))return;
    try{
        const ref=doc(db,'coupons',couponId),snap=await getDoc(ref);
        if(!snap.exists())return toast('كود الخصم غير موجود','error');
        const customerId=snap.data().customerId||currentCustomerProfileId;
        await deleteDoc(ref);
        try{ await noorUnmirrorCoupon(snap.data()); }catch(_){}
        toast('تم حذف كود الخصم من حساب العميل');
        if(customerId)await noorLoadCustomerDiscountPanel(customerId);
    }catch(error){console.error(error);toast('تعذر حذف كود الخصم','error');}
};


/* =========================================================
   دخول مباشر v413: مفيش جوجل ولا بريد في لوحة التحكم.
   اللوحة تفتح على طول في كل المتاجر؛ لو فيه جلسة موجودة بنستخدمها
   زي ما هي، ولو مفيش بنعمل جلسة صامتة ونسجّلها إدارة في
   admins/staff. لو قواعد Firebase رفضت التسجيل، اللوحة بتفتح برضه
   والبيانات اللي القواعد سامحة بيها بس هي اللي هتشتغل.
========================================================= */
(function noorAdminDirectEntry(){
    if(activeAdminStoreId && activeAdminStoreId!=='main' && activeAdminStoreId!=='invalid')
        window.__noorStoreStaffMode=true;
    const style=document.createElement('style');
    style.textContent='#noorAuthGate{position:fixed;inset:0;z-index:2147483647;background:#0b1220;display:flex;align-items:center;justify-content:center;padding:20px;direction:rtl;color:#e5edf7;font-family:inherit;font-size:17px;font-weight:800}';
    document.head.appendChild(style);
    const ov=document.createElement('div');
    ov.id='noorAuthGate'; ov.textContent='بنفتح اللوحة…';
    const mount=()=>{ if(document.body && !document.body.contains(ov)) document.body.appendChild(ov); };
    if(document.body) mount(); else document.addEventListener('DOMContentLoaded',mount);
    let enteredKey="";
    let registrationRetry=0;
    function enter(session,force){
        const user=(session&&session.user)||auth.currentUser||null;
        const key=user?String(user.uid):"none";
        if(enteredKey===key && !force) return;
        enteredKey=key;
        ov.remove();
        if(user && session && session.registered){
            /* v415: علامة إعادة التحميل مربوطة بالنسخة والمتجر والحساب.
               العلامة القديمة العامة كانت تمنع إعادة التحميل بعد تغيير
               الجلسة، فتفضل مستمعات فاشلة والأرقام صفر. */
            try{
                const marker='noorGateReadyV415:'+activeAdminStoreId+':'+user.uid;
                if(sessionStorage.getItem(marker)!=='1'){
                    sessionStorage.setItem(marker,'1');
                    location.reload();
                }
            }catch(_){}
        }else if(user && registrationRetry<6){
            registrationRetry++;
            setTimeout(()=>{
                noorAdminSessionReady(true)
                    .then(next=>enter(next,true))
                    .catch(()=>{});
            },4000*registrationRetry);
        }
    }
    window.__noorAdminSessionReady.then(session=>enter(session)).catch(()=>enter(null));
    onAuthStateChanged(auth,user=>{
        if(user && enteredKey && enteredKey!==String(user.uid)){
            noorAdminSessionReady(true).then(session=>enter(session,true)).catch(()=>{});
        }
    });
    /* مهلة أمان: شيل شاشة الفتح بس، من غير ما نقفل باب دخول
       الجلسة الحقيقية لو وصلت بعدها. */
    setTimeout(()=>ov.remove(),9000);
})();


/* ===== توسيم خلايا الجداول لعرضها ككروت على الموبايل ===== */
(function noorTableCards(){
    function label(t){
        if(!t||t.classList.contains('noor-cards')) { if(t) labelRows(t); return; }
        t.classList.add('noor-cards'); labelRows(t);
    }
    function labelRows(t){
        const heads=[...t.querySelectorAll('thead th')].map(th=>(th.textContent||'').trim());
        if(!heads.length) return;
        t.querySelectorAll('tbody tr').forEach(tr=>{
            [...tr.children].forEach((td,i)=>{
                if(!td.hasAttribute('data-label')) td.setAttribute('data-label',heads[i]||'');
                if(i===tr.children.length-1) td.classList.add('noor-cell-actions');
            });
        });
    }
    function scan(){ document.querySelectorAll('table').forEach(label); }
    scan();
    let t=null;
    new MutationObserver(()=>{ if(t) return; t=setTimeout(()=>{ t=null; scan(); },400); })
        .observe(document.body,{childList:true,subtree:true});
})();
/* v413: دخول اللوحة مباشر، من غير جوجل ولا بريد. */

/* ===== لوحة "محتاج ردك": طلبات الرد من العملاء (chatHolds) ===== */
(function noorHoldsPanel(){
  const esc = window.escapeHTML || (s=>String(s==null?'':s));
  const when = ts => { try{ const d = ts && ts.toDate ? ts.toDate() : null; return d ? d.toLocaleString('ar-EG',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'}) : ''; }catch(e){ return ''; } };
  function render(items){
    const host = document.getElementById('noorHoldsList');
    const count = document.getElementById('noorHoldsCount');
    if(count) count.textContent = items.length;
    if(!host) return;
    if(!items.length){ host.innerHTML = '<div class="empty" style="padding:14px"><i class="fa-regular fa-circle-check"></i><p>مفيش حاجة مستنية رد.</p></div>'; return; }
    host.innerHTML = items.map(h=>{
      const q = esc(h.question || h.text || 'رسالة من العميل');
      const who = esc(h.customerName || 'عميل');
      const note = esc(h.note || 'محتاج رد منك');
      return '<div style="border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin-bottom:8px">'
        + '<div style="font-size:12.5px;line-height:1.8">'+q+'</div>'
        + '<div style="font-size:10.5px;color:var(--muted);margin-top:6px">'+who+' · '+note+' · '+when(h.createdAt)+'</div>'
        + '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">'
        + (h.customerId ? '<button class="btn btn-secondary btn-sm" type="button" onclick="window.noorHoldOpen(\''+h.customerId+'\')"><i class="fa-solid fa-comments"></i> افتح المحادثة</button>' : '')
        + '<button class="btn btn-sm" type="button" onclick="window.noorHoldDone(\''+h.id+'\')"><i class="fa-solid fa-check"></i> تم الرد</button>'
        + '</div></div>';
    }).join('');
  }
  function mount(){
    if(document.getElementById('noorHoldsPanel')) return;
    const layout = document.querySelector('.chat-layout');
    if(!layout || !layout.parentElement) return;
    const panel = document.createElement('div');
    panel.id = 'noorHoldsPanel';
    panel.className = 'panel';
    panel.style.margin = '0 0 14px';
    panel.innerHTML = '<div class="panel-header"><div><div class="panel-title">محتاج ردك <span id="noorHoldsCount" class="status gray">0</span></div>'
      + '<div class="panel-subtitle">رسائل عملاء مستنية رد منك، الأحدث الأول.</div></div></div>'
      + '<div class="panel-body"><div id="noorHoldsList"><small style="color:var(--muted)">جاري التحميل...</small></div></div>';
    layout.parentElement.insertBefore(panel, layout);
    if(window.__noorHoldsCache) render(window.__noorHoldsCache);
  }
  window.noorHoldOpen = function(cid){ if(!cid) return; window.showPage('chat'); setTimeout(function(){ window.openCustomerChat(cid); }, 350); };
  window.noorHoldDone = async function(id){
    try{ await updateDoc(doc(db,'chatHolds',id), {status:'answered', answeredAt:serverTimestamp()}); if(window.toast) window.toast('تم تعليمها كمجابة'); }
    catch(e){ if(window.toast) window.toast('تعذر التحديث: '+e.message, 'error'); }
  };
  const tick = setInterval(mount, 700);
  setTimeout(function(){ clearInterval(tick); }, 180000);
  mount();
  try{
    onSnapshot(query(collection(db,'chatHolds'), where('status','==','open'), limit(50)), snap=>{
      const items = snap.docs.map(d=>Object.assign({id:d.id}, d.data()))
        .sort((a,b)=>((b.createdAt&&b.createdAt.seconds)||0)-((a.createdAt&&a.createdAt.seconds)||0));
      window.__noorHoldsCache = items;
      render(items);
    }, err=>{
      const host = document.getElementById('noorHoldsList');
      if(host) host.textContent = 'تعذر تحميل القائمة: ' + err.message;
    });
  }catch(e){ console.warn('holds listener', e); }
})();

/* ===== بطاقة الرد الآلي ===== */
(function noorAutoReplyCard(){
  function mount(){
    if(document.getElementById('noorAutoReplyCard')) return;
    const anchor=document.getElementById('noorHoldsPanel') || document.querySelector('.chat-layout');
    if(!anchor || !anchor.parentElement) return;
    const card=document.createElement('div');
    card.id='noorAutoReplyCard';
    card.className='panel';
    card.style.margin='0 0 14px';
    card.innerHTML='<div class="panel-header"><div><div class="panel-title">الرد الآلي</div>'
      +'<div class="panel-subtitle">لما يكون مقفول، مفيش أي رد بيتبعت لوحده. المشغّل بيبعت رسالة واحدة بس للعميل إن رسالتك وصلت، بعد دقيقة من غير رد منك. مش بيرد على الأسعار ولا على المخزون، ومش بيوعد العميل بوقت. أي رسالة تانية بتستنى ردك في «محتاج ردك».</div></div></div>'
      +'<div class="panel-body"><label style="display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer">'
      +'<input type="checkbox" id="noorAutoReplyToggle" style="width:auto"> تشغيل الرد الآلي</label>'
      +'<div id="noorAutoReplyState" style="margin-top:8px;font-size:11.5px;color:var(--muted)">بيتأكد...</div>'
      +'<div id="noorAutoReplyRunnerState" style="margin-top:8px;font-size:11.5px;color:#fbbf24">بيتأكد من حالة المشغّل...</div>'
      +'</div>';
    anchor.parentElement.insertBefore(card, anchor);
    bind();
  }
  let unsub=null;
  function bind(){
    const box=document.getElementById('noorAutoReplyToggle');
    const state=document.getElementById('noorAutoReplyState');
    if(!box || !state || box.dataset.bound==='1') return;
    box.dataset.bound='1';
    box.addEventListener('change', async function(){
      const on=box.checked;
      try{
        await updateDoc(doc(db,'settings','store'),{autoReplyEnabled:on});
        if(window.toast) window.toast(on?'الرد الآلي اتفتح':'الرد الآلي اتقفل');
      }catch(e){ if(window.toast) window.toast('تعذر الحفظ: '+e.message,'error'); box.checked=!on; }
    });
    try{
      unsub=onSnapshot(doc(db,'settings','store'), snap=>{
        const on=snap.exists() && snap.data().autoReplyEnabled===true;
        box.checked=on;
        state.textContent=on?'الرد الآلي مفتوح في الإعدادات. أي رد بيتبعت بيتسجل إنه آلي.':'الرد الآلي مقفول. مفيش أي رد بيتبعت لوحده.';
      }, ()=>{ state.textContent='تعذر قراءة الإعدادات.'; });
    }catch(e){}
  }
  const tick=setInterval(mount,700);
  setTimeout(function(){ clearInterval(tick); }, 180000);
  mount();
})();

/* ===== مشغّل الرد الآلي ===== */
(function noorAutoReplyRunner(){
  const NOOR_AUTO_DELAY_MS=60000;
  const NOOR_AUTO_TEXT='أهلاً بيك في متجر النور 👋\nرسالتك وصلتنا، وصاحب المتجر هيراجعها ويرد عليك هنا في نفس المحادثة.\nالرسالة دي آلية، ومش بديل عن رد صاحب المتجر.';
  let busy=false;
  function setRunnerState(on){
    const el=document.getElementById('noorAutoReplyRunnerState');
    if(!el) return;
    el.textContent = on
      ? 'المشغّل شغال: بيرد تلقائيًا بعد دقيقة من رسالة العميل لو مفيش رد منك، مرة واحدة بس على كل رسالة، ومش بيرد على رسايلك إنت.'
      : 'المشغّل متوقف: مفيش أي رد بيتبعت لوحده دلوقتي.';
    el.style.color = on ? '#34d399' : '#fbbf24';
  }
  async function tick(){
    if(busy) return; busy=true;
    try{
      const s=await getDoc(doc(db,'settings','store'));
      const on=s.exists() && s.data().autoReplyEnabled===true;
      setRunnerState(on);
      if(!on) return;
      const snap=await getDocs(query(collection(db,'publicChatMessages'),orderBy('createdAt','desc'),limit(80)));
      const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>getTime(a.createdAt)-getTime(b.createdAt));
      for(const m of rows){
        if(m.sender==='admin') continue;
        if(m.customerId==='admin_store') continue;
        if(!(Date.now()-getTime(m.createdAt)>=NOOR_AUTO_DELAY_MS)) continue;
        if(rows.some(x=>x.sender==='admin'&&getTime(x.createdAt)>getTime(m.createdAt))) continue;
        const markerRef=doc(db,'publicChatAutoReplies',String(m.id));
        const sent=await runTransaction(db,async tx=>{
          const mk=await tx.get(markerRef);
          if(mk.exists()) return false;
          const newRef=doc(collection(db,'publicChatMessages'));
          tx.set(markerRef,{messageId:String(m.id),customerId:String(m.customerId||''),sentAt:serverTimestamp()});
          tx.set(newRef,{sender:'admin',senderRole:'admin',adminVerified:true,adminBadgeStyle:publicChatAdminBadgeStyle,customerName:'إدارة متجر النور',text:NOOR_AUTO_TEXT,auto:true,autoReplyTo:String(m.id),replyTo:{messageId:String(m.id),customerId:String(m.customerId||''),customerName:String(m.customerName||'')},createdAt:serverTimestamp()});
          return true;
        });
        if(sent) break;
      }
    }catch(e){ console.warn('auto-reply runner',e&&e.code?e.code:e); }
    finally{ busy=false; }
  }
  const noorAutoTimer=setInterval(tick,20000);
  setTimeout(tick,4000);
  window.__noorAutoReplyRunner={tick:tick,stop:function(){clearInterval(noorAutoTimer);}};
})();

/* ===== دمج حساب عميل ===== */
(function noorMergeCustomerCard(){
  function digitsOf(v){ return String(v||"").replace(/\D/g,"").replace(/^20/,"").replace(/^0/,""); }
  function favCount(d){ return Array.isArray(d&&d.favorites)?d.favorites.length:0; }
  function ordersFor(id,digits){
    const list=Array.isArray(orders)?orders:[];
    return list.filter(function(o){
      if(String(o.customerId||"")===String(id)) return true;
      const d=digitsOf(o.customerPhoneNormalized||o.customerPhone);
      return !!(d&&digits&&d===digits);
    }).length;
  }
  let preview=null;
  function esc(v){ return (typeof escapeHTML==="function")?escapeHTML(String(v==null?"":v)):String(v==null?"":v); }
  function setStatus(t,color){ const el=document.getElementById("noorMergeStatus"); if(!el)return; el.textContent=t; el.style.color=color||"var(--muted)"; }
  function row(label,value){ return '<div style="display:flex;gap:8px;justify-content:space-between;font-size:12px;padding:3px 0"><span style="color:var(--muted)">'+label+'</span><span style="font-weight:600">'+value+'</span></div>'; }
  function recordCard(docId,data,isTarget,digits){
    const name=String((data&&data.name)||"بدون اسم");
    const email=String((data&&data.email)||"");
    const oc=ordersFor(docId,digits);
    return '<div style="border:1px solid '+(isTarget?"#34d399":"#334155")+';border-radius:10px;padding:10px;margin:6px 0">'
      +'<div style="font-size:12.5px;font-weight:700;margin-bottom:4px">'+(isTarget?"ملف جوجل (هيتم الدمج فيه)":"ملف التليفون (هيتم ضمّه)")+'</div>'
      +row("الاسم",esc(name))
      +(email?row("الإيميل",esc(email)):"")
      +row("معرّف الملف",esc(docId))
      +row("عدد الطلبات",String(oc))
      +row("المفضلة",String(favCount(data)))
      +'</div>';
  }
  async function doSearch(){
    const input=document.getElementById("noorMergePhone");
    const pv=document.getElementById("noorMergePreview");
    const doBtn=document.getElementById("noorMergeDoBtn");
    if(!input||!pv||!doBtn) return;
    preview=null; doBtn.style.display="none"; pv.innerHTML="";
    const digits=digitsOf(input.value);
    if(digits.length<8){ setStatus("اكتب رقم تليفون صحيح (8 أرقام على الأقل).","#fca5a5"); return; }
    setStatus("بندور على ملفات العميل...");
    const variants=["0"+digits,digits,"+20"+digits];
    const found=new Map();
    for(const v of variants){
      try{
        const snap=await getDocs(query(collection(db,"customers"),where("phone","==",v)));
        snap.forEach(function(d){ found.set(d.id,d.data()); });
      }catch(e){ setStatus("تعذر البحث: "+String(e&&e.code||e&&e.message||e),"#fca5a5"); return; }
    }
    try{
      const snap2=await getDocs(query(collection(db,"customers"),where("phoneNormalized","==",digits)));
      snap2.forEach(function(d){ found.set(d.id,d.data()); });
    }catch(e){}
    const entries=Array.from(found.entries());
    const googles=entries.filter(function(p){ return String(p[0]).indexOf("google_")===0; });
    if(!entries.length){ setStatus("مفيش أي ملف عميل بالرقم ده.","#fbbf24"); return; }
    if(!googles.length){
      pv.innerHTML=entries.map(function(p){ return recordCard(p[0],p[1],false,digits); }).join("");
      setStatus("مفيش ملف جوجل للرقم ده. خلي العميل يسجّل بحساب جوجل الأول، وبعدها ادمج.","#fbbf24");
      return;
    }
    if(googles.length>1){ setStatus("فيه أكتر من ملف جوجل بالرقم ده ("+googles.length+"). مش هدمج لوحدي، راجع الملفات دي الأول.","#fca5a5"); pv.innerHTML=googles.map(function(p){ return recordCard(p[0],p[1],true,digits); }).join(""); return; }
    const target=googles[0];
    const others=entries.filter(function(p){ return p[0]!==target[0]; });
    const tName=String((target[1]&&target[1].name)||"");
    const nameOk=tName.length>=2&&tName.length<=60;
    const blocked=!!(target[1]&&target[1].blocked);
    pv.innerHTML=recordCard(target[0],target[1],true,digits)+(others.length?others.map(function(p){ return recordCard(p[0],p[1],false,digits); }).join(""):'<div style="font-size:12px;color:#fbbf24">مفيش ملف تليفون منفصل للرقم ده، فمفيش حاجة تتدمج.</div>');
    if(!others.length){ setStatus("مفيش ملف تليفون منفصل، مفيش حاجة تتدمج.","#fbbf24"); return; }
    if(!nameOk){ setStatus("ملف جوجل اسمه غير صالح للتعديل ("+tName.length+" حرف). صلّح الاسم الأول.","#fca5a5"); return; }
    if(blocked){ setStatus("ملف جوجل ده محظور. شيل الحظر الأول لو ده صح.","#fca5a5"); return; }
    const favs=new Set(Array.isArray(target[1]&&target[1].favorites)?target[1].favorites:[]);
    const linked=new Set(Array.isArray(target[1]&&target[1].linkedCustomerIds)?target[1].linkedCustomerIds:[]);
    const ids=[];
    others.forEach(function(p){ (Array.isArray(p[1]&&p[1].favorites)?p[1].favorites:[]).forEach(function(f){ favs.add(f); }); linked.add(p[0]); ids.push(p[0]); });
    preview={targetId:target[0],targetName:tName,ids:ids,favs:Array.from(favs),linked:Array.from(linked),others:others.map(function(p){ return {id:p[0],name:String((p[1]&&p[1].name)||"بدون اسم"),orders:ordersFor(p[0],digits),favs:favCount(p[1])}; })};
    setStatus("راجع الملفين تحت. مفيش حاجة اتعدلت لحد دلوقتي.","#34d399");
    doBtn.style.display="inline-block";
  }
  async function doMerge(){
    if(!preview){ setStatus("اعمل بحث الأول.","#fca5a5"); return; }
    const lines=preview.others.map(function(o){ return "• "+o.name+" ("+o.id+") — طلبات: "+o.orders+" · مفضلة: "+o.favs; }).join("\n");
    const ok=window.confirm("هيتم ضم الملفات دي في ملف جوجل:\n\n"+preview.targetName+" ("+preview.targetId+")\n\nالملفات اللي هتتضم:\n"+lines+"\n\nالمفضلة هتتجمع في ملف جوجل، والملفات القديمة مش هتتحذف. تكمل؟");
    if(!ok) return;
    const doBtn=document.getElementById("noorMergeDoBtn");
    if(doBtn) doBtn.disabled=true;
    setStatus("بندمج...");
    try{
      await updateDoc(doc(db,"customers",preview.targetId),{favorites:preview.favs,linkedCustomerIds:preview.linked,mergedAt:serverTimestamp()});
      setStatus("تم الدمج: "+preview.ids.length+" ملف اتضم لملف جوجل ("+preview.targetId+").","#34d399");
      if(typeof toast==="function") toast("تم دمج حساب العميل");
      preview=null;
      if(doBtn){ doBtn.disabled=false; doBtn.style.display="none"; }
    }catch(e){
      const code=String(e&&e.code||"");
      setStatus("تعذر الدمج: "+(code.indexOf("permission-denied")>=0?"القواعد رفضت التعديل على ملف العميل.":String(e&&e.message||e)),"#fca5a5");
      if(doBtn) doBtn.disabled=false;
    }
  }
  function bind(){
    const b1=document.getElementById("noorMergeSearchBtn");
    const b2=document.getElementById("noorMergeDoBtn");
    if(b1&&b1.dataset.bound!=="1"){ b1.dataset.bound="1"; b1.addEventListener("click",function(){ doSearch(); }); }
    if(b2&&b2.dataset.bound!=="1"){ b2.dataset.bound="1"; b2.addEventListener("click",function(){ doMerge(); }); }
  }
  function mount(){
    if(document.getElementById("noorMergeCard")) return;
    const page=document.getElementById("page-customers");
    if(!page) return;
    const card=document.createElement("div");
    card.id="noorMergeCard";
    card.className="panel";
    card.style.margin="0 0 14px";
    card.innerHTML='<div class="panel-header"><div><div class="panel-title">دمج حساب عميل</div>'
      +'<div class="panel-subtitle">لو عميل طلب برقم تليفونه وبعدين سجّل بحساب جوجل، بياناته بتتقسم على ملفين. اكتب رقمه، هتشوف الملفين قبل أي تعديل، وبعد ما تتأكد تضم الملف القديم لملف جوجل.</div></div></div>'
      +'<div class="panel-body">'
      +'<label style="font-size:12.5px">رقم تليفون العميل</label>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><input id="noorMergePhone" inputmode="tel" placeholder="01xxxxxxxxx" style="flex:1;min-width:150px"><button type="button" class="btn btn-secondary" id="noorMergeSearchBtn">ابحث</button></div>'
      +'<div id="noorMergeStatus" style="margin-top:10px;font-size:12px;color:var(--muted)">لسه مفيش بحث.</div>'
      +'<div id="noorMergePreview" style="margin-top:10px;font-size:12.5px"></div>'
      +'<div style="margin-top:10px"><button type="button" class="btn btn-primary" id="noorMergeDoBtn" style="display:none">ادمج الملفين</button></div>'
      +'</div>';
    page.insertBefore(card,page.firstChild);
    bind();
  }
  const t=setInterval(mount,900);
  setTimeout(function(){ clearInterval(t); },180000);
  mount();
})();



/* ===== عدّادات المنتجات والعملاء في النظرة السريعة ===== */
(function noorOverviewCounters(){
  let running=false, done=false;
  async function run(){
    if(done || running) return;
    const p=document.getElementById('statProducts');
    if(!p) return;
    running=true;
    try{
      await Promise.race([
        window.__noorAdminSessionReady,
        new Promise(r=>setTimeout(r,9000))
      ]);
      const [pc,cc]=await Promise.allSettled([
        getCountFromServer(collection(db,'products')),
        getCountFromServer(collection(db,'customers'))
      ]);
      const counts=Object.assign({},window.__noorOverviewCounts||{});
      if(pc.status==='fulfilled') counts.products=pc.value.data().count;
      else console.warn('overview products count',pc.reason);
      if(cc.status==='fulfilled') counts.customers=cc.value.data().count;
      else console.warn('overview customers count',cc.reason);
      window.__noorOverviewCounts=counts;
      try{ if(typeof updateStats === 'function') updateStats(); }catch(e){}
      done=typeof counts.products==='number' && typeof counts.customers==='number';
    }catch(e){ console.warn('overview counters', e); }
    finally{ running=false; }
  }
  const t=setInterval(run,3000);
  setTimeout(function(){ clearInterval(t); }, 180000);
  window.__noorAdminSessionReady.finally(run);
})();

/* ===== تأكيد تحويل فودافون كاش (نفس حقول اللوحة القديمة) ===== */
window.noorConfirmTransfer = async function(orderId){
  try{
    await updateDoc(doc(db,'orders',orderId), {
      paymentStatus:'paid',
      paymentConfirmedAt: serverTimestamp(),
      paymentConfirmedBy: (auth.currentUser && auth.currentUser.uid) || null
    });
    if(window.toast) window.toast('تم تأكيد التحويل');
  }catch(e){ if(window.toast) window.toast('تعذر تأكيد التحويل: '+e.message,'error'); }
};

/* ===== إخفاء/إظهار منتج (نفس حقول اللوحة القديمة: active, hidden, updatedAt) ===== */
window.noorToggleProductHidden = async function(id, isHiddenNow){
  const next = !isHiddenNow;
  try{
    await updateDoc(doc(db,'products',id), { active: !next, hidden: next, updatedAt: serverTimestamp() });
    if(window.toast) window.toast(next ? 'المنتج اتخبى من المتجر' : 'المنتج ظهر في المتجر');
  }catch(e){ if(window.toast) window.toast('تعذر التعديل: '+e.message,'error'); }
};

/* ===== صاحب المتجر: منح العضوية بالرقم، وإخفاء أدوات المالك عن غير المشرف ===== */
window.noorSetStoreOwner=async function(storeId){
  const id=String(storeId||"").trim();
  if(!/^[A-Za-z0-9_-]{1,150}$/.test(id)) return toast("معرّف المتجر غير صالح","error");
  const uid=String(window.prompt("الصق رقم حساب صاحب المتجر (بيظهر له في شاشة الرفض لما يفتح اللينك بتاع متجره):")||"").trim();
  if(!uid) return;
  if(!/^[A-Za-z0-9]{6,64}$/.test(uid)) return toast("الرقم ده مش شكله رقم حساب صالح","error");
  try{
    const ok=window.confirm("هيتضاف صاحب للمتجر ده: "+id+"\nرقم الحساب: "+uid+"\n\nهيشوف طلبات المتجر ده وعملاءه ومنتجاته ومحادثاته، ومش هيشوف أي متجر تاني. تكمل؟");
    if(!ok) return;
    await setDoc(firestoreDoc(db,"stores",id,"staff",uid),{role:"owner",addedAt:serverTimestamp(),addedBy:(auth.currentUser&&auth.currentUser.uid)||null});
    toast("تم إضافة صاحب المتجر");
  }catch(e){ toast("تعذر الإضافة: "+((e&&e.code)||(e&&e.message)||""),"error"); }
};
(function noorStaffModeChrome(){
  function apply(){
    if(!window.__noorStoreStaffMode) return;
    const stores=document.querySelector('[data-page="stores"]');
    if(stores) stores.style.display="none";
    const sw=document.getElementById("storeSwitch")||document.getElementById("activeStoreSelect");
    if(sw) sw.style.display="none";
  }
  const t=setInterval(apply,1200);
  setTimeout(function(){ clearInterval(t); },120000);
  apply();
})();


/* ===== حماية موضع التمرير ===== */
(function noorScrollGuard(){
  let stableY=window.scrollY||0;
  let userUntil=0;
  let suppressUntil=0;
  let restoring=false;
  function markUser(){ userUntil=Date.now()+800; }
  ['touchstart','touchmove','pointerdown','wheel','keydown'].forEach(function(ev){
    window.addEventListener(ev,markUser,{passive:true});
  });
  function restore(){
    if(restoring||stableY<=200) return;
    if(Date.now()<=userUntil||Date.now()<=suppressUntil) return;
    if((window.scrollY||0)!==0) return;
    restoring=true;
    requestAnimationFrame(function(){
      window.scrollTo(0,stableY);
      setTimeout(function(){ restoring=false; },80);
    });
  }
  window.addEventListener('scroll',function(){
    if(restoring) return;
    const y=window.scrollY||0;
    if(y===0){ restore(); return; }
    stableY=y;
  },{passive:true});
  const obs=new MutationObserver(function(){ if((window.scrollY||0)===0) restore(); });
  if(document.body) obs.observe(document.body,{childList:true,subtree:true});
  window.__noorSuppressScrollGuard=function(ms){
    suppressUntil=Date.now()+(ms||1500);
    stableY=0;
  };
})();


/* صفحة جديدة تبدأ من فوق: نوقف الحماية لحظة التنقل */
(function noorWrapShowPage(){
  const orig=window.showPage;
  if(typeof orig!=='function') return;
  window.showPage=async function(){
    if(window.__noorSuppressScrollGuard) window.__noorSuppressScrollGuard(1800);
    return orig.apply(this,arguments);
  };
})();


/* ============================================================
   تعديل الأسعار بالجملة + صندوق الشكاوى والطلبات
   أُضيف في 12 ديسمبر 2026
============================================================ */
(function noorBulkAndInbox(){

  const isStaff = ()=> !!window.__noorStoreStaffMode;
  const isMainDash = ()=> (typeof activeAdminStoreId!=='undefined') && activeAdminStoreId==='main';
  const val = id => { const el=document.getElementById(id); return el ? String(el.value||'') : ''; };
  const fmt = n => (Number(n)||0).toLocaleString('ar-EG-u-nu-latn',{maximumFractionDigits:2});
  const moneyTxt = n => (typeof window.money==='function') ? window.money(n) : fmt(n)+' ج.م';
  const nowMs = ts => { try{ return ts && ts.toMillis ? ts.toMillis() : (ts ? new Date(ts).getTime() : 0); }catch(e){ return 0; } };
  const dateTxt = ts => { const ms=nowMs(ts); if(!ms) return ''; try{ return new Date(ms).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'}); }catch(e){ return ''; } };

  /* ---------------- الصفحات ---------------- */
  const extraPages2 = `
<section class="page" id="page-bulkprices">
  <div class="panel">
    <div class="panel-header"><div>
      <div class="panel-title">تعديل الأسعار بالجملة</div>
      <div class="panel-subtitle">ارفع أو خصم أسعار المنتجات بنسبة أو بمبلغ ثابت، مع معاينة كاملة قبل أي حفظ</div>
    </div></div>
    <div class="panel-body noor-admin-extra">
      <div id="noorBulkStaffNote" class="noor-admin-card" style="display:none">
        <h3>غير متاح لحساب صاحب المتجر</h3>
        <p class="noor-admin-muted">تعديل الأسعار بالجملة متاح من لوحة إدارة المتجر الرئيسية فقط.</p>
      </div>
      <div id="noorBulkBody" class="noor-admin-grid">
        <div class="noor-admin-card">
          <h3>١. نطاق التعديل</h3>
          <label>يطبق على</label>
          <select id="noorBulkScope" onchange="noorBulkScopeChanged()">
            <option value="all">كل المنتجات</option>
            <option value="category">فئة محددة</option>
            <option value="selected">منتجات مختارة</option>
          </select>
          <div id="noorBulkCategoryWrap" style="display:none;margin-top:10px">
            <label>الفئة</label>
            <select id="noorBulkCategory"></select>
          </div>
          <div id="noorBulkPickWrap" style="display:none;margin-top:10px">
            <label>اختَر المنتجات</label>
            <input id="noorBulkPickSearch" placeholder="ابحث بالاسم" oninput="noorBulkRenderPickers()">
            <div style="display:flex;gap:8px;margin:8px 0;flex-wrap:wrap">
              <button type="button" class="btn btn-secondary btn-sm" onclick="noorBulkSelectAll(true)">تحديد الكل</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="noorBulkSelectAll(false)">إلغاء التحديد</button>
              <span id="noorBulkSelCount" class="noor-admin-muted"></span>
            </div>
            <div id="noorBulkPickers" style="max-height:280px;overflow:auto;border:1px solid var(--border);border-radius:12px;padding:8px"></div>
          </div>
        </div>
        <div class="noor-admin-card">
          <h3>٢. نوع التعديل</h3>
          <label>الطريقة</label>
          <select id="noorBulkMode" onchange="noorBulkModeChanged()">
            <option value="percent">نسبة مئوية %</option>
            <option value="amount">مبلغ ثابت بالجنيه</option>
          </select>
          <label>الاتجاه</label>
          <select id="noorBulkDir">
            <option value="up">زيادة في السعر</option>
            <option value="down">خصم من السعر</option>
          </select>
          <label id="noorBulkValueLabel">النسبة %</label>
          <input id="noorBulkValue" type="number" min="0" step="0.01" placeholder="مثال: 10">
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
            <button class="btn btn-primary" onclick="noorBulkDoPreview()"><i class="fa-solid fa-eye"></i> معاينة</button>
            <button class="btn btn-secondary" onclick="noorBulkClearPreview()">إلغاء المعاينة</button>
          </div>
          <p class="noor-admin-muted">مفيش أي سعر بيتحفظ قبل ما تأكد المعاينة. التعديل بيغير سعر البيع فقط، ولا يلمس أي رقم تاني في المنتج.</p>
        </div>
      </div>
      <div id="noorBulkPreviewBox" style="display:none">
        <div class="noor-admin-card">
          <h3>٣. معاينة قبل الحفظ</h3>
          <div id="noorBulkSummary"></div>
          <div class="table-wrapper" style="margin-top:12px">
            <table id="noorBulkPreviewTable">
              <thead><tr><th>المنتج</th><th>السعر الحالي</th><th>السعر الجديد</th><th>الفرق</th></tr></thead>
              <tbody></tbody>
            </table>
          </div>
          <div id="noorBulkApplyRow" style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
            <button id="noorBulkApplyBtn" class="btn btn-primary" onclick="noorBulkApply()"></button>
            <button class="btn btn-secondary" onclick="noorBulkClearPreview()">رجوع بدون حفظ</button>
          </div>
        </div>
      </div>
      <div id="noorBulkLastCard" class="noor-admin-card">
        <h3>آخر تعديل بالجملة</h3>
        <div id="noorBulkLastChange">جاري التحميل...</div>
      </div>
    </div>
  </div>
</section>
<section class="page" id="page-storeinbox">
  <div class="panel">
    <div class="panel-header"><div>
      <div class="panel-title">الشكاوى والطلبات</div>
      <div class="panel-subtitle" id="noorInboxSubtitle">شكاوى وطلبات أصحاب المتاجر</div>
    </div></div>
    <div class="panel-body noor-admin-extra">
      <div class="noor-admin-card" id="noorInboxFormCard" style="display:none">
        <h3>ابعت شكوى أو طلب ميزة</h3>
        <label>النوع</label>
        <select id="noorInboxType">
          <option value="complaint">شكوى</option>
          <option value="feature">طلب ميزة</option>
        </select>
        <label>التفاصيل</label>
        <textarea id="noorInboxText" rows="4" placeholder="اكتب الشكوى أو الطلب بالتفصيل"></textarea>
        <button class="btn btn-primary" onclick="noorInboxSubmit()"><i class="fa-solid fa-paper-plane"></i> إرسال</button>
        <p class="noor-admin-muted" id="noorInboxMsg"></p>
      </div>
      <div class="noor-admin-card">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between">
          <h3 id="noorInboxListTitle" style="margin:0">الرسائل</h3>
          <select id="noorInboxFilter" onchange="noorInboxRender()" style="max-width:220px">
            <option value="open">المفتوحة</option>
            <option value="done">المكتملة</option>
            <option value="all">الكل</option>
          </select>
        </div>
        <div id="noorInboxList" style="margin-top:12px">جاري التحميل...</div>
      </div>
    </div>
  </div>
</section>`;

  document.querySelector('main')?.insertAdjacentHTML('beforeend', extraPages2);

  /* ---------------- عناصر القائمة ---------------- */
  (function addMenu(){
    const anchor = document.querySelector('.menu-item[data-page="products"]') || document.querySelector('.menu-item[data-page="orders"]');
    if(!anchor) return;
    let after = anchor;
    const items = [['bulkprices','تعديل الأسعار بالجملة','fa-tags'],['storeinbox','الشكاوى والطلبات','fa-inbox']];
    for(const [page,label,ico] of items){
      const b = anchor.cloneNode(true);
      b.dataset.page = page;
      b.innerHTML = `<i class="fa-solid ${ico}"></i><span>${label}</span>`;
      b.addEventListener('click',()=>{
        document.querySelectorAll('.menu-item').forEach(x=>x.classList.remove('active'));
        b.classList.add('active');
        window.showPage(page);
        document.getElementById('sidebar')?.classList.remove('open');
      });
      after.parentElement.insertBefore(b, after.nextSibling);
      after = b;
    }
  })();

  const PAGE_NAMES = { bulkprices:'تعديل الأسعار بالجملة', storeinbox:'الشكاوى والطلبات' };
  const prevShowPage = window.showPage;
  window.showPage = function(page){
    const r = prevShowPage.apply(this, arguments);
    Promise.resolve(r).then(()=>{
      const t = document.getElementById('pageTitle');
      if(t && PAGE_NAMES[page]) t.textContent = PAGE_NAMES[page];
      if(page==='bulkprices'){
        if((!Array.isArray(products) || !products.length) && !lazySectionsLoaded.products){
          lazySectionsLoaded.products = true;
          try{ subscribeProducts(); }catch(e){ console.warn(e); }
        }
        noorBulkInit();
        if(!Array.isArray(products) || !products.length) setTimeout(noorBulkInit, 1500);
      }
      if(page==='storeinbox') noorInboxInit();
    });
    return r;
  };

  /* ================= تعديل الأسعار بالجملة ================= */
  let bulkSel = new Set();
  let bulkPrev = null;

  function bulkTargets(){
    const scope = val('noorBulkScope') || 'all';
    let list = (Array.isArray(products) ? products : []).filter(p=>p && p.id);
    if(scope==='category'){
      const cat = val('noorBulkCategory');
      list = list.filter(p=>String(p.category||'')===cat);
    } else if(scope==='selected'){
      list = list.filter(p=>bulkSel.has(p.id));
    }
    return list;
  }

  function bulkSignature(){
    return (Array.isArray(products)?products:[])
      .filter(p=>p&&p.id)
      .map(p=>p.id+':'+Number(p.price||0))
      .sort()
      .join('|');
  }

  function bulkNewPrice(oldPrice, mode, dir, value){
    const old = Number(oldPrice)||0;
    const v = Number(value);
    if(!isFinite(v) || v<=0) return null;
    const hasDecimals = Math.abs(old - Math.round(old)) > 1e-9;
    let np = (mode==='percent')
      ? old * (dir==='up' ? (1 + v/100) : (1 - v/100))
      : old + (dir==='up' ? v : -v);
    if(!isFinite(np)) return null;
    if(np < 0) np = 0;
    np = hasDecimals ? Math.round(np*100)/100 : Math.round(np);
    if(np < 0) np = 0;
    return np;
  }

  window.noorBulkScopeChanged = function(){
    const scope = val('noorBulkScope');
    const cw = document.getElementById('noorBulkCategoryWrap');
    const pw = document.getElementById('noorBulkPickWrap');
    if(cw) cw.style.display = scope==='category' ? 'block' : 'none';
    if(pw) pw.style.display = scope==='selected' ? 'block' : 'none';
    if(scope==='selected') noorBulkRenderPickers();
    noorBulkClearPreview();
  };

  window.noorBulkModeChanged = function(){
    const label = document.getElementById('noorBulkValueLabel');
    const inp = document.getElementById('noorBulkValue');
    if(label) label.textContent = val('noorBulkMode')==='percent' ? 'النسبة %' : 'المبلغ بالجنيه';
    if(inp) inp.placeholder = val('noorBulkMode')==='percent' ? 'مثال: 10' : 'مثال: 15';
    noorBulkClearPreview();
  };

  window.noorBulkSelectAll = function(on){
    const q = (val('noorBulkPickSearch')||'').toLowerCase();
    const list = (Array.isArray(products)?products:[]).filter(p=>p&&p.id)
      .filter(p=>!q || `${p.name||''} ${p.category||''}`.toLowerCase().includes(q));
    if(on) list.forEach(p=>bulkSel.add(p.id));
    else list.forEach(p=>bulkSel.delete(p.id));
    noorBulkRenderPickers();
    noorBulkClearPreview();
  };

  window.noorBulkTogglePick = function(id, on){
    if(on) bulkSel.add(id); else bulkSel.delete(id);
    const c = document.getElementById('noorBulkSelCount');
    if(c) c.textContent = 'مختار: '+fmt(bulkSel.size);
    noorBulkClearPreview();
  };

  window.noorBulkRenderPickers = function(){
    const box = document.getElementById('noorBulkPickers');
    if(!box) return;
    const q = (val('noorBulkPickSearch')||'').toLowerCase();
    const list = (Array.isArray(products)?products:[]).filter(p=>p&&p.id)
      .filter(p=>!q || `${p.name||''} ${p.category||''}`.toLowerCase().includes(q))
      .slice(0,300);
    const c = document.getElementById('noorBulkSelCount');
    if(c) c.textContent = 'مختار: '+fmt(bulkSel.size);
    if(!list.length){ box.innerHTML = '<small style="color:var(--muted)">لا توجد منتجات مطابقة.</small>'; return; }
    box.innerHTML = list.map(p=>`
      <label style="display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid var(--border)">
        <input type="checkbox" ${bulkSel.has(p.id)?'checked':''} onchange="noorBulkTogglePick('${p.id}', this.checked)">
        <span style="flex:1">${escapeHTML(p.name||'بدون اسم')}</span>
        <small style="color:var(--muted)">${moneyTxt(p.price)}</small>
      </label>`).join('');
  };

  window.noorBulkInit = function(){
    const staffNote = document.getElementById('noorBulkStaffNote');
    const body = document.getElementById('noorBulkBody');
    const lastCard = document.getElementById('noorBulkLastCard');
    const staff = isStaff();
    if(staffNote) staffNote.style.display = staff ? 'block' : 'none';
    if(body) body.style.display = staff ? 'none' : 'grid';
    if(lastCard) lastCard.style.display = staff ? 'none' : 'block';
    if(staff) return;

    const sel = document.getElementById('noorBulkCategory');
    if(sel){
      const cats = [...new Set((Array.isArray(products)?products:[]).map(p=>String(p.category||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
      const keep = sel.value;
      sel.innerHTML = cats.map(c=>`<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');
      if(cats.includes(keep)) sel.value = keep;
    }
    noorBulkRenderPickers();
    noorBulkRenderLast();
  };

  window.noorBulkClearPreview = function(){
    bulkPrev = null;
    const box = document.getElementById('noorBulkPreviewBox');
    if(box) box.style.display = 'none';
    const btn = document.getElementById('noorBulkApplyBtn');
    if(btn) btn.disabled = true;
  };

  window.noorBulkDoPreview = function(){
    const list = bulkTargets();
    const mode = val('noorBulkMode') || 'percent';
    const dir = val('noorBulkDir') || 'up';
    const value = Number(val('noorBulkValue'));
    if(!list.length) return toast('مفيش منتجات في النطاق اللي اخترته','error');
    if(!isFinite(value) || value<=0) return toast('اكتب نسبة أو مبلغ أكبر من صفر','error');
    if(mode==='percent' && value>=100) return toast('نسبة الخصم لازم تكون أقل من 100%','error');

    const items = [];
    let unchanged = 0, totalBefore = 0, totalAfter = 0;
    for(const p of list){
      const before = Number(p.price)||0;
      const after = bulkNewPrice(before, mode, dir, value);
      if(after===null) continue;
      if(after===before){ unchanged++; continue; }
      items.push({id:p.id, name:String(p.name||'بدون اسم'), before, after});
      totalBefore += before;
      totalAfter += after;
    }

    if(!items.length){
      noorBulkClearPreview();
      return toast('التعديل ده مش بيغير أي سعر في المنتجات المختارة','error');
    }

    bulkPrev = {
      items, mode, dir, value,
      scope: val('noorBulkScope')||'all',
      scopeLabel: (val('noorBulkScope')==='category' ? ('فئة: '+val('noorBulkCategory')) : val('noorBulkScope')==='selected' ? 'منتجات مختارة' : 'كل المنتجات'),
      unchanged, totalBefore, totalAfter,
      sig: bulkSignature()
    };

    const sum = document.getElementById('noorBulkSummary');
    const delta = totalAfter - totalBefore;
    if(sum){
      sum.innerHTML = `
        <div class="noor-admin-grid" style="margin-bottom:6px">
          <div class="noor-admin-card" style="padding:12px"><small style="color:var(--muted)">عدد المنتجات المتأثرة</small><div style="font-size:22px;font-weight:800">${fmt(items.length)}</div></div>
          <div class="noor-admin-card" style="padding:12px"><small style="color:var(--muted)">إجمالي الأسعار قبل</small><div style="font-size:18px;font-weight:800">${moneyTxt(totalBefore)}</div></div>
          <div class="noor-admin-card" style="padding:12px"><small style="color:var(--muted)">إجمالي الأسعار بعد</small><div style="font-size:18px;font-weight:800">${moneyTxt(totalAfter)}</div></div>
          <div class="noor-admin-card" style="padding:12px"><small style="color:var(--muted)">إجمالي التغيير</small><div style="font-size:18px;font-weight:800;color:${delta<0?'#15803d':'#b91c1c'}">${delta<0?'-':'+'}${moneyTxt(Math.abs(delta))}</div></div>
        </div>
        <div class="noor-admin-muted">النطاق: ${escapeHTML(bulkPrev.scopeLabel)} · ${mode==='percent'?'نسبة':'مبلغ'} ${dir==='up'?'زيادة':'خصم'} ${fmt(value)}${mode==='percent'?'%':''}${unchanged?` · ${fmt(unchanged)} منتج سعره مش هيتغير بعد التقريب`:''}</div>`;
    }

    const tbody = document.querySelector('#noorBulkPreviewTable tbody');
    if(tbody){
      tbody.innerHTML = items.map(it=>{
        const d = it.after - it.before;
        return `<tr>
          <td data-label="المنتج">${escapeHTML(it.name)}</td>
          <td data-label="السعر الحالي">${moneyTxt(it.before)}</td>
          <td data-label="السعر الجديد"><strong>${moneyTxt(it.after)}</strong></td>
          <td data-label="الفرق" style="color:${d<0?'#15803d':'#b91c1c'}">${d<0?'-':'+'}${moneyTxt(Math.abs(d))}</td>
        </tr>`;
      }).join('');
    }

    const btn = document.getElementById('noorBulkApplyBtn');
    if(btn){ btn.disabled = false; btn.innerHTML = `<i class="fa-solid fa-check"></i> تأكيد وتطبيق على ${fmt(items.length)} منتج`; }
    const box = document.getElementById('noorBulkPreviewBox');
    if(box){ box.style.display = 'block'; box.scrollIntoView({behavior:'smooth',block:'start'}); }
  };

  window.noorBulkApply = async function(){
    if(!bulkPrev) return toast('اعمل معاينة الأول','error');
    if(bulkPrev.sig !== bulkSignature()){
      noorBulkClearPreview();
      return toast('المنتجات أو أسعارها اتغيرت بعد المعاينة. اعمل معاينة جديدة قبل الحفظ','error');
    }
    const btn = document.getElementById('noorBulkApplyBtn');
    if(btn){ btn.disabled = true; btn.textContent = 'جاري الحفظ...'; }
    const items = bulkPrev.items.slice();
    try{
      for(let i=0;i<items.length;i+=400){
        const b = writeBatch(db);
        items.slice(i,i+400).forEach(it=>{
          b.update(doc(db,'products',it.id), { price: it.after, updatedAt: serverTimestamp() });
        });
        await b.commit();
      }
      const user = (typeof auth!=='undefined' && auth.currentUser) ? auth.currentUser : null;
      try{
        await addDoc(firestoreCollection(db,'priceChanges'), {
          storeId: (typeof activeAdminStoreId!=='undefined' ? activeAdminStoreId : 'main'),
          scope: bulkPrev.scope,
          scopeLabel: bulkPrev.scopeLabel,
          mode: bulkPrev.mode,
          direction: bulkPrev.dir,
          value: bulkPrev.value,
          count: items.length,
          totalBefore: bulkPrev.totalBefore,
          totalAfter: bulkPrev.totalAfter,
          items,
          undone: false,
          createdAt: serverTimestamp(),
          createdByUid: user ? user.uid : '',
          createdByEmail: user ? String(user.email||'') : ''
        });
      }catch(recErr){ console.warn('price change record failed', recErr); toast('الأسعار اتحدثت لكن سجل التعديل مش اتسجل','error'); }
      toast(`تم تحديث سعر ${fmt(items.length)} منتج`);
      noorBulkClearPreview();
      noorBulkRenderLast();
    }catch(e){
      console.error(e);
      const code = (e&&e.code)||'';
      toast(code==='permission-denied' ? 'مش مسموح بتعديل الأسعار من الحساب ده' : 'تعذر حفظ الأسعار، جرّب تاني','error');
      if(btn){ btn.disabled = false; btn.innerHTML = `<i class="fa-solid fa-check"></i> تأكيد وتطبيق على ${fmt(items.length)} منتج`; }
    }
  };

  async function bulkLastRecord(){
    try{
      const snap = await getDocs(firestoreCollection(db,'priceChanges'));
      const rows = snap.docs.map(d=>({id:d.id, ...d.data()}))
        .filter(r=>String(r.storeId||'main')===(typeof activeAdminStoreId!=='undefined'?activeAdminStoreId:'main'))
        .sort((a,b)=>nowMs(b.createdAt)-nowMs(a.createdAt));
      return rows[0] || null;
    }catch(e){ console.warn('priceChanges read', e); return undefined; }
  }

  async function noorBulkRenderLast(){
    const el = document.getElementById('noorBulkLastChange');
    if(!el) return;
    const rec = await bulkLastRecord();
    if(rec===undefined){ el.innerHTML = '<p class="noor-admin-muted">تعذر قراءة سجل التعديلات.</p>'; return; }
    if(!rec){ el.innerHTML = '<p class="noor-admin-muted">لسه مفيش تعديل بالجملة اتسجل.</p>'; return; }
    const delta = Number(rec.totalAfter||0) - Number(rec.totalBefore||0);
    el.innerHTML = `
      <div style="line-height:2">
        <div><strong>${escapeHTML(rec.scopeLabel||'')}</strong> · ${rec.mode==='percent'?'نسبة':'مبلغ'} ${rec.direction==='up'?'زيادة':'خصم'} ${fmt(rec.value)}${rec.mode==='percent'?'%':''}</div>
        <div>عدد المنتجات: <strong>${fmt(rec.count)}</strong> · إجمالي التغيير: <strong style="color:${delta<0?'#15803d':'#b91c1c'}">${delta<0?'-':'+'}${moneyTxt(Math.abs(delta))}</strong></div>
        <div class="noor-admin-muted">${escapeHTML(dateTxt(rec.createdAt))}${rec.undone?' · تم التراجع عنه':''}${rec.undone&&rec.restoredCount!==undefined?` (اتسترجع ${fmt(rec.restoredCount)} منتج)`:''}</div>
      </div>
      ${rec.undone?'':`<button class="btn btn-secondary" style="margin-top:10px" onclick="noorBulkUndoLast()"><i class="fa-solid fa-rotate-left"></i> تراجع عن آخر تعديل</button>`}`;
  }
  window.noorBulkRenderLast = noorBulkRenderLast;

  window.noorBulkUndoLast = async function(){
    if(!confirm('هل تريد إرجاع أسعار آخر تعديل بالجملة كما كانت؟')) return;
    const rec = await bulkLastRecord();
    if(!rec) return toast('مفيش تعديل بالجملة أقدر أرجع عنه','error');
    if(rec.undone) return toast('آخر تعديل تم التراجع عنه بالفعل','error');
    const items = Array.isArray(rec.items) ? rec.items : [];
    if(!items.length) return toast('سجل التعديل مفيهوش تفاصيل','error');
    const live = new Map((Array.isArray(products)?products:[]).map(p=>[p.id, p]));
    const restore = [];
    let skipped = 0;
    for(const it of items){
      const p = live.get(it.id);
      if(!p){ skipped++; continue; }
      if(Math.abs(Number(p.price||0) - Number(it.after)) > 0.005){ skipped++; continue; }
      restore.push(it);
    }
    if(!restore.length){ toast('مفيش أي منتج ينفع يترجع: كل أسعاره اتغيرت أو المنتجات اتحذفت','error'); return; }
    try{
      for(let i=0;i<restore.length;i+=400){
        const b = writeBatch(db);
        restore.slice(i,i+400).forEach(it=>{
          b.update(doc(db,'products',it.id), { price: Number(it.before), updatedAt: serverTimestamp() });
        });
        await b.commit();
      }
      try{
        await updateDoc(firestoreDoc(db,'priceChanges',rec.id), {
          undone: true, undoneAt: serverTimestamp(), restoredCount: restore.length, skippedCount: skipped
        });
      }catch(e){ console.warn('mark undone', e); }
      toast(`تم إرجاع سعر ${fmt(restore.length)} منتج${skipped?` · ${fmt(skipped)} منتج اتخطى لأن سعره اتغير بعد كده`:''}`);
      noorBulkRenderLast();
    }catch(e){
      console.error(e);
      toast('تعذر التراجع، جرّب تاني','error');
    }
  };

  /* ================= صندوق الشكاوى والطلبات ================= */
  let inboxUnsub = null;
  let inboxRows = [];

  function inboxStoreId(){ return (typeof activeAdminStoreId!=='undefined' && activeAdminStoreId) ? activeAdminStoreId : 'main'; }
  function inboxStoreName(){
    const d = window.__activeManagedStoreData;
    if(d && d.name) return String(d.name);
    if(inboxStoreId()==='main') return (storeSettings && storeSettings.name) ? String(storeSettings.name) : 'متجر النور';
    return inboxStoreId();
  }

  window.noorInboxInit = function(){
    const staff = isStaff();
    const formCard = document.getElementById('noorInboxFormCard');
    const sub = document.getElementById('noorInboxSubtitle');
    const title = document.getElementById('noorInboxListTitle');
    if(formCard) formCard.style.display = staff ? 'block' : 'none';
    if(sub) sub.textContent = staff ? ('شكاوى وطلبات متجر: '+inboxStoreName()) : 'شكاوى وطلبات كل المتاجر';
    if(title) title.textContent = staff ? 'الرسائل اللي بعتها' : 'الرسائل الواردة';
    if(inboxUnsub){ try{ inboxUnsub(); }catch(e){} inboxUnsub = null; }
    const col = firestoreCollection(db,'storeRequests');
    const user = (typeof auth!=='undefined' && auth.currentUser) ? auth.currentUser : null;
    if(staff){
      if(!user){ document.getElementById('noorInboxList').innerHTML = '<p class="noor-admin-muted">سجّل الدخول الأول.</p>'; return; }
      inboxUnsub = onSnapshot(query(col, where('uid','==',user.uid)), snap=>{
        inboxRows = snap.docs.map(d=>({id:d.id, ...d.data()}));
        noorInboxRender();
      }, e=>{
        console.error(e);
        const el=document.getElementById('noorInboxList');
        if(el) el.innerHTML = '<p class="noor-admin-muted">تعذر تحميل الرسائل.</p>';
      });
    }else{
      inboxUnsub = onSnapshot(col, snap=>{
        inboxRows = snap.docs.map(d=>({id:d.id, ...d.data()}));
        noorInboxRender();
      }, e=>{
        console.error(e);
        const el=document.getElementById('noorInboxList');
        if(el) el.innerHTML = '<p class="noor-admin-muted">تعذر تحميل الرسائل.</p>';
      });
    }
  };

  window.noorInboxRender = function(){
    const el = document.getElementById('noorInboxList');
    if(!el) return;
    const f = val('noorInboxFilter') || 'open';
    const staff = isStaff();
    let rows = inboxRows.slice().sort((a,b)=>nowMs(b.createdAt)-nowMs(a.createdAt));
    if(f!=='all') rows = rows.filter(r=>String(r.status||'open')===f);
    if(!rows.length){
      el.innerHTML = `<p class="noor-admin-muted">${f==='open'?'مفيش رسائل مفتوحة.':f==='done'?'مفيش رسائل مكتملة.':'مفيش رسائل.'}</p>`;
      return;
    }
    el.innerHTML = rows.map(r=>{
      const open = String(r.status||'open')!=='done';
      const isComplaint = String(r.type||'complaint')==='complaint';
      return `<div class="noor-admin-card" style="margin-bottom:10px;border-right:4px solid ${open?(isComplaint?'#dc2626':'#2563eb'):'#16a34a'}">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between">
          <strong>${isComplaint?'شكوى':'طلب ميزة'} · ${escapeHTML(r.storeName||r.storeId||'متجر')}</strong>
          <span class="status ${open?'red':'green'}">${open?'مفتوحة':'تم'}</span>
        </div>
        <div class="noor-admin-muted" style="margin:4px 0">${escapeHTML(r.name||'')}${r.email?' · '+escapeHTML(r.email):''} · ${escapeHTML(dateTxt(r.createdAt))}</div>
        <div style="white-space:pre-wrap;line-height:1.9;margin:6px 0">${escapeHTML(r.text||'')}</div>
        ${(!staff && open) ? `<button class="btn btn-success btn-sm" onclick="noorInboxMarkDone('${r.id}')"><i class="fa-solid fa-check"></i> تم</button>` : ''}
        ${(r.doneAt && !open) ? `<div class="noor-admin-muted">تم ${escapeHTML(dateTxt(r.doneAt))}</div>` : ''}
      </div>`;
    }).join('');
  };

  window.noorInboxSubmit = async function(){
    const user = (typeof auth!=='undefined' && auth.currentUser) ? auth.currentUser : null;
    const msg = document.getElementById('noorInboxMsg');
    if(!user){ if(msg) msg.textContent='سجّل الدخول الأول.'; return; }
    const type = val('noorInboxType')==='feature' ? 'feature' : 'complaint';
    const text = (val('noorInboxText')||'').trim();
    if(text.length < 5){ if(msg){ msg.textContent='اكتب تفاصيل أوضح (٥ حروف على الأقل).'; msg.style.color='#fca5a5'; } return; }
    if(text.length > 2000){ if(msg){ msg.textContent='الرسالة طويلة جدًا (٢٠٠٠ حرف كحد أقصى).'; msg.style.color='#fca5a5'; } return; }
    if(msg){ msg.textContent='جاري الإرسال...'; msg.style.color=''; }
    try{
      await addDoc(firestoreCollection(db,'storeRequests'), {
        storeId: inboxStoreId(),
        storeName: inboxStoreName(),
        uid: user.uid,
        name: String(user.displayName || ''),
        email: String(user.email || ''),
        type, text,
        status: 'open',
        createdAt: serverTimestamp()
      });
      const ta = document.getElementById('noorInboxText');
      if(ta) ta.value='';
      if(msg){ msg.textContent='تم إرسال الرسالة. هتوصل لصاحب المتجر.'; msg.style.color='#34d399'; }
      toast('تم إرسال الرسالة');
    }catch(e){
      console.error(e);
      const code=(e&&e.code)||'';
      if(msg){ msg.textContent = code==='permission-denied' ? 'مش مسموح بالإرسال من الحساب ده. تأكد إنك مسجّل كصاحب المتجر.' : 'تعذر الإرسال، جرّب تاني.'; msg.style.color='#fca5a5'; }
    }
  };

  window.noorInboxMarkDone = async function(id){
    if(!id) return;
    try{
      const user = (typeof auth!=='undefined' && auth.currentUser) ? auth.currentUser : null;
      await updateDoc(firestoreDoc(db,'storeRequests',id), {
        status: 'done',
        doneAt: serverTimestamp(),
        doneByUid: user ? user.uid : ''
      });
      toast('تم تعليم الرسالة كمنتهية');
    }catch(e){
      console.error(e);
      toast('تعذر تحديث الرسالة','error');
    }
  };

})();

/* ============================================================
   رسائل المتاجر داخل صفحة إدارة المتاجر
   أُضيف في 12 ديسمبر 2026 — تغيير مكان فقط، نفس البيانات ونفس القواعد
============================================================ */
(function noorStoreRowsInbox(){

  const isMainDash = ()=> (typeof activeAdminStoreId!=='undefined') && activeAdminStoreId==='main';
  let unsub=null, rows=[], openSet=new Set(), observer=null;
  const fmtDate = ts => { try{ const ms=ts&&ts.toMillis?ts.toMillis():0; return ms? new Date(ms).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'}):''; }catch(e){ return ''; } };
  const msOf = ts => { try{ return ts&&ts.toMillis?ts.toMillis():0; }catch(e){ return 0; } };

  function msgsFor(storeId){
    return rows.filter(r=>String(r.storeId||'')===String(storeId))
      .sort((a,b)=>msOf(b.createdAt)-msOf(a.createdAt));
  }
  function openCount(storeId){
    return msgsFor(storeId).filter(r=>String(r.status||'open')!=='done').length;
  }

  function panelHTML(storeId){
    const list=msgsFor(storeId);
    if(!list.length) return '<div class="noor-admin-muted" style="padding:6px 2px">مفيش رسائل</div>';
    return list.map(r=>{
      const open = String(r.status||'open')!=='done';
      const isComplaint = String(r.type||'complaint')!=='feature';
      return `<div style="border:1px solid var(--border);border-radius:12px;padding:10px;margin:8px 0;border-right:4px solid ${open?(isComplaint?'#dc2626':'#2563eb'):'#16a34a'}">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between">
          <strong>${isComplaint?'شكوى':'طلب ميزة'}</strong>
          <span class="status ${open?'red':'green'}">${open?'مفتوحة':'تم'}</span>
        </div>
        <div class="noor-admin-muted" style="margin:4px 0">${escapeHTML(r.name||'')}${r.email?' · '+escapeHTML(r.email):''} · ${escapeHTML(fmtDate(r.createdAt))}</div>
        <div style="white-space:pre-wrap;line-height:1.9">${escapeHTML(r.text||'')}</div>
        ${open?`<button class="btn btn-success btn-sm" style="margin-top:8px" onclick="noorStoreRowDone('${escapeHTML(String(r.id))}')"><i class="fa-solid fa-check"></i> تم</button>`:''}
      </div>`;
    }).join('');
  }

  window.noorStoreRowDone = async function(id){
    if(!id) return;
    try{
      const user=(typeof auth!=='undefined'&&auth.currentUser)?auth.currentUser:null;
      await updateDoc(firestoreDoc(db,'storeRequests',id),{status:'done',doneAt:serverTimestamp(),doneByUid:user?user.uid:''});
      toast('تم تعليم الرسالة كمنتهية');
    }catch(e){
      console.error(e);
      toast('تعذر تحديث الرسالة','error');
    }
  };

  window.noorToggleStoreMsgs = function(storeId){
    const id=String(storeId);
    if(openSet.has(id)) openSet.delete(id); else openSet.add(id);
    decorate();
  };

  function decorate(){
    if(!isMainDash()) return;
    const host=document.getElementById('managedStoresList');
    if(!host) return;
    const arts=[...host.querySelectorAll('article')];
    const storeRows=(window.__managedStoreRows||[]);
    arts.forEach((art,i)=>{
      const store=storeRows[i];
      if(!store) return;
      const id=String(store.id);
      let btn=art.querySelector('[data-noor-msgs-btn]');
      if(!btn){
        const group=art.children[1] || art.lastElementChild;
        btn=document.createElement('button');
        btn.type='button';
        btn.className='btn btn-secondary btn-sm';
        btn.setAttribute('data-noor-msgs-btn','1');
        btn.addEventListener('click',()=>window.noorToggleStoreMsgs(id));
        if(group && group.insertBefore) group.insertBefore(btn, group.firstChild);
        else art.appendChild(btn);
      }
      const n=openCount(id);
      const label=`<i class="fa-solid fa-inbox"></i> الرسائل${n?' ('+n+')':''}`;
      if(btn.innerHTML!==label) btn.innerHTML=label;
      const wantBorder = n? '#dc2626' : '';
      if(btn.style.borderColor!==wantBorder) btn.style.borderColor=wantBorder;

      let panel=art.nextElementSibling;
      const isPanel = !!(panel && panel.hasAttribute && panel.hasAttribute('data-noor-msgs-panel'));
      if(openSet.has(id)){
        if(!isPanel){
          panel=document.createElement('div');
          panel.setAttribute('data-noor-msgs-panel',id);
          art.after(panel);
        }
        panel.setAttribute('data-noor-msgs-panel',id);
        const html=panelHTML(id);
        if(panel.dataset.sig!==html){ panel.dataset.sig=html; panel.innerHTML=html; }
      }else if(isPanel){
        panel.remove();
      }
    });
  }
  window.__noorStoreRowsDecorate = decorate;

  function start(){
    if(!isMainDash()) return;
    if(unsub) return;
    unsub=onSnapshot(firestoreCollection(db,'storeRequests'),snap=>{
      rows=snap.docs.map(d=>({id:d.id, ...d.data()}));
      decorate();
    },e=>{ console.warn('store rows inbox', e); });
    const host=document.getElementById('managedStoresList');
    if(host && !observer){
      observer=new MutationObserver(()=>{ decorate(); });
      observer.observe(host,{childList:true});
    }
  }
  window.__noorStoreRowsInboxStart = start;

  const prevShowPage = window.showPage;
  window.showPage = function(page){
    const r = prevShowPage.apply(this, arguments);
    Promise.resolve(r).then(()=>{
      if(page==='stores'){ start(); setTimeout(decorate, 400); setTimeout(decorate, 1500); }
    });
    return r;
  };

})();

/* ============================================================
   عمولة المتاجر: إعداد لكل متجر + مبيعاته وعمولته
   أُضيف في 12 ديسمبر 2026
============================================================ */
(function noorStoreMarkupAdmin(){

  const isMainDash = ()=> (typeof activeAdminStoreId!=='undefined') && activeAdminStoreId==='main';
  const fmt = n => (Number(n)||0).toLocaleString('ar-EG-u-nu-latn',{maximumFractionDigits:2});
  let ordersByStore = null;

  function ensureCard(){
    const page=document.getElementById('page-stores');
    if(!page) return null;
    let card=document.getElementById('noorMarkupCard');
    if(!card){
      card=document.createElement('div');
      card.id='noorMarkupCard';
      card.className='panel';
      card.style.margin='14px 0';
      card.innerHTML=`<div class="panel-header"><div>
          <div class="panel-title">عمولة المتاجر ومبيعاتها</div>
          <div class="panel-subtitle">العمولة تُضاف على سعر العميل وتُسجَّل داخل كل طلب وقت البيع، فتغييرها لا يغيّر الطلبات القديمة</div>
        </div></div>
        <div class="panel-body"><div id="noorMarkupRows">جاري التحميل...</div></div>`;
      const host=document.getElementById('managedStoresList');
      if(host && host.parentNode) host.parentNode.insertBefore(card, host);
      else page.appendChild(card);
    }
    return card;
  }

  function markupOf(store){
    const m=(store&&store.markup)||null;
    if(!m || (m.type!=='fixed' && m.type!=='percent') || !(Number(m.value)>0)) return {type:'none',value:0};
    return {type:m.type,value:Number(m.value)};
  }

  function render(){
    const box=document.getElementById('noorMarkupRows');
    if(!box) return;
    const stores=(window.__managedStoreRows||[]);
    if(!stores.length){ box.innerHTML='<p class="noor-admin-muted">لا توجد متاجر بعد.</p>'; return; }
    box.innerHTML=stores.map(s=>{
      const id=String(s.id);
      const m=markupOf(s);
      const agg=(ordersByStore && ordersByStore[id]) || {count:0,sales:0,cut:0};
      return `<div class="noor-admin-card" style="margin-bottom:10px">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between">
          <strong>${escapeHTML(s.name||'متجر')}</strong>
          <span class="noor-admin-muted">طلبات: ${fmt(agg.count)} · مبيعات: ${fmt(agg.sales)} ج.م · عمولتك: <strong style="color:#16a34a">${fmt(agg.cut)} ج.م</strong></span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">
          <div><label style="display:block;font-size:12px;color:var(--muted)">نوع العمولة</label>
            <select id="noorMarkupType-${escapeHTML(id)}" style="max-width:180px">
              <option value="none" ${m.type==='none'?'selected':''}>بدون عمولة</option>
              <option value="fixed" ${m.type==='fixed'?'selected':''}>مبلغ ثابت لكل منتج</option>
              <option value="percent" ${m.type==='percent'?'selected':''}>نسبة %</option>
            </select></div>
          <div><label style="display:block;font-size:12px;color:var(--muted)">القيمة</label>
            <input id="noorMarkupValue-${escapeHTML(id)}" type="number" min="0" step="0.01" value="${m.value||''}" placeholder="مثال: 2" style="max-width:140px"></div>
          <div><label style="display:block;font-size:12px;color:var(--muted)">تليفون صاحب المتجر</label>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
              <input id="noorOwnerPhone-${escapeHTML(id)}" type="tel" value="${escapeHTML(String(s.ownerPhone||''))}" placeholder="01012345678" style="max-width:180px">
              <button class="btn btn-secondary btn-sm" onclick="noorSaveStoreOwnerPhone('${escapeHTML(id)}')">حفظ الرقم</button>
            </div></div>
          <button class="btn btn-primary btn-sm" onclick="noorSaveStoreMarkup('${escapeHTML(id)}')"><i class="fa-solid fa-floppy-disk"></i> حفظ العمولة</button>
        </div>
      </div>`;
    }).join('');
  }

  window.noorSaveStoreMarkup = async function(storeId){
    if(!isMainDash()) return toast('إعداد العمولة متاح من لوحة المتجر الرئيسي فقط','error');
    const typeEl=document.getElementById('noorMarkupType-'+storeId);
    const valEl=document.getElementById('noorMarkupValue-'+storeId);
    const type=typeEl?typeEl.value:'none';
    const value=Number(valEl?valEl.value:0)||0;
    if(type!=='none' && !(value>0)) return toast('اكتب قيمة أكبر من صفر أو اختر بدون عمولة','error');
    if(type==='percent' && value>=100) return toast('النسبة لازم تكون أقل من 100%','error');
    try{
      await setDoc(firestoreDoc(db,'stores',storeId),{
        markup: type==='none' ? {type:'none',value:0} : {type,value},
        markupUpdatedAt: serverTimestamp(),
        markupUpdatedBy: (auth.currentUser&&auth.currentUser.uid)||null
      },{merge:true});
      toast(type==='none'?'تم إلغاء العمولة لهذا المتجر':'تم حفظ عمولة المتجر');
    }catch(e){
      console.error(e);
      toast('تعذر حفظ العمولة','error');
    }
  };

  async function loadOrders(){
    try{
      const snap=await getDocs(firestoreCollection(db,'orders'));
      const agg={};
      snap.forEach(d=>{
        const o=d.data()||{};
        const sid=String(o.storeId||'main');
        if(!agg[sid]) agg[sid]={count:0,sales:0,cut:0};
        agg[sid].count+=1;
        agg[sid].sales+=Number(o.total)||0;
        agg[sid].cut+=Number(o.markupTotal)||0;
      });
      ordersByStore=agg;
    }catch(e){
      console.warn('orders for markup report', e);
      ordersByStore={};
    }
    render();
  }

  const prevShowPage=window.showPage;
  window.showPage=function(page){
    const r=prevShowPage.apply(this, arguments);
    Promise.resolve(r).then(()=>{
      if(page!=='stores' || !isMainDash()) return;
      ensureCard();
      render();
      if(!ordersByStore) loadOrders();
    });
    return r;
  };

  window.__noorMarkupRender = render;
  window.__noorMarkupReload = ()=>{ ordersByStore=null; ensureCard(); loadOrders(); };

})();


/* ============================================================
   فاتورة واتساب لكل طلب + تليفون صاحب المتجر
   أُضيف في 12 ديسمبر 2026
============================================================ */
(function noorWhatsAppInvoice(){

  const fmt = n => (Number(n)||0).toLocaleString('ar-EG-u-nu-latn',{maximumFractionDigits:2});
  const moneyTxt = n => fmt(n)+' ج.م';

  /* رقم مصري صالح: 010/011/012/015 + 8 أرقام، ويقبل 20 أو +20 في الأول */
  function egyptMobile(raw){
    let d=String(raw||'').replace(/[^\d+]/g,'');
    d=d.replace(/^\+/,'');
    if(d.startsWith('00')) d=d.slice(2);
    if(d.startsWith('20')) d=d.slice(2);
    if(d.startsWith('0')) d=d.slice(1);
    if(!/^1[0125]\d{8}$/.test(d)) return null;
    return '20'+d;
  }

  function storeName(){
    const managed=window.__activeManagedStoreData;
    if(managed && managed.name) return String(managed.name);
    if(storeSettings && storeSettings.name) return String(storeSettings.name);
    return 'المتجر';
  }

  function storeOwnerPhone(){
    const managed=window.__activeManagedStoreData;
    if(managed){
      const p=String(managed.ownerPhone||'').trim();
      if(p) return p;
      return '';
    }
    return String((storeSettings&&storeSettings.whatsapp)||'').trim();
  }

  function invoiceText(order){
    const lines=[];
    lines.push('فاتورة من '+storeName());
    lines.push('طلب رقم: '+String(order.id||''));
    const ms=order.createdAt&&order.createdAt.toMillis?order.createdAt.toMillis():0;
    if(ms){ try{ lines.push('التاريخ: '+new Date(ms).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'})); }catch(e){} }
    if(order.customerName) lines.push('العميل: '+String(order.customerName));
    lines.push('');
    (Array.isArray(order.items)?order.items:[]).forEach(it=>{
      const qty=Number(it.quantity||1)||1;
      const price=Number(it.price||0)||0;
      lines.push(`• ${String(it.name||'منتج')} × ${qty} = ${moneyTxt(price*qty)}`);
    });
    const itemsSum=(Array.isArray(order.items)?order.items:[]).reduce((sum,it)=>sum+(Number(it.price||0)||0)*(Number(it.quantity||1)||1),0);
    const subtotal=Number(order.subtotal);
    const discount=Number(order.discount)||0;
    const shipping=Number(order.shippingFee)||0;
    let total=Number(order.total);
    if(!isFinite(total) || (total===0 && itemsSum>0 && discount<=0)){
      total=isFinite(subtotal)&&subtotal>0 ? (subtotal-discount+shipping) : itemsSum;
    }
    lines.push('');
    if(isFinite(subtotal) && subtotal>0) lines.push('الإجمالي الفرعي: '+moneyTxt(subtotal));
    if(discount>0) lines.push('الخصم: -'+moneyTxt(discount));
    if(shipping>0) lines.push('الشحن: '+moneyTxt(shipping));
    lines.push('الإجمالي: '+moneyTxt(total));
    lines.push('');
    lines.push('المهندس أحمد أبو عزال');
    const owner=storeOwnerPhone();
    if(owner) lines.push('تليفون صاحب المتجر: '+owner);
    return lines.join('\n');
  }

  window.noorWhatsAppInvoice = function(orderId){
    const order=(Array.isArray(orders)?orders:[]).find(o=>String(o.id)===String(orderId));
    if(!order) return toast('لم يتم العثور على الطلب','error');
    const to=egyptMobile(order.customerPhone||order.customerPhoneNormalized||'');
    if(!to) return toast('رقم العميل غير صالح لواتساب','error');
    const url='https://wa.me/'+to+'?text='+encodeURIComponent(invoiceText(order));
    window.open(url,'_blank','noopener,noreferrer');
  };

  /* زر لكل صف في جدول الطلبات */
  function decorateOrders(){
    const body=document.getElementById('ordersTable');
    if(!body) return;
    body.querySelectorAll('tr').forEach(tr=>{
      if(tr.querySelector('.noor-wa-invoice-btn')) return;
      const sel=tr.querySelector('select[onchange*="changeOrderStatus"]');
      const match=sel?.getAttribute('onchange')?.match(/changeOrderStatus\('([^']+)'/);
      const id=match?.[1];
      if(!id) return;
      const order=(Array.isArray(orders)?orders:[]).find(o=>String(o.id)===String(id));
      const ok=!!(order && egyptMobile(order.customerPhone||order.customerPhoneNormalized||''));
      const cell=tr.lastElementChild;
      if(!cell) return;
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='noor-wa-invoice-btn btn btn-whatsapp btn-sm';
      btn.style.cssText='padding:5px 8px;margin:3px';
      btn.innerHTML='<i class="fa-brands fa-whatsapp"></i> ابعت الفاتورة على واتساب';
      if(ok){
        btn.onclick=()=>window.noorWhatsAppInvoice(id);
      }else{
        btn.disabled=true;
        btn.style.opacity='.5';
        btn.style.cursor='not-allowed';
        btn.title='رقم العميل غير مسجل أو غير صالح كرقم مصري';
      }
      cell.appendChild(btn);
    });
  }
  window.__noorWhatsAppInvoiceDecorate = decorateOrders;

  try{
    const prevRenderOrders = renderOrders;
    renderOrders = function(){
      const r = prevRenderOrders.apply(this, arguments);
      try{ decorateOrders(); }catch(e){ console.warn('wa invoice decorate', e); }
      return r;
    };
    if(typeof window!=='undefined') window.renderOrders = renderOrders;
  }catch(e){ console.warn('wa invoice wrap', e); }
  (function watchOrders(){
    const host=document.getElementById('ordersTable');
    if(!host) return;
    new MutationObserver(()=>{ try{ decorateOrders(); }catch(e){} }).observe(host,{childList:true});
  })();

  const prevShowPage = window.showPage;
  window.showPage = function(page){
    const r = prevShowPage.apply(this, arguments);
    Promise.resolve(r).then(()=>{ if(page==='orders'){ setTimeout(decorateOrders,120); setTimeout(decorateOrders,900); } });
    return r;
  };

  /* تليفون صاحب المتجر: يُحفظ في مستند المتجر نفسه */
  window.noorSaveStoreOwnerPhone = async function(storeId){
    const el=document.getElementById('noorOwnerPhone-'+storeId);
    const value=String(el?el.value:'').trim();
    if(value && !egyptMobile(value)) return toast('اكتب رقم موبايل مصري صحيح (مثال: 01012345678)','error');
    try{
      await setDoc(firestoreDoc(db,'stores',storeId),{
        ownerPhone:value,
        ownerPhoneUpdatedAt:serverTimestamp()
      },{merge:true});
      toast(value?'تم حفظ رقم صاحب المتجر':'تم حذف رقم صاحب المتجر');
    }catch(e){
      console.error(e);
      toast('تعذر حفظ الرقم','error');
    }
  };

})();

/* ===== عرض صور المحادثة بحجم كامل ===== */
(function noorChatPhotoViewer(){
  window.noorOpenChatPhoto = function(src){
    if(!src) return;
    let ov=document.getElementById('noorChatPhotoOverlay');
    if(!ov){
      ov=document.createElement('div');
      ov.id='noorChatPhotoOverlay';
      ov.style.cssText='position:fixed;inset:0;background:rgba(2,6,23,.92);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;cursor:zoom-out';
      ov.innerHTML='<img alt="صورة" style="max-width:100%;max-height:100%;border-radius:12px">';
      ov.addEventListener('click',()=>ov.remove());
      document.body.appendChild(ov);
    }
    ov.querySelector('img').src=src;
  };
  const st=document.createElement('style');
  st.textContent='.noor-chat-photo{max-width:min(240px,70vw);max-height:240px;border-radius:12px;display:block;cursor:zoom-in;border:1px solid var(--border)}';
  document.head.appendChild(st);
})();


function noorAdminDeleteErrorText(error){
    const code=String((error&&error.code)||"");
    const msg=String((error&&error.message)||"");
    if(/PERMISSION_DENIED|permission-denied|insufficient permissions/i.test(code+" "+msg))
        return "الحذف مش مسموح من قواعد Firestore حاليًا، فالرسالة لسه موجودة. راجع صلاحية حذف الرسائل للأدمن.";
    if(/unavailable|network|failed to fetch|deadline|timeout/i.test(code+" "+msg))
        return "الاتصال قطع أثناء الحذف، فالرسالة لسه موجودة. جرّب تاني لما النت يثبت.";
    return "تعذر حذف الرسالة دلوقتي، فهي لسه موجودة. جرّب مرة تانية بعد شوية.";
}
async function noorAdminHardOrSoftDelete(ref,deletedBy){
    try{
        await deleteDoc(ref);
        return "hard";
    }catch(hardError){
        /* قواعد تمنع delete وتسمح update: إخفاء فعلي من العميل والأدمن بدل رسالة فشل */
        try{
            await updateDoc(ref,{deleted:true,deletedAt:serverTimestamp(),deletedBy:deletedBy||"admin",text:"",mediaUrl:"",sticker:"",stickerUrl:"",audioUrl:""});
        }catch(_){
            await updateDoc(ref,{deleted:true});
        }
        return "soft";
    }
}
window.noorAdminDeleteErrorText=noorAdminDeleteErrorText;
window.__noorAdminDeleteTest={errorText:noorAdminDeleteErrorText};

/* ===== حذف رسالة (الإدارة فقط) ===== */
window.noorDeleteChatMessage = async function(messageId,source){
    if(!messageId) return;
    if(!selectedCustomer?.id){ toast("اختر عميلًا أولًا","error"); return; }
    if(!confirm("حذف الرسالة نهائيًا؟ لا يمكن الرجوع بعد الحذف.")) return;
    const customerId=selectedCustomer.id;
    try{
        try{ window.noorDeleteFly(source); }catch(_){}
        await noorAdminHardOrSoftDelete(doc(db,"customers",customerId,"messages",String(messageId)),"admin");
        window.__noorAdminChatMsgs=(window.__noorAdminChatMsgs||[]).filter(m=>String(m.id)!==String(messageId));
        renderAdminMessages(window.__noorAdminChatMsgs);
        toast("تم حذف الرسالة");
    }catch(error){
        console.error("Delete chat message:",error);
        toast(noorAdminDeleteErrorText(error),"error");
    }
};

/* ===== شريط الجزيرة (Dynamic Island) ===== */
const noorIslandState={orders:0,requests:0,quotes:0,messages:0,latest:null,started:false,timer:null};

function noorIslandTotal(){
    return noorIslandState.orders+noorIslandState.requests+noorIslandState.quotes+noorIslandState.messages;
}
function noorIslandRender(){
    const el=document.getElementById("noorIsland");
    if(!el) return;
    const total=noorIslandTotal();
    el.classList.toggle("has-items", total>0);
    el.classList.toggle("empty", total===0);
    el.querySelector(".noor-island-count").textContent = total>0 ? String(total) : "";
    if(!el.classList.contains("expanded")){
        el.querySelector(".noor-island-label").textContent = "";
    }
}
function noorIslandExpand(label,page){
    const el=document.getElementById("noorIsland");
    if(!el) return;
    noorIslandState.latest={label,page};
    el.querySelector(".noor-island-label").textContent=label;
    el.classList.add("expanded");
    noorIslandRender();
    clearTimeout(noorIslandState.timer);
    noorIslandState.timer=setTimeout(()=>{
        el.classList.remove("expanded");
        el.querySelector(".noor-island-label").textContent="";
    },4200);
}
window.noorIslandTap=function(){
    const target=noorIslandState.latest?.page;
    if(!target){
        if(noorIslandTotal()>0){ noorIslandExpand("افتح خدمة العملاء أو الطلبات","chat"); }
        return;
    }
    showPage(target==="chat" ? "chat" : target);
};
/* ===== صوت الإشعارات ===== */
const noorSoundState={
    ctx:null,
    unlocked:false,
    enabled:localStorage.getItem("noor_notif_sound")!=="off",
    baselined:new Set(),
    ringing:false
};

function noorSoundRenderToggle(){
    const btn=document.getElementById("noorSoundToggle");
    const icon=document.getElementById("noorSoundToggleIcon");
    if(!btn||!icon) return;
    btn.setAttribute("aria-pressed", noorSoundState.enabled ? "true" : "false");
    icon.className = noorSoundState.enabled ? "fa-solid fa-volume-high" : "fa-solid fa-volume-xmark";
    btn.style.opacity = noorSoundState.enabled ? "1" : ".55";
    btn.title = noorSoundState.enabled ? "صوت الإشعارات: مفتوح" : "صوت الإشعارات: مقفول";
}

function noorSoundUnlock(){
    if(noorSoundState.unlocked) return;
    try{
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if(!Ctx) return;
        if(!noorSoundState.ctx) noorSoundState.ctx = new Ctx();
        const ctx=noorSoundState.ctx;
        if(ctx.state==="suspended") ctx.resume();
        /* نعتبره مفتوح بعد ما السياق يشتغل فعلاً، مش بمجرد إنشاءه */
        if(ctx.state==="running") noorSoundState.unlocked=true;
    }catch(error){ console.warn("Notification sound unlock failed", error); }
}

/* نغمة قصيرة هادئة: نوتتين، مش مقطوعة من أي ملف، ومفيش تكرار */
window.noorNotifSoundStats = window.noorNotifSoundStats || {rings:0, blockedNoGesture:0, muted:0};
window.noorPlayNotifSound = function(){
    if(!noorSoundState.enabled){ window.noorNotifSoundStats.muted++; return false; }
    if(!noorSoundState.unlocked){
        /* مفيش تفاعل حقيقي من المستخدم لسه — مندّعيش إن الصوت اشتغل */
        window.noorNotifSoundStats.blockedNoGesture++;
        return false;
    }
    const ctx=noorSoundState.ctx;
    if(!ctx || ctx.state!=="running") return false;
    if(noorSoundState.ringing) return false;
    noorSoundState.ringing=true;
    const now=ctx.currentTime;
    const master=ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.075, now+0.03);
    master.gain.exponentialRampToValueAtTime(0.0001, now+0.42);
    master.connect(ctx.destination);
    [ [880,0,0.20], [1174.66,0.12,0.30] ].forEach(([freq,start,dur])=>{
        const osc=ctx.createOscillator();
        const g=ctx.createGain();
        osc.type="sine";
        osc.frequency.setValueAtTime(freq, now+start);
        g.gain.setValueAtTime(0.0001, now+start);
        g.gain.exponentialRampToValueAtTime(1, now+start+0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now+start+dur);
        osc.connect(g); g.connect(master);
        osc.start(now+start); osc.stop(now+start+dur+0.02);
    });
    setTimeout(()=>{ noorSoundState.ringing=false; }, 600);
    window.noorNotifSoundStats.rings++;
    return true;
};

window.noorToggleNotifSound = function(){
    noorSoundState.enabled = !noorSoundState.enabled;
    try{ localStorage.setItem("noor_notif_sound", noorSoundState.enabled ? "on" : "off"); }catch(_){}
    noorSoundRenderToggle();
    if(noorSoundState.enabled){
        noorSoundUnlock();
        if(!noorPlayNotifSound()) toast("الصوت مفتوح — هيشتغل مع أول إشعار جديد");
    }else{
        toast("تم قفل صوت الإشعارات");
    }
};

["pointerdown","keydown","touchstart"].forEach(evt=>{
    window.addEventListener(evt, ()=>{
        noorSoundUnlock();
    }, {passive:true, once:false});
});
document.addEventListener("visibilitychange", ()=>{
    if(!document.hidden) noorSoundUnlock();
});
setTimeout(()=>{ noorSoundRenderToggle(); }, 600);

function noorIslandBump(key,label,page,count){
    const prev=noorIslandState[key];
    noorIslandState[key]=count;
    if(count>prev) noorIslandExpand(label,page);
    /* أول لقطة من كل مصدر بتحط الأساس بس — مفيش رن على الإشعارات القديمة */
    if(!noorSoundState.baselined.has(key)){
        noorSoundState.baselined.add(key);
    }else if(count>prev){
        noorPlayNotifSound();
    }
    noorIslandRender();
}
function startNoorIsland(){
    if(noorIslandState.started) return;
    noorIslandState.started=true;
    try{
        onSnapshot(query(firestoreCollection(db,"orders"), where("status","in",["new","pending"])), snap=>{
            const d=snap.docs.map(x=>x.data()).sort((a,b)=>getTime(b.createdAt)-getTime(a.createdAt))[0];
            noorIslandBump("orders", d? ("طلب جديد"+(d.customerName? " · "+d.customerName:"")) : "طلب جديد", "orders", snap.size);
        }, err=>console.error("island orders", err));
    }catch(e){ console.error(e); }
    try{
        onSnapshot(query(firestoreCollection(db,"storeRequests"), where("status","==","open")), snap=>{
            const d=snap.docs.map(x=>x.data())[0];
            noorIslandBump("requests", d? ("رسالة عميل"+(d.storeName? " · "+d.storeName:"")) : "رسالة عميل", "requests", snap.size);
        }, err=>console.error("island requests", err));
    }catch(e){ console.error(e); }
    try{
        onSnapshot(query(firestoreCollection(db,"quoteRequests"), where("status","==","new")), snap=>{
            noorIslandBump("quotes", "طلب تسعير صورة", "quoteRequests", snap.size);
        }, err=>console.error("island quotes", err));
    }catch(e){ console.error(e); }
    try{
        const islandMsgUnsubs=new Map();
        const islandMsgState=new Map();
        const renderIslandMessages=()=>{
            let total=0, latest=null;
            islandMsgState.forEach(v=>{ total+=v.n; if(v.latest && (!latest || getTime(v.latest.createdAt)>getTime(latest.createdAt))) latest=v.latest; });
            noorIslandBump("messages", latest? ("رسالة من "+(latest.customerName||"عميل")) : "رسالة جديدة", "chat", total);
        };
        onSnapshot(query(collection(db,"customers"), orderBy("lastMessageAt","desc"), limit(15)), snap=>{
            snap.docs.forEach(cd=>{
                if(islandMsgUnsubs.has(cd.id)) return;
                const unsub=onSnapshot(query(collection(db,"customers",cd.id,"messages"), where("readByAdmin","==",false)), ms=>{
                    const mine=ms.docs.filter(x=>(x.data().sender||"customer")==="customer").map(x=>x.data());
                    islandMsgState.set(cd.id, mine.length? {n:mine.length, latest:mine.sort((a,b)=>getTime(b.createdAt)-getTime(a.createdAt))[0]} : {n:0, latest:null});
                    renderIslandMessages();
                }, err=>console.error("island messages", err));
                islandMsgUnsubs.set(cd.id, unsub);
            });
        }, err=>console.error("island messages list", err));
    }catch(e){ console.error(e); }
    noorIslandRender();
}
onAuthStateChanged(auth, user=>{ if(user) startNoorIsland(); });


/* ============================================================
   التحدث مع المتجر — أوامر عربية من لوحة التحكم لكل متجر
   ينفّذ بنفسه كل ما يمكن داخل بيانات المتجر الحالي. طلبات الكود
   التي تحتاج تعديل ملفات تُرسل كطلب تنفيذ تلقائي لمسار التطوير
   بحالة «قيد التنفيذ» ومتابعة، لا كمهمة على صاحب المتجر.
============================================================ */
(function noorAdminStoreChat(){
  const PAGE_ID = "storechat";
  const MESSAGES_COLLECTION = "adminStoreChatMessages";
  const TASKS_COLLECTION = "adminDevelopmentTasks";
  const CONFIRM_TTL_MS = 30 * 60 * 1000;
  let initialized = false;
  let busy = false;
  let cloudMessages = [];
  let cloudTasks = [];
  let localMessages = [];
  let localTasks = [];
  let messagesUnsubscribe = null;
  let tasksUnsubscribe = null;
  let cloudState = "loading";
  let pendingAction = null;
  let pendingQuestion = null;

  const byId = id => document.getElementById(id);
  const esc = value => (typeof window.escapeHTML === "function" ? window.escapeHTML(value) : String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])));
  const storeId = () => String(typeof activeAdminStoreId !== "undefined" ? activeAdminStoreId : "main");
  const isInvalidStore = () => storeId() === "invalid";
  const localKey = key => (typeof adminStoreLocalKey === "function" ? adminStoreLocalKey(key) : (storeId() === "main" ? key : key + "__" + storeId()));
  const uid = () => {
    try { return auth && auth.currentUser ? String(auth.currentUser.uid || "") : ""; } catch (_) { return ""; }
  };
  const userName = () => {
    try { return auth && auth.currentUser ? String(auth.currentUser.displayName || auth.currentUser.email || "مدير المتجر") : "مدير المتجر"; } catch (_) { return "مدير المتجر"; }
  };
  const storeName = () => {
    const managed = window.__activeManagedStoreData;
    if (managed && managed.name) return String(managed.name);
    if (typeof storeSettings !== "undefined" && storeSettings && storeSettings.name) return String(storeSettings.name);
    return storeId() === "main" ? "متجر النور" : "هذا المتجر";
  };
  const timeMs = value => {
    try {
      if (!value) return 0;
      if (typeof value === "number") return value;
      if (value.toMillis) return value.toMillis();
      if (value.seconds) return value.seconds * 1000;
      const parsed = Date.parse(value);
      return Number.isFinite(parsed) ? parsed : 0;
    } catch (_) { return 0; }
  };
  const dateText = value => {
    const ms = timeMs(value);
    if (!ms) return "";
    try { return new Date(ms).toLocaleString("ar-EG", {dateStyle:"short", timeStyle:"short"}); } catch (_) { return ""; }
  };
  const makeClientId = prefix => prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 9);
  const moneyText = value => (typeof window.money === "function" ? window.money(value) : (Number(value) || 0).toLocaleString("ar-EG-u-nu-latn") + " ج.م");

  /* NOOR_STORE_CHAT_PURE_START */
  function noorStoreChatNormalizeDigits(value){
    return String(value ?? "")
      .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/٪/g, "%")
      .replace(/٫/g, ".")
      .replace(/٬/g, "");
  }
  function noorStoreChatNorm(value){
    return noorStoreChatNormalizeDigits(value)
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[إأآ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/ؤ/g, "و")
      .replace(/ئ/g, "ي")
      .replace(/[؟?!.,،؛:()[\]{}"']/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function noorStoreChatNumberWords(text){
    const n = noorStoreChatNorm(text);
    const words = [
      ["الفين",2000],["ألفين",2000],["الف",1000],["ألف",1000],
      ["تسعمايه",900],["تسعمائه",900],["ثمانمايه",800],["ثمانمائه",800],
      ["سبعمايه",700],["سبعمائه",700],["ستمايه",600],["ستمائه",600],
      ["خمسمايه",500],["خمسمائه",500],["ربعمايه",400],["أربعمائه",400],["اربعمايه",400],
      ["تلتمايه",300],["ثلاثمائه",300],["ميتين",200],["مئتين",200],["مائتين",200],
      ["ميه",100],["مايه",100],["مائه",100],["مائة",100],
      ["تسعين",90],["ثمانين",80],["سبعين",70],["ستين",60],["خمسين",50],
      ["اربعين",40],["أربعين",40],["تلاتين",30],["ثلاثين",30],["عشرين",20],["عشره",10],["عشرة",10]
    ];
    for (const [word,value] of words) {
      if (new RegExp("(^|\\s)" + word + "(\\s|$)").test(n)) return value;
    }
    return null;
  }
  function noorStoreChatNumbers(text){
    const clean = noorStoreChatNormalizeDigits(text).replace(/,/g, "");
    return Array.from(clean.matchAll(/-?\d+(?:\.\d+)?/g)).map(m => Number(m[0])).filter(Number.isFinite);
  }
  function noorStoreChatNumberAfter(text, markers){
    const original = noorStoreChatNormalizeDigits(text);
    const normalized = noorStoreChatNorm(text);
    for (const marker of markers) {
      const key = noorStoreChatNorm(marker);
      const at = normalized.indexOf(key);
      if (at < 0) continue;
      const tail = normalized.slice(at + key.length, at + key.length + 90);
      const nums = noorStoreChatNumbers(tail);
      if (nums.length) return nums[0];
      const word = noorStoreChatNumberWords(tail);
      if (word !== null) return word;
    }
    const word = noorStoreChatNumberWords(original);
    return word;
  }
  function noorStoreChatQuoted(text){
    const m = String(text || "").match(/[«"“]([^»"”]{2,500})[»"”]/);
    return m ? m[1].trim() : "";
  }
  function noorStoreChatAfter(text, markers, stopMarkers){
    const original = String(text || "").trim();
    const normalized = noorStoreChatNorm(original);
    let best = null;
    for (const marker of markers) {
      const key = noorStoreChatNorm(marker);
      const at = normalized.indexOf(key);
      if (at >= 0 && (!best || at < best.at)) best = {at, end:at + key.length};
    }
    if (!best) return "";
    let tail = original.slice(Math.min(best.end, original.length)).trim();
    tail = tail.replace(/^[:：\-–—=]+/, "").trim().replace(/^(إلى|الى|الي|لـ|ل)\s+/, "").trim();
    const tailNorm = noorStoreChatNorm(tail);
    let cut = tail.length;
    for (const stop of (stopMarkers || [])) {
      const key = noorStoreChatNorm(stop);
      const at = tailNorm.indexOf(" " + key + " ");
      if (at > 0) cut = Math.min(cut, at);
    }
    return tail.slice(0, cut).replace(/[،,.؛;]+$/, "").trim();
  }
  function noorStoreChatCode(text){
    const original = noorStoreChatNormalizeDigits(text).toUpperCase();
    const tokens = original.match(/\b[A-Z][A-Z0-9_-]{2,31}\b/g) || [];
    const blocked = new Set(["HTTP","HTTPS","WWW","GIF","PDF","NOOR"]);
    return tokens.find(token => !blocked.has(token)) || "";
  }
  function noorStoreChatPercent(text){
    const clean = noorStoreChatNormalizeDigits(text);
    const m = clean.match(/(\d+(?:\.\d+)?)\s*%/);
    if (m) return Number(m[1]);
    const n = noorStoreChatNorm(text);
    if (/(في الميه|بالمايه|بالمائه|نسبه|نسبة)/.test(n)) {
      return noorStoreChatNumberAfter(text, ["بنسبة","نسبة","خصم","بخصم"]);
    }
    return null;
  }
  function noorStoreChatPhone(text){
    const clean = noorStoreChatNormalizeDigits(text);
    const m = clean.match(/(?:\+?20[\s-]?)?0?1[0125](?:[\s-]?\d){8}/);
    return m ? m[0].replace(/[\s-]/g, "") : "";
  }
  function noorStoreChatAction(type, data, summary, needsConfirm){
    return {kind:"action", action:Object.assign({type}, data || {}), summary:String(summary || ""), needsConfirm:!!needsConfirm};
  }
  function noorStoreChatQuestion(questionKind, data, missing, prompt){
    return {kind:"question", questionKind, data:data || {}, missing:missing || [], prompt:String(prompt || "")};
  }
  function noorStoreChatUrl(text){
    const m=String(text||"").match(/https?:\/\/[^\s،,]+/i);
    return m ? m[0].replace(/[).،,]+$/,"") : "";
  }
  function noorStoreChatColor(text){
    const hex=String(text||"").match(/#[0-9a-f]{6}\b/i);
    if(hex) return hex[0].toLowerCase();
    const n=noorStoreChatNorm(text);
    const colors=[["احمر","#dc2626"],["أحمر","#dc2626"],["ازرق","#2563eb"],["أزرق","#2563eb"],["اخضر","#16a34a"],["أخضر","#16a34a"],["دهبي","#d97706"],["ذهبي","#d97706"],["برتقالي","#f97316"],["بنفسجي","#7c3aed"],["موف","#7c3aed"],["وردي","#ec4899"],["بينك","#ec4899"],["اسود","#111827"],["أسود","#111827"],["ابيض","#f8fafc"],["أبيض","#f8fafc"],["تركوازي","#0d9488"],["فيروزي","#0d9488"],["عنابي","#7f1d2d"],["بني","#92400e"],["رمادي","#64748b"],["اصفر","#eab308"],["أصفر","#eab308"]];
    for(const [name,value] of colors){ if(n.includes(noorStoreChatNorm(name))) return value; }
    return "";
  }
  function noorStoreChatList(text){
    return String(text||"").split(/[,،]|\s+ثم\s+|\s+وبعدين\s+|\s+->\s+|\s+>\s+/).map(x=>x.trim().replace(/^(قسم|الاقسام|الأقسام)\s+/,"")).filter(x=>x.length>=2).slice(0,40);
  }
  /* اسم كيان نظيف: ممنوع استخراج بقايا كلمات الأوامر كاسم (منتجات -> ات) */
  function noorStoreChatCleanName(value){
    let v=String(value||"").trim().replace(/^[«"“]|[»"”]$/g,"").trim();
    v=v.replace(/^(المنتجات|منتجات|المنتج|منتج|الاقسام|الأقسام|التصنيفات|تصنيفات|القسم|قسم|التصنيف|تصنيف)\s+/,"").trim();
    v=v.split(/\s+(?:بسعر|سعره|مخزونه|مخزون|وصفه|وصف|شارته|شارة|ترتيبه|ترتيب|بنسبه|بنسبة|بخصم|خصم|في قسم|من قسم|لقسم|ومتخليهوش|ومتخليش|وما تخليهوش|واخفيه|واخفيها|واظهره|واظهرها|ووقفه|ووقفها|وشغله|وشغلها|ومتخلهوش)(?:\s+|$)/)[0].trim();
    const nv=noorStoreChatNorm(v);
    if(!nv || /^(ات|ها|ه|كل|جميع|الكل|كله|كلها|ده|دي|هذا|هذه|الحالي|الحاليه|الحالية|الموجود|اللي|يبيع|تبيع|بيع|الشراء|يشتري|تشتري)$/.test(nv)) return "";
    return v.length>=2 ? v : "";
  }
  function noorStoreChatToggle(text){
    const n=noorStoreChatNorm(text);
    if(/(متخليش|ماتخليش|متخلهوش|متخلي|لا تبيع|ميبيعش|مايبيعش|مش عايز[^ ]* يبيع|امنع|منع البيع|وقف|اوقف|أوقف|اقفل|أقفل|عطل|اخفي|أخفي|شيل|الغي|إلغي|متعرضش|ما تعرضش)/.test(n)) return false;
    if(/(خليه يبيع|خليها تبيع|رجع البيع|اسمح|سمح|شغل|افتح|فعل|فعّل|اظهر|أظهر|بين|رجع|رجّع)/.test(n)) return true;
    return null;
  }
  function noorStoreChatCategoryFrom(text){
    const quoted=noorStoreChatQuoted(text);
    if(quoted && /(قسم|تصنيف)/.test(noorStoreChatNorm(text))) return noorStoreChatCleanName(quoted);
    const raw=noorStoreChatAfter(text,["منتجات قسم","منتجات التصنيف","قسم","التصنيف","تصنيف"],["بنسبه","بنسبة","بخصم","خصم","بسعر","سعر","اسعار","أسعار","مخزون","بنسبه","في الميه","في المية","جنيه"]);
    let cat=noorStoreChatCleanName(raw);
    cat=cat.split(/\s+\d/)[0].replace(/\s+(بنسبه|بنسبة|بخصم|خصم|بسعر|في)$/,"").trim();
    return noorStoreChatCleanName(cat);
  }
  function noorStoreChatProductFrom(text){
    const quoted=noorStoreChatQuoted(text);
    if(quoted) return noorStoreChatCleanName(quoted);
    const m=String(text||"").match(/(?:^|\s)منتج\s+(.+)$/);
    if(m) return noorStoreChatCleanName(m[1]);
    return "";
  }

  function noorStoreChatEntityInfo(text){
    const n=noorStoreChatNorm(text);
    const defs=[
      ["giftOrders",/(طلبات بطاقات الهدايا|طلب بطاقه هدايا|طلب بطاقة هدايا|طلبات الهدايا)/,"طلبات بطاقات الهدايا"],
      ["giftOffers",/(بطاقات الهدايا المنشوره|بطاقات الهدايا المنشورة|عروض بطاقات الهدايا|بطاقه هدايا|بطاقة هدايا|بطاقات هدايا)/,"بطاقات الهدايا"],
      ["shippingZones",/(مناطق الشحن|منطقه شحن|منطقة شحن|مناطق التوصيل|منطقه توصيل|منطقة توصيل|منطقه|منطقة)/,"مناطق الشحن"],
      ["installmentRequests",/(طلبات التقسيط|طلب تقسيط)/,"طلبات التقسيط"],
      ["installmentAccounts",/(حسابات التقسيط|حساب تقسيط|الاقساط|الأقساط)/,"حسابات التقسيط"],
      ["quotes",/(طلبات التسعير|طلب تسعير|تسعير الصور|تسعير صوره|تسعير صورة|التسعير)/,"طلبات التسعير"],
      ["loyalty",/(طلبات النقاط|طلب نقاط|نقاط الولاء|طلبات الولاء)/,"طلبات النقاط"],
      ["reservations",/(الحجوزات|حجز)/,"الحجوزات"],
      ["publicChat",/(المحادثه العامه|المحادثة العامة|الشات العام|رسائل عامه|رسائل عامة)/,"المحادثة العامة"],
      ["notifications",/(الاشعارات|الإشعارات|اشعار|إشعار)/,"الإشعارات"],
      ["tasks",/(طلبات التنفيذ|مهام التطوير|المهمات|المهام)/,"طلبات التنفيذ"],
      ["stores",/(المتاجر|متجر مستقل|المحلات|متجر|محل)/,"المتاجر"],
      ["customers",/(العملاء|عميل|زبون|الزباين|الزبائن)/,"العملاء"],
      ["orders",/(الطلبات|طلب|اوردر|أوردر)/,"الطلبات"],
      ["coupons",/(اكواد الخصم|أكواد الخصم|الكوبونات|كوبون|كود خصم|قسيمه|قسيمة)/,"أكواد الخصم"],
      ["categories",/(الاقسام|الأقسام|قسم|التصنيفات|تصنيف)/,"الأقسام"],
      ["products",/(المنتجات|منتج|الاصناف|الأصناف|صنف)/,"المنتجات"],
      ["ads",/(الاعلانات|الإعلانات|اعلان|إعلان|البانرات|بانر|بنر)/,"الإعلانات والبانرات"]
    ];
    for(const [key,pattern,label] of defs) if(pattern.test(n)) return {key,label};
    return null;
  }
  function noorStoreChatEntityQuery(text, entity){
    const quoted=noorStoreChatQuoted(text);
    if(quoted) return quoted;
    const phone=noorStoreChatPhone(text);
    if(phone && entity && (entity.key==="customers" || entity.key==="orders" || entity.key==="giftOrders")) return phone;
    const n=noorStoreChatNorm(text);
    const explicit=["عن","باسم","اسمه","اسمها","اسم","رقمه","رقم","للعميل","العميل","عنوانه","عنوانها","عنوان","كوده","كود"];
    const markers=explicit.concat(entity?({orders:["طلب","الطلب"],customers:["عميل","العميل"],giftOrders:["طلب بطاقه هدايا","طلب بطاقة هدايا"],giftOffers:["بطاقه هدايا","بطاقة هدايا"],shippingZones:["منطقه شحن","منطقة شحن","منطقه","منطقة"],reservations:["حجز","الحجز"],quotes:["طلب التسعير","طلب تسعير","التسعير","تسعير"],installmentRequests:["طلب تقسيط","تقسيط"],loyalty:["طلب نقاط","نقاط"],notifications:["اشعار","إشعار"],publicChat:["رساله","رسالة"],tasks:["مهمه","مهمة","طلب تنفيذ"],stores:["متجر","المتجر","محل"],coupons:["كوبون","كود خصم","كود"],categories:["قسم","التصنيف","تصنيف"],products:["منتج","المنتج"],ads:["اعلان","إعلان","بانر"]}[entity.key]||[]):[]);
    let q="";
    for(const marker of markers){
      const key=noorStoreChatNorm(marker);
      const match=n.match(new RegExp("(^|\\s)"+key.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(\\s|$)"));
      if(!match) continue;
      q=n.slice(match.index+match[0].length).trim();
      break;
    }
    q=q.split(/\s+(الي|الى|إلى|لـ|حاله|حالة|بقيمه|بقيمة|بسعر|رسومها|رسومه|نصه|نصها|تم|قيد|مكتمل|ملغي|مرفوض|مقبول|مدفوع|مفعل|متوقف|نشط|محظور)(\s|$)/)[0].trim();
    q=q.replace(/^(المحادثه العامه|المحادثة العامة|الشات العام)\s*/,"").trim();
    q=q.replace(/^(الحالي|الحاليه|الحالية|الموجود|ده|دي|هذا|هذه|اللي|كل|جميع|الكل|كله|كلها|ات|ها|ه)\s*/,"").trim();
    q=q.replace(/\s+(الحالي|الحاليه|الحالية|الموجود|ده|دي|هذا|هذه)$/,"").trim();
    if(/^(الحالي|الحاليه|الحالية|الموجود|ده|دي|هذا|هذه|كل|جميع|الكل|كله|كلها|الجديده|الجديدة|الجديد|القديمه|القديمة|القديم|الاخير|الأخير|الاخيره|الأخيرة|الاول|الأول|الاولى|الأولى|ات|ها|ه)$/.test(q)) return "";
    return q.length>=2 ? q : "";
  }
  function noorStoreChatStatusValue(text){
    const n=noorStoreChatNorm(text);
    const map=[
      ["active",/(فك حظر|فك الحظر|الغي حظر|الغي الحظر|إلغي حظر|إلغي الحظر|شيل حظر|شيل الحظر)/],
      ["pending_payment",/(بانتظار الدفع|انتظار الدفع|لسه مدفعش|لسه ما دفعش)/],
      ["paid",/(تم الدفع|مدفوع|اكد الدفع|أكد الدفع|تاكيد الدفع|تأكيد الدفع|وصل التحويل|دفع)/],
      ["activated",/(مفعله|مفعلة|مفعل|مفعّل|تفعيل|فعلها|فعّلها|فعله|فعّله)/],
      ["processing",/(قيد التجهيز|بيتجهز|تجهيز|جاري التجهيز)/],
      ["shipping",/(تم الشحن|اتشحن|في الطريق|شحن)/],
      ["completed",/(تم التسليم|اتسلم|مكتمل|اكتمل|خلص|تمت)/],
      ["cancelled",/(ملغي|ملغى|الغاء|إلغاء|الغي الطلب|إلغي الطلب|كنسل)/],
      ["rejected",/(مرفوض|رفض|ارفض)/],
      ["approved",/(مقبول|موافقه|موافقة|وافق|اقبل|قبول)/],
      ["priced",/(تم التسعير|اتسعر|مسعر|مسعّر)/],
      ["pending",/(قيد المراجعه|قيد المراجعة|معلق|معلّق|بانتظار|انتظار)/],
      ["new",/(جديد|جديده|جديدة)/],
      ["blocked",/(محظور|حظر|احظر|بلوك)/],
      ["active",/(نشط|نشطه|نشطة|شغال|مفعل|مفعّل|تفعيل|شغل|فعل|فعّل|اظهر|أظهر)/],
      ["inactive",/(متوقف|متوقفه|متوقفة|موقوف|ايقاف|إيقاف|وقف|اوقف|أوقف|عطل|اخفي|أخفي)/],
      ["done",/(منتهيه|منتهية|انتهت|تمت|خلصت)/],
      ["open",/(مفتوحه|مفتوحة|مفتوح|افتح|اعاده فتح|إعادة فتح)/]
    ];
    for(const [value,pattern] of map) if(pattern.test(n)) return value;
    return "";
  }
  function noorStoreChatParse(raw){
    const text = String(raw || "").trim().slice(0, 2000);
    const n = noorStoreChatNorm(text);
    if (!text) return {kind:"reply", text:"اكتب اللي عايز تعمله في المتجر، وأنا أقولك هنفذه إزاي أو أسألك عن الناقص."};
    if (/^(اهلا|أهلا|السلام عليكم|صباح الخير|مساء الخير|هاي|مرحبا)(\s|$)/.test(n)) {
      return {kind:"reply", text:"أهلًا بيك 👋 قولّي عايز تعمل إيه في المتجر؟ أقدر أنفذ بنفسي إعدادات وروابط وألوان ونصوص وأقسام ومنتجات وكوبونات وبطاقات وإعلانات، وطلبات الكود أبعتها للتنفيذ التلقائي وأتابعها لك."};
    }
    if (/^(شكرا|تسلم|تمام شكرا|حبيبي)/.test(n)) return {kind:"reply", text:"العفو ❤️ لو عايز تعديل تاني اكتبه وأنا أتابعه معاك."};
    if (/(اعرض|وريني|قائمه|قائمة|حاله|حالة).*(مهام|مهمات|التطوير|طلبات التنفيذ|التنفيذ التلقائي)|مهام التطوير|طلبات التنفيذ/.test(n)) return {kind:"tasks"};
    if (/(حال[هة] المتجر|ملخص المتجر|اخبار المتجر|أخبار المتجر|عندنا كام|عدد المنتجات|عدد الطلبات)/.test(n)) return {kind:"status"};
    if (/^(مساعده|مساعدة|تقدر تعمل ايه|تعمل ايه|الاوامر|الأوامر|امثله|أمثلة)/.test(n)) {
      return {kind:"reply", text:"أنا أتحكم في كل حتة في المتجر الحالي. جرّب:\n• احذف الإعلان / احذف كل الإعلانات / اعرض الإعلانات\n• اعرض الطلبات أو ابحث عن عميل برقم موبايله\n• غيّر حالة طلب أحمد إلى تم الشحن\n• أكّد دفع طلب بطاقة هدايا أحمد ثم فعّله\n• ضيف منطقة شحن طنطا رسومها 80 / عدّل رسوم منطقة الشون إلى 40\n• احظر عميل أحمد / ضيف 100 نقطة للعميل أحمد\n• اعرض الحجوزات وطلبات التسعير والتقسيط والنقاط والمحادثات والمهام والمتاجر\n• متخليش يبيع منتجات / وقّف بيع قسم مطبخ / شغّل البيع تاني\n• وقّف الطلبات أو الدردشة أو الشحن، واخفي الشريط السفلي أو زر خدمة العملاء\n• اعمل خصم 10% على كل المنتجات، أو زوّد أسعار قسم مطبخ 5%، أو خلي مخزون كل المنتجات 20\n• صلّح رابط فيسبوك، غيّر لون المتجر، رتّب الأقسام، عدّل منتج أو كوبون أو بطاقة\n• ضيف ميزة كذا (هبعتها للتنفيذ التلقائي وأتابعها)"};
    }
    const openMatch = n.match(/(?:افتح|روح|وديني)\s+(?:قسم\s+|صفحه\s+|صفحة\s+)?(لوحه التحكم|لوحة التحكم|الرئيسيه|الرئيسية|المنتجات|الطلبات|التقسيط|العملاء|الحجوزات|طلبات التسعير|التسعير|خدمه العملاء|خدمة العملاء|المحادثات|التحدث مع المتجر|الاعلانات|الإعلانات|اكواد الخصم|أكواد الخصم|الكوبونات|بطاقات الهدايا|الاعدادات|الإعدادات|المتاجر|الاشعارات|الإشعارات|النقاط|الولاء|مناطق الشحن|الشحن|الارجاع|الإرجاع|الاستبدال|تجهيز الطلبات|اموال باي موب|أموال باي موب|باي موب|الاحصائيات|الإحصائيات)/);
    if (openMatch) {
      const pages = {"لوحه التحكم":"dashboard","لوحة التحكم":"dashboard","الرئيسيه":"dashboard","الرئيسية":"dashboard","المنتجات":"products","الطلبات":"orders","التقسيط":"installments","العملاء":"customers","الحجوزات":"reservations","طلبات التسعير":"quotes","التسعير":"quotes","خدمه العملاء":"chat","خدمة العملاء":"chat","المحادثات":"chat","التحدث مع المتجر":"storechat","الاعلانات":"ads","الإعلانات":"ads","اكواد الخصم":"coupons","أكواد الخصم":"coupons","الكوبونات":"coupons","بطاقات الهدايا":"coupons","الاعدادات":"settings","الإعدادات":"settings","المتاجر":"stores","الاشعارات":"notifications","الإشعارات":"notifications","النقاط":"loyalty","الولاء":"loyalty","مناطق الشحن":"shippingzones","الشحن":"shippingzones","الارجاع":"returns","الإرجاع":"returns","الاستبدال":"returns","تجهيز الطلبات":"fulfillment","اموال باي موب":"paymob-money","أموال باي موب":"paymob-money","باي موب":"paymob-money","الاحصائيات":"dashboard","الإحصائيات":"dashboard"};
      return {kind:"open", page:pages[openMatch[1]] || "dashboard", label:openMatch[1]};
    }

    const isDelete = /(احذف|امسح|شيل|الغي|إلغي)/.test(n);

    /* ===== تحكم أوسع: بيع/طلبات/دردشة/واجهة/دفع/شحن/منتجات جماعية =====
       قبل أي استخراج اسم، عشان «متخليش يبيع منتجات» ما تتحولش لمنتج اسمه «ات». */
    const toggleValue=noorStoreChatToggle(text);
    const hideIntent=/(اخفي|أخفي|متعرضش|ما تعرضش|شيل[^ ]* من العرض|من العرض)/.test(n);
    if(toggleValue!==null && /(بيع|يبيع|تبيع|تتباع|ينباع|تنباع|الشراء|يشتري|تشتري|المبيعات|بيع المنتجات)/.test(n) && !/(كود خصم|كوبون|بطاقه هدايا|بطاقة هدايا)/.test(n)){
      const enabled=toggleValue;
      const category=noorStoreChatCategoryFrom(text);
      const productName=category ? "" : noorStoreChatProductFrom(text);
      if(category){
        return noorStoreChatAction("products_bulk",{scope:"category",category,ops:{salesEnabled:enabled,hidden:hideIntent?true:(enabled&&/(اظهر|أظهر|بين)/.test(n)?false:undefined)},label:(enabled?"تشغيل":"إيقاف")+" بيع منتجات قسم "+category},(enabled?"تشغيل":"إيقاف")+" بيع منتجات قسم «"+category+"» في هذا المتجر"+(hideIntent?" وإخفاؤها من العرض":" (تفضل ظاهرة لكن الشراء "+(enabled?"يشتغل":"يتعطل")+")")+".",true);
      }
      if(productName){
        const patch={salesEnabled:enabled};
        if(hideIntent){patch.hidden=true;patch.active=false;}
        if(enabled&&/(اظهر|أظهر|بين)/.test(n)){patch.hidden=false;patch.active=true;}
        return noorStoreChatAction("product_update",{name:productName,patch,label:(enabled?"تشغيل":"إيقاف")+" بيع المنتج"},(enabled?"تشغيل":"إيقاف")+" بيع منتج «"+productName+"» في هذا المتجر"+(hideIntent?" وإخفاؤه من العرض":"")+".",true);
      }
      if(hideIntent && !enabled){
        return noorStoreChatAction("products_bulk",{scope:"all",category:"",ops:{salesEnabled:false,hidden:true},label:"إيقاف بيع وإخفاء كل المنتجات"},"إيقاف بيع كل منتجات هذا المتجر وإخفاؤها من العرض.",true);
      }
      if(enabled && /(اظهر|أظهر|بين).*(كل المنتجات|المنتجات كلها)/.test(n)){
        return noorStoreChatAction("products_bulk",{scope:"all",category:"",ops:{salesEnabled:true,hidden:false},label:"تشغيل بيع وإظهار كل المنتجات"},"تشغيل بيع كل منتجات هذا المتجر وإظهارها.",true);
      }
      return noorStoreChatAction("settings_update",{patch:{salesEnabled:enabled},label:(enabled?"تشغيل":"إيقاف")+" البيع"},(enabled?"تشغيل":"إيقاف")+" البيع في هذا المتجر: الإضافة للسلة وإتمام الشراء "+(enabled?"يشتغلوا":"يتعطلوا")+"، والمنتجات تفضل ظاهرة.",true);
    }
    if(/(لون الدردشه|لون الدردشة|لون الشات|لون المحادثه|لون المحادثة)/.test(n) && /(غير|غيّر|خلي|خليه|حط|عدل)/.test(n)){
      const color=noorStoreChatColor(text);
      if(!color) return noorStoreChatQuestion("settings_color",{field:"adminChatColor"},["color"],"اختار لون واضح لدردشة لوحة التحكم أو اكتب كوده زي #0d9488.");
      return noorStoreChatAction("settings_update",{patch:{adminChatColor:color},label:"تغيير لون دردشة لوحة التحكم إلى "+color},"تغيير لون دردشة «التحدث مع المتجر» في هذا المتجر إلى "+color+" مع نص واضح مقروء.",false);
    }
    const uiDefs=[
      ["serviceButton",/(زرار خدمه العملاء|زر خدمه العملاء|زرار خدمة العملاء|زر خدمة العملاء|ايقونه خدمه العملاء|أيقونة خدمة العملاء)/,"زر خدمة العملاء"],
      ["bottomBar",/(الشريط السفلي|الشريط اللي تحت|شريط التنقل|الناف بار|الشريط التحتاني)/,"الشريط السفلي"],
      ["search",/(زرار البحث|زر البحث|خانة البحث|خانه البحث|البحث)/,"البحث"],
      ["cartButton",/(زرار السله|زر السلة|ايقونه السله|أيقونة السلة)/,"زر السلة"],
      ["accountButton",/(زرار حسابي|زر حسابي|ايقونه حسابي|أيقونة حسابي)/,"زر حسابي"],
      ["notificationsButton",/(زرار الاشعارات|زر الإشعارات|جرس الاشعارات|جرس الإشعارات)/,"زر الإشعارات"],
      ["favorites",/(قسم المفضله|قسم المفضلة|المفضله|المفضلة)/,"المفضلة"],
      ["bestSellers",/(الاكثر مبيعا|الأكثر مبيعًا|الاكثر طلبا|الأكثر طلبًا|قسم الاكثر|قسم الأكثر)/,"قسم الأكثر مبيعًا"],
      ["adsSection",/(قسم الاعلانات|قسم الإعلانات)/,"قسم الإعلانات"],
      ["categoriesSection",/(قسم الاقسام|قسم الأقسام|شريط الاقسام|شريط الأقسام)/,"قسم الأقسام"],
      ["productsSection",/(قسم المنتجات|شبكه المنتجات|شبكة المنتجات)/,"قسم المنتجات"],
      ["wheelSection",/(قسم عجله الحظ|قسم عجلة الحظ)/,"قسم عجلة الحظ"],
      ["giftCards",/(قسم بطاقات الهدايا|بطاقات الهدايا في حسابي)/,"بطاقات الهدايا في حسابي"],
      ["storeInfo",/(قسم معلومات المتجر|معلومات المتجر)/,"معلومات المتجر"],
      ["banner",/(البانر|بنر الواجهه|بنر الواجهة)/,"بانر الواجهة"]
    ];
    if(toggleValue!==null && /(اخفي|أخفي|اظهر|أظهر|شيل|رجع|رجّع|بين)/.test(n)){
      for(const [key,pattern,label] of uiDefs){
        if(pattern.test(n)){
          const visible=toggleValue;
          return noorStoreChatAction("ui_visibility",{key,visible,label},(visible?"إظهار":"إخفاء")+" "+label+" في واجهة هذا المتجر.",false);
        }
      }
    }
    const paymentDefs=[
      ["cod",/(الدفع عند الاستلام|الكاش عند الاستلام|الدفع كاش)/,"الدفع عند الاستلام"],
      ["transfer",/(فودافون كاش|انستاباي|إنستاباي|التحويل البنكي|الدفع بالتحويل)/,"فودافون كاش / إنستاباي / التحويل"],
      ["paymob",/(باي موب|paymob|الدفع الالكتروني|الدفع الإلكتروني)/i,"الدفع الإلكتروني عبر Paymob"]
    ];
    if(toggleValue!==null && /(وقف|اوقف|أوقف|اقفل|أقفل|عطل|شغل|افتح|فعل|فعّل|اسمح|امنع)/.test(n) && !/(رابط|لينك|غير|غيّر|صلح|اصلح|أصلح|عدل)/.test(n)){
      for(const [key,pattern,label] of paymentDefs){
        if(pattern.test(n)||pattern.test(text)){
          return noorStoreChatAction("payment_toggle",{key,enabled:toggleValue,label},(toggleValue?"تشغيل":"إيقاف")+" "+label+" في هذا المتجر.",!toggleValue);
        }
      }
    }
    const controlDefs=[
      ["ordersEnabled",/(استقبال الطلبات|الطلبات|الاوردرات|الأوردرات)/,"استقبال الطلبات"],
      ["customerChatEnabled",/(دردشه العملاء|دردشة العملاء|شات العملاء|خدمه العملاء|خدمة العملاء|المساعد)/,"دردشة خدمة العملاء"],
      ["publicChatEnabled",/(المحادثه العامه|المحادثة العامة|الشات العام)/,"المحادثة العامة"],
      ["cartEnabled",/(السله|السلة)/,"السلة"],
      ["shippingEnabled",/(الشحن|التوصيل)/,"الشحن والتوصيل"]
    ];
    if(toggleValue!==null && /(وقف|اوقف|أوقف|اقفل|أقفل|عطل|شغل|افتح|فعل|فعّل|اسمح|امنع|متخليش|ماتخليش)/.test(n) && !isDelete && !/(اعرض|وريني|قائمه|قائمة|ابحث|دور|رسوم|مصاريف|سعر التوصيل|منطقه|منطقة|حاله|حالة|طلب بطاقه|طلب بطاقة)/.test(n)){
      for(const [field,pattern,label] of controlDefs){
        if(pattern.test(n)){
          const patch={}; patch[field]=toggleValue;
          return noorStoreChatAction("settings_update",{patch,label:(toggleValue?"تشغيل":"إيقاف")+" "+label},(toggleValue?"تشغيل":"إيقاف")+" "+label+" في هذا المتجر.",!toggleValue);
        }
      }
      if(/(عجله الحظ|عجلة الحظ)/.test(n)){
        return noorStoreChatAction("settings_update",{patch:{wheelEnabled:toggleValue,wheelRegistrationOpen:toggleValue},label:(toggleValue?"تشغيل":"إيقاف")+" عجلة الحظ"},(toggleValue?"تشغيل":"إيقاف")+" عجلة الحظ في هذا المتجر.",false);
      }
    }
    const bulkScopeAll=/(كل المنتجات|المنتجات كلها|جميع المنتجات|كل الاصناف|كل الأصناف)/.test(n);
    const bulkCategory=noorStoreChatCategoryFrom(text);
    if((bulkScopeAll||(bulkCategory&&/(منتجات قسم|منتجات التصنيف|اسعار قسم|أسعار قسم|سعر قسم|مخزون قسم)/.test(n))) && /(سعر|اسعار|أسعار|خصم|مخزون|اخفي|أخفي|اظهر|أظهر|ميز|ميّز|تمييز|وقف|شغل|فعل|فعّل|عطل|زود|زوّد|قلل|ارفع|نزل|نزّل)/.test(n) && !/(كود خصم|كوبون)/.test(n)){
      const ops={}; const labels=[];
      const percent=noorStoreChatPercent(text);
      const discountIntent=/(خصم|تخفيض|نزل الاسعار|نزّل الأسعار|قلل الاسعار|قلل الأسعار)/.test(n);
      if(/(شيل الخصم|الغي الخصم|إلغي الخصم|من غير خصم)/.test(n)){ops.clearDiscount=true;labels.push("إلغاء الخصم");}
      else if(percent!==null && percent>0 && percent<=100){
        if(discountIntent){ops.discountPercent=percent;labels.push("خصم "+percent+"%");}
        else if(/(زود|زوّد|ارفع|علي|علّي)/.test(n)){ops.pricePercent=percent;labels.push("زيادة الأسعار "+percent+"%");}
        else if(/(قلل|نزل|نزّل|خفض)/.test(n)){ops.pricePercent=-percent;labels.push("تخفيض الأسعار "+percent+"%");}
      }
      if(!Object.keys(ops).length && /(سعر|اسعار|أسعار)/.test(n)){
        const amount=noorStoreChatNumberAfter(text,["بقيمه","بقيمة","بمبلغ","جنيه","بـ","ب"]);
        const nums=noorStoreChatNumbers(text);
        const value=(amount!==null&&amount!==undefined&&amount>0)?amount:(nums.length?nums[nums.length-1]:null);
        if(value>0 && /(زود|زوّد|ارفع|علي|علّي)/.test(n)){ops.priceDelta=value;labels.push("زيادة الأسعار "+value+" جنيه");}
        else if(value>0 && /(قلل|نزل|نزّل|خفض|خصم)/.test(n)){ops.priceDelta=-value;labels.push("تخفيض الأسعار "+value+" جنيه");}
      }
      if(/(مخزون|كميه|كمية)/.test(n)){
        const nums=noorStoreChatNumbers(text);
        const value=nums.length?nums[nums.length-1]:noorStoreChatNumberWords(text);
        if(value!==null&&value!==undefined&&value>=0){
          if(/(زود|زوّد|ضيف|اضف|أضف)/.test(n)){ops.stockAdd=Math.floor(value);labels.push("زيادة المخزون "+Math.floor(value));}
          else{ops.stock=Math.max(0,Math.floor(value));labels.push("تحديد المخزون عند "+ops.stock);}
        }
      }
      if(hideIntent){ops.hidden=true;labels.push("إخفاء من العرض");}
      else if(/(اظهر|أظهر|بين)/.test(n)){ops.hidden=false;labels.push("إظهار في العرض");}
      if(/(شيل التمييز|الغي التمييز|إلغي التمييز|مش مميز)/.test(n)){ops.featured=false;labels.push("إلغاء التمييز");}
      else if(/(ميز|ميّز|مميز|تمييز)/.test(n)){ops.featured=true;labels.push("تمييز");}
      if(toggleValue!==null && /(وقف|عطل|شغل|فعل|فعّل)/.test(n) && !/(سعر|اسعار|أسعار|خصم|مخزون)/.test(n)){ops.salesEnabled=toggleValue;labels.push((toggleValue?"تشغيل":"إيقاف")+" البيع");}
      const scope=bulkCategory&&!bulkScopeAll?"category":"all";
      if(!Object.keys(ops).length){
        return noorStoreChatQuestion("bulk_products",{scope,category:bulkCategory||""},["ops"],"أعمل إيه في "+(scope==="category"?"منتجات قسم «"+bulkCategory+"»":"كل المنتجات")+"؟ قول خصم/زيادة أسعار بنسبة أو مبلغ، أو مخزون، أو إخفاء/إظهار/تمييز.");
      }
      const label=labels.join(" + ");
      return noorStoreChatAction("products_bulk",{scope,category:scope==="category"?bulkCategory:"",ops,label},label+" على "+(scope==="category"?"منتجات قسم «"+bulkCategory+"»":"كل منتجات")+" هذا المتجر.",true);
    }
    if (!isDelete && /(كود خصم|كوبون|قسيمه خصم|قسيمة خصم)/.test(n) && !/(الكوبونات|اكواد الخصم|أكواد الخصم)/.test(n) && /(صلح|اصلح|أصلح|عدل|غير|غيّر|وقف|اوقف|أوقف|شغل|فعل|فعّل|اظهر|أظهر|اخفي|أخفي)/.test(n) && !/(اعمل|انشئ|أنشئ|ضيف|انشر)/.test(n)) {
      const code=noorStoreChatCode(text);
      if(!code) return noorStoreChatQuestion("coupon_fix", {}, ["code"], "اكتب كود الخصم اللي عايز أصلّحه بالظبط، وقول التعديل: تفعيل/إيقاف أو قيمة جديدة.");
      const patch={};
      if(/(وقف|اوقف|أوقف|اخفي|أخفي|عطل)/.test(n)) patch.active=false;
      if(/(شغل|فعل|فعّل|اظهر|أظهر)/.test(n)) patch.active=true;
      const percent=noorStoreChatPercent(text);
      if(percent!==null){ patch.type="percent"; patch.value=percent; }
      else {
        const fixed=noorStoreChatNumberAfter(text,["قيمته","قيمه","قيمة","بقيمة","بقيمه","خصم بقيمة","خصم بقيمه"]);
        if(fixed!==null && fixed!==undefined && fixed>0 && /(قيم)/.test(n)){ patch.type="fixed"; patch.value=fixed; }
      }
      const minOrder=noorStoreChatNumberAfter(text,["حد أدنى","حد ادني","أقل طلب","اقل طلب"]);
      if(minOrder!==null && minOrder!==undefined) patch.minOrder=Math.max(0,minOrder);
      if(!Object.keys(patch).length) return noorStoreChatQuestion("coupon_fix", {code}, ["patch"], "أصلّح كود "+code+" إزاي؟ قول فعّله/وقّفه أو قيمته الجديدة.");
      return noorStoreChatAction("coupon_update", {code,patch}, "تعديل كود الخصم "+code+" في هذا المتجر: "+JSON.stringify(patch), true);
    }
    if (!isDelete && /(اعلان|إعلان)/.test(n) && /(صلح|اصلح|أصلح|عدل|غير|غيّر|وقف|اوقف|أوقف|شغل|فعل|فعّل|اظهر|أظهر|اخفي|أخفي|رتب|رتّب)/.test(n) && !/(اعمل|انشر|ضيف|انشئ|أنشئ)/.test(n)) {
      let title=noorStoreChatQuoted(text) || noorStoreChatAfter(text,["إعلان","اعلان","عنوانه","اسمه"],["الى","إلى","نصه","رابط","زر","اولويه","أولوية"]);
      if(/^(الحالي|الموجود|ده|هذا|اللي ظاهر|الظاهر)$/.test(noorStoreChatNorm(title))) title="";
      const patch={};
      if(/(وقف|اوقف|أوقف|اخفي|أخفي|عطل)/.test(n)) patch.active=false;
      if(/(شغل|فعل|فعّل|اظهر|أظهر)/.test(n)) patch.active=true;
      const message=noorStoreChatAfter(text,["نصه","بيقول","يقول","مكتوب فيه"], ["رابط","زر","اولويه","أولوية"]);
      if(message) patch.message=message;
      const url=noorStoreChatUrl(text);
      if(url) patch.buttonLink=url;
      const buttonText=noorStoreChatAfter(text,["نص الزر","الزر"], ["رابط","اولويه","أولوية"]);
      if(buttonText) patch.buttonText=buttonText;
      const priority=noorStoreChatNumberAfter(text,["أولوية","اولويه","اولوية","ترتيبه","ترتيب"]);
      if(priority!==null && priority!==undefined) patch.priority=priority;
      const color=noorStoreChatColor(text);
      if(color && /(لون)/.test(n)){ patch.color1=color; patch.color2=color; }
      if(!Object.keys(patch).length) return noorStoreChatQuestion("ad_fix", {title}, ["patch"], "أصلّح الإعلان"+(title?" «"+title+"»":" الحالي")+" إزاي؟ قول فعّله/وقّفه أو النص/الرابط/اللون/الأولوية الجديدة.");
      return noorStoreChatAction("ad_update", {title,patch}, "تعديل الإعلان"+(title?" «"+title+"»":" الحالي")+" في هذا المتجر.", false);
    }
    if (!isDelete && /(بطاقه هدايا|بطاقة هدايا)/.test(n) && !/طلب/.test(n) && /(صلح|اصلح|أصلح|عدل|غير|غيّر|وقف|اوقف|أوقف|شغل|فعل|فعّل|اظهر|أظهر|اخفي|أخفي)/.test(n) && !/(انشر|اعمل|ضيف|انشئ|أنشئ)/.test(n)) {
      const title=noorStoreChatQuoted(text) || noorStoreChatAfter(text,["بطاقة هدايا","بطاقه هدايا","اسمها","عنوانها"],["قيمتها","سعرها","الى","إلى","عددها"]);
      const patch={};
      if(/(وقف|اوقف|أوقف|اخفي|أخفي|عطل)/.test(n)) patch.active=false;
      if(/(شغل|فعل|فعّل|اظهر|أظهر)/.test(n)) patch.active=true;
      const value=noorStoreChatNumberAfter(text,["قيمتها","قيمه","قيمة"]);
      if(value>0) patch.value=value;
      const price=noorStoreChatNumberAfter(text,["سعرها","بسعر","سعر"]);
      if(price!==null && price!==undefined && price>=0 && /(سعر)/.test(n)) patch.price=price;
      const quantity=noorStoreChatNumberAfter(text,["عددها","العدد","عدد"]);
      if(quantity!==null && quantity!==undefined && /(عدد)/.test(n)) patch.quantity=Math.max(0,Math.floor(quantity));
      if(!Object.keys(patch).length) return noorStoreChatQuestion("gift_fix", {title:title||""}, ["patch"], "أصلّح بطاقة الهدايا إزاي؟ قول اسمها وفعّلها/وقّفها أو قيمتها/سعرها/عددها الجديد.");
      return noorStoreChatAction("gift_offer_update", {title:title||"",patch}, "تعديل بطاقة الهدايا"+(title?" «"+title+"»":"")+" في هذا المتجر.", true);
    }
    if (isDelete && /(كود|كوبون|قسيمه|قسيمة)/.test(n)) {
      const code = noorStoreChatCode(text);
      if (!code) return noorStoreChatQuestion("delete_coupon", {}, ["code"], "اكتب كود الخصم اللي عايز تحذفه بالظبط، وهطلب تأكيدك قبل الحذف.");
      return noorStoreChatAction("delete_coupon", {code}, "حذف كود الخصم " + code + " من هذا المتجر.", true);
    }
    if (isDelete && /(اعلان|إعلان|بانر|بنر)/.test(n)) {
      let title = noorStoreChatQuoted(text) || noorStoreChatAfter(text, ["إعلان","اعلان","بانر","بنر","عنوانه","اسمه"], []);
      const all = /(كل|جميع|الكل|كله|كلها)/.test(n);
      if (all || /^(الحالي|الموجود|ده|هذا|اللي ظاهر|الظاهر|كل|جميع|الكل|كله|كلها|الاعلانات|الإعلانات|البانرات)$/.test(noorStoreChatNorm(title))) title = "";
      title = String(title || "").replace(/^(الاعلانات|الإعلانات|البانرات|كل|جميع)\s+/, "").trim();
      return noorStoreChatAction("delete_ad", {title, all}, all ? "حذف كل الإعلانات والبانرات والإشعارات الترويجية من هذا المتجر." : "حذف الإعلان" + (title ? " «" + title + "»" : " الحالي") + " من هذا المتجر.", true);
    }
    if (isDelete && /(^|\s)منتج(\s|$)/.test(n)) {
      const name = noorStoreChatProductFrom(text) || noorStoreChatCleanName(noorStoreChatAfter(text, ["اسمه"], []));
      if (!name || name.length < 2) return noorStoreChatQuestion("delete_product", {}, ["name"], "اكتب اسم المنتج اللي عايز تحذفه بالظبط، وهطلب تأكيدك قبل الحذف.");
      return noorStoreChatAction("delete_product", {name}, "حذف المنتج «" + name + "» نهائيًا من هذا المتجر.", true);
    }

    if (/(اللي اشتري كتير|اللي اشترى كتير|المشترين الكتير|عملاء مميزين|منح.*قسيمه|امنح.*قسيمه|امنح.*رصيد)/.test(n) && !/(عميل محدد|للعميل)/.test(n)) {
      const reward = noorStoreChatNumberAfter(text, ["قسيمة بقيمة","قسيمه بقيمه","بقيمة","بقيمه","رصيد","قسيمة","قسيمه","امنح","منح"]);
      const minOrders = noorStoreChatNumberAfter(text, ["طلباته","طلبات","اشترى","اشتري","أقل عدد طلبات","اقل عدد طلبات"]) || 5;
      const minSpend = noorStoreChatNumberAfter(text, ["مشترياته","مشتريات","إجمالي مشتريات","اجمالي مشتريات","صرف"]) || 0;
      if (!(reward > 0)) return noorStoreChatQuestion("frequent_reward", {minOrders, minSpend}, ["reward"], "قيمة القسيمة/الرصيد لكل عميل مستحق كام جنيه؟");
      return noorStoreChatAction("frequent_reward", {reward, minOrders:Math.max(1, Math.floor(minOrders)), minSpend:Math.max(0, minSpend)}, "منح " + reward + " جنيه رصيد لكل عميل طلباته " + Math.max(1, Math.floor(minOrders)) + " أو أكثر" + (minSpend > 0 ? " أو مشترياته " + minSpend + " جنيه أو أكثر" : "") + " في هذا المتجر.", true);
    }
    if (/(ضيف|زود|امنح|حط).*(رصيد|فلوس).*(عميل|للعميل)|رصيد.*للعميل/.test(n)) {
      const amount = noorStoreChatNumberAfter(text, ["رصيد بقيمة","رصيد","بقيمة","بقيمه","ضيف","زود","امنح","حط"]);
      const phone = noorStoreChatPhone(text);
      let customerName = noorStoreChatQuoted(text) || noorStoreChatAfter(text, ["للعميل","العميل","اسمه"], ["رقمه","موبايله","تليفونه"]);
      if (phone && noorStoreChatNormalizeDigits(customerName).replace(/\D/g, "").includes(noorStoreChatNormalizeDigits(phone).replace(/\D/g, ""))) customerName = "";
      if (!(amount > 0) || (!phone && (!customerName || customerName.length < 2))) {
        return noorStoreChatQuestion("wallet_credit", {amount:amount || 0, phone, customerName}, [!amount ? "amount" : "", (!phone && !customerName) ? "customer" : ""].filter(Boolean), "اكتب قيمة الرصيد واسم العميل أو رقم موبايله بالظبط، وهطلب تأكيدك قبل إضافة الفلوس.");
      }
      return noorStoreChatAction("wallet_credit", {amount, phone, customerName}, "إضافة " + amount + " جنيه لرصيد العميل " + (customerName || phone) + " في هذا المتجر.", true);
    }

    if (/(بطاقه هدايا|بطاقة هدايا|بطاقات هدايا|جفت كارد|gift card)/.test(n) && /(انشر|اعمل|ضيف|انشئ|أنشئ|نزل|حط)/.test(n)) {
      const value = noorStoreChatNumberAfter(text, ["قيمتها","قيمه","قيمة","بقيمة","بقيمه","بطاقة هدايا بـ","بطاقه هدايا ب","هدايا بـ","هدايا ب"]);
      const price = noorStoreChatNumberAfter(text, ["سعرها","بسعر","سعر البيع","سعر"]);
      const quantity = noorStoreChatNumberAfter(text, ["عددها","العدد","عدد"]) || 0;
      const title = noorStoreChatQuoted(text) || noorStoreChatAfter(text, ["اسمها","اسم البطاقة","اسم البطاقه","عنوانها"], ["قيمتها","قيمه","قيمة","سعرها","بسعر","عددها","العدد"]) || (value ? "بطاقة هدايا " + value + " جنيه" : "بطاقة هدايا");
      const expiryMatch = noorStoreChatNormalizeDigits(text).match(/\b(20\d{2}-\d{2}-\d{2})\b/);
      const data = {title, value:value || 0, price:price === null || price === undefined ? value || 0 : price, quantity:Math.max(0, Math.floor(quantity || 0)), expiresAt:expiryMatch ? expiryMatch[1] : ""};
      if (!(data.value > 0)) return noorStoreChatQuestion("gift_offer", data, ["value","price"], "بطاقة الهدايا قيمتها كام وسعر بيعها كام؟ مثال: قيمتها 1000 وسعرها 900.");
      return noorStoreChatAction("gift_offer_create", data, "نشر بطاقة هدايا «" + data.title + "» قيمتها " + data.value + " جنيه وسعرها " + data.price + " جنيه" + (data.quantity ? " وعددها " + data.quantity : "") + " في هذا المتجر.", true);
    }

    if (/(كود خصم|كوبون|قسيمه خصم|قسيمة خصم)/.test(n) && /(اعمل|انشئ|أنشئ|ضيف|نزل|حط|انشر)/.test(n)) {
      const percent = noorStoreChatPercent(text);
      const fixed = percent === null ? noorStoreChatNumberAfter(text, ["بقيمة","بقيمه","خصم","قيمة","قيمه"]) : null;
      const value = percent !== null ? percent : fixed;
      const type = percent !== null ? "percent" : "fixed";
      const code = noorStoreChatCode(text) || ("NOOR" + Math.random().toString(36).slice(2, 7).toUpperCase());
      const minOrder = noorStoreChatNumberAfter(text, ["حد أدنى","حد ادني","أقل طلب","اقل طلب","من طلب","طلبات فوق"]) || 0;
      const maxDiscount = noorStoreChatNumberAfter(text, ["حد أقصى للخصم","حد اقصي للخصم","أقصى خصم","اقصي خصم","بحد أقصى","بحد اقصي"]) || 0;
      const data = {code, couponType:type, value:value || 0, minOrder:Math.max(0, minOrder), maxDiscount:Math.max(0, maxDiscount)};
      if (!(data.value > 0) || (type === "percent" && data.value > 100)) {
        return noorStoreChatQuestion("coupon", data, ["value"], "الخصم كام؟ اكتب نسبة زي 10% أو مبلغ زي 100 جنيه، ولو عايز حد أدنى اكتبه كمان.");
      }
      return noorStoreChatAction("coupon_create", data, "إنشاء كود خصم " + code + " بقيمة " + (type === "percent" ? value + "%" : value + " جنيه") + (minOrder ? " وحد أدنى للطلب " + minOrder + " جنيه" : "") + " في هذا المتجر.", true);
    }

    if (/(ابعت|ارسل|أرسل).*(اشعار|إشعار)|اشعار لكل العملاء|إشعار لكل العملاء/.test(n)) {
      const title = noorStoreChatQuoted(text) || noorStoreChatAfter(text, ["عنوانه","عنوان الإشعار","عنوان الاشعار"], ["ونصه","نصه","بيقول","يقول"]);
      const message = noorStoreChatAfter(text, ["نصه","بيقول","يقول","رسالته"], []) || noorStoreChatAfter(text, ["إشعار","اشعار"], []);
      const data = {title:title || "إشعار من المتجر", message:message || ""};
      if (!data.message || data.message.length < 3) return noorStoreChatQuestion("notification", data, ["message"], "اكتب نص الإشعار اللي هيوصل لكل عملاء هذا المتجر.");
      return noorStoreChatAction("notification_send", data, "إرسال إشعار لكل عملاء هذا المتجر بعنوان «" + data.title + "»: " + data.message, true);
    }

    if (/(اعلان|إعلان)/.test(n) && /(اعمل|انشر|ضيف|نزل|حط|انشئ|أنشئ)/.test(n)) {
      const title = noorStoreChatQuoted(text) || noorStoreChatAfter(text, ["عنوانه","عنوان الإعلان","عنوان الاعلان","اسمه"], ["ونصه","نصه","بيقول","يقول","زر","رابط"]);
      const message = noorStoreChatAfter(text, ["نصه","بيقول","يقول","مكتوب فيه","رسالته"], ["زر","رابط","أولوية","اولويه"]);
      const buttonText = noorStoreChatAfter(text, ["نص الزر","الزر"], ["رابط","أولوية","اولويه"]);
      const linkMatch = text.match(/https?:\/\/[^\s]+/i);
      const data = {title:title || "", message:message || "", buttonText:buttonText || "", buttonLink:linkMatch ? linkMatch[0] : "", priority:noorStoreChatNumberAfter(text, ["أولوية","اولويه","اولوية"]) || 0};
      if (!data.title && !data.message) return noorStoreChatQuestion("ad", data, ["title","message"], "اكتب عنوان الإعلان ونصه. مثال: عنوانه عرض خاص ونصه خصومات جديدة وصلت.");
      if (!data.title) data.title = data.message.slice(0, 60);
      if (!data.message) data.message = data.title;
      return noorStoreChatAction("ad_create", data, "نشر إعلان «" + data.title + "» في هذا المتجر: " + data.message, false);
    }

    if (/(ضيف|اضف|أضف|انشئ|أنشئ|اعمل|نزل)\s+(منتج|صنف)(\s|$)/.test(n) || /(منتج|صنف)\s+اسمه/.test(n)) {
      const name = noorStoreChatQuoted(text) || noorStoreChatAfter(text, ["اسمه","اسم المنتج","منتج اسمه","صنف اسمه","منتج","صنف"], ["بسعر","سعره","قسم","تصنيف","مخزون","وصف","شارة","مميز"]);
      const price = noorStoreChatNumberAfter(text, ["بسعر","سعره","سعر"]);
      const category = noorStoreChatAfter(text, ["قسمه","قسم","تصنيفه","تصنيف","فئته","فئة"], ["مخزون","وصف","شارة","بسعر","سعره"]) || "عام";
      const stock = noorStoreChatNumberAfter(text, ["مخزونه","مخزون","المتاح","عدد"]) || 0;
      const description = noorStoreChatAfter(text, ["وصفه","وصف"], ["قسم","مخزون","شارة"]);
      const badge = noorStoreChatAfter(text, ["شارته","شارة"], ["قسم","مخزون","وصف"]);
      const data = {name:name || "", price:price || 0, category, stock:Math.max(0, Math.floor(stock || 0)), description:description || "", badge:badge || "", featured:/مميز/.test(n)};
      if (!data.name || data.name.length < 2 || !(data.price > 0)) {
        return noorStoreChatQuestion("product_create", data, [!data.name ? "name" : "", !(data.price > 0) ? "price" : ""].filter(Boolean), "اكتب اسم المنتج وسعره، ولو تحب قسمه ومخزونه. مثال: اسمه خلاط بسعر 750 قسم مطبخ مخزون 12.");
      }
      return noorStoreChatAction("product_create", data, "إضافة منتج «" + data.name + "» بسعر " + data.price + " جنيه في قسم " + data.category + " ومخزون " + data.stock + " لهذا المتجر.", false);
    }

    if (/(^|\s)منتج(\s|$)/.test(n) && /(غير|عدل|خلي|خليه|ارفع|نزل|زود|قلل|اخفي|أخفي|اظهر|أظهر|مميز|(^|\s)ميز(\s|$)|صلح|اصلح|أصلح|رتب|رتّب|انقل|حط|قدم|قدّم|اخر|أخّر|وقف|شغل)/.test(n) && !/(ميزه|ميزة|خاصيه|خاصية|زر|صفحه|صفحة|شكل|تصميم)/.test(n)) {
      let name = noorStoreChatProductFrom(text) || noorStoreChatCleanName(noorStoreChatAfter(text, ["اسمه"], ["سعره","بسعر","مخزونه","مخزون","الى","إلى","لقسم","قسم","وصفه","وصف","شارته","شارة","صوره","صورة","رابط","ترتيبه","ترتيب","الاول","الأول","لـ","بـ"]));
      if (!name || name.length < 2) return noorStoreChatQuestion("product_update", {}, ["name"], "اكتب اسم المنتج بالظبط والتعديل اللي عايزه، وأنا أنفذه.");
      const patch={}; const labels=[];
      if (/(اخفي|أخفي|خفي|وقف المنتج|عطل المنتج)/.test(n)) { patch.hidden=true; patch.active=false; labels.push("إخفاء المنتج"); }
      else if (/(اظهر|أظهر|بين|رجع|شغل المنتج|فعل المنتج|فعّل المنتج)/.test(n)) { patch.hidden=false; patch.active=true; labels.push("إظهار المنتج"); }
      if (/(شيل التمييز|الغي التمييز|إلغي التمييز|مش مميز)/.test(n)) { patch.featured=false; labels.push("إلغاء تمييز المنتج"); }
      else if (/(مميز|(^|\s)ميز(\s|$))/.test(n)) { patch.featured=true; labels.push("تمييز المنتج"); }
      const category=String(noorStoreChatAfter(text,["لقسم","إلى قسم","الى قسم","قسمه","قسم"], ["وصفه","وصف","سعره","بسعر","مخزونه","مخزون","ترتيبه","ترتيب"])||"").split(/\s+و?(?:رتبه|رتّبه|رتبها|رتّبها|الاول|الأول)(?:\s+|$)/)[0].trim();
      if(category && /(قسم|انقل)/.test(n)){ patch.category=category; labels.push("نقل المنتج لقسم "+category); }
      const description=String(noorStoreChatAfter(text,["وصفه","وصف"], ["قسم","سعره","بسعر","مخزونه","مخزون","شارته","شارة"])||"").split(/\s+و?(?:شارته|شارة)(?:\s+|$)/)[0].trim();
      if(description && /(وصف)/.test(n)){ patch.description=description; labels.push("تعديل وصف المنتج"); }
      const badge=noorStoreChatAfter(text,["شارته","شارة"], ["قسم","سعره","بسعر","مخزونه","مخزون","وصفه","وصف"]);
      if(badge && /(شاره|شارته)/.test(n)){ patch.badge=badge; labels.push("تعديل شارة المنتج"); }
      const imageUrl=noorStoreChatUrl(text);
      if(imageUrl && /(صوره|صورة|رابط الصوره|رابط الصورة)/.test(n)){ patch.image=imageUrl; labels.push("تعديل صورة المنتج"); }
      if(/(رتب|رتّب|ترتيب|قدم|قدّم|اخر|أخّر|الاول|الأول|اول منتج|أول منتج)/.test(n)){
        let order=noorStoreChatNumberAfter(text,["ترتيبه","ترتيب","رقم","الى","إلى"]);
        if(/(الاول|الأول|اول منتج|أول منتج|قدمه|قدّمه)/.test(n)) order=1;
        if(order===null || order===undefined) return noorStoreChatQuestion("product_update", {name, field:"sortOrder"}, ["sortOrder"], "ترتيب «"+name+"» يبقى رقم كام؟ 1 يعني الأول.");
        patch.sortOrder=Math.max(1,Math.floor(order)); labels.push("ترتيب المنتج رقم "+patch.sortOrder);
      }
      if (/(مخزون|متاح|كمية|كميه)/.test(n)) {
        const stock = noorStoreChatNumberAfter(text, ["مخزونه","مخزون","المتاح","كمية","كميه","الى","إلى"]);
        if (stock === null || stock === undefined) return noorStoreChatQuestion("product_update", {name, field:"stock"}, ["stock"], "مخزون «" + name + "» يبقى كام؟");
        patch.stock=Math.max(0, Math.floor(stock)); labels.push("تعديل المخزون إلى "+patch.stock);
      }
      const oldPrice=noorStoreChatNumberAfter(text,["السعر قبل الخصم","سعره القديم","السعر القديم","قبل الخصم"]);
      if(oldPrice!==null && oldPrice!==undefined && /(قبل الخصم|السعر القديم|سعره القديم)/.test(n)){ patch.oldPrice=Math.max(0,oldPrice); labels.push("تعديل السعر قبل الخصم"); }
      let price=null;
      if(/(سعر|بسعر)/.test(n) && !/(قبل الخصم|السعر القديم|سعره القديم)/.test(n)) price=noorStoreChatNumberAfter(text, ["سعره","بسعر","سعر","الى","إلى"]);
      if(price!==null && price!==undefined){
        if(!(price>0)) return noorStoreChatQuestion("product_update", {name, field:"price"}, ["price"], "سعر «" + name + "» الجديد كام جنيه؟");
        patch.price=price; labels.push("تعديل السعر إلى "+price+" جنيه");
      }
      const newName=noorStoreChatAfter(text,["اسمه الجديد","اسم جديد","سميه","سمي المنتج"], ["قسم","سعره","بسعر","وصفه","وصف"]);
      if(newName && /(اسمه الجديد|اسم جديد|سميه|سمي المنتج)/.test(n)){ patch.name=newName; labels.push("تغيير اسم المنتج إلى "+newName); }
      if(!Object.keys(patch).length){
        return noorStoreChatQuestion("product_update", {name}, ["patch"], "أصلّح منتج «"+name+"» إزاي؟ قول السعر/القسم/الوصف/المخزون/الترتيب أو اخفيه/اظهره/ميّزه.");
      }
      const label=labels.join(" + ") || "تعديل المنتج";
      return noorStoreChatAction("product_update", {name, patch, label}, label+" للمنتج «"+name+"» في هذا المتجر.", !!(patch.price!==undefined || patch.oldPrice!==undefined));
    }

    /* الأقسام: إعادة تسمية/نقل/إخفاء/إظهار/ترتيب — تنفيذ مباشر */
    if (!isDelete && /(قسم|الاقسام|الأقسام|تصنيف)/.test(n) && /(غير اسم|(^|\s)سمي(\s|$)|(^|\s)سمّي(\s|$)|انقل|اخفي|أخفي|اظهر|أظهر|رتب|رتّب|ترتيب|صلح|اصلح|أصلح|عدل)/.test(n) && !/منتج/.test(n)) {
      if(/(رتب|رتّب|ترتيب).*(الاقسام|الأقسام|قسم)/.test(n) || /(الاقسام|الأقسام).*(رتب|رتّب|ترتيب)/.test(n)){
        const raw=noorStoreChatAfter(text,["ترتيب الأقسام","ترتيب الاقسام","رتّب الأقسام","رتب الأقسام","رتب الاقسام","الأقسام","الاقسام",":"],[]);
        const order=noorStoreChatList(raw || text.replace(/^.*?(رتب|رتّب|ترتيب)/,""));
        if(order.length<2) return noorStoreChatQuestion("category_order", {}, ["order"], "اكتب ترتيب الأقسام مفصول بفواصل. مثال: مطبخ، كهرباء، منزل.");
        return noorStoreChatAction("category_order", {order}, "ترتيب أقسام هذا المتجر: "+order.join("، ")+".", false);
      }
      if(/(اخفي|أخفي|اظهر|أظهر)/.test(n)){
        const category=noorStoreChatQuoted(text) || noorStoreChatAfter(text,["قسم","التصنيف","تصنيف"],[]);
        if(!category || category.length<2) return noorStoreChatQuestion("category_visibility", {}, ["category"], "اكتب اسم القسم اللي عايز تخفيه أو تظهره.");
        const hidden=/(اخفي|أخفي)/.test(n);
        return noorStoreChatAction("category_visibility", {category,hidden}, (hidden?"إخفاء":"إظهار")+" قسم «"+category+"» في هذا المتجر.", false);
      }
      const from=noorStoreChatAfter(text,["اسم قسم","قسم","منتجات قسم","تصنيف"], ["الى","إلى","لـ"]);
      const to=noorStoreChatAfter(text,["إلى","الى","لـ"], []);
      if(!from || !to || from.length<2 || to.length<2) return noorStoreChatQuestion("category_rename", {}, ["from","to"], "اكتب القسم الحالي والجديد. مثال: غيّر اسم قسم مطبخ إلى أدوات مطبخ.");
      return noorStoreChatAction("category_rename", {from,to}, "تغيير قسم «"+from+"» إلى «"+to+"» لكل منتجاته في هذا المتجر.", true);
    }

    if (/(اقفل|أقفل|اغلق|أغلق).*(المتجر|المحل)|المتجر.*(مغلق|مقفل)/.test(n)) {
      return noorStoreChatAction("settings_update", {patch:{open:false}, label:"إغلاق المتجر"}, "إغلاق هذا المتجر مؤقتًا أمام العملاء.", true);
    }
    if (/(افتح|شغل).*(المتجر|المحل)|المتجر.*مفتوح/.test(n)) {
      return noorStoreChatAction("settings_update", {patch:{open:true}, label:"فتح المتجر"}, "فتح هذا المتجر أمام العملاء.", false);
    }
    if (/(المحادثه العامه|المحادثة العامة|الشات العام)/.test(n) && !isDelete && !/(انشر|ابعت|ارسل|أرسل|اكتب|رساله|رسالة)/.test(n)) {
      const enabled = !/(اقفل|أقفل|اوقف|أوقف|وقف|عطل)/.test(n);
      return noorStoreChatAction("settings_update", {patch:{publicChatEnabled:enabled}, label:enabled ? "تشغيل المحادثة العامة" : "إيقاف المحادثة العامة"}, (enabled ? "تشغيل" : "إيقاف") + " المحادثة العامة في هذا المتجر.", false);
    }
    if (/(عجله الحظ|عجلة الحظ)/.test(n) && /(شغل|افتح|اقفل|أقفل|اوقف|أوقف|وقف)/.test(n)) {
      const enabled = !/(اقفل|أقفل|اوقف|أوقف|وقف)/.test(n);
      return noorStoreChatAction("settings_update", {patch:{wheelEnabled:enabled, wheelRegistrationOpen:enabled}, label:enabled ? "تشغيل عجلة الحظ" : "إيقاف عجلة الحظ"}, (enabled ? "تشغيل" : "إيقاف") + " عجلة الحظ في هذا المتجر.", false);
    }
    if (/(اسم المتجر|اسم المحل)/.test(n) && /(غير|خلي|خليه|سمي|سميه)/.test(n)) {
      const name = noorStoreChatQuoted(text) || noorStoreChatAfter(text, ["إلى","الى","لـ","اسم المتجر","اسم المحل"], []);
      if (!name || name.length < 2) return noorStoreChatQuestion("settings_name", {}, ["name"], "اسم المتجر الجديد إيه؟");
      return noorStoreChatAction("settings_update", {patch:{name}, label:"تغيير اسم المتجر"}, "تغيير اسم هذا المتجر إلى «" + name + "».", true);
    }
    if (/(وصف المتجر|الوصف المختصر|وصف المحل)/.test(n) && /(غير|خلي|اكتب|حط)/.test(n)) {
      const subtitle = noorStoreChatQuoted(text) || noorStoreChatAfter(text, ["إلى","الى","وصف المتجر","الوصف المختصر","وصف المحل"], []);
      if (!subtitle) return noorStoreChatQuestion("settings_subtitle", {}, ["subtitle"], "اكتب وصف المتجر المختصر الجديد.");
      return noorStoreChatAction("settings_update", {patch:{subtitle}, label:"تغيير وصف المتجر"}, "تغيير وصف هذا المتجر إلى «" + subtitle + "».", false);
    }
    if (/(واتساب|رقم المتجر|رقم المحل)/.test(n) && /(غير|خلي|حط|رقم)/.test(n)) {
      const phone = noorStoreChatPhone(text);
      if (!phone) return noorStoreChatQuestion("settings_whatsapp", {}, ["phone"], "اكتب رقم واتساب المتجر الصحيح.");
      return noorStoreChatAction("settings_update", {patch:{whatsapp:phone}, label:"تغيير رقم واتساب"}, "تغيير رقم واتساب هذا المتجر إلى " + phone + ".", true);
    }
    if (/(رسوم التوصيل|مصاريف الشحن|سعر التوصيل|رسوم الشحن)/.test(n)) {
      const fee = noorStoreChatNumberAfter(text, ["رسوم التوصيل","مصاريف الشحن","سعر التوصيل","رسوم الشحن","الى","إلى"]);
      if (fee === null || fee === undefined || fee < 0) return noorStoreChatQuestion("settings_shipping", {}, ["fee"], "رسوم التوصيل تبقى كام جنيه؟");
      return noorStoreChatAction("settings_update", {patch:{shippingFee:fee}, label:"تعديل رسوم التوصيل"}, "تعديل رسوم توصيل هذا المتجر إلى " + fee + " جنيه.", true);
    }
    if (/(الشحن المجاني|شحن مجاني|التوصيل المجاني|توصيل مجاني)/.test(n)) {
      const threshold = noorStoreChatNumberAfter(text, ["من","فوق","عند","حد","طلبات"]);
      if (!(threshold >= 0) || threshold === null) return noorStoreChatQuestion("settings_free_shipping", {}, ["threshold"], "الشحن المجاني يبدأ من طلب بكام جنيه؟");
      return noorStoreChatAction("settings_update", {patch:{freeShippingThreshold:threshold}, label:"تعديل حد الشحن المجاني"}, "الشحن المجاني في هذا المتجر من طلب " + threshold + " جنيه.", true);
    }
    const policyKinds = [
      ["shippingPolicy", /(سياسه التوصيل|سياسة التوصيل)/, "سياسة التوصيل"],
      ["returnPolicy", /(سياسه الاسترجاع|سياسة الاسترجاع|سياسه الاستبدال|سياسة الاستبدال)/, "سياسة الاستبدال والاسترجاع"],
      ["faqText", /(الاسئله الشائعه|الأسئلة الشائعة)/, "الأسئلة الشائعة"],
      ["closedMessage", /(رساله الاغلاق|رسالة الإغلاق|رساله القفل|رسالة القفل)/, "رسالة إغلاق المتجر"]
    ];
    for (const [field, pattern, label] of policyKinds) {
      if (pattern.test(n)) {
        const value = noorStoreChatQuoted(text) || noorStoreChatAfter(text, ["إلى","الى",label,"اكتب","حط"], []);
        if (!value || value.length < 3) return noorStoreChatQuestion("settings_text", {field, label}, ["value"], "اكتب نص " + label + " الجديد.");
        const patch = {}; patch[field] = value;
        return noorStoreChatAction("settings_update", {patch, label:"تعديل " + label}, "تعديل " + label + " في هذا المتجر.", false);
      }
    }

    /* إعدادات وروابط وألوان ونصوص ومفاتيح مميزات: تنفيذ مباشر قبل أي طلب كود */
    const featureToggles=[
      ["ads",/(الاعلانات|الإعلانات|قسم الاعلانات|قسم الإعلانات)/,"الإعلانات"],
      ["coupons",/(الكوبونات|اكواد الخصم|أكواد الخصم|الخصومات)/,"الكوبونات"],
      ["loyalty",/(النقاط|نقاط الولاء|الولاء)/,"نقاط الولاء"],
      ["instalments",/(التقسيط|الاقساط|الأقساط)/,"التقسيط"],
      ["photoQuotes",/(تسعير الصور|تسعير بصوره|تسعير بصورة|صوره المنتج للتسعير|صورة المنتج للتسعير)/,"تسعير المنتج بصورة"],
      ["reservations",/(الحجوزات|الحجز)/,"الحجوزات"],
      ["scheduledOrders",/(الطلبات المجدوله|الطلبات المجدولة|جدوله الطلبات|جدولة الطلبات)/,"الطلبات المجدولة"],
      ["returns",/(الاسترجاع|الاستبدال|المرتجعات)/,"الاستبدال والاسترجاع"],
      ["complaints",/(الشكاوى|الشكاوي)/,"الشكاوى"],
      ["serviceMode",/(وضع الخدمه|وضع الخدمة)/,"وضع الخدمة"]
    ];
    for(const [key,pattern,label] of featureToggles){
      if(pattern.test(n) && /(شغل|افتح|فعل|فعّل|اظهر|أظهر|اقفل|أقفل|اوقف|أوقف|وقف|عطل|اخفي|أخفي)/.test(n) && !/(اعمل|انشر|ضيف|انشئ|أنشئ|كود خصم|اعلان عنوانه|إعلان عنوانه)/.test(n)){
        const enabled=!/(اقفل|أقفل|اوقف|أوقف|وقف|عطل|اخفي|أخفي)/.test(n);
        return noorStoreChatAction("feature_toggle", {key,enabled,label}, (enabled?"تشغيل":"إيقاف")+" ميزة "+label+" في هذا المتجر.", false);
      }
    }
    if(/(المتغيرات|الالوان والمقاسات|الألوان والمقاسات|المقاسات)/.test(n) && /(شغل|افتح|فعل|فعّل|اقفل|أقفل|اوقف|أوقف|وقف|عطل)/.test(n)){
      const enabled=!/(اقفل|أقفل|اوقف|أوقف|وقف|عطل)/.test(n);
      return noorStoreChatAction("settings_update", {patch:{variantsEnabled:enabled}, label:(enabled?"تشغيل":"إيقاف")+" متغيرات المنتجات"}, (enabled?"تشغيل":"إيقاف")+" ألوان ومقاسات المنتجات في هذا المتجر.", false);
    }
    if(/(لون المتجر|لون المحل|اللون الاساسي|اللون الأساسي|هويه المتجر|هوية المتجر)/.test(n) && /(غير|غيّر|خلي|خليه|حط|صلح|اصلح|أصلح|عدل)/.test(n)){
      const color=noorStoreChatColor(text);
      if(!color) return noorStoreChatQuestion("settings_color", {}, ["color"], "اختار لون واضح أو اكتب كوده زي #2563eb.");
      return noorStoreChatAction("settings_update", {patch:{accentColor:color,primaryColor:color}, label:"تغيير لون المتجر إلى "+color}, "تغيير لون هذا المتجر إلى "+color+".", false);
    }
    if(/(ثيم|مظهر|شكل موسمي|رمضان|العيد)/.test(n) && /(شغل|حط|غير|غيّر|خلي|رجع|الغي|إلغي)/.test(n)){
      const theme=/رمضان/.test(n)?"ramadan":(/عيد/.test(n)?"eid":"normal");
      const label=theme==="ramadan"?"ثيم رمضان":theme==="eid"?"ثيم العيد":"الثيم العادي";
      return noorStoreChatAction("settings_update", {patch:{seasonTheme:theme}, label:"تفعيل "+label}, "تفعيل "+label+" في هذا المتجر.", false);
    }
    const socialLinks=[
      ["facebook",/(فيسبوك|facebook)/,"رابط فيسبوك"],
      ["instagram",/(انستجرام|إنستجرام|instagram)/,"رابط إنستجرام"],
      ["tiktok",/(تيك توك|تيكتوك|tiktok)/,"رابط تيك توك"]
    ];
    for(const [field,pattern,label] of socialLinks){
      if(pattern.test(n) && /(رابط|لينك|صلح|اصلح|أصلح|غير|غيّر|حط|عدل)/.test(n)){
        const url=noorStoreChatUrl(text);
        if(!url) return noorStoreChatQuestion("settings_link", {field,label}, ["url"], "ابعت "+label+" الصحيح كامل، وأنا أصلّحه في المتجر.");
        const patch={}; patch[field]=url;
        return noorStoreChatAction("settings_update", {patch,label:"تعديل "+label}, "تعديل "+label+" في هذا المتجر إلى "+url+".", false);
      }
    }
    if(/(لوجو|شعار المتجر|صوره المتجر|صورة المتجر)/.test(n) && /(رابط|لينك|غير|غيّر|حط|صلح|اصلح|أصلح|عدل)/.test(n)){
      const url=noorStoreChatUrl(text);
      if(!url) return noorStoreChatQuestion("settings_link", {field:"logoUrl",label:"رابط اللوجو"}, ["url"], "ابعت رابط صورة اللوجو الصحيح، وأنا أركّبه في المتجر.");
      return noorStoreChatAction("settings_update", {patch:{logoUrl:url,logo:url}, label:"تعديل لوجو المتجر"}, "تعديل لوجو هذا المتجر من الرابط المرسل.", false);
    }
    if(/(موسيقى|موسيقي|اغنيه|أغنية)/.test(n) && /(رابط|لينك|غير|غيّر|حط|شغل|وقف|اقفل|أقفل)/.test(n)){
      const url=noorStoreChatUrl(text);
      const patch={musicUrl:/(وقف|اقفل|أقفل|شيل)/.test(n)?"":url};
      if(!patch.musicUrl && !/(وقف|اقفل|أقفل|شيل)/.test(n)) return noorStoreChatQuestion("settings_link", {field:"musicUrl",label:"رابط الموسيقى"}, ["url"], "ابعت رابط الموسيقى الصحيح، أو قول وقّف الموسيقى.");
      return noorStoreChatAction("settings_update", {patch,label:patch.musicUrl?"تعديل موسيقى المتجر":"إيقاف موسيقى المتجر"}, (patch.musicUrl?"تعديل":"إيقاف")+" موسيقى هذا المتجر.", false);
    }
    const textSettings=[
      ["chatWelcome",/(رساله الترحيب|رسالة الترحيب|ترحيب الشات|ترحيب الدردشه|ترحيب الدردشة)/,"رسالة ترحيب الشات"],
      ["aboutStory",/(قصه المتجر|قصة المتجر|نبذه المتجر|نبذة المتجر|عن المتجر)/,"نبذة المتجر"],
      ["closedTitle",/(عنوان الاغلاق|عنوان الإغلاق|عنوان القفل)/,"عنوان إغلاق المتجر"]
    ];
    for(const [field,pattern,label] of textSettings){
      if(pattern.test(n) && /(غير|غيّر|اكتب|حط|صلح|اصلح|أصلح|عدل|خلي)/.test(n)){
        const value=noorStoreChatQuoted(text) || noorStoreChatAfter(text,["إلى","الى",label,"اكتب","حط"],[]);
        if(!value || value.length<3) return noorStoreChatQuestion("settings_text", {field,label}, ["value"], "اكتب نص "+label+" الجديد.");
        const patch={}; patch[field]=value;
        return noorStoreChatAction("settings_update", {patch,label:"تعديل "+label}, "تعديل "+label+" في هذا المتجر.", false);
      }
    }
    if(/(الحد الادنى للطلب|الحد الأدنى للطلب|اقل طلب|أقل طلب|حد الطلب)/.test(n) && !/(كود|كوبون)/.test(n)){
      const value=noorStoreChatNumberAfter(text,["الحد الأدنى للطلب","الحد الادنى للطلب","أقل طلب","اقل طلب","الى","إلى"]);
      if(value===null || value===undefined || value<0) return noorStoreChatQuestion("settings_min_order", {}, ["value"], "الحد الأدنى للطلب يبقى كام جنيه؟");
      return noorStoreChatAction("settings_update", {patch:{minOrder:value}, label:"تعديل الحد الأدنى للطلب"}, "الحد الأدنى للطلب في هذا المتجر "+value+" جنيه.", true);
    }
    if(/(مده التوصيل|مدة التوصيل|وقت التوصيل|زمن التوصيل)/.test(n)){
      const value=noorStoreChatNumberAfter(text,["مدة التوصيل","مده التوصيل","وقت التوصيل","زمن التوصيل","الى","إلى"]);
      if(!(value>0)) return noorStoreChatQuestion("settings_delivery_minutes", {}, ["value"], "مدة التوصيل تبقى كام دقيقة؟");
      return noorStoreChatAction("settings_update", {patch:{deliveryMinutes:Math.floor(value)}, label:"تعديل مدة التوصيل"}, "مدة توصيل هذا المتجر "+Math.floor(value)+" دقيقة.", false);
    }


    /* تحكم شامل في كل أقسام المتجر واللوحة */
    const entity=noorStoreChatEntityInfo(text);
    const entityQuery=entity ? noorStoreChatEntityQuery(text,entity) : "";
    const wantsAll=/(كل|جميع|الكل|كله|كلها)/.test(n);
    if(isDelete && /(رقم|الاول|الأول|الاولى|الأولى|الاخير|الأخير|الاخيره|الأخيرة|ده|دي|هذا|هذه|الكل|كلهم)/.test(n) && !entity){
      const nums=noorStoreChatNumbers(text);
      const choice=wantsAll?"all":nums.length?Math.floor(nums[0]):/(الاخير|الأخير|الاخيره|الأخيرة)/.test(n)?"last":1;
      return noorStoreChatAction("entity_delete_context", {choice}, "حذف العنصر المختار من آخر قائمة عرضتها في هذا المتجر.", true);
    }
    if(entity && /(اعرض|وريني|قائمه|قائمة|ابحث|دور|هات|جيب|كام عدد|عدد|مين|ايه اللي عندنا|إيه اللي عندنا)/.test(n) && !/(اعمل|ضيف|انشر|انشئ|أنشئ)/.test(n)){
      return {kind:"entity_list", entity:entity.key, label:entity.label, query:entityQuery};
    }
    if(/(ضيف|اضف|أضف|اعمل|انشئ|أنشئ).*(منطقه شحن|منطقة شحن|منطقه توصيل|منطقة توصيل)/.test(n)){
      const name=noorStoreChatQuoted(text) || noorStoreChatAfter(text,["اسمها","اسمه","منطقة شحن","منطقه شحن","منطقة توصيل","منطقه توصيل"],["رسومها","رسومه","بسعر","بـ","ب"]);
      const fee=noorStoreChatNumberAfter(text,["رسومها","رسومه","رسوم","بسعر","سعرها","سعره"]);
      if(!name || fee===null || fee===undefined || fee<0) return noorStoreChatQuestion("shipping_zone_create", {name:name||"",fee:fee}, ["name","fee"], "اكتب اسم منطقة الشحن ورسومها. مثال: ضيف منطقة شحن طنطا رسومها 80.");
      return noorStoreChatAction("shipping_zone_create", {name,fee}, "إضافة منطقة شحن «"+name+"» برسوم "+fee+" جنيه لهذا المتجر.", true);
    }
    if(/(ضيف|اضف|أضف|اعمل|انشئ|أنشئ)\s+(قسم|تصنيف)(\s|$)/.test(n)){
      const name=noorStoreChatQuoted(text) || noorStoreChatAfter(text,["اسمه","اسم القسم","قسم","تصنيف"],[]);
      if(!name || name.length<2) return noorStoreChatQuestion("category_create", {}, ["name"], "اسم القسم الجديد إيه؟");
      return noorStoreChatAction("category_create", {name}, "إضافة قسم «"+name+"» لهذا المتجر.", false);
    }
    if(/(ضيف|اضف|أضف|اعمل|انشئ|أنشئ)\s+(متجر|محل)(\s|$)/.test(n)){
      const name=noorStoreChatQuoted(text) || noorStoreChatAfter(text,["اسمه","اسم المتجر"],["وصفه","وصف","نبذته","نبذه","نبذة"]) || noorStoreChatAfter(text,["متجر","محل"],["وصفه","وصف","نبذته","نبذه","نبذة"]);
      const description=noorStoreChatAfter(text,["وصفه","وصف","نبذته","نبذه","نبذة"],[]);
      if(!name || name.length<2) return noorStoreChatQuestion("store_create", {}, ["name"], "اسم المتجر الجديد إيه؟");
      return noorStoreChatAction("store_create", {name,description:description||name}, "إنشاء متجر مستقل «"+name+"» وتجهيز واجهته وإعداداته.", true);
    }
    if(entity && entity.key==="giftOrders" && /(اكد دفع|اكد الدفع|أكد دفع|أكد الدفع|تاكيد دفع|تأكيد دفع|تاكيد الدفع|تأكيد الدفع|فعل|فعّل|تفعيل|ارفض|رفض)/.test(n)){
      const operation=/(ارفض|رفض)/.test(n)?"reject":/(فعل|فعّل|تفعيل)/.test(n)?"activate":"confirm_payment";
      return noorStoreChatAction("gift_order_action", {operation,query:entityQuery}, (operation==="activate"?"تفعيل":operation==="reject"?"رفض":"تأكيد دفع")+" طلب بطاقة الهدايا"+(entityQuery?" «"+entityQuery+"»":" الحالي")+" في هذا المتجر.", true);
    }
    if(entity && entity.key==="customers" && /(نقطه|نقطة|نقاط)/.test(n) && /(ضيف|زود|امنح|حط|خصم|اخصم|شيل|خلي|حدد)/.test(n)){
      const amount=noorStoreChatNumberAfter(text,["نقاط","نقطة","نقطه","ضيف","زود","امنح","اخصم","خصم"]);
      if(!(amount>0)) return noorStoreChatQuestion("customer_points", {query:entityQuery}, ["amount"], "كام نقطة واسم العميل أو رقم موبايله؟");
      const mode=/(خلي|حدد|يبقى|تبقى)/.test(n)?"set":/(اخصم|خصم|شيل|قلل)/.test(n)?"debit":"credit";
      return noorStoreChatAction("customer_points", {query:entityQuery,amount,mode}, (mode==="set"?"تحديد نقاط العميل عند ":mode==="debit"?"خصم ":"إضافة ")+amount+" نقطة للعميل"+(entityQuery?" «"+entityQuery+"»":"")+" في هذا المتجر.", true);
    }
    if(entity && entity.key==="customers" && /(رصيد|فلوس)/.test(n) && /(اخصم|خصم|شيل|قلل|خلي رصيده|حدد رصيده|رصيده يبقى|رصيده يبقي)/.test(n)){
      const amount=noorStoreChatNumberAfter(text,["رصيد","اخصم","خصم","خلي رصيده","حدد رصيده"]);
      if(amount===null || amount===undefined || amount<0) return noorStoreChatQuestion("wallet_adjust", {query:entityQuery}, ["amount"], "اكتب مبلغ الرصيد واسم العميل أو رقم موبايله.");
      const mode=/(خلي|حدد|يبقى|يبقي)/.test(n)?"set":"debit";
      return noorStoreChatAction("wallet_adjust", {query:entityQuery,amount,mode}, (mode==="set"?"تحديد رصيد العميل عند ":"خصم ")+amount+" جنيه من العميل"+(entityQuery?" «"+entityQuery+"»":"")+" في هذا المتجر.", true);
    }
    if(/(ابعت|ارسل|أرسل|اكتب).*(رساله|رسالة).*(للعميل|لعميل|عميل)/.test(n)){
      const colonParts=String(text).split(/[:：]/);
      const message=noorStoreChatQuoted(text) || (colonParts.length>1?colonParts.slice(1).join(":").trim():"") || noorStoreChatAfter(text,["بيقول","يقول","نصها","نصه"],[]);
      let query=noorStoreChatPhone(text) || entityQuery;
      if(colonParts.length>1){
        const before=noorStoreChatNorm(colonParts[0]).replace(/^(ابعت|ارسل|أرسل|اكتب)\s+(رساله|رسالة)\s+(للعميل|لعميل|عميل)\s*/,"").trim();
        if(before) query=before;
      }
      if(!query || !message) return noorStoreChatQuestion("customer_message", {query:query||"",message:message||""}, ["query","message"], "اكتب اسم العميل أو موبايله ونص الرسالة بين علامتين أو بعد نقطتين.");
      return noorStoreChatAction("customer_message", {query,message}, "إرسال رسالة للعميل «"+query+"» في هذا المتجر: "+message, true);
    }
    if(/(انشر|ابعت|ارسل|أرسل|اكتب).*(المحادثه العامه|المحادثة العامة|الشات العام)/.test(n) && !isDelete){
      const colonParts=String(text).split(/[:：]/);
      const message=noorStoreChatQuoted(text) || (colonParts.length>1?colonParts.slice(1).join(":").trim():"") || noorStoreChatAfter(text,["بيقول","يقول","نصها","نصه"],[]);
      if(!message) return noorStoreChatQuestion("public_chat_send", {}, ["message"], "اكتب نص الرسالة اللي هتنشرها في المحادثة العامة.");
      return noorStoreChatAction("public_chat_send", {message}, "نشر رسالة باسم الإدارة في المحادثة العامة لهذا المتجر: "+message, true);
    }
    if(/(باي موب|paymob|رابط الدفع|رابط الوركر|worker)/i.test(n) && /(حط|غير|غيّر|صلح|اصلح|أصلح|عدل|رابط)/.test(n)){
      const url=noorStoreChatUrl(text);
      if(!url || !/^https:\/\//i.test(url)) return noorStoreChatQuestion("settings_link", {field:"paymobWorkerUrl",label:"رابط Paymob Worker"}, ["url"], "ابعت رابط Paymob Worker الصحيح ويبدأ بـ https.");
      return noorStoreChatAction("settings_update", {patch:{paymobWorkerUrl:url.replace(/\/$/,"")},label:"تعديل رابط Paymob"}, "تعديل رابط Paymob لهذا المتجر إلى "+url+".", true);
    }
    if(entity && isDelete){
      return noorStoreChatAction("entity_delete", {entity:entity.key,label:entity.label,query:entityQuery,all:wantsAll}, "حذف "+(wantsAll?"كل ":"")+entity.label+(entityQuery?" «"+entityQuery+"»":"")+" من هذا المتجر.", true);
    }
    if(entity && /(غير حاله|غير حالة|خلي حاله|خلي حالة|حاله|حالة|اكد|أكد|فعل|فعّل|وقف|اوقف|أوقف|شغل|احظر|الغي الحظر|إلغي الحظر|فك الحظر|فك|ارفض|وافق|اقبل|الغي|إلغي|كنسل|تم الشحن|تم التسليم|قيد التجهيز)/.test(n)){
      let status=noorStoreChatStatusValue(text);
      if(entity.key==="customers" && /(فك الحظر|الغي الحظر|إلغي الحظر|شيل الحظر)/.test(n)) status="active";
      if(entity.key==="orders" && /(اكد الدفع|أكد الدفع|وصل التحويل|تم الدفع|مدفوع)/.test(n)) status="paid";
      if(status) return noorStoreChatAction("entity_status", {entity:entity.key,label:entity.label,query:entityQuery,status}, "تغيير حالة "+entity.label+(entityQuery?" «"+entityQuery+"»":" الحالي")+" إلى "+status+" في هذا المتجر.", true);
    }
    if(entity && entity.key==="quotes" && /(سعر|سعّر|تسعير|عدل|غير|غيّر|حدد)/.test(n)){
      const price=noorStoreChatNumbers(text).slice(-1)[0];
      if(price>0) return noorStoreChatAction("entity_update", {entity:"quotes",label:entity.label,query:entityQuery,patch:{price,status:"priced"},fields:["تسعير الطلب بـ "+price+" جنيه"]}, "تسعير طلب التسعير"+(entityQuery?" «"+entityQuery+"»":"")+" بـ "+price+" جنيه في هذا المتجر.", true);
    }
    if(entity && /(عدل|غير|غيّر|صلح|اصلح|أصلح|خلي|حدد|سعر|سعّر|تسعير)/.test(n)){
      const patch={}; const labels=[];
      if(entity.key==="shippingZones"){
        const fee=noorStoreChatNumberAfter(text,["رسومها","رسومه","رسوم","سعرها","سعره","الى","إلى"]);
        if(fee!==null && fee!==undefined && /(رسوم|سعر)/.test(n)){patch.fee=fee;labels.push("رسوم الشحن "+fee+" جنيه");}
      }
      if(entity.key==="quotes"){
        const price=noorStoreChatNumberAfter(text,["سعره","بسعر","سعر","قيمته","قيمه","قيمة"]);
        if(price>0){patch.price=price;patch.status="priced";labels.push("تسعير الطلب بـ "+price+" جنيه");}
      }
      if(entity.key==="customers"){
        const note=noorStoreChatAfter(text,["ملحوظه","ملحوظة","ملاحظه","ملاحظة","نوت"],[]);
        if(note){patch.adminNote=note;patch.note=note;labels.push("ملحوظة العميل");}
        const phone=noorStoreChatPhone(text);
        if(phone && /(رقمه|رقم|موبايله|تليفونه)/.test(n)){patch.phone=phone;labels.push("رقم العميل");}
        const email=(text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)||[])[0];
        if(email){patch.email=email;labels.push("بريد العميل");}
      }
      if(entity.key==="orders"){
        const note=noorStoreChatAfter(text,["ملحوظه","ملحوظة","ملاحظه","ملاحظة"],[]);
        if(note){patch.adminNote=note;labels.push("ملحوظة الطلب");}
        const address=noorStoreChatAfter(text,["عنوانه","العنوان","عنوان"],[]);
        if(address){patch.customerAddress=address;patch.address=address;labels.push("عنوان الطلب");}
      }
      if(entity.key==="notifications"){
        const title=noorStoreChatAfter(text,["عنوانه","العنوان"], ["نصه","نصها"]);
        const message=noorStoreChatAfter(text,["نصه","نصها","بيقول","يقول"],[]);
        if(title){patch.title=title;labels.push("عنوان الإشعار");}
        if(message){patch.message=message;labels.push("نص الإشعار");}
      }
      if(entity.key==="stores"){
        const name=noorStoreChatAfter(text,["اسمه الجديد","اسم جديد","سميه","الى","إلى"],[]);
        if(name && /(اسم|سميه)/.test(n)){patch.name=name;labels.push("اسم المتجر");}
        const description=noorStoreChatAfter(text,["وصفه","وصف","نبذته","نبذه","نبذة"],[]);
        if(description){patch.description=description;patch.subtitle=description;labels.push("وصف المتجر");}
      }
      if(Object.keys(patch).length) return noorStoreChatAction("entity_update", {entity:entity.key,label:entity.label,query:entityQuery,patch,fields:labels}, "تعديل "+labels.join(" + ")+" في "+entity.label+(entityQuery?" «"+entityQuery+"»":"")+" بهذا المتجر.", true);
    }

    const devPattern = /(طور|طوّر|عدل|غيّر|غير|صلح|اصلح|أصلح|برمج|كود|ميزه|ميزة|خاصيه|خاصية|زر|صفحه|صفحة|شكل|تصميم|لون|انيميشن|أنيميشن|حركه|حركة|خطأ|مشكله|مشكلة|bug|feature)/;
    if (devPattern.test(n)) {
      const details = text.replace(/^(ضيف|اضف|أضف|اعمل|انشئ|أنشئ|طور|طوّر|عدل|غيّر|غير|صلح|اصلح|أصلح)\s+(ميزه|ميزة|خاصيه|خاصية|كود)?\s*/i, "").trim();
      if (details.length < 8 || /^(جديده|جديد|في المتجر|للمتجر|جديده في المتجر|جديد في المتجر)$/.test(noorStoreChatNorm(details))) {
        return noorStoreChatQuestion("dev_task", {}, ["details"], "تمام، هنفذها لك. اكتب الميزة أو الإصلاح بالتفصيل: هتظهر فين؟ والعميل هيعمل بيها إيه؟");
      }
      const priority = /(عاجل|ضروري|مهم جدا|مهم جدًا|بسرعه|بسرعة)/.test(n) ? "high" : "normal";
      return noorStoreChatAction("dev_task", {title:details.slice(0, 140), details:text, priority}, "إرسال طلب تنفيذ تلقائي لهذا المتجر: " + details, false);
    }
    if (/^(اعمل حاجه|اعمل حاجة|اعمل كذا|نفذ|نفّذ|اشتغل)$/.test(n)) {
      return noorStoreChatQuestion("clarify", {}, ["details"], "أعمل إيه بالظبط؟ اكتب الحاجة نفسها، زي: اعمل كود خصم، ضيف منتج، انشر إعلان، أو ضيف ميزة كذا.");
    }
    return noorStoreChatQuestion("clarify", {original:text}, ["details"], "عشان أنفذ صح، اكتب الحاجة بالتفصيل: إعداد/رابط/لون/قسم/منتج/كوبون/إعلان أنفذه دلوقتي، ولا ميزة وكود أبعتها للتنفيذ التلقائي وأتابعها؟");
  }
  /* NOOR_STORE_CHAT_PURE_END */

  function readLocal(key, fallback){
    try {
      const raw = localStorage.getItem(localKey(key));
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) { return fallback; }
  }
  function writeLocal(key, value){
    try { localStorage.setItem(localKey(key), JSON.stringify(value)); } catch (_) {}
  }
  function loadLocalState(){
    localMessages = Array.isArray(readLocal("noor_admin_store_chat_messages", [])) ? readLocal("noor_admin_store_chat_messages", []) : [];
    localTasks = Array.isArray(readLocal("noor_admin_store_chat_tasks", [])) ? readLocal("noor_admin_store_chat_tasks", []) : [];
    const savedAction = readLocal("noor_admin_store_chat_pending_action", null);
    pendingAction = savedAction && savedAction.expiresAt > Date.now() ? savedAction : null;
    const savedQuestion = readLocal("noor_admin_store_chat_pending_question", null);
    pendingQuestion = savedQuestion && savedQuestion.expiresAt > Date.now() ? savedQuestion : null;
    const savedList = readLocal("noor_admin_store_chat_last_list", null);
    lastEntityList = savedList && Date.now() - (savedList.savedAt || 0) < CONFIRM_TTL_MS ? savedList : null;
  }
  function saveLocalMessages(){ writeLocal("noor_admin_store_chat_messages", localMessages.slice(-120)); }
  function saveLocalTasks(){ writeLocal("noor_admin_store_chat_tasks", localTasks.slice(-120)); }
  function savePending(){
    writeLocal("noor_admin_store_chat_pending_action", pendingAction);
    writeLocal("noor_admin_store_chat_pending_question", pendingQuestion);
  }
  function mergedMessages(){
    const map = new Map();
    localMessages.forEach(m => map.set(String(m.clientId || m.id), m));
    cloudMessages.forEach(m => map.set(String(m.clientId || m.id), m));
    return Array.from(map.values()).sort((a,b) => timeMs(a.createdAtMs || a.createdAt) - timeMs(b.createdAtMs || b.createdAt)).slice(-120);
  }
  function mergedTasks(){
    const map = new Map();
    localTasks.forEach(t => map.set(String(t.clientId || t.id), t));
    cloudTasks.forEach(t => map.set(String(t.clientId || t.id), t));
    return Array.from(map.values()).sort((a,b) => timeMs(b.createdAtMs || b.createdAt) - timeMs(a.createdAtMs || a.createdAt)).slice(0, 120);
  }
  function statusLabel(status){
    return {open:"قيد التنفيذ التلقائي", queued:"قيد التنفيذ التلقائي", in_progress:"قيد التنفيذ التلقائي", done:"تمت", cancelled:"ملغاة"}[String(status || "in_progress")] || "قيد التنفيذ التلقائي";
  }
  function setStatus(text, ok){
    const el = byId("noorStoreChatStatus");
    if (!el) return;
    el.textContent = text;
    el.className = "status " + (ok === false ? "red" : "green");
  }
  function applyAdminChatColor(){
    try{
      const page=byId("page-storechat");
      const color=String((typeof storeSettings!=="undefined"&&storeSettings&&storeSettings.adminChatColor)||"").trim();
      if(page&&/^#[0-9a-f]{6}$/i.test(color)) page.style.setProperty("--noor-admin-chat-color",color);
      else if(page) page.style.removeProperty("--noor-admin-chat-color");
    }catch(_){}
  }
  window.noorApplyAdminChatColor=applyAdminChatColor;
  function renderStoreName(){
    const el = byId("noorStoreChatStoreName");
    if (el) el.textContent = storeName();
  }
  function renderMessages(){
    const host = byId("noorStoreChatMessages");
    if (!host) return;
    const rows = mergedMessages();
    if (!rows.length) {
      host.innerHTML = '<div class="noor-store-chat-msg store">أهلًا بيك في «التحدث مع المتجر» 👋<div style="margin-top:6px">قولّي عايز تعمل إيه في ' + esc(storeName()) + '، زي كود خصم أو بطاقة هدايا أو منتج أو إعلان أو ميزة جديدة.</div></div>';
      return;
    }
    host.innerHTML = rows.map(m => {
      const mine = m.sender === "admin";
      return '<div class="noor-store-chat-msg ' + (mine ? "admin" : "store") + '">' + esc(m.text || "") +
        '<div class="noor-store-chat-meta">' + esc(mine ? (m.senderName || "أنت") : "المتجر") + (dateText(m.createdAtMs || m.createdAt) ? " · " + esc(dateText(m.createdAtMs || m.createdAt)) : "") + (m.localOnly ? " · محفوظة على الجهاز" : "") + '</div></div>';
    }).join("");
    host.scrollTop = host.scrollHeight;
  }
  function renderConfirm(){
    const host = byId("noorStoreChatConfirm");
    if (!host) return;
    if (!pendingAction) { host.innerHTML = ""; return; }
    host.innerHTML = '<div class="noor-store-chat-confirm"><strong>محتاج تأكيدك قبل التنفيذ</strong><div>' + esc(pendingAction.summary || "تنفيذ الإجراء المطلوب") + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:9px"><button type="button" class="btn btn-success btn-sm" data-store-chat-confirm="yes" ' + (busy ? "disabled" : "") + '><i class="fa-solid fa-check"></i> أيوه، نفّذ</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" data-store-chat-confirm="no" ' + (busy ? "disabled" : "") + '>إلغاء</button></div></div>';
  }
  window.noorStoreChatRenderTasks = function(){
    const host = byId("noorStoreChatTasks");
    if (!host) return;
    const filter = byId("noorStoreChatTaskFilter") ? byId("noorStoreChatTaskFilter").value : "open";
    let rows = mergedTasks();
    const openCount = rows.filter(t => ["open","in_progress"].includes(String(t.status || "open"))).length;
    const badge = byId("storeChatTasksBadge");
    if (badge) { badge.textContent = String(openCount); badge.hidden = openCount === 0; }
    if (filter === "open") rows = rows.filter(t => ["open","in_progress"].includes(String(t.status || "open")));
    if (filter === "done") rows = rows.filter(t => String(t.status || "") === "done");
    if (!rows.length) {
      host.innerHTML = '<div class="empty">لا توجد طلبات تنفيذ ' + (filter === "open" ? "جارية" : "") + ' لهذا المتجر.</div>';
      return;
    }
    host.innerHTML = rows.map(t => {
      const status = String(t.status || "open");
      const id = String(t.id || t.clientId || "");
      const buttons = [];
      if (status === "open") buttons.push('<button type="button" class="btn btn-primary btn-sm" data-store-chat-task="' + esc(id) + '" data-store-chat-task-status="in_progress">إعادة إرسال للتنفيذ التلقائي</button>');
      if (t.githubIssueUrl) buttons.push('<a class="btn btn-secondary btn-sm" href="' + esc(t.githubIssueUrl) + '" target="_blank" rel="noopener">متابعة التنفيذ</a>');
      if (status !== "done" && status !== "cancelled") buttons.push('<button type="button" class="btn btn-success btn-sm" data-store-chat-task="' + esc(id) + '" data-store-chat-task-status="done">تعليم كمنتهية</button>');
      if (status === "done" || status === "cancelled") buttons.push('<button type="button" class="btn btn-secondary btn-sm" data-store-chat-task="' + esc(id) + '" data-store-chat-task-status="open">إعادة فتح</button>');
      if (status !== "cancelled") buttons.push('<button type="button" class="btn btn-danger btn-sm" data-store-chat-task="' + esc(id) + '" data-store-chat-task-status="cancelled">إلغاء الطلب</button>');
      return '<article class="noor-store-chat-task"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><strong>' + esc(t.title || "مهمة تطوير") + '</strong><span class="status ' + (status === "done" ? "green" : status === "cancelled" ? "red" : "") + '">' + esc(statusLabel(status)) + '</span></div>' +
        '<div style="white-space:pre-wrap;line-height:1.85;margin-top:6px">' + esc(t.details || "") + '</div>' +
        '<div class="noor-admin-muted" style="margin-top:6px">تنفيذ تلقائي · الأولوية: ' + esc(t.priority === "high" ? "عالية" : "عادية") + (dateText(t.createdAtMs || t.createdAt) ? " · " + esc(dateText(t.createdAtMs || t.createdAt)) : "") + (t.localOnly ? " · محفوظة على الجهاز" : "") + '</div>' +
        '<div class="noor-store-chat-task-actions">' + buttons.join("") + '</div></article>';
    }).join("");
  };
  function renderAll(){
    renderStoreName();
    renderMessages();
    renderConfirm();
    window.noorStoreChatRenderTasks();
    const send = byId("noorStoreChatSend");
    if (send) send.disabled = busy || isInvalidStore();
  }
  async function saveMessage(sender, text, extra){
    const message = Object.assign({
      clientId: makeClientId("msg"),
      sender,
      senderName: sender === "admin" ? userName() : "المتجر",
      text: String(text || "").slice(0, 3000),
      storeId: storeId(),
      storeName: storeName(),
      uid: uid(),
      createdAtMs: Date.now()
    }, extra || {});
    localMessages.push(message);
    saveLocalMessages();
    renderMessages();
    if (isInvalidStore() || !uid()) {
      message.localOnly = true;
      saveLocalMessages();
      renderMessages();
      return message;
    }
    try {
      const ref = await addDoc(collection(db, MESSAGES_COLLECTION), Object.assign({}, message, {createdAt: serverTimestamp()}));
      message.id = ref.id;
      cloudState = "cloud";
      setStatus("متصل وبيحفظ في المتجر", true);
    } catch (error) {
      console.warn("Store chat message save:", error);
      message.localOnly = true;
      cloudState = "local";
      setStatus("الحفظ على الجهاز مؤقتًا", false);
    }
    saveLocalMessages();
    renderMessages();
    return message;
  }
  async function saveTask(action){
    const task = {
      clientId: makeClientId("task"),
      title: String(action.title || "مهمة تطوير").slice(0, 180),
      details: String(action.details || action.title || "").slice(0, 2000),
      priority: action.priority === "high" ? "high" : "normal",
      status: "in_progress",
      executionMode: "auto",
      executionStatus: "queued",
      executionOwner: "development_pipeline",
      source: "admin_store_chat",
      storeId: storeId(),
      storeName: storeName(),
      uid: uid(),
      createdByName: userName(),
      createdAtMs: Date.now(),
      updatedAtMs: Date.now()
    };
    localTasks.push(task);
    saveLocalTasks();
    window.noorStoreChatRenderTasks();
    if (!isInvalidStore() && uid()) {
      try {
        const ref = await addDoc(collection(db, TASKS_COLLECTION), Object.assign({}, task, {createdAt: serverTimestamp(), updatedAt: serverTimestamp()}));
        task.id = ref.id;
      } catch (error) {
        console.warn("Store chat task save:", error);
        task.localOnly = true;
      }
      try {
        const mirror = await addDoc(firestoreCollection(db, "storeRequests"), {
          storeId: storeId(),
          storeName: storeName(),
          uid: uid(),
          name: userName(),
          email: auth && auth.currentUser ? String(auth.currentUser.email || "") : "",
          type: "feature",
          text: task.details,
          status: "open",
          executionMode: "auto",
          executionStatus: "queued",
          executionOwner: "development_pipeline",
          source: "admin_store_chat",
          developmentTaskId: task.id || task.clientId,
          priority: task.priority,
          createdAt: serverTimestamp()
        });
        task.mirrorId = mirror.id;
      } catch (error) {
        console.warn("Store chat task mirror:", error);
      }
    } else {
      task.localOnly = true;
    }
    try {
      const issueTitle = "[تنفيذ تلقائي] " + task.title;
      const issueBody = "طلب من شات التحدث مع المتجر\n\nالمتجر: " + task.storeName + " (" + task.storeId + ")\nالأولوية: " + task.priority + "\n\n" + task.details + "\n\n<!-- noor-admin-store-chat:" + task.clientId + " -->";
      task.githubIssueDraftUrl = "https://github.com/ahmedmohmedaboelezz6-alt/AlNoorStore-App/issues/new?title=" + encodeURIComponent(issueTitle) + "&body=" + encodeURIComponent(issueBody) + "&labels=" + encodeURIComponent("admin-store-chat,auto-execution");
    } catch (_) {}
    saveLocalTasks();
    window.noorStoreChatRenderTasks();
    return task;
  }
  async function updateTaskStatus(id, status, skipConfirm){
    const task = mergedTasks().find(t => String(t.id || t.clientId) === String(id));
    if (!task) return;
    if (status === "cancelled" && !skipConfirm && !confirm("إلغاء مهمة التطوير دي؟")) return;
    task.status = status;
    task.updatedAtMs = Date.now();
    const local = localTasks.find(t => String(t.clientId) === String(task.clientId));
    if (local) Object.assign(local, task);
    else localTasks.push(task);
    saveLocalTasks();
    window.noorStoreChatRenderTasks();
    if (task.id && !task.localOnly && uid()) {
      try {
        await updateDoc(doc(db, TASKS_COLLECTION, task.id), {status, updatedAt: serverTimestamp(), updatedBy: uid()});
      } catch (error) {
        console.warn("Store chat task update:", error);
        toast("اتحدثت المهمة على الجهاز، لكن تعذر تحديثها في Firebase", "error");
      }
    }
    if (task.mirrorId && uid()) {
      try {
        await updateDoc(firestoreDoc(db, "storeRequests", task.mirrorId), {
          status: status === "done" ? "done" : "open",
          executionStatus: status === "done" ? "done" : status === "cancelled" ? "cancelled" : "queued",
          doneAt: status === "done" ? serverTimestamp() : null,
          doneByUid: status === "done" ? uid() : ""
        });
      } catch (error) { console.warn("Store chat task mirror update:", error); }
    }
    await saveMessage("store", "تم تحديث طلب التنفيذ «" + (task.title || "التطوير") + "» إلى: " + statusLabel(status) + ".");
    renderAll();
  }
  function subscribeCloud(){
    if (isInvalidStore()) {
      setStatus("رابط المتجر غير صالح", false);
      renderAll();
      return;
    }
    if (!uid()) {
      setStatus("سجّل الدخول للحفظ والتنفيذ", false);
      renderAll();
      return;
    }
    if (!messagesUnsubscribe) {
      messagesUnsubscribe = onSnapshot(query(collection(db, MESSAGES_COLLECTION), orderBy("createdAt", "desc"), limit(100)), snap => {
        cloudMessages = snap.docs.map(d => Object.assign({id:d.id}, d.data())).reverse();
        cloudState = "cloud";
        setStatus("متصل وبيحفظ في المتجر", true);
        renderMessages();
      }, error => {
        console.warn("Store chat messages subscribe:", error);
        messagesUnsubscribe = null;
        cloudState = "local";
        setStatus("الحفظ على الجهاز مؤقتًا", false);
        renderMessages();
      });
    }
    if (!tasksUnsubscribe) {
      tasksUnsubscribe = onSnapshot(query(collection(db, TASKS_COLLECTION), orderBy("createdAt", "desc"), limit(100)), snap => {
        cloudTasks = snap.docs.map(d => Object.assign({id:d.id}, d.data()));
        window.noorStoreChatRenderTasks();
      }, error => {
        console.warn("Store chat tasks subscribe:", error);
        tasksUnsubscribe = null;
        window.noorStoreChatRenderTasks();
      });
    }
  }
  window.noorStoreChatRefresh = function(){
    loadLocalState();
    if (messagesUnsubscribe) { try { messagesUnsubscribe(); } catch (_) {} messagesUnsubscribe = null; }
    if (tasksUnsubscribe) { try { tasksUnsubscribe(); } catch (_) {} tasksUnsubscribe = null; }
    subscribeCloud();
    renderAll();
    toast("تم تحديث شات المتجر وطلبات التنفيذ");
  };

  async function loadCollectionRows(name, max){
    const snap = await getDocs(query(collection(db, name), limit(max || 500)));
    return snap.docs.map(d => Object.assign({id:d.id}, d.data()));
  }
  function matchRows(rows, queryText, fields){
    const q = noorStoreChatNorm(queryText);
    if (!q) return [];
    const exact = rows.filter(row => fields.some(field => noorStoreChatNorm(row[field]) === q));
    if (exact.length) return exact;
    return rows.filter(row => fields.some(field => {
      const value = noorStoreChatNorm(row[field]);
      return value && (value.includes(q) || q.includes(value));
    }));
  }
  const ENTITY_DEFS = {
    products:{label:"المنتجات",collection:"products",fields:["name","category","badge","description","id"],title:r=>r.name||"منتج",detail:r=>(r.category||"عام")+" · "+moneyText(r.price||0)+" · مخزون "+(r.stock??0)+(r.hidden||r.active===false?" · مخفي":"")},
    categories:{label:"الأقسام",fields:["name","id"],title:r=>r.name||"قسم",detail:r=>(r.count||0)+" منتج"+(r.hidden?" · مخفي":"")},
    orders:{label:"الطلبات",collection:"orders",fields:["id","customerName","customerPhone","phone","status","paymentStatus","customerAddress","address"],title:r=>"طلب "+(r.customerName||r.id),detail:r=>moneyText(r.total||0)+" · "+(r.status||"new")+" · "+(r.customerPhone||r.phone||"")},
    customers:{label:"العملاء",collection:"customers",fields:["name","customerName","displayName","phone","customerPhone","mobile","email","id"],title:r=>r.name||r.customerName||r.displayName||"عميل",detail:r=>(r.phone||r.customerPhone||r.mobile||"")+" · رصيد "+moneyText(r.walletBalance||0)+" · نقاط "+(r.points||r.loyaltyPoints||0)+(r.blocked?" · محظور":"")},
    coupons:{label:"أكواد الخصم",collection:"coupons",fields:["code","id","type"],title:r=>r.code||"كود خصم",detail:r=>(r.type==="percent"?(r.value||0)+"%":moneyText(r.value||0))+(r.active===false?" · متوقف":" · شغال")},
    giftOffers:{label:"بطاقات الهدايا",fields:["title","id"],title:r=>r.title||"بطاقة هدايا",detail:r=>"قيمتها "+moneyText(r.value||0)+" · سعرها "+moneyText(r.price||0)+(r.active===false?" · متوقفة":" · منشورة")},
    giftOrders:{label:"طلبات بطاقات الهدايا",collection:"giftCardOrders",fields:["id","offerTitle","customerName","customerPhone","customerEmail","status","giftCardCode"],title:r=>(r.offerTitle||"بطاقة هدايا")+" — "+(r.customerName||"عميل"),detail:r=>(r.status||"pending_payment")+" · قيمتها "+moneyText(r.value||0)+" · سعرها "+moneyText(r.price||0)+" · "+(r.customerPhone||"")},
    shippingZones:{label:"مناطق الشحن",collection:"shippingZones",fields:["name","id"],title:r=>r.name||"منطقة شحن",detail:r=>"رسوم "+moneyText(r.fee||0)+(r.active===false?" · متوقفة":" · شغالة")},
    reservations:{label:"الحجوزات",collection:"reservations",fields:["id","customerName","name","phone","customerPhone","productName","status"],title:r=>"حجز "+(r.customerName||r.name||r.productName||r.id),detail:r=>(r.status||"new")+" · "+(r.productName||"")+" · "+(r.phone||r.customerPhone||"")},
    quotes:{label:"طلبات التسعير",collection:"quoteRequests",fields:["id","customerName","name","phone","customerPhone","status","note","description"],title:r=>"تسعير "+(r.customerName||r.name||r.id),detail:r=>(r.status||"new")+(r.price?" · "+moneyText(r.price):"")+" · "+(r.phone||r.customerPhone||"")},
    installmentRequests:{label:"طلبات التقسيط",collection:"installmentRequests",fields:["id","customerName","name","phone","customerPhone","status"],title:r=>"تقسيط "+(r.customerName||r.name||r.id),detail:r=>(r.status||"pending")+" · "+moneyText(r.amount||r.total||0)},
    installmentAccounts:{label:"حسابات التقسيط",collection:"installmentAccounts",fields:["id","customerName","name","orderId","status"],title:r=>"حساب تقسيط "+(r.customerName||r.name||r.id),detail:r=>(r.status||"active")+" · المتبقي "+moneyText(r.remainingAmount??Math.max(0,(Number(r.total)||0)-(Number(r.paidAmount)||0)))},
    loyalty:{label:"طلبات النقاط",collection:"loyaltyRequests",fields:["id","customerName","name","phone","status","type"],title:r=>"نقاط "+(r.customerName||r.name||r.id),detail:r=>(r.status||"pending")+" · "+(r.points||r.amount||0)+" نقطة"},
    notifications:{label:"الإشعارات",collection:"notifications",fields:["id","title","message","type","target"],title:r=>r.title||"إشعار",detail:r=>String(r.message||"").slice(0,90)},
    publicChat:{label:"المحادثة العامة",collection:"publicChatMessages",fields:["id","senderName","customerName","name","text","message"],title:r=>(r.senderName||r.customerName||r.name||"عضو")+": "+String(r.text||r.message||"رسالة").slice(0,70),detail:r=>dateText(r.createdAtMs||r.createdAt)},
    tasks:{label:"طلبات التنفيذ",fields:["id","clientId","title","details","status"],title:r=>r.title||"طلب تنفيذ",detail:r=>statusLabel(r.status)},
    stores:{label:"المتاجر",fields:["id","name","subtitle","description","status"],title:r=>r.name||"متجر",detail:r=>(r.active===false||r.status==="inactive"?"متوقف":"نشط")+" · "+(r.subtitle||r.description||"")},
    ads:{label:"الإعلانات والبانرات",fields:["id","title","message","sourceLabel"],title:r=>r.title||"إعلان",detail:r=>(r.sourceLabel||"إعلان")+(r.message?" · "+String(r.message).slice(0,80):"")+(r.active===false?" · متوقف":"")}
  };
  let lastEntityList = null;
  function saveLastEntityList(value){
    lastEntityList=value;
    writeLocal("noor_admin_store_chat_last_list", value);
  }
  function loadLastEntityList(){
    if(lastEntityList) return lastEntityList;
    const saved=readLocal("noor_admin_store_chat_last_list", null);
    if(saved && Date.now()-(saved.savedAt||0)<CONFIRM_TTL_MS) lastEntityList=saved;
    return lastEntityList;
  }
  async function loadPromoItems(){
    const items=[];
    let adsRows=[];
    try{ adsRows=Array.isArray(ads)&&ads.length?ads:await loadCollectionRows("ads",500); }catch(_){ adsRows=Array.isArray(ads)?ads:[]; }
    adsRows.filter(r=>r && r.deleted!==true).forEach(r=>items.push(Object.assign({},r,{promoSource:"ads",sourceLabel:"إعلان في قسم الإعلانات"})));
    let settings={};
    try{ const snap=await getDoc(doc(db,"settings","store")); settings=snap.exists()?snap.data():{}; }catch(_){}
    const hasBanner=Object.prototype.hasOwnProperty.call(settings,"bannerImage");
    const bannerValue=hasBanner?settings.bannerImage:(storeId()==="main"?"ad-square-1080.jpg":"");
    if(bannerValue) items.push({id:"__banner__",title:"بانر المتجر الرئيسي",message:"صورة البانر الظاهرة في واجهة المتجر",promoSource:"banner",sourceLabel:"بانر الواجهة",active:true});
    ["announcement","announcementText","promoText","topBarText","marqueeText","bannerText","offerText"].forEach(field=>{
      const value=String(settings[field]||"").trim();
      if(value) items.push({id:"__settings_"+field+"__",title:value.slice(0,80),message:value,promoSource:"settings_text",settingsField:field,sourceLabel:"نص ترويجي في إعدادات المتجر",active:true});
    });
    try{
      const rows=await loadCollectionRows("notifications",500);
      rows.filter(r=>{
        const type=noorStoreChatNorm(r.type||"");
        return r.target==="announcement" || r.targetType==="announcement" || /(announcement|promo|advert|offer|اعلان|عرض)/.test(type);
      }).forEach(r=>items.push(Object.assign({},r,{promoSource:"notification",sourceLabel:"إشعار ترويجي"})));
    }catch(_){}
    return items;
  }
  async function loadEntityRows(entityKey){
    if(entityKey==="ads") return loadPromoItems();
    if(entityKey==="giftOffers"){
      const snap=await getDoc(doc(db,"settings","store"));
      const offers=snap.exists()&&Array.isArray(snap.data().giftCardOffers)?snap.data().giftCardOffers:[];
      return offers.map((o,i)=>Object.assign({id:o.id||("gift_offer_"+i),offerIndex:i},o));
    }
    if(entityKey==="categories"){
      const [productRows,settingsSnap]=await Promise.all([loadCollectionRows("products",1000),getDoc(doc(db,"settings","store")).catch(()=>null)]);
      const settings=settingsSnap&&settingsSnap.exists()?settingsSnap.data():{};
      const counts=new Map();
      productRows.forEach(p=>{const name=String(p.category||"عام").trim()||"عام";counts.set(name,(counts.get(name)||0)+1);});
      (Array.isArray(settings.categoryOrder)?settings.categoryOrder:[]).forEach(name=>{if(name&&!counts.has(String(name)))counts.set(String(name),0);});
      const hidden=new Set(Array.isArray(settings.hiddenCategories)?settings.hiddenCategories:[]);
      return Array.from(counts.entries()).map(([name,count])=>({id:name,name,count,hidden:hidden.has(name)}));
    }
    if(entityKey==="tasks") return mergedTasks();
    if(entityKey==="stores"){
      if(storeId()!=="main") throw new Error("إدارة كل المتاجر متاحة من لوحة المتجر الرئيسي فقط، عشان ما نخلطش بيانات متجر بمتجر تاني.");
      const snap=await getDocs(query(firestoreCollection(db,"stores"),limit(500)));
      return snap.docs.map(d=>Object.assign({id:d.id},d.data()));
    }
    const def=ENTITY_DEFS[entityKey];
    if(!def||!def.collection) throw new Error("القسم ده مش معروف في لوحة المتجر.");
    let rows=await loadCollectionRows(def.collection,1000);
    if(entityKey==="publicChat") rows=rows.filter(r=>r.deleted!==true);
    return rows.sort((a,b)=>timeMs(b.createdAtMs||b.createdAt||b.updatedAt)-timeMs(a.createdAtMs||a.createdAt||a.updatedAt));
  }
  function filterEntityRows(rows,entityKey,queryText){
    const q=String(queryText||"").trim();
    if(!q) return rows;
    const def=ENTITY_DEFS[entityKey]||{fields:["name","title","id"]};
    const phone=noorStoreChatPhone(q);
    if(phone){
      const wanted=noorStoreChatNormalizeDigits(phone).replace(/\D/g,"").replace(/^20/,"").replace(/^0/,"");
      const byPhone=rows.filter(r=>["phone","customerPhone","mobile"].some(f=>{
        const value=noorStoreChatNormalizeDigits(r[f]||"").replace(/\D/g,"").replace(/^20/,"").replace(/^0/,"");
        return value&&value===wanted;
      }));
      if(byPhone.length) return byPhone;
    }
    return matchRows(rows,q,def.fields||["name","title","id"]);
  }
  function entityRowLabel(entityKey,row){
    const def=ENTITY_DEFS[entityKey]||{};
    try{return String(def.title?def.title(row):(row.name||row.title||row.id||"عنصر"));}catch(_){return String(row.name||row.title||row.id||"عنصر");}
  }
  function entityRowDetail(entityKey,row){
    const def=ENTITY_DEFS[entityKey]||{};
    try{return String(def.detail?def.detail(row):"");}catch(_){return "";}
  }
  function serializeEntityRow(entityKey,row){
    return {id:String(row.id||row.clientId||""),label:entityRowLabel(entityKey,row),promoSource:row.promoSource||"",settingsField:row.settingsField||"",offerIndex:row.offerIndex};
  }
  function choiceQuestion(kind,data,candidates,prompt){
    const error=new Error(prompt);
    error.question={kind:"question",questionKind:kind,data:Object.assign({},data,{candidates}),missing:["choice"],prompt};
    return error;
  }
  async function resolveEntityAction(action){
    const entityKey=action.entity;
    const def=ENTITY_DEFS[entityKey];
    if(!def) throw new Error("القسم ده مش معروف في لوحة المتجر.");
    if(Array.isArray(action.selectedRows)&&action.selectedRows.length) return action;
    const rows=await loadEntityRows(entityKey);
    const matches=filterEntityRows(rows,entityKey,action.query||"");
    if(!matches.length){
      throw new Error("راجعت "+def.label+" في "+storeName()+" ومفيش عنصر مطابق"+(action.query?" لـ «"+action.query+"»":"")+" دلوقتي، فما نفذتش حاجة.");
    }
    if(action.all){
      action.selectedRows=matches.map(r=>serializeEntityRow(entityKey,r));
      action.selectedCount=matches.length;
      return action;
    }
    if(matches.length>1){
      const candidates=matches.slice(0,12).map(r=>serializeEntityRow(entityKey,r));
      const list=matches.slice(0,12).map((r,i)=>(i+1)+". "+entityRowLabel(entityKey,r)+(entityRowDetail(entityKey,r)?" — "+entityRowDetail(entityKey,r):"")).join("\n");
      saveLastEntityList({entity:entityKey,label:def.label,candidates,savedAt:Date.now()});
      throw choiceQuestion("entity_choice",{action},candidates,"لقيت "+matches.length+" في "+def.label+". اختار الرقم أو قول «الكل»:\n"+list);
    }
    action.selectedRows=[serializeEntityRow(entityKey,matches[0])];
    action.selectedCount=1;
    action.selectedLabel=entityRowLabel(entityKey,matches[0]);
    return action;
  }
  async function resolvePromoAction(action){
    if(Array.isArray(action.selectedRows)&&action.selectedRows.length) return action;
    const rows=await loadPromoItems();
    const matches=filterEntityRows(rows,"ads",action.title||"");
    if(!matches.length){
      throw new Error("راجعت كل مصادر الإعلانات في "+storeName()+": قسم الإعلانات، بانر الواجهة، النصوص الترويجية، والإشعارات الترويجية. مفيش إعلان أو بانر موجود دلوقتي أصلًا، فمفيش حاجة تتحذف.");
    }
    if(action.all){
      action.selectedRows=matches.map(r=>serializeEntityRow("ads",r));
      action.selectedCount=matches.length;
      return action;
    }
    if(matches.length>1){
      const candidates=matches.slice(0,12).map(r=>serializeEntityRow("ads",r));
      const list=matches.slice(0,12).map((r,i)=>(i+1)+". "+entityRowLabel("ads",r)+" — "+entityRowDetail("ads",r)).join("\n");
      saveLastEntityList({entity:"ads",label:"الإعلانات والبانرات",candidates,savedAt:Date.now()});
      throw choiceQuestion("promo_choice",{action},candidates,"لقيت "+matches.length+" إعلان/بانر في "+storeName()+". اختار الرقم اللي أحذفه أو قول «الكل»:\n"+list);
    }
    action.selectedRows=[serializeEntityRow("ads",matches[0])];
    action.selectedCount=1;
    action.selectedLabel=entityRowLabel("ads",matches[0]);
    return action;
  }
  async function deletePromoRow(row){
    if(row.promoSource==="banner"){
      await setDoc(doc(db,"settings","store"),{bannerImage:"",updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"},{merge:true});
      try{noorBannerValue="";if(typeof noorRenderBannerPanel==="function")noorRenderBannerPanel();}catch(_){}
      return;
    }
    if(row.promoSource==="settings_text"){
      const patch={updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"};
      patch[row.settingsField]="";
      await setDoc(doc(db,"settings","store"),patch,{merge:true});
      return;
    }
    if(row.promoSource==="notification"){
      await deleteDoc(doc(db,"notifications",row.id));
      return;
    }
    await deleteDoc(doc(db,"ads",row.id));
  }
  async function deleteEntityRow(entityKey,row){
    if(entityKey==="ads") return deletePromoRow(row);
    if(entityKey==="giftOffers"){
      const settingsRef=doc(db,"settings","store");
      const snap=await getDoc(settingsRef);
      let offers=snap.exists()&&Array.isArray(snap.data().giftCardOffers)?snap.data().giftCardOffers.slice():[];
      offers=offers.filter((o,i)=>String(o.id||("gift_offer_"+i))!==String(row.id));
      await setDoc(settingsRef,{giftCardOffers:offers,updatedAt:serverTimestamp(),updatedBy:uid()},{merge:true});
      try{if(typeof noorLoadGiftOffers==="function")await noorLoadGiftOffers();}catch(_){}
      return;
    }
    if(entityKey==="categories"){
      const productsRows=await loadCollectionRows("products",1000);
      const inCategory=productsRows.filter(p=>noorStoreChatNorm(p.category||"عام")===noorStoreChatNorm(row.id));
      if(inCategory.length) throw new Error("قسم «"+row.label+"» فيه "+inCategory.length+" منتج، فما حذفتوش عشان المنتجات ما تضيعش. انقل منتجاته لقسم تاني الأول أو قول اخفي القسم.");
      const settingsRef=doc(db,"settings","store");
      const snap=await getDoc(settingsRef);
      const data=snap.exists()?snap.data():{};
      await setDoc(settingsRef,{
        categoryOrder:(Array.isArray(data.categoryOrder)?data.categoryOrder:[]).filter(x=>noorStoreChatNorm(x)!==noorStoreChatNorm(row.id)),
        hiddenCategories:(Array.isArray(data.hiddenCategories)?data.hiddenCategories:[]).filter(x=>noorStoreChatNorm(x)!==noorStoreChatNorm(row.id)),
        updatedAt:serverTimestamp(),updatedBy:uid()
      },{merge:true});
      return;
    }
    if(entityKey==="tasks"){
      await updateTaskStatus(row.id,"cancelled",true);
      return;
    }
    if(entityKey==="stores"){
      if(storeId()!=="main") throw new Error("حذف المتاجر متاح من لوحة المتجر الرئيسي فقط.");
      await deleteDoc(firestoreDoc(db,"stores",row.id));
      return;
    }
    if(entityKey==="coupons"){
      const snap=await getDoc(doc(db,"coupons",row.id));
      const coupon=snap.exists()?Object.assign({id:row.id},snap.data()):null;
      await deleteDoc(doc(db,"coupons",row.id));
      try{if(coupon&&typeof noorUnmirrorCoupon==="function")await noorUnmirrorCoupon(coupon);}catch(_){}
      return;
    }
    if(entityKey==="orders"){
      const refundResult=await window.noorSetOrderStatusWithRefund(row.id,"cancelled",{source:"admin_store_chat_delete",confirmed:true});
      if(refundResult.needsCustomer) throw new Error("الطلب ده مدفوع برصيد/بطاقة هدايا ومفيش حساب عميل نرجّع له "+moneyText(refundResult.amount)+"، فما حذفتوش عشان الفلوس ما تضيعش.");
      await deleteDoc(doc(db,"orders",row.id));
      try{await deleteDoc(doc(db,"orderStatus",row.id));}catch(_){}
      return;
    }
    if(entityKey==="publicChat"){
      await noorAdminHardOrSoftDelete(doc(db,"publicChatMessages",row.id),"admin");
      return;
    }
    const def=ENTITY_DEFS[entityKey];
    await deleteDoc(doc(db,def.collection,row.id));
  }
  async function resolveProduct(action){
    let rows = Array.isArray(products) && products.length ? products : await loadCollectionRows("products", 500);
    const matches = matchRows(rows, action.name, ["name"]);
    if (!matches.length) throw new Error("مش لاقي منتج باسم «" + action.name + "» في هذا المتجر. اكتب اسمه بالظبط زي ما هو في المنتجات.");
    if (matches.length > 1) {
      const list = matches.slice(0, 8).map((p,i) => (i + 1) + ". " + (p.name || "منتج") + " — " + moneyText(p.price || 0)).join("\n");
      const error = new Error("لقيت أكتر من منتج قريب من الاسم. اختار الرقم:\n" + list);
      error.question = {kind:"question", questionKind:"product_choice", data:{action, candidates:matches.slice(0,8).map(p => ({id:p.id, name:p.name || ""}))}, missing:["choice"], prompt:error.message};
      throw error;
    }
    return matches[0];
  }
  async function resolveCustomer(action){
    const rows = await loadCollectionRows("customers", 500);
    let matches = [];
    if (action.phone) {
      const wanted = noorStoreChatNormalizeDigits(action.phone).replace(/\D/g, "").replace(/^20/, "").replace(/^0/, "");
      matches = rows.filter(c => {
        const phone = noorStoreChatNormalizeDigits(c.phone || c.customerPhone || c.mobile || "").replace(/\D/g, "").replace(/^20/, "").replace(/^0/, "");
        return phone && phone === wanted;
      });
    }
    if (!matches.length && action.customerName) matches = matchRows(rows, action.customerName, ["name","customerName","displayName"]);
    if (!matches.length) throw new Error("مش لاقي العميل ده في هذا المتجر. اكتب رقم موبايله بالظبط.");
    if (matches.length > 1) throw new Error("لقيت أكتر من عميل بنفس الاسم. اكتب رقم موبايل العميل بالظبط عشان ما أضيفش الرصيد لحد غلط.");
    return matches[0];
  }
  async function prepareAction(action){
    if (action.type === "delete_ad" || action.type === "ad_update") {
      return resolvePromoAction(action);
    }
    if (["entity_delete","entity_status","entity_update"].includes(action.type)) {
      return resolveEntityAction(action);
    }
    if (action.type === "entity_delete_context") {
      const last=loadLastEntityList();
      if(!last||!Array.isArray(last.candidates)||!last.candidates.length) throw new Error("اعرض القائمة الأول، وبعدين قول احذف رقم كام.");
      const selected=action.choice==="all"?last.candidates:action.choice==="last"?[last.candidates[last.candidates.length-1]]:[last.candidates[Math.max(0,Number(action.choice||1)-1)]];
      if(!selected[0]) throw new Error("الرقم ده مش موجود في آخر قائمة عرضتها.");
      return {type:"entity_delete",entity:last.entity,label:last.label,query:"",all:action.choice==="all",selectedRows:selected,selectedCount:selected.length,selectedLabel:selected[0].label};
    }
    if (["gift_order_action","customer_points","wallet_adjust","customer_message"].includes(action.type)) {
      const entityKey=action.type==="gift_order_action"?"giftOrders":"customers";
      const probe={type:"entity_status",entity:entityKey,label:ENTITY_DEFS[entityKey].label,query:action.query||"",all:false};
      const resolved=await resolveEntityAction(probe);
      action.selectedRows=resolved.selectedRows;
      action.selectedLabel=resolved.selectedLabel;
      if(entityKey==="customers") action.customerId=resolved.selectedRows[0].id;
      return action;
    }
    if (action.type === "product_update" || action.type === "delete_product") {
      const product = await resolveProduct(action);
      action.productId = product.id;
      action.productName = product.name || action.name;
    }
    if (action.type === "wallet_credit") {
      const customer = await resolveCustomer(action);
      action.customerId = customer.id;
      action.customerName = customer.name || customer.customerName || action.customerName || action.phone;
    }
    if (action.type === "products_bulk") {
      const rows=await loadCollectionRows("products",1000);
      const matched=action.scope==="category" ? rows.filter(p=>noorStoreChatNorm(p.category||"عام")===noorStoreChatNorm(action.category)) : rows;
      if(!matched.length) throw new Error(action.scope==="category" ? "راجعت منتجات هذا المتجر ومفيش منتجات في قسم «"+action.category+"»، فما نفذتش حاجة." : "مفيش منتجات في هذا المتجر دلوقتي، فما نفذتش حاجة.");
      action.matchedCount=matched.length;
      return action;
    }
    if (action.type === "frequent_reward") {
      const [orderRows, customerRows] = await Promise.all([loadCollectionRows("orders", 1000), loadCollectionRows("customers", 1000)]);
      const stats = new Map();
      orderRows.forEach(order => {
        if (!order.customerId || ["cancelled","canceled","rejected","returned"].includes(String(order.status || ""))) return;
        const current = stats.get(order.customerId) || {orders:0, spend:0};
        current.orders++;
        current.spend += Math.max(0, Number(order.total) || 0);
        stats.set(order.customerId, current);
      });
      const eligible = customerRows.filter(customer => {
        const stat = stats.get(customer.id);
        return stat && (stat.orders >= action.minOrders || (action.minSpend > 0 && stat.spend >= action.minSpend));
      });
      action.eligibleCustomerIds = eligible.map(c => c.id);
      action.eligibleCount = eligible.length;
      action.totalReward = Math.round(eligible.length * Number(action.reward || 0) * 100) / 100;
    }
    return action;
  }
  function actionSummary(action, fallback){
    if (action.type === "frequent_reward") {
      return "منح " + moneyText(action.reward) + " رصيد لعدد " + (action.eligibleCount || 0) + " عميل مستحق، بإجمالي " + moneyText(action.totalReward || 0) + " في هذا المتجر.";
    }
    if (action.type === "wallet_credit") return "إضافة " + moneyText(action.amount) + " لرصيد العميل «" + (action.customerName || action.phone) + "» في هذا المتجر.";
    if (action.type === "product_update") return (action.label || "تعديل المنتج") + " للمنتج «" + (action.productName || action.name) + "» في هذا المتجر.";
    if (action.type === "delete_product") return "حذف المنتج «" + (action.productName || action.name) + "» نهائيًا من هذا المتجر.";
    if (action.type === "delete_ad") return "حذف " + (action.selectedCount || 1) + " إعلان/بانر من " + storeName() + (action.selectedLabel ? ": «" + action.selectedLabel + "»" : "") + ".";
    if (action.type === "entity_delete") return "حذف " + (action.selectedCount || 1) + " من " + (action.label || "العناصر") + (action.selectedLabel ? ": «" + action.selectedLabel + "»" : "") + " من " + storeName() + ".";
    if (action.type === "entity_status") return "تغيير حالة " + (action.label || "العنصر") + (action.selectedLabel ? " «" + action.selectedLabel + "»" : "") + " إلى " + action.status + " في " + storeName() + ".";
    if (action.type === "entity_update") return "تعديل " + ((action.fields || []).join(" + ") || action.label || "العنصر") + (action.selectedLabel ? " في «" + action.selectedLabel + "»" : "") + " بهذا المتجر.";
    if (action.type === "gift_order_action") return (action.operation === "activate" ? "تفعيل" : action.operation === "reject" ? "رفض" : "تأكيد دفع") + " طلب بطاقة الهدايا" + (action.selectedLabel ? " «" + action.selectedLabel + "»" : "") + " في " + storeName() + ".";
    if (action.type === "products_bulk") return (action.label || "تعديل جماعي") + " على " + (action.matchedCount || 0) + " منتج" + (action.scope==="category" ? " في قسم «"+action.category+"»" : "") + " في " + storeName() + ".";
    if (action.type === "ui_visibility") return (action.visible?"إظهار":"إخفاء") + " " + (action.label||"عنصر الواجهة") + " في " + storeName() + ".";
    if (action.type === "payment_toggle") return (action.enabled?"تشغيل":"إيقاف") + " " + (action.label||"وسيلة الدفع") + " في " + storeName() + ".";
    return fallback || "تنفيذ الإجراء المطلوب في هذا المتجر.";
  }
  async function executeAction(action){
    if (isInvalidStore()) throw new Error("رابط لوحة المتجر غير صالح، فمش هنفذ أي حاجة عشان ما تروحش لمتجر غلط.");
    if (!uid()) throw new Error("سجّل الدخول بحساب إدارة المتجر الأول، وبعدين ابعت الأمر تاني.");
    action = await prepareAction(action);
    if (action.type === "dev_task") {
      const task = await saveTask(action);
      return "تمام، بعتّها للتنفيذ التلقائي وهي دلوقتي «قيد التنفيذ»" + (task.localOnly ? " ومحفوظة على الجهاز مؤقتًا لحد ما قواعد Firebase تسمح بإرسالها" : "") + ": " + task.title + "\nدي مش مهمة عليك. هتابع حالتها في طلبات التنفيذ جنب الشات، ولما تخلص وتتنشر هتظهر تمت. لسه ما ادّعيش إن الكود اتعدّل قبل ما التنفيذ يخلص فعلًا.";
    }
    if (action.type === "settings_update") {
      await setDoc(doc(db, "settings", "store"), Object.assign({}, action.patch, {updatedAt: serverTimestamp(), updatedBy: uid(), updatedFrom: "admin_store_chat"}), {merge:true});
      try { if (typeof storeSettings !== "undefined") Object.assign(storeSettings, action.patch); } catch (_) {}
      try { if (typeof window.noorMirrorStoreSettings === "function") await window.noorMirrorStoreSettings(action.patch); } catch (_) {}
      if (storeId() !== "main" && (action.patch.name || action.patch.subtitle)) {
        const tenantPatch = {};
        if (action.patch.name) tenantPatch.name = action.patch.name;
        if (action.patch.subtitle) { tenantPatch.subtitle = action.patch.subtitle; tenantPatch.description = action.patch.subtitle; }
        tenantPatch.updatedAt = serverTimestamp();
        await setDoc(firestoreDoc(db, "stores", storeId()), tenantPatch, {merge:true});
        if (window.__activeManagedStoreData) Object.assign(window.__activeManagedStoreData, tenantPatch);
      }
      try { if (typeof window.loadStoreSettings === "function") await window.loadStoreSettings(); } catch (_) {}
      try{ applyAdminChatColor(); }catch(_){}
      renderStoreName();
      return "تم ✅ " + (action.label || "تعديل إعدادات المتجر") + " في " + storeName() + ".";
    }

    if (action.type === "ui_visibility" || action.type === "payment_toggle") {
      const settingsRef=doc(db,"settings","store");
      const snap=await getDoc(settingsRef);
      const data=snap.exists()?snap.data():{};
      const patch={updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"};
      if(action.type==="ui_visibility"){
        const uiVisibility=Object.assign({}, data.uiVisibility&&typeof data.uiVisibility==="object"?data.uiVisibility:{});
        uiVisibility[action.key]=!!action.visible;
        patch.uiVisibility=uiVisibility;
      }else{
        const paymentMethods=Object.assign({}, data.paymentMethods&&typeof data.paymentMethods==="object"?data.paymentMethods:{});
        paymentMethods[action.key]=!!action.enabled;
        patch.paymentMethods=paymentMethods;
      }
      await setDoc(settingsRef,patch,{merge:true});
      try{ if(typeof storeSettings!=="undefined") Object.assign(storeSettings,patch); }catch(_){}
      try{ if(typeof window.noorMirrorStoreSettings==="function") await window.noorMirrorStoreSettings(patch); }catch(_){}
      try{ if(typeof window.loadStoreSettings==="function") await window.loadStoreSettings(); }catch(_){}
      return action.type==="ui_visibility"
        ? "تم "+(action.visible?"إظهار":"إخفاء")+" "+(action.label||"عنصر الواجهة")+" في واجهة "+storeName()+"."
        : "تم "+(action.enabled?"تشغيل":"إيقاف")+" "+(action.label||"وسيلة الدفع")+" في "+storeName()+".";
    }
    if (action.type === "products_bulk") {
      const rows=await loadCollectionRows("products",1000);
      const matched=action.scope==="category" ? rows.filter(p=>noorStoreChatNorm(p.category||"عام")===noorStoreChatNorm(action.category)) : rows;
      if(!matched.length) throw new Error("مفيش منتجات مطابقة في هذا المتجر، فما نفذتش حاجة.");
      const ops=action.ops||{};
      const round2=v=>Math.round(Number(v||0)*100)/100;
      for(let start=0; start<matched.length; start+=400){
        const batch=writeBatch(db);
        matched.slice(start,start+400).forEach(product=>{
          const patch={updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"};
          const price=Math.max(0,Number(product.price)||0);
          if(ops.discountPercent!==undefined){
            const next=Math.max(0.01,round2(price*(1-Number(ops.discountPercent)/100)));
            patch.oldPrice=Math.max(Number(product.oldPrice)||0,price);
            patch.price=next;
          }else if(ops.pricePercent!==undefined){
            patch.price=Math.max(0.01,round2(price*(1+Number(ops.pricePercent)/100)));
          }else if(ops.priceDelta!==undefined){
            patch.price=Math.max(0.01,round2(price+Number(ops.priceDelta)));
          }
          if(ops.clearDiscount) patch.oldPrice=0;
          if(ops.stock!==undefined) patch.stock=Math.max(0,Math.floor(Number(ops.stock)||0));
          if(ops.stockAdd!==undefined) patch.stock=Math.max(0,Math.floor((Number(product.stock)||0)+Number(ops.stockAdd)));
          if(ops.hidden!==undefined){patch.hidden=!!ops.hidden;patch.active=!ops.hidden;}
          if(ops.featured!==undefined) patch.featured=!!ops.featured;
          if(ops.salesEnabled!==undefined) patch.salesEnabled=!!ops.salesEnabled;
          batch.update(doc(db,"products",product.id),patch);
        });
        await batch.commit();
      }
      if(action.scope==="category" && ops.hidden!==undefined){
        const settingsRef=doc(db,"settings","store");
        const snap=await getDoc(settingsRef);
        const data=snap.exists()?snap.data():{};
        let hidden=Array.isArray(data.hiddenCategories)?data.hiddenCategories.slice():[];
        if(ops.hidden){ if(!hidden.some(x=>noorStoreChatNorm(x)===noorStoreChatNorm(action.category))) hidden.push(action.category); }
        else hidden=hidden.filter(x=>noorStoreChatNorm(x)!==noorStoreChatNorm(action.category));
        await setDoc(settingsRef,{hiddenCategories:hidden,updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"},{merge:true});
        try{ if(typeof window.noorMirrorStoreSettings==="function") await window.noorMirrorStoreSettings({hiddenCategories:hidden}); }catch(_){}
      }
      try{ if(typeof loadProducts==="function") await loadProducts(); }catch(_){}
      return "تم تنفيذ «"+(action.label||"التعديل الجماعي")+"» على "+matched.length+" منتج"+(action.scope==="category"?" في قسم «"+action.category+"»":"")+" في "+storeName()+".";
    }
    if (action.type === "coupon_create") {
      const existingMirror = await getDoc(doc(db, "couponCodes", action.code));
      if (existingMirror.exists()) throw new Error("الكود " + action.code + " موجود أصلًا في هذا المتجر، فما غيّرتوش. اختار كود تاني.");
      const data = {
        code: action.code,
        type: action.couponType === "percent" ? "percent" : "fixed",
        value: Number(action.value),
        minOrder: Math.max(0, Number(action.minOrder) || 0),
        maxDiscount: Math.max(0, Number(action.maxDiscount) || 0),
        active: true,
        storeId: storeId(),
        source: "admin_store_chat",
        usageLimit: 0,
        usedCount: 0,
        createdAt: serverTimestamp(),
        createdBy: uid()
      };
      await addDoc(collection(db, "coupons"), data);
      let mirrored = false;
      try { mirrored = typeof noorMirrorCoupon === "function" ? await noorMirrorCoupon(data) : false; } catch (_) {}
      return "تم إنشاء كود الخصم " + action.code + " بقيمة " + (data.type === "percent" ? data.value + "%" : moneyText(data.value)) + (data.minOrder ? " وحد أدنى " + moneyText(data.minOrder) : "") + " في " + storeName() + "." + (mirrored ? "" : " ملحوظة: نسخة التحقق العامة للكود ما اتحفظتش، راجع قواعد couponCodes قبل ما تبعته للعملاء.");
    }
    if (action.type === "gift_offer_create") {
      const settingsRef = doc(db, "settings", "store");
      const snap = await getDoc(settingsRef);
      const offers = snap.exists() && Array.isArray(snap.data().giftCardOffers) ? snap.data().giftCardOffers.slice() : [];
      const offer = {
        id: "gift_" + Date.now(),
        title: action.title,
        value: Number(action.value),
        price: Number(action.price),
        quantity: Math.max(0, Math.floor(Number(action.quantity) || 0)),
        expiresAt: action.expiresAt || "",
        active: true,
        storeId: storeId(),
        source: "admin_store_chat",
        createdAt: new Date().toISOString()
      };
      offers.unshift(offer);
      await setDoc(settingsRef, {giftCardOffers: offers, updatedAt: serverTimestamp(), updatedBy: uid()}, {merge:true});
      try { if (typeof noorLoadGiftOffers === "function") await noorLoadGiftOffers(); } catch (_) {}
      return "تم نشر بطاقة هدايا «" + offer.title + "» قيمتها " + moneyText(offer.value) + " وسعرها " + moneyText(offer.price) + " في " + storeName() + ". طلب العميل هيظهر في أكواد الخصم > طلبات بطاقات الهدايا، وتفعّلها بعد تأكيد الدفع.";
    }
    if (action.type === "ad_create") {
      const adRef=await addDoc(collection(db, "ads"), {
        title: action.title,
        message: action.message,
        image: "",
        buttonText: action.buttonText || "",
        buttonLink: action.buttonLink || "",
        priority: Number(action.priority) || 0,
        layout: "wide",
        imageFit: "cover",
        showText: true,
        active: true,
        effect: "aurora",
        speed: "normal",
        color1: "#f97316",
        color2: "#f59e0b",
        storeId: storeId(),
        source: "admin_store_chat",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: uid()
      });
      await noorPushToAll(action.title||"إعلان جديد 📢",action.message||"شوف أحدث إعلانات المتجر","ad",{adId:adRef.id});
      return "تم نشر الإعلان «" + action.title + "» في " + storeName() + " ووصل إشعار لكل العملاء المفعّلين.";
    }
    if (action.type === "product_create") {
      const rows = Array.isArray(products) && products.length ? products : await loadCollectionRows("products", 500);
      if (matchRows(rows, action.name, ["name"]).some(p => noorStoreChatNorm(p.name) === noorStoreChatNorm(action.name))) {
        throw new Error("في منتج بنفس الاسم «" + action.name + "» أصلًا، فما عملتش نسخة تانية. قولّي تعديله أو اختار اسم مختلف.");
      }
      await addDoc(collection(db, "products"), {
        name: action.name,
        category: action.category || "عام",
        price: Number(action.price),
        oldPrice: 0,
        stock: Math.max(0, Math.floor(Number(action.stock) || 0)),
        rating: 0,
        badge: action.badge || "",
        image: "",
        description: action.description || "",
        featured: !!action.featured,
        hidden: false,
        videoUrl: "",
        videoId: "",
        videoPoster: "",
        storeId: storeId(),
        source: "admin_store_chat",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: uid()
      });
      return "تمت إضافة منتج «" + action.name + "» بسعر " + moneyText(action.price) + " في قسم " + (action.category || "عام") + " ومخزون " + (action.stock || 0) + " لهذا المتجر. تقدر تضيف صورته من قسم المنتجات.";
    }
    if (action.type === "product_update") {
      await updateDoc(doc(db, "products", action.productId), Object.assign({}, action.patch, {updatedAt: serverTimestamp(), updatedBy: uid(), updatedFrom: "admin_store_chat"}));
      return "تم ✅ " + (action.label || "تعديل المنتج") + " للمنتج «" + (action.productName || action.name) + "» في " + storeName() + ".";
    }
    if (action.type === "notification_send") {
      const notifRef=await addDoc(collection(db, "notifications"), {
        target: "all",
        targetId: null,
        title: action.title,
        message: action.message,
        type: "admin_store_chat",
        storeId: storeId(),
        read: false,
        createdBy: uid(),
        createdAt: serverTimestamp()
      });
      const __pushRes=await noorInstantNotify("notification",notifRef.id,storeId());
      return noorPushResultText(__pushRes) + " (" + storeName() + ")";
    }
    if (action.type === "wallet_credit") {
      const amount = Math.round(Number(action.amount) * 100) / 100;
      const customerRef = doc(db, "customers", action.customerId);
      const historyRef = doc(collection(db, "customers", action.customerId, "walletHistory"));
      const notificationRef = doc(collection(db, "notifications"));
      let newBalance = 0;
      await runTransaction(db, async tx => {
        const snap = await tx.get(customerRef);
        if (!snap.exists()) throw new Error("CUSTOMER_NOT_FOUND");
        const oldBalance = Math.max(0, Number(snap.data().walletBalance) || 0);
        newBalance = Math.round((oldBalance + amount) * 100) / 100;
        tx.update(customerRef, {walletBalance:newBalance, walletUpdatedAt:serverTimestamp()});
        tx.set(historyRef, {amount, oldBalance, newBalance, reason:"إضافة رصيد من التحدث مع المتجر", source:"admin_store_chat", storeId:storeId(), createdAt:serverTimestamp(), createdBy:uid()});
        tx.set(notificationRef, {target:"customer", targetId:action.customerId, title:"اتضاف رصيد لحسابك 🎁", message:"تمت إضافة " + moneyText(amount) + " لرصيد حسابك. رصيدك الحالي " + moneyText(newBalance) + ".", type:"wallet", storeId:storeId(), createdAt:serverTimestamp()});
      });
      noorInstantNotify("notification",notificationRef.id,storeId());
      return "تمت إضافة " + moneyText(amount) + " لرصيد «" + action.customerName + "». رصيده الحالي " + moneyText(newBalance) + ".";
    }
    if (action.type === "frequent_reward") {
      const ids = Array.isArray(action.eligibleCustomerIds) ? action.eligibleCustomerIds : [];
      if (!ids.length) return "راجعت طلبات هذا المتجر، ومفيش عملاء مستحقين بالشروط دي دلوقتي، فما ضفتش رصيد لحد.";
      let granted = 0;
      for (const customerId of ids) {
        const customerRef = doc(db, "customers", customerId);
        const historyRef = doc(collection(db, "customers", customerId, "walletHistory"));
        const notificationRef = doc(collection(db, "notifications"));
        await runTransaction(db, async tx => {
          const snap = await tx.get(customerRef);
          if (!snap.exists()) return;
          const oldBalance = Math.max(0, Number(snap.data().walletBalance) || 0);
          const newBalance = Math.round((oldBalance + Number(action.reward)) * 100) / 100;
          tx.update(customerRef, {walletBalance:newBalance, walletUpdatedAt:serverTimestamp(), lastFrequentRewardAt:serverTimestamp()});
          tx.set(historyRef, {amount:Number(action.reward), oldBalance, newBalance, reason:"قسيمة مشتري كثير من التحدث مع المتجر", source:"admin_store_chat_frequent", storeId:storeId(), createdAt:serverTimestamp(), createdBy:uid()});
          tx.set(notificationRef, {target:"customer", targetId:customerId, title:"قسيمة هدية 🎁", message:"مبروك! اتضاف " + moneyText(action.reward) + " لرصيد حسابك لأنك من عملائنا المميزين.", type:"frequent_reward", storeId:storeId(), createdAt:serverTimestamp()});
        });
        noorInstantNotify("notification",notificationRef.id,storeId());
        granted++;
      }
      return "تم منح " + moneyText(action.reward) + " رصيد لعدد " + granted + " عميل مستحق في " + storeName() + "، بإجمالي " + moneyText(granted * Number(action.reward)) + ".";
    }
    if (action.type === "feature_toggle") {
      const settingsRef=doc(db,"settings","store");
      const snap=await getDoc(settingsRef);
      const features=Object.assign({}, snap.exists() && snap.data().features && typeof snap.data().features==="object" ? snap.data().features : {});
      features[action.key]=!!action.enabled;
      await setDoc(settingsRef,{features,updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"},{merge:true});
      try{ if(typeof storeSettings!=="undefined") storeSettings.features=features; }catch(_){}
      try{ if(typeof window.noorMirrorStoreSettings==="function") await window.noorMirrorStoreSettings({features}); }catch(_){}
      return "تم ✅ " + (action.enabled?"تشغيل":"إيقاف") + " ميزة " + (action.label||action.key) + " في " + storeName() + ".";
    }
    if (action.type === "category_order") {
      const order=(Array.isArray(action.order)?action.order:[]).map(x=>String(x||"").trim()).filter(Boolean);
      await setDoc(doc(db,"settings","store"),{categoryOrder:order,updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"},{merge:true});
      try{ if(typeof storeSettings!=="undefined") storeSettings.categoryOrder=order; }catch(_){}
      try{ if(typeof window.noorMirrorStoreSettings==="function") await window.noorMirrorStoreSettings({categoryOrder:order}); }catch(_){}
      return "تم ✅ ترتيب أقسام " + storeName() + ": " + order.join("، ") + ".";
    }
    if (action.type === "category_visibility") {
      const settingsRef=doc(db,"settings","store");
      const snap=await getDoc(settingsRef);
      let hidden=snap.exists() && Array.isArray(snap.data().hiddenCategories) ? snap.data().hiddenCategories.map(x=>String(x||"").trim()).filter(Boolean) : [];
      if(action.hidden && !hidden.includes(action.category)) hidden.push(action.category);
      if(!action.hidden) hidden=hidden.filter(x=>x!==action.category);
      await setDoc(settingsRef,{hiddenCategories:hidden,updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"},{merge:true});
      try{ if(typeof storeSettings!=="undefined") storeSettings.hiddenCategories=hidden; }catch(_){}
      try{ if(typeof window.noorMirrorStoreSettings==="function") await window.noorMirrorStoreSettings({hiddenCategories:hidden}); }catch(_){}
      return "تم ✅ " + (action.hidden?"إخفاء":"إظهار") + " قسم «" + action.category + "» في " + storeName() + ".";
    }
    if (action.type === "category_rename") {
      const rows=await loadCollectionRows("products",1000);
      const matches=rows.filter(p=>noorStoreChatNorm(p.category)===noorStoreChatNorm(action.from));
      if(!matches.length) throw new Error("مش لاقي منتجات في قسم «"+action.from+"» في هذا المتجر، فما غيّرتس حاجة.");
      for(const product of matches){
        await updateDoc(doc(db,"products",product.id),{category:action.to,updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"});
      }
      try{
        const settingsRef=doc(db,"settings","store");
        const snap=await getDoc(settingsRef);
        const data=snap.exists()?snap.data():{};
        const patch={};
        if(Array.isArray(data.categoryOrder)) patch.categoryOrder=data.categoryOrder.map(x=>noorStoreChatNorm(x)===noorStoreChatNorm(action.from)?action.to:x);
        if(Array.isArray(data.hiddenCategories)) patch.hiddenCategories=data.hiddenCategories.map(x=>noorStoreChatNorm(x)===noorStoreChatNorm(action.from)?action.to:x);
        if(Object.keys(patch).length) await setDoc(settingsRef,Object.assign(patch,{updatedAt:serverTimestamp(),updatedBy:uid()}),{merge:true});
      }catch(_){}
      return "تم ✅ نقل " + matches.length + " منتج من قسم «" + action.from + "» إلى «" + action.to + "» في " + storeName() + ".";
    }
    if (action.type === "coupon_update") {
      const rows=await loadCollectionRows("coupons",500);
      const matches=rows.filter(c=>String(c.code||"").toUpperCase()===String(action.code).toUpperCase());
      if(!matches.length) throw new Error("مش لاقي كود الخصم "+action.code+" في هذا المتجر.");
      for(const coupon of matches){
        await updateDoc(doc(db,"coupons",coupon.id),Object.assign({},action.patch,{updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"}));
        try{ if(typeof noorMirrorCoupon==="function") await noorMirrorCoupon(Object.assign({},coupon,action.patch)); }catch(_){}
      }
      return "تم ✅ تعديل كود الخصم " + action.code + " في " + storeName() + ".";
    }
    if (action.type === "ad_update") {
      const row=(action.selectedRows||[])[0];
      if(!row) throw new Error("مفيش إعلان محدد للتعديل.");
      if(row.promoSource==="banner" || row.promoSource==="settings_text"){
        if(action.patch.active===false){ await deletePromoRow(row); return "تم ✅ إخفاء/إزالة «" + row.label + "» من " + storeName() + "."; }
        if(action.patch.message && row.promoSource==="settings_text"){
          const patch={updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"};
          patch[row.settingsField]=action.patch.message;
          await setDoc(doc(db,"settings","store"),patch,{merge:true});
          return "تم ✅ تعديل «" + row.label + "» في " + storeName() + ".";
        }
        throw new Error("ده بانر/نص ترويجي، أقدر أخفيه أو أحذفه أو أعدّل نصه، لكن تغيير صورته بيتم من قسم الإعلانات برفع صورة.");
      }
      if(row.promoSource==="notification"){
        const patch={};
        if(action.patch.message) patch.message=action.patch.message;
        if(action.patch.active!==undefined) patch.active=action.patch.active;
        if(!Object.keys(patch).length) throw new Error("الإشعار الترويجي أقدر أعدّل نصه أو أوقفه أو أحذفه.");
        await updateDoc(doc(db,"notifications",row.id),Object.assign(patch,{updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"}));
        return "تم ✅ تعديل الإشعار الترويجي «" + row.label + "» في " + storeName() + ".";
      }
      await updateDoc(doc(db,"ads",row.id),Object.assign({},action.patch,{updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"}));
      return "تم ✅ تعديل الإعلان «" + row.label + "» في " + storeName() + ".";
    }
    if (action.type === "gift_offer_update") {
      const settingsRef=doc(db,"settings","store");
      const snap=await getDoc(settingsRef);
      const offers=snap.exists() && Array.isArray(snap.data().giftCardOffers) ? snap.data().giftCardOffers.slice() : [];
      if(!offers.length) throw new Error("مفيش بطاقات هدايا منشورة في هذا المتجر لسه.");
      let index=-1;
      if(action.title){
        index=offers.findIndex(o=>noorStoreChatNorm(o.title)===noorStoreChatNorm(action.title));
        if(index<0){
          const close=offers.map((o,i)=>({o,i})).filter(x=>noorStoreChatNorm(x.o.title).includes(noorStoreChatNorm(action.title)) || noorStoreChatNorm(action.title).includes(noorStoreChatNorm(x.o.title)));
          if(close.length===1) index=close[0].i;
        }
      }else if(offers.length===1) index=0;
      if(index<0) throw new Error("اكتب اسم بطاقة الهدايا بالظبط عشان أعدّل الصح.");
      offers[index]=Object.assign({},offers[index],action.patch,{updatedAt:new Date().toISOString(),updatedBy:uid()});
      await setDoc(settingsRef,{giftCardOffers:offers,updatedAt:serverTimestamp(),updatedBy:uid()},{merge:true});
      try{ if(typeof noorLoadGiftOffers==="function") await noorLoadGiftOffers(); }catch(_){}
      return "تم ✅ تعديل بطاقة الهدايا «" + (offers[index].title||"بطاقة هدايا") + "» في " + storeName() + ".";
    }

    if (action.type === "shipping_zone_create") {
      const rows=await loadCollectionRows("shippingZones",500);
      if(rows.some(z=>noorStoreChatNorm(z.name)===noorStoreChatNorm(action.name))) throw new Error("منطقة الشحن «"+action.name+"» موجودة أصلًا، فما عملتش نسخة تانية.");
      await addDoc(collection(db,"shippingZones"),{name:action.name,fee:Number(action.fee),active:true,storeId:storeId(),source:"admin_store_chat",createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:uid()});
      return "تمت إضافة منطقة شحن «"+action.name+"» برسوم "+moneyText(action.fee)+" في "+storeName()+".";
    }
    if (action.type === "category_create") {
      const settingsRef=doc(db,"settings","store");
      const snap=await getDoc(settingsRef);
      const order=snap.exists()&&Array.isArray(snap.data().categoryOrder)?snap.data().categoryOrder.slice():[];
      if(order.some(x=>noorStoreChatNorm(x)===noorStoreChatNorm(action.name))) return "قسم «"+action.name+"» موجود أصلًا في "+storeName()+".";
      order.push(action.name);
      await setDoc(settingsRef,{categoryOrder:order,updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"},{merge:true});
      return "تمت إضافة قسم «"+action.name+"» في "+storeName()+". هيظهر للعملاء لما تضيف له منتجات أو ترتّبه.";
    }
    if (action.type === "store_create") {
      if(storeId()!=="main") throw new Error("إنشاء المتاجر متاح من لوحة المتجر الرئيسي فقط.");
      const rows=await loadEntityRows("stores");
      if(rows.some(r=>noorStoreChatNorm(r.name)===noorStoreChatNorm(action.name))) throw new Error("في متجر بنفس الاسم «"+action.name+"» أصلًا.");
      const ref=firestoreDoc(firestoreCollection(db,"stores"));
      const description=action.description||action.name;
      await setDoc(ref,{name:action.name,subtitle:description,description,active:true,status:"active",storefrontFile:"index.html",createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:uid()});
      await setDoc(firestoreDoc(db,"stores",ref.id,"settings","store"),{name:action.name,subtitle:description,open:true,updatedAt:serverTimestamp()},{merge:true});
      return "تم إنشاء متجر «"+action.name+"» وتجهيز واجهته وإعداداته المستقلة. هتلاقيه في قسم المتاجر.";
    }
    if (action.type === "gift_order_action") {
      const row=(action.selectedRows||[])[0];
      if(!row) throw new Error("مفيش طلب بطاقة هدايا محدد.");
      if(action.operation==="confirm_payment"){
        if(typeof window.noorConfirmGiftOrderPayment!=="function") throw new Error("دالة تأكيد دفع بطاقة الهدايا مش جاهزة في اللوحة.");
        const oldConfirm=window.confirm;
        try{ window.confirm=()=>true; await window.noorConfirmGiftOrderPayment(row.id); }finally{ window.confirm=oldConfirm; }
        const snap=await getDoc(doc(db,"giftCardOrders",row.id));
        if(!snap.exists()||!["paid","activated"].includes(String(snap.data().status||""))) throw new Error("تأكيد الدفع ما تمش. راجع حالة الطلب وصلاحيات giftCardOrders.");
        return "تم ✅ تأكيد دفع طلب بطاقة الهدايا «"+row.label+"». قولّي فعّله عشان أضيف الرصيد أو أصدر الكود حسب اختيار العميل.";
      }
      if(action.operation==="activate"){
        if(typeof window.noorActivateGiftOrder!=="function") throw new Error("دالة تفعيل بطاقة الهدايا مش جاهزة في اللوحة.");
        const oldConfirm=window.confirm;
        try{ window.confirm=()=>true; await window.noorActivateGiftOrder(row.id); }finally{ window.confirm=oldConfirm; }
        const snap=await getDoc(doc(db,"giftCardOrders",row.id));
        if(!snap.exists()||String(snap.data().status||"")!=="activated") throw new Error("التفعيل ما تمش. أكّد الدفع الأول وراجع صلاحيات الطلب والرصيد والأكواد.");
        const data=snap.data();
        return "تم ✅ تفعيل طلب بطاقة الهدايا «"+row.label+"»"+(data.giftCardCode?" وإصدار الكود "+data.giftCardCode:" وإضافة "+moneyText(data.creditedValue||data.value||0)+" لرصيد العميل")+".";
      }
      const ref=doc(db,"giftCardOrders",row.id);
      await runTransaction(db,async tx=>{
        const snap=await tx.get(ref);
        if(!snap.exists()) throw new Error("طلب بطاقة الهدايا غير موجود.");
        if(String(snap.data().status||"")==="activated") throw new Error("الطلب ده اتفعّل قبل كده ومينفعش يترفض.");
        tx.update(ref,{status:"rejected",paymentStatus:snap.data().paymentStatus==="paid"?"paid":"unpaid",rejectReason:"رفض من التحدث مع المتجر",rejectedAt:serverTimestamp(),rejectedBy:uid(),updatedAt:serverTimestamp()});
      });
      return "تم رفض طلب بطاقة الهدايا «"+row.label+"» في "+storeName()+".";
    }
    if (action.type === "customer_points" || action.type === "wallet_adjust") {
      const customerId=action.customerId||((action.selectedRows||[])[0]||{}).id;
      if(!customerId) throw new Error("مفيش عميل محدد.");
      const amount=Math.round(Number(action.amount)*100)/100;
      const ref=doc(db,"customers",customerId);
      let newValue=0;
      await runTransaction(db,async tx=>{
        const snap=await tx.get(ref);
        if(!snap.exists()) throw new Error("العميل غير موجود في هذا المتجر.");
        const data=snap.data();
        if(action.type==="customer_points"){
          const oldValue=Math.max(0,Number(data.points??data.loyaltyPoints)||0);
          newValue=action.mode==="set"?amount:action.mode==="debit"?Math.max(0,oldValue-amount):oldValue+amount;
          tx.update(ref,{points:newValue,loyaltyPoints:newValue,pointsUpdatedAt:serverTimestamp(),updatedAt:serverTimestamp()});
        }else{
          const oldValue=Math.max(0,Number(data.walletBalance)||0);
          if(action.mode==="debit"&&amount>oldValue) throw new Error("رصيد العميل "+moneyText(oldValue)+" بس، فما خصمتش "+moneyText(amount)+".");
          newValue=Math.round((action.mode==="set"?amount:oldValue-amount)*100)/100;
          const historyRef=doc(collection(db,"customers",customerId,"walletHistory"));
          tx.update(ref,{walletBalance:newValue,walletUpdatedAt:serverTimestamp(),updatedAt:serverTimestamp()});
          tx.set(historyRef,{amount:action.mode==="set"?Math.round((newValue-oldValue)*100)/100:-amount,oldBalance:oldValue,newBalance:newValue,reason:"تعديل رصيد من التحدث مع المتجر",source:"admin_store_chat",storeId:storeId(),createdAt:serverTimestamp(),createdBy:uid()});
        }
      });
      return action.type==="customer_points"
        ? "تم ✅ نقاط العميل «"+(action.selectedLabel||"")+"» بقت "+newValue+" نقطة في "+storeName()+"."
        : "تم ✅ رصيد العميل «"+(action.selectedLabel||"")+"» بقى "+moneyText(newValue)+" في "+storeName()+".";
    }
    if (action.type === "customer_message") {
      const customerId=action.customerId||((action.selectedRows||[])[0]||{}).id;
      if(!customerId) throw new Error("مفيش عميل محدد.");
      await addDoc(collection(db,"customers",customerId,"messages"),{text:action.message,sender:"admin",senderName:"إدارة المتجر",readByAdmin:true,readByCustomer:false,storeId:storeId(),source:"admin_store_chat",createdAt:serverTimestamp(),createdAtMs:Date.now()});
      try{await updateDoc(doc(db,"customers",customerId),{lastMessage:action.message,lastMessageAt:serverTimestamp(),lastMessageSender:"admin"});}catch(_){}
      await noorPushToCustomer(customerId,"رسالة من إدارة المتجر",action.message,"admin_message",{targetUid:((action.selectedRows||[])[0]||{}).uid||null});
      return "تم إرسال الرسالة للعميل «"+(action.selectedLabel||action.query)+"» في "+storeName()+" ووصلته إشعار على جهازه.";
    }
    if (action.type === "public_chat_send") {
      const chatRef=await addDoc(collection(db,"publicChatMessages"),{text:action.message,sender:"admin",senderName:"إدارة المتجر",customerId:"admin_store",storeId:storeId(),source:"admin_store_chat",createdAt:serverTimestamp(),createdAtMs:Date.now()});noorInstantNotify("chat",chatRef.id,storeId());
      return "تم نشر الرسالة باسم الإدارة في المحادثة العامة لـ "+storeName()+".";
    }
    if (action.type === "entity_delete") {
      const rows=action.selectedRows||[];
      if(!rows.length) throw new Error("مفيش عنصر محدد للحذف.");
      for(const row of rows) await deleteEntityRow(action.entity,row);
      return "تم حذف "+rows.length+" من "+(action.label||"العناصر")+(rows.length===1?" «"+rows[0].label+"»":"")+" من "+storeName()+".";
    }
    if (action.type === "entity_status") {
      const row=(action.selectedRows||[])[0];
      if(!row) throw new Error("مفيش عنصر محدد لتغيير حالته.");
      const status=action.status;
      if(action.entity==="orders"){
        if(status==="paid"){
          await updateDoc(doc(db,"orders",row.id),{paymentStatus:"paid",paymentConfirmedAt:serverTimestamp(),paymentConfirmedBy:uid(),updatedAt:serverTimestamp(),updatedFrom:"admin_store_chat"});
          return "تم ✅ تأكيد دفع الطلب «"+row.label+"» في "+storeName()+".";
        }
        const orderSnap=await getDoc(doc(db,"orders",row.id));
        const order=orderSnap.exists()?orderSnap.data():{};
        if((order.paymentMethod==="vodafone_cash"||order.paymentMethod==="paymob_vodafone_cash")&&order.paymentStatus!=="paid"&&status!=="cancelled"){
          throw new Error("الطلب ده دفع إلكتروني ولسه ما اتأكدش دفعه، فما غيّرتس حالته. أكّد الدفع الأول لو وصلك.");
        }
        const refundResult=await window.noorSetOrderStatusWithRefund(row.id,status,{source:"admin_store_chat",confirmed:true});
        if(order.customerId&&!refundResult.refunded){
          try{const __n11=await addDoc(collection(db,"notifications"),{target:"customer",targetId:order.customerId,title:"تحديث الطلب",message:"حالة طلبك بقت: "+status,type:"order",storeId:storeId(),createdAt:serverTimestamp()});noorInstantNotify("notification",__n11.id,storeId());}catch(_){}
        }
        return "تم ✅ حالة الطلب «"+row.label+"» بقت "+status+" في "+storeName()+"."+(refundResult.refunded?" ورجعنا "+moneyText(refundResult.amount)+" لرصيد العميل زي ما كانت.":refundResult.needsCustomer?" بس مفيش حساب عميل نرجّع له "+moneyText(refundResult.amount)+".":"");
      }
      if(action.entity==="customers"){
        const patch=status==="blocked"?{blocked:true,blockedAt:serverTimestamp()}:{blocked:false,unblockedAt:serverTimestamp()};
        await updateDoc(doc(db,"customers",row.id),Object.assign(patch,{updatedAt:serverTimestamp(),updatedBy:uid()}));
        return "تم ✅ "+(status==="blocked"?"حظر":"فك حظر")+" العميل «"+row.label+"» في "+storeName()+".";
      }
      if(action.entity==="categories"){
        const settingsRef=doc(db,"settings","store");
        const snap=await getDoc(settingsRef);
        let hidden=snap.exists()&&Array.isArray(snap.data().hiddenCategories)?snap.data().hiddenCategories.slice():[];
        if(status==="inactive"&&!hidden.includes(row.id))hidden.push(row.id);
        if(status!=="inactive")hidden=hidden.filter(x=>x!==row.id);
        await setDoc(settingsRef,{hiddenCategories:hidden,updatedAt:serverTimestamp(),updatedBy:uid()},{merge:true});
        return "تم ✅ "+(status==="inactive"?"إخفاء":"إظهار")+" قسم «"+row.label+"» في "+storeName()+".";
      }
      if(action.entity==="giftOffers"){
        const settingsRef=doc(db,"settings","store");
        const snap=await getDoc(settingsRef);
        const offers=snap.exists()&&Array.isArray(snap.data().giftCardOffers)?snap.data().giftCardOffers.slice():[];
        const index=offers.findIndex((o,i)=>String(o.id||("gift_offer_"+i))===String(row.id));
        if(index<0)throw new Error("بطاقة الهدايا دي مش موجودة دلوقتي.");
        offers[index]=Object.assign({},offers[index],{active:status!=="inactive",updatedAt:new Date().toISOString(),updatedBy:uid()});
        await setDoc(settingsRef,{giftCardOffers:offers,updatedAt:serverTimestamp(),updatedBy:uid()},{merge:true});
        return "تم ✅ "+(status==="inactive"?"إيقاف":"تفعيل")+" بطاقة الهدايا «"+row.label+"» في "+storeName()+".";
      }
      if(action.entity==="tasks"){
        await updateTaskStatus(row.id,status==="done"?"done":status==="cancelled"?"cancelled":"in_progress",true);
        return "تم ✅ تحديث طلب التنفيذ «"+row.label+"» إلى "+statusLabel(status==="done"?"done":status==="cancelled"?"cancelled":"in_progress")+".";
      }
      if(action.entity==="stores"){
        if(storeId()!=="main")throw new Error("إدارة المتاجر متاحة من لوحة المتجر الرئيسي فقط.");
        const active=status!=="inactive"&&status!=="cancelled";
        await updateDoc(firestoreDoc(db,"stores",row.id),{active,status:active?"active":"inactive",updatedAt:serverTimestamp(),updatedBy:uid()});
        try{await setDoc(firestoreDoc(db,"stores",row.id,"settings","store"),{open:active,updatedAt:serverTimestamp()},{merge:true});}catch(_){}
        return "تم ✅ "+(active?"تفعيل":"إيقاف")+" متجر «"+row.label+"».";
      }
      const def=ENTITY_DEFS[action.entity];
      if(!def||!def.collection)throw new Error("القسم ده ما ينفعش تغيير حالته من الشات.");
      const patch={status,updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"};
      if(["coupons","shippingZones"].includes(action.entity))patch.active=status!=="inactive"&&status!=="cancelled";
      if(action.entity==="giftOrders"&&status==="paid")patch.paymentStatus="paid";
      await updateDoc(doc(db,def.collection,row.id),patch);
      if(action.entity==="coupons"){
        try{
          const snap=await getDoc(doc(db,"coupons",row.id));
          if(snap.exists()&&typeof noorMirrorCoupon==="function")await noorMirrorCoupon(Object.assign({id:row.id},snap.data()));
        }catch(_){}
      }
      return "تم ✅ حالة "+(action.label||"العنصر")+" «"+row.label+"» بقت "+status+" في "+storeName()+".";
    }
    if (action.type === "entity_update") {
      const row=(action.selectedRows||[])[0];
      if(!row)throw new Error("مفيش عنصر محدد للتعديل.");
      if(action.entity==="stores"){
        if(storeId()!=="main")throw new Error("إدارة المتاجر متاحة من لوحة المتجر الرئيسي فقط.");
        await updateDoc(firestoreDoc(db,"stores",row.id),Object.assign({},action.patch,{updatedAt:serverTimestamp(),updatedBy:uid()}));
        const settingsPatch={updatedAt:serverTimestamp()};
        if(action.patch.name)settingsPatch.name=action.patch.name;
        if(action.patch.subtitle)settingsPatch.subtitle=action.patch.subtitle;
        await setDoc(firestoreDoc(db,"stores",row.id,"settings","store"),settingsPatch,{merge:true});
      }else{
        const def=ENTITY_DEFS[action.entity];
        if(!def||!def.collection)throw new Error("القسم ده ما ينفعش تعديله من الشات بالطريقة دي.");
        await updateDoc(doc(db,def.collection,row.id),Object.assign({},action.patch,{updatedAt:serverTimestamp(),updatedBy:uid(),updatedFrom:"admin_store_chat"}));
      }
      return "تم ✅ تعديل "+((action.fields||[]).join(" + ")||action.label||"العنصر")+" في «"+row.label+"» بـ "+storeName()+".";
    }
    if (action.type === "delete_coupon") {
      const rows = await loadCollectionRows("coupons", 500);
      const matches = rows.filter(c => String(c.code || "").toUpperCase() === String(action.code).toUpperCase());
      if (!matches.length) throw new Error("مش لاقي كود الخصم " + action.code + " في هذا المتجر.");
      for (const coupon of matches) await deleteDoc(doc(db, "coupons", coupon.id));
      try { if (typeof noorUnmirrorCoupon === "function") await noorUnmirrorCoupon(matches[0]); } catch (_) {}
      return "تم حذف كود الخصم " + action.code + " من " + storeName() + ".";
    }
    if (action.type === "delete_ad") {
      const rows=action.selectedRows||[];
      if(!rows.length) throw new Error("مفيش إعلان محدد للحذف.");
      for(const row of rows) await deletePromoRow(row);
      return "تم حذف " + rows.length + " إعلان/بانر من " + storeName() + (rows.length===1 ? ": «" + rows[0].label + "»" : "") + ".";
    }
    if (action.type === "delete_product") {
      await deleteDoc(doc(db, "products", action.productId));
      return "تم حذف المنتج «" + (action.productName || action.name) + "» من " + storeName() + ".";
    }
    throw new Error("الأمر ده محتاج تفاصيل أوضح قبل التنفيذ.");
  }
  function continueQuestion(question, answer){
    const kind = question.questionKind;
    const data = Object.assign({}, question.data || {});
    const text = String(answer || "").trim();
    const n = noorStoreChatNorm(text);
    if (kind === "clarify") {
      if (/(مهمه تطوير|مهمة تطوير|سجلها|نفذها|ميزه|ميزة|كود)/.test(n) && data.original) {
        return {kind:"action", action:{type:"dev_task", title:String(data.original).slice(0,140), details:String(data.original), priority:"normal"}, summary:"إرسال طلب تنفيذ تلقائي: " + data.original, needsConfirm:false};
      }
      return noorStoreChatParse(text);
    }
    if (kind === "dev_task") {
      if (text.length < 8) return noorStoreChatQuestion("dev_task", data, ["details"], "اكتب تفاصيل أكتر شوية: الميزة هتظهر فين والعميل هيعمل بيها إيه؟");
      return {kind:"action", action:{type:"dev_task", title:text.slice(0,140), details:text, priority:/(عاجل|ضروري)/.test(n) ? "high" : "normal"}, summary:"إرسال طلب تنفيذ تلقائي: " + text, needsConfirm:false};
    }
    if (kind === "product_choice") {
      const candidates = Array.isArray(data.candidates) ? data.candidates : [];
      const nums = noorStoreChatNumbers(text);
      let chosen = null;
      if (nums.length && candidates[Math.floor(nums[0]) - 1]) chosen = candidates[Math.floor(nums[0]) - 1];
      if (!chosen) chosen = candidates.find(c => noorStoreChatNorm(c.name) === n) || candidates.find(c => noorStoreChatNorm(c.name).includes(n));
      if (!chosen) return noorStoreChatQuestion("product_choice", data, ["choice"], "اختار رقم المنتج من القائمة اللي بعتها، أو اكتب اسمه بالظبط.");
      const action = Object.assign({}, data.action, {productId:chosen.id, productName:chosen.name, name:chosen.name});
      return {kind:"action", action, summary:actionSummary(action), needsConfirm:action.type === "delete_product" || !!(action.patch && action.patch.price)};
    }
    if (kind === "coupon") {
      const parsed = noorStoreChatParse("اعمل كود خصم " + (data.code || "") + " " + text);
      if (parsed.kind === "action") {
        parsed.action.minOrder = parsed.action.minOrder || data.minOrder || 0;
        parsed.action.maxDiscount = parsed.action.maxDiscount || data.maxDiscount || 0;
      }
      return parsed;
    }
    if (kind === "gift_offer") {
      const parsed = noorStoreChatParse("انشر بطاقة هدايا " + text);
      if (parsed.kind === "action" && data.title && !/بطاقة هدايا \d/.test(data.title)) parsed.action.title = data.title;
      return parsed;
    }
    if (kind === "product_create") {
      const combined = "ضيف منتج " + (data.name ? "اسمه " + data.name + " " : "") + (data.price ? "بسعر " + data.price + " " : "") + text;
      return noorStoreChatParse(combined);
    }
    if (kind === "product_update") {
      const nums = noorStoreChatNumbers(text);
      const value = nums.length ? nums[0] : noorStoreChatNumberWords(text);
      if (!data.name || value === null || value === undefined) return noorStoreChatQuestion("product_update", data, ["value"], "اكتب القيمة الجديدة برقم واضح.");
      const patch = data.field === "stock" ? {stock:Math.max(0, Math.floor(value))} : data.field === "sortOrder" ? {sortOrder:Math.max(1, Math.floor(value))} : {price:value};
      return {kind:"action", action:{type:"product_update", name:data.name, patch, label:data.field === "stock" ? "تعديل المخزون" : data.field === "sortOrder" ? "ترتيب المنتج" : "تعديل السعر"}, summary:"تعديل " + (data.field === "stock" ? "مخزون" : data.field === "sortOrder" ? "ترتيب" : "سعر") + " «" + data.name + "» إلى " + value + ".", needsConfirm:data.field === "price"};
    }
    if (kind === "ad") {
      return noorStoreChatParse("اعمل إعلان " + text);
    }
    if (kind === "notification") {
      return {kind:"action", action:{type:"notification_send", title:data.title || "إشعار من المتجر", message:text}, summary:"إرسال إشعار لكل عملاء هذا المتجر: " + text, needsConfirm:true};
    }
    if (kind === "wallet_credit") {
      return noorStoreChatParse("ضيف رصيد للعميل " + (data.amount ? data.amount + " " : "") + text);
    }
    if (kind === "frequent_reward") {
      const reward = noorStoreChatNumbers(text)[0] || noorStoreChatNumberWords(text);
      if (!(reward > 0)) return noorStoreChatQuestion("frequent_reward", data, ["reward"], "اكتب قيمة القسيمة برقم واضح.");
      return {kind:"action", action:{type:"frequent_reward", reward, minOrders:data.minOrders || 5, minSpend:data.minSpend || 0}, summary:"منح " + reward + " جنيه رصيد للمستحقين في هذا المتجر.", needsConfirm:true};
    }
    if (kind === "delete_coupon") {
      const code = noorStoreChatCode(text) || text.toUpperCase().replace(/\s+/g, "");
      return {kind:"action", action:{type:"delete_coupon", code}, summary:"حذف كود الخصم " + code + " من هذا المتجر.", needsConfirm:true};
    }
    if (kind === "delete_ad") return {kind:"action", action:{type:"delete_ad", title:text, all:/(كل|جميع|الكل)/.test(n)}, summary:"حذف الإعلان" + (text ? " «" + text + "»" : " الحالي") + " من هذا المتجر.", needsConfirm:true};
    if (kind === "promo_choice" || kind === "entity_choice") {
      const candidates=Array.isArray(data.candidates)?data.candidates:[];
      const action=Object.assign({},data.action||{});
      if(/(كل|جميع|الكل|كلهم)/.test(n)){
        action.all=true;
        action.selectedRows=candidates;
        action.selectedCount=candidates.length;
      }else{
        const nums=noorStoreChatNumbers(text);
        let chosen=null;
        if(nums.length&&candidates[Math.floor(nums[0])-1])chosen=candidates[Math.floor(nums[0])-1];
        if(!chosen&&/(الاخير|الأخير|الاخيره|الأخيرة)/.test(n))chosen=candidates[candidates.length-1];
        if(!chosen)chosen=candidates.find(c=>noorStoreChatNorm(c.label)===n)||candidates.find(c=>noorStoreChatNorm(c.label).includes(n));
        if(!chosen)return noorStoreChatQuestion(kind,data,["choice"],"اختار رقم العنصر من القائمة أو قول «الكل».");
        action.selectedRows=[chosen];
        action.selectedCount=1;
        action.selectedLabel=chosen.label;
      }
      return {kind:"action",action,summary:actionSummary(action),needsConfirm:true};
    }
    if (kind === "bulk_products") {
      const target=data.scope==="category" ? "منتجات قسم "+(data.category||"") : "كل المنتجات";
      return noorStoreChatParse(text+" على "+target);
    }
    if (kind === "shipping_zone_create") return noorStoreChatParse("ضيف منطقة شحن "+(data.name||"")+" "+text);
    if (kind === "category_create") return {kind:"action",action:{type:"category_create",name:text},summary:"إضافة قسم «"+text+"» لهذا المتجر.",needsConfirm:false};
    if (kind === "store_create") return {kind:"action",action:{type:"store_create",name:text,description:text},summary:"إنشاء متجر مستقل «"+text+"».",needsConfirm:true};
    if (kind === "customer_points" || kind === "wallet_adjust") {
      const amount=noorStoreChatNumbers(text)[0]||noorStoreChatNumberWords(text);
      if(!(amount>=0))return noorStoreChatQuestion(kind,data,["amount"],"اكتب الرقم واضح.");
      return {kind:"action",action:{type:kind,query:data.query||"",amount,mode:data.mode||"credit"},summary:"تعديل "+(kind==="customer_points"?"نقاط":"رصيد")+" العميل في هذا المتجر.",needsConfirm:true};
    }
    if (kind === "customer_message") {
      const query=data.query||noorStoreChatPhone(text);
      const message=data.message||text;
      if(!query||!message)return noorStoreChatQuestion(kind,{query,message},["query","message"],"اكتب اسم العميل أو موبايله ونص الرسالة.");
      return {kind:"action",action:{type:"customer_message",query,message},summary:"إرسال رسالة للعميل في هذا المتجر.",needsConfirm:true};
    }
    if (kind === "public_chat_send") return {kind:"action",action:{type:"public_chat_send",message:text},summary:"نشر رسالة في المحادثة العامة لهذا المتجر.",needsConfirm:true};
    if (kind === "delete_product") return {kind:"action", action:{type:"delete_product", name:text}, summary:"حذف المنتج «" + text + "» نهائيًا من هذا المتجر.", needsConfirm:true};
    if (kind === "settings_name") return {kind:"action", action:{type:"settings_update", patch:{name:text}, label:"تغيير اسم المتجر"}, summary:"تغيير اسم هذا المتجر إلى «" + text + "».", needsConfirm:true};
    if (kind === "settings_subtitle") return {kind:"action", action:{type:"settings_update", patch:{subtitle:text}, label:"تغيير وصف المتجر"}, summary:"تغيير وصف هذا المتجر إلى «" + text + "».", needsConfirm:false};
    if (kind === "settings_whatsapp") {
      const phone = noorStoreChatPhone(text);
      if (!phone) return noorStoreChatQuestion("settings_whatsapp", data, ["phone"], "اكتب رقم موبايل مصري صحيح لواتساب المتجر.");
      return {kind:"action", action:{type:"settings_update", patch:{whatsapp:phone}, label:"تغيير رقم واتساب"}, summary:"تغيير رقم واتساب هذا المتجر إلى " + phone + ".", needsConfirm:true};
    }
    if (kind === "settings_shipping" || kind === "settings_free_shipping") {
      const value = noorStoreChatNumbers(text)[0];
      if (value === undefined || value < 0) return noorStoreChatQuestion(kind, data, ["value"], "اكتب المبلغ برقم واضح.");
      const patch = kind === "settings_shipping" ? {shippingFee:value} : {freeShippingThreshold:value};
      return {kind:"action", action:{type:"settings_update", patch, label:kind === "settings_shipping" ? "تعديل رسوم التوصيل" : "تعديل حد الشحن المجاني"}, summary:"تعديل " + (kind === "settings_shipping" ? "رسوم التوصيل" : "حد الشحن المجاني") + " إلى " + value + " جنيه.", needsConfirm:true};
    }
    if (kind === "coupon_fix") {
      const parsed=noorStoreChatParse("صلّح كود خصم "+(data.code||"")+" "+text);
      return parsed.kind==="action" ? parsed : noorStoreChatQuestion("coupon_fix", data, ["patch"], "قول فعّله/وقّفه أو قيمته الجديدة.");
    }
    if (kind === "ad_fix") {
      const parsed=noorStoreChatParse("صلّح إعلان "+(data.title||"")+" "+text);
      return parsed.kind==="action" ? parsed : noorStoreChatQuestion("ad_fix", data, ["patch"], "قول فعّله/وقّفه أو النص/الرابط/اللون/الأولوية الجديدة.");
    }
    if (kind === "gift_fix") {
      const parsed=noorStoreChatParse("صلّح بطاقة هدايا "+(data.title||"")+" "+text);
      return parsed.kind==="action" ? parsed : noorStoreChatQuestion("gift_fix", data, ["patch"], "قول فعّلها/وقّفها أو قيمتها/سعرها/عددها الجديد.");
    }
    if (kind === "category_order") {
      const order=noorStoreChatList(text);
      if(order.length<2) return noorStoreChatQuestion("category_order", data, ["order"], "اكتب ترتيب الأقسام مفصول بفواصل.");
      return {kind:"action", action:{type:"category_order",order}, summary:"ترتيب أقسام هذا المتجر: "+order.join("، ")+".", needsConfirm:false};
    }
    if (kind === "category_visibility") {
      return noorStoreChatParse((data.hidden?"اخفي":"اظهر")+" قسم "+text);
    }
    if (kind === "category_rename") {
      return noorStoreChatParse(text);
    }
    if (kind === "settings_color") {
      const color=noorStoreChatColor(text);
      if(!color) return noorStoreChatQuestion("settings_color", data, ["color"], "اختار لون واضح أو اكتب كوده زي #2563eb.");
      if(data.field==="adminChatColor") return {kind:"action", action:{type:"settings_update",patch:{adminChatColor:color},label:"تغيير لون دردشة لوحة التحكم إلى "+color}, summary:"تغيير لون دردشة «التحدث مع المتجر» إلى "+color+".", needsConfirm:false};
      return {kind:"action", action:{type:"settings_update",patch:{accentColor:color,primaryColor:color},label:"تغيير لون المتجر إلى "+color}, summary:"تغيير لون هذا المتجر إلى "+color+".", needsConfirm:false};
    }
    if (kind === "settings_link") {
      const url=noorStoreChatUrl(text);
      if(!url) return noorStoreChatQuestion("settings_link", data, ["url"], "ابعت الرابط الصحيح كامل.");
      const patch={}; patch[data.field]=url; if(data.field==="logoUrl") patch.logo=url;
      return {kind:"action", action:{type:"settings_update",patch,label:"تعديل "+(data.label||"رابط المتجر")}, summary:"تعديل "+(data.label||"رابط المتجر")+" في هذا المتجر.", needsConfirm:false};
    }
    if (kind === "settings_min_order" || kind === "settings_delivery_minutes") {
      const value=noorStoreChatNumbers(text)[0];
      if(!(value>=0) || value===undefined) return noorStoreChatQuestion(kind, data, ["value"], "اكتب الرقم واضح.");
      const patch=kind==="settings_min_order"?{minOrder:value}:{deliveryMinutes:Math.floor(value)};
      return {kind:"action", action:{type:"settings_update",patch,label:kind==="settings_min_order"?"تعديل الحد الأدنى للطلب":"تعديل مدة التوصيل"}, summary:"تعديل "+(kind==="settings_min_order"?"الحد الأدنى للطلب":"مدة التوصيل")+" في هذا المتجر.", needsConfirm:kind==="settings_min_order"};
    }
    if (kind === "settings_text") {
      const patch = {}; patch[data.field] = text;
      return {kind:"action", action:{type:"settings_update", patch, label:"تعديل " + (data.label || "إعدادات المتجر")}, summary:"تعديل " + (data.label || "إعدادات المتجر") + " في هذا المتجر.", needsConfirm:false};
    }
    return noorStoreChatParse(text);
  }
  async function handleParsed(parsed){
    if (parsed.kind === "reply") {
      await saveMessage("store", parsed.text);
      return;
    }
    if (parsed.kind === "tasks") {
      const rows = mergedTasks().filter(t => ["open","in_progress"].includes(String(t.status || "open")));
      await saveMessage("store", rows.length ? "في " + rows.length + " طلب تنفيذ شغال تلقائيًا في هذا المتجر (مش مهام عليك):\n" + rows.slice(0,10).map((t,i) => (i+1) + ". " + t.title + " — " + statusLabel(t.status)).join("\n") : "مفيش طلبات تنفيذ جارية في هذا المتجر دلوقتي.");
      window.noorStoreChatRenderTasks();
      return;
    }
    if (parsed.kind === "open") {
      await saveMessage("store", "تمام، هفتح قسم " + parsed.label + ".");
      if (typeof window.showPage === "function") await window.showPage(parsed.page);
      return;
    }
    if (parsed.kind === "entity_list") {
      const rows=await loadEntityRows(parsed.entity);
      const matches=filterEntityRows(rows,parsed.entity,parsed.query||"");
      const shown=matches.slice(0,20);
      saveLastEntityList({entity:parsed.entity,label:parsed.label,candidates:shown.map(r=>serializeEntityRow(parsed.entity,r)),savedAt:Date.now()});
      if(!matches.length){
        await saveMessage("store","راجعت "+parsed.label+" في "+storeName()+(parsed.query?" عن «"+parsed.query+"»":"")+" ومفيش عناصر مطابقة دلوقتي.");
        return;
      }
      await saveMessage("store",parsed.label+" في "+storeName()+": "+matches.length+(parsed.query?" مطابقة لـ «"+parsed.query+"»":"")+"\n"+shown.map((r,i)=>(i+1)+". "+entityRowLabel(parsed.entity,r)+(entityRowDetail(parsed.entity,r)?" — "+entityRowDetail(parsed.entity,r):"")).join("\n")+(matches.length>shown.length?"\nوعرضت أول "+shown.length+" بس.":"")+"\nتقدر تقول بعدها: احذف رقم 1، أو احذف الكل، أو غيّر حالة رقم 1.");
      return;
    }
    if (parsed.kind === "status") {
      const counts = {};
      const names = [["products","المنتجات"],["orders","الطلبات"],["customers","العملاء"],["ads","الإعلانات"],["coupons","أكواد الخصم"],["giftCardOrders","طلبات بطاقات الهدايا"],["shippingZones","مناطق الشحن"],["reservations","الحجوزات"],["quoteRequests","طلبات التسعير"],["installmentRequests","طلبات التقسيط"],["loyaltyRequests","طلبات النقاط"],["notifications","الإشعارات"],["publicChatMessages","رسائل المحادثة العامة"]];
      await Promise.all(names.map(async ([name,label]) => {
        try { counts[label] = (await getCountFromServer(collection(db, name))).data().count; }
        catch (_) { counts[label] = "غير متاح"; }
      }));
      const openTasks = mergedTasks().filter(t => ["open","in_progress"].includes(String(t.status || "open"))).length;
      await saveMessage("store", "ملخص " + storeName() + " دلوقتي:\n" + names.map(([,label]) => "• " + label + ": " + counts[label]).join("\n") + "\n• طلبات تنفيذ جارية تلقائيًا: " + openTasks);
      return;
    }
    if (parsed.kind === "question") {
      pendingQuestion = Object.assign({}, parsed, {expiresAt: Date.now() + CONFIRM_TTL_MS});
      savePending();
      await saveMessage("store", parsed.prompt);
      return;
    }
    if (parsed.kind === "action") {
      let action = parsed.action;
      try {
        action = await prepareAction(action);
      } catch (error) {
        if (error && error.question) {
          await handleParsed(error.question);
          return;
        }
        throw error;
      }
      const summary = actionSummary(action, parsed.summary);
      if (action.type === "frequent_reward" && !action.eligibleCount) {
        await saveMessage("store", "راجعت طلبات هذا المتجر، ومفيش عملاء مستحقين بالشروط دي دلوقتي، فما ضفتش رصيد لحد.");
        return;
      }
      if (parsed.needsConfirm) {
        pendingAction = {action, summary, expiresAt: Date.now() + CONFIRM_TTL_MS};
        savePending();
        await saveMessage("store", "قبل ما أنفذ، أكّدلي:\n" + summary + "\nقول «أيوه نفّذ» أو اضغط زر التأكيد، ولو مش عايز قول «إلغاء».");
        renderConfirm();
        return;
      }
      const result = await executeAction(action);
      await saveMessage("store", result);
    }
  }
  async function sendCommand(raw){
    const text = String(raw || "").trim().slice(0, 2000);
    if (!text || busy) return;
    busy = true;
    renderAll();
    try {
      await saveMessage("admin", text);
      const n = noorStoreChatNorm(text);
      if (pendingAction && /^(ايوه|أيوه|نعم|موافق|نفذ|نفّذ|تمام نفذ|اكد|أكد|yes|ok)(\s|$)/.test(n)) {
        const action = pendingAction.action;
        pendingAction = null;
        savePending();
        renderConfirm();
        const result = await executeAction(action);
        await saveMessage("store", result);
        return;
      }
      if ((pendingAction || pendingQuestion) && /^(لا|الغي|إلغي|الغاء|إلغاء|كنسل|cancel)(\s|$)/.test(n)) {
        pendingAction = null;
        pendingQuestion = null;
        savePending();
        renderConfirm();
        await saveMessage("store", "تمام، لغيت الطلب ومفيش حاجة اتنفذت.");
        return;
      }
      let parsed;
      if (pendingQuestion) {
        const question = pendingQuestion;
        pendingQuestion = null;
        savePending();
        parsed = continueQuestion(question, text);
      } else {
        parsed = noorStoreChatParse(text);
      }
      await handleParsed(parsed);
    } catch (error) {
      console.error("Store chat command:", error);
      const code = error && error.code ? String(error.code) : "";
      const message = code === "permission-denied"
        ? "التنفيذ وقف بسبب قواعد Firestore في هذا المتجر، فما ادّعيش إنه تم. دي محتاجة تظبيط صلاحيات من مسار التطوير، مش مهمة عليك."
        : (error && error.message ? error.message : "حصلت مشكلة أثناء التنفيذ، فما تمّش. جرّب تاني أو اكتب الأمر بتفاصيل أوضح.");
      await saveMessage("store", message);
    } finally {
      busy = false;
      renderAll();
    }
  }
  function initStoreChat(){
    if (!byId("page-storechat")) return;
    applyAdminChatColor();
    loadLocalState();
    renderAll();
    subscribeCloud();
    if (initialized) return;
    initialized = true;
    const form = byId("noorStoreChatForm");
    const input = byId("noorStoreChatInput");
    if (form && input) {
      form.addEventListener("submit", event => {
        event.preventDefault();
        const value = input.value;
        input.value = "";
        sendCommand(value);
      });
      input.addEventListener("keydown", event => {
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          form.requestSubmit();
        }
      });
    }
    document.addEventListener("click", event => {
      const chip = event.target.closest("[data-store-chat-command]");
      if (chip) {
        const command = chip.getAttribute("data-store-chat-command") || "";
        if (input) input.value = command;
        sendCommand(command);
        return;
      }
      const confirmButton = event.target.closest("[data-store-chat-confirm]");
      if (confirmButton) {
        sendCommand(confirmButton.getAttribute("data-store-chat-confirm") === "yes" ? "أيوه نفّذ" : "إلغاء");
        return;
      }
      const taskButton = event.target.closest("[data-store-chat-task]");
      if (taskButton) {
        updateTaskStatus(taskButton.getAttribute("data-store-chat-task"), taskButton.getAttribute("data-store-chat-task-status"));
      }
    });
    try {
      onAuthStateChanged(auth, () => {
        if (messagesUnsubscribe) { try { messagesUnsubscribe(); } catch (_) {} messagesUnsubscribe = null; }
        if (tasksUnsubscribe) { try { tasksUnsubscribe(); } catch (_) {} tasksUnsubscribe = null; }
        subscribeCloud();
        renderAll();
      });
    } catch (_) {}
  }
  try { pageNames[PAGE_ID] = "التحدث مع المتجر"; } catch (_) {}
  try { lazySectionsLoaded[PAGE_ID] = false; } catch (_) {}
  const prevShowPage = window.showPage;
  if (typeof prevShowPage === "function") {
    window.showPage = function(page){
      const result = prevShowPage.apply(this, arguments);
      Promise.resolve(result).then(() => {
        if (page === PAGE_ID) {
          const title = byId("pageTitle");
          if (title) title.textContent = "التحدث مع المتجر";
          initStoreChat();
          setTimeout(() => { const input = byId("noorStoreChatInput"); if (input) input.focus(); }, 80);
        }
      });
      return result;
    };
  }
  window.noorStoreChatInit = initStoreChat;
  window.noorStoreChatSend = sendCommand;
  window.__noorStoreChatParse = noorStoreChatParse;
  window.__noorStoreChatNormalize = noorStoreChatNorm;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initStoreChat, {once:true});
  else initStoreChat();
})();

/* ===== لينك المكتب: ?office=openStore / ?office=closeStore =====
   زرار الموظف في المكتب بيفتح اللينك ده؛ بعد ما أحمد يكون مسجل
   بجوجل، بنروح لإعدادات المتجر ونبدّل الحالة بس لو مختلفة عن
   المطلوب، وبنشيل الباراميتر من اللينك عشان التحديث ما يعيدش. */
(function noorOfficeStoreDeepLink(){
  try{
    const params=new URLSearchParams(location.search);
    const office=params.get("office");
    if(office!=="openStore"&&office!=="closeStore")return;
    const wantOpen=office==="openStore";
    params.delete("office");
    const clean=location.pathname+(params.toString()?"?"+params.toString():"")+location.hash;
    try{history.replaceState(null,"",clean);}catch(_){}
    const say=(msg,type)=>{try{window.toast(msg,type||"success");}catch(_){}};
    (async()=>{
      /* استنى استرجاع جلسة جوجل قبل أي حاجة */
      try{await Promise.race([auth.authStateReady(),new Promise(r=>setTimeout(r,8000))]);}catch(_){}
      let user=auth.currentUser||null;
      if(!user||user.isAnonymous){
        /* يمكن تسجيل جوجل يكمل بعد لحظة؛ استنى شوية */
        user=await new Promise(resolve=>{
          let done=false;
          const finish=u=>{if(done)return;done=true;try{unsub();}catch(_){}resolve(u||null);};
          const unsub=onAuthStateChanged(auth,u=>{if(u&&!u.isAnonymous)finish(u);},()=>finish(null));
          setTimeout(()=>finish(auth.currentUser&&!auth.currentUser.isAnonymous?auth.currentUser:null),6000);
        });
      }
      /* روح لإعدادات المتجر في كل الأحوال عشان الزر الكبير قدامه */
      try{
        document.querySelectorAll(".menu-item").forEach(x=>x.classList.toggle("active",x.dataset.page==="settings"));
        await window.showPage("settings");
      }catch(_){}
      if(!user||user.isAnonymous){
        say("سجّل دخول بجوجل في المتجر الأول، وبعدين دوس زرار المكتب تاني. أو دوس الزر الكبير هنا بنفسك.","error");
        return;
      }
      /* استنى تحميل إعدادات المتجر الحقيقية من قاعدة البيانات */
      const deadline=Date.now()+20000;
      while(!window.__noorSettingsLoaded&&Date.now()<deadline){
        await new Promise(r=>setTimeout(r,300));
      }
      if(!window.__noorSettingsLoaded){
        say("إعدادات المتجر ما حمّلتش، حدّث الصفحة ودوس الزر الكبير.","error");
        return;
      }
      const isOpen=document.getElementById("storeOpen")?.value==="true";
      if(isOpen===wantOpen){
        say(wantOpen?"المتجر مفتوح أصلًا ✅":"المتجر مقفول أصلًا 🔴");
        return;
      }
      say(wantOpen?"بنفتح المتجر…":"بنقفل المتجر…");
      await window.toggleStoreOpenNow();
    })().catch(err=>{
      console.error("Office deep link",err);
      say("معرفناش نغيّر حالة المتجر من اللينك، دوس الزر الكبير هنا.","error");
    });
  }catch(err){console.error("Office deep link init",err);}
})();

/* ===== لينكات المكتب: نشر إعلان + أقسام الإدارة =====
   ?office=publishAd&title=..&text=..[&kind=companyAd&company=..&placement=top|featured
   &link=https://..&imageUrl=https://..&price=..&start=YYYY-MM-DD&end=YYYY-MM-DD
   &buttonText=..&active=true|false&publish=1]
   من غير publish=1: الإعلان يتجهز في النموذج وأحمد يدوس «نشر الإعلان».
   مع publish=1 صراحةً ومسجل بجوجل: بيتنشر على طول.
   ?office=orders|products|ads|customers|accounts : يروح للقسم على طول
   (accounts = أموال Paymob / حسابات المتجر). */
(function noorOfficeAdminDeepLinks(){
  try{
    const params=new URLSearchParams(location.search);
    const office=params.get("office");
    const sections={orders:"orders",products:"products",ads:"ads",customers:"customers",accounts:"paymob-money"};
    if(office!=="publishAd"&&!sections[office])return;
    const get=k=>String(params.get(k)||"").trim();
    const draft={
      title:get("title").slice(0,200), text:get("text").slice(0,2000),
      kind:get("kind")==="companyAd"?"companyAd":"store",
      company:get("company").slice(0,80),
      placement:get("placement")==="featured"?"featured":"top",
      link:get("link").slice(0,500), imageUrl:get("imageUrl").slice(0,500),
      price:get("price"), start:get("start"), end:get("end"),
      buttonText:get("buttonText").slice(0,60),
      active:get("active")==="false"?"false":"true",
      publish:get("publish")==="1"
    };
    ["office","title","text","kind","company","placement","link","imageUrl","price","start","end","buttonText","active","publish"]
      .forEach(k=>params.delete(k));
    const clean=location.pathname+(params.toString()?"?"+params.toString():"")+location.hash;
    try{history.replaceState(null,"",clean);}catch(_){}
    const say=(msg,type)=>{try{window.toast(msg,type||"success");}catch(_){}};
    const go=async page=>{
      document.querySelectorAll(".menu-item").forEach(x=>x.classList.toggle("active",x.dataset.page===page));
      await window.showPage(page);
      document.getElementById("sidebar")?.classList.remove("open");
    };
    const waitSignedAdmin=async()=>{
      try{await Promise.race([auth.authStateReady(),new Promise(r=>setTimeout(r,8000))]);}catch(_){}
      if(auth.currentUser&&!auth.currentUser.isAnonymous)return auth.currentUser;
      return await new Promise(resolve=>{
        let done=false;
        const finish=u=>{if(done)return;done=true;try{unsub();}catch(_){}resolve(u||null);};
        const unsub=onAuthStateChanged(auth,u=>{if(u&&!u.isAnonymous)finish(u);},()=>finish(null));
        setTimeout(()=>finish(auth.currentUser&&!auth.currentUser.isAnonymous?auth.currentUser:null),6000);
      });
    };
    (async()=>{
      if(sections[office]){
        await go(sections[office]);
        say(office==="accounts"?"دي حسابات المتجر 💰":"تمام، ده القسم اللي طلبته ✅");
        return;
      }
      await go("ads");
      try{window.resetAdForm&&window.resetAdForm();}catch(_){}
      const set=(id,val)=>{const el=document.getElementById(id);if(!el||val==="")return;el.value=val;
        el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));};
      set("adTitle",draft.title); set("adMessage",draft.text);
      set("adKind",draft.kind); set("adCompany",draft.company);
      set("adPlacement",draft.placement); set("adButtonLink",draft.link);
      set("adImageUrl",draft.imageUrl); set("adPrice",draft.price);
      set("adStartDate",draft.start); set("adEndDate",draft.end);
      set("adButtonText",draft.buttonText); set("adActive",draft.active);
      try{typeof updateAdPreview==="function"&&updateAdPreview();}catch(_){}
      document.getElementById("adForm")?.scrollIntoView({behavior:"smooth",block:"start"});
      if(!draft.publish){
        say("الإعلان جاهز 📢 راجعه ودوس «نشر الإعلان»");
        document.getElementById("adTitle")?.focus();
        return;
      }
      const user=await waitSignedAdmin();
      if(!user){
        say("سجّل دخول بجوجل الأول، وبعدين دوس «نشر الإعلان» بنفسك.","error");
        return;
      }
      if(draft.kind==="companyAd"&&!draft.company){
        say("اكتب اسم الشركة الأول، وبعدين دوس «نشر الإعلان».","error");
        document.getElementById("adCompany")?.focus();
        return;
      }
      say("بننشر الإعلان على المتجر… 📢");
      document.getElementById("adForm")?.requestSubmit();
    })().catch(err=>{
      console.error("Office admin deep link",err);
      say("معرفناش نفتح القسم من اللينك، اختاره من القائمة.","error");
    });
  }catch(err){console.error("Office admin deep link init",err);}
})();


/* ===== المكتب الذكي: شخصيات مسؤولة، أوامر بتنفذ في المتجر، وسجل =====
   التوكن بيتحفظ على جهاز أحمد بس (localStorage) ومش موجود في الكود العام.
   التنفيذ نفسه في Cloudflare Worker برابط /office/command، وهو اللي بيتحقق
   من التوكن ومن صلاحية الشخصية وبيسجل كل أمر في officeActions. */
(function noorOfficePanel(){
  const WORKER="https://alnoor-push.ahmedmohmedaboelezz6.workers.dev";
  const EMPLOYEES=[
    {id:"karim",name:"أستاذ كريم",role:"المدير",icon:"👔",color:"#f5c542",example:"راجع سجل المكتب"},
    {id:"youssef",name:"يوسف",role:"متجر النور",icon:"🛍️",color:"#2dd4bf",example:"انشر إعلان في المتجر أهلًا بيكم في متجر النور"},
    {id:"nada",name:"ندى",role:"الامتحانات",icon:"📝",color:"#a78bfa",example:"سجلي مهمة مراجعة نتايج الامتحان"},
    {id:"sara",name:"سارة",role:"تيك توك والسوشيال",icon:"📱",color:"#fb7185",example:"اكتبي مسودة بوست تيك توك عن عرض النهاردة"},
    {id:"mahmoud",name:"محمود",role:"الحسابات",icon:"🧮",color:"#60a5fa",example:"راجع حسابات المتجر والطلبات"},
    {id:"mona",name:"منى",role:"خدمة العملاء وواتساب",icon:"💬",color:"#34d399",example:"راجعي العملاء وقوليلي ملخصهم"}
  ];
  let selected="youssef";
  const $=id=>document.getElementById(id);
  function esc(t){return String(t??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function renderEmployees(){
    const box=$("officeEmployees"); if(!box) return;
    box.innerHTML=EMPLOYEES.map(e=>
      '<button type="button" data-office-emp="'+e.id+'" style="text-align:right;padding:12px;border-radius:14px;cursor:pointer;'+
      'border:2px solid '+(e.id===selected?e.color:"rgba(255,255,255,.14)")+';background:rgba(255,255,255,.04);color:inherit">'+
      '<div style="font-size:26px">'+e.icon+'</div><strong>'+esc(e.name)+'</strong>'+
      '<div style="opacity:.75;font-size:13px">'+esc(e.role)+'</div></button>').join("");
    box.querySelectorAll("[data-office-emp]").forEach(b=>b.addEventListener("click",()=>{
      selected=b.dataset.officeEmp;
      const emp=EMPLOYEES.find(e=>e.id===selected);
      if($("officeSelectedName")) $("officeSelectedName").textContent=emp.name;
      const cmd=$("officeCommand"); if(cmd&&!cmd.value.trim()) cmd.placeholder="مثال: "+emp.example;
      renderEmployees();
    }));
  }
  function token(){
    const input=$("officeToken");
    const typed=input?input.value.trim():"";
    if(typed){ try{localStorage.setItem("noorOfficeToken",typed);}catch(_){} return typed; }
    try{return localStorage.getItem("noorOfficeToken")||"";}catch(_){return "";}
  }
  async function call(path,payload){
    const t=token();
    if(!t) throw new Error("حط توكن المكتب مرة واحدة في الخانة اللي فوق، وبعدها نفّذ على طول.");
    const res=await fetch(WORKER+path,{method:"POST",
      headers:{"Content-Type":"application/json","X-Office-Token":t},
      body:JSON.stringify({...payload,storeId:String(typeof activeAdminStoreId!=="undefined"?activeAdminStoreId:"main")})});
    const data=await res.json().catch(()=>({}));
    if(res.status===401) throw new Error("توكن المكتب مش صح، أو لسه ما اتحطش سر OFFICE_TOKEN في Cloudflare بنفس القيمة.");
    return data;
  }
  window.noorOfficeSend=async function(){
    const out=$("officeResult"), btn=$("officeSendBtn"), cmd=$("officeCommand");
    const text=cmd?cmd.value.trim():"";
    if(!text){ if(out) out.textContent="اكتب الأمر الأول."; return; }
    if(btn) btn.disabled=true;
    if(out) out.textContent="بينفذ…";
    try{
      const data=await call("/office/command",{employee:selected,text});
      if(out) out.textContent=(data.message||(data.ok?"تمام ✓":"ما اتنفذش، جرّب تاني."));
      if(data.ok&&cmd) cmd.value="";
      if(data.ok) window.noorOfficeLoadLog();
    }catch(err){ if(out) out.textContent=String(err&&err.message||err); }
    finally{ if(btn) btn.disabled=false; }
  };
  window.noorOfficeLoadLog=async function(){
    const box=$("officeLog"); if(!box) return;
    try{
      const data=await call("/office/log",{limit:20});
      const names=Object.fromEntries(EMPLOYEES.map(e=>[e.id,e.name]));
      box.innerHTML=(data.actions||[]).map(a=>
        '<div style="padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.04)">'+
        (a.ok?"✅":"⚠️")+" <strong>"+esc(names[a.employee]||a.employee)+"</strong> — "+esc(a.command||a.kind)+
        (a.detail?'<div style="opacity:.8;font-size:13px">'+esc(a.detail)+"</div>":"")+"</div>").join("")
        || '<div style="opacity:.75">السجل لسه فاضي.</div>';
    }catch(err){ box.innerHTML='<div>'+esc(String(err&&err.message||err))+"</div>"; }
  };
  function init(){
    renderEmployees();
    const input=$("officeToken");
    try{ if(input&&localStorage.getItem("noorOfficeToken")) input.placeholder="التوكن محفوظ على الجهاز ده ✓ سيبه فاضي"; }catch(_){}
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init); else init();
})();
