"use client";

import { usePathname } from "next/navigation";

/** N'affiche son contenu (ex. le pied de page) que sur la page d'accueil. */
export function SeulementAccueil({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname !== "/") return null;
  return <>{children}</>;
}
