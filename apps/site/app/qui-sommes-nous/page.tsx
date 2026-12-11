import type { Metadata } from "next";
import Link from "next/link";
import { Award, FileText, Gavel, Users } from "lucide-react";
import { listerMissions } from "../../services/api";

export const metadata: Metadata = { title: "Qui sommes-nous" };

const PILIERS = [
  { Icone: Users, titre: "Caractère social", texte: "Une vocation d'accompagnement et de soutien concret auprès des familles et des personnes vulnérables." },
  { Icone: Award, titre: "But non lucratif", texte: "L'intégralité des ressources est dédiée aux missions sociales et au fonctionnement statutaire." },
  { Icone: Gavel, titre: "Fonctionnement démocratique", texte: "Les décisions majeures et l'approbation des nouvelles adhésions sont soumises à l'Assemblée Générale." },
  { Icone: FileText, titre: "Historique détaillé", texte: "La date précise de déclaration et les archives historiques seront complétées depuis les statuts déposés." },
];

export default async function QuiSommesNous() {
  const missions = await listerMissions();

  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Identité institutionnelle</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Qui sommes-nous ?</h1>
          <p className="text-base sm:text-lg text-brand-text max-w-3xl leading-relaxed">
            L&apos;<strong>Association de Solidarité Familiale Soutra (A.SO.FA.SO.)</strong> est une association à
            caractère social et à but non lucratif fondée sur l&apos;entraide, la dignité humaine et la solidarité.
          </p>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-6 space-y-5">
              <h2 className="font-editorial font-semibold text-2xl sm:text-3xl text-brand-deep">
                Principes fondateurs et règles de vie associative
              </h2>
              <p className="text-sm sm:text-base text-brand-text leading-relaxed">
                Conformément à ses principes statutaires, ASOFASO rassemble ses membres dans un esprit d&apos;ouverture,
                d&apos;égalité et de respect mutuel.
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {PILIERS.map((p) => (
                <div key={p.titre} className="rounded-2xl bg-brand-beige/60 p-6 border border-brand-cream">
                  <p.Icone className="w-6 h-6 text-brand-secondary mb-3" />
                  <h3 className="font-heading font-bold text-base text-brand-deep">{p.titre}</h3>
                  <p className="text-xs sm:text-sm text-brand-text mt-1.5 leading-relaxed">{p.texte}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-6 border-t border-brand-beige space-y-6">
            <div>
              <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Nos axes d&apos;intervention</span>
              <h2 className="font-editorial font-semibold text-3xl text-brand-deep mt-2">Les missions d&apos;ASOFASO</h2>
            </div>

            {missions.length === 0 ? (
              <p className="text-sm text-brand-text">Le détail des missions sera bientôt publié ici.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {missions.map((m, idx) => (
                  <div key={m.id} className="rounded-2xl border border-brand-cream p-8 bg-white shadow-card space-y-4">
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-brand-beige text-brand-deep text-xs font-heading font-semibold">
                      Axe {idx + 1}
                    </span>
                    <h3 className="font-editorial font-semibold text-2xl text-brand-deep">{m.titre}</h3>
                    <p className="text-sm sm:text-base text-brand-text leading-relaxed">{m.description}</p>
                  </div>
                ))}
              </div>
            )}

            <Link href="/missions" className="inline-flex items-center gap-2 text-sm font-heading font-semibold text-brand-deep hover:text-brand-secondary transition no-underline">
              Voir le détail de toutes nos missions →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
