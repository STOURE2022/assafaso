import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError } from "../../lib/api";
import { Carte, EnTeteRetour, GrosBouton, GrosLien, Pastille, TitreSection } from "./EspaceAdherent";
import { dateFr, Icone, useAdherent } from "./donnees";

function initiales(nom: string, prenom: string): string {
  return `${prenom.trim().charAt(0)}${nom.trim().charAt(0)}`.toUpperCase();
}

/** Ma famille : une ligne par personne du compte, les demandes en cours, et « Ajouter une personne » (formule Famille). */
export function Famille() {
  const { donnees } = useAdherent();
  if (!donnees) return null;
  const famille = donnees.compte.formule === "Famille";
  const enCours = donnees.demandesPersonnes.filter((d) => d.statut === "EnAttente");
  const traitees = donnees.demandesPersonnes.filter((d) => d.statut !== "EnAttente");

  return (
    <>
      <EnTeteRetour titre={famille ? "Ma famille" : "Mon compte"} sousTitre={`${donnees.personnes.length} personne${donnees.personnes.length > 1 ? "s" : ""} sur le compte`} />

      <div className="flex flex-col gap-2">
        {donnees.personnes.map((p, i) => {
          const titulaire = p.role === "Titulaire";
          return (
            <div key={i} className="flex items-center gap-3 rounded-xl border-2 border-[var(--ea-ligne-2)] bg-white px-3 py-2.5">
              <span className={`w-10 h-10 rounded-full flex items-center justify-center font-extrabold text-sm flex-none ${titulaire ? "bg-[var(--ea-vert-pale)] text-[var(--ea-vert)]" : "bg-[var(--ea-or-pale)] text-[var(--ea-or-encre)]"}`}>
                {initiales(p.nom, p.prenom)}
              </span>
              <div className="flex-1 min-w-0 leading-tight">
                <div className="text-[15px] font-extrabold">
                  {p.prenom} {p.nom}
                </div>
                <div className="text-xs text-[var(--ea-encre-2)]">{titulaire ? "Titulaire · vous" : p.role}</div>
              </div>
              <Pastille ton="ok" icone="coche">
                Couvert
              </Pastille>
            </div>
          );
        })}
      </div>

      {enCours.length > 0 && (
        <>
          <TitreSection>{enCours.length > 1 ? "Mes demandes en cours" : "Ma demande en cours"}</TitreSection>
          <div className="flex flex-col gap-2">
            {enCours.map((d) => (
              <div key={d.id} className="flex items-center gap-3 rounded-xl border-2 border-[var(--ea-or)] bg-white px-3 py-2.5">
                <span className="w-10 h-10 rounded-full flex items-center justify-center font-extrabold text-sm flex-none bg-[var(--ea-or-pale)] text-[var(--ea-or-encre)]">{initiales(d.nom, d.prenom)}</span>
                <div className="flex-1 min-w-0 leading-tight">
                  <div className="text-[15px] font-extrabold">
                    {d.prenom} {d.nom}
                  </div>
                  <div className="text-xs text-[var(--ea-encre-2)]">envoyée le {dateFr(d.creeLe)}</div>
                </div>
                <Pastille ton="att" icone="horloge">
                  En attente
                </Pastille>
              </div>
            ))}
          </div>
        </>
      )}

      {traitees.length > 0 && (
        <>
          <TitreSection>Demandes traitées</TitreSection>
          <div className="flex flex-col gap-2">
            {traitees.map((d) => (
              <div key={d.id} className="flex items-center gap-3 rounded-xl border-2 border-[var(--ea-ligne-2)] bg-white px-3 py-2.5">
                <span className={`w-10 h-10 rounded-full flex items-center justify-center flex-none ${d.statut === "Validee" ? "bg-[var(--ea-vert-pale)] text-[var(--ea-vert)]" : "bg-[var(--ea-rouge-pale)] text-[var(--ea-rouge)]"}`}>
                  <Icone nom={d.statut === "Validee" ? "coche" : "croix"} className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0 leading-tight">
                  <div className="text-[15px] font-extrabold">
                    {d.prenom} {d.nom}
                  </div>
                  <div className={`text-xs ${d.statut === "Refusee" ? "font-bold text-[var(--ea-rouge)]" : "text-[var(--ea-encre-2)]"}`}>
                    {d.statut === "Validee" ? "Validée, la personne est sur le compte" : `Refusée${d.motifRefus ? ` : ${d.motifRefus}` : ""}`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {famille ? (
        <GrosLien to="/espace-adherent/famille/ajouter" variante="primaire" icone="ajouterPersonne">
          Ajouter une personne
        </GrosLien>
      ) : (
        <Carte>
          <p className="m-0 text-sm text-[var(--ea-encre-2)]">Pour ajouter une personne, il faut passer en formule Famille : appelez le secrétariat depuis l'onglet « Moi ».</p>
        </Carte>
      )}
    </>
  );
}

const LIENS = [
  { valeur: "Enfant", libelle: "Mon enfant", icone: "enfant" },
  { valeur: "Conjoint", libelle: "Mon époux / épouse", icone: "coeur" },
  { valeur: "Parent", libelle: "Mon père / ma mère", icone: "parents" },
  { valeur: "Autre", libelle: "Autre", icone: "info" },
] as const;

/** Ajouter une personne : qui, nom et prénom, acte de naissance (facultatif), envoi. */
export function AjouterPersonne() {
  const { donnees, recharger, demanderConfirmation } = useAdherent();
  const navigate = useNavigate();
  const [lien, setLien] = useState<string>("");
  const [nom, setNom] = useState(donnees?.compte.nomPayeur ?? "");
  const [prenom, setPrenom] = useState("");
  const [dateNaissance, setDateNaissance] = useState("");
  const [pays, setPays] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);
  const entree = useRef<HTMLInputElement>(null);
  if (!donnees) return null;

  const pret = !!lien && nom.trim().length > 0 && prenom.trim().length > 0;

  function envoyer() {
    demanderConfirmation(`Envoyer la demande d'ajout de ${prenom.trim()} ${nom.trim()} au secrétariat ?`, async () => {
      setEnCours(true);
      setErreur(null);
      try {
        const corps = new FormData();
        corps.set("nom", nom.trim());
        corps.set("prenom", prenom.trim());
        corps.set("lienParente", lien);
        if (dateNaissance) corps.set("dateNaissance", dateNaissance);
        if (pays.trim()) corps.set("pays", pays.trim());
        if (fichier) corps.set("document", fichier);
        const reponse = await fetch("/api/membre/demandes-personnes", { method: "POST", credentials: "include", body: corps });
        const retour = await reponse.json().catch(() => ({}));
        if (!reponse.ok) throw new ApiError(reponse.status, typeof retour.erreur === "string" ? retour.erreur : "Une erreur est survenue.");
        setEnvoye(true);
        await recharger();
      } catch (e) {
        setErreur(e instanceof ApiError ? e.message : "Une erreur est survenue.");
      } finally {
        setEnCours(false);
      }
    });
  }

  if (envoye) {
    return (
      <>
        <EnTeteRetour titre="Ajouter une personne" retourVers="/espace-adherent/famille" />
        <div className="flex flex-col items-center text-center gap-2 pt-4">
          <span className="w-20 h-20 rounded-full bg-[var(--ea-vert-pale)] border-2 border-[#B9CFC0] text-[var(--ea-vert)] flex items-center justify-center">
            <Icone nom="coche" className="w-10 h-10" />
          </span>
          <h2 className="m-0 text-xl font-extrabold">Demande envoyée</h2>
          <p className="m-0 text-sm text-[var(--ea-encre-2)]">
            Le secrétariat vérifie, puis <b>{prenom.trim()}</b> apparaît dans « Ma famille ».
          </p>
        </div>
        <GrosBouton variante="primaire" onClick={() => navigate("/espace-adherent/famille")}>
          Retour à ma famille
        </GrosBouton>
      </>
    );
  }

  return (
    <>
      <EnTeteRetour titre="Ajouter une personne" retourVers="/espace-adherent/famille" />

      <h2 className="m-0 text-lg font-extrabold leading-tight">C'est qui pour vous ?</h2>
      <div className="grid grid-cols-2 gap-3">
        {LIENS.map((l) => {
          const actif = lien === l.valeur;
          return (
            <button
              key={l.valeur}
              type="button"
              onClick={() => setLien(l.valeur)}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-4 text-center cursor-pointer ${actif ? "border-[var(--ea-vert)] bg-[var(--ea-vert-pale)]" : "border-[var(--ea-ligne-2)] bg-white"}`}
            >
              <span className={`w-12 h-12 rounded-xl flex items-center justify-center ${actif ? "bg-[var(--ea-vert)] text-white" : "bg-[var(--ea-vert-pale)] text-[var(--ea-vert)]"}`}>
                <Icone nom={l.icone} className="w-6 h-6" />
              </span>
              <span className="text-[15px] font-extrabold leading-tight">{l.libelle}</span>
            </button>
          );
        })}
      </div>

      <h2 className="m-0 text-lg font-extrabold leading-tight">Son nom et son prénom</h2>
      <Champ libelle="Nom de famille" valeur={nom} onChange={setNom} />
      <Champ libelle="Prénom" valeur={prenom} onChange={setPrenom} />
      <Champ libelle="Date de naissance (si vous la connaissez)" valeur={dateNaissance} onChange={setDateNaissance} type="date" />
      <Champ libelle="Pays de naissance (facultatif)" valeur={pays} onChange={setPays} />

      <Carte>
        <h3 className="m-0 text-[15px] font-extrabold">Son acte de naissance (si vous l'avez)</h3>
        <input
          ref={entree}
          type="file"
          accept="image/*,.pdf"
          className="hidden"
          onChange={(e) => {
            setFichier(e.target.files?.[0] ?? null);
            e.target.value = "";
          }}
        />
        <GrosBouton variante={fichier ? "secondaire" : "or"} icone="photo" onClick={() => entree.current?.click()}>
          {fichier ? "Changer le fichier" : "Prendre en photo ou choisir un fichier"}
        </GrosBouton>
        {fichier ? (
          <div className="text-sm font-bold text-[var(--ea-vert)] flex items-center gap-2">
            <Icone nom="coche" className="w-4 h-4" />
            <span className="truncate">{fichier.name}</span>
          </div>
        ) : (
          <p className="m-0 text-xs text-[var(--ea-encre-2)] text-center">Vous pourrez l'envoyer plus tard.</p>
        )}
      </Carte>

      <p className="m-0 text-xs text-[var(--ea-encre-2)] flex gap-2 items-start">
        <Icone nom="info" className="w-4 h-4 text-[var(--ea-vert)] mt-0.5 flex-none" />
        <span>Le secrétariat vérifie, puis la personne apparaît dans « Ma famille ».</span>
      </p>
      {erreur && <div className="text-sm font-bold text-[var(--ea-rouge)]">{erreur}</div>}
      <GrosBouton variante="primaire" onClick={envoyer} disabled={!pret || enCours}>
        {enCours ? "Envoi…" : "Envoyer ›"}
      </GrosBouton>
    </>
  );
}

function Champ({ libelle, valeur, onChange, type = "text" }: { libelle: string; valeur: string; onChange: (v: string) => void; type?: string }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-bold text-[var(--ea-encre-2)]">
      {libelle}
      <input
        type={type}
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        className="text-[15px] font-semibold text-[var(--ea-encre)] px-3 py-3 rounded-xl border-2 border-[var(--ea-ligne)] bg-white"
      />
    </label>
  );
}
