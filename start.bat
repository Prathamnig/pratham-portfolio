@echo off
cd /d "%~dp0"
start "" http://localhost:5178
where python >nul 2>nul && (python -m http.server 5178 --bind 127.0.0.1 & goto :eof)
where npx >nul 2>nul && (npx --yes http-server -p 5178 -a 127.0.0.1 -c-1 & goto :eof)
echo Install Python from python.org, then run this file again.
pause
