@echo off
REM ============================================================
REM  BudgetPro Ultimate v2 launcher
REM  Double-click this file to start the app. Keep the window
REM  open while you use it; close it to stop the app.
REM ============================================================
title BudgetPro Ultimate v2
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"

echo.
echo   Starting BudgetPro Ultimate v2...
echo   Your browser will open at http://localhost:5174
echo   (Keep this window OPEN while using the app.)
echo.

if not exist "node_modules\vite" (
  echo   First run: installing dependencies, please wait...
  call npm install
)

call npm run dev

echo.
echo   The app has stopped. Press any key to close.
pause >nul
