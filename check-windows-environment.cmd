@echo off
setlocal
cd /d "%~dp0"
node "%~dp0scripts\windows-fixture-suite.mjs" --check
set "RC=%ERRORLEVEL%"
pause
exit /b %RC%
