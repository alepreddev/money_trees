import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Window } from '@/lib/dinamic-windows/script';

// Pila global de modales abiertos para gestionar Escape (solo cierra el superior) y body scroll lock
const modalStack = [];
let previousBodyOverflow = '';

function lockBodyScroll(entry) {
  if (modalStack.length === 0) {
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  modalStack.push(entry);
}

function unlockBodyScroll(entry) {
  const idx = modalStack.indexOf(entry);
  if (idx !== -1) {
    modalStack.splice(idx, 1);
  }
  if (modalStack.length === 0) {
    document.body.style.overflow = previousBodyOverflow;
  }
}

/**
 * Modal — Componente modal accesible potenciado por "dinamic-windows".
 *
 * Mejoras de accesibilidad:
 * - Renderiza vía React Portal en `document.body` (evita recortes de `overflow`/`transform`/`z-index`).
 * - Cierre con tecla Escape (respetando pila de modales anidados).
 * - Bloqueo seguro de scroll en `body`.
 * - Restauración de foco al elemento disparador al cerrar.
 */
export default function Modal({ isOpen, onClose, title, children, sizeClass = '', animation = 'top' }) {
  const overlayRef = useRef(null);
  const cardRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const previousFocusRef = useRef(null);
  const [mounted, setMounted] = useState(isOpen);
  const isClosingRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Animación de apertura/cierre con dinamic-windows
  useEffect(() => {
    if (isOpen) {
      isClosingRef.current = false;
      setMounted(true);
      const timer = requestAnimationFrame(() => {
        if (overlayRef.current) {
          Window.openWindow(overlayRef.current);
        }
      });
      return () => cancelAnimationFrame(timer);
    }

    if (mounted && overlayRef.current && !isClosingRef.current) {
      isClosingRef.current = true;
      Window.closeWindow(overlayRef.current, () => {
        setMounted(false);
        isClosingRef.current = false;
      });
    }
  }, [isOpen, mounted]);

  // Bloqueo de scroll, cierre con Escape y gestión de foco
  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement;

    const stackEntry = { close: () => onCloseRef.current?.() };
    lockBodyScroll(stackEntry);

    // Enfocar la tarjeta solo si ningún hijo con autoFocus tomó el foco
    const focusTimer = requestAnimationFrame(() => {
      if (cardRef.current && !cardRef.current.contains(document.activeElement)) {
        cardRef.current.focus({ preventScroll: true });
      }
    });

    function handleKeyDown(e) {
      if (e.key === 'Escape' && modalStack[modalStack.length - 1] === stackEntry) {
        e.stopPropagation();
        onCloseRef.current?.();
      }
    }

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      unlockBodyScroll(stackEntry);

      const prevEl = previousFocusRef.current;
      if (prevEl && typeof prevEl.focus === 'function' && document.body.contains(prevEl)) {
        prevEl.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  function handleBackdropClick(e) {
    if (e.target === overlayRef.current) {
      onClose();
    }
  }

  if (!mounted && !isOpen) return null;

  const animClass = `win-from-${animation}`;

  return createPortal(
    <div
      ref={overlayRef}
      className="win-overlay"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={cardRef}
        tabIndex={-1}
        className={`win-card ${animClass} ${sizeClass}`}
        style={{ outline: 'none' }}
      >
        <div className="win-header">
          <h3>{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="win-close-btn"
            aria-label="Cerrar ventana"
          >
            &times;
          </button>
        </div>
        <div className="win-body">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
