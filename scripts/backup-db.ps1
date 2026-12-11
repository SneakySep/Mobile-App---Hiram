#requires -Version 5.1
<#
.SYNOPSIS
  Dump the Hiram MySQL database from the Docker stack into a timestamped file.

.DESCRIPTION
  Runs mysqldump inside the compose `db` service, so it uses the same MySQL
  version and credentials as the app. The dump is written as UTF-8 without a
  BOM, which keeps it safe to pipe back into mysql.

  From the repository root:
    .\scripts\backup-db.ps1
    .\scripts\backup-db.ps1 -OutputDir D:\Backups

  For the XAMPP workflow, use mysqldump directly (see README).
#>
param(
    [string]$OutputDir = (Join-Path (Split-Path $PSScriptRoot -Parent) 'backups'),
    [string]$DbUser = 'root',
    [string]$DbPass = 'hiramroot',
    [string]$DbName = 'hiram_db'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent

if (-not (Test-Path -LiteralPath $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$file = Join-Path $OutputDir "hiram-$stamp.sql"
$previousConsoleEncoding = [Console]::OutputEncoding
$previousPipelineEncoding = $OutputEncoding

Push-Location $root
try {
    [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)

    $dump = & docker compose exec -T db mysqldump `
        "-u$DbUser" "-p$DbPass" `
        --single-transaction --routines --triggers `
        --default-character-set=utf8mb4 $DbName

    if ($LASTEXITCODE -ne 0) {
        throw "mysqldump failed with exit code $LASTEXITCODE."
    }

    $text = ($dump -join "`n") + "`n"
    [System.IO.File]::WriteAllText($file, $text, [System.Text.UTF8Encoding]::new($false))

    $size = (Get-Item -LiteralPath $file).Length
    Write-Host "[ok] backup written: $file"
    Write-Host ("     size: {0:N0} bytes" -f $size)
} finally {
    [Console]::OutputEncoding = $previousConsoleEncoding
    $OutputEncoding = $previousPipelineEncoding
    Pop-Location
}