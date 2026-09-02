import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

function toWslPath(windowsPath) {
  const resolved = path.resolve(windowsPath);
  const match = resolved.match(/^([A-Za-z]):\\(.*)$/);
  assert.ok(match, `Expected an absolute Windows path, received ${resolved}`);
  return `/mnt/${match[1].toLowerCase()}/${match[2].replaceAll('\\', '/')}`;
}

function runWslScript(relativePath, ...args) {
  const scriptPath = toWslPath(relativePath);
  return spawnSync(
    'wsl.exe',
    ['-d', 'Ubuntu-22.04', '-u', 'root', '-e', 'bash', scriptPath, ...args],
    { cwd: process.cwd(), encoding: 'utf8', timeout: 30_000 },
  );
}

test('bootstrap dry-run validates WSL and reports the signed installation plan', () => {
  const result = runWslScript('scripts/local/wsl/bootstrap-runtime.sh', '--dry-run');

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const report = JSON.parse(result.stdout.trim());
  assert.equal(report.distribution, 'Ubuntu');
  assert.match(report.version, /^22\.04/);
  assert.equal(report.systemd, true);
  assert.equal(report.dockerRepository, 'https://download.docker.com/linux/ubuntu');
  assert.deepEqual(report.dockerPackages, [
    'docker-ce',
    'docker-ce-cli',
    'containerd.io',
    'docker-buildx-plugin',
    'docker-compose-plugin',
  ]);
  assert.equal(report.supabaseReleaseApi, 'https://api.github.com/repos/supabase/cli/releases/latest');
  assert.equal(report.supabaseAssetPattern, '^supabase_[0-9.]+_linux_amd64[.]deb$');
});
