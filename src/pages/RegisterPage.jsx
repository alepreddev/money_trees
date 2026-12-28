import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Toast } from '@/lib/toast';
import { sanitizeText, validateEmail } from '@/lib/validators';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

/**
 * RegisterPage — Registro minimalista estilo Radix UI.
 */
export default function RegisterPage() {
  const { signUp, signInWithGoogle } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    const nameVal = sanitizeText(fullName, { maxLen: 80, fieldName: 'El nombre completo' });
    if (!nameVal.isValid) {
      setError(nameVal.error);
      Toast.show(nameVal.error, { status: 'error' });
      return;
    }

    const emailVal = validateEmail(email);
    if (!emailVal.isValid) {
      setError(emailVal.error);
      Toast.show(emailVal.error, { status: 'error' });
      return;
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      Toast.show('Las contraseñas no coinciden', { status: 'error' });
      return;
    }

    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      Toast.show('La contraseña debe tener al menos 6 caracteres', { status: 'error' });
      return;
    }

    setLoading(true);

    const { data, error: authError } = await signUp(emailVal.value, password, {
      full_name: nameVal.value,
    });

    setLoading(false);

    if (authError) {
      setError(authError.message);
      Toast.show(authError.message, { status: 'error' });
    } else if (!data?.session) {
      setSuccess(true);
      Toast.show('¡Cuenta creada exitosamente!', { status: 'success' });
    } else {
      Toast.show('¡Bienvenido a Money Trees!', { status: 'success' });
    }
  }

  if (success) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-xl space-y-4">
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-foreground">
            <CheckCircle2 className="size-6" strokeWidth={1.75} />
          </div>
          <h2 className="text-lg font-semibold text-foreground">¡Revisa tu correo!</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Hemos enviado un enlace de confirmación a <strong className="text-foreground">{email}</strong>.
            Confírmalo para activar tu cuenta.
          </p>
          <Button asChild className="w-full h-10">
            <Link to="/login">Ir al inicio de sesión</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-6">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-border bg-card shadow-xl md:grid-cols-2">
        <div className="flex flex-col justify-center gap-5 p-7 sm:p-10">
          <div className="space-y-1.5 text-center md:text-left">
            <div className="inline-flex items-center justify-center md:justify-start gap-2.5">
              <img
                src="/images/mt-icon.png"
                alt="Money Trees"
                className="size-8 object-contain dark:invert"
              />
              <h1 className="text-xl font-bold tracking-tight text-foreground">Money Trees</h1>
            </div>
            <p className="text-xs text-muted-foreground">Crea tu cuenta personal</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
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
              <Label htmlFor="register-name">Nombre completo</Label>
              <Input
                id="register-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Tu nombre"
                required
                autoComplete="name"
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="register-email">Correo electrónico</Label>
              <Input
                id="register-email"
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
              <Label htmlFor="register-password">Contraseña</Label>
              <div className="relative flex items-center">
                <Input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  required
                  autoComplete="new-password"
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

            <div className="space-y-1.5">
              <Label htmlFor="register-confirm">Confirmar contraseña</Label>
              <div className="relative flex items-center">
                <Input
                  id="register-confirm"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite tu contraseña"
                  required
                  autoComplete="new-password"
                  minLength={6}
                  className="h-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-2.5 rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full h-10">
              {loading && <Loader2 className="size-4 animate-spin" />}
              {loading ? 'Creando cuenta...' : 'Crear cuenta'}
            </Button>
          </form>

          <div className="relative flex items-center py-0.5">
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
            ¿Ya tienes cuenta?{' '}
            <Link to="/login" className="font-semibold text-foreground hover:underline">
              Inicia sesión
            </Link>
          </p>
        </div>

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
