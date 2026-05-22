-- Índices de apoio a consultas por negócio, competência e listagens.
-- Constraints adicionais de consistência entre agregados (opcional no banco; reforço leve).

-- insumo
CREATE INDEX idx_insumo_negocio ON insumo (negocio_id);
CREATE INDEX idx_insumo_negocio_ativo ON insumo (negocio_id) WHERE excluido_em IS NULL;
CREATE INDEX idx_insumo_negocio_tipo ON insumo (negocio_id, tipo) WHERE excluido_em IS NULL;

-- produto
CREATE INDEX idx_produto_negocio ON produto (negocio_id);
CREATE INDEX idx_produto_negocio_ativo ON produto (negocio_id) WHERE excluido_em IS NULL;
CREATE INDEX idx_produto_negocio_tipo ON produto (negocio_id, tipo) WHERE excluido_em IS NULL;

-- ficha técnica
CREATE INDEX idx_ficha_tecnica_negocio ON ficha_tecnica (negocio_id);
CREATE INDEX idx_ficha_tecnica_produto ON ficha_tecnica (produto_id);

CREATE INDEX idx_ficha_item_ficha ON ficha_tecnica_item (ficha_tecnica_id);
CREATE INDEX idx_ficha_item_insumo ON ficha_tecnica_item (insumo_id);

CREATE INDEX idx_ficha_revisao_ficha ON ficha_tecnica_revisao (ficha_tecnica_id, numero_revisao DESC);
CREATE INDEX idx_ficha_item_revisao_revisao ON ficha_tecnica_item_revisao (revisao_id);

-- taxa venda / vínculo
CREATE INDEX idx_taxa_venda_negocio ON taxa_venda (negocio_id);
CREATE INDEX idx_taxa_venda_negocio_ativa ON taxa_venda (negocio_id) WHERE excluido_em IS NULL AND ativa = TRUE;

CREATE INDEX idx_produto_taxa_negocio ON produto_taxa_venda (negocio_id);
CREATE INDEX idx_produto_taxa_taxa ON produto_taxa_venda (taxa_venda_id);

-- custo fixo
CREATE INDEX idx_custo_fixo_negocio ON custo_fixo (negocio_id);
CREATE INDEX idx_custo_fixo_negocio_ativo ON custo_fixo (negocio_id) WHERE excluido_em IS NULL AND ativo = TRUE;

-- despesa variável (mês de competência)
CREATE INDEX idx_despesa_negocio_mes ON despesa_variavel (negocio_id, mes_referencia);
CREATE INDEX idx_despesa_negocio_data ON despesa_variavel (negocio_id, data_competencia);

-- faturamento
CREATE INDEX idx_faturamento_negocio_data_desc ON faturamento_diario (negocio_id, data DESC);

-- fechamento
CREATE INDEX idx_fechamento_negocio_mes_desc ON fechamento_mensal (negocio_id, mes_referencia DESC);

-- auditoria
CREATE INDEX idx_auditoria_negocio_tempo ON auditoria_evento (negocio_id, ocorrido_em DESC);
CREATE INDEX idx_auditoria_entidade ON auditoria_evento (entidade, entidade_id);

-- Consistência negocio_id entre ficha, produto e taxas: PostgreSQL não permite subconsultas em CHECK.
-- Garantir na aplicação ou via triggers (ex.: trg_validar_negocio_ficha) em migração futura se necessário.
