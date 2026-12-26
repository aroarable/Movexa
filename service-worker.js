const CACHE_NAME = "movexa-v4";
const CORE_ASSETS = [
    "/Anasayfa/index.html",
    "/Anasayfa/style.css",
    "/Anasayfa/config.js",
    "/Anasayfa/app.js",
    "/CSS/Global.css",
    "/JS/Global.js",
    "/PWA/Manifest.json",
    "/PWA/icon.svg",
    "/service-worker.js"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS))
    );
    self.skipWaiting();
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys
                    .filter(key => key.startsWith("movexa-") && key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    const requestUrl = new URL(event.request.url);
    if (requestUrl.origin !== self.location.origin) return;
    if (requestUrl.pathname.startsWith("/api/")) {
        event.respondWith(fetch(event.request));
        return;
    }

    if (event.request.mode === "navigate") {
        event.respondWith(
            fetch(event.request)
                .catch(() => caches.match("/Anasayfa/index.html"))
        );
        return;
    }

    const sameOriginAsset =
        /\/(Anasayfa\/(app\.js|config\.js|style\.css|index\.html)|CSS\/Global\.css|JS\/Global\.js|PWA\/Manifest\.json|PWA\/icon\.svg|service-worker\.js)$/.test(
            requestUrl.pathname
        );

    if (sameOriginAsset) {
        event.respondWith(
            fetch(event.request)
                .then(response => {
                    if (response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then(cache =>
                            cache.put(event.request, copy)
                        );
                    }
                    return response;
                })
                .catch(() => caches.match(event.request))
        );
        return;
    }

    event.respondWith(
        caches.match(event.request).then(cached => {
            if (cached) return cached;

            return fetch(event.request).then(response => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then(cache =>
                        cache.put(event.request, copy)
                    );
                }
                return response;
            });
        })
    );
});
