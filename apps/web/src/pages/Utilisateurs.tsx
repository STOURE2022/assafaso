import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { api, ApiError } from "../lib/api";
import { LIBELLES_ROLES, ROLES, type Role } from "@asofaso/shared";
import type { Utilisateur } from "../hooks/useSession";

interface LigneUtilisateur {
  id: number;
  email: string;
  nom: string;
  role: Role;
  actif: boolean;
  totpActif: boolean;
}

export function Utilisateurs({ utilisateur }: { utilisateur: Utilisateur }) {
  const [resultats, setResultats] = useState<LigneUtilisateur[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [email, setEmail] = useState("");
  const [nom, setNom] = useState("");
  const [role, setRole] = useState<Role>("LectureSeule");
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false);

  function charger() {
    api<{ resultats: LigneUtilisateur[] }>("/utilisateurs")
      .then((d) => setResultats(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, []);

  async function creer() {
    if (!email.trim() || !nom.trim()) return;
    setEnregistrementEnCours(true);
    setErreur(null);
    try {
      await api("/utilisateurs", { method: "POST", body: JSON.stringify({ email, nom, role }) });
      setFormulaireOuvert(false);
      setEmail("");
      setNom("");
      setRole("LectureSeule");
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnregistrementEnCours(false);
    }
  }

  async function changerRole(u: LigneUtilisateur, nouveauRole: Role) {
    setErreur(null);
    try {
      const maj = await api<LigneUtilisateur>(`/utilisateurs/${u.id}`, { method: "PUT", body: JSON.stringify({ role: nouveauRole }) });
      setResultats((prev) => prev && prev.map((r) => (r.id === u.id ? maj : r)));
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la modification.");
    }
  }

  async function basculerActif(u: LigneUtilisateur) {
    setErreur(null);
    try {
      const maj = await api<LigneUtilisateur>(`/utilisateurs/${u.id}`, { method: "PUT", body: JSON.stringify({ actif: !u.actif }) });
      setResultats((prev) => prev && prev.map((r) => (r.id === u.id ? maj : r)));
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la modification.");
    }
  }

  async function reinitialiserTotp(u: LigneUtilisateur) {
    if (!confirm(`Réinitialiser l'authenticator de ${u.nom} ? Un nouveau QR code lui sera demandé à sa prochaine connexion.`)) return;
    setErreur(null);
    try {
      const maj = await api<LigneUtilisateur>(`/utilisateurs/${u.id}/reinitialiser-totp`, { method: "POST" });
      setResultats((prev) => prev && prev.map((r) => (r.id === u.id ? maj : r)));
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la réinitialisation.");
    }
  }

  return (
    <div className="max-w-3xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Utilisateurs</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[560px]">
            Comptes du personnel (Administrateur, Trésorier, Secrétaire, Comptable, Lecture seule). Un compte désactivé ne
            peut plus se connecter, mais n'est jamais supprimé : il reste lié à l'historique (audit, paiements saisis, etc.).
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/parametres" className="text-sm font-semibold self-center">
            ← Paramètres
          </Link>
          <Button onClick={() => setFormulaireOuvert((v) => !v)}>+ Nouvel utilisateur</Button>
        </div>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      {formulaireOuvert && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3.5">
          <h2 className="text-base font-extrabold m-0">Nouvel utilisateur</h2>
          <div className="flex gap-3 flex-wrap">
            <Input label="Nom" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Prénom Nom" />
            <Input label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="adresse@exemple.fr" />
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Rôle
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {LIBELLES_ROLES[r]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button variante="secondaire" onClick={() => setFormulaireOuvert(false)}>
              Annuler
            </Button>
            <Button onClick={creer} disabled={!email.trim() || !nom.trim() || enregistrementEnCours}>
              Créer
            </Button>
          </div>
        </div>
      )}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Nom</th>
              <th className="py-2.5 px-3 border-b border-[var(--color-border)]">E-mail</th>
              <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Rôle</th>
              <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Statut</th>
              <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Authenticator</th>
              <th className="py-2.5 px-3 border-b border-[var(--color-border)]"></th>
            </tr>
          </thead>
          <tbody>
            {resultats?.map((u) => {
              const estSoiMeme = u.id === utilisateur.id;
              return (
                <tr key={u.id}>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm font-semibold">
                    {u.nom} {estSoiMeme && <span className="text-[var(--color-text-muted)] font-normal">(vous)</span>}
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm font-mono">{u.email}</td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">
                    <select
                      value={u.role}
                      onChange={(e) => changerRole(u, e.target.value as Role)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] text-sm"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {LIBELLES_ROLES[r]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <Badge statut={u.actif ? "succes" : "neutre"}>{u.actif ? "Actif" : "Désactivé"}</Badge>
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                    <Badge statut={u.totpActif ? "succes" : "attention"}>{u.totpActif ? "Configuré" : "Non configuré"}</Badge>
                  </td>
                  <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-right whitespace-nowrap">
                    {u.totpActif && (
                      <button
                        onClick={() => reinitialiserTotp(u)}
                        className="text-xs font-bold text-[var(--color-warning)] bg-transparent border-none cursor-pointer mr-3"
                      >
                        Réinitialiser l'authenticator
                      </button>
                    )}
                    <button
                      onClick={() => basculerActif(u)}
                      className={`text-xs font-bold bg-transparent border-none cursor-pointer ${u.actif ? "text-[var(--color-danger)]" : "text-[var(--color-primary)]"}`}
                    >
                      {u.actif ? "Désactiver" : "Réactiver"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {resultats && resultats.length === 0 && (
          <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucun utilisateur.</div>
        )}
        {!resultats && !erreur && <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Chargement…</div>}
      </div>
    </div>
  );
}
