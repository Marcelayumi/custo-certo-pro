# CustoCerto — READY FOR PROD (núcleo migrado)

> Checklist operacional. **Não substitui** deploy — validar antes de produção controlada.  
> Validação passo a passo: [VALIDACAO_OPERACIONAL.md](./VALIDACAO_OPERACIONAL.md)

## Comandos locais (pré-staging)

```bash
npm run validate:preflight   # API + portas + flags
npm run smoke:api            # núcleo Java
npm run smoke:ui             # requer SMOKE_EMAIL / SMOKE_PASSWORD
```

## Configuração oficial (staging / pré-prod)

```env
VITE_API_BASE_URL=https://<host>/api/v1
VITE_USE_API_PRODUCTS=true
VITE_USE_API_INSUMOS=true
VITE_USE_API_FICHAS=true
VITE_USE_API_FICHA_WRITE=true
```

Supabase (auth + periférico): manter `VITE_SUPABASE_*` até migração completa.

## Variáveis backend (Java)

| Variável | Obrigatório | Notas |
|----------|-------------|-------|
| `SPRING_DATASOURCE_URL` | Sim | JDBC PostgreSQL |
| `SPRING_DATASOURCE_USERNAME` / `PASSWORD` | Sim | |
| `SPRING_PROFILES_ACTIVE` | Recomendado | `prod` vs `local` |
| `custocerto.mvp.owner-subject` | MVP | Até JWT |

## Infraestrutura

| Componente | Local | Produção sugerida |
|------------|-------|-------------------|
| PostgreSQL | `localhost:55432` (ou docker) | RDS / managed PG 16+ |
| Backend API | `:8080` | reverse proxy TLS |
| Frontend | `:8081` (Vite) / build estático | CDN ou static host |
| Flyway | automático no boot | backup antes de migrate |

## Health checks

- `GET /api/v1/fichas-tecnicas` → 200
- `GET /api/v1/produtos` → 200
- `GET /api/v1/insumos` → 200
- `GET /api/v1/dashboard?mes=YYYY-MM` → 200

## Backup e restore

- Backup lógico: `pg_dump` do banco `custocerto` antes de deploy/migrate
- Restore: `pg_restore` / psql em ambiente de teste primeiro
- Manter snapshot pré-migração (já usado em dry-run)

## Rollback operacional (sem redeploy)

1. No frontend: definir flag(s) `VITE_USE_API_*=false` conforme módulo
2. Reiniciar build Vite / redeploy static com `.env` anterior
3. Backend Java pode permanecer (dados em PG); Supabase legado reativa leitura/write UI
4. Logs DEV: `[CustoCerto legacy:*]` confirmam rollback

## Rollback deploy

- Reverter artefato frontend para commit com flags antigas
- Backend: versão anterior do JAR + Flyway (cuidado com migrations irreversíveis)

## Monitoramento pós-deploy

- Erros 5xx API
- Latência `PUT /produtos/{id}/ficha-tecnica`
- Ausência de `FALLBACK Supabase` nos logs (produção silenciosa)
- Métricas negócio: fichas órfãs, FK inválida (400 `FIC_INSUMO_INEXISTENTE`)

## Período de estabilização (recomendado)

- 7–14 dias com flags 100% Java em staging
- Console DEV: `window.__custoCertoStabilization.report()` ao fim de cada sessão de teste
- Meta: `legacy_module_active=0`, `ficha_fallback_read=0` em uso normal

## Ainda fora do núcleo (Supabase)

- Auth
- Custos fixos/variáveis
- Faturamento
- Relatórios mensais (parcial Supabase)

## Staging — checklist infra (sem deploy ainda)

| Item | Local | Staging |
|------|-------|---------|
| `VITE_API_BASE_URL` aponta para API staging | `localhost:8080` | ☐ |
| PostgreSQL acessível + Flyway OK | docker `55432` ou `5432` | ☐ |
| `pg_dump` antes de migrate/deploy | ☐ | ☐ |
| Restore em ambiente cópia | ☐ | ☐ |
| Health: produtos, insumos, fichas, dashboard | ☐ | ☐ |
| Rollback 1 flag testado em runtime | ☐ | ☐ |
| Smoke UI autenticado | ☐ | ☐ |
| 7–14 dias flags `true` sem fallback | — | ☐ |

## Critérios GO / NO-GO

| GO | NO-GO |
|----|-------|
| Smoke API 100% OK | FK/404 em save ficha |
| Smoke UI autenticado OK | Login/ProtectedRoute falha |
| Build prod OK | `tsc` falha |
| Backup + restore testados | Sem restore testado |
| Flags documentadas | Rollback runtime não testado 1x |
| Zero fallback em staging 3+ dias | Split-brain ativo |
| Veredito [VALIDACAO_OPERACIONAL.md](./VALIDACAO_OPERACIONAL.md) = READY_FOR_STAGING | NEEDS_FIXES aberto |
