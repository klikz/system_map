@echo off
rem Tizimlar Xaritasi — zaxira (backup)
rem Server ishlab turganda ham ishlaydi (SQLite VACUUM INTO)
cd /d "%~dp0"
if not exist backups mkdir backups
systemmap.exe --backup
if errorlevel 1 (
  echo XATO: backup yaratilmadi. Server ishlab turptimi? systemmap.db bormi?
) else (
  echo Zaxira tayyor: backups papkasida
)
pause