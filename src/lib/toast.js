import { toast } from 'sonner';

/**
 * Wrapper unificado sobre Sonner (estándar shadcn/Radix).
 * Mantiene firma compatible con Toast.show(...) para todos los módulos.
 */
export const Toast = {
  show(message, { status = 'default', duration = 3500 } = {}) {
    const options = { duration };
    switch (status) {
      case 'success':
        return toast.success(message, options);
      case 'error':
        return toast.error(message, options);
      case 'warning':
        return toast.warning(message, options);
      case 'info':
        return toast.info(message, options);
      default:
        return toast(message, options);
    }
  },
};

export { toast };
