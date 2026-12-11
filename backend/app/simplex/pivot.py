"""Opérations de pivotage, test du quotient minimum et règles anti-cyclage."""

from __future__ import annotations

import numpy as np

from app.models.schemas import AntiCyclingRule
from app.simplex.tableau import SimplexTableau


def select_entering_variable(
    tableau: SimplexTableau,
    rule: AntiCyclingRule,
    use_bland_now: bool,
) -> tuple[int | None, str]:
    """Sélectionne la variable entrante (minimisation : c̄ⱼ < -ε).

    - Règle de Dantzig (Hamam & Talbot, fig. 2.6) : coût réduit le plus négatif.
    - Règle de Bland (anti-cyclage) : plus petit indice j tel que c̄ⱼ < -ε.
    """
    eps = tableau.epsilon
    non_basic = tableau.non_basic_indices()
    candidates = [j for j in non_basic if tableau.reduced_costs[j] < -eps]
    if not candidates:
        return None, "Condition d'optimalité satisfaite (c̄ ≥ 0)"

    if rule == "bland" or (rule == "dantzig_bland" and use_bland_now):
        entering = min(candidates)
        return entering, "Règle de Bland (anti-cyclage)"

    # Règle de Dantzig : plus petit coût réduit (le plus négatif), départage par plus petit indice
    entering = min(candidates, key=lambda j: (tableau.reduced_costs[j], j))
    return entering, "Règle de Dantzig (coût réduit le plus négatif)"


def compute_ratios_and_leaving(
    tableau: SimplexTableau,
    entering_col: int,
    use_bland: bool,
) -> tuple[list[float], list[float | None], int | None]:
    """Calcule la colonne pivot P = B⁻¹ A_l, les quotients b̄ᵢ / Pᵢ et la ligne sortante."""
    eps = tableau.epsilon
    m = tableau.num_rows
    P = [float(tableau.constraints_matrix[i, entering_col]) for i in range(m)]
    ratios: list[float | None] = []
    positive_rows: list[tuple[int, float]] = []

    for i in range(m):
        p_i = P[i]
        if p_i > eps:
            b_i = max(0.0, float(tableau.rhs[i]))
            ratio = b_i / p_i
            ratios.append(float(ratio))
            positive_rows.append((i, ratio))
        else:
            ratios.append(None)

    if not positive_rows:
        return P, ratios, None  # Problème non borné

    min_ratio = min(r for _, r in positive_rows)
    # Tolérance relative/absolue pour détecter les égalités de ratios (dégénérescence / Bland)
    tie_tol = eps * max(1.0, abs(min_ratio))
    tied_rows = [i for i, r in positive_rows if r <= min_ratio + tie_tol]

    if use_bland:
        # Règle de Bland : parmi les ex-æquo, sortir la variable de base de plus petit indice
        leaving_row = min(tied_rows, key=lambda r: tableau.basis[r])
    else:
        leaving_row = tied_rows[0]

    return P, ratios, leaving_row


def perform_gauss_jordan_pivot(
    tableau: SimplexTableau,
    pivot_row: int,
    pivot_col: int,
) -> SimplexTableau:
    """Effectue l'opération de pivotage de Gauss-Jordan et met à jour la base."""
    M = tableau.constraints_matrix.copy()
    rhs = tableau.rhs.copy()
    c_bar = tableau.reduced_costs.copy()
    z_val = float(tableau.objective_value)

    pivot_elem = float(M[pivot_row, pivot_col])
    if abs(pivot_elem) <= tableau.epsilon:
        raise ZeroDivisionError(
            f"Élément pivot trop proche de zéro ({pivot_elem}) à la position ({pivot_row}, {pivot_col})."
        )

    # 1. Normalisation de la ligne pivot
    M[pivot_row, :] = M[pivot_row, :] / pivot_elem
    rhs[pivot_row] = rhs[pivot_row] / pivot_elem
    M[pivot_row, pivot_col] = 1.0

    # 2. Élimination dans les autres lignes de contraintes
    m = tableau.num_rows
    for i in range(m):
        if i == pivot_row:
            continue
        factor = float(M[i, pivot_col])
        if abs(factor) > 1e-15:
            M[i, :] = M[i, :] - factor * M[pivot_row, :]
            rhs[i] = rhs[i] - factor * rhs[pivot_row]
        M[i, pivot_col] = 0.0

    # 3. Mise à jour des coûts réduits et de la valeur de l'objectif (z = c_b^T b̄ + c̄^T x)
    c_entering = float(c_bar[pivot_col])
    if abs(c_entering) > 1e-15:
        c_bar = c_bar - c_entering * M[pivot_row, :]
        z_val = z_val + c_entering * float(rhs[pivot_row])
    c_bar[pivot_col] = 0.0

    # Mise à jour de la base
    new_basis = list(tableau.basis)
    new_basis[pivot_row] = pivot_col

    # Nettoyage des zéros négatifs minuscules dus à l'arithmétique flottante
    rhs = np.where(np.abs(rhs) < 1e-12, 0.0, rhs)
    M = np.where(np.abs(M) < 1e-13, 0.0, M)
    c_bar = np.where(np.abs(c_bar) < 1e-12, 0.0, c_bar)

    # Re-synchronisation périodique ou vérification contre B⁻¹ pour prévenir la dérive numérique
    new_tableau = SimplexTableau(
        A_orig=tableau.A_orig,
        b_orig=tableau.b_orig,
        c_orig=tableau.c_orig,
        var_names=tableau.var_names,
        basis=new_basis,
        constraints_matrix=M,
        rhs=rhs,
        reduced_costs=c_bar,
        objective_value=0.0 if abs(z_val) < 1e-12 else float(z_val),
        epsilon=tableau.epsilon,
    )
    return new_tableau
