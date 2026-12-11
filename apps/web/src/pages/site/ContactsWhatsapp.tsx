import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { api, ApiError } from "../../lib/api";
import type { Utilisateur } from "../../hooks/useSession";

interface ContactWhatsapp {
  id: number;
  nom: string;
  fonction: string | null;
  numero: string;
  messagePrerempli: string | null;
  ordreAffichage: number;
  actif: boolean;
}

export function ContactsWhatsapp({ utilisateur }: { utilisateur: Utilisateur }) {
  const [lignes, setLignes] = useState<ContactWhatsapp[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [nom, setNom] = useState("");
  const [fonction, setFonction] = useState("");
  const [numero, setNumero] = useState("");
  const [messagePrerempli, setMessagePrerempli] = useState("");

  const [editionId, setEditionId] = useState<number | null>(null);
  const [editionNom, setEditionNom] = useState("");
  const [editionFonction, setEditionFonction] = useState("");
  const [editionNumero, setEditionNumero] = useState("");
  const [editionMessage, setEditionMessage] = useState("");

  const peutEcrire = utilisateur.role === "admin_web" || utilisateur.role === "Administrateur";

  function charger() {
    api<{ resultats: ContactWhatsapp[] }>("/site/contacts-whatsapp?tous=1")
      .then((d) => setLignes(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, []);

  async function creer() {
    if (!nom.trim() || !numero.trim()) return;
    try {
      await api("/site/contacts-whatsapp", {
        method: "POST",
        body: JSON.stringify({ nom, fonction: fonction || undefined, numero, messagePrerempli: messagePrerempli || undefined }),
      });
      setFormulaireOuvert(false);
      setNom("");
      setFonction("");
      setNumero("");
      setMessagePrerempli("");
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  async function basculerActif(ct: ContactWhatsapp) {
    try {
      await api(`/site/contacts-whatsapp/${ct.id}`, { method: "PUT", body: JSON.stringify({ actif: !ct.actif }) });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de modification.");
    }
  }

  async function supprimer(ct: ContactWhatsapp) {
    if (!confirm(`Supprimer le contact ${ct.nom} ?`)) return;
    try {
      await api(`/site/contacts-whatsapp/${ct.id}`, { method: "DELETE" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de suppression.");
    }
  }

  function ouvrirEdition(ct: ContactWhatsapp) {
    setEditionId(ct.id);
    setEditionNom(ct.nom);
    setEditionFonction(ct.fonction ?? "");
    setEditionNumero(ct.numero);
    setEditionMessage(ct.messagePrerempli ?? "");
  }

  function annulerEdition() {
    setEditionId(null);
  }

  async function enregistrerEdition(ct: ContactWhatsapp) {
    if (!editionNom.trim() || !editionNumero.trim()) return;
    try {
      await api(`/site/contacts-whatsapp/${ct.id}`, {
        method: "PUT",
        body: JSON.stringify({
          nom: editionNom,
          fonction: editionFonction || null,
          numero: editionNumero,
          messagePrerempli: editionMessage || null,
        }),
      });
      annulerEdition();
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de modification.");
    }
  }

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">💬 Contacts WhatsApp du site</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-lg">
            Affichés sur la page « Adhésion » du site public pour permettre aux candidats de vous contacter directement.
          </p>
        </div>
        {peutEcrire && <Button onClick={() => setFormulaireOuvert((v) => !v)}>+ Nouveau contact</Button>}
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      {formulaireOuvert && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3.5">
          <h2 className="text-base font-extrabold m-0">Nouveau contact WhatsApp</h2>
          <div className="flex gap-3 flex-wrap">
            <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[160px]">
              Nom
              <input value={nom} onChange={(e) => setNom(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[160px]">
              Fonction (facultatif)
              <input value={fonction} onChange={(e) => setFonction(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Numéro WhatsApp (format international, sans espace ni +, ex. 33612345678)
            <input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="33612345678"
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Message préconçu (facultatif)
            <textarea rows={2} value={messagePrerempli} onChange={(e) => setMessagePrerempli(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
          </label>
          <div className="flex justify-end gap-2">
            <Button variante="secondaire" onClick={() => setFormulaireOuvert(false)}>Annuler</Button>
            <Button onClick={creer} disabled={!nom.trim() || !numero.trim()}>Créer</Button>
          </div>
        </div>
      )}

      {!lignes && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

      {lignes && lignes.length === 0 && (
        <div className="text-sm text-[var(--color-text-muted)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 text-center">
          Aucun contact pour l'instant.
        </div>
      )}

      {lignes && lignes.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {lignes.map((ct) => {
            if (editionId === ct.id) {
              return (
                <div key={ct.id} className="bg-[var(--color-surface)] border border-[var(--color-primary)] rounded-2xl p-4 flex flex-col gap-3 sm:col-span-2 lg:col-span-3">
                  <div className="flex gap-3 flex-wrap">
                    <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[160px]">
                      Nom
                      <input value={editionNom} onChange={(e) => setEditionNom(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[160px]">
                      Fonction
                      <input value={editionFonction} onChange={(e) => setEditionFonction(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                    </label>
                  </div>
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Numéro WhatsApp
                    <input value={editionNumero} onChange={(e) => setEditionNumero(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    Message préconçu
                    <textarea rows={2} value={editionMessage} onChange={(e) => setEditionMessage(e.target.value)} className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y" />
                  </label>
                  <div className="flex justify-end gap-2">
                    <Button variante="secondaire" onClick={annulerEdition}>Annuler</Button>
                    <Button onClick={() => enregistrerEdition(ct)} disabled={!editionNom.trim() || !editionNumero.trim()}>Enregistrer</Button>
                  </div>
                </div>
              );
            }
            return (
              <div
                key={ct.id}
                className={`bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 flex flex-col gap-3 transition-opacity ${ct.actif ? "" : "opacity-60"}`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-full bg-[#25D366] text-white flex items-center justify-center text-xl flex-none">
                    📱
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-extrabold truncate">{ct.nom}</div>
                    {ct.fonction && <div className="text-xs text-[var(--color-text-muted)]">{ct.fonction}</div>}
                    <div className="font-mono text-sm mt-1">+{ct.numero}</div>
                  </div>
                  <Badge statut={ct.actif ? "succes" : "neutre"}>{ct.actif ? "Publié" : "Masqué"}</Badge>
                </div>
                {peutEcrire && (
                  <div className="flex gap-2 justify-end flex-wrap border-t border-[var(--color-border)] pt-3">
                    <button onClick={() => ouvrirEdition(ct)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer">
                      Modifier
                    </button>
                    <button onClick={() => basculerActif(ct)} className="bg-transparent border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer">
                      {ct.actif ? "Masquer" : "Publier"}
                    </button>
                    <button onClick={() => supprimer(ct)} className="bg-transparent border border-[var(--color-border)] text-[var(--color-danger)] rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer">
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
