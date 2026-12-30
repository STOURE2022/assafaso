/**
 * Analyse d'un relevé bancaire côté navigateur (section 5.5) — ménage le CPU
 * du Worker. Tolère les exports français usuels : CSV (séparateur « ; » ou
 * « , ») ou Excel (.xlsx/.xls), montants avec virgule décimale et espaces
 * milliers, dates JJ/MM/AAAA ou AAAA-MM-JJ, colonnes Débit/Crédit séparées ou
 * un seul Montant, et une éventuelle ligne de titre avant les en-têtes
 * (ex. « Liste des opérations du compte entre le ... et le ... », vu chez
 * certaines banques qui ne mettent pas les en-têtes en première ligne).
 */

export interface LigneReleveParsee {
  date: string; // AAAA-MM-JJ
  libelle: string;
  montant: number; // centimes, signé (positif = crédit)
  empreinte: string;
  // Colonnes optionnelles, absentes d'un relevé bancaire brut mais parfois
  // ajoutées par l'association elle-même dans un fichier préparé à la main
  // (ex. un membre communique son numéro à son paiement) : exploitées quand
  // présentes pour un rapprochement exact, jamais requises.
  numeroAdherent?: number;
  modePaiement?: string;
}

export interface ResultatParsing {
  lignes: LigneReleveParsee[];
  erreurs: string[];
}

const EXTENSIONS_EXCEL = [".xlsx", ".xls"];

function estFichierExcel(fichier: File): boolean {
  return EXTENSIONS_EXCEL.some((ext) => fichier.name.toLowerCase().endsWith(ext)) || fichier.type.includes("spreadsheet") || fichier.type === "application/vnd.ms-excel";
}

/**
 * `File.text()` décode toujours en UTF-8, mais les exports CSV des banques
 * françaises sont très souvent en Windows-1252/Latin-1 (jamais en UTF-8) —
 * d'où des caractères accentués cassés (ex. "Dembélé" → "Demb�l�"). On tente
 * l'UTF-8 strict d'abord (le format le plus courant hors export bancaire) et
 * on ne retombe sur Windows-1252 — qui accepte n'importe quel octet, jamais
 * d'échec — que si le fichier n'est justement pas de l'UTF-8 valide.
 */
async function lireTexteReleve(fichier: File): Promise<string> {
  const octets = new Uint8Array(await fichier.arrayBuffer());
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(octets);
  } catch {
    return new TextDecoder("windows-1252").decode(octets);
  }
}

function detecterSeparateur(enteteBrute: string): string {
  const nbPointVirgule = (enteteBrute.match(/;/g) ?? []).length;
  const nbVirgule = (enteteBrute.match(/,/g) ?? []).length;
  return nbPointVirgule >= nbVirgule ? ";" : ",";
}

function analyserLigneCsv(ligne: string, separateur: string): string[] {
  const champs: string[] = [];
  let champActuel = "";
  let dansGuillemets = false;
  for (let i = 0; i < ligne.length; i++) {
    const car = ligne[i]!;
    if (car === '"') {
      if (dansGuillemets && ligne[i + 1] === '"') {
        champActuel += '"';
        i++;
      } else {
        dansGuillemets = !dansGuillemets;
      }
    } else if (car === separateur && !dansGuillemets) {
      champs.push(champActuel);
      champActuel = "";
    } else {
      champActuel += car;
    }
  }
  champs.push(champActuel);
  return champs.map((c) => c.trim());
}

/** Découpe un texte CSV brut en lignes de cellules — même représentation qu'une feuille Excel (tableau de tableaux de texte). */
function lignesDepuisCsv(texteFichier: string): string[][] {
  const lignesBrutes = texteFichier.split(/\r\n|\n|\r/).filter((l) => l.trim().length > 0);
  if (lignesBrutes.length === 0) return [];
  const separateur = detecterSeparateur(lignesBrutes[0]!);
  return lignesBrutes.map((l) => analyserLigneCsv(l, separateur));
}

/** Découpe un classeur Excel (première feuille) en lignes de cellules, formatées en texte comme un export CSV. */
async function lignesDepuisExcel(fichier: File): Promise<string[][]> {
  const XLSX = await import("xlsx");
  const classeur = XLSX.read(await fichier.arrayBuffer(), { type: "array" });
  const feuille = classeur.Sheets[classeur.SheetNames[0]!]!;
  const lignes = XLSX.utils.sheet_to_json<string[]>(feuille, { header: 1, raw: false, defval: "" });
  return lignes
    .map((ligne) => ligne.map((cellule) => String(cellule ?? "").trim()))
    .filter((ligne) => ligne.some((cellule) => cellule.length > 0));
}

