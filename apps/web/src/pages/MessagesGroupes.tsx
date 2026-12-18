import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import type { Utilisateur } from "../hooks/useSession";

interface PieceJointeEnvoyee {
  chemin: string;
  nomFichier: string;
  typeMime: string;
  tailleOctets: number;
}

async function uploaderPieceJointe(fichier: File): Promise<PieceJointeEnvoyee> {
  const corps = new FormData();
  corps.set("fichier", fichier);
  const reponse = await fetch("/api/annonces/piece-jointe", { method: "POST", credentials: "include", body: corps });
  const retour = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new ApiError(reponse.status, typeof retour.erreur === "string" ? retour.erreur : "Erreur d'envoi du fichier.");
  return retour as PieceJointeEnvoyee;
}

function formaterTaille(octets: number): string {
  return octets < 1024 * 1024 ? `${Math.round(octets / 1024)} Ko` : `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
}

type TypeFiltre = "Tous" | "Formule" | "Pays" | "NiveauPaiement" | "Manuel";

interface Suggestion {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
}

interface Apercu {
  nbDestinataires: number;
  nbExclusEmail: number;
  resume: string;
  exemples: string[];
}

interface LigneAnnonce {
  id: number;
  titre: string;
  canalEmail: boolean;
  canalApp: boolean;
  filtreResume: string | null;
  nbDestinataires: number;
  nbExclus: number;
  pieceJointeNomFichier: string | null;
  creeLe: string;
  creeParNom: string | null;
}

export function MessagesGroupes({ utilisateur }: { utilisateur: Utilisateur }) {
  const peutEnvoyer = utilisateur.role === "Administrateur" || utilisateur.role === "Secretaire";

  const [titre, setTitre] = useState("");
  const [message, setMessage] = useState("");
  const [canalEmail, setCanalEmail] = useState(true);
  const [canalApp, setCanalApp] = useState(true);
  const [pieceJointe, setPieceJointe] = useState<File | null>(null);
  const [typeFiltre, setTypeFiltre] = useState<TypeFiltre>("Tous");
  const [formule, setFormule] = useState<"Famille" | "Individuel">("Famille");
  const [pays, setPays] = useState("");
  const [niveauPaiement, setNiveauPaiement] = useState<"a_jour" | "retard">("retard");
  const [rechercheCompte, setRechercheCompte] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selectionManuelle, setSelectionManuelle] = useState<Suggestion[]>([]);

  const [apercu, setApercu] = useState<Apercu | null>(null);
  const [apercuEnCours, setApercuEnCours] = useState(false);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [confirmationOuverte, setConfirmationOuverte] = useState(false);
  const [resultat, setResultat] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const [journal, setJournal] = useState<LigneAnnonce[] | null>(null);

  function chargerJournal() {
    api<{ resultats: LigneAnnonce[] }>("/annonces")
      .then((d) => setJournal(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(chargerJournal, []);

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

  function construireFiltre() {
    if (typeFiltre === "Formule") return { type: "Formule", valeur: formule };
    if (typeFiltre === "Pays") return { type: "Pays", valeur: pays.trim() };
    if (typeFiltre === "NiveauPaiement") return { type: "NiveauPaiement", valeur: niveauPaiement };
    if (typeFiltre === "Manuel") return { type: "Manuel", numeros: selectionManuelle.map((s) => s.numero) };
    return { type: "Tous" };
  }

  async function previsualiser() {
    setApercuEnCours(true);
    setErreur(null);
    setApercu(null);
    try {
      const reponse = await api<Apercu>("/annonces/previsualiser", {
        method: "POST",
        body: JSON.stringify({ filtre: construireFiltre(), canalEmail }),
      });
      setApercu(reponse);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la prévisualisation.");
    } finally {
      setApercuEnCours(false);
    }
  }

  async function envoyer() {
    setEnvoiEnCours(true);
    setErreur(null);
    try {
      const piece = pieceJointe ? await uploaderPieceJointe(pieceJointe) : null;
      const reponse = await api<{ nbDestinataires: number; nbExclus: number; nbEnvoyesEmail: number; nbEnvoyesApp: number }>("/annonces", {
        method: "POST",
        body: JSON.stringify({
          titre,
          message,
          canalEmail,
          canalApp,
          filtre: construireFiltre(),
          ...(piece
            ? { pieceJointeCheminR2: piece.chemin, pieceJointeNomFichier: piece.nomFichier, pieceJointeTypeMime: piece.typeMime, pieceJointeTailleOctets: piece.tailleOctets }
            : {}),
        }),
      });
      const segments: string[] = [];
      if (canalEmail) segments.push(`${reponse.nbEnvoyesEmail} e-mail(s) envoyé(s)${reponse.nbExclus > 0 ? `, ${reponse.nbExclus} exclu(s)` : ""}`);
      if (canalApp) segments.push(`${reponse.nbEnvoyesApp} entrée(s) « dans l'app »`);
      setResultat(`Message envoyé à ${reponse.nbDestinataires} compte(s) — ${segments.join(" · ")}.`);
      setTitre("");
      setMessage("");
      setPieceJointe(null);
      setApercu(null);
      setSelectionManuelle([]);
      setConfirmationOuverte(false);
      chargerJournal();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de l'envoi.");
      setConfirmationOuverte(false);
    } finally {
      setEnvoiEnCours(false);
    }
  }

  const pretAEnvoyer = titre.trim().length > 0 && message.trim().length > 0 && (canalEmail || canalApp);

  return (
    <div className="max-w-3xl flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-extrabold m-0">Messages groupés</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[560px]">
          Annonces envoyées aux comptes adhérents par e-mail et/ou dans leur espace personnel (cloche de notifications).
          Message simulé dans la console tant qu'aucun fournisseur d'e-mail réel n'est activé.
        </p>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}
      {resultat && (
        <div className="bg-[var(--color-success-bg)] border border-[var(--color-success)] text-[var(--color-success)] rounded-xl px-4 py-3.5 text-sm font-semibold flex justify-between items-center gap-3">
          <span>✓ {resultat}</span>
          <button onClick={() => setResultat(null)} className="bg-transparent border-none text-[var(--color-success)] font-bold cursor-pointer">
            Fermer
          </button>
        </div>
      )}

      {!peutEnvoyer && (
        <div className="bg-[var(--color-surface-2)] rounded-xl px-4 py-3 text-sm text-[var(--color-text-muted)]">
          Votre rôle permet de consulter le journal des messages envoyés, mais pas d'en composer de nouveaux.
        </div>
      )}

      {peutEnvoyer && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-4">
          <h2 className="text-base font-extrabold m-0">Nouveau message</h2>

          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Titre
            <input
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Ex. Assemblée générale du 15 mars"
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Message
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y"
            />
          </label>

          <div>
            <div className="text-sm font-semibold mb-2">Pièce jointe (facultatif)</div>
            {pieceJointe ? (
              <div className="flex items-center gap-2.5 bg-[var(--color-surface-2)] rounded-lg px-3 py-2 text-sm w-fit">
                <span>📎 {pieceJointe.name}</span>
                <span className="text-[var(--color-text-muted)]">({formaterTaille(pieceJointe.size)})</span>
                <button
                  onClick={() => setPieceJointe(null)}
                  className="bg-transparent border-none cursor-pointer text-[var(--color-text-muted)] font-bold"
                >
                  ✕
                </button>
              </div>
            ) : (
              <label className="text-sm font-bold text-[var(--color-primary)] cursor-pointer">
                + Joindre un fichier
                <input type="file" className="hidden" onChange={(e) => setPieceJointe(e.target.files?.[0] ?? null)} />
              </label>
            )}
          </div>

          <div>
            <div className="text-sm font-semibold mb-2">Canaux</div>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input type="checkbox" checked={canalEmail} onChange={(e) => setCanalEmail(e.target.checked)} className="w-4 h-4" />
                E-mail
              </label>
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input type="checkbox" checked={canalApp} onChange={(e) => setCanalApp(e.target.checked)} className="w-4 h-4" />
                Dans l'app (cloche de l'espace adhérent)
              </label>
            </div>
          </div>

          <div>
            <div className="text-sm font-semibold mb-2">Audience</div>
            <select
              value={typeFiltre}
              onChange={(e) => {
                setTypeFiltre(e.target.value as TypeFiltre);
                setApercu(null);
              }}
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm w-full max-w-xs"
            >
              <option value="Tous">Tous les comptes actifs</option>
              <option value="Formule">Par formule</option>
              <option value="Pays">Par pays du titulaire</option>
              <option value="NiveauPaiement">Par statut de paiement</option>
              <option value="Manuel">Sélection manuelle</option>
            </select>

            {typeFiltre === "Formule" && (
              <div className="flex gap-2 mt-2.5">
                {(["Famille", "Individuel"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => {
                      setFormule(f);
                      setApercu(null);
                    }}
                    className={`rounded-lg border px-3.5 py-1.5 text-sm font-bold ${formule === f ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}

            {typeFiltre === "Pays" && (
              <input
                value={pays}
                onChange={(e) => {
                  setPays(e.target.value);
                  setApercu(null);
                }}
                placeholder="Pays du titulaire, ex. France"
                className="mt-2.5 px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm w-full max-w-xs"
              />
            )}

            {typeFiltre === "NiveauPaiement" && (
              <div className="flex gap-2 mt-2.5">
                {(
                  [
                    { cle: "retard", libelle: "En retard" },
                    { cle: "a_jour", libelle: "À jour" },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.cle}
                    onClick={() => {
                      setNiveauPaiement(o.cle);
                      setApercu(null);
                    }}
                    className={`rounded-lg border px-3.5 py-1.5 text-sm font-bold ${niveauPaiement === o.cle ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}
                  >
                    {o.libelle}
                  </button>
                ))}
              </div>
            )}

            {typeFiltre === "Manuel" && (
              <div className="mt-2.5 flex flex-col gap-2">
                <div className="relative max-w-sm">
                  <input
                    value={rechercheCompte}
                    onChange={(e) => setRechercheCompte(e.target.value)}
                    placeholder="N° de compte ou nom…"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
                  />
                  {suggestions.length > 0 && (
                    <div className="absolute top-[42px] left-0 right-0 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg shadow-lg z-10 overflow-hidden">
                      {suggestions.map((s) => (
                        <button
                          key={s.numero}
                          onClick={() => {
                            if (!selectionManuelle.some((sel) => sel.numero === s.numero)) setSelectionManuelle((prev) => [...prev, s]);
                            setRechercheCompte("");
                            setSuggestions([]);
                            setApercu(null);
                          }}
                          className="block w-full text-left bg-transparent border-none border-b border-[var(--color-border)] px-3 py-2 cursor-pointer text-sm"
                        >
                          <span className="font-mono text-[var(--color-text-muted)]">{s.numero}</span> — {s.nomPayeur} {s.prenomsPayeur}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {selectionManuelle.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectionManuelle.map((s) => (
                      <span key={s.numero} className="bg-[var(--color-surface-2)] rounded-full px-3 py-1 text-xs font-semibold flex items-center gap-1.5">
                        {s.nomPayeur} {s.prenomsPayeur}
                        <button
                          onClick={() => {
                            setSelectionManuelle((prev) => prev.filter((sel) => sel.numero !== s.numero));
                            setApercu(null);
                          }}
                          className="bg-transparent border-none cursor-pointer text-[var(--color-text-muted)] font-bold"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Button variante="secondaire" onClick={previsualiser} disabled={apercuEnCours || (typeFiltre === "Manuel" && selectionManuelle.length === 0)}>
              {apercuEnCours ? "…" : "Prévisualiser les destinataires"}
            </Button>
            {apercu && (
              <span className="text-sm text-[var(--color-text-muted)]">
                <strong className="text-[var(--color-text)]">{apercu.nbDestinataires}</strong> destinataire(s)
                {canalEmail && apercu.nbExclusEmail > 0 && <> · {apercu.nbExclusEmail} exclu(s) de l'e-mail (consentement ou contact manquant)</>}
                {apercu.exemples.length > 0 && <> — ex. {apercu.exemples.join(", ")}</>}
              </span>
            )}
          </div>

          <div className="flex justify-end border-t border-[var(--color-border)] pt-3.5">
            {!confirmationOuverte ? (
              <Button onClick={() => setConfirmationOuverte(true)} disabled={!pretAEnvoyer}>
                Envoyer
              </Button>
            ) : (
              <div className="flex items-center gap-2.5">
                <span className="text-sm font-semibold">Confirmer l'envoi ?</span>
                <Button variante="secondaire" onClick={() => setConfirmationOuverte(false)} disabled={envoiEnCours}>
                  Annuler
                </Button>
                <Button onClick={envoyer} disabled={envoiEnCours}>
                  {envoiEnCours ? "Envoi…" : "Oui, envoyer"}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-[var(--color-border)]">
          <h2 className="text-base font-extrabold m-0">Journal des messages envoyés</h2>
        </div>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Date</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Titre</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Audience</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Canaux</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Destinataires</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Pièce jointe</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]"></th>
            </tr>
          </thead>
          <tbody>
            {journal?.map((a) => (
              <tr key={a.id}>
                <td className="py-2 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                  {new Date(a.creeLe).toLocaleDateString("fr-FR")}
                </td>
                <td className="py-2 px-3 border-b border-[var(--color-border)] font-semibold">{a.titre}</td>
                <td className="py-2 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">{a.filtreResume}</td>
                <td className="py-2 px-3 border-b border-[var(--color-border)]">
                  <div className="flex gap-1.5">
                    {a.canalEmail && <Badge statut="neutre">E-mail</Badge>}
                    {a.canalApp && <Badge statut="neutre">Dans l'app</Badge>}
                  </div>
                </td>
                <td className="py-2 px-3 border-b border-[var(--color-border)]">
                  {a.nbDestinataires}
                  {a.nbExclus > 0 && <span className="text-[var(--color-text-muted)]"> ({a.nbExclus} exclu(s))</span>}
                </td>
                <td className="py-2 px-3 border-b border-[var(--color-border)]">
                  {a.pieceJointeNomFichier && (
                    <a href={`/api/annonces/${a.id}/piece-jointe`} target="_blank" rel="noopener noreferrer" className="font-bold text-[var(--color-primary)] no-underline">
                      📎 {a.pieceJointeNomFichier}
                    </a>
                  )}
                </td>
                <td className="py-2 px-3 border-b border-[var(--color-border)] text-right">
                  <Link to={`/messages-groupes/${a.id}`} className="font-bold text-[var(--color-primary)] text-xs no-underline">
                    Détail →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {journal && journal.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucun message envoyé.</div>}
        {!journal && !erreur && <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Chargement…</div>}
      </div>
    </div>
  );
}
