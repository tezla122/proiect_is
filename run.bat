@echo off
chcp 65001 >nul
echo ============================================================
echo   Pornire Cluj Explorer (Spring Boot + React)
echo ============================================================
echo.

netstat -ano | findstr :5432 >nul
if %errorlevel% equ 0 (
    echo [INFO] S-a detectat PostgreSQL pe portul 5432.
    echo [INFO] Pornire cu profilul standard (PostgreSQL)...
    .\mvnw.cmd spring-boot:run
) else (
    echo [INFO] PostgreSQL nu este pornit pe portul 5432.
    echo [INFO] Pornire automata cu profilul H2 (in-memory, fara instalare)...
    .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=h2"
)

