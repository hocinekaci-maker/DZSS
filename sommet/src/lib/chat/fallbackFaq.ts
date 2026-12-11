/**
 * Mode de secours hors-ligne (FAQ du cours) utilisé lorsque ANTHROPIC_API_KEY
 * est absente, invalide ou que le quota est dépassé.
 */
export interface FaqEntry {
  keywords: string[];
  question: string;
  answer: string;
}

export const COURSE_FAQ: FaqEntry[] = [
  {
    keywords: ['coût réduit', 'cout reduit', 'c̄', 'ce'],
    question: "C'est quoi un coût réduit ?",
    answer:
      'Le coût réduit c̄ⱼ = cⱼ − c_bᵀ B⁻¹ Aⱼ mesure la variation de la fonction objectif z (en minimisation) lorsqu’on augmente d’une unité la variable hors-base xⱼ. Si c̄ⱼ < 0, augmenter xⱼ diminue z et améliore la solution.',
  },
  {
    keywords: ['entre', 'entrante', 'négatif', 'x1', 'x2'],
    question: 'Pourquoi cette variable entre en base ?',
    answer:
      'Selon la règle du cours (section 2.3.6), en minimisation on choisit la variable hors-base ayant le coût réduit c̄ₗ < 0 le plus négatif (le plus grand en valeur absolue), car c’est elle qui réduit z le plus rapidement par unité.',
  },
  {
    keywords: ['sort', 'sortante', 'ratio', 'b̄/p', 'non critique'],
    question: 'Pourquoi cette variable sort de la base ?',
    answer:
      'On calcule les ratios b̄ᵢ / Pᵢ uniquement pour Pᵢ > 0 (les lignes avec Pᵢ ≤ 0 sont dites « non critiques » car x_bi reste ≥ 0). On fait sortir la variable associée au plus petit ratio positif afin de préserver la réalisabilité b̄ ≥ 0.',
  },
  {
    keywords: ['non borné', 'bornee', 'infini'],
    question: 'Que signifie une solution non bornée ?',
    answer:
      'Si une variable entrante a c̄ₗ < 0 mais que tous les coefficients Pᵢ ≤ 0 dans P = B⁻¹Aₗ, on peut augmenter xₗ vers +∞ sans jamais rendre négative une variable de base : z tend vers −∞.',
  },
  {
    keywords: ['multiple', 'plusieurs solutions'],
    question: 'Comment détecte-t-on des solutions multiples ?',
    answer:
      'À l’optimum (tous c̄ ≥ 0), si une variable hors-base possède un coût réduit nul (c̄ⱼ = 0), on peut la faire entrer dans la base à coût constant et obtenir un autre sommet optimal.',
  },
  {
    keywords: ['dégénér', 'degener', 'zéro', '0'],
    question: "Qu'est-ce qu'une solution dégénérée ?",
    answer:
      'Une solution de base réalisable est dégénérée (définition 2.3.7) si le vecteur b̄ = B⁻¹b contient au moins un terme nul. Cela peut provoquer un pivot à pas nul (ratio = 0) et, rarement, un cyclage.',
  },
];

export function findFallbackAnswer(
  question: string,
  yourTurnLocked: boolean
): string {
  if (yourTurnLocked && /pivot|entre|sort/i.test(question)) {
    return 'Mode « À vous de jouer » actif : proposez d’abord votre choix de variable entrante et sortante avant que je vous donne la correction !';
  }
  const q = question.toLowerCase();
  const match = COURSE_FAQ.find((f) => f.keywords.some((k) => q.includes(k)));
  if (match) return match.answer;
  return 'Mode secours (hors API Claude) : posez une question sur les coûts réduits, le critère d’entrée/sortie, les ratios b̄/P, la dégénérescence, les solutions multiples ou la non-bornitude.';
}
