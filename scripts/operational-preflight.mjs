/**
 * Pré-voo operacional (staging/local) — API, portas, flags .env.
 * Uso: node scripts/operational-preflight.mjs
 */
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

const API = process.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';
const FRONT_PORTS = [8082, 8081, 5173];

const out = { pass: [], fail: [], warn: [] };
const log = (k, m) => {
  const line = `[${k}] ${m}`;
  console.log(line);
  (k === 'PASS' ? out.pass : k === 'WARN' ? out.warn : out.fail).push(m);
};

async function httpOk(url, label) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      log('PASS', `${label} → ${res.status} (${url})`);
      return true;
    }
    log('FAIL', `${label} → HTTP ${res.status} (${url})`);
    return false;
  } catch (e) {
    log('FAIL', `${label} → ${e.message}`);
    return false;
  }
}

function readEnvFlags() {
  const envPath = resolve(process.cwd(), '.env');
  if (!existsSync(envPath)) {
    log('WARN', '.env não encontrado');
    return {};
  }
  const raw = readFileSync(envPath, 'utf8');
  const flags = {};
  for (const key of ['VITE_API_BASE_URL']) {
    const m = raw.match(new RegExp(`^${key}=(.+)$`, 'm'));
    if (m) flags[key] = m[1].trim().replace(/^["']|["']$/g, '');
  }
  return flags;
}

async function main() {
  console.log('\n=== Pré-voo operacional CustoCerto ===\n');

  const flags = readEnvFlags();
  if (flags.VITE_API_BASE_URL) log('PASS', `VITE_API_BASE_URL=${flags.VITE_API_BASE_URL}`);
  else log('WARN', 'VITE_API_BASE_URL não definido no .env');

  for (const path of ['/produtos', '/insumos', '/fichas-tecnicas', '/dashboard?mes=2026-05']) {
    await httpOk(`${API}${path}`, `GET ${path}`);
  }

  let frontUrl = null;
  for (const port of FRONT_PORTS) {
    const url = `http://localhost:${port}/login`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        frontUrl = `http://localhost:${port}`;
        log('PASS', `Frontend Vite em ${frontUrl}`);
        break;
      }
    } catch {
      /* próxima porta */
    }
  }
  if (!frontUrl) {
    log('FAIL', 'Frontend não respondeu em 8082/8081/5173 — rode npm run dev');
  } else {
    console.log(`\n  Dica smoke UI: $env:SMOKE_BASE_URL="${frontUrl}"; node scripts/smoke-ui-fase3.mjs\n`);
  }

  if (!process.env.SMOKE_EMAIL) {
    log('WARN', 'SMOKE_EMAIL ausente — smoke UI autenticado pendente');
  }

  console.log('\n--- Resumo pré-voo ---');
  console.log(`PASS: ${out.pass.length} | WARN: ${out.warn.length} | FAIL: ${out.fail.length}`);
  if (out.fail.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
