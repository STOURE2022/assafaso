import { useRef, useState } from "react";
import { api, ApiError } from "../../lib/api";
import { Carte, EnTeteRetour } from "./EspaceAdherent";
import { dateFr, Icone, useAdherent, type DemandeDocumentAdherent } from "./donnees";

/** Papiers encore attendus par le secrétariat : jamais envoyés, ou refusés. */
export function papiersAEnvoyer(demandes: DemandeDocumentAdherent[]): DemandeDocumentAdherent[] {
  return demandes.filter((d) => d.statut === "EnAttente" || d.statut === "Refusee");
}

export async function envoyerDocument(id: number, fichier: File): Promise<void> {
  const corps = new FormData();
  corps.set("fichier", fichier);
  const reponse = await fetch(`/api/membre/demandes-documents/${id}/envoyer`, { method: "POST", credentials: "include", body: corps });
  const retour = await reponse.json().catch(() => ({}));
  if (!reponse.ok) throw new ApiError(reponse.status, typeof retour.erreur === "string" ? retour.erreur : "Erreur d'envoi du document.");
}

/**
 * Liste à cocher des papiers demandés : une case ronde qui dit l'état, le nom
 * du papier, un bouton « Envoyer » qui ouvre directement l'appareil photo ou
 * les fichiers du téléphone. Les papiers validés restent visibles, cochés.
 */
export function Papiers() {
  const { donnees, recharger, demanderConfirmation } = useAdherent();
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoiId, setEnvoiId] = useState<number | null>(null);
  const entrees = useRef<Record<number, HTMLInputElement | null>>({});
  if (!donnees) return null;

  const demandes = donnees.demandesDocuments;
  const restants = papiersAEnvoyer(demandes).length;

  function choisir(id: number) {
    entrees.current[id]?.click();
  }

  function surFichier(d: DemandeDocumentAdherent, fichier: File | undefined) {
    if (!fichier) return;
    demanderConfirmation(`Envoyer le fichier « ${fichier.name} » pour « ${d.libelle} » ?`, async () => {
      setEnvoiId(d.id);
      setErreur(null);
      try {
        await envoyerDocument(d.id, fichier);
        await recharger();
      } catch (e) {
        setErreur(e instanceof ApiError ? e.message : "Erreur d'envoi du document.");
      } finally {
        setEnvoiId(null);
      }
    });
  }

  return (
    <>
      <EnTeteRetour titre="Papiers à envoyer" sousTitre="demandés par le secrétariat" />

      {demandes.length === 0 ? (
        <Carte>
          <p className="m-0 text-sm text-[var(--ea-encre-2)] text-center py-4">Aucun papier demandé pour le moment.</p>
        </Carte>
      ) : (
        <Carte variante="or">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-[var(--ea-or)] text-[#3F2E07] flex items-center justify-center flex-none">
              <Icone nom="document" className="w-5 h-5" />
            </span>
            <h2 className="m-0 flex-1 text-[15px] font-extrabold text-[var(--ea-or-encre)] leading-tight">
              {restants === 0 ? "Tous vos papiers sont envoyés" : `Le secrétariat vous demande ${restants} papier${restants > 1 ? "s" : ""}`}
            </h2>
          </div>
          {erreur && <div className="text-sm font-bold text-[var(--ea-rouge)]">{erreur}</div>}
          <div className="flex flex-col bg-white border-2 border-[#EBD39E] rounded-xl overflow-hidden">
            {demandes.map((d) => {
              const envoye = d.statut === "Recu" || d.statut === "Validee";
              const refuse = d.statut === "Refusee";
              const enCours = envoiId === d.id;
              return (
                <div key={d.id} className={`flex items-center gap-3 px-3 py-3 border-b last:border-b-0 border-[#F0E6C8] ${refuse ? "bg-[var(--ea-rouge-pale)]" : ""}`}>
                  <span
                    className={`w-7 h-7 rounded-full border-2 flex items-center justify-center flex-none text-white ${
                      envoye ? "bg-[var(--ea-vert)] border-[var(--ea-vert)]" : refuse ? "bg-[var(--ea-rouge)] border-[var(--ea-rouge)]" : "bg-white border-[var(--ea-ligne)]"
                    }`}
                    aria-hidden="true"
                  >
                    {envoye && <Icone nom="coche" className="w-4 h-4" />}
                    {refuse && <Icone nom="croix" className="w-4 h-4" />}
                  </span>
                  <div className={`flex-1 min-w-0 leading-tight ${d.statut === "Validee" ? "text-[var(--ea-encre-2)]" : ""}`}>
                    <div className="text-[15px] font-extrabold">{d.libelle}</div>
                    {d.note && d.statut === "EnAttente" && <div className="text-xs text-[var(--ea-encre-2)]">{d.note}</div>}
                    {refuse && <div className="text-xs font-bold text-[var(--ea-rouge)]">Refusé{d.motifRefus ? ` : ${d.motifRefus}` : ""}</div>}
                    {d.statut === "Recu" && (
                      <div className="text-xs text-[var(--ea-encre-2)]">
                        Envoyé{d.recuLe ? ` le ${dateFr(d.recuLe)}` : ""} · en vérification
                        {d.documentNomOriginal && (
                          <>
                            {" · "}
                            <a href={`/api/membre/demandes-documents/${d.id}/document`} target="_blank" rel="noopener noreferrer" className="font-bold text-[var(--ea-vert)] underline">
                              voir
                            </a>
                          </>
                        )}
                      </div>
                    )}
                    {d.statut === "Validee" && <div className="text-xs text-[var(--ea-encre-2)]">Validé par le secrétariat</div>}
                  </div>
                  {d.statut !== "Validee" && (
                    <>
                      <input
                        ref={(el) => {
                          entrees.current[d.id] = el;
                        }}
                        type="file"
                        accept="image/*,.pdf"
                        className="hidden"
                        disabled={envoiId !== null}
                        onChange={(e) => {
                          const fichier = e.target.files?.[0];
                          e.target.value = "";
                          surFichier(d, fichier);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => choisir(d.id)}
                        disabled={envoiId !== null}
                        className={`flex-none min-h-10 px-3 rounded-lg border-none flex items-center gap-1.5 text-sm font-extrabold cursor-pointer disabled:opacity-50 ${
                          d.statut === "Recu" ? "bg-transparent text-[var(--ea-vert)]" : "bg-[var(--ea-vert)] text-white"
                        }`}
                      >
                        <Icone nom="photo" className="w-4 h-4" />
                        {enCours ? "Envoi…" : refuse ? "Renvoyer" : d.statut === "Recu" ? "Remplacer" : "Envoyer"}
                      </button>
                    </>
                  )}
                  {d.statut === "Validee" && <Icone nom="coche" className="w-5 h-5 text-[var(--ea-vert)] flex-none" />}
                </div>
              );
            })}
          </div>
          <p className="m-0 text-xs text-[var(--ea-encre-2)]">Le bouton « Envoyer » ouvre l'appareil photo ou les fichiers de votre téléphone. Le secrétariat vérifie ensuite.</p>
        </Carte>
      )}
    </>
  );
}
