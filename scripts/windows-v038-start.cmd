@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0.."
if defined CHROME_PATH if not defined BA_CHROME_PATH set "BA_CHROME_PATH=%CHROME_PATH%"
if defined BA_CHROME_PATH set "PLAYWRIGHT_MCP_EXECUTABLE_PATH=%BA_CHROME_PATH%"
node scripts\windows-v038-check.mjs
if errorlevel 1 (
  echo V0.3.8-playwright offline check failed. See JSON above.
  exit /b 1
)
if "%~1"=="" (
  echo Usage: windows-v038-start.cmd ^<business-lite command and args^>
  echo Example: windows-v038-start.cmd version
  exit /b 0
)
node scripts\business-lite.mjs %*
exit /b %errorlevel%
