# Guide de publication en ligne — ThriveAim

ThriveAim fonctionne avec un serveur **Node.js ≥ 22** sans dépendances externes et une base **SQLite** native.

## 1. Préparer le dépôt Git

Assure-toi que les fichiers de base de données locale ne sont pas envoyés dans Git (déjà exclus via `.gitignore`).

```powershell
git status
git add .
git commit -m "ThriveAim prêt pour la publication"
git push origin main
```

## 2. Déployer sur Render (le plus simple, recommandé)

1. Crée un compte sur [render.com](https://render.com) et connecte ton dépôt GitHub.
2. Clique sur **New → Web Service** et sélectionne le dépôt `flick-aim-trainer`.
3. Configure le service :
   - **Runtime** : `Node`
   - **Build Command** : *(laisser vide)*
   - **Start Command** : `node server.js`
   - **Health Check Path** : `/api/health`
4. Ajoute les variables d’environnement :
   - `NODE_VERSION` : `22`
   - `DB_PATH` : `/var/data/aim-trainer.sqlite` *(si tu ajoutes un disque persistant monté sur `/var/data` pour conserver les comptes et scores entre les redémarrages)*
5. Clique sur **Create Web Service**.
6. Une fois le déploiement terminé, Render te fournit une URL publique en **HTTPS** (ex. `https://thriveaim.onrender.com`).

## 3. Alternative : Railway ou VPS

- **Railway** : connecte le dépôt GitHub, commande de démarrage `node server.js`, variable `DB_PATH` pointant vers un volume persistant.
- **VPS (Linux)** :
  1. Installe **Node.js ≥ 22**.
  2. Clone le dépôt sur le serveur.
  3. Lance avec `PORT=8000 HOST=0.0.0.0 DB_PATH=/var/lib/thriveaim/aim-trainer.sqlite node server.js` (idéalement via `pm2` ou `systemd`).
  4. Place un reverse proxy (**Nginx** ou **Caddy**) devant le port `8000` pour activer **HTTPS** automatiquement.

## 4. Vérifications après mise en ligne

1. Ouvre l’URL publique : le logo **ThriveAim** et le favicon doivent s’afficher.
2. Teste `https://TON-DOMAINE/api/health` → doit répondre `{"ok":true,"status":"healthy"}`.
3. Crée un compte, joue une partie et vérifie que le score apparaît bien dans **Classement** (onglets `Flick`, `Tracking`, `Switching`, `Reflex`, `Survie`).
