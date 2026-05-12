-- Multi-tenant MVP: autenticação + isolamento de dados por usuário via user_id + RLS

-- 1) Coluna user_id (vem do auth.uid() para novos registros)
ALTER TABLE public.ingredientes ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.custos_fixos ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.custos_variaveis ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.configuracoes ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.produtos ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.fichas_tecnicas ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.itens_ficha_tecnica ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.produtos_taxas ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.configuracoes_negocio ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.faturamento_diario ADD COLUMN IF NOT EXISTS user_id uuid;

ALTER TABLE public.ingredientes ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.custos_fixos ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.custos_variaveis ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.configuracoes ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.produtos ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.fichas_tecnicas ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.itens_ficha_tecnica ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.produtos_taxas ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.configuracoes_negocio ALTER COLUMN user_id SET DEFAULT auth.uid();
ALTER TABLE public.faturamento_diario ALTER COLUMN user_id SET DEFAULT auth.uid();

-- 2) Vínculo dos dados legados (linhas já existentes, antes do multi-tenant)
DO $$
DECLARE legacy_uid uuid;
BEGIN
  SELECT id INTO legacy_uid
  FROM auth.users
  WHERE email = 'marcelayumi@hotmail.com'
  LIMIT 1;

  IF legacy_uid IS NULL THEN
    -- Se o usuário ainda não existir no Auth, as linhas ficarão invisíveis até o RPC de "claim legado".
    RETURN;
  END IF;

  UPDATE public.ingredientes SET user_id = legacy_uid WHERE user_id IS NULL;
  UPDATE public.custos_fixos SET user_id = legacy_uid WHERE user_id IS NULL;
  UPDATE public.custos_variaveis SET user_id = legacy_uid WHERE user_id IS NULL;
  UPDATE public.configuracoes SET user_id = legacy_uid WHERE user_id IS NULL;
  UPDATE public.produtos SET user_id = legacy_uid WHERE user_id IS NULL;
  UPDATE public.fichas_tecnicas SET user_id = legacy_uid WHERE user_id IS NULL;
  UPDATE public.itens_ficha_tecnica SET user_id = legacy_uid WHERE user_id IS NULL;
  UPDATE public.produtos_taxas SET user_id = legacy_uid WHERE user_id IS NULL;
  UPDATE public.configuracoes_negocio SET user_id = legacy_uid WHERE user_id IS NULL;
  UPDATE public.faturamento_diario SET user_id = legacy_uid WHERE user_id IS NULL;
END $$;

-- 3) Ajustar UNIQUE para não conflitar entre usuários
-- faturamento_diario: era UNIQUE(data) => vira UNIQUE(user_id, data)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'faturamento_diario_data_key'
  ) THEN
    ALTER TABLE public.faturamento_diario DROP CONSTRAINT faturamento_diario_data_key;
  END IF;
END $$;

ALTER TABLE public.faturamento_diario
  ADD CONSTRAINT IF NOT EXISTS faturamento_diario_user_id_data_key UNIQUE (user_id, data);

-- configuracoes: era UNIQUE(chave) => vira UNIQUE(user_id, chave)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'configuracoes_chave_key'
  ) THEN
    ALTER TABLE public.configuracoes DROP CONSTRAINT configuracoes_chave_key;
  END IF;
END $$;

ALTER TABLE public.configuracoes
  ADD CONSTRAINT IF NOT EXISTS configuracoes_user_id_chave_key UNIQUE (user_id, chave);

-- 4) RLS: remover políticas públicas antigas e criar políticas por usuário
-- ingredientes
DROP POLICY IF EXISTS "Allow public read on ingredientes" ON public.ingredientes;
DROP POLICY IF EXISTS "Allow public insert on ingredientes" ON public.ingredientes;
DROP POLICY IF EXISTS "Allow public update on ingredientes" ON public.ingredientes;
DROP POLICY IF EXISTS "Allow public delete on ingredientes" ON public.ingredientes;

CREATE POLICY "select own ingredientes" ON public.ingredientes
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert own ingredientes" ON public.ingredientes
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update own ingredientes" ON public.ingredientes
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete own ingredientes" ON public.ingredientes
  FOR DELETE USING (user_id = auth.uid());

