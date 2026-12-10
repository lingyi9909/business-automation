@echo off
setlocal DisableDelayedExpansion
set "NODE_OPTIONS="
set "NODE_PATH="
cd /d "%~dp0"
set "BA_NODE="
for %%I in (node.exe) do set "BA_NODE=%%~$PATH:I"
if not defined BA_NODE goto missingnode
echo Business Automation - isolated fixture tests only.
echo Use approved Node 22.16+ (22.x), existing agent-browser and isolated Chrome.
echo No business URLs, credentials, or shared logged-in browser sessions.
echo Administrator must isolate business network access and protect the trusted approval record and executable.
"%BA_NODE%" "%~dp0scripts\windows-fixture-suite.mjs" --check
if errorlevel 1 goto failed
choice /C YN /N /M "Confirm administrator-protected approval and isolated test environment? [Y/N] "
if errorlevel 2 goto cancelled
if not errorlevel 1 goto failed
"%BA_NODE%" "%~dp0scripts\windows-fixture-suite.mjs" --isolated-fixture
set "RC=%ERRORLEVEL%"
echo See reports folder. Inspect and clean up only the listed test sessions locally.
pause
exit /b %RC%
:failed
echo Preflight failed. See the report error code. No local JSON editing is required.
echo Missing approval: contact administrator to provision C:\ProgramData\BusinessAutomation\trusted-agent-browser.json.
echo Missing tools: add the approved installation to PATH and retry.
pause
exit /b 2
:cancelled
echo Cancelled. No browser tests executed.
pause
exit /b 1

:missingnode
echo Approved Node.js 22.16+ not found on PATH. Ask administrator to configure PATH.
pause
exit /b 2
