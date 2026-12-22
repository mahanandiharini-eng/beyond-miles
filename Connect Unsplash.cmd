@echo off
cd /d "%~dp0backend"
".venv\Scripts\python.exe" setup_ai.py --photos
if errorlevel 1 pause
