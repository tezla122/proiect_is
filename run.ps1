# Script pornire Cluj Explorer pentru PowerShell
$host.UI.RawUI.WindowTitle = "Cluj Explorer - Spring Boot & React"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  Pornire Cluj Explorer (Spring Boot + React)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

if (Test-Path ".env") {
    Get-Content ".env" | ForEach-Object {
        if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
            $k = $matches[1]
            $v = $matches[2].Trim().Trim('"').Trim("'")
            [System.Environment]::SetEnvironmentVariable($k, $v, "Process")
        }
    }
    if ($env:GEMINI_API_KEY) {
        Write-Host "[INFO] Google Gemini LLM activat din .env ($($env:GEMINI_MODEL))." -ForegroundColor Magenta
    }
}

$port8080Conns = Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue
if ($port8080Conns) {
    foreach ($c in $port8080Conns) {
        Write-Host "[INFO] Eliberare instanta veche de pe portul 8080 (PID: $($c.OwningProcess))..." -ForegroundColor Yellow
        Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
    }
}

# Build the React UI into src/main/resources/static (not committed to git; always fresh)
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    Write-Host "[EROARE] Node.js / npm nu este instalat. Instaleaza Node.js 18+ de pe https://nodejs.org si ruleaza din nou." -ForegroundColor Red
    exit 1
}
if (-not (Test-Path "frontend/node_modules")) {
    Write-Host "[INFO] Instalare dependinte frontend (prima rulare)..." -ForegroundColor Cyan
    & npm --prefix frontend install
    if ($LASTEXITCODE -ne 0) { Write-Host "[EROARE] npm install a esuat." -ForegroundColor Red; exit 1 }
}
Write-Host "[INFO] Build frontend (Vite)..." -ForegroundColor Cyan
Remove-Item -Recurse -Force "src/main/resources/static/assets" -ErrorAction SilentlyContinue
& npm --prefix frontend run build
if ($LASTEXITCODE -ne 0) { Write-Host "[EROARE] Build-ul frontend a esuat." -ForegroundColor Red; exit 1 }

$postgresActive = Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue

if ($postgresActive) {
    Write-Host "[INFO] S-a detectat PostgreSQL pe portul 5432." -ForegroundColor Green
    Write-Host "[INFO] Pornire cu profilul standard (PostgreSQL)..." -ForegroundColor Green
    & .\mvnw.cmd spring-boot:run
} else {
    Write-Host "[INFO] PostgreSQL nu este pornit pe portul 5432." -ForegroundColor Yellow
    Write-Host "[INFO] Pornire automata cu profilul H2 (in-memory, fara instalare)..." -ForegroundColor Yellow
    & .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=h2"
}
