import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useNotificationsMembre } from "../../hooks/useNotificationsMembre";
import { ApiError } from "../../lib/api";
import { Carte, GrosBouton, GrosLien, TitreSection } from "./EspaceAdherent";
import { dateFr, decrirePeriode, dernierMoisPaye, euros, Icone, libelleMois, moisEnRetard, moisPlus, useAdherent } from "./donnees";
import { envoyerDocument, papiersAEnvoyer } from "./Papiers";

export function Accueil() {
  const { donnees, recharger, demanderConfirmation } = useAdherent();
  const { nonLues } = useNotificationsMembre(true);
  if (!donnees) return null;

  const { compte, detail } = donnees;
  const estClos = compte.statut !== "Actif";
  const enRetard = !estClos && detail.resteTotal > 0;
  const retard = moisEnRetard(donnees);
  const dernierPaye = dernierMoisPaye(donnees);
  const prochainMois = dernierPaye ? moisPlus(dernierPaye, 1) : compte.debutCotisation;
  const aEnvoyer = papiersAEnvoyer(donnees.demandesDocuments);
  const assemblee = donnees.assembleesAVenir[0];

  return (
    <>
      {/* Carte d'état : une seule phrase, une couleur, une icône. */}
      {estClos ? (
        <div className="relative rounded-2xl p-4 flex flex-col gap-3 text-white shadow-[0_14px_28px_-14px_rgba(22,36,29,0.7)] bg-gradient-to-br from-[#4b5550] to-[#6b7570]">
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center flex-none">
              <Icone nom="info" className="w-7 h-7" />
            </span>
            <div>
              <h2 className="m-0 text-lg font-extrabold leading-tight">Compte fermé</h2>
              <p className="m-0 text-sm opacity-90">
                {compte.statut}
                {compte.finCotisation ? ` depuis ${libelleMois(compte.finCotisation)}` : ""}
              </p>
            </div>
          </div>
          {detail.resteTotal > 0 && <p className="m-0 text-sm opacity-90">Il reste {euros(detail.resteTotal)} à régler.</p>}
          <p className="m-0 text-sm opacity-90">Pour toute question, appelez le secrétariat depuis l'onglet « Moi ».</p>
        </div>
      ) : enRetard ? (
        <div className="relative rounded-2xl p-4 flex flex-col gap-3 text-white shadow-[0_14px_28px_-14px_rgba(22,36,29,0.7)] bg-gradient-to-br from-[#8E3A12] to-[#C8701A]">
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center flex-none">
              <Icone nom="alerte" className="w-7 h-7" />
            </span>
            <div>
              <h2 className="m-0 text-lg font-extrabold leading-tight">Il vous reste à payer</h2>
              <p className="m-0 text-sm opacity-90">
                {retard.length > 0 ? decrirePeriode(retard) : detail.resteAdhesion > 0 ? "Frais d'adhésion" : "Cotisation en retard"}
              </p>
            </div>
          </div>
          <div className="text-4xl font-extrabold leading-none tracking-tight tabular-nums">{euros(detail.resteTotal)}</div>
          <GrosLien to="/espace-adherent/payer" variante="blanc" icone="carte">
            Payer maintenant
          </GrosLien>
        </div>
      ) : (
        <div className="relative rounded-2xl p-4 flex flex-col gap-3 text-white shadow-[0_14px_28px_-14px_rgba(22,36,29,0.7)] bg-gradient-to-br from-[#0E4430] to-[#1B7A58]">
          <div className="flex items-center gap-3">
            <span className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center flex-none">
              <Icone nom="coche" className="w-7 h-7" />
            </span>
            <div>
              <h2 className="m-0 text-lg font-extrabold leading-tight">Vous êtes à jour</h2>
              {dernierPaye && <p className="m-0 text-sm opacity-90">Payé jusqu'à {libelleMois(dernierPaye)}</p>}
            </div>
          </div>
          <p className="m-0 text-sm opacity-90">
            Prochain paiement : <b>{libelleMois(prochainMois)} · {euros(detail.tarif)}</b>
          </p>
          <GrosLien to="/espace-adherent/payer" variante="blanc" icone="carte">
            Payer en avance
          </GrosLien>
        </div>
      )}

      {/* Papier(s) demandé(s) par le secrétariat */}
      {aEnvoyer.length === 1 && aEnvoyer[0] && <CartePapierSeul id={aEnvoyer[0].id} libelle={aEnvoyer[0].libelle} note={aEnvoyer[0].note} refuse={aEnvoyer[0].statut === "Refusee"} motif={aEnvoyer[0].motifRefus} date={aEnvoyer[0].demandeLe} onEnvoyer={async (fichier) => {
        await envoyerDocument(aEnvoyer[0]!.id, fichier);
        await recharger();
      }} demander={demanderConfirmation} />}
      {aEnvoyer.length > 1 && (
        <Carte variante="or">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-[var(--ea-or)] text-[#3F2E07] flex items-center justify-center flex-none">
              <Icone nom="document" className="w-5 h-5" />
            </span>
            <h2 className="m-0 flex-1 text-[15px] font-extrabold text-[var(--ea-or-encre)] leading-tight">Le secrétariat vous demande {aEnvoyer.length} papiers</h2>
          </div>
          <GrosLien to="/espace-adherent/papiers" variante="or" icone="document">
            Voir les papiers
          </GrosLien>
        </Carte>
      )}

      <TitreSection>Que voulez-vous faire ?</TitreSection>
      <div className="grid grid-cols-2 gap-3">
        <Tuile to="/espace-adherent/payer" icone="carte" titre="Payer" sous="ma cotisation" />
        <Tuile to="/espace-adherent/paiements" icone="calendrierOk" titre="Mes paiements" sous="et mes reçus" />
        <Tuile
          to="/espace-adherent/messages"
          icone="message"
          titre="Messages"
          sous={nonLues > 0 ? `${nonLues} nouveau${nonLues > 1 ? "x" : ""}` : "Tout est lu"}
          badge={nonLues}
          brille={nonLues > 0}
        />
        <Tuile
          to="/espace-adherent/famille"
          icone="famille"
          titre={compte.formule === "Famille" ? "Ma famille" : "Mon compte"}
          sous={`${donnees.personnes.length} personne${donnees.personnes.length > 1 ? "s" : ""}`}
          or
        />
      </div>

      {/* Prochaine réunion : la seule carte qui brille (hors messages). */}
      {assemblee && (
        <div className="ea-brille rounded-2xl border-2 p-4 flex flex-col gap-3 bg-white">
          <span className="ea-ruban">À venir</span>
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl bg-[var(--ea-or)] text-[#3F2E07] flex items-center justify-center flex-none shadow-[0_6px_14px_-6px_rgba(201,164,92,0.9)]">
              <Icone nom="calendrier" className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <h2 className="m-0 text-sm font-extrabold text-[var(--ea-or-encre)]">
                {donnees.assembleesAVenir.length > 1 ? "Prochaines réunions" : "Prochaine réunion"}
              </h2>
              <div className="text-base font-extrabold leading-tight">
                {dateFr(assemblee.date, { weekday: "long", day: "numeric", month: "long" })},{" "}
                {new Date(assemblee.date).toLocaleTimeString("fr-FR", { hour: "numeric", minute: "2-digit" }).replace(":", " h ")}
              </div>
            </div>
          </div>
          <div className="text-sm text-[var(--ea-encre-2)]">
            {assemblee.titre}
            {assemblee.lieu ? ` · ${assemblee.lieu}` : ""}
          </div>
          {donnees.assembleesAVenir.slice(1).map((a) => (
            <div key={a.id} className="text-sm text-[var(--ea-encre-2)]">
              {dateFr(a.date, { weekday: "long", day: "numeric", month: "long" })} · {a.titre}
              {a.lieu ? ` · ${a.lieu}` : ""}
            </div>
          ))}
          {assemblee.lieu && (
            <GrosLien
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(assemblee.lieu)}`}
              target="_blank"
              rel="noopener noreferrer"
              variante="secondaire"
              icone="lieu"
              className="!border-[var(--ea-or)] !text-[var(--ea-or-encre)] min-h-11"
            >
              Voir sur la carte
            </GrosLien>
          )}
        </div>
      )}
    </>
  );
}

function Tuile({ to, icone, titre, sous, badge = 0, brille = false, or = false }: { to: string; icone: string; titre: string; sous: string; badge?: number; brille?: boolean; or?: boolean }) {
  return (
    <Link
      to={to}
      className={`relative flex flex-col items-center gap-1.5 rounded-2xl border-2 border-[var(--ea-ligne-2)] bg-white px-2 py-4 text-center no-underline text-[var(--ea-encre)] shadow-[0_3px_10px_-8px_rgba(22,36,29,0.5)] ${brille ? "ea-brille" : ""}`}
    >
      {badge > 0 && (
        <span className={`absolute top-2 right-2 min-w-[24px] h-6 px-1.5 rounded-full bg-[var(--ea-rouge)] text-white text-xs font-extrabold flex items-center justify-center border-2 border-white z-[1] ${brille ? "ea-bat" : ""}`}>
          {badge > 9 ? "9+" : badge}
        </span>
      )}
      <span
        className={`w-12 h-12 rounded-xl flex items-center justify-center ${
          brille ? "bg-[var(--ea-or)] text-[#3F2E07]" : or ? "bg-[var(--ea-or-pale)] text-[var(--ea-or-encre)]" : "bg-[var(--ea-vert-pale)] text-[var(--ea-vert)]"
        }`}
      >
        <Icone nom={icone} className="w-6 h-6" />
      </span>
      <span className={`text-[15px] font-extrabold leading-tight ${brille ? "text-[var(--ea-or-encre)]" : ""}`}>{titre}</span>
      <span className="text-xs text-[var(--ea-encre-2)] leading-tight">{sous}</span>
    </Link>
  );
}

/** Un seul papier demandé : le document bien visible et un bouton « Envoyer » qui ouvre l'appareil photo ou les fichiers. */
function CartePapierSeul({
  id,
  libelle,
  note,
  refuse,
  motif,
  date,
  onEnvoyer,
  demander,
}: {
  id: number;
  libelle: string;
  note: string | null;
  refuse: boolean;
  motif: string | null;
  date: string;
  onEnvoyer: (fichier: File) => Promise<void>;
  demander: (message: string, action: () => void) => void;
}) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const entree = useRef<HTMLInputElement>(null);

  return (
    <Carte variante="or">
      <div className="flex items-center gap-2.5">
        <span className="w-9 h-9 rounded-lg bg-[var(--ea-or)] text-[#3F2E07] flex items-center justify-center flex-none">
          <Icone nom="document" className="w-5 h-5" />
        </span>
        <h2 className="m-0 flex-1 text-[15px] font-extrabold text-[var(--ea-or-encre)] leading-tight">{refuse ? "Papier à renvoyer" : "Papier à envoyer au secrétariat"}</h2>
        <span className="text-xs font-semibold text-[var(--ea-encre-2)] whitespace-nowrap">{dateFr(date)}</span>
      </div>
      <div className="flex items-center gap-3 bg-white border-2 border-[#EBD39E] rounded-xl px-3 py-2.5">
        <span className="w-11 h-11 rounded-lg bg-[var(--ea-bleu-pale)] text-[var(--ea-bleu)] flex items-center justify-center flex-none">
          <Icone nom="document" className="w-6 h-6" />
        </span>
        <div className="min-w-0">
          <div className="text-base font-extrabold leading-tight">{libelle}</div>
          {note && <div className="text-xs text-[var(--ea-encre-2)]">{note}</div>}
        </div>
      </div>
      {refuse && motif && (
        <div className="text-sm font-bold text-[var(--ea-rouge)] flex gap-2 items-start">
          <Icone nom="alerte" className="w-4 h-4 mt-0.5 flex-none" />
          <span>Refusé : {motif}</span>
        </div>
      )}
      <input
        ref={entree}
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        id={`papier-${id}`}
        disabled={enCours}
        onChange={(e) => {
          const fichier = e.target.files?.[0];
          e.target.value = "";
          if (!fichier) return;
          demander(`Envoyer le fichier « ${fichier.name} » au secrétariat ?`, async () => {
            setEnCours(true);
            setErreur(null);
            try {
              await onEnvoyer(fichier);
            } catch (err) {
              setErreur(err instanceof ApiError ? err.message : "Erreur d'envoi du document.");
            } finally {
              setEnCours(false);
            }
          });
        }}
      />
      {erreur && <div className="text-sm font-bold text-[var(--ea-rouge)]">{erreur}</div>}
      <GrosBouton variante="primaire" icone="photo" onClick={() => entree.current?.click()} disabled={enCours}>
        {enCours ? "Envoi…" : refuse ? "Renvoyer" : "Prendre en photo ou choisir un fichier"}
      </GrosBouton>
    </Carte>
  );
}
