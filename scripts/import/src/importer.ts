import { writeFileSync } from "node:fs";
import { lireCotisations, lireListing } from "./lire";
import { construireImport } from "./transformer";
import { chargerParcoursReference, chargerPaiementsReference, reconcilier } from "./valider";

const DOSSIER = "C:/Users/Soumailou/Downloads/claude_lecture/faso";
const DOSSIER_REF = `${DOSSIER}/suite_corrige`;
const APPLIQUER = process.argv.includes("--apply");

function sql(v: string | number | boolean | null): string {
  if (v === null) return "NULL";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "1" : "0";
  return `'${v.replace(/'/g, "''")}'`;
}

const TOTAUX_ATTENDUS: Record<number, { comptes: number; frais: number; cotis: number; nbPaiements: number }> = {
  2017: { comptes: 33, frais: 0, cotis: 1980, nbPaiements: 99 },
  2018: { comptes: 32, frais: 0, cotis: 6540, nbPaiements: 327 },
  2019: { comptes: 27, frais: 240, cotis: 6020, nbPaiements: 301 },
  2020: { comptes: 32, frais: 540, cotis: 4360, nbPaiements: 218 },
  2021: { comptes: 37, frais: 120, cotis: 5170, nbPaiements: 260 },
  2022: { comptes: 39, frais: 120, cotis: 5070, nbPaiements: 261 },
  2023: { comptes: 34, frais: 150, cotis: 5700, nbPaiements: 297 },
  2024: { comptes: 47, frais: 1980, cotis: 4130, nbPaiements: 413 },
  2025: { comptes: 62, frais: 1920, cotis: 6370, nbPaiements: 637 },
  2026: { comptes: 77, frais: 1400, cotis: 7380, nbPaiements: 738 },
  2027: { comptes: 75, frais: 0, cotis: 480, nbPaiements: 48 },
};

const ECHANTILLON = [108782, 100001, 100007, 118388, 108788, 115894];

