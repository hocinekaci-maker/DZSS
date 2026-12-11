"""Transformation d'un problème de programmation linéaire (P₀) vers la forme standard (P₁).

Suit strictement les conventions du document de référence (Hamam & Talbot) :
- Forme standard : min cᵀx sous contraintes Ax = b, x ≥ 0 (avec b ≥ 0).
- Maximisation convertie en minimisation par multiplication de l'objectif par -1.
- Variables non nécessairement positives (nnp) substituées par xᵢ = xᵢ⁺ - xᵢ⁻.
- Contraintes ≤ : ajout d'une variable de manque (+s).
- Contraintes ≥ : ajout d'une variable d'excès (-e) et, pour l'initialisation, d'une variable artificielle (+a).
- Contraintes = : ajout d'une variable artificielle (+a) pour la Phase I.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from app.models.schemas import (
    AuxiliaryVariableInfo,
    ConstraintOperator,
    LPProblemInput,
    NormalizationStep,
    StandardFormResponse,
    VariableMapping,
    VariableRestriction,
)


def _clean_zero(val: float, tol: float = 1e-12) -> float:
    return 0.0 if abs(val) < tol else float(val)


def format_number(val: float) -> str:
    """Formate un nombre flottant proprement pour les expressions mathématiques."""
    val = _clean_zero(val)
    if abs(val - round(val)) < 1e-9:
        return str(int(round(val)))
    return f"{val:.4g}"


def format_linear_expr(coeffs: list[float], var_names: list[str]) -> str:
    """Formate une combinaison linéaire ∑ cⱼ xⱼ."""
    terms: list[str] = []
    for coef, name in zip(coeffs, var_names):
        coef = _clean_zero(coef)
        if coef == 0.0:
            continue
        abs_c = abs(coef)
        coef_str = "" if abs(abs_c - 1.0) < 1e-9 else f"{format_number(abs_c)}"
        if not terms:
            sign = "-" if coef < 0 else ""
            terms.append(f"{sign}{coef_str}{name}")
        else:
            sign = " - " if coef < 0 else " + "
            terms.append(f"{sign}{coef_str}{name}")
    return "".join(terms) if terms else "0"


def _unique_name(base: str, used: set[str]) -> str:
    if base not in used:
        used.add(base)
        return base
    idx = 1
    while f"{base}_{idx}" in used:
        idx += 1
    candidate = f"{base}_{idx}"
    used.add(candidate)
    return candidate


@dataclass
class InternalStandardForm:
    """Structure interne matricielle prête pour le moteur Simplexe."""

    optimization_type: str
    epsilon: float
    original_var_names: list[str]
    variable_mappings: list[VariableMapping]
    # Matrices Phase II (sans variables artificielles)
    standard_var_names: list[str]
    decision_standard_var_names: list[str]
    slack_var_names: list[str]
    surplus_var_names: list[str]
    artificial_var_names: list[str]
    A: np.ndarray  # shape (m, n_std)
    b: np.ndarray  # shape (m,)
    c: np.ndarray  # shape (n_std,) -- toujours pour MINIMISATION
    # Matrices Phase I (avec variables artificielles s'il y en a)
    requires_phase_one: bool
    augmented_var_names: list[str]
    A_aug: np.ndarray  # shape (m, n_aug)
    c_phase1: np.ndarray  # shape (n_aug,)
    initial_basis_indices: list[int]  # indices dans augmented_var_names (ou standard_var_names si pas de phase I)
    response: StandardFormResponse


def build_standard_form(problem: LPProblemInput) -> InternalStandardForm:
    """Transforme un problème LPProblemInput (P₀) en forme standard (P₁) avec trace pédagogique."""
    n_orig = len(problem.objective_coefficients)
    m = len(problem.constraints)

    orig_names = (
        list(problem.variable_names)
        if problem.variable_names is not None
        else [f"x{i + 1}" for i in range(n_orig)]
    )
    restrictions: list[VariableRestriction] = (
        list(problem.variable_restrictions)
        if problem.variable_restrictions is not None
        else ["non_negative"] * n_orig
    )

    used_names: set[str] = set(orig_names)

    # 1. Expressions originales P₀
    sense_orig_str = "max" if problem.optimization_type == "max" else "min"
    orig_obj_expr = f"{sense_orig_str} z = {format_linear_expr(problem.objective_coefficients, orig_names)}"
    orig_constraints_exprs = [
        f"{format_linear_expr(c.coefficients, orig_names)} {c.operator} {format_number(c.rhs)}"
        for c in problem.constraints
    ]

    # 2. Normalisation des seconds membres négatifs (bᵢ < 0)
    norm_coeffs_list: list[list[float]] = []
    norm_ops: list[ConstraintOperator] = []
    norm_rhs: list[float] = []
    normalization_steps: list[NormalizationStep] = []

    flip_op: dict[ConstraintOperator, ConstraintOperator] = {
        "<=": ">=",
        ">=": "<=",
        "=": "=",
    }

    for idx, c in enumerate(problem.constraints):
        coeffs = [_clean_zero(v) for v in c.coefficients]
        op = c.operator
        rhs = _clean_zero(c.rhs)
        if rhs < 0.0:
            new_coeffs = [_clean_zero(-v) for v in coeffs]
            new_op = flip_op[op]
            new_rhs = _clean_zero(-rhs)
            normalization_steps.append(
                NormalizationStep(
                    constraint_index=idx + 1,
                    original_expression=f"{format_linear_expr(coeffs, orig_names)} {op} {format_number(rhs)}",
                    normalized_expression=f"{format_linear_expr(new_coeffs, orig_names)} {new_op} {format_number(new_rhs)}",
                    reason=(
                        f"Second membre négatif (b{idx + 1} = {format_number(rhs)} < 0) : "
                        f"multiplication de la contrainte par -1"
                        + (" et inversion du sens de l'inégalité." if op != "=" else ".")
                    ),
                )
            )
            norm_coeffs_list.append(new_coeffs)
            norm_ops.append(new_op)
            norm_rhs.append(new_rhs)
        else:
            norm_coeffs_list.append(coeffs)
            norm_ops.append(op)
            norm_rhs.append(rhs)

    # 3. Traitement des variables non nécessairement positives (nnp)
    # et conversion de l'objectif en minimisation
    obj_sign = -1.0 if problem.optimization_type == "max" else 1.0
    if problem.optimization_type == "max":
        obj_note = (
            "Conformément à la forme standard P₁ (minimisation), la fonction objectif de maximisation "
            "est multipliée par -1 : min z' = -z = "
            + format_linear_expr([-v for v in problem.objective_coefficients], orig_names)
            + "."
        )
    else:
        obj_note = "La fonction objectif est déjà exprimée sous forme de minimisation."

    unrestricted_substitutions: list[VariableMapping] = []
    decision_std_names: list[str] = []
    decision_cols: list[list[float]] = []
    decision_costs: list[float] = []

    for j in range(n_orig):
        name = orig_names[j]
        restr = restrictions[j]
        c_val = _clean_zero(obj_sign * problem.objective_coefficients[j])
        col = [norm_coeffs_list[i][j] for i in range(m)]

        if restr == "non_negative":
            decision_std_names.append(name)
            decision_cols.append(col)
            decision_costs.append(c_val)
            unrestricted_substitutions.append(
                VariableMapping(
                    original_name=name,
                    restriction="non_negative",
                    standard_names=[name],
                    expression=f"{name} ≥ 0",
                )
            )
        else:
            plus_name = _unique_name(f"{name}+", used_names)
            minus_name = _unique_name(f"{name}-", used_names)
            decision_std_names.extend([plus_name, minus_name])
            decision_cols.append(col)
            decision_cols.append([_clean_zero(-v) for v in col])
            decision_costs.append(c_val)
            decision_costs.append(_clean_zero(-c_val))
            unrestricted_substitutions.append(
                VariableMapping(
                    original_name=name,
                    restriction="unrestricted",
                    standard_names=[plus_name, minus_name],
                    expression=f"{name} = {plus_name} - {minus_name}, avec {plus_name} ≥ 0, {minus_name} ≥ 0",
                )
            )

    # 4. Ajout des variables de manque (+s), d'excès (-e) et artificielles (+a)
    slack_infos: list[AuxiliaryVariableInfo] = []
    surplus_infos: list[AuxiliaryVariableInfo] = []
    artificial_infos: list[AuxiliaryVariableInfo] = []

    slack_names: list[str] = []
    slack_cols: list[list[float]] = []
    surplus_names: list[str] = []
    surplus_cols: list[list[float]] = []
    artificial_names: list[str] = []
    artificial_cols: list[list[float]] = []

    # Pour suivre quelle variable forme la base initiale à chaque ligne i
    row_initial_basis_name: list[str] = [""] * m

    slack_counter = 1
    surplus_counter = 1
    artificial_counter = 1

    for i in range(m):
        op = norm_ops[i]
        unit_col = [1.0 if r == i else 0.0 for r in range(m)]
        neg_unit_col = [-1.0 if r == i else 0.0 for r in range(m)]

        if op == "<=":
            s_name = _unique_name(f"s{slack_counter}", used_names)
            slack_counter += 1
            slack_names.append(s_name)
            slack_cols.append(unit_col)
            row_initial_basis_name[i] = s_name
            slack_infos.append(
                AuxiliaryVariableInfo(
                    name=s_name,
                    kind="slack",
                    kind_label_fr="Variable de manque (écart ≤)",
                    constraint_index=i + 1,
                    coefficient=1.0,
                    description=(
                        f"Ajout de +{s_name} ≥ 0 à la contrainte {i + 1} (type ≤) pour obtenir une égalité "
                        f"et fournir une variable de base initiale."
                    ),
                )
            )
        elif op == ">=":
            e_name = _unique_name(f"e{surplus_counter}", used_names)
            surplus_counter += 1
            surplus_names.append(e_name)
            surplus_cols.append(neg_unit_col)
            surplus_infos.append(
                AuxiliaryVariableInfo(
                    name=e_name,
                    kind="surplus",
                    kind_label_fr="Variable d'excès (écart ≥)",
                    constraint_index=i + 1,
                    coefficient=-1.0,
                    description=(
                        f"Ajout de -{e_name} (avec {e_name} ≥ 0) à la contrainte {i + 1} (type ≥) "
                        f"pour obtenir une égalité."
                    ),
                )
            )

            a_name = _unique_name(f"a{artificial_counter}", used_names)
            artificial_counter += 1
            artificial_names.append(a_name)
            artificial_cols.append(unit_col)
            row_initial_basis_name[i] = a_name
            artificial_infos.append(
                AuxiliaryVariableInfo(
                    name=a_name,
                    kind="artificial",
                    kind_label_fr="Variable artificielle (Phase I)",
                    constraint_index=i + 1,
                    coefficient=1.0,
                    description=(
                        f"Ajout de +{a_name} ≥ 0 à la contrainte {i + 1} car la variable d'excès (-{e_name}) "
                        f"ne forme pas une base réalisable triviale."
                    ),
                )
            )
        else:  # "="
            a_name = _unique_name(f"a{artificial_counter}", used_names)
            artificial_counter += 1
            artificial_names.append(a_name)
            artificial_cols.append(unit_col)
            row_initial_basis_name[i] = a_name
            artificial_infos.append(
                AuxiliaryVariableInfo(
                    name=a_name,
                    kind="artificial",
                    kind_label_fr="Variable artificielle (Phase I)",
                    constraint_index=i + 1,
                    coefficient=1.0,
                    description=(
                        f"Ajout de +{a_name} ≥ 0 à la contrainte d'égalité {i + 1} en l'absence "
                        f"de variable d'écart naturelle pour la base initiale."
                    ),
                )
            )

    # 5. Assemblage des matrices A, b, c (forme standard P₁ sans artificielles)
    standard_var_names = decision_std_names + slack_names + surplus_names
    all_std_cols = decision_cols + slack_cols + surplus_cols
    c_std = decision_costs + [0.0] * (len(slack_names) + len(surplus_names))

    # Construction de A (m x n_std)
    A_std = np.array([[col[i] for col in all_std_cols] for i in range(m)], dtype=np.float64)
    b_vec = np.array(norm_rhs, dtype=np.float64)
    c_vec = np.array(c_std, dtype=np.float64)

    # 6. Assemblage augmenté (avec variables artificielles si nécessaires)
    requires_phase_one = len(artificial_names) > 0
    if requires_phase_one:
        aug_var_names = standard_var_names + artificial_names
        all_aug_cols = all_std_cols + artificial_cols
        A_aug = np.array([[col[i] for col in all_aug_cols] for i in range(m)], dtype=np.float64)
        c_phase1 = np.array(
            [0.0] * len(standard_var_names) + [1.0] * len(artificial_names),
            dtype=np.float64,
        )
        phase1_obj_expr = f"min z_aux = {format_linear_expr(c_phase1.tolist(), aug_var_names)}"
        name_to_idx = {name: idx for idx, name in enumerate(aug_var_names)}
    else:
        aug_var_names = list(standard_var_names)
        A_aug = A_std.copy()
        c_phase1 = None
        phase1_obj_expr = None
        name_to_idx = {name: idx for idx, name in enumerate(standard_var_names)}

    initial_basis_indices = [name_to_idx[name] for name in row_initial_basis_name]

    # 7. Chaînes lisibles de la forme standard P₁
    std_obj_expr = f"min z = {format_linear_expr(c_vec.tolist(), standard_var_names)}"
    std_constraints_exprs = [
        f"{format_linear_expr(A_std[i].tolist(), standard_var_names)} = {format_number(float(b_vec[i]))}"
        for i in range(m)
    ]
    non_neg_expr = ", ".join(standard_var_names) + " ≥ 0"

    response = StandardFormResponse(
        original_objective_expression=orig_obj_expr,
        original_constraints_expressions=orig_constraints_exprs,
        objective_transformation_note=obj_note,
        normalization_steps=normalization_steps,
        unrestricted_substitutions=unrestricted_substitutions,
        slack_variables=slack_infos,
        surplus_variables=surplus_infos,
        artificial_variables=artificial_infos,
        requires_phase_one=requires_phase_one,
        phase1_objective_expression=phase1_obj_expr,
        standard_objective_expression=std_obj_expr,
        standard_constraints_expressions=std_constraints_exprs,
        non_negativity_expression=non_neg_expr,
        standard_variable_names=standard_var_names,
        decision_standard_variable_names=decision_std_names,
        matrix_A=[[float(x) for x in row] for row in A_std],
        vector_b=[float(x) for x in b_vec],
        vector_c=[float(x) for x in c_vec],
        augmented_variable_names=aug_var_names,
        matrix_A_augmented=[[float(x) for x in row] for row in A_aug],
        vector_c_phase1=[float(x) for x in c_phase1] if c_phase1 is not None else None,
        initial_basis_names=row_initial_basis_name,
    )

    return InternalStandardForm(
        optimization_type=problem.optimization_type,
        epsilon=problem.epsilon,
        original_var_names=orig_names,
        variable_mappings=unrestricted_substitutions,
        standard_var_names=standard_var_names,
        decision_standard_var_names=decision_std_names,
        slack_var_names=slack_names,
        surplus_var_names=surplus_names,
        artificial_var_names=artificial_names,
        A=A_std,
        b=b_vec,
        c=c_vec,
        requires_phase_one=requires_phase_one,
        augmented_var_names=aug_var_names,
        A_aug=A_aug,
        c_phase1=c_phase1 if c_phase1 is not None else np.zeros(len(standard_var_names), dtype=np.float64),
        initial_basis_indices=initial_basis_indices,
        response=response,
    )
