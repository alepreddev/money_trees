import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const SIZE_MAP = {
  'w-sm': 'max-w-sm',
  'w-lg': 'max-w-3xl',
  'w-xl': 'max-w-5xl',
};

/**
 * Modal — Wrapper limpio sobre Radix Dialog (focus trap, Escape, portal y scroll lock nativos).
 */
export default function Modal({ isOpen, onClose, title, children, sizeClass = '' }) {
  const maxWidthClass = SIZE_MAP[sizeClass] || 'max-w-lg';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className={cn('flex flex-col p-0 overflow-hidden', maxWidthClass)}>
        {title && (
          <DialogHeader className="px-6 pt-5 pb-3 border-b border-border shrink-0">
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
        )}
        <div className="overflow-y-auto px-6 py-5 max-h-[calc(88vh-4.5rem)]">
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
