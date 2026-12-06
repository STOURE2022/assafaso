import { useEffect, useState } from "react";
import { Badge } from "../components/ui/Badge";
import { api, ApiError } from "../lib/api";

interface Ecran {
  nom: string;
  seuil: string;
  seuilMs: number;
  p50: number;
  p95: number;
}

interface Rapport {
  dateExecution: string;
  nbComptes: number;
  nbPaiements: number;
  generationJeu: { nom: string; seuil: string; seuilMs: number; dureeMs: number };
  ecrans: Ecran[];
  note: string;
}

interface DonneesReelles {
  nbComptes: number;
  nbPaiements: number;
  nbRecus: number;
  nbNotifications: number;
  nbAudit: number;
  r2Octets: number;
  r2Nombre: number;
}

interface ReponseDiagnostics {
  rapport: Rapport | null;
  rapportDateExecution: string | null;
  donneesReelles: DonneesReelles;
}

const GO = 1024 * 1024 * 1024;

function msLisible(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s`;
}

function octetsLisibles(octets: number): string {
  return `${(octets / GO).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} Go`;
}

function statutEcran(p50: number, p95: number, seuilMs: number): { statut: "succes" | "attention" | "danger"; libelle: string } {
  if (p95 <= seuilMs) return { statut: "succes", libelle: "OK" };
  if (p50 <= seuilMs) return { statut: "attention", libelle: "À surveiller" };
  return { statut: "danger", libelle: "Dépassé" };
}

export function Diagnostics() {
  const [donnees, setDonnees] = useState<ReponseDiagnostics | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    api<ReponseDiagnostics>("/diagnostics")
      .then(setDonnees)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, []);

  if (erreur) return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!donnees) return <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  const { rapport, donneesReelles } = donnees;

  // Estimation volumétrique D1 — approximation à partir du nombre de lignes
  // réelles (≈ 300 octets/compte, ≈ 150 octets/paiement) : il n'existe pas
  // d'API D1 portable pour lire la taille exacte stockée. Le stockage R2
  // ci-dessous, lui, est une mesure réelle (listing du bucket).
  const estimationD1Octets = donneesReelles.nbComptes * 300 + donneesReelles.nbPaiements * 150 + donneesReelles.nbAudit * 200;
  const pctD1 = Math.min(100, (estimationD1Octets / (5 * GO)) * 100);
  const pctR2 = Math.min(100, (donneesReelles.r2Octets / (10 * GO)) * 100);

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold m-0">Diagnostics et capacité</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1.5 max-w-xl">
          Résultats du dernier test de charge sur un jeu de données simulé — jamais sur les données réelles — et
          seuils du plan gratuit Cloudflare.
        </p>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5.5 flex flex-col gap-2 text-sm">
        <div>
          <strong>Données réelles actuelles :</strong> {donneesReelles.nbComptes} comptes · {donneesReelles.nbPaiements}{" "}
          paiements · {donneesReelles.nbRecus} reçus · {donneesReelles.nbAudit} entrées de journal d'audit.
        </div>
        <div className="text-[13px] text-[var(--color-text-muted)]">
          Pour relancer le test de charge : <code>npm run charge</code> sur le serveur (génère un jeu simulé dans une
          base SQLite séparée, jamais dans les données réelles), puis appliquez son rapport avec{" "}
          <code>wrangler d1 execute asofaso-db --local --file=packages/db/diagnostic.generated.sql</code>.
        </div>
      </div>

      {!rapport && (
        <div className="bg-[var(--color-warning-bg)] border border-[var(--color-warning)] rounded-2xl p-5 text-sm text-[var(--color-warning)] font-semibold">
          Aucun test de charge n'a encore été appliqué à cette base.
        </div>
      )}

      {rapport && (
        <>
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-hidden">
            <div className="px-5.5 pt-4.5 pb-1 flex justify-between items-baseline flex-wrap gap-2">
              <h2 className="m-0 text-base font-extrabold">Temps de réponse — jeu simulé {rapport.nbComptes} comptes / {rapport.nbPaiements} paiements</h2>
              <span className="text-xs text-[var(--color-text-muted)]">{new Date(rapport.dateExecution).toLocaleString("fr-FR")}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                    <th className="py-2 px-3 border-b border-[var(--color-border)]">Écran</th>
                    <th className="py-2 px-3 border-b border-[var(--color-border)]">p50</th>
                    <th className="py-2 px-3 border-b border-[var(--color-border)]">p95</th>
                    <th className="py-2 px-3 border-b border-[var(--color-border)]">Seuil visé</th>
                    <th className="py-2 px-3 border-b border-[var(--color-border)]">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-semibold">{rapport.generationJeu.nom}</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-mono">{msLisible(rapport.generationJeu.dureeMs)}</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-mono text-[var(--color-text-muted)]">—</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">{rapport.generationJeu.seuil}</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                      <Badge statut={rapport.generationJeu.dureeMs <= rapport.generationJeu.seuilMs ? "succes" : "danger"}>
                        {rapport.generationJeu.dureeMs <= rapport.generationJeu.seuilMs ? "OK" : "Dépassé"}
                      </Badge>
                    </td>
                  </tr>
                  {rapport.ecrans.map((e) => {
                    const { statut, libelle } = statutEcran(e.p50, e.p95, e.seuilMs);
                    return (
                      <tr key={e.nom}>
                        <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-semibold">{e.nom}</td>
                        <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-mono">{msLisible(e.p50)}</td>
                        <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-mono">{msLisible(e.p95)}</td>
                        <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">{e.seuil}</td>
                        <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                          <Badge statut={statut}>{libelle}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {rapport.ecrans.some((e) => statutEcran(e.p50, e.p95, e.seuilMs).statut === "danger") && (
            <div className="bg-[var(--color-danger-bg)] border border-[var(--color-danger)] rounded-2xl p-5.5 text-sm flex flex-col gap-2">
              <div className="font-extrabold text-[var(--color-danger)]">Goulot d'étranglement identifié</div>
              <p className="m-0">
                Le tableau de bord, le rapport des retards et l'export brut rechargent aujourd'hui l'intégralité des
                tables <code>comptes</code> et <code>paiements</code> à chaque requête, puis calculent en JavaScript.
                À l'échelle réelle actuelle (~75 comptes), c'est instantané ; à 500 000 paiements simulés, chaque
                chargement complet prend 45 à 65 secondes — bien au-delà du seuil visé.
              </p>
              <p className="m-0">
                Décision pour la Phase 1 : documenter ce résultat plutôt que ré-architecturer maintenant, l'association
                étant très loin de ce volume. À reconsidérer (agrégation côté SQL, pagination de l'export, mise en
                cache des indicateurs) avant toute croissance significative du nombre de comptes ou d'années d'historique.
              </p>
            </div>
          )}

          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5.5 flex flex-col gap-4">
            <h2 className="m-0 text-base font-extrabold">Utilisation face aux seuils du plan gratuit Cloudflare</h2>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-baseline gap-3 flex-wrap">
                <span className="text-[13px] font-bold">D1 — stockage (estimation)</span>
                <span className="text-xs text-[var(--color-text-muted)]">{octetsLisibles(estimationD1Octets)} / 5 Go ({pctD1.toFixed(1)} %)</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
                <div className="h-full rounded-full bg-[var(--color-success)]" style={{ width: `${pctD1}%` }} />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-baseline gap-3 flex-wrap">
                <span className="text-[13px] font-bold">R2 — stockage des reçus PDF (mesure réelle)</span>
                <span className="text-xs text-[var(--color-text-muted)]">
                  {octetsLisibles(donneesReelles.r2Octets)} / 10 Go ({pctR2.toFixed(2)} %) · {donneesReelles.r2Nombre} fichier(s)
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
                <div className="h-full rounded-full bg-[var(--color-success)]" style={{ width: `${pctR2}%` }} />
              </div>
            </div>

            <p className="text-[13px] text-[var(--color-text-muted)] m-0">
              Les requêtes Workers par jour et les lignes D1 lues/écrites par jour exigent les Analytics du compte
              Cloudflare réel (disponibles uniquement une fois l'application déployée) — non mesurables en local, donc
              non affichés ici plutôt qu'estimés au hasard.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
