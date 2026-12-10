@echo off
setlocal DisableDelayedExpansion
set "NODE_OPTIONS="
set "NODE_PATH="
cd /d "%~dp0"
set "BA_NODE="
for %%I in (node.exe) do set "BA_NODE=%%~$PATH:I"
if not defined BA_NODE goto missingnode
echo Business Automation - local synthetic performance comparison (10 runs per mode and session type).
echo Use your existing agent-browser and isolated Chrome. No business URLs or credentials.
"%BA_NODE%" "%~dp0scripts\windows-fixture-suite.mjs" --performance
set "RC=%ERRORLEVEL%"
echo See reports folder. Check and clean up only the listed test sessions locally.
pause
exit /b %RC%
:missingnode
echo Node.js 22.16.0 or later (including 24.x) not found on PATH. Add existing Node.js to PATH and retry.
pause
exit /b 2
