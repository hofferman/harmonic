#!/usr/bin/env bash
# Deploy do Harmonic — SANDBOX (este VPS, branch develop -> VM106 backend)
# Uso: bash deploy/deploy-sandbox.sh
set -euo pipefail

REPO_DIR="/opt/harmonic-sandbox"
PUBLISH_DIR="/var/www/harmonic-sandbox"
BRANCH="develop"

echo "==> [SANDBOX] Deploy iniciado $(date '+%F %T')"

cd "$REPO_DIR"
echo "==> git fetch + checkout $BRANCH"
git fetch --quiet origin
git checkout --quiet "$BRANCH"
git reset --hard "origin/$BRANCH"
echo "    commit: $(git log --oneline -1)"

echo "==> npm ci"
npm ci --no-audit --no-fund

echo "==> build (aponta para o backend de SANDBOX via .env local)"
# O .env do sandbox (aponta para supabase.hglabs.com.br / VM106) NÃO é versionado;
# fica preservado em $REPO_DIR/.env. Aborta se sumir, para não buildar sem backend.
test -f "$REPO_DIR/.env" || { echo "ERRO: $REPO_DIR/.env ausente (config do backend sandbox)"; exit 1; }
grep -q "supabase.hglabs.com.br" "$REPO_DIR/.env" || echo "AVISO: .env não aponta para a VM106 (confira o backend)"
npm run build

echo "==> publica em $PUBLISH_DIR"
BACKUP="${PUBLISH_DIR}.bak-$(date +%Y%m%d-%H%M%S)"
cp -r "$PUBLISH_DIR" "$BACKUP" 2>/dev/null || true
rm -rf "${PUBLISH_DIR:?}/"*
cp -r dist/* "$PUBLISH_DIR/"

echo "==> OK. Publicado. Backup: $BACKUP"
echo "==> https://sandbox.harmonic.igrejaabrace.com.br"
