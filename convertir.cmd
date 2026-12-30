@echo off
setlocal DisableDelayedExpansion
python -X utf8 "%~dp0windows\convertir.py" %*
exit /b %errorlevel%
