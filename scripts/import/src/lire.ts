import ExcelJS from "exceljs";
import { resoudreCompteProvisoire } from "./comptesProvisoires";

export interface MoisCellule {
  mois: number; // 1-12
  valeur: number | string | null;
}

export interface LigneAnnuelle {
  annee: number;
  ligneExcel: number;
  /** null seulement si aucun N° n'a pu être résolu (anomalie, section 2). */
  numero: number | null;
  numeroProvisoire: boolean;
  nom: string;
  prenoms: string;
  formule: "Famille" | "Individuel";
  fraisAdhesionCellule: number | string | null;
  mois: MoisCellule[];
}

export interface PersonneBrute {
  numeroAdherent: number | null; // non-null seulement pour le titulaire
  numeroProvisoire: boolean;
  formule: string | null;
  sexe: string | null;
  nom: string;
  prenom: string;
  dateEntree: Date | null;
  dateNaissance: Date | null;
  pays: string | null;
  dateDeces: Date | null;
  obsequesRapatriement: string | null;
  feuille: string;
}

export interface GroupeCompte {
  numero: number;
  titulaire: PersonneBrute;
  personnesACharge: PersonneBrute[];
}

const ANNEES_RECENTES = [2024, 2025, 2026, 2027];
const ANNEES_ANCIENNES = [2017, 2018, 2019, 2020, 2021, 2022, 2023];

/** Corrections de N° connues (prompt section 2) : fautes de saisie et compléments non saisis. */
function corrigerNumero(numeroBrut: number | null, nom: string, prenoms: string): number | null {
  if (numeroBrut === 1203) return 120456; // COULIBALY Mohamed, 2027
  if (numeroBrut === 1212117) return 121217; // DIAKITÉ Mariam, 2027
  if (numeroBrut !== null) return numeroBrut;

  const n = nom.trim().toUpperCase();
  const p = prenoms.trim().toUpperCase();
  if (n === "KASSOGUE" && p.startsWith("ADAMA")) return 108799; // 2017-2019, N° absent
  if ((n === "SANGARE" || n === "SANGARÉ") && p.startsWith("FANTA")) return 121169; // 2026-2027, N° absent
  return null;
}

function versDate(v: unknown): Date | null {
  return v instanceof Date ? v : null;
}

function versTexte(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  return String(v).trim() || null;
}

/** Normalise "Famille"/"Individuel" en tolérant casse et espaces parasites (ex. " Famille", "individuel"). */
function normaliserFormule(v: unknown): "Famille" | "Individuel" | null {
  if (typeof v !== "string") return null;
  const t = v.trim().toLowerCase();
  if (t === "famille") return "Famille";
  if (t === "individuel") return "Individuel";
  return null;
}

/** Cellule à texte enrichi (gras/couleur...) : exceljs renvoie {richText:[{text}, ...]} plutôt qu'une chaîne. */
/**
 * `actualRowCount` d'exceljs peut être inférieur au vrai contenu si la plage
 * utilisée (`dimensions`) de la feuille n'a pas été recalculée après une
 * saisie manuelle tardive (observé sur LISTING FAMILLES : actualRowCount=191
 * alors que des familles vont jusqu'à la ligne 236). `dimensions.bottom` est
 * la source fiable quand elle existe.
 */
function dernièreLigneUtile(ws: ExcelJS.Worksheet): number {
  return Math.max(ws.actualRowCount, ws.dimensions?.bottom ?? 0);
}

function texteDepuisRichText(v: unknown): string | null {
  if (v && typeof v === "object" && "richText" in (v as Record<string, unknown>)) {
    const parts = (v as { richText: Array<{ text?: string }> }).richText;
    if (Array.isArray(parts)) return parts.map((p) => p.text ?? "").join("");
  }
  return null;
}

function versNumeroOuTexte(v: unknown): number | string | null {
  if (typeof v === "number" || typeof v === "string") return v;
  const richText = texteDepuisRichText(v);
  if (richText !== null) return richText;
  // Cellule formule (ex. "=-E18", valant 0, section 4 du prompt v2) : exceljs
  // renvoie {formula, result, ...} plutôt que la valeur calculée directement.
  if (v && typeof v === "object" && "result" in (v as Record<string, unknown>)) {
    const r = (v as { result: unknown }).result;
    if (typeof r === "number" || typeof r === "string") return r;
  }
  return null;
}

