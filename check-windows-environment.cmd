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
echo Approved Node.js 22.16+ not found on PATH. Ask administrator to configure PATH.
pause
exit /b 2
