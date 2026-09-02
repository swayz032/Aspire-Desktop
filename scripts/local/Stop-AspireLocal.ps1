[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$runtimeRoot = Join-Path $env:LOCALAPPDATA 'AspireLocal'
$runDirectory = Join-Path $runtimeRoot 'run'
$logDirectory = Join-Path $runtimeRoot 'logs'

function Stop-RecordedProcess {
    param([Parameter(Mandatory = $true)][string]$Name)
    $pidFile = Join-Path $runDirectory "$Name.pid"
    if (-not (Test-Path -LiteralPath $pidFile)) { return }
    $rawPid = (Get-Content -LiteralPath $pidFile -Raw).Trim()
    $processId = 0
    if ([int]::TryParse($rawPid, [ref]$processId)) {
        $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
        if ($process) { Stop-Process -Id $processId -Force }
    }
    Remove-Item -LiteralPath $pidFile -Force
}

Stop-RecordedProcess -Name 'desktop'
Stop-RecordedProcess -Name 'orchestrator'

$supabaseOut = Join-Path $logDirectory 'supabase-stop.out.log'
$supabaseErr = Join-Path $logDirectory 'supabase-stop.err.log'
New-Item -ItemType Directory -Force -Path $logDirectory | Out-Null
$stop = Start-Process -FilePath 'wsl.exe' `
    -ArgumentList @('-d', 'Ubuntu-22.04', '-e', 'supabase', 'stop', '--workdir', '/home/swayz032/aspire-local') `
    -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput $supabaseOut -RedirectStandardError $supabaseErr
if ($stop.ExitCode -ne 0) { Write-Warning "Supabase stop returned $($stop.ExitCode); see $supabaseErr" }

Stop-RecordedProcess -Name 'wsl-keepalive'
Write-Host 'Aspire Local is stopped. Local data and backups were preserved.'
