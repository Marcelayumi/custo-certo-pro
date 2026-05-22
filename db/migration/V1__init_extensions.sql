-- Extensões necessárias para gen_random_uuid() e funções criptográficas (compatibilidade PostgreSQL 13+).
-- A partir do PostgreSQL 13, gen_random_uuid() está disponível com a extensão pgcrypto.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
