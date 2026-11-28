@echo off
title Dwij's Speed Typing App
start "" "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --app="file:///%~dp0index.html"
if %errorlevel% neq 0 (
    start "" "%~dp0index.html"
)
exit