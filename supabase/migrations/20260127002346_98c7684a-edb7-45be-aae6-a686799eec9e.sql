-- Tabela de ingredientes
CREATE TABLE public.ingredientes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  unidade_base TEXT NOT NULL CHECK (unidade_base IN ('g', 'ml', 'unidade')),
  custo_embalagem DECIMAL(10,2) NOT NULL DEFAULT 0,
  quantidade_embalagem DECIMAL(10,4) NOT NULL DEFAULT 1,
  custo_unitario DECIMAL(10,6) NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de custos fixos
CREATE TABLE public.custos_fixos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  valor DECIMAL(10,2) NOT NULL DEFAULT 0,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de custos variáveis
CREATE TABLE public.custos_variaveis (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('percentual', 'fixo')),
  valor DECIMAL(10,4) NOT NULL DEFAULT 0,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de configurações gerais
CREATE TABLE public.configuracoes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chave TEXT NOT NULL UNIQUE,
  valor TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Inserir configurações padrão
INSERT INTO public.configuracoes (chave, valor) VALUES 
  ('vendas_mensais', '100'),
  ('fator_popular', '2.25'),
  ('fator_medio', '3.0'),
  ('fator_premium', '4.0');

-- Inserir custos fixos padrão
INSERT INTO public.custos_fixos (nome, valor) VALUES 
  ('Aluguel', 0),
  ('Energia', 0),
  ('Água', 0),
  ('Internet', 0),
  ('Pró-labore', 0),
  ('Sistemas', 0);

-- Inserir custos variáveis padrão
INSERT INTO public.custos_variaveis (nome, tipo, valor) VALUES 
  ('Taxa iFood', 'percentual', 0),
  ('Taxa Cartão', 'percentual', 0),
  ('Embalagens', 'fixo', 0);

-- Tabela de produtos
CREATE TABLE public.produtos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('unitario', 'receita', 'revenda')),
  preco_venda DECIMAL(10,2) NOT NULL DEFAULT 0,
  custo_compra DECIMAL(10,2) DEFAULT NULL,
  rendimento INTEGER DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de fichas técnicas
CREATE TABLE public.fichas_tecnicas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id UUID NOT NULL REFERENCES public.produtos(id) ON DELETE CASCADE,
  custo_embalagem DECIMAL(10,2) NOT NULL DEFAULT 0,
  custo_total DECIMAL(10,4) NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(produto_id)
);

-- Tabela de itens da ficha técnica
CREATE TABLE public.itens_ficha_tecnica (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ficha_tecnica_id UUID NOT NULL REFERENCES public.fichas_tecnicas(id) ON DELETE CASCADE,
  ingrediente_id UUID NOT NULL REFERENCES public.ingredientes(id) ON DELETE RESTRICT,
  quantidade DECIMAL(10,4) NOT NULL DEFAULT 0,
  custo_total DECIMAL(10,4) NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tabela de taxas aplicadas por produto
CREATE TABLE public.produtos_taxas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  produto_id UUID NOT NULL REFERENCES public.produtos(id) ON DELETE CASCADE,
  custo_variavel_id UUID NOT NULL REFERENCES public.custos_variaveis(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(produto_id, custo_variavel_id)
);

-- Enable RLS
ALTER TABLE public.ingredientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custos_fixos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custos_variaveis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.configuracoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fichas_tecnicas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.itens_ficha_tecnica ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.produtos_taxas ENABLE ROW LEVEL SECURITY;

-- Políticas públicas (sem autenticação por enquanto - app de uso local/público)
CREATE POLICY "Allow public read on ingredientes" ON public.ingredientes FOR SELECT USING (true);
CREATE POLICY "Allow public insert on ingredientes" ON public.ingredientes FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on ingredientes" ON public.ingredientes FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on ingredientes" ON public.ingredientes FOR DELETE USING (true);

CREATE POLICY "Allow public read on custos_fixos" ON public.custos_fixos FOR SELECT USING (true);
CREATE POLICY "Allow public insert on custos_fixos" ON public.custos_fixos FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on custos_fixos" ON public.custos_fixos FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on custos_fixos" ON public.custos_fixos FOR DELETE USING (true);

CREATE POLICY "Allow public read on custos_variaveis" ON public.custos_variaveis FOR SELECT USING (true);
CREATE POLICY "Allow public insert on custos_variaveis" ON public.custos_variaveis FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on custos_variaveis" ON public.custos_variaveis FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on custos_variaveis" ON public.custos_variaveis FOR DELETE USING (true);

CREATE POLICY "Allow public read on configuracoes" ON public.configuracoes FOR SELECT USING (true);
CREATE POLICY "Allow public insert on configuracoes" ON public.configuracoes FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on configuracoes" ON public.configuracoes FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on configuracoes" ON public.configuracoes FOR DELETE USING (true);

CREATE POLICY "Allow public read on produtos" ON public.produtos FOR SELECT USING (true);
CREATE POLICY "Allow public insert on produtos" ON public.produtos FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on produtos" ON public.produtos FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on produtos" ON public.produtos FOR DELETE USING (true);

CREATE POLICY "Allow public read on fichas_tecnicas" ON public.fichas_tecnicas FOR SELECT USING (true);
CREATE POLICY "Allow public insert on fichas_tecnicas" ON public.fichas_tecnicas FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on fichas_tecnicas" ON public.fichas_tecnicas FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on fichas_tecnicas" ON public.fichas_tecnicas FOR DELETE USING (true);

CREATE POLICY "Allow public read on itens_ficha_tecnica" ON public.itens_ficha_tecnica FOR SELECT USING (true);
CREATE POLICY "Allow public insert on itens_ficha_tecnica" ON public.itens_ficha_tecnica FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on itens_ficha_tecnica" ON public.itens_ficha_tecnica FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on itens_ficha_tecnica" ON public.itens_ficha_tecnica FOR DELETE USING (true);

CREATE POLICY "Allow public read on produtos_taxas" ON public.produtos_taxas FOR SELECT USING (true);
CREATE POLICY "Allow public insert on produtos_taxas" ON public.produtos_taxas FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on produtos_taxas" ON public.produtos_taxas FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on produtos_taxas" ON public.produtos_taxas FOR DELETE USING (true);

-- Função para atualizar updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Triggers para updated_at
CREATE TRIGGER update_ingredientes_updated_at BEFORE UPDATE ON public.ingredientes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_custos_fixos_updated_at BEFORE UPDATE ON public.custos_fixos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_custos_variaveis_updated_at BEFORE UPDATE ON public.custos_variaveis FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_configuracoes_updated_at BEFORE UPDATE ON public.configuracoes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_produtos_updated_at BEFORE UPDATE ON public.produtos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_fichas_tecnicas_updated_at BEFORE UPDATE ON public.fichas_tecnicas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();