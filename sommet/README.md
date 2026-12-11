# Sommet — Plateforme Pédagogique de Programmation Linéaire

Plateforme web moderne de résolution de programmes linéaires par la **méthode du simplexe** en **fractions exactes**, fidèle au cours *Introduction à la Programmation Mathématique* (Y. Hamam & H. Talbot, E.S.I.E.E.) et au design **Maquette A · Parcours**.

---

## 1. Stack technique & justifications

- **Next.js 14 (App Router) + TypeScript + Tailwind CSS** : rendu hybride performant, typage strict de bout en bout, route API serveur sécurisée (`/api/chat`) et thème clair/sombre + RTL natif.
- **Moteur Simplexe exact (`src/lib/simplex/`)** : arithmétique rationnelle exacte en `BigInt` (`Fraction`) sans aucune erreur d'arrondi flottant, complètement découplée de l'interface React.
- **Supabase (`@supabase/ssr`)** : authentification (Email/Mot de passe + Google OAuth) et base PostgreSQL avec Row-Level Security (`supabase/schema.sql`).
- **jsPDF + jspdf-autotable + KaTeX** : génération PDF côté client instantanée (par étape ou rapport complet avec page de garde et graphique 2D).
- **Anthropic Claude API (`@anthropic-ai/sdk`)** : assistant pédagogique en streaming côté serveur avec mode secours FAQ hors-ligne.

---

## 2. Structure du projet

```text
sommet/
├── .env.local.example          # Modèle de variables d'environnement
├── supabase/schema.sql         # Schéma PostgreSQL + politiques RLS
└── src/
    ├── app/
    │   ├── api/chat/route.ts   # Route serveur sécurisée Claude (streaming + rate limit)
    │   ├── share/page.tsx      # Page de partage en lecture seule
    │   ├── layout.tsx          # Polices Space Grotesk, Inter, JetBrains Mono + KaTeX
    │   └── page.tsx            # Application principale (Accueil, Compte, Saisie, Résolution, Historique)
    ├── components/
    │   ├── AssistantPanel.tsx  # Chat contextuel streaming + mode secours
    │   ├── AuthGate.tsx        # Inscription / Connexion (Supabase + fallback local SHA-256)
    │   ├── GraphicalPolygon.tsx# Polygone 2D SVG + droite P=cste + trajectoire sommets
    │   ├── MathTex.tsx         # Rendu LaTeX (KaTeX)
    │   ├── ProblemForm.tsx     # Saisie guidée + aperçu LaTeX + exemples du PDF
    │   ├── QuizPanel.tsx       # Mini-quiz final & score de maîtrise
    │   ├── SimplexIterationView.tsx # Vue (a) Tableau + Vue (b) Matricielle + À vous de jouer
    │   └── SolverWorkspace.tsx # Stepper 8 étapes + Pourquoi + PDF + Partage
    └── lib/
        ├── chat/               # Configuration modèles Claude + FAQ de secours
        ├── pdf/exportPdf.ts    # Exports PDF par étape et complet
        ├── simplex/            # Moteur exact (fraction, matrix, standardForm, solver, graphical, examples)
        └── supabase/           # Clients navigateur et serveur
```

---

## 3. Installation en local

```bash
cd sommet
cp .env.local.example .env.local
npm install
npm test        # Exécute les 9 tests automatisés sur les exemples du PDF
npm run dev     # Lance http://localhost:3000
```

---

## 4. Configurer l'API Claude (Anthropic)

> **Important :** La clé API doit rester **uniquement côté serveur** (`ANTHROPIC_API_KEY` dans `.env.local` en local ou dans les variables d'environnement Vercel). `.env.local` est déjà exclu par `.gitignore`.

1. **Créer un compte & une clé** : rendez-vous sur [console.anthropic.com](https://console.anthropic.com/), ouvrez *API Keys* puis cliquez sur *Create Key*.
2. **Activer la facturation** : la facturation API sur `console.anthropic.com` est **totalement distincte** d'un abonnement `claude.ai` Pro. Ajoutez un moyen de paiement dans *Settings → Billing*.
3. **Fixer un plafond mensuel** : dans *Settings → Limits*, définissez un *Monthly spend limit* (ex. 5 \$ ou 10 \$) pour éviter tout dépassement.
4. **Estimation du coût par message** :
   - Modèle par défaut (`claude-haiku-5-5`) : environ ~0,0005 \$ à 0,0015 \$ par message (~1 000 messages pour 1 \$).
   - Option *« Réponse approfondie »* (`claude-sonnet-5-5`) : environ ~0,004 \$ à 0,01 \$ par message.
   - Si la clé est absente, invalide ou le quota dépassé, Sommet bascule automatiquement sur la **FAQ du cours** sans bloquer le reste de la plateforme.
5. **Changer de modèle** : modifiez `CLAUDE_MODEL_FAST` / `CLAUDE_MODEL_DEEP` dans `.env.local` ou directement dans `src/lib/chat/config.ts`.

---

## 5. Déploiement gratuit sur Vercel + Supabase

1. **Supabase** :
   - Créez un projet gratuit sur [supabase.com](https://supabase.com).
   - Dans *SQL Editor*, exécutez le contenu de `supabase/schema.sql`.
   - Dans *Authentication → Providers*, activez *Email* (et *Google* si souhaité).
   - Récupérez `Project URL` et `anon public key` dans *Project Settings → API*.
2. **Vercel** :
   - Poussez le dossier `sommet/` sur un dépôt GitHub.
   - Sur [vercel.com](https://vercel.com), cliquez sur *Add New Project* et importez le dépôt (Root Directory : `sommet`).
   - Ajoutez les variables d'environnement :
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `ANTHROPIC_API_KEY`
     - `CLAUDE_MODEL_FAST=claude-haiku-5-5`
     - `CLAUDE_MODEL_DEEP=claude-sonnet-5-5`
   - Cliquez sur **Deploy**.
3. **Mettre à jour le site** : chaque `git push` sur la branche `main` déclenche automatiquement un redéploiement sur Vercel.
