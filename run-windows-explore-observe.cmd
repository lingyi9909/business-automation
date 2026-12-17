@echo off
setlocal
cd /d "%~dp0"
node "%~dp0scripts\business-observe.mjs"
set "RC=%ERRORLEVEL%"
pause
exit /b %RC%
