# CustoCerto — Guia de Produção (Release Candidate)

Guia de deploy, configuração e operação do CustoCerto em produção.
Stack: **Spring Boot + PostgreSQL + JWT próprio** (backend) e **frontend estático (Vite)**.

- Backend: `backend/` (perfil `prod` em `application-prod.yml`)
- Migrations: `db/migration` (Flyway, `ddl-auto: validate`)
- Orquestração: `backend/docker-compose.prod.yml`

---

## 1. Como subir o ambiente (Docker)

Pré-requisitos: Docker + Docker Compose no servidor.

```bash
cd backend
cp .env.prod.example .env.prod        # preencha os valores reais
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

Sobem dois serviços na rede `custocerto-net`:
- `postgres` (volume persistente `custocerto_pg_data_prod`, healthcheck `pg_isready`)
- `api` (perfil `prod`, healthcheck em `/actuator/health`, `restart: unless-stopped`)

Verificar:

```bash
docker compose -f docker-compose.prod.yml ps
curl -fsS http://localhost:8080/actuator/health   # {"status":"UP"}
```

O **frontend** é buildado à parte (`npm run build` → `dist/`) e servido por um
CDN/reverse proxy apontando `VITE_API_BASE_URL` para a URL pública da API.

---

## 2. Variáveis de ambiente

### Obrigatórias

| Variável | Descrição |
|----------|-----------|
| `SPRING_PROFILES_ACTIVE` | Deve ser `prod` |
| `DB_HOST` | Host do PostgreSQL (`postgres` no compose) |
| `DB_PORT` | Porta do PostgreSQL (`5432` interno) |
| `DB_NAME` | Nome do banco |
| `DB_USERNAME` | Usuário do banco |
| `DB_PASSWORD` | Senha do banco |
| `CUSTOCERTO_JWT_SECRET` | Segredo JWT (**mín. 32 caracteres**). Sem ele a API **não inicia** |
| `CUSTOCERTO_CORS_ALLOWED_ORIGINS` | Origens permitidas, separadas por vírgula. **Não** aceita `*` |
| `CUSTOCERTO_APP_FRONTEND_BASE_URL` | URL do frontend (links de reset de senha) |

### Opcionais / SMTP

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `CUSTOCERTO_MAIL_SMTP_ENABLED` | `false` | `true` ativa envio real de e-mail |
| `CUSTOCERTO_MAIL_FROM` | `noreply@custocerto.com.br` | Remetente |
| `SMTP_HOST` / `SMTP_PORT` | — / `587` | Servidor SMTP |
| `SMTP_USERNAME` / `SMTP_PASSWORD` | — | Credenciais SMTP |
| `API_EXTERNAL_PORT` | `8080` | Porta pública da API |
| `DB_POOL_MAX_SIZE` | `10` | Tamanho máx. do pool Hikari |
| `SERVER_PORT` | `8080` | Porta interna do Tomcat |

Gere o segredo JWT com:

```bash
openssl rand -base64 48
```

---

## 3. Configuração de SMTP

O envio de e-mail (recuperação de senha) tem duas implementações selecionadas
automaticamente por `CUSTOCERTO_MAIL_SMTP_ENABLED`:

- **`false` (dev/staging):** `LoggingEmailSender` — o link de reset é apenas
  **logado** no console da API (nenhum e-mail é enviado).
- **`true` (produção):** `SmtpEmailSender` — envia via SMTP usando
  `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` e `CUSTOCERTO_MAIL_FROM`.

Quando `true`, o health check de mail também passa a validar a conexão SMTP
(`management.health.mail.enabled`).

---

## 4. Configuração de HTTPS

A API roda em HTTP na porta 8080 atrás de um **reverse proxy** (Nginx, Traefik,
Caddy, ALB) que termina TLS. O perfil `prod` já usa
`server.forward-headers-strategy: framework`, respeitando `X-Forwarded-*`.

Exemplo mínimo (Nginx):

```nginx
server {
    listen 443 ssl;
    server_name api.custocerto.com.br;

    ssl_certificate     /etc/letsencrypt/live/api.custocerto.com.br/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.custocerto.com.br/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

O cabeçalho HSTS já é emitido pela aplicação (efetivo sob HTTPS).

---

## 5. Configuração de domínio

1. Aponte o DNS do frontend (`app.custocerto.com.br`) para o CDN/host do `dist/`.
2. Aponte o DNS da API (`api.custocerto.com.br`) para o reverse proxy.
3. Configure `CUSTOCERTO_CORS_ALLOWED_ORIGINS` com a(s) origem(ns) do frontend.
4. Configure `CUSTOCERTO_APP_FRONTEND_BASE_URL` com a URL pública do frontend.
5. No build do frontend, defina `VITE_API_BASE_URL=https://api.custocerto.com.br/api/v1`.

---

## 6. Deploy

```bash
cd backend
git pull
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

O Flyway aplica migrations pendentes no startup (`validate` garante schema íntegro).

Frontend:

```bash
npm ci
npm run build      # gera dist/ — publique no CDN/host estático
```

---

## 7. Atualização

```bash
cd backend
git pull
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build api
docker image prune -f      # opcional: limpa imagens antigas
```

Recomenda-se **backup antes de atualizar** (ver seção 9).

---

## 8. Rollback

```bash
# 1) volte o código para a versão anterior
git checkout <tag-ou-commit-anterior>

# 2) rebuild da imagem da API
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build api
```

> **Atenção a migrations:** o Flyway não faz downgrade automático. Se a versão
> anterior for incompatível com o schema atual, **restaure o backup** do banco
> (seção 9) tirado antes da atualização que introduziu a migration.

---

## 9. Backup e Restore

Procedimentos completos em [`backend/docs/BACKUP_RESTORE.md`](backend/docs/BACKUP_RESTORE.md).

Backup rápido:

```bash
docker exec -t custocerto-postgres-prod \
  pg_dump -U "$DB_USERNAME" -d "$DB_NAME" -Fc > custocerto_$(date +%Y%m%d).dump
```

Restore rápido:

```bash
docker cp custocerto_YYYYMMDD.dump custocerto-postgres-prod:/tmp/restore.dump
docker exec -t custocerto-postgres-prod \
  pg_restore -U "$DB_USERNAME" -d "$DB_NAME" --clean --if-exists /tmp/restore.dump
```

---

## 10. Segurança em produção (resumo)

| Item | Estado no perfil `prod` |
|------|--------------------------|
| JWT secret | Obrigatória, mín. 32 chars, sem fallback |
| CORS | Somente origens configuradas; `*` bloqueado |
| Swagger / OpenAPI | **Desabilitado** (`springdoc.*.enabled: false`) |
| Actuator | Expõe apenas `/actuator/health`, sem detalhes |
| Cabeçalhos HTTP | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, HSTS |
| Senhas | BCrypt; reset com token SHA-256, uso único, expira em 1h |
| Datasource | 100% por ENV, sem host/porta hardcoded |
| Migração admin (`/api/v1/admin/migracao/**`) | Desabilitada por padrão (`custocerto.migracao.enabled=false`) |

> Roles/`@PreAuthorize` ainda **não** implementados (fora do escopo deste RC).
> Enquanto isso, mantenha `custocerto.migracao.enabled=false` em produção.

---

## 11. Checklist de produção

- [ ] `.env.prod` preenchido (sem valores de exemplo)
- [ ] `CUSTOCERTO_JWT_SECRET` forte (≥ 32 chars) e único
- [ ] `CUSTOCERTO_CORS_ALLOWED_ORIGINS` com as origens reais (sem `*`)
- [ ] `CUSTOCERTO_APP_FRONTEND_BASE_URL` correto
- [ ] SMTP configurado (`CUSTOCERTO_MAIL_SMTP_ENABLED=true` + credenciais) OU ciente do modo log
- [ ] `DB_PASSWORD` forte
- [ ] Reverse proxy com HTTPS na frente da API
- [ ] `VITE_API_BASE_URL` do frontend apontando para a API pública
- [ ] Backup automático agendado e testado (restore validado)
- [ ] `custocerto.migracao.enabled=false`
- [ ] `docker compose ... ps` com `postgres` e `api` saudáveis
- [ ] `curl https://api.../actuator/health` → `{"status":"UP"}`
- [ ] Swagger inacessível em produção (404)