-- custos_fixos
DROP POLICY IF EXISTS "Allow public read on custos_fixos" ON public.custos_fixos;
DROP POLICY IF EXISTS "Allow public insert on custos_fixos" ON public.custos_fixos;
DROP POLICY IF EXISTS "Allow public update on custos_fixos" ON public.custos_fixos;
DROP POLICY IF EXISTS "Allow public delete on custos_fixos" ON public.custos_fixos;

CREATE POLICY "select own custos_fixos" ON public.custos_fixos
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert own custos_fixos" ON public.custos_fixos
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update own custos_fixos" ON public.custos_fixos
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete own custos_fixos" ON public.custos_fixos
  FOR DELETE USING (user_id = auth.uid());

-- custos_variaveis
DROP POLICY IF EXISTS "Allow public read on custos_variaveis" ON public.custos_variaveis;
DROP POLICY IF EXISTS "Allow public insert on custos_variaveis" ON public.custos_variaveis;
DROP POLICY IF EXISTS "Allow public update on custos_variaveis" ON public.custos_variaveis;
DROP POLICY IF EXISTS "Allow public delete on custos_variaveis" ON public.custos_variaveis;

CREATE POLICY "select own custos_variaveis" ON public.custos_variaveis
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert own custos_variaveis" ON public.custos_variaveis
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update own custos_variaveis" ON public.custos_variaveis
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete own custos_variaveis" ON public.custos_variaveis
  FOR DELETE USING (user_id = auth.uid());

-- configuracoes
DROP POLICY IF EXISTS "Allow public read on configuracoes" ON public.configuracoes;
DROP POLICY IF EXISTS "Allow public insert on configuracoes" ON public.configuracoes;
DROP POLICY IF EXISTS "Allow public update on configuracoes" ON public.configuracoes;
DROP POLICY IF EXISTS "Allow public delete on configuracoes" ON public.configuracoes;

CREATE POLICY "select own configuracoes" ON public.configuracoes
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert own configuracoes" ON public.configuracoes
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update own configuracoes" ON public.configuracoes
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete own configuracoes" ON public.configuracoes
  FOR DELETE USING (user_id = auth.uid());

-- produtos
DROP POLICY IF EXISTS "Allow public read on produtos" ON public.produtos;
DROP POLICY IF EXISTS "Allow public insert on produtos" ON public.produtos;
DROP POLICY IF EXISTS "Allow public update on produtos" ON public.produtos;
DROP POLICY IF EXISTS "Allow public delete on produtos" ON public.produtos;

CREATE POLICY "select own produtos" ON public.produtos
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert own produtos" ON public.produtos
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update own produtos" ON public.produtos
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete own produtos" ON public.produtos
  FOR DELETE USING (user_id = auth.uid());

-- fichas_tecnicas
DROP POLICY IF EXISTS "Allow public read on fichas_tecnicas" ON public.fichas_tecnicas;
DROP POLICY IF EXISTS "Allow public insert on fichas_tecnicas" ON public.fichas_tecnicas;
DROP POLICY IF EXISTS "Allow public update on fichas_tecnicas" ON public.fichas_tecnicas;
DROP POLICY IF EXISTS "Allow public delete on fichas_tecnicas" ON public.fichas_tecnicas;

CREATE POLICY "select own fichas_tecnicas" ON public.fichas_tecnicas
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert own fichas_tecnicas" ON public.fichas_tecnicas
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update own fichas_tecnicas" ON public.fichas_tecnicas
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete own fichas_tecnicas" ON public.fichas_tecnicas
  FOR DELETE USING (user_id = auth.uid());

-- itens_ficha_tecnica
DROP POLICY IF EXISTS "Allow public read on itens_ficha_tecnica" ON public.itens_ficha_tecnica;
DROP POLICY IF EXISTS "Allow public insert on itens_ficha_tecnica" ON public.itens_ficha_tecnica;
DROP POLICY IF EXISTS "Allow public update on itens_ficha_tecnica" ON public.itens_ficha_tecnica;
DROP POLICY IF EXISTS "Allow public delete on itens_ficha_tecnica" ON public.itens_ficha_tecnica;

