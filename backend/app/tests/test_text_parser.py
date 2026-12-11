"""Tests unitaires et API pour l'analyseur Texte -> Simplexe."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app
from app.services.text_parser import parse_linear_problem_text
from app.simplex.simplex_solver import solve_lp


def test_parse_equations_max_and_solve() -> None:
    text = """
    Max Z = 4x1 + 3x2
    s.c.
    x1 + x2 <= 40
    2x1 + x2 <= 60
    x1, x2 >= 0
    """
    res = parse_linear_problem_text(text)
    assert res.detected_mode == "equations"
    assert res.problem.optimization_type == "max"
    assert res.problem.variable_names == ["x1", "x2"]
    assert res.problem.objective_coefficients == [4.0, 3.0]
    assert len(res.problem.constraints) == 2

    solved = solve_lp(res.problem)
    assert solved.status == "optimal"
    assert abs((solved.optimal_objective_value or 0.0) - 140.0) < 1e-6


def test_parse_equations_min_unicode_fractions_and_unrestricted() -> None:
    text = """
    Minimiser f = 2a - (3/2)b + c
    sous contraintes :
    C1: a + 2b - c ≥ 4
    C2: 0,5a + b ≤ 10
    b libre
    a, c >= 0
    """
    res = parse_linear_problem_text(text)
    assert res.detected_mode == "equations"
    assert res.problem.optimization_type == "min"
    assert res.problem.variable_names == ["a", "b", "c"]
    assert res.problem.objective_coefficients == [2.0, -1.5, 1.0]
    assert res.problem.variable_restrictions == ["non_negative", "unrestricted", "non_negative"]
    assert res.problem.constraints[0].operator == ">="
    assert res.problem.constraints[0].name == "C1"
    assert res.problem.constraints[1].operator == "<="


def test_parse_natural_language_french_workshop_and_solve() -> None:
    text = (
        "Un atelier fabrique des tables et des chaises. "
        "Chaque table rapporte 40 euros et chaque chaise rapporte 30 euros. "
        "Une table nécessite 2h de coupe et 1h d'assemblage. "
        "Une chaise nécessite 1h de coupe et 1h d'assemblage. "
        "On dispose de 40h de coupe et 30h d'assemblage."
    )
    res = parse_linear_problem_text(text)
    assert res.detected_mode == "natural_language"
    assert res.problem.optimization_type == "max"
    assert res.problem.variable_names == ["table", "chaise"]
    assert res.problem.objective_coefficients == [40.0, 30.0]
    assert len(res.problem.constraints) == 2

    solved = solve_lp(res.problem)
    assert solved.status == "optimal"
    assert abs((solved.optimal_objective_value or 0.0) - 1000.0) < 1e-6


def test_parse_text_api_endpoint_requires_auth_and_works() -> None:
    client = TestClient(app)

    unauth = client.post("/api/parse-text", json={"text": "Max Z = 3x1 + 5x2\nx1 <= 4\nx2 <= 6"})
    assert unauth.status_code == 401

    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Parser Tester", "email": "parser@example.com", "password": "Password123!"},
    )
    if reg.status_code in (200, 201):
        token = reg.json()["access_token"]
    else:
        login = client.post(
            "/api/auth/login",
            json={"email": "parser@example.com", "password": "Password123!"},
        )
        token = login.json()["access_token"]

    ok = client.post(
        "/api/parse-text",
        headers={"Authorization": f"Bearer {token}"},
        json={"text": "Max Z = 3x1 + 5x2\nx1 <= 4\n2x2 <= 12\n3x1 + 2x2 <= 18"},
    )
    assert ok.status_code == 200
    data = ok.json()
    assert data["detected_mode"] == "equations"
    assert data["problem"]["objective_coefficients"] == [3.0, 5.0]
    assert len(data["problem"]["constraints"]) == 3


def test_parse_and_solve_100x50_parametric_problem_1() -> None:
    text = """
    Une entreprise industrielle souhaite maximiser son bénéfice en produisant 100 produits différents.
    Le problème de programmation linéaire comporte exactement 100 variables de décision et 50 contraintes.
    1. VARIABLES
    X1, X2, X3, ..., X100.
    2. FONCTION OBJECTIF
    Maximiser :
    Z = X1 + 2X2 + 3X3 + 4X4 + ... + 99X99 + 100X100.
    3. LES 50 CONTRAINTES
    Pour chaque j allant de 1 à 50, construire :
    X1 + X2 + ... + X100 + Xj + X(j+50) <= 100 + j.
    Cela signifie que :
    - Xj possède un coefficient égal à 2.
    - X(j+50) possède un coefficient égal à 2.
    - Toutes les autres variables possèdent un coefficient égal à 1.
    4. CONDITIONS
    X1, X2, ..., X100 >= 0.
    """
    res = parse_linear_problem_text(text)
    assert len(res.problem.objective_coefficients) == 100
    assert len(res.problem.constraints) == 50
    assert res.problem.objective_coefficients[0] == 1.0
    assert res.problem.objective_coefficients[99] == 100.0
    assert res.problem.constraints[0].coefficients[0] == 2.0
    assert res.problem.constraints[0].coefficients[50] == 2.0
    assert res.problem.constraints[0].coefficients[1] == 1.0
    assert res.problem.constraints[0].rhs == 101.0

    solved = solve_lp(res.problem)
    assert solved.status == "optimal"
    assert abs((solved.optimal_objective_value or 0.0) - 10044.0) < 1e-6


def test_parse_and_solve_100x50_parametric_problem_2() -> None:
    text = """
    Une entreprise industrielle fabrique 100 produits différents et utilise 50 ressources limitées.
    Le problème comporte exactement 100 variables :
    X1, X2, X3, ..., X100.
    Maximiser :
    Z = P1X1 + P2X2 + ... + P100X100
    Pi = 20 + ((7 × i) MOD 31)
    Pour i = 1, 2, ..., 100.
    Le problème comporte exactement 50 contraintes de ressources.
    A(j,i) = 1 + ((3i + 5j + i×j) MOD 9)
    Bj = 100 + 3j
    Pour j = 1, 2, ..., 50.
    A(j,1)X1 + A(j,2)X2 + ... + A(j,100)X100 ≤ Bj.
    """
    res = parse_linear_problem_text(text)
    assert len(res.problem.objective_coefficients) == 100
    assert len(res.problem.constraints) == 50
    assert res.problem.objective_coefficients[0] == 27.0
    assert res.problem.constraints[0].coefficients[0] == 1.0
    assert res.problem.constraints[0].rhs == 103.0

    solved = solve_lp(res.problem)
    assert solved.status == "optimal"
    assert abs((solved.optimal_objective_value or 0.0) - 1306.25) < 1e-6