/** Résout le N° d'une ligne sans N° de compte via la table des comptes provisoires (section 2). */
function resoudreNumeroAncien(
  numeroBrut: number | null,
  nom: string,
  prenoms: string
): { numero: number | null; provisoire: boolean } {
  const corrige = corrigerNumero(numeroBrut, nom, prenoms);
  if (corrige !== null) return { numero: corrige, provisoire: false };
  const provisoire = resoudreCompteProvisoire(nom, prenoms);
  if (provisoire) return { numero: provisoire.numero, provisoire: true };
  return { numero: null, provisoire: false };
}

export async function lireCotisations(cheminFichier: string): Promise<Map<number, LigneAnnuelle[]>> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(cheminFichier);

  const parCompte = new Map<number, LigneAnnuelle[]>();
  const nonResolues: Array<{ annee: number; ligneExcel: number; nom: string; prenoms: string }> = [];

  function enregistrer(ligne: LigneAnnuelle) {
    const liste = parCompte.get(ligne.numero!) ?? [];
    liste.push(ligne);
    parCompte.set(ligne.numero!, liste);
  }

  // --- 2024-2027 : N° en colonne B, nom C, prénoms D, formule E, frais F, mois G..R ---
  for (const annee of ANNEES_RECENTES) {
    const ws = wb.getWorksheet(`COTISATION ${annee}`);
    if (!ws) continue;

    for (let r = 1; r <= dernièreLigneUtile(ws) + 5; r++) {
      const row = ws.getRow(r);
      const numeroCellule = row.getCell(2).value;
      const nom = row.getCell(3).value;
      const formule = normaliserFormule(row.getCell(5).value);

      if (typeof nom !== "string" || !formule) continue;

      const prenoms = versTexte(row.getCell(4).value) ?? "";
      const numeroBrut = typeof numeroCellule === "number" ? numeroCellule : null;
      const { numero, provisoire } = resoudreNumeroAncien(numeroBrut, nom, prenoms);
      if (numero === null || numero < 100000 || numero > 999999) {
        nonResolues.push({ annee, ligneExcel: r, nom: nom.trim(), prenoms });
        continue;
      }

      const mois: MoisCellule[] = [];
      for (let m = 1; m <= 12; m++) {
        const v = row.getCell(6 + m).value;
        mois.push({ mois: m, valeur: versNumeroOuTexte(v) });
      }

      enregistrer({
        annee,
        ligneExcel: r,
        numero,
        numeroProvisoire: provisoire,
        nom: nom.trim(),
        prenoms,
        formule,
        fraisAdhesionCellule: versNumeroOuTexte(row.getCell(6).value),
        mois,
      });
    }
  }

  // --- 2017-2023 : nom B, prénoms C, formule D, frais E, mois F.., N° dans une colonne à part ---
  for (const annee of ANNEES_ANCIENNES) {
    const ws = wb.getWorksheet(`COTISATION ${annee}`);
    if (!ws) continue;

    const moisCols: Array<{ col: number; mois: number }> =
      annee === 2017
        ? [
            { col: 6, mois: 10 },
            { col: 7, mois: 11 },
            { col: 8, mois: 12 },
          ]
        : Array.from({ length: 12 }, (_, i) => ({ col: 6 + i, mois: i + 1 }));

    for (let r = 1; r <= dernièreLigneUtile(ws) + 10; r++) {
      const row = ws.getRow(r);
      const nom = row.getCell(2).value;
      const formule = normaliserFormule(row.getCell(4).value);

      if (typeof nom !== "string" || !formule) continue;

      const prenoms = versTexte(row.getCell(3).value) ?? "";

      // Colonne du N° : J en 2017, S en 2018-2023, sauf exception V en 2023 ligne 21
      // (FOFANA Mohamed, où S contient la note "Adhésion 01/01/23").
      const colNumero = annee === 2017 ? 10 : annee === 2023 && r === 21 ? 22 : 19;
      const numeroCellule = row.getCell(colNumero).value;
      const numeroBrut = typeof numeroCellule === "number" ? numeroCellule : null;

      const { numero, provisoire } = resoudreNumeroAncien(numeroBrut, nom, prenoms);
      if (numero === null) {
        nonResolues.push({ annee, ligneExcel: r, nom: nom.trim(), prenoms });
        continue;
      }

      const mois: MoisCellule[] = moisCols.map(({ col, mois }) => ({
        mois,
        valeur: versNumeroOuTexte(row.getCell(col).value),
      }));

      // La colonne du N° sert aussi de colonne "note" quand il n'y a pas de N°
      // réel à cet endroit (ex. "ABANDON DÉC. 2017" en J22/2017, souvent en
      // texte enrichi) : le texte porte son propre mois/année (section 2 du
      // prompt v2), lu à part des colonnes de mois normales.
      const noteNumeroColonne = typeof numeroCellule === "string" ? numeroCellule : texteDepuisRichText(numeroCellule);
      if (noteNumeroColonne && noteNumeroColonne.trim()) {
        mois.push({ mois: 12, valeur: noteNumeroColonne });
      }

      enregistrer({
        annee,
        ligneExcel: r,
        numero,
        numeroProvisoire: provisoire,
        nom: nom.trim(),
        prenoms,
        formule,
        fraisAdhesionCellule: versNumeroOuTexte(row.getCell(5).value),
        mois,
      });
    }
  }

  if (nonResolues.length > 0) {
    // Remonté en anomalie par le transformateur (voir importer.ts) ; affiché ici
    // immédiatement aussi pour ne jamais passer inaperçu pendant la lecture.
    console.error(
      `\n⚠ ${nonResolues.length} ligne(s) de cotisation sans N° adhérent résolu (ni réel, ni provisoire) :`,
      nonResolues
    );
  }

  return parCompte;
}

