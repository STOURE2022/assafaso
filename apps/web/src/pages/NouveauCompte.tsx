import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { api, ApiError } from "../lib/api";

export function NouveauCompte() {
  const navigate = useNavigate();
  const [valeurs, setValeurs] = useState({
    numero: "",
    nomPayeur: "",
    prenomsPayeur: "",
    formule: "Individuel",
    debutCotisation: new Date().toISOString().slice(0, 7),
    dateNaissanceTitulaire: "",
    fraisAdhesion: "",
    telephone: "",
    telephone2: "",
    telephone3: "",
    telephone4: "",
    email: "",
  });
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  async function soumettre(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    try {
      await api("/comptes", {
        method: "POST",
        body: JSON.stringify({
          ...valeurs,
          numero: Number(valeurs.numero),
          debutCotisation: `${valeurs.debutCotisation}-01`,
          dateNaissanceTitulaire: valeurs.dateNaissanceTitulaire || null,
          fraisAdhesionDus: valeurs.fraisAdhesion.trim() ? Math.round(Number(valeurs.fraisAdhesion.replace(",", ".")) * 100) : undefined,
        }),
      });
      navigate(`/comptes/${valeurs.numero}`);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la création.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="max-w-lg flex flex-col gap-5">
      <button
        onClick={() => navigate("/comptes")}
        className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]"
      >
        ← Retour aux comptes
      </button>
      <h1 className="text-2xl font-extrabold m-0">Nouveau compte</h1>

      <form onSubmit={soumettre} className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 flex flex-col gap-4">
        <Input
          label="N° adhérent (6 chiffres)"
          required
          pattern="[0-9]{6}"
          value={valeurs.numero}
          onChange={(e) => setValeurs((v) => ({ ...v, numero: e.target.value }))}
          erreur={erreur ?? undefined}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Nom"
            required
            value={valeurs.nomPayeur}
            onChange={(e) => setValeurs((v) => ({ ...v, nomPayeur: e.target.value }))}
          />
          <Input
            label="Prénoms"
            required
            value={valeurs.prenomsPayeur}
            onChange={(e) => setValeurs((v) => ({ ...v, prenomsPayeur: e.target.value }))}
          />
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Formule
          <select
            value={valeurs.formule}
            onChange={(e) => setValeurs((v) => ({ ...v, formule: e.target.value }))}
            className="text-base px-3 py-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]"
          >
            <option value="Individuel">Individuel</option>
            <option value="Famille">Famille</option>
          </select>
        </label>
        <Input
          label="Début de cotisation"
          type="month"
          required
          value={valeurs.debutCotisation}
          onChange={(e) => setValeurs((v) => ({ ...v, debutCotisation: e.target.value }))}
        />
        {valeurs.formule === "Individuel" && (
          <Input
            label="Date de naissance du titulaire (optionnel — droits d'entrée senior 65-74 ans)"
            type="date"
            value={valeurs.dateNaissanceTitulaire}
            onChange={(e) => setValeurs((v) => ({ ...v, dateNaissanceTitulaire: e.target.value }))}
          />
        )}
        <Input
          label="Frais d'adhésion dus (optionnel — calculé automatiquement selon la formule et l'âge sinon)"
          type="number"
          step="0.01"
          min="0"
          value={valeurs.fraisAdhesion}
          onChange={(e) => setValeurs((v) => ({ ...v, fraisAdhesion: e.target.value }))}
        />
        <Input label="Téléphone" value={valeurs.telephone} onChange={(e) => setValeurs((v) => ({ ...v, telephone: e.target.value }))} />
        <Input label="Téléphone 2 (facultatif)" value={valeurs.telephone2} onChange={(e) => setValeurs((v) => ({ ...v, telephone2: e.target.value }))} />
        <Input label="Téléphone 3 (facultatif)" value={valeurs.telephone3} onChange={(e) => setValeurs((v) => ({ ...v, telephone3: e.target.value }))} />
        <Input label="Téléphone 4 (facultatif)" value={valeurs.telephone4} onChange={(e) => setValeurs((v) => ({ ...v, telephone4: e.target.value }))} />
        <Input label="E-mail" type="email" value={valeurs.email} onChange={(e) => setValeurs((v) => ({ ...v, email: e.target.value }))} />
        <div className="flex gap-2 justify-end pt-2">
          <Button type="submit" disabled={enCours}>
            {enCours ? "Création…" : "Créer le compte"}
          </Button>
        </div>
      </form>
    </div>
  );
}
