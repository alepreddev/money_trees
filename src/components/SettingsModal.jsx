import { useState } from 'react';
import Modal from '@/components/Modal';
import { Toast } from '@/lib/alerts/alerts';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { SUPPORTED_CURRENCIES } from '@/lib/currency';

/**
 * SettingsModal — Modal de configuración del usuario con barra lateral (sidebar).
 * 
 * Secciones:
 * 1. Cuenta (Información de usuario logueado, avatar, correo, estado)
 * 2. Personalizar (Modo claro/oscuro y temas de color - DESIGN.md)
 * 3. Información (Acerca de Money Trees y equipo de desarrollo)
 */
export default function SettingsModal({ isOpen, onClose, user, profile, onSignOut }) {
  const [activeTab, setActiveTab] = useState('account');
  const [savingCurrency, setSavingCurrency] = useState(false);
  const { mode, setMode, accent, setAccent } = useTheme();
  const { preferredCurrency, updateProfile } = useAuth();

  // Determinar nombre, email y avatar del usuario logueado
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url || user?.user_metadata?.picture || null;
  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.user_metadata?.name || profile?.email || user?.email || 'Usuario';
  const email = profile?.email || user?.email || 'No disponible';
  const initial = displayName ? displayName.charAt(0).toUpperCase() : 'U';

  function handleModeChange(newMode) {
    setMode(newMode);
    Toast.show(`Modo ${newMode === 'light' ? 'Claro' : 'Oscuro'} activado`, { type: 'ios', status: 'success' });
  }

  function handleAccentChange(newAccent, name) {
    setAccent(newAccent);
    Toast.show(`Tema ${name} aplicado`, { type: 'ios', status: 'success' });
  }

  async function handleCurrencyChange(e) {
    const newCurrency = e.target.value;
    setSavingCurrency(true);
    const { error } = await updateProfile({ preferred_currency: newCurrency });
    setSavingCurrency(false);

    if (error) {
      Toast.show(error.message || 'Error al actualizar la moneda principal', { type: 'ios', status: 'error' });
    } else {
      Toast.show(`Moneda principal actualizada a ${newCurrency}`, { type: 'ios', status: 'success' });
    }
  }

  function handleSignOutClick() {
    onClose();
    if (onSignOut) onSignOut();
  }

  function renderAccountTab() {
    return (
      <div className="settings-section">
        <h3 className="settings-section__title">Mi Cuenta</h3>
        <p className="settings-section__desc">
          Información general de tu perfil y credenciales de acceso.
        </p>

        <div className="settings-profile-card">
          <div className="settings-profile-avatar">
            {avatarUrl ? (
              <img src={avatarUrl} alt={displayName} className="app-header__avatar-img" />
            ) : (
              <span>{initial}</span>
            )}
          </div>
          <div className="settings-profile-info">
            <span className="settings-profile-name">{displayName}</span>
            <span className="settings-profile-email">{email}</span>
            {/* <span className="settings-profile-badge">⚡ Cuenta Pro Activa</span> */}
          </div>
        </div>

        <div className="settings-info-list">
          <div className="settings-info-row">
            <span className="settings-info-label">Proveedor de autenticación</span>
            <span className="settings-info-val">
              {user?.app_metadata?.provider === 'google' ? '🟢 Google OAuth' : '📧 Correo / Contraseña'}
            </span>
          </div>

          <div className="settings-info-row">
            <label htmlFor="settings-preferred-currency" className="settings-info-label">
              Moneda principal por defecto
            </label>
            <select
              id="settings-preferred-currency"
              value={preferredCurrency}
              onChange={handleCurrencyChange}
              disabled={savingCurrency}
              className="entity-form__select entity-form__select--small"
              style={{ maxWidth: '180px' }}
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.code} — {cur.symbol}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    );
  }

  function renderCustomizeTab() {
    return (
      <div className="settings-section">
        <h3 className="settings-section__title">Personalizar Apariencia</h3>
        <p className="settings-section__desc">
          Adapta la interfaz visual a tu estilo. (Las especificaciones de color se definirán en la siguiente fase).
        </p>

        <div style={{ marginBottom: '1.5rem' }}>
          <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.75rem' }}>
            Modo de visualización
          </label>
          <div className="settings-theme-grid">
            <button
              type="button"
              className={`settings-theme-card ${mode === 'light' ? 'settings-theme-card--active' : ''}`}
              onClick={() => handleModeChange('light')}
            >
              <span style={{ fontSize: '1.25rem' }}>☀️</span>
              <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Modo Claro</span>
            </button>
            <button
              type="button"
              className={`settings-theme-card ${mode === 'dark' ? 'settings-theme-card--active' : ''}`}
              onClick={() => handleModeChange('dark')}
            >
              <span style={{ fontSize: '1.25rem' }}>🌙</span>
              <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Modo Oscuro</span>
            </button>
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--color-text)', marginBottom: '0.75rem' }}>
            Tema de Color del Sistema
          </label>
          <div className="settings-theme-grid">
            <button
              type="button"
              className={`settings-theme-card ${accent === 'default' ? 'settings-theme-card--active' : ''}`}
              onClick={() => handleAccentChange('default', 'Fintech Navy (DESIGN.md)')}
            >
              <span className="settings-theme-dot" style={{ background: '#7C7CF2', border: '2px solid #080B11' }}></span>
              <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Navy & Lavender</span>
            </button>
            <button
              type="button"
              className={`settings-theme-card ${accent === 'emerald' ? 'settings-theme-card--active' : ''}`}
              onClick={() => handleAccentChange('emerald', 'Esmeralda')}
            >
              <span className="settings-theme-dot" style={{ background: '#10b981' }}></span>
              <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Esmeralda</span>
            </button>
            <button
              type="button"
              className={`settings-theme-card ${accent === 'sapphire' ? 'settings-theme-card--active' : ''}`}
              onClick={() => handleAccentChange('sapphire', 'Zafiro')}
            >
              <span className="settings-theme-dot" style={{ background: '#3b82f6' }}></span>
              <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Zafiro</span>
            </button>
            <button
              type="button"
              className={`settings-theme-card ${accent === 'amber' ? 'settings-theme-card--active' : ''}`}
              onClick={() => handleAccentChange('amber', 'Ámbar')}
            >
              <span className="settings-theme-dot" style={{ background: '#f59e0b' }}></span>
              <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Ámbar</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  function renderAboutTab() {
    return (
      <div className="settings-section">
        <h3 className="settings-section__title">Acerca de Money Trees</h3>
        <p className="settings-section__desc">
          Información del sistema y créditos de desarrollo.
        </p>

        <div className="settings-about-card">
          <div className="settings-about-brand">
            <img src="/images/mt-icon.png" alt="Money Trees" className="settings-about-logo" />
            <div>
              <div className="settings-about-title">Money Trees</div>
              <div className="settings-about-version">Versión 1.0.0</div>
            </div>
          </div>

          <p className="settings-about-text">
            <strong>Money Trees</strong> es una plataforma de vanguardia para la gestión financiera personal, control inteligente de flujo de caja y seguimiento de metas de ahorro.
          </p>

          <div style={{ borderTop: '1px solid var(--color-border-light)', paddingTop: '0.875rem', marginTop: '0.25rem', fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
            <p style={{ margin: 0 }}>
              <strong>Desarrollado por:</strong> José Arocha.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Configuración del Sistema" sizeClass="w-lg">
      <div className="settings-container">
        {/* Sidebar */}
        <aside className="settings-sidebar">
          <div className="settings-sidebar__nav">
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={`settings-tab ${activeTab === 'account' ? 'settings-tab--active' : ''}`}
            >
              <span className="settings-tab__icon">👤</span>
              <span className="settings-tab__label">Cuenta</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('customize')}
              className={`settings-tab ${activeTab === 'customize' ? 'settings-tab--active' : ''}`}
            >
              <span className="settings-tab__icon">🎨</span>
              <span className="settings-tab__label">Personalizar</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('about')}
              className={`settings-tab ${activeTab === 'about' ? 'settings-tab--active' : ''}`}
            >
              <span className="settings-tab__icon">ℹ️</span>
              <span className="settings-tab__label">Información</span>
            </button>
          </div>

          <div className="settings-sidebar__footer">
            <button
              type="button"
              onClick={handleSignOutClick}
              className="settings-logout-btn"
            >
              {/* <span style={{ fontSize: '1.125rem' }}>🚪</span> */}
              <span>Cerrar sesión</span>
            </button>
          </div>
        </aside>

        {/* Contenido */}
        <main className="settings-content">
          {activeTab === 'account' && renderAccountTab()}
          {activeTab === 'customize' && renderCustomizeTab()}
          {activeTab === 'about' && renderAboutTab()}
        </main>
      </div>
    </Modal>
  );
}
