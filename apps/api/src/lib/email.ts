/**
 * Interface EmailSender (section 6) : premier adaptateur = console, pour le
 * développement et les tests. Aucun envoi réel tant qu'aucun adaptateur
 * (Brevo/Resend) n'est explicitement activé par l'administrateur.
 */
export interface EmailSender {
  envoyerCodeConnexion(email: string, code: string): Promise<void>;
  envoyerLienConnexionMembre(email: string, lien: string): Promise<void>;
}

export class ConsoleEmailSender implements EmailSender {
  async envoyerCodeConnexion(email: string, code: string): Promise<void> {
    console.log(`[simulation e-mail] Code de connexion pour ${email} : ${code} (valable 10 minutes)`);
  }

  async envoyerLienConnexionMembre(email: string, lien: string): Promise<void> {
    console.log(`[simulation e-mail] Lien de connexion (espace adhérent) pour ${email} : ${lien} (valable 15 minutes)`);
  }
}
