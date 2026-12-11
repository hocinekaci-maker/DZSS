"""Tests des endpoints FastAPI, authentification et validation de tous les exemples prédéfinis."""

from __future__ import annotations

import uuid

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.examples import get_all_examples
from app.services.graphical import compute_graphical_solution
from app.simplex.simplex_solver import solve_lp

client = TestClient(app)


def _get_auth_headers() -> dict[str, str]:
    email = f"test_{uuid.uuid4().hex[:8]}@simplexlab.edu"
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Étudiant Test",
            "email": email,
            "password": "password123",
        },
    )
    assert reg.status_code == 200
    token = reg.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


AUTH_HEADERS = _get_auth_headers()


def test_health_and_examples_endpoint() -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"

    ex_resp = client.get("/api/examples")
    assert ex_resp.status_code == 200
    data = ex_resp.json()
    assert len(data) >= 6


def test_auth_flow_and_protection() -> None:
    # Sans jeton : accès refusé
    unauth = client.post("/api/solve", json=get_all_examples()[0].problem.model_dump())
    assert unauth.status_code == 401

    # Inscription + connexion + /me
    email = f"jury_{uuid.uuid4().hex[:8]}@simplexlab.edu"
    r = client.post(
        "/api/auth/register",
        json={"full_name": "Membre Jury", "email": email, "password": "secret123"},
    )
    assert r.status_code == 200
    l = client.post("/api/auth/login", json={"email": email, "password": "secret123"})
    assert l.status_code == 200
    tok = l.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok}"})
    assert me.status_code == 200
    assert me.json()["email"] == email


@pytest.mark.parametrize("example", get_all_examples(), ids=lambda e: e.id)
def test_all_predefined_examples_verified(example) -> None:
    """Vérifie chaque exemple prédéfini contre son statut attendu et via l'API."""
    res = solve_lp(example.problem)
    assert res.status == example.expected_status

    api_res = client.post("/api/solve", json=example.problem.model_dump(), headers=AUTH_HEADERS)
    assert api_res.status_code == 200
    assert api_res.json()["status"] == example.expected_status

    std_res = client.post(
        "/api/standard-form", json=example.problem.model_dump(), headers=AUTH_HEADERS
    )
    assert std_res.status_code == 200

    graph_res = client.post(
        "/api/graphical", json=example.problem.model_dump(), headers=AUTH_HEADERS
    )
    assert graph_res.status_code == 200
    if len(example.problem.objective_coefficients) == 2:
        g = compute_graphical_solution(example.problem)
        assert g.available is True
        assert g.status == example.expected_status


def test_validation_rejects_mismatched_dimensions() -> None:
    bad_payload = {
        "optimization_type": "max",
        "objective_coefficients": [1.0, 2.0],
        "constraints": [
            {"coefficients": [1.0, 2.0, 3.0], "operator": "<=", "rhs": 5.0}
        ],
    }
    resp = client.post("/api/solve", json=bad_payload, headers=AUTH_HEADERS)
    assert resp.status_code == 422
