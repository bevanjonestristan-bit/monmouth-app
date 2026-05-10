@echo off
cd /d "%~dp0"
echo Starting The Monmouth App...
echo.
echo Keep this window open while using the app.
echo Open http://127.0.0.1:5173 in your browser.
echo Friends on the same Wi-Fi can use http://YOUR-IP-ADDRESS:5173.
echo.
set HOST=0.0.0.0
node server.mjs
