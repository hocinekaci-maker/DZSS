"""Bibliothèque d'exemples prédéfinis et mathématiquement vérifiés.

Inclut les 6 exemples demandés dans le cahier des charges ainsi que des cas classiques
tirés du document de référence (Hamam & Talbot).
"""

from __future__ import annotations

from app.models.schemas import ConstraintInput, ExampleProblem, LPProblemInput


PREDEFINED_EXAMPLES: list[ExampleProblem] = [
    ExampleProblem(
        id="ex1_ceintures",
        title="Exemple 1 : Fabrique de ceintures (2D, Maximisation)",
        category="Base triviale (≤)",
        description=(
            "Exemple classique du cours (Hamam & Talbot, p. 74) : maximiser le profit "
            "Z = 4x₁ + 3x₂ sous contraintes de cuir et de travail."
        ),
        expected_status="optimal",
        expected_summary="Optimum unique : x₁ = 20, x₂ = 20, Z* = 140.",
        problem=LPProblemInput(
            optimization_type="max",
            objective_coefficients=[4.0, 3.0],
            variable_names=["x1", "x2"],
            constraints=[
                ConstraintInput(coefficients=[1.0, 1.0], operator="<=", rhs=40.0, name="Cuir"),
                ConstraintInput(coefficients=[2.0, 1.0], operator="<=", rhs=60.0, name="Travail"),
            ],
        ),
    ),
    ExampleProblem(
        id="ex2_ebenisterie",
        title="Exemple 2 : Ébénisterie 3D (Bureaux, Tables, Chaises)",
        category="Multi-variables (3D)",
        description=(
            "Exemple 2.3.8 du document de référence (p. 37-41) : maximiser Z = 60x₁ + 30x₂ + 20x₃ "
            "sous contraintes de bois, mise en forme, finition et demande maximale."
        ),
        expected_status="optimal",
        expected_summary="Optimum unique : x₁ = 2, x₂ = 0, x₃ = 8, Z* = 280.",
        problem=LPProblemInput(
            optimization_type="max",
            objective_coefficients=[60.0, 30.0, 20.0],
            variable_names=["x1", "x2", "x3"],
            constraints=[
                ConstraintInput(coefficients=[8.0, 6.0, 1.0], operator="<=", rhs=48.0, name="Planches"),
                ConstraintInput(coefficients=[4.0, 2.0, 1.5], operator="<=", rhs=20.0, name="Mise en forme"),
                ConstraintInput(coefficients=[2.0, 1.5, 0.5], operator="<=", rhs=8.0, name="Finition"),
                ConstraintInput(coefficients=[0.0, 1.0, 0.0], operator="<=", rhs=5.0, name="Vente tables max"),
            ],
        ),
    ),
    ExampleProblem(
        id="ex3_min_ge_phase1",
        title="Exemple 3 : Minimisation avec contraintes ≥ (Phase I & II)",
        category="Méthode en deux phases",
        description=(
            "Problème des vitamines du cours (p. 118-119) : minimiser le coût Z = 3x₁ + 2.5x₂ "
            "sous contraintes ≥ nécessitant variables d'excès et variables artificielles."
        ),
        expected_status="optimal",
        expected_summary="Optimum unique : x₁ = 15, x₂ = 2.5, Z* = 51.25.",
        problem=LPProblemInput(
            optimization_type="min",
            objective_coefficients=[3.0, 2.5],
            variable_names=["x1", "x2"],
            constraints=[
                ConstraintInput(coefficients=[2.0, 4.0], operator=">=", rhs=40.0, name="Vitamine V"),
                ConstraintInput(coefficients=[3.0, 2.0], operator=">=", rhs=50.0, name="Vitamine W"),
            ],
        ),
    ),
    ExampleProblem(
        id="ex4_egalite_mixte",
        title="Exemple 4 : Contraintes d'égalité et mixtes (Boissons)",
        category="Contraintes d'égalité (=)",
        description=(
            "Exemple des boissons du cours (p. 106-113) : minimiser le coût Z = 2x₁ + 3x₂ "
            "avec contraintes ≤, ≥ et = (bouteille de 1 litre = 10 dl)."
        ),
        expected_status="optimal",
        expected_summary="Optimum unique : x₁ = 5, x₂ = 5, Z* = 25.",
        problem=LPProblemInput(
            optimization_type="min",
            objective_coefficients=[2.0, 3.0],
            variable_names=["x1", "x2"],
            constraints=[
                ConstraintInput(coefficients=[0.5, 0.25], operator="<=", rhs=4.0, name="Sucre max"),
                ConstraintInput(coefficients=[1.0, 3.0], operator=">=", rhs=20.0, name="Vitamine C min"),
                ConstraintInput(coefficients=[1.0, 1.0], operator="=", rhs=10.0, name="Volume exact"),
            ],
        ),
    ),
    ExampleProblem(
        id="ex5_infaisable",
        title="Exemple 5 : Problème irréalisable (Infaisable)",
        category="Cas limite : Infaisabilité",
        description=(
            "Exemple 2.3 du document de référence (p. 27) : contraintes incompatibles "
            "détectées lors de la Phase I (somme des variables artificielles > 0)."
        ),
        expected_status="infeasible",
        expected_summary="Aucune solution réalisable (z_aux > 0 en fin de Phase I).",
        problem=LPProblemInput(
            optimization_type="max",
            objective_coefficients=[1.0, 1.0],
            variable_names=["x1", "x2"],
            constraints=[
                ConstraintInput(coefficients=[1.0, 2.0], operator="<=", rhs=4.0, name="C1"),
                ConstraintInput(coefficients=[2.0, 1.0], operator="<=", rhs=5.0, name="C2"),
                ConstraintInput(coefficients=[6.0, 5.0], operator=">=", rhs=30.0, name="C3"),
            ],
        ),
    ),
    ExampleProblem(
        id="ex6_non_borne",
        title="Exemple 6 : Problème non borné",
        category="Cas limite : Non-bornitude",
        description=(
            "Exemple 2.4 du document de référence (p. 27-28) : maximiser Z = x₁ + x₂ "
            "sous contraintes ≥ permettant d'augmenter x₁ et x₂ indéfiniment."
        ),
        expected_status="unbounded",
        expected_summary="Problème non borné : Z → +∞.",
        problem=LPProblemInput(
            optimization_type="max",
            objective_coefficients=[1.0, 1.0],
            variable_names=["x1", "x2"],
            constraints=[
                ConstraintInput(coefficients=[1.0, 2.0], operator=">=", rhs=4.0, name="C1"),
                ConstraintInput(coefficients=[2.0, 1.0], operator=">=", rhs=5.0, name="C2"),
            ],
        ),
    ),
    ExampleProblem(
        id="ex7_solutions_multiples",
        title="Exemple 7 : Solutions optimales multiples (2D)",
        category="Cas limite : Optimum multiple",
        description=(
            "Exemple 2.2 du document de référence (p. 26) : maximiser Z = x₁ + 2x₂ "
            "où la fonction objectif est parallèle à la contrainte x₁ + 2x₂ ≤ 4."
        ),
        expected_status="multiple_optimal",
        expected_summary="Segment optimal entre (0, 2) et (2, 1), Z* = 4.",
        problem=LPProblemInput(
            optimization_type="max",
            objective_coefficients=[1.0, 2.0],
            variable_names=["x1", "x2"],
            constraints=[
                ConstraintInput(coefficients=[1.0, 2.0], operator="<=", rhs=4.0, name="C1"),
                ConstraintInput(coefficients=[2.0, 1.0], operator="<=", rhs=5.0, name="C2"),
            ],
        ),
    ),
    ExampleProblem(
        id="ex8_degenere",
        title="Exemple 8 : Problème avec dégénérescence et variable libre",
        category="Cas avancé : Dégénérescence / nnp",
        description=(
            "Exemple de dégénérescence (p. 49) avec contrainte passant par l'origine "
            "et démonstration des règles anti-cyclage."
        ),
        expected_status="optimal",
        expected_summary="Optimum unique : x₁ = 3, x₂ = 3, Z* = 21.",
        problem=LPProblemInput(
            optimization_type="max",
            objective_coefficients=[5.0, 2.0],
            variable_names=["x1", "x2"],
            constraints=[
                ConstraintInput(coefficients=[1.0, 1.0], operator="<=", rhs=6.0, name="C1"),
                ConstraintInput(coefficients=[1.0, -1.0], operator="<=", rhs=0.0, name="C2 (dégénérée)"),
            ],
        ),
    ),
]


def get_all_examples() -> list[ExampleProblem]:
    return PREDEFINED_EXAMPLES