CREATE POLICY "select own itens_ficha_tecnica" ON public.itens_ficha_tecnica
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert own itens_ficha_tecnica" ON public.itens_ficha_tecnica
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update own itens_ficha_tecnica" ON public.itens_ficha_tecnica
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete own itens_ficha_tecnica" ON public.itens_ficha_tecnica
  FOR DELETE USING (user_id = auth.uid());

-- produtos_taxas
DROP POLICY IF EXISTS "Allow public read on produtos_taxas" ON public.produtos_taxas;
DROP POLICY IF EXISTS "Allow public insert on produtos_taxas" ON public.produtos_taxas;
DROP POLICY IF EXISTS "Allow public update on produtos_taxas" ON public.produtos_taxas;
DROP POLICY IF EXISTS "Allow public delete on produtos_taxas" ON public.produtos_taxas;

CREATE POLICY "select own produtos_taxas" ON public.produtos_taxas
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert own produtos_taxas" ON public.produtos_taxas
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update own produtos_taxas" ON public.produtos_taxas
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete own produtos_taxas" ON public.produtos_taxas
  FOR DELETE USING (user_id = auth.uid());

-- configuracoes_negocio (criada em migration posterior)
DROP POLICY IF EXISTS "Allow public read on configuracoes_negocio" ON public.configuracoes_negocio;
DROP POLICY IF EXISTS "Allow public insert on configuracoes_negocio" ON public.configuracoes_negocio;
DROP POLICY IF EXISTS "Allow public update on configuracoes_negocio" ON public.configuracoes_negocio;
DROP POLICY IF EXISTS "Allow public delete on configuracoes_negocio" ON public.configuracoes_negocio;

CREATE POLICY "select own configuracoes_negocio" ON public.configuracoes_negocio
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert own configuracoes_negocio" ON public.configuracoes_negocio
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update own configuracoes_negocio" ON public.configuracoes_negocio
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete own configuracoes_negocio" ON public.configuracoes_negocio
  FOR DELETE USING (user_id = auth.uid());

-- faturamento_diario (criado em migration posterior)
DROP POLICY IF EXISTS "Allow public read on faturamento_diario" ON public.faturamento_diario;
DROP POLICY IF EXISTS "Allow public insert on faturamento_diario" ON public.faturamento_diario;
DROP POLICY IF EXISTS "Allow public update on faturamento_diario" ON public.faturamento_diario;
DROP POLICY IF EXISTS "Allow public delete on faturamento_diario" ON public.faturamento_diario;

CREATE POLICY "select own faturamento_diario" ON public.faturamento_diario
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "insert own faturamento_diario" ON public.faturamento_diario
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "update own faturamento_diario" ON public.faturamento_diario
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "delete own faturamento_diario" ON public.faturamento_diario
  FOR DELETE USING (user_id = auth.uid());

-- 5) RPC de "claim legado" para garantir o vínculo caso o usuário tenha sido criado depois
CREATE OR REPLACE FUNCTION public.claim_legacy_data_for_marcelayumi()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE uid uuid;
DECLARE current_email text;
BEGIN
  current_email := (SELECT email FROM auth.users WHERE id = auth.uid());
  IF current_email IS NULL OR current_email <> 'marcelayumi@hotmail.com' THEN
    RETURN;
  END IF;

  uid := auth.uid();

  UPDATE public.ingredientes SET user_id = uid WHERE user_id IS NULL;
  UPDATE public.custos_fixos SET user_id = uid WHERE user_id IS NULL;
  UPDATE public.custos_variaveis SET user_id = uid WHERE user_id IS NULL;
  UPDATE public.configuracoes SET user_id = uid WHERE user_id IS NULL;
  UPDATE public.produtos SET user_id = uid WHERE user_id IS NULL;
  UPDATE public.fichas_tecnicas SET user_id = uid WHERE user_id IS NULL;
  UPDATE public.itens_ficha_tecnica SET user_id = uid WHERE user_id IS NULL;
  UPDATE public.produtos_taxas SET user_id = uid WHERE user_id IS NULL;
  UPDATE public.configuracoes_negocio SET user_id = uid WHERE user_id IS NULL;
  UPDATE public.faturamento_diario SET user_id = uid WHERE user_id IS NULL;
END;
$$;

