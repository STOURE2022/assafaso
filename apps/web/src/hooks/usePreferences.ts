import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

export interface Preferences {
  theme: "clair" | "sombre" | "auto";
  tailleTexte: "petite" | "normale" | "grande";
  contraste: boolean;
}

const DEFAUT: Preferences = { theme: "auto", tailleTexte: "normale", contraste: false };

const TAILLE_PX: Record<Preferences["tailleTexte"], string> = {
  petite: "15px",
  normale: "16px",
  grande: "19px",
};

function appliquer(preferences: Preferences) {
  const racine = document.documentElement;
  const sombreSysteme = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const sombre = preferences.theme === "sombre" || (preferences.theme === "auto" && sombreSysteme);
  racine.setAttribute("data-theme", sombre ? "sombre" : "clair");
  racine.setAttribute("data-contraste", preferences.contraste ? "renforce" : "normal");
  racine.style.setProperty("--font-scale", TAILLE_PX[preferences.tailleTexte]);
}

export function usePreferences(connecte: boolean) {
  const [preferences, setPreferences] = useState<Preferences>(DEFAUT);

  useEffect(() => {
    appliquer(DEFAUT);
    if (!connecte) return;
    api<Preferences>("/preferences").then((p) => {
      setPreferences(p);
      appliquer(p);
    });
  }, [connecte]);

  const modifier = useCallback(
    async (partiel: Partial<Preferences>) => {
      const maj = { ...preferences, ...partiel };
      setPreferences(maj);
      appliquer(maj);
      await api<Preferences>("/preferences", { method: "PUT", body: JSON.stringify(partiel) });
    },
    [preferences]
  );

  return { preferences, modifier };
}
