import { useEffect, useState } from "react";
import { Badge } from "../components/ui/Badge";
import { api, ApiError } from "../lib/api";

interface LigneDemande {
  id: number;
  compteNumero: number;
  nom: string;
  prenom: string;
  sexe: string | null;
  dateNaissance: string | null;
  pays: string | null;
  lienParente: string | null;
  documentNomOriginal: string | null;
  statut: "EnAttente" | "Validee" | "Refusee";
  motifRefus: string | null;
  dateEntreeValidee: string | null;
  creeLe: string;
  traiteLe: string | null;
  compteNomPayeur: string;
  comptePrenomsPayeur: string;
}

function badgeStatut(statut: string): "attention" | "succes" | "danger" {
  if (statut === "Validee") return "succes";
  if (statut === "Refusee") return "danger";
  return "attention";
}

function libelleStatut(statut: string): string {
  if (statut === "Validee") return "Validée";
  if (statut === "Refusee") return "Refusée";
  return "En attente";
}

const LIBELLES_LIEN_PARENTE: Record<string, string> = { Conjoint: "Conjoint(e)", Enfant: "Enfant", Parent: "Parent", Autre: "Autre" };

function details(d: LigneDemande): string {
  const segments: string[] = [];
  if (d.dateNaissance) segments.push(`Né(e) le ${new Date(d.dateNaissance).toLocaleDateString("fr-FR")}`);
  if (d.pays) segments.push(d.pays);
  if (d.lienParente) segments.push(LIBELLES_LIEN_PARENTE[d.lienParente] ?? d.lienParente);
  return segments.join(" · ") || "—";
}

const EXTENSIONS_IMAGE = ["jpg", "jpeg", "png", "gif", "webp"];

function typeApercu(nomFichier: string): "image" | "pdf" | "autre" {
  const extension = nomFichier.split(".").pop()?.toLowerCase() ?? "";
  if (extension === "pdf") return "pdf";
  if (EXTENSIONS_IMAGE.includes(extension)) return "image";
  return "autre";
}

