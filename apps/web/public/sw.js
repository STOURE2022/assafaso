// Service worker ASOFASO (jalon M9) : installabilité + page de repli hors
// ligne + mise à jour contrôlée par l'utilisateur. Ne met JAMAIS en cache les
// appels /api/* — les données de cotisation doivent toujours venir du serveur.
const CACHE = "asofaso-v2";
const PAGE_HORS_LIGNE = "/hors-ligne.html";
const PRECACHE = [
  PAGE_HORS_LIGNE,
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-192-maskable.png",
  "/icons/icon-512-maskable.png",
];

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

// Notifications push (Web Push) : le navigateur a déjà déchiffré la charge
// utile avant de livrer l'événement — voir apps/api/src/lib/push.ts pour
// l'émission (titre/message en clair, jamais de donnée sensible dans le push
// lui-même, seulement un rappel qu'il faut ouvrir l'app pour le détail).
self.addEventListener("push", (evenement) => {
  let donnees = { titre: "ASOFASO", message: "Vous avez une nouvelle notification." };
  try {
    if (evenement.data) donnees = { ...donnees, ...evenement.data.json() };
  } catch {
    // Charge illisible (format inattendu) : on garde le message générique ci-dessus.
  }

  evenement.waitUntil(
    self.registration.showNotification(donnees.titre, {
      body: donnees.message,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { lien: donnees.lien || "/" },
    })
  );
});

self.addEventListener("notificationclick", (evenement) => {
  evenement.notification.close();
  const lien = evenement.notification.data?.lien || "/";

  evenement.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((fenetres) => {
      for (const fenetre of fenetres) {
        if (new URL(fenetre.url).origin === self.location.origin && "focus" in fenetre) {
          fenetre.navigate(lien);
          return fenetre.focus();
        }
      }
      return self.clients.openWindow(lien);
    })
  );
});
