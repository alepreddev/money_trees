import './alerts.css';

const MAX_VISIBLE_TOASTS = 4;
const HIDE_FALLBACK_MS = 450;

/**
 * Sistema de alertas por "JOSE AROCHA" Alep Red.
 * Integrado al bundle de React con limpieza garantizada y límite de apilamiento.
 */
class ToastLibrary {
    constructor() {
        this.container = null;
    }

    getContainer() {
        if (!this.container || !document.body.contains(this.container)) {
            this.container = document.getElementById('toast-container');
            if (!this.container) {
                this.container = document.createElement('div');
                this.container.id = 'toast-container';
                this.container.className = 'toast-container';
                document.body.prepend(this.container);
            }
        }
        return this.container;
    }

    /**
     * @param {string} message - Texto a mostrar
     * @param {Object} options - Configuración: { type: 'ios'|'android', status: 'success'|'error'..., duration: ms }
     */
    show(message, { type = 'ios', status = 'default', duration = 3500 } = {}) {
        const container = this.getContainer();
        const toast = document.createElement('div');

        toast.classList.add('toast', `toast-${type}`, status);
        toast.setAttribute('role', status === 'error' ? 'alert' : 'status');
        toast.textContent = message;

        // Insertar al inicio para que las nuevas aparezcan arriba
        container.prepend(toast);

        // Limitar toasts simultáneos descartando los más antiguos
        while (container.children.length > MAX_VISIBLE_TOASTS) {
            container.lastElementChild?.remove();
        }

        const removeSafely = () => {
            if (toast.isConnected) {
                toast.remove();
            }
        };

        // Lógica de borrado con fallback por si la pestaña inactiva no dispara transitionend
        setTimeout(() => {
            if (!toast.isConnected) return;
            toast.classList.add('hide');
            toast.addEventListener('transitionend', removeSafely, { once: true });
            setTimeout(removeSafely, HIDE_FALLBACK_MS);
        }, duration);
    }
}

export const Toast = new ToastLibrary();
