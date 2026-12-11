import { ProblemInput } from './types';

export interface PresetExample {
  id: string;
  title: string;
  sectionRef: string;
  category: 'unique' | 'multiple' | 'unbounded' | 'degenerate' | 'infeasible' | 'mixed';
  description: string;
  input: ProblemInput;
}

export const PDF_EXAMPLES: PresetExample[] = [
  {
    id: 'chiens',
    title: 'Nourriture pour chiens',
    sectionRef: 'Section 2.1.1',
    category: 'unique',
    description: '2 variables (B, W), 3 contraintes ≤. Optimum en (250, 100), P = 3800 €.',
    input: {
      title: 'Nourriture pour chiens',
      objective: 'max',
      variableNames: ['B', 'W'],
      objectiveCoeffs: [12, 8],
      constraints: [
        { coeffs: [4, 4], op: '<=', rhs: 1400 },
        { coeffs: [6, 3], op: '<=', rhs: 1800 },
        { coeffs: [2, 6], op: '<=', rhs: 1800 },
      ],
    },
  },
  {
    id: 'ebenisterie',
    title: 'Ébénisterie (Solution unique)',
    sectionRef: 'Section 2.3.8 & 3.1.1',
    category: 'unique',
    description: '3 variables (bureaux, tables, chaises), 4 contraintes ≤. 3 itérations, Z = 280 €.',
    input: {
      title: 'Ébénisterie',
      objective: 'max',
      variableNames: ['x1', 'x2', 'x3'],
      objectiveCoeffs: [60, 30, 20],
      constraints: [
        { coeffs: [8, 6, 1], op: '<=', rhs: 48 },
        { coeffs: [4, 2, '1.5'], op: '<=', rhs: 20 },
        { coeffs: [2, '1.5', '0.5'], op: '<=', rhs: 8 },
        { coeffs: [0, 1, 0], op: '<=', rhs: 5 },
      ],
    },
  },
  {
    id: 'ebenisterie-multiple',
    title: 'Ébénisterie (Solutions multiples)',
    sectionRef: 'Section 3.1.2',
    category: 'multiple',
    description: 'Table à 35 € au lieu de 30 € : coût réduit nul à l’optimum, segment optimal.',
    input: {
      title: 'Ébénisterie (Solutions multiples)',
      objective: 'max',
      variableNames: ['x1', 'x2', 'x3'],
      objectiveCoeffs: [60, 35, 20],
      constraints: [
        { coeffs: [8, 6, 1], op: '<=', rhs: 48 },
        { coeffs: [4, 2, '1.5'], op: '<=', rhs: 20 },
        { coeffs: [2, '1.5', '0.5'], op: '<=', rhs: 8 },
        { coeffs: [0, 1, 0], op: '<=', rhs: 5 },
      ],
    },
  },
  {
    id: 'exemple-2-7',
    title: 'Exemple 2.7 (Coûts réduits)',
    sectionRef: 'Section 2.3.5',
    category: 'unique',
    description: 'min -x₁ - x₂ avec 2 contraintes ≤. Optimum (2, 1) avec c̄ = (1/3, 1/3).',
    input: {
      title: 'Exemple 2.7',
      objective: 'min',
      variableNames: ['x1', 'x2'],
      objectiveCoeffs: [-1, -1],
      constraints: [
        { coeffs: [1, 2], op: '<=', rhs: 4 },
        { coeffs: [2, 1], op: '<=', rhs: 5 },
      ],
    },
  },
  {
    id: 'exemple-2-5',
    title: 'Exemple 2.5 (Contraintes mixtes ≥, ≤, =)',
    sectionRef: 'Section 2.3.1',
    category: 'mixed',
    description: 'Contraintes ≥, ≤ et = : nécessite la méthode en deux phases ou Grand M (hors cours).',
    input: {
      title: 'Exemple 2.5',
      objective: 'min',
      variableNames: ['x1', 'x2', 'x3'],
      objectiveCoeffs: [4, 5, 1],
      constraints: [
        { coeffs: [0, 2, -1], op: '>=', rhs: 4 },
        { coeffs: [1, -2, 0], op: '<=', rhs: 3 },
        { coeffs: [1, -3, 4], op: '=', rhs: 5 },
      ],
    },
  },
  {
    id: 'boulangerie',
    title: 'Boulangerie (Solution non bornée)',
    sectionRef: 'Section 3.1.3',
    category: 'unbounded',
    description: '4 variables, tous les Pᵢ ≤ 0 à l’itération 3 : profit infini.',
    input: {
      title: 'Boulangerie (Non borné)',
      objective: 'max',
      variableNames: ['x1', 'x2', 'x3', 'x4'],
      objectiveCoeffs: [36, 30, -3, -4],
      constraints: [
        { coeffs: [1, 1, -1, 0], op: '<=', rhs: 5 },
        { coeffs: [6, 5, 0, -1], op: '<=', rhs: 10 },
      ],
    },
  },
  {
    id: 'degenere',
    title: 'Problème dégénéré',
    sectionRef: 'Section 3.1.4',
    category: 'degenerate',
    description: 'min -5x₁ - 2x₂ avec terme nul dans b̄₀ (x₁ - x₂ ≤ 0).',
    input: {
      title: 'Problème dégénéré',
      objective: 'min',
      variableNames: ['x1', 'x2'],
      objectiveCoeffs: [-5, -2],
      constraints: [
        { coeffs: [1, 1], op: '<=', rhs: 6 },
        { coeffs: [1, -1], op: '<=', rhs: 0 },
      ],
    },
  },
  {
    id: 'infaisable',
    title: 'Problème infaisable',
    sectionRef: 'Section 3.1.5',
    category: 'infeasible',
    description: 'Contraintes incompatibles x₁ ≥ 2 et x₁ ≤ 1 : aucune SBR.',
    input: {
      title: 'Problème infaisable',
      objective: 'min',
      variableNames: ['x1'],
      objectiveCoeffs: [1],
      constraints: [
        { coeffs: [1], op: '>=', rhs: 2 },
        { coeffs: [1], op: '<=', rhs: 1 },
      ],
    },
  },
];
