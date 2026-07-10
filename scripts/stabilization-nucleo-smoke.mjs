/**
 * Smoke operacional do núcleo Java (API).
 * Uso: node scripts/stabilization-nucleo-smoke.mjs
 */
const BASE = process.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

const results = { pass: [], fail: [], warn: [] };

function ok(msg) {
  results.pass.push(msg);
  console.log(`  OK ${msg}`);
}
function fail(msg, detail) {
  results.fail.push(`${msg}: ${detail}`);
  console.error(`  FAIL ${msg}`, detail);
}
function warn(msg) {
  results.warn.push(msg);
  console.warn(`  WARN ${msg}`);
}

async function req(method, path, body) {
  const url = `${BASE}${path.startsWith('/') ? path : `/${path}`}`;
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

async function main() {
  console.log(`\n=== Smoke núcleo Java ===\nBASE: ${BASE}\n`);

  try {
    const fichas = await req('GET', '/fichas-tecnicas');
    if (fichas.status === 200 && Array.isArray(fichas.json)) {
      ok(`GET fichas-tecnicas (${fichas.json.length})`);
    } else fail('GET fichas-tecnicas', fichas.status);

    const produtos = await req('GET', '/produtos');
    if (produtos.status === 200 && Array.isArray(produtos.json)) {
      ok(`GET produtos (${produtos.json.length})`);
    } else fail('GET produtos', produtos.status);

    const insumos = await req('GET', '/insumos');
    if (insumos.status === 200 && Array.isArray(insumos.json)) {
      const emb = insumos.json.filter((i) => (i.tipoInsumo || i.tipo) === 'EMBALAGEM').length;
      ok(`GET insumos (${insumos.json.length}, embalagens=${emb})`);
    } else fail('GET insumos', insumos.status);

    const dash = await req('GET', '/dashboard');
    if (dash.status === 200 && dash.json?.mes) {
      ok(`GET dashboard (mes=${dash.json.mes})`);
    } else fail('GET dashboard', dash.status);

    const prodId = fichas.json?.[0]?.produtoId;
    if (prodId) {
      const det = await req('GET', `/produtos/${prodId}/ficha-tecnica`);
      if (det.status === 200) {
        const rev = det.json?.revisaoAtual;
        ok(`GET ficha detalhe produto=${prodId} rev=${rev}`);
        const insumoId = det.json?.itens?.[0]?.insumoId;
        if (insumoId && det.json?.itens?.length) {
          const itens = det.json.itens.map((i, idx) => ({
            insumoId: i.insumoId,
            quantidade: idx === 0 ? Number(i.quantidade) + 0.01 : Number(i.quantidade),
          }));
          const put = await req('PUT', `/produtos/${prodId}/ficha-tecnica`, { itens });
          if (put.status === 200 && put.json?.revisaoAtual > rev) {
            ok(`PUT ficha revisao ${rev}→${put.json.revisaoAtual}`);
          } else if (put.status === 200) {
            warn(`PUT ficha OK mas revisao nao incrementou (${rev})`);
          } else fail('PUT ficha-tecnica', `${put.status} ${JSON.stringify(put.json)}`);
          const sim = await req('POST', '/precificacao/simular', {
            produtoId: prodId,
            precoSimulado: 22,
          });
          if (sim.status === 200 && sim.json?.custoBase != null) {
            ok(`POST precificacao custoBase=${sim.json.custoBase}`);
          } else fail('POST precificacao', sim.status);
        }
      } else fail('GET ficha detalhe', det.status);
    } else {
      warn('Sem ficha para testar PUT/revisao');
    }

    const stamp = Date.now();
    const insCreate = await req('POST', '/insumos', {
      nome: `stab-ing-${stamp}`,
      tipo: 'INGREDIENTE',
      unidadeMedida: 'G',
      precoLote: 10,
      quantidadeLote: 1000,
    });
    if (insCreate.status === 200 || insCreate.status === 201) {
      ok('POST insumo ingrediente');
      const id = insCreate.json?.id;
      if (id) {
        const del = await req('DELETE', `/insumos/${id}`);
        if (del.status === 200 || del.status === 204) ok('DELETE insumo');
        else warn(`DELETE insumo status=${del.status}`);
      }
    } else fail('POST insumo', `${insCreate.status}`);

    const embCreate = await req('POST', '/insumos', {
      nome: `stab-emb-${stamp}`,
      tipo: 'EMBALAGEM',
      unidadeMedida: 'UNIDADE',
      precoLote: 5,
      quantidadeLote: 10,
    });
    if (embCreate.status === 200 || embCreate.status === 201) {
      ok('POST insumo EMBALAGEM');
      const id = embCreate.json?.id;
      if (id) {
        const del = await req('DELETE', `/insumos/${id}`);
        if (del.status === 200 || del.status === 204) ok('DELETE embalagem');
      }
    } else fail('POST embalagem', embCreate.status);
  } catch (e) {
    fail('conexao API', e.message);
  }

  console.log('\n=== Resumo ===');
  console.log(`PASS: ${results.pass.length} | FAIL: ${results.fail.length} | WARN: ${results.warn.length}`);
  if (results.fail.length) process.exit(1);
}

main();
