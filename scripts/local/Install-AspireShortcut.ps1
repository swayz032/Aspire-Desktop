[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$launcher = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'Start-AspireLocal.ps1')).Path
$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'Aspire Local.lnk'
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = (Get-Command powershell.exe -ErrorAction Stop).Source
$shortcut.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$launcher`""
$shortcut.WorkingDirectory = $repoRoot
$shortcut.Description = 'Launch the permanent local Aspire homepage and services'
$shortcut.IconLocation = "$env:SystemRoot\System32\shell32.dll,14"
$shortcut.Save()

Write-Host "Aspire Local shortcut installed: $shortcutPath"
