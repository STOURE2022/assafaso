import type { Metadata } from "next";
import { ArrowRight, Database, Image as ImageIcon } from "lucide-react";
import { listerRealisations, urlMedia } from "../../services/api";

export const metadata: Metadata = { title: "Réalisations" };

export default async function Actions() {
  const realisations = await listerRealisations();

  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Sur le terrain</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Nos actions et réalisations</h1>
          <p className="text-sm sm:text-base text-brand-text max-w-2xl leading-relaxed">
            Les actions, photographies, dates et catégories apparaissent ici dès leur publication par l&apos;association.
          </p>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {realisations.length === 0 ? (
            <div className="rounded-3xl bg-brand-beige/70 border border-dashed border-brand-deep/25 p-10 sm:p-14 text-center">
              <div className="w-14 h-14 rounded-2xl bg-white text-brand-deep flex items-center justify-center mx-auto shadow-subtle mb-4">
                <Database className="w-6 h-6 text-brand-secondary" />
              </div>
              <h2 className="font-editorial font-semibold text-xl text-brand-deep">Aucune réalisation publiée pour le moment</h2>
              <p className="text-sm text-brand-text max-w-lg mx-auto mt-2 leading-relaxed">
                Conformément aux règles d&apos;intégrité, aucune réalisation fictive n&apos;est affichée. Dès que
                l&apos;association publiera ses actions, elles apparaîtront automatiquement ici.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {realisations.map((r) => (
                <article key={r.id} className="bg-white rounded-2xl overflow-hidden border border-brand-cream shadow-subtle hover:shadow-card hover:-translate-y-1 transition-all duration-300 flex flex-col">
                  {r.photoCheminR2 ? (
                    <img src={urlMedia(r.photoCheminR2)} alt={r.titre} className="aspect-[16/10] object-cover w-full border-b border-brand-cream" />
                  ) : (
                    <div className="aspect-[16/10] bg-gradient-to-br from-brand-beige to-brand-cream flex items-center justify-center border-b border-brand-cream">
                      <ImageIcon className="w-7 h-7 text-brand-deep/40" />
                    </div>
                  )}
                  <div className="p-6 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      {r.dateRealisation && (
                        <span className="text-xs text-brand-text/75 font-medium">{new Date(r.dateRealisation).toLocaleDateString("fr-FR")}</span>
                      )}
                      <h2 className="font-heading font-bold text-lg text-brand-deep leading-snug mt-1.5">{r.titre}</h2>
                      <p className="text-sm text-brand-text mt-2.5 leading-relaxed">{r.description}</p>
                    </div>
                    {r.lienExterne && (
                      <a
                        href={r.lienExterne}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-sm font-heading font-semibold text-brand-deep hover:text-brand-secondary transition self-start no-underline"
                      >
                        En savoir plus
                        <ArrowRight className="w-4 h-4 text-brand-gold" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
