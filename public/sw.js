/* Service worker di Cantiere Chiaro (app di campo).
 *
 * - Navigazioni: rete prima (con timeout), poi cache, poi /offline.
 *   Si mettono in cache solo le pagine /campo (risposte 200 non rediretté).
 * - /_next/static, /icons, manifest: cache prima (file immutabili con hash).
 * - Mai in cache: richieste non GET, altri domini (Supabase), /api, /auth, richieste RSC.
 * - Messaggi dalla pagina: "warm" (prepara pagine per l'uso offline), "clear-pages" (all'uscita).
 */
const VERSION = "v1";
const STATIC_CACHE = `cc-static-${VERSION}`;
const PAGE_CACHE = `cc-pages-${VERSION}`;
const PRECACHE = ["/offline", "/manifest.webmanifest", "/icons/icon.svg", "/icons/icon-192.png", "/icons/icon-512.png"];
const NAV_TIMEOUT_MS = 4000;
const WARM_MAX_AGE_MS = 12 * 60 * 60 * 1000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((c) => Promise.all(PRECACHE.map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => undefined))).then(() => c))
      // anche i file JS/CSS della pagina /offline, così si vede bene senza rete
      .then((c) => c.match("/offline").then((r) => (r ? r.text() : "")).then((html) => Promise.all(staticRefs(html).map((a) => c.add(a).catch(() => undefined)))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("cc-") && k !== STATIC_CACHE && k !== PAGE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isStaticAsset(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/manifest.webmanifest";
}

function isCampoPage(url) {
  return url.pathname === "/campo" || url.pathname.startsWith("/campo/");
}

/** Una risposta di pagina è "buona" da salvare se 200, HTML e non frutto di un redirect (es. verso /login). */
function cacheablePage(res) {
  return res && res.ok && !res.redirected && res.type === "basic" && (res.headers.get("content-type") || "").includes("text/html");
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase & co: sempre rete
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;
  if (req.headers.get("RSC") || url.searchParams.has("_rsc")) return; // dati di navigazione Next: rete

  if (req.mode === "navigate") {
    event.respondWith(handleNavigation(event, req, url));
    return;
  }
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(req));
  }
});

async function cacheFirst(req) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone()).catch(() => undefined);
  return res;
}

async function fromPageCache(req, url) {
  const cache = await caches.open(PAGE_CACHE);
  return (await cache.match(req)) || (await cache.match(url.pathname, { ignoreSearch: true })) || null;
}

async function offlineFallback() {
  return (await caches.match("/offline")) || new Response("Sei senza rete", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
}

async function handleNavigation(event, req, url) {
  const network = fetch(req).then(async (res) => {
    if (isCampoPage(url) && cacheablePage(res)) {
      const cache = await caches.open(PAGE_CACHE);
      await cache.put(req, res.clone());
    }
    return res;
  });
  // la rete continua in sottofondo anche se rispondiamo dalla cache
  event.waitUntil(network.then(() => undefined, () => undefined));

  if (!isCampoPage(url)) {
    return network.catch(() => offlineFallback());
  }

  // Rete prima, ma con campo debole non lasciamo l'operaio ad aspettare: dopo il timeout usiamo la cache.
  const timeout = new Promise((resolve) => setTimeout(() => resolve("timeout"), NAV_TIMEOUT_MS));
  try {
    const first = await Promise.race([network, timeout]);
    if (first !== "timeout") return first;
    const cached = await fromPageCache(req, url);
    if (cached) return cached;
    return await network;
  } catch {
    return (await fromPageCache(req, url)) || offlineFallback();
  }
}

// ---------------------------------------------------------------------------
// Preparazione pagine per l'uso offline
// ---------------------------------------------------------------------------

/** Estrae i file /_next/static citati da una pagina HTML. */
function staticRefs(html) {
  const out = new Set();
  const re = /\/_next\/static\/[^"'\s\\)<>]+/g;
  let m;
  while ((m = re.exec(html))) out.add(m[0]);
  return Array.from(out);
}

async function warmOne(path, pageCache, staticCache) {
  const url = new URL(path, self.location.origin);
  if (!isCampoPage(url)) return;
  const existing = await pageCache.match(url.href);
  if (existing) {
    const date = Date.parse(existing.headers.get("date") || "");
    if (date && Date.now() - date < WARM_MAX_AGE_MS) return;
  }
  const res = await fetch(url.href, { credentials: "same-origin", headers: { accept: "text/html" } });
  if (!cacheablePage(res)) return;
  const html = await res.clone().text();
  await pageCache.put(url.href, res);
  for (const asset of staticRefs(html)) {
    if (await staticCache.match(asset)) continue;
    try {
      const a = await fetch(asset);
      if (a.ok) await staticCache.put(asset, a);
    } catch {
      /* riproveremo */
    }
  }
}

let warming = Promise.resolve();

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "warm" && Array.isArray(data.urls)) {
    const urls = data.urls.slice(0, 40);
    // una preparazione alla volta, in sequenza, per non saturare la rete del telefono
    warming = warming.then(async () => {
      const [pageCache, staticCache] = await Promise.all([caches.open(PAGE_CACHE), caches.open(STATIC_CACHE)]);
      for (const u of urls) {
        try {
          await warmOne(u, pageCache, staticCache);
        } catch {
          /* offline o errore: si riproverà al prossimo avvio */
        }
      }
    });
    event.waitUntil(warming);
  } else if (data.type === "clear-pages") {
    event.waitUntil(caches.delete(PAGE_CACHE));
  }
});
