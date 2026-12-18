/**
 * Interface EmailSender (section 6) : premier adaptateur = console, pour le
 * développement et les tests. Aucun envoi réel tant qu'aucun adaptateur
 * (Brevo/Resend) n'est explicitement activé par l'administrateur.
 */
export interface EmailSender {
  envoyerLienConnexionMembre(email: string, lien: string): Promise<void>;
  envoyerAnnonce(email: string, titre: string, message: string): Promise<void>;
}

export class ConsoleEmailSender implements EmailSender {
  async envoyerLienConnexionMembre(email: string, lien: string): Promise<void> {
    console.log(`[simulation e-mail] Lien de connexion (espace adhérent) pour ${email} : ${lien} (valable 15 minutes)`);
  }

  async envoyerAnnonce(email: string, titre: string, message: string): Promise<void> {
    console.log(`[simulation e-mail] Annonce pour ${email} — ${titre} : ${message}`);
  }
}
