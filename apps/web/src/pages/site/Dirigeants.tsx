import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { api, ApiError } from "../../lib/api";
import { uploaderPhoto, urlMedia } from "../../lib/siteMedias";
import type { Utilisateur } from "../../hooks/useSession";

interface Dirigeant {
  id: number;
  nom: string;
  prenom: string;
  fonction: string;
  ordreAffichage: number;
  photoCheminR2: string | null;
  actif: boolean;
}

function Avatar({ d, taille = "normale" }: { d: Dirigeant; taille?: "normale" | "grande" }) {
  const classeTaille = taille === "grande" ? "w-full aspect-[4/5] text-3xl" : "w-16 h-16 text-lg";
  if (d.photoCheminR2) {
    return <img src={urlMedia(d.photoCheminR2)} alt={`${d.prenom} ${d.nom}`} className={`${classeTaille} object-cover rounded-2xl`} />;
  }
  return (
    <div
      className={`${classeTaille} rounded-2xl flex items-center justify-center font-extrabold text-white bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-success)]`}
    >
      {d.prenom[0]}
      {d.nom[0]}
    </div>
  );
}

export function Dirigeants({ utilisateur }: { utilisateur: Utilisateur }) {
  const [lignes, setLignes] = useState<Dirigeant[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [fonction, setFonction] = useState("");
  const [ordreAffichage, setOrdreAffichage] = useState("0");
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const [editionId, setEditionId] = useState<number | null>(null);
  const [editionNom, setEditionNom] = useState("");
  const [editionPrenom, setEditionPrenom] = useState("");
  const [editionFonction, setEditionFonction] = useState("");
  const [editionOrdre, setEditionOrdre] = useState("0");
  const [editionFichier, setEditionFichier] = useState<File | null>(null);
  const [editionApercu, setEditionApercu] = useState<string | null>(null);
  const [editionEnCours, setEditionEnCours] = useState(false);

  const peutEcrire = utilisateur.role === "admin_web" || utilisateur.role === "Administrateur";

  function charger() {
    api<{ resultats: Dirigeant[] }>("/site/dirigeants?tous=1")
      .then((d) => setLignes(d.resultats.slice().sort((a, b) => a.ordreAffichage - b.ordreAffichage)))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, []);

  function choisirFichier(f: File | null) {
    setFichier(f);
    setApercu(f ? URL.createObjectURL(f) : null);
  }

  async function creer() {
    if (!nom.trim() || !prenom.trim() || !fonction.trim()) return;
    setEnCours(true);
    try {
      const photoCheminR2 = fichier ? await uploaderPhoto(fichier) : undefined;
      await api("/site/dirigeants", {
        method: "POST",
        body: JSON.stringify({ nom, prenom, fonction, ordreAffichage: Number(ordreAffichage) || 0, photoCheminR2 }),
      });
      setFormulaireOuvert(false);
      setNom("");
      setPrenom("");
      setFonction("");
      setOrdreAffichage("0");
      choisirFichier(null);
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  async function basculerActif(d: Dirigeant) {
    try {
      await api(`/site/dirigeants/${d.id}`, { method: "PUT", body: JSON.stringify({ actif: !d.actif }) });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de modification.");
    }
  }

  async function supprimer(d: Dirigeant) {
    if (!confirm(`Supprimer ${d.nom} ${d.prenom} de la liste des dirigeants ?`)) return;
    try {
      await api(`/site/dirigeants/${d.id}`, { method: "DELETE" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de suppression.");
    }
  }

  function ouvrirEdition(d: Dirigeant) {
    setEditionId(d.id);
    setEditionNom(d.nom);
    setEditionPrenom(d.prenom);
    setEditionFonction(d.fonction);
    setEditionOrdre(String(d.ordreAffichage));
    setEditionFichier(null);
    setEditionApercu(d.photoCheminR2 ? urlMedia(d.photoCheminR2) : null);
  }

  function annulerEdition() {
    setEditionId(null);
    setEditionFichier(null);
    setEditionApercu(null);
  }

  function choisirFichierEdition(f: File | null) {
    setEditionFichier(f);
    setEditionApercu(f ? URL.createObjectURL(f) : editionApercu);
  }

  async function enregistrerEdition(d: Dirigeant) {
    if (!editionNom.trim() || !editionPrenom.trim() || !editionFonction.trim()) return;
    setEditionEnCours(true);
    try {
      const photoCheminR2 = editionFichier ? await uploaderPhoto(editionFichier) : undefined;
      await api(`/site/dirigeants/${d.id}`, {
        method: "PUT",
        body: JSON.stringify({
          nom: editionNom,
          prenom: editionPrenom,
          fonction: editionFonction,
          ordreAffichage: Number(editionOrdre) || 0,
          ...(photoCheminR2 ? { photoCheminR2 } : {}),
        }),
      });
      annulerEdition();
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de modification.");
    } finally {
      setEditionEnCours(false);
    }
  }

  const nbPublies = (lignes ?? []).filter((d) => d.actif).length;
  const nbMasques = (lignes ?? []).filter((d) => !d.actif).length;

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">👥 Dirigeants du bureau</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-lg">
            Affichés sur la page « Nos dirigeants » du site public, dans l'ordre choisi ci-dessous.
          </p>
        </div>
        {peutEcrire && <Button onClick={() => setFormulaireOuvert((v) => !v)}>+ Nouveau dirigeant</Button>}
      </div>

      <div className="flex gap-3.5 flex-wrap">
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">Au total</div>
          <div className="text-xl font-extrabold mt-0.5">{lignes?.length ?? "…"}</div>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">Publiés</div>
          <div className="text-xl font-extrabold mt-0.5 text-[var(--color-success)]">{nbPublies}</div>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">Masqués</div>
          <div className="text-xl font-extrabold mt-0.5 text-[var(--color-text-muted)]">{nbMasques}</div>
        </div>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      {formulaireOuvert && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col sm:flex-row gap-5">
          <div className="flex flex-col items-center gap-2 flex-none">
            {apercu ? (
              <img src={apercu} alt="Aperçu" className="w-28 h-28 object-cover rounded-2xl" />
            ) : (
              <div className="w-28 h-28 rounded-2xl bg-[var(--color-surface-2)] border border-dashed border-[var(--color-border)] flex items-center justify-center text-xs text-[var(--color-text-muted)] text-center px-2">
                Aperçu photo
              </div>
            )}
            <label className="text-xs font-bold text-[var(--color-primary)] cursor-pointer">
              Choisir une photo
              <input type="file" accept="image/*" onChange={(e) => choisirFichier(e.target.files?.[0] ?? null)} className="hidden" />
            </label>
          </div>
          <div className="flex-1 flex flex-col gap-3.5">
            <h2 className="text-base font-extrabold m-0">Nouveau dirigeant</h2>
            <div className="flex gap-3 flex-wrap">
              <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[160px]">
                Nom
                <input value={nom} onChange={(e) => setNom(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[160px]">
                Prénom
                <input value={prenom} onChange={(e) => setPrenom(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
              </label>
            </div>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Fonction
              <input value={fonction} onChange={(e) => setFonction(e.target.value)} placeholder="Président, Trésorier…"
                className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold w-32">
              Ordre d'affichage
              <input type="number" value={ordreAffichage} onChange={(e) => setOrdreAffichage(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
            <div className="flex justify-end gap-2">
              <Button variante="secondaire" onClick={() => setFormulaireOuvert(false)}>Annuler</Button>
              <Button onClick={creer} disabled={!nom.trim() || !prenom.trim() || !fonction.trim() || enCours}>Créer</Button>
            </div>
          </div>
        </div>
      )}

      {!lignes && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

      {lignes && lignes.length === 0 && (
        <div className="text-sm text-[var(--color-text-muted)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 text-center">
          Aucun dirigeant pour l'instant.
        </div>
      )}

      {lignes && lignes.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {lignes.map((d) => {
            if (editionId === d.id) {
              return (
                <div key={d.id} className="bg-[var(--color-surface)] border border-[var(--color-primary)] rounded-2xl p-4 flex flex-col gap-3 sm:col-span-2 lg:col-span-3">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex flex-col items-center gap-2 flex-none">
                      {editionApercu ? (
                        <img src={editionApercu} alt="Aperçu" className="w-24 h-24 object-cover rounded-2xl" />
                      ) : (
                        <Avatar d={d} />
                      )}
                      <label className="text-xs font-bold text-[var(--color-primary)] cursor-pointer">
                        Changer la photo
                        <input type="file" accept="image/*" onChange={(e) => choisirFichierEdition(e.target.files?.[0] ?? null)} className="hidden" />
                      </label>
                    </div>
                    <div className="flex-1 flex flex-col gap-3">
                      <div className="flex gap-3 flex-wrap">
                        <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[140px]">
                          Nom
                          <input value={editionNom} onChange={(e) => setEditionNom(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                        </label>
                        <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[140px]">
                          Prénom
                          <input value={editionPrenom} onChange={(e) => setEditionPrenom(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                        </label>
                      </div>
                      <div className="flex gap-3 flex-wrap items-end">
                        <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[160px]">
                          Fonction
                          <input value={editionFonction} onChange={(e) => setEditionFonction(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                        </label>
                        <label className="flex flex-col gap-1.5 text-sm font-semibold w-28">
                          Ordre
                          <input type="number" value={editionOrdre} onChange={(e) => setEditionOrdre(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                        </label>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variante="secondaire" onClick={annulerEdition}>Annuler</Button>
                    <Button
                      onClick={() => enregistrerEdition(d)}
                      disabled={!editionNom.trim() || !editionPrenom.trim() || !editionFonction.trim() || editionEnCours}
                    >
                      Enregistrer
                    </Button>
                  </div>
                </div>
              );
            }
            return (
              <div
                key={d.id}
                className={`bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 flex flex-col gap-3 transition-opacity ${d.actif ? "" : "opacity-60"}`}
              >
                <div className="flex items-start gap-3">
                  <Avatar d={d} />
                  <div className="flex-1 min-w-0">
                    <div className="font-extrabold truncate">{d.prenom} {d.nom}</div>
                    <Badge statut={d.actif ? "succes" : "neutre"}>{d.fonction}</Badge>
                    <div className="text-[11px] text-[var(--color-text-muted)] mt-1.5">Ordre d'affichage : {d.ordreAffichage}</div>
                  </div>
                </div>
                {peutEcrire && (
                  <div className="flex gap-2 justify-end flex-wrap border-t border-[var(--color-border)] pt-3">
                    <button onClick={() => ouvrirEdition(d)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer">
                      Modifier
                    </button>
                    <button onClick={() => basculerActif(d)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer">
                      {d.actif ? "Masquer" : "Publier"}
                    </button>
                    <button onClick={() => supprimer(d)} className="bg-transparent border border-[var(--color-border)] text-[var(--color-danger)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer">
                      Supprimer
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
