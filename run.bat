@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
where node.exe >nul 2>&1 || goto :node_error
node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>24||major===24&&minor>=15?0:1)" || goto :node_error
if /i "%~1"=="--stop" (
  node scripts\launcher.mjs --stop
  if errorlevel 1 exit /b 1
  exit /b 0
)
where npm.cmd >nul 2>&1 || goto :node_error
node scripts\launcher.mjs --dependencies
if errorlevel 2 (
  call npm ci --ignore-scripts
  if errorlevel 1 exit /b 1
) else if errorlevel 1 exit /b 1
if /i "%~1"=="--check" (
  node scripts\launcher.mjs --check
  if errorlevel 1 exit /b 1
  powershell.exe -NoProfile -NonInteractive -File scripts\native\check.ps1
  if errorlevel 1 exit /b 1
  exit /b 0
)
if /i "%~1"=="--dev" (
  echo [DEMO] Mock data only, port 5276.
  call npm run dev -- --port 5276
  exit /b
)
if /i "%~1"=="--separate" goto :build
if not "%~1"=="" (
  echo Usage: run.bat [--check ^| --dev ^| --separate ^| --stop]
  exit /b 1
)
:build
node scripts\launcher.mjs --build-needed
if errorlevel 2 (
  call npm run build
  if errorlevel 1 exit /b 1
) else if errorlevel 1 exit /b 1
if /i "%~1"=="--separate" (
  node scripts\launcher.mjs --separate
) else (
  node scripts\launcher.mjs --start
)
exit /b %errorlevel%

:node_error
echo [LOI] Can Node.js 24.15+ va npm.
exit /b 1
