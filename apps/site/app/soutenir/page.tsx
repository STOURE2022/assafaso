import type { Metadata } from "next";
import { CalendarCheck, Gift, HandCoins } from "lucide-react";
import { CopyButton } from "../../components/CopyButton";

export const metadata: Metadata = { title: "Nous soutenir" };

const IBAN = "FR76 1870 6000 0097 5251 4198 992";

export default function Soutenir() {
  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Transparence financière</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Nous soutenir</h1>
          <p className="text-base text-brand-text max-w-3xl leading-relaxed">
            Découvrez les ressources financières officielles de l&apos;Association de Solidarité Familiale Soutra.
          </p>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            <article className="rounded-2xl bg-brand-beige/65 p-7 border border-brand-cream shadow-subtle space-y-3">
              <div className="w-11 h-11 rounded-xl bg-white text-brand-deep border border-brand-gold/40 flex items-center justify-center">
                <CalendarCheck className="w-5 h-5 text-brand-secondary" />
              </div>
              <span className="text-[11px] font-heading font-semibold uppercase tracking-wider text-brand-secondary">Ressource principale</span>
              <h2 className="font-heading font-bold text-lg text-brand-deep">Cotisations des membres</h2>
              <p className="text-sm text-brand-text leading-relaxed">
                Les cotisations mensuelles versées par les membres constituent la ressource financière principale
                permettant d&apos;assurer la continuité des actions d&apos;ASOFASO.
              </p>
            </article>

            <article className="rounded-2xl bg-brand-beige/65 p-7 border border-brand-cream shadow-subtle space-y-3">
              <div className="w-11 h-11 rounded-xl bg-white text-brand-deep border border-brand-gold/40 flex items-center justify-center">
                <Gift className="w-5 h-5 text-brand-secondary" />
              </div>
              <span className="text-[11px] font-heading font-semibold uppercase tracking-wider text-brand-secondary">Contributions &amp; transmission</span>
              <h2 className="font-heading font-bold text-lg text-brand-deep">Subventions, dons et legs</h2>
              <p className="text-sm text-brand-text leading-relaxed">
                L&apos;association peut recevoir des subventions, dons manuels, donations, legs ou être désignée comme
                bénéficiaire d&apos;une assurance vie.
              </p>
            </article>

            <article className="rounded-2xl bg-brand-beige/65 p-7 border border-brand-cream shadow-subtle space-y-3">
              <div className="w-11 h-11 rounded-xl bg-white text-brand-deep border border-brand-gold/40 flex items-center justify-center">
                <HandCoins className="w-5 h-5 text-brand-secondary" />
              </div>
              <span className="text-[11px] font-heading font-semibold uppercase tracking-wider text-brand-secondary">Engagement complémentaire</span>
              <h2 className="font-heading font-bold text-lg text-brand-deep">Souscriptions volontaires</h2>
              <p className="text-sm text-brand-text leading-relaxed">
                En complément de la cotisation obligatoire, les membres peuvent effectuer des souscriptions volontaires
                pour appuyer les projets de solidarité.
              </p>
            </article>
          </div>

          <div className="rounded-3xl bg-brand-deep text-white p-8 sm:p-10 shadow-lift border border-brand-gold/40">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-3">
                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-brand-gold/40 text-brand-gold text-xs font-heading font-semibold uppercase tracking-wider">
                  Coordonnées bancaires officielles
                </span>
                <h2 className="font-editorial font-semibold text-2xl sm:text-3xl">Virement bancaire officiel ASOFASO</h2>
                <p className="text-sm text-white/80 leading-relaxed">
                  Titulaire : <strong>Association de Solidarité Familiale Soutra (ASOFASO)</strong>. Pensez à indiquer
                  votre nom et l&apos;objet de votre versement (cotisation, don ou souscription volontaire) dans le
                  libellé du virement.
                </p>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/20 p-5 space-y-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-brand-gold font-heading font-semibold">IBAN officiel</p>
                    <p className="font-mono text-base sm:text-lg font-semibold tracking-wider text-white mt-1 select-all">{IBAN}</p>
                  </div>
                  <CopyButton texte={IBAN} libelle="Copier l'IBAN" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
