const CACHE_NAME = "map-music-v3";
const FILES_TO_CACHE = [
    "/",
    "/index.html",
    "/manifest.json",
    "/icon-192.png",
    "/icon-512.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(FILES_TO_CACHE))
    );
    self.skipWaiting();
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key => key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            ))
    );
    self.clients.claim();
});

self.addEventListener("fetch", event => {
    const req = event.request;
    if (req.method !== "GET") return;

    const url = req.url;
    if (url.includes("/api/") || url.includes("supabase")) {
        return;
    }

    // HTML / navegação: tenta rede primeiro para pegar atualizações do Render
    if (req.mode === "navigate" || url.endsWith("/index.html")) {
        event.respondWith(
            fetch(req)
                .then(res => {
                    const copia = res.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(req, copia));
                    return res;
                })
                .catch(() => caches.match(req).then(r => r || caches.match("/index.html")))
        );
        return;
    }

    // Arquivos estáticos (manifest e ícones): cache com fallback para rede
    event.respondWith(
        caches.match(req).then(resp => {
            return resp || fetch(req).then(res => {
                const copia = res.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(req, copia));
                return res;
            });
        })
    );
});
