"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartHandshake, Menu, UserRound, X } from "lucide-react";
import { obtenirLogo, urlMedia } from "../services/api";

const URL_ADMIN = process.env.NEXT_PUBLIC_ADMIN_URL ?? "http://localhost:5173";

const LIENS = [
  { href: "/", libelle: "Accueil" },
  { href: "/qui-sommes-nous", libelle: "Qui sommes-nous" },
  { href: "/missions", libelle: "Missions" },
  { href: "/adhesion-et-garanties", libelle: "Garanties" },
  { href: "/nos-sadaqas", libelle: "Sadaqas" },
  { href: "/actions", libelle: "Réalisations" },
  { href: "/dirigeants", libelle: "Bureau" },
  { href: "/actualites", libelle: "Actualités" },
  { href: "/contact", libelle: "Contact" },
];

function Logo({ logoCheminR2 }: { logoCheminR2: string | null }) {
  if (logoCheminR2) {
    return <img src={urlMedia(logoCheminR2)} alt="ASOFASO" className="w-11 h-11 rounded-xl object-cover shrink-0" />;
  }
  return (
    <div className="w-11 h-11 rounded-xl bg-brand-deep flex items-center justify-center shadow-subtle group-hover:bg-brand-secondary transition-colors shrink-0">
      <svg className="w-6 h-6" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M16 4L27 10.5V21.5L16 28L5 21.5V10.5L16 4Z" stroke="#C9A45C" strokeWidth="1.75" />
        <path d="M16 10L22 21H10L16 10Z" fill="#FFFFFF" />
        <circle cx="16" cy="17.5" r="1.75" fill="#145C42" />
      </svg>
    </div>
  );
}

export function Header() {
  const pathname = usePathname();
  const [menuOuvert, setMenuOuvert] = useState(false);
  const [replie, setReplie] = useState(false);
  const [logoCheminR2, setLogoCheminR2] = useState<string | null>(null);

  useEffect(() => {
    obtenirLogo()
      .then(setLogoCheminR2)
      .catch(() => {});
  }, []);

  useEffect(() => {
    function onScroll() {
      setReplie(window.scrollY > 24);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <div className="bg-brand-dark text-white/90 text-xs border-b border-brand-gold/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-end gap-2">
          <div className="flex items-center gap-3">
            <a
              href={`${URL_ADMIN}/connexion`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-brand-gold/30 hover:bg-white/20 transition no-underline text-white/90 shrink-0"
            >
              <UserRound className="w-3.5 h-3.5 text-brand-gold" />
              <span>Espace membres</span>
            </a>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-brand-beige transition-all duration-300">
        <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 transition-all duration-300 ${replie ? "h-16" : "h-20"}`}>
          <Link href="/" className="flex items-center gap-3.5 group focus:outline-none no-underline">
            <Logo logoCheminR2={logoCheminR2} />
            <div className="flex flex-col">
              <span className="font-heading font-bold text-xl text-brand-deep tracking-tight leading-none">ASOFASO</span>
              <span className="text-[11px] font-medium text-brand-text/80 tracking-wide mt-1">Solidarité Familiale Soutra</span>
            </div>
          </Link>

          <nav aria-label="Navigation principale" className="hidden xl:flex items-center gap-4 text-sm font-medium text-brand-text">
            {LIENS.map((lien) => {
              const actif = pathname === lien.href;
              return (
                <Link
                  key={lien.href}
                  href={lien.href}
                  className={`py-1.5 no-underline transition-colors ${
                    actif ? "text-brand-deep font-semibold border-b-2 border-brand-gold" : "text-brand-text hover:text-brand-deep"
                  }`}
                >
                  {lien.libelle}
                </Link>
              );
            })}
          </nav>

          <div className="hidden sm:flex items-center gap-2.5">
            <Link href="/adhesion" className="px-3 py-2.5 rounded-xl text-sm font-heading font-semibold text-brand-deep hover:bg-brand-beige transition-colors no-underline">
              Adhérer
            </Link>
            <Link
              href="/soutenir"
              className="btn-sheen px-4 py-2.5 rounded-xl text-sm font-heading font-semibold bg-brand-deep text-white hover:bg-brand-secondary transition-colors shadow-subtle inline-flex items-center gap-2 no-underline"
            >
              <span>Nous soutenir</span>
              <HeartHandshake className="w-4 h-4 text-brand-gold" />
            </Link>
            <button type="button" onClick={() => setMenuOuvert(true)} className="xl:hidden p-2.5 rounded-xl border border-brand-cream text-brand-deep hover:bg-brand-beige transition" aria-label="Menu">
              <Menu className="w-5 h-5" />
            </button>
          </div>

          <button type="button" onClick={() => setMenuOuvert(true)} className="sm:hidden p-2.5 rounded-xl border border-brand-cream text-brand-deep hover:bg-brand-beige transition" aria-label="Ouvrir le menu">
            <Menu className="w-6 h-6" />
          </button>
        </div>
      </header>

      <div
        className={`fixed inset-0 z-[60] transition-opacity duration-300 ${menuOuvert ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation mobile"
        aria-hidden={!menuOuvert}
      >
        <div className="absolute inset-0 bg-brand-ink/50 backdrop-blur-sm" onClick={() => setMenuOuvert(false)} />
        <div
          className={`absolute inset-y-0 right-0 w-full max-w-sm bg-white shadow-2xl rounded-l-3xl p-6 flex flex-col justify-between overflow-y-auto transition-transform duration-300 ease-out ${
            menuOuvert ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <div>
            <div className="flex items-center justify-between pb-5 border-b border-brand-beige">
              <div className="flex items-center gap-2.5">
                <Logo logoCheminR2={logoCheminR2} />
                <span className="font-heading font-bold text-lg text-brand-deep">ASOFASO</span>
              </div>
              <button type="button" onClick={() => setMenuOuvert(false)} className="p-2 rounded-full text-brand-text hover:bg-brand-beige transition" aria-label="Fermer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="mt-6 flex flex-col gap-1.5 text-base font-medium">
              {LIENS.map((lien) => {
                const actif = pathname === lien.href;
                return (
                  <Link
                    key={lien.href}
                    href={lien.href}
                    onClick={() => setMenuOuvert(false)}
                    className={`px-4 py-3 rounded-xl no-underline transition-colors flex items-center justify-between ${
                      actif ? "bg-brand-beige text-brand-deep font-semibold border-l-4 border-brand-gold pl-3.5" : "text-brand-text hover:bg-brand-beige"
                    }`}
                  >
                    {lien.libelle}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="pt-6 border-t border-brand-beige flex flex-col gap-3">
            <Link
              href="/adhesion"
              onClick={() => setMenuOuvert(false)}
              className="w-full py-3.5 rounded-xl border border-brand-deep/30 text-brand-deep font-heading font-semibold text-sm text-center no-underline hover:bg-brand-beige transition-colors"
            >
              Adhérer à ASOFASO
            </Link>
            <Link
              href="/soutenir"
              onClick={() => setMenuOuvert(false)}
              className="btn-sheen w-full py-3.5 rounded-xl bg-brand-deep text-white font-heading font-semibold text-sm shadow-subtle text-center no-underline inline-flex items-center justify-center gap-2 hover:bg-brand-secondary transition-colors"
            >
              <span>Nous soutenir</span>
              <HeartHandshake className="w-4 h-4 text-brand-gold" />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
