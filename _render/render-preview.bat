@echo off
chcp 65001 >nul
REM Nexmetis Core · render preview amb Blender (Cycles, GPU si n'hi ha)
setlocal
set "SCRIPT=%~dp0nexmetis_core.py"
set "BLENDER="
for %%P in ("%ProgramFiles%\Blender Foundation\Blender 5.2\blender.exe" "%ProgramFiles%\Blender Foundation\Blender 5.3\blender.exe") do if exist %%P set "BLENDER=%%~P"
if not defined BLENDER for /d %%D in ("%ProgramFiles%\Blender Foundation\*") do if exist "%%D\blender.exe" set "BLENDER=%%D\blender.exe"
if not defined BLENDER for /d %%D in ("%USERPROFILE%\Downloads\blender-5*") do if exist "%%D\blender.exe" set "BLENDER=%%D\blender.exe"
if defined BLENDER goto run
echo No trobo blender.exe. Arrossega'l dins aquesta finestra i prem Enter:
set /p "BLENDER="
set "BLENDER=%BLENDER:"=%"
:run
echo.
echo Blender: %BLENDER%
echo Mode:    preview   (les imatges surten a %~dp0render-preview)
echo.
"%BLENDER%" -b -P "%SCRIPT%" -- preview
echo.
echo Fet. Avisa el Claude.
pause
