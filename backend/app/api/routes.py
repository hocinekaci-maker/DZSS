"""Endpoints REST pour la transformation, la résolution simplexe et l'analyse graphique."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from app.api.auth import UserProfile, get_current_user

from app.models.schemas import (
    ExampleProblem,
    GraphicalResponse,
    LPProblemInput,
    ParseTextRequest,
    ParseTextResponse,
    SimplexResultResponse,
    StandardFormResponse,
)
from app.services.examples import get_all_examples
from app.services.graphical import compute_graphical_solution
from app.services.text_parser import parse_linear_problem_text
from app.simplex.simplex_solver import compute_standard_form, solve_lp

router = APIRouter(prefix="/api", tags=["Simplexe"])


@router.get("/health")
def health_check() -> dict[str, str]:
    """Vérifie que le serveur backend fonctionne."""
    return {"status": "ok", "service": "simplex-solver"}


@router.get("/examples", response_model=list[ExampleProblem])
def list_examples() -> list[ExampleProblem]:
    """Retourne la liste des problèmes prédéfinis et vérifiés."""
    return get_all_examples()


@router.post("/standard-form", response_model=StandardFormResponse)
def get_standard_form(
    problem: LPProblemInput,
    _user: UserProfile = Depends(get_current_user),
) -> StandardFormResponse:
    """Transforme le problème formulé (P₀) en forme standard (P₁) étape par étape."""
    try:
        return compute_standard_form(problem)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/solve", response_model=SimplexResultResponse)
def solve_problem(
    problem: LPProblemInput,
    _user: UserProfile = Depends(get_current_user),
) -> SimplexResultResponse:
    """Résout le problème de programmation linéaire via l'algorithme du simplexe en deux phases."""
    try:
        return solve_lp(problem)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/graphical", response_model=GraphicalResponse)
def solve_graphical(
    problem: LPProblemInput,
    _user: UserProfile = Depends(get_current_user),
) -> GraphicalResponse:
    """Calcule la représentation graphique 2D et la région réalisable exacte."""
    try:
        return compute_graphical_solution(problem)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/parse-text", response_model=ParseTextResponse)
def parse_text_problem(
    payload: ParseTextRequest,
    _user: UserProfile = Depends(get_current_user),
) -> ParseTextResponse:
    """Convertit un problème linéaire en texte (équations ou énoncé) en formulation structurée."""
    try:
        return parse_linear_problem_text(payload.text)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
