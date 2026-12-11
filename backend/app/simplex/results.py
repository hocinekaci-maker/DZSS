"""Assemblage et interprétation pédagogique des résultats du simplexe."""

from __future__ import annotations

from app.models.schemas import (
    IterationStep,
    OptimizationType,
    PhaseTransitionInfo,
    SimplexResultResponse,
    SolverStatus,
)
from app.simplex.phase_two import PhaseTwoOutcome, _reconstruct_decision_vars
from app.simplex.standard_form import InternalStandardForm, format_number


STATUS_LABELS_FR: dict[SolverStatus, str] = {
    "optimal": "Solution optimale unique trouvée",
    "multiple_optimal": "Solutions optimales multiples détectées",
    "infeasible": "Problème irréalisable (aucune solution)",
    "unbounded": "Problème non borné",
    "iteration_limit": "Limite maximale d'itérations atteinte",
    "numerical_error": "Difficulté numérique rencontrée",
}


def build_infeasible_result(
    std: InternalStandardForm,
    iterations: list[IterationStep],
    phase1_iterations: int,
    transition: PhaseTransitionInfo,
    execution_time_ms: float,
    degeneracy_detected: bool,
    bland_activated: bool,
) -> SimplexResultResponse:
    """Construit la réponse structurée pour un problème infaisable."""
    return SimplexResultResponse(
        status="infeasible",
        status_label_fr=STATUS_LABELS_FR["infeasible"],
        status_explanation_fr=(
            "La Phase I s'est terminée avec une somme des variables artificielles strictement positive "
            f"(z_aux = {format_number(transition.phase1_optimal_value or 0.0)} > ε). "
            "Il n'existe aucun vecteur x satisfaisant simultanément toutes les contraintes et les conditions de signe."
        ),
        optimization_type=std.optimization_type,  # type: ignore[arg-type]
        optimal_objective_value=None,
        standard_objective_value=None,
        decision_variables=None,
        slack_and_surplus_values=None,
        final_basis=None,
        final_tableau=iterations[-1].tableau if iterations else None,
        final_variable_names=iterations[-1].variable_names if iterations else None,
        total_iterations=phase1_iterations,
        phase1_iterations=phase1_iterations,
        phase2_iterations=0,
        execution_time_ms=execution_time_ms,
        epsilon_used=std.epsilon,
        degeneracy_detected=degeneracy_detected,
        bland_rule_activated=bland_activated,
        alternative_solutions=[],
        standard_form=std.response,
        phase_transition=transition,
        iterations=iterations,
    )


def build_final_result(
    std: InternalStandardForm,
    p2_outcome: PhaseTwoOutcome,
    all_iterations: list[IterationStep],
    phase1_iterations: int,
    transition: PhaseTransitionInfo,
    execution_time_ms: float,
) -> SimplexResultResponse:
    """Construit la réponse complète à l'issue de la Phase II."""
    status = p2_outcome.status
    opt_type: OptimizationType = std.optimization_type  # type: ignore[arg-type]
    obj_sign = -1.0 if opt_type == "max" else 1.0
    final_tab = p2_outcome.final_tableau

    if status in ("optimal", "multiple_optimal"):
        std_z = float(final_tab.objective_value)
        orig_z = float(obj_sign * std_z)
        std_z = 0.0 if abs(std_z) < 1e-12 else std_z
        orig_z = 0.0 if abs(orig_z) < 1e-12 else orig_z

        full_sol = final_tab.full_solution_dict()
        decision_vars = _reconstruct_decision_vars(std, full_sol)
        slack_surplus_names = std.slack_var_names + std.surplus_var_names
        slack_surplus = {name: full_sol.get(name, 0.0) for name in slack_surplus_names}
        final_basis = [final_tab.var_names[idx] for idx in final_tab.basis]

        if status == "optimal":
            explanation = (
                f"Une solution optimale unique a été obtenue en {phase1_iterations + p2_outcome.phase2_iterations_count} "
                f"pivot(s). La valeur optimale de la fonction objectif est z* = {format_number(orig_z)}."
            )
        else:
            explanation = (
                f"Plusieurs solutions optimales existent avec la même valeur optimale z* = {format_number(orig_z)}. "
                f"Toute combinaison convexe des {len(p2_outcome.alternative_solutions)} point(s) extrême(s) "
                f"identifié(s) est également optimale."
            )
    elif status == "unbounded":
        std_z = None
        orig_z = None
        decision_vars = None
        slack_surplus = None
        final_basis = [final_tab.var_names[idx] for idx in final_tab.basis]
        direction = "+∞" if opt_type == "max" else "-∞"
        explanation = (
            f"Le problème est non borné : il existe une demi-droite réalisable le long de laquelle "
            f"la fonction objectif tend vers {direction} sans jamais violer les contraintes."
        )
    elif status == "iteration_limit":
        std_z = None
        orig_z = None
        decision_vars = None
        slack_surplus = None
        final_basis = [final_tab.var_names[idx] for idx in final_tab.basis]
        explanation = (
            f"L'algorithme a atteint la limite maximale d'itérations configurée sans conclure."
        )
    else:
        std_z = None
        orig_z = None
        decision_vars = None
        slack_surplus = None
        final_basis = None
        explanation = p2_outcome.error_message or "Une erreur numérique est survenue lors du pivotage."

    return SimplexResultResponse(
        status=status,
        status_label_fr=STATUS_LABELS_FR[status],
        status_explanation_fr=explanation,
        optimization_type=opt_type,
        optimal_objective_value=orig_z,
        standard_objective_value=std_z,
        decision_variables=decision_vars,
        slack_and_surplus_values=slack_surplus,
        final_basis=final_basis,
        final_tableau=final_tab.to_matrix_list(),
        final_variable_names=list(final_tab.var_names),
        total_iterations=phase1_iterations + p2_outcome.phase2_iterations_count,
        phase1_iterations=phase1_iterations,
        phase2_iterations=p2_outcome.phase2_iterations_count,
        execution_time_ms=execution_time_ms,
        epsilon_used=std.epsilon,
        degeneracy_detected=p2_outcome.degeneracy_detected,
        bland_rule_activated=p2_outcome.bland_activated,
        alternative_solutions=p2_outcome.alternative_solutions,
        standard_form=std.response,
        phase_transition=transition,
        iterations=all_iterations,
    )
