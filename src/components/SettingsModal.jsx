import { useState } from 'react';
import {
  Check,
  Info,
  Laptop,
  LogOut,
  Mail,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { ACCENT_COLORS } from '@/config/themes';
import { SUPPORTED_CURRENCIES } from '@/lib/currency';
import { Toast } from '@/lib/toast';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

const THEME_MODES = [
  { id: 'light', label: 'Claro', description: 'Fondo blanco nítido', icon: Sun },
  { id: 'dark', label: 'Oscuro', description: 'Superficies oscuras neutras', icon: Moon },
  { id: 'system', label: 'Sistema', description: 'Sigue el tema del equipo', icon: Laptop },
];

const NAV_SECTIONS = [
  { id: 'account', label: 'Cuenta', icon: User },
  { id: 'customize', label: 'Personalizar', icon: Palette },
  { id: 'about', label: 'Información', icon: Info },
];

/**
 * SettingsModal — Modal de configuración estilo PreferencesModal de power-diagram (Radix Dialog).
 */
export default function SettingsModal({ isOpen, onClose, user, profile, onSignOut }) {
  const [activeTab, setActiveTab] = useState('account');
  const [savingCurrency, setSavingCurrency] = useState(false);
  const { mode, setMode, accent, setAccent } = useTheme();
  const { preferredCurrency, updateProfile } = useAuth();

  const avatarUrl =
    profile?.avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    null;
  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    'Usuario';
  const email = user?.email || 'No disponible';
  const initial = displayName ? displayName.charAt(0).toUpperCase() : 'U';

  function handleModeChange(newMode, label) {
    setMode(newMode);
    Toast.show(`Modo ${label} activado`, { status: 'success' });
  }

  function handleAccentChange(newAccent, label) {
    setAccent(newAccent);
    Toast.show(`Acento ${label} aplicado`, { status: 'success' });
  }

  async function handleCurrencyChange(newCurrency) {
    setSavingCurrency(true);
    const { error } = await updateProfile({ preferred_currency: newCurrency });
    setSavingCurrency(false);

    if (error) {
      Toast.show(error.message || 'Error al actualizar la moneda principal', { status: 'error' });
    } else {
      Toast.show(`Moneda principal actualizada a ${newCurrency}`, { status: 'success' });
    }
  }

  function handleSignOutClick() {
    onClose();
    if (onSignOut) onSignOut();
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden gap-0">
        <DialogTitle className="sr-only">Configuración del Sistema</DialogTitle>
        <DialogDescription className="sr-only">
          Administra tu cuenta, moneda principal, apariencia y detalles de Money Trees.
        </DialogDescription>

        <div className="flex flex-col sm:flex-row min-h-[440px] max-h-[82vh]">
          {/* Sidebar */}
          <aside className="flex flex-col justify-between border-b sm:border-b-0 sm:border-r border-border bg-muted/30 p-3 sm:w-52 shrink-0">
            <div className="space-y-1">
              <p className="hidden sm:block px-2.5 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Configuración
              </p>
              <div className="flex sm:flex-col gap-1 overflow-x-auto">
                {NAV_SECTIONS.map((sec) => {
                  const Icon = sec.icon;
                  const isActive = activeTab === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setActiveTab(sec.id)}
                      className={cn(
                        'flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                        isActive
                          ? 'bg-app-accent-subtle text-app-accent-text font-semibold'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      )}
                    >
                      <Icon className="size-4 shrink-0" strokeWidth={1.75} />
                      <span>{sec.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="hidden sm:block pt-4 border-t border-border mt-4">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleSignOutClick}
                className="w-full justify-start text-rose-600 hover:text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              >
                <LogOut className="size-4" strokeWidth={1.75} />
                <span>Cerrar sesión</span>
              </Button>
            </div>
          </aside>

          {/* Contenido */}
          <div className="flex-1 overflow-y-auto p-6">
            {activeTab === 'account' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-foreground">Mi Cuenta</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Información general de tu perfil y preferencia de moneda.
                  </p>
                </div>

                {/* Tarjeta de perfil */}
                <div className="flex items-center gap-3.5 rounded-xl border border-border bg-muted/30 p-4">
                  <div className="flex size-12 items-center justify-center overflow-hidden rounded-full bg-primary text-base font-semibold text-primary-foreground shrink-0">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName} className="size-full object-cover" />
                    ) : (
                      <span>{initial}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
                    <p className="truncate text-xs text-muted-foreground">{email}</p>
                  </div>
                </div>

                {/* Filas de configuración */}
                <div className="divide-y divide-border rounded-xl border border-border bg-background dark:bg-zinc-950/40">
                  <div className="flex items-center justify-between gap-4 p-4">
                    <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                      <ShieldCheck className="size-4 text-foreground shrink-0" strokeWidth={1.75} />
                      <span>Proveedor de autenticación</span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                      <Mail className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
                      {user?.app_metadata?.provider === 'google' ? 'Google OAuth' : 'Correo y contraseña'}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
                    <div>
                      <p className="text-xs font-medium text-foreground">Moneda principal</p>
                      <p className="text-[11px] text-muted-foreground">
                        Divisa por defecto al crear cuentas, metas y presupuestos.
                      </p>
                    </div>
                    <Select
                      value={preferredCurrency}
                      onValueChange={handleCurrencyChange}
                      disabled={savingCurrency}
                    >
                      <SelectTrigger className="w-full sm:w-44 h-8 text-xs">
                        <SelectValue placeholder="Moneda" />
                      </SelectTrigger>
                      <SelectContent>
                        {SUPPORTED_CURRENCIES.map((cur) => (
                          <SelectItem key={cur.code} value={cur.code}>
                            {cur.code} — {cur.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Botón cerrar sesión en móvil */}
                <div className="sm:hidden pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSignOutClick}
                    className="w-full text-rose-600 border-rose-500/30 hover:bg-rose-500/10"
                  >
                    <LogOut className="size-4" strokeWidth={1.75} />
                    <span>Cerrar sesión</span>
                  </Button>
                </div>
              </div>
            )}

            {activeTab === 'customize' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-foreground">Personalizar Apariencia</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Elige el modo de visualización y el acento del sistema.
                  </p>
                </div>

                {/* Modo Claro / Oscuro / Sistema */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Sun className="size-3.5 text-foreground" strokeWidth={1.75} />
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Modo de visualización
                    </h4>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {THEME_MODES.map((opt) => {
                      const Icon = opt.icon;
                      const isSelected = mode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleModeChange(opt.id, opt.label)}
                          title={opt.description}
                          className={cn(
                            'relative flex flex-col justify-between rounded-xl border p-3.5 min-h-[88px] text-left transition-all cursor-pointer',
                            isSelected
                              ? 'bg-app-accent-subtle border-app-accent-border shadow-xs'
                              : 'bg-background border-border hover:bg-muted/50 dark:bg-zinc-950/40 dark:hover:bg-zinc-900'
                          )}
                        >
                          <div className="flex items-start justify-between w-full">
                            <Icon
                              className={cn(
                                'size-5',
                                isSelected ? 'text-app-accent-text' : 'text-muted-foreground'
                              )}
                              strokeWidth={1.75}
                            />
                            {isSelected && (
                              <span className="flex size-4 items-center justify-center rounded-full bg-app-accent text-app-accent-contrast">
                                <Check className="size-2.5" strokeWidth={2.5} />
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-semibold text-foreground mt-2">
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Paleta de 9 acentos */}
                <section className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Palette className="size-3.5 text-foreground" strokeWidth={1.75} />
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Color de acento
                    </h4>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {ACCENT_COLORS.map((item) => {
                      const isSelected = accent === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleAccentChange(item.id, item.label)}
                          title={item.description}
                          className={cn(
                            'flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all cursor-pointer',
                            isSelected
                              ? 'bg-app-accent-subtle border-app-accent-border'
                              : 'bg-background border-border hover:bg-muted/50 dark:bg-zinc-950/40 dark:hover:bg-zinc-900'
                          )}
                        >
                          <span
                            className="size-4 rounded-full shrink-0 border border-border flex items-center justify-center"
                            style={{
                              background: item.isMonochrome
                                ? 'linear-gradient(135deg, #18181b 50%, #ffffff 50%)'
                                : item.swatchHex,
                            }}
                          >
                            {isSelected && (
                              <Check
                                className={cn(
                                  'size-2.5',
                                  item.isMonochrome ? 'text-zinc-500' : 'text-white'
                                )}
                                strokeWidth={3}
                              />
                            )}
                          </span>
                          <span className="truncate text-xs font-medium text-foreground">
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'about' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-base font-semibold text-foreground">Acerca de Money Trees</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Información del sistema y créditos de desarrollo.
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-muted/30 p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <img
                      src="/images/mt-icon.png"
                      alt="Money Trees"
                      className="size-10 object-contain dark:invert"
                    />
                    <div>
                      <p className="text-sm font-semibold text-foreground">Money Trees</p>
                      <p className="text-xs text-muted-foreground">Versión 1.0.0</p>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Money Trees</strong> es una plataforma de finanzas personales multimoneda diseñada para controlar tu flujo de caja, presupuestos mensuales y metas de ahorro con precisión contable.
                  </p>

                  <div className="border-t border-border pt-3 text-xs text-muted-foreground">
                    <strong className="text-foreground">Desarrollado por:</strong> José Arocha.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
