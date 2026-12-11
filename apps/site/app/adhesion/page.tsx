import type { Metadata } from "next";
import { FormulaireAdhesion } from "../../components/FormulaireAdhesion";
import { WhatsappCard } from "../../components/WhatsappCard";
import { listerContactsWhatsapp, listerDirigeants } from "../../services/api";

export const metadata: Metadata = { title: "Adhésion" };

export default async function Adhesion() {
  const [contacts, dirigeants] = await Promise.all([listerContactsWhatsapp(), listerDirigeants()]);
  const president = dirigeants.find((d) => d.fonction.toLowerCase().includes("président"));
  const presidentNom = president ? `${president.prenom} ${president.nom}` : "du Président";

  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Rejoindre ASOFASO</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Adhérer à ASOFASO</h1>
          <p className="text-base text-brand-text max-w-3xl leading-relaxed">
            L&apos;adhésion à l&apos;Association de Solidarité Familiale Soutra est libre et volontaire. Découvrez les
            conditions statutaires officielles et contactez directement l&apos;équipe sur WhatsApp.
          </p>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-6 space-y-6">
              <div>
                <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Règles statutaires</span>
                <h2 className="font-editorial font-semibold text-2xl sm:text-3xl text-brand-deep mt-2">Conditions et procédure d&apos;adhésion</h2>
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl bg-brand-beige/65 p-5 border border-brand-cream flex items-start gap-4">
                  <div className="w-9 h-9 rounded-xl bg-white text-brand-deep font-heading font-bold text-sm flex items-center justify-center shrink-0 border border-brand-gold/40">1</div>
                  <div>
                    <h3 className="font-heading font-bold text-sm sm:text-base text-brand-deep">Adhésion libre et volontaire</h3>
                    <p className="text-xs sm:text-sm text-brand-text mt-1 leading-relaxed">
                      Toute personne souhaitant contribuer aux missions solidaires d&apos;ASOFASO peut présenter sa candidature.
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl bg-brand-beige/65 p-5 border border-brand-cream flex items-start gap-4">
                  <div className="w-9 h-9 rounded-xl bg-white text-brand-deep font-heading font-bold text-sm flex items-center justify-center shrink-0 border border-brand-gold/40">2</div>
                  <div>
                    <h3 className="font-heading font-bold text-sm sm:text-base text-brand-deep">Critères d&apos;éligibilité</h3>
                    <p className="text-xs sm:text-sm text-brand-text mt-1 leading-relaxed">
                      Être âgé(e) d&apos;<strong>au moins 18 ans</strong>, jouir de ses droits civiques, et accepter les
                      statuts ainsi que le règlement intérieur de l&apos;association.
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl bg-brand-beige/65 p-5 border border-brand-cream flex items-start gap-4">
                  <div className="w-9 h-9 rounded-xl bg-white text-brand-deep font-heading font-bold text-sm flex items-center justify-center shrink-0 border border-brand-gold/40">3</div>
                  <div>
                    <h3 className="font-heading font-bold text-sm sm:text-base text-brand-deep">Validation par le bureau et l&apos;Assemblée Générale</h3>
                    <p className="text-xs sm:text-sm text-brand-text mt-1 leading-relaxed">
                      La demande d&apos;adhésion est adressée au Président ({presidentNom}), puis soumise à l&apos;Assemblée
                      Générale pour approbation.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-brand-beige p-5 border border-brand-gold/30 text-xs sm:text-sm text-brand-text">
                <strong className="text-brand-deep">Cotisations :</strong> les membres s&apos;acquittent d&apos;une
                cotisation mensuelle (montant exact confirmé après validation de votre dossier).
              </div>
            </div>

            <div className="lg:col-span-6">
              <FormulaireAdhesion />
            </div>
          </div>

          {contacts.length > 0 && (
            <div className="pt-8 border-t border-brand-beige">
              <div className="max-w-2xl mx-auto text-center">
                <h2 className="font-editorial font-semibold text-3xl sm:text-4xl text-brand-deep">Vous souhaitez rejoindre ASOFASO ?</h2>
                <p className="text-sm sm:text-base text-brand-text leading-relaxed mt-3">
                  Notre équipe est disponible pour répondre à vos questions et vous accompagner dans votre démarche
                  d&apos;adhésion. Contactez-nous directement sur WhatsApp.
                </p>
              </div>
              <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                {contacts.map((ct) => (
                  <WhatsappCard key={ct.id} contact={ct} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
