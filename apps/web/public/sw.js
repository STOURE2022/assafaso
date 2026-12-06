// Service worker ASOFASO (jalon M9) : installabilité + page de repli hors
// ligne + mise à jour contrôlée par l'utilisateur. Ne met JAMAIS en cache les
// appels /api/* — les données de cotisation doivent toujours venir du serveur.
const CACHE = "asofaso-v1";
const PAGE_HORS_LIGNE = "/hors-ligne.html";
const PRECACHE = [PAGE_HORS_LIGNE, "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (evenement) => {
  evenement.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    caches.keys().then((noms) => Promise.all(noms.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
  );
});

// Déclenché par le bouton « Actualiser » du bandeau de mise à jour (jamais
// automatique) : voir useServiceWorkerUpdate côté application.
self.addEventListener("message", (evenement) => {
  if (evenement.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (evenement) => {
  const requete = evenement.request;
  if (requete.method !== "GET") return;

  const url = new URL(requete.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (requete.mode === "navigate") {
    evenement.respondWith(
      fetch(requete).catch(() => caches.match(PAGE_HORS_LIGNE).then((reponse) => reponse ?? Response.error()))
    );
    return;
  }

  evenement.respondWith(
    caches.match(requete).then(
      (depuisCache) =>
        depuisCache ??
        fetch(requete).then((reponseReseau) => {
          if (reponseReseau.ok) {
            const copie = reponseReseau.clone();
            caches.open(CACHE).then((cache) => cache.put(requete, copie));
          }
          return reponseReseau;
        })
    )
  );
});
