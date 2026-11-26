[CmdletBinding()]
param(
  [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$NoxRepository = (Resolve-Path -LiteralPath (Join-Path $ProjectRoot "..\..")).Path
$NoxPython = Join-Path $NoxRepository ".venv\Scripts\python.exe"
$NoxHealthUrl = "http://127.0.0.1:8080/health"
$HubUrl = "http://127.0.0.1:3000"

function Test-LocalEndpoint([string]$Url) {
  try {
    $response = Invoke-WebRequest -Uri $Url -TimeoutSec 1 -UseBasicParsing
    return $response.StatusCode -ge 200 -and $response.StatusCode -lt 500
  } catch {
    return $false
  }
}

function Wait-ForEndpoint([string]$Url, [int]$Attempts = 60) {
  for ($attempt = 0; $attempt -lt $Attempts; $attempt++) {
    if (Test-LocalEndpoint $Url) {
      return $true
    }
    Start-Sleep -Milliseconds 250
  }
  return $false
}

try {
  $distIndex = Join-Path $ProjectRoot "dist\index.html"
  $serverScript = Join-Path $ProjectRoot "server.mjs"
  if (-not (Test-Path -LiteralPath $distIndex -PathType Leaf)) {
    throw "Chemistry Hub has not been built. Run npm run build in $ProjectRoot first."
  }
  if (-not (Test-Path -LiteralPath $serverScript -PathType Leaf)) {
    throw "The local Chemistry Hub server is missing: $serverScript"
  }

  if (-not (Test-LocalEndpoint $NoxHealthUrl)) {
    if (-not (Test-Path -LiteralPath $NoxPython -PathType Leaf)) {
      throw "The Nox Python environment is missing. Create $NoxRepository\.venv and install requirements.txt first."
    }
    if (-not (Test-Path -LiteralPath (Join-Path $NoxRepository "api\main.py") -PathType Leaf)) {
      throw "The Nox API was not found at $NoxRepository."
    }

    Start-Process `
      -FilePath $NoxPython `
      -ArgumentList @("-m", "uvicorn", "api.main:app", "--host", "127.0.0.1", "--port", "8080") `
      -WorkingDirectory $NoxRepository `
      -WindowStyle Hidden | Out-Null
    if (-not (Wait-ForEndpoint $NoxHealthUrl)) {
      throw "The local Nox API did not start at $NoxHealthUrl."
    }
  }

  if (-not (Test-LocalEndpoint $HubUrl)) {
    $nodeExecutable = (Get-Command node.exe -ErrorAction Stop).Source
    Start-Process -FilePath $nodeExecutable -ArgumentList @("server.mjs") -WorkingDirectory $ProjectRoot -WindowStyle Hidden | Out-Null
    if (-not (Wait-ForEndpoint $HubUrl)) {
      throw "Chemistry Hub did not start at $HubUrl."
    }
  }

  if (-not $NoBrowser) {
    Start-Process $HubUrl | Out-Null
  }
} catch {
  Add-Type -AssemblyName PresentationFramework
  [System.Windows.MessageBox]::Show(
    $_.Exception.Message,
    "Kemitek Chemistry Hub",
    [System.Windows.MessageBoxButton]::OK,
    [System.Windows.MessageBoxImage]::Error
  ) | Out-Null
}
