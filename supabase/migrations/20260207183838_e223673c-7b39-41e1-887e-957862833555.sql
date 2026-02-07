
-- Add business context fields to configuracoes_negocio
ALTER TABLE public.configuracoes_negocio 
  ADD COLUMN IF NOT EXISTS tipo_local text NOT NULL DEFAULT 'casa',
  ADD COLUMN IF NOT EXISTS salario_producao numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS dias_producao_mes integer NOT NULL DEFAULT 22,
  ADD COLUMN IF NOT EXISTS horas_producao_dia numeric NOT NULL DEFAULT 8,
  ADD COLUMN IF NOT EXISTS dias_funcionamento_mes integer NOT NULL DEFAULT 26;

-- Add compartilhado fields to custos_fixos
ALTER TABLE public.custos_fixos
  ADD COLUMN IF NOT EXISTS compartilhado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS percentual_negocio numeric NOT NULL DEFAULT 100;
