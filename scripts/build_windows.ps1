<#
.SYNOPSIS
    Build the WalletGuard PK Windows desktop app and zip it for release.

.DESCRIPTION
    1. Frontend: npm ci; npm run build                      -> frontend\dist
    2. Python:   .venv with requirements.txt + desktop\requirements-desktop.txt
    3. Tests:    pytest (checks the exported artifacts against the research results)
    4. Package:  PyInstaller desktop\walletguard.spec       -> dist\WalletGuardPK\WalletGuardPK.exe
    5. Zip:                                                 -> dist\WalletGuardPK-windows-<version>.zip

    Uses only the committed files in artifacts\. It never reads data\ and never retrains the model.
    Stops at the first failing step with a non-zero exit code.

.PARAMETER Python
    Interpreter used to create .venv if it does not exist yet (must be Python 3.14).

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File scripts\build_windows.ps1
#>
[CmdletBinding()]
param(
    [string]$Python = "python"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$VenvPython = Join-Path $RepoRoot ".venv\Scripts\python.exe"
$DistDir = Join-Path $RepoRoot "dist"
$AppDir = Join-Path $DistDir "WalletGuardPK"
$RequiredPython = "3.14"
$Timings = [ordered]@{}

function Invoke-Native {
    # Native programs do not throw on failure; check the exit code of every one.
    param([Parameter(Mandatory)][string]$FilePath, [string[]]$Arguments = @())
    & $FilePath @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "'$FilePath $($Arguments -join ' ')' failed with exit code $LASTEXITCODE"
    }
}

function Invoke-Step {
    param([Parameter(Mandatory)][string]$Name, [Parameter(Mandatory)][scriptblock]$Action)
    Write-Host ""
    Write-Host "==> $Name" -ForegroundColor Cyan
    $watch = [System.Diagnostics.Stopwatch]::StartNew()
    & $Action
    $Timings[$Name] = $watch.Elapsed
    Write-Host ("    done in {0:mm\:ss}" -f $watch.Elapsed) -ForegroundColor DarkGray
}

function Get-FolderSizeMB([string]$Path) {
    $bytes = (Get-ChildItem -LiteralPath $Path -Recurse -File | Measure-Object -Property Length -Sum).Sum
    return [math]::Round($bytes / 1MB, 1)
}

$total = [System.Diagnostics.Stopwatch]::StartNew()
Push-Location $RepoRoot
try {
    Invoke-Step "Check prerequisites" {
        foreach ($name in "rf_model.joblib", "lr_model.joblib", "test_scores.parquet", "chain_snapshot.json.gz") {
            if (-not (Test-Path (Join-Path $RepoRoot "artifacts\$name"))) {
                throw "artifacts\$name is missing. The build packages the committed artifacts; it never retrains."
            }
        }
        foreach ($tool in "npm", "node") {
            if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is not on PATH (Node 24 is required)." }
        }
        Write-Host "    node $(node --version), npm $(npm --version)"
    }

    Invoke-Step "Build the frontend (npm ci; npm run build)" {
        Push-Location (Join-Path $RepoRoot "frontend")
        try {
            Invoke-Native "npm" @("ci", "--no-audit", "--no-fund")
            Invoke-Native "npm" @("run", "build")
        }
        finally { Pop-Location }
    }

    Invoke-Step "Install Python requirements into .venv" {
        if (-not (Test-Path $VenvPython)) {
            Invoke-Native $Python @("-m", "venv", (Join-Path $RepoRoot ".venv"))
        }
        $version = (& $VenvPython -c "import sys; print('%d.%d' % sys.version_info[:2])").Trim()
        if ($version -ne $RequiredPython) {
            throw ".venv uses Python $version; Python $RequiredPython is required. Delete .venv and rerun with -Python <path to 3.14>."
        }
        Invoke-Native $VenvPython @("-m", "pip", "install", "--disable-pip-version-check",
            "-r", "requirements.txt", "-r", "desktop\requirements-desktop.txt")
    }

    Invoke-Step "Run the tests (pytest)" {
        Invoke-Native $VenvPython @("-m", "pytest", "-q", "-p", "no:cacheprovider")
    }

    $AppVersion = (& $VenvPython -c "import walletguard; print(walletguard.__version__)").Trim()
    if ($LASTEXITCODE -ne 0 -or -not $AppVersion) { throw "Could not read walletguard.__version__" }
    $ZipPath = Join-Path $DistDir "WalletGuardPK-windows-$AppVersion.zip"

    Invoke-Step "Package with PyInstaller" {
        Invoke-Native $VenvPython @("-m", "PyInstaller", "desktop\walletguard.spec", "--noconfirm", "--clean",
            "--distpath", $DistDir, "--workpath", (Join-Path $RepoRoot "build"))
        if (-not (Test-Path (Join-Path $AppDir "WalletGuardPK.exe"))) { throw "PyInstaller did not produce WalletGuardPK.exe" }
    }

    Invoke-Step "Zip dist\WalletGuardPK" {
        if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        # includeBaseDirectory: the zip unpacks to a WalletGuardPK\ folder, not loose files.
        [System.IO.Compression.ZipFile]::CreateFromDirectory($AppDir, $ZipPath,
            [System.IO.Compression.CompressionLevel]::Optimal, $true)
    }

    $total.Stop()
    Write-Host ""
    Write-Host "Build complete: WalletGuard PK $AppVersion" -ForegroundColor Green
    foreach ($step in $Timings.Keys) { Write-Host ("  {0,-48} {1:mm\:ss}" -f $step, $Timings[$step]) }
    Write-Host ("  {0,-48} {1:mm\:ss}" -f "Total", $total.Elapsed)
    Write-Host ("  App folder: {0} ({1} MB)" -f $AppDir, (Get-FolderSizeMB $AppDir))
    Write-Host ("  Zip:        {0} ({1} MB)" -f $ZipPath, [math]::Round((Get-Item $ZipPath).Length / 1MB, 1))
}
catch {
    Write-Host ""
    Write-Host "BUILD FAILED: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
finally {
    Pop-Location
}
