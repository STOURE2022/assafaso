import { Button } from "./ui/Button";

interface ConfirmDialogProps {
  titre?: string;
  message: string;
  texteConfirmer?: string;
  texteAnnuler?: string;
  onConfirmer: () => void;
  onAnnuler: () => void;
}

export function ConfirmDialog({
  titre = "Confirmation",
  message,
  texteConfirmer = "Confirmer l'envoi",
  texteAnnuler = "Annuler",
  onConfirmer,
  onAnnuler,
}: ConfirmDialogProps) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={titre}>
      <div className="absolute inset-0 bg-black/40" onClick={onAnnuler} />
      <div className="relative w-full max-w-sm bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.18)] p-5.5 flex flex-col gap-4">
        <h2 className="text-base font-extrabold m-0">{titre}</h2>
        <p className="text-sm text-[var(--color-text-muted)] m-0">{message}</p>
        <div className="flex justify-end gap-2.5">
          <Button variante="secondaire" onClick={onAnnuler}>
            {texteAnnuler}
          </Button>
          <Button variante="primaire" onClick={onConfirmer}>
            {texteConfirmer}
          </Button>
        </div>
      </div>
    </div>
  );
}
