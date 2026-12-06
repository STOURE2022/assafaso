import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";

interface CompteARelancer {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  niveau: number;
  resteTotal: number;
  canalPrefere: string | null;
  telephone: string | null;
  email: string | null;
  message: string;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function badgeNiveau(niveau: number): "attention" | "danger" {
  return niveau <= 2 ? "attention" : "danger";
}

export function RelancesAFaire() {
  const [resultats, setResultats] = useState<CompteARelancer[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [apercuOuvert, setApercuOuvert] = useState<number | null>(null);
  const [confirmationOuverte, setConfirmationOuverte] = useState<{ numero: number; canal: string } | null>(null);
  const [commentaire, setCommentaire] = useState("");
  const [enCours, setEnCours] = useState(false);

  function rafraichir() {
    api<{ resultats: CompteARelancer[] }>("/relances/a-faire")
      .then((d) => setResultats(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(rafraichir, []);

  function lienWhatsapp(c: CompteARelancer) {
    if (!c.telephone) return null;
    return `https://wa.me/${c.telephone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(c.message)}`;
  }
  function lienMail(c: CompteARelancer) {
    if (!c.email) return null;
    return `mailto:${c.email}?subject=${encodeURIComponent("Cotisation ASOFASO")}&body=${encodeURIComponent(c.message)}`;
  }

  async function confirmerEnvoi(c: CompteARelancer, canal: string, resultat: "envoye" | "echec") {
    setEnCours(true);
    try {
      await api("/relances", {
        method: "POST",
        body: JSON.stringify({ compteNumero: c.numero, niveau: c.niveau, canal, message: c.message, resultat, commentaire: commentaire || undefined }),
      });
      setConfirmationOuverte(null);
      setCommentaire("");
      rafraichir();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la consignation.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Relances à faire</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">{resultats?.length ?? "…"} compte(s) à relancer.</p>
        </div>
        <Link to="/modeles-relance">
          <Button variante="secondaire">⚙ Modèles et journal</Button>
        </Link>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}
      {!resultats && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}
      {resultats && resultats.length === 0 && (
        <div className="text-sm text-[var(--color-text-muted)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 text-center">
          Aucun compte à relancer pour le moment.
        </div>
      )}

      {resultats?.map((c) => {
        const wa = lienWhatsapp(c);
        const mail = lienMail(c);
        return (
          <div key={c.numero} className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4.5 flex flex-col gap-3">
            <div className="flex justify-between items-start gap-3 flex-wrap">
              <div>
                <div className="font-bold">
                  {c.nomPayeur} {c.prenomsPayeur}
                </div>
                <div className="text-xs text-[var(--color-text-muted)] font-mono">N° {c.numero}</div>
              </div>
              <Badge statut={badgeNiveau(c.niveau)}>
                Niveau {c.niveau} · {euros(c.resteTotal)} restant
              </Badge>
            </div>

            <button
              onClick={() => setApercuOuvert(apercuOuvert === c.numero ? null : c.numero)}
              className="self-start text-sm font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer"
            >
              {apercuOuvert === c.numero ? "▲ Masquer le message" : "▼ Voir le message"}
            </button>
            {apercuOuvert === c.numero && (
              <div className="bg-[var(--color-surface-2)] rounded-lg px-3.5 py-3 text-sm whitespace-pre-line">{c.message}</div>
            )}

            <div className="flex gap-2 flex-wrap items-center">
              {wa && (
                <a
                  href={wa}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setConfirmationOuverte({ numero: c.numero, canal: "WhatsApp" })}
                  className="rounded-lg border border-[#16794F] bg-[#E9F8EF] text-[#0E5C3B] px-3.5 py-2 text-sm font-bold no-underline"
                >
                  📱 Ouvrir WhatsApp
                </a>
              )}
              {mail && (
                <a
                  href={mail}
                  onClick={() => setConfirmationOuverte({ numero: c.numero, canal: "E-mail" })}
                  className="rounded-lg border border-[#2a78d6] bg-[#E8F1FB] text-[#17487E] px-3.5 py-2 text-sm font-bold no-underline"
                >
                  ✉ Écrire un e-mail
                </a>
              )}
              {!wa && !mail && <span className="text-xs text-[var(--color-text-muted)]">Aucun téléphone ni e-mail enregistré pour ce compte.</span>}
            </div>

            {confirmationOuverte?.numero === c.numero && (
              <div className="bg-[var(--color-warning-bg)] border border-[var(--color-warning)] rounded-lg p-3.5 flex flex-col gap-2.5">
                <p className="text-sm m-0 font-semibold">Avez-vous bien envoyé ce message par {confirmationOuverte.canal} ?</p>
                <input
                  placeholder="Commentaire (facultatif)"
                  value={commentaire}
                  onChange={(e) => setCommentaire(e.target.value)}
                  className="text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)]"
                />
                <div className="flex gap-2">
                  <Button variante="secondaire" onClick={() => setConfirmationOuverte(null)} disabled={enCours}>
                    Annuler
                  </Button>
                  <Button
                    variante="danger"
                    onClick={() => confirmerEnvoi(c, confirmationOuverte.canal, "echec")}
                    disabled={enCours}
                  >
                    Échec
                  </Button>
                  <Button onClick={() => confirmerEnvoi(c, confirmationOuverte.canal, "envoye")} disabled={enCours}>
                    Oui, c'est envoyé
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
