import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { obtenirActualite, urlMedia } from "../../../services/api";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const actualite = await obtenirActualite(slug);
  return { title: actualite?.titre ?? "Actualité" };
}

export default async function DetailActualite({ params }: Props) {
  const { slug } = await params;
  const actualite = await obtenirActualite(slug);
  if (!actualite) notFound();

  return (
    <div className="bg-white py-12 sm:py-16">
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-5">
        {actualite.publieLe && (
          <span className="text-xs font-heading font-semibold uppercase tracking-wider text-brand-secondary">
            {new Date(actualite.publieLe).toLocaleDateString("fr-FR")}
          </span>
        )}
        <h1 className="font-editorial font-semibold text-3xl sm:text-4xl text-brand-deep">{actualite.titre}</h1>
        {actualite.photoCheminR2 && (
          <img src={urlMedia(actualite.photoCheminR2)} alt={actualite.titre} className="w-full rounded-2xl object-cover max-h-96 border border-brand-cream" />
        )}
        <p className="whitespace-pre-line text-brand-text leading-relaxed text-base">{actualite.contenu}</p>
      </article>
    </div>
  );
}
