Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Ensure-Success {
  param([string]$CommandName)
  if ($LASTEXITCODE -ne 0) {
    throw "Fallo al ejecutar: $CommandName"
  }
}

 $inside = git rev-parse --is-inside-work-tree 2>$null
Ensure-Success "git rev-parse"
if (-not $inside -or $inside.Trim() -ne "true") {
  throw "Este directorio no es un repositorio Git."
}

$branch = (git branch --show-current).Trim()
Ensure-Success "git branch --show-current"
$headShort = (git rev-parse --short HEAD).Trim()
Ensure-Success "git rev-parse --short HEAD"
$headLine = (git log --oneline --decorate -n 1).Trim()
Ensure-Success "git log --oneline"
$dirty = git status --porcelain
Ensure-Success "git status --porcelain"
$hasChanges = -not [string]::IsNullOrWhiteSpace($dirty)
$checkpoints = git tag -l "checkpoint-*" --sort=-creatordate
Ensure-Success "git tag -l"

Write-Host "=== CONTEXTO DE SESION DALCA-METRIX ==="
Write-Host "Branch: $branch"
Write-Host "HEAD: $headShort"
Write-Host "Ultimo commit: $headLine"
Write-Host ("Cambios pendientes: " + ($(if ($hasChanges) { "SI" } else { "NO" })))

Write-Host ""
Write-Host "Checkpoints recientes:"
if ([string]::IsNullOrWhiteSpace($checkpoints)) {
  Write-Host "- (sin tags checkpoint-*)"
} else {
  $lines = $checkpoints -split "`r?`n" | Where-Object { $_.Trim() -ne "" } | Select-Object -First 5
  foreach ($line in $lines) {
    Write-Host "- $line"
  }
}

$avancesPath = Join-Path (Get-Location) "AVANCES.md"
if (Test-Path $avancesPath) {
  $headers = Select-String -Path $avancesPath -Pattern "^## "
  if ($headers) {
    $lastHeader = $headers[0].Line
    Write-Host ""
    Write-Host "Ultima sesion registrada en AVANCES.md:"
    Write-Host $lastHeader
  }
}
