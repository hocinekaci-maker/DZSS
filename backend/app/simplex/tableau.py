"""Gestion du tableau du simplexe et calcul algébrique (B, B⁻¹, b̄, c̄)."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass
class SimplexTableau:
    """Représentation complète d'un état du tableau du simplexe.

    Maintient à la fois :
    - la matrice de contraintes transformée M = B⁻¹ A et le second membre b̄ = B⁻¹ b ;
    - la ligne des coûts réduits c̄ᵀ = cᵀ - c_bᵀ B⁻¹ A ;
    - la valeur courante de la fonction objectif z = c_bᵀ b̄ (en minimisation).
    """

    A_orig: np.ndarray  # (m, n)
    b_orig: np.ndarray  # (m,)
    c_orig: np.ndarray  # (n,)
    var_names: list[str]
    basis: list[int]  # longueur m, indices des variables de base dans l'ordre des lignes
    constraints_matrix: np.ndarray  # M = B⁻¹ A, shape (m, n)
    rhs: np.ndarray  # b̄ = B⁻¹ b, shape (m,)
    reduced_costs: np.ndarray  # c̄ᵀ, shape (n,)
    objective_value: float  # z = c_bᵀ b̄
    epsilon: float = 1e-9

    @classmethod
    def from_basis(
        cls,
        A: np.ndarray,
        b: np.ndarray,
        c: np.ndarray,
        var_names: list[str],
        basis: list[int],
        epsilon: float = 1e-9,
    ) -> "SimplexTableau":
        """Construit un tableau cohérent à partir de (A, b, c) et d'une base B."""
        m, n = A.shape
        if len(basis) != m:
            raise ValueError(f"La base doit contenir {m} indices, reçu {len(basis)}.")

        B = A[:, basis]
        # Si B est déjà l'identité, B⁻¹ = I directement ; sinon résolution linéaire exacte
        if np.allclose(B, np.eye(m), atol=1e-12):
            M = A.copy().astype(np.float64)
            b_bar = b.copy().astype(np.float64)
        else:
            B_inv = np.linalg.inv(B)
            M = B_inv @ A
            b_bar = B_inv @ b

        c_b = c[basis]
        reduced_costs = c - c_b @ M
        # Forcer à 0 les coûts réduits des variables de base (stabilité numérique)
        for col_idx in basis:
            reduced_costs[col_idx] = 0.0

        z_val = float(c_b @ b_bar)
        return cls(
            A_orig=A.copy(),
            b_orig=b.copy(),
            c_orig=c.copy(),
            var_names=list(var_names),
            basis=list(basis),
            constraints_matrix=M,
            rhs=b_bar,
            reduced_costs=reduced_costs,
            objective_value=z_val,
            epsilon=epsilon,
        )

    @property
    def num_rows(self) -> int:
        return self.constraints_matrix.shape[0]

    @property
    def num_vars(self) -> int:
        return self.constraints_matrix.shape[1]

    def non_basic_indices(self) -> list[int]:
        basic_set = set(self.basis)
        return [j for j in range(self.num_vars) if j not in basic_set]

    def is_degenerate(self) -> bool:
        return bool(np.any(self.rhs <= self.epsilon))

    def to_matrix_list(self) -> list[list[float]]:
        """Retourne le tableau complet sous forme de liste 2D :
        Lignes 0..m-1 : [M | b̄]
        Dernière ligne : [c̄ᵀ | z]
        """
        m, n = self.constraints_matrix.shape
        rows: list[list[float]] = []
        for i in range(m):
            row = [float(self._snap(self.constraints_matrix[i, j])) for j in range(n)]
            row.append(float(self._snap(self.rhs[i])))
            rows.append(row)
        obj_row = [float(self._snap(self.reduced_costs[j])) for j in range(n)]
        obj_row.append(float(self._snap(self.objective_value)))
        rows.append(obj_row)
        return rows

    def basic_solution_dict(self) -> dict[str, float]:
        return {
            self.var_names[col_idx]: float(self._snap(self.rhs[row_idx]))
            for row_idx, col_idx in enumerate(self.basis)
        }

    def full_solution_dict(self) -> dict[str, float]:
        sol = {name: 0.0 for name in self.var_names}
        for row_idx, col_idx in enumerate(self.basis):
            sol[self.var_names[col_idx]] = float(self._snap(self.rhs[row_idx]))
        return sol

    def reduced_costs_dict(self) -> dict[str, float]:
        return {
            self.var_names[j]: float(self._snap(self.reduced_costs[j]))
            for j in range(self.num_vars)
        }

    def _snap(self, val: float) -> float:
        return 0.0 if abs(val) < 1e-12 else float(val)
