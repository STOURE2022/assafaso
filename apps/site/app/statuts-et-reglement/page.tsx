import type { Metadata } from "next";
import { Download, FileText, Gavel, ScrollText } from "lucide-react";
import { Reveal } from "../../components/Reveal";
import { textesOfficiels, type Bloc, type TexteOfficiel } from "../../data/textesOfficiels";

export const metadata: Metadata = {
  title: "Statuts et règlement intérieur",
  description:
    "Les statuts et le règlement intérieur d'ASOFASO, adoptés en assemblée générale : texte intégral consultable en ligne et PDF officiels à télécharger.",
};

const ICONES: Record<TexteOfficiel["id"], typeof ScrollText> = {
  statuts: ScrollText,
  "reglement-interieur": Gavel,
};

function RenduBloc({ bloc }: { bloc: Bloc }) {
  if (typeof bloc === "string") {
    return <p className="text-sm sm:text-base text-brand-text leading-relaxed">{bloc}</p>;
  }
  if ("sousTitre" in bloc) {
    return <h4 className="font-heading font-bold text-sm text-brand-deep pt-2">{bloc.sousTitre}</h4>;
  }
  const Liste = bloc.ordonnee ? "ol" : "ul";
  return (
    <Liste className={`pl-6 space-y-1.5 text-sm sm:text-base text-brand-text leading-relaxed ${bloc.ordonnee ? "list-decimal" : "list-disc marker:text-brand-gold"}`}>
      {bloc.liste.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </Liste>
  );
}

function SectionTexte({ texte }: { texte: TexteOfficiel }) {
  const Icone = ICONES[texte.id];
  return (
    <section id={texte.id} className="scroll-mt-28 space-y-6">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-xl bg-brand-beige text-brand-deep border border-brand-gold/40 flex items-center justify-center shrink-0">
          <Icone className="w-6 h-6 text-brand-secondary" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-editorial font-semibold text-2xl sm:text-3xl text-brand-deep">{texte.titre}</h2>
          <p className="text-sm text-brand-text/90">
            {texte.mention} — {texte.lieu}, le {texte.adopteLe}.
          </p>
        </div>
      </div>

      {texte.preambule.length > 0 && (
        <div className="rounded-2xl bg-brand-beige/65 p-6 border border-brand-cream space-y-3">
          {texte.preambule.map((p) => (
            <p key={p} className="text-sm sm:text-base text-brand-text leading-relaxed">
              {p}
            </p>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {texte.titres.map((titre, idx) => (
          <details key={`${texte.id}-${titre.numero}`} open={idx === 0} className="group rounded-2xl border border-brand-cream bg-white shadow-card">
            <summary className="cursor-pointer list-none px-6 py-4 flex items-center justify-between gap-4 select-none">
              <span className="flex items-baseline gap-3">
                <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">{titre.numero}</span>
                <span className="font-heading font-bold text-base sm:text-lg text-brand-deep">{titre.libelle}</span>
              </span>
              <span aria-hidden="true" className="text-brand-gold transition-transform group-open:rotate-180">
                ▾
              </span>
            </summary>
            <div className="px-6 pb-6 pt-1 space-y-6 border-t border-brand-cream">
              {titre.articles.map((article) => (
                <article key={`${titre.numero}-${article.numero}-${article.titre ?? ""}`} className="space-y-2.5 pt-4">
                  <h3 className="font-heading font-bold text-sm text-brand-deep">
                    {article.numero}
                    {article.titre ? ` — ${article.titre}` : ""}
                  </h3>
                  {article.blocs.map((bloc, i) => (
                    <RenduBloc key={i} bloc={bloc} />
                  ))}
                </article>
              ))}
            </div>
          </details>
        ))}
      </div>

      <div className="rounded-2xl bg-brand-beige/65 p-6 border border-brand-cream">
        <p className="text-sm font-heading font-semibold text-brand-deep">{texte.mention}</p>
        <p className="text-sm text-brand-text mt-1">
          À {texte.lieu}, le {texte.adopteLe}. Ont signé pour et par ordre de l&apos;assemblée générale :
        </p>
        <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {texte.signataires.map((s) => (
            <li key={s.role} className="text-sm">
              <span className="block text-xs uppercase tracking-wider text-brand-secondary font-heading font-semibold">{s.role}</span>
              <span className="text-brand-deep font-medium">{s.nom}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function StatutsEtReglement() {
  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Textes officiels</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Statuts et règlement intérieur</h1>
          <p className="text-base sm:text-lg text-brand-text max-w-3xl leading-relaxed">
            Les deux textes qui régissent la vie d&apos;ASOFASO, adoptés en assemblée générale à Noisiel le 19 décembre 2026. Le texte
            intégral est consultable ci-dessous ; les PDF officiels signés sont téléchargeables.
          </p>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <Reveal className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {textesOfficiels.map((texte) => {
              const Icone = ICONES[texte.id];
              return (
                <article key={texte.id} className="rounded-2xl border border-brand-cream p-7 bg-white shadow-card flex flex-col gap-4">
                  <div className="w-12 h-12 rounded-xl bg-brand-beige text-brand-deep border border-brand-gold/40 flex items-center justify-center">
                    <Icone className="w-6 h-6 text-brand-secondary" />
                  </div>
                  <h2 className="font-editorial font-semibold text-xl sm:text-2xl text-brand-deep">{texte.titre}</h2>
                  <p className="text-sm text-brand-text leading-relaxed flex-1">{texte.description}</p>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <a
                      href={texte.fichierPdf}
                      download={texte.nomFichierTelechargement}
                      className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-heading font-semibold bg-brand-deep text-white hover:bg-brand-secondary transition-colors shadow-subtle no-underline"
                    >
                      <Download className="w-4 h-4 text-brand-gold" />
                      Télécharger le PDF
                    </a>
                    <a
                      href={`#${texte.id}`}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-heading font-semibold text-brand-deep border border-brand-deep/30 hover:bg-brand-beige transition-colors no-underline"
                    >
                      <FileText className="w-4 h-4" />
                      Lire en ligne
                    </a>
                  </div>
                </article>
              );
            })}
          </Reveal>

          {textesOfficiels.map((texte) => (
            <Reveal key={texte.id}>
              <SectionTexte texte={texte} />
            </Reveal>
          ))}

          <p className="text-xs text-brand-text/80 italic max-w-3xl">
            Transcription fidèle des documents signés, reproduits sans modification. En cas de divergence, seuls les PDF officiels
            font foi. Toute modification relève de la seule compétence de l&apos;assemblée générale.
          </p>
        </div>
      </div>
    </div>
  );
}
