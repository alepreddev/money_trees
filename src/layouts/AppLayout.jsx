import { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import {
  ArrowLeftRight,
  LayoutDashboard,
  Moon,
  Plus,
  Sun,
  Tags,
  Target,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import SettingsModal from '@/components/SettingsModal';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const DESKTOP_NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/accounts', label: 'Cuentas', icon: Wallet },
  { to: '/transactions', label: 'Transacciones', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Presupuestos', icon: Target },
  { to: '/categories', label: 'Categorías', icon: Tags },
];

/**
 * AppLayout — Layout principal minimalista estilo Radix UI / power-diagram.
 */
export default function AppLayout() {
  const { user, profile, signOut } = useAuth();
  const { resolvedMode, toggleMode } = useTheme();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null);

  const avatarUrl =
    profile?.avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    null;
  const showAvatar = Boolean(avatarUrl) && failedAvatarUrl !== avatarUrl;
  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    'Usuario';
  const initial = (user?.email || displayName || 'U').charAt(0).toUpperCase();

  async function handleSignOut() {
    await signOut();
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* === HEADER === */}
      <header className="sticky top-0 z-40 h-14 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Marca */}
          <NavLink to="/dashboard" className="flex items-center gap-2.5 shrink-0">
            <img
              src="/images/mt-icon.png"
              alt="Money Trees"
              className="size-7 object-contain dark:invert"
            />
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Money Trees
            </span>
          </NavLink>

          {/* Navegación Desktop */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Navegación principal">
            {DESKTOP_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-app-accent-subtle text-app-accent-text font-semibold'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )
                  }
                >
                  <Icon className="size-3.5" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Acciones derecha */}
          <div className="flex items-center gap-1.5">
            {/* Acceso móvil a Categorías */}
            <NavLink
              to="/categories"
              className={({ isActive }) =>
                cn(
                  'md:hidden inline-flex size-8 items-center justify-center rounded-lg border border-border transition-colors',
                  isActive
                    ? 'bg-app-accent-subtle border-app-accent-border text-app-accent-text'
                    : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                )
              }
              aria-label="Gestionar categorías"
              title="Categorías"
            >
              <Tags className="size-4" strokeWidth={1.75} />
            </NavLink>

            {/* Toggle rápido Claro / Oscuro */}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={toggleMode}
              aria-label={resolvedMode === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              title={resolvedMode === 'dark' ? 'Modo claro' : 'Modo oscuro'}
            >
              {resolvedMode === 'dark' ? (
                <Sun className="size-4" strokeWidth={1.75} />
              ) : (
                <Moon className="size-4" strokeWidth={1.75} />
              )}
            </Button>

            {/* Botón de perfil / configuración */}
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="flex items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-muted cursor-pointer"
              aria-label="Abrir configuración de cuenta"
              title="Configuración de cuenta"
            >
              <div className="flex size-6 items-center justify-center overflow-hidden rounded-full bg-primary text-[11px] font-semibold text-primary-foreground shrink-0">
                {showAvatar ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    onError={() => setFailedAvatarUrl(avatarUrl)}
                    className="size-full object-cover"
                  />
                ) : (
                  <span>{initial}</span>
                )}
              </div>
              <span className="hidden sm:inline max-w-[120px] truncate text-xs font-medium text-foreground">
                {displayName}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* === CONTENIDO PRINCIPAL === */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 md:py-8 md:pb-10">
        <Outlet />
      </main>

      {/* === NAVEGACIÓN INFERIOR (Mobile) === */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-background/90 backdrop-blur-md px-2"
      >
        <div className="mx-auto grid h-full max-w-md grid-cols-5 items-center">
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors',
                isActive ? 'text-app-accent-text font-semibold' : 'text-muted-foreground'
              )
            }
          >
            <LayoutDashboard className="size-4" strokeWidth={1.75} />
            <span>Inicio</span>
          </NavLink>

          <NavLink
            to="/accounts"
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors',
                isActive ? 'text-app-accent-text font-semibold' : 'text-muted-foreground'
              )
            }
          >
            <Wallet className="size-4" strokeWidth={1.75} />
            <span>Cuentas</span>
          </NavLink>

          <NavLink
            to="/transactions/new"
            aria-label="Nuevo movimiento"
            title="Nuevo movimiento"
            className="flex items-center justify-center"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform active:scale-95">
              <Plus className="size-5" strokeWidth={2} />
            </span>
          </NavLink>

          <NavLink
            to="/transactions"
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors',
                isActive ? 'text-app-accent-text font-semibold' : 'text-muted-foreground'
              )
            }
          >
            <ArrowLeftRight className="size-4" strokeWidth={1.75} />
            <span>Flujo</span>
          </NavLink>

          <NavLink
            to="/budgets"
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors',
                isActive ? 'text-app-accent-text font-semibold' : 'text-muted-foreground'
              )
            }
          >
            <Target className="size-4" strokeWidth={1.75} />
            <span>Metas</span>
          </NavLink>
        </div>
      </nav>

      {/* === MODAL DE CONFIGURACIÓN === */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        user={user}
        profile={profile}
        onSignOut={handleSignOut}
      />
    </div>
  );
}
