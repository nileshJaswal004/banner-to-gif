@echo off
echo ========================================================
echo   HTML5 Banner to GIF Converter
echo ========================================================
echo.
set /p target="Enter banner folder name (e.g. 300x250, 728x90) or press Enter for 'all': "
if "%target%"=="" set target=all

echo.
echo Running conversion for: %target% ...
node gif_converter.js %target%
echo.
pause
