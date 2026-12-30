import type { Actualite, ContactWhatsapp, DemandeAdhesion, Dirigeant, Mission, Realisation, Sadaqa } from "../types/site";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8787";

/**
 * Sur le Worker déployé, un fetch() direct depuis un Server Component vers
 * l'URL publique d'un autre Worker du même compte (asofaso-api.workers.dev)
 * est bloqué par Cloudflare (erreur 1042, Workers-to-Workers via workers.dev
 * interdit) : on passe par le service binding `API` (voir wrangler.toml) à
 * la place. Import dynamique pour ne jamais embarquer `@opennextjs/cloudflare`
 * dans le bundle navigateur (cette fonction n'est jamais appelée côté client,
 * voir le `typeof window` ci-dessous). `getCloudflareContext` lève une erreur
 * hors du runtime Workers (build `next build`, `next dev`) — fetch classique
 * vers l'URL publique dans ce cas.
 */
async function fetchApi(url: string, init: RequestInit): Promise<Response> {
  if (typeof window === "undefined") {
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      return await getCloudflareContext().env.API.fetch(url, init);
    } catch {
      // Hors runtime Workers (build, next dev) : fetch classique ci-dessous.
    }
  }
  return fetch(url, init);
}

/**
 * Appel public, sans session : le site vitrine ne consomme que les routes
 * `/api/site/*` ouvertes en lecture seule (voir apps/api/src/routes). Jamais
 * de `credentials: "include"` ici, contrairement à apps/web.
 */
async function api<T>(path: string, options: RequestInit = {}, revalidateSeconds = 300): Promise<T> {
  const reponse = await fetchApi(`${BASE_URL}/api/site${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
    next: { revalidate: revalidateSeconds },
    ...options,
  });
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    const message = typeof (donnees as { erreur?: string }).erreur === "string" ? (donnees as { erreur: string }).erreur : "Une erreur est survenue.";
    throw new ApiError(reponse.status, message);
  }
  return donnees as T;
}

export function urlMedia(chemin: string): string {
  return `${BASE_URL}/api/site/medias/${chemin}`;
}

export async function listerDirigeants(): Promise<Dirigeant[]> {
  const { resultats } = await api<{ resultats: Dirigeant[] }>("/dirigeants");
  return resultats;
}

export async function listerMissions(): Promise<Mission[]> {
  const { resultats } = await api<{ resultats: Mission[] }>("/missions");
  return resultats;
}

export async function listerRealisations(): Promise<Realisation[]> {
  const { resultats } = await api<{ resultats: Realisation[] }>("/realisations");
  return resultats;
}

export async function listerSadaqas(): Promise<Sadaqa[]> {
  const { resultats } = await api<{ resultats: Sadaqa[] }>("/sadaqas");
  return resultats;
}

export async function listerActualites(): Promise<Actualite[]> {
  const { resultats } = await api<{ resultats: Actualite[] }>("/actualites");
  return resultats;
}

export async function obtenirActualite(slug: string): Promise<Actualite | null> {
  try {
    return await api<Actualite>(`/actualites/${slug}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export async function obtenirPhotoAccueil(): Promise<string | null> {
  const { photoAccueilCheminR2 } = await api<{ photoAccueilCheminR2: string | null }>("/parametres");
  return photoAccueilCheminR2;
}

export async function obtenirVideoAccueil(): Promise<string | null> {
  const { videoAccueilCheminR2 } = await api<{ videoAccueilCheminR2: string | null }>("/parametres");
  return videoAccueilCheminR2;
}

export async function obtenirLogo(): Promise<string | null> {
  const { logoCheminR2 } = await api<{ logoCheminR2: string | null }>("/parametres");
  return logoCheminR2;
}

export interface ReseauxSociaux {
  facebookUrl: string | null;
  twitterUrl: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  youtubeUrl: string | null;
}

export interface ContactCelluleVeille {
  nom: string;
  telAffiche: string;
  telHref: string;
}

export interface CelluleDeVeille {
  disponibilite: string;
  soutien: string[];
  contacts: ContactCelluleVeille[];
}

function telVersHref(tel: string): string {
  const chiffres = tel.replace(/[^\d+]/g, "");
  return `tel:${chiffres.startsWith("0") ? `+33${chiffres.slice(1)}` : chiffres}`;
}

export async function obtenirCelluleDeVeille(): Promise<CelluleDeVeille> {
  const donnees = await api<{
    celluleVeilleDisponibilite: string;
    celluleVeilleSoutien: string;
    celluleVeilleContact1Nom: string | null;
    celluleVeilleContact1Tel: string | null;
    celluleVeilleContact2Nom: string | null;
    celluleVeilleContact2Tel: string | null;
  }>("/parametres");

  const contacts: ContactCelluleVeille[] = [
    donnees.celluleVeilleContact1Nom && donnees.celluleVeilleContact1Tel
      ? { nom: donnees.celluleVeilleContact1Nom, telAffiche: donnees.celluleVeilleContact1Tel, telHref: telVersHref(donnees.celluleVeilleContact1Tel) }
      : null,
    donnees.celluleVeilleContact2Nom && donnees.celluleVeilleContact2Tel
      ? { nom: donnees.celluleVeilleContact2Nom, telAffiche: donnees.celluleVeilleContact2Tel, telHref: telVersHref(donnees.celluleVeilleContact2Tel) }
      : null,
  ].filter((c): c is ContactCelluleVeille => c !== null);

  return {
    disponibilite: donnees.celluleVeilleDisponibilite,
    soutien: donnees.celluleVeilleSoutien.split(",").map((s) => s.trim()).filter(Boolean),
    contacts,
  };
}

export async function obtenirReseauxSociaux(): Promise<ReseauxSociaux> {
  return api<ReseauxSociaux>("/parametres");
}

export async function listerContactsWhatsapp(): Promise<ContactWhatsapp[]> {
  const { resultats } = await api<{ resultats: ContactWhatsapp[] }>("/contacts-whatsapp");
  return resultats;
}

export async function soumettreDemandeAdhesion(demande: DemandeAdhesion): Promise<void> {
  await api("/demandes-adhesion", { method: "POST", body: JSON.stringify(demande) }, 0);
}

export function lienWhatsapp(contact: ContactWhatsapp): string {
  const message = contact.messagePrerempli ?? "Bonjour, je souhaite obtenir des informations concernant mon adhésion à l'association ASOFASO.";
  return `https://wa.me/${contact.numero}?text=${encodeURIComponent(message)}`;
}
