import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Toast } from '@/lib/toast';
import { validateEmail } from '@/lib/validators';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

/**
 * LoginPage — Inicio de sesión minimalista estilo Radix UI.
 */
export default function LoginPage() {
  const { signIn, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    const emailVal = validateEmail(email);
    if (!emailVal.isValid) {
      setError(emailVal.error);
      Toast.show(emailVal.error, { status: 'error' });
      return;
    }

    setLoading(true);

    const { error: authError } = await signIn(emailVal.value, password);

    if (authError) {
      setError(authError.message);
      Toast.show(authError.message, { status: 'error' });
      setLoading(false);
    } else {
      Toast.show('¡Bienvenido de vuelta!', { status: 'success' });
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-6">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-border bg-card shadow-xl md:grid-cols-2">
        {/* Formulario */}
        <div className="flex flex-col justify-center gap-6 p-7 sm:p-10">
          <div className="space-y-2 text-center md:text-left">
            <div className="inline-flex items-center justify-center md:justify-start gap-2.5">
              <img
                src="/images/mt-icon.png"
                alt="Money Trees"
                className="size-8 object-contain dark:invert"
              />
              <h1 className="text-xl font-bold tracking-tight text-foreground">Money Trees</h1>
            </div>
            <p className="text-xs text-muted-foreground">
              Inicia sesión para gestionar tus finanzas personales
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-expense-subtle px-3 py-2.5 text-xs text-expense"
              >
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="login-email">Correo electrónico</Label>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                required
                autoComplete="email"
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Contraseña</Label>
              <div className="relative flex items-center">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  minLength={6}
                  className="h-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-2.5 rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full h-10">
              {loading && <Loader2 className="size-4 animate-spin" />}
              {loading ? 'Ingresando...' : 'Iniciar sesión'}
            </Button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-border" />
            <span className="px-3 text-[11px] uppercase tracking-wider text-muted-foreground">
              o continúa con
            </span>
            <div className="flex-1 border-t border-border" />
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full h-10"
            onClick={async () => {
              const { error: googleError } = await signInWithGoogle();
              if (googleError) {
                Toast.show(googleError.message, { status: 'error' });
              }
            }}
          >
            <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="currentColor" d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.92 2.29-1.97 2.99v2.48h3.19c1.86-1.72 2.94-4.25 2.94-7.24 0-.4-.04-.78-.25-1.15z" />
              <path fill="currentColor" d="M12.17 22c2.66 0 4.89-.88 6.52-2.39l-3.19-2.48c-.88.59-2.01.94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.38v2.56C5 19.79 8.32 22 12.17 22z" />
              <path fill="currentColor" d="M6.66 14.02a5.88 5.88 0 0 1 0-4.04V7.42H3.38a9.97 9.97 0 0 0 0 9.16l3.28-2.56z" />
              <path fill="currentColor" d="M12.17 5.93c1.45 0 2.75.5 3.77 1.48l2.83-2.83C17.05 2.98 14.83 2 12.17 2 8.32 2 5 4.21 3.38 7.42l3.28 2.56c.78-2.32 2.95-4.05 5.51-4.05z" />
            </svg>
            <span>Google</span>
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            ¿No tienes cuenta?{' '}
            <Link to="/register" className="font-semibold text-foreground hover:underline">
              Regístrate aquí
            </Link>
          </p>
        </div>

        {/* Panel visual */}
        <div className="hidden md:block relative bg-muted border-l border-border">
          <img
            src="/images/money-t-image.jpg"
            alt="Money Trees"
            className="size-full object-cover grayscale contrast-105"
          />
        </div>
      </div>
    </div>
  );
}
