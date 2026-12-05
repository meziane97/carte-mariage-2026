@echo off
title Carte de Mariage 2026
cd /d "%~dp0"
start "" "http://localhost:3000/?admin=mariage2026"
node server.js
pause
