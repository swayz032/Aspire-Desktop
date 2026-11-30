[CmdletBinding()]
param(
    [switch]$NoBrowser,
    [switch]$ForceBuild
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$backendRoot = (Resolve-Path -LiteralPath (Join-Path $repoRoot '..\backend\orchestrator')).Path
$runtimeRoot = Join-Path $env:LOCALAPPDATA 'AspireLocal'
$runDirectory = Join-Path $runtimeRoot 'run'
$logDirectory = Join-Path $runtimeRoot 'logs'
New-Item -ItemType Directory -Force -Path $runDirectory, $logDirectory | Out-Null

function Wait-Endpoint {
    param(
        [Parameter(Mandatory = $true)][string]$Uri,
        [int]$TimeoutSeconds = 180
    )
    $timer = [Diagnostics.Stopwatch]::StartNew()
    while ($timer.Elapsed.TotalSeconds -lt $TimeoutSeconds) {
        try {
            $response = Invoke-WebRequest -Uri $Uri -UseBasicParsing -TimeoutSec 4
            if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) { return }
        } catch {
            # Service may still be starting.
        }
        Start-Sleep -Milliseconds 500
    }
    throw "Timed out waiting for $Uri"
}

function Test-Endpoint {
    param([Parameter(Mandatory = $true)][string]$Uri)
    try {
        $response = Invoke-WebRequest -Uri $Uri -UseBasicParsing -TimeoutSec 3
        return $response.StatusCode -ge 200 -and $response.StatusCode -lt 500
    } catch {
        return $false
    }
}

function Get-RecordedProcess {
    param([Parameter(Mandatory = $true)][string]$Name)
    $pidFile = Join-Path $runDirectory "$Name.pid"
    if (-not (Test-Path -LiteralPath $pidFile)) { return $null }
    $rawPid = (Get-Content -LiteralPath $pidFile -Raw).Trim()
    $processId = 0
    if (-not [int]::TryParse($rawPid, [ref]$processId)) { return $null }
    return Get-Process -Id $processId -ErrorAction SilentlyContinue
}

function Start-TrackedProcess {
    param(
        [Parameter(Mandatory = $true)][string]$Name,
        [Parameter(Mandatory = $true)][string]$FilePath,
        [Parameter(Mandatory = $true)][string[]]$ArgumentList,
        [Parameter(Mandatory = $true)][string]$WorkingDirectory
    )
    $existing = Get-RecordedProcess -Name $Name
    if ($existing) { return $existing }
    $stdout = Join-Path $logDirectory "$Name.out.log"
    $stderr = Join-Path $logDirectory "$Name.err.log"
    $process = Start-Process -FilePath $FilePath -ArgumentList $ArgumentList `
        -WorkingDirectory $WorkingDirectory -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    Set-Content -LiteralPath (Join-Path $runDirectory "$Name.pid") -Value $process.Id
    return $process
}

if (-not (Get-RecordedProcess -Name 'wsl-keepalive')) {
    Start-TrackedProcess -Name 'wsl-keepalive' -FilePath 'wsl.exe' `
        -ArgumentList @('-d', 'Ubuntu-22.04', '-e', 'sleep', 'infinity') `
        -WorkingDirectory $repoRoot | Out-Null
}

$authHealth = 'http://127.0.0.1:54321/auth/v1/health'
if (-not (Test-Endpoint -Uri $authHealth)) {
    $wslScript = '/mnt/c/Users/tonio/Projects/myapp/Aspire-desktop/scripts/local/wsl/configure-supabase.sh'
    $supabaseOut = Join-Path $logDirectory 'supabase-start.out.log'
    $supabaseErr = Join-Path $logDirectory 'supabase-start.err.log'
    $supabase = Start-Process -FilePath 'wsl.exe' `
        -ArgumentList @('-d', 'Ubuntu-22.04', '-e', 'bash', $wslScript) `
        -WorkingDirectory $repoRoot -WindowStyle Hidden -Wait -PassThru `
        -RedirectStandardOutput $supabaseOut -RedirectStandardError $supabaseErr
    if ($supabase.ExitCode -ne 0) { throw "Local Supabase failed to start; see $supabaseErr" }
}
Wait-Endpoint -Uri $authHealth -TimeoutSeconds 180

