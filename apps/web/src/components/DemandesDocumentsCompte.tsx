import { useEffect, useState } from "react";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
import { api, ApiError } from "../lib/api";

interface DemandeDocument {
  id: number;
  libelle: string;
  note: string | null;
  statut: "EnAttente" | "Recu" | "Validee" | "Refusee";
  documentNomOriginal: string | null;
  documentTailleOctets: number | null;
  motifRefus: string | null;
  demandeLe: string;
  recuLe: string | null;
  demandeParNom: string | null;
}

function formaterTaille(octets: number): string {
  return octets < 1024 * 1024 ? `${Math.round(octets / 1024)} Ko` : `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
}

function badgeStatut(statut: DemandeDocument["statut"]): { libelle: string; statut: "succes" | "attention" | "danger" | "neutre" } {
  if (statut === "Validee") return { libelle: "Validé", statut: "succes" };
  if (statut === "Refusee") return { libelle: "Refusé — renvoi attendu", statut: "danger" };
  if (statut === "Recu") return { libelle: "Reçu — à examiner", statut: "attention" };
  return { libelle: "En attente d'envoi", statut: "neutre" };
}

/** Section "Documents demandés" de la fiche compte : demander une pièce à cet
 * adhérent précis, examiner (aperçu sans téléchargement) et accepter/refuser ce
 * qu'il envoie (cf. espace adhérent, carte "Demandes de l'administration"). */
export function DemandesDocumentsCompte({ compteNumero, peutEcrire }: { compteNumero: number; peutEcrire: boolean }) {
  const [lignes, setLignes] = useState<DemandeDocument[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [libelle, setLibelle] = useState("");
  const [note, setNote] = useState("");
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false);

  const [actionEnCours, setActionEnCours] = useState<number | null>(null);
  const [refusOuvertId, setRefusOuvertId] = useState<number | null>(null);
  const [motifRefus, setMotifRefus] = useState("");
  const [apercu, setApercu] = useState<{ id: number; nomFichier: string } | null>(null);

  function charger() {
    api<{ resultats: DemandeDocument[] }>(`/demandes-documents?compte=${compteNumero}`)
      .then((d) => setLignes(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, [compteNumero]);

  async function creer() {
    if (!libelle.trim()) return;
    setEnregistrementEnCours(true);
    setErreur(null);
    try {
      await api("/demandes-documents", { method: "POST", body: JSON.stringify({ compteNumero, libelle, note: note.trim() || undefined }) });
      setOuvert(false);
      setLibelle("");
      setNote("");
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnregistrementEnCours(false);
    }
  }

  async function valider(id: number) {
    setActionEnCours(id);
    setErreur(null);
    try {
      await api(`/demandes-documents/${id}/valider`, { method: "POST" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la validation.");
    } finally {
      setActionEnCours(null);
    }
  }

  async function confirmerRefus(id: number) {
    if (!motifRefus.trim()) return;
    setActionEnCours(id);
    setErreur(null);
    try {
      await api(`/demandes-documents/${id}/refuser`, { method: "POST", body: JSON.stringify({ motif: motifRefus.trim() }) });
      setRefusOuvertId(null);
      setMotifRefus("");
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors du refus.");
    } finally {
      setActionEnCours(null);
    }
  }

  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
      <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
        <h2 className="text-base font-extrabold m-0">Documents demandés</h2>
        {peutEcrire && <Button onClick={() => setOuvert((v) => !v)}>+ Demander un document</Button>}
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)] mb-2">{erreur}</div>}

      {ouvert && (
        <div className="bg-[var(--color-surface-2)] rounded-xl p-4 flex flex-col gap-3 mb-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Libellé du document
            <input
              value={libelle}
              onChange={(e) => setLibelle(e.target.value)}
              placeholder="Ex. Pièce d'identité (recto/verso)"
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Note (facultatif)
            <input value={note} onChange={(e) => setNote(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
          </label>
          <div className="flex justify-end gap-2">
            <Button variante="secondaire" onClick={() => setOuvert(false)}>
              Annuler
            </Button>
            <Button onClick={creer} disabled={!libelle.trim() || enregistrementEnCours}>
              Demander
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {lignes?.map((d) => {
          const badge = badgeStatut(d.statut);
          return (
            <div key={d.id} className="flex flex-col gap-2 bg-[var(--color-surface-2)] rounded-xl p-3.5">
              <div className="flex justify-between items-start gap-3">
                <div>
                  <div className="font-bold text-sm">{d.libelle}</div>
                  {d.note && <div className="text-xs text-[var(--color-text-muted)] mt-0.5">{d.note}</div>}
                  <div className="text-xs text-[var(--color-text-muted)] mt-1">
                    Demandé le {new Date(d.demandeLe).toLocaleDateString("fr-FR")}
                    {d.demandeParNom ? ` par ${d.demandeParNom}` : ""}
                  </div>
                  {d.statut === "Refusee" && d.motifRefus && (
                    <div className="text-xs text-[var(--color-danger)] mt-1">Motif du refus : {d.motifRefus}</div>
                  )}
                </div>
                <Badge statut={badge.statut}>{badge.libelle}</Badge>
              </div>

              {d.documentNomOriginal && (
                <div className="flex items-center gap-3 flex-wrap">
                  <button
                    onClick={() => setApercu({ id: d.id, nomFichier: d.documentNomOriginal! })}
                    className="text-xs font-bold text-[var(--color-primary)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 cursor-pointer"
                  >
                    👁 Voir {d.documentNomOriginal}
                    {d.documentTailleOctets != null ? ` (${formaterTaille(d.documentTailleOctets)})` : ""}
                  </button>

                  {peutEcrire && d.statut === "Recu" && refusOuvertId !== d.id && (
                    <div className="flex gap-2">
                      <Button onClick={() => valider(d.id)} disabled={actionEnCours === d.id}>
                        Accepter
                      </Button>
                      <Button variante="secondaire" onClick={() => setRefusOuvertId(d.id)} disabled={actionEnCours === d.id}>
                        Refuser
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {peutEcrire && refusOuvertId === d.id && (
                <div className="flex gap-2 items-end flex-wrap">
                  <input
                    value={motifRefus}
                    onChange={(e) => setMotifRefus(e.target.value)}
                    placeholder="Motif du refus (obligatoire)"
                    className="flex-1 min-w-[200px] text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)]"
                  />
                  <Button variante="danger" onClick={() => confirmerRefus(d.id)} disabled={!motifRefus.trim() || actionEnCours === d.id}>
                    Confirmer le refus
                  </Button>
                  <Button
                    variante="secondaire"
                    onClick={() => {
                      setRefusOuvertId(null);
                      setMotifRefus("");
                    }}
                  >
                    Annuler
                  </Button>
                </div>
              )}
            </div>
          );
        })}
        {lignes && lignes.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-4">Aucun document demandé.</div>}
        {!lignes && !erreur && <div className="text-sm text-[var(--color-text-muted)] text-center py-4">Chargement…</div>}
      </div>

      {apercu && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50"
          onClick={() => setApercu(null)}
        >
          <div
            className="bg-[var(--color-surface)] rounded-2xl p-3 w-full max-w-3xl h-[85vh] flex flex-col gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center px-1">
              <span className="text-sm font-bold truncate">{apercu.nomFichier}</span>
              <div className="flex items-center gap-3 flex-none">
                <a
                  href={`/api/demandes-documents/${apercu.id}/document?telecharger=1`}
                  className="text-xs font-bold text-[var(--color-primary)] no-underline"
                >
                  ⭳ Télécharger
                </a>
                <button onClick={() => setApercu(null)} className="bg-transparent border-none text-lg leading-none cursor-pointer">
                  ✕
                </button>
              </div>
            </div>
            <iframe
              src={`/api/demandes-documents/${apercu.id}/document`}
              title={apercu.nomFichier}
              className="flex-1 w-full rounded-xl border border-[var(--color-border)] bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
