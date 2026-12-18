import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { api, ApiError } from "../lib/api";

interface ParametresAssociation {
  nomAssociation: string;
  iban: string | null;
  bic: string | null;
  titulaireCompte: string | null;
  numeroWero: string | null;
  tarifFamille: number;
  tarifIndividuel: number;
  ageStandardMin: number;
  fraisAdhesionStandard: number;
  fraisAdhesionSenior: number;
  ageSeniorMin: number;
  ageSeniorMax: number;
  jourLimite: number;
  debutSuivi: string;
  ageLimiteFamille: number;
  plafondDeclarationsParJour: number;
  delaiAlerteDeclarationJours: number;
  delaiMinRelanceJours: number;
  seuilNiveau1: number;
  seuilNiveau2: number;
  seuilNiveau3: number;
  seuilNiveau4: number;
  modeleRelanceNiveau1: string | null;
  validationAutoReleveActive: boolean;
  seuilValidationAutoReleve: number;
  recusAnnuelsActif: boolean;
  recusAnnuelsMois: number;
  recusAnnuelsJour: number;
  connexionTotpActif: boolean;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function centimesVersEntreeEuros(centimes: number): string {
  return (centimes / 100).toString();
}

const MOIS_ANNEE = [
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

function entreeEurosVersCentimes(valeur: string): number {
  return Math.round(Number(valeur) * 100);
}

export function Parametres() {
  const [donnees, setDonnees] = useState<ParametresAssociation | null>(null);
  const [brouillon, setBrouillon] = useState<ParametresAssociation | null>(null);
  const [edition, setEdition] = useState(false);
  const [enregistre, setEnregistre] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    api<ParametresAssociation>("/parametres")
      .then(setDonnees)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, []);

  if (erreur) return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!donnees) return <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  async function enregistrer() {
    if (!brouillon) return;
    try {
      const maj = await api<ParametresAssociation>("/parametres", { method: "PUT", body: JSON.stringify(brouillon) });
      setDonnees(maj);
      setEdition(false);
      setEnregistre(true);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  return (
    <div className="max-w-3xl flex flex-col gap-6">
      <div className="flex justify-between items-center gap-3 flex-wrap">
        <h1 className="text-2xl font-extrabold m-0">Paramètres</h1>
        <div className="flex gap-4">
          <Link to="/utilisateurs" className="text-sm font-bold no-underline text-[var(--color-primary)]">
            Utilisateurs →
          </Link>
          <Link to="/diagnostics" className="text-sm font-bold no-underline text-[var(--color-primary)]">
            Diagnostics et capacité →
          </Link>
        </div>
      </div>

      <div className="bg-[var(--color-warning-bg)] border border-[var(--color-warning)] text-[var(--color-warning)] rounded-xl px-4 py-3.5 text-sm font-semibold">
        ⚠ Valeurs de démonstration — à remplacer par les vraies coordonnées de l'association avant la mise en production.
      </div>

      {enregistre && (
        <div className="bg-[var(--color-success-bg)] border border-[var(--color-success)] text-[var(--color-success)] rounded-xl px-4 py-3.5 text-sm font-semibold flex justify-between items-center">
          <span>✓ Paramètres enregistrés.</span>
          <button onClick={() => setEnregistre(false)} className="bg-transparent border-none text-[var(--color-success)] font-bold cursor-pointer">
            Fermer
          </button>
        </div>
      )}

      <section className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="text-base font-extrabold m-0">Coordonnées de paiement de l'association</h2>
        {!edition ? (
          <dl className="grid grid-cols-[220px_1fr] gap-y-2.5 gap-x-4 text-sm">
            <dt className="text-[var(--color-text-muted)]">IBAN</dt>
            <dd className="font-semibold m-0">{donnees.iban}</dd>
            <dt className="text-[var(--color-text-muted)]">BIC</dt>
            <dd className="font-semibold m-0">{donnees.bic}</dd>
            <dt className="text-[var(--color-text-muted)]">Titulaire du compte</dt>
            <dd className="font-semibold m-0">{donnees.titulaireCompte}</dd>
            <dt className="text-[var(--color-text-muted)]">Numéro Wero</dt>
            <dd className="font-semibold m-0">{donnees.numeroWero}</dd>
          </dl>
        ) : (
          <div className="flex flex-col gap-3 max-w-md">
            <Input label="IBAN" value={brouillon?.iban ?? ""} onChange={(e) => setBrouillon((b) => (b ? { ...b, iban: e.target.value } : b))} />
            <Input label="BIC" value={brouillon?.bic ?? ""} onChange={(e) => setBrouillon((b) => (b ? { ...b, bic: e.target.value } : b))} />
            <Input
              label="Titulaire du compte"
              value={brouillon?.titulaireCompte ?? ""}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, titulaireCompte: e.target.value } : b))}
            />
            <Input
              label="Numéro Wero"
              value={brouillon?.numeroWero ?? ""}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, numeroWero: e.target.value } : b))}
            />
          </div>
        )}
      </section>

      <section className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="text-base font-extrabold m-0">Tarifs et frais</h2>
        {!edition ? (
          <dl className="grid grid-cols-[220px_1fr] gap-y-2.5 gap-x-4 text-sm">
            <dt className="text-[var(--color-text-muted)]">Tarif mensuel Famille</dt>
            <dd className="font-semibold m-0">{euros(donnees.tarifFamille)}</dd>
            <dt className="text-[var(--color-text-muted)]">Tarif mensuel Individuel</dt>
            <dd className="font-semibold m-0">{euros(donnees.tarifIndividuel)}</dd>
            <dt className="text-[var(--color-text-muted)]">Frais d'adhésion standard</dt>
            <dd className="font-semibold m-0">
              {euros(donnees.fraisAdhesionStandard)} — {donnees.ageStandardMin} à {donnees.ageSeniorMin - 1} ans inclus
            </dd>
            <dt className="text-[var(--color-text-muted)]">Droits d'entrée senior (personne seule)</dt>
            <dd className="font-semibold m-0">
              {euros(donnees.fraisAdhesionSenior)} — {donnees.ageSeniorMin} à {donnees.ageSeniorMax} ans inclus
            </dd>
            <dt className="text-[var(--color-text-muted)]">Jour limite de paiement</dt>
            <dd className="font-semibold m-0">Le {donnees.jourLimite} du mois</dd>
            <dt className="text-[var(--color-text-muted)]">Début du suivi</dt>
            <dd className="font-semibold m-0">{donnees.debutSuivi}</dd>
            <dt className="text-[var(--color-text-muted)]">Âge limite formule Famille</dt>
            <dd className="font-semibold m-0">{donnees.ageLimiteFamille} ans</dd>
            <dt className="text-[var(--color-text-muted)]">Mois déclarables par un adhérent — max/jour</dt>
            <dd className="font-semibold m-0">{donnees.plafondDeclarationsParJour} mois/jour</dd>
            <dt className="text-[var(--color-text-muted)]">Déclarations non traitées — alerte après</dt>
            <dd className="font-semibold m-0">{donnees.delaiAlerteDeclarationJours} jour(s)</dd>
          </dl>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            <Input
              label="Tarif mensuel Famille (€)"
              type="number"
              step="0.01"
              min={0}
              value={centimesVersEntreeEuros(brouillon?.tarifFamille ?? 0)}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, tarifFamille: entreeEurosVersCentimes(e.target.value) } : b))}
            />
            <Input
              label="Tarif mensuel Individuel (€)"
              type="number"
              step="0.01"
              min={0}
              value={centimesVersEntreeEuros(brouillon?.tarifIndividuel ?? 0)}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, tarifIndividuel: entreeEurosVersCentimes(e.target.value) } : b))}
            />
            <Input
              label="Frais d'adhésion standard (€)"
              type="number"
              step="0.01"
              min={0}
              value={centimesVersEntreeEuros(brouillon?.fraisAdhesionStandard ?? 0)}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, fraisAdhesionStandard: entreeEurosVersCentimes(e.target.value) } : b))}
            />
            <Input
              label="Âge standard — minimum (ans)"
              aide={`Maximum automatique : âge senior minimum - 1, soit ${(brouillon?.ageSeniorMin ?? 1) - 1} an(s) actuellement.`}
              type="number"
              min={0}
              value={brouillon?.ageStandardMin ?? 0}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, ageStandardMin: Number(e.target.value) } : b))}
            />
            <Input
              label="Droits d'entrée senior (€)"
              type="number"
              step="0.01"
              min={0}
              value={centimesVersEntreeEuros(brouillon?.fraisAdhesionSenior ?? 0)}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, fraisAdhesionSenior: entreeEurosVersCentimes(e.target.value) } : b))}
            />
            <Input
              label="Âge senior — minimum (ans)"
              type="number"
              min={0}
              value={brouillon?.ageSeniorMin ?? 0}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, ageSeniorMin: Number(e.target.value) } : b))}
            />
            <Input
              label="Âge senior — maximum (ans)"
              type="number"
              min={0}
              value={brouillon?.ageSeniorMax ?? 0}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, ageSeniorMax: Number(e.target.value) } : b))}
            />
            <Input
              label="Jour limite de paiement"
              type="number"
              min={1}
              max={31}
              value={brouillon?.jourLimite ?? 1}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, jourLimite: Number(e.target.value) } : b))}
            />
            <Input
              label="Début du suivi"
              type="date"
              value={brouillon?.debutSuivi ?? ""}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, debutSuivi: e.target.value } : b))}
            />
            <Input
              label="Âge limite formule Famille (ans)"
              type="number"
              min={0}
              value={brouillon?.ageLimiteFamille ?? 0}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, ageLimiteFamille: Number(e.target.value) } : b))}
            />
            <Input
              label="Mois déclarables par un adhérent — max/jour"
              aide="Garde-fou anti-abus : total de mois de cotisation qu'un même compte peut déclarer payés en une journée, toutes déclarations cumulées."
              type="number"
              min={1}
              value={brouillon?.plafondDeclarationsParJour ?? 1}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, plafondDeclarationsParJour: Number(e.target.value) } : b))}
            />
            <Input
              label="Déclarations non traitées — alerte après (jours)"
              type="number"
              min={1}
              value={brouillon?.delaiAlerteDeclarationJours ?? 1}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, delaiAlerteDeclarationJours: Number(e.target.value) } : b))}
            />
          </div>
        )}
      </section>

      <section className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="text-base font-extrabold m-0">Relances</h2>
        {!edition ? (
          <dl className="grid grid-cols-[220px_1fr] gap-y-2.5 gap-x-4 text-sm">
            <dt className="text-[var(--color-text-muted)]">Délai minimum entre deux relances</dt>
            <dd className="font-semibold m-0">{donnees.delaiMinRelanceJours} jours</dd>
            <dt className="text-[var(--color-text-muted)]">Niveau 1</dt>
            <dd className="font-semibold m-0">à partir de {donnees.seuilNiveau1} mois de retard</dd>
            <dt className="text-[var(--color-text-muted)]">Niveau 2</dt>
            <dd className="font-semibold m-0">à partir de {donnees.seuilNiveau2} mois</dd>
            <dt className="text-[var(--color-text-muted)]">Niveau 3</dt>
            <dd className="font-semibold m-0">à partir de {donnees.seuilNiveau3} mois</dd>
            <dt className="text-[var(--color-text-muted)]">Niveau 4</dt>
            <dd className="font-semibold m-0">à partir de {donnees.seuilNiveau4} mois</dd>
          </dl>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            <Input
              label="Délai minimum entre deux relances (jours)"
              type="number"
              min={1}
              value={brouillon?.delaiMinRelanceJours ?? 1}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, delaiMinRelanceJours: Number(e.target.value) } : b))}
            />
            <Input
              label="Niveau 1 (mois de retard)"
              type="number"
              min={1}
              value={brouillon?.seuilNiveau1 ?? 1}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, seuilNiveau1: Number(e.target.value) } : b))}
            />
            <Input
              label="Niveau 2 (mois de retard)"
              type="number"
              min={1}
              value={brouillon?.seuilNiveau2 ?? 1}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, seuilNiveau2: Number(e.target.value) } : b))}
            />
            <Input
              label="Niveau 3 (mois de retard)"
              type="number"
              min={1}
              value={brouillon?.seuilNiveau3 ?? 1}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, seuilNiveau3: Number(e.target.value) } : b))}
            />
            <Input
              label="Niveau 4 (mois de retard)"
              type="number"
              min={1}
              value={brouillon?.seuilNiveau4 ?? 1}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, seuilNiveau4: Number(e.target.value) } : b))}
            />
          </div>
        )}
        <div>
          <div className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wide mb-2">Modèle — niveau 1</div>
          <div className="bg-[var(--color-surface-2)] rounded-lg px-3.5 py-3 text-[13px] font-mono">{donnees.modeleRelanceNiveau1}</div>
          <Link to="/modeles-relance" className="text-xs font-bold no-underline text-[var(--color-primary)] mt-2 inline-block">
            Gérer les modèles de message et l'envoi automatique →
          </Link>
        </div>
      </section>

      <section className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="text-base font-extrabold m-0">Relevés bancaires — validation automatique</h2>
        <p className="text-sm text-[var(--color-text-muted)] m-0 max-w-lg">
          Désactivée par défaut : chaque ligne de relevé importée reste à valider par le personnel. Si activée, une
          ligne dont la suggestion atteint le seuil ci-dessous crée directement le paiement, sans intervention.
        </p>
        {!edition ? (
          <dl className="grid grid-cols-[220px_1fr] gap-y-2.5 gap-x-4 text-sm">
            <dt className="text-[var(--color-text-muted)]">Validation automatique</dt>
            <dd className="font-semibold m-0">{donnees.validationAutoReleveActive ? "Activée" : "Désactivée"}</dd>
            <dt className="text-[var(--color-text-muted)]">Seuil de score requis</dt>
            <dd className="font-semibold m-0">{donnees.seuilValidationAutoReleve}/100</dd>
          </dl>
        ) : (
          <div className="flex flex-col gap-3 max-w-md">
            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={brouillon?.validationAutoReleveActive ?? false}
                onChange={(e) => setBrouillon((b) => (b ? { ...b, validationAutoReleveActive: e.target.checked } : b))}
                className="w-4 h-4"
              />
              Activer la validation automatique
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold max-w-[200px]">
              Seuil de score (0-100)
              <input
                type="number"
                min={0}
                max={100}
                value={brouillon?.seuilValidationAutoReleve ?? 90}
                onChange={(e) => setBrouillon((b) => (b ? { ...b, seuilValidationAutoReleve: Number(e.target.value) } : b))}
                className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
              />
            </label>
          </div>
        )}
      </section>

      <section className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="text-base font-extrabold m-0">Reçus annuels de cotisations</h2>
        <p className="text-sm text-[var(--color-text-muted)] m-0 max-w-lg">
          Envoyés automatiquement une fois par an aux comptes à jour, à la date ci-dessous (par défaut le 5 décembre). Les comptes en
          retard peuvent toujours être générés manuellement depuis{" "}
          <Link to="/recus-annuels" className="font-bold underline">
            Reçus annuels
          </Link>
          .
        </p>
        {!edition ? (
          <dl className="grid grid-cols-[220px_1fr] gap-y-2.5 gap-x-4 text-sm">
            <dt className="text-[var(--color-text-muted)]">Envoi automatique</dt>
            <dd className="font-semibold m-0">{donnees.recusAnnuelsActif ? "Activé" : "Désactivé"}</dd>
            <dt className="text-[var(--color-text-muted)]">Date d'envoi</dt>
            <dd className="font-semibold m-0">
              Le {donnees.recusAnnuelsJour} {MOIS_ANNEE[donnees.recusAnnuelsMois - 1]}
            </dd>
          </dl>
        ) : (
          <div className="flex flex-col gap-3 max-w-md">
            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={brouillon?.recusAnnuelsActif ?? false}
                onChange={(e) => setBrouillon((b) => (b ? { ...b, recusAnnuelsActif: e.target.checked } : b))}
                className="w-4 h-4"
              />
              Activer l'envoi automatique
            </label>
            <div className="flex gap-3">
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                Mois
                <select
                  value={brouillon?.recusAnnuelsMois ?? 12}
                  onChange={(e) => setBrouillon((b) => (b ? { ...b, recusAnnuelsMois: Number(e.target.value) } : b))}
                  className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
                >
                  {MOIS_ANNEE.map((libelle, i) => (
                    <option key={libelle} value={i + 1}>
                      {libelle}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                Jour
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={brouillon?.recusAnnuelsJour ?? 5}
                  onChange={(e) => setBrouillon((b) => (b ? { ...b, recusAnnuelsJour: Number(e.target.value) } : b))}
                  className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm w-24"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      <section className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 flex flex-col gap-4">
        <h2 className="text-base font-extrabold m-0">Connexion de l'équipe</h2>
        <p className="text-sm text-[var(--color-text-muted)] m-0 max-w-lg">
          Code d'authenticator (Google/Microsoft Authenticator) exigé à la connexion, en plus de l'e-mail.
        </p>
        {!(edition ? brouillon?.connexionTotpActif : donnees.connexionTotpActif) && (
          <div className="bg-[var(--color-danger-bg)] border border-[var(--color-danger)] text-[var(--color-danger)] rounded-xl px-4 py-3.5 text-sm font-semibold">
            ⚠ Désactivé : la connexion ne demande que l'e-mail, sans aucune vérification. N'importe qui connaissant
            l'adresse e-mail d'un membre du personnel actif peut se connecter à sa place.
          </div>
        )}
        {!edition ? (
          <dl className="grid grid-cols-[220px_1fr] gap-y-2.5 gap-x-4 text-sm">
            <dt className="text-[var(--color-text-muted)]">Code authenticator obligatoire</dt>
            <dd className="font-semibold m-0">{donnees.connexionTotpActif ? "Activé" : "Désactivé"}</dd>
          </dl>
        ) : (
          <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={brouillon?.connexionTotpActif ?? false}
              onChange={(e) => setBrouillon((b) => (b ? { ...b, connexionTotpActif: e.target.checked } : b))}
              className="w-4 h-4"
            />
            Exiger le code authenticator à la connexion
          </label>
        )}
      </section>

      <div className="flex justify-end gap-2.5 sticky bottom-4">
        {!edition ? (
          <Button
            onClick={() => {
              setBrouillon(donnees);
              setEdition(true);
              setEnregistre(false);
            }}
          >
            Modifier
          </Button>
        ) : (
          <>
            <Button variante="secondaire" onClick={() => setEdition(false)}>
              Annuler
            </Button>
            <Button onClick={enregistrer}>Enregistrer les modifications</Button>
          </>
        )}
      </div>
    </div>
  );
}
