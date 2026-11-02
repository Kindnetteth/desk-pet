@echo off
REM Double-click me on Windows. Needs: Rust (rustup.rs), Node.js (nodejs.org),
REM and "Desktop development with C++" from Visual Studio Build Tools.
cd /d "%~dp0"
echo Building Desk Pet...

where cargo >nul 2>nul || (
  echo Rust is missing. Opening https://rustup.rs - install it, then run me again.
  start https://rustup.rs
  pause & exit /b 1
)
where npm >nul 2>nul || (
  echo Node.js is missing. Opening nodejs.org - install the LTS, then run me again.
  start https://nodejs.org/en/download
  pause & exit /b 1
)

call npm install --no-audit --no-fund > build-log.txt 2>&1 || goto fail
if not exist src\fonts mkdir src\fonts
copy /Y "node_modules\@fontsource\pixelify-sans\files\pixelify-sans-latin-*-normal.woff2" src\fonts\ >> build-log.txt 2>&1
call npx tauri build >> build-log.txt 2>&1 || goto fail

echo.
echo Done! Installer is in: src-tauri\target\release\bundle\nsis\
explorer "src-tauri\target\release\bundle\nsis"
pause
exit /b 0

:fail
echo Build failed. Ask Claude to read build-log.txt in this folder.
type build-log.txt | more
pause
exit /b 1
