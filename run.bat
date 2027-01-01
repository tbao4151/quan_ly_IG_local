@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul 2>&1
title Flower CRM - Local Desktop Workspace

cd /d "%~dp0"

if "%VITE_PORT%"=="" (
  set "PORT=5173"
) else (
  set "PORT=%VITE_PORT%"
)
set "APP_URL=http://127.0.0.1:%PORT%"

echo ============================================================
echo   FLOWER CRM - LOCAL DESKTOP WORKSPACE
echo ============================================================
echo.

:: 1. Verify Node.js and npm
where node >nul 2>&1
if errorlevel 1 (
  echo [LOI] Khong tim thay Node.js tren may tinh nay.
  echo Vui long cai dat Node.js LTS ^(>= 20.19^) tai https://nodejs.org va chay lai run.bat.
  if not "%~1"=="--check" pause
  exit /b 1
)

for /f "delims=" %%v in ('node -v 2^>nul') do set "NODE_VER=%%v"
echo [OK] Node.js: %NODE_VER%

where npm >nul 2>&1
if errorlevel 1 (
  echo [LOI] Khong tim thay lenh npm. Vui long kiem tra lai cai dat Node.js.
  if not "%~1"=="--check" pause
  exit /b 1
)

:: 2. Install dependencies if node_modules is missing
if not exist "node_modules\" (
  echo [INFO] Chua co node_modules. Dang cai dat dependencies...
  call npm install
  if errorlevel 1 (
    echo [LOI] Cai dat dependencies that bai. Vui long kiem tra ket noi mang va thu lai.
    if not "%~1"=="--check" pause
    exit /b 1
  )
) else (
  echo [OK] Dependencies da san sang.
)

:: 3. Locate Google Chrome for App Mode
set "CHROME_EXE="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  set "CHROME_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
) else if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
  set "CHROME_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
) else if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
  set "CHROME_EXE=%LocalAppData%\Google\Chrome\Application\chrome.exe"
) else (
  for /f "delims=" %%c in ('where chrome.exe 2^>nul') do (
    if not defined CHROME_EXE set "CHROME_EXE=%%c"
  )
)

if defined CHROME_EXE (
  echo [OK] Google Chrome: "%CHROME_EXE%"
) else (
  echo [CANH BAO] Khong tim thay Google Chrome. Se mo bang trinh duyet mac dinh.
)

if "%~1"=="--check" (
  echo [OK] Kiem tra moi truong run.bat thanh cong. URL: %APP_URL%
  exit /b 0
)

:: 4. Check if server is already listening; otherwise start Vite dev server
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri '%APP_URL%' -UseBasicParsing -TimeoutSec 1; exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
  echo [INFO] Dang khoi chay Vite local server tai %APP_URL% ...
  start "Flower CRM Local Server" /min cmd /c "npm run dev"
) else (
  echo [INFO] Local server da chay san tai %APP_URL%.
)

:: 5. Wait up to 30 seconds for local server readiness
set /a TRIES=0
:WAIT_LOOP
set /a TRIES+=1
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri '%APP_URL%' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if not errorlevel 1 goto SERVER_READY

if !TRIES! GEQ 30 (
  echo [LOI] Khong ket noi duoc toi local server tai %APP_URL% sau 30 giay.
  echo Vui long kiem tra cua so "Flower CRM Local Server" xem cong %PORT% co bi chiem khong.
  pause
  exit /b 1
)
timeout /t 1 /nobreak >nul
goto WAIT_LOOP

:SERVER_READY
echo [OK] Flower CRM da san sang tai %APP_URL%
echo [INFO] Dang mo giao dien Chrome App Mode ^(phong to^)...

if defined CHROME_EXE (
  start "" "%CHROME_EXE%" --app=%APP_URL% --start-maximized
) else (
  start "" "%APP_URL%"
)

echo.
echo Hoan tat! Cua so Flower CRM da duoc mo.
echo ^(Giu cua so "Flower CRM Local Server" chay ngam trong khi su dung ung dung.^)
exit /b 0
