@echo off
chcp 65001 >nul
echo ============================================================
echo   Cluj Explorer - Spring Boot and React
echo ============================================================
echo.

if exist ".env" (
    for /f "usebackq eol=# tokens=1,* delims==" %%A in (".env") do (
        if not "%%A"=="" set "%%A=%%B"
    )
    echo [INFO] Variabile locale incarcate din .env [inclusiv Gemini LLM].
)

for /f "tokens=5" %%a in ('netstat -aon ^| findstr /C:":8080 " ^| findstr /C:"LISTENING"') do (
    echo [INFO] Eliberare instanta anterioara de pe portul 8080 [PID: %%a]...
    taskkill /F /PID %%a >nul 2>&1
)

rem Build the React UI into src\main\resources\static (not committed to git; always fresh)
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo [EROARE] Node.js / npm nu este instalat. Instaleaza Node.js 18+ de pe https://nodejs.org si ruleaza din nou.
    exit /b 1
)
if not exist "frontend\node_modules" (
    echo [INFO] Instalare dependinte frontend [prima rulare]...
    call npm --prefix frontend install
    if errorlevel 1 ( echo [EROARE] npm install a esuat. & exit /b 1 )
)
echo [INFO] Build frontend [Vite]...
if exist "src\main\resources\static\assets" rmdir /s /q "src\main\resources\static\assets"
call npm --prefix frontend run build
if errorlevel 1 ( echo [EROARE] Build-ul frontend a esuat. & exit /b 1 )

netstat -ano | findstr /C:":5432 " | findstr /C:"LISTENING" >nul
if %errorlevel% equ 0 goto has_postgres

echo [INFO] PostgreSQL nu este pornit pe portul 5432.
echo [INFO] Pornire automata cu profilul H2 [in-memory, zero instalari]...
call .\mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=h2
goto end

:has_postgres
echo [INFO] S-a detectat PostgreSQL pe portul 5432.
echo [INFO] Pornire cu profilul standard [PostgreSQL]...
call .\mvnw.cmd spring-boot:run

:end
