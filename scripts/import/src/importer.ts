import { writeFileSync } from "node:fs";
import { lireCotisations, lireListing } from "./lire";
import { construireImport } from "./transformer";
import { validerContreReference } from "./valider";

const DOSSIER = "C:/Users/Soumailou/Downloads/claude_lecture/faso";

function sql(v: string | number | boolean | null): string {
  if (v === null) return "NULL";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "1" : "0";
  return `'${v.replace(/'/g, "''")}'`;
}

async function main() {
  const cotisations = await lireCotisations(`${DOSSIER}/COTISATION ASOFASO.xlsx`);
  const listing = await lireListing(`${DOSSIER}/LISTING ADHERENTS ASOFASO.xlsx`);

  const { comptes, personnes, paiements, anomalies } = construireImport(cotisations, listing);

  console.log(`Comptes : ${comptes.length}`);
  console.log(`Personnes : ${personnes.length}`);
  console.log(`Paiements : ${paiements.length}`);
  console.log(`Anomalies : ${anomalies.length}`);
  console.log();

  validerContreReference(comptes, personnes, paiements);

  console.log(`\n=== Anomalies détaillées (${anomalies.length}) ===`);
  for (const a of anomalies) {
    console.log(`[${a.type}] compte ${a.compteNumero ?? "?"} — ${a.message}`);
  }

  const maintenant = new Date().toISOString();
  const lignesSql: string[] = [];

  for (const c of comptes) {
    lignesSql.push(
      `INSERT INTO comptes (numero, nom_payeur, prenoms_payeur, formule, statut, debut_cotisation, fin_cotisation, frais_adhesion_dus, consentement_service, consentement_annonces, cree_le) VALUES (${sql(
        c.numero
      )}, ${sql(c.nomPayeur)}, ${sql(c.prenomsPayeur)}, ${sql(c.formule)}, ${sql(c.statut)}, ${sql(c.debutCotisation)}, ${sql(
        c.finCotisation
      )}, ${sql(c.fraisAdhesionDus)}, 1, 0, ${sql(maintenant)});`
    );
  }

  for (const p of personnes) {
    lignesSql.push(
      `INSERT INTO personnes (compte_numero, role, sexe, nom, prenom, date_entree, date_naissance, pays, date_deces, obseques_rapatriement) VALUES (${sql(
        p.compteNumero
      )}, ${sql(p.role)}, ${sql(p.sexe)}, ${sql(p.nom)}, ${sql(p.prenom)}, ${sql(p.dateEntree)}, ${sql(p.dateNaissance)}, ${sql(
        p.pays
      )}, ${sql(p.dateDeces)}, ${sql(p.obsequesRapatriement)});`
    );
  }

  for (const p of paiements) {
    lignesSql.push(
      `INSERT INTO paiements (compte_numero, type, mois_concerne, montant, mode, origine, statut, cree_le) VALUES (${sql(
        p.compteNumero
      )}, ${sql(p.type)}, ${sql(p.moisConcerne)}, ${sql(p.montant)}, ${sql("Virement")}, ${sql("import")}, ${sql("valide")}, ${sql(
        maintenant
      )});`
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
      anomalies: anomalies.length,
    }).replace(/'/g, "''")}', ${sql(maintenant)});`
  );

  const chemin = "../../packages/db/import.generated.sql";
  writeFileSync(chemin, lignesSql.join("\n") + "\n", "utf8");
  console.log(`\nFichier SQL généré : ${chemin} (${lignesSql.length} instructions)`);
}

main();
