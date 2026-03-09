param(
  [string]$Message = "chore: checkpoint de sesion",
  [string]$TagNote = "Checkpoint fin de sesion"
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

$status = git status --porcelain
Ensure-Success "git status"

if ($status) {
  git add -A
  Ensure-Success "git add -A"

  git commit -m $Message
  Ensure-Success "git commit"
} else {
  Write-Host "No hay cambios para commit. Se creara tag sobre HEAD actual."
}

$stamp = Get-Date -Format "yyyy-MM-dd-HHmm"
$baseTag = "checkpoint-$stamp"
$tag = $baseTag
$counter = 1

while ($true) {
  git rev-parse -q --verify "refs/tags/$tag" *> $null
  if ($LASTEXITCODE -ne 0) {
    break
  }
  $tag = "$baseTag-$counter"
  $counter++
}

$tagMessage = "$TagNote ($tag)"
git tag -a $tag -m $tagMessage
Ensure-Success "git tag"

$head = git rev-parse --short HEAD
Ensure-Success "git rev-parse --short HEAD"

Write-Host "Checkpoint creado: $tag"
Write-Host "Commit actual: $head"
