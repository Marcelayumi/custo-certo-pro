CREATE TYPE categoria_despesa_variavel AS ENUM (
    'INGREDIENTES',
    'EMBALAGENS_DESCARTAVEIS',
    'LIMPEZA_HIGIENE',
    'OUTROS'
);

ALTER TABLE despesa_variavel
    ADD COLUMN categoria categoria_despesa_variavel NOT NULL DEFAULT 'OUTROS';

COMMENT ON COLUMN despesa_variavel.categoria IS
    'Classificação fixa da despesa variável (Fase 1) para relatórios gerenciais futuros.';
