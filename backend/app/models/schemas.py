"""Schémas Pydantic pour la formulation, la forme standard, le simplexe et l'analyse graphique."""

from __future__ import annotations

import math
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.config import CONFIG

OptimizationType = Literal["max", "min"]
ConstraintOperator = Literal["<=", ">=", "="]
VariableRestriction = Literal["non_negative", "unrestricted"]
AntiCyclingRule = Literal["dantzig_bland", "bland", "dantzig"]
SolverStatus = Literal[
    "optimal",
    "multiple_optimal",
    "infeasible",
    "unbounded",
    "iteration_limit",
    "numerical_error",
]


def _check_finite_list(values: list[float], field_name: str) -> list[float]:
    for idx, val in enumerate(values):
        if not math.isfinite(val):
            raise ValueError(f"La valeur à l'indice {idx} de '{field_name}' doit être un nombre fini.")
    return values


class ConstraintInput(BaseModel):
    """Représentation d'une contrainte linéaire aᵀx (≤ | ≥ | =) b."""

    coefficients: list[float] = Field(..., min_length=1)
    operator: ConstraintOperator
    rhs: float
    name: str | None = None

    @field_validator("coefficients")
    @classmethod
    def validate_coefficients(cls, v: list[float]) -> list[float]:
        return _check_finite_list(v, "coefficients")

    @field_validator("rhs")
    @classmethod
    def validate_rhs(cls, v: float) -> float:
        if not math.isfinite(v):
            raise ValueError("Le second membre (b) doit être un nombre fini.")
        return v


class LPProblemInput(BaseModel):
    """Formulation complète d'un problème de programmation linéaire (forme initiale P₀)."""

    optimization_type: OptimizationType
    objective_coefficients: list[float] = Field(..., min_length=1, max_length=1000)
    constraints: list[ConstraintInput] = Field(..., min_length=1)
    variable_restrictions: list[VariableRestriction] | None = None
    variable_names: list[str] | None = None
    epsilon: float = Field(default=CONFIG.default_epsilon, ge=CONFIG.min_epsilon, le=CONFIG.max_epsilon)
    max_iterations: int = Field(default=CONFIG.default_max_iterations, ge=1, le=CONFIG.max_allowed_iterations)
    anti_cycling_rule: AntiCyclingRule = "dantzig_bland"

    @field_validator("objective_coefficients")
    @classmethod
    def validate_objective(cls, v: list[float]) -> list[float]:
        return _check_finite_list(v, "objective_coefficients")

    @model_validator(mode="after")
    def validate_dimensions(self) -> "LPProblemInput":
        n_vars = len(self.objective_coefficients)
        for i, c in enumerate(self.constraints):
            if len(c.coefficients) != n_vars:
                raise ValueError(
                    f"La contrainte {i + 1} possède {len(c.coefficients)} coefficient(s), "
                    f"mais la fonction objectif définit {n_vars} variable(s)."
                )
        if self.variable_restrictions is not None and len(self.variable_restrictions) != n_vars:
            raise ValueError(
                f"variable_restrictions doit contenir exactement {n_vars} élément(s)."
            )
        if self.variable_names is not None:
            if len(self.variable_names) != n_vars:
                raise ValueError(f"variable_names doit contenir exactement {n_vars} nom(s).")
            cleaned = [name.strip() for name in self.variable_names]
            if any(not name for name in cleaned):
                raise ValueError("Les noms de variables ne peuvent pas être vides.")
            if len(set(cleaned)) != len(cleaned):
                raise ValueError("Les noms de variables doivent être distincts.")
            self.variable_names = cleaned
        return self


class VariableMapping(BaseModel):
    """Correspondance entre une variable initiale et ses variables en forme standard."""

    original_name: str
    restriction: VariableRestriction
    standard_names: list[str]
    expression: str


class AuxiliaryVariableInfo(BaseModel):
    """Information sur une variable ajoutée lors du passage à la forme standard."""

    name: str
    kind: Literal["slack", "surplus", "artificial"]
    kind_label_fr: str
    constraint_index: int
    coefficient: float
    description: str


class NormalizationStep(BaseModel):
    """Étape de normalisation d'une contrainte avec second membre négatif."""

    constraint_index: int
    original_expression: str
    normalized_expression: str
    reason: str


class StandardFormResponse(BaseModel):
    """Description complète et pédagogique du passage P₀ → P₁."""

    original_objective_expression: str
    original_constraints_expressions: list[str]
    objective_transformation_note: str
    normalization_steps: list[NormalizationStep]
    unrestricted_substitutions: list[VariableMapping]
    slack_variables: list[AuxiliaryVariableInfo]
    surplus_variables: list[AuxiliaryVariableInfo]
    artificial_variables: list[AuxiliaryVariableInfo]
    requires_phase_one: bool
    phase1_objective_expression: str | None = None
    standard_objective_expression: str
    standard_constraints_expressions: list[str]
    non_negativity_expression: str
    standard_variable_names: list[str]
    decision_standard_variable_names: list[str]
    matrix_A: list[list[float]]
    vector_b: list[float]
    vector_c: list[float]
    augmented_variable_names: list[str]
    matrix_A_augmented: list[list[float]]
    vector_c_phase1: list[float] | None = None
    initial_basis_names: list[str]


