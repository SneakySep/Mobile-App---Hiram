#requires -Version 5.1
<#
.SYNOPSIS
  Restore a Hiram SQL dump into the Docker MySQL database.

.DESCRIPTION
  This overwrites the target database. Take a fresh backup first, then confirm
  interactively (or pass -Force in a deliberate automated job).

  From the repository root:
    .\scripts\restore-db.ps1 -File .\backups\hiram-20261211-120000.sql
    .\scripts\restore-db.ps1 -File .\backups\hiram-....sql -Force

  To rehearse a restore without touching the live ledger, create a scratch
  database and point -DbName at it (see README).
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$File,
    [string]$DbUser = 'root',
    [string]$DbPass = 'hiramroot',
    [string]$DbName = 'hiram_db',
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent

if (-not (Test-Path -LiteralPath $File)) {
    throw "SQL file not found: $File"
}

if (-not $Force) {
    $answer = Read-Host "This overwrites database '$DbName'. Type RESTORE to continue"
    if ($answer -cne 'RESTORE') {
        Write-Host 'Restore cancelled.'
        exit 1
    }
}

$sql = [System.IO.File]::ReadAllText((Resolve-Path -LiteralPath $File))
$previousPipelineEncoding = $OutputEncoding

Push-Location $root
try {
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $sql | & docker compose exec -T db mysql `
        "-u$DbUser" "-p$DbPass" --default-character-set=utf8mb4 $DbName

    if ($LASTEXITCODE -ne 0) {
        throw "mysql restore failed with exit code $LASTEXITCODE."
    }

    Write-Host "[ok] restored $File into database $DbName"
} finally {
    $OutputEncoding = $previousPipelineEncoding
    Pop-Location
}