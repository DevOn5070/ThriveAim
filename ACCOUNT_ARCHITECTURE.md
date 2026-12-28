# Préparation des comptes

L’application fonctionne actuellement en mode invité. Chaque navigateur reçoit un identifiant local stable, sans mot de passe ni transmission réseau. Cette identité est exposée par `window.accountService` afin que le classement puisse être relié à un compte plus tard sans refaire l’interface de jeu.

## Contrat prévu

- `GET /api/me` — retourne l’utilisateur connecté ou `401`.
- `POST /api/auth/signup` — crée un compte avec email, mot de passe et pseudo.
- `POST /api/auth/login` — ouvre une session sécurisée.
- `POST /api/auth/logout` — invalide la session.
- `GET /api/leaderboard?mode=flicking&difficulty=medium&duration=60` — renvoie le classement.
- `POST /api/scores` — enregistre un score authentifié.

## Données minimales

- `users`: `id`, `email`, `password_hash`, `display_name`, `created_at`.
- `sessions`: `id`, `user_id`, `expires_at`.
- `scores`: `id`, `user_id`, `mode`, `difficulty`, `duration_ms`, `score`, `accuracy`, `created_at`.

Le mot de passe ne doit jamais être stocké directement : il devra être haché côté serveur avec Argon2id ou bcrypt. Le navigateur ne devra jamais décider seul qu’un score est valide ; le serveur devra vérifier l’utilisateur, le mode, la durée et les limites anti-triche.

## Étape suivante

Choisir un backend (Supabase/Firebase pour aller vite, ou Node.js + PostgreSQL pour garder le contrôle), puis remplacer les méthodes `signIn`, `signUp` et `signOut` du service par les appels réels. Le classement local pourra ensuite être migré vers `/api/scores`.
