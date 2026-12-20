/* متجر النور — عامل خدمة إشعارات Firebase القياسي (v421).
   بيخدم التوكنات اللي اتسجلت في نطاقه الفرعي في
   v414–v417. التسجيل الجديد رجع لعامل المتجر الرئيسي
   (sw.js) اللي كان بيعرض على التليفونات لحد ١٨ ديسمبر،
   والجيلين عايشين مع منع تكرار بالوسم في كاش مشترك،
   فالإشعار يظهر مرة واحدة مهما كان التوكن اللي وصله. */
importScripts("https://www.gstatic.com/firebasejs/11.0.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging-compat.js");

firebase.initializeApp({
    apiKey: "AIzaSyCUNlhqT77N_3aORsYI7S-9buOM-W3eMa8",
    authDomain: "al-amair.firebaseapp.com",
    projectId: "al-amair",
    storageBucket: "al-amair.firebasestorage.app",
    messagingSenderId: "167424721322",
    appId: "1:167424721322:web:ea7e683eac5873ac2cebd3",
    measurementId: "G-BZJYK0JVPT"
});

const messaging = firebase.messaging();

async function noorPushAlreadyShown(tag) {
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

messaging.onBackgroundMessage(function (payload) {
    const d = (payload && payload.data) || {};
    const n = (payload && payload.notification) || {};
    const rawTitle = String(d.title || n.title || "متجر النور").trim();
    const title = rawTitle.includes("متجر النور") ? rawTitle : "متجر النور • " + rawTitle;
    const body = String(d.body || n.body || "عندك إشعار جديد من متجر النور");
    const tag = String(d.tag || d.notificationId || n.tag || ("noor-" + Date.now()));
    const url = String(d.url || "./index.html");
    const icon = new URL("./notification-icon-192.png", self.location.href).href;
    const badge = new URL("./notification-badge.png", self.location.href).href;
    return (async function () {
        if (await noorPushAlreadyShown(tag)) return;
        let shown = false;
        try {
            await self.registration.showNotification(title, {
                body: body, icon: icon, badge: badge, tag: tag,
                renotify: true, vibrate: [300, 100, 300],
                data: { url: url }
            });
            shown = true;
        } catch (_) {
            try {
                await self.registration.showNotification(title, {
                    body: body, icon: icon, tag: tag, renotify: true, data: { url: url }
                });
                shown = true;
            } catch (__) {
                try {
                    await self.registration.showNotification(title, { body: body, tag: tag, renotify: true });
                    shown = true;
                } catch (___) { shown = false; }
            }
        }
        if (shown) await noorPushMarkShown(tag);
    })();
});

self.addEventListener("notificationclick", function (event) {
    event.notification.close();
    const target = (event.notification.data && event.notification.data.url) || "./index.html";
    event.waitUntil(
        clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
            for (const c of list) {
                if ("focus" in c) { c.navigate(target).catch(function () {}); return c.focus(); }
            }
            return clients.openWindow(target);
        })
    );
});
