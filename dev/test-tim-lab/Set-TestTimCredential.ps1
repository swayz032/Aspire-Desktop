# Run interactively on Aspire PC, not through a chat or command argument.
# Windows DPAPI protects the credential for this Windows user. No source/env file is changed.
$ErrorActionPreference = 'Stop'
$secret = Read-Host 'Enter the NEW dedicated ElevenLabs Test Tim API key (hidden)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
  $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  $sub = Invoke-RestMethod -Uri 'https://api.elevenlabs.io/v1/user/subscription' -Headers @{'xi-api-key'=$key}
  $sub | Select-Object tier,character_count,character_limit,status,can_extend_character_limit | Format-List
  $answer = Read-Host 'Is this the intended separate Test Tim account? Type TEST-TIM to store the encrypted key'
  if ($answer -ne 'TEST-TIM') { Write-Host 'No credential stored.'; return }
  $dir = Join-Path $env:LOCALAPPDATA 'Aspire\TestTim'
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  $secret | ConvertFrom-SecureString | Set-Content -LiteralPath (Join-Path $dir 'elevenlabs.dpapi') -Encoding ascii
  Write-Host 'Dedicated credential encrypted for the current Windows user. No agent created and no conversation started.'
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  Remove-Variable key -ErrorAction SilentlyContinue
  $secret.Dispose()
}
