@echo off
rem Tizimlar Xaritasi — serverni ishga tushirish
cd /d "%~dp0"
echo Tizimlar Xaritasi ishga tushirilmoqda...
echo Brauzerda oching: http://localhost:8080
echo Jamoa uchun: http://^<server-IP^>:8080
echo To'xtatish uchun: Task Manager -^> systemmap.exe
start "" /MIN build\systemmap.exe