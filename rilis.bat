@echo off
title Rilis versi baru - Social Media Auto Agent Ai
cd /d "%~dp0"
echo.
echo  Rilis versi baru ke GitHub (semua pembeli akan menerima update otomatis)
echo  ------------------------------------------------------------------------
set /p MSG=Tulis singkat apa yang baru (contoh: tambah gaya editing podcast):
if "%MSG%"=="" set MSG=Perbaikan dan peningkatan
set /p JENIS=Jenis rilis [1=perbaikan kecil, 2=fitur baru, 3=perubahan besar] (Enter=1):
set BUMP=patch
if "%JENIS%"=="2" set BUMP=minor
if "%JENIS%"=="3" set BUMP=major
call npm version %BUMP% --no-git-tag-version >nul
for /f "usebackq delims=" %%v in (`node -p "require('./package.json').version"`) do set VER=%%v
git add -A
git commit -m "v%VER%: %MSG%"
git tag -a v%VER% -m "v%VER%: %MSG%"
git push origin HEAD && git push origin v%VER%
if errorlevel 1 (
  echo.
  echo  GAGAL push ke GitHub. Cek koneksi internet / login GitHub, lalu jalankan rilis.bat lagi.
) else (
  echo.
  echo  Selesai: v%VER% sudah di GitHub. Aplikasi pembeli akan update otomatis dalam 6 jam.
)
pause
