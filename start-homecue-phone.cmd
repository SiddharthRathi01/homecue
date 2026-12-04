@echo off
title HomeCue (open on your phone, same Wi-Fi)
cd /d "%~dp0"
set HOMECUE_HOST=0.0.0.0
echo.
echo  On your PHONE (connected to the SAME Wi-Fi), open one of these addresses in Chrome:
echo.
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do echo     http://%%a:8010
echo.
echo  (Windows may ask to allow access: choose Allow. The mic needs https, so it will only work after we deploy.)
echo  Close this window to stop.
echo.
"C:\Users\admin\Desktop\AI discovery Engine\.python\python.exe" -I scripts\dev_server.py 8010
