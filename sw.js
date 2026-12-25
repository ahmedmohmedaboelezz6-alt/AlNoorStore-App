/* متجر النور — service worker (v2)
   الهدف: فتح سريع من الموبايل، والموقع يفتح ويعرض آخر كتالوج لو النت قطع أو بقى بطيء.
   طلبات Firebase/Firestore بتعدي على الشبكة مباشرة، لأن Firestore عنده كاش خاص بيه
   (persistentLocalCache) وبيعرض آخر منتجات محفوظة على الجهاز. */

const VERSION = "noor-v440";
const SHELL_CACHE = VERSION + "-shell";
const ASSET_CACHE = VERSION + "-assets";

/* أقصى وقت نستنى فيه الشبكة قبل ما نعرض النسخة المحفوظة.
   على نت ضعيف الصفحة بتبقى محفوظة عند المستخدم، فمش منطقي نستنى تحميل كامل. */
/* شبكة أولًا: لو النت شغال بنجيب أحدث HTML دايمًا، والكاش يخدم بس لما الشبكة تفشل.
   الرقم ده أقصى وقت نستنى فيه الشبكة قبل ما نعتبرها فشلت. */
const NAV_TIMEOUT_MS = 8000;

/* صفحات HTML مش هنا عن قصد: بتتجاب من الشبكة أول ما تفتح وبتتحفظ وقتها.
   تحميل صفحات كاملة وقت التثبيت كان بيعلّق التثبيت أحيانًا، فالعامل ما كانش بيكمل. */
const SHELL = [
    "./manifest.json",
    "./icon-144.png",
    "./icon-180.png",
    "./icon-192.png",
    "./icon-512.png",
    "./icon-maskable-512.png",
    "./notification-icon-192.png",
    "./notification-badge.png",
    "./notification-sound.wav"
];

/* أي تحميل بياخد وقت أكتر من كده بنسيبه ونكمل، عشان التثبيت ما يعلّقش أبدًا */
const INSTALL_FETCH_TIMEOUT_MS = 8000;

function addWithTimeout(cache, url) {
    return new Promise(resolve => {
        let done = false;
        const finish = () => { if (!done) { done = true; resolve(); } };
        const timer = setTimeout(finish, INSTALL_FETCH_TIMEOUT_MS);
        cache.add(new Request(url, { cache: "reload" }))
            .then(() => { clearTimeout(timer); finish(); })
            .catch(() => { clearTimeout(timer); finish(); });
    });
}

/* مكتبات Firebase بتيجي من www.gstatic.com على مسار ثابت فيه رقم النسخة،
   فبنخزنها بكاش أول مرة وبنقدمها من الكاش بعد كده — كده التطبيق بيفتح أوفلاين
   حتى لو كاش المتصفح نفسه اتمسح. */
const CACHE_FIRST_HOSTS = ["www.gstatic.com"];
const ASSET_HOSTS = [
    "fonts.googleapis.com",
    "fonts.gstatic.com",
    "cdnjs.cloudflare.com"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then(cache => Promise.all(SHELL.map(url => addWithTimeout(cache, url))))
            .then(() => self.skipWaiting())
            .catch(() => self.skipWaiting())
    );
});

/* v418: معالج Push رجع هنا. ده العامل اللي كان بيعرض
   الإشعارات بره التليفونات فعلًا لحد ١٨ ديسمبر، وv414
   شالت المعالج ونقلت التسجيل لعامل Firebase في نطاق
   فرعي، فالتوكنات القديمة اللي لسه في قاعدة البيانات
   فضلت تستقبل Push على عامل ما بيعرضش حاجة، والإرسال
   يقول «وصل ٩ أجهزة» والتليفونات ما يظهرش عليها شيء.
   دلوقتي الجيلين عايشين: توكن قديم يعرض من هنا، وتوكن
   v414–v417 يعرض من firebase-messaging-sw.js، ومنع
   التكرار بالوسم في كاش مشترك بين العاملين. */
