@echo off
setlocal
cd /d "%~dp0"
where opencode >nul 2>nul
if errorlevel 1 goto missing
echo Business Automation V0.3.0 - direct exploration and deterministic FORM_READY.
echo Use your existing private model. Select business-browser. Use /business-explore and provide authorized test details in chat. No local system config required.
echo Use /business-execute for confirmed configuration-driven test form preparation only. Submit and approval remain disabled.
opencode
set "RC=%ERRORLEVEL%"
pause
exit /b %RC%
:missing
echo Existing OpenCode not found in PATH. Open the project root in your approved OpenCode manually.
pause
exit /b 2
