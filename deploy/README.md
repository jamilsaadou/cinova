# Déploiement CINOVA sur VPS (Node + PM2 + Nginx + PostgreSQL)

Guide de mise en production sur un VPS Ubuntu/Debian. Pile : Next.js 16 lancé par
**PM2**, derrière **Nginx** (reverse proxy + HTTPS Let's Encrypt), avec **PostgreSQL**
local.

Pré-requis :
- Un VPS Ubuntu 22.04/24.04 (ou Debian 12) avec accès root/sudo.
- Un nom de domaine dont l'enregistrement **DNS A** pointe vers l'IP du VPS.

---

## 1. Préparer l'accès SSH (recommandé : par clé)

L'accès par mot de passe fonctionne, mais une clé SSH est plus sûre et permet
l'automatisation. Depuis votre machine locale :

```bash
ssh-copy-id root@IP_DU_VPS
```

(ou copiez le contenu de `~/.ssh/id_ed25519.pub` dans `~/.ssh/authorized_keys` du serveur).

---

## 2. Provisionner le serveur (une seule fois)

Copiez le dépôt sur le VPS (voir étape 3 pour le clone) **ou** transférez juste
`deploy/provision.sh`, puis exécutez-le en root :

```bash
DOMAIN=VOTRE_DOMAINE DB_PASSWORD='un_mot_de_passe_fort' bash provision.sh
```

Le script installe Node 22, PM2, PostgreSQL (base `db_cinova` + rôle `cinova`),
Nginx, Certbot, UFW, et crée l'utilisateur applicatif `cinova`.

> Astuce : choisissez un mot de passe DB **sans caractères spéciaux** pour éviter
> l'encodage dans l'URL. Sinon, encodez-les (`@` → `%40`, `&` → `%26`, etc.).

---

## 3. Déployer l'application

Passez sous l'utilisateur applicatif :

```bash
su - cinova
```

Clonez le dépôt dans `/home/cinova/cinova` :

```bash
git clone https://github.com/jamilsaadou/cinova.git cinova
cd cinova
```

> Dépôt privé ? Utilisez un **Personal Access Token** dans l'URL, ou une clé de
> déploiement SSH. Sinon le clone HTTPS demandera des identifiants.

Créez le fichier `.env` de production :

```bash
cp deploy/.env.production.example .env
nano .env
```

Renseignez : `DATABASE_URL` (avec le mot de passe choisi à l'étape 2), `AUTH_SECRET`
(`npx auth secret`), `AUTH_URL=https://VOTRE_DOMAINE`, `CRON_SECRET`
(`openssl rand -hex 24`).

Premier déploiement :

```bash
npm ci
npx prisma migrate deploy
npm run db:seed        # données initiales (défis, critères, édition, admin)
npm run build
pm2 start deploy/ecosystem.config.cjs
pm2 save
```

Faites démarrer PM2 au boot (la commande affichée est à lancer **une fois en root**) :

```bash
pm2 startup systemd -u cinova --hp /home/cinova
# -> copier/coller la commande 'sudo env ...' affichée
```

Les mises à jour suivantes se font avec un seul script :

```bash
bash deploy/deploy.sh
```

---

## 4. Configurer Nginx + HTTPS

En root :

```bash
cp /home/cinova/cinova/deploy/nginx-cinova.conf /etc/nginx/sites-available/cinova
sed -i 's/VOTRE_DOMAINE/votre-domaine.tld/' /etc/nginx/sites-available/cinova
ln -sf /etc/nginx/sites-available/cinova /etc/nginx/sites-enabled/cinova
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
```

Obtenez le certificat (Certbot modifie Nginx et met en place le renouvellement auto) :

```bash
certbot --nginx -d votre-domaine.tld
```

Vérifiez : `https://votre-domaine.tld` doit afficher CINOVA.

---

## 5. Cron des rappels de brouillons (optionnel)

L'endpoint `GET /api/cron/reminders` est protégé par l'en-tête `x-cron-secret`.
Ajoutez une tâche cron (en root, ou via `crontab -e` de l'utilisateur cinova) —
exemple tous les jours à 8h :

```bash
0 8 * * * curl -fsS -H "x-cron-secret: VOTRE_CRON_SECRET" https://votre-domaine.tld/api/cron/reminders >/dev/null 2>&1
```

---

## Dépannage

- **Logs applicatifs** : `pm2 logs cinova`
- **Statut** : `pm2 status`
- **Redémarrer** : `pm2 restart cinova`
- **Logs Nginx** : `/var/log/nginx/error.log`
- **Connexion impossible après login** : vérifier `AUTH_URL` (https) et `AUTH_TRUST_HOST=true`.
- **Upload > fichier refusé** : vérifier `client_max_body_size 25M` dans Nginx.
- **Erreur Prisma au build** : `prisma generate` tourne via `prebuild` ; sinon `npx prisma generate`.
