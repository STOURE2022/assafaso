import { urlMedia } from "../services/api";
import type { Dirigeant } from "../types/site";

function initiales(d: Dirigeant): string {
  return `${d.prenom[0] ?? ""}${d.nom[0] ?? ""}`;
}

export function DirigeantCard({ dirigeant, idx }: { dirigeant: Dirigeant; idx: number }) {
  const fondAlterne = idx % 2 === 0 ? "from-brand-deep/8 to-brand-beige" : "from-brand-secondary/8 to-brand-beige";
  const cercleAlterne = idx % 2 === 0 ? "bg-brand-deep" : "bg-brand-secondary";

  return (
    <article className="bg-white rounded-2xl overflow-hidden shadow-subtle hover:shadow-card hover:-translate-y-1 transition-all duration-300 border border-brand-cream flex flex-col">
      <div className={`relative aspect-[4/5] bg-gradient-to-b ${fondAlterne} flex flex-col items-center justify-center p-6 text-center border-b border-brand-beige overflow-hidden`}>
        {dirigeant.photoCheminR2 ? (
          <img src={urlMedia(dirigeant.photoCheminR2)} alt={`${dirigeant.prenom} ${dirigeant.nom}`} className="w-full h-full object-cover absolute inset-0" />
        ) : (
          <div className={`w-24 h-24 rounded-full ${cercleAlterne} text-white font-editorial font-semibold text-2xl flex items-center justify-center shadow-card border-2 border-brand-gold/60`}>
            {initiales(dirigeant)}
          </div>
        )}
      </div>
      <div className="p-5 text-center flex-1 flex flex-col justify-center bg-white">
        <h3 className="font-heading font-bold text-base text-brand-deep leading-snug">
          {dirigeant.prenom} {dirigeant.nom}
        </h3>
        <p className="text-xs sm:text-sm font-medium text-brand-secondary mt-1.5">{dirigeant.fonction}</p>
      </div>
    </article>
  );
}
