/* متجر النور — عامل خدمة إشعارات Firebase القياسي (v417).
   ده الملف اللي Firebase نفسه بيسجّله لما العميل يفعّل
   الإشعارات، وهو اللي بيستلم Push ويعرضه بره التليفون
   والمتجر مقفول. مفيش أي منطق تاني هنا عن قصد. */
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

messaging.onBackgroundMessage(function (payload) {
    const d = (payload && payload.data) || {};
    const rawTitle = String(d.title || "متجر النور").trim();
    const title = rawTitle.includes("متجر النور") ? rawTitle : "متجر النور • " + rawTitle;
    return self.registration.showNotification(title, {
        body: d.body || "عندك إشعار جديد من متجر النور",
        icon: "./notification-icon-192.png",
        badge: "./notification-badge.png",
        tag: d.tag || d.notificationId || ("noor-" + Date.now()),
        renotify: true,
        vibrate: [300, 100, 300],
        data: { url: d.url || "./index.html" }
    });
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
