@echo off
chcp 65001 >nul
cd /d "%~dp0"

if exist "%USERPROFILE%\.workbuddy\binaries\python\versions\3.13.12\python.exe" (
  set "PY_EXE=%USERPROFILE%\.workbuddy\binaries\python\versions\3.13.12\python.exe"
  goto run_exe
)

if exist "%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe" (
  set "PY_EXE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
  goto run_exe
)

py -3 -c "import http.server" >nul 2>nul
if not errorlevel 1 (
  start "Beihang Map Server" py -3 tools\serve.py
  goto open
)

python -c "import http.server" >nul 2>nul
if not errorlevel 1 (
  start "Beihang Map Server" python tools\serve.py
  goto open
)

echo 没有找到可用的 Python 3。可以安装 Python 3 后重试，或直接双击 index.html 使用离线模式。
pause
exit /b 1

:run_exe
start "Beihang Map Server" "%PY_EXE%" tools\serve.py

:open
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8787/"
exit /b 0
