@echo off
rem Open ModHiw (redesign) at http://localhost:3001
set "PATH=%LOCALAPPDATA%\hermes\tools\node-26.12.1-win32-x64;%PATH%"
cd /d "%~dp0"
if not exist node_modules call npm ci
start "" http://localhost:3001
call npm run dev -- -p 3001
