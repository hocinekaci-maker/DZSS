@echo off
title SimplexLab - Lanceur Principal
echo ============================================================
echo   SimplexLab - Solveur Simplexe Pedagogique
echo   Demarrage du Backend (FastAPI) et du Frontend (Vite)...
echo ============================================================
echo.

start "SimplexLab Backend (FastAPI :8000)" /D "%~dp0backend" cmd /k "python -m uvicorn app.main:app --reload --port 8000"
timeout /t 2 /nobreak >nul
start "SimplexLab Frontend (Vite :5173)" /D "%~dp0frontend" cmd /k "npm run dev"
timeout /t 3 /nobreak >nul

start http://localhost:5173
echo Application lancee :
echo   - Interface Web : http://localhost:5173
echo   - API FastAPI   : http://127.0.0.1:8000/docs
echo.
pause
