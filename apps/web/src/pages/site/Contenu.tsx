import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { api, ApiError } from "../../lib/api";
import { uploaderPhoto, uploaderVideo, urlMedia } from "../../lib/siteMedias";
import type { Utilisateur } from "../../hooks/useSession";

interface Mission {
  id: number;
  titre: string;
  description: string;
  ordreAffichage: number;
  actif: boolean;
}

interface Realisation {
  id: number;
  titre: string;
  description: string;
  dateRealisation: string | null;
  photoCheminR2: string | null;
  lienExterne: string | null;
  ordreAffichage: number;
  actif: boolean;
}

interface Sadaqa {
  id: number;
  titre: string;
  photoCheminR2: string | null;
  lienExterne: string | null;
  ordreAffichage: number;
  actif: boolean;
}

interface Actualite {
  id: number;
  titre: string;
  slug: string;
  resume: string;
  contenu: string;
  photoCheminR2: string | null;
  statut: "Brouillon" | "Publiee";
  creeLe: string;
}

function ErreurLigne({ erreur }: { erreur: string | null }) {
  if (!erreur) return null;
  return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
}

function Onglet({ titre, actif, onClick }: { titre: string; actif: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-4 py-1.5 text-sm font-bold cursor-pointer ${
        actif ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)] bg-transparent"
      }`}
    >
      {titre}
    </button>
  );
}

function OngletMissions({ peutEcrire }: { peutEcrire: boolean }) {
  const [lignes, setLignes] = useState<Mission[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");

  const [editionId, setEditionId] = useState<number | null>(null);
  const [editionTitre, setEditionTitre] = useState("");
  const [editionDescription, setEditionDescription] = useState("");

  function charger() {
    api<{ resultats: Mission[] }>("/site/missions?tous=1").then((d) => setLignes(d.resultats)).catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }
  useEffect(charger, []);

  async function creer() {
    if (!titre.trim() || !description.trim()) return;
    try {
      await api("/site/missions", { method: "POST", body: JSON.stringify({ titre, description }) });
      setOuvert(false);
      setTitre("");
      setDescription("");
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  async function basculer(m: Mission) {
    try {
      await api(`/site/missions/${m.id}`, { method: "PUT", body: JSON.stringify({ actif: !m.actif }) });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de modification.");
    }
  }

  async function supprimer(m: Mission) {
    if (!confirm(`Supprimer la mission « ${m.titre} » ?`)) return;
    try {
      await api(`/site/missions/${m.id}`, { method: "DELETE" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de suppression.");
    }
  }

  function ouvrirEdition(m: Mission) {
    setEditionId(m.id);
    setEditionTitre(m.titre);
    setEditionDescription(m.description);
  }

  function annulerEdition() {
    setEditionId(null);
  }

  async function enregistrerEdition(m: Mission) {
    if (!editionTitre.trim() || !editionDescription.trim()) return;
    try {
      await api(`/site/missions/${m.id}`, { method: "PUT", body: JSON.stringify({ titre: editionTitre, description: editionDescription }) });
      annulerEdition();
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de modification.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {peutEcrire && <Button onClick={() => setOuvert((v) => !v)} className="w-fit">+ Nouvelle mission</Button>}
      <ErreurLigne erreur={erreur} />
      {ouvert && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Titre
            <input value={titre} onChange={(e) => setTitre(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Description
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
          </label>
          <div className="flex justify-end gap-2">
            <Button variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Button>
            <Button onClick={creer} disabled={!titre.trim() || !description.trim()}>Créer</Button>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(lignes ?? []).map((m) => {
          if (editionId === m.id) {
            return (
              <div key={m.id} className="bg-[var(--color-surface)] border border-[var(--color-primary)] rounded-2xl p-4 flex flex-col gap-3 sm:col-span-2">
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Titre
                  <input value={editionTitre} onChange={(e) => setEditionTitre(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Description
                  <textarea rows={2} value={editionDescription} onChange={(e) => setEditionDescription(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
                </label>
                <div className="flex justify-end gap-2">
                  <Button variante="secondaire" onClick={annulerEdition}>Annuler</Button>
                  <Button onClick={() => enregistrerEdition(m)} disabled={!editionTitre.trim() || !editionDescription.trim()}>Enregistrer</Button>
                </div>
              </div>
            );
          }
          return (
            <div key={m.id} className={`bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 flex justify-between items-start gap-3 transition-opacity ${m.actif ? "" : "opacity-60"}`}>
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--color-surface-2)] flex items-center justify-center text-xl flex-none">🎯</div>
                <div>
                  <div className="font-bold text-sm">{m.titre}</div>
                  <div className="text-sm text-[var(--color-text-muted)] mt-1">{m.description}</div>
                </div>
              </div>
              {peutEcrire && (
                <div className="flex flex-col gap-1.5 flex-none">
                  <button onClick={() => ouvrirEdition(m)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    Modifier
                  </button>
                  <button onClick={() => basculer(m)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    {m.actif ? "Masquer" : "Publier"}
                  </button>
                  <button onClick={() => supprimer(m)} className="bg-transparent border border-[var(--color-border)] text-[var(--color-danger)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    Supprimer
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {lignes && lignes.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-6 sm:col-span-2">Aucune mission pour l'instant.</div>}
      </div>
    </div>
  );
}

function OngletRealisations({ peutEcrire }: { peutEcrire: boolean }) {
  const [lignes, setLignes] = useState<Realisation[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [dateRealisation, setDateRealisation] = useState("");
  const [lienExterne, setLienExterne] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const [editionId, setEditionId] = useState<number | null>(null);
  const [editionTitre, setEditionTitre] = useState("");
  const [editionDescription, setEditionDescription] = useState("");
  const [editionDate, setEditionDate] = useState("");
  const [editionLien, setEditionLien] = useState("");
  const [editionFichier, setEditionFichier] = useState<File | null>(null);
  const [editionApercu, setEditionApercu] = useState<string | null>(null);
  const [editionEnCours, setEditionEnCours] = useState(false);

  function charger() {
    api<{ resultats: Realisation[] }>("/site/realisations?tous=1").then((d) => setLignes(d.resultats)).catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }
  useEffect(charger, []);

  function choisirFichier(f: File | null) {
    setFichier(f);
    setApercu(f ? URL.createObjectURL(f) : null);
  }

  async function creer() {
    if (!titre.trim() || !description.trim()) return;
    setEnCours(true);
    try {
      const photoCheminR2 = fichier ? await uploaderPhoto(fichier) : undefined;
      await api("/site/realisations", {
        method: "POST",
        body: JSON.stringify({ titre, description, dateRealisation: dateRealisation || undefined, photoCheminR2, lienExterne: lienExterne.trim() || undefined }),
      });
      setOuvert(false);
      setTitre("");
      setDescription("");
      setDateRealisation("");
      setLienExterne("");
      choisirFichier(null);
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  async function basculer(r: Realisation) {
    try {
      await api(`/site/realisations/${r.id}`, { method: "PUT", body: JSON.stringify({ actif: !r.actif }) });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de modification.");
    }
  }

  async function supprimer(r: Realisation) {
    if (!confirm(`Supprimer la réalisation « ${r.titre} » ?`)) return;
    try {
      await api(`/site/realisations/${r.id}`, { method: "DELETE" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de suppression.");
    }
  }

  function ouvrirEdition(r: Realisation) {
    setEditionId(r.id);
    setEditionTitre(r.titre);
    setEditionDescription(r.description);
    setEditionDate(r.dateRealisation ?? "");
    setEditionLien(r.lienExterne ?? "");
    setEditionFichier(null);
    setEditionApercu(r.photoCheminR2 ? urlMedia(r.photoCheminR2) : null);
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

  async function enregistrerEdition(r: Realisation) {
    if (!editionTitre.trim() || !editionDescription.trim()) return;
    setEditionEnCours(true);
    try {
      const photoCheminR2 = editionFichier ? await uploaderPhoto(editionFichier) : undefined;
      await api(`/site/realisations/${r.id}`, {
        method: "PUT",
        body: JSON.stringify({
          titre: editionTitre,
          description: editionDescription,
          dateRealisation: editionDate || null,
          lienExterne: editionLien.trim() || null,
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

  return (
    <div className="flex flex-col gap-4">
      {peutEcrire && <Button onClick={() => setOuvert((v) => !v)} className="w-fit">+ Nouvelle réalisation</Button>}
      <ErreurLigne erreur={erreur} />
      {ouvert && (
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
          <div className="flex-1 flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Titre
              <input value={titre} onChange={(e) => setTitre(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Description
              <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
            </label>
            <div className="flex gap-3 flex-wrap">
              <label className="flex flex-col gap-1.5 text-sm font-semibold w-fit">
                Date (facultatif)
                <input type="date" value={dateRealisation} onChange={(e) => setDateRealisation(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[220px]">
                Lien "En savoir plus" (facultatif)
                <input
                  type="url"
                  placeholder="https://…"
                  value={lienExterne}
                  onChange={(e) => setLienExterne(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <Button variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Button>
              <Button onClick={creer} disabled={!titre.trim() || !description.trim() || enCours}>Créer</Button>
            </div>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(lignes ?? []).map((r) => {
          if (editionId === r.id) {
            return (
              <div key={r.id} className="bg-[var(--color-surface)] border border-[var(--color-primary)] rounded-2xl p-4 flex flex-col sm:flex-row gap-4 sm:col-span-2">
                <div className="flex flex-col items-center gap-2 flex-none">
                  {editionApercu ? (
                    <img src={editionApercu} alt="Aperçu" className="w-24 h-24 object-cover rounded-2xl" />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl bg-[var(--color-surface-2)] flex items-center justify-center text-2xl">🏆</div>
                  )}
                  <label className="text-xs font-bold text-[var(--color-primary)] cursor-pointer">
                    Changer la photo
                    <input type="file" accept="image/*" onChange={(e) => choisirFichierEdition(e.target.files?.[0] ?? null)} className="hidden" />
                  </label>
                </div>
                <div className="flex-1 flex flex-col gap-3">
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Titre
                    <input value={editionTitre} onChange={(e) => setEditionTitre(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Description
                    <textarea rows={2} value={editionDescription} onChange={(e) => setEditionDescription(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
                  </label>
                  <div className="flex gap-3 flex-wrap">
                    <label className="flex flex-col gap-1.5 text-sm font-semibold w-fit">
                      Date
                      <input type="date" value={editionDate} onChange={(e) => setEditionDate(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[220px]">
                      Lien "En savoir plus" (facultatif)
                      <input
                        type="url"
                        placeholder="https://…"
                        value={editionLien}
                        onChange={(e) => setEditionLien(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
                      />
                    </label>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variante="secondaire" onClick={annulerEdition}>Annuler</Button>
                    <Button onClick={() => enregistrerEdition(r)} disabled={!editionTitre.trim() || !editionDescription.trim() || editionEnCours}>Enregistrer</Button>
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div key={r.id} className={`bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-hidden flex gap-3 transition-opacity ${r.actif ? "" : "opacity-60"}`}>
              {r.photoCheminR2 ? (
                <img src={urlMedia(r.photoCheminR2)} alt={r.titre} className="w-24 h-auto object-cover flex-none" />
              ) : (
                <div className="w-24 flex-none bg-[var(--color-surface-2)] flex items-center justify-center text-2xl">🏆</div>
              )}
              <div className="py-3 pr-3 flex-1 min-w-0">
                <div className="font-bold text-sm">{r.titre}{r.dateRealisation ? ` · ${new Date(r.dateRealisation).toLocaleDateString("fr-FR")}` : ""}</div>
                <div className="text-sm text-[var(--color-text-muted)] mt-1">{r.description}</div>
                {r.lienExterne && (
                  <a href={r.lienExterne} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[var(--color-primary)] mt-1 inline-block">
                    🔗 Lien "En savoir plus"
                  </a>
                )}
              </div>
              {peutEcrire && (
                <div className="flex flex-col gap-1.5 flex-none py-3 pr-3 justify-center">
                  <button onClick={() => ouvrirEdition(r)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    Modifier
                  </button>
                  <button onClick={() => basculer(r)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    {r.actif ? "Masquer" : "Publier"}
                  </button>
                  <button onClick={() => supprimer(r)} className="bg-transparent border border-[var(--color-border)] text-[var(--color-danger)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    Supprimer
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {lignes && lignes.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-6 sm:col-span-2">Aucune réalisation pour l'instant.</div>}
      </div>
    </div>
  );
}

function OngletSadaqas({ peutEcrire }: { peutEcrire: boolean }) {
  const [lignes, setLignes] = useState<Sadaqa[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [titre, setTitre] = useState("");
  const [lienExterne, setLienExterne] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const [editionId, setEditionId] = useState<number | null>(null);
  const [editionTitre, setEditionTitre] = useState("");
  const [editionLien, setEditionLien] = useState("");
  const [editionFichier, setEditionFichier] = useState<File | null>(null);
  const [editionApercu, setEditionApercu] = useState<string | null>(null);
  const [editionEnCours, setEditionEnCours] = useState(false);

  function charger() {
    api<{ resultats: Sadaqa[] }>("/site/sadaqas?tous=1").then((d) => setLignes(d.resultats)).catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }
  useEffect(charger, []);

  function choisirFichier(f: File | null) {
    setFichier(f);
    setApercu(f ? URL.createObjectURL(f) : null);
  }

  async function creer() {
    if (!titre.trim()) return;
    setEnCours(true);
    try {
      const photoCheminR2 = fichier ? await uploaderPhoto(fichier) : undefined;
      await api("/site/sadaqas", {
        method: "POST",
        body: JSON.stringify({ titre, photoCheminR2, lienExterne: lienExterne.trim() || undefined }),
      });
      setOuvert(false);
      setTitre("");
      setLienExterne("");
      choisirFichier(null);
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  async function basculer(s: Sadaqa) {
    try {
      await api(`/site/sadaqas/${s.id}`, { method: "PUT", body: JSON.stringify({ actif: !s.actif }) });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de modification.");
    }
  }

  async function supprimer(s: Sadaqa) {
    if (!confirm(`Supprimer la sadaqa « ${s.titre} » ?`)) return;
    try {
      await api(`/site/sadaqas/${s.id}`, { method: "DELETE" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de suppression.");
    }
  }

  function ouvrirEdition(s: Sadaqa) {
    setEditionId(s.id);
    setEditionTitre(s.titre);
    setEditionLien(s.lienExterne ?? "");
    setEditionFichier(null);
    setEditionApercu(s.photoCheminR2 ? urlMedia(s.photoCheminR2) : null);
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

  async function enregistrerEdition(s: Sadaqa) {
    if (!editionTitre.trim()) return;
    setEditionEnCours(true);
    try {
      const photoCheminR2 = editionFichier ? await uploaderPhoto(editionFichier) : undefined;
      await api(`/site/sadaqas/${s.id}`, {
        method: "PUT",
        body: JSON.stringify({
          titre: editionTitre,
          lienExterne: editionLien.trim() || null,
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

  return (
    <div className="flex flex-col gap-4">
      {peutEcrire && <Button onClick={() => setOuvert((v) => !v)} className="w-fit">+ Nouvelle sadaqa</Button>}
      <ErreurLigne erreur={erreur} />
      {ouvert && (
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
          <div className="flex-1 flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Titre
              <input value={titre} onChange={(e) => setTitre(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Lien "En savoir plus" (facultatif)
              <input
                type="url"
                placeholder="https://…"
                value={lienExterne}
                onChange={(e) => setLienExterne(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Button>
              <Button onClick={creer} disabled={!titre.trim() || enCours}>Créer</Button>
            </div>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(lignes ?? []).map((s) => {
          if (editionId === s.id) {
            return (
              <div key={s.id} className="bg-[var(--color-surface)] border border-[var(--color-primary)] rounded-2xl p-4 flex flex-col sm:flex-row gap-4 sm:col-span-2">
                <div className="flex flex-col items-center gap-2 flex-none">
                  {editionApercu ? (
                    <img src={editionApercu} alt="Aperçu" className="w-24 h-24 object-cover rounded-2xl" />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl bg-[var(--color-surface-2)] flex items-center justify-center text-2xl">🤲</div>
                  )}
                  <label className="text-xs font-bold text-[var(--color-primary)] cursor-pointer">
                    Changer la photo
                    <input type="file" accept="image/*" onChange={(e) => choisirFichierEdition(e.target.files?.[0] ?? null)} className="hidden" />
                  </label>
                </div>
                <div className="flex-1 flex flex-col gap-3">
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Titre
                    <input value={editionTitre} onChange={(e) => setEditionTitre(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Lien "En savoir plus" (facultatif)
                    <input
                      type="url"
                      placeholder="https://…"
                      value={editionLien}
                      onChange={(e) => setEditionLien(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
                    />
                  </label>
                  <div className="flex justify-end gap-2">
                    <Button variante="secondaire" onClick={annulerEdition}>Annuler</Button>
                    <Button onClick={() => enregistrerEdition(s)} disabled={!editionTitre.trim() || editionEnCours}>Enregistrer</Button>
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div key={s.id} className={`bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-hidden flex gap-3 transition-opacity ${s.actif ? "" : "opacity-60"}`}>
              {s.photoCheminR2 ? (
                <img src={urlMedia(s.photoCheminR2)} alt={s.titre} className="w-24 h-auto object-cover flex-none" />
              ) : (
                <div className="w-24 flex-none bg-[var(--color-surface-2)] flex items-center justify-center text-2xl">🤲</div>
              )}
              <div className="py-3 pr-3 flex-1 min-w-0">
                <div className="font-bold text-sm">{s.titre}</div>
                {s.lienExterne && (
                  <a href={s.lienExterne} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[var(--color-primary)] mt-1 inline-block">
                    🔗 Lien "En savoir plus"
                  </a>
                )}
              </div>
              {peutEcrire && (
                <div className="flex flex-col gap-1.5 flex-none py-3 pr-3 justify-center">
                  <button onClick={() => ouvrirEdition(s)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    Modifier
                  </button>
                  <button onClick={() => basculer(s)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    {s.actif ? "Masquer" : "Publier"}
                  </button>
                  <button onClick={() => supprimer(s)} className="bg-transparent border border-[var(--color-border)] text-[var(--color-danger)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    Supprimer
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {lignes && lignes.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-6 sm:col-span-2">Aucune sadaqa pour l'instant.</div>}
      </div>
    </div>
  );
}

function OngletActualites({ peutEcrire }: { peutEcrire: boolean }) {
  const [lignes, setLignes] = useState<Actualite[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [titre, setTitre] = useState("");
  const [resume, setResume] = useState("");
  const [contenu, setContenu] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const [editionId, setEditionId] = useState<number | null>(null);
  const [editionTitre, setEditionTitre] = useState("");
  const [editionResume, setEditionResume] = useState("");
  const [editionContenu, setEditionContenu] = useState("");
  const [editionFichier, setEditionFichier] = useState<File | null>(null);
  const [editionApercu, setEditionApercu] = useState<string | null>(null);
  const [editionEnCours, setEditionEnCours] = useState(false);

  function charger() {
    api<{ resultats: Actualite[] }>("/site/actualites?tous=1").then((d) => setLignes(d.resultats)).catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }
  useEffect(charger, []);

  function choisirFichier(f: File | null) {
    setFichier(f);
    setApercu(f ? URL.createObjectURL(f) : null);
  }

  async function creer() {
    if (!titre.trim() || !resume.trim() || !contenu.trim()) return;
    setEnCours(true);
    try {
      const photoCheminR2 = fichier ? await uploaderPhoto(fichier) : undefined;
      await api("/site/actualites", { method: "POST", body: JSON.stringify({ titre, resume, contenu, photoCheminR2 }) });
      setOuvert(false);
      setTitre("");
      setResume("");
      setContenu("");
      choisirFichier(null);
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  async function basculerStatut(a: Actualite) {
    try {
      await api(`/site/actualites/${a.id}`, { method: "PUT", body: JSON.stringify({ statut: a.statut === "Publiee" ? "Brouillon" : "Publiee" }) });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de modification.");
    }
  }

  async function supprimer(a: Actualite) {
    if (!confirm(`Supprimer l'actualité « ${a.titre} » ?`)) return;
    try {
      await api(`/site/actualites/${a.id}`, { method: "DELETE" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de suppression.");
    }
  }

  function ouvrirEdition(a: Actualite) {
    setEditionId(a.id);
    setEditionTitre(a.titre);
    setEditionResume(a.resume);
    setEditionContenu(a.contenu);
    setEditionFichier(null);
    setEditionApercu(a.photoCheminR2 ? urlMedia(a.photoCheminR2) : null);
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

  async function enregistrerEdition(a: Actualite) {
    if (!editionTitre.trim() || !editionResume.trim() || !editionContenu.trim()) return;
    setEditionEnCours(true);
    try {
      const photoCheminR2 = editionFichier ? await uploaderPhoto(editionFichier) : undefined;
      await api(`/site/actualites/${a.id}`, {
        method: "PUT",
        body: JSON.stringify({
          titre: editionTitre,
          resume: editionResume,
          contenu: editionContenu,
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

  return (
    <div className="flex flex-col gap-4">
      {peutEcrire && <Button onClick={() => setOuvert((v) => !v)} className="w-fit">+ Nouvelle actualité</Button>}
      <ErreurLigne erreur={erreur} />
      {ouvert && (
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
          <div className="flex-1 flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Titre
              <input value={titre} onChange={(e) => setTitre(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Résumé
              <textarea rows={2} value={resume} onChange={(e) => setResume(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Contenu
              <textarea rows={5} value={contenu} onChange={(e) => setContenu(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
            </label>
            <p className="text-xs text-[var(--color-text-muted)] m-0">Créée en brouillon ; publiez-la ensuite depuis la liste.</p>
            <div className="flex justify-end gap-2">
              <Button variante="secondaire" onClick={() => setOuvert(false)}>Annuler</Button>
              <Button onClick={creer} disabled={!titre.trim() || !resume.trim() || !contenu.trim() || enCours}>Créer</Button>
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-2.5">
        {(lignes ?? []).map((a) => {
          if (editionId === a.id) {
            return (
              <div key={a.id} className="bg-[var(--color-surface)] border border-[var(--color-primary)] rounded-2xl p-4 flex flex-col sm:flex-row gap-4">
                <div className="flex flex-col items-center gap-2 flex-none">
                  {editionApercu ? (
                    <img src={editionApercu} alt="Aperçu" className="w-24 h-24 object-cover rounded-2xl" />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl bg-[var(--color-surface-2)] flex items-center justify-center text-2xl">📣</div>
                  )}
                  <label className="text-xs font-bold text-[var(--color-primary)] cursor-pointer">
                    Changer la photo
                    <input type="file" accept="image/*" onChange={(e) => choisirFichierEdition(e.target.files?.[0] ?? null)} className="hidden" />
                  </label>
                </div>
                <div className="flex-1 flex flex-col gap-3">
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Titre
                    <input value={editionTitre} onChange={(e) => setEditionTitre(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Résumé
                    <textarea rows={2} value={editionResume} onChange={(e) => setEditionResume(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Contenu
                    <textarea rows={5} value={editionContenu} onChange={(e) => setEditionContenu(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
                  </label>
                  <div className="flex justify-end gap-2">
                    <Button variante="secondaire" onClick={annulerEdition}>Annuler</Button>
                    <Button
                      onClick={() => enregistrerEdition(a)}
                      disabled={!editionTitre.trim() || !editionResume.trim() || !editionContenu.trim() || editionEnCours}
                    >
                      Enregistrer
                    </Button>
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div key={a.id} className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-hidden flex gap-3">
              {a.photoCheminR2 ? (
                <img src={urlMedia(a.photoCheminR2)} alt={a.titre} className="w-20 h-auto object-cover flex-none" />
              ) : (
                <div className="w-20 flex-none bg-[var(--color-surface-2)] flex items-center justify-center text-2xl">📣</div>
              )}
              <div className="py-3 flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <div className="font-bold text-sm">{a.titre}</div>
                  <Badge statut={a.statut === "Publiee" ? "succes" : "neutre"}>{a.statut === "Publiee" ? "Publiée" : "Brouillon"}</Badge>
                </div>
                <div className="text-sm text-[var(--color-text-muted)] mt-1">{a.resume}</div>
              </div>
              {peutEcrire && (
                <div className="flex flex-col gap-1.5 flex-none py-3 pr-3 justify-center">
                  <button onClick={() => ouvrirEdition(a)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    Modifier
                  </button>
                  <button onClick={() => basculerStatut(a)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    {a.statut === "Publiee" ? "Repasser en brouillon" : "Publier"}
                  </button>
                  <button onClick={() => supprimer(a)} className="bg-transparent border border-[var(--color-border)] text-[var(--color-danger)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap">
                    Supprimer
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {lignes && lignes.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucune actualité pour l'instant.</div>}
      </div>
    </div>
  );
}

interface ParametresSite {
  photoAccueilCheminR2: string | null;
  videoAccueilCheminR2: string | null;
  logoCheminR2: string | null;
  facebookUrl: string | null;
  twitterUrl: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  youtubeUrl: string | null;
  celluleVeilleDisponibilite: string;
  celluleVeilleSoutien: string;
  celluleVeilleContact1Nom: string | null;
  celluleVeilleContact1Tel: string | null;
  celluleVeilleContact2Nom: string | null;
  celluleVeilleContact2Tel: string | null;
}

const RESEAUX_SOCIAUX = [
  { champ: "facebookUrl", icone: "📘", libelle: "Facebook", exemple: "https://facebook.com/asofaso" },
  { champ: "twitterUrl", icone: "✖️", libelle: "X (Twitter)", exemple: "https://x.com/asofaso" },
  { champ: "instagramUrl", icone: "📷", libelle: "Instagram", exemple: "https://instagram.com/asofaso" },
  { champ: "tiktokUrl", icone: "🎵", libelle: "TikTok", exemple: "https://tiktok.com/@asofaso" },
  { champ: "youtubeUrl", icone: "▶️", libelle: "YouTube", exemple: "https://youtube.com/@asofaso" },
] as const satisfies ReadonlyArray<{ champ: keyof ParametresSite; icone: string; libelle: string; exemple: string }>;

function BlocReseauxSociaux({
  peutEcrire,
  parametres,
  onChange,
}: {
  peutEcrire: boolean;
  parametres: ParametresSite;
  onChange: (maj: Partial<ParametresSite>) => void;
}) {
  const [brouillon, setBrouillon] = useState(parametres);
  const [enCours, setEnCours] = useState(false);
  const [enregistre, setEnregistre] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrer() {
    setEnCours(true);
    setErreur(null);
    try {
      const corps = Object.fromEntries(RESEAUX_SOCIAUX.map(({ champ }) => [champ, brouillon[champ]?.trim() || null]));
      await api("/site/parametres", { method: "PUT", body: JSON.stringify(corps) });
      onChange(corps);
      setEnregistre(true);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-[var(--color-text-muted)] m-0">
        Affichés sur la page d&apos;accueil du site public. Laissez vide pour masquer un réseau.
      </p>
      <ErreurLigne erreur={erreur} />
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3">
        {RESEAUX_SOCIAUX.map(({ champ, icone, libelle, exemple }) => (
          <label key={champ} className="flex flex-col gap-1.5 text-sm font-semibold">
            {icone} {libelle}
            <input
              type="url"
              placeholder={exemple}
              disabled={!peutEcrire}
              value={brouillon[champ] ?? ""}
              onChange={(e) => {
                setBrouillon((b) => ({ ...b, [champ]: e.target.value }));
                setEnregistre(false);
              }}
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm disabled:opacity-60"
            />
          </label>
        ))}
        {peutEcrire && (
          <div className="flex items-center gap-3">
            <Button onClick={enregistrer} disabled={enCours}>
              {enCours ? "Enregistrement…" : "Enregistrer"}
            </Button>
            {enregistre && <span className="text-xs text-[var(--color-success)] font-bold">Mis à jour.</span>}
          </div>
        )}
      </div>
    </div>
  );
}

const CHAMPS_CELLULE_VEILLE: Array<{ champ: keyof ParametresSite; libelle: string; placeholder: string }> = [
  { champ: "celluleVeilleDisponibilite", libelle: "Disponibilité", placeholder: "24h/24 et 7j/7" },
  { champ: "celluleVeilleSoutien", libelle: "Type de soutien (séparés par des virgules)", placeholder: "physique,moral,matériel" },
  { champ: "celluleVeilleContact1Nom", libelle: "Contact 1 — nom", placeholder: "Prénom NOM" },
  { champ: "celluleVeilleContact1Tel", libelle: "Contact 1 — téléphone", placeholder: "06 09 36 62 42" },
  { champ: "celluleVeilleContact2Nom", libelle: "Contact 2 — nom", placeholder: "Prénom NOM" },
  { champ: "celluleVeilleContact2Tel", libelle: "Contact 2 — téléphone", placeholder: "07 53 37 77 02" },
];

function BlocCelluleDeVeille({
  peutEcrire,
  parametres,
  onChange,
}: {
  peutEcrire: boolean;
  parametres: ParametresSite;
  onChange: (maj: Partial<ParametresSite>) => void;
}) {
  const [brouillon, setBrouillon] = useState(parametres);
  const [enCours, setEnCours] = useState(false);
  const [enregistre, setEnregistre] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function enregistrer() {
    setEnCours(true);
    setErreur(null);
    try {
      const corps = Object.fromEntries(
        CHAMPS_CELLULE_VEILLE.map(({ champ }) => [champ, (brouillon[champ] as string | null)?.trim() || null])
      );
      await api("/site/parametres", { method: "PUT", body: JSON.stringify(corps) });
      onChange(corps);
      setEnregistre(true);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-[var(--color-text-muted)] m-0">
        Bloc affiché sur l&apos;accueil, le contact et le pied de page du site public, en cas de décès d&apos;un adhérent.
      </p>
      <ErreurLigne erreur={erreur} />
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {CHAMPS_CELLULE_VEILLE.map(({ champ, libelle, placeholder }) => (
          <label key={champ} className="flex flex-col gap-1.5 text-sm font-semibold">
            {libelle}
            <input
              type="text"
              placeholder={placeholder}
              disabled={!peutEcrire}
              value={brouillon[champ] ?? ""}
              onChange={(e) => {
                setBrouillon((b) => ({ ...b, [champ]: e.target.value }));
                setEnregistre(false);
              }}
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm disabled:opacity-60"
            />
          </label>
        ))}
        {peutEcrire && (
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button onClick={enregistrer} disabled={enCours}>
              {enCours ? "Enregistrement…" : "Enregistrer"}
            </Button>
            {enregistre && <span className="text-xs text-[var(--color-success)] font-bold">Mis à jour.</span>}
          </div>
        )}
      </div>
    </div>
  );
}

function BlocImageParametre({
  peutEcrire,
  champ,
  texteAide,
  texteVide,
  texteSupprimer,
  valeur,
  onChange,
  formeRonde = false,
}: {
  peutEcrire: boolean;
  champ: "photoAccueilCheminR2" | "logoCheminR2";
  texteAide: string;
  texteVide: string;
  texteSupprimer: string;
  valeur: string | null;
  onChange: (chemin: string | null) => void;
  formeRonde?: boolean;
}) {
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [enregistre, setEnregistre] = useState(false);

  function choisirFichier(f: File | null) {
    setFichier(f);
    setApercu(f ? URL.createObjectURL(f) : null);
    setEnregistre(false);
  }

  async function enregistrer() {
    if (!fichier) return;
    setEnCours(true);
    setErreur(null);
    try {
      const chemin = await uploaderPhoto(fichier);
      await api("/site/parametres", { method: "PUT", body: JSON.stringify({ [champ]: chemin }) });
      onChange(chemin);
      setEnregistre(true);
      choisirFichier(null);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  async function supprimer() {
    if (!confirm(texteSupprimer)) return;
    try {
      await api("/site/parametres", { method: "PUT", body: JSON.stringify({ [champ]: null }) });
      onChange(null);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de suppression.");
    }
  }

  const classeImage = `w-32 h-32 object-cover ${formeRonde ? "rounded-full" : "rounded-2xl"}`;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-[var(--color-text-muted)] m-0">{texteAide}</p>
      <ErreurLigne erreur={erreur} />
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col sm:flex-row gap-5">
        <div className="flex flex-col items-center gap-2 flex-none">
          {apercu || valeur ? (
            <img src={apercu ?? urlMedia(valeur!)} alt="Aperçu" className={classeImage} />
          ) : (
            <div
              className={`w-32 h-32 ${formeRonde ? "rounded-full" : "rounded-2xl"} bg-[var(--color-surface-2)] border border-dashed border-[var(--color-border)] flex items-center justify-center text-xs text-[var(--color-text-muted)] text-center px-2`}
            >
              {texteVide}
            </div>
          )}
          {peutEcrire && (
            <label className="text-xs font-bold text-[var(--color-primary)] cursor-pointer">
              Choisir une image
              <input type="file" accept="image/*" onChange={(e) => choisirFichier(e.target.files?.[0] ?? null)} className="hidden" />
            </label>
          )}
        </div>
        {peutEcrire && (
          <div className="flex-1 flex flex-col justify-end gap-2">
            {enregistre && <div className="text-xs text-[var(--color-success)] font-bold">Mis à jour.</div>}
            <div className="flex gap-2">
              <Button onClick={enregistrer} disabled={!fichier || enCours}>
                {enCours ? "Envoi…" : "Enregistrer"}
              </Button>
              {valeur && (
                <Button variante="secondaire" onClick={supprimer}>
                  Retirer
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const TAILLE_MAX_VIDEO_MO = 80;

function BlocVideoParametre({
  peutEcrire,
  valeur,
  onChange,
}: {
  peutEcrire: boolean;
  valeur: string | null;
  onChange: (chemin: string | null) => void;
}) {
  const [fichier, setFichier] = useState<File | null>(null);
  const [apercu, setApercu] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [enregistre, setEnregistre] = useState(false);

  function choisirFichier(f: File | null) {
    setErreur(null);
    if (f && f.size > TAILLE_MAX_VIDEO_MO * 1024 * 1024) {
      setErreur(`Vidéo trop lourde (max ${TAILLE_MAX_VIDEO_MO} Mo).`);
      return;
    }
    setFichier(f);
    setApercu(f ? URL.createObjectURL(f) : null);
    setEnregistre(false);
  }

  async function enregistrer() {
    if (!fichier) return;
    setEnCours(true);
    setErreur(null);
    try {
      const chemin = await uploaderVideo(fichier);
      await api("/site/parametres", { method: "PUT", body: JSON.stringify({ videoAccueilCheminR2: chemin }) });
      onChange(chemin);
      setEnregistre(true);
      choisirFichier(null);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnCours(false);
    }
  }

  async function supprimer() {
    if (!confirm("Retirer la vidéo de présentation ?")) return;
    try {
      await api("/site/parametres", { method: "PUT", body: JSON.stringify({ videoAccueilCheminR2: null }) });
      onChange(null);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de suppression.");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-[var(--color-text-muted)] m-0">
        Vidéo jouable directement dans l&apos;encart d&apos;accueil du site public (clic sur lecture, sans changer de page). Sans vidéo, seule la photo
        d&apos;accueil s&apos;affiche. Max {TAILLE_MAX_VIDEO_MO} Mo.
      </p>
      <ErreurLigne erreur={erreur} />
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col sm:flex-row gap-5">
        <div className="flex flex-col items-center gap-2 flex-none">
          {apercu || valeur ? (
            <video src={apercu ?? urlMedia(valeur!)} controls className="w-48 h-32 object-cover rounded-2xl bg-black" />
          ) : (
            <div className="w-48 h-32 rounded-2xl bg-[var(--color-surface-2)] border border-dashed border-[var(--color-border)] flex items-center justify-center text-xs text-[var(--color-text-muted)] text-center px-2">
              Aucune vidéo
            </div>
          )}
          {peutEcrire && (
            <label className="text-xs font-bold text-[var(--color-primary)] cursor-pointer">
              Choisir une vidéo
              <input type="file" accept="video/*" onChange={(e) => choisirFichier(e.target.files?.[0] ?? null)} className="hidden" />
            </label>
          )}
        </div>
        {peutEcrire && (
          <div className="flex-1 flex flex-col justify-end gap-2">
            {enregistre && <div className="text-xs text-[var(--color-success)] font-bold">Mise à jour.</div>}
            <div className="flex gap-2">
              <Button onClick={enregistrer} disabled={!fichier || enCours}>
                {enCours ? "Envoi…" : "Enregistrer"}
              </Button>
              {valeur && (
                <Button variante="secondaire" onClick={supprimer}>
                  Retirer
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function OngletAccueil({ peutEcrire }: { peutEcrire: boolean }) {
  const [parametres, setParametres] = useState<ParametresSite | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  function charger() {
    api<ParametresSite>("/site/parametres")
      .then(setParametres)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }
  useEffect(charger, []);

  if (!parametres) {
    return erreur ? <ErreurLigne erreur={erreur} /> : <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;
  }

  return (
    <div className="flex flex-col gap-6">
      <ErreurLigne erreur={erreur} />
      <div>
        <h2 className="text-base font-extrabold m-0 mb-2">🖼️ Logo de l&apos;association</h2>
        <BlocImageParametre
          peutEcrire={peutEcrire}
          champ="logoCheminR2"
          texteAide="Utilisé à la fois sur le site public (en-tête, pied de page) et sur la plateforme de gestion (en-tête, écrans de connexion). Sans logo, le badge « A » par défaut reste affiché."
          texteVide="Aucun logo"
          texteSupprimer="Retirer le logo et revenir au badge « A » par défaut ?"
          valeur={parametres.logoCheminR2}
          onChange={(chemin) => setParametres((p) => (p ? { ...p, logoCheminR2: chemin } : p))}
          formeRonde
        />
      </div>
      <div>
        <h2 className="text-base font-extrabold m-0 mb-2">🏞️ Photo de la page d&apos;accueil</h2>
        <BlocImageParametre
          peutEcrire={peutEcrire}
          champ="photoAccueilCheminR2"
          texteAide="Photo affichée dans l'encart vert de la page d'accueil du site public. Sans photo, un encart par défaut s'affiche."
          texteVide="Aucune photo"
          texteSupprimer="Retirer la photo d'accueil et revenir à l'encart par défaut ?"
          valeur={parametres.photoAccueilCheminR2}
          onChange={(chemin) => setParametres((p) => (p ? { ...p, photoAccueilCheminR2: chemin } : p))}
        />
      </div>
      <div>
        <h2 className="text-base font-extrabold m-0 mb-2">🎬 Vidéo de présentation</h2>
        <BlocVideoParametre
          peutEcrire={peutEcrire}
          valeur={parametres.videoAccueilCheminR2}
          onChange={(chemin) => setParametres((p) => (p ? { ...p, videoAccueilCheminR2: chemin } : p))}
        />
      </div>
      <div>
        <h2 className="text-base font-extrabold m-0 mb-2">🔗 Réseaux sociaux</h2>
        <BlocReseauxSociaux
          peutEcrire={peutEcrire}
          parametres={parametres}
          onChange={(maj) => setParametres((p) => (p ? { ...p, ...maj } : p))}
        />
      </div>
      <div>
        <h2 className="text-base font-extrabold m-0 mb-2">🚨 Cellule de veille</h2>
        <BlocCelluleDeVeille
          peutEcrire={peutEcrire}
          parametres={parametres}
          onChange={(maj) => setParametres((p) => (p ? { ...p, ...maj } : p))}
        />
      </div>
    </div>
  );
}

export function Contenu({ utilisateur }: { utilisateur: Utilisateur }) {
  const [onglet, setOnglet] = useState<"accueil" | "missions" | "realisations" | "sadaqas" | "actualites">("missions");
  const peutEcrire = utilisateur.role === "admin_web" || utilisateur.role === "Administrateur";

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold m-0">📰 Contenu du site</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-lg">
          Page d&apos;accueil, missions, réalisations, sadaqas et actualités affichées sur le site public ASOFASO.
        </p>
      </div>
      <div className="flex gap-2 flex-wrap">
        <Onglet titre="🏠 Page d'accueil" actif={onglet === "accueil"} onClick={() => setOnglet("accueil")} />
        <Onglet titre="🎯 Missions" actif={onglet === "missions"} onClick={() => setOnglet("missions")} />
        <Onglet titre="🏆 Réalisations" actif={onglet === "realisations"} onClick={() => setOnglet("realisations")} />
        <Onglet titre="🤲 Sadaqas" actif={onglet === "sadaqas"} onClick={() => setOnglet("sadaqas")} />
        <Onglet titre="📣 Actualités" actif={onglet === "actualites"} onClick={() => setOnglet("actualites")} />
      </div>
      {onglet === "accueil" && <OngletAccueil peutEcrire={peutEcrire} />}
      {onglet === "missions" && <OngletMissions peutEcrire={peutEcrire} />}
      {onglet === "realisations" && <OngletRealisations peutEcrire={peutEcrire} />}
      {onglet === "sadaqas" && <OngletSadaqas peutEcrire={peutEcrire} />}
      {onglet === "actualites" && <OngletActualites peutEcrire={peutEcrire} />}
    </div>
  );
}