class IterationStep(BaseModel):
    """État complet d'une itération de l'algorithme du simplexe (Phase I ou Phase II)."""

    iteration: int
    phase: Literal[1, 2]
    phase_iteration: int
    tableau: list[list[float]]
    variable_names: list[str]
    basic_variables: list[str]
    non_basic_variables: list[str]
    basic_solution: dict[str, float]
    full_solution: dict[str, float]
    reduced_costs: dict[str, float]
    objective_value: float
    original_objective_value: float | None = None
    entering_variable: str | None = None
    entering_col_index: int | None = None
    leaving_variable: str | None = None
    leaving_row_index: int | None = None
    pivot_element: float | None = None
    pivot_column: list[float] | None = None
    ratios: list[float | None] | None = None
    rule_used: str
    is_degenerate: bool
    status_at_step: str
    explanation: str


class PhaseTransitionInfo(BaseModel):
    """Détails de la transition entre Phase I et Phase II."""

    phase1_executed: bool
    phase1_optimal_value: float | None = None
    feasible: bool
    artificial_variables_in_final_basis: list[str] = Field(default_factory=list)
    cleanup_actions: list[str] = Field(default_factory=list)
    initial_phase2_basis: list[str] = Field(default_factory=list)
    summary: str


class AlternativeSolution(BaseModel):
    """Solution extrême alternative détectée en cas d'optimum multiple."""

    decision_variables: dict[str, float]
    all_standard_variables: dict[str, float]
    basis: list[str]
    objective_value: float


class SimplexResultResponse(BaseModel):
    """Résultat complet de la résolution par la méthode du simplexe."""

    status: SolverStatus
    status_label_fr: str
    status_explanation_fr: str
    optimization_type: OptimizationType
    optimal_objective_value: float | None = None
    standard_objective_value: float | None = None
    decision_variables: dict[str, float] | None = None
    slack_and_surplus_values: dict[str, float] | None = None
    final_basis: list[str] | None = None
    final_tableau: list[list[float]] | None = None
    final_variable_names: list[str] | None = None
    total_iterations: int
    phase1_iterations: int
    phase2_iterations: int
    execution_time_ms: float
    epsilon_used: float
    degeneracy_detected: bool
    bland_rule_activated: bool
    alternative_solutions: list[AlternativeSolution] = Field(default_factory=list)
    standard_form: StandardFormResponse
    phase_transition: PhaseTransitionInfo
    iterations: list[IterationStep]


class Point2D(BaseModel):
    """Point du plan (x₁, x₂)."""

    x1: float
    x2: float
    label: str | None = None
    objective_value: float | None = None
    is_optimal: bool = False


class ConstraintLine2D(BaseModel):
    """Segment de droite représentant une contrainte dans la fenêtre graphique."""

    name: str
    expression: str
    operator: ConstraintOperator
    a1: float
    a2: float
    b: float
    x1_coords: list[float]
    x2_coords: list[float]
    feasible_side_point: Point2D | None = None
    forbidden_side_segments: list[list[float]] = Field(default_factory=list)


class ObjectiveLine2D(BaseModel):
    """Droite d'iso-valeur de la fonction objectif c₁x₁ + c₂x₂ = z."""

    z_value: float
    x1_coords: list[float]
    x2_coords: list[float]
    label: str


class GraphicalResponse(BaseModel):
    """Données mathématiques et géométriques complètes pour le solveur graphique 2D."""

    available: bool
    unavailable_reason: str | None = None
    status: str
    status_label_fr: str
    optimization_type: OptimizationType
    x_range: list[float]
    y_range: list[float]
    variable_names: list[str]
    non_negative: list[bool]
    is_feasible: bool
    is_bounded: bool
    feasible_dimension: Literal["empty", "point", "segment", "polygon"]
    feasible_polygon_vertices: list[Point2D]
    extreme_vertices: list[Point2D]
    optimal_vertices: list[Point2D]
    optimal_objective_value: float | None = None
    constraint_lines: list[ConstraintLine2D]
    non_negativity_lines: list[ConstraintLine2D]
    objective_coefficients: list[float]
    optimal_level_line: ObjectiveLine2D | None = None
    sample_level_lines: list[ObjectiveLine2D] = Field(default_factory=list)
    z_slider_min: float
    z_slider_max: float
    z_slider_default: float
    gradient_vector: list[float]
    explanation_fr: str


class ExampleProblem(BaseModel):
    """Problème prédéfini prêt à être chargé dans l'éditeur."""

    id: str
    title: str
    category: str
    description: str
    expected_status: SolverStatus
    expected_summary: str
    problem: LPProblemInput


class ParseTextRequest(BaseModel):
    """Requête de conversion d'un problème linéaire textuel en formulation structurée."""

    text: str = Field(..., min_length=5, max_length=25000)


class ParseTextResponse(BaseModel):
    """Résultat de l'analyse textuelle : modèle structuré, mode détecté et résumé."""

    problem: LPProblemInput
    detected_mode: Literal["equations", "natural_language"]
    summary_fr: str
    warnings: list[str] = Field(default_factory=list)
