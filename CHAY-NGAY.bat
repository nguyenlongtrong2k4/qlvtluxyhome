@echo off
title Khoi dong He thong Quan Ly Vat Tu
cd /d "%~dp0"
if not exist node_modules (
  echo Dang cai dat thu vien lan dau...
  call npm install
)
echo Dang khoi dong server tai http://localhost:3000 ...
start "" http://localhost:3000
call npm run dev
pause
