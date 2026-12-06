import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../lib/api";

interface Categorie {
  categorie: string;
  titre: string;
  libelleRoles: string;
  dansApp: boolean;
  push: boolean;
}

type PermissionNavigateur = "defaut" | "accordee" | "refusee" | "indisponible";

function permissionActuelle(): PermissionNavigateur {
  if (!("Notification" in window)) return "indisponible";
  if (Notification.permission === "granted") return "accordee";
  if (Notification.permission === "denied") return "refusee";
  return "defaut";
}

export function PreferencesNotifications() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Categorie[] | null>(null);
  const [permission, setPermission] = useState<PermissionNavigateur>(permissionActuelle);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    api<{ resultats: Categorie[] }>("/notifications/preferences")
      .then((d) => setCategories(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, []);

  async function demanderPermission() {
    if (!("Notification" in window)) return;
    const resultat = await Notification.requestPermission();
    setPermission(resultat === "granted" ? "accordee" : resultat === "denied" ? "refusee" : "defaut");
  }

  async function basculer(categorie: string, champ: "dansApp" | "push", valeur: boolean) {
    setCategories((liste) => liste?.map((c) => (c.categorie === categorie ? { ...c, [champ]: valeur } : c)) ?? liste);
    try {
      await api("/notifications/preferences", { method: "PUT", body: JSON.stringify({ categorie, [champ]: valeur }) });
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  const pushDisponible = permission === "accordee";
  const banniere =
    permission === "accordee"
      ? { fond: "var(--color-success-bg)", bordure: "var(--color-success)", texte: "var(--color-success)", titre: "Notifications du navigateur activées sur cet appareil" }
      : permission === "refusee"
        ? { fond: "var(--color-danger-bg)", bordure: "var(--color-danger)", texte: "var(--color-danger)", titre: "Notifications bloquées par le navigateur" }
        : { fond: "var(--color-warning-bg)", bordure: "var(--color-warning)", texte: "var(--color-warning)", titre: "Notifications du navigateur désactivées sur cet appareil" };

  return (
    <div className="max-w-3xl flex flex-col gap-5">
      <button onClick={() => navigate(-1)} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← Retour
      </button>

      <div>
        <h1 className="text-2xl font-extrabold m-0">Préférences de notification</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-xl">
          Choisissez, pour chaque catégorie qui vous concerne, si vous voulez la voir dans le centre de notifications et/ou recevoir une
          alerte du navigateur sur cet appareil. Les catégories affichées dépendent de votre rôle.
        </p>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      <div
        className="rounded-2xl p-4.5 flex justify-between items-center gap-4 flex-wrap"
        style={{ background: banniere.fond, border: `1px solid ${banniere.bordure}` }}
      >
        <div className="max-w-[480px]">
          <div className="font-extrabold text-sm" style={{ color: banniere.texte }}>
            {banniere.titre}
          </div>
          <p className="text-[13px] text-[var(--color-text-muted)] mt-1 mb-0">
            {permission === "refusee"
              ? "Autorisez les notifications pour ce site dans les réglages de votre navigateur pour les réactiver."
              : "Fonctionne pendant que l'application est ouverte dans un onglet. Les alertes reçues l'application fermée arriveront avec une mise à jour ultérieure."}
          </p>
        </div>
        {permission !== "refusee" && (
          <button
            onClick={demanderPermission}
            disabled={permission === "accordee"}
            className="rounded-lg border-none px-4.5 py-2.5 text-sm font-bold cursor-pointer disabled:opacity-60 disabled:cursor-default"
            style={{ background: permission === "accordee" ? "var(--color-surface)" : "var(--color-primary)", color: permission === "accordee" ? "var(--color-text)" : "#fff" }}
          >
            {permission === "accordee" ? "Activées" : "Activer les notifications du navigateur"}
          </button>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-hidden overflow-x-auto">
        {!categories && !erreur && <div className="p-6 text-center text-sm text-[var(--color-text-muted)]">Chargement…</div>}
        {categories && (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Catégorie</th>
                <th className="py-2.5 px-3 border-b border-[var(--color-border)] text-center">Dans l'app</th>
                <th className="py-2.5 px-3 border-b border-[var(--color-border)] text-center">Navigateur</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.categorie}>
                  <td className="py-3 px-3 border-b border-[var(--color-border)]">
                    <div className="font-semibold">{c.titre}</div>
                    <div className="text-xs text-[var(--color-text-muted)] mt-0.5">{c.libelleRoles}</div>
                  </td>
                  <td className="py-3 px-3 border-b border-[var(--color-border)] text-center">
                    <label aria-label={`Dans l'app — ${c.titre}`}>
                      <input
                        type="checkbox"
                        checked={c.dansApp}
                        onChange={(e) => basculer(c.categorie, "dansApp", e.target.checked)}
                        className="w-[17px] h-[17px]"
                      />
                    </label>
                  </td>
                  <td className="py-3 px-3 border-b border-[var(--color-border)] text-center">
                    <label aria-label={`Navigateur — ${c.titre}`}>
                      <input
                        type="checkbox"
                        checked={pushDisponible && c.push}
                        disabled={!pushDisponible}
                        onChange={(e) => basculer(c.categorie, "push", e.target.checked)}
                        className="w-[17px] h-[17px]"
                      />
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 text-xs text-[var(--color-text-muted)] flex flex-col gap-1">
        <div>
          <strong className="text-[var(--color-text)]">Résumé quotidien :</strong> calculé chaque matin selon ce qu'il reste à faire.
        </div>
        <div>
          <strong className="text-[var(--color-text)]">Dans l'app :</strong> toujours consultable dans le centre de notifications
          (cloche), même sans alerte navigateur activée.
        </div>
      </div>
    </div>
  );
}
