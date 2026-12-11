@echo off
setlocal
cd /d "%~dp0"
where opencode >nul 2>nul
if errorlevel 1 goto missing
echo Business Automation V0.2.3 - direct native CLI exploration.
echo Use your existing private model. Select business-browser. Use /business-explore and provide authorized test details in chat. No local system config required.
echo Real execute, submit and approval remain disabled.
opencode
set "RC=%ERRORLEVEL%"
pause
exit /b %RC%
:missing
echo Existing OpenCode not found in PATH. Open the project root in your approved OpenCode manually.
pause
exit /b 2