export async function lireListing(cheminFichier: string): Promise<Map<number, GroupeCompte>> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(cheminFichier);

  const groupes = new Map<number, GroupeCompte>();

  for (const ws of wb.worksheets) {
    // Feuille "INDIVIDUEL ET 65 ANS+" : une ligne = un adhérent, pas de bloc
    // fusionné (contrairement à "FAMILLES") — chaque ligne est son propre titulaire,
    // même les rares lignes sans N° (ex. KONATE EP CAMARA Aminata-Soukhaïna, section 3).
    const feuilleIndividuelle = /INDIVIDUEL/i.test(ws.name);
    let groupeCourant: GroupeCompte | null = null;

    for (let r = 5; r <= dernièreLigneUtile(ws) + 10; r++) {
      const row = ws.getRow(r);
      const celluleNumero = row.getCell(1);
      const numeroCell = celluleNumero.value;
      const nom = versTexte(row.getCell(4).value);
      const prenom = versTexte(row.getCell(5).value);
      if (!nom && !prenom) continue;

      const estNouveauTitulaire = feuilleIndividuelle
        ? true
        : typeof numeroCell === "number" && (!celluleNumero.isMerged || Number(celluleNumero.master.row) === r);

      let numeroResolu: number | null = typeof numeroCell === "number" ? numeroCell : null;
      let provisoire = false;
      if (estNouveauTitulaire && numeroResolu === null) {
        const match = resoudreCompteProvisoire(nom ?? "", prenom ?? "");
        if (match) {
          numeroResolu = match.numero;
          provisoire = true;
        }
      }

      const personne: PersonneBrute = {
        numeroAdherent: estNouveauTitulaire ? numeroResolu : null,
        numeroProvisoire: provisoire,
        formule: versTexte(row.getCell(2).value),
        sexe: versTexte(row.getCell(3).value),
        nom: nom ?? "",
        prenom: prenom ?? "",
        dateEntree: versDate(row.getCell(6).value),
        dateNaissance: versDate(row.getCell(7).value),
        pays: versTexte(row.getCell(9).value),
        dateDeces: versDate(row.getCell(10).value),
        obsequesRapatriement: versTexte(row.getCell(11).value),
        feuille: ws.name,
      };

      if (estNouveauTitulaire && numeroResolu !== null) {
        groupeCourant = { numero: numeroResolu, titulaire: personne, personnesACharge: [] };
        groupes.set(numeroResolu, groupeCourant);
      } else if (estNouveauTitulaire) {
        console.error(`⚠ LISTING (${ws.name} L${r}) : "${nom} ${prenom}" sans N° résolu — ligne ignorée.`);
      } else if (groupeCourant) {
        groupeCourant.personnesACharge.push(personne);
      }
      // Sinon : personne sans compte avant tout titulaire — anomalie gérée dans le transformateur.
    }
  }

  return groupes;
}
