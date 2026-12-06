import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";

interface EspeceLigne {
  id: number;
  compteNumero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  moisConcerne: string | null;
  montant: number;
  joursEcoules: number;
}

interface Caisse {
  total: number;
  nombre: number;
  alerteAgees: number;
  resultats: EspeceLigne[];
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

export function Caisse() {
  const navigate = useNavigate();
  const [caisse, setCaisse] = useState<Caisse | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [selection, setSelection] = useState<Set<number>>(new Set());
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [montantDepose, setMontantDepose] = useState("");
  const [motifEcart, setMotifEcart] = useState("");
  const [enCours, setEnCours] = useState(false);

  function rafraichir() {
    api<Caisse>("/paiements/especes/caisse")
      .then((d) => {
        setCaisse(d);
        setSelection(new Set(d.resultats.map((r) => r.id)));
      })
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(rafraichir, []);

  if (erreur) return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!caisse) return <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  function basculer(id: number) {
    setSelection((s) => {
      const maj = new Set(s);
      if (maj.has(id)) maj.delete(id);
      else maj.add(id);
      return maj;
    });
  }

  const totalSelection = caisse.resultats.filter((r) => selection.has(r.id)).reduce((s, r) => s + r.montant, 0);
  const montantSaisi = Math.round((parseFloat(montantDepose.replace(",", ".")) || 0) * 100);
  const ecart = montantDepose !== "" ? montantSaisi - totalSelection : 0;
  const afficherMotif = montantDepose !== "" && ecart !== 0;
  const peutEnregistrer = selection.size > 0 && montantDepose !== "" && (!afficherMotif || motifEcart.trim().length > 0);

  async function enregistrerRemise() {
    setEnCours(true);
    try {
      await api("/paiements/especes/remises", {
        method: "POST",
        body: JSON.stringify({
          date,
          montant: montantSaisi,
          paiementIds: [...selection],
          ecartMotif: afficherMotif ? motifEcart : undefined,
        }),
      });
      setMontantDepose("");
      setMotifEcart("");
      rafraichir();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="max-w-3xl flex flex-col gap-5">
      <button onClick={() => navigate("/paiements")} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← Paiements
      </button>
      <h1 className="text-2xl font-extrabold m-0">Caisse et remise en banque</h1>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex justify-between items-center flex-wrap gap-4">
        <div>
          <div className="text-sm font-semibold text-[var(--color-text-muted)]">Espèces en caisse (non déposées)</div>
          <div className="text-3xl font-extrabold mt-1">{euros(caisse.total)}</div>
        </div>
        {caisse.alerteAgees > 0 && (
          <Badge statut="attention">
            ⚠ {caisse.alerteAgees} paiement(s) non déposé(s) depuis plus de 15 jours
          </Badge>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-2 px-3 border-b border-[var(--color-border)]"></th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Compte</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Mois</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Montant</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Depuis</th>
            </tr>
          </thead>
          <tbody>
            {caisse.resultats.map((r) => (
              <tr key={r.id}>
                <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                  <input type="checkbox" checked={selection.has(r.id)} onChange={() => basculer(r.id)} className="w-4 h-4" />
                </td>
                <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">
                  <span className="font-mono text-[var(--color-text-muted)]">{r.compteNumero}</span> {r.nomPayeur} {r.prenomsPayeur}
                </td>
                <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">{r.moisConcerne?.slice(0, 7) ?? "—"}</td>
                <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm font-bold">{euros(r.montant)}</td>
                <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                  <Badge statut={r.joursEcoules > 15 ? "attention" : "neutre"}>{r.joursEcoules} j</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {caisse.resultats.length === 0 && <div className="text-sm text-[var(--color-text-muted)] p-6 text-center">Aucune espèce en attente de dépôt.</div>}
      </div>

      {caisse.resultats.length > 0 && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-4">
          <h2 className="text-base font-extrabold m-0">Nouvelle remise en banque</h2>
          <div className="flex gap-4 flex-wrap">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Date du dépôt
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-3 py-2.5 rounded-lg border border-[var(--color-border)]" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Montant déposé
              <input
                placeholder="0,00"
                value={montantDepose}
                onChange={(e) => setMontantDepose(e.target.value)}
                className="px-3 py-2.5 rounded-lg border border-[var(--color-border)] w-36"
              />
            </label>
          </div>

          <div className="flex gap-6 flex-wrap bg-[var(--color-surface-2)] rounded-xl p-3.5">
            <div>
              <div className="text-xs font-semibold text-[var(--color-text-muted)]">Paiements sélectionnés</div>
              <div className="text-lg font-extrabold">{selection.size}</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--color-text-muted)]">Total sélectionné</div>
              <div className="text-lg font-extrabold">{euros(totalSelection)}</div>
            </div>
            <div>
              <div className={`text-xs font-semibold ${ecart !== 0 ? "text-[var(--color-danger)]" : "text-[var(--color-text-muted)]"}`}>Écart</div>
              <div className={`text-lg font-extrabold ${ecart !== 0 ? "text-[var(--color-danger)]" : ""}`}>
                {montantDepose === "" ? "—" : `${ecart > 0 ? "+" : ""}${euros(ecart)}`}
              </div>
            </div>
          </div>

          {afficherMotif && (
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Motif de l'écart (obligatoire pour enregistrer)
              <textarea
                value={motifEcart}
                onChange={(e) => setMotifEcart(e.target.value)}
                rows={2}
                placeholder="Ex. : billet déchiré retiré, erreur de comptage corrigée…"
                className="px-3 py-2.5 rounded-lg border border-[var(--color-border)] resize-y"
              />
            </label>
          )}

          <div className="flex justify-end">
            <Button onClick={enregistrerRemise} disabled={!peutEnregistrer || enCours}>
              {enCours ? "Enregistrement…" : "Enregistrer la remise"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
