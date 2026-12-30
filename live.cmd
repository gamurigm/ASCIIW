@echo off
setlocal DisableDelayedExpansion
python -X utf8 "%~dp0windows\convertir.py" --animar %*
exit /b %errorlevel%
