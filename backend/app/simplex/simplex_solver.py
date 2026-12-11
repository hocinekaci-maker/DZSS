"""Orchestrateur principal du solveur Simplexe en deux phases."""

from __future__ import annotations

import time

from app.models.schemas import LPProblemInput, SimplexResultResponse, StandardFormResponse
from app.simplex.phase_one import run_phase_one
from app.simplex.phase_two import run_phase_two
from app.simplex.results import build_final_result, build_infeasible_result
from app.simplex.standard_form import build_standard_form


def compute_standard_form(problem: LPProblemInput) -> StandardFormResponse:
    """Calcule et retourne uniquement la transformation en forme standard P₀ → P₁."""
    return build_standard_form(problem).response


def solve_lp(problem: LPProblemInput) -> SimplexResultResponse:
    """Résout un problème de programmation linéaire par la méthode du simplexe en deux phases."""
    t_start = time.perf_counter()

    std = build_standard_form(problem)
    p1 = run_phase_one(
        std=std,
        max_iterations=problem.max_iterations,
        anti_cycling_rule=problem.anti_cycling_rule,
    )

    if p1.reached_limit or p1.numerical_error is not None or not p1.feasible or p1.phase2_initial_tableau is None:
        elapsed_ms = (time.perf_counter() - t_start) * 1000.0
        if not p1.feasible and not p1.reached_limit and p1.numerical_error is None:
            return build_infeasible_result(
                std=std,
                iterations=p1.iterations,
                phase1_iterations=p1.phase1_iterations_count,
                transition=p1.transition,
                execution_time_ms=elapsed_ms,
                degeneracy_detected=p1.degeneracy_detected,
                bland_activated=p1.bland_activated,
            )

        status = "iteration_limit" if p1.reached_limit else "numerical_error"
        label = (
            "Limite maximale d'itérations atteinte"
            if status == "iteration_limit"
            else "Difficulté numérique rencontrée"
        )
        return SimplexResultResponse(
            status=status,  # type: ignore[arg-type]
            status_label_fr=label,
            status_explanation_fr=p1.numerical_error or "Limite d'itérations atteinte durant la Phase I.",
            optimization_type=problem.optimization_type,
            total_iterations=p1.phase1_iterations_count,
            phase1_iterations=p1.phase1_iterations_count,
            phase2_iterations=0,
            execution_time_ms=elapsed_ms,
            epsilon_used=problem.epsilon,
            degeneracy_detected=p1.degeneracy_detected,
            bland_rule_activated=p1.bland_activated,
            standard_form=std.response,
            phase_transition=p1.transition,
            iterations=p1.iterations,
        )

    remaining = max(1, problem.max_iterations - p1.phase1_iterations_count)
    # Offset pour numérotation séquentielle unique des étapes dans l'historique
    global_offset = len(p1.iterations)
    p2 = run_phase_two(
        initial_tableau=p1.phase2_initial_tableau,
        std=std,
        global_iter_offset=global_offset,
        max_remaining_iterations=remaining,
        anti_cycling_rule=problem.anti_cycling_rule,
        initial_bland_activated=p1.bland_activated,
        initial_degeneracy=p1.degeneracy_detected,
    )

    elapsed_ms = (time.perf_counter() - t_start) * 1000.0
    all_iterations = p1.iterations + p2.iterations

    return build_final_result(
        std=std,
        p2_outcome=p2,
        all_iterations=all_iterations,
        phase1_iterations=p1.phase1_iterations_count,
        transition=p1.transition,
        execution_time_ms=elapsed_ms,
    )
