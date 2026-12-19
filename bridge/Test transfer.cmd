@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python record.py --sample
) else (
  py -3 record.py --sample
)
pause
