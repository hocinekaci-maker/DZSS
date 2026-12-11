"""Tests indépendants du module de représentation graphique 2D."""

from __future__ import annotations

import pytest

from app.models.schemas import ConstraintInput, LPProblemInput
from app.services.graphical import compute_graphical_solution


def test_graphical_unavailable_for_3_variables() -> None:
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[1.0, 2.0, 3.0],
        constraints=[ConstraintInput(coefficients=[1.0, 1.0, 1.0], operator="<=", rhs=10.0)],
    )
    g = compute_graphical_solution(pb)
    assert g.available is False
    assert g.unavailable_reason is not None


def test_graphical_bounded_polygon_matches_simplex() -> None:
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[4.0, 3.0],
        constraints=[
            ConstraintInput(coefficients=[1.0, 1.0], operator="<=", rhs=40.0),
            ConstraintInput(coefficients=[2.0, 1.0], operator="<=", rhs=60.0),
        ],
    )
    g = compute_graphical_solution(pb)
    assert g.available is True
    assert g.is_feasible is True
    assert g.is_bounded is True
    assert g.feasible_dimension == "polygon"
    # 4 sommets : (0,0), (30,0), (20,20), (0,40)
    assert len(g.extreme_vertices) == 4
    assert g.optimal_objective_value == pytest.approx(140.0)
    assert len(g.optimal_vertices) == 1
    assert g.optimal_vertices[0].x1 == pytest.approx(20.0)
    assert g.optimal_vertices[0].x2 == pytest.approx(20.0)


def test_graphical_multiple_optimal_solutions() -> None:
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[1.0, 2.0],
        constraints=[
            ConstraintInput(coefficients=[1.0, 2.0], operator="<=", rhs=4.0),
            ConstraintInput(coefficients=[2.0, 1.0], operator="<=", rhs=5.0),
        ],
    )
    g = compute_graphical_solution(pb)
    assert g.status == "multiple_optimal"
    assert g.optimal_objective_value == pytest.approx(4.0)
    assert len(g.optimal_vertices) == 2
    coords = sorted((round(v.x1, 5), round(v.x2, 5)) for v in g.optimal_vertices)
    assert coords == [(0.0, 2.0), (2.0, 1.0)]


def test_graphical_unbounded_and_infeasible() -> None:
    pb_unb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[1.0, 1.0],
        constraints=[
            ConstraintInput(coefficients=[1.0, 2.0], operator=">=", rhs=4.0),
            ConstraintInput(coefficients=[2.0, 1.0], operator=">=", rhs=5.0),
        ],
    )
    g_unb = compute_graphical_solution(pb_unb)
    assert g_unb.is_feasible is True
    assert g_unb.is_bounded is False
    assert g_unb.status == "unbounded"
    assert len(g_unb.feasible_polygon_vertices) >= 3

    pb_inf = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[1.0, 1.0],
        constraints=[
            ConstraintInput(coefficients=[1.0, 2.0], operator="<=", rhs=4.0),
            ConstraintInput(coefficients=[6.0, 5.0], operator=">=", rhs=30.0),
        ],
    )
    g_inf = compute_graphical_solution(pb_inf)
    assert g_inf.is_feasible is False
    assert g_inf.feasible_dimension == "empty"
    assert g_inf.status == "infeasible"


def test_graphical_equality_segment() -> None:
    pb = LPProblemInput(
        optimization_type="min",
        objective_coefficients=[2.0, 3.0],
        constraints=[
            ConstraintInput(coefficients=[0.5, 0.25], operator="<=", rhs=4.0),
            ConstraintInput(coefficients=[1.0, 3.0], operator=">=", rhs=20.0),
            ConstraintInput(coefficients=[1.0, 1.0], operator="=", rhs=10.0),
        ],
    )
    g = compute_graphical_solution(pb)
    assert g.is_feasible is True
    assert g.is_bounded is True
    assert g.feasible_dimension == "segment"
    assert g.optimal_objective_value == pytest.approx(25.0)
    assert g.optimal_vertices[0].x1 == pytest.approx(5.0)
    assert g.optimal_vertices[0].x2 == pytest.approx(5.0)
