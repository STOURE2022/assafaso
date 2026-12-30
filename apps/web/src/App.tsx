import { Navigate, Route, Routes } from "react-router-dom";
import { useSession } from "./hooks/useSession";
import { usePreferences } from "./hooks/usePreferences";
import { Connexion } from "./pages/Connexion";
import { AppShell } from "./pages/AppShell";
import { TableauDeBord } from "./pages/TableauDeBord";
import { Parametres } from "./pages/Parametres";
import { RapportImport } from "./pages/RapportImport";
import { Comptes } from "./pages/Comptes";
import { FicheCompte } from "./pages/FicheCompte";
import { NouveauCompte } from "./pages/NouveauCompte";
import { Paiements } from "./pages/Paiements";
import { Tresorerie } from "./pages/Tresorerie";
import { Caisse } from "./pages/Caisse";
import { GrilleMensuelle } from "./pages/GrilleMensuelle";
import { ListingAdherents } from "./pages/ListingAdherents";
import { RapportRetards } from "./pages/RapportRetards";
import { RelancesAFaire } from "./pages/RelancesAFaire";
import { ModelesRelance } from "./pages/ModelesRelance";
import { Recus } from "./pages/Recus";
import { RecusAnnuels } from "./pages/RecusAnnuels";
import { PreferencesNotifications } from "./pages/PreferencesNotifications";
import { Aide } from "./pages/Aide";
import { InstallerApplication } from "./pages/InstallerApplication";
import { Diagnostics } from "./pages/Diagnostics";
import { useSessionMembre } from "./hooks/useSessionMembre";
import { InstallBanner } from "./components/InstallBanner";
import { MiseAJourBanner } from "./components/MiseAJourBanner";
import { ConnexionAdherent } from "./pages/ConnexionAdherent";
import { CreerAccesAdherent } from "./pages/CreerAccesAdherent";
import { EspaceAdherent } from "./pages/adherent/EspaceAdherent";
import { Accueil as AccueilAdherent } from "./pages/adherent/Accueil";
import { Payer } from "./pages/adherent/Payer";
import { MesPaiements } from "./pages/adherent/MesPaiements";
import { Famille, AjouterPersonne } from "./pages/adherent/Famille";
import { Papiers } from "./pages/adherent/Papiers";
import { Moi } from "./pages/adherent/Moi";
import { Messages as MessagesAdherent } from "./pages/adherent/Messages";
import { ComptesAdherents } from "./pages/ComptesAdherents";
import { DossiersDeces } from "./pages/DossiersDeces";
import { DetailDossierDeces } from "./pages/DetailDossierDeces";
import { Assemblees } from "./pages/Assemblees";
import { DetailAssemblee } from "./pages/DetailAssemblee";
import { Cagnottes } from "./pages/Cagnottes";
import { DetailCagnotte } from "./pages/DetailCagnotte";
import { DemandesPersonnes } from "./pages/DemandesPersonnes";
import { Utilisateurs } from "./pages/Utilisateurs";
import { MessagesGroupes } from "./pages/MessagesGroupes";
import { DetailAnnonce } from "./pages/DetailAnnonce";
import { RelevesBancaires } from "./pages/RelevesBancaires";
import { DetailReleve } from "./pages/DetailReleve";
import { DependantsEligibilite } from "./pages/DependantsEligibilite";
import { AgeLimiteFamille } from "./pages/AgeLimiteFamille";
import { Dirigeants } from "./pages/site/Dirigeants";
import { Contenu } from "./pages/site/Contenu";
import { ContactsWhatsapp } from "./pages/site/ContactsWhatsapp";
import { DemandesAdhesion } from "./pages/site/DemandesAdhesion";

