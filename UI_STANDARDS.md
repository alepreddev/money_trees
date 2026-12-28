# Guía de Estándares UI/UX — Money Trees (Radix UI + Tailwind v4)

Este documento define las directrices oficiales de diseño y arquitectura de interfaz para **Money Trees**, alineadas con el sistema visual de `power-diagram` (Radix UI, Tailwind CSS v4, tipografía Geist y tokens neutros OKLCH).

---

## 1. Sistema Visual y Temas (`src/styles/app.css`, `src/config/themes.js`)
- **Framework:** Tailwind CSS v4 con tokens semánticos OKLCH (`--background`, `--foreground`, `--card`, `--muted`, `--border`, `--primary`, `--ring`).
- **Tipografía:** `Geist Variable` (`@fontsource-variable/geist`). Toda cifra financiera debe usar la utilidad `tabular-nums`.
- **Modos:** Soporte nativo para **Claro**, **Oscuro** (`.dark`) y **Sistema** (`prefers-color-scheme`).
- **Acento:** **Monocromo** por defecto (negro en modo claro / blanco en modo oscuro), personalizable desde *Configuración → Personalizar* entre 9 paletas (`--app-accent-*`).
- **Semántica financiera:** Toda la estructura e iconografía es neutra blanco/negro; los tonos semánticos (`text-income`, `text-expense`, `text-warning`) se reservan sutilmente para montos y alertas presupuestarias.

---

## 2. Primitivas Radix UI (`src/components/ui/`)
Toda nueva vista o formulario debe construirse usando las primitivas accesibles en `src/components/ui/`:
- **Botones:** `<Button variant="default | outline | secondary | ghost | destructive" size="xs | sm | default | lg | icon | icon-sm | icon-xs" />`
- **Modales y Confirmaciones:** `<Modal />` y `<ConfirmModal />` (basados en Radix `Dialog`: portal, focus trap, Escape y bloqueo de scroll nativos).
- **Selectores:** `<Select>`, `<SelectTrigger>`, `<SelectContent>`, `<SelectItem>` (basados en Radix `Select`; nunca usar `<select>` nativo).
- **Pestañas:** `<Tabs>`, `<TabsList>`, `<TabsTrigger>`, `<TabsContent>` (Radix `Tabs`).
- **Barras de progreso:** `<Progress />` (Radix `Progress`).
- **Notificaciones:** `Toast.show(msg, { status })` sobre `sonner` (`src/lib/toast.js`).

---

## 3. Iconografía Monocromática (`lucide-react`)
- **Prohibido usar emojis en la interfaz.** Todos los iconos deben ser SVG monocromáticos de `lucide-react` (`strokeWidth={1.75}`).
- Para iconos guardados en base de datos (`accounts.icon`, `categories.icon`, `saving_goals.icon`), usar siempre `<EntityIcon name={...} />` y `<IconPicker />` (`src/components/ui/entity-icon.jsx`), que mantienen compatibilidad automática con emojis heredados en registros antiguos.

---

## 4. Carga Localizada y Fricción Cero
- Al navegar entre pestañas, cambiar de mes o aplicar filtros, **nunca** desmontar el encabezado (`<header>`) ni los controles de filtro; renderizar el estado de carga (`<Loader2 className="size-4 animate-spin" />`) de forma localizada dentro de la lista o cuadrícula.
