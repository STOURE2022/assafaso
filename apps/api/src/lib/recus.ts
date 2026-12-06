import { and, eq, max } from "drizzle-orm";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { comptes as comptesTable, createDb, paiements as paiementsTable, parametresAssociation, recus as recusTable } from "@asofaso/db";
import type { Env } from "../types";

type Db = ReturnType<typeof createDb>;

const MOIS_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

function libelleMois(moisISO: string): string {
  const [annee, mois] = moisISO.slice(0, 7).split("-");
  return `${MOIS_FR[Number(mois) - 1]} ${annee}`;
}

export function periodeLibellePourPaiement(type: string, moisConcerne: string | null): string {
  if (type === "Cotisation" && moisConcerne) {
    const libelle = libelleMois(moisConcerne);
    return libelle.charAt(0).toUpperCase() + libelle.slice(1);
  }
  if (type === "Adhesion") return "Frais d'adhésion";
  return "Paiement";
}

async function prochaineSequence(db: Db, annee: number): Promise<number> {
  const ligne = (await db.select({ max: max(recusTable.sequence) }).from(recusTable).where(eq(recusTable.annee, annee)))[0];
  return (ligne?.max ?? 0) + 1;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function dateFr(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("fr-FR");
}

interface DonneesPdfRecu {
  numero: string;
  type: "Recu" | "Avoir";
  nomAssociation: string;
  signatureTresorier: string | null;
  titulaire: string;
  compteNumero: number;
  periodeLibelle: string;
  montant: number;
  mode: string | null;
  datePaiement: string | null;
  dateEmission: string;
  recuOrigineNumero?: string | null;
  dateOrigine?: string | null;
}

async function genererPdfRecu(d: DonneesPdfRecu): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const largeur = 595.28;
  const hauteur = 841.89;
  const page = doc.addPage([largeur, hauteur]);
  const police = await doc.embedFont(StandardFonts.Helvetica);
  const policeGras = await doc.embedFont(StandardFonts.HelveticaBold);

  const marge = 56;
  let y = hauteur - marge;
  const noir = rgb(0.11, 0.14, 0.19);
  const gris = rgb(0.42, 0.46, 0.52);
  const avertissement = rgb(0.54, 0.39, 0.08);
  const dangerCouleur = rgb(0.75, 0.18, 0.17);

  page.drawText(d.nomAssociation, { x: marge, y, size: 18, font: policeGras, color: noir });
  y -= 28;

  const estAvoir = d.type === "Avoir";
  page.drawText(estAvoir ? `AVOIR N° ${d.numero}` : `REÇU N° ${d.numero}`, {
    x: marge,
    y,
    size: 15,
    font: policeGras,
    color: estAvoir ? avertissement : noir,
  });
  y -= 20;

  if (estAvoir && d.recuOrigineNumero) {
    page.drawText(`Annule et remplace le reçu ${d.recuOrigineNumero}, émis le ${dateFr(d.dateOrigine ?? null)}.`, {
      x: marge,
      y,
      size: 10,
      font: police,
      color: avertissement,
    });
    y -= 24;
  } else {
    y -= 6;
  }

  const champ = (libelle: string, valeur: string) => {
    page.drawText(libelle.toUpperCase(), { x: marge, y, size: 8, font: policeGras, color: gris });
    y -= 13;
    page.drawText(valeur, { x: marge, y, size: 12, font: police, color: noir });
    y -= 22;
  };

  champ("Délivré à", d.titulaire);
  champ("N° de compte", String(d.compteNumero));
  champ("Période couverte", d.periodeLibelle);
  champ("Mode de paiement", d.mode ?? "-");
  champ("Date de paiement", dateFr(d.datePaiement));
  champ("Date d'émission", dateFr(d.dateEmission));

  y -= 10;
  page.drawText(`MONTANT ${estAvoir ? "ANNULÉ" : "REÇU"}`, { x: marge, y, size: 10, font: policeGras, color: gris });
  page.drawText(euros(d.montant), {
    x: largeur - marge - 140,
    y: y - 2,
    size: 16,
    font: policeGras,
    color: d.montant < 0 ? dangerCouleur : noir,
  });
  y -= 60;

  page.drawText(`Fait à Paris, le ${dateFr(d.dateEmission)}`, { x: marge, y, size: 9, font: police, color: gris });
  page.drawText("Reçu de paiement simple - ne constitue pas un reçu fiscal.", { x: marge, y: y - 13, size: 9, font: police, color: gris });

  const boiteX = largeur - marge - 180;
  page.drawRectangle({ x: boiteX, y: y - 44, width: 180, height: 44, borderColor: gris, borderWidth: 1 });
  page.drawText("Le Trésorier", { x: boiteX + 10, y: y - 20, size: 9, font: policeGras, color: noir });
  if (d.signatureTresorier) {
    page.drawText(d.signatureTresorier, { x: boiteX + 10, y: y - 34, size: 9, font: police, color: gris });
  }

  return doc.save();
}

