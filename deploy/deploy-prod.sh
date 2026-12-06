#!/usr/bin/env bash
# Deploy do Harmonic — PRODUÇÃO (servidor novo 177.153.194.5, branch main -> backend prod)
# Uso: bash deploy/deploy-prod.sh
set -euo pipefail

REPO_DIR="/opt/harmonic-app"
PUBLISH_DIR="/var/www/harmonic"
BRANCH="main"

echo "==> [PROD] Deploy iniciado $(date '+%F %T')"

cd "$REPO_DIR"
echo "==> git fetch + checkout $BRANCH"
git fetch --quiet origin
git checkout --quiet "$BRANCH"
git reset --hard "origin/$BRANCH"
echo "    commit: $(git log --oneline -1)"

echo "==> npm ci"
npm ci --no-audit --no-fund

echo "==> build (aponta para o backend de PRODUÇÃO via .env local)"
# O .env de produção (aponta para supabase-prod.hglabs.com.br) NÃO é versionado;
# fica preservado em $REPO_DIR/.env. Aborta se sumir, para não buildar sem backend.
test -f "$REPO_DIR/.env" || { echo "ERRO: $REPO_DIR/.env ausente (config do backend prod)"; exit 1; }
grep -q "supabase-prod.hglabs.com.br" "$REPO_DIR/.env" || echo "AVISO: .env não aponta para o backend prod (confira)"
npm run build

echo "==> publica em $PUBLISH_DIR"
BACKUP="${PUBLISH_DIR}.bak-$(date +%Y%m%d-%H%M%S)"
cp -r "$PUBLISH_DIR" "$BACKUP" 2>/dev/null || true
rm -rf "${PUBLISH_DIR:?}/"*
cp -r dist/* "$PUBLISH_DIR/"

echo "==> OK. Publicado. Backup: $BACKUP"
echo "==> https://harmonic.igrejaabrace.com.br (após virada do DNS)"
