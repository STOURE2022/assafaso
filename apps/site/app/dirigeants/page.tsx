import type { Metadata } from "next";
import { Reveal } from "../../components/Reveal";
import { DirigeantCard } from "../../components/DirigeantCard";
import { listerDirigeants } from "../../services/api";

export const metadata: Metadata = { title: "Le Bureau" };

export default async function Dirigeants() {
  const dirigeants = await listerDirigeants();

  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Instances dirigeantes</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Les membres du bureau</h1>
          <p className="text-sm sm:text-base text-brand-text max-w-2xl leading-relaxed">
            Présentation institutionnelle des responsables d&apos;ASOFASO : photographie officielle lorsqu&apos;elle est
            disponible, sinon un médaillon aux initiales, le nom complet et la fonction au sein de l&apos;association.
          </p>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {dirigeants.length === 0 ? (
            <p className="text-sm text-brand-text text-center">La composition du bureau sera bientôt publiée ici.</p>
          ) : (
            <Reveal className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {dirigeants.map((d, idx) => (
                <DirigeantCard key={d.id} dirigeant={d} idx={idx} />
              ))}
            </Reveal>
          )}
        </div>
      </div>
    </div>
  );
}