function normaliserEntete(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

function parserMontant(texte: string): number | null {
  const nettoye = texte
    .replace(/[€\s ]/g, "")
    .replace(/\./g, (m, offset, chaine) => (chaine.indexOf(",") > offset ? "" : m)) // point = séparateur de milliers si une virgule suit
    .replace(",", ".");
  if (!nettoye || nettoye === "-") return null;
  const valeur = Number(nettoye);
  if (Number.isNaN(valeur)) return null;
  return Math.round(valeur * 100);
}

const MODES_CONNUS = ["Virement", "Wero", "Cheque", "Carte", "Autre"] as const;

/** Reconnaît les intitulés usuels (accents/casse variables) vers l'un des modes gérés par l'application. */
function normaliserModePaiement(texte: string): string | undefined {
  const t = normaliserEntete(texte);
  if (!t) return undefined;
  if (t.includes("virement")) return "Virement";
  if (t.includes("wero")) return "Wero";
  if (t.includes("cheque")) return "Cheque";
  if (t.includes("carte")) return "Carte";
  if (MODES_CONNUS.map((m) => m.toLowerCase()).includes(t)) return MODES_CONNUS.find((m) => m.toLowerCase() === t);
  return "Autre";
}

function parserDate(texte: string): string | null {
  const t = texte.trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
  return null;
}

async function empreinteDeLigne(date: string, montant: number, libelle: string): Promise<string> {
  const source = `${date}|${montant}|${libelle.trim().toLowerCase()}`;
  const octets = new TextEncoder().encode(source);
  const digest = await crypto.subtle.digest("SHA-256", octets);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Certains exports bancaires ajoutent une ou deux lignes de titre avant les
// en-têtes (ex. « Liste des opérations du compte entre le ... »). On cherche
// la vraie ligne d'en-têtes parmi les premières lignes plutôt que de supposer
// que c'est systématiquement la ligne 1.
const MAX_LIGNES_AVANT_ENTETE = 5;

function trouverLigneEntete(lignes: string[][]): number {
  for (let i = 0; i < Math.min(MAX_LIGNES_AVANT_ENTETE, lignes.length); i++) {
    const entetes = lignes[i]!.map(normaliserEntete);
    const aDate = entetes.some((e) => e.includes("date"));
    const aLibelle = entetes.some((e) => e.includes("libell") || e.includes("intitul") || e.includes("description"));
    const aMontant = entetes.some((e) => e === "montant" || e.includes("montant") || e.includes("debit") || e.includes("credit"));
    if (aDate && aLibelle && aMontant) return i;
  }
  return 0; // Par défaut, comme avant : on suppose la première ligne (message d'erreur explicite si elle ne convient pas non plus).
}

async function construireLignes(toutesLesLignes: string[][]): Promise<ResultatParsing> {
  if (toutesLesLignes.length < 2) return { lignes: [], erreurs: ["Fichier vide ou sans en-tête."] };

  const indexEntete = trouverLigneEntete(toutesLesLignes);
  const entetes = toutesLesLignes[indexEntete]!.map(normaliserEntete);

  const idxDate = entetes.findIndex((e) => e.includes("date"));
  const idxLibelle = entetes.findIndex((e) => e.includes("libell") || e.includes("intitul") || e.includes("description"));
  const idxMontant = entetes.findIndex((e) => e === "montant" || e.includes("montant"));
  const idxDebit = entetes.findIndex((e) => e.includes("debit"));
  const idxCredit = entetes.findIndex((e) => e.includes("credit"));
  // Jamais présentes dans un export bancaire brut — seulement si l'association
  // a elle-même enrichi son fichier avant import (section 5.5, voir ci-dessus).
  const idxNumeroAdherent = entetes.findIndex((e) => e.includes("adherent"));
  const idxModePaiement = entetes.findIndex((e) => e.includes("mode"));

  const erreurs: string[] = [];
  if (idxDate === -1) erreurs.push("Colonne « Date » introuvable.");
  if (idxLibelle === -1) erreurs.push("Colonne « Libellé » introuvable.");
  if (idxMontant === -1 && idxDebit === -1 && idxCredit === -1) erreurs.push("Aucune colonne « Montant », « Débit » ou « Crédit » trouvée.");
  if (erreurs.length > 0) return { lignes: [], erreurs };

  const lignes: LigneReleveParsee[] = [];
  for (let i = indexEntete + 1; i < toutesLesLignes.length; i++) {
    const champs = toutesLesLignes[i]!;
    const date = parserDate(champs[idxDate] ?? "");
    const libelle = (champs[idxLibelle] ?? "").trim();
    if (!date || !libelle) continue;

    let montant: number | null = null;
    if (idxMontant !== -1) {
      montant = parserMontant(champs[idxMontant] ?? "");
    } else {
      const credit = idxCredit !== -1 ? parserMontant(champs[idxCredit] ?? "") : null;
      const debit = idxDebit !== -1 ? parserMontant(champs[idxDebit] ?? "") : null;
      montant = credit && credit !== 0 ? credit : debit ? -Math.abs(debit) : null;
    }
    if (montant === null || montant === 0) continue;

    const numeroAdherentTexte = idxNumeroAdherent !== -1 ? (champs[idxNumeroAdherent] ?? "").replace(/\D/g, "") : "";
    const numeroAdherent = numeroAdherentTexte ? Number(numeroAdherentTexte) : undefined;
    const modePaiement = idxModePaiement !== -1 ? normaliserModePaiement(champs[idxModePaiement] ?? "") : undefined;

    lignes.push({
      date,
      libelle,
      montant,
      empreinte: await empreinteDeLigne(date, montant, libelle),
      ...(numeroAdherent && { numeroAdherent }),
      ...(modePaiement && { modePaiement }),
    });
  }

  if (lignes.length === 0) erreurs.push("Aucune ligne exploitable n'a été trouvée dans le fichier.");
  return { lignes, erreurs };
}

/** Conservé pour compatibilité : analyse un texte CSV déjà lu (séparateur détecté automatiquement). */
export async function parserReleveCsv(texteFichier: string): Promise<ResultatParsing> {
  return construireLignes(lignesDepuisCsv(texteFichier));
}

/** Point d'entrée unique : lit et analyse un fichier de relevé, CSV ou Excel (.xlsx/.xls). */
export async function analyserFichierReleve(fichier: File): Promise<ResultatParsing> {
  if (estFichierExcel(fichier)) return construireLignes(await lignesDepuisExcel(fichier));
  return construireLignes(lignesDepuisCsv(await lireTexteReleve(fichier)));
}
