'use client';

import { LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

export interface SommetUser {
  id: string;
  email: string;
  name: string;
  isLocal?: boolean;
}

interface AuthGateProps {
  onAuthenticated: (user: SommetUser) => void;
}

async function hashPassword(pw: string): Promise<string> {
  const data = new TextEncoder().encode(pw);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const supabaseReady = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || password.length < 6) {
      setError('Veuillez saisir un email valide et un mot de passe d’au moins 6 caractères.');
      return;
    }
    setLoading(true);

    try {
      if (supabaseReady) {
        const supabase = createClient();
        if (mode === 'signup') {
          const { data, error: err } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { data: { full_name: name || email.split('@')[0] } },
          });
          if (err) throw err;
          if (data.user) {
            onAuthenticated({
              id: data.user.id,
              email: data.user.email || email,
              name: name || email.split('@')[0],
            });
          } else {
            setError('Compte créé ! Vérifiez votre boîte mail pour confirmer votre adresse.');
          }
        } else {
          const { data, error: err } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (err) throw err;
          if (data.user) {
            onAuthenticated({
              id: data.user.id,
              email: data.user.email || email,
              name:
                (data.user.user_metadata?.full_name as string) ||
                email.split('@')[0],
            });
          }
        }
      } else {
        // Compte local sécurisé (mot de passe haché SHA-256) lorsque Supabase n'est pas encore configuré
        const usersKey = 'sommet_local_users';
        const raw = localStorage.getItem(usersKey);
        const users: Record<string, { id: string; email: string; name: string; hash: string }> =
          raw ? JSON.parse(raw) : {};
        const pwHash = await hashPassword(password);
        const normEmail = email.trim().toLowerCase();

        if (mode === 'signup') {
          if (users[normEmail]) {
            throw new Error('Un compte existe déjà avec cet email.');
          }
          const newUser = {
            id: crypto.randomUUID(),
            email: normEmail,
            name: name.trim() || normEmail.split('@')[0],
            hash: pwHash,
          };
          users[normEmail] = newUser;
          localStorage.setItem(usersKey, JSON.stringify(users));
          localStorage.setItem('sommet_current_user', JSON.stringify(newUser));
          onAuthenticated({ id: newUser.id, email: newUser.email, name: newUser.name, isLocal: true });
        } else {
          const existing = users[normEmail];
          if (!existing || existing.hash !== pwHash) {
            throw new Error('Email ou mot de passe incorrect.');
          }
          localStorage.setItem('sommet_current_user', JSON.stringify(existing));
          onAuthenticated({
            id: existing.id,
            email: existing.email,
            name: existing.name,
            isLocal: true,
          });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur d’authentification.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    if (!supabaseReady) {
      setError(
        'Connexion Google disponible dès que NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY sont configurés.'
      );
      return;
    }
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
  };

  return (
    <div className="max-w-md mx-auto bg-white dark:bg-[#13192B] border border-[#E2E6F3] dark:border-[#232D48] rounded-3xl p-8 shadow-sm space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#2F4BE0] text-white flex items-center justify-center font-display font-bold text-xl">
          Σ
        </div>
        <h2 className="font-display text-2xl font-bold">
          {mode === 'login' ? 'Connexion à Sommet' : 'Créer un compte Sommet'}
        </h2>
        <p className="text-xs text-[#5B647D] dark:text-[#94A3B8]">
          Un compte personnel est requis pour résoudre des problèmes, sauvegarder votre historique et utiliser l’assistant.
        </p>
      </div>

      <button
        type="button"
        onClick={handleGoogle}
        className="w-full py-2.5 px-4 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] hover:border-[#2F4BE0] text-xs font-semibold flex items-center justify-center gap-2 transition"
      >
        <span className="font-bold text-[#2F4BE0]">G</span> Continuer avec Google
      </button>

      <div className="flex items-center gap-3 text-[11px] text-[#5B647D]">
        <div className="flex-1 h-px bg-[#E2E6F3] dark:bg-[#232D48]" />
        <span>ou par e-mail</span>
        <div className="flex-1 h-px bg-[#E2E6F3] dark:bg-[#232D48]" />
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'signup' && (
          <div>
            <label className="block text-xs font-semibold mb-1">Nom complet</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Sarah Martin"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] text-sm"
            />
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold mb-1">Adresse e-mail</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="etudiant@esiee.fr"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Mot de passe (min. 6 caractères)</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-[#2F4BE0] hover:bg-[#233BC0] text-white text-sm font-semibold flex items-center justify-center gap-2 transition disabled:opacity-50"
        >
          {mode === 'login' ? (
            <>
              <LogIn className="w-4 h-4" /> Se connecter
            </>
          ) : (
            <>
              <UserPlus className="w-4 h-4" /> Créer mon compte
            </>
          )}
        </button>
      </form>

      <div className="text-center text-xs text-[#5B647D] dark:text-[#94A3B8]">
        {mode === 'login' ? (
          <>
            Pas encore de compte ?{' '}
            <button
              type="button"
              onClick={() => setMode('signup')}
              className="text-[#2F4BE0] font-semibold underline"
            >
              Créer un compte
            </button>
          </>
        ) : (
          <>
            Déjà inscrit ?{' '}
            <button
              type="button"
              onClick={() => setMode('login')}
              className="text-[#2F4BE0] font-semibold underline"
            >
              Se connecter
            </button>
          </>
        )}
      </div>

      {!supabaseReady && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F7F8FC] dark:bg-[#0B0F1A] border border-[#E2E6F3] dark:border-[#232D48] text-[11px] text-[#5B647D]">
          <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0" />
          <span>Mode local actif (mots de passe hachés SHA-256). Connectez Supabase dans .env.local pour la synchro cloud.</span>
        </div>
      )}
    </div>
  );
}
