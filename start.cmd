@echo off
title Hand Sign Cam
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is missing. Install the LTS version from https://nodejs.org and run this again. & pause & exit /b 1)
start "" http://localhost:4173
node server.mjs
pause
