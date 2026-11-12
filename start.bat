@echo off
title Social Media Auto Agent Ai
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js belum terpasang. Install dari https://nodejs.org lalu jalankan lagi. & pause & exit /b 1)
if not exist node_modules (echo Memasang komponen pertama kali, tunggu sebentar... & call npm install --omit=dev --no-audit --no-fund)
start "" http://localhost:4317
:loop
node --disable-warning=ExperimentalWarning server\index.js
echo Server berhenti. Menyalakan ulang dalam 3 detik... (tutup jendela ini untuk mematikan)
timeout /t 3 >nul
goto loop
