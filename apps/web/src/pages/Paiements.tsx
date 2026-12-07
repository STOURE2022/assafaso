import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";
import type { Utilisateur } from "../hooks/useSession";

const COLONNES_EXPORT: ColonneExport[] = [
  { cle: "compteNumero", titre: "N° compte" },
  { cle: "nomPayeur", titre: "Nom" },
  { cle: "prenomsPayeur", titre: "Prénoms" },
  { cle: "datePaiement", titre: "Date", type: "date" },
  { cle: "type", titre: "Type" },
  { cle: "moisConcerne", titre: "Mois concerné" },
  { cle: "montant", titre: "Montant", type: "montant" },
  { cle: "mode", titre: "Mode" },
  { cle: "statut", titre: "Statut" },
  { cle: "motifAnnulation", titre: "Motif d'annulation" },
];

interface Suggestion {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  formule: "Famille" | "Individuel";
}

interface PaiementLigne {
  id: number;
  compteNumero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  moisConcerne: string | null;
  type: string;
  montant: number;
  mode: string;
  statut: string;
  motifAnnulation: string | null;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

const MODES = ["Especes", "Virement", "Wero", "Cheque", "Carte", "Autre"] as const;
const LIBELLES_MODE: Record<string, string> = { Especes: "Espèces", Virement: "Virement", Wero: "Wero", Cheque: "Chèque", Carte: "Carte", Autre: "Autre" };

export function Paiements({ utilisateur }: { utilisateur: Utilisateur }) {
  const [liste, setListe] = useState<{ total: number; resultats: PaiementLigne[] } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const [nouveauOuvert, setNouveauOuvert] = useState(false);
  const [rechercheCompte, setRechercheCompte] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [compte, setCompte] = useState<Suggestion | null>(null);
  const [nbMois, setNbMois] = useState(1);
  const [moisDepart, setMoisDepart] = useState<string | null>(null);
  const [tarif, setTarif] = useState(0);
  const [mode, setMode] = useState<string>("Virement");
  const [enCours, setEnCours] = useState(false);

  const [annulationId, setAnnulationId] = useState<number | null>(null);
  const [motifAnnulation, setMotifAnnulation] = useState("");

  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  const peutExporter = ["Administrateur", "Tresorier", "Comptable"].includes(utilisateur.role);
  const [exportEnCours, setExportEnCours] = useState(false);

  async function exporter(format: "csv" | "excel") {
    setExportEnCours(true);
    try {
      const reponse = await api<{ resultats: Record<string, unknown>[] }>("/exports/paiements");
      const options = {
        nomFichier: `paiements.${format === "csv" ? "csv" : "xlsx"}`,
        titre: "Paiements",
        colonnes: COLONNES_EXPORT,
        lignes: reponse.resultats,
        typeAudit: "paiements",
      };
      if (format === "csv") await exporterCSV(options);
      else await exporterExcel(options);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de l'export.");
    } finally {
      setExportEnCours(false);
    }
  }

  function rafraichir() {
    api<{ total: number; resultats: PaiementLigne[] }>("/paiements?taille=30")
      .then(setListe)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(rafraichir, []);

  useEffect(() => {
    if (!rechercheCompte) {
      setSuggestions([]);
      return;
    }
    const identifiant = setTimeout(() => {
      api<{ resultats: Suggestion[] }>(`/comptes?recherche=${encodeURIComponent(rechercheCompte)}&taille=5`)
        .then((d) => setSuggestions(d.resultats))
        .catch(() => setSuggestions([]));
    }, 200);
    return () => clearTimeout(identifiant);
  }, [rechercheCompte]);

  async function choisirCompte(s: Suggestion) {
    setCompte(s);
    setRechercheCompte("");
    setSuggestions([]);
    const infos = await api<{ moisDepart: string; tarif: number }>(`/paiements/prochain-mois/${s.numero}`);
    setMoisDepart(infos.moisDepart);
    setTarif(infos.tarif);
  }

  function fermerNouveau() {
    setNouveauOuvert(false);
    setCompte(null);
    setNbMois(1);
  }

  async function enregistrer() {
    if (!compte) return;
    setEnCours(true);
    try {
      await api("/paiements", {
        method: "POST",
        body: JSON.stringify({ compteNumero: compte.numero, type: "Cotisation", moisDepart, nbMois, mode }),
      });
      fermerNouveau();
      rafraichir();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  async function confirmerAnnulation() {
    if (!annulationId) return;
    await api(`/paiements/${annulationId}/annuler`, { method: "POST", body: JSON.stringify({ motif: motifAnnulation }) });
    setAnnulationId(null);
    setMotifAnnulation("");
    rafraichir();
  }

  const moisCouverts = moisDepart
    ? Array.from({ length: nbMois }, (_, i) => {
        const [y, m] = moisDepart.split("-").map(Number);
        const idx = y! * 12 + (m! - 1) + i;
        return `${String((idx % 12) + 1).padStart(2, "0")}/${Math.floor(idx / 12)}`;
      }).join(", ")
    : "";

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Paiements</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">{liste?.total ?? "…"} paiement(s)</p>
        </div>
        <div className="flex gap-2">
          {peutExporter && (
            <>
              <Button variante="secondaire" onClick={() => exporter("csv")} disabled={exportEnCours}>
                ⬇ CSV
              </Button>
              <Button variante="secondaire" onClick={() => exporter("excel")} disabled={exportEnCours}>
                ⬇ Excel
              </Button>
            </>
          )}
          {peutEcrire && (
            <Link to="/caisse">
              <Button variante="secondaire">Caisse et remises</Button>
            </Link>
          )}
          {peutEcrire && <Button onClick={() => setNouveauOuvert(true)}>+ Nouveau paiement</Button>}
        </div>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      {nouveauOuvert && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-extrabold m-0">Nouveau paiement</h2>
            <button onClick={fermerNouveau} className="text-sm text-[var(--color-text-muted)] bg-transparent border-none cursor-pointer">
              ✕ Fermer
            </button>
          </div>

          {!compte ? (
            <div className="relative max-w-md">
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                Compte
                <input
                  placeholder="N° de compte ou nom…"
                  value={rechercheCompte}
                  onChange={(e) => setRechercheCompte(e.target.value)}
                  className="text-base px-3 py-2.5 rounded-lg border border-[var(--color-border)]"
                />
              </label>
              {suggestions.length > 0 && (
                <div className="absolute top-[64px] left-0 right-0 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg shadow-lg z-10 overflow-hidden">
                  {suggestions.map((s) => (
                    <button
                      key={s.numero}
                      onClick={() => choisirCompte(s)}
                      className="block w-full text-left bg-transparent border-none border-b border-[var(--color-border)] px-3.5 py-2.5 cursor-pointer text-sm"
                    >
                      <span className="font-mono text-[var(--color-text-muted)]">{s.numero}</span> — <strong>{s.nomPayeur} {s.prenomsPayeur}</strong> ({s.formule})
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="bg-[var(--color-surface-2)] rounded-xl p-3.5 flex justify-between items-center flex-wrap gap-2">
                <div>
                  <div className="font-bold">
                    {compte.nomPayeur} {compte.prenomsPayeur}
                  </div>
                  <div className="text-xs text-[var(--color-text-muted)] font-mono">
                    N° {compte.numero} · {compte.formule} · tarif {euros(tarif)}/mois
                  </div>
                </div>
                <button onClick={() => setCompte(null)} className="text-sm font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer">
                  Changer
                </button>
              </div>

              <div className="flex gap-6 flex-wrap items-end">
                <div>
                  <div className="text-sm font-semibold mb-1.5">Payer N mois</div>
                  <div className="flex items-center gap-2.5 border border-[var(--color-border)] rounded-lg px-2.5 py-1.5">
                    <button onClick={() => setNbMois((n) => Math.max(1, n - 1))} className="w-7 h-7 rounded bg-[var(--color-surface-2)] font-bold border-none cursor-pointer">
                      −
                    </button>
                    <span className="min-w-[20px] text-center font-bold">{nbMois}</span>
                    <button onClick={() => setNbMois((n) => Math.min(12, n + 1))} className="w-7 h-7 rounded bg-[var(--color-surface-2)] font-bold border-none cursor-pointer">
                      +
                    </button>
                  </div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1.5">Mois concernés</div>
                  <div className="text-sm text-[var(--color-text-muted)] py-1.5">{moisCouverts}</div>
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1.5">Montant</div>
                  <div className="text-xl font-extrabold">{euros(tarif * nbMois)}</div>
                </div>
              </div>

              <div>
                <div className="text-sm font-semibold mb-2">Mode de paiement</div>
                <div className="flex gap-2 flex-wrap">
                  {MODES.map((m) => (
                    <button
                      key={m}
                      onClick={() => setMode(m)}
                      className={`rounded-lg border px-3.5 py-2 text-sm font-bold ${mode === m ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}
                    >
                      {LIBELLES_MODE[m]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-between items-center flex-wrap gap-2.5 border-t border-[var(--color-border)] pt-3.5">
                <span className="text-sm text-[var(--color-text-muted)]">
                  {mode === "Especes" ? "Un reçu PDF sera généré immédiatement." : "Un reçu sera disponible dès l'enregistrement."}
                </span>
                <Button onClick={enregistrer} disabled={enCours}>
                  {enCours ? "Enregistrement…" : "Enregistrer le paiement"}
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Mois</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Compte</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Type</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Montant</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Mode</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Statut</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]"></th>
            </tr>
          </thead>
          <tbody>
            {liste?.resultats.map((p) => (
              <Fragment key={p.id}>
                <tr>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">{p.moisConcerne?.slice(0, 7) ?? "—"}</td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">
                    <span className="font-mono text-[var(--color-text-muted)]">{p.compteNumero}</span> {p.nomPayeur} {p.prenomsPayeur}
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">{p.type}</td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm font-bold">{euros(p.montant)}</td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">{LIBELLES_MODE[p.mode] ?? p.mode}</td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <Badge statut={p.statut === "annule" ? "neutre" : "succes"}>{p.statut === "annule" ? "Annulé" : "Validé"}</Badge>
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <div className="flex items-center gap-2.5 justify-end">
                      <a href={`/api/recus/paiement/${p.id}/pdf`} className="text-xs font-bold text-[var(--color-primary)] no-underline">
                        {p.statut === "annule" ? "Avoir" : "Reçu"}
                      </a>
                      {peutEcrire && p.statut !== "annule" && (
                        <button onClick={() => setAnnulationId(p.id)} className="text-xs font-bold text-[var(--color-danger)] bg-transparent border-none cursor-pointer">
                          Annuler
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                {annulationId === p.id && (
                  <tr>
                    <td colSpan={7} className="bg-[var(--color-danger-bg)] py-2.5 px-3">
                      <div className="flex gap-2.5 items-end flex-wrap">
                        <label className="flex-1 min-w-[220px] flex flex-col gap-1 text-xs font-semibold">
                          Motif d'annulation (obligatoire)
                          <input
                            value={motifAnnulation}
                            onChange={(e) => setMotifAnnulation(e.target.value)}
                            placeholder="Ex. : erreur de saisie, doublon…"
                            className="text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)]"
                          />
                        </label>
                        <button
                          onClick={() => {
                            setAnnulationId(null);
                            setMotifAnnulation("");
                          }}
                          className="text-xs font-bold bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-1.5 cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          onClick={confirmerAnnulation}
                          disabled={!motifAnnulation.trim()}
                          className="text-xs font-bold bg-[var(--color-danger)] text-white border-none rounded-lg px-3 py-1.5 cursor-pointer disabled:opacity-50"
                        >
                          Confirmer l'annulation
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
        {liste && liste.resultats.length === 0 && <div className="text-sm text-[var(--color-text-muted)] p-6 text-center">Aucun paiement.</div>}
      </div>
    </div>
  );
}
