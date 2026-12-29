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
        <div className="w-full max-w-md rounded-3xl border border-border bg-popover p-8 text-center space-y-4">
          <CheckCircle2 className="mx-auto size-8 text-foreground" strokeWidth={1.5} />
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
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-border bg-popover md:grid-cols-2">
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
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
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
                  title={showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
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
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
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
