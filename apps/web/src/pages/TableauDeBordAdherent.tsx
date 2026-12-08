import { useEffect, useMemo, useState } from "react";
import { Badge } from "../components/ui/Badge";
import { NotificationBellAdherent } from "../components/NotificationBellAdherent";
import { api, ApiError } from "../lib/api";

interface DemandePersonne {
  id: number;
  nom: string;
  prenom: string;
  statut: "EnAttente" | "Validee" | "Refusee";
  motifRefus: string | null;
  creeLe: string;
}

interface PaiementAdherent {
  id: number;
  type: string;
  moisConcerne: string | null;
  montant: number;
  mode: string;
  recuId: number | null;
}

interface DonneesAdherent {
  compte: {
    numero: number;
    nomPayeur: string;
    prenomsPayeur: string;
    formule: "Famille" | "Individuel";
    statut: string;
    debutCotisation: string;
    finCotisation: string | null;
    telephone: string | null;
    email: string | null;
  };
  detail: {
    moisRef: string;
    tarif: number;
    du: number;
    paye: number;
    resteTotal: number;
    statutLabel: string;
    niveau: number;
  };
  personnes: Array<{ nom: string; prenom: string; role: string }>;
  paiements: PaiementAdherent[];
  assembleesAVenir: Array<{ id: number; titre: string; date: string; lieu: string | null }>;
  demandesPersonnes: DemandePersonne[];
}

function badgeDemande(statut: DemandePersonne["statut"]): { libelle: string; statut: "succes" | "attention" | "danger" } {
  if (statut === "Validee") return { libelle: "Validée", statut: "succes" };
  if (statut === "Refusee") return { libelle: "Refusée", statut: "danger" };
  return { libelle: "En attente de validation", statut: "attention" };
}

const MOIS_LIBELLES = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];
const LIBELLES_MODE: Record<string, string> = { Especes: "Espèces", Virement: "Virement", Wero: "Wero", Cheque: "Chèque", Carte: "Carte", Autre: "Autre" };
const LIBELLES_TYPE: Record<string, string> = { Cotisation: "Cotisation", Adhesion: "Frais d'adhésion", Autre: "Autre" };

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function construireGrille(donnees: DonneesAdherent, annee: number) {
  return MOIS_LIBELLES.map((libelle, i) => {
    const mois = `${annee}-${String(i + 1).padStart(2, "0")}-01`;
    const paiement = donnees.paiements.find((p) => p.type === "Cotisation" && p.moisConcerne === mois);
    const dansPeriode = mois >= donnees.compte.debutCotisation && (!donnees.compte.finCotisation || mois <= donnees.compte.finCotisation);
    const atteint = mois <= donnees.detail.moisRef;

    if (paiement) return { libelle, montant: euros(paiement.montant), bg: "var(--color-success-bg)", fg: "var(--color-success)" };
    if (dansPeriode && atteint) return { libelle, montant: euros(donnees.detail.tarif), bg: "var(--color-danger-bg)", fg: "var(--color-danger)" };
    return { libelle, montant: "·", bg: "var(--color-surface-2)", fg: "var(--color-text-muted)" };
  });
}

