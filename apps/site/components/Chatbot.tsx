"use client";

import { useEffect, useRef, useState } from "react";
import { Send, X } from "lucide-react";
import { chatbotFaq } from "../data/chatbotFaq";
import { trouverMeilleureReponse, type EntreeFaq } from "../lib/chatbot";

interface Message {
  id: string;
  auteur: "bot" | "visiteur";
  texte: string;
}

const MESSAGE_ACCUEIL =
  "Bonjour ! Je suis l'assistant ASOFASO. Posez-moi une question sur l'adhésion, les tarifs, les garanties en cas de décès, les sadaqas ou nos coordonnées.";

const REPONSE_INCONNUE =
  "Je n'ai pas de réponse précise à ce sujet dans mes informations. Contactez directement l'équipe ASOFASO : soutraasofaso@gmail.com ou +33 7 54 20 51 61.";

// Entrées conversationnelles (salutations, remerciements...) : jamais proposées comme suggestion de sujet.
const IDS_HORS_ROTATION = new Set(["salutation", "remerciement", "qui-es-tu"]);
const BASSIN_SUJETS = chatbotFaq.filter((e) => !IDS_HORS_ROTATION.has(e.id));

const IDS_SUGGESTIONS_INITIALES = ["frais-adhesion", "cellule-de-veille", "comment-adherer", "sadaqas", "contact"];
const NOMBRE_SUGGESTIONS = 4;
const DELAI_REPONSE_MS = 500;

function entreesParIds(ids: string[]): EntreeFaq[] {
  return ids.map((id) => chatbotFaq.find((e) => e.id === id)).filter((e): e is EntreeFaq => Boolean(e));
}

function suggestionsInitiales(): EntreeFaq[] {
  return entreesParIds(IDS_SUGGESTIONS_INITIALES);
}

let compteurId = 0;
function idUnique(): string {
  compteurId += 1;
  return `msg-${compteurId}`;
}

/** Visage de l'assistant : photo d'une membre de l'équipe ASOFASO, consentante. */
function AvatarAssistant({ className }: { className?: string }) {
  return <img src="/assistant-asofaso.jpg" alt="Assistante ASOFASO" className={`rounded-full object-cover ${className ?? ""}`} />;
}

const TAILLE_BOUTON = 64;
const MARGE_ECRAN = 8;
const SEUIL_GLISSER_PX = 4;

interface PositionGlissee {
  x: number;
  y: number;
}

interface SuiviGlissement {
  pointerId: number;
  offsetX: number;
  offsetY: number;
  startX: number;
  startY: number;
}

function BulleEnTrainDecrire() {
  return (
    <div className="flex justify-start">
      <div className="bg-white border border-brand-gold/30 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-brand-secondary/60 animate-bounce"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </div>
    </div>
  );
}

