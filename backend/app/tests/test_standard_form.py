"""Tests unitaires pour la mise sous forme standard P₀ → P₁."""

from __future__ import annotations

import numpy as np

from app.models.schemas import ConstraintInput, LPProblemInput
from app.simplex.standard_form import build_standard_form


def test_maximization_converted_to_minimization_with_slack() -> None:
    """Vérifie max -> min (-c) et ajout des variables de manque (+s)."""
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[4.0, 3.0],
        constraints=[
            ConstraintInput(coefficients=[1.0, 1.0], operator="<=", rhs=40.0),
            ConstraintInput(coefficients=[2.0, 1.0], operator="<=", rhs=60.0),
        ],
    )
    std = build_standard_form(pb)
    assert not std.requires_phase_one
    assert std.standard_var_names == ["x1", "x2", "s1", "s2"]
    assert np.allclose(std.c, [-4.0, -3.0, 0.0, 0.0])
    assert np.allclose(std.b, [40.0, 60.0])
    assert np.allclose(
        std.A,
        [
            [1.0, 1.0, 1.0, 0.0],
            [2.0, 1.0, 0.0, 1.0],
        ],
    )


def test_negative_rhs_normalization_and_operators() -> None:
    """Vérifie la normalisation de b < 0 et le retournement des inégalités."""
    pb = LPProblemInput(
        optimization_type="min",
        objective_coefficients=[2.0, 5.0],
        constraints=[
            ConstraintInput(coefficients=[-1.0, -2.0], operator="<=", rhs=-6.0),
            ConstraintInput(coefficients=[-3.0, 1.0], operator=">=", rhs=-4.0),
            ConstraintInput(coefficients=[1.0, -1.0], operator="=", rhs=-2.0),
        ],
    )
    std = build_standard_form(pb)
    assert len(std.response.normalization_steps) == 3
    # -1x1 -2x2 <= -6  =>  1x1 + 2x2 >= 6  (surplus -e1 + artificielle +a1)
    # -3x1 +1x2 >= -4  =>  3x1 - 1x2 <= 4  (manque +s1)
    #  1x1 -1x2 = -2   => -1x1 + 1x2 = 2   (artificielle +a2)
    assert np.allclose(std.b, [6.0, 4.0, 2.0])
    assert std.requires_phase_one
    assert len(std.slack_var_names) == 1
    assert len(std.surplus_var_names) == 1
    assert len(std.artificial_var_names) == 2


def test_unrestricted_variable_substitution() -> None:
    """Vérifie la décomposition x = x⁺ - x⁻ (PDF p. 113-115, Boulangerie II)."""
    pb = LPProblemInput(
        optimization_type="max",
        objective_coefficients=[30.0, -4.0],
        variable_restrictions=["non_negative", "unrestricted"],
        constraints=[
            ConstraintInput(coefficients=[5.0, -1.0], operator="<=", rhs=30.0),
            ConstraintInput(coefficients=[1.0, 0.0], operator="<=", rhs=5.0),
        ],
    )
    std = build_standard_form(pb)
    assert std.decision_standard_var_names == ["x1", "x2+", "x2-"]
    # min z = -30 x1 + 4 x2+ - 4 x2-
    assert np.allclose(std.c[:3], [-30.0, 4.0, -4.0])
    # 5 x1 - x2+ + x2- + s1 = 30
    assert np.allclose(std.A[0], [5.0, -1.0, 1.0, 1.0, 0.0])
