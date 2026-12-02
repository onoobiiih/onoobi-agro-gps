@echo off
title ONOOBI Agro GPS Pro - CENTRAL de operacoes
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js 18+ em https://nodejs.org e rode de novo. & pause & exit /b)
node server.js --central --port 8780 --config central.json
pause
