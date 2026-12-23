@echo off
setlocal
cd /d "%~dp0"
if not exist package.json cd /d "..\..\.."
if not exist "server\modules\postgres\nam.mjs" goto fail
node.exe -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)"
if errorlevel 1 (
  echo Install Node.js 22.12+ x64 with npm first.
  goto fail
)
if not exist node_modules (
  call npm.cmd ci --include=dev --prefer-offline --no-audit --no-fund
  if errorlevel 1 goto fail
)
if not exist "node_modules\pg\package.json" (
  echo Missing dependencies. Run npm ci in a clean copy.
  goto fail
)
if "%~1"=="--connect" goto run
if defined SMARTSALES_PG_BIN goto run
set "SMARTSALES_PG_BIN=%CD%\var\nam-runtime\node_modules\@embedded-postgres\windows-x64\native\bin"
if not exist "%SMARTSALES_PG_BIN%\pg_ctl.exe" (
  if not exist "var\nam-runtime" mkdir "var\nam-runtime"
  call npm.cmd install --prefix "var\nam-runtime" --ignore-scripts --no-audit --no-fund --no-save --prefer-offline @embedded-postgres/windows-x64@17.12.0-beta.19
  if errorlevel 1 goto fail
)
:run
node.exe --experimental-sqlite server\modules\postgres\nam.mjs %*
if errorlevel 1 goto fail
exit /b 0
:fail
echo See server\modules\postgres\NAM.md
if "%~1"=="" pause
exit /b 1
