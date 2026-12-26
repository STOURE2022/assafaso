import Link from "next/link";
import { Clock, Mail, MapPin, Phone, Siren } from "lucide-react";
import { obtenirCelluleDeVeille, obtenirLogo, urlMedia } from "../services/api";

export async function Footer() {
  const [logoCheminR2, celluleDeVeille] = await Promise.all([
    obtenirLogo().catch(() => null),
    obtenirCelluleDeVeille(),
  ]);

  return (
    <footer className="bg-brand-deep text-white border-t border-brand-gold/25">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              {logoCheminR2 ? (
                <img src={urlMedia(logoCheminR2)} alt="ASOFASO" className="w-10 h-10 rounded-xl object-cover" />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-white text-brand-deep flex items-center justify-center">
                  <svg className="w-5 h-5" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <path d="M16 4L27 10.5V21.5L16 28L5 21.5V10.5L16 4Z" stroke="#C9A45C" strokeWidth="2" />
                    <path d="M16 10L22 21H10L16 10Z" fill="#145C42" />
                  </svg>
                </div>
              )}
              <div>
                <span className="font-heading font-bold text-xl tracking-tight block leading-none">ASOFASO</span>
                <span className="text-[11px] text-white/75">A.SO.FA.SO.</span>
              </div>
            </div>
            <p className="text-sm text-white/80 leading-relaxed">
              Association de Solidarité Familiale Soutra, association à caractère social et à but non lucratif.
            </p>
          </div>

          <div>
            <h3 className="font-heading font-semibold text-xs uppercase tracking-widest text-brand-gold mb-4">L&apos;association</h3>
            <ul className="space-y-2.5 text-sm text-white/85">
              <li><Link href="/" className="hover:text-white transition no-underline">Accueil</Link></li>
              <li><Link href="/qui-sommes-nous" className="hover:text-white transition no-underline">Qui sommes-nous ?</Link></li>
              <li><Link href="/missions" className="hover:text-white transition no-underline">Nos missions</Link></li>
              <li><Link href="/nos-sadaqas" className="hover:text-white transition no-underline">Nos sadaqas</Link></li>
              <li><Link href="/actions" className="hover:text-white transition no-underline">Réalisations &amp; actualités</Link></li>
              <li><Link href="/dirigeants" className="hover:text-white transition no-underline">Le Bureau</Link></li>
              <li><Link href="/statuts-et-reglement" className="hover:text-white transition no-underline">Statuts &amp; règlement intérieur</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading font-semibold text-xs uppercase tracking-widest text-brand-gold mb-4">Participation</h3>
            <ul className="space-y-2.5 text-sm text-white/85">
              <li><Link href="/adhesion" className="hover:text-white transition no-underline">Adhérer à ASOFASO</Link></li>
              <li><Link href="/adhesion-et-garanties" className="hover:text-white transition no-underline">Tarifs &amp; garanties</Link></li>
              <li><Link href="/adhesion" className="hover:text-white transition no-underline">Contacts WhatsApp adhésion</Link></li>
              <li><Link href="/soutenir" className="hover:text-white transition no-underline">Nous soutenir &amp; IBAN</Link></li>
              <li><Link href="/contact" className="hover:text-white transition no-underline">Contact &amp; permanence</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-heading font-semibold text-xs uppercase tracking-widest text-brand-gold mb-4">Contact officiel</h3>
            <ul className="space-y-3 text-sm text-white/85">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-brand-gold shrink-0 mt-0.5" />
                <span>3 Cours de Luzard, Noisiel, France (chez M. TRAORE)</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-brand-gold shrink-0" />
                <a href="mailto:soutraasofaso@gmail.com" className="hover:text-white underline">soutraasofaso@gmail.com</a>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-brand-gold shrink-0 mt-0.5" />
                <span>
                  <a href="tel:+33754205161" className="hover:text-white underline">+33 7 54 20 51 61</a>
                  <br />
                  <a href="tel:+33666315340" className="hover:text-white underline">+33 6 66 31 53 40</a>
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-brand-gold shrink-0 mt-0.5" />
                <span>Dernier samedi du mois : 09h–18h</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/15">
          <p className="flex items-center gap-2 text-xs font-heading font-semibold uppercase tracking-widest text-brand-gold mb-3">
            <Siren className="w-4 h-4" />
            <span>Cellule de veille — {celluleDeVeille.disponibilite}</span>
          </p>
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-white/85">
            {celluleDeVeille.contacts.map((contact) => (
              <a key={contact.telHref} href={contact.telHref} className="hover:text-white underline">
                {contact.nom} — {contact.telAffiche}
              </a>
            ))}
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/75">
          <p>© {new Date().getFullYear()} ASOFASO (Association de Solidarité Familiale Soutra). Tous droits réservés.</p>
          <div className="flex items-center gap-5">
            <a href="https://www.asofaso.fr/" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">
              Site d&apos;origine
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