async function noorPushAlreadyShown(tag) {
    /* v420/v421: «شاف» بس — العلامة بتتكتب بعد العرض الناجح فقط،
       عشان عرض فاشل ما يمنعش إعادة المحاولة لنفس الإشعار. */
    try {
        const cache = await caches.open("noor-push-dedupe-v1");
        const key = new Request(new URL("./__noor_push_seen__/" + encodeURIComponent(tag), self.location.href).href);
        return !!(await cache.match(key));
    } catch (_) {}
    return false;
}
async function noorPushMarkShown(tag) {
    try {
        const cache = await caches.open("noor-push-dedupe-v1");
        const key = new Request(new URL("./__noor_push_seen__/" + encodeURIComponent(tag), self.location.href).href);
        await cache.put(key, new Response(String(Date.now())));
        const keys = await cache.keys();
        if (keys.length > 80) await Promise.all(keys.slice(0, keys.length - 80).map(k => cache.delete(k)));
    } catch (_) {}
}
async function noorShowPush(title, body, tag, url) {
    if (await noorPushAlreadyShown(tag)) return;
    const icon = new URL("./notification-icon-192.png", self.location.href).href;
    const badge = new URL("./notification-badge.png", self.location.href).href;
    const fullTitle = title.includes("متجر النور") ? title : "متجر النور • " + title;
    let shown = false;
    try {
        await self.registration.showNotification(fullTitle, {
            body: body, icon: icon, badge: badge, tag: tag,
            renotify: true, vibrate: [300, 100, 300],
            data: { url: url }
        });
        shown = true;
    } catch (_) {
        /* سامسونج ممكن يرفض خيارات العرض الغنية بصمت:
           أبسط شكل مضمون، وبعده العنوان والنص بس. */
        try {
            await self.registration.showNotification(fullTitle, {
                body: body, icon: icon, tag: tag, renotify: true, data: { url: url }
            });
            shown = true;
        } catch (__) {
            try {
                await self.registration.showNotification(fullTitle, { body: body, tag: tag, renotify: true });
                shown = true;
            } catch (___) { shown = false; }
        }
    }
    if (shown) await noorPushMarkShown(tag);
}
self.addEventListener("push", event => {
    let data = {};
    try { data = event.data ? event.data.json() : {}; } catch (_) {
        try { data = { data: { body: event.data ? event.data.text() : "" } }; } catch (__) {}
    }
    const n = data.notification || (data.webpush && data.webpush.notification) || {};
    const d = data.data || (data.webpush && data.webpush.data) || {};
    const title = String(d.title || n.title || "متجر النور");
    const body = String(d.body || n.body || "عندك إشعار جديد من متجر النور");
    const tag = String(d.tag || d.notificationId || n.tag || ("noor-" + Date.now()));
    const url = String(d.url || (data.fcmOptions && data.fcmOptions.link) || "./index.html");
    event.waitUntil(noorShowPush(title, body, tag, url));
});
self.addEventListener("pushsubscriptionchange", event => {
    /* الاشتراك اتجدد من المتصفح: اشترك بنفس المفتاح،
       والصفحة هتعيد التسجيل والحفظ أول ما تفتح. */
    const opts = event.oldSubscription && event.oldSubscription.options;
    event.waitUntil((async () => {
        try {
            if (opts && opts.applicationServerKey)
                await self.registration.pushManager.subscribe({
                    userVisibleOnly: true, applicationServerKey: opts.applicationServerKey
                });
        } catch (_) {}
        try {
            const list = await clients.matchAll({ type: "window", includeUncontrolled: true });
            for (const c of list) { try { c.postMessage({ type: "noor-push-subscription-changed" }); } catch (_) {} }
        } catch (_) {}
    })());
});
self.addEventListener("notificationclick", event => {
    event.notification.close();
    if (event.action === "close") return;
    const target = (event.notification.data && event.notification.data.url) || "./index.html";
    event.waitUntil(
        clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
            for (const c of list) { if ("focus" in c) { c.navigate(target).catch(() => {}); return c.focus(); } }
            return clients.openWindow(target);
        })
    );
});

self.addEventListener("message", event => {
    if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        if (self.registration.navigationPreload) {
            try { await self.registration.navigationPreload.enable(); } catch (_) {}
        }
        await caches.keys()
            .then(keys => Promise.all(keys.filter(key => key.indexOf(VERSION) !== 0 && key !== "noor-push-dedupe-v1").map(key => caches.delete(key))))
            .then(() => self.clients.claim());
    })());
});

function isFirebase(url) {
    return url.hostname.endsWith("firebaseio.com")
        || (url.hostname.endsWith("googleapis.com") && url.pathname.indexOf("firestore") >= 0)
        || url.hostname.indexOf("firestore") >= 0
        || url.hostname.indexOf("identitytoolkit") >= 0
        || url.hostname.indexOf("securetoken") >= 0
        || url.hostname.indexOf("firebaseapp.com") >= 0
        || url.hostname === "apis.google.com"
        || url.hostname === "accounts.google.com";
}

