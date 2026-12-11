import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Image as ImageIcon, Newspaper } from "lucide-react";
import { listerActualites, urlMedia } from "../../services/api";

export const metadata: Metadata = { title: "Actualités" };

export default async function Actualites() {
  const actualites = await listerActualites();

  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Vie de l&apos;association</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Actualités</h1>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {actualites.length === 0 ? (
            <div className="rounded-2xl bg-brand-beige/60 border border-brand-cream p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-white text-brand-deep flex items-center justify-center shrink-0 shadow-subtle">
                <Newspaper className="w-5 h-5 text-brand-secondary" />
              </div>
              <div>
                <h2 className="font-heading font-bold text-base text-brand-deep">Aucune actualité publiée</h2>
                <p className="text-sm text-brand-text mt-0.5">Les communiqués et nouvelles d&apos;ASOFASO s&apos;afficheront ici dès publication.</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {actualites.map((a) => (
                <Link key={a.id} href={`/actualites/${a.slug}`} className="rounded-2xl border border-brand-cream p-6 bg-white shadow-subtle hover:shadow-card transition flex flex-col sm:flex-row gap-5 items-start no-underline text-inherit">
                  {a.photoCheminR2 ? (
                    <img src={urlMedia(a.photoCheminR2)} alt={a.titre} className="w-full sm:w-36 aspect-[16/10] sm:aspect-square rounded-xl object-cover shrink-0" />
                  ) : (
                    <div className="w-full sm:w-36 aspect-[16/10] sm:aspect-square rounded-xl bg-brand-beige flex items-center justify-center shrink-0">
                      <ImageIcon className="w-6 h-6 text-brand-deep/40" />
                    </div>
                  )}
                  <div className="space-y-2">
                    {a.publieLe && <span className="text-xs text-brand-secondary font-semibold">{new Date(a.publieLe).toLocaleDateString("fr-FR")}</span>}
                    <h2 className="font-heading font-bold text-base text-brand-deep">{a.titre}</h2>
                    <p className="text-sm text-brand-text line-clamp-2">{a.resume}</p>
                    <span className="pt-1 inline-flex items-center gap-1 text-xs font-heading font-semibold text-brand-deep">
                      <span>Lire la suite</span>
                      <ArrowRight className="w-3.5 h-3.5 text-brand-gold" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
