import { useEffect, useState } from "react";
import { Badge } from "../../components/ui/Badge";
import { api, ApiError } from "../../lib/api";

interface LigneDemande {
  id: number;
  nom: string;
  prenoms: string;
  dateNaissance: string | null;
  telephone: string;
  email: string | null;
  formuleSouhaitee: "Famille" | "Individuel";
  message: string | null;
  statut: "EnAttente" | "Validee" | "Refusee";
  motifRefus: string | null;
  compteNumeroCree: number | null;
  creeLe: string;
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

export function DemandesAdhesion() {
  const [demandes, setDemandes] = useState<LigneDemande[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [filtre, setFiltre] = useState<"en_attente" | "toutes">("en_attente");
  const [actionOuverteId, setActionOuverteId] = useState<number | null>(null);
  const [typeAction, setTypeAction] = useState<"validation" | "refus" | null>(null);
  const [numero, setNumero] = useState("");
  const [debutCotisation, setDebutCotisation] = useState("");
  const [motif, setMotif] = useState("");
  const [enCours, setEnCours] = useState(false);

  function charger() {
    api<{ resultats: LigneDemande[] }>("/site/demandes-adhesion")
      .then((d) => setDemandes(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, []);

  function ouvrirValidation(id: number) {
    setActionOuverteId(id);
    setTypeAction("validation");
    setNumero("");
    setDebutCotisation("");
  }

  function ouvrirRefus(id: number) {
    setActionOuverteId(id);
    setTypeAction("refus");
    setMotif("");
  }

  function annulerAction() {
    setActionOuverteId(null);
    setTypeAction(null);
  }

  async function confirmerValidation(id: number) {
    if (!numero || !debutCotisation) return;
    setEnCours(true);
    try {
      await api(`/site/demandes-adhesion/${id}/valider`, {
        method: "POST",
        body: JSON.stringify({ numero: Number(numero), debutCotisation }),
      });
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
      await api(`/site/demandes-adhesion/${id}/refuser`, { method: "POST", body: JSON.stringify({ motif: motif.trim() }) });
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
  const nbValidees = (demandes ?? []).filter((d) => d.statut === "Validee").length;
  const nbRefusees = (demandes ?? []).filter((d) => d.statut === "Refusee").length;

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold m-0">📝 Demandes d'adhésion en ligne</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[620px]">
          Soumises depuis le formulaire « Adhésion » du site public. Valider attribue un N° de compte et crée le
          compte réel dans la plateforme de gestion ; refuser nécessite un motif.
        </p>
      </div>

      <div className="flex gap-3.5 flex-wrap">
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">En attente</div>
          <div className="text-xl font-extrabold mt-0.5 text-[var(--color-warning)]">{nbEnAttente}</div>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">Validées</div>
          <div className="text-xl font-extrabold mt-0.5 text-[var(--color-success)]">{nbValidees}</div>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">Refusées</div>
          <div className="text-xl font-extrabold mt-0.5 text-[var(--color-danger)]">{nbRefusees}</div>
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
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Candidat</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Contact</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Formule</th>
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
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-semibold">
                        {d.nom} {d.prenoms}
                        {d.message && (
                          <div className="font-normal text-xs text-[var(--color-text-muted)] italic mt-0.5 max-w-[220px]">« {d.message} »</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                        {d.telephone}{d.email ? ` · ${d.email}` : ""}
                      </td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)]">{d.formuleSouhaitee}</td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                        {new Date(d.creeLe).toLocaleDateString("fr-FR")}
                      </td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                        <Badge statut={badgeStatut(d.statut)}>
                          {libelleStatut(d.statut)}{d.compteNumeroCree ? ` (N° ${d.compteNumeroCree})` : ""}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-right">
                        {enAttente && validationEnCours && (
                          <div className="flex gap-1.5 items-center justify-end flex-wrap">
                            <input
                              placeholder="N° compte (6 chiffres)"
                              value={numero}
                              onChange={(e) => setNumero(e.target.value)}
                              className="px-2 py-1.5 rounded-lg border border-[var(--color-border)] text-xs w-[150px]"
                            />
                            <input
                              type="date"
                              value={debutCotisation}
                              onChange={(e) => setDebutCotisation(e.target.value)}
                              className="px-2 py-1.5 rounded-lg border border-[var(--color-border)] text-xs"
                            />
                            <button
                              onClick={() => confirmerValidation(d.id)}
                              disabled={!numero || !debutCotisation || enCours}
                              className="bg-[var(--color-success)] text-white border-none rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              Confirmer
                            </button>
                            <button onClick={annulerAction} className="bg-transparent border-none text-[var(--color-text-muted)] text-xs font-bold cursor-pointer">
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
                            <button onClick={annulerAction} className="bg-transparent border-none text-[var(--color-text-muted)] text-xs font-bold cursor-pointer">
                              Annuler
                            </button>
                          </div>
                        )}
                        {enAttente && !validationEnCours && !refusEnCours && (
                          <div className="flex gap-2 justify-end">
                            <button onClick={() => ouvrirValidation(d.id)} className="bg-[var(--color-success)] text-white border-none rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer">
                              Valider
                            </button>
                            <button onClick={() => ouvrirRefus(d.id)} className="bg-transparent border border-[var(--color-border)] text-[var(--color-danger)] rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer">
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
    </div>
  );
}
