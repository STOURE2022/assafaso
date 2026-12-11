"use client";

import { useState } from "react";
import { Send } from "lucide-react";

const OBJETS = [
  "Demande de renseignements généraux",
  "Demande d'adhésion à ASOFASO",
  "Information / sensibilisation obsèques",
  "Soutien, don, legs ou partenariat",
];

export function ContactForm() {
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [objet, setObjet] = useState(OBJETS[0]);
  const [message, setMessage] = useState("");

  function envoyer(e: React.FormEvent) {
    e.preventDefault();
    const corps = `Nom : ${nom}\nE-mail : ${email}\n\nMessage :\n${message}`;
    window.location.href = `mailto:soutraasofaso@gmail.com?subject=${encodeURIComponent(`[Site ASOFASO] ${objet}`)}&body=${encodeURIComponent(corps)}`;
  }

  return (
    <div className="rounded-3xl bg-white p-6 sm:p-10 border border-brand-cream shadow-card">
      <h2 className="font-editorial font-semibold text-2xl sm:text-3xl text-brand-deep">Envoyer un message au bureau</h2>
      <p className="text-sm text-brand-text mt-2">
        Aucun formulaire serveur n&apos;étant encore disponible, ce bouton ouvre votre messagerie avec le message
        prérempli, à destination de <strong>soutraasofaso@gmail.com</strong>.
      </p>

      <form onSubmit={envoyer} className="mt-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="contact-name" className="block text-xs font-heading font-semibold text-brand-deep mb-1.5">Nom complet *</label>
            <input id="contact-name" value={nom} onChange={(e) => setNom(e.target.value)} required placeholder="Votre nom et prénom" className="w-full rounded-xl bg-brand-beige/40 border border-brand-cream px-4 py-3 text-sm text-brand-ink focus:outline-none focus:border-brand-secondary" />
          </div>
          <div>
            <label htmlFor="contact-email" className="block text-xs font-heading font-semibold text-brand-deep mb-1.5">Votre adresse e-mail *</label>
            <input id="contact-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="vous@exemple.fr" className="w-full rounded-xl bg-brand-beige/40 border border-brand-cream px-4 py-3 text-sm text-brand-ink focus:outline-none focus:border-brand-secondary" />
          </div>
        </div>

        <div>
          <label htmlFor="contact-subject" className="block text-xs font-heading font-semibold text-brand-deep mb-1.5">Objet de votre demande *</label>
          <select id="contact-subject" value={objet} onChange={(e) => setObjet(e.target.value)} className="w-full rounded-xl bg-brand-beige/40 border border-brand-cream px-4 py-3 text-sm text-brand-ink focus:outline-none focus:border-brand-secondary">
            {OBJETS.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="contact-message" className="block text-xs font-heading font-semibold text-brand-deep mb-1.5">Message *</label>
          <textarea id="contact-message" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} required placeholder="Précisez votre demande…" className="w-full rounded-xl bg-brand-beige/40 border border-brand-cream px-4 py-3 text-sm text-brand-ink focus:outline-none focus:border-brand-secondary" />
        </div>

        <button type="submit" className="btn-sheen w-full sm:w-auto px-7 py-3.5 rounded-xl bg-brand-deep text-white font-heading font-semibold text-sm hover:bg-brand-secondary transition inline-flex items-center justify-center gap-2 shadow-subtle">
          <Send className="w-4 h-4 text-brand-gold" />
          <span>Ouvrir dans ma messagerie</span>
        </button>
      </form>
    </div>
  );
}
