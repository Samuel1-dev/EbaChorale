# Chorale EBA — Backend API (NestJS / PostgreSQL / Prisma)

Backend REST multi-chorales de la plateforme **Chorale EBA**, gérant indépendamment les trois chorales :
- **Fils d'asaph** (`FILS_D_ASAPH`)
- **Adonaï** (`ADONAI`)
- **Moderne** (`MODERNE`)

## Stack technique

- **Framework** : NestJS 11 + TypeScript (mode strict)
- **Base de données** : PostgreSQL (`EbaChorale`) via Prisma ORM 6
- **Sécurité & Auth** : Argon2id, JWT Access Token (15 min), Refresh Token opaque (30 jours) avec rotation et détection de réutilisation, Helmet, CORS explicite, `@nestjs/throttler`
- **Stockage fichiers** : S3-compatible (`@aws-sdk/client-s3` + URL signées) avec fallback local sécurisé
- **Notifications push** : Firebase Cloud Messaging (`firebase-admin`) + notifications internes en base
- **Documentation interactive** : Swagger UI sur `/api/v1/docs`

## Prérequis

- Node.js >= 20
- PostgreSQL (base `EbaChorale`)
- (Optionnel en production) Bucket S3-compatible, serveur SMTP, compte de service Firebase

## Installation et démarrage

1. Copier le fichier d'environnement :
   ```bash
   cp .env.example .env
   ```
2. Renseigner dans `.env` :
   - `DATABASE_URL` (identifiants PostgreSQL locaux/production pour `EbaChorale`)
   - `JWT_ACCESS_SECRET` et `TOKEN_HMAC_SECRET` (>= 32 caractères aléatoires)
   - `SUPER_ADMIN_EMAIL` et `SUPER_ADMIN_PASSWORD` pour le seed initial
   - Paramètres SMTP, S3 et FCM selon l'environnement
3. Installer les dépendances :
   ```bash
   npm install
   ```
4. Générer le client Prisma et appliquer la migration initiale :
   ```bash
   npm run prisma:generate
   npm run prisma:migrate:deploy
   npm run prisma:seed
   ```
5. Démarrer le serveur :
   ```bash
   npm run start:dev
   ```
6. Accéder à Swagger : `http://localhost:3000/api/v1/docs`

## Tests et vérifications

```bash
npm run lint      # Vérification TypeScript (tsc --noEmit)
npm run build     # Compilation NestJS
npm test          # Tests unitaires Jest
npm run test:e2e  # Tests d'intégration HTTP (Supertest)
```

Pour plus de détails complets sur l'architecture, le modèle de données, la sécurité et l'inventaire des endpoints, consulter [BACKEND_REPORT.md](file:///d:/Projet/EBA%20APP/BACKEND_REPORT.md).
