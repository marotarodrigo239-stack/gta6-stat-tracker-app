#Requires -Version 5.1
<#
.SYNOPSIS
  GTA6StatTracker - One-shot local install & dev runner (Windows PowerShell)

.DESCRIPTION
  Checks prerequisites, installs dependencies with yarn (fallback npm),
  creates .env.local from .env.example (interactive prompts),
  optionally starts a local MongoDB via docker, then runs the dev server
  on a configurable port (default 3100 to avoid collision with port 3000).

.USAGE
  Right-click -> Run with PowerShell
  OR in a terminal:
    powershell -ExecutionPolicy Bypass -File .\setup.ps1

.NOTES
  Requires: Node.js 18+, and either a local MongoDB OR a MongoDB Atlas connection string.
#>

$ErrorActionPreference = 'Stop'

function Write-Header($msg) {
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Magenta
    Write-Host " $msg" -ForegroundColor Magenta
    Write-Host "============================================================" -ForegroundColor Magenta
}

function Test-Command($cmd) {
    return (Get-Command $cmd -ErrorAction SilentlyContinue) -ne $null
}

function Test-PortFree($port) {
    try {
        $conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        return -not $conn
    } catch {
        # Fallback for older systems
        $listener = [System.Net.Sockets.TcpListener]$port
        try { $listener.Start(); $listener.Stop(); return $true } catch { return $false }
    }
}

Write-Header "GTA6StatTracker - Local Setup"

# ---------- 1. Prereq: Node.js ----------
if (-not (Test-Command node)) {
    Write-Host "ERROR: Node.js is not installed. Get it from https://nodejs.org/ (v18+ recommended)." -ForegroundColor Red
    exit 1
}
$nodeVersion = node -v
Write-Host "Node.js detected: $nodeVersion" -ForegroundColor Green

# ---------- 2. Prereq: yarn (optional, fallback npm) ----------
$pkgManager = 'npm'
if (Test-Command yarn) {
    $pkgManager = 'yarn'
    Write-Host "yarn detected -> will use yarn" -ForegroundColor Green
} else {
    Write-Host "yarn not found -> will use npm (install yarn with: npm i -g yarn)" -ForegroundColor Yellow
}

# ---------- 3. Install dependencies ----------
Write-Header "Installing dependencies"
if ($pkgManager -eq 'yarn') {
    yarn install
} else {
    npm install
}

# ---------- 4. Choose a free port ----------
Write-Header "Choosing dev server port"
$defaultPort = 3100
if (-not (Test-PortFree $defaultPort)) {
    $defaultPort = 3200
    if (-not (Test-PortFree $defaultPort)) { $defaultPort = 4000 }
}
$portAnswer = Read-Host "Port for the dev server [default: $defaultPort]"
if ([string]::IsNullOrWhiteSpace($portAnswer)) {
    $port = $defaultPort
} else {
    $port = [int]$portAnswer
}
if (-not (Test-PortFree $port)) {
    Write-Host "WARNING: Port $port appears to be in use. Pick another port or stop the other service." -ForegroundColor Yellow
    $continue = Read-Host "Continue anyway? [y/N]"
    if ($continue -notmatch '^[Yy]') { exit 1 }
}
Write-Host "Using port: $port" -ForegroundColor Green

