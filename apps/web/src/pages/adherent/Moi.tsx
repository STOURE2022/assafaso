import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../../lib/api";
import { Carte, EnTeteRetour, GrosBouton, GrosLien, Pastille, TitreSection } from "./EspaceAdherent";
import { Icone, useAdherent } from "./donnees";

interface ContactWhatsapp {
  id: number;
  nom: string;
  fonction: string | null;
  numero: string;
  messagePrerempli: string | null;
}

interface CelluleVeille {
  celluleVeilleDisponibilite: string;
  celluleVeilleContact1Nom: string | null;
  celluleVeilleContact1Tel: string | null;
  celluleVeilleContact2Nom: string | null;
  celluleVeilleContact2Tel: string | null;
}

function telHref(tel: string): string {
  const chiffres = tel.replace(/[^\d+]/g, "");
  return `tel:${chiffres.startsWith("0") ? `+33${chiffres.slice(1)}` : chiffres}`;
}

/**
 * Moi : mon téléphone (demande de modification validée par le trésorier),
 * l'aide (appel, WhatsApp, cellule de veille), installer l'application,
 * se déconnecter. Les contacts viennent des réglages publics du site.
 */
export function Moi() {
  const { donnees, recharger, demanderConfirmation, deconnexion } = useAdherent();
  const navigate = useNavigate();
  const [contacts, setContacts] = useState<ContactWhatsapp[]>([]);
  const [veille, setVeille] = useState<CelluleVeille | null>(null);
  const [edition, setEdition] = useState(false);
  const [tels, setTels] = useState(["", "", "", ""]);
  const [email, setEmail] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    api<{ resultats: ContactWhatsapp[] }>("/site/contacts-whatsapp")
      .then((d) => setContacts(d.resultats))
      .catch(() => {});
    api<CelluleVeille>("/site/parametres")
      .then(setVeille)
      .catch(() => {});
  }, []);

  if (!donnees) return null;
  const { compte } = donnees;
  const telephones = [compte.telephone, compte.telephone2, compte.telephone3, compte.telephone4].filter((t): t is string => !!t);
  const derniere = donnees.demandesCoordonnees[0];
  const enAttente = derniere?.statut === "EnAttente";
  const secretariat = contacts[0];

  function ouvrirEdition() {
    setTels([compte.telephone ?? "", compte.telephone2 ?? "", compte.telephone3 ?? "", compte.telephone4 ?? ""]);
    setEmail(compte.email ?? "");
    setErreur(null);
    setEdition(true);
  }

  const pret = tels.some((t) => t.trim()) || email.trim().length > 0;

  function envoyer() {
    demanderConfirmation("Envoyer votre nouveau numéro au trésorier pour validation ?", async () => {
      setEnCours(true);
      setErreur(null);
      try {
        await api("/membre/coordonnees/demander", {
          method: "POST",
          body: JSON.stringify({
            telephone: tels[0]?.trim() || undefined,
            telephone2: tels[1]?.trim() || undefined,
            telephone3: tels[2]?.trim() || undefined,
            telephone4: tels[3]?.trim() || undefined,
            email: email.trim() || undefined,
          }),
        });
        setEdition(false);
        await recharger();
      } catch (e) {
        setErreur(e instanceof ApiError ? e.message : "Une erreur est survenue.");
      } finally {
        setEnCours(false);
      }
    });
  }

  async function seDeconnecter() {
    await deconnexion();
    navigate("/espace-adherent/connexion");
  }

  return (
    <>
      <EnTeteRetour
        titre={`${compte.prenomsPayeur} ${compte.nomPayeur}`}
        sousTitre={`Compte n° ${compte.numero} · ${compte.formule} · membre depuis ${compte.debutCotisation.slice(0, 4)}`}
      />

      <TitreSection detail="pour vous joindre">Mon téléphone</TitreSection>
      <Carte>
        {telephones.length === 0 && !compte.email && <p className="m-0 text-sm text-[var(--ea-encre-2)]">Aucun numéro enregistré.</p>}
        {telephones.map((t, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-[var(--ea-vert-pale)] text-[var(--ea-vert)] flex items-center justify-center flex-none">
              <Icone nom="mobile" className="w-5 h-5" />
            </span>
            <div className="leading-tight">
              <div className="text-[15px] font-extrabold tabular-nums">{t}</div>
              <div className="text-xs text-[var(--ea-encre-2)]">{i === 0 ? "Numéro principal" : `Numéro ${i + 1}`}</div>
            </div>
          </div>
        ))}
        {compte.email && (
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-[var(--ea-vert-pale)] text-[var(--ea-vert)] flex items-center justify-center flex-none">
              <Icone nom="message" className="w-5 h-5" />
            </span>
            <div className="leading-tight min-w-0">
              <div className="text-[15px] font-extrabold break-all">{compte.email}</div>
              <div className="text-xs text-[var(--ea-encre-2)]">E-mail</div>
            </div>
          </div>
        )}

        {enAttente && derniere && (
          <div className="rounded-xl bg-[var(--ea-or-pale)] border-2 border-[var(--ea-or)] px-3 py-2.5 text-sm flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <b>Nouveau numéro en attente</b>
              <Pastille ton="att" icone="horloge">
                En attente
              </Pastille>
            </div>
            {[derniere.telephone, derniere.telephone2, derniere.telephone3, derniere.telephone4].filter(Boolean).map((t, i) => (
              <span key={i} className="tabular-nums">{t}</span>
            ))}
            {derniere.email && <span className="break-all">{derniere.email}</span>}
            <span className="text-xs text-[var(--ea-encre-2)]">Le trésorier valide avant que ça change.</span>
          </div>
        )}
        {derniere?.statut === "Refusee" && !edition && (
          <div className="rounded-xl bg-[var(--ea-rouge-pale)] px-3 py-2.5 text-sm font-bold text-[var(--ea-rouge)]">
            Votre dernière demande a été refusée{derniere.motifRefus ? ` : ${derniere.motifRefus}` : "."}
          </div>
        )}

        {!edition && !enAttente && (
          <>
            <GrosBouton variante="secondaire" icone="crayon" onClick={ouvrirEdition}>
              Changer mon numéro
            </GrosBouton>
            <p className="m-0 text-xs text-[var(--ea-encre-2)] text-center">Le trésorier valide avant que ça change.</p>
          </>
        )}

        {edition && (
          <div className="flex flex-col gap-2.5 pt-1 border-t border-[var(--ea-ligne)]">
            {tels.map((t, i) => (
              <label key={i} className="flex flex-col gap-1 text-xs font-bold text-[var(--ea-encre-2)]">
                {i === 0 ? "Numéro principal" : `Numéro ${i + 1} (facultatif)`}
                <input
                  type="tel"
                  value={t}
                  onChange={(e) => setTels((liste) => liste.map((v, j) => (j === i ? e.target.value : v)))}
                  placeholder="ex. 06 12 34 56 78"
                  className="text-[15px] font-semibold text-[var(--ea-encre)] px-3 py-3 rounded-xl border-2 border-[var(--ea-ligne)] bg-white"
                />
              </label>
            ))}
            <label className="flex flex-col gap-1 text-xs font-bold text-[var(--ea-encre-2)]">
              E-mail (facultatif)
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ex. vous@exemple.com"
                className="text-[15px] font-semibold text-[var(--ea-encre)] px-3 py-3 rounded-xl border-2 border-[var(--ea-ligne)] bg-white"
              />
            </label>
            {erreur && <div className="text-sm font-bold text-[var(--ea-rouge)]">{erreur}</div>}
            <GrosBouton variante="primaire" onClick={envoyer} disabled={!pret || enCours}>
              {enCours ? "Envoi…" : "Envoyer au trésorier"}
            </GrosBouton>
            <GrosBouton variante="secondaire" onClick={() => setEdition(false)}>
              Annuler
            </GrosBouton>
          </div>
        )}
      </Carte>

      <TitreSection>Besoin d'aide ?</TitreSection>
      <div className="flex flex-col gap-2">
        {secretariat ? (
          <>
            <GrosLien href={telHref(secretariat.numero)} variante="tel" icone="telephone">
              Appeler le secrétariat
            </GrosLien>
            <GrosLien
              href={`https://wa.me/${secretariat.numero.replace(/[^\d]/g, "")}?text=${encodeURIComponent(`Bonjour, je suis ${compte.prenomsPayeur} ${compte.nomPayeur}, compte n° ${compte.numero}.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              variante="secondaire"
              icone="whatsapp"
              className="!border-[#25D366] !text-[#128C4A] !bg-[#E9F9EF]"
            >
              Écrire sur WhatsApp
            </GrosLien>
          </>
        ) : (
          <GrosLien href="mailto:soutraasofaso@gmail.com" variante="tel" icone="message">
            Écrire au secrétariat
          </GrosLien>
        )}
      </div>

      {veille && (veille.celluleVeilleContact1Tel || veille.celluleVeilleContact2Tel) && (
        <Carte variante="or">
          <h3 className="m-0 text-[15px] font-extrabold text-[var(--ea-or-encre)] flex items-center gap-2">
            <Icone nom="bouclier" className="w-5 h-5" />
            En cas de décès : cellule de veille
          </h3>
          <p className="m-0 text-sm">{veille.celluleVeilleDisponibilite}.</p>
          {[
            [veille.celluleVeilleContact1Nom, veille.celluleVeilleContact1Tel],
            [veille.celluleVeilleContact2Nom, veille.celluleVeilleContact2Tel],
          ]
            .filter((c): c is [string, string] => !!c[0] && !!c[1])
            .map(([nom, tel]) => (
              <GrosLien key={tel} href={telHref(tel)} variante="secondaire" icone="telephone" className="!border-[var(--ea-or-encre)] !text-[var(--ea-or-encre)]">
                {nom} · {tel}
              </GrosLien>
            ))}
        </Carte>
      )}

      <GrosLien to="/espace-adherent/installer" variante="secondaire" icone="installer">
        Installer l'application
      </GrosLien>
      <GrosBouton variante="secondaire" icone="sortie" onClick={seDeconnecter} className="!text-[var(--ea-encre-2)]">
        Se déconnecter
      </GrosBouton>
    </>
  );
}
