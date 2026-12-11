import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import type { Utilisateur } from "../hooks/useSession";

interface Dossier {
  id: number;
  statut: string;
  obseques: string | null;
  creeLe: string;
  compteNumero: number;
  personneNom: string;
  personnePrenom: string;
  personneRole: string;
  dateDeces: string | null;
  compteNomPayeur: string;
  comptePrenomsPayeur: string;
  compteStatut: string;
}

interface Note {
  id: number;
  texte: string;
  creeLe: string;
  auteurNom: string | null;
}

const STATUTS = ["Ouvert", "En cours", "Clôturé"] as const;

export function DetailDossierDeces({ utilisateur }: { utilisateur: Utilisateur }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [dossier, setDossier] = useState<Dossier | null>(null);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [obsequesBrouillon, setObsequesBrouillon] = useState("");
  const [nouvelleNote, setNouvelleNote] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enregistrementObseques, setEnregistrementObseques] = useState(false);
  const [editionNoteId, setEditionNoteId] = useState<number | null>(null);
  const [editionTexte, setEditionTexte] = useState("");

  const peutClore = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";

  function charger() {
    api<{ dossier: Dossier; notes: Note[] }>(`/dossiers-deces/${id}`)
      .then((d) => {
        setDossier(d.dossier);
        setNotes(d.notes);
        setObsequesBrouillon(d.dossier.obseques ?? "");
      })
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, [id]);

  async function changerStatut(statut: string) {
    try {
      const maj = await api<Dossier>(`/dossiers-deces/${id}`, { method: "PUT", body: JSON.stringify({ statut }) });
      setDossier(maj);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  async function enregistrerObseques() {
    setEnregistrementObseques(true);
    try {
      const maj = await api<Dossier>(`/dossiers-deces/${id}`, { method: "PUT", body: JSON.stringify({ obseques: obsequesBrouillon }) });
      setDossier(maj);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnregistrementObseques(false);
    }
  }

  async function ajouterNote() {
    if (!nouvelleNote.trim()) return;
    try {
      await api(`/dossiers-deces/${id}/notes`, { method: "POST", body: JSON.stringify({ texte: nouvelleNote }) });
      setNouvelleNote("");
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  function ouvrirEditionNote(n: Note) {
    setEditionNoteId(n.id);
    setEditionTexte(n.texte);
  }

  function annulerEditionNote() {
    setEditionNoteId(null);
    setEditionTexte("");
  }

  async function enregistrerEditionNote(noteId: number) {
    if (!editionTexte.trim()) return;
    try {
      await api(`/dossiers-deces/${id}/notes/${noteId}`, { method: "PUT", body: JSON.stringify({ texte: editionTexte }) });
      annulerEditionNote();
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de modification.");
    }
  }

  async function supprimerNote(n: Note) {
    if (!confirm("Supprimer cette entrée de la chronologie ?")) return;
    try {
      await api(`/dossiers-deces/${id}/notes/${n.id}`, { method: "DELETE" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de suppression.");
    }
  }

  if (erreur) return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!dossier || !notes) return <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  return (
    <div className="max-w-2xl flex flex-col gap-5">
      <button
        onClick={() => navigate("/dossiers-deces")}
        className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]"
      >
        ← Dossiers de décès
      </button>

      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-extrabold m-0">
            {dossier.personneNom} {dossier.personnePrenom}
          </h1>
          <div className="text-[13px] text-[var(--color-text-muted)] mt-1">
            {dossier.personneRole} · Compte{" "}
            <Link to={`/comptes/${dossier.compteNumero}`} className="font-bold text-[var(--color-primary)] no-underline">
              N° {dossier.compteNumero}
            </Link>{" "}
            · Décès le {dossier.dateDeces ? new Date(dossier.dateDeces).toLocaleDateString("fr-FR") : "—"}
          </div>
        </div>
        <select
          value={dossier.statut}
          onChange={(e) => changerStatut(e.target.value)}
          className="px-3.5 py-2 rounded-lg border border-[var(--color-border)] text-sm font-bold"
        >
          {STATUTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3.5">
        <h2 className="text-base font-extrabold m-0">Obsèques et rapatriement</h2>
        <textarea
          rows={2}
          value={obsequesBrouillon}
          onChange={(e) => setObsequesBrouillon(e.target.value)}
          placeholder="Ex. Rapatriement prévu — Sénégal, famille contactée le…"
          className="px-3 py-2.5 rounded-lg border border-[var(--color-border)] text-sm resize-y"
        />
        <div className="flex justify-end">
          <Button onClick={enregistrerObseques} disabled={enregistrementObseques}>
            Enregistrer
          </Button>
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-4">
        <h2 className="text-base font-extrabold m-0">Chronologie</h2>
        <div className="flex flex-col gap-3.5">
          {notes.map((n) => {
            if (editionNoteId === n.id) {
              return (
                <div key={n.id} className="flex gap-3">
                  <span className="flex-none w-2 h-2 rounded-full bg-[var(--color-primary)] mt-1.5" />
                  <div className="flex-1 flex flex-col gap-2">
                    <textarea
                      rows={2}
                      value={editionTexte}
                      onChange={(e) => setEditionTexte(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-[13px] resize-y"
                    />
                    <div className="flex justify-end gap-2">
                      <button onClick={annulerEditionNote} className="bg-transparent border-none text-[var(--color-text-muted)] text-xs font-bold cursor-pointer">
                        Annuler
                      </button>
                      <button
                        onClick={() => enregistrerEditionNote(n.id)}
                        disabled={!editionTexte.trim()}
                        className="bg-[var(--color-primary)] text-white border-none rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        Enregistrer
                      </button>
                    </div>
                  </div>
                </div>
              );
            }
            return (
              <div key={n.id} className="flex gap-3 group">
                <span className="flex-none w-2 h-2 rounded-full bg-[var(--color-primary)] mt-1.5" />
                <div className="flex-1">
                  <div className="text-[13px]">{n.texte}</div>
                  <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5 flex items-center gap-2">
                    <span>
                      {n.auteurNom ?? "Automatique"} · {new Date(n.creeLe).toLocaleDateString("fr-FR")}
                    </span>
                    <button onClick={() => ouvrirEditionNote(n)} className="bg-transparent border-none text-[var(--color-primary)] text-[11px] font-bold cursor-pointer p-0">
                      Modifier
                    </button>
                    <button onClick={() => supprimerNote(n)} className="bg-transparent border-none text-[var(--color-danger)] text-[11px] font-bold cursor-pointer p-0">
                      Supprimer
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex gap-2.5 items-start border-t border-[var(--color-border)] pt-3.5">
          <input
            value={nouvelleNote}
            onChange={(e) => setNouvelleNote(e.target.value)}
            placeholder="Ajouter une note…"
            className="flex-1 px-3 py-2.5 rounded-lg border border-[var(--color-border)] text-sm"
          />
          <Button onClick={ajouterNote}>Ajouter</Button>
        </div>
      </div>

      <div className="bg-[var(--color-danger-bg)] border border-[var(--color-danger)] rounded-2xl p-4.5 flex justify-between items-center gap-3.5 flex-wrap">
        <div>
          <div className="font-extrabold text-[13px] text-[var(--color-danger)]">Clôturer le compte lié</div>
          <div className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Action séparée et volontaire — jamais automatique, même dossier clôturé.
          </div>
        </div>
        {peutClore ? (
          <Link to={`/comptes/${dossier.compteNumero}`}>
            <Button variante="danger">Ouvrir la fiche du compte N° {dossier.compteNumero}</Button>
          </Link>
        ) : (
          <span className="text-xs text-[var(--color-text-muted)]">Seul un Administrateur ou le Trésorier peut clôturer ce compte.</span>
        )}
      </div>
    </div>
  );
}
