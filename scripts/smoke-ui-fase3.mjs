/**
 * Smoke UI Fase 3 — requer SMOKE_EMAIL e SMOKE_PASSWORD no ambiente.
 * Uso: node scripts/smoke-ui-fase3.mjs
 */
import { chromium } from 'playwright';

const API = process.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';
const EMAIL = process.env.SMOKE_EMAIL;
const PASSWORD = process.env.SMOKE_PASSWORD;

const FRONT_CANDIDATES = [
  process.env.SMOKE_BASE_URL,
  'http://localhost:8082',
  'http://localhost:8081',
  'http://localhost:5173',
].filter(Boolean);

async function resolveBaseUrl() {
  for (const base of FRONT_CANDIDATES) {
    try {
      const res = await fetch(`${base}/login`, { signal: AbortSignal.timeout(4000) });
      if (res.ok) return base.replace(/\/$/, '');
    } catch {
      /* próxima */
    }
  }
  return (process.env.SMOKE_BASE_URL || 'http://localhost:8081').replace(/\/$/, '');
}

const results = { ok: [], fail: [], warn: [] };

function log(kind, msg) {
  const line = `[${kind}] ${msg}`;
  console.log(line);
  results[kind === 'OK' ? 'ok' : kind === 'WARN' ? 'warn' : 'fail'].push(msg);
}

async function main() {
  const BASE = await resolveBaseUrl();
  console.log(`BASE: ${BASE} | API: ${API}`);

  if (!EMAIL || !PASSWORD) {
    log('WARN', 'SMOKE_EMAIL/SMOKE_PASSWORD ausentes — automação UI limitada (login manual).');
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const apiCalls = [];
  page.on('request', (req) => {
    const u = req.url();
    if (u.includes('/api/v1/') || u.includes('8080/api')) {
      apiCalls.push({ method: req.method(), url: u });
    }
  });
  page.on('response', async (res) => {
    const u = res.url();
    if (u.includes('/ficha-tecnica') || (u.includes('/produtos/') && res.request().method() === 'PUT')) {
      apiCalls.push({ method: res.request().method(), url: u, status: res.status() });
    }
  });

  let consoleLogs = [];
  page.on('console', (msg) => {
    const t = msg.text();
    if (t.includes('CustoCerto API') || t.includes('ficha-write') || t.includes('ficha-catalog')) {
      consoleLogs.push(t);
    }
  });

  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle', timeout: 30000 });
  log('OK', `Login page carregou: ${page.url()}`);

  if (EMAIL && PASSWORD) {
    await page.fill('input[type="email"]', EMAIL);
    await page.fill('input[type="password"]', PASSWORD);
    await page.getByRole('button', { name: /entrar/i }).click();
    await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15000 });
    log('OK', `Autenticado — URL: ${page.url()}`);
  } else {
    log('WARN', 'Pulando fluxo autenticado — defina credenciais para smoke UI completo.');
    await browser.close();
    console.log('\n--- RESUMO ---');
    console.log('OK:', results.ok.length, 'WARN:', results.warn.length, 'FAIL:', results.fail.length);
    console.log('\nPowerShell:\n  $env:SMOKE_EMAIL="seu@email.com"\n  $env:SMOKE_PASSWORD="***"\n  node scripts/smoke-ui-fase3.mjs\n');
    process.exit(2);
  }

  await page.goto(`${BASE}/fichas-tecnicas`, { waitUntil: 'networkidle', timeout: 30000 });
  log('OK', 'Ficha Técnica carregada');

  const acaiCard = page.locator('text=/acai/i').first();
  await acaiCard.click({ timeout: 10000 });
  await page.waitForTimeout(1500);

  const tempoInput = page.locator('input[type="number"]').first();
  if (await tempoInput.count()) {
    const cur = await tempoInput.inputValue();
    const next = String(Math.max(0, (parseInt(cur, 10) || 0) + 1));
    await tempoInput.fill(next);
    log('OK', `Tempo produção alterado: ${cur} -> ${next}`);
  }

  const qtyInputs = page.locator('input[type="number"]');
  const n = await qtyInputs.count();
  if (n > 1) {
    const q1 = qtyInputs.nth(1);
    const v = await q1.inputValue();
    await q1.fill(String((parseFloat(v) || 1) + 1));
    log('OK', 'Quantidade de item alterada');
  }

  const saveBtn = page.getByRole('button', { name: /salvar/i });
  await saveBtn.click();
  await page.waitForTimeout(3000);

  const putFicha = apiCalls.filter((c) => c.method === 'PUT' && c.url.includes('ficha-tecnica'));
  const putProd = apiCalls.filter((c) => c.method === 'PUT' && c.url.includes('/produtos/') && !c.url.includes('ficha-tecnica'));

  if (putFicha.some((c) => c.status === 200)) log('OK', `PUT ficha-tecnica 200 — ${putFicha.length} chamada(s)`);
  else if (putFicha.length) log('FAIL', `PUT ficha-tecnica falhou: ${JSON.stringify(putFicha)}`);
  else log('FAIL', 'PUT ficha-tecnica não detectado no Network');

  if (putProd.some((c) => c.status === 200)) log('OK', `PUT produto 200 — ${putProd.length} chamada(s)`);
  else if (putProd.length) log('WARN', `PUT produto: ${JSON.stringify(putProd)}`);

  const fichaWriteLogs = consoleLogs.filter((l) => l.includes('ficha-write'));
  if (fichaWriteLogs.length) log('OK', `Console ficha-write: ${fichaWriteLogs.length} log(s)`);
  else log('WARN', 'Sem logs [CustoCerto API:ficha-write] no console (DEV only)');

  if (consoleLogs.some((l) => l.includes('Supabase') && l.includes('save'))) {
    log('FAIL', 'Detectado save via Supabase no console');
  } else {
    log('OK', 'Sem fallback write Supabase no console');
  }

  await page.goto(`${BASE}/precificacao`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  log('OK', 'Precificação aberta');

  await page.goto(`${BASE}/produtos`, { waitUntil: 'networkidle' });
  log('OK', 'Produtos aberto');

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  log('OK', 'Dashboard aberto');

  await browser.close();

  console.log('\n--- RESUMO ---');
  console.log('OK:', results.ok.length, 'WARN:', results.warn.length, 'FAIL:', results.fail.length);
  if (results.fail.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
