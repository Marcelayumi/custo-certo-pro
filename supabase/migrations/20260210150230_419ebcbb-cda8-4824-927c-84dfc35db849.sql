-- Add forma_pagamento column to custos_variaveis
ALTER TABLE public.custos_variaveis 
ADD COLUMN forma_pagamento text NOT NULL DEFAULT 'dinheiro';
