import ExcelJS from "exceljs";

export interface MoisCellule {
  mois: number; // 1-12
  valeur: number | string | null;
}

export interface LigneAnnuelle {
  annee: number;
  nom: string;
  prenoms: string;
  formule: "Famille" | "Individuel";
  fraisAdhesionCellule: number | string | null;
  mois: MoisCellule[];
}

export interface PersonneBrute {
  numeroAdherent: number | null; // non-null seulement pour le titulaire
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

const ANNEES_COTISATION = [2024, 2025, 2026, 2027];

function versDate(v: unknown): Date | null {
  return v instanceof Date ? v : null;
}

function versTexte(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  return String(v).trim() || null;
}

export async function lireCotisations(cheminFichier: string): Promise<Map<number, LigneAnnuelle[]>> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(cheminFichier);

  const parCompte = new Map<number, LigneAnnuelle[]>();

  for (const annee of ANNEES_COTISATION) {
    const ws = wb.getWorksheet(`COTISATION ${annee}`);
    if (!ws) continue;

    for (let r = 1; r <= ws.actualRowCount + 5; r++) {
      const row = ws.getRow(r);
      const numero = row.getCell(2).value;
      const nom = row.getCell(3).value;
      const formuleBrute = row.getCell(5).value;

      if (typeof numero !== "number" || typeof nom !== "string") continue;
      if (formuleBrute !== "Famille" && formuleBrute !== "Individuel") continue;
      // N° adhérent attendu sur 6 chiffres (section 3) : une ligne hors de cette plage
      // est une erreur de saisie (observée en pratique sur des lignes modèle 2027 sans
      // aucune donnée de paiement) — ignorée plutôt que de créer un faux compte.
      if (numero < 100000 || numero > 999999) continue;

      const mois: MoisCellule[] = [];
      for (let m = 1; m <= 12; m++) {
        const v = row.getCell(6 + m).value;
        mois.push({ mois: m, valeur: typeof v === "number" || typeof v === "string" ? v : null });
      }

      const ligne: LigneAnnuelle = {
        annee,
        nom: nom.trim(),
        prenoms: versTexte(row.getCell(4).value) ?? "",
        formule: formuleBrute,
        fraisAdhesionCellule: (() => {
          const v = row.getCell(6).value;
          return typeof v === "number" || typeof v === "string" ? v : null;
        })(),
        mois,
      };

      const liste = parCompte.get(numero) ?? [];
      liste.push(ligne);
      parCompte.set(numero, liste);
    }
  }

  return parCompte;
}

export async function lireListing(cheminFichier: string): Promise<Map<number, GroupeCompte>> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(cheminFichier);

  const groupes = new Map<number, GroupeCompte>();

  for (const ws of wb.worksheets) {
    let groupeCourant: GroupeCompte | null = null;

    for (let r = 5; r <= ws.actualRowCount + 10; r++) {
      const row = ws.getRow(r);
      const celluleNumero = row.getCell(1);
      const numeroCell = celluleNumero.value;
      const nom = versTexte(row.getCell(4).value);
      const prenom = versTexte(row.getCell(5).value);
      if (!nom && !prenom) continue;

      // ExcelJS reproduit la valeur d'une cellule fusionnée sur toute la plage de la
      // fusion : une ligne de personne à charge "hérite" ainsi du N° adhérent de son
      // titulaire. Seule la cellule MAÎTRESSE de la fusion marque un vrai nouveau titulaire.
      const estNouveauTitulaire = typeof numeroCell === "number" && (!celluleNumero.isMerged || celluleNumero.master.row === r);

      const personne: PersonneBrute = {
        numeroAdherent: estNouveauTitulaire ? (numeroCell as number) : null,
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

      if (estNouveauTitulaire) {
        groupeCourant = { numero: numeroCell as number, titulaire: personne, personnesACharge: [] };
        groupes.set(numeroCell as number, groupeCourant);
      } else if (groupeCourant) {
        groupeCourant.personnesACharge.push(personne);
      }
      // Sinon : personne sans compte avant tout titulaire — anomalie gérée dans le transformateur.
    }
  }

  return groupes;
}
