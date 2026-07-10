# Dockerfile do backend CustoCerto (multi-stage).
# IMPORTANTE: o contexto de build DEVE ser a raiz do repositório (custo-certo-pro),
# pois o Maven copia as migrations Flyway de ../db/migration.
#   docker build -f backend/Dockerfile -t custocerto-api .
# ou via backend/docker-compose.prod.yml (context: ..).

# ---------- Stage 1: build ----------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /workspace

# Cache de dependências: copia só o POM primeiro.
COPY backend/pom.xml backend/pom.xml
COPY backend/.mvn backend/.mvn
RUN mvn -f backend/pom.xml -B -q dependency:go-offline

# Código-fonte + migrations do monorepo (../db/migration relativo ao pom).
COPY db db
COPY backend/src backend/src
RUN mvn -f backend/pom.xml -B -q clean package -DskipTests

# ---------- Stage 2: runtime ----------
FROM eclipse-temurin:21-jre AS runtime
WORKDIR /app

# curl para o healthcheck do container e usuário não-root.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd -r app && useradd -r -g app app

COPY --from=build /workspace/backend/target/*.jar app.jar
USER app

EXPOSE 8080
ENV JAVA_OPTS=""

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
