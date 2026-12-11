"""Authentification des utilisateurs (inscription, connexion, jeton HMAC-SHA256) avec SQLite."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
from pathlib import Path

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

DB_PATH = Path(__file__).resolve().parents[2] / "simplex_users.db"
TOKEN_SECRET = os.environ.get("SIMPLEXLAB_SECRET", "simplexlab-academic-secret-key-2026").encode("utf-8")
TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 jours

router = APIRouter(prefix="/api/auth", tags=["Authentification"])


def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_auth_db() -> None:
    """Initialise la table des utilisateurs dans SQLite."""
    with _get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at INTEGER NOT NULL
            )
            """
        )
        conn.commit()


init_auth_db()


def _hash_password(password: str, salt: bytes | None = None) -> str:
    salt_bytes = salt or secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_bytes, 120_000)
    return f"{salt_bytes.hex()}:{dk.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, dk_hex = stored_hash.split(":", 1)
        salt_bytes = bytes.fromhex(salt_hex)
        expected = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_bytes, 120_000).hex()
        return hmac.compare_digest(expected, dk_hex)
    except Exception:
        return False


def _create_token(user_id: int, email: str, full_name: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "name": full_name,
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    payload_b64 = base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8")).decode("ascii")
    sig = hmac.new(TOKEN_SECRET, payload_b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{payload_b64}.{sig}"


def decode_token(token: str) -> dict:
    try:
        payload_b64, sig = token.split(".", 1)
        expected_sig = hmac.new(TOKEN_SECRET, payload_b64.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            raise ValueError("Signature invalide")
        payload = json.loads(base64.urlsafe_b64decode(payload_b64.encode("ascii")).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            raise ValueError("Session expirée")
        return payload
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Jeton d'authentification invalide ou expiré. Veuillez vous reconnecter.",
        ) from exc


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=1, max_length=128)


class UserProfile(BaseModel):
    id: int
    full_name: str
    email: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfile


def get_current_user(authorization: str | None = Header(default=None)) -> UserProfile:
    """Dépendance FastAPI vérifiant le jeton Bearer."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentification requise pour accéder au solveur Simplexe.",
        )
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_token(token)
    return UserProfile(
        id=int(payload["sub"]),
        full_name=str(payload["name"]),
        email=str(payload["email"]),
    )


@router.post("/register", response_model=AuthResponse)
def register(req: RegisterRequest) -> AuthResponse:
    """Crée un nouveau compte utilisateur."""
    email_norm = req.email.strip().lower()
    if "@" not in email_norm or "." not in email_norm.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Adresse e-mail invalide.")
    full_name = req.full_name.strip()
    pw_hash = _hash_password(req.password)
    now = int(time.time())

    with _get_conn() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (email_norm,)).fetchone()
        if existing:
            raise HTTPException(
                status_code=409,
                detail="Un compte existe déjà avec cette adresse e-mail.",
            )
        cur = conn.execute(
            "INSERT INTO users (full_name, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
            (full_name, email_norm, pw_hash, now),
        )
        conn.commit()
        user_id = int(cur.lastrowid)

    token = _create_token(user_id, email_norm, full_name)
    return AuthResponse(
        access_token=token,
        user=UserProfile(id=user_id, full_name=full_name, email=email_norm),
    )


@router.post("/login", response_model=AuthResponse)
def login(req: LoginRequest) -> AuthResponse:
    """Connecte un utilisateur existant."""
    email_norm = req.email.strip().lower()
    with _get_conn() as conn:
        row = conn.execute(
            "SELECT id, full_name, email, password_hash FROM users WHERE email = ?",
            (email_norm,),
        ).fetchone()
    if not row or not _verify_password(req.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-mail ou mot de passe incorrect.",
        )
    token = _create_token(int(row["id"]), str(row["email"]), str(row["full_name"]))
    return AuthResponse(
        access_token=token,
        user=UserProfile(
            id=int(row["id"]),
            full_name=str(row["full_name"]),
            email=str(row["email"]),
        ),
    )


@router.get("/me", response_model=UserProfile)
def me(current_user: UserProfile = Depends(get_current_user)) -> UserProfile:
    """Retourne le profil de l'utilisateur connecté."""
    return current_user
