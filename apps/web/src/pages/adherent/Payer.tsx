import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../../lib/api";
import { Carte, EnTeteRetour, GrosBouton, GrosLien, Pastille } from "./EspaceAdherent";
import { decrirePeriode, euros, Icone, moisEnRetard, moisPlus, useAdherent } from "./donnees";

type Etape = 1 | 2 | 3;
type Moyen = "Virement" | "Wero";

/**
 * Payer en trois écrans : Combien (nombre de mois), Comment (virement ou
 * Wero, l'IBAN à copier, « J'ai payé »), Fini. Même appel serveur qu'avant :
 * POST /membre/paiements/declarer — le trésorier vérifie puis valide.
 */
export function Payer() {
  const { donnees, recharger, demanderConfirmation } = useAdherent();
  const [etape, setEtape] = useState<Etape>(1);
  const [moisDepart, setMoisDepart] = useState<string | null>(null);
  const [tarif, setTarif] = useState(0);
  const [nbMois, setNbMois] = useState(1);
  const [moyen, setMoyen] = useState<Moyen>("Virement");
  const [reference, setReference] = useState("");
  const [copie, setCopie] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const retard = donnees ? moisEnRetard(donnees) : [];

  async function chargerProposition() {
    try {
      const p = await api<{ moisDepart: string; tarif: number }>("/membre/paiements/prochain-mois");
      setMoisDepart(p.moisDepart);
      setTarif(p.tarif);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de chargement.");
    }
  }

  useEffect(() => {
    chargerProposition();
  }, []);

  // Choix par défaut : exactement les mois en retard (« Pour être à jour »), sinon 1 mois.
  useEffect(() => {
    setNbMois(retard.length > 0 ? Math.min(36, retard.length) : 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donnees?.detail.moisRetard]);

  const moisChoisis = useMemo(() => {
    if (!moisDepart) return [];
    return Array.from({ length: nbMois }, (_, i) => moisPlus(moisDepart, i));
  }, [moisDepart, nbMois]);

  const total = tarif * moisChoisis.length;

  if (!donnees) return null;
  const { compte, coordonneesPaiement } = donnees;

  if (compte.statut !== "Actif") {
    return (
      <>
        <EnTeteRetour titre="Payer ma cotisation" />
        <Carte>
          <p className="m-0 text-sm">Ce compte est fermé ({compte.statut}) : aucun paiement n'est possible depuis l'application.</p>
          <GrosLien to="/espace-adherent/moi" variante="tel" icone="telephone">
            Appeler le secrétariat
          </GrosLien>
        </Carte>
      </>
    );
  }

  async function copier(texte: string, cle: string) {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(cle);
      setTimeout(() => setCopie(null), 2000);
    } catch {
      // Presse-papiers indisponible : non bloquant.
    }
  }

  function envoyer() {
    demanderConfirmation(`Confirmer : vous avez payé ${euros(total)} par ${moyen.toLowerCase()} pour ${decrirePeriode(moisChoisis)} ?`, async () => {
      setEnCours(true);
      setErreur(null);
      try {
        await api("/membre/paiements/declarer", {
          method: "POST",
          body: JSON.stringify({
            mois: moisChoisis.map((m) => m.slice(0, 7)),
            mode: moyen,
            telephone: compte.telephone ?? undefined,
            reference: reference.trim() || undefined,
          }),
        });
        setEtape(3);
        await recharger();
      } catch (e) {
        setErreur(e instanceof ApiError ? e.message : "Une erreur est survenue.");
      } finally {
        setEnCours(false);
      }
    });
  }

  // Choix tout faits : « Pour être à jour » (les mois en retard), puis 6 mois et 1 an.
  const choix: Array<{ n: number; titre: string; sous: string; vedette?: boolean }> = [];
  if (retard.length > 0) {
    choix.push({ n: Math.min(36, retard.length), titre: retard.length === 1 ? "1 mois" : `${retard.length} mois`, sous: decrirePeriode(retard).replace(/^\d+ mois : /, ""), vedette: true });
  } else if (moisDepart) {
    choix.push({ n: 1, titre: "1 mois", sous: decrirePeriode([moisDepart]), vedette: true });
  }
  for (const n of [6, 12]) {
    if (!choix.some((c) => c.n === n) && moisDepart) {
      choix.push({ n, titre: n === 12 ? "1 an" : `${n} mois`, sous: `jusqu'à ${decrirePeriode([moisPlus(moisDepart, n - 1)])}` });
    }
  }

  return (
    <>
      <EnTeteRetour titre="Payer ma cotisation" onRetour={etape === 2 ? () => setEtape(1) : undefined} />
      <Etapes etape={etape} />

      {etape === 1 && (
        <>
          <h2 className="m-0 text-lg font-extrabold leading-tight">Combien de mois voulez-vous payer ?</h2>
          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              aria-label="Un mois de moins"
              onClick={() => setNbMois((n) => Math.max(1, n - 1))}
              className="w-12 h-12 rounded-full border-2 border-[var(--ea-vert)] bg-white text-[var(--ea-vert)] text-2xl font-extrabold cursor-pointer"
            >
              −
            </button>
            <div className="min-w-[4rem] text-center leading-none">
              <div className="text-3xl font-extrabold tabular-nums">{nbMois}</div>
              <div className="text-xs font-bold text-[var(--ea-encre-2)] mt-1">mois</div>
            </div>
            <button
              type="button"
              aria-label="Un mois de plus"
              onClick={() => setNbMois((n) => Math.min(36, n + 1))}
              className="w-12 h-12 rounded-full border-2 border-[var(--ea-vert)] bg-white text-[var(--ea-vert)] text-2xl font-extrabold cursor-pointer"
            >
              +
            </button>
          </div>

          <Carte className="gap-2">
            {choix.map((c) => {
              const actif = nbMois === c.n;
              return (
                <button
                  key={c.n}
                  type="button"
                  onClick={() => setNbMois(c.n)}
                  className={`relative flex items-center gap-3 rounded-xl border-2 px-3 py-3 text-left cursor-pointer ${
                    actif ? "border-[var(--ea-vert)] bg-[var(--ea-vert-pale)]" : "border-[var(--ea-ligne-2)] bg-[#FBFCFA]"
                  }`}
                >
                  {c.vedette && <span className="absolute -top-2.5 right-3 rounded-full bg-[var(--ea-or)] text-[#3F2E07] text-[10px] font-extrabold px-2 py-0.5">{retard.length > 0 ? "Pour être à jour" : "Prochain mois"}</span>}
                  <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-none ${actif ? "border-[var(--ea-vert)] bg-[var(--ea-vert)]" : "border-[var(--ea-ligne)] bg-white"}`}>
                    {actif && <span className="w-2 h-2 rounded-full bg-white" />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-base font-extrabold">{c.titre}</span>
                    <span className="block text-xs text-[var(--ea-encre-2)]">{c.sous}</span>
                  </span>
                  <span className="text-lg font-extrabold text-[var(--ea-vert)] tabular-nums">{euros(tarif * c.n)}</span>
                </button>
              );
            })}
          </Carte>

          {moisChoisis.length > 0 && (
            <div className="flex items-center gap-3 rounded-xl border-2 border-[#A6C2B0] bg-[var(--ea-vert-pale)] px-3 py-3">
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-extrabold">Vous allez payer {euros(total)}</div>
                <div className="text-xs text-[var(--ea-encre-2)]">pour {decrirePeriode(moisChoisis)}</div>
              </div>
              <div className="text-xl font-extrabold text-[var(--ea-vert)] tabular-nums">{euros(total)}</div>
            </div>
          )}
          <p className="m-0 text-xs text-[var(--ea-encre-2)] flex gap-2 items-start">
            <Icone nom="info" className="w-4 h-4 text-[var(--ea-vert)] mt-0.5 flex-none" />
            <span>
              Votre cotisation est de <b>{euros(tarif)} par mois</b>. Vous pouvez payer jusqu'à 3 ans d'avance.
            </span>
          </p>
          {erreur && <div className="text-sm font-bold text-[var(--ea-rouge)]">{erreur}</div>}
          <div className="h-16" aria-hidden="true" />
          <BarreBas libelle={`${nbMois} mois`} montant={euros(total)}>
            <GrosBouton variante="primaire" onClick={() => setEtape(2)} disabled={moisChoisis.length === 0}>
              Continuer ›
            </GrosBouton>
          </BarreBas>
        </>
      )}

      {etape === 2 && (
        <>
          <h2 className="m-0 text-lg font-extrabold leading-tight">Comment payez-vous les {euros(total)} ?</h2>
          <div className="grid grid-cols-2 gap-3">
            {(["Virement", "Wero"] as const).map((m) => {
              const actif = moyen === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMoyen(m)}
                  className={`relative flex flex-col items-center gap-1.5 rounded-xl border-2 px-2 py-4 text-center cursor-pointer ${
                    actif ? "border-[var(--ea-vert)] bg-[var(--ea-vert-pale)]" : "border-[var(--ea-ligne-2)] bg-white"
                  }`}
                >
                  {actif && (
                    <span className="absolute -top-2 -right-1.5 w-6 h-6 rounded-full bg-[var(--ea-vert)] text-white flex items-center justify-center border-2 border-white">
                      <Icone nom="coche" className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <span className={`w-11 h-11 rounded-lg flex items-center justify-center ${m === "Wero" ? "bg-[#E8F4FF] text-[#0A7CC2]" : "bg-[var(--ea-bleu-pale)] text-[var(--ea-bleu)]"}`}>
                    <Icone nom={m === "Wero" ? "mobile" : "banque"} className="w-6 h-6" />
                  </span>
                  <span className="text-base font-extrabold">{m}</span>
                  <span className="text-xs text-[var(--ea-encre-2)]">{m === "Wero" ? "avec mon téléphone" : "depuis ma banque"}</span>
                </button>
              );
            })}
          </div>

          <Carte>
            <h3 className="m-0 text-[15px] font-extrabold">{moyen === "Virement" ? "Faites le virement avec ces informations" : "Envoyez l'argent avec Wero"}</h3>
            {moyen === "Virement" ? (
              <>
                <ChampCopie libelle="IBAN d'ASOFASO" valeur={coordonneesPaiement.iban} cle="iban" copie={copie} onCopier={copier} />
                {coordonneesPaiement.titulaireCompte && <ChampCopie libelle="Nom du compte" valeur={coordonneesPaiement.titulaireCompte} cle="titulaire" copie={copie} onCopier={copier} />}
                <ChampCopie libelle="À écrire dans le motif du virement" valeur={`${compte.numero} ${compte.nomPayeur}`} cle="motif" copie={copie} onCopier={copier} />
              </>
            ) : (
              <>
                <ChampCopie libelle="Numéro Wero d'ASOFASO" valeur={coordonneesPaiement.numeroWero} cle="wero" copie={copie} onCopier={copier} />
                <ChampCopie libelle="À écrire dans le message" valeur={`${compte.numero} ${compte.nomPayeur}`} cle="motif" copie={copie} onCopier={copier} />
              </>
            )}
            <ol className="m-0 p-0 list-none flex flex-col gap-2 text-sm">
              {[
                moyen === "Virement" ? "Ouvrez l'application de votre banque." : "Ouvrez Wero dans l'application de votre banque.",
                <>
                  Envoyez <b>{euros(total)}</b> à ASOFASO.
                </>,
                <>
                  Revenez ici et touchez <b>« J'ai payé »</b>.
                </>,
              ].map((texte, i) => (
                <li key={i} className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[var(--ea-vert)] text-white text-xs font-extrabold flex items-center justify-center flex-none">{i + 1}</span>
                  <span>{texte}</span>
                </li>
              ))}
            </ol>
            <label className="flex flex-col gap-1 text-xs font-bold text-[var(--ea-encre-2)]">
              Référence du paiement (facultatif)
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="ex. le numéro donné par votre banque"
                className="text-[15px] font-semibold text-[var(--ea-encre)] px-3 py-2.5 rounded-xl border-2 border-[var(--ea-ligne)] bg-white"
              />
            </label>
          </Carte>
          <p className="m-0 text-xs text-[var(--ea-encre-2)] flex gap-2 items-start">
            <Icone nom="bouclier" className="w-4 h-4 text-[var(--ea-vert)] mt-0.5 flex-none" />
            <span>Le trésorier vérifie puis vous envoie le reçu dans l'application.</span>
          </p>
          {erreur && <div className="text-sm font-bold text-[var(--ea-rouge)]">{erreur}</div>}
          <div className="h-16" aria-hidden="true" />
          <BarreBas libelle={`${moyen} · ${nbMois} mois`} montant={euros(total)}>
            <GrosBouton variante="primaire" icone="coche" onClick={envoyer} disabled={enCours || moisChoisis.length === 0}>
              {enCours ? "Envoi…" : "J'ai payé"}
            </GrosBouton>
          </BarreBas>
        </>
      )}

      {etape === 3 && (
        <>
          <div className="flex flex-col items-center text-center gap-2 pt-4">
            <span className="w-20 h-20 rounded-full bg-[var(--ea-vert-pale)] border-2 border-[#B9CFC0] text-[var(--ea-vert)] flex items-center justify-center">
              <Icone nom="coche" className="w-10 h-10" />
            </span>
            <h2 className="m-0 text-xl font-extrabold">Merci {donnees.compte.prenomsPayeur.split(/\s+/)[0]} !</h2>
            <p className="m-0 text-sm text-[var(--ea-encre-2)]">
              Votre paiement de <b>{euros(total)}</b> est envoyé au trésorier.
            </p>
          </div>
          <Carte>
            <h3 className="m-0 text-[15px] font-extrabold">Et maintenant ?</h3>
            <ol className="m-0 p-0 list-none flex flex-col gap-2 text-sm">
              {[
                "Le trésorier vérifie le paiement (quelques jours).",
                <>
                  Vous recevez un message : <b>« Paiement validé »</b>.
                </>,
                <>
                  Votre reçu apparaît dans <b>Mes paiements</b>.
                </>,
              ].map((texte, i) => (
                <li key={i} className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[var(--ea-vert)] text-white text-xs font-extrabold flex items-center justify-center flex-none">{i + 1}</span>
                  <span>{texte}</span>
                </li>
              ))}
            </ol>
          </Carte>
          <div className="flex items-center gap-3 rounded-xl border-2 border-[#A6C2B0] bg-[var(--ea-vert-pale)] px-3 py-3">
            <div className="flex-1 min-w-0">
              <div className="text-[15px] font-extrabold">En attente de vérification</div>
              <div className="text-xs text-[var(--ea-encre-2)]">{decrirePeriode(moisChoisis)}</div>
            </div>
            <Pastille ton="att" icone="horloge">
              En attente
            </Pastille>
          </div>
          <GrosLien to="/espace-adherent" variante="primaire">
            Retour à l'accueil
          </GrosLien>
          <GrosLien to="/espace-adherent/paiements" variante="secondaire">
            Voir mes paiements
          </GrosLien>
        </>
      )}
    </>
  );
}

function Etapes({ etape }: { etape: Etape }) {
  const libelles = ["Combien", "Comment", "Fini"];
  return (
    <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ea-encre-3)]">
      {libelles.map((l, i) => {
        const n = (i + 1) as Etape;
        const fait = n < etape;
        const actif = n === etape;
        return (
          <span key={l} className={`flex items-center gap-1.5 ${actif ? "text-[var(--ea-vert)]" : ""}`}>
            {i > 0 && <span className="w-4 h-[1.5px] bg-[var(--ea-ligne)]" aria-hidden="true" />}
            <span
              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] ${
                actif ? "bg-[var(--ea-vert)] border-[var(--ea-vert)] text-white" : fait ? "bg-[var(--ea-vert-pale)] border-[#B9CFC0] text-[var(--ea-vert)]" : "bg-white border-[var(--ea-ligne)]"
              }`}
            >
              {fait ? "✓" : n}
            </span>
            {l}
          </span>
        );
      })}
    </div>
  );
}

function ChampCopie({ libelle, valeur, cle, copie, onCopier }: { libelle: string; valeur: string | null; cle: string; copie: string | null; onCopier: (texte: string, cle: string) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-bold text-[var(--ea-encre-2)]">{libelle}</span>
      <div className="flex items-center gap-2 rounded-xl border-2 border-[var(--ea-ligne)] bg-white px-3 py-2.5">
        <b className="flex-1 text-[15px] font-bold tracking-wide break-all">{valeur ?? "—"}</b>
        {valeur && (
          <button
            type="button"
            onClick={() => onCopier(valeur, cle)}
            className="flex-none flex items-center gap-1 rounded-lg border-2 border-[var(--ea-vert)] bg-[var(--ea-vert-pale)] text-[var(--ea-vert)] text-xs font-extrabold px-2.5 py-1.5 cursor-pointer"
          >
            <Icone nom={copie === cle ? "coche" : "copier"} className="w-3.5 h-3.5" />
            {copie === cle ? "Copié" : "Copier"}
          </button>
        )}
      </div>
    </div>
  );
}

/** Total toujours visible au-dessus de la barre d'onglets, avec le bouton d'action. */
function BarreBas({ libelle, montant, children }: { libelle: string; montant: string; children: React.ReactNode }) {
  return (
    <div className="fixed left-0 right-0 bottom-[68px] z-20 bg-white/97 border-t border-[var(--ea-ligne)] shadow-[0_-8px_20px_-14px_rgba(22,36,29,0.45)]">
      <div className="max-w-xl mx-auto flex items-center gap-3 px-4 py-2.5">
        <div className="flex-1 min-w-0 leading-tight">
          <div className="text-xs text-[var(--ea-encre-2)]">{libelle}</div>
          <div className="text-xl font-extrabold text-[var(--ea-vert)] tabular-nums">{montant}</div>
        </div>
        {children}
      </div>
    </div>
  );
}
