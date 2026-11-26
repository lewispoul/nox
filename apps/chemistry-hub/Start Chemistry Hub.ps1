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
$RunDirectory = Join-Path $NoxRepository ".run\chemistry-hub"
$RequirementsPath = Join-Path $NoxRepository "requirements.txt"
$env:NOX_JOBS_STORE = "sqlite"
$env:NOX_STATE_DB = Join-Path $NoxRepository ".nox-data\chemistry_hub.sqlite3"

function Test-LocalEndpoint([string]$Url) {
  try {
    $response = Invoke-WebRequest -Uri $Url -TimeoutSec 1 -UseBasicParsing
    return $response.StatusCode -ge 200 -and $response.StatusCode -lt 500
  } catch {
    return $false
  }
}

function Wait-ForEndpoint([string]$Url, [int]$Attempts = 120) {
  for ($attempt = 0; $attempt -lt $Attempts; $attempt++) {
    if (Test-LocalEndpoint $Url) {
      return $true
    }
    Start-Sleep -Milliseconds 250
  }
  return $false
}

function Test-NativeNoxRuntime {
  if (-not (Test-Path -LiteralPath $NoxPython -PathType Leaf)) {
    return $false
  }

  $probeOut = Join-Path $RunDirectory "native-runtime-probe.out.log"
  $probeError = Join-Path $RunDirectory "native-runtime-probe.error.log"
  $probe = Start-Process `
    -FilePath $NoxPython `
    -ArgumentList @('-c', '"import api.main, uvicorn, shutil; from api.services.settings import settings; assert shutil.which(settings.xtb_bin)"') `
    -WorkingDirectory $NoxRepository `
    -Wait `
    -PassThru `
    -WindowStyle Hidden `
    -RedirectStandardOutput $probeOut `
    -RedirectStandardError $probeError
  return $probe.ExitCode -eq 0
}

function Start-NativeNox {
  Start-Process `
    -FilePath $NoxPython `
    -ArgumentList @("-m", "uvicorn", "api.main:app", "--host", "127.0.0.1", "--port", "8080") `
    -WorkingDirectory $NoxRepository `
    -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $RunDirectory "native-api.out.log") `
    -RedirectStandardError (Join-Path $RunDirectory "native-api.error.log") | Out-Null
}

function Start-WslNox {
  $wslExecutable = (Get-Command wsl.exe -ErrorAction Stop).Source
  # --exec passes the Windows path as one literal argument. Without it, the
  # backslashes are interpreted by the WSL shell and the path becomes invalid.
  $wslNoxPath = (& $wslExecutable --exec wslpath -a -u $NoxRepository).Trim()
  $wslLauncher = (& $wslExecutable --exec wslpath -a -u (Join-Path $ProjectRoot "start-nox-wsl.sh")).Trim()
  if (-not $wslNoxPath -or -not $wslLauncher) {
    throw "WSL could not resolve the Nox project path."
  }

  $requirementsHash = (Get-FileHash -LiteralPath $RequirementsPath -Algorithm SHA256).Hash.ToLowerInvariant()
  Start-Process `
    -FilePath $wslExecutable `
    -ArgumentList @("--exec", "bash", $wslLauncher, $wslNoxPath, $requirementsHash) `
    -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $RunDirectory "wsl-api.out.log") `
    -RedirectStandardError (Join-Path $RunDirectory "wsl-api.error.log") | Out-Null
}

try {
  New-Item -ItemType Directory -Path $RunDirectory -Force | Out-Null

  $distIndex = Join-Path $ProjectRoot "dist\index.html"
  $serverScript = Join-Path $ProjectRoot "server.mjs"
  if (-not (Test-Path -LiteralPath $distIndex -PathType Leaf)) {
    throw "Chemistry Hub has not been built. Run npm run build in $ProjectRoot first."
  }
  if (-not (Test-Path -LiteralPath $serverScript -PathType Leaf)) {
    throw "The local Chemistry Hub server is missing: $serverScript"
  }
  if (-not (Test-Path -LiteralPath (Join-Path $NoxRepository "api\main.py") -PathType Leaf)) {
    throw "The Nox API was not found at $NoxRepository."
  }

  if (-not (Test-LocalEndpoint $NoxHealthUrl)) {
    if (Test-NativeNoxRuntime) {
      Start-NativeNox
    } else {
      Start-WslNox
    }
    if (-not (Wait-ForEndpoint $NoxHealthUrl 600)) {
      throw "The local Nox API did not start at $NoxHealthUrl. See $RunDirectory for logs."
    }
  }

  if (-not (Test-LocalEndpoint $HubUrl)) {
    $nodeExecutable = (Get-Command node.exe -ErrorAction Stop).Source
    Start-Process `
      -FilePath $nodeExecutable `
      -ArgumentList @("server.mjs") `
      -WorkingDirectory $ProjectRoot `
      -WindowStyle Hidden `
      -RedirectStandardOutput (Join-Path $RunDirectory "hub.out.log") `
      -RedirectStandardError (Join-Path $RunDirectory "hub.error.log") | Out-Null
    if (-not (Wait-ForEndpoint $HubUrl)) {
      throw "Chemistry Hub did not start at $HubUrl."
    }
  }

  if (-not $NoBrowser) {
    Start-Process $HubUrl | Out-Null
  }
} catch {
  if ($NoBrowser) {
    Write-Error $_.Exception.Message
    exit 1
  }

  Add-Type -AssemblyName PresentationFramework
  [System.Windows.MessageBox]::Show(
    $_.Exception.Message,
    "Chemistry Hub",
    [System.Windows.MessageBoxButton]::OK,
    [System.Windows.MessageBoxImage]::Error
  ) | Out-Null
}