interface ParamsRecu {
  paiementId: number;
  compteNumero: number;
  montant: number;
  mode: string | null;
  type: "Cotisation" | "Adhesion" | "Autre";
  moisConcerne: string | null;
  datePaiement: string | null;
  utilisateurId: number | null;
}

export async function creerRecuPourPaiement(env: Env, db: Db, params: ParamsRecu): Promise<{ id: number; numero: string }> {
  const compte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, params.compteNumero)).limit(1))[0];
  if (!compte) throw new Error("Compte introuvable pour la génération du reçu.");
  const assoc = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];

  const maintenant = new Date().toISOString();
  const annee = Number(maintenant.slice(0, 4));
  const sequence = await prochaineSequence(db, annee);
  const numero = `R-${annee}-${String(sequence).padStart(4, "0")}`;
  const periodeLibelle = periodeLibellePourPaiement(params.type, params.moisConcerne);

  const pdf = await genererPdfRecu({
    numero,
    type: "Recu",
    nomAssociation: assoc?.nomAssociation ?? "ASOFASO",
    signatureTresorier: assoc?.signatureTresorier ?? null,
    titulaire: `${compte.nomPayeur} ${compte.prenomsPayeur}`,
    compteNumero: compte.numero,
    periodeLibelle,
    montant: params.montant,
    mode: params.mode,
    datePaiement: params.datePaiement,
    dateEmission: maintenant,
  });

  const cheminR2 = `recus/${numero}.pdf`;
  await env.RECUS.put(cheminR2, pdf, { httpMetadata: { contentType: "application/pdf" } });

  const insertion = await db
    .insert(recusTable)
    .values({
      numero,
      annee,
      sequence,
      type: "Recu",
      paiementId: params.paiementId,
      compteNumero: params.compteNumero,
      recuOrigineId: null,
      montant: params.montant,
      periodeLibelle,
      cheminR2,
      genereLe: maintenant,
      generePar: params.utilisateurId,
    })
    .returning({ id: recusTable.id });

  return { id: insertion[0]!.id, numero };
}

interface ParamsAvoir {
  recuOrigine: { id: number; numero: string; genereLe: string; paiementId: number };
  compteNumero: number;
  montant: number;
  utilisateurId: number | null;
}

