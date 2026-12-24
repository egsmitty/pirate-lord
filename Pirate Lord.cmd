@echo off
title Pirate Lord
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Pirate Lord needs Node.js. Install it from https://nodejs.org and try again.
  pause
  exit /b 1
)
node scripts\play.mjs
if errorlevel 1 pause
