@echo off
title ONOOBI Agro GPS Pro - servico de comunicacao
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js 18+ em https://nodejs.org e rode de novo. & pause & exit /b)
node server.js
pause