export function App() {
  const { utilisateur, chargement, rafraichir, deconnexion } = useSession();
  const { preferences, modifier } = usePreferences(!!utilisateur);
  const { compte: compteMembre, chargement: chargementMembre, rafraichir: rafraichirMembre, deconnexion: deconnexionMembre } = useSessionMembre();

  if (chargement || chargementMembre) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--color-text-muted)]">Chargement…</div>
    );
  }

  return (
    <>
      <MiseAJourBanner />
      <InstallBanner connecte={!!utilisateur || !!compteMembre} />
      <Routes>
      <Route path="/connexion" element={utilisateur ? <Navigate to="/" replace /> : <Connexion onConnecte={rafraichir} />} />

      <Route
        path="/espace-adherent/connexion"
        element={compteMembre ? <Navigate to="/espace-adherent" replace /> : <ConnexionAdherent onConnecte={rafraichirMembre} />}
      />
      <Route
        path="/espace-adherent/creer-acces"
        element={compteMembre ? <Navigate to="/espace-adherent" replace /> : <CreerAccesAdherent onConnecte={rafraichirMembre} />}
      />
      <Route
        path="/espace-adherent"
        element={compteMembre ? <EspaceAdherent onDeconnexion={deconnexionMembre} /> : <Navigate to="/espace-adherent/connexion" replace />}
      >
        <Route index element={<AccueilAdherent />} />
        <Route path="payer" element={<Payer />} />
        <Route path="paiements" element={<MesPaiements />} />
        <Route path="famille" element={<Famille />} />
        <Route path="famille/ajouter" element={<AjouterPersonne />} />
        <Route path="papiers" element={<Papiers />} />
        <Route path="moi" element={<Moi />} />
        <Route path="messages" element={<MessagesAdherent />} />
        <Route path="*" element={<Navigate to="/espace-adherent" replace />} />
      </Route>
      <Route
        path="/espace-adherent/installer"
        element={<InstallerApplication retourVers="/espace-adherent" retourLibelle="Espace adhérent" />}
      />

      {utilisateur ? (
        <Route path="/" element={<AppShell utilisateur={utilisateur} onDeconnexion={deconnexion} />}>
          <Route
            index
            element={
              utilisateur.role === "admin_web" ? (
                <Navigate to="/site/dirigeants" replace />
              ) : (
                <TableauDeBord utilisateur={utilisateur} preferences={preferences} onModifierPreferences={modifier} />
              )
            }
          />
          <Route path="parametres" element={utilisateur.role === "Administrateur" ? <Parametres /> : <Navigate to="/" replace />} />
          <Route
            path="utilisateurs"
            element={utilisateur.role === "Administrateur" ? <Utilisateurs utilisateur={utilisateur} /> : <Navigate to="/" replace />}
          />
          <Route
            path="rapport-import"
            element={
              utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier" ? <RapportImport /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="comptes"
            element={utilisateur.role !== "admin_web" ? <Comptes utilisateur={utilisateur} /> : <Navigate to="/" replace />}
          />
          <Route
            path="comptes/nouveau"
            element={
              utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier" ? <NouveauCompte /> : <Navigate to="/comptes" replace />
            }
          />
          <Route path="comptes/:numero" element={<FicheCompte utilisateur={utilisateur} />} />
          <Route
            path="comptes-adherents"
            element={
              utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier" ? (
                <ComptesAdherents />
              ) : (
                <Navigate to="/comptes" replace />
              )
            }
          />
          <Route
            path="paiements"
            element={
              utilisateur.role !== "Secretaire" ? <Paiements utilisateur={utilisateur} /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="tresorerie"
            element={
              utilisateur.role !== "Secretaire" ? <Tresorerie utilisateur={utilisateur} /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="caisse"
            element={
              utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier" ? <Caisse /> : <Navigate to="/paiements" replace />
            }
          />
          <Route
            path="grille-mensuelle"
            element={
              ["Administrateur", "Tresorier", "Comptable"].includes(utilisateur.role) ? <GrilleMensuelle /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="listing-adherents"
            element={
              ["Administrateur", "Tresorier", "Secretaire", "Comptable"].includes(utilisateur.role) ? (
                <ListingAdherents />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="rapport-retards"
            element={
              ["Administrateur", "Tresorier", "Comptable"].includes(utilisateur.role) ? <RapportRetards /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="relances"
            element={
              ["Administrateur", "Tresorier", "Secretaire", "LectureSeule"].includes(utilisateur.role) ? (
                <RelancesAFaire />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="modeles-relance"
            element={
              ["Administrateur", "Tresorier", "Secretaire", "LectureSeule"].includes(utilisateur.role) ? (
                <ModelesRelance utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="recus"
            element={utilisateur.role !== "admin_web" ? <Recus utilisateur={utilisateur} /> : <Navigate to="/" replace />}
          />
          <Route
            path="recus-annuels"
            element={utilisateur.role !== "admin_web" ? <RecusAnnuels utilisateur={utilisateur} /> : <Navigate to="/" replace />}
          />
          <Route path="notifications/preferences" element={<PreferencesNotifications />} />
          <Route path="aide" element={<Aide utilisateur={utilisateur} />} />
          <Route path="aide/installer" element={<InstallerApplication />} />
          <Route path="diagnostics" element={utilisateur.role === "Administrateur" ? <Diagnostics /> : <Navigate to="/" replace />} />
          <Route
            path="dossiers-deces"
            element={
              utilisateur.role === "Administrateur" || utilisateur.role === "Secretaire" ? <DossiersDeces /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="dossiers-deces/:id"
            element={
              utilisateur.role === "Administrateur" || utilisateur.role === "Secretaire" ? (
                <DetailDossierDeces utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="assemblees"
            element={
              ["Administrateur", "Tresorier", "Secretaire", "LectureSeule"].includes(utilisateur.role) ? (
                <Assemblees utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="assemblees/:id"
            element={
              ["Administrateur", "Tresorier", "Secretaire", "LectureSeule"].includes(utilisateur.role) ? (
                <DetailAssemblee utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="cagnottes"
            element={
              ["Administrateur", "Tresorier", "Secretaire", "Comptable"].includes(utilisateur.role) ? (
                <Cagnottes utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="cagnottes/:id"
            element={
              ["Administrateur", "Tresorier", "Secretaire", "Comptable"].includes(utilisateur.role) ? (
                <DetailCagnotte utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="eligibilite-dependants"
            element={
              ["Administrateur", "Tresorier", "Secretaire", "Comptable", "LectureSeule"].includes(utilisateur.role) ? (
                <DependantsEligibilite utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="age-limite-famille"
            element={
              ["Administrateur", "Tresorier", "Secretaire", "Comptable", "LectureSeule"].includes(utilisateur.role) ? (
                <AgeLimiteFamille utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="releves-bancaires"
            element={
              ["Administrateur", "Tresorier", "Comptable"].includes(utilisateur.role) ? (
                <RelevesBancaires utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="releves-bancaires/:id"
            element={["Administrateur", "Tresorier", "Comptable"].includes(utilisateur.role) ? <DetailReleve utilisateur={utilisateur} /> : <Navigate to="/" replace />}
          />
          <Route
            path="messages-groupes"
            element={
              ["Administrateur", "Tresorier", "Secretaire"].includes(utilisateur.role) ? (
                <MessagesGroupes utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="messages-groupes/:id"
            element={["Administrateur", "Tresorier", "Secretaire"].includes(utilisateur.role) ? <DetailAnnonce /> : <Navigate to="/" replace />}
          />
          <Route
            path="demandes-personnes"
            element={
              ["Administrateur", "Tresorier", "Secretaire"].includes(utilisateur.role) ? (
                <DemandesPersonnes />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="site/dirigeants"
            element={
              ["admin_web", "Administrateur"].includes(utilisateur.role) ? (
                <Dirigeants utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="site/contenu"
            element={
              ["admin_web", "Administrateur"].includes(utilisateur.role) ? <Contenu utilisateur={utilisateur} /> : <Navigate to="/" replace />
            }
          />
          <Route
            path="site/contacts-whatsapp"
            element={
              ["admin_web", "Administrateur"].includes(utilisateur.role) ? (
                <ContactsWhatsapp utilisateur={utilisateur} />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route
            path="site/demandes-adhesion"
            element={["admin_web", "Administrateur"].includes(utilisateur.role) ? <DemandesAdhesion /> : <Navigate to="/" replace />}
          />
        </Route>
      ) : (
        <Route path="/" element={<Navigate to="/connexion" replace />} />
      )}

      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
