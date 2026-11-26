#!/usr/bin/env bash
#
# CINOVA — Déploiement / mise à jour de l'application.
# À exécuter sous l'utilisateur applicatif (cinova), depuis le dossier du projet
# OU via : bash deploy/deploy.sh
#
# Étapes : git pull -> npm ci -> migrations Prisma -> build -> (re)start PM2.
#
set -euo pipefail

# Se placer à la racine du projet (parent de ce script).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "${SCRIPT_DIR}/.."

echo "==> [1/6] Récupération du code (git pull)"
git pull --ff-only

echo "==> [2/6] Installation des dépendances (npm ci)"
npm ci

echo "==> [3/6] Migrations Prisma (migrate deploy)"
npx prisma migrate deploy

echo "==> [4/6] Build Next.js"
npm run build

echo "==> [5/6] (Re)démarrage via PM2"
pm2 startOrReload deploy/ecosystem.config.cjs
pm2 save

echo "==> [6/6] Terminé."
pm2 status
