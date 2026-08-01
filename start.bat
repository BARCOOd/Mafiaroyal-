@echo off
rem اجرای سریع در ویندوز
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js نصب نیست. از https://nodejs.org نصب کن.
  pause
  exit /b 1
)
start "" http://localhost:3000/
node server.js
pause
