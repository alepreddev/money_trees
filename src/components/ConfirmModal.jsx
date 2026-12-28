import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

/**
 * ConfirmModal — Diálogo de confirmación estilo Radix UI (inspirado en ConfirmDialog de power-diagram).
 * Soporta callbacks asíncronos bloqueando doble clic hasta resolver.
 */
export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title = '¿Estás seguro?',
  message = 'Esta acción no se puede deshacer.',
  confirmText = 'Eliminar',
  cancelText = 'Cancelar',
}) {
  const [confirming, setConfirming] = useState(false);

  async function handleConfirmClick() {
    if (confirming) return;
    setConfirming(true);
    try {
      await onConfirm();
    } finally {
      setConfirming(false);
      onClose();
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !confirming) onClose(); }}>
      <DialogContent className="max-w-md p-6 pb-5">
        <DialogHeader className="items-center text-center pr-0 gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
            <Trash2 className="size-5" strokeWidth={1.75} />
          </div>
          <DialogTitle className="text-base font-semibold text-foreground">
            {title}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed text-center max-w-sm">
            {message}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="flex-row items-center justify-center sm:justify-center gap-2 pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={confirming}
            onClick={onClose}
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={confirming}
            onClick={handleConfirmClick}
          >
            {confirming ? 'Procesando...' : confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
