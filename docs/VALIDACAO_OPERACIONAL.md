# Validação operacional real — núcleo migrado

> **Não é cleanup.** Validar comportamento real antes de staging/prod.  
> Legado, fallback, flags e Supabase Auth **permanecem**.

## Comandos rápidos

```powershell
# Pré-voo (API + portas + flags)
npm run validate:preflight

# Smoke API (núcleo Java)
npm run smoke:api

# Smoke UI autenticado
$env:SMOKE_EMAIL="seu@email.com"
$env:SMOKE_PASSWORD="sua_senha"
# opcional se Vite não estiver em 8081:
# $env:SMOKE_BASE_URL="http://localhost:8082"
npm run smoke:ui
```

Após sessão manual no browser (DEV):

```js
window.__custoCertoStabilization.report()
```

---

## ETAPA 1 — Smoke UI autenticado

| Item | OK | Notas |
|------|----|-------|
| Login Supabase | ☐ | |
| ProtectedRoute redireciona | ☐ | |
| Sessão persiste | ☐ | |
| `npm run smoke:ui` sem FAIL | ☐ | |
| PUT ficha-tecnica 200 | ☐ | |
| Sem save Supabase no console | ☐ | |
| Fichas / Precificação / Produtos / Dashboard abrem | ☐ | |

---

## ETAPA 2 — Checklist manual visual

### Produtos

| Ação | OK | Observação |
|------|----|------------|
| Criar | ☐ | |
| Editar | ☐ | |
| Excluir | ☐ | |
| Listar | ☐ | |
| Filtros | ☐ | |
| Paginação | ☐ | |

### Insumos

| Ação | OK | Observação |
|------|----|------------|
| Ingrediente | ☐ | |
| Embalagem (`TipoInsumo.EMBALAGEM`) | ☐ | |
| Editar / excluir | ☐ | |

### Ficha técnica

| Ação | OK | Observação |
|------|----|------------|
| Criar / editar | ☐ | |
| Revisão++ após salvar | ☐ | |
| Remover / adicionar item | ☐ | |
| Salvar + reload | ☐ | |

### Precificação

| Item | OK | Observação |
|------|----|------------|
| Custo alinhado com ficha | ☐ | |
| Margem correta | ☐ | |
| Sem NaN | ☐ | |
| Embalagem sem duplicação | ☐ | |

### Dashboard

| Item | OK | Observação |
|------|----|------------|
| KPIs coerentes | ☐ | |
| Refetch após salvar ficha | ☐ | |
| `dashboard_ficha_saved_refetch` > 0 | ☐ | |
| Sem stale prolongado | ☐ | |

---

## ETAPA 3 — Rollback runtime (uma flag por vez)

Reiniciar `npm run dev` após cada alteração no `.env`. Ver [ROLLBACK_MATRIX.md](./ROLLBACK_MATRIX.md).

| Flag `false` | Tela testada | Sem crash | Log `[legacy:*]` | `report()` legacy>0 | OK |
|--------------|--------------|-----------|-------------------|---------------------|-----|
| `VITE_USE_API_PRODUCTS` | Produtos | ☐ | ☐ | ☐ | ☐ |
| `VITE_USE_API_INSUMOS` | Insumos + Ficha | ☐ | ☐ | ☐ | ☐ |
| `VITE_USE_API_FICHAS` | Ficha lista | ☐ | ☐ | ☐ | ☐ |
| `VITE_USE_API_FICHA_WRITE` | Ficha save | ☐ | ☐ | ☐ | ☐ |

**Restaurar:** todas as flags `true` + reiniciar Vite.

---

## ETAPA 4 — Métricas DEV (uso normal, flags true)

Meta em cutover:

| Métrica | Meta | Valor sessão |
|---------|------|--------------|
| `legacy_module_active` | 0 | |
| `ficha_fallback_read` | 0 | |
| `ficha_save_java` | > 0 após saves | |
| `ficha_save_supabase` | 0 | |
| `legacy_deprecated_hook` | 0 (cutover) | |
| `api_error:*` | 0 | |

---

## ETAPA 5 — Staging (sem deploy)

Preencher junto com [READY_FOR_PROD.md](./READY_FOR_PROD.md):

| Item | OK |
|------|-----|
| Envs documentados | ☐ |
| Docker Postgres / health | ☐ |
| Backup `pg_dump` testado | ☐ |
| Restore testado em cópia | ☐ |
| Portas (API 8080, front, PG) | ☐ |
| Health checks 200 | ☐ |
| Rollback operacional testado 1x | ☐ |

---

## Veredito operacional

Preencher após concluir etapas 1–5:

```
Data: ___________
Responsável: ___________

[ ] READY_FOR_STAGING
[ ] NEEDS_FIXES
```

### NEEDS_FIXES — registrar riscos

| Módulo | Severidade | Frequência | Impacto | Recomendação |
|--------|------------|------------|---------|--------------|
| | alta/média/baixa | | | |

---

## Critérios de sucesso

- UI autenticada OK (`smoke:ui` + checklist manual)
- Rollback runtime OK (4 flags testadas)
- Fallback só se API falhar ou flag `FICHAS=false`
- Java/PostgreSQL como núcleo com flags `true`
- `report()` sem fallback/legacy em uso normal
- Cleanup final **adiado** até staging estável 7–14 dias
