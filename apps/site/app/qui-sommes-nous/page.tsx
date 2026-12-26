import type { Metadata } from "next";
import Link from "next/link";
import { Award, FileText, Gavel, ScrollText, Users } from "lucide-react";
import { listerMissions } from "../../services/api";

export const metadata: Metadata = { title: "Qui sommes-nous" };

const PILIERS = [
  {
    Icone: Users,
    titre: "Caractère social",
    texte: "Une vocation d'accompagnement et de soutien concret auprès des familles et des personnes vulnérables.",
    photo: "/principes/caractere-social.jpg",
  },
  {
    Icone: Award,
    titre: "But non lucratif",
    texte: "L'intégralité des ressources est dédiée aux missions sociales et au fonctionnement statutaire.",
    photo: "/principes/but-non-lucratif.jpg",
  },
  {
    Icone: Gavel,
    titre: "Fonctionnement démocratique",
    texte: "Les décisions majeures et l'approbation des nouvelles adhésions sont soumises à l'Assemblée Générale.",
    photo: "/principes/fonctionnement-democratique.jpg",
  },
  {
    Icone: FileText,
    titre: "Textes officiels",
    texte: "Statuts et règlement intérieur adoptés en assemblée générale à Noisiel le 19 décembre 2026, consultables en ligne.",
    photo: "/principes/historique-detaille.jpg",
  },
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
                <div key={p.titre} className="relative aspect-[16/9] rounded-2xl overflow-hidden shadow-card border border-brand-cream">
                  <img src={p.photo} alt="" className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-b from-brand-ink/35 via-transparent to-brand-ink/50" />

                  <div className="absolute top-3 left-3 right-3 inline-flex items-center gap-2 max-w-full rounded-full bg-brand-deep/95 pl-1.5 pr-3.5 py-1.5 shadow-subtle w-fit">
                    <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                      <p.Icone className="w-4 h-4 text-brand-gold" />
                    </span>
                    <span className="font-heading font-bold text-xs text-white leading-tight">{p.titre}</span>
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 rounded-2xl bg-[#F7F3E8]/95 backdrop-blur-sm px-3.5 py-2.5 shadow-subtle">
                    <p className="text-[11px] sm:text-xs text-brand-ink text-center leading-relaxed">{p.texte}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-brand-cream bg-brand-beige/65 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5 shadow-card">
            <div className="w-12 h-12 rounded-xl bg-white text-brand-deep border border-brand-gold/40 flex items-center justify-center shrink-0">
              <ScrollText className="w-6 h-6 text-brand-secondary" />
            </div>
            <div className="flex-1 space-y-1.5">
              <h2 className="font-editorial font-semibold text-xl sm:text-2xl text-brand-deep">Statuts et règlement intérieur</h2>
              <p className="text-sm text-brand-text leading-relaxed">
                Association loi 1901 dont le siège est à Noisiel (77186). Ses statuts et son règlement intérieur, adoptés en assemblée
                générale le 19 décembre 2026, sont consultables en ligne et téléchargeables en PDF.
              </p>
            </div>
            <Link
              href="/statuts-et-reglement"
              className="btn-sheen inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-heading font-semibold bg-brand-deep text-white hover:bg-brand-secondary transition-colors shadow-subtle no-underline shrink-0"
            >
              Consulter les textes
            </Link>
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