export async function creerAvoirPourPaiement(env: Env, db: Db, params: ParamsAvoir): Promise<{ id: number; numero: string }> {
  const compte = (await db.select().from(comptesTable).where(eq(comptesTable.numero, params.compteNumero)).limit(1))[0];
  if (!compte) throw new Error("Compte introuvable pour la génération de l'avoir.");
  const assoc = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];

  const maintenant = new Date().toISOString();
  const annee = Number(maintenant.slice(0, 4));
  const sequence = await prochaineSequence(db, annee);
  const numero = `R-${annee}-${String(sequence).padStart(4, "0")}`;
  const montant = -Math.abs(params.montant);

  const pdf = await genererPdfRecu({
    numero,
    type: "Avoir",
    nomAssociation: assoc?.nomAssociation ?? "ASOFASO",
    signatureTresorier: assoc?.signatureTresorier ?? null,
    titulaire: `${compte.nomPayeur} ${compte.prenomsPayeur}`,
    compteNumero: compte.numero,
    periodeLibelle: "-",
    montant,
    mode: null,
    datePaiement: null,
    dateEmission: maintenant,
    recuOrigineNumero: params.recuOrigine.numero,
    dateOrigine: params.recuOrigine.genereLe,
  });

  const cheminR2 = `recus/${numero}.pdf`;
  await env.RECUS.put(cheminR2, pdf, { httpMetadata: { contentType: "application/pdf" } });

  const insertion = await db
    .insert(recusTable)
    .values({
      numero,
      annee,
      sequence,
      type: "Avoir",
      paiementId: params.recuOrigine.paiementId,
      compteNumero: params.compteNumero,
      recuOrigineId: params.recuOrigine.id,
      montant,
      periodeLibelle: "-",
      cheminR2,
      genereLe: maintenant,
      generePar: params.utilisateurId,
    })
    .returning({ id: recusTable.id });

  return { id: insertion[0]!.id, numero };
}

/**
 * Point d'entrée unique utilisé à la saisie, à l'annulation d'un paiement et au
 * téléchargement à la demande : renvoie le reçu (ou l'avoir si le paiement est
 * annulé) en le générant s'il n'existe pas encore — jamais de doublon ni de
 * modification d'un reçu existant.
 */
export async function assurerRecuPourPaiement(
  env: Env,
  db: Db,
  paiementId: number,
  utilisateurId: number | null
): Promise<{ id: number; numero: string; cheminR2: string; cree: boolean } | null> {
  const paiement = (await db.select().from(paiementsTable).where(eq(paiementsTable.id, paiementId)).limit(1))[0];
  if (!paiement) return null;

  if (paiement.statut === "annule") {
    const avoir = (
      await db.select().from(recusTable).where(and(eq(recusTable.paiementId, paiementId), eq(recusTable.type, "Avoir"))).limit(1)
    )[0];
    if (avoir) return { id: avoir.id, numero: avoir.numero, cheminR2: avoir.cheminR2, cree: false };

    const recuOrigine = (
      await db.select().from(recusTable).where(and(eq(recusTable.paiementId, paiementId), eq(recusTable.type, "Recu"))).limit(1)
    )[0];
    if (!recuOrigine) return null;

    const cree = await creerAvoirPourPaiement(env, db, {
      recuOrigine: { id: recuOrigine.id, numero: recuOrigine.numero, genereLe: recuOrigine.genereLe, paiementId },
      compteNumero: paiement.compteNumero,
      montant: paiement.montant,
      utilisateurId,
    });
    return { id: cree.id, numero: cree.numero, cheminR2: `recus/${cree.numero}.pdf`, cree: true };
  }

  const existant = (
    await db.select().from(recusTable).where(and(eq(recusTable.paiementId, paiementId), eq(recusTable.type, "Recu"))).limit(1)
  )[0];
  if (existant) return { id: existant.id, numero: existant.numero, cheminR2: existant.cheminR2, cree: false };

  const cree = await creerRecuPourPaiement(env, db, {
    paiementId,
    compteNumero: paiement.compteNumero,
    montant: paiement.montant,
    mode: paiement.mode,
    type: paiement.type,
    moisConcerne: paiement.moisConcerne,
    datePaiement: paiement.datePaiement,
    utilisateurId,
  });
  return { id: cree.id, numero: cree.numero, cheminR2: `recus/${cree.numero}.pdf`, cree: true };
}
