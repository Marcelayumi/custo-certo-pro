-- Consolidação única MVP → tenant oficial (marcelayumi@gmail.com)
-- NÃO É Flyway. Executar uma única vez após Backup A validado.
-- Origem: 609b7eec-cffd-4e00-b814-166ccf6ead53 (somente leitura)
-- Destino: c154e509-0446-4f4b-b7d0-58aea1e03378

BEGIN;

-- Constantes
-- OFICIAL: c154e509-0446-4f4b-b7d0-58aea1e03378
-- Insumos existentes (mapeamento bolo): farinha 5a343ba6, acucar fb91af67, leite 841d256a, ovo 81d1a75d
-- chocolate em po oficial: dd06abc2

-- 1) Insumos novos (4)
INSERT INTO insumo (id, negocio_id, nome, tipo, unidade_medida, preco_lote, quantidade_lote, preco_unitario_calculado, ativo)
VALUES
  ('ce0cbd78-0809-45fe-8f6e-1018e1d89398', 'c154e509-0446-4f4b-b7d0-58aea1e03378', 'biscoito maizena', 'INGREDIENTE', 'G', 5.5000, 300.0000, 0.018333, true),
  ('6674a784-a700-4973-89f7-1901357b35c1', 'c154e509-0446-4f4b-b7d0-58aea1e03378', 'tody', 'INGREDIENTE', 'G', 19.0000, 700.0000, 0.027143, true),
  ('a59bbfbc-00d3-4ce7-a6cf-b90005259a55', 'c154e509-0446-4f4b-b7d0-58aea1e03378', 'creme de leite', 'INGREDIENTE', 'UNIDADE', 2.7000, 1.0000, 2.700000, true),
  ('3ee9cb37-2943-454a-8dc1-b05218764485', 'c154e509-0446-4f4b-b7d0-58aea1e03378', 'leite condensado', 'INGREDIENTE', 'UNIDADE', 5.4000, 1.0000, 5.400000, true);

-- 2) Produtos novos (2)
INSERT INTO produto (id, negocio_id, nome, tipo, preco_venda, rendimento, tempo_producao_minutos, categoria, ativo)
VALUES
  ('d4d663e4-2793-4237-af60-69cf34b57a49', 'c154e509-0446-4f4b-b7d0-58aea1e03378', 'bolo', 'RECEITA', 12.0000, 12.00, 0, 'DOCE', true),
  ('b65ba963-24b1-46b3-b68c-ce1e6d501308', 'c154e509-0446-4f4b-b7d0-58aea1e03378', 'palha italiana', 'RECEITA', 8.0000, 8.00, 90, 'DOCE', true);

-- 3) Taxas de venda (2)
INSERT INTO taxa_venda (id, negocio_id, nome, tipo, valor, ativa)
VALUES
  ('5c9b0438-3649-45fe-9065-72cb8ed0d73c', 'c154e509-0446-4f4b-b7d0-58aea1e03378', 'Embalagem app', 'VALOR_FIXO_POR_UNIDADE', 1.2000, true),
  ('45a386fe-37e6-417d-bfba-6d08f8db0fb2', 'c154e509-0446-4f4b-b7d0-58aea1e03378', 'Cartao credito', 'PERCENTUAL_SOBRE_PRECO', 3.5000, true);

-- 4) Fichas técnicas (2)
INSERT INTO ficha_tecnica (id, negocio_id, produto_id, revisao_atual, custo_total_materiais)
VALUES
  ('9e1ab684-cfe4-4077-8505-deea4694222a', 'c154e509-0446-4f4b-b7d0-58aea1e03378', 'd4d663e4-2793-4237-af60-69cf34b57a49', 1, 6.5875),
  ('d895ff48-c673-4b5b-aaa6-e1464d74e20f', 'c154e509-0446-4f4b-b7d0-58aea1e03378', 'b65ba963-24b1-46b3-b68c-ce1e6d501308', 1, 20.9165);

-- 5) Itens de ficha (9)
INSERT INTO ficha_tecnica_item (id, ficha_tecnica_id, insumo_id, quantidade, custo_linha, ordem)
VALUES
  -- bolo (insumos mapeados para existentes no oficial)
  ('9e3666bd-8d03-4c72-9593-679735978cec', '9e1ab684-cfe4-4077-8505-deea4694222a', '5a343ba6-9bc5-4bb5-aa05-c453d8ca9003', 500.000000, 1.6250, 0),
  ('b279e849-09cc-44aa-bc05-3e9a246a888e', '9e1ab684-cfe4-4077-8505-deea4694222a', 'fb91af67-5230-42f2-b75e-c3d51f49aa6c', 200.000000, 1.5800, 1),
  ('2922de71-5e82-4db5-8d40-b784e0c50135', '9e1ab684-cfe4-4077-8505-deea4694222a', '841d256a-78a2-49c2-9aaa-9287e146aa3a', 150.000000, 0.6825, 2),
  ('4b5d63c0-6415-4988-a2f3-5075605cfbe0', '9e1ab684-cfe4-4077-8505-deea4694222a', '81d1a75d-cb68-4889-b2ef-7d46aa0c3b7c', 4.000000, 2.7000, 3),
  -- palha italiana
  ('e0e0dbed-a76c-4be7-ab83-adf24b8bf46e', 'd895ff48-c673-4b5b-aaa6-e1464d74e20f', '3ee9cb37-2943-454a-8dc1-b05218764485', 1.000000, 5.4000, 0),
  ('cf1ef36f-e651-4063-a958-4445af6fe4bf', 'd895ff48-c673-4b5b-aaa6-e1464d74e20f', 'dd06abc2-e4a5-482e-8260-51fd58f8f061', 70.000000, 2.5200, 1),
  ('40500b3c-d6b7-4410-aeea-774edbcb665f', 'd895ff48-c673-4b5b-aaa6-e1464d74e20f', '6674a784-a700-4973-89f7-1901357b35c1', 70.000000, 1.9000, 2),
  ('98a94dbc-cc50-402c-aad6-9a65814fbd44', 'd895ff48-c673-4b5b-aaa6-e1464d74e20f', 'ce0cbd78-0809-45fe-8f6e-1018e1d89398', 458.000000, 8.3965, 3),
  ('0e0e9558-2e85-4734-a93d-7336da50e96c', 'd895ff48-c673-4b5b-aaa6-e1464d74e20f', 'a59bbfbc-00d3-4ce7-a6cf-b90005259a55', 1.000000, 2.7000, 4);

COMMIT;
