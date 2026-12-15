param([switch]$Production)
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
  if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) { throw 'Node.js 22.18+ requis.' }
  if (-not (Test-Path -LiteralPath 'node_modules/vite/package.json')) {
    npm.cmd install --ignore-scripts
    if ($LASTEXITCODE) { throw 'Installation impossible.' }
  }
  if ($Production) {
    npm.cmd run build
    if ($LASTEXITCODE) { throw 'Compilation impossible.' }
    npm.cmd start
  } else {
    npm.cmd run dev
  }
  if ($LASTEXITCODE) { throw 'Le serveur a quitté avec une erreur.' }
} finally {
  Pop-Location
}
