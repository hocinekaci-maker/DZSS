"""Implémentation de la Phase II de la méthode du simplexe et détection des optima multiples."""

from __future__ import annotations

from dataclasses import dataclass

from app.core.config import CONFIG
from app.models.schemas import (
    AlternativeSolution,
    AntiCyclingRule,
    IterationStep,
    OptimizationType,
    SolverStatus,
)
from app.simplex.pivot import (
    compute_ratios_and_leaving,
    perform_gauss_jordan_pivot,
    select_entering_variable,
)
from app.simplex.standard_form import InternalStandardForm, format_number
from app.simplex.tableau import SimplexTableau


@dataclass
class PhaseTwoOutcome:
    """Résultat de la Phase II."""

    status: SolverStatus
    iterations: list[IterationStep]
    phase2_iterations_count: int
    final_tableau: SimplexTableau
    bland_activated: bool
    degeneracy_detected: bool
    alternative_solutions: list[AlternativeSolution]
    error_message: str | None = None


def _reconstruct_decision_vars(
    std: InternalStandardForm,
    full_std_sol: dict[str, float],
) -> dict[str, float]:
    """Reconstruit les variables de décision initiales (y compris nnp : xᵢ = xᵢ⁺ - xᵢ⁻)."""
    result: dict[str, float] = {}
    for mapping in std.variable_mappings:
        if mapping.restriction == "non_negative":
            val = full_std_sol.get(mapping.standard_names[0], 0.0)
        else:
            plus_val = full_std_sol.get(mapping.standard_names[0], 0.0)
            minus_val = full_std_sol.get(mapping.standard_names[1], 0.0)
            val = plus_val - minus_val
        result[mapping.original_name] = 0.0 if abs(val) < 1e-12 else float(val)
    return result


def _explore_alternative_optima(
    optimal_tableau: SimplexTableau,
    std: InternalStandardForm,
    optimization_type: OptimizationType,
) -> tuple[list[AlternativeSolution], bool]:
    """Explore les bases adjacentes à coût réduit nul pour détecter les optima multiples.

    Retourne (liste des solutions extrêmes optimales distinctes, has_unbounded_optimal_ray).
    """
    eps = optimal_tableau.epsilon
    obj_sign = -1.0 if optimization_type == "max" else 1.0
    orig_z = float(obj_sign * optimal_tableau.objective_value)
    orig_z = 0.0 if abs(orig_z) < 1e-12 else orig_z

    def _signature(dec: dict[str, float]) -> tuple[float, ...]:
        return tuple(round(dec[k], 7) for k in std.original_var_names)

    start_full = optimal_tableau.full_solution_dict()
    start_dec = _reconstruct_decision_vars(std, start_full)
    solutions_by_sig: dict[tuple[float, ...], AlternativeSolution] = {
        _signature(start_dec): AlternativeSolution(
            decision_variables=start_dec,
            all_standard_variables=start_full,
            basis=[optimal_tableau.var_names[i] for i in optimal_tableau.basis],
            objective_value=orig_z,
        )
    }

    visited_bases: set[tuple[int, ...]] = {tuple(sorted(optimal_tableau.basis))}
    queue: list[SimplexTableau] = [optimal_tableau]
    has_optimal_ray = False

    while queue and len(solutions_by_sig) < CONFIG.max_alternative_optima and len(visited_bases) < 40:
        current = queue.pop(0)
        for col_idx in current.non_basic_indices():
            if abs(float(current.reduced_costs[col_idx])) > eps:
                continue
            P, _, leaving_row = compute_ratios_and_leaving(current, col_idx, use_bland=True)
            if leaving_row is None:
                # Vérifier que la direction entraîne un déplacement effectif dans l'espace de décision
                # (ex. pour une variable libre x = x⁺ - x⁻, augmenter x⁺ et x⁻ simultanément ne change pas x)
                delta_std = {name: 0.0 for name in current.var_names}
                delta_std[current.var_names[col_idx]] = 1.0
                for row_idx, basis_col in enumerate(current.basis):
                    delta_std[current.var_names[basis_col]] -= P[row_idx]
                delta_dec = _reconstruct_decision_vars(std, delta_std)
                if any(abs(v) > eps for v in delta_dec.values()):
                    has_optimal_ray = True
                continue
            try:
                nxt = perform_gauss_jordan_pivot(current, leaving_row, col_idx)
            except ZeroDivisionError:
                continue

            b_sig = tuple(sorted(nxt.basis))
            if b_sig in visited_bases:
                continue
            visited_bases.add(b_sig)
            queue.append(nxt)

            nxt_full = nxt.full_solution_dict()
            nxt_dec = _reconstruct_decision_vars(std, nxt_full)
            d_sig = _signature(nxt_dec)
            if d_sig not in solutions_by_sig:
                solutions_by_sig[d_sig] = AlternativeSolution(
                    decision_variables=nxt_dec,
                    all_standard_variables=nxt_full,
                    basis=[nxt.var_names[i] for i in nxt.basis],
                    objective_value=orig_z,
                )
                if len(solutions_by_sig) >= CONFIG.max_alternative_optima:
                    break

    return list(solutions_by_sig.values()), has_optimal_ray


