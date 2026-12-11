import { ApiError } from "./api";

export function urlMedia(chemin: string): string {
  return `/api/site/medias/${chemin}`;
}

export async function uploaderPhoto(fichier: File): Promise<string> {
  const corps = new FormData();
  corps.set("fichier", fichier);
  const reponse = await fetch("/api/site/medias", { method: "POST", credentials: "include", body: corps });
  const retour = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new ApiError(reponse.status, typeof retour.erreur === "string" ? retour.erreur : "Erreur d'envoi de la photo.");
  return retour.chemin as string;
}
