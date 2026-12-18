import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { clearQueryCache } from '@/lib/queryClient';
import { DEFAULT_CURRENCY, normalizeCurrency } from '@/lib/currency';

const AuthContext = createContext(null);

/**
 * AuthProvider — Proveedor global de estado de autenticación.
 *
 * - Mantiene `onAuthStateChange` estrictamente síncrono (evita deadlocks de Supabase Auth).
 * - Carga `public.profiles` en un efecto desacoplado dependiente de `user?.id` (sin doble fetch).
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // 1. Escuchar cambios de sesión de forma estrictamente síncrona (INITIAL_SESSION incluido)
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === 'SIGNED_OUT' || event === 'TOKEN_REFRESH_FAILED' || !newSession) {
        clearQueryCache();
        setSession(null);
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setSession(newSession);
      setUser(newSession.user ?? null);
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // 2. Cargar perfil en efecto separado cuando cambia el userId (una sola consulta por sesión)
  useEffect(() => {
    const userId = user?.id;
    if (!userId) {
      setProfile(null);
      return;
    }

    let cancelled = false;

    async function loadProfile() {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .single();

        if (cancelled) return;

        if (error) {
          console.error('Error cargando perfil:', error.message);
          if (
            error.code === 'PGRST301' ||
            error.message?.toLowerCase().includes('jwt') ||
            error.message?.toLowerCase().includes('token')
          ) {
            clearQueryCache();
            supabase.auth.signOut();
          }
          setProfile(null);
          return;
        }

        setProfile(data);
      } catch (err) {
        if (!cancelled) {
          console.error('Excepción al cargar perfil:', err);
          setProfile(null);
        }
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // --- Métodos de autenticación ---

  async function signUp(email, password, metadata = {}) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata,
      },
    });
    return { data, error };
  }

  async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { data, error };
  }

  async function signInWithGoogle() {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });
    return { data, error };
  }

  async function signOut() {
    clearQueryCache();
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('Error cerrando sesión:', error.message);
    }
    setUser(null);
    setSession(null);
    setProfile(null);
    return { error };
  }

  async function updateProfile(updates) {
    if (!user) {
      return { data: null, error: { message: 'No autenticado' } };
    }

    const payload = { ...updates, updated_at: new Date().toISOString() };
    if (payload.preferred_currency) {
      payload.preferred_currency = normalizeCurrency(payload.preferred_currency, DEFAULT_CURRENCY);
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', user.id)
      .select()
      .single();

    if (!error && data) {
      setProfile(data);
    }
    return { data, error };
  }

  const preferredCurrency = normalizeCurrency(profile?.preferred_currency, DEFAULT_CURRENCY);

  const value = {
    user,
    session,
    profile,
    preferredCurrency,
    loading,
    signUp,
    signIn,
    signInWithGoogle,
    signOut,
    updateProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * useAuth — Hook para consumir el contexto de autenticación.
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error('useAuth debe usarse dentro de un <AuthProvider>');
  }
  return context;
}
