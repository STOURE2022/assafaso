import type { Metadata } from "next";
import { Droplets, Gift, HandHeart, Sprout } from "lucide-react";
import { Reveal } from "../../components/Reveal";
import { tarifsGaranties } from "../../data/tarifsGaranties";

export const metadata: Metadata = { title: "Nos sadaqas" };

const ICONES = [Droplets, Gift, Sprout, HandHeart];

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
          <Reveal className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {tarifsGaranties.sadaqas.map((sadaqa, idx) => {
              const Icone = ICONES[idx % ICONES.length] ?? HandHeart;
              return (
                <div key={sadaqa} className="rounded-2xl bg-brand-beige/65 p-6 sm:p-7 border border-brand-cream shadow-subtle hover:shadow-card transition flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl bg-white text-brand-deep border border-brand-gold/30 flex items-center justify-center shrink-0">
                    <Icone className="w-5 h-5 text-brand-secondary" />
                  </div>
                  <p className="font-heading font-semibold text-brand-deep leading-snug">{sadaqa}</p>
                </div>
              );
            })}
          </Reveal>
        </div>
      </div>
    </div>
  );
}
