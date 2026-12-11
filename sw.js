/* متجر النور — service worker
   الهدف: فتح سريع من الموبايل، والموقع يشتغل لو النت قطع بعد أول زيارة.
   ملاحظة: طلبات Firebase/Firestore بتعدي على الشبكة مباشرة، لأن Firestore
   عنده كاش خاص بيه ومينفعش يتخزن هنا. */

const VERSION = "noor-v1";
const SHELL_CACHE = VERSION + "-shell";
const ASSET_CACHE = VERSION + "-assets";

const SHELL = [
    "./",
    "./index.html",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png"
];

const ASSET_HOSTS = [
    "fonts.googleapis.com",
    "fonts.gstatic.com",
    "cdnjs.cloudflare.com"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then(cache => cache.addAll(SHELL).catch(() => undefined))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(key => !key.startsWith(VERSION)).map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

function isFirebase(url) {
    return url.hostname.endsWith("firebaseio.com")
        || url.hostname.endsWith("googleapis.com") && url.pathname.indexOf("firestore") >= 0
        || url.hostname.indexOf("firestore") >= 0
        || url.hostname.indexOf("identitytoolkit") >= 0
        || url.hostname.indexOf("securetoken") >= 0
        || url.hostname.indexOf("firebaseapp.com") >= 0;
}

async function networkFirst(request) {
    const cache = await caches.open(SHELL_CACHE);
    try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
    } catch (error) {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        const fallback = await cache.match("./index.html");
        if (fallback) return fallback;
        throw error;
    }
}

async function cacheFirst(request) {
    const cache = await caches.open(ASSET_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(ASSET_CACHE);
    const cached = await cache.match(request);
    const network = fetch(request)
        .then(response => {
            if (response && response.ok) cache.put(request, response.clone());
            return response;
        })
        .catch(() => undefined);
    return cached || network;
}

self.addEventListener("fetch", event => {
    const request = event.request;
    if (request.method !== "GET") return;

    let url;
    try { url = new URL(request.url); } catch (_) { return; }

    if (isFirebase(url)) return;
    if (url.protocol !== "https:" && url.origin !== location.origin) return;

    if (request.mode === "navigate") {
        event.respondWith(networkFirst(request));
        return;
    }
    if (url.origin === location.origin) {
        event.respondWith(cacheFirst(request));
        return;
    }
    if (ASSET_HOSTS.indexOf(url.hostname) >= 0) {
        event.respondWith(staleWhileRevalidate(request));
    }
});
