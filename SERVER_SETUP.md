# Serveur en ligne

Le projet contient maintenant un serveur Node.js sans dépendances externes. Il utilise SQLite natif pour conserver les comptes, sessions, profils et scores.

## Lancer en local

```powershell
node server.js
```

Puis ouvrir `http://127.0.0.1:8000/`.

Le serveur expose notamment :

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/me`
- `PATCH /api/profile`
- `GET /api/profile/search?q=...`
- `GET /api/profiles/:id`
- `GET /api/friends` · `POST /api/friends/request` · `POST /api/friends/respond`
- `GET/POST /api/scenarios` · `GET /api/scenarios/share/:code`
- `POST /api/scores`
- `GET /api/leaderboard`

La base SQLite est créée dans `aim-trainer.sqlite`. Elle ne doit pas être publiée dans Git. Pour un déploiement public, utiliser HTTPS, une sauvegarde de la base et une limite de requêtes au niveau du proxy.

Le navigateur conserve un fonctionnement local de secours si l’API n’est pas disponible. En HTTP, les comptes et les scores authentifiés sont synchronisés automatiquement vers l’API.
