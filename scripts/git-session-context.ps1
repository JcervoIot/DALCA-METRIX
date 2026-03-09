Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Run-Git {
  param([string]$Args)
  $result = git $Args 2>$null
  return $result
}

$inside = Run-Git "rev-parse --is-inside-work-tree"
if (-not $inside -or $inside.Trim() -ne "true") {
  throw "Este directorio no es un repositorio Git."
}

$branch = (Run-Git "branch --show-current").Trim()
$headShort = (Run-Git "rev-parse --short HEAD").Trim()
$headLine = (Run-Git "log --oneline --decorate -n 1").Trim()
$dirty = (Run-Git "status --porcelain")
$hasChanges = -not [string]::IsNullOrWhiteSpace($dirty)
$checkpoints = Run-Git "tag -l checkpoint-* --sort=-creatordate"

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
    $lastHeader = $headers[-1].Line
    Write-Host ""
    Write-Host "Ultima sesion registrada en AVANCES.md:"
    Write-Host $lastHeader
  }
}
