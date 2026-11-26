[CmdletBinding()]
param([switch]$NoBrowser)
$ErrorActionPreference = "Stop"
$Repository = Split-Path -Parent $PSScriptRoot
$Python = Join-Path $Repository ".venv\Scripts\python.exe"
if (-not (Test-Path -LiteralPath $Python)) { $Python = (Get-Command python -ErrorAction Stop).Source }
$RunDirectory = Join-Path $Repository ".run\gascalc"
New-Item -ItemType Directory -Path $RunDirectory -Force | Out-Null
$Url = "http://127.0.0.1:8091/"
$Running = $false
try { $Running = (Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 1).StatusCode -eq 200 } catch {}
if (-not $Running) {
    Start-Process -FilePath $Python -ArgumentList @("-m", "http.server", "8091", "--bind", "127.0.0.1", "--directory", "chemlab/web/gascalc") -WorkingDirectory $Repository -WindowStyle Hidden -RedirectStandardOutput (Join-Path $RunDirectory "server.out.log") -RedirectStandardError (Join-Path $RunDirectory "server.error.log") | Out-Null
}
if (-not $NoBrowser) { Start-Process ($Url + "#parr") }
Write-Output ($Url + "#parr")
