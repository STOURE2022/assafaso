"use client";

import { useEffect, useState } from "react";
import { CalendarCheck2, Download } from "lucide-react";
import { formatDatePermanence, prochainePermanence } from "../lib/permanence";

function telechargerIcs(date: Date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");

  const contenu = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ASOFASO//Permanence Mensuelle//FR",
    "BEGIN:VEVENT",
    `UID:permanence-${yyyy}${mm}${dd}@asofaso.fr`,
    `DTSTAMP:${yyyy}${mm}${dd}T080000Z`,
    `DTSTART:${yyyy}${mm}${dd}T090000`,
    `DTEND:${yyyy}${mm}${dd}T180000`,
    "SUMMARY:Permanence mensuelle ASOFASO",
    "LOCATION:3 Cours de Luzard, Noisiel, FRANCE (chez M. TRAORE)",
    "DESCRIPTION:Permanence mensuelle de l'Association de Solidarité Familiale Soutra (ASOFASO). Contact : soutraasofaso@gmail.com",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([contenu], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = `permanence-asofaso-${yyyy}-${mm}-${dd}.ics`;
  document.body.appendChild(lien);
  lien.click();
  document.body.removeChild(lien);
  URL.revokeObjectURL(url);
}

export function PermanenceCard() {
  const [texteDate, setTexteDate] = useState<string | null>(null);
  const [date, setDate] = useState<Date | null>(null);

  useEffect(() => {
    const prochaine = prochainePermanence();
    setDate(prochaine);
    setTexteDate(formatDatePermanence(prochaine));
  }, []);

  return (
    <div className="rounded-2xl bg-brand-deep text-white p-6 shadow-card border border-brand-gold/40 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-heading font-semibold uppercase tracking-wider text-brand-gold">Agenda associatif</span>
        <CalendarCheck2 className="w-5 h-5 text-brand-gold" />
      </div>
      <p className="text-xs text-white/80">Prochaine ouverture mensuelle calculée :</p>
      <p className="font-editorial text-xl font-semibold text-white">{texteDate ?? "Calcul…"}</p>
      <p className="text-xs text-white/80">De 09h00 à 18h00 · 3 Cours de Luzard, Noisiel</p>
      <button
        type="button"
        onClick={() => date && telechargerIcs(date)}
        disabled={!date}
        className="mt-2 w-full py-2.5 px-4 rounded-xl bg-white text-brand-deep font-heading font-semibold text-xs hover:bg-brand-beige transition inline-flex items-center justify-center gap-2 disabled:opacity-60"
      >
        <Download className="w-4 h-4 text-brand-secondary" />
        <span>Télécharger le rappel calendrier (.ics)</span>
      </button>
    </div>
  );
}
