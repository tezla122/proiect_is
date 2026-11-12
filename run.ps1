# Script pornire Cluj Explorer pentru PowerShell
$host.UI.RawUI.WindowTitle = "Cluj Explorer - Spring Boot & React"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  Pornire Cluj Explorer (Spring Boot + React)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

$postgresActive = Get-NetTCPConnection -LocalPort 5432 -ErrorAction SilentlyContinue

if ($postgresActive) {
    Write-Host "[INFO] S-a detectat PostgreSQL pe portul 5432." -ForegroundColor Green
    Write-Host "[INFO] Pornire cu profilul standard (PostgreSQL)..." -ForegroundColor Green
    & .\mvnw.cmd spring-boot:run
} else {
    Write-Host "[INFO] PostgreSQL nu este pornit pe portul 5432." -ForegroundColor Yellow
    Write-Host "[INFO] Pornire automata cu profilul H2 (in-memory, fara instalare)..." -ForegroundColor Yellow
    & .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=h2"
}