$backendHealth = 'http://127.0.0.1:8000/healthz'
if (-not (Test-Endpoint -Uri $backendHealth)) {
    $oldDotenv = $env:ASPIRE_ENABLE_LOCAL_DOTENV
    $oldPythonPath = $env:PYTHONPATH
    try {
        $env:ASPIRE_ENABLE_LOCAL_DOTENV = '1'
        $env:PYTHONPATH = Join-Path $backendRoot 'src'
        $python = (Get-Command python.exe -ErrorAction Stop).Source
        Start-TrackedProcess -Name 'orchestrator' -FilePath $python `
            -ArgumentList @('-m', 'uvicorn', 'aspire_orchestrator.server:app', '--host', '127.0.0.1', '--port', '8000') `
            -WorkingDirectory $backendRoot | Out-Null
    } finally {
        $env:ASPIRE_ENABLE_LOCAL_DOTENV = $oldDotenv
        $env:PYTHONPATH = $oldPythonPath
    }
}
Wait-Endpoint -Uri $backendHealth -TimeoutSeconds 180

function Test-BuildRequired {
    if ($ForceBuild) { return $true }
    $output = Join-Path $repoRoot 'dist\index.html'
    if (-not (Test-Path -LiteralPath $output)) { return $true }
    $builtAt = (Get-Item -LiteralPath $output).LastWriteTimeUtc
    $sourceRoots = @('app', 'components', 'contexts', 'hooks', 'lib', 'server', 'scripts\build-static.mjs', 'package.json', 'app.json')
    foreach ($relativePath in $sourceRoots) {
        $candidate = Join-Path $repoRoot $relativePath
        if (-not (Test-Path -LiteralPath $candidate)) { continue }
        $item = Get-Item -LiteralPath $candidate
        if (-not $item.PSIsContainer -and $item.LastWriteTimeUtc -gt $builtAt) { return $true }
        if ($item.PSIsContainer) {
            $newer = Get-ChildItem -LiteralPath $candidate -Recurse -File | Where-Object { $_.LastWriteTimeUtc -gt $builtAt } | Select-Object -First 1
            if ($newer) { return $true }
        }
    }
    return $false
}

if (Test-BuildRequired) {
    $buildOut = Join-Path $logDirectory 'desktop-build.out.log'
    $buildErr = Join-Path $logDirectory 'desktop-build.err.log'
    $build = Start-Process -FilePath 'pnpm.cmd' -ArgumentList @('build') `
        -WorkingDirectory $repoRoot -WindowStyle Hidden -Wait -PassThru `
        -RedirectStandardOutput $buildOut -RedirectStandardError $buildErr
    if ($build.ExitCode -ne 0) { throw "Aspire Desktop build failed; see $buildErr" }
}

$desktopHealth = 'http://localhost:5000/api/health'
if (-not (Test-Endpoint -Uri $desktopHealth)) {
    $node = (Get-Command node.exe -ErrorAction Stop).Source
    $tsx = Join-Path $repoRoot 'node_modules\tsx\dist\cli.mjs'
    if (-not (Test-Path -LiteralPath $tsx)) { throw 'tsx is not installed; run pnpm install' }
    $desktopBootstrap = Join-Path $repoRoot 'scripts\local\start-desktop.mjs'
    Start-TrackedProcess -Name 'desktop' -FilePath $node `
        -ArgumentList @($tsx, $desktopBootstrap) -WorkingDirectory $repoRoot | Out-Null
}
Wait-Endpoint -Uri $desktopHealth -TimeoutSeconds 180

Write-Host 'Aspire Local is ready at http://localhost:5000/'
if (-not $NoBrowser) {
    Start-Process 'http://localhost:5000/'
}
