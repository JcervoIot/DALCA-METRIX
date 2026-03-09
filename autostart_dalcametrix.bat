@echo off
setlocal

cd /d "%~dp0"

set "LOG_DIR=%~dp0logs"
if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"
set "LOG_FILE=%LOG_DIR%\autostart.log"

echo ==================================================>>"%LOG_FILE%"
echo [%date% %time%] Iniciando DALCA-METRIX...>>"%LOG_FILE%"

where npm >nul 2>&1
if %errorlevel% neq 0 (
    if exist "C:\Program Files\nodejs\npm.cmd" (
        set "NPM_CMD=C:\Program Files\nodejs\npm.cmd"
    ) else (
        echo [%date% %time%] ERROR: npm no encontrado.>>"%LOG_FILE%"
        exit /b 1
    )
) else (
    set "NPM_CMD=npm"
)

call "%NPM_CMD%" start >>"%LOG_FILE%" 2>&1
echo [%date% %time%] DALCA-METRIX finalizo.>>"%LOG_FILE%"