def _build_p2_step(
    tableau: SimplexTableau,
    std: InternalStandardForm,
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
    obj_sign = -1.0 if std.optimization_type == "max" else 1.0
    orig_z = float(obj_sign * tableau.objective_value)
    orig_z = 0.0 if abs(orig_z) < 1e-12 else orig_z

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
        phase=2,
        phase_iteration=phase_iter,
        tableau=tableau.to_matrix_list(),
        variable_names=list(tableau.var_names),
        basic_variables=basic_vars,
        non_basic_variables=non_basic_vars,
        basic_solution=tableau.basic_solution_dict(),
        full_solution=tableau.full_solution_dict(),
        reduced_costs=tableau.reduced_costs_dict(),
        objective_value=float(tableau.objective_value),
        original_objective_value=orig_z,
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


def run_phase_two(
    initial_tableau: SimplexTableau,
    std: InternalStandardForm,
    global_iter_offset: int,
    max_remaining_iterations: int,
    anti_cycling_rule: AntiCyclingRule,
    initial_bland_activated: bool = False,
    initial_degeneracy: bool = False,
) -> PhaseTwoOutcome:
    """Exécute la Phase II de l'algorithme du simplexe (minimisation de cᵀx)."""
    tableau = initial_tableau
    iterations: list[IterationStep] = []
    seen_bases: set[tuple[int, ...]] = {tuple(sorted(tableau.basis))}
    use_bland_now = anti_cycling_rule == "bland" or initial_bland_activated
    bland_activated = use_bland_now
    degeneracy_detected = initial_degeneracy or tableau.is_degenerate()
    phase_iter = 0

    obj_sign = -1.0 if std.optimization_type == "max" else 1.0

    while True:
        if tableau.is_degenerate():
            degeneracy_detected = True

        entering_col, rule_used = select_entering_variable(tableau, anti_cycling_rule, use_bland_now)

        # Optimalité atteinte
        if entering_col is None:
            alt_solutions, has_optimal_ray = _explore_alternative_optima(
                tableau, std, std.optimization_type  # type: ignore[arg-type]
            )
            is_multiple = len(alt_solutions) > 1 or has_optimal_ray
            orig_z = float(obj_sign * tableau.objective_value)
            orig_z = 0.0 if abs(orig_z) < 1e-12 else orig_z

            if is_multiple:
                status: SolverStatus = "multiple_optimal"
                zero_rc_vars = [
                    tableau.var_names[j]
                    for j in tableau.non_basic_indices()
                    if abs(float(tableau.reduced_costs[j])) <= std.epsilon
                ]
                expl = (
                    f"Optimalité atteinte (tous les coûts réduits c̄ ≥ 0), z* = {format_number(orig_z)}. "
                    f"Présence de coût(s) réduit(s) nul(s) hors base ({', '.join(zero_rc_vars)}) permettant "
                    f"d'obtenir plusieurs solutions optimales de même valeur."
                )
            else:
                status = "optimal"
                expl = (
                    f"Optimalité atteinte : tous les coûts réduits hors base sont ≥ 0. "
                    f"Valeur optimale z* = {format_number(orig_z)}."
                )

            iterations.append(
                _build_p2_step(
                    tableau=tableau,
                    std=std,
                    global_iter=global_iter_offset + phase_iter,
                    phase_iter=phase_iter,
                    entering_col=None,
                    leaving_row=None,
                    pivot_col=None,
                    ratios=None,
                    rule_used=rule_used,
                    status_at_step=status,
                    explanation=expl,
                )
            )
            return PhaseTwoOutcome(
                status=status,
                iterations=iterations,
                phase2_iterations_count=phase_iter,
                final_tableau=tableau,
                bland_activated=bland_activated,
                degeneracy_detected=degeneracy_detected,
                alternative_solutions=alt_solutions if is_multiple else [],
            )

        # Vérification limite d'itérations
        if phase_iter >= max_remaining_iterations:
            iterations.append(
                _build_p2_step(
                    tableau=tableau,
                    std=std,
                    global_iter=global_iter_offset + phase_iter,
                    phase_iter=phase_iter,
                    entering_col=entering_col,
                    leaving_row=None,
                    pivot_col=None,
                    ratios=None,
                    rule_used=rule_used,
                    status_at_step="iteration_limit",
                    explanation="Nombre maximal d'itérations atteint en Phase II.",
                )
            )
            return PhaseTwoOutcome(
                status="iteration_limit",
                iterations=iterations,
                phase2_iterations_count=phase_iter,
                final_tableau=tableau,
                bland_activated=bland_activated,
                degeneracy_detected=degeneracy_detected,
                alternative_solutions=[],
            )

        P, ratios, leaving_row = compute_ratios_and_leaving(
            tableau, entering_col, use_bland=use_bland_now or anti_cycling_rule == "bland"
        )

        # Test de non-bornitude : tous les Pᵢ <= ε
        if leaving_row is None:
            entering_name = tableau.var_names[entering_col]
            expl = (
                f"Problème non borné détecté à l'itération {phase_iter} : la variable entrante "
                f"{entering_name} possède un coût réduit négatif (c̄ = "
                f"{format_number(float(tableau.reduced_costs[entering_col]))} < 0), mais tous les "
                f"coefficients de sa colonne pivot P = B⁻¹Aₗ sont ≤ 0. On peut augmenter {entering_name} "
                f"indéfiniment tout en restant réalisable."
            )
            iterations.append(
                _build_p2_step(
                    tableau=tableau,
                    std=std,
                    global_iter=global_iter_offset + phase_iter,
                    phase_iter=phase_iter,
                    entering_col=entering_col,
                    leaving_row=None,
                    pivot_col=P,
                    ratios=ratios,
                    rule_used=rule_used,
                    status_at_step="unbounded",
                    explanation=expl,
                )
            )
            return PhaseTwoOutcome(
                status="unbounded",
                iterations=iterations,
                phase2_iterations_count=phase_iter,
                final_tableau=tableau,
                bland_activated=bland_activated,
                degeneracy_detected=degeneracy_detected,
                alternative_solutions=[],
            )

        entering_name = tableau.var_names[entering_col]
        leaving_name = tableau.var_names[tableau.basis[leaving_row]]
        pivot_elem = float(tableau.constraints_matrix[leaving_row, entering_col])
        min_ratio = ratios[leaving_row]
        is_deg_step = min_ratio is not None and min_ratio <= std.epsilon

        expl = (
            f"Phase II – Itération {phase_iter} : la variable {entering_name} entre en base "
            f"(c̄ = {format_number(float(tableau.reduced_costs[entering_col]))} < 0, {rule_used}). "
            f"Par le test du quotient minimum, {leaving_name} sort de la base "
            f"(ligne {leaving_row + 1}, ratio = {format_number(min_ratio or 0.0)}, pivot = {format_number(pivot_elem)})."
        )
        if is_deg_step:
            degeneracy_detected = True
            expl += " Itération dégénérée (θ = 0) : l'objectif reste constant lors de ce pivot."

        iterations.append(
            _build_p2_step(
                tableau=tableau,
                std=std,
                global_iter=global_iter_offset + phase_iter,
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
            return PhaseTwoOutcome(
                status="numerical_error",
                iterations=iterations,
                phase2_iterations_count=phase_iter,
                final_tableau=tableau,
                bland_activated=bland_activated,
                degeneracy_detected=degeneracy_detected,
                alternative_solutions=[],
                error_message=str(exc),
            )

        phase_iter += 1
        basis_sig = tuple(sorted(tableau.basis))
        if (basis_sig in seen_bases or is_deg_step) and anti_cycling_rule == "dantzig_bland":
            use_bland_now = True
            bland_activated = True
        seen_bases.add(basis_sig)

        if phase_iter % 25 == 0:
            tableau = SimplexTableau.from_basis(
                A=tableau.A_orig,
                b=tableau.b_orig,
                c=tableau.c_orig,
                var_names=tableau.var_names,
                basis=tableau.basis,
                epsilon=std.epsilon,
            )
