import Link from "next/link";
import { ArrowRight, HandHeart, HeartHandshake, Phone, Scale, ShieldCheck, Siren } from "lucide-react";
import { Reveal } from "../components/Reveal";
import { DirigeantCard } from "../components/DirigeantCard";
import { ReseauxSociaux } from "../components/ReseauxSociaux";
import { VideoPresentation } from "../components/VideoPresentation";
import {
  listerDirigeants,
  listerMissions,
  obtenirCelluleDeVeille,
  obtenirPhotoAccueil,
  obtenirReseauxSociaux,
  obtenirVideoAccueil,
  urlMedia,
} from "../services/api";

export default async function Accueil() {
  const [missions, dirigeants, photoAccueil, videoAccueil, reseaux, celluleDeVeille] = await Promise.all([
    listerMissions(),
    listerDirigeants(),
    obtenirPhotoAccueil(),
    obtenirVideoAccueil(),
    obtenirReseauxSociaux(),
    obtenirCelluleDeVeille(),
  ]);

  return (
    <div>
      <section className="relative bg-brand-beige pt-10 pb-14 sm:pt-12 sm:pb-16 lg:py-16 overflow-hidden border-b border-brand-gold/20">
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-brand-secondary/5 blur-3xl" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="flex flex-col items-center justify-center gap-2 mb-5">
            <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Suivez-nous</span>
            <ReseauxSociaux reseaux={reseaux} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-7">
              <h1 className="font-editorial font-semibold text-3xl sm:text-5xl lg:text-[50px] text-brand-deep leading-[1.14] tracking-tight">
                Association de Solidarité Familiale Soutra.
              </h1>

              <p className="text-base sm:text-lg text-brand-text leading-relaxed max-w-2xl">
                Association à but non lucratif engagée dans la sensibilisation aux obsèques en France et l&apos;aide pour
                l&apos;accès à l&apos;eau potable et aux denrées alimentaires auprès des populations démunies.
              </p>

              <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                <Link
                  href="/qui-sommes-nous"
                  className="btn-sheen inline-flex items-center justify-center gap-3 px-7 py-4 rounded-xl bg-brand-deep text-white font-heading font-semibold text-sm sm:text-base hover:bg-brand-secondary transition-all shadow-card no-underline"
                >
                  <span>Découvrir nos actions</span>
                  <ArrowRight className="w-4 h-4 text-brand-gold" />
                </Link>
                <Link
                  href="/soutenir"
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl bg-white text-brand-deep border border-brand-deep/20 font-heading font-semibold text-sm sm:text-base hover:border-brand-deep hover:bg-brand-beige/40 transition-all shadow-subtle no-underline"
                >
                  <HeartHandshake className="w-4 h-4 text-brand-secondary" />
                  <span>Nous soutenir</span>
                </Link>
              </div>

              <div className="pt-4 border-t border-brand-gold/25 flex flex-wrap items-center gap-x-7 gap-y-2.5 text-xs sm:text-sm text-brand-text">
                <span className="inline-flex items-center gap-2">
                  <Scale className="w-4 h-4 text-brand-secondary" />
                  <span>Association à but non lucratif</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-brand-secondary" />
                  <span>Neutralité religieuse · Sans distinction ethnique ou régionaliste</span>
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative mx-auto max-w-md lg:max-w-none">
                <div className="hidden sm:block absolute -inset-3 rounded-3xl border border-brand-gold/45 translate-x-2 translate-y-2 pointer-events-none" />
                <div className="relative rounded-2xl bg-white p-4 shadow-lift border border-black/5">
                  <div
                    className={`rounded-xl text-white p-7 sm:p-8 flex flex-col justify-between relative overflow-hidden min-h-[380px] ${
                      photoAccueil ? "" : "bg-gradient-to-br from-brand-deep via-brand-deep to-brand-secondary"
                    }`}
                  >
                    <VideoPresentation
                      photoAccueilCheminR2={photoAccueil}
                      videoAccueilCheminR2={videoAccueil}
                      enfants={
                        <>
                          {photoAccueil && (
                            <>
                              <img src={urlMedia(photoAccueil)} alt="ASOFASO" className="absolute inset-0 w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-gradient-to-t from-brand-deep/90 via-brand-deep/20 to-brand-deep/70" />
                            </>
                          )}

                          <div className="relative z-10 flex flex-wrap items-center gap-2">
                            <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-brand-gold">
                              Siège · Noisiel (France)
                            </span>
                            <span className="text-xs text-white/80">3 Cours de Luzard</span>
                          </div>

                          {!photoAccueil && (
                            <div className="relative z-10 my-7 space-y-4">
                              <div className="w-12 h-12 rounded-2xl bg-white/10 border border-brand-gold/40 flex items-center justify-center">
                                <HandHeart className="w-6 h-6 text-brand-gold" />
                              </div>
                              <h2 className="font-editorial text-2xl font-semibold leading-snug">Entraide, dignité et solidarité humaine.</h2>
                              <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                                Photographie officielle de l&apos;association à intégrer dès validation par le bureau exécutif.
                              </p>
                            </div>
                          )}

                          <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between gap-3 text-xs">
                            <div>
                              <p className="text-white/70">Permanence mensuelle</p>
                              <p className="font-heading font-semibold text-brand-gold">Dernier samedi du mois · 09h–18h</p>
                            </div>
                          </div>
                        </>
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="font-editorial font-semibold text-3xl sm:text-4xl text-brand-deep">Nos missions principales</h2>
            </div>
            <Link href="/qui-sommes-nous" className="inline-flex items-center gap-2 text-sm font-heading font-semibold text-brand-deep hover:text-brand-secondary transition self-start md:self-auto no-underline">
              <span>En savoir plus sur l&apos;association</span>
              <ArrowRight className="w-4 h-4 text-brand-gold" />
            </Link>
          </Reveal>

          {missions.length === 0 ? (
            <p className="text-sm text-brand-text text-center">Les missions de l&apos;association seront bientôt publiées ici.</p>
          ) : (
            <Reveal className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {missions.slice(0, 2).map((m, idx) => (
                <article key={m.id} className="rounded-2xl bg-brand-beige/65 p-7 sm:p-8 border border-brand-cream shadow-subtle hover:shadow-card transition flex flex-col justify-between">
                  <div>
                    <span className="text-xs font-heading font-semibold uppercase tracking-wider text-brand-secondary">Mission 0{idx + 1}</span>
                    <h3 className="font-editorial font-semibold text-xl sm:text-2xl text-brand-deep mt-2">{m.titre}</h3>
                    <p className="text-sm sm:text-base text-brand-text leading-relaxed mt-3">{m.description}</p>
                  </div>
                </article>
              ))}
            </Reveal>
          )}
        </div>
      </section>

      {dirigeants.length > 0 && (
        <section className="bg-white pb-12 sm:pb-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <span className="w-10 h-0.5 bg-brand-gold" />
                  <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Gouvernance officielle</span>
                </div>
                <h2 className="font-editorial font-semibold text-3xl sm:text-4xl text-brand-deep">Les membres du bureau</h2>
              </div>
              <Link href="/dirigeants" className="inline-flex items-center gap-2 text-sm font-heading font-semibold text-brand-deep hover:text-brand-secondary transition self-start md:self-auto no-underline">
                <span>Voir tout le bureau ({dirigeants.length} membre{dirigeants.length > 1 ? "s" : ""})</span>
                <ArrowRight className="w-4 h-4 text-brand-gold" />
              </Link>
            </Reveal>
            <Reveal className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
              {dirigeants.slice(0, 5).map((d, idx) => (
                <DirigeantCard key={d.id} dirigeant={d} idx={idx} />
              ))}
            </Reveal>
          </div>
        </section>
      )}

      <section className="bg-white pb-12 sm:pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="rounded-3xl bg-white p-7 sm:p-9 border border-brand-cream shadow-card flex flex-col sm:flex-row sm:items-center gap-6 justify-between">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-brand-beige text-brand-deep border border-brand-gold/40 flex items-center justify-center shrink-0">
                <Siren className="w-6 h-6 text-brand-secondary" />
              </div>
              <div>
                <h2 className="font-heading font-bold text-brand-deep">
                  Cellule de veille — {celluleDeVeille.disponibilite}
                </h2>
                <p className="text-sm text-brand-text mt-1 leading-relaxed max-w-xl">
                  En cas de décès d&apos;un adhérent, en France ou hors de France, une cellule de veille apporte un
                  soutien {celluleDeVeille.soutien.join(", ")}.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:items-end gap-2 shrink-0">
              {celluleDeVeille.contacts.map((contact) => (
                <a key={contact.telHref} href={contact.telHref} className="inline-flex items-center gap-2 text-sm font-heading font-semibold text-brand-deep hover:text-brand-secondary transition no-underline">
                  <Phone className="w-4 h-4 text-brand-gold" />
                  <span>{contact.nom} — {contact.telAffiche}</span>
                </a>
              ))}
              <Link href="/adhesion-et-garanties" className="inline-flex items-center gap-2 text-xs font-heading font-semibold uppercase tracking-wider text-brand-secondary hover:text-brand-deep transition no-underline mt-1">
                <span>Voir tous les tarifs et garanties</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="bg-white pb-12 sm:pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-brand-deep pattern-subtle text-white p-8 sm:p-12 lg:p-14 shadow-lift border border-brand-gold/30">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-4">
                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-brand-gold/40 text-brand-gold text-xs font-heading font-semibold uppercase tracking-wider">
                  Agir avec ASOFASO
                </span>
                <h2 className="font-editorial font-semibold text-3xl sm:text-4xl leading-tight">
                  Rejoignez l&apos;association ou soutenez nos actions solidaires.
                </h2>
                <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-2xl">
                  L&apos;adhésion est libre et volontaire pour toute personne âgée de 18 à 64 ans acceptant les statuts. Vous pouvez
                  également soutenir l&apos;association par cotisation, don, legs ou souscription volontaire.
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3.5">
                <Link href="/adhesion" className="btn-sheen w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-white text-brand-deep font-heading font-bold text-sm hover:bg-brand-beige transition shadow-card no-underline">
                  <span>Adhérer à ASOFASO</span>
                </Link>
                <Link href="/soutenir" className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-brand-dark/75 text-white border border-brand-gold/50 font-heading font-semibold text-sm hover:bg-brand-dark transition no-underline">
                  <span>Financement &amp; IBAN</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