function offlinePage() {
    const html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">'
        + '<meta name="viewport" content="width=device-width,initial-scale=1">'
        + '<meta name="theme-color" content="#f97316"><title>متجر النور</title>'
        + '<style>html,body{margin:0;height:100%;background:#080b12;color:#f8fafc;'
        + 'font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}'
        + 'main{display:flex;min-height:100%;flex-direction:column;align-items:center;justify-content:center;'
        + 'gap:14px;padding:28px;text-align:center}'
        + 'span{font-size:44px}strong{font-size:17px;font-weight:800}'
        + 'p{margin:0;color:#94a3b8;font-size:13.5px;line-height:1.8}'
        + 'button{margin-top:6px;border:0;border-radius:14px;padding:12px 22px;font:inherit;font-weight:800;'
        + 'color:#0b0f16;background:linear-gradient(135deg,#f97316,#f59e0b);cursor:pointer}</style></head>'
        + '<body><main><span>📶</span><strong>مفيش اتصال بالإنترنت دلوقتي</strong>'
        + '<p>افتح المتجر تاني أول ما النت يرجع،<br>وهتلاقي آخر منتجات زي ما هي.</p>'
        + '<button onclick="location.reload()">جرّب تاني</button></main></body></html>';
    return new Response(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }
    });
}

async function networkFirstNavigation(request) {
    const cache = await caches.open(SHELL_CACHE);
    const cached = (await cache.match(request, { ignoreSearch: true }))
        || (await cache.match("./index.html"));

    /* no-store: صفحة HTML ما تتقدمش من كاش المتصفح، وإلا يفضل يشوف نسخة قديمة
       حتى بعد ما ننشر بناء جديد. الكاش بتاعنا هو اللي بيخدم وقت الانقطاع فقط. */
    const network = (async () => {
        try {
            const preload = self.__noorPreloadResponse;
            if (preload) { self.__noorPreloadResponse = null; const r = await preload; if (r) return r; }
        } catch (_) {}
        return fetch(request, { cache: "no-store" });
    })().then(response => {
        if (response && response.ok) cache.put(request, response.clone()).catch(() => undefined);
        return response;
    }).catch(() => undefined);

    /* إنترنت ضعيف: لو عندنا نسخة محفوظة نفتح بيها فورًا، والجديد يتحفظ
       في الخلفية للزيارة الجاية بدل ما العميل يستنى الشبكة. */
    if (cached) {
        /* مهلة قصيرة للشبكة حتى لا تتعارض نسخة HTML جديدة مع ملفات قديمة
           بعد نشر إصلاح عاجل، وإن تأخرت الشبكة نفتح بالمحفوظة فورًا.
           v426: اللوحة استثناء — دقة النسخة أهم من سرعة الفتح،
           ونسخة لوحة قديمة كانت بتبلّغ «تم الإرسال» من غير عدد. */
        const isAdmin = /5-admin|admin/.test(new URL(request.url).pathname);
        const grace = new Promise(resolve => setTimeout(() => resolve(undefined), isAdmin ? NAV_TIMEOUT_MS : 350));
        const fresh = await Promise.race([network, grace]);
        if (fresh) return fresh;
        network.then(freshResponse => {
            if (freshResponse && self.registration) self.registration.update().catch(() => undefined);
        }).catch(() => undefined);
        return cached;
    }
    const timeout = new Promise(resolve => setTimeout(() => resolve(undefined), NAV_TIMEOUT_MS));
    const winner = await Promise.race([network, timeout]);
    if (winner) return winner;
    return offlinePage();
}

async function cacheFirst(request) {
    const cache = await caches.open(ASSET_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response && response.ok) {
        cache.put(request, response.clone()).then(async () => {
            const keys = await cache.keys();
            if (keys.length > 220) await Promise.all(keys.slice(0, keys.length - 220).map(k => cache.delete(k)));
        }).catch(() => undefined);
    }
    return response;
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(ASSET_CACHE);
    const cached = await cache.match(request);
    const network = fetch(request)
        .then(response => {
            if (response && response.ok) cache.put(request, response.clone()).catch(() => undefined);
            return response;
        })
        .catch(() => undefined);
    return cached || network || Response.error();
}

self.addEventListener("fetch", event => {
    const request = event.request;
    if (request.method !== "GET") return;

    let url;
    try { url = new URL(request.url); } catch (_) { return; }

    if (isFirebase(url)) return;
    /* طلبات المقاطع (Range) بتاعة الفيديو ما تتحطش في الكاش: الرد بيبقى 206 والكاش بيرفضه،
       وده كان بيخلي الفيديو يفشل في أول تحميل وينجح في التاني */
    if (request.headers.get("range")) return;
    if (url.protocol !== "https:" && url.origin !== location.origin) return;

    if (request.mode === "navigate") {
        self.__noorPreloadResponse = event.preloadResponse || null;
        event.respondWith(networkFirstNavigation(request));
        return;
    }
    if (url.origin === location.origin) {
        event.respondWith(cacheFirst(request));
        return;
    }
    if (CACHE_FIRST_HOSTS.indexOf(url.hostname) >= 0) {
        event.respondWith(cacheFirst(request));
        return;
    }
    if (ASSET_HOSTS.indexOf(url.hostname) >= 0) {
        event.respondWith(staleWhileRevalidate(request));
    }
});
