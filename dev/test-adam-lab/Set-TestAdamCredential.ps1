# Stores a DEDICATED OpenAI dev key for the Test Adam pilot. Run it yourself in your own PowerShell window:
#   powershell -ExecutionPolicy Bypass -File dev\test-adam-lab\Set-TestAdamCredential.ps1
# Use a key from a separate OpenAI project with a low monthly budget — not the orchestrator's key.
# The key is typed hidden, checked against two free model-lookup calls (no tokens billed), then encrypted
# with Windows DPAPI for the current user only. It is never echoed, logged or written in plain text.
$ErrorActionPreference = 'Stop'
$secret = Read-Host 'Paste the dedicated Test Adam OpenAI key (hidden)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
  $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  if ([string]::IsNullOrWhiteSpace($key) -or $key.Length -lt 20) { Write-Host 'Nothing stored: that does not look like an API key.'; return }
  $headers = @{ Authorization = "Bearer $key" }
  foreach ($model in @('gpt-6-luna', 'gpt-5.4')) {
    try {
      $m = Invoke-RestMethod -Uri "https://api.openai.com/v1/models/$model" -Headers $headers -Method Get
      Write-Host ("Model available to this key: {0}" -f $m.id)
    } catch {
      $code = $_.Exception.Response.StatusCode.value__
      Write-Host ("Model NOT available to this key: {0} (HTTP {1})" -f $model, $code)
    }
  }
  $answer = Read-Host 'This key belongs to a separate dev project with its own budget. Type TEST-ADAM to store it encrypted'
  if ($answer -ne 'TEST-ADAM') { Write-Host 'No credential stored.'; return }
  $dir = Join-Path $env:LOCALAPPDATA 'Aspire\TestAdam'
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  $secret | ConvertFrom-SecureString | Set-Content -LiteralPath (Join-Path $dir 'openai.dpapi') -Encoding ascii
  Write-Host 'Stored, encrypted for this Windows user. No model request was made.'
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  Remove-Variable key -ErrorAction SilentlyContinue
  $secret.Dispose()
}