export function DemandesPersonnes() {
  const [demandes, setDemandes] = useState<LigneDemande[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [filtre, setFiltre] = useState<"en_attente" | "toutes">("en_attente");
  const [actionOuverteId, setActionOuverteId] = useState<number | null>(null);
  const [typeAction, setTypeAction] = useState<"validation" | "refus" | null>(null);
  const [dateEntree, setDateEntree] = useState("");
  const [lienParente, setLienParente] = useState("");
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [documentApercu, setDocumentApercu] = useState<{ id: number; nom: string } | null>(null);

  async function charger() {
    try {
      const donnees = await api<{ resultats: LigneDemande[] }>("/demandes-personnes");
      setDemandes(donnees.resultats);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de chargement.");
    }
  }

  useEffect(() => {
    charger();
  }, []);

  function ouvrirValidation(d: LigneDemande) {
    setActionOuverteId(d.id);
    setTypeAction("validation");
    setDateEntree("");
    setLienParente(d.lienParente ?? "");
  }

  function ouvrirRefus(id: number) {
    setActionOuverteId(id);
    setTypeAction("refus");
    setMotif("");
  }

  function annulerAction() {
    setActionOuverteId(null);
    setTypeAction(null);
    setDateEntree("");
    setMotif("");
  }

  async function confirmerValidation(id: number) {
    if (!dateEntree || !lienParente) return;
    setEnCours(true);
    try {
      await api(`/demandes-personnes/${id}/valider`, { method: "POST", body: JSON.stringify({ dateEntree, lienParente }) });
      annulerAction();
      await charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la validation.");
    } finally {
      setEnCours(false);
    }
  }

  async function confirmerRefus(id: number) {
    if (!motif.trim()) return;
    setEnCours(true);
    try {
      await api(`/demandes-personnes/${id}/refuser`, { method: "POST", body: JSON.stringify({ motif: motif.trim() }) });
      annulerAction();
      await charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors du refus.");
    } finally {
      setEnCours(false);
    }
  }

  const lignes = (demandes ?? []).filter((d) => filtre === "toutes" || d.statut === "EnAttente");
  const nbEnAttente = (demandes ?? []).filter((d) => d.statut === "EnAttente").length;
  const nbTraitees = (demandes ?? []).filter((d) => d.statut !== "EnAttente").length;

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold m-0">Demandes de personnes</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[620px]">
          Demandes d'ajout de membres de la famille envoyées par les adhérents depuis leur espace. Validez pour les
          intégrer au dossier officiel, ou refusez en indiquant un motif.
        </p>
      </div>

      <div className="flex gap-3.5 flex-wrap">
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">En attente</div>
          <div className="text-xl font-extrabold mt-0.5 text-[var(--color-warning)]">{nbEnAttente}</div>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">Traitées</div>
          <div className="text-xl font-extrabold mt-0.5">{nbTraitees}</div>
        </div>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 flex flex-col gap-4">
        <select
          value={filtre}
          onChange={(e) => setFiltre(e.target.value as "en_attente" | "toutes")}
          className="px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] bg-white text-sm w-fit"
        >
          <option value="en_attente">En attente</option>
          <option value="toutes">Toutes</option>
        </select>

        {!demandes && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

        {demandes && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Compte</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Membre proposé</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Détails</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Document</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Envoyée le</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Statut</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]"></th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((d) => {
                  const enAttente = d.statut === "EnAttente";
                  const validationEnCours = actionOuverteId === d.id && typeAction === "validation";
                  const refusEnCours = actionOuverteId === d.id && typeAction === "refus";
                  return (
                    <tr key={d.id}>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-mono">
                        {d.compteNumero}{" "}
                        <span className="font-sans text-[var(--color-text-muted)]">
                          · {d.compteNomPayeur} {d.comptePrenomsPayeur}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-semibold">
                        {d.nom} {d.prenom}
                      </td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">{details(d)}</td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                        {d.documentNomOriginal ? (
                          <button
                            onClick={() => setDocumentApercu({ id: d.id, nom: d.documentNomOriginal! })}
                            className="bg-transparent border-none text-[var(--color-primary)] font-bold text-[13px] cursor-pointer p-0"
                          >
                            📄 Voir le document
                          </button>
                        ) : (
                          <span className="text-[var(--color-text-muted)] italic text-[13px]">Non fourni</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                        {new Date(d.creeLe).toLocaleDateString("fr-FR")}
                      </td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                        <Badge statut={badgeStatut(d.statut)}>{libelleStatut(d.statut)}</Badge>
                      </td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-right">
                        {enAttente && validationEnCours && (
                          <div className="flex gap-1.5 items-center justify-end flex-wrap">
                            <input
                              type="date"
                              value={dateEntree}
                              onChange={(e) => setDateEntree(e.target.value)}
                              className="px-2 py-1.5 rounded-lg border border-[var(--color-border)] text-xs"
                            />
                            <select
                              value={lienParente}
                              onChange={(e) => setLienParente(e.target.value)}
                              className="px-2 py-1.5 rounded-lg border border-[var(--color-border)] text-xs"
                            >
                              <option value="">Lien de parenté…</option>
                              <option value="Conjoint">Conjoint(e)</option>
                              <option value="Enfant">Enfant</option>
                              <option value="Parent">Parent</option>
                              <option value="Autre">Autre</option>
                            </select>
                            <button
                              onClick={() => confirmerValidation(d.id)}
                              disabled={!dateEntree || !lienParente || enCours}
                              className="bg-[var(--color-success)] text-white border-none rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              Confirmer
                            </button>
                            <button
                              onClick={annulerAction}
                              className="bg-transparent border-none text-[var(--color-text-muted)] text-xs font-bold cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        )}
                        {enAttente && refusEnCours && (
                          <div className="flex gap-1.5 items-center justify-end flex-wrap">
                            <input
                              value={motif}
                              onChange={(e) => setMotif(e.target.value)}
                              placeholder="Motif du refus"
                              className="px-2 py-1.5 rounded-lg border border-[var(--color-border)] text-xs w-[170px]"
                            />
                            <button
                              onClick={() => confirmerRefus(d.id)}
                              disabled={!motif.trim() || enCours}
                              className="bg-[var(--color-danger)] text-white border-none rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              Confirmer
                            </button>
                            <button
                              onClick={annulerAction}
                              className="bg-transparent border-none text-[var(--color-text-muted)] text-xs font-bold cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        )}
                        {enAttente && !validationEnCours && !refusEnCours && (
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => ouvrirValidation(d)}
                              className="bg-[var(--color-success)] text-white border-none rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
                            >
                              Valider
                            </button>
                            <button
                              onClick={() => ouvrirRefus(d.id)}
                              className="bg-transparent border border-[var(--color-border)] text-[var(--color-danger)] rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
                            >
                              Refuser
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {lignes.length === 0 && (
              <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucune demande à afficher.</div>
            )}
          </div>
        )}
      </div>

      {documentApercu && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50"
          onClick={() => setDocumentApercu(null)}
        >
          <div
            className="bg-[var(--color-surface)] rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center gap-3 px-5 py-3.5 border-b border-[var(--color-border)]">
              <h2 className="text-sm font-extrabold m-0 truncate">{documentApercu.nom}</h2>
              <div className="flex gap-2 items-center flex-none">
                <a
                  href={`/api/demandes-personnes/${documentApercu.id}/document?telecharger=1`}
                  className="bg-[var(--color-primary)] text-white no-underline rounded-lg px-3 py-1.5 text-xs font-bold"
                >
                  ⬇ Télécharger
                </a>
                <button
                  onClick={() => setDocumentApercu(null)}
                  className="bg-transparent border-none text-[var(--color-text-muted)] text-xl leading-none cursor-pointer px-1"
                  aria-label="Fermer"
                >
                  ×
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[var(--color-surface-2)] min-h-[300px]">
              {typeApercu(documentApercu.nom) === "image" && (
                <img
                  src={`/api/demandes-personnes/${documentApercu.id}/document`}
                  alt={documentApercu.nom}
                  className="max-w-full h-auto mx-auto block"
                />
              )}
              {typeApercu(documentApercu.nom) === "pdf" && (
                <iframe
                  src={`/api/demandes-personnes/${documentApercu.id}/document`}
                  title={documentApercu.nom}
                  className="w-full h-[75vh] border-none"
                />
              )}
              {typeApercu(documentApercu.nom) === "autre" && (
                <div className="flex flex-col items-center justify-center gap-3 p-10 text-center text-sm text-[var(--color-text-muted)]">
                  <span>Aperçu non disponible pour ce type de fichier.</span>
                  <a
                    href={`/api/demandes-personnes/${documentApercu.id}/document?telecharger=1`}
                    className="text-[var(--color-primary)] font-bold no-underline"
                  >
                    ⬇ Télécharger {documentApercu.nom}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
