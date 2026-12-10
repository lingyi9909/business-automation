@echo off
setlocal DisableDelayedExpansion
set "NODE_OPTIONS="
set "NODE_PATH="
cd /d "%~dp0"
set "BA_NODE="
for %%I in (node.exe) do set "BA_NODE=%%~$PATH:I"
if not defined BA_NODE goto missingnode
"%BA_NODE%" "%~dp0scripts\windows-fixture-suite.mjs" --check
set "RC=%ERRORLEVEL%"
pause
exit /b %RC%

:missingnode
echo Node.js 22.16.0 or later (including 24.x) not found on PATH. Add existing Node.js to PATH.
pause
exit /b 2
