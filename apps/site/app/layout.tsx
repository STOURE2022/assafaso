import type { Metadata } from "next";
import { Fraunces, Inter, Plus_Jakarta_Sans } from "next/font/google";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { Chatbot } from "../components/Chatbot";
import { SeulementAccueil } from "../components/SeulementAccueil";
import { obtenirLogo } from "../services/api";
import "./globals.css";

const fraunces = Fraunces({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-fraunces" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-jakarta" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: {
    default: "ASOFASO | Association de Solidarité Familiale Soutra",
    template: "%s | ASOFASO",
  },
  description:
    "Association de Solidarité Familiale Soutra (A.SO.FA.SO.), association à caractère social et à but non lucratif. Solidarité, accompagnement, accès à l'eau potable et aux denrées alimentaires.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const logoCheminR2 = await obtenirLogo().catch(() => null);

  return (
    <html lang="fr" className={`scroll-smooth ${fraunces.variable} ${jakarta.variable} ${inter.variable}`}>
      <body className="bg-white text-brand-text font-sans antialiased selection:bg-brand-deep selection:text-white overflow-x-hidden flex flex-col min-h-screen">
        <Header logoCheminR2={logoCheminR2} />
        <main className="flex-1">{children}</main>
        <SeulementAccueil>
          <Footer />
        </SeulementAccueil>
        <Chatbot />
      </body>
    </html>
  );
}
