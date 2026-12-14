@echo off
set "NODEDIR=%~dp0..\tools\node-v22.23.5-win-x64"
set "PATH=%NODEDIR%;%PATH%;C:\Program Files\nodejs"
cd /d "%~dp0web"
(
echo == node
node -v
echo == npm install
call npm install --no-audit --no-fund
echo == build
call npm run build
echo == FINE
) > "%~dp0log_build.txt" 2>&1
