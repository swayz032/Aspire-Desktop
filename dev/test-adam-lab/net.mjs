// Network denial for offline runs: any fetch (or node http/https request) throws and is counted.
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';

export class NetworkDeniedError extends Error {
  constructor(target) { super(`NETWORK_DENIED: offline lab refused a request to ${target}`); this.code = 'NETWORK_DENIED'; }
}

export function installNetworkGuard() {
  const attempts = [];
  const saved = { fetch: globalThis.fetch, http: http.request, https: https.request, httpGet: http.get, httpsGet: https.get };
  const deny = (target) => { attempts.push(String(target)); throw new NetworkDeniedError(target); };
  globalThis.fetch = async (input) => deny(typeof input === 'string' ? input : input?.url ?? 'unknown');
  http.request = http.get = (o) => deny(typeof o === 'string' ? o : o?.host ?? o?.hostname ?? 'http');
  https.request = https.get = (o) => deny(typeof o === 'string' ? o : o?.host ?? o?.hostname ?? 'https');
  // ESM named exports of built-ins (import { request } / await import('node:https')) only see the
  // patch after a sync — without it, namespace imports would still reach the network.
  syncBuiltinESMExports();
  return {
    attempts,
    restore() { globalThis.fetch = saved.fetch; http.request = saved.http; https.request = saved.https; http.get = saved.httpGet; https.get = saved.httpsGet; syncBuiltinESMExports(); },
  };
}
