// CINOVA — configuration PM2.
// Démarre Next.js en production (next start) sur le port 3000.
// Les variables d'environnement sont lues depuis le fichier .env du projet
// (chargé automatiquement par Next.js au runtime).
module.exports = {
  apps: [
    {
      name: "cinova",
      cwd: "/home/cinova/cinova",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "600M",
      env: {
        NODE_ENV: "production",
        PORT: "3000",
      },
    },
  ],
};
