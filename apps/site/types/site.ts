export interface Dirigeant {
  id: number;
  nom: string;
  prenom: string;
  fonction: string;
  ordreAffichage: number;
  photoCheminR2: string | null;
}

export interface Mission {
  id: number;
  titre: string;
  description: string;
  ordreAffichage: number;
}

export interface Realisation {
  id: number;
  titre: string;
  description: string;
  dateRealisation: string | null;
  photoCheminR2: string | null;
  lienExterne: string | null;
  ordreAffichage: number;
}

export interface Sadaqa {
  id: number;
  titre: string;
  photoCheminR2: string | null;
  lienExterne: string | null;
  ordreAffichage: number;
}

export interface Actualite {
  id: number;
  titre: string;
  slug: string;
  resume: string;
  contenu: string;
  photoCheminR2: string | null;
  publieLe: string | null;
}

export interface ContactWhatsapp {
  id: number;
  nom: string;
  fonction: string | null;
  numero: string;
  messagePrerempli: string | null;
  ordreAffichage: number;
}

export interface DemandeAdhesion {
  nom: string;
  prenoms: string;
  dateNaissance?: string;
  telephone: string;
  email?: string;
  formuleSouhaitee: "Famille" | "Individuel";
  message?: string;
}
