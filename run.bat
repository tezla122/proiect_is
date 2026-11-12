@echo off
chcp 65001 >nul
echo ============================================================
echo   Pornire Cluj Explorer [Spring Boot + React]
echo ============================================================
echo.

netstat -ano | findstr :5432 >nul
if %errorlevel% equ 0 goto has_postgres

echo [INFO] PostgreSQL nu este activ pe portul 5432.
echo [INFO] Pornire automata cu profilul H2 [in-memory, zero instalari]...
call .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=h2"
goto end

:has_postgres
echo [INFO] S-a detectat PostgreSQL pe portul 5432.
echo [INFO] Pornire cu profilul standard [PostgreSQL]...
call .\mvnw.cmd spring-boot:run

:end
