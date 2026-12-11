import { Phone, UserCheck } from "lucide-react";
import { lienWhatsapp } from "../services/api";
import type { ContactWhatsapp } from "../types/site";

function IconeWhatsapp({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.96L0 24l6.31-1.65a11.86 11.86 0 0 0 5.75 1.47h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.44ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.27c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 7c0 5.45-4.44 9.89-9.89 9.89Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

function formaterNumero(numero: string): string {
  return `+${numero.replace(/(\d{2,3})(?=\d)/g, "$1 ").trim()}`;
}

export function WhatsappCard({ contact }: { contact: ContactWhatsapp }) {
  return (
    <article className="bg-brand-beige/65 rounded-2xl p-6 sm:p-7 border border-brand-cream shadow-subtle hover:shadow-card transition-all duration-300 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="w-11 h-11 rounded-xl bg-white text-brand-deep border border-brand-gold/30 flex items-center justify-center shadow-subtle">
            <UserCheck className="w-5 h-5 text-brand-secondary" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white text-xs font-heading font-semibold text-brand-secondary border border-brand-cream">
            <IconeWhatsapp className="w-3.5 h-3.5 text-[#25D366]" />
            <span>WhatsApp</span>
          </span>
        </div>

        <h3 className="font-heading font-bold text-lg text-brand-deep mt-5">{contact.nom}</h3>
        {contact.fonction && <p className="text-sm font-medium text-brand-secondary mt-1">{contact.fonction}</p>}

        <div className="mt-4 pt-4 border-t border-brand-gold/20 flex items-center gap-2 text-xs sm:text-sm text-brand-text">
          <Phone className="w-4 h-4 text-brand-secondary shrink-0" />
          <span className="font-medium">{formaterNumero(contact.numero)}</span>
        </div>
      </div>

      <a
        href={lienWhatsapp(contact)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-6 w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-brand-secondary text-white font-heading font-semibold text-sm hover:bg-brand-deep transition-colors shadow-subtle no-underline"
      >
        <IconeWhatsapp className="w-5 h-5 text-white shrink-0" />
        <span>Contacter sur WhatsApp</span>
      </a>
    </article>
  );
}
