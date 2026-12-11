"""Configuration globale de l'application Solveur Simplexe."""

from dataclasses import dataclass


@dataclass(frozen=True)
class SolverConfig:
    """Paramètres numériques et limites d'exécution du solveur."""

    default_epsilon: float = 1e-9
    min_epsilon: float = 1e-14
    max_epsilon: float = 1e-3
    default_max_iterations: int = 1000
    max_allowed_iterations: int = 10000
    max_alternative_optima: int = 10


CONFIG = SolverConfig()
