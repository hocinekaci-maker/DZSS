'use client';

import {
  Award,
  Copy,
  Edit3,
  FolderOpen,
  LogOut,
  Moon,
  PlusCircle,
  Sun,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AuthGate, SommetUser } from '@/components/AuthGate';
import { ProblemForm } from '@/components/ProblemForm';
import { SolverWorkspace } from '@/components/SolverWorkspace';
import { DICT, Locale, LOCALE_DIR } from '@/lib/i18n';
import { PDF_EXAMPLES } from '@/lib/simplex/examples';
import { solveSimplex } from '@/lib/simplex/solver';
import { ProblemInput, SimplexResult } from '@/lib/simplex/types';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

interface SavedProblem {
  id: string;
  title: string;
  input: ProblemInput;
  status: string;
  optimalZ: string;
  createdAt: string;
}

export default function HomePage() {
  const [user, setUser] = useState<SommetUser | null>(null);
  const [tab, setTab] = useState<'home' | 'input' | 'solve' | 'history' | 'auth'>('home');
  const [locale, setLocale] = useState<Locale>('fr');
  const [dark, setDark] = useState(false);
  const [masteryScore, setMasteryScore] = useState(0);

  const [problemInput, setProblemInput] = useState<ProblemInput>(PDF_EXAMPLES[1].input);
  const [result, setResult] = useState<SimplexResult | null>(null);
  const [history, setHistory] = useState<SavedProblem[]>([]);

  const t = DICT[locale];

  // Thème clair/sombre & RTL
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.dir = LOCALE_DIR[locale];
    document.documentElement.lang = locale;
  }, [dark, locale]);

  // Restauration de session
  useEffect(() => {
    const restore = async () => {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        const { data } = await supabase.auth.getUser();
        if (data.user) {
          setUser({
            id: data.user.id,
            email: data.user.email || '',
            name: (data.user.user_metadata?.full_name as string) || 'Utilisateur',
          });
        }
      } else {
        const raw = localStorage.getItem('sommet_current_user');
        if (raw) {
          const u = JSON.parse(raw);
          setUser({ id: u.id, email: u.email, name: u.name, isLocal: true });
        }
      }
    };
    restore();
  }, []);

  // Chargement historique & score
  useEffect(() => {
    if (!user) return;
    const rawHist = localStorage.getItem(`sommet_history_${user.id}`);
    if (rawHist) setHistory(JSON.parse(rawHist));
    const rawScore = localStorage.getItem(`sommet_score_${user.id}`);
    if (rawScore) setMasteryScore(Number(rawScore));
  }, [user]);

  const persistHistory = (next: SavedProblem[]) => {
    setHistory(next);
    if (user) {
      localStorage.setItem(`sommet_history_${user.id}`, JSON.stringify(next));
    }
  };

  const handleSolve = () => {
    if (!user) {
      setTab('auth');
      return;
    }
    const res = solveSimplex(problemInput);
    setResult(res);
    setTab('solve');

    const entry: SavedProblem = {
      id: crypto.randomUUID(),
      title: problemInput.title || 'Programme Linéaire',
      input: problemInput,
      status: res.status,
      optimalZ: res.optimalZ.toString(),
      createdAt: new Date().toLocaleDateString('fr-FR'),
    };
    persistHistory([entry, ...history]);
  };

  const handleMasteryDelta = (pts: number) => {
    if (!user || pts <= 0) return;
    const next = Math.min(100, masteryScore + pts);
    setMasteryScore(next);
    localStorage.setItem(`sommet_score_${user.id}`, String(next));
  };

  const handleLogout = async () => {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem('sommet_current_user');
    }
    setUser(null);
    setTab('home');
  };

  const navigateProtected = (target: 'input' | 'solve' | 'history') => {
    if (!user) {
      setTab('auth');
      return;
    }
    setTab(target);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Barre de navigation supérieure (Maquette A) */}
      <header className="sticky top-0 z-40 border-b border-[#E2E6F3] dark:border-[#232D48] bg-white/90 dark:bg-[#13192B]/90 backdrop-blur px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setTab('home')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-[#2F4BE0] text-white flex items-center justify-center font-display font-bold text-lg">
              Σ
            </div>
            <div>
              <div className="font-display font-bold text-base leading-none">{t.brand}</div>
              <div className="text-[11px] text-[#5B647D] dark:text-[#94A3B8]">{t.subtitle}</div>
            </div>
          </button>

          <nav className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            <button
              onClick={() => setTab('home')}
              className={`px-3 py-1.5 rounded-xl transition ${
                tab === 'home' ? 'bg-[#2F4BE0] text-white' : 'hover:bg-[#F7F8FC] dark:hover:bg-[#151A2D]'
              }`}
            >
              {t.navHome}
            </button>
            <button
              onClick={() => navigateProtected('input')}
              className={`px-3 py-1.5 rounded-xl transition ${
                tab === 'input' ? 'bg-[#2F4BE0] text-white' : 'hover:bg-[#F7F8FC] dark:hover:bg-[#151A2D]'
              }`}
            >
              {t.navSolve}
            </button>
            <button
              onClick={() => navigateProtected('history')}
              className={`px-3 py-1.5 rounded-xl transition ${
                tab === 'history' ? 'bg-[#2F4BE0] text-white' : 'hover:bg-[#F7F8FC] dark:hover:bg-[#151A2D]'
              }`}
            >
              {t.navHistory}
            </button>
          </nav>

          <div className="flex items-center gap-2 text-xs">
            {/* Sélecteur de langue FR / EN / AR */}
            <select
              aria-label="Langue"
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className="px-2 py-1.5 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A] font-semibold"
            >
              <option value="fr">FR</option>
              <option value="en">EN</option>
              <option value="ar">AR (RTL)</option>
            </select>

            <button
              onClick={() => setDark((d) => !d)}
              aria-label="Basculer thème clair/sombre"
              className="p-2 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-[#F7F8FC] dark:bg-[#0B0F1A]"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#2F4BE0]/10 text-[#2F4BE0] font-bold">
                  <Award className="w-3.5 h-3.5" /> {masteryScore}%
                </span>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] hover:border-rose-400 flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" /> {t.signOut}
                </button>
              </div>
            ) : (
              <button
                onClick={() => setTab('auth')}
                className="px-4 py-2 rounded-xl bg-[#2F4BE0] text-white font-semibold"
              >
                {t.signIn}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8">
        {/* ACCUEIL */}
        {tab === 'home' && (
          <div className="space-y-10">
            <div className="grid md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-7 space-y-5">
                <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#2F4BE0]/10 text-[#2F4BE0]">
                  Fidèle au cours E.S.I.E.E. (Hamam &amp; Talbot)
                </span>
                <h1 className="font-display text-4xl md:text-5xl font-bold leading-tight">
                  Maîtrisez la méthode du <span className="text-[#2F4BE0]">Simplexe</span> en fractions exactes.
                </h1>
                <p className="text-sm md:text-base text-[#5B647D] dark:text-[#94A3B8] leading-relaxed">
                  Résolution guidée en 8 étapes, double vue tableau &amp; matricielle (B, E, B⁻¹, b̄, c̄ₑ), polygone 2D interactif, mode défi « À vous de jouer », export PDF et assistant Claude contextuel.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => navigateProtected('input')}
                    className="px-5 py-3 rounded-xl bg-[#2F4BE0] hover:bg-[#233BC0] text-white text-sm font-semibold flex items-center gap-2 transition"
                  >
                    <PlusCircle className="w-4 h-4" /> Résoudre un problème
                  </button>
                  {!user && (
                    <button
                      onClick={() => setTab('auth')}
                      className="px-5 py-3 rounded-xl border border-[#E2E6F3] dark:border-[#232D48] bg-white dark:bg-[#13192B] text-sm font-semibold"
                    >
                      Créer un compte gratuit
                    </button>
                  )}
                </div>
              </div>

              <div className="md:col-span-5 bg-[#151A2D] text-white rounded-3xl p-6 space-y-4 shadow-lg">
                <div className="flex justify-between items-center text-xs text-indigo-200 border-b border-white/10 pb-3">
                  <span className="font-mono">Ébénisterie · Itération 3</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold">
                    Optimum exact
                  </span>
                </div>
                <div className="font-mono text-xs space-y-1.5">
                  <div>VB = {'{x₄, x₃, x₁, x₇}'}</div>
                  <div>b̄ = [ 24, 8, 2, 5 ]ᵀ</div>
                  <div className="text-[#60A5FA]">c̄ₑᵀ = [ 5, 10, 10 ] ≥ 0</div>
                  <div className="pt-2 text-emerald-300 font-bold">
                    z_min = -280 &nbsp;⇒&nbsp; Profit max = 280 €
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CONNEXION */}
        {tab === 'auth' && (
          <AuthGate
            onAuthenticated={(u) => {
              setUser(u);
              setTab('input');
            }}
          />
        )}

        {/* SAISIE */}
        {tab === 'input' && user && (
          <ProblemForm
            value={problemInput}
            onChange={setProblemInput}
            onSolve={handleSolve}
          />
        )}

        {/* RÉSOLUTION 8 ÉTAPES */}
        {tab === 'solve' && user && result && (
          <SolverWorkspace
            input={problemInput}
            result={result}
            userIdentifier={user.id}
            onMasteryDelta={handleMasteryDelta}
          />
        )}

        {/* HISTORIQUE PERSONNEL */}
        {tab === 'history' && user && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">Mes problèmes résolus</h2>
              <button
                onClick={() => setTab('input')}
                className="px-4 py-2 rounded-xl bg-[#2F4BE0] text-white text-xs font-semibold"
              >
                + Nouveau problème
              </button>
            </div>
            {history.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-[#13192B] border border-[#E2E6F3] dark:border-[#232D48] text-center text-xs text-[#5B647D]">
                Aucun problème enregistré pour le moment.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#13192B] border border-[#E2E6F3] dark:border-[#232D48] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display font-bold text-sm">{item.title}</div>
                        <div className="text-[11px] text-[#5B647D]">
                          {item.createdAt} • {item.status} (Z* = {item.optimalZ})
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <button
                        onClick={() => {
                          setProblemInput(item.input);
                          setResult(solveSimplex(item.input));
                          setTab('solve');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#2F4BE0] text-white font-semibold flex items-center gap-1"
                      >
                        <FolderOpen className="w-3 h-3" /> Rouvrir
                      </button>
                      <button
                        onClick={() => {
                          const newTitle = prompt('Nouveau nom :', item.title);
                          if (!newTitle) return;
                          persistHistory(
                            history.map((h) =>
                              h.id === item.id ? { ...h, title: newTitle } : h
                            )
                          );
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[#E2E6F3] dark:border-[#232D48] flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" /> Renommer
                      </button>
                      <button
                        onClick={() => {
                          const dup: SavedProblem = {
                            ...item,
                            id: crypto.randomUUID(),
                            title: `${item.title} (copie)`,
                          };
                          persistHistory([dup, ...history]);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[#E2E6F3] dark:border-[#232D48] flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" /> Dupliquer
                      </button>
                      <button
                        onClick={() =>
                          persistHistory(history.filter((h) => h.id !== item.id))
                        }
                        className="px-2.5 py-1 rounded-lg text-rose-600 border border-rose-200 flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
