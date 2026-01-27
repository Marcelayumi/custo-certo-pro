-- Adicionar coluna de tempo de produção na tabela produtos
ALTER TABLE public.produtos ADD COLUMN IF NOT EXISTS tempo_producao integer DEFAULT 0;

-- Criar tabela para configurações globais (custo hora, meta mensal, etc.)
CREATE TABLE IF NOT EXISTS public.configuracoes_negocio (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  custo_hora_trabalho numeric NOT NULL DEFAULT 0,
  meta_faturamento_mensal numeric NOT NULL DEFAULT 0,
  volume_mensal_estimado integer NOT NULL DEFAULT 100,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Habilitar RLS
ALTER TABLE public.configuracoes_negocio ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para configuracoes_negocio
CREATE POLICY "Allow public read on configuracoes_negocio" ON public.configuracoes_negocio FOR SELECT USING (true);
CREATE POLICY "Allow public insert on configuracoes_negocio" ON public.configuracoes_negocio FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on configuracoes_negocio" ON public.configuracoes_negocio FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on configuracoes_negocio" ON public.configuracoes_negocio FOR DELETE USING (true);

-- Criar tabela para faturamento diário
CREATE TABLE IF NOT EXISTS public.faturamento_diario (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  data date NOT NULL UNIQUE,
  total numeric NOT NULL DEFAULT 0,
  credito numeric DEFAULT 0,
  debito numeric DEFAULT 0,
  dinheiro numeric DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Habilitar RLS
ALTER TABLE public.faturamento_diario ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para faturamento_diario
CREATE POLICY "Allow public read on faturamento_diario" ON public.faturamento_diario FOR SELECT USING (true);
CREATE POLICY "Allow public insert on faturamento_diario" ON public.faturamento_diario FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on faturamento_diario" ON public.faturamento_diario FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on faturamento_diario" ON public.faturamento_diario FOR DELETE USING (true);

-- Trigger para updated_at
CREATE TRIGGER update_configuracoes_negocio_updated_at
  BEFORE UPDATE ON public.configuracoes_negocio
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_faturamento_diario_updated_at
  BEFORE UPDATE ON public.faturamento_diario
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Inserir configuração padrão se não existir
INSERT INTO public.configuracoes_negocio (custo_hora_trabalho, meta_faturamento_mensal, volume_mensal_estimado)
SELECT 0, 0, 100
WHERE NOT EXISTS (SELECT 1 FROM public.configuracoes_negocio LIMIT 1);