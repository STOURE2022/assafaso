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
  { cle: "typeAnnulation", titre: "Type d'annulation" },
  { cle: "dateRemboursement", titre: "Date de remboursement", type: "date" },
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
  origine: string;
  note: string | null;
  motifAnnulation: string | null;
  typeAnnulation: "ErreurSaisie" | "Rembourse" | null;
  dateRemboursement: string | null;
}

function badgePaiement(statut: string): { libelle: string; statut: "succes" | "attention" | "danger" | "neutre" } {
  if (statut === "en_attente_validation") return { libelle: "En attente", statut: "attention" };
  if (statut === "refuse") return { libelle: "Refusé", statut: "danger" };
  if (statut === "annule") return { libelle: "Annulé", statut: "neutre" };
  return { libelle: "Validé", statut: "succes" };
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

const MODES = ["Especes", "Virement", "Wero", "Cheque", "Carte", "Autre"] as const;
const LIBELLES_MODE: Record<string, string> = { Especes: "Espèces", Virement: "Virement", Wero: "Wero", Cheque: "Chèque", Carte: "Carte", Autre: "Autre" };

export function Paiements({ utilisateur }: { utilisateur: Utilisateur }) {
  const [liste, setListe] = useState<{ total: number; resultats: PaiementLigne[] } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const [filtreRecherche, setFiltreRecherche] = useState("");
  const [filtreMois, setFiltreMois] = useState("");

  const [nouveauOuvert, setNouveauOuvert] = useState(false);
  const [rechercheCompte, setRechercheCompte] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [compte, setCompte] = useState<Suggestion | null>(null);
  const [typePaiement, setTypePaiement] = useState<"Cotisation" | "Adhesion">("Cotisation");
  const [nbMois, setNbMois] = useState(1);
  const [moisDepart, setMoisDepart] = useState<string | null>(null);
  const [tarif, setTarif] = useState(0);
  const [resteAdhesion, setResteAdhesion] = useState(0);
  const [montantAdhesion, setMontantAdhesion] = useState("");
  const [dateAdhesion, setDateAdhesion] = useState("");
  const [mode, setMode] = useState<string>("Virement");
  const [enCours, setEnCours] = useState(false);

  const [annulationId, setAnnulationId] = useState<number | null>(null);
  const [motifAnnulation, setMotifAnnulation] = useState("");
  const [typeAnnulation, setTypeAnnulation] = useState<"ErreurSaisie" | "Rembourse" | "">("");
  const [dateRemboursement, setDateRemboursement] = useState("");

  const [refusId, setRefusId] = useState<number | null>(null);
  const [motifRefus, setMotifRefus] = useState("");
  const [actionEnCours, setActionEnCours] = useState<number | null>(null);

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
    const params = new URLSearchParams({ taille: "30" });
    if (filtreRecherche.trim()) params.set("compte", filtreRecherche.trim());
    if (filtreMois) params.set("mois", filtreMois);
    api<{ total: number; resultats: PaiementLigne[] }>(`/paiements?${params.toString()}`)
      .then(setListe)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(() => {
    const identifiant = setTimeout(rafraichir, filtreRecherche ? 200 : 0);
    return () => clearTimeout(identifiant);
  }, [filtreRecherche, filtreMois]);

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
    const details = await api<{ debutCotisation: string; detail: { resteAdhesion: number } }>(`/comptes/${s.numero}`);
    setResteAdhesion(details.detail.resteAdhesion);
    setMontantAdhesion((details.detail.resteAdhesion / 100).toFixed(2));
    setDateAdhesion(details.debutCotisation.slice(0, 10));
  }

  function fermerNouveau() {
    setNouveauOuvert(false);
    setCompte(null);
    setTypePaiement("Cotisation");
    setNbMois(1);
    setDateAdhesion("");
  }

  async function enregistrer() {
    if (!compte) return;
    setEnCours(true);
    try {
      const corps =
        typePaiement === "Cotisation"
          ? { compteNumero: compte.numero, type: "Cotisation", moisDepart, nbMois, mode }
          : {
              compteNumero: compte.numero,
              type: "Adhesion",
              montantParMois: Math.round(Number(montantAdhesion.replace(",", ".")) * 100),
              moisDepart: dateAdhesion || undefined,
              mode,
            };
      await api("/paiements", { method: "POST", body: JSON.stringify(corps) });
      fermerNouveau();
      rafraichir();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  async function confirmerAnnulation() {
    if (!annulationId || !motifAnnulation.trim() || !typeAnnulation) return;
    setActionEnCours(annulationId);
    try {
      await api(`/paiements/${annulationId}/annuler`, {
        method: "POST",
        body: JSON.stringify({
          motif: motifAnnulation.trim(),
          typeAnnulation,
          dateRemboursement: typeAnnulation === "Rembourse" ? dateRemboursement || undefined : undefined,
        }),
      });
      setAnnulationId(null);
      setMotifAnnulation("");
      setTypeAnnulation("");
      setDateRemboursement("");
      rafraichir();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de l'annulation.");
    } finally {
      setActionEnCours(null);
    }
  }

  async function validerDeclaration(id: number) {
    setActionEnCours(id);
    try {
      await api(`/paiements/${id}/valider`, { method: "POST" });
      rafraichir();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la validation.");
    } finally {
      setActionEnCours(null);
    }
  }

  async function confirmerRefus() {
    if (!refusId || !motifRefus.trim()) return;
    setActionEnCours(refusId);
    try {
      await api(`/paiements/${refusId}/refuser`, { method: "POST", body: JSON.stringify({ motif: motifRefus.trim() }) });
      setRefusId(null);
      setMotifRefus("");
      rafraichir();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors du refus.");
    } finally {
      setActionEnCours(null);
    }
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

      <div className="flex gap-3 flex-wrap items-end">
        <label className="flex flex-col gap-1.5 text-sm font-semibold min-w-[220px]">
          Personne
          <input
            placeholder="N° de compte ou nom…"
            value={filtreRecherche}
            onChange={(e) => setFiltreRecherche(e.target.value)}
            className="text-sm px-3 py-2 rounded-lg border border-[var(--color-border)]"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Mois
          <input
            type="month"
            value={filtreMois}
            onChange={(e) => setFiltreMois(e.target.value)}
            className="text-sm px-3 py-2 rounded-lg border border-[var(--color-border)]"
          />
        </label>
        {(filtreRecherche || filtreMois) && (
          <button
            onClick={() => {
              setFiltreRecherche("");
              setFiltreMois("");
            }}
            className="text-sm font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer py-2"
          >
            Réinitialiser
          </button>
        )}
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

              <div>
                <div className="text-sm font-semibold mb-2">Type de paiement</div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setTypePaiement("Cotisation")}
                    className={`rounded-lg border px-3.5 py-2 text-sm font-bold ${typePaiement === "Cotisation" ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}
                  >
                    Cotisation
                  </button>
                  <button
                    onClick={() => setTypePaiement("Adhesion")}
                    className={`rounded-lg border px-3.5 py-2 text-sm font-bold ${typePaiement === "Adhesion" ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}
                  >
                    Frais d'adhésion
                  </button>
                </div>
              </div>

              {typePaiement === "Cotisation" ? (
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
              ) : (
                <div className="flex gap-6 flex-wrap items-end">
                  <div>
                    <div className="text-sm font-semibold mb-1.5">Reste dû sur l'adhésion</div>
                    <div className="text-sm text-[var(--color-text-muted)] py-1.5">{euros(resteAdhesion)}</div>
                  </div>
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Montant payé
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={montantAdhesion}
                      onChange={(e) => setMontantAdhesion(e.target.value)}
                      className="text-base px-3 py-2.5 rounded-lg border border-[var(--color-border)] w-36"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Date d'adhésion
                    <input
                      type="date"
                      value={dateAdhesion}
                      onChange={(e) => setDateAdhesion(e.target.value)}
                      className="text-base px-3 py-2.5 rounded-lg border border-[var(--color-border)]"
                    />
                  </label>
                </div>
              )}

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
                <Button
                  onClick={enregistrer}
                  disabled={enCours || (typePaiement === "Adhesion" && !(Number(montantAdhesion.replace(",", ".")) > 0))}
                >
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
            {liste?.resultats.map((p) => {
              const badge = badgePaiement(p.statut);
              const estDeclaration = p.origine === "declare_membre" && p.statut === "en_attente_validation";
              return (
              <Fragment key={p.id}>
                <tr>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">
                    {p.moisConcerne?.slice(0, 7) ?? "—"}
                    {p.origine === "declare_membre" && (
                      <div className="text-[11px] text-[var(--color-text-muted)]">
                        Déclaré par l'adhérent{p.note ? ` · Réf. ${p.note}` : ""}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">
                    <span className="font-mono text-[var(--color-text-muted)]">{p.compteNumero}</span> {p.nomPayeur} {p.prenomsPayeur}
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">{p.type}</td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm font-bold">{euros(p.montant)}</td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">{LIBELLES_MODE[p.mode] ?? p.mode}</td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <Badge statut={badge.statut}>{badge.libelle}</Badge>
                    {p.statut === "annule" && p.typeAnnulation === "Rembourse" && (
                      <div className="text-[11px] font-bold text-[var(--color-warning)] mt-0.5">
                        Remboursé{p.dateRemboursement ? ` le ${new Date(p.dateRemboursement).toLocaleDateString("fr-FR")}` : ""}
                      </div>
                    )}
                    {(p.statut === "refuse" || p.statut === "annule") && p.motifAnnulation && (
                      <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5">{p.motifAnnulation}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <div className="flex items-center gap-2.5 justify-end">
                      {(p.statut === "valide" || p.statut === "annule") && (
                        <a href={`/api/recus/paiement/${p.id}/pdf`} className="text-xs font-bold text-[var(--color-primary)] no-underline">
                          {p.statut === "annule" ? "Avoir" : "Reçu"}
                        </a>
                      )}
                      {peutEcrire && estDeclaration && (
                        <>
                          <button
                            onClick={() => validerDeclaration(p.id)}
                            disabled={actionEnCours === p.id}
                            className="text-xs font-bold text-[var(--color-success)] bg-transparent border-none cursor-pointer disabled:opacity-50"
                          >
                            Valider
                          </button>
                          <button
                            onClick={() => setRefusId(p.id)}
                            disabled={actionEnCours === p.id}
                            className="text-xs font-bold text-[var(--color-danger)] bg-transparent border-none cursor-pointer disabled:opacity-50"
                          >
                            Refuser
                          </button>
                        </>
                      )}
                      {peutEcrire && p.statut === "valide" && (
                        <button onClick={() => setAnnulationId(p.id)} className="text-xs font-bold text-[var(--color-danger)] bg-transparent border-none cursor-pointer">
                          Annuler
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                {refusId === p.id && (
                  <tr>
                    <td colSpan={7} className="bg-[var(--color-danger-bg)] py-2.5 px-3">
                      <div className="flex gap-2.5 items-end flex-wrap">
                        <label className="flex-1 min-w-[220px] flex flex-col gap-1 text-xs font-semibold">
                          Motif du refus (obligatoire)
                          <input
                            value={motifRefus}
                            onChange={(e) => setMotifRefus(e.target.value)}
                            placeholder="Ex. : virement introuvable sur le relevé…"
                            className="text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)]"
                          />
                        </label>
                        <button
                          onClick={() => {
                            setRefusId(null);
                            setMotifRefus("");
                          }}
                          className="text-xs font-bold bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-1.5 cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          onClick={confirmerRefus}
                          disabled={!motifRefus.trim() || actionEnCours === p.id}
                          className="text-xs font-bold bg-[var(--color-danger)] text-white border-none rounded-lg px-3 py-1.5 cursor-pointer disabled:opacity-50"
                        >
                          Confirmer le refus
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
                {annulationId === p.id && (
                  <tr>
                    <td colSpan={7} className="bg-[var(--color-danger-bg)] py-2.5 px-3">
                      <div className="flex gap-2.5 items-end flex-wrap">
                        <label className="flex flex-col gap-1 text-xs font-semibold">
                          L'argent a-t-il été reçu ? (obligatoire)
                          <select
                            value={typeAnnulation}
                            onChange={(e) => setTypeAnnulation(e.target.value as "ErreurSaisie" | "Rembourse" | "")}
                            className="text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] bg-white min-w-[220px]"
                          >
                            <option value="">Choisir…</option>
                            <option value="ErreurSaisie">Non, jamais reçu (erreur, doublon…)</option>
                            <option value="Rembourse">Oui, mais remboursé à l'adhérent</option>
                          </select>
                        </label>
                        {typeAnnulation === "Rembourse" && (
                          <label className="flex flex-col gap-1 text-xs font-semibold">
                            Date du remboursement
                            <input
                              type="date"
                              value={dateRemboursement}
                              onChange={(e) => setDateRemboursement(e.target.value)}
                              className="text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)]"
                            />
                          </label>
                        )}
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
                            setTypeAnnulation("");
                            setDateRemboursement("");
                          }}
                          className="text-xs font-bold bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-1.5 cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          onClick={confirmerAnnulation}
                          disabled={!motifAnnulation.trim() || !typeAnnulation || actionEnCours === p.id}
                          className="text-xs font-bold bg-[var(--color-danger)] text-white border-none rounded-lg px-3 py-1.5 cursor-pointer disabled:opacity-50"
                        >
                          Confirmer l'annulation
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
              );
            })}
          </tbody>
        </table>
        {liste && liste.resultats.length === 0 && <div className="text-sm text-[var(--color-text-muted)] p-6 text-center">Aucun paiement.</div>}
      </div>
    </div>
  );
}
