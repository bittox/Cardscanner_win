@echo off
setlocal
set "APP_DIR=%~dp0"
set "ELECTRON=%APP_DIR%node_modules\electron\dist\electron.exe"
if not exist "%ELECTRON%" (
  echo Electron was not found. Run npm install and npx install-electron in this folder.
  pause
  exit /b 1
)
pushd "%APP_DIR%" || exit /b 1
start "" "%ELECTRON%" .
set "LAUNCH_STATUS=%ERRORLEVEL%"
popd
exit /b %LAUNCH_STATUS%

