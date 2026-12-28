@echo off
rem Starts Friday from this folder, also after the folder was moved.
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
