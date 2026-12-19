import { useServiceWorkerUpdate } from "../hooks/useServiceWorkerUpdate";

export function MiseAJourBanner() {
  const { disponible, actualiser } = useServiceWorkerUpdate();
  if (!disponible) return null;

  return (
    <div className="flex items-center justify-center gap-3 px-4 py-2 bg-[var(--color-success-bg)] border-b border-[var(--color-success)] text-[var(--color-success)] text-[13px] font-semibold flex-wrap">
      <span>Une nouvelle version d'ASOFASO est disponible.</span>
      <button
        onClick={actualiser}
        className="bg-[var(--color-success)] text-white border-none rounded-lg px-3 py-1 text-xs font-bold cursor-pointer"
      >
        Actualiser
      </button>
    </div>
  );
}
