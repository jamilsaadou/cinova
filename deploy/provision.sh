#!/usr/bin/env bash
#
# CINOVA — Provisioning d'un VPS Ubuntu/Debian (à exécuter UNE fois, en root).
# Installe : Node.js, PM2, PostgreSQL (base + rôle), Nginx, Certbot, UFW,
# et crée l'utilisateur applicatif.
#
# Usage :
#   DOMAIN=cinova.ne DB_PASSWORD='motdepasse_fort' bash provision.sh
#
# Variables (avec valeurs par défaut) :
#   DOMAIN        (obligatoire) nom de domaine, ex. cinova.ne
#   DB_PASSWORD   (obligatoire) mot de passe du rôle Postgres applicatif
#   DB_NAME       db_cinova
#   DB_USER       cinova
#   APP_USER      cinova
#   NODE_MAJOR    22
#
set -euo pipefail

DOMAIN="${DOMAIN:?Définissez DOMAIN=votre-domaine.tld}"
DB_PASSWORD="${DB_PASSWORD:?Définissez DB_PASSWORD='...'}"
DB_NAME="${DB_NAME:-db_cinova}"
DB_USER="${DB_USER:-cinova}"
APP_USER="${APP_USER:-cinova}"
NODE_MAJOR="${NODE_MAJOR:-22}"

if [ "$(id -u)" -ne 0 ]; then
  echo "Ce script doit être exécuté en root (ou via sudo)." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

echo "==> [1/8] Mise à jour du système"
apt-get update -y
apt-get upgrade -y

echo "==> [2/8] Paquets de base"
apt-get install -y curl git build-essential ufw ca-certificates gnupg

echo "==> [3/8] Node.js ${NODE_MAJOR}.x"
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/v\([0-9]*\).*/\1/')" -lt "$NODE_MAJOR" ]; then
  curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | bash -
  apt-get install -y nodejs
fi
node -v

echo "==> [4/8] PM2 (gestionnaire de processus)"
npm install -g pm2

echo "==> [5/8] PostgreSQL (base + rôle)"
apt-get install -y postgresql postgresql-contrib
systemctl enable --now postgresql

sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${DB_USER}') THEN
    CREATE ROLE ${DB_USER} LOGIN PASSWORD '${DB_PASSWORD}';
  ELSE
    ALTER ROLE ${DB_USER} PASSWORD '${DB_PASSWORD}';
  END IF;
END \$\$;
SQL

if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
  sudo -u postgres createdb -O "${DB_USER}" "${DB_NAME}"
  echo "    Base ${DB_NAME} créée."
else
  echo "    Base ${DB_NAME} déjà présente."
fi

echo "==> [6/8] Nginx + Certbot"
apt-get install -y nginx certbot python3-certbot-nginx
systemctl enable --now nginx

echo "==> [7/8] Utilisateur applicatif : ${APP_USER}"
if ! id -u "${APP_USER}" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "${APP_USER}"
  echo "    Utilisateur ${APP_USER} créé."
fi

echo "==> [8/8] Pare-feu UFW"
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo
echo "============================================================"
echo " Provisioning terminé."
echo "   Domaine        : ${DOMAIN}"
echo "   Base Postgres  : ${DB_NAME}"
echo "   Rôle Postgres  : ${DB_USER}"
echo "   Utilisateur app: ${APP_USER}"
echo
echo " DATABASE_URL à mettre dans .env :"
echo "   postgresql://${DB_USER}:<MOT_DE_PASSE_URL_ENCODE>@localhost:5432/${DB_NAME}?schema=public"
echo
echo " Étape suivante : déployer l'app sous l'utilisateur ${APP_USER}"
echo " (voir deploy/README.md)."
echo "============================================================"
