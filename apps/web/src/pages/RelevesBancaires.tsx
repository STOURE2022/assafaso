import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { analyserFichierReleve, type LigneReleveParsee } from "../lib/releveParser";
import type { Utilisateur } from "../hooks/useSession";

interface Suggestion {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
}

interface LigneATraiter {
  id: number;
  date: string;
  libelle: string;
  montant: number;
  scoreSuggestion: number;
  suggestionIa: boolean;
  modeSuggere: string | null;
  compteSuggereNumero: number | null;
  compteSuggereNom: string | null;
  compteSuggerePrenoms: string | null;
}

interface LigneImport {
  id: number;
  nomFichier: string;
  nbLignes: number;
  nbDoublons: number;
  nbRapprocheesAuto: number;
  nonRapprochees: number;
  rapprochees: number;
  creeLe: string;
  importeParNom: string | null;
}

const MODES = ["Virement", "Wero", "Cheque", "Carte", "Autre"] as const;
const LIBELLES_MODE: Record<string, string> = { Virement: "Virement", Wero: "Wero", Cheque: "Chèque", Carte: "Carte", Autre: "Autre" };

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

export function RelevesBancaires({ utilisateur }: { utilisateur: Utilisateur }) {
  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  const fichierRef = useRef<HTMLInputElement>(null);

  const [apercu, setApercu] = useState<{ nomFichier: string; lignes: LigneReleveParsee[]; erreurs: string[] } | null>(null);
  const [nomFichierChoisi, setNomFichierChoisi] = useState<string | null>(null);
  const [analyseEnCours, setAnalyseEnCours] = useState(false);
  const [importEnCours, setImportEnCours] = useState(false);
  const [resultatImport, setResultatImport] = useState<string | null>(null);

  const [aTraiter, setATraiter] = useState<LigneATraiter[] | null>(null);
  const [imports, setImports] = useState<LigneImport[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const [ligneEnEdition, setLigneEnEdition] = useState<number | null>(null);
  const [compteChoisi, setCompteChoisi] = useState<Suggestion | null>(null);
  const [rechercheCompte, setRechercheCompte] = useState("");
  const [suggestionsRecherche, setSuggestionsRecherche] = useState<Suggestion[]>([]);
  const [mode, setMode] = useState<(typeof MODES)[number]>("Virement");
  const [actionEnCours, setActionEnCours] = useState(false);

  function chargerQueue() {
    api<{ resultats: LigneATraiter[] }>("/releves/lignes/a-traiter")
      .then((d) => setATraiter(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }
  function chargerImports() {
    api<{ resultats: LigneImport[] }>("/releves")
      .then((d) => setImports(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(() => {
    chargerQueue();
    chargerImports();
  }, []);

  useEffect(() => {
    if (!rechercheCompte) {
      setSuggestionsRecherche([]);
      return;
    }
    const identifiant = setTimeout(() => {
      api<{ resultats: Suggestion[] }>(`/comptes?recherche=${encodeURIComponent(rechercheCompte)}&taille=5`)
        .then((d) => setSuggestionsRecherche(d.resultats))
        .catch(() => setSuggestionsRecherche([]));
    }, 200);
    return () => clearTimeout(identifiant);
  }, [rechercheCompte]);

  async function choisirFichier(e: React.ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    setNomFichierChoisi(fichier.name);
    setAnalyseEnCours(true);
    setErreur(null);
    setResultatImport(null);
    try {
      const resultat = await analyserFichierReleve(fichier);
      setApercu({ nomFichier: fichier.name, lignes: resultat.lignes, erreurs: resultat.erreurs });
    } catch {
      setErreur("Impossible de lire ce fichier.");
    } finally {
      setAnalyseEnCours(false);
    }
  }

  async function importer() {
    if (!apercu || apercu.lignes.length === 0) return;
    setImportEnCours(true);
    setErreur(null);
    try {
      const reponse = await api<{ nbLignes: number; nbDoublons: number; nbRapprocheesAuto: number }>("/releves/import", {
        method: "POST",
        body: JSON.stringify({ nomFichier: apercu.nomFichier, lignes: apercu.lignes }),
      });
      setResultatImport(
        `${reponse.nbLignes} ligne(s) traitée(s), ${reponse.nbDoublons} doublon(s) ignoré(s)${reponse.nbRapprocheesAuto > 0 ? `, ${reponse.nbRapprocheesAuto} rapprochée(s) automatiquement` : ""}.`
      );
      setApercu(null);
      if (fichierRef.current) fichierRef.current.value = "";
      setNomFichierChoisi(null);
      chargerQueue();
      chargerImports();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de l'import.");
    } finally {
      setImportEnCours(false);
    }
  }

  function ouvrirEdition(ligne: LigneATraiter) {
    setLigneEnEdition(ligne.id);
    setCompteChoisi(
      ligne.compteSuggereNumero ? { numero: ligne.compteSuggereNumero, nomPayeur: ligne.compteSuggereNom ?? "", prenomsPayeur: ligne.compteSuggerePrenoms ?? "" } : null
    );
    setRechercheCompte("");
    setMode((ligne.modeSuggere as (typeof MODES)[number] | null) ?? "Virement");
  }

  async function confirmerRapprochement(ligneId: number) {
    if (!compteChoisi) return;
    setActionEnCours(true);
    setErreur(null);
    try {
      await api(`/releves/lignes/${ligneId}/rapprocher`, { method: "POST", body: JSON.stringify({ compteNumero: compteChoisi.numero, mode }) });
      setLigneEnEdition(null);
      chargerQueue();
      chargerImports();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors du rapprochement.");
    } finally {
      setActionEnCours(false);
    }
  }

  async function ignorer(ligneId: number) {
    setActionEnCours(true);
    setErreur(null);
    try {
      await api(`/releves/lignes/${ligneId}/ignorer`, { method: "POST" });
      chargerQueue();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur.");
    } finally {
      setActionEnCours(false);
    }
  }

  function badgeScore(score: number): "succes" | "attention" | "neutre" {
    if (score >= 80) return "succes";
    if (score >= 40) return "attention";
    return "neutre";
  }

  return (
    <div className="max-w-4xl flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold m-0">Relevés bancaires et rapprochement</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[600px]">
          Importez un relevé (CSV ou Excel) pour rapprocher les virements reçus avec les cotisations. Aucune écriture
          automatique sans validation humaine, sauf si l'Administrateur a explicitement activé le seuil dans
          Paramètres.
        </p>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}
      {resultatImport && (
        <div className="bg-[var(--color-success-bg)] border border-[var(--color-success)] text-[var(--color-success)] rounded-xl px-4 py-3.5 text-sm font-semibold flex justify-between items-center">
          <span>✓ {resultatImport}</span>
          <button onClick={() => setResultatImport(null)} className="bg-transparent border-none text-[var(--color-success)] font-bold cursor-pointer">
            Fermer
          </button>
        </div>
      )}

      {peutEcrire && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-4">
          <h2 className="text-base font-extrabold m-0">Importer un relevé (CSV ou Excel)</h2>

          <input
            ref={fichierRef}
            type="file"
            accept=".csv,text/csv,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            onChange={choisirFichier}
            className="sr-only"
            id="fichier-releve"
          />
          <label
            htmlFor="fichier-releve"
            className="flex items-center gap-3.5 border border-dashed border-[var(--color-border)] rounded-xl px-4 py-4 cursor-pointer hover:border-[var(--color-primary)] hover:bg-[var(--color-surface-2)] transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-[var(--color-surface-2)] flex items-center justify-center flex-none">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <path d="M17 8l-5-5-5 5" />
                <path d="M12 3v12" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[var(--color-primary)]">
                {nomFichierChoisi ? "Choisir un autre fichier" : "Choisir un fichier CSV ou Excel"}
              </div>
              <div className="text-xs text-[var(--color-text-muted)] mt-0.5 truncate">
                {nomFichierChoisi ?? "Glissez-déposez ou cliquez pour parcourir vos fichiers"}
              </div>
            </div>
          </label>

          {analyseEnCours && <div className="text-sm text-[var(--color-text-muted)]">Analyse du fichier…</div>}

          {apercu && (
            <div className="flex flex-col gap-2.5">
              {apercu.erreurs.length > 0 && (
                <div className="bg-[var(--color-danger-bg)] text-[var(--color-danger)] rounded-lg px-3.5 py-2.5 text-sm">
                  {apercu.erreurs.map((e) => (
                    <div key={e}>{e}</div>
                  ))}
                </div>
              )}
              {apercu.lignes.length > 0 && (
                <>
                  <div className="text-sm font-semibold">{apercu.lignes.length} ligne(s) détectée(s) dans « {apercu.nomFichier} »</div>
                  {(() => {
                    const colModePresente = apercu.lignes.some((l) => l.modePaiement);
                    const colAdherentPresente = apercu.lignes.some((l) => l.numeroAdherent);
                    return (
                      <div className="overflow-x-auto max-h-64 border border-[var(--color-border)] rounded-lg">
                        <table className="w-full border-collapse text-sm">
                          <thead>
                            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide bg-[var(--color-surface-2)]">
                              <th className="py-1.5 px-3">Date</th>
                              <th className="py-1.5 px-3">Libellé</th>
                              <th className="py-1.5 px-3">Montant</th>
                              {colModePresente && <th className="py-1.5 px-3">Mode</th>}
                              {colAdherentPresente && <th className="py-1.5 px-3">N° adhérent</th>}
                            </tr>
                          </thead>
                          <tbody>
                            {apercu.lignes.slice(0, 50).map((l, i) => (
                              <tr key={i}>
                                <td className="py-1 px-3 border-t border-[var(--color-border)]">{l.date}</td>
                                <td className="py-1 px-3 border-t border-[var(--color-border)] truncate max-w-[260px]">{l.libelle}</td>
                                <td className={`py-1 px-3 border-t border-[var(--color-border)] font-bold ${l.montant < 0 ? "text-[var(--color-text-muted)]" : ""}`}>
                                  {euros(l.montant)}
                                </td>
                                {colModePresente && (
                                  <td className="py-1 px-3 border-t border-[var(--color-border)]">{l.modePaiement ? LIBELLES_MODE[l.modePaiement] : "—"}</td>
                                )}
                                {colAdherentPresente && (
                                  <td className="py-1 px-3 border-t border-[var(--color-border)]">{l.numeroAdherent ?? "—"}</td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                  <div className="flex justify-end">
                    <Button onClick={importer} disabled={importEnCours}>
                      {importEnCours ? "Import…" : `Importer ces ${apercu.lignes.length} ligne(s)`}
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3.5">
        <h2 className="text-base font-extrabold m-0">Lignes à traiter ({aTraiter?.length ?? "…"})</h2>
        {aTraiter && aTraiter.length === 0 && <div className="text-sm text-[var(--color-text-muted)]">Rien à traiter pour l'instant.</div>}
        {!aTraiter && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

        <div className="flex flex-col gap-2.5">
          {aTraiter?.map((l) => (
            <div key={l.id} className="border border-[var(--color-border)] rounded-xl p-3.5 flex flex-col gap-2.5">
              <div className="flex justify-between items-start gap-3 flex-wrap">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{l.libelle}</div>
                  <div className="text-xs text-[var(--color-text-muted)] mt-0.5">{new Date(l.date).toLocaleDateString("fr-FR")}</div>
                </div>
                <div className="flex items-center gap-2 flex-none">
                  <span className="font-bold text-sm">{euros(l.montant)}</span>
                </div>
              </div>

              {l.compteSuggereNumero ? (
                <div className="flex items-center gap-2 flex-wrap text-sm">
                  <span className="text-[var(--color-text-muted)]">Suggestion :</span>
                  <span className="font-semibold">
                    N° {l.compteSuggereNumero} — {l.compteSuggereNom} {l.compteSuggerePrenoms}
                  </span>
                  <Badge statut={badgeScore(l.scoreSuggestion)}>{l.scoreSuggestion}/100</Badge>
                  {l.suggestionIa && (
                    <span title="Renforcée par l'IA (Cloudflare Workers AI) : le score déterministe seul était faible.">
                      <Badge statut="neutre">🤖 IA</Badge>
                    </span>
                  )}
                  {l.modeSuggere && <Badge statut="neutre">{LIBELLES_MODE[l.modeSuggere] ?? l.modeSuggere}</Badge>}
                </div>
              ) : (
                <div className="text-sm text-[var(--color-text-muted)]">Aucune suggestion — recherchez un compte manuellement.</div>
              )}

              {peutEcrire && ligneEnEdition !== l.id && (
                <div className="flex gap-2">
                  <Button variante="secondaire" onClick={() => ouvrirEdition(l)}>
                    Rapprocher
                  </Button>
                  <button
                    onClick={() => ignorer(l.id)}
                    disabled={actionEnCours}
                    className="text-xs font-bold text-[var(--color-text-muted)] bg-transparent border-none cursor-pointer"
                  >
                    Ignorer
                  </button>
                </div>
              )}

              {peutEcrire && ligneEnEdition === l.id && (
                <div className="bg-[var(--color-surface-2)] rounded-lg p-3.5 flex flex-col gap-2.5">
                  <div className="relative max-w-sm">
                    <div className="text-xs font-semibold mb-1">Compte</div>
                    {compteChoisi ? (
                      <div className="flex items-center justify-between bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm">
                        <span>
                          N° {compteChoisi.numero} — {compteChoisi.nomPayeur} {compteChoisi.prenomsPayeur}
                        </span>
                        <button onClick={() => setCompteChoisi(null)} className="text-xs font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer">
                          Changer
                        </button>
                      </div>
                    ) : (
                      <>
                        <input
                          value={rechercheCompte}
                          onChange={(e) => setRechercheCompte(e.target.value)}
                          placeholder="N° de compte ou nom…"
                          className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
                        />
                        {suggestionsRecherche.length > 0 && (
                          <div className="absolute top-[62px] left-0 right-0 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg shadow-lg z-10 overflow-hidden">
                            {suggestionsRecherche.map((s) => (
                              <button
                                key={s.numero}
                                onClick={() => {
                                  setCompteChoisi(s);
                                  setRechercheCompte("");
                                  setSuggestionsRecherche([]);
                                }}
                                className="block w-full text-left bg-transparent border-none border-b border-[var(--color-border)] px-3 py-2 cursor-pointer text-sm"
                              >
                                <span className="font-mono text-[var(--color-text-muted)]">{s.numero}</span> — {s.nomPayeur} {s.prenomsPayeur}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-semibold mb-1">Mode</div>
                    <div className="flex gap-1.5 flex-wrap">
                      {MODES.map((m) => (
                        <button
                          key={m}
                          onClick={() => setMode(m)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${mode === m ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}
                        >
                          {LIBELLES_MODE[m]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2 justify-end">
                    <Button variante="secondaire" onClick={() => setLigneEnEdition(null)} disabled={actionEnCours}>
                      Annuler
                    </Button>
                    <Button onClick={() => confirmerRapprochement(l.id)} disabled={!compteChoisi || actionEnCours}>
                      {actionEnCours ? "…" : "Confirmer le rapprochement"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-[var(--color-border)]">
          <h2 className="text-base font-extrabold m-0">Imports précédents</h2>
        </div>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Date</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Fichier</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Lignes</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Doublons</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Rapprochées</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]"></th>
            </tr>
          </thead>
          <tbody>
            {imports?.map((imp) => (
              <tr key={imp.id}>
                <td className="py-2 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">{new Date(imp.creeLe).toLocaleDateString("fr-FR")}</td>
                <td className="py-2 px-3 border-b border-[var(--color-border)] font-semibold">{imp.nomFichier}</td>
                <td className="py-2 px-3 border-b border-[var(--color-border)]">{imp.nbLignes}</td>
                <td className="py-2 px-3 border-b border-[var(--color-border)]">{imp.nbDoublons}</td>
                <td className="py-2 px-3 border-b border-[var(--color-border)]">
                  {imp.rapprochees}
                  {imp.nbRapprocheesAuto > 0 && <span className="text-[var(--color-text-muted)]"> (dont {imp.nbRapprocheesAuto} auto)</span>}
                </td>
                <td className="py-2 px-3 border-b border-[var(--color-border)] text-right">
                  <Link to={`/releves-bancaires/${imp.id}`} className="font-bold text-[var(--color-primary)] text-xs no-underline">
                    Détail →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {imports && imports.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucun import pour l'instant.</div>}
      </div>
    </div>
  );
}
