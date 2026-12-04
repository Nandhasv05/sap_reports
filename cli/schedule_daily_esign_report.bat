@echo off
REM ============================================================
REM Daily 23:00 IST jobs (one HTTP hit runs both):
REM   1) PO E-Signature Daily Report  → Daily Report Assignment
REM   2) Mapping Required brand mail  → Mapping Required Assignment
REM Windows Task Scheduler:
REM   Trigger: Daily at 23:00
REM   Action: Start this .bat
REM ============================================================
cd /d C:\MAMP\htdocs\sap_reports
if not exist "storage\logs" mkdir "storage\logs"

set LOG=C:\MAMP\htdocs\sap_reports\storage\logs\daily_esign_report.log
echo ===== %DATE% %TIME% =====>> "%LOG%"

set KEY=evolv-daily-esign-2300
set BASE=https://apps.evolvclothing.com/sap_reports

REM Prefer HTTP — cron_daily_esign_report.php also runs Mapping Required
curl -sS -m 240 "%BASE%/cron_daily_esign_report.php?key=%KEY%" >> "%LOG%" 2>&1
if %ERRORLEVEL% EQU 0 goto done

REM CLI fallback — MUST use Apache php.ini so pdo_odbc loads
set PHP_EXE=C:\MAMP\bin\php\php8.3.1\php.exe
set PHP_INI=C:\MAMP\conf\php8.3.1\php.ini
if not exist "%PHP_EXE%" set PHP_EXE=C:\MAMP\bin\php\php8.2.14\php.exe
if not exist "%PHP_INI%" set PHP_INI=C:\MAMP\bin\php\php8.3.1\php.ini

echo CLI fallback with -c "%PHP_INI%">> "%LOG%"
"%PHP_EXE%" -c "%PHP_INI%" "C:\MAMP\htdocs\sap_reports\cli\send_daily_esign_report.php" >> "%LOG%" 2>&1
"%PHP_EXE%" -c "%PHP_INI%" "C:\MAMP\htdocs\sap_reports\cli\send_mapping_required_report.php" >> "%LOG%" 2>&1

:done
echo.>> "%LOG%"
exit /b 0
