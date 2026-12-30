import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { Reveal } from "../../components/Reveal";
import { listerSadaqas, urlMedia } from "../../services/api";

export const metadata: Metadata = { title: "Nos sadaqas" };

// Photo par défaut si l'admin n'a pas (encore) choisi de photo pour cette
// sadaqa, dans l'ordre d'affichage habituel.
const PHOTOS_DEFAUT = ["/sadaqas/forages-puits.jpg", "/sadaqas/kits-alimentaires.jpg", "/sadaqas/corans-tapis.jpg", "/sadaqas/dons-deplaces.jpg"];

export default async function NosSadaqas() {
  const sadaqas = await listerSadaqas();

  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Solidarité &amp; foi</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Nos sadaqas</h1>
          <p className="text-base text-brand-text max-w-3xl leading-relaxed">
            Au-delà de l&apos;entraide entre adhérents, ASOFASO soutient des œuvres de sadaqa au bénéfice des plus
            démunis.
          </p>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="grid grid-cols-1 sm:grid-cols-2 gap-7">
            {sadaqas.map((sadaqa, idx) => {
              const photo = sadaqa.photoCheminR2 ? urlMedia(sadaqa.photoCheminR2) : PHOTOS_DEFAUT[idx % PHOTOS_DEFAUT.length];
              return (
                <div key={sadaqa.id} className="rounded-2xl bg-white border border-brand-cream shadow-subtle hover:shadow-card transition overflow-hidden flex flex-col">
                  <div className="relative h-52 sm:h-56">
                    <img src={photo} alt={sadaqa.titre} className="absolute inset-0 w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-brand-ink/55 via-brand-ink/0 to-transparent" />
                  </div>
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-3">
                    <p className="font-heading font-semibold text-brand-deep leading-snug">{sadaqa.titre}</p>
                    {sadaqa.lienExterne && (
                      <a
                        href={sadaqa.lienExterne}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-sm font-heading font-semibold text-brand-deep hover:text-brand-secondary transition self-start no-underline"
                      >
                        En savoir plus
                        <ArrowRight className="w-4 h-4 text-brand-gold" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </Reveal>
        </div>
      </div>
    </div>
  );
}
