/**
 * Les 27 comptes "provisoires" (100001-100027) : anciens adhérents (2017-2023)
 * ou futurs adhérents (100027) sans N° adhérent réel dans les classeurs.
 * Table donnée par le prompt d'import v2 (section 2) — assignation déterministe
 * déjà faite par le trésorier, reprise ici telle quelle comme clé de
 * rapprochement nom/prénom -> numéro (la chronologie de chaque compte, elle,
 * est reconstruite depuis les cellules Excel, pas depuis cette table).
 */
export interface CompteProvisoire {
  numero: number;
  nom: string;
  prenom: string;
  formule: "Famille" | "Individuel";
}

export const COMPTES_PROVISOIRES: CompteProvisoire[] = [
  { numero: 100001, nom: "BAGAYOKO", prenom: "Bakary", formule: "Individuel" },
  { numero: 100002, nom: "BAMBA", prenom: "Moussa", formule: "Individuel" },
  { numero: 100003, nom: "CAMARA", prenom: "Ousmane", formule: "Individuel" },
  { numero: 100004, nom: "COULIBALY", prenom: "Tiemoko", formule: "Individuel" },
  { numero: 100005, nom: "COULIBALY", prenom: "Lassana", formule: "Individuel" },
  { numero: 100006, nom: "DEMBELE", prenom: "Monique", formule: "Individuel" },
  { numero: 100007, nom: "DIAKITE", prenom: "Lamine", formule: "Famille" },
  { numero: 100008, nom: "DIAKITE", prenom: "Moussa", formule: "Famille" },
  { numero: 100009, nom: "DIALLO", prenom: "Cheick Oumar", formule: "Famille" },
  { numero: 100010, nom: "DIALLO", prenom: "Aicha", formule: "Individuel" },
  { numero: 100011, nom: "KEITA", prenom: "Oumar", formule: "Individuel" },
  { numero: 100012, nom: "KONDE", prenom: "Mamadou", formule: "Famille" },
  { numero: 100013, nom: "KONE", prenom: "Charles", formule: "Individuel" },
  { numero: 100014, nom: "KONTAO", prenom: "Bintou", formule: "Famille" },
  { numero: 100015, nom: "SACKO", prenom: "Bakary", formule: "Individuel" },
  { numero: 100016, nom: "SACKO", prenom: "Amara", formule: "Individuel" },
  { numero: 100017, nom: "SOUARE", prenom: "Bassidiki", formule: "Famille" },
  { numero: 100018, nom: "TRAORE", prenom: "Ousmane", formule: "Famille" },
  { numero: 100019, nom: "TRAORE", prenom: "Géraldine", formule: "Famille" },
  { numero: 100020, nom: "TRAORE", prenom: "Mohamed Sékou", formule: "Individuel" },
  { numero: 100021, nom: "KOUYATE", prenom: "Youssouf", formule: "Individuel" },
  { numero: 100022, nom: "SIDIBE", prenom: "Minata", formule: "Individuel" },
  { numero: 100023, nom: "CISSE", prenom: "Kalilou", formule: "Individuel" },
  { numero: 100024, nom: "SYLLA", prenom: "Mahmadou", formule: "Individuel" },
  { numero: 100025, nom: "DIARRA", prenom: "Cheickna", formule: "Famille" },
  { numero: 100026, nom: "KOITA", prenom: "Fatoumata", formule: "Famille" },
  { numero: 100027, nom: "KONATE", prenom: "Aminata-Soukhaina", formule: "Individuel" },
];

/** Variantes de nom/prénom connues pour une même personne (section 5.11 du prompt). */
const ALIAS: Array<{ depuis: [string, string]; vers: [string, string] }> = [
  { depuis: ["DIALLO", "Aichatou"], vers: ["DIALLO", "Aicha"] },
];

export function normaliserNom(nom: string, prenom: string): string {
  const net = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/EP\s+\S+/i, "") // "KONATE EP CAMARA" -> "KONATE" (nom d'épouse)
      .replace(/\([^)]*\)/g, "") // annotations entre parenthèses
      .replace(/[^A-Z]/gi, " ")
      .trim()
      .replace(/\s+/g, " ")
      .toUpperCase();
  let n = net(nom);
  let p = net(prenom);
  for (const a of ALIAS) {
    if (n === net(a.depuis[0]) && p === net(a.depuis[1])) {
      n = net(a.vers[0]);
      p = net(a.vers[1]);
    }
  }
  return `${n}|${p}`;
}

const INDEX = new Map(COMPTES_PROVISOIRES.map((c) => [normaliserNom(c.nom, c.prenom), c]));

export function resoudreCompteProvisoire(nom: string, prenom: string): CompteProvisoire | null {
  return INDEX.get(normaliserNom(nom, prenom)) ?? null;
}
