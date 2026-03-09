param(
  [Parameter(Mandatory = $true)]
  [string]$Ref,

  [string]$BranchName = ""
)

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

if ($inside.Trim() -ne "true") {
  throw "Este directorio no es un repositorio Git."
}

git rev-parse -q --verify "$Ref^{commit}" *> $null
if ($LASTEXITCODE -ne 0) {
  throw "No existe la referencia: $Ref"
}

$dirty = git status --porcelain
Ensure-Success "git status"

if ($dirty) {
  throw "Hay cambios sin confirmar. Haz commit o stash antes de restaurar checkpoint."
}

if (-not $BranchName) {
  $safeRef = ($Ref -replace "[^A-Za-z0-9._-]", "-").ToLower()
  $BranchName = "restore/$safeRef"
}

git switch -c $BranchName $Ref
Ensure-Success "git switch"

$head = git rev-parse --short HEAD
Ensure-Success "git rev-parse --short HEAD"

Write-Host "Checkpoint restaurado en nueva rama: $BranchName"
Write-Host "HEAD: $head"
