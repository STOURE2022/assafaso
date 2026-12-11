import type { Metadata } from "next";
import { BookOpenCheck, Droplets } from "lucide-react";
import { listerMissions } from "../../services/api";

export const metadata: Metadata = { title: "Nos missions" };

const ICONES = [BookOpenCheck, Droplets];

export default async function Missions() {
  const missions = await listerMissions();

  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Objets statutaires officiels</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Nos missions</h1>
          <p className="text-base text-brand-text max-w-2xl leading-relaxed">
            Les missions présentées ci-dessous reflètent exclusivement les objets officiels d&apos;ASOFASO, sans ajout ni extrapolation.
          </p>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {missions.length === 0 ? (
            <p className="text-sm text-brand-text text-center">Les missions de l&apos;association seront bientôt publiées ici.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {missions.map((m, idx) => {
                const Icone = ICONES[idx % ICONES.length] ?? BookOpenCheck;
                return (
                  <article key={m.id} className="rounded-2xl border border-brand-cream p-8 bg-white shadow-card space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-brand-beige text-brand-deep border border-brand-gold/40 flex items-center justify-center">
                      <Icone className="w-6 h-6 text-brand-secondary" />
                    </div>
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-brand-beige text-brand-deep text-xs font-heading font-semibold">
                      Axe {idx + 1}
                    </span>
                    <h2 className="font-editorial font-semibold text-xl sm:text-2xl text-brand-deep">{m.titre}</h2>
                    <p className="text-sm sm:text-base text-brand-text leading-relaxed">{m.description}</p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
