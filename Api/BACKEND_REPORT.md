# BACKEND_REPORT — Chorale EBA Backend (NestJS)

## A. Présentation générale

### Technologies utilisées
- **Runtime & Langage** : Node.js (`v26.15.0` sur l'environnement de développement), TypeScript `^5.9.3` (mode `strict: true`).
- **Framework** : NestJS `^11.2.14` (`@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`, `@nestjs/config`, `@nestjs/jwt`, `@nestjs/passport`, `@nestjs/throttler`, `@nestjs/swagger`).
- **Base de données & ORM** : PostgreSQL (`EbaChorale`) avec Prisma ORM `6.19.3` (`@prisma/client` et `prisma`).
- **Sécurité & Validation** : `argon2` (`argon2id`), `helmet`, `joi`, `class-validator`, `class-transformer`, `node:crypto`.
- **Notifications & Stockage & Mail** : `firebase-admin`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `nodemailer`.
- **Tests** : `jest`, `ts-jest`, `@nestjs/testing`, `supertest`.

### Architecture adoptée
- Architecture modulaire NestJS découpée par domaine fonctionnel (`21` modules métier + `PrismaModule` global + `CommonModule` global).
- **Multi-tenant logique à 3 chorales indépendantes** (`Fils d'asaph`, `Adonaï`, `Moderne`) avec compte utilisateur global unique (`User`) et table pivot d'appartenance (`ChoirMembership` avec contrainte `@@unique([userId, choirId])`).
- **Double barrière d'isolation** :
  1. Contrôle d'accès centralisé par `ChoirMembershipGuard` qui vérifie côté serveur l'existence de la chorale, le statut `ACTIVE` de l'appartenance et les permissions effectives stockées en base (`ChoirRolePermission`).
  2. Filtrage systématique par `choirId` et validation des relations inter-entités dans chaque service Prisma.

### Organisation générale du backend
- **Préfixe API global** : `/api/v1` (configurable via `API_PREFIX`).
- **Guards globaux enregistrés dans `AppModule`** : `ThrottlerGuard`, `JwtAuthGuard` (avec contournement explicite uniquement sur les routes marquées `@Public()`), `SuperAdminGuard` (pour `@SuperAdminOnly()`).
- **Pipeline HTTP transversal** : `RequestIdMiddleware` (`X-Request-Id`) → `helmet` + `CORS` explicite + `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`) → Controllers → Services Prisma → `ResponseTransformInterceptor` (format uniforme de réussite) / `GlobalExceptionFilter` (format uniforme d'erreur en français sans fuite technique).

---

## B. Structure des fichiers

### Arborescence complète

```text
.env.example
.gitignore
nest-cli.json
package.json
README.md
tsconfig.build.json
tsconfig.json
BACKEND_REPORT.md
src/
  main.ts
  app.module.ts
  common/
    common.module.ts
    constants/
      error-codes.ts
      permissions.ts
    decorators/
      choir-permissions.decorator.ts
      current-user.decorator.ts
      public.decorator.ts
      response-message.decorator.ts
      skip-response-transform.decorator.ts
    dto/
      pagination-query.dto.ts
    exceptions/
      app.exception.ts
    filters/
      global-exception.filter.ts
      global-exception.filter.spec.ts
    guards/
      choir-membership.guard.ts
      choir-membership.guard.spec.ts
      super-admin.guard.ts
    interceptors/
      response-transform.interceptor.ts
    interfaces/
      api-response.interface.ts
      authenticated-user.interface.ts
    middleware/
      request-id.middleware.ts
    pipes/
      safe-uuid.pipe.ts
    services/
      audit-log.service.ts
    utils/
      app-logger.service.ts
      crypto.util.ts
  config/
    configuration.ts
    env.validation.ts
  database/
    prisma.module.ts
    prisma.service.ts
    prisma/
      schema.prisma
      seed.ts
      migrations/
        migration_lock.toml
        20261217000000_init/
          migration.sql
  modules/
    admin/
      admin.controller.ts
      admin.module.ts
      admin.service.ts
      admin.service.spec.ts
      dto/admin.dto.ts
    announcements/
      announcements.controller.ts
      announcements.module.ts
      announcements.service.ts
      dto/announcements.dto.ts
    attendance/
      attendance.controller.ts
      attendance.module.ts
      attendance.service.ts
      attendance.service.spec.ts
      dto/attendance.dto.ts
    auth/
      auth.controller.ts
      auth.module.ts
      auth.service.ts
      auth.service.spec.ts
      dto/auth.dto.ts
      guards/jwt-auth.guard.ts
      guards/jwt-auth.guard.spec.ts
      services/mail.service.ts
    chorales/
      chorales.controller.ts
      chorales.module.ts
      chorales.service.ts
      dto/chorales.dto.ts
    contributions/
      contributions.controller.ts
      contributions.module.ts
      contributions.service.ts
      contributions.service.spec.ts
      dto/contributions.dto.ts
    cultes/
      cultes.controller.ts
      cultes.module.ts
      cultes.service.ts
      cultes.service.spec.ts
      dto/cultes.dto.ts
    events/
      events.controller.ts
      events.module.ts
      events.service.ts
      dto/events.dto.ts
    files/
      files.controller.ts
      files.module.ts
      files.service.ts
      files.service.spec.ts
      dto/files.dto.ts
      interfaces/storage-provider.interface.ts
      providers/storage.providers.ts
    members/
      members.controller.ts
      members.module.ts
      members.service.ts
      dto/members.dto.ts
    memberships/
      memberships.controller.ts
      memberships.module.ts
      memberships.service.ts
      memberships.service.spec.ts
      dto/memberships.dto.ts
    notifications/
      notifications.controller.ts
      notifications.module.ts
      notifications.service.ts
      dto/notifications.dto.ts
    rehearsals/
      rehearsals.controller.ts
      rehearsals.module.ts
      rehearsals.service.ts
      dto/rehearsals.dto.ts
    repertoires/
      repertoires.controller.ts
      repertoires.module.ts
      repertoires.service.ts
      repertoires.service.spec.ts
      dto/repertoires.dto.ts
    roles/
      roles.controller.ts
      roles.module.ts
      roles.service.ts
      dto/roles.dto.ts
    song-templates/
      song-templates.controller.ts
      song-templates.module.ts
      song-templates.service.ts
      dto/song-templates.dto.ts
    songs/
      songs.controller.ts
      songs.module.ts
      songs.service.ts
      songs.service.spec.ts
      dto/songs.dto.ts
    statistics/
      statistics.controller.ts
      statistics.module.ts
      statistics.service.ts
    themes/
      themes.controller.ts
      themes.module.ts
      themes.service.ts
      dto/themes.dto.ts
    types/
      types.controller.ts
      types.module.ts
      types.service.ts
      dto/types.dto.ts
    users/
      users.controller.ts
      users.module.ts
      users.service.ts
      dto/users.dto.ts
test/
  app.e2e-spec.ts
  jest-e2e.json
```

### Rôle des principaux dossiers
- `src/config/` : chargement typé et validation Joi stricte au démarrage des variables d'environnement.
- `src/common/` : briques transversales (codes d'erreur, matrice de permissions, décorateurs, guards multi-chorales/SuperAdmin, filtre global d'exceptions, intercepteur de formatage, middleware `RequestId`, service d'audit, logger avec masquage des secrets).
- `src/database/` : module Prisma global, service de connexion, schéma complet, script `seed.ts` et migration SQL initiale.
- `src/modules/` : les 21 modules fonctionnels isolés par responsabilité.

---

## C. Modules développés

### 1. `auth`
- **Fonctionnalités** : inscription, OTP e-mail 6 chiffres (5 min, usage unique, tentatives max, cooldown renvoi, invalidation des anciens OTP), connexion Argon2id avec verrouillage anti brute-force, JWT Access Token (15 min), Refresh Token opaque (30 jours) avec rotation et détection de réutilisation par famille, sessions multi-appareils, déconnexion courante/ciblée/globale, réinitialisation du mot de passe.
- **Services** : `AuthService`, `MailService`. **Controller** : `AuthController`. **Guard** : `JwtAuthGuard`.
- **Entités** : `User`, `EmailOtpCode`, `PasswordResetToken`, `Session`, `RefreshTokenRecord`, `AuditLog`.
- **Permissions** : routes publiques pour inscription/OTP/login/refresh/reset ; routes authentifiées pour gestion de ses propres sessions.

### 2. `users`
- **Fonctionnalités** : consultation du profil global et des appartenances aux chorales, mise à jour des informations personnelles, changement de mot de passe (avec révocation des autres sessions actives).
- **Services** : `UsersService`. **Controller** : `UsersController`.
- **Entités** : `User`, `ChoirMembership`, `StoredFile`.
- **Permissions** : utilisateur authentifié sur son propre compte (`userId` issu du JWT).

### 3. `chorales`
- **Fonctionnalités** : liste des trois chorales avec statut d'appartenance de l'utilisateur, consultation des détails, mise à jour de description/paramètres, modification de la photo de la chorale.
- **Services** : `ChoralesService`. **Controller** : `ChoralesController`.
- **Entités** : `Choir`, `StoredFile`.
- **Permissions** : `CHOIR_READ`, `CHOIR_UPDATE`, `CHOIR_PHOTO_UPDATE` (Président ou Administrateur général).

### 4. `roles`
- **Fonctionnalités** : consultation des 6 profils/rôles standards (`PRESIDENT`, `TREASURER`, `SECRETARY`, `CONDUCTOR`, `SPIRITUAL_ADVISOR`, `MEMBER`), personnalisation de leurs permissions par chorale (tout en verrouillant les permissions critiques du Président), et gestion de profils personnalisés (`ChoirProfile`) globaux ou par chorale.
- **Services** : `RolesService`. **Controller** : `RolesController`.
- **Entités** : `ChoirRolePermission`, `ChoirProfile`, `ChoirProfilePermission`.
- **Permissions** : `CHOIR_READ`, et `PRESIDENT` + `ROLE_ASSIGN` pour modifier les rôles/profils d'une chorale (et SuperAdmin via `/admin/*`).

### 5. `memberships`
- **Fonctionnalités** : demande d'adhésion (`PENDING`), liste des demandes, approbation/refus par le Président, activation/suspension, attribution de fonction (`role`) et/ou profil personnalisé (`profileId`) avec blocage d'auto-élévation, attribution/retrait de permissions individuelles par membre (`MembershipPermissionOverride`), départ d'une chorale (en empêchant le départ du dernier Président actif).
- **Services** : `MembershipsService`. **Controller** : `MembershipsController`.
- **Entités** : `ChoirMembership`, `MembershipPermissionOverride`, `AuditLog`.
- **Permissions** : `MEMBERSHIP_MANAGE`, `ROLE_ASSIGN`.

### 6. `members`
- **Fonctionnalités** : annuaire filtrable des membres actifs d'une chorale, fiche membre, mise à jour de son propre profil spécifique à la chorale (`voicePart`, `bio`).
- **Services** : `MembersService`. **Controller** : `MembersController`.
- **Entités** : `ChoirMembership`.
- **Permissions** : `MEMBER_READ` et appartenance active.

### 7. `themes`
- **Fonctionnalités** : CRUD des thèmes musicaux isolés par chorale, protection contre la suppression d'un thème référencé par des types.
- **Services** : `ThemesService`. **Controller** : `ThemesController`.
- **Entités** : `Theme`.
- **Permissions** : `MUSIC_READ`, `THEME_WRITE`.

### 8. `types`
- **Fonctionnalités** : CRUD des types rattachés à un thème de la même chorale, protection contre la suppression si des répertoires y sont rattachés.
- **Services** : `TypesService`. **Controller** : `TypesController`.
- **Entités** : `MusicType`, `Theme`.
- **Permissions** : `MUSIC_READ`, `TYPE_WRITE`.

### 9. `song-templates`
- **Fonctionnalités** : consultation du modèle système prédéfini et CRUD des modèles personnalisés par chorale avec champs typés configurables.
- **Services** : `SongTemplatesService`. **Controller** : `SongTemplatesController`.
- **Entités** : `SongTemplate`.
- **Permissions** : `MUSIC_READ`, `SONG_TEMPLATE_WRITE`.

### 10. `songs`
- **Fonctionnalités** : bibliothèque centrale des chants par chorale avec validation métier stricte : un chant connu (`isKnown: true`) peut avoir paroles, audio, photo (`SONG_PHOTO`) et/ou vidéo (`SONG_VIDEO`) facultatifs ; un chant non connu (`isKnown: false`) exige obligatoirement des paroles. La modification/suppression d'un chant central n'impacte ni ne supprime les copies dans les répertoires.
- **Services** : `SongsService`. **Controller** : `SongsController`.
- **Entités** : `Song`, `SongTemplate`, `StoredFile`.
- **Permissions** : `MUSIC_READ`, `SONG_WRITE`.

### 11. `repertoires`
- **Fonctionnalités** : gestion des répertoires rattachés aux types avec informations musicales fixes (`scale`, `lead`, `chorus`, `modulations`, `observations`) + `customMusicalFields`, ajout de copies indépendantes de chants (depuis la bibliothèque centrale ou saisie directe, incluant audio/photo/vidéo), réorganisation et modification autonome des copies.
- **Services** : `RepertoiresService`. **Controller** : `RepertoiresController`.
- **Entités** : `Repertoire`, `RepertoireSong`, `Song`, `MusicType`.
- **Permissions** : `MUSIC_READ`, `REPERTOIRE_WRITE`.

### 12. `events`
- **Fonctionnalités** : gestion des événements, rubriques propres par événement (non partagées), ajout/retrait d'éléments musicaux avec capture d'instantané (`eventTitleSnapshot`, `eventDateSnapshot`, `rubricTitleSnapshot`, `titleSnapshot`, `lyricsSnapshot`, `musicalInfoSnapshot`). Suppression logique de l'événement (`isDeleted: true`) et endpoint dédié à la consultation de l'historique musical conservé.
- **Services** : `EventsService`. **Controller** : `EventsController`.
- **Entités** : `Event`, `EventRubric`, `EventProgramItem`.
- **Permissions** : `EVENT_READ`, `EVENT_WRITE`, `EVENT_PROGRAM_WRITE`.

### 13. `cultes`
- **Fonctionnalités** : gestion des rubriques communes de culte par chorale (création, modification, réorganisation, désactivation par Président et Chef d'orchestre) sans modifier les cultes existants ; création/modification/suppression des programmes de culte par le Président avec copie instantanée des rubriques actives ; organisation des chants et répertoires dans les rubriques par le Chef d'orchestre.
- **Services** : `CultesService`. **Controller** : `CultesController`.
- **Entités** : `CulteRubricTemplate`, `CulteProgram`, `CulteProgramRubric`, `CulteProgramItem`.
- **Permissions** : `CULTE_READ`, `CULTE_WRITE`, `CULTE_RUBRIC_WRITE`, `CULTE_PROGRAM_WRITE`.

### 14. `rehearsals`
- **Fonctionnalités** : gestion des calendriers récurrents (`WEEKLY`, `BIWEEKLY`, `MONTHLY`), génération automatique idempotente de séances sur une plage de dates, création et mise à jour de répétitions manuelles.
- **Services** : `RehearsalsService`. **Controller** : `RehearsalsController`.
- **Entités** : `RehearsalSchedule`, `Rehearsal`.
- **Permissions** : `REHEARSAL_READ`, `REHEARSAL_WRITE`.

### 15. `attendance`
- **Fonctionnalités** : prise de présence en lot (`PRESENT`, `LATE`, `ABSENT`), déclaration d'absence par le membre, validation/rejet par le Président avec codes `SA` (non justifiée), `MNV` (non justifiée), `MV` (justifiée), affectation automatique de `SA` aux absences non déclarées, conservation de l'historique complet dans `AbsenceDecisionHistory`.
- **Services** : `AttendanceService`. **Controller** : `AttendanceController`.
- **Entités** : `AttendanceRecord`, `AbsenceDeclaration`, `AbsenceDecisionHistory`.
- **Permissions** : `ATTENDANCE_READ`, `ATTENDANCE_WRITE`, et `PRESIDENT` + `ATTENDANCE_VALIDATE`.

### 16. `contributions`
- **Fonctionnalités** : gestion des campagnes selon 3 modes (`EXPECTED_PARTIAL_OR_FULL`, `FIXED_MANDATORY`, `FREE_PARTICIPATION`), enregistrement atomique des paiements par le Trésorier avec contrôle des montants, bilan par campagne et historique personnel.
- **Services** : `ContributionsService`. **Controller** : `ContributionsController`.
- **Entités** : `ContributionCampaign`, `ContributionPayment`.
- **Permissions** : `CONTRIBUTION_READ`, `CONTRIBUTION_MANAGE`, `PAYMENT_RECORD`, `STATS_FINANCE_READ`.

### 17. `announcements`
- **Fonctionnalités** : publication, épinglage, archivage et suppression d'annonces par tous les responsables (`ANNOUNCEMENT_WRITE`), consultation par les membres (`ANNOUNCEMENT_READ`), diffusion automatique aux membres via `NotificationsService`.
- **Services** : `AnnouncementsService`. **Controller** : `AnnouncementsController`.
- **Entités** : `Announcement`.
- **Permissions** : `ANNOUNCEMENT_READ`, `ANNOUNCEMENT_WRITE`.

### 18. `notifications`
- **Fonctionnalités** : enregistrement/désactivation des tokens FCM multi-appareils, préférences individuelles globales ou par chorale, boîte de notifications internes, marquage lu/tout lu, envoi push multicast via `firebase-admin` (lorsque `FCM_ENABLED=true`).
- **Services** : `NotificationsService`. **Controller** : `NotificationsController`.
- **Entités** : `DeviceToken`, `NotificationPreference`, `Notification`.
- **Permissions** : utilisateur authentifié sur ses propres notifications/préférences (et appartenance active vérifiée si préférence liée à une chorale).

### 19. `files`
- **Fonctionnalités** : téléversement multipart sécurisé avec validation de taille, MIME et octets magiques (JPEG, PNG, WebP, PDF, MP3, M4A/AAC, WAV, OGG), stockage S3-compatible via URL signées temporaires (ou fallback local via proxy authentifié), aucun chemin interne ni `objectKey` exposé au client, contrôle d'accès par chorale.
- **Services** : `FilesService` (`S3StorageProvider`, `LocalFallbackStorageProvider`). **Controller** : `FilesController`.
- **Entités** : `StoredFile`.
- **Permissions** : utilisateur authentifié + contrôle d'appartenance pour les fichiers liés à une chorale + `CHOIR_PHOTO_UPDATE` pour `CHOIR_PHOTO`.

### 20. `statistics`
- **Fonctionnalités** : indicateurs d'activité générale, statistiques détaillées de présence et répartition `MV`/`SA`/`MNV`, statistiques financières des cotisations.
- **Services** : `StatisticsService`. **Controller** : `StatisticsController`.
- **Entités** : `ChoirMembership`, `Song`, `Repertoire`, `Event`, `CulteProgram`, `Rehearsal`, `Announcement`, `AttendanceRecord`, `ContributionCampaign`, `ContributionPayment`.
- **Permissions** : `STATS_ACTIVITY_READ`, `STATS_ATTENDANCE_READ`, `STATS_FINANCE_READ`.

### 21. `admin`
- **Fonctionnalités** : tableau de bord global back-office, liste, complétion/modification de profils utilisateurs, activation/désactivation (avec révocation immédiate des sessions), suppression définitive d'un compte utilisateur avec anonymisation des appartenances pour préserver les historiques métier, administration des 3 chorales, gestion globale et par chorale des profils personnalisés/rôles/permissions, complétion des profils membres dans chaque chorale, nomination du Président d'une chorale, consultation des journaux d'audit (`AuditLog`).
- **Services** : `AdminService`. **Controllers** : `AdminController`, `AdminAuthController`.
- **Entités** : `User`, `Session`, `RefreshTokenRecord`, `Choir`, `ChoirMembership`, `ChoirProfile`, `ChoirRolePermission`, `MembershipPermissionOverride`, `AuditLog`.
- **Permissions** : `@SuperAdminOnly()` (`isSuperAdmin === true`).

---

## D. Base de données

### Modèles Prisma (`src/database/prisma/schema.prisma`)
1. `StoredFile` (`stored_files`)
2. `User` (`users`)
3. `EmailOtpCode` (`email_otp_codes`)
4. `PasswordResetToken` (`password_reset_tokens`)
5. `Session` (`sessions`)
6. `RefreshTokenRecord` (`refresh_token_records`)
7. `Choir` (`choirs`)
8. `ChoirRolePermission` (`choir_role_permissions`)
9. `ChoirMembership` (`choir_memberships`)
10. `Theme` (`themes`)
11. `MusicType` (`music_types`)
12. `SongTemplate` (`song_templates`)
13. `Song` (`songs`)
14. `Repertoire` (`repertoires`)
15. `RepertoireSong` (`repertoire_songs`)
16. `Event` (`events`)
17. `EventRubric` (`event_rubrics`)
18. `EventProgramItem` (`event_program_items`)
19. `CulteRubricTemplate` (`culte_rubric_templates`)
20. `CulteProgram` (`culte_programs`)
21. `CulteProgramRubric` (`culte_program_rubrics`)
22. `CulteProgramItem` (`culte_program_items`)
23. `RehearsalSchedule` (`rehearsal_schedules`)
24. `Rehearsal` (`rehearsals`)
25. `AttendanceRecord` (`attendance_records`)
26. `AbsenceDeclaration` (`absence_declarations`)
27. `AbsenceDecisionHistory` (`absence_decision_history`)
28. `ContributionCampaign` (`contribution_campaigns`)
29. `ContributionPayment` (`contribution_payments`)
30. `Announcement` (`announcements`)
31. `DeviceToken` (`device_tokens`)
32. `NotificationPreference` (`notification_preferences`)
33. `Notification` (`notifications`)
34. `AuditLog` (`audit_logs`)

### Relations, contraintes, index et conservation d'historique
- **Unicités clés** : `users.email`, `choirs.code`, `choirs.name`, `choir_memberships(user_id, choir_id)`, `choir_role_permissions(choir_id, role, permission)`, `themes(choir_id, name)`, `music_types(choir_id, theme_id, name)`, `attendance_records(rehearsal_id, membership_id)`, `absence_declarations(rehearsal_id, membership_id)`, `sessions.refresh_token_hash`, `refresh_token_records.token_hash`, `password_reset_tokens.token_hash`, `stored_files.object_key`, `device_tokens.token`, `notification_preferences(user_id, choir_id)`.
- **Préservation des historiques (pas de cascade destructive sur les historiques métier)** :
  - `RepertoireSong.sourceSong` : `onDelete: SetNull` (conserve la copie dans le répertoire si le chant central est supprimé).
  - `Event` / `EventRubric` / `EventProgramItem` : `onDelete: Restrict` + suppression logique sur `Event` (`isDeleted`) + snapshots complets sur `EventProgramItem`.
  - `CulteProgramRubric.sourceTemplate` : `onDelete: SetNull` (les modifications ou désactivations de `CulteRubricTemplate` n'affectent pas les cultes passés).
  - `ChoirMembership.user` : `onDelete: SetNull` (lors de la suppression définitive d'un utilisateur par le SuperAdmin, les présences, décisions et cotisations liées à l'appartenance restent intègres).
  - `AbsenceDecisionHistory.declaration` / `attendanceRecord` : `onDelete: SetNull` avec `choirId` en `onDelete: Restrict`.
- **Migrations créées** :
  - `src/database/prisma/migrations/migration_lock.toml`
  - `src/database/prisma/migrations/20261217000000_init/migration.sql` (générée via `prisma migrate diff` à partir de `schema.prisma`).
  - `src/database/prisma/migrations/20261218000000_add_song_photo_video/migration.sql` (ajout de `SONG_PHOTO`, `SONG_VIDEO` et `photo_file_id` / `video_file_id` sur `songs` et `repertoire_songs`).
  - `src/database/prisma/migrations/20261218010000_add_profiles_and_member_permissions/migration.sql` (ajout des profils personnalisés `choir_profiles`, `choir_profile_permissions`, `profile_id` sur `choir_memberships` et surcharges individuelles `membership_permission_overrides`).
  - *Note* : la migration n'a pas encore été exécutée contre l'instance PostgreSQL `EbaChorale`, car les identifiants PostgreSQL locaux doivent être saisis dans `.env` par l'utilisateur.

---

## E. Authentification

1. **Inscription (`POST /api/v1/auth/register`)** : validation stricte DTO, vérification d'unicité e-mail, hashage du mot de passe avec `argon2id`, création en statut `PENDING_VERIFICATION`, génération d'un OTP 6 chiffres (`crypto.randomInt`), stockage exclusif du hash HMAC-SHA256 (`EmailOtpCode`) valable 5 minutes (`OTP_TTL_MINUTES`), envoi via `MailService`.
2. **Vérification e-mail (`POST /api/v1/auth/verify-email` & `resend-otp`)** : comparaison en temps constant (`timingSafeEqual`), limitation du nombre de tentatives (`OTP_MAX_ATTEMPTS=5`), délai de renvoi (`OTP_RESEND_COOLDOWN_SECONDS=60`), invalidation des anciens OTP à la régénération et activation du compte uniquement après validation serveur.
3. **Connexion (`POST /api/v1/auth/login`)** : vérification Argon2id (avec vérification factice à temps constant si e-mail inexistant pour éviter l'énumération), verrouillage temporaire après `LOGIN_MAX_ATTEMPTS` échecs (`LOGIN_LOCK_MINUTES`), création d'une `Session` distincte par appareil.
4. **Access Token** : JWT signé (`JWT_ACCESS_SECRET`), durée 15 minutes (`JWT_ACCESS_EXPIRES_IN=15m`), payload minimal (`sub`, `sid`, `email`, `isSuperAdmin`, `type: 'access'`), transmis en `Authorization: Bearer`, jamais persisté en clair.
5. **Refresh Token & Rotation (`POST /api/v1/auth/refresh`)** : jeton opaque 48 octets (`base64url`), TTL 30 jours, stocké uniquement sous forme de hash HMAC-SHA256 dans `Session` et `RefreshTokenRecord`. Chaque renouvellement marque l'ancien `RefreshTokenRecord` comme `USED` de manière atomique et émet un nouveau jeton dans la même `familyId`.
6. **Détection de réutilisation** : si un `RefreshTokenRecord` déjà `USED` ou `REVOKED` est rejoué, toute la famille (`familyId`) est marquée `COMPROMISED` / `REVOKED` et journalisée (`AUTH_REFRESH_TOKEN_REUSE_DETECTED`).
7. **Sessions & Déconnexion** : consultation des sessions actives (`GET /auth/sessions`), révocation d'une session (`DELETE /auth/sessions/:sessionId`), déconnexion courante (`POST /auth/logout`) et globale (`POST /auth/logout-all`).
8. **Réinitialisation du mot de passe** : demande (`forgot-password`), vérification (`reset-password/verify`), définition (`reset-password`) via jeton aléatoire temporaire hashé à usage unique, invalidation des anciens jetons et révocation de toutes les sessions actives de l'utilisateur.

---

## F. Sécurité

- **Comportement HTTP 401 vs 403** :
  - `ACCESS_TOKEN_EXPIRED` (401) uniquement si le JWT est valide en signature mais expiré → permet le refresh côté Flutter.
  - `SESSION_INVALID` / `TOKEN_REVOKED` / `REFRESH_TOKEN_EXPIRED` / `REFRESH_TOKEN_REUSED` / `ACCOUNT_DISABLED` (401) → impose la suppression des tokens et reconnexion (« Veuillez vous reconnecter. »).
  - `FORBIDDEN` / `CHOIR_MEMBERSHIP_REQUIRED` / `CHOIR_PERMISSION_DENIED` / `SUPER_ADMIN_REQUIRED` (403) → jamais de déconnexion automatique.
- **Messages d'erreur publics & logs internes** : `GlobalExceptionFilter` intercepte toute exception (y compris `PrismaClientKnownRequestError`, `PrismaClientValidationError`, `ThrottlerException`, `ValidationPipe`) et retourne un message générique en français. Les détails techniques restent dans les logs structurés (`AppLoggerService`) avec `requestId` et rédaction automatique des champs sensibles (`sanitizeForLog`).
- **Protections HTTP** : `helmet`, CORS sur liste blanche (`FRONTEND_ORIGINS`), HTTPS forcé en production (`FORCE_HTTPS` / `NODE_ENV=production`), `ThrottlerGuard` global et renforcé sur `/auth/*`.
- **Isolation des 3 chorales** : vérifiée côté serveur par `ChoirMembershipGuard` et filtrage `choirId` dans chaque service.

---

## G. API REST

Tous les endpoints sont préfixés par `/api/v1` (documentés dans Swagger sur `/api/v1/docs`). Sauf mention `@Public()`, tous nécessitent un Bearer JWT valide (`JWT-auth`).

### Auth (`AuthController`)
| Méthode | Route | Accès / Rôles | Codes HTTP possibles |
|---|---|---|---|
| `POST` | `/auth/register` | Public | 201, 400, 409, 429 |
| `POST` | `/auth/verify-email` | Public | 200, 400, 429 |
| `POST` | `/auth/resend-otp` | Public | 200, 429 |
| `POST` | `/auth/login` | Public | 200, 401, 403, 429 |
| `POST` | `/auth/refresh` | Public (Refresh Token) | 200, 401, 429 |
| `GET` | `/auth/sessions` | Authentifié | 200, 401 |
| `POST` | `/auth/logout` | Authentifié | 200, 401 |
| `DELETE` | `/auth/sessions/:sessionId` | Authentifié | 200, 400, 401, 404 |
| `POST` | `/auth/logout-all` | Authentifié | 200, 401 |
| `POST` | `/auth/forgot-password` | Public | 200, 400, 429 |
| `POST` | `/auth/reset-password/verify` | Public | 200, 400, 429 |
| `POST` | `/auth/reset-password` | Public | 200, 400, 429 |

### Users (`UsersController`)
| Méthode | Route | Accès / Rôles | Codes HTTP possibles |
|---|---|---|---|
| `GET` | `/users/me` | Authentifié | 200, 401, 404 |
| `PATCH` | `/users/me` | Authentifié | 200, 400, 401 |
| `PATCH` | `/users/me/password` | Authentifié | 200, 400, 401 |

### Chorales & Roles (`ChoralesController`, `RolesController`)
| Méthode | Route | Accès / Rôles | Codes HTTP possibles |
|---|---|---|---|
| `GET` | `/chorales` | Authentifié | 200, 401 |
| `GET` | `/chorales/:choirId` | `CHOIR_READ` | 200, 400, 401, 403, 404 |
| `PATCH` | `/chorales/:choirId` | `CHOIR_UPDATE` | 200, 400, 401, 403, 404 |
| `PATCH` | `/chorales/:choirId/photo` | `CHOIR_PHOTO_UPDATE` (Président / Admin) | 200, 400, 401, 403, 404 |
| `GET` | `/chorales/:choirId/roles` | `CHOIR_READ` | 200, 401, 403, 404 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/roles/profiles(/:profileId)` | `PRESIDENT` + `ROLE_ASSIGN` | 200/201, 400, 401, 403, 404, 409 |
| `PUT` | `/chorales/:choirId/roles/:role/permissions` | `PRESIDENT` + `ROLE_ASSIGN` | 200, 400, 401, 403, 404 |

### Memberships & Members (`MembershipsController`, `MembersController`)
| Méthode | Route | Accès / Rôles | Codes HTTP possibles |
|---|---|---|---|
| `GET` | `/memberships/me` | Authentifié | 200, 401 |
| `POST` | `/chorales/:choirId/memberships/request` | Authentifié | 201, 400, 401, 404, 409 |
| `GET` | `/chorales/:choirId/memberships/requests` | `MEMBERSHIP_MANAGE` | 200, 401, 403 |
| `PATCH` | `/chorales/:choirId/memberships/:membershipId/approve` | `MEMBERSHIP_MANAGE` | 200, 400, 401, 403, 404 |
| `PATCH` | `/chorales/:choirId/memberships/:membershipId/reject` | `MEMBERSHIP_MANAGE` | 200, 400, 401, 403, 404 |
| `PATCH` | `/chorales/:choirId/memberships/:membershipId/status` | `MEMBERSHIP_MANAGE` | 200, 400, 401, 403, 404 |
| `PATCH` | `/chorales/:choirId/memberships/:membershipId/role` | `ROLE_ASSIGN` | 200, 400, 401, 403, 404 |
| `GET` / `PATCH` | `/chorales/:choirId/memberships/:membershipId/permissions` | `ROLE_ASSIGN` | 200, 400, 401, 403, 404 |
| `POST` | `/chorales/:choirId/memberships/leave` | Membre actif | 200, 400, 401, 403, 404 |
| `GET` | `/chorales/:choirId/members` | `MEMBER_READ` | 200, 401, 403 |
| `PATCH` | `/chorales/:choirId/members/me` | Membre actif | 200, 400, 401, 403 |
| `GET` | `/chorales/:choirId/members/:membershipId` | `MEMBER_READ` | 200, 401, 403, 404 |

### Bibliothèque musicale (`ThemesController`, `TypesController`, `SongTemplatesController`, `SongsController`, `RepertoiresController`)
| Méthode | Route | Accès / Rôles | Codes HTTP possibles |
|---|---|---|---|
| `GET` | `/chorales/:choirId/themes` | `MUSIC_READ` | 200, 401, 403 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/themes(/:themeId)` | `THEME_WRITE` | 200/201, 400, 401, 403, 404, 409 |
| `GET` | `/chorales/:choirId/types` | `MUSIC_READ` | 200, 401, 403 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/types(/:typeId)` | `TYPE_WRITE` | 200/201, 400, 401, 403, 404, 409 |
| `GET` | `/chorales/:choirId/song-templates` | `MUSIC_READ` | 200, 401, 403 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/song-templates(/:templateId)` | `SONG_TEMPLATE_WRITE` | 200/201, 400, 401, 403, 404 |
| `GET` | `/chorales/:choirId/songs(/:songId)` | `MUSIC_READ` | 200, 401, 403, 404 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/songs(/:songId)` | `SONG_WRITE` | 200/201, 400, 401, 403, 404 |
| `GET` | `/chorales/:choirId/repertoires(/:repertoireId)` | `MUSIC_READ` | 200, 401, 403, 404 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/repertoires(/:repertoireId)` | `REPERTOIRE_WRITE` | 200/201, 400, 401, 403, 404 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/repertoires/:repertoireId/songs...` | `REPERTOIRE_WRITE` | 200/201, 400, 401, 403, 404 |

### Événements & Cultes (`EventsController`, `CultesController`)
| Méthode | Route | Accès / Rôles | Codes HTTP possibles |
|---|---|---|---|
| `GET` | `/chorales/:choirId/events(/:eventId)` | `EVENT_READ` | 200, 401, 403, 404 |
| `GET` | `/chorales/:choirId/events/history/programs` | `EVENT_READ` | 200, 401, 403 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/events...` & `/rubrics...` | `EVENT_WRITE` | 200/201, 400, 401, 403, 404, 409 |
| `POST` / `DELETE` | `/chorales/:choirId/events/:eventId/...items...` | `EVENT_PROGRAM_WRITE` | 200/201, 400, 401, 403, 404 |
| `GET` | `/chorales/:choirId/cultes/rubrics` & `/cultes(/:culteId)` | `CULTE_READ` | 200, 401, 403, 404 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/cultes/rubrics...` | `CULTE_RUBRIC_WRITE` | 200/201, 400, 401, 403, 404 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/cultes(/:culteId)` | `CULTE_WRITE` | 200/201, 400, 401, 403, 404 |
| `POST` / `DELETE` | `/chorales/:choirId/cultes/:culteId/...items...` | `CULTE_PROGRAM_WRITE` | 200/201, 400, 401, 403, 404 |

### Répétitions, Présences, Cotisations & Annonces (`RehearsalsController`, `AttendanceController`, `ContributionsController`, `AnnouncementsController`)
| Méthode | Route | Accès / Rôles | Codes HTTP possibles |
|---|---|---|---|
| `GET` | `/chorales/:choirId/rehearsals` & `/schedules` | `REHEARSAL_READ` | 200, 401, 403 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/rehearsals...` | `REHEARSAL_WRITE` | 200/201, 400, 401, 403, 404 |
| `GET` | `/chorales/:choirId/attendance/me`, `/rehearsals/:rehearsalId`, `/declarations/:declarationId/history` | `ATTENDANCE_READ` | 200, 401, 403, 404 |
| `POST` | `/chorales/:choirId/attendance/rehearsals/:rehearsalId/mark` | `ATTENDANCE_WRITE` | 201, 400, 401, 403, 404 |
| `POST` | `/chorales/:choirId/attendance/rehearsals/:rehearsalId/declare-absence` | `ATTENDANCE_READ` (membre) | 201, 400, 401, 403, 404, 409 |
| `GET` | `/chorales/:choirId/attendance/declarations` | `ATTENDANCE_VALIDATE` | 200, 401, 403 |
| `PATCH` | `/chorales/:choirId/attendance/declarations/:declarationId/decide` | `PRESIDENT` + `ATTENDANCE_VALIDATE` | 200, 400, 401, 403, 404 |
| `GET` | `/chorales/:choirId/contributions/me`, `/contributions` | `CONTRIBUTION_READ` | 200, 401, 403 |
| `POST` / `PATCH` | `/chorales/:choirId/contributions(/:campaignId)` | `CONTRIBUTION_MANAGE` | 200/201, 400, 401, 403, 404 |
| `GET` | `/chorales/:choirId/contributions/:campaignId/summary` | `STATS_FINANCE_READ` | 200, 401, 403, 404 |
| `POST` | `/chorales/:choirId/contributions/:campaignId/payments` | `PAYMENT_RECORD` | 201, 400, 401, 403, 404 |
| `GET` | `/chorales/:choirId/announcements(/:announcementId)` | `ANNOUNCEMENT_READ` | 200, 401, 403, 404 |
| `POST` / `PATCH` / `DELETE` | `/chorales/:choirId/announcements(/:announcementId)` | `ANNOUNCEMENT_WRITE` | 200/201, 400, 401, 403, 404 |

### Fichiers, Notifications, Statistiques & Admin (`FilesController`, `NotificationsController`, `StatisticsController`, `AdminController`)
| Méthode | Route | Accès / Rôles | Codes HTTP possibles |
|---|---|---|---|
| `POST` | `/files/upload` | Authentifié (+ contrôle chorale) | 201, 400, 401, 403 |
| `GET` | `/files/:fileId/access` & `/files/:fileId/download` | Authentifié (+ contrôle chorale) | 200, 401, 403, 404 |
| `DELETE` | `/files/:fileId` | Propriétaire ou SuperAdmin | 200, 401, 403, 404 |
| `POST` / `DELETE` | `/notifications/device-tokens` | Authentifié | 200/201, 400, 401 |
| `GET` / `PUT` | `/notifications/preferences` | Authentifié | 200, 400, 401, 403 |
| `GET` / `PATCH` | `/notifications`, `/notifications/read-all`, `/:notificationId/read` | Authentifié | 200, 401, 404 |
| `GET` | `/chorales/:choirId/statistics/overview` | `STATS_ACTIVITY_READ` | 200, 401, 403 |
| `GET` | `/chorales/:choirId/statistics/attendance` | `STATS_ATTENDANCE_READ` | 200, 401, 403 |
| `GET` | `/chorales/:choirId/statistics/contributions` | `STATS_FINANCE_READ` | 200, 401, 403 |
| `GET` / `PATCH` / `POST` / `PUT` / `DELETE` | `/admin/*` (`dashboard`, `users`, `profiles`, `memberships/requests`, `chorales`, `chorales/:choirId/roles`, `chorales/:choirId/memberships`, `assign-president`, `audit-logs`) | SuperAdmin uniquement | 200/201, 400, 401, 403, 404, 409 |
| `POST` | `/admin/auth/login` | Public (SuperAdmin uniquement) | 200, 401, 403, 429 |

---

## H. Tests

### Commandes exécutées après la dernière modification de code
1. `prisma validate` : schéma Prisma valide.
2. `npm run lint` (`tsc --noEmit`) : 0 erreur TypeScript.
3. `npm run build` (`nest build`) : compilation propre vers `dist/`.
4. `npm test` (`jest`) : **12 suites passées / 12**, **45 tests passés / 45** :
   - `global-exception.filter.spec.ts` (masquage Prisma/SQL/validation, préservation 401 `ACCESS_TOKEN_EXPIRED`)
   - `choir-membership.guard.spec.ts` (refus sans appartenance, refus `PENDING`, refus permission 403, succès Président, rejet non-UUID)
   - `jwt-auth.guard.spec.ts` (distinction `ACCESS_TOKEN_EXPIRED` vs `SESSION_INVALID` vs `ACCOUNT_DISABLED`)
   - `auth.service.spec.ts` (Argon2id, OTP hashé/expiration, login anti-énumération & verrouillage brute-force, rotation refresh token & détection de réutilisation par famille, reset password)
   - `memberships.service.spec.ts` (statut `PENDING`/`MEMBER`, blocage auto-attribution rôle, isolation inter-chorales)
   - `songs.service.spec.ts` (chant non connu sans paroles refusé, chant connu sans paroles/audio autorisé)
   - `repertoires.service.spec.ts` (copie indépendante depuis chant central)
   - `cultes.service.spec.ts` (instantané des rubriques communes, non-altération des anciens cultes)
   - `attendance.service.spec.ts` (absence non déclarée `SA`, validation `MV`, rejet `MNV`, journal d'historique)
   - `contributions.service.spec.ts` (règles `FIXED_MANDATORY` et `EXPECTED_PARTIAL_OR_FULL`)
   - `files.service.spec.ts` (validation magic-bytes, non-exposition de `objectKey`, isolation chorale)
   - `admin.service.spec.ts` (protection auto-suppression, anonymisation avec préservation d'historique, révocation de sessions)
5. `npm run test:e2e` (`jest --config ./test/jest-e2e.json`) : **1 suite passée / 1**, **6 tests passés / 6** (`test/app.e2e-spec.ts` avec `PrismaService` simulé) :
   - normalisation validation 400 sans fuite ;
   - distinction 401 `ACCESS_TOKEN_EXPIRED` vs `SESSION_INVALID` ;
   - blocage inter-chorales 403 vs accès autorisé 200 ;
   - protection routes `/admin` 403 vs 200 ;
   - génération complète du document OpenAPI/Swagger (> 30 routes).

### Fonctionnalités non testées en conditions réelles (infrastructure externe)
- Exécution réelle de `prisma migrate deploy` et `prisma:seed` contre l'instance PostgreSQL `EbaChorale` (identifiants locaux non fournis dans `.env`).
- Envoi réel d'e-mails SMTP (`MAIL_ENABLED=true`).
- Envoi réel de fichiers vers un bucket S3/MinIO/R2 (`STORAGE_DRIVER=s3`).
- Envoi réel de notifications push via Firebase Cloud Messaging (`FCM_ENABLED=true`).

---

## I. Configuration et démarrage

1. Copier `.env.example` vers `.env` et renseigner `DATABASE_URL` pour `PostgreSQL@localhost:5432/EbaChorale`, ainsi que `JWT_ACCESS_SECRET` et `TOKEN_HMAC_SECRET`.
2. Installer les dépendances : `npm install`.
3. Générer le client Prisma : `npm run prisma:generate`.
4. Appliquer les migrations : `npm run prisma:migrate:deploy`.
5. Initialiser les 3 chorales, les permissions par défaut, le modèle de chant standard et le SuperAdmin : `npm run prisma:seed`.
6. Lancer en développement : `npm run start:dev` (ou production : `npm run build` puis `npm run start:prod`).
7. Lancer les tests : `npm test` et `npm run test:e2e`.

---

## J. État réel du projet

### 1. Terminées et testées (par compilation, tests unitaires et/ou E2E avec Prisma mocké)
- Socle NestJS, configuration Joi, formats uniformes de réponses, `GlobalExceptionFilter`, `RequestIdMiddleware`, `AppLoggerService`, `AuditLogService`.
- Architecture multi-chorales et `ChoirMembershipGuard` / `SuperAdminGuard`.
- Module `auth` complet (inscription, OTP, Argon2id, login brute-force, JWT 15m, Refresh opaque 30j avec rotation & reuse detection, sessions, déconnexion, reset password) et distinction 401/403.
- Module `memberships` (demandes, validations, rôles sans auto-élévation).
- Règles métier critiques de `songs`, `repertoires`, `cultes`, `attendance`, `contributions`, `files`, `admin`.
- Génération Swagger OpenAPI.

### 2. Implémentées mais non testées complètement (compilées, non couvertes par tests dédiés ou dépendantes d'infra externe)
- Modules CRUD et agrégats sans suite `.spec.ts` dédiée (vérifiés par `tsc --noEmit`, `nest build` et chargement complet dans `AppModule` E2E) : `users`, `chorales`, `roles`, `members`, `themes`, `types`, `song-templates`, `events`, `rehearsals`, `announcements`, `notifications`, `statistics`.
- Connecteurs externes réels : PostgreSQL `EbaChorale` en live, SMTP (`nodemailer`), S3 (`@aws-sdk/client-s3`), FCM (`firebase-admin`).

### 3. Non implémentées ou en attente
- Exécution des migrations et du seed sur la base locale `EbaChorale` (en attente de la création de `.env` avec le mot de passe PostgreSQL local).
- Planificateur/cron automatique pour l'envoi de rappels push planifiés avant répétitions/événements ou l'archivage automatique des sessions expirées (la structure et `dispatchToChoirMembers` sont prêts, le déclenchement cron reste à brancher selon la politique souhaitée).

---

## K. Points restant à finaliser

1. **Identifiants `.env` locaux & démarrage DB** : renseigner `DATABASE_URL` pour `EbaChorale` et exécuter `prisma:migrate:deploy` + `prisma:seed`.
2. **Fournisseurs externes** : configurer les accès SMTP (e-mails OTP/reset), le bucket S3-compatible (ou basculer `STORAGE_DRIVER=local` pour les tests locaux) et le compte de service Firebase pour FCM.
3. **Politique de notifications planifiées** : préciser les délais exacts des rappels automatiques (ex. H-24 et H-2 avant une répétition ou un événement).
4. **Politique de sauvegarde PostgreSQL** : mettre en place les tâches `pg_dump` / sauvegardes automatisées sur l'environnement de production.
5. **Nomination des premiers Présidents** : après le seed initial et l'inscription des utilisateurs concernés, utiliser l'endpoint SuperAdmin `POST /api/v1/admin/chorales/:choirId/assign-president` pour nommer le Président de chacune des 3 chorales (*Fils d'asaph*, *Adonaï*, *Moderne*).
