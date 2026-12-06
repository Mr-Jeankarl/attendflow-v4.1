<#
.SYNOPSIS
  Publie MyChord 4.8.0 sur la branche main du dépôt GitHub attendflow-v4.1
  en conservant l'historique existant d'AttendFlow.
#>
param(
  [string]$RepoUrl = "https://github.com/Mr-Jeankarl/attendflow-v4.1.git",
  [string]$Branch = "main",
  [string]$CommitMessage = "Mise a jour MyChord 4.8.0 (evolution d'AttendFlow)"
)

$ErrorActionPreference = "Continue"
$CodeSource = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path (Join-Path $CodeSource "package.json"))) {
  throw "Dossier code-source introuvable : $CodeSource"
}

function Invoke-Git {
  param([Parameter(ValueFromRemainingArguments = $true)][string[]]$GitArgs)
  & git @GitArgs
  if ($LASTEXITCODE -ne 0) {
    throw "Echec git ($LASTEXITCODE) : git $($GitArgs -join ' ')"
  }
}

$TempRepo = Join-Path $env:TEMP ("mychord-publish-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
Write-Host "1/4 Clonage de $RepoUrl..." -ForegroundColor Cyan

try {
  & git clone --branch $Branch --single-branch $RepoUrl $TempRepo
  if ($LASTEXITCODE -ne 0) {
    if (Test-Path $TempRepo) { Remove-Item -Recurse -Force $TempRepo }
    Invoke-Git clone $RepoUrl $TempRepo
    Push-Location $TempRepo
    try {
      Invoke-Git checkout -B $Branch
    } finally {
      Pop-Location
    }
  }

  Write-Host "2/4 Remplacement des fichiers par MyChord 4.8.0 (historique .git conserve)..." -ForegroundColor Cyan
  Get-ChildItem -Force $TempRepo | Where-Object { $_.Name -ne ".git" } | Remove-Item -Recurse -Force

  $robocopyArgs = @(
    $CodeSource,
    $TempRepo,
    "/E",
    "/NFL", "/NDL", "/NJH", "/NJS",
    "/XD", "node_modules", "build", ".wrangler", ".git", "target", "gen", ".gradle",
    "/XF", ".dev.vars", ".env", ".env.local", "*.jks", "*.keystore", "*.jks.b64"
  )
  & robocopy @robocopyArgs | Out-Null
  if ($LASTEXITCODE -ge 8) {
    throw "Erreur robocopy (code $LASTEXITCODE)."
  }

  $extraPaths = @(
    "android\app\src\main\assets\public",
    "android\local.properties"
  )
  foreach ($rel in $extraPaths) {
    $p = Join-Path $TempRepo $rel
    if (Test-Path $p) { Remove-Item -Recurse -Force $p }
  }

  Write-Host "3/4 Preparation du commit sur '$Branch'..." -ForegroundColor Cyan
  Push-Location $TempRepo
  try {
    Invoke-Git add -A
    $changes = & git status --porcelain
    if (-not $changes) {
      Write-Host "Aucun changement a pousser : le depot est deja a jour." -ForegroundColor Yellow
      exit 0
    }
    Invoke-Git commit -m $CommitMessage

    Write-Host "4/4 Envoi vers GitHub (origin $Branch)..." -ForegroundColor Cyan
    Invoke-Git push -u origin $Branch
  } finally {
    Pop-Location
  }

  Write-Host "`nSucces ! MyChord 4.8.0 est maintenant sur '$Branch' ($RepoUrl)." -ForegroundColor Green
} finally {
  if (Test-Path $TempRepo) {
    Remove-Item -Recurse -Force $TempRepo -ErrorAction SilentlyContinue
  }
}
