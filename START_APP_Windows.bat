@echo off
REM Starts a small local web server for the built app and opens it in the browser.
REM Requirement: Python 3 (python or py command).
cd /d "%~dp0web\dist"
echo.
echo  The mammal survival guide - starting the app on http://localhost:8000
echo  Keep this window open while you use the app. Close it to stop.
echo.
start "" http://localhost:8000
where py >nul 2>nul && (py -3 -m http.server 8000) || (python -m http.server 8000)
pause
