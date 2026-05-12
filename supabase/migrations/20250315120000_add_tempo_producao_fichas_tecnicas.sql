-- Adicionar coluna tempo de produção (em minutos) na tabela fichas_tecnicas
-- O tempo de produção pertence à ficha técnica da receita, não ao produto.
ALTER TABLE public.fichas_tecnicas
  ADD COLUMN IF NOT EXISTS tempo_producao integer NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.fichas_tecnicas.tempo_producao IS 'Tempo de produção da receita em minutos';
