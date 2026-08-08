-- Impede canais ativos duplicados por nome no mesmo negócio (exclusão lógica).
-- Antes do índice: consolida duplicatas existentes e preços vinculados.

-- 1) Reatribui preços de canais duplicados para o canal mantido (mais antigo),
--    quando ainda não houver preço ativo no destino.
WITH ranked AS (
    SELECT
        id,
        FIRST_VALUE(id) OVER (
            PARTITION BY negocio_id, lower(btrim(nome))
            ORDER BY criado_em ASC, id ASC
        ) AS keeper_id,
        ROW_NUMBER() OVER (
            PARTITION BY negocio_id, lower(btrim(nome))
            ORDER BY criado_em ASC, id ASC
        ) AS rn
    FROM canal_venda
    WHERE excluido_em IS NULL
),
dups AS (
    SELECT id, keeper_id
    FROM ranked
    WHERE rn > 1
)
UPDATE produto_preco_canal ppc
SET
    canal_venda_id = d.keeper_id,
    atualizado_em = now()
FROM dups d
WHERE ppc.canal_venda_id = d.id
  AND ppc.excluido_em IS NULL
  AND NOT EXISTS (
      SELECT 1
      FROM produto_preco_canal x
      WHERE x.produto_id = ppc.produto_id
        AND x.canal_venda_id = d.keeper_id
        AND x.excluido_em IS NULL
  );

-- 2) Soft-delete preços restantes nos canais duplicados (conflito de produto+canal).
WITH ranked AS (
    SELECT
        id,
        ROW_NUMBER() OVER (
            PARTITION BY negocio_id, lower(btrim(nome))
            ORDER BY criado_em ASC, id ASC
        ) AS rn
    FROM canal_venda
    WHERE excluido_em IS NULL
),
dups AS (
    SELECT id
    FROM ranked
    WHERE rn > 1
)
UPDATE produto_preco_canal ppc
SET
    excluido_em = now(),
    atualizado_em = now()
FROM dups d
WHERE ppc.canal_venda_id = d.id
  AND ppc.excluido_em IS NULL;

-- 3) Soft-delete canais duplicados (mantém o mais antigo por negócio + nome).
WITH ranked AS (
    SELECT
        id,
        ROW_NUMBER() OVER (
            PARTITION BY negocio_id, lower(btrim(nome))
            ORDER BY criado_em ASC, id ASC
        ) AS rn
    FROM canal_venda
    WHERE excluido_em IS NULL
)
UPDATE canal_venda c
SET
    excluido_em = now(),
    atualizado_em = now()
FROM ranked r
WHERE c.id = r.id
  AND r.rn > 1;

-- 4) Proteção definitiva contra nova duplicidade sob concorrência.
CREATE UNIQUE INDEX ux_canal_venda_negocio_nome_ativo
    ON canal_venda (negocio_id, lower(btrim(nome)))
    WHERE excluido_em IS NULL;

COMMENT ON INDEX ux_canal_venda_negocio_nome_ativo IS
    'Garante no máximo um canal ativo com o mesmo nome (case-insensitive) por negócio.';
