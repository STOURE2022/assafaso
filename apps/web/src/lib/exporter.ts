import { api } from "./api";

export interface ColonneExport {
  cle: string;
  titre: string;
  type?: "texte" | "montant" | "date" | "nombre";
}

interface OptionsExport {
  nomFichier: string;
  titre: string;
  colonnes: ColonneExport[];
  lignes: Record<string, unknown>[];
  periode?: string;
  typeAudit: string;
  filtres?: Record<string, unknown>;
}

function valeurPourCellule(valeur: unknown, type: ColonneExport["type"]) {
  if (valeur === null || valeur === undefined) return "";
  if (type === "montant" && typeof valeur === "number") return valeur / 100; // centimes -> euros, vrai nombre
  if (type === "date" && typeof valeur === "string") return new Date(valeur);
  return valeur;
}

async function consignerExport(typeAudit: string, filtres: Record<string, unknown> | undefined, nombreLignes: number) {
  try {
    await api("/exports/consigner", { method: "POST", body: JSON.stringify({ type: typeAudit, filtres: filtres ?? {}, nombreLignes }) });
  } catch {
    // L'export reste utilisable même si la consignation échoue (ex. hors-ligne) ; non bloquant.
  }
}

function telecharger(blob: Blob, nomFichier: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomFichier;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exporterCSV({ nomFichier, colonnes, lignes, typeAudit, filtres }: OptionsExport) {
  const entetes = colonnes.map((c) => c.titre).join(";");
  const corps = lignes
    .map((ligne) =>
      colonnes
        .map((c) => {
          const v = valeurPourCellule(ligne[c.cle], c.type);
          const texte = v instanceof Date ? v.toLocaleDateString("fr-FR") : String(v);
          return `"${texte.replace(/"/g, '""')}"`;
        })
        .join(";")
    )
    .join("\r\n");

  // UTF-8 avec BOM, séparateur point-virgule : compatibilité Excel en français.
  const contenu = "﻿" + entetes + "\r\n" + corps;
  telecharger(new Blob([contenu], { type: "text/csv;charset=utf-8" }), nomFichier);
  await consignerExport(typeAudit, filtres, lignes.length);
}

export async function exporterExcel({ nomFichier, titre, colonnes, lignes, periode, typeAudit, filtres }: OptionsExport) {
  // Chargée seulement ici (pas au démarrage de l'appli) : évite d'alourdir
  // le chargement de chaque page avec une bibliothèque de ~300 Ko.
  const XLSX = await import("xlsx");
  const classeur = XLSX.utils.book_new();

  const lisezMoi = [
    ["ASOFASO —", titre],
    ["Confidentiel — ne pas diffuser."],
    ["Période", periode ?? "—"],
    ["Généré le", new Date().toLocaleString("fr-FR")],
    [],
    ["Colonne", "Signification"],
    ...colonnes.map((c) => [c.titre, c.cle]),
  ];
  const feuilleLisezMoi = XLSX.utils.aoa_to_sheet(lisezMoi);
  XLSX.utils.book_append_sheet(classeur, feuilleLisezMoi, "Lisez-moi");

  const entetes = colonnes.map((c) => c.titre);
  const corps = lignes.map((ligne) => colonnes.map((c) => valeurPourCellule(ligne[c.cle], c.type)));
  const feuilleDonnees = XLSX.utils.aoa_to_sheet([entetes, ...corps]);

  for (const cellRef of Object.keys(feuilleDonnees)) {
    if (cellRef.startsWith("!")) continue;
    const cell = feuilleDonnees[cellRef];
    if (cell.v instanceof Date) cell.t = "d";
  }

  XLSX.utils.book_append_sheet(classeur, feuilleDonnees, "Données");

  const octets = XLSX.write(classeur, { type: "array", bookType: "xlsx" });
  telecharger(new Blob([octets], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), nomFichier);
  await consignerExport(typeAudit, filtres, lignes.length);
}