export function TableauDeBordAdherent({ onDeconnexion }: { onDeconnexion: () => void }) {
  const [donnees, setDonnees] = useState<DonneesAdherent | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annee, setAnnee] = useState(new Date().getFullYear());

  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [nomMembre, setNomMembre] = useState("");
  const [prenomMembre, setPrenomMembre] = useState("");
  const [dateNaissanceMembre, setDateNaissanceMembre] = useState("");
  const [paysMembre, setPaysMembre] = useState("");
  const [fichierMembre, setFichierMembre] = useState<File | null>(null);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreurFormulaire, setErreurFormulaire] = useState<string | null>(null);

  async function charger() {
    try {
      const d = await api<DonneesAdherent>("/membre/tableau-de-bord");
      setDonnees(d);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de chargement.");
    }
  }

  useEffect(() => {
    charger();
  }, []);

  function annulerFormulaire() {
    setFormulaireOuvert(false);
    setNomMembre("");
    setPrenomMembre("");
    setDateNaissanceMembre("");
    setPaysMembre("");
    setFichierMembre(null);
    setErreurFormulaire(null);
  }

  async function envoyerDemande() {
    if (!nomMembre.trim() || !prenomMembre.trim()) return;
    setEnvoiEnCours(true);
    setErreurFormulaire(null);
    try {
      const corps = new FormData();
      corps.set("nom", nomMembre.trim());
      corps.set("prenom", prenomMembre.trim());
      if (dateNaissanceMembre) corps.set("dateNaissance", dateNaissanceMembre);
      if (paysMembre.trim()) corps.set("pays", paysMembre.trim());
      if (fichierMembre) corps.set("document", fichierMembre);

      const reponse = await fetch("/api/membre/demandes-personnes", { method: "POST", credentials: "include", body: corps });
      const retour = await reponse.json().catch(() => ({}));
      if (!reponse.ok) {
        throw new ApiError(reponse.status, typeof retour.erreur === "string" ? retour.erreur : "Une erreur est survenue.");
      }

      annulerFormulaire();
      await charger();
    } catch (e) {
      setErreurFormulaire(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setEnvoiEnCours(false);
    }
  }

  const grille = useMemo(() => (donnees ? construireGrille(donnees, annee) : []), [donnees, annee]);

  async function deconnexion() {
    await onDeconnexion();
  }

  if (erreur) return <div className="p-6 text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!donnees) return <div className="p-6 text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  const { compte, detail } = donnees;
  const estClos = compte.statut !== "Actif";

  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center justify-between gap-4 px-6 py-3.5 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--color-primary)] text-white flex items-center justify-center font-extrabold text-sm">A</div>
          <div className="font-extrabold">ASOFASO — Espace adhérent</div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-[var(--color-text-muted)]">Bonjour, {compte.prenomsPayeur}</span>
          <NotificationBellAdherent />
          <button onClick={deconnexion} className="text-sm font-semibold bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
            ↩ Se déconnecter
          </button>
        </div>
      </header>

      <main className="flex-1 p-6 md:p-8 flex flex-col gap-5 max-w-3xl w-full mx-auto">
        <div className="flex justify-between items-start gap-4 flex-wrap">
          <div>
            <div className="font-mono text-[13px] text-[var(--color-text-muted)]">N° {compte.numero}</div>
            <h1 className="m-0 mt-1 text-2xl font-extrabold">
              {compte.nomPayeur} {compte.prenomsPayeur}
            </h1>
            <div className="text-[13px] text-[var(--color-text-muted)] mt-1">Formule {compte.formule}</div>
          </div>
          <Badge statut={estClos ? "neutre" : detail.niveau === 0 ? "succes" : detail.niveau <= 2 ? "attention" : "danger"}>
            {estClos ? `Compte clos (${compte.statut})` : detail.statutLabel}
          </Badge>
        </div>

        <div className="grid grid-cols-3 gap-3.5">
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4.5">
            <div className="text-xs font-semibold text-[var(--color-text-muted)]">Dû</div>
            <div className="text-xl font-extrabold mt-1">{euros(detail.du)}</div>
          </div>
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4.5">
            <div className="text-xs font-semibold text-[var(--color-text-muted)]">Payé</div>
            <div className="text-xl font-extrabold mt-1">{euros(detail.paye)}</div>
          </div>
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4.5">
            <div className="text-xs font-semibold text-[var(--color-text-muted)]">Reste</div>
            <div className="text-xl font-extrabold mt-1" style={{ color: detail.resteTotal > 0 ? "var(--color-danger)" : undefined }}>
              {euros(detail.resteTotal)}
            </div>
          </div>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
          <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
            <h2 className="text-base font-extrabold m-0">Grille annuelle</h2>
            <select
              value={annee}
              onChange={(e) => setAnnee(Number(e.target.value))}
              className="text-sm border border-[var(--color-border)] rounded-lg px-2 py-1.5"
            >
              {[annee - 1, annee, annee + 1].map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
            {grille.map((m) => (
              <div
                key={m.libelle}
                style={{ background: m.bg, color: m.fg }}
                className="aspect-square rounded-lg flex flex-col items-center justify-center text-xs font-bold gap-0.5"
              >
                <span>{m.libelle}</span>
                <span>{m.montant}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
          <h2 className="text-base font-extrabold m-0 mb-3">Paiements récents</h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Mois</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Type</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Montant</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Mode</th>
                <th className="py-1.5 border-b border-[var(--color-border)]"></th>
              </tr>
            </thead>
            <tbody>
              {donnees.paiements.slice(0, 12).map((p) => (
                <tr key={p.id}>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{p.moisConcerne?.slice(0, 7) ?? "—"}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{LIBELLES_TYPE[p.type] ?? p.type}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-semibold">{euros(p.montant)}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{LIBELLES_MODE[p.mode] ?? p.mode}</td>
                  <td className="py-1.5 border-b border-[var(--color-border)] text-right">
                    {p.recuId && (
                      <a href={`/api/membre/recus/${p.recuId}/pdf`} className="text-xs font-bold text-[var(--color-primary)] no-underline">
                        ⭳ Reçu
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {donnees.paiements.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-4">Aucun paiement enregistré.</div>}
        </div>

        {donnees.assembleesAVenir.length > 0 && (
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
            <h2 className="text-base font-extrabold m-0 mb-3">Prochaines assemblées</h2>
            <div className="flex flex-col gap-2.5">
              {donnees.assembleesAVenir.map((a) => (
                <div key={a.id} className="flex justify-between items-baseline gap-3 flex-wrap text-sm">
                  <span className="font-semibold">{a.titre}</span>
                  <span className="text-[var(--color-text-muted)]">
                    {new Date(a.date).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}
                    {a.lieu ? ` · ${a.lieu}` : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
            <div className="flex justify-between items-start gap-2 flex-wrap mb-3">
              <h2 className="text-base font-extrabold m-0">Personnes rattachées</h2>
              {compte.formule === "Famille" && !formulaireOuvert && (
                <button
                  onClick={() => setFormulaireOuvert(true)}
                  className="bg-[var(--color-primary)] text-white border-none rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  + Proposer un membre de la famille
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2.5">
              {donnees.personnes.map((p, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="font-semibold">
                    {p.nom} {p.prenom}
                  </span>
                  <span className="text-[var(--color-text-muted)]">{p.role}</span>
                </div>
              ))}
            </div>

            {formulaireOuvert && (
              <div className="mt-4 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-2xl p-4 flex flex-col gap-3">
                <div className="text-[13px] font-bold">Nouveau membre de la famille</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    value={nomMembre}
                    onChange={(e) => setNomMembre(e.target.value)}
                    placeholder="Nom"
                    className="px-2.5 py-2 rounded-lg border border-[var(--color-border)] text-[13px]"
                  />
                  <input
                    value={prenomMembre}
                    onChange={(e) => setPrenomMembre(e.target.value)}
                    placeholder="Prénom"
                    className="px-2.5 py-2 rounded-lg border border-[var(--color-border)] text-[13px]"
                  />
                  <input
                    type="date"
                    value={dateNaissanceMembre}
                    onChange={(e) => setDateNaissanceMembre(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-[var(--color-border)] text-[13px]"
                  />
                  <input
                    value={paysMembre}
                    onChange={(e) => setPaysMembre(e.target.value)}
                    placeholder="Pays"
                    className="px-2.5 py-2 rounded-lg border border-[var(--color-border)] text-[13px]"
                  />
                </div>
                <div>
                  <label className="inline-block bg-white border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-xs font-bold text-[var(--color-primary)] cursor-pointer">
                    📎 Acte de naissance (facultatif)
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => setFichierMembre(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {fichierMembre && <span className="ml-2 text-xs text-[var(--color-text-muted)]">{fichierMembre.name}</span>}
                </div>
                <p className="m-0 text-xs text-[var(--color-text-muted)]">
                  Cette demande sera transmise au trésorier/secrétaire pour validation avant d'apparaître dans votre
                  dossier officiel.
                </p>
                {erreurFormulaire && <div className="text-xs text-[var(--color-danger)]">{erreurFormulaire}</div>}
                <div className="flex gap-2.5">
                  <button
                    onClick={envoyerDemande}
                    disabled={!nomMembre.trim() || !prenomMembre.trim() || envoiEnCours}
                    className="bg-[var(--color-primary)] text-white border-none rounded-lg px-4 py-2 text-[13px] font-bold cursor-pointer disabled:opacity-60"
                  >
                    {envoiEnCours ? "Envoi…" : "Envoyer la demande"}
                  </button>
                  <button
                    onClick={annulerFormulaire}
                    className="bg-transparent border-none text-[var(--color-text-muted)] text-[13px] font-bold cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}

            {donnees.demandesPersonnes.length > 0 && (
              <div className="mt-4 pt-4 border-t border-[var(--color-border)] flex flex-col gap-2.5">
                <div className="text-[13px] font-bold">Mes demandes</div>
                {donnees.demandesPersonnes.map((d) => {
                  const badge = badgeDemande(d.statut);
                  return (
                    <div key={d.id} className="flex justify-between items-start gap-2 text-sm">
                      <div>
                        <div className="font-semibold">
                          {d.nom} {d.prenom}
                        </div>
                        <div className="text-xs text-[var(--color-text-muted)]">
                          Envoyée le {new Date(d.creeLe).toLocaleDateString("fr-FR")}
                        </div>
                        {d.statut === "Refusee" && d.motifRefus && (
                          <div className="text-xs text-[var(--color-danger)] mt-0.5">Motif : {d.motifRefus}</div>
                        )}
                      </div>
                      <Badge statut={badge.statut}>{badge.libelle}</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
            <h2 className="text-base font-extrabold m-0 mb-3">Mes coordonnées</h2>
            <dl className="m-0 flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-muted)]">Téléphone</dt>
                <dd className="m-0 font-semibold">{compte.telephone ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-muted)]">E-mail</dt>
                <dd className="m-0 font-semibold">{compte.email ?? "—"}</dd>
              </div>
            </dl>
            <p className="mt-3.5 mb-0 text-xs text-[var(--color-text-muted)]">
              Une coordonnée a changé ? Contactez le trésorier de l'association pour la mettre à jour.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
