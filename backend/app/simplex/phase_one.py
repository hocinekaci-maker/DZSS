"""Implémentation de la Phase I de la méthode du simplexe en deux phases."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from app.models.schemas import AntiCyclingRule, IterationStep, PhaseTransitionInfo
from app.simplex.pivot import (
    compute_ratios_and_leaving,
    perform_gauss_jordan_pivot,
    select_entering_variable,
)
from app.simplex.standard_form import InternalStandardForm, format_number
from app.simplex.tableau import SimplexTableau


@dataclass
class PhaseOneOutcome:
    """Résultat de la Phase I."""

    feasible: bool
    reached_limit: bool
    numerical_error: str | None
    iterations: list[IterationStep]
    phase1_iterations_count: int
    bland_activated: bool
    degeneracy_detected: bool
    transition: PhaseTransitionInfo
    phase2_initial_tableau: SimplexTableau | None


def _build_iteration_step(
    tableau: SimplexTableau,
    global_iter: int,
    phase_iter: int,
    entering_col: int | None,
    leaving_row: int | None,
    pivot_col: list[float] | None,
    ratios: list[float | None] | None,
    rule_used: str,
    status_at_step: str,
    explanation: str,
) -> IterationStep:
    basic_vars = [tableau.var_names[idx] for idx in tableau.basis]
    non_basic_vars = [tableau.var_names[idx] for idx in tableau.non_basic_indices()]
    entering_var = tableau.var_names[entering_col] if entering_col is not None else None
    leaving_var = tableau.var_names[tableau.basis[leaving_row]] if leaving_row is not None else None
    pivot_elem = (
        float(tableau.constraints_matrix[leaving_row, entering_col])
        if (leaving_row is not None and entering_col is not None)
        else None
    )

    return IterationStep(
        iteration=global_iter,
        phase=1,
        phase_iteration=phase_iter,
        tableau=tableau.to_matrix_list(),
        variable_names=list(tableau.var_names),
        basic_variables=basic_vars,
        non_basic_variables=non_basic_vars,
        basic_solution=tableau.basic_solution_dict(),
        full_solution=tableau.full_solution_dict(),
        reduced_costs=tableau.reduced_costs_dict(),
        objective_value=float(tableau.objective_value),
        original_objective_value=None,
        entering_variable=entering_var,
        entering_col_index=entering_col,
        leaving_variable=leaving_var,
        leaving_row_index=leaving_row,
        pivot_element=pivot_elem,
        pivot_column=pivot_col,
        ratios=ratios,
        rule_used=rule_used,
        is_degenerate=tableau.is_degenerate(),
        status_at_step=status_at_step,
        explanation=explanation,
    )


def run_phase_one(
    std: InternalStandardForm,
    max_iterations: int,
    anti_cycling_rule: AntiCyclingRule,
) -> PhaseOneOutcome:
    """Exécute la Phase I pour trouver une solution de base réalisable initiale."""
    if not std.requires_phase_one:
        p2_tableau = SimplexTableau.from_basis(
            A=std.A,
            b=std.b,
            c=std.c,
            var_names=std.standard_var_names,
            basis=std.initial_basis_indices,
            epsilon=std.epsilon,
        )
        transition = PhaseTransitionInfo(
            phase1_executed=False,
            phase1_optimal_value=None,
            feasible=True,
            artificial_variables_in_final_basis=[],
            cleanup_actions=[],
            initial_phase2_basis=[std.standard_var_names[i] for i in std.initial_basis_indices],
            summary=(
                "Toutes les contraintes possèdent une variable d'écart de signe positif (+sᵢ) avec b ≥ 0. "
                "La base triviale initiale est immédiatement réalisable : la Phase I n'est pas nécessaire."
            ),
        )
        return PhaseOneOutcome(
            feasible=True,
            reached_limit=False,
            numerical_error=None,
            iterations=[],
            phase1_iterations_count=0,
            bland_activated=False,
            degeneracy_detected=p2_tableau.is_degenerate(),
            transition=transition,
            phase2_initial_tableau=p2_tableau,
        )

    tableau = SimplexTableau.from_basis(
        A=std.A_aug,
        b=std.b,
        c=std.c_phase1,
        var_names=std.augmented_var_names,
        basis=std.initial_basis_indices,
        epsilon=std.epsilon,
    )

    iterations: list[IterationStep] = []
    seen_bases: set[tuple[int, ...]] = {tuple(sorted(tableau.basis))}
    use_bland_now = anti_cycling_rule == "bland"
    bland_activated = use_bland_now
    degeneracy_detected = tableau.is_degenerate()
    phase_iter = 0

    while True:
        if tableau.is_degenerate():
            degeneracy_detected = True

        entering_col, rule_used = select_entering_variable(tableau, anti_cycling_rule, use_bland_now)

        # Fin de Phase I : optimalité atteinte
        if entering_col is None:
            z_aux = float(tableau.objective_value)
            feasible = z_aux <= std.epsilon

            if feasible:
                expl = (
                    f"Fin de la Phase I (itérations : {phase_iter}). Tous les coûts réduits auxiliaires sont ≥ 0 "
                    f"et z_aux = {format_number(z_aux)} ≈ 0 : une solution de base réalisable est trouvée."
                )
                status_step = "phase1_optimal"
            else:
                expl = (
                    f"Fin de la Phase I (itérations : {phase_iter}). Tous les coûts réduits auxiliaires sont ≥ 0, "
                    f"mais z_aux = {format_number(z_aux)} > 0 : au moins une variable artificielle reste strictement positive. "
                    f"Le problème initial est irréalisable (infaisable)."
                )
                status_step = "infeasible"

            iterations.append(
                _build_iteration_step(
                    tableau=tableau,
                    global_iter=phase_iter,
                    phase_iter=phase_iter,
                    entering_col=None,
                    leaving_row=None,
                    pivot_col=None,
                    ratios=None,
                    rule_used=rule_used,
                    status_at_step=status_step,
                    explanation=expl,
                )
            )

            if not feasible:
                transition = PhaseTransitionInfo(
                    phase1_executed=True,
                    phase1_optimal_value=z_aux,
                    feasible=False,
                    artificial_variables_in_final_basis=[
                        tableau.var_names[idx]
                        for idx in tableau.basis
                        if idx >= len(std.standard_var_names)
                    ],
                    cleanup_actions=[],
                    initial_phase2_basis=[],
                    summary=expl,
                )
                return PhaseOneOutcome(
                    feasible=False,
                    reached_limit=False,
                    numerical_error=None,
                    iterations=iterations,
                    phase1_iterations_count=phase_iter,
                    bland_activated=bland_activated,
                    degeneracy_detected=degeneracy_detected,
                    transition=transition,
                    phase2_initial_tableau=None,
                )

            # Transition Phase I -> Phase II : élimination propre des variables artificielles
            std_count = len(std.standard_var_names)
            art_in_basis = [
                tableau.var_names[idx] for idx in tableau.basis if idx >= std_count
            ]
            cleanup_actions: list[str] = []
            keep_rows: list[int] = []

            for r in range(tableau.num_rows):
                b_col = tableau.basis[r]
                if b_col < std_count:
                    keep_rows.append(r)
                    continue

                art_name = tableau.var_names[b_col]
                # Chercher une colonne non-artificielle avec coefficient non nul pour sortir la variable artificielle
                candidate_col: int | None = None
                for j in range(std_count):
                    if abs(float(tableau.constraints_matrix[r, j])) > std.epsilon:
                        candidate_col = j
                        break

                if candidate_col is not None:
                    rep_name = tableau.var_names[candidate_col]
                    tableau = perform_gauss_jordan_pivot(tableau, r, candidate_col)
                    keep_rows.append(r)
                    cleanup_actions.append(
                        f"Variable artificielle {art_name} (en base à 0 sur la ligne {r + 1}) "
                        f"remplacée par {rep_name} via un pivot dégénéré."
                    )
                else:
                    # Ligne entièrement nulle sur les variables standards : contrainte redondante
                    cleanup_actions.append(
                        f"Ligne {r + 1} (portant {art_name} = 0) ne contient que des coefficients nuls "
                        f"sur les variables du problème : contrainte redondante éliminée avant la Phase II."
                    )

            # Construction du tableau initial de Phase II sans variables artificielles
            if len(keep_rows) == 0:
                return PhaseOneOutcome(
                    feasible=False,
                    reached_limit=False,
                    numerical_error="Toutes les contraintes se sont révélées redondantes (0 ligne restante).",
                    iterations=iterations,
                    phase1_iterations_count=phase_iter,
                    bland_activated=bland_activated,
                    degeneracy_detected=degeneracy_detected,
                    transition=PhaseTransitionInfo(
                        phase1_executed=True,
                        phase1_optimal_value=z_aux,
                        feasible=False,
                        summary="Système trivial sans contraintes indépendantes.",
                    ),
                    phase2_initial_tableau=None,
                )

            A_p2 = std.A[keep_rows, :]
            b_p2 = std.b[keep_rows]
            basis_p2 = [tableau.basis[r] for r in keep_rows]
            M_p2 = tableau.constraints_matrix[np.ix_(keep_rows, list(range(std_count)))]
            rhs_p2 = tableau.rhs[keep_rows]
            c_p2 = std.c
            c_b_p2 = c_p2[basis_p2]
            c_bar_p2 = c_p2 - c_b_p2 @ M_p2
            for col_idx in basis_p2:
                c_bar_p2[col_idx] = 0.0
            c_bar_p2 = np.where(np.abs(c_bar_p2) < 1e-12, 0.0, c_bar_p2)
            z_p2 = float(c_b_p2 @ rhs_p2)

            p2_tableau = SimplexTableau(
                A_orig=A_p2,
                b_orig=b_p2,
                c_orig=c_p2,
                var_names=list(std.standard_var_names),
                basis=basis_p2,
                constraints_matrix=M_p2,
                rhs=rhs_p2,
                reduced_costs=c_bar_p2,
                objective_value=0.0 if abs(z_p2) < 1e-12 else z_p2,
                epsilon=std.epsilon,
            )

            init_p2_names = [std.standard_var_names[idx] for idx in basis_p2]
            summary = (
                f"La Phase I s'est terminée avec z_aux = {format_number(z_aux)} ≤ ε. "
                + (
                    "Les variables artificielles ont été retirées et la base réalisable "
                    f"{{{', '.join(init_p2_names)}}} est transmise à la Phase II."
                    if not cleanup_actions
                    else "Nettoyage effectué : " + " ".join(cleanup_actions)
                )
            )
            transition = PhaseTransitionInfo(
                phase1_executed=True,
                phase1_optimal_value=z_aux,
                feasible=True,
                artificial_variables_in_final_basis=art_in_basis,
                cleanup_actions=cleanup_actions,
                initial_phase2_basis=init_p2_names,
                summary=summary,
            )
            return PhaseOneOutcome(
                feasible=True,
                reached_limit=False,
                numerical_error=None,
                iterations=iterations,
                phase1_iterations_count=phase_iter,
                bland_activated=bland_activated,
                degeneracy_detected=degeneracy_detected,
                transition=transition,
                phase2_initial_tableau=p2_tableau,
            )

        # Vérification de la limite d'itérations
        if phase_iter >= max_iterations:
            iterations.append(
                _build_iteration_step(
                    tableau=tableau,
                    global_iter=phase_iter,
                    phase_iter=phase_iter,
                    entering_col=entering_col,
                    leaving_row=None,
                    pivot_col=None,
                    ratios=None,
                    rule_used=rule_used,
                    status_at_step="iteration_limit",
                    explanation=f"Limite maximale de {max_iterations} itérations atteinte durant la Phase I.",
                )
            )
            return PhaseOneOutcome(
                feasible=False,
                reached_limit=True,
                numerical_error=None,
                iterations=iterations,
                phase1_iterations_count=phase_iter,
                bland_activated=bland_activated,
                degeneracy_detected=degeneracy_detected,
                transition=PhaseTransitionInfo(
                    phase1_executed=True,
                    phase1_optimal_value=float(tableau.objective_value),
                    feasible=False,
                    summary="Limite d'itérations atteinte en Phase I.",
                ),
                phase2_initial_tableau=None,
            )

        P, ratios, leaving_row = compute_ratios_and_leaving(
            tableau, entering_col, use_bland=use_bland_now or anti_cycling_rule == "bland"
        )
        if leaving_row is None:
            # Ne devrait pas arriver en Phase I car z_aux >= 0 et bornée inférieurement par 0
            return PhaseOneOutcome(
                feasible=False,
                reached_limit=False,
                numerical_error="Erreur numérique : Phase I détectée non bornée.",
                iterations=iterations,
                phase1_iterations_count=phase_iter,
                bland_activated=bland_activated,
                degeneracy_detected=degeneracy_detected,
                transition=PhaseTransitionInfo(
                    phase1_executed=True,
                    feasible=False,
                    summary="Anomalie numérique en Phase I.",
                ),
                phase2_initial_tableau=None,
            )

        entering_name = tableau.var_names[entering_col]
        leaving_name = tableau.var_names[tableau.basis[leaving_row]]
        pivot_elem = float(tableau.constraints_matrix[leaving_row, entering_col])
        min_ratio = ratios[leaving_row]
        is_deg_step = min_ratio is not None and min_ratio <= std.epsilon

        expl = (
            f"Phase I – Itération {phase_iter} : la variable {entering_name} entre en base "
            f"(coût réduit c̄ = {format_number(float(tableau.reduced_costs[entering_col]))} < 0, {rule_used}). "
            f"Test du quotient minimum : {leaving_name} sort de la base "
            f"(ligne {leaving_row + 1}, ratio = {format_number(min_ratio or 0.0)}, pivot = {format_number(pivot_elem)})."
        )
        if is_deg_step:
            degeneracy_detected = True
            expl += " Pivot dégénéré (pas nul) détecté."

        iterations.append(
            _build_iteration_step(
                tableau=tableau,
                global_iter=phase_iter,
                phase_iter=phase_iter,
                entering_col=entering_col,
                leaving_row=leaving_row,
                pivot_col=P,
                ratios=ratios,
                rule_used=rule_used,
                status_at_step="pivoting",
                explanation=expl,
            )
        )

        try:
            tableau = perform_gauss_jordan_pivot(tableau, leaving_row, entering_col)
        except ZeroDivisionError as exc:
            return PhaseOneOutcome(
                feasible=False,
                reached_limit=False,
                numerical_error=str(exc),
                iterations=iterations,
                phase1_iterations_count=phase_iter,
                bland_activated=bland_activated,
                degeneracy_detected=degeneracy_detected,
                transition=PhaseTransitionInfo(
                    phase1_executed=True,
                    feasible=False,
                    summary=str(exc),
                ),
                phase2_initial_tableau=None,
            )

        phase_iter += 1
        basis_sig = tuple(sorted(tableau.basis))
        if (basis_sig in seen_bases or is_deg_step) and anti_cycling_rule == "dantzig_bland":
            use_bland_now = True
            bland_activated = True
        seen_bases.add(basis_sig)

        # Re-synchronisation périodique toutes les 25 itérations
        if phase_iter % 25 == 0:
            tableau = SimplexTableau.from_basis(
                A=tableau.A_orig,
                b=tableau.b_orig,
                c=tableau.c_orig,
                var_names=tableau.var_names,
                basis=tableau.basis,
                epsilon=std.epsilon,
            )
