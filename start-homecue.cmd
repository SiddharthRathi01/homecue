@echo off
title HomeCue (local test)
cd /d "%~dp0"
echo Starting HomeCue at http://localhost:8010  (close this window to stop it)
start "" http://localhost:8010
"C:\Users\admin\Desktop\AI discovery Engine\.python\python.exe" -I scripts\dev_server.py 8010
