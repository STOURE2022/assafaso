import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV } from "../lib/exporter";

interface LigneCompte {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  formule: "Famille" | "Individuel";
  telephone: string | null;
  email: string | null;
}

interface ReponseListe {
  total: number;
  resultats: LigneCompte[];
}

export function ComptesAdherents() {
  const [comptes, setComptes] = useState<LigneCompte[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState<"tous" | "actifs" | "inactifs">("tous");
  const [edition, setEdition] = useState<number | null>(null);
  const [brouillon, setBrouillon] = useState("");
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false);

  async function charger() {
    try {
      const donnees = await api<ReponseListe>(`/comptes?taille=100`);
      setComptes(donnees.resultats);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de chargement.");
    }
  }

  useEffect(() => {
    charger();
  }, []);

  async function enregistrer(numero: number) {
    setEnregistrementEnCours(true);
    try {
      await api(`/comptes/${numero}`, { method: "PUT", body: JSON.stringify({ email: brouillon.trim() || null }) });
      setComptes((prev) => prev && prev.map((c) => (c.numero === numero ? { ...c, email: brouillon.trim() || null } : c)));
      setEdition(null);
      setBrouillon("");
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de l'enregistrement.");
    } finally {
      setEnregistrementEnCours(false);
    }
  }

  function exporter() {
    if (!comptes) return;
    const sansAcces = comptes.filter((c) => !c.email);
    exporterCSV({
      nomFichier: `asofaso-comptes-sans-acces-${new Date().toISOString().slice(0, 10)}.csv`,
      titre: "Comptes sans accès à l'espace adhérent",
      typeAudit: "comptes_adherents.sans_acces",
      colonnes: [
        { cle: "numero", titre: "N° compte" },
        { cle: "nomPayeur", titre: "Nom" },
        { cle: "prenomsPayeur", titre: "Prénoms" },
        { cle: "formule", titre: "Formule" },
        { cle: "telephone", titre: "Téléphone" },
      ],
      lignes: sansAcces as unknown as Record<string, unknown>[],
    });
  }

  const nbTotal = comptes?.length ?? 0;
  const nbActives = comptes?.filter((c) => !!c.email).length ?? 0;
  const nbInactives = nbTotal - nbActives;

  const lignes = (comptes ?? [])
    .filter((c) => filtre === "tous" || (filtre === "actifs" ? !!c.email : !c.email))
    .filter((c) => {
      const r = recherche.trim().toLowerCase();
      if (!r) return true;
      return String(c.numero).includes(r) || c.nomPayeur.toLowerCase().includes(r) || c.prenomsPayeur.toLowerCase().includes(r);
    });

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Comptes adhérents — accès</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-[560px]">
            Activez l'accès à l'espace adhérent en renseignant l'e-mail de chaque compte. L'adhérent pourra ensuite se
            connecter lui-même avec un lien à usage unique.
          </p>
        </div>
        <Link to="/comptes" className="text-sm font-semibold self-center">
          ← Retour aux comptes
        </Link>
      </div>

      <div className="flex flex-wrap items-start gap-3">
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5 py-3.5">
          <div className="text-xs font-bold text-[var(--color-text-muted)]">Accès activés</div>
          <div className="text-xl font-extrabold mt-0.5">
            {nbActives} <span className="text-sm font-semibold text-[var(--color-text-muted)]">/ {nbTotal}</span>
          </div>
        </div>
        <div className="flex-1" />
        <Button variante="secondaire" onClick={exporter} disabled={!comptes}>
          ⬇ Exporter les comptes sans accès ({nbInactives})
        </Button>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 flex flex-col gap-4">
        <div className="flex flex-wrap gap-2.5 items-center">
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un compte, un nom…"
            className="flex-[999_1_280px] min-w-0 px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] text-sm"
          />
          <select
            value={filtre}
            onChange={(e) => setFiltre(e.target.value as "tous" | "actifs" | "inactifs")}
            className="px-3.5 py-2.5 rounded-[10px] border border-[var(--color-border)] bg-white text-sm"
          >
            <option value="tous">Tous</option>
            <option value="actifs">Accès activé</option>
            <option value="inactifs">Accès non activé</option>
          </select>
        </div>

        {!comptes && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

        {comptes && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">N° compte</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Titulaire</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">Formule</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]">E-mail</th>
                  <th className="py-2.5 px-3 border-b border-[var(--color-border)]"></th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((c) => (
                  <tr key={c.numero}>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-mono text-sm">{c.numero}</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm font-semibold">
                      {c.nomPayeur} {c.prenomsPayeur}
                    </td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm text-[var(--color-text-muted)]">{c.formule}</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">
                      {edition === c.numero ? (
                        <div className="flex items-center gap-2">
                          <input
                            value={brouillon}
                            onChange={(e) => setBrouillon(e.target.value)}
                            placeholder="adresse@exemple.fr"
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] text-[13px] w-[220px]"
                          />
                          <button
                            onClick={() => enregistrer(c.numero)}
                            disabled={enregistrementEnCours}
                            className="bg-[var(--color-primary)] text-white border-none rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            Enregistrer
                          </button>
                        </div>
                      ) : (
                        <span className={c.email ? "font-semibold" : "italic text-[var(--color-text-muted)]"}>
                          {c.email ?? "Non renseigné"}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-right">
                      {edition !== c.numero && (
                        <button
                          onClick={() => {
                            setEdition(c.numero);
                            setBrouillon(c.email ?? "");
                          }}
                          className="bg-transparent border-none text-[var(--color-primary)] text-[13px] font-bold cursor-pointer"
                        >
                          {c.email ? "Modifier" : "Définir l'e-mail"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lignes.length === 0 && (
              <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucun compte ne correspond à ces filtres.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
