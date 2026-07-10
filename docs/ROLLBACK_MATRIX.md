# Matriz de rollback — flags do núcleo

Reiniciar `npm run dev` após cada alteração no `.env`.

| Flag `false` | Hook legado ativado | Log DEV esperado |
|--------------|---------------------|------------------|
| `VITE_USE_API_PRODUCTS` | `useProdutos` | `[legacy:produtos]` |
| `VITE_USE_API_INSUMOS` | `useIngredientes` + `[EMB]` no write | `[legacy:insumos]` |
| `VITE_USE_API_FICHAS` | `useFichasTecnicas` leitura | `[legacy:fichas]` |
| `VITE_USE_API_FICHA_WRITE` | `useFichasTecnicas` save | `[legacy:fichas-write]` |

## Ordem de teste sugerida

1. Todas `true` — baseline Java (cutover)
2. Uma flag `false` por vez — validar rollback isolado
3. Todas `false` — modo legado completo (emergência)
4. Restaurar todas `true`

## Métricas DEV

```js
window.__custoCertoStabilization.report()
```

Contadores: `legacy_module_active`, `ficha_fallback_read`, `ficha_save_java`, `ficha_save_supabase`, `dashboard_ficha_saved_refetch`.
