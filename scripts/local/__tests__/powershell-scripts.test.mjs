import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';

const scripts = [
  'scripts/local/Start-AspireLocal.ps1',
  'scripts/local/Stop-AspireLocal.ps1',
  'scripts/local/Install-AspireShortcut.ps1',
];

test('PowerShell parses every local runtime script', () => {
  for (const relativePath of scripts) {
    const fullPath = path.resolve(relativePath).replaceAll("'", "''");
    const command = `$errors=$null; [System.Management.Automation.Language.Parser]::ParseFile('${fullPath}',[ref]$null,[ref]$errors) | Out-Null; if ($errors.Count) { $errors | ForEach-Object { Write-Error $_ }; exit 1 }`;
    const result = spawnSync('powershell.exe', ['-NoProfile', '-Command', command], {
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
  }
});

test('launcher uses PID ownership, hidden services, keepalive, and endpoint waits', () => {
  const source = readFileSync(scripts[0], 'utf8');
  assert.match(source, /function Wait-Endpoint/);
  assert.match(source, /Get-Process -Id/);
  assert.match(source, /-WindowStyle Hidden/);
  assert.match(source, /sleep[^\r\n]+infinity/);
  assert.match(source, /http:\/\/127[.]0[.]0[.]1:54321\/auth\/v1\/health/);
  assert.match(source, /http:\/\/127[.]0[.]0[.]1:8000\/healthz/);
  assert.match(source, /http:\/\/localhost:5000\/api\/health/);
  assert.match(source, /scripts\\local\\start-desktop[.]mjs/);
  assert.match(source, /Start-Process 'http:\/\/localhost:5000\/'/);
  assert.doesNotMatch(source, /Start-Sleep\s+-Seconds/);
  assert.doesNotMatch(source, /Get-Content[^\r\n]+[.]env/);
});

test('stop script terminates recorded PIDs only', () => {
  const source = readFileSync(scripts[1], 'utf8');
  assert.match(source, /Get-Content -LiteralPath \$pidFile/);
  assert.match(source, /Stop-Process -Id \$processId/);
  assert.doesNotMatch(source, /Get-Process\s+(node|python)/i);
  assert.doesNotMatch(source, /taskkill/i);
});

test('shortcut launches the supported script from the Windows desktop', () => {
  const source = readFileSync(scripts[2], 'utf8');
  assert.match(source, /WScript[.]Shell/);
  assert.match(source, /Aspire Local[.]lnk/);
  assert.match(source, /Start-AspireLocal[.]ps1/);
  assert.match(source, /-ExecutionPolicy Bypass -File/);
});
