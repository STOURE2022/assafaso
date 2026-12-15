"use client";

import { useState, type ReactNode } from "react";
import { Play } from "lucide-react";
import { urlMedia } from "../services/api";

/**
 * Encart média de la page d'accueil : affiche la photo (+ les badges passés
 * en `enfants`) tant que la vidéo n'est pas lancée, puis bascule sur un vrai
 * lecteur vidéo au clic — jamais de changement de page, jamais de popup.
 */
export function VideoPresentation({
  photoAccueilCheminR2,
  videoAccueilCheminR2,
  enfants,
}: {
  photoAccueilCheminR2: string | null;
  videoAccueilCheminR2: string | null;
  enfants: ReactNode;
}) {
  const [lecture, setLecture] = useState(false);

  if (lecture && videoAccueilCheminR2) {
    return (
      // eslint-disable-next-line jsx-a11y/media-has-caption -- vidéo de présentation institutionnelle, pas de dialogue à sous-titrer.
      <video
        src={urlMedia(videoAccueilCheminR2)}
        controls
        autoPlay
        playsInline
        poster={photoAccueilCheminR2 ? urlMedia(photoAccueilCheminR2) : undefined}
        className="absolute inset-0 w-full h-full object-contain bg-black"
      />
    );
  }

  return (
    <>
      {enfants}
      {videoAccueilCheminR2 && (
        <button
          type="button"
          onClick={() => setLecture(true)}
          aria-label="Lire la vidéo de présentation d'ASOFASO"
          className="group absolute inset-0 z-20 flex items-center justify-center cursor-pointer bg-transparent border-none"
        >
          <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/90 group-hover:bg-white flex items-center justify-center shadow-lift transition-all group-hover:scale-110">
            <Play className="w-7 h-7 sm:w-8 sm:h-8 text-brand-deep ml-1" fill="currentColor" />
          </span>
        </button>
      )}
    </>
  );
}