async function main() {
  const cotisations = await lireCotisations(`${DOSSIER}/COTISATION ASOFASO.xlsx`);
  const listing = await lireListing(`${DOSSIER}/LISTING ADHERENTS ASOFASO.xlsx`);

  const { comptes, personnes, paiements, moisNonRegles, historique, anomalies } = construireImport(cotisations, listing);

  const parcoursRef = chargerParcoursReference(`${DOSSIER_REF}/parcours_adherents.csv`);
  const paiementsRef = chargerPaiementsReference(`${DOSSIER_REF}/paiements_reference.csv`);
  const reco = reconcilier(comptes, paiements, parcoursRef, paiementsRef);

  const lignesRapport: string[] = [];
  const log = (s = "") => {
    console.log(s);
    lignesRapport.push(s);
  };

  log(`# Rapport de contrôle — import historique ASOFASO 2017-2027 (v2)\n`);
  log(`Mode : ${APPLIQUER ? "--apply (écrit import.generated.sql)" : "--dry-run (rapport seulement, aucun fichier écrit)"}\n`);

  log(`## 1. Comptes`);
  log(`- Obtenu : **${comptes.length}** (attendu 107)`);
  log(`- Par formule : Famille=${comptes.filter((c) => c.formule === "Famille").length}, Individuel=${comptes.filter((c) => c.formule === "Individuel").length}`);
  log(
    `- Par statut : Actif=${comptes.filter((c) => c.statut === "Actif").length} (attendu 78), Exclu=${comptes.filter((c) => c.statut === "Exclu").length} (attendu 16), Abandon=${comptes.filter((c) => c.statut === "Abandon").length} (attendu 13), Décédé=${comptes.filter((c) => c.statut === "Décédé").length}`
  );
  log(`- Comptes provisoires : ${comptes.filter((c) => c.numeroProvisoire).length} (attendu 27)`);
  if (reco.comptesManquants.length) log(`- ⚠ Comptes attendus absents de l'import : ${reco.comptesManquants.join(", ")}`);
  if (reco.comptesEnTrop.length) log(`- ⚠ Comptes importés non attendus : ${reco.comptesEnTrop.join(", ")}`);

  log(`\n## 2. Personnes`);
  log(`- Obtenu : **${personnes.length}** (attendu 222, + comptes provisoires sans fiche)`);
  log(`- Décès : ${personnes.filter((p) => p.dateDeces).length} (attendu 3)`);

  log(`\n## 3. Paiements — rapprochement avec paiements_reference.csv (3 660 attendus)`);
  log(`- Total paiements générés : ${paiements.length}`);
  log(`- Adhésions : ${paiements.filter((p) => p.type === "Adhesion").length} paiements, ${(reco.totalAdhesionsObtenu / 100).toFixed(0)} € (attendu 61 / 6 470 €)`);
  log(`- Cotisations : ${paiements.filter((p) => p.type === "Cotisation").length} paiements, ${(reco.totalCotisationsObtenu / 100).toFixed(0)} € (attendu 3 599 / 53 200 €)`);
  log(`- Paiements attendus manquants dans l'import : ${reco.paiementsManquants.length}`);
  for (const m of reco.paiementsManquants.slice(0, 30)) log(`  - MANQUANT ${m.numero} ${m.type} ${m.periode} (${(m.montantCentimes / 100).toFixed(2)}€)`);
  if (reco.paiementsManquants.length > 30) log(`  - ... et ${reco.paiementsManquants.length - 30} de plus`);
  log(`- Paiements importés non attendus (en trop) : ${reco.paiementsEnTrop.length}`);
  for (const m of reco.paiementsEnTrop.slice(0, 30)) log(`  - EN TROP ${m.numero} ${m.type} ${m.periode} (${(m.montantCentimes / 100).toFixed(2)}€)`);
  if (reco.paiementsEnTrop.length > 30) log(`  - ... et ${reco.paiementsEnTrop.length - 30} de plus`);
  log(`- Montants différents : ${reco.paiementsMontantDifferent.length}`);
  for (const m of reco.paiementsMontantDifferent.slice(0, 30))
    log(`  - ${m.numero} ${m.type} ${m.periode} : obtenu ${(m.obtenu / 100).toFixed(2)}€ vs attendu ${(m.attendu / 100).toFixed(2)}€`);

  log(`\n## 4. Rapprochement avec parcours_adherents.csv (premier/dernier mois payé, nb mois)`);
  log(`- Écarts : ${reco.ecartsParcours.length}`);
  for (const e of reco.ecartsParcours.slice(0, 60)) log(`  - compte ${e.numero} [${e.champ}] obtenu=${JSON.stringify(e.obtenu)} attendu=${JSON.stringify(e.attendu)}`);
  if (reco.ecartsParcours.length > 60) log(`  - ... et ${reco.ecartsParcours.length - 60} de plus`);

  log(`\n## 5. Totaux par année (lignes de comptes, Σ frais, Σ cotisations, nb paiements mensuels)`);
  log(`| Année | Lignes obtenu/attendu | Σ frais obtenu/attendu | Σ cotis obtenu/attendu | Nb paiements obtenu/attendu |`);
  log(`|---|---|---|---|---|`);
  for (const annee of Object.keys(TOTAUX_ATTENDUS).map(Number).sort()) {
    const attendu = TOTAUX_ATTENDUS[annee]!;
    const lignesAnnee = [...cotisations.values()].flat().filter((l) => l.annee === annee).length;
    const paiementsAnnee = paiements.filter((p) => p.moisConcerne?.startsWith(String(annee)));
    const fraisAnnee = paiementsAnnee.filter((p) => p.type === "Adhesion").reduce((s, p) => s + p.montant, 0) / 100;
    const cotisAnnee = paiementsAnnee.filter((p) => p.type === "Cotisation").reduce((s, p) => s + p.montant, 0) / 100;
    const nbPaiementsAnnee = paiementsAnnee.filter((p) => p.type === "Cotisation").length;
    const marque = (o: number, a: number) => (o === a ? "✓" : "✗");
    log(
      `| ${annee} | ${marque(lignesAnnee, attendu.comptes)} ${lignesAnnee}/${attendu.comptes} | ${marque(fraisAnnee, attendu.frais)} ${fraisAnnee}/${attendu.frais} | ${marque(cotisAnnee, attendu.cotis)} ${cotisAnnee}/${attendu.cotis} | ${marque(nbPaiementsAnnee, attendu.nbPaiements)} ${nbPaiementsAnnee}/${attendu.nbPaiements} |`
    );
  }

  log(`\n## 6. Comptes provisoires (100001-100027)`);
  for (const c of comptes.filter((c) => c.numeroProvisoire).sort((a, b) => a.numero - b.numero)) {
    log(`- ${c.numero} — ${c.nomPayeur} ${c.prenomsPayeur} — ${c.formule} — statut ${c.statut} — ${c.debutCotisation} → ${c.finCotisation ?? "actif"}`);
  }

  log(`\n## 7. Anomalies (${anomalies.length})`);
  const parType = new Map<string, number>();
  for (const a of anomalies) parType.set(a.type, (parType.get(a.type) ?? 0) + 1);
  for (const [type, n] of [...parType.entries()].sort((a, b) => b[1] - a[1])) log(`- ${type} : ${n}`);

  log(`\n## 8. Échantillon de contrôle (6 comptes)`);
  for (const numero of ECHANTILLON) {
    const c = comptes.find((c) => c.numero === numero);
    if (!c) {
      log(`\n### Compte ${numero} : INTROUVABLE`);
      continue;
    }
    const mesPersonnes = personnes.filter((p) => p.compteNumero === numero);
    const mesPaiements = paiements.filter((p) => p.compteNumero === numero).sort((a, b) => (a.moisConcerne ?? "").localeCompare(b.moisConcerne ?? ""));
    const monHistorique = historique.filter((h) => h.compteNumero === numero);
    log(`\n### Compte ${numero} — ${c.nomPayeur} ${c.prenomsPayeur} (${c.formule}, ${c.statut})`);
    log(`- Début cotisation : ${c.debutCotisation}${c.dateAdhesionDeduite ? " (déduite)" : ""} — Date entrée registre : ${c.dateEntreeRegistre ?? "—"} — Fin : ${c.finCotisation ?? "—"}`);
    log(`- Personnes (${mesPersonnes.length}) : ${mesPersonnes.map((p) => `${p.nom} ${p.prenom} (${p.role})`).join(", ") || "aucune"}`);
    log(`- Paiements (${mesPaiements.length}) : ${mesPaiements.slice(0, 6).map((p) => `${p.moisConcerne}:${p.type}:${(p.montant / 100).toFixed(0)}€`).join(", ")}${mesPaiements.length > 6 ? " ..." : ""}`);
    log(`- Historique (${monHistorique.length}) : ${monHistorique.map((h) => `[${h.typeEvenement}] ${h.description}`).join(" | ") || "aucun"}`);
  }

  log(`\n## 9. Questions section 10 du prompt — valeurs par défaut appliquées`);
  log(`- Q1 adhésions fractionnées = échelonnement vers 120€ : confirmé par l'utilisateur, appliqué.`);
  log(`- Q2 désaccord Famille/Individuel : listing fait foi pour l'état actuel : confirmé par l'utilisateur, appliqué.`);
  log(`- Q3 mois X = mois impayé (compte toujours comme dû, aucune dette fabriquée séparément — l'app calcule déjà le retard sur tout mois non payé) : confirmé par l'utilisateur, appliqué.`);
  log(`- Q4 titulaire 108788 (CAMARA Abdoulaye) retenu. 119987 : titulaire CISSE Soridjan (listing), DOUMBIA Salimata = conjointe (lien_parente="Conjoint") : confirmé par l'utilisateur, appliqué.`);
  log(`- Q5 DEMBELE Monique (100006/120365) : deux comptes liés par une note, non fusionnés : confirmé par l'utilisateur, appliqué.`);
  log(`- Q6 DIALLO Aicha/Aichatou : même personne (compte 100010) : confirmé par l'utilisateur, appliqué.`);
  log(`- Q7 date d'adhésion de référence = DATE ENTRÉE du LISTING (note des cotisations en repli) : confirmé par l'utilisateur, appliqué.`);

  writeFileSync("RAPPORT_IMPORT.md", lignesRapport.join("\n") + "\n", "utf8");
  console.log(`\n(rapport aussi écrit dans scripts/import/RAPPORT_IMPORT.md)`);

  const anomaliesCsv = ["compte;type;message", ...anomalies.map((a) => `${a.compteNumero ?? ""};${a.type};"${a.message.replace(/"/g, '""')}"`)].join(
    "\n"
  );
  writeFileSync("import_anomalies.csv", anomaliesCsv + "\n", "utf8");

  if (!APPLIQUER) {
    console.log(`\n--dry-run : aucun fichier SQL généré. Relancer avec --apply pour produire import.generated.sql (toujours pas exécuté en base).`);
    return;
  }

  const maintenant = new Date().toISOString();
  const lignesSql: string[] = [];

  for (const c of comptes) {
    lignesSql.push(
      `INSERT INTO comptes (numero, nom_payeur, prenoms_payeur, formule, statut, debut_cotisation, date_adhesion_deduite, date_entree_registre, fin_cotisation, frais_adhesion_dus, numero_provisoire, source, consentement_service, consentement_annonces, cree_le) VALUES (${sql(
        c.numero
      )}, ${sql(c.nomPayeur)}, ${sql(c.prenomsPayeur)}, ${sql(c.formule)}, ${sql(c.statut)}, ${sql(c.debutCotisation)}, ${sql(
        c.dateAdhesionDeduite
      )}, ${sql(c.dateEntreeRegistre)}, ${sql(c.finCotisation)}, ${sql(c.fraisAdhesionDus)}, ${sql(c.numeroProvisoire)}, ${sql(
        "import_excel_2026_v2"
      )}, 1, 0, ${sql(maintenant)});`
    );
  }

  for (const p of personnes) {
    lignesSql.push(
      `INSERT INTO personnes (compte_numero, role, sexe, nom, prenom, date_entree, date_naissance, pays, date_deces, obseques_rapatriement, lien_parente) VALUES (${sql(
        p.compteNumero
      )}, ${sql(p.role)}, ${sql(p.sexe)}, ${sql(p.nom)}, ${sql(p.prenom)}, ${sql(p.dateEntree)}, ${sql(p.dateNaissance)}, ${sql(
        p.pays
      )}, ${sql(p.dateDeces)}, ${sql(p.obsequesRapatriement)}, ${sql(p.lienParente)});`
    );
  }

  for (const p of paiements) {
    lignesSql.push(
      `INSERT INTO paiements (compte_numero, type, mois_concerne, montant, mode, anticipe, origine, statut, cree_le) VALUES (${sql(
        p.compteNumero
      )}, ${sql(p.type)}, ${sql(p.moisConcerne)}, ${sql(p.montant)}, ${sql("Inconnu")}, ${sql(p.anticipe)}, ${sql("import")}, ${sql(
        "valide"
      )}, ${sql(maintenant)});`
    );
  }

  for (const m of moisNonRegles) {
    lignesSql.push(`INSERT INTO mois_non_regles (compte_numero, periode, cree_le) VALUES (${sql(m.compteNumero)}, ${sql(m.periode)}, ${sql(maintenant)});`);
  }

  for (const h of historique) {
    lignesSql.push(
      `INSERT INTO historique_compte (compte_numero, type_evenement, date, description, source, cree_le) VALUES (${sql(
        h.compteNumero
      )}, ${sql(h.typeEvenement)}, ${sql(h.date)}, ${sql(h.description)}, ${sql(h.source)}, ${sql(maintenant)});`
    );
  }

  for (const a of anomalies) {
    const details = JSON.stringify({ type: a.type, message: a.message }).replace(/'/g, "''");
    lignesSql.push(
      `INSERT INTO journal_audit (action, cible, details, date) VALUES ('import.anomalie', ${sql(
        a.compteNumero !== null ? `compte:${a.compteNumero}` : null
      )}, '${details}', ${sql(maintenant)});`
    );
  }
  lignesSql.push(
    `INSERT INTO journal_audit (action, cible, details, date) VALUES ('import.execution', NULL, '${JSON.stringify({
      comptes: comptes.length,
      personnes: personnes.length,
      paiements: paiements.length,
      moisNonRegles: moisNonRegles.length,
      historique: historique.length,
      anomalies: anomalies.length,
    }).replace(/'/g, "''")}', ${sql(maintenant)});`
  );

  const chemin = "../../packages/db/import.generated.sql";
  writeFileSync(chemin, lignesSql.join("\n") + "\n", "utf8");
  console.log(`\nFichier SQL généré : ${chemin} (${lignesSql.length} instructions) — PAS exécuté en base (le faire manuellement après validation).`);
}

main();
