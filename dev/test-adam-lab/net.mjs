// Network guard. Offline runs: any fetch (or node http/https request) throws and is counted.
// Live pilot: only HTTPS fetches to the allow-listed hosts (api.openai.com) pass; everything else —
// other hosts, plain http, node http/https — is still denied and counted.
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';

export class NetworkDeniedError extends Error {
  constructor(target) { super(`NETWORK_DENIED: lab refused a request to ${target}`); this.code = 'NETWORK_DENIED'; }
}

const targetOf = (input) => (typeof input === 'string' ? input : input?.url ?? String(input ?? 'unknown'));

export function installNetworkGuard({ allowHosts = [] } = {}) {
  const attempts = [];
  const allowed = [];
  const saved = { fetch: globalThis.fetch, http: http.request, https: https.request, httpGet: http.get, httpsGet: https.get };
  const deny = (target) => { attempts.push(String(target)); throw new NetworkDeniedError(target); };
  globalThis.fetch = async (input, init) => {
    const target = targetOf(input);
    let url = null;
    try { url = new URL(target); } catch { url = null; }
    if (url && url.protocol === 'https:' && allowHosts.includes(url.hostname)) {
      allowed.push(`${url.hostname}${url.pathname}`);
      return saved.fetch(input, init);
    }
    return deny(target);
  };
  http.request = http.get = (o) => deny(typeof o === 'string' ? o : o?.host ?? o?.hostname ?? 'http');
  https.request = https.get = (o) => deny(typeof o === 'string' ? o : o?.host ?? o?.hostname ?? 'https');
  // ESM named exports of built-ins (import { request } / await import('node:https')) only see the
  // patch after a sync — without it, namespace imports would still reach the network.
  syncBuiltinESMExports();
  return {
    attempts,
    allowed,
    restore() { globalThis.fetch = saved.fetch; http.request = saved.http; https.request = saved.https; http.get = saved.httpGet; https.get = saved.httpsGet; syncBuiltinESMExports(); },
  };
}
