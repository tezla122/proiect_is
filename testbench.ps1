# ==============================================================================
# Cluj Explorer - Automated Full-Stack Testbench
# Rulare: .\testbench.ps1
# ==============================================================================

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   CLUJ EXPLORER - TESTBENCH AUTOMAT DE FUNCTIONALITATE   " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$script:TotalTests = 0
$script:PassedTests = 0
$script:FailedTests = 0

function Run-Step([string]$Name, [scriptblock]$Action) {
    $script:TotalTests++
    Write-Host "`n[$($script:TotalTests)] Testare: $Name..." -ForegroundColor Yellow
    try {
        & $Action
        Write-Host "  -> [PASSED] $Name" -ForegroundColor Green
        $script:PassedTests++
    } catch {
        Write-Host "  -> [FAILED] $Name : $_" -ForegroundColor Red
        $script:FailedTests++
    }
}

# 1. Verificare compilare Backend & Executare JUnit Tests
Run-Step "Compilare Backend & Executare Teste JUnit (14 teste automate incl. Agentic Hybrid RAG)" {
    & .\mvnw.cmd test
    if ($LASTEXITCODE -ne 0) {
        throw "Maven test a esuat cu codul de iesire $LASTEXITCODE"
    }
}

# 2. Verificare build Frontend (Vite)
Run-Step "Compilare & Build Frontend Vite (React 18)" {
    & cmd.exe /c "npm --prefix frontend run build"
    if ($LASTEXITCODE -ne 0) {
        throw "Vite build a esuat cu codul de iesire $LASTEXITCODE"
    }
}

# 3. Verificare integritate Tile Server Maps (Esri Street Map & World Imagery)
Run-Step "Verificare disponibilitate servere de harti (Esri StreetMap, Esri Satellite & OSM)" {
    $esriStreet = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/15/11463/18534"
    $esriSat = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/15/11463/18534"
    $osmUrl = "https://tile.openstreetmap.org/15/18534/11463.png"

    $req1 = Invoke-WebRequest -Uri $esriStreet -Method Head -TimeoutSec 5 -UseBasicParsing -UserAgent "Mozilla/5.0"
    if ($req1.StatusCode -ne 200) { throw "Esri Street Map indisponibil: $($req1.StatusCode)" }

    $req2 = Invoke-WebRequest -Uri $esriSat -Method Head -TimeoutSec 5 -UseBasicParsing -UserAgent "Mozilla/5.0"
    if ($req2.StatusCode -ne 200) { throw "Esri World Imagery indisponibil: $($req2.StatusCode)" }

    $req3 = Invoke-WebRequest -Uri $osmUrl -Method Head -TimeoutSec 5 -UseBasicParsing -UserAgent "ClujExplorerTest/1.0"
    if ($req3.StatusCode -ne 200) { throw "OpenStreetMap indisponibil: $($req3.StatusCode)" }
}

# 4. Verificare fisiere critice proiect
Run-Step "Verificare fisiere critice (venues.json, scripts de pornire)" {
    if (-not (Test-Path "src\main\resources\static\venues.json")) { throw "Lipseste static/venues.json" }
    if (-not (Test-Path "run.bat")) { throw "Lipseste run.bat" }
    if (-not (Test-Path "run.ps1")) { throw "Lipseste run.ps1" }
    if (-not (Test-Path "TESTBENCH_RAPORT.txt")) { throw "Lipseste TESTBENCH_RAPORT.txt" }
}

Write-Host "`n==========================================================" -ForegroundColor Cyan
$summaryColor = "Green"
if ($script:FailedTests -gt 0) { $summaryColor = "Red" }
Write-Host "   REZULTAT TESTBENCH: $($script:PassedTests) / $($script:TotalTests) PASSED" -ForegroundColor $summaryColor
Write-Host "==========================================================" -ForegroundColor Cyan

if ($script:FailedTests -gt 0) {
    Exit 1
} else {
    Exit 0
}
