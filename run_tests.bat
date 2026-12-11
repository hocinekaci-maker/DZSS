@echo off
title SimplexLab - Suite de Tests
echo === Execution des tests Backend (pytest) ===
cd /d "%~dp0backend"
python -m pytest -v
if errorlevel 1 (
    echo [ERREUR] Les tests backend ont echoue.
    pause
    exit /b 1
)

echo.
echo === Verification Build Frontend (TypeScript + Vite) ===
cd /d "%~dp0frontend"
call npm run build
if errorlevel 1 (
    echo [ERREUR] Le build frontend a echoue.
    pause
    exit /b 1
)

echo.
echo [SUCCES] Tous les tests et verifications ont reussi !
pause
