@echo off
setlocal
cd /d "%~dp0"
where opencode >nul 2>nul
if errorlevel 1 goto missing
echo Business Automation V0.2.0 - exploration candidate only.
echo Use your existing private model. Select business-browser, verify project permissions.
echo Real execute, automatic login, submit and approval are disabled.
opencode
set "RC=%ERRORLEVEL%"
pause
exit /b %RC%
:missing
echo Existing OpenCode not found in PATH. Open the project root in your approved OpenCode manually.
pause
exit /b 2
