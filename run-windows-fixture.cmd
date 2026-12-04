@echo off
setlocal
cd /d "%~dp0"
echo Business Automation - isolated fixture tests only.
echo Use approved Node 22.16+ (22.x), existing agent-browser and isolated Chrome.
echo No business URLs, credentials, or shared logged-in browser sessions.
echo Administrator must isolate business network access and protect approved executable.
node "%~dp0scripts\windows-fixture-suite.mjs" --check
if errorlevel 1 goto failed
choice /C YN /N /M "Confirm isolated test environment and run all three tests? [Y/N] "
if errorlevel 2 goto cancelled
if not errorlevel 1 goto failed
node "%~dp0scripts\windows-fixture-suite.mjs" --isolated-fixture
set "RC=%ERRORLEVEL%"
echo See reports folder. Inspect and clean up only the listed test sessions locally.
pause
exit /b %RC%
:failed
echo Preflight failed. If configuration was created, edit native-fixture-approval.local.json and retry.
pause
exit /b 2
:cancelled
echo Cancelled. No browser tests executed.
pause
exit /b 1