export function Chatbot() {
  const [ouvert, setOuvert] = useState(false);
  const [messages, setMessages] = useState<Message[]>([{ id: idUnique(), auteur: "bot", texte: MESSAGE_ACCUEIL }]);
  const [suggestions, setSuggestions] = useState<EntreeFaq[]>(suggestionsInitiales);
  const [saisie, setSaisie] = useState("");
  const [enTrainDecrire, setEnTrainDecrire] = useState(false);
  const [posBouton, setPosBouton] = useState<PositionGlissee | null>(null);
  const finDesMessages = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idsDejaProposes = useRef<Set<string>>(new Set(IDS_SUGGESTIONS_INITIALES));
  const glissementRef = useRef<SuiviGlissement | null>(null);
  const aBougeRef = useRef(false);

  useEffect(() => {
    finDesMessages.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, ouvert, enTrainDecrire]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // Empêche la page de défiler derrière la fenêtre pendant qu'elle est ouverte.
  useEffect(() => {
    if (!ouvert) return;
    const overflowPrecedent = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflowPrecedent;
    };
  }, [ouvert]);

  /** Pioche de nouveaux sujets jamais vus depuis le dernier cycle — les propositions tournent au lieu de rester figées. */
  function prochainesSuggestions(idQuiVientDetrePose?: string): EntreeFaq[] {
    if (idQuiVientDetrePose) idsDejaProposes.current.add(idQuiVientDetrePose);

    let disponibles = BASSIN_SUJETS.filter((e) => !idsDejaProposes.current.has(e.id));
    if (disponibles.length < NOMBRE_SUGGESTIONS) {
      idsDejaProposes.current = new Set(idQuiVientDetrePose ? [idQuiVientDetrePose] : []);
      disponibles = BASSIN_SUJETS.filter((e) => !idsDejaProposes.current.has(e.id));
    }

    const melangees = [...disponibles].sort(() => Math.random() - 0.5).slice(0, NOMBRE_SUGGESTIONS);
    melangees.forEach((e) => idsDejaProposes.current.add(e.id));
    return melangees;
  }

  function reinitialiser() {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setMessages([{ id: idUnique(), auteur: "bot", texte: MESSAGE_ACCUEIL }]);
    setSuggestions(suggestionsInitiales());
    idsDejaProposes.current = new Set(IDS_SUGGESTIONS_INITIALES);
    setSaisie("");
    setEnTrainDecrire(false);
  }

  function fermer() {
    setOuvert(false);
    reinitialiser();
  }

  function basculer() {
    if (ouvert) {
      fermer();
    } else {
      setOuvert(true);
    }
  }

  function surPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    glissementRef.current = {
      pointerId: e.pointerId,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      startX: e.clientX,
      startY: e.clientY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function surPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const g = glissementRef.current;
    if (!g || g.pointerId !== e.pointerId) return;
    if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < SEUIL_GLISSER_PX) return;

    aBougeRef.current = true;
    const x = Math.min(Math.max(MARGE_ECRAN, e.clientX - g.offsetX), window.innerWidth - TAILLE_BOUTON - MARGE_ECRAN);
    const y = Math.min(Math.max(MARGE_ECRAN, e.clientY - g.offsetY), window.innerHeight - TAILLE_BOUTON - MARGE_ECRAN);
    setPosBouton({ x, y });
  }

  function surPointerUp() {
    glissementRef.current = null;
  }

  function surClicBouton() {
    if (aBougeRef.current) {
      aBougeRef.current = false;
      return;
    }
    basculer();
  }

  /** Repositionne la fenêtre près de la bulle une fois qu'elle a été déplacée, en restant dans l'écran. */
  function styleFenetre(): React.CSSProperties | undefined {
    if (!posBouton || typeof window === "undefined") return undefined;

    const style: React.CSSProperties = { position: "fixed" };
    const espace = 12;

    if (posBouton.y > window.innerHeight / 2) {
      style.bottom = window.innerHeight - posBouton.y + espace;
    } else {
      style.top = posBouton.y + TAILLE_BOUTON + espace;
    }

    if (posBouton.x > window.innerWidth / 2) {
      style.right = Math.max(MARGE_ECRAN, window.innerWidth - posBouton.x - TAILLE_BOUTON);
    } else {
      style.left = posBouton.x;
    }

    return style;
  }

  function poserQuestion(question: string) {
    const texte = question.trim();
    if (!texte) return;

    const entree = trouverMeilleureReponse(texte, chatbotFaq);
    setMessages((precedents) => [...precedents, { id: idUnique(), auteur: "visiteur", texte }]);
    setSaisie("");
    setEnTrainDecrire(true);

    timeoutRef.current = setTimeout(() => {
      setMessages((precedents) => [...precedents, { id: idUnique(), auteur: "bot", texte: entree?.reponse ?? REPONSE_INCONNUE }]);
      setEnTrainDecrire(false);
      setSuggestions(prochainesSuggestions(entree?.id));
    }, DELAI_REPONSE_MS);
  }

  return (
    <div className={posBouton ? "z-50" : "fixed bottom-5 right-4 sm:right-6 z-50"}>
      {ouvert && (
        <div
          style={styleFenetre()}
          className={`${posBouton ? "" : "mb-3"} w-[min(92vw,380px)] h-[min(70vh,540px)] rounded-2xl bg-white border-2 border-brand-gold/40 shadow-lift flex flex-col overflow-hidden`}
        >
          <div className="bg-gradient-to-br from-brand-deep to-brand-dark text-white px-4 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full overflow-hidden border border-brand-gold/30 shrink-0">
                <AvatarAssistant className="w-full h-full" />
              </div>
              <div>
                <span className="block font-heading font-bold text-sm leading-tight">Assistant ASOFASO</span>
                <span className="flex items-center gap-1.5 text-xs text-white/75 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                  En ligne pour vous aider
                </span>
              </div>
            </div>
            <button type="button" onClick={fermer} aria-label="Fermer l'assistant" className="p-1 rounded-lg hover:bg-white/10 transition">
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-3.5 py-4 space-y-3 bg-[#E7E0CC]">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.auteur === "visiteur" ? "justify-end" : "justify-start"}`}>
                <p
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                    m.auteur === "visiteur" ? "bg-brand-deep text-white rounded-br-sm" : "bg-white border border-brand-gold/30 text-brand-text rounded-bl-sm"
                  }`}
                >
                  {m.texte}
                </p>
              </div>
            ))}
            {enTrainDecrire && <BulleEnTrainDecrire />}
            <div ref={finDesMessages} />
          </div>

          <div className="shrink-0 flex flex-wrap gap-2 px-3 py-2.5 border-t border-brand-cream bg-white">
            {suggestions.map((entree) => (
              <button
                key={entree.id}
                type="button"
                onClick={() => poserQuestion(entree.question)}
                className="text-xs font-heading font-medium px-3 py-1.5 rounded-full bg-brand-beige border border-brand-gold/40 text-brand-deep hover:bg-brand-gold/20 transition"
              >
                {entree.question}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              poserQuestion(saisie);
            }}
            className="shrink-0 border-t border-brand-cream p-2.5 flex items-center gap-2 bg-white"
          >
            <input
              type="text"
              value={saisie}
              onChange={(e) => setSaisie(e.target.value)}
              placeholder="Écrivez votre question…"
              className="flex-1 min-w-0 rounded-xl border border-brand-cream px-3.5 py-2.5 text-sm text-brand-text focus:outline-none focus:border-brand-deep"
            />
            <button
              type="submit"
              aria-label="Envoyer"
              className="w-10 h-10 shrink-0 rounded-xl bg-brand-deep text-white flex items-center justify-center hover:bg-brand-secondary transition disabled:opacity-50"
              disabled={!saisie.trim()}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={surClicBouton}
        onPointerDown={surPointerDown}
        onPointerMove={surPointerMove}
        onPointerUp={surPointerUp}
        onPointerCancel={surPointerUp}
        style={{ touchAction: "none", ...(posBouton ? { position: "fixed", left: posBouton.x, top: posBouton.y } : undefined) }}
        className={`relative overflow-hidden w-16 h-16 rounded-full bg-brand-deep shadow-lift border-[3px] border-white flex items-center justify-center hover:bg-brand-secondary transition cursor-grab active:cursor-grabbing ${
          ouvert ? "" : "chatbot-scintille"
        }`}
        aria-label={ouvert ? "Fermer l'assistant ASOFASO" : "Ouvrir l'assistant ASOFASO"}
      >
        <AvatarAssistant className="w-full h-full" />
      </button>
    </div>
  );
}
