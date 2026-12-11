"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { ApiError, soumettreDemandeAdhesion } from "../services/api";

export function FormulaireAdhesion() {
  const [nom, setNom] = useState("");
  const [prenoms, setPrenoms] = useState("");
  const [telephone, setTelephone] = useState("");
  const [email, setEmail] = useState("");
  const [formuleSouhaitee, setFormuleSouhaitee] = useState<"Famille" | "Individuel">("Famille");
  const [message, setMessage] = useState("");
  const [majeur, setMajeur] = useState(false);
  const [accepteStatuts, setAccepteStatuts] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);

  const pretAEnvoyer = nom.trim() && prenoms.trim() && telephone.trim() && majeur && accepteStatuts;

  async function soumettre(e: React.FormEvent) {
    e.preventDefault();
    if (!pretAEnvoyer) {
      setErreur("Nom, prénoms, téléphone sont requis, et les deux cases ci-dessous doivent être cochées.");
      return;
    }
    setEnCours(true);
    setErreur(null);
    try {
      await soumettreDemandeAdhesion({
        nom: nom.trim(),
        prenoms: prenoms.trim(),
        telephone: telephone.trim(),
        email: email.trim() || undefined,
        formuleSouhaitee,
        message: message.trim() || undefined,
      });
      setEnvoye(true);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Une erreur est survenue, merci de réessayer.");
    } finally {
      setEnCours(false);
    }
  }

  if (envoye) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center shadow-card border border-brand-cream">
        <h2 className="font-editorial font-semibold text-xl text-brand-deep mb-2">Demande envoyée</h2>
        <p className="text-sm text-brand-text">
          Merci {prenoms} ! Votre demande d&apos;adhésion a bien été reçue et sera soumise au bureau, puis à
          l&apos;Assemblée Générale pour approbation.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={soumettre} className="rounded-3xl bg-brand-beige/55 p-6 sm:p-8 border border-brand-cream shadow-card flex flex-col gap-4">
      <div className="flex items-center gap-3 pb-4 border-b border-brand-gold/25">
        <div className="w-10 h-10 rounded-xl bg-brand-deep text-white flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-brand-gold" />
        </div>
        <div>
          <h2 className="font-heading font-bold text-base sm:text-lg text-brand-deep">Formulaire d&apos;adhésion</h2>
          <p className="text-xs text-brand-text">Votre demande sera transmise au bureau d&apos;ASOFASO</p>
        </div>
      </div>

      {erreur && <div className="text-sm text-red-600">{erreur}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex flex-col gap-1.5 text-xs font-heading font-semibold text-brand-deep">
          Nom *
          <input value={nom} onChange={(e) => setNom(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-white border border-brand-cream text-sm text-brand-ink focus:outline-none focus:border-brand-secondary" required />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-heading font-semibold text-brand-deep">
          Prénoms *
          <input value={prenoms} onChange={(e) => setPrenoms(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-white border border-brand-cream text-sm text-brand-ink focus:outline-none focus:border-brand-secondary" required />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-heading font-semibold text-brand-deep">
          Téléphone *
          <input value={telephone} onChange={(e) => setTelephone(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-white border border-brand-cream text-sm text-brand-ink focus:outline-none focus:border-brand-secondary" required />
        </label>
        <label className="flex flex-col gap-1.5 text-xs font-heading font-semibold text-brand-deep">
          E-mail (facultatif)
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-white border border-brand-cream text-sm text-brand-ink focus:outline-none focus:border-brand-secondary" />
        </label>
      </div>

      <label className="flex flex-col gap-1.5 text-xs font-heading font-semibold text-brand-deep">
        Formule souhaitée
        <select
          value={formuleSouhaitee}
          onChange={(e) => setFormuleSouhaitee(e.target.value as "Famille" | "Individuel")}
          className="px-3.5 py-2.5 rounded-xl bg-white border border-brand-cream text-sm text-brand-ink focus:outline-none focus:border-brand-secondary"
        >
          <option value="Famille">Famille</option>
          <option value="Individuel">Individuel</option>
        </select>
      </label>

      <label className="flex flex-col gap-1.5 text-xs font-heading font-semibold text-brand-deep">
        Message (facultatif)
        <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} className="px-3.5 py-2.5 rounded-xl bg-white border border-brand-cream text-sm text-brand-ink focus:outline-none focus:border-brand-secondary resize-y" />
      </label>

      <div className="space-y-2.5 pt-1">
        <label className="flex items-start gap-2.5 text-xs sm:text-sm text-brand-text cursor-pointer">
          <input type="checkbox" checked={majeur} onChange={(e) => setMajeur(e.target.checked)} className="mt-1 rounded border-brand-cream text-brand-deep focus:ring-brand-secondary" />
          <span>Je certifie être âgé(e) d&apos;au moins 18 ans et jouir de mes droits civiques.</span>
        </label>
        <label className="flex items-start gap-2.5 text-xs sm:text-sm text-brand-text cursor-pointer">
          <input type="checkbox" checked={accepteStatuts} onChange={(e) => setAccepteStatuts(e.target.checked)} className="mt-1 rounded border-brand-cream text-brand-deep focus:ring-brand-secondary" />
          <span>J&apos;accepte les statuts et le règlement intérieur d&apos;ASOFASO (neutralité religieuse et refus de toute discrimination).</span>
        </label>
      </div>

      <button
        type="submit"
        disabled={!pretAEnvoyer || enCours}
        className="btn-sheen rounded-xl bg-brand-deep text-white px-6 py-3.5 text-sm font-heading font-semibold w-fit hover:bg-brand-secondary transition disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {enCours ? "Envoi…" : "Envoyer ma demande d'adhésion"}
      </button>
    </form>
  );
}
