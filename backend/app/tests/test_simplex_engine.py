"""Tests rigoureux du moteur Simplexe en deux phases."""

from __future__ import annotations

import pytest

from app.models.schemas import ConstraintInput, LPProblemInput
from app.simplex.simplex_solver import solve_lp


def test_simple_maximization_ceintures() -> None:
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[4.0, 3.0],
        constraints=[
            ConstraintInput(coefficients=[1.0, 1.0], operator="<=", rhs=40.0),
            ConstraintInput(coefficients=[2.0, 1.0], operator="<=", rhs=60.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "optimal"
    assert res.optimal_objective_value == pytest.approx(140.0)
    assert res.decision_variables is not None
    assert res.decision_variables["x1"] == pytest.approx(20.0)
    assert res.decision_variables["x2"] == pytest.approx(20.0)
    assert res.phase1_iterations == 0


def test_pdf_nourriture_chiens() -> None:
    """Vérifie l'exemple p. 19-24 du PDF : P* = 3800, B = 250, W = 100."""
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[12.0, 8.0],
        variable_names=["B", "W"],
        constraints=[
            ConstraintInput(coefficients=[4.0, 4.0], operator="<=", rhs=1400.0),
            ConstraintInput(coefficients=[6.0, 3.0], operator="<=", rhs=1800.0),
            ConstraintInput(coefficients=[2.0, 6.0], operator="<=", rhs=1800.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "optimal"
    assert res.optimal_objective_value == pytest.approx(3800.0)
    assert res.decision_variables == pytest.approx({"B": 250.0, "W": 100.0})
    assert res.slack_and_surplus_values is not None
    assert res.slack_and_surplus_values["s3"] == pytest.approx(700.0)


def test_pdf_ebenisterie_3d() -> None:
    """Vérifie l'exemple 2.3.8 du PDF (p. 37-41) : x1=2, x2=0, x3=8, Z*=280."""
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[60.0, 30.0, 20.0],
        constraints=[
            ConstraintInput(coefficients=[8.0, 6.0, 1.0], operator="<=", rhs=48.0),
            ConstraintInput(coefficients=[4.0, 2.0, 1.5], operator="<=", rhs=20.0),
            ConstraintInput(coefficients=[2.0, 1.5, 0.5], operator="<=", rhs=8.0),
            ConstraintInput(coefficients=[0.0, 1.0, 0.0], operator="<=", rhs=5.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "optimal"
    assert res.optimal_objective_value == pytest.approx(280.0)
    assert res.decision_variables is not None
    assert res.decision_variables["x1"] == pytest.approx(2.0)
    assert res.decision_variables["x2"] == pytest.approx(0.0)
    assert res.decision_variables["x3"] == pytest.approx(8.0)


def test_pdf_ebenisterie_multiple_optima() -> None:
    """Vérifie l'exemple 3.1.2 du PDF (p. 45-47) avec table=35€ -> solutions multiples."""
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[60.0, 35.0, 20.0],
        constraints=[
            ConstraintInput(coefficients=[8.0, 6.0, 1.0], operator="<=", rhs=48.0),
            ConstraintInput(coefficients=[4.0, 2.0, 1.5], operator="<=", rhs=20.0),
            ConstraintInput(coefficients=[2.0, 1.5, 0.5], operator="<=", rhs=8.0),
            ConstraintInput(coefficients=[0.0, 1.0, 0.0], operator="<=", rhs=5.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "multiple_optimal"
    assert res.optimal_objective_value == pytest.approx(280.0)
    assert len(res.alternative_solutions) >= 2


def test_minimization_with_ge_and_equality() -> None:
    """Vérifie la méthode en deux phases sur l'exemple des boissons (p. 106-113)."""
    pb = LPProblemInput(
        optimization_type="min",
        objective_coefficients=[2.0, 3.0],
        constraints=[
            ConstraintInput(coefficients=[0.5, 0.25], operator="<=", rhs=4.0),
            ConstraintInput(coefficients=[1.0, 3.0], operator=">=", rhs=20.0),
            ConstraintInput(coefficients=[1.0, 1.0], operator="=", rhs=10.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "optimal"
    assert res.phase_transition.phase1_executed is True
    assert res.phase_transition.feasible is True
    assert res.optimal_objective_value == pytest.approx(25.0)
    assert res.decision_variables is not None
    assert res.decision_variables["x1"] == pytest.approx(5.0)
    assert res.decision_variables["x2"] == pytest.approx(5.0)


def test_unrestricted_variable_boulangerie_ii() -> None:
    """Vérifie l'exemple Boulangerie II (p. 114-116) : x1=5, x2=-5, Z*=170."""
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[30.0, -4.0],
        variable_restrictions=["non_negative", "unrestricted"],
        constraints=[
            ConstraintInput(coefficients=[5.0, -1.0], operator="<=", rhs=30.0),
            ConstraintInput(coefficients=[1.0, 0.0], operator="<=", rhs=5.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "optimal"
    assert res.optimal_objective_value == pytest.approx(170.0)
    assert res.decision_variables is not None
    assert res.decision_variables["x1"] == pytest.approx(5.0)
    assert res.decision_variables["x2"] == pytest.approx(-5.0)


def test_negative_rhs_solve() -> None:
    """Vérifie la résolution correcte avec second membre négatif."""
    pb = LPProblemInput(
        optimization_type="min",
        objective_coefficients=[1.0, 2.0],
        constraints=[
            ConstraintInput(coefficients=[-1.0, -1.0], operator="<=", rhs=-4.0),  # x1 + x2 >= 4
            ConstraintInput(coefficients=[1.0, -1.0], operator="<=", rhs=2.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "optimal"
    # min x1 + 2x2 s.t. x1+x2 >= 4, x1-x2 <= 2 => (3,1) -> 5? Wait: (4,0) violates x1-x2<=2; (3,1)->5; (2,2)->6. Wait: x1=3, x2=1 => 3+2=5; Wait what if x1=4? 4-0=4>2. Best is x1=3, x2=1 => z=5!
    assert res.optimal_objective_value == pytest.approx(5.0)
    assert res.decision_variables is not None
    assert res.decision_variables["x1"] == pytest.approx(3.0)
    assert res.decision_variables["x2"] == pytest.approx(1.0)


def test_redundant_equality_artificial_cleanup() -> None:
    """Vérifie le retrait d'une variable artificielle restée en base sur contrainte redondante."""
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[3.0, 2.0],
        constraints=[
            ConstraintInput(coefficients=[1.0, 1.0], operator="=", rhs=4.0),
            ConstraintInput(coefficients=[2.0, 2.0], operator="=", rhs=8.0),
            ConstraintInput(coefficients=[1.0, 0.0], operator="<=", rhs=3.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "optimal"
    assert res.optimal_objective_value == pytest.approx(11.0)
    assert res.decision_variables is not None
    assert res.decision_variables["x1"] == pytest.approx(3.0)
    assert res.decision_variables["x2"] == pytest.approx(1.0)


def test_infeasible_boissons_36g() -> None:
    """Vérifie l'exemple infaisable p. 109 (36g de vitamine C impossible avec 10 dl)."""
    pb = LPProblemInput(
        optimization_type="min",
        objective_coefficients=[2.0, 3.0],
        constraints=[
            ConstraintInput(coefficients=[0.5, 0.25], operator="<=", rhs=4.0),
            ConstraintInput(coefficients=[1.0, 3.0], operator=">=", rhs=36.0),
            ConstraintInput(coefficients=[1.0, 1.0], operator="=", rhs=10.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "infeasible"
    assert res.optimal_objective_value is None
    assert res.decision_variables is None


def test_unbounded_boulangerie_pdf() -> None:
    """Vérifie l'exemple non borné de la boulangerie (p. 47-48)."""
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[36.0, 30.0, -3.0, -4.0],
        constraints=[
            ConstraintInput(coefficients=[1.0, 1.0, -1.0, 0.0], operator="<=", rhs=5.0),
            ConstraintInput(coefficients=[6.0, 5.0, 0.0, -1.0], operator="<=", rhs=10.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "unbounded"
    assert res.optimal_objective_value is None


def test_beale_anti_cycling_bland() -> None:
    """Vérifie que l'exemple classique de cyclage de Beale converge sans boucler."""
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[0.75, -20.0, 0.5, -6.0],
        anti_cycling_rule="dantzig_bland",
        max_iterations=100,
        constraints=[
            ConstraintInput(coefficients=[0.25, -8.0, -1.0, 9.0], operator="<=", rhs=0.0),
            ConstraintInput(coefficients=[0.5, -12.0, -0.5, 3.0], operator="<=", rhs=0.0),
            ConstraintInput(coefficients=[0.0, 0.0, 1.0, 0.0], operator="<=", rhs=1.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "optimal"
    assert res.degeneracy_detected is True
    assert res.bland_rule_activated is True
    assert res.optimal_objective_value == pytest.approx(1.25)


def test_numerical_tolerance_epsilon() -> None:
    """Vérifie le respect de la tolérance numérique epsilon configurable."""
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[1.0, 1.0],
        epsilon=1e-6,
        constraints=[
            ConstraintInput(coefficients=[1.0, 0.0], operator="<=", rhs=2.0),
            ConstraintInput(coefficients=[0.0, 1.0], operator="<=", rhs=3.0),
        ],
    )
    res = solve_lp(pb)
    assert res.status == "optimal"
    assert res.epsilon_used == 1e-6
    assert res.optimal_objective_value == pytest.approx(5.0)
