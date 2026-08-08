-- Rollback cirúrgico da consolidação única (companion do script principal)
-- Executar somente se precisar desfazer a consolidação sem restaurar Backup A inteiro.

BEGIN;

DELETE FROM ficha_tecnica_item WHERE id IN (
  '9e3666bd-8d03-4c72-9593-679735978cec',
  'b279e849-09cc-44aa-bc05-3e9a246a888e',
  '2922de71-5e82-4db5-8d40-b784e0c50135',
  '4b5d63c0-6415-4988-a2f3-5075605cfbe0',
  'e0e0dbed-a76c-4be7-ab83-adf24b8bf46e',
  'cf1ef36f-e651-4063-a958-4445af6fe4bf',
  '40500b3c-d6b7-4410-aeea-774edbcb665f',
  '98a94dbc-cc50-402c-aad6-9a65814fbd44',
  '0e0e9558-2e85-4734-a93d-7336da50e96c'
);

DELETE FROM ficha_tecnica WHERE id IN (
  '9e1ab684-cfe4-4077-8505-deea4694222a',
  'd895ff48-c673-4b5b-aaa6-e1464d74e20f'
);

DELETE FROM produto WHERE id IN (
  'd4d663e4-2793-4237-af60-69cf34b57a49',
  'b65ba963-24b1-46b3-b68c-ce1e6d501308'
);

DELETE FROM taxa_venda WHERE id IN (
  '5c9b0438-3649-45fe-9065-72cb8ed0d73c',
  '45a386fe-37e6-417d-bfba-6d08f8db0fb2'
);

DELETE FROM insumo WHERE id IN (
  'ce0cbd78-0809-45fe-8f6e-1018e1d89398',
  '6674a784-a700-4973-89f7-1901357b35c1',
  'a59bbfbc-00d3-4ce7-a6cf-b90005259a55',
  '3ee9cb37-2943-454a-8dc1-b05218764485'
);

COMMIT;
