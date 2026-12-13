import type { Metadata } from "next";
import { Reveal } from "../../components/Reveal";
import { tarifsGaranties } from "../../data/tarifsGaranties";

export const metadata: Metadata = { title: "Nos sadaqas" };

// Une photo par sadaqa, dans le même ordre que tarifsGaranties.sadaqas.
const PHOTOS = ["/sadaqas/forages-puits.jpg", "/sadaqas/kits-alimentaires.jpg", "/sadaqas/corans-tapis.jpg", "/sadaqas/dons-deplaces.jpg"];

export default function NosSadaqas() {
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
            {tarifsGaranties.sadaqas.map((sadaqa, idx) => (
              <div key={sadaqa} className="rounded-2xl bg-white border border-brand-cream shadow-subtle hover:shadow-card transition overflow-hidden flex flex-col">
                <div className="relative h-52 sm:h-56">
                  <img src={PHOTOS[idx]} alt={sadaqa} className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-brand-ink/55 via-brand-ink/0 to-transparent" />
                </div>
                <div className="p-5 sm:p-6">
                  <p className="font-heading font-semibold text-brand-deep leading-snug">{sadaqa}</p>
                </div>
              </div>
            ))}
          </Reveal>
        </div>
      </div>
    </div>
  );
}
