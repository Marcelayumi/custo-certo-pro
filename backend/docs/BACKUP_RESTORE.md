# Backup e Restore — PostgreSQL (CustoCerto)

Guia de backup do banco de dados de produção do CustoCerto rodando via
`docker-compose.prod.yml` (serviço `postgres`, container `custocerto-postgres-prod`,
volume `custocerto_pg_data_prod`).

As variáveis `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` são as definidas no `.env.prod`.

---

## 1. Backup manual (dump lógico)

Dump comprimido (formato custom `-Fc`, recomendado — permite restore seletivo):

```bash
docker exec -t custocerto-postgres-prod \
  pg_dump -U "$DB_USERNAME" -d "$DB_NAME" -Fc \
  > custocerto_$(date +%Y%m%d_%H%M%S).dump
```

Dump em SQL puro (texto, fácil de inspecionar):

```bash
docker exec -t custocerto-postgres-prod \
  pg_dump -U "$DB_USERNAME" -d "$DB_NAME" \
  > custocerto_$(date +%Y%m%d_%H%M%S).sql
```

> No Windows PowerShell, troque `$(date ...)` por um nome fixo ou use
> `Get-Date -Format yyyyMMdd_HHmmss`.

---

## 2. Backup automático (cron diário)

Script `backup.sh` (guarde fora do container, ex.: `/opt/custocerto/backup.sh`):

```bash
#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/opt/custocerto/backups"
RETENTION_DAYS=14
STAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

docker exec -t custocerto-postgres-prod \
  pg_dump -U "$DB_USERNAME" -d "$DB_NAME" -Fc \
  > "$BACKUP_DIR/custocerto_$STAMP.dump"

# Remove backups mais antigos que RETENTION_DAYS
find "$BACKUP_DIR" -name 'custocerto_*.dump' -mtime +$RETENTION_DAYS -delete
```

Agende no crontab (todo dia às 02:30):

```cron
30 2 * * * DB_NAME=custocerto DB_USERNAME=custocerto /opt/custocerto/backup.sh >> /var/log/custocerto-backup.log 2>&1
```

> Recomendado: replicar os `.dump` para armazenamento externo (S3, rsync, etc.)
> e testar o restore periodicamente.

---

## 3. Restore

### 3.1 A partir de dump custom (`-Fc`)

```bash
# copie o arquivo para dentro do container (ou monte um volume)
docker cp custocerto_20260101_023000.dump custocerto-postgres-prod:/tmp/restore.dump

# restaure (--clean recria objetos; remova se preferir base vazia)
docker exec -t custocerto-postgres-prod \
  pg_restore -U "$DB_USERNAME" -d "$DB_NAME" --clean --if-exists /tmp/restore.dump
```

### 3.2 A partir de dump SQL puro

```bash
docker cp custocerto_20260101.sql custocerto-postgres-prod:/tmp/restore.sql
docker exec -t custocerto-postgres-prod \
  sh -c "psql -U \"$DB_USERNAME\" -d \"$DB_NAME\" -f /tmp/restore.sql"
```

### 3.3 Restore em base zerada (disaster recovery)

```bash
# 1) suba só o postgres
docker compose -f docker-compose.prod.yml up -d postgres

# 2) (opcional) recrie o schema — CUIDADO, apaga dados
docker exec -t custocerto-postgres-prod \
  psql -U "$DB_USERNAME" -d postgres -c "DROP DATABASE IF EXISTS $DB_NAME;" \
  -c "CREATE DATABASE $DB_NAME OWNER $DB_USERNAME;"

# 3) restaure o dump (seção 3.1)

# 4) suba a API — Flyway valida o schema (ddl-auto: validate)
docker compose -f docker-compose.prod.yml up -d api
```

> Após o restore, a API sobe com `flyway ... validate`. Se o dump veio de uma
> versão de schema compatível, a validação passa sem migrações pendentes.

---

## 4. Backup físico do volume (alternativa)

Snapshot do volume Docker inteiro (com o banco parado, para consistência):

```bash
docker compose -f docker-compose.prod.yml stop postgres
docker run --rm \
  -v custocerto_pg_data_prod:/data \
  -v "$(pwd)":/backup alpine \
  tar czf /backup/pg_volume_$(date +%Y%m%d).tar.gz -C /data .
docker compose -f docker-compose.prod.yml start postgres
```

Restore do volume:

```bash
docker compose -f docker-compose.prod.yml stop postgres
docker run --rm \
  -v custocerto_pg_data_prod:/data \
  -v "$(pwd)":/backup alpine \
  sh -c "rm -rf /data/* && tar xzf /backup/pg_volume_YYYYMMDD.tar.gz -C /data"
docker compose -f docker-compose.prod.yml start postgres
```

---

## 5. Boas práticas

- Teste o restore em ambiente separado ao menos 1x por mês.
- Mantenha ≥ 14 dias de retenção + cópia externa (regra 3-2-1).
- Nunca versione arquivos `.dump`/`.sql` de produção no Git.
- Documente a versão do schema (Flyway) junto de cada backup relevante.
