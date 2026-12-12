/**
 * Rôles du personnel et matrice des droits — section 3 du cahier des charges.
 * Source unique utilisée par l'API (contrôle d'accès) et par le web (affichage de la navigation).
 * Le rôle Membre (espace adhérent) arrive en phase 2 et n'est pas modélisé ici.
 */
export type Role = "Administrateur" | "Tresorier" | "Secretaire" | "Comptable" | "LectureSeule" | "admin_web";

export const ROLES: Role[] = ["Administrateur", "Tresorier", "Secretaire", "Comptable", "LectureSeule", "admin_web"];

export const LIBELLES_ROLES: Record<Role, string> = {
  Administrateur: "Administrateur",
  Tresorier: "Trésorier",
  Secretaire: "Secrétaire",
  Comptable: "Comptable",
  LectureSeule: "Lecture seule",
  admin_web: "Administrateur site web",
};

export type Acces = "E" | "L" | "-";

export interface Domaine {
  cle: string;
  libelle: string;
  acces: Partial<Record<Role, Acces>>;
}

export const DOMAINES: Domaine[] = [
  { cle: "tableau_de_bord", libelle: "Tableau de bord", acces: { Administrateur: "E", Tresorier: "E", Secretaire: "L", Comptable: "L", LectureSeule: "L" } },
  { cle: "comptes_personnes", libelle: "Comptes et personnes", acces: { Administrateur: "E", Tresorier: "E", Secretaire: "L", Comptable: "L", LectureSeule: "L" } },
  { cle: "paiements", libelle: "Paiements, espèces, remises en banque", acces: { Administrateur: "E", Tresorier: "E", Comptable: "L", LectureSeule: "L" } },
  { cle: "tresorerie", libelle: "Dépenses et trésorerie", acces: { Administrateur: "E", Tresorier: "E", Comptable: "L", LectureSeule: "L" } },
  { cle: "relances", libelle: "Relances", acces: { Administrateur: "E", Tresorier: "E", Secretaire: "L", LectureSeule: "L" } },
  { cle: "recus", libelle: "Reçus", acces: { Administrateur: "E", Tresorier: "E", Secretaire: "L", Comptable: "L", LectureSeule: "L" } },
  { cle: "releves_bancaires", libelle: "Relevés bancaires et rapprochement", acces: { Administrateur: "E", Tresorier: "E", Comptable: "L" } },
  { cle: "messages_groupes", libelle: "Messages groupés", acces: { Administrateur: "E", Tresorier: "L", Secretaire: "E" } },
  { cle: "dossiers_deces", libelle: "Dossiers de décès et documents", acces: { Administrateur: "E", Secretaire: "E" } },
  { cle: "demandes_personnes", libelle: "Demandes de personnes", acces: { Administrateur: "E", Tresorier: "E", Secretaire: "E" } },
  {
    cle: "eligibilite_dependants",
    libelle: "Éligibilité des personnes à charge (21 ans)",
    acces: { Administrateur: "E", Tresorier: "E", Secretaire: "L", Comptable: "L", LectureSeule: "L" },
  },
  {
    cle: "age_limite_famille",
    libelle: "Âge limite famille (65 ans)",
    acces: { Administrateur: "E", Tresorier: "E", Secretaire: "L", Comptable: "L", LectureSeule: "L" },
  },
  { cle: "cagnottes", libelle: "Cagnottes de solidarité", acces: { Administrateur: "E", Tresorier: "E", Secretaire: "L", Comptable: "L" } },
  { cle: "assemblees", libelle: "Assemblées", acces: { Administrateur: "E", Tresorier: "L", Secretaire: "E", LectureSeule: "L" } },
  { cle: "exports", libelle: "Exports Excel et CSV", acces: { Administrateur: "E", Tresorier: "E", Secretaire: "E", Comptable: "E" } },
  { cle: "parametres", libelle: "Paramètres, utilisateurs, journal d'audit", acces: { Administrateur: "E" } },
  { cle: "site_dirigeants", libelle: "Dirigeants du bureau", acces: { Administrateur: "E", admin_web: "E" } },
  { cle: "site_contenu", libelle: "Contenu du site (missions, réalisations, actualités)", acces: { Administrateur: "E", admin_web: "E" } },
  { cle: "site_contacts", libelle: "Contacts WhatsApp du site", acces: { Administrateur: "E", admin_web: "E" } },
  { cle: "site_demandes_adhesion", libelle: "Demandes d'adhésion en ligne", acces: { Administrateur: "E", admin_web: "E" } },
];

export function accesDomaine(role: Role, cleDomaine: string): Acces {
  const domaine = DOMAINES.find((d) => d.cle === cleDomaine);
  return domaine?.acces[role] ?? "-";
}

export function domainesVisibles(role: Role): Domaine[] {
  return DOMAINES.filter((d) => accesDomaine(role, d.cle) !== "-");
}
