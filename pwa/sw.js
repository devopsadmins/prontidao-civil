// Service worker do monitor. VERSAO é trocada a cada build, o que descarta o cache antigo.
const VERSAO = "__VERSAO__";
const CACHE = "prontidao-" + VERSAO;
const BASE = ["./", "index.html", "data.json", "manifest.webmanifest", "geo/countries-110m.json", "geo/brasil-uf.json",
  "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("prontidao-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Página e dados: rede primeiro (o nível muda ao longo do dia), cache só quando estiver sem internet.
// Bibliotecas, fontes e mapas: cache primeiro, atualizando em segundo plano.
self.addEventListener("fetch", ev => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Áudio do boletim: direto da rede (o player pede faixas parciais, que o cache não guarda).
  if (url.origin === location.origin && url.pathname.includes("/audio/")) return;
  // Avisos do Inmet ao vivo: sempre da rede (a função já guarda 5 minutos na borda).
  if (url.origin === location.origin && url.pathname.includes("/api/")) return;
  const fresco = req.mode === "navigate" || (url.origin === location.origin && url.pathname.endsWith("/data.json"));
  if (fresco) {
    // Só a página principal vai para a chave "./"; outras páginas (ex.: privacidade.html) ficam com a própria URL.
    const base = new URL(self.registration.scope).pathname;
    const chave = req.mode === "navigate" && (url.pathname === base || url.pathname === base + "index.html") ? "./" : req;
    ev.respondWith(fetch(req).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(chave, copia)); }
      return r;
    }).catch(() => caches.match(chave).then(hit => hit || caches.match("./"))));
    return;
  }
  ev.respondWith(caches.match(req).then(hit => {
    const rede = fetch(req).then(r => {
      if (r.ok || r.type === "opaque") { const copia = r.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
      return r;
    }).catch(() => hit);
    return hit || rede;
  }));
});
