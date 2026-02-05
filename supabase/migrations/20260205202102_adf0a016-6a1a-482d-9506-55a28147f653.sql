-- Adicionar categoria (doce/salgado) para produtos
ALTER TABLE public.produtos 
ADD COLUMN categoria text DEFAULT null;

-- Adicionar PIX como forma de pagamento no faturamento diário
ALTER TABLE public.faturamento_diario 
ADD COLUMN pix numeric DEFAULT 0;