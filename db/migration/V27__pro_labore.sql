-- Pró-labore (retirada dos proprietários) separado da mão de obra de produção.
-- salario_producao continua sendo a base do custo/hora e custo/minuto.

ALTER TABLE configuracao_negocio
  ADD COLUMN IF NOT EXISTS pro_labore NUMERIC(14, 4) NOT NULL DEFAULT 0;

COMMENT ON COLUMN configuracao_negocio.salario_producao IS
  'Valor mensal da mão de obra produtiva (equipe). Base do custo/hora e custo/minuto.';

COMMENT ON COLUMN configuracao_negocio.pro_labore IS
  'Retirada mensal dos proprietários/sócios. Não entra no cálculo do custo por minuto.';

-- Continuidade de UX: quem já informava valor em salario_producao (exibido como "Pró-labore")
-- passa a ver o mesmo valor no card de Pró-labore. Alterar pró-labore depois NÃO muda o custo/minuto.
UPDATE configuracao_negocio
SET pro_labore = salario_producao
WHERE COALESCE(pro_labore, 0) = 0
  AND COALESCE(salario_producao, 0) > 0;