# ---------- 5. Create .env.local from template ----------
Write-Header "Configuring environment"
if (Test-Path .env.local) {
    Write-Host ".env.local already exists - keeping your current values (only updating NEXT_PUBLIC_BASE_URL + NEXTAUTH_URL to match port)." -ForegroundColor Yellow
    (Get-Content .env.local) -replace '^NEXT_PUBLIC_BASE_URL=.*', "NEXT_PUBLIC_BASE_URL=http://localhost:$port" | Set-Content .env.local
    (Get-Content .env.local) -replace '^NEXTAUTH_URL=.*', "NEXTAUTH_URL=http://localhost:$port" | Set-Content .env.local
} else {
    if (-not (Test-Path .env.example)) {
        Write-Host "ERROR: .env.example missing" -ForegroundColor Red
        exit 1
    }
    Copy-Item .env.example .env.local

    Write-Host "Let's configure your database connection." -ForegroundColor Cyan
    $useAtlas = Read-Host "Use MongoDB Atlas? [y/N]"
    if ($useAtlas -match '^[Yy]') {
        $atlasUrl = Read-Host "Paste your MongoDB Atlas connection string (mongodb+srv://...)"
        (Get-Content .env.local) -replace '^MONGO_URL=.*', "MONGO_URL=$atlasUrl" | Set-Content .env.local
    } else {
        Write-Host "Using default MONGO_URL=mongodb://localhost:27017 (make sure local MongoDB is running)" -ForegroundColor Yellow
    }

    # Set the NEXT_PUBLIC_BASE_URL and NEXTAUTH_URL to match chosen port
    (Get-Content .env.local) -replace '^NEXT_PUBLIC_BASE_URL=.*', "NEXT_PUBLIC_BASE_URL=http://localhost:$port" | Set-Content .env.local
    (Get-Content .env.local) -replace '^NEXTAUTH_URL=.*', "NEXTAUTH_URL=http://localhost:$port" | Set-Content .env.local

    # Generate auth secret (64 hex chars) and mirror to NEXTAUTH_SECRET
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $bytes = New-Object byte[] 32
    $rng.GetBytes($bytes)
    $hex = -join ($bytes | ForEach-Object { $_.ToString('x2') })
    (Get-Content .env.local) -replace '^AUTH_SECRET=.*', "AUTH_SECRET=$hex" | Set-Content .env.local
    (Get-Content .env.local) -replace '^NEXTAUTH_SECRET=.*', "NEXTAUTH_SECRET=$hex" | Set-Content .env.local
    Write-Host "AUTH_SECRET + NEXTAUTH_SECRET generated automatically" -ForegroundColor Green

    Write-Host ".env.local created. Review/edit if needed." -ForegroundColor Green
}

# ---------- 6. Optional: spin up local MongoDB in Docker ----------
Write-Header "Checking MongoDB"
$envMongo = (Get-Content .env.local | Where-Object { $_ -match '^MONGO_URL=' }) -replace '^MONGO_URL=', ''
if ($envMongo -match '^mongodb://localhost') {
    if (Test-Command docker) {
        $running = docker ps --filter 'name=gta6-mongo' --format '{{.Names}}'
        if ($running -ne 'gta6-mongo') {
            $launch = Read-Host "Start a local MongoDB via Docker? [Y/n]"
            if ($launch -notmatch '^[Nn]') {
                docker rm -f gta6-mongo 2>$null | Out-Null
                docker run -d --name gta6-mongo -p 27017:27017 mongo:7 | Out-Null
                Write-Host "Docker mongo container 'gta6-mongo' started on :27017" -ForegroundColor Green
                Start-Sleep -Seconds 2
            }
        } else {
            Write-Host "Docker container 'gta6-mongo' already running" -ForegroundColor Green
        }
    } else {
        Write-Host "Docker not detected - make sure a local MongoDB is running on :27017, or use Atlas" -ForegroundColor Yellow
    }
}

# ---------- 7. Launch dev server on chosen port ----------
Write-Header "Starting dev server"
Write-Host "-> App will be available at http://localhost:$port" -ForegroundColor Cyan
Write-Host "-> Press Ctrl+C to stop" -ForegroundColor Cyan
Start-Sleep -Seconds 1
# Call next directly with the chosen port (bypasses package.json hardcoded ports)
if ($pkgManager -eq 'yarn') {
    yarn next dev --hostname 0.0.0.0 --port $port
} else {
    npx next dev --hostname 0.0.0.0 --port $port
}
