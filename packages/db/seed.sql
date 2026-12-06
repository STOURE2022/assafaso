-- Données de démonstration pour le développement local (wrangler d1 execute --local).
-- Aucune valeur réelle : IBAN, BIC et numéro Wero sont des placeholders à remplacer
-- depuis l'écran Paramètres avant la mise en production.

INSERT INTO parametres_association (
  id, nom_association, iban, bic, titulaire_compte, numero_wero,
  modele_relance_niveau1, modele_relance_niveau2, modele_relance_niveau3, modele_relance_niveau4,
  modifie_le
) VALUES (
  1, 'ASOFASO', 'FR76 XXXX XXXX XXXX XXXX XXXX XXX', 'XXXXXXXX', 'Association ASOFASO', '+33 6 XX XX XX XX',
  'Bonjour {PRENOM}, votre cotisation ASOFASO de {DETAIL} n''a pas encore été réglée. Merci de régulariser via {PAIEMENT}. {LIEN_ESPACE}',
  'Bonjour {PRENOM}, votre retard atteint {TOTAL} ({DETAIL}). Merci de régulariser rapidement via {PAIEMENT}. {LIEN_ESPACE}',
  'Bonjour {PRENOM}, {ASSO} vous rappelle un retard de {TOTAL} ({DETAIL}). Contactez le trésorier si besoin. {PAIEMENT}',
  'Bonjour {PRENOM}, votre retard de {TOTAL} ({DETAIL}) est important. Merci de nous contacter rapidement. {PAIEMENT}',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
);

INSERT INTO utilisateurs (email, nom, role, cree_le) VALUES
  ('admin@asofaso.local', 'Administrateur Démo', 'Administrateur', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('tresorier@asofaso.local', 'Trésorier Démo', 'Tresorier', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('secretaire@asofaso.local', 'Secrétaire Démo', 'Secretaire', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('comptable@asofaso.local', 'Comptable Démo', 'Comptable', strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ('lecture@asofaso.local', 'Lecture Seule Démo', 'LectureSeule', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
