import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone, Siren } from "lucide-react";
import { PermanenceCard } from "../../components/PermanenceCard";
import { ContactForm } from "../../components/ContactForm";
import { tarifsGaranties } from "../../data/tarifsGaranties";

export const metadata: Metadata = { title: "Contact" };

export default function Contact() {
  return (
    <div>
      <div className="bg-brand-beige py-10 sm:py-14 border-b border-brand-gold/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <span className="text-xs font-heading font-semibold uppercase tracking-widest text-brand-secondary">Proximité &amp; accueil</span>
          <h1 className="font-editorial font-semibold text-3xl sm:text-5xl text-brand-deep">Contacter ASOFASO</h1>
        </div>
      </div>

      <div className="bg-white py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-2xl bg-brand-beige/70 p-6 sm:p-7 border border-brand-cream space-y-5">
                <h2 className="font-editorial font-semibold text-2xl text-brand-deep">Coordonnées officielles</h2>
                <ul className="space-y-4 text-sm text-brand-text">
                  <li className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-brand-secondary shrink-0 mt-0.5" />
                    <div>
                      <p className="font-heading font-semibold text-brand-deep">Adresse du siège</p>
                      <p>3 Cours de Luzard, Noisiel, FRANCE<br /><span className="text-xs text-brand-text/80">(Chez M. TRAORE)</span></p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Phone className="w-5 h-5 text-brand-secondary shrink-0 mt-0.5" />
                    <div>
                      <p className="font-heading font-semibold text-brand-deep">Téléphones officiels</p>
                      <p><a href="tel:+33754205161" className="hover:text-brand-deep underline">+33 7 54 20 51 61</a></p>
                      <p><a href="tel:+33666315340" className="hover:text-brand-deep underline">+33 6 66 31 53 40</a></p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Mail className="w-5 h-5 text-brand-secondary shrink-0 mt-0.5" />
                    <div>
                      <p className="font-heading font-semibold text-brand-deep">Courrier électronique</p>
                      <p><a href="mailto:soutraasofaso@gmail.com" className="hover:text-brand-deep underline">soutraasofaso@gmail.com</a></p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Clock className="w-5 h-5 text-brand-secondary shrink-0 mt-0.5" />
                    <div>
                      <p className="font-heading font-semibold text-brand-deep">Horaires de permanence</p>
                      <p>Ouvert le dernier samedi du mois, de <strong>09h à 18h</strong>.</p>
                    </div>
                  </li>
                </ul>
              </div>

              <PermanenceCard />

              <div className="rounded-2xl bg-brand-deep text-white p-6 sm:p-7 border border-brand-gold/40 space-y-4">
                <div className="flex items-center gap-2.5">
                  <Siren className="w-5 h-5 text-brand-gold" />
                  <h2 className="font-heading font-bold text-sm uppercase tracking-wider text-brand-gold">
                    Cellule de veille — {tarifsGaranties.asofaso.celluleDeVeille.disponibilite}
                  </h2>
                </div>
                <p className="text-sm text-white/85 leading-relaxed">
                  En cas de décès d&apos;un adhérent, en France ou hors de France : soutien{" "}
                  {tarifsGaranties.asofaso.celluleDeVeille.soutien.join(", ")}.
                </p>
                <div className="space-y-2.5 text-sm">
                  {tarifsGaranties.asofaso.celluleDeVeille.contacts.map((contact) => (
                    <a key={contact.telHref} href={contact.telHref} className="flex items-center gap-2.5 hover:text-brand-gold transition">
                      <Phone className="w-4 h-4 text-brand-gold shrink-0" />
                      <span>{contact.nom} — {contact.telAffiche}</span>
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <ContactForm />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden border border-brand-cream max-w-7xl mx-4 sm:mx-6 lg:mx-auto mb-16">
        <iframe
          title="Localisation du siège ASOFASO — 3 Cours de Luzard, Noisiel"
          src="https://www.google.com/maps?q=3+Cours+de+Luzard,+77186+Noisiel,+France&output=embed"
          width="100%"
          height="360"
          style={{ border: 0, display: "block" }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  );
}
