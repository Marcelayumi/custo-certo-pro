-- Permite "claim" seguro de registros legados (user_id IS NULL) somente para o usuário do e-mail informado.
-- Isso é necessário porque políticas RLS de UPDATE só permitem atualizar linhas onde USING() é verdadeiro.

-- ingredientes
DROP POLICY IF EXISTS "update own ingredientes" ON public.ingredientes;
CREATE POLICY "update own ingredientes" ON public.ingredientes
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND (SELECT email FROM auth.users WHERE id = auth.uid()) = 'marcelayumi@hotmail.com'
    )
  )
  WITH CHECK (user_id = auth.uid());

-- custos_fixos
DROP POLICY IF EXISTS "update own custos_fixos" ON public.custos_fixos;
CREATE POLICY "update own custos_fixos" ON public.custos_fixos
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND (SELECT email FROM auth.users WHERE id = auth.uid()) = 'marcelayumi@hotmail.com'
    )
  )
  WITH CHECK (user_id = auth.uid());

-- custos_variaveis
DROP POLICY IF EXISTS "update own custos_variaveis" ON public.custos_variaveis;
CREATE POLICY "update own custos_variaveis" ON public.custos_variaveis
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND (SELECT email FROM auth.users WHERE id = auth.uid()) = 'marcelayumi@hotmail.com'
    )
  )
  WITH CHECK (user_id = auth.uid());

-- configuracoes
DROP POLICY IF EXISTS "update own configuracoes" ON public.configuracoes;
CREATE POLICY "update own configuracoes" ON public.configuracoes
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND (SELECT email FROM auth.users WHERE id = auth.uid()) = 'marcelayumi@hotmail.com'
    )
  )
  WITH CHECK (user_id = auth.uid());

-- produtos
DROP POLICY IF EXISTS "update own produtos" ON public.produtos;
CREATE POLICY "update own produtos" ON public.produtos
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND (SELECT email FROM auth.users WHERE id = auth.uid()) = 'marcelayumi@hotmail.com'
    )
  )
  WITH CHECK (user_id = auth.uid());

-- fichas_tecnicas
DROP POLICY IF EXISTS "update own fichas_tecnicas" ON public.fichas_tecnicas;
CREATE POLICY "update own fichas_tecnicas" ON public.fichas_tecnicas
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND (SELECT email FROM auth.users WHERE id = auth.uid()) = 'marcelayumi@hotmail.com'
    )
  )
  WITH CHECK (user_id = auth.uid());

-- itens_ficha_tecnica
DROP POLICY IF EXISTS "update own itens_ficha_tecnica" ON public.itens_ficha_tecnica;
CREATE POLICY "update own itens_ficha_tecnica" ON public.itens_ficha_tecnica
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND (SELECT email FROM auth.users WHERE id = auth.uid()) = 'marcelayumi@hotmail.com'
    )
  )
  WITH CHECK (user_id = auth.uid());

-- produtos_taxas
DROP POLICY IF EXISTS "update own produtos_taxas" ON public.produtos_taxas;
CREATE POLICY "update own produtos_taxas" ON public.produtos_taxas
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND (SELECT email FROM auth.users WHERE id = auth.uid()) = 'marcelayumi@hotmail.com'
    )
  )
  WITH CHECK (user_id = auth.uid());

-- configuracoes_negocio
DROP POLICY IF EXISTS "update own configuracoes_negocio" ON public.configuracoes_negocio;
CREATE POLICY "update own configuracoes_negocio" ON public.configuracoes_negocio
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND (SELECT email FROM auth.users WHERE id = auth.uid()) = 'marcelayumi@hotmail.com'
    )
  )
  WITH CHECK (user_id = auth.uid());

-- faturamento_diario
DROP POLICY IF EXISTS "update own faturamento_diario" ON public.faturamento_diario;
CREATE POLICY "update own faturamento_diario" ON public.faturamento_diario
  FOR UPDATE
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND (SELECT email FROM auth.users WHERE id = auth.uid()) = 'marcelayumi@hotmail.com'
    )
  )
  WITH CHECK (user_id = auth.uid());

