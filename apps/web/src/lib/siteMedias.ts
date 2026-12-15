import { ApiError } from "./api";

export function urlMedia(chemin: string): string {
  return `/api/site/medias/${chemin}`;
}

async function uploaderFichier(fichier: File, messageErreurDefaut: string): Promise<string> {
  const corps = new FormData();
  corps.set("fichier", fichier);
  const reponse = await fetch("/api/site/medias", { method: "POST", credentials: "include", body: corps });
  const retour = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new ApiError(reponse.status, typeof retour.erreur === "string" ? retour.erreur : messageErreurDefaut);
  return retour.chemin as string;
}

export async function uploaderPhoto(fichier: File): Promise<string> {
  return uploaderFichier(fichier, "Erreur d'envoi de la photo.");
}

export async function uploaderVideo(fichier: File): Promise<string> {
  return uploaderFichier(fichier, "Erreur d'envoi de la vidéo.");
}
