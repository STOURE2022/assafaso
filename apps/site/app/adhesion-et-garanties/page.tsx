import type { Metadata } from "next";
import { CalendarClock, Euro, Phone, ShieldCheck, Siren } from "lucide-react";
import { Reveal } from "../../components/Reveal";
import { tarifsGaranties } from "../../data/tarifsGaranties";
import { obtenirCelluleDeVeille } from "../../services/api";

export const metadata: Metadata = { title: "Adhésion et garanties" };

function euros(montant: number): string {
  return montant.toLocaleString("fr-FR") + " €";
}

export default async function AdhesionEtGaranties() {
  const { asofaso, laVoieEternelle, tableauRecapitulatif, calendrierDeduit } = tarifsGaranties;
  const celluleDeVeille = await obtenirCelluleDeVeille();

  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Tarifs &amp; garanties</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Adhésion et garanties</h1>
          <p className="text-base text-brand-text max-w-3xl leading-relaxed">
            Montants, délais et garanties officiels d&apos;ASOFASO et de son partenaire La Voie Éternelle, repris tels
            qu&apos;indiqués sur le document de référence remis aux adhérents.
          </p>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          {/* Frais d'adhésion & cotisation */}
          <Reveal className="space-y-6">
            <div className="flex items-center gap-3">
              <Euro className="w-5 h-5 text-brand-gold" />
              <h2 className="font-editorial font-semibold text-2xl sm:text-3xl text-brand-deep">Frais d&apos;adhésion et cotisation — ASOFASO</h2>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-brand-cream">
              <table className="w-full text-sm text-left min-w-[560px]">
                <thead>
                  <tr className="bg-brand-beige text-brand-deep font-heading text-xs uppercase tracking-wider">
                    <th className="px-5 py-3">Tranche d&apos;âge du nouvel adhérent</th>
                    <th className="px-5 py-3">Frais d&apos;adhésion</th>
                    <th className="px-5 py-3">Délai de carence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-cream">
                  {Object.values(asofaso.adhesion).map((ligne) => (
                    <tr key={ligne.trancheAge}>
                      <td className="px-5 py-4 font-medium text-brand-deep">{ligne.trancheAge}</td>
                      <td className="px-5 py-4">{euros(ligne.fraisEur)}</td>
                      <td className="px-5 py-4 text-brand-text">{ligne.delaiCarence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-2xl bg-brand-beige/65 p-5 sm:p-6 border border-brand-cream text-sm text-brand-text">
              <strong className="text-brand-deep">Cotisation :</strong> {euros(asofaso.cotisation.montantMensuelEur)}/mois{" "}
              {asofaso.cotisation.base}, soit {euros(asofaso.cotisation.montantAnnuelEur)}/an.
            </div>
            <p className="text-xs sm:text-sm text-brand-text/90 italic">
              Tout changement de situation (adresse, mariage, naissance, divorce, décès) doit être signalé dans un délai
              de {asofaso.declarationChangementSituationJours} jours.
            </p>
          </Reveal>

          {/* Cellule de veille */}
          <Reveal className="rounded-3xl bg-brand-deep text-white p-7 sm:p-10 shadow-lift border border-brand-gold/30">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center gap-2.5">
                  <Siren className="w-5 h-5 text-brand-gold" />
                  <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-gold">
                    Cellule de veille — {celluleDeVeille.disponibilite}
                  </span>
                </div>
                <h2 className="font-editorial font-semibold text-2xl sm:text-3xl">En cas de décès d&apos;un adhérent, en France ou hors de France</h2>
                <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                  Une cellule de veille active {celluleDeVeille.disponibilite} apporte un soutien{" "}
                  {celluleDeVeille.soutien.join(", ")} à la famille.
                </p>
              </div>
              <div className="lg:col-span-5 space-y-3">
                {celluleDeVeille.contacts.map((contact) => (
                  <a
                    key={contact.telHref}
                    href={contact.telHref}
                    className="flex items-center gap-3 rounded-xl bg-white/10 border border-brand-gold/30 px-4 py-3.5 hover:bg-white/15 transition no-underline text-white"
                  >
                    <Phone className="w-4 h-4 text-brand-gold shrink-0" />
                    <span>
                      <span className="block font-heading font-semibold text-sm">{contact.nom}</span>
                      <span className="block text-xs text-white/80">{contact.telAffiche}</span>
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </Reveal>

          {/* Garanties ASOFASO */}
          <Reveal className="space-y-6">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-brand-gold" />
              <h2 className="font-editorial font-semibold text-2xl sm:text-3xl text-brand-deep">Garanties ASOFASO</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-brand-beige/65 p-6 border border-brand-cream space-y-2.5">
                <h3 className="font-heading font-bold text-brand-deep">Décès en moins de 6 mois d&apos;adhésion</h3>
                <ul className="text-sm text-brand-text space-y-1.5 leading-relaxed">
                  <li>Prise en charge de l&apos;inhumation en France à hauteur de {euros(asofaso.decesMoinsDe6MoisAdhesion.inhumationFranceEur)}.</li>
                  <li>Prise en charge du rapatriement du corps à hauteur de {euros(asofaso.decesMoinsDe6MoisAdhesion.rapatriementCorpsEur)}.</li>
                  <li>Billet aller-retour de l&apos;accompagnateur : {asofaso.decesMoinsDe6MoisAdhesion.billetAccompagnateur.toLowerCase()}.</li>
                </ul>
              </div>
              <div className="rounded-2xl bg-brand-beige/65 p-6 border border-brand-cream space-y-2.5">
                <h3 className="font-heading font-bold text-brand-deep">Aide financière au bout de 6 mois de carence après l&apos;adhésion</h3>
                <p className="text-sm text-brand-text leading-relaxed">
                  Aide financière de {euros(asofaso.aideFamilleSansCondition.montantEur)} aux familles ({asofaso.aideFamilleSansCondition.beneficiaires}) pour{" "}
                  {asofaso.aideFamilleSansCondition.usage}.
                </p>
                <p className="text-xs text-brand-text/90 bg-[#FCF2C7] rounded-lg px-3 py-2 border border-brand-gold/30">
                  N.B. : {asofaso.aideFamilleSansCondition.exclusion}
                </p>
              </div>
            </div>
          </Reveal>

          {/* La Voie Éternelle */}
          <Reveal className="space-y-6">
            <div className="flex items-center gap-3">
              <a
                href="https://lavoie-eternelle.fr/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Site de La Voie Éternelle (nouvel onglet)"
                className="w-10 h-10 rounded-full overflow-hidden shrink-0 border border-brand-gold/30"
              >
                <img src="/partenaires/la-voie-eternelle.jpg" alt="" className="w-full h-full object-cover" />
              </a>
              <h2 className="font-editorial font-semibold text-2xl sm:text-3xl text-brand-deep">
                Garanties du partenaire{" "}
                <a
                  href="https://lavoie-eternelle.fr/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-brand-gold/50 hover:decoration-brand-gold hover:text-brand-secondary transition"
                >
                  La Voie Éternelle
                </a>
              </h2>
            </div>
            <p className="text-sm text-brand-text leading-relaxed max-w-3xl">
              {laVoieEternelle.fraisAdhesion} Délai de carence : {laVoieEternelle.delaiCarenceJours} jours (6 mois)
              obligatoire pour tout nouvel adhérent ({laVoieEternelle.exceptionCarence.toLowerCase()}). Tout changement de
              situation doit être signalé dans un délai de {laVoieEternelle.declarationChangementSituationJours} jours.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-2xl bg-brand-beige/65 p-6 border border-brand-cream space-y-2">
                <h3 className="font-heading font-bold text-brand-deep text-sm">Décès dans le pays d&apos;origine</h3>
                <p className="text-sm text-brand-text leading-relaxed">
                  Aide financière de {euros(laVoieEternelle.decesPaysOrigine.aideFamillesEur)}. Délai de traitement du
                  dossier : {laVoieEternelle.decesPaysOrigine.delaiTraitementDossierJours} jours.
                </p>
              </div>
              <div className="rounded-2xl bg-brand-beige/65 p-6 border border-brand-cream space-y-2">
                <h3 className="font-heading font-bold text-brand-deep text-sm">Décès hors France et hors pays d&apos;origine</h3>
                <p className="text-sm text-brand-text leading-relaxed">
                  Remboursement des frais d&apos;obsèques sur présentation de facture, à hauteur de{" "}
                  {euros(laVoieEternelle.decesHorsFranceHorsPaysOrigine.remboursementObsequesSurFacturePlafondEur)}.
                </p>
              </div>
              <div className="rounded-2xl bg-brand-beige/65 p-6 border border-brand-cream space-y-2">
                <h3 className="font-heading font-bold text-brand-deep text-sm">Décès en France</h3>
                <ul className="text-sm text-brand-text space-y-1 leading-relaxed">
                  <li>Inhumation en France : {euros(laVoieEternelle.decesEnFrance.inhumationEur)}.</li>
                  <li>Rapatriement du corps : {euros(laVoieEternelle.decesEnFrance.rapatriementCorpsEur)}.</li>
                  <li>Billet aller-retour accompagnateur plafonné à {euros(laVoieEternelle.decesEnFrance.billetAllerRetourAccompagnateurPlafondEur)}.</li>
                </ul>
              </div>
            </div>
            <div className="rounded-2xl bg-brand-beige/65 p-6 border border-brand-cream space-y-2.5">
              <h3 className="font-heading font-bold text-brand-deep text-sm">Aide financière conditionnée à 3 ans d&apos;ancienneté</h3>
              <p className="text-sm text-brand-text leading-relaxed">
                {euros(laVoieEternelle.aideConditionneeTroisAnsAnciennete.souscriptionAvant65AnsEur)} pour une souscription
                avant l&apos;âge de 65 ans ; {euros(laVoieEternelle.aideConditionneeTroisAnsAnciennete.souscriptionAPartirDe65AnsEur)}{" "}
                pour une souscription à partir de 65 ans.
              </p>
              <p className="text-xs text-brand-text/80 italic">{laVoieEternelle.aideConditionneeTroisAnsAnciennete.note65Ans}</p>
              <p className="text-xs text-brand-text/90 bg-[#FCF2C7] rounded-lg px-3 py-2 border border-brand-gold/30 inline-block">
                N.B. : {laVoieEternelle.aideConditionneeTroisAnsAnciennete.exclusion}
              </p>
            </div>
          </Reveal>

          {/* Tableau récapitulatif */}
          <Reveal className="space-y-4">
            <h2 className="font-editorial font-semibold text-2xl sm:text-3xl text-brand-deep">Tableau récapitulatif des aides financières</h2>
            <div className="space-y-6">
              {tableauRecapitulatif.map((ligne) => (
                <div key={ligne.formule} className="overflow-x-auto rounded-2xl border border-brand-cream">
                  <table className="w-full text-sm text-left min-w-[640px]">
                    <thead>
                      <tr className="text-brand-deep font-heading text-xs uppercase tracking-wider">
                        <th className="px-5 py-3 bg-brand-beige" colSpan={2}>{ligne.formule}</th>
                        <th className="px-5 py-3 bg-[#FDE8CC]" colSpan={2}>La Voie Éternelle</th>
                        <th className="px-5 py-3 bg-[#D9ECF7]">&nbsp;</th>
                      </tr>
                      <tr className="text-brand-deep font-heading text-xs uppercase tracking-wider">
                        <th className="px-5 py-3 bg-brand-beige">Pays</th>
                        <th className="px-5 py-3 bg-[#FDE8CC]">Plafond billet</th>
                        <th className="px-5 py-3 bg-[#FDE8CC]">Aide aux familles</th>
                        <th className="px-5 py-3 bg-[#FDE8CC]">Assistance financière (décès pays d&apos;origine)</th>
                        <th className="px-5 py-3 bg-[#D9ECF7]">ASOFASO — toute situation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-cream">
                      <tr>
                        <td className="px-5 py-4 font-medium text-brand-deep">{ligne.pays}</td>
                        <td className="px-5 py-4">{euros(ligne.plafondBilletEur)}</td>
                        <td className="px-5 py-4">{euros(ligne.aideFamillesEur)}</td>
                        <td className="px-5 py-4">{euros(ligne.assistanceFinanciereDecesPaysOrigineEur)}</td>
                        <td className="px-5 py-4">{euros(ligne.asofasoTouteSituationEur)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
            <p className="text-xs text-brand-text/80 italic">
              Intitulés des formules repris tels quels du document source (la formulation « +64 ans nouvel adhérent »
              n&apos;est pas reformulée pour correspondre aux tranches d&apos;âge des frais d&apos;adhésion ci-dessus).
            </p>
          </Reveal>

          {/* Calendrier déduit */}
          <Reveal className="space-y-5">
            <div className="flex items-center gap-3">
              <CalendarClock className="w-5 h-5 text-brand-gold" />
              <h2 className="font-editorial font-semibold text-2xl sm:text-3xl text-brand-deep">Comment s&apos;articulent les deux garanties ?</h2>
            </div>
            <p className="text-xs sm:text-sm text-brand-text/90 italic max-w-3xl">
              Lecture de synthèse établie par recoupement des informations ci-dessus, à titre pédagogique — elle ne
              remplace pas et ne constitue pas une clause officielle du règlement.
            </p>
            <div className="space-y-3">
              {calendrierDeduit.map((etape, idx) => (
                <div key={etape.periode} className="flex items-start gap-4 rounded-2xl bg-brand-beige/65 p-5 border border-brand-cream">
                  <div className="w-8 h-8 rounded-xl bg-white text-brand-deep font-heading font-bold text-sm flex items-center justify-center shrink-0 border border-brand-gold/40">
                    {idx + 1}
                  </div>
                  <div>
                    <p className="font-heading font-semibold text-sm text-brand-deep">
                      {etape.periode} — <span className="text-brand-secondary">{etape.intervenant}</span>
                    </p>
                    <p className="text-sm text-brand-text mt-1 leading-relaxed">{etape.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
