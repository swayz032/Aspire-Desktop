// Test Adam credential. Default: a dedicated OpenAI dev key stored by Set-TestAdamCredential.ps1 with
// Windows DPAPI (current user only) at %LOCALAPPDATA%\Aspire\TestAdam\openai.dpapi. Alternative, only when
// the founder approval record names it (`credentialSource`): read one named variable from an existing local
// env file in place — no copy is made. The key is never printed, logged or written anywhere.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';

export const CREDENTIAL_PATH = join(process.env.LOCALAPPDATA ?? '', 'Aspire', 'TestAdam', 'openai.dpapi');

export class CredentialError extends Error {
  constructor(message) { super(`CREDENTIAL_MISSING: ${message}`); this.code = 'CREDENTIAL_MISSING'; }
}

export const hasCredential = (path = CREDENTIAL_PATH) => process.platform === 'win32' && existsSync(path);

/** Decrypts the DPAPI blob in a child PowerShell; the key only ever lives in this process's memory. */
export function loadCredential(path = CREDENTIAL_PATH) {
  if (!hasCredential(path)) throw new CredentialError('no Test Adam key stored — run dev/test-adam-lab/Set-TestAdamCredential.ps1 in your own PowerShell window');
  const script = [
    "$ErrorActionPreference='Stop'",
    // Trim: Set-Content writes a trailing newline that ConvertTo-SecureString rejects.
    `$s = (Get-Content -LiteralPath '${path.replace(/'/g, "''")}' -Raw).Trim() | ConvertTo-SecureString`,
    '$p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)',
    'try { [Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }',
  ].join('; ');
  let key;
  try {
    key = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  } catch {
    throw new CredentialError('the stored key could not be decrypted for this Windows user');
  }
  key = key.trim();
  if (key.length < 20) throw new CredentialError('the stored key is empty or malformed');
  return key;
}

/** Reads `name` from a local env file in place (founder-directed source). Relative paths resolve from `base`. */
export function loadCredentialFromEnvFile({ envFile, name }, base = import.meta.dirname) {
  if (!envFile || !/^[A-Z][A-Z0-9_]*$/.test(name ?? '')) throw new CredentialError('credentialSource needs envFile and an UPPER_CASE variable name');
  const path = isAbsolute(envFile) ? envFile : resolve(base, envFile);
  if (!existsSync(path)) throw new CredentialError(`env file not found: ${path}`);
  const line = readFileSync(path, 'utf8').split(/\r?\n/).find((l) => new RegExp(`^\\s*(export\\s+)?${name}\\s*=`).test(l));
  const key = line ? line.slice(line.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '') : '';
  if (key.length < 20) throw new CredentialError(`${name} is missing or empty in ${path}`);
  return key;
}

/** Credential for a run: the approval record's named source when present, else the DPAPI store. */
export const credentialFor = (approval) => (approval?.credentialSource ? loadCredentialFromEnvFile(approval.credentialSource) : loadCredential());
