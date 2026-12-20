# FRONTEND_REPORT.md — Console Web Administrateur Chorale EBA

## 1. Présentation générale et périmètre

Le projet `ClientWeb` implémente le site Web Angular réservé exclusivement à **l’administrateur général (SuperAdmin)** de la plateforme **Chorale EBA** (administration globale de la plateforme et des trois chorales indépendantes : *Fils d’Asaph*, *Adonaï*, *Moderne*).

- **Framework & outillage vérifiés** : Angular `22.3.0` (`@angular/forms`, `@angular/router`, composants standalone), TypeScript strict (`noPropertyAccessFromIndexSignature`, `noImplicitOverride`, `noImplicitReturns`), SCSS, Vitest `5.1.2` (`jsdom`).
- **Direction visuelle** : Thème clair vert émeraude / menthe (`#10b981` / `#059669`), barre latérale repliable (`PRINCIPAL` et `SUPPORT`), barre supérieure avec recherche globale, cloche de notifications et pastille profil administrateur, cartes KPI, barre de filtres dédiée, tableaux épurés et pagination centrée.
- **Portée fonctionnelle** : Aucune fonctionnalité réservée aux rôles internes des chorales (présidents, trésoriers, secrétaires, chefs d’orchestre, conseillers spirituels, membres) n’est exposée comme espace distinct ; l’application couvre uniquement l’administration générale et le paramétrage global autorisé par le backend NestJS (`/api/v1/admin/*`).

---

## 2. Structure finale des dossiers (`ClientWeb/src/app/`)

```text
src/
├── index.html
├── styles.scss
├── environments/
│   ├── environment.ts             (production: true, apiUrl prod)
│   └── environment.development.ts (production: false, apiUrl http://localhost:3000/api/v1)
└── app/
    ├── _interfaces/
    │   ├── api-response.interface.ts
    │   ├── audit-notification.interface.ts
    │   ├── auth.interface.ts
    │   ├── choir-admin.interface.ts
    │   └── user.interface.ts
    ├── component/
    │   ├── audit-logs/          (audit-logs.ts / .html / .scss)
    │   ├── auth/login/          (login.ts / .html / .scss)
    │   ├── choirs/              (choirs.ts / .html / .scss)
    │   ├── dashboard/           (dashboard.ts / .html / .scss)
    │   ├── errors/
    │   │   ├── not-found/       (not-found.ts / .html / .scss)
    │   │   └── server-error/    (server-error.ts / .html / .scss)
    │   ├── memberships/         (memberships.ts / .html / .scss)
    │   ├── roles-profiles/      (roles-profiles.ts / .html / .scss)
    │   ├── settings/            (settings.ts / .html / .scss)
    │   └── users/               (users.ts / .html / .scss)
    ├── config/
    │   ├── api.config.ts
    │   └── error-messages.config.ts
    ├── guards/
    │   ├── auth.guard.ts
    │   ├── auth.guard.spec.ts
    │   └── guest.guard.ts
    ├── interceptors/
    │   ├── auth.interceptor.ts
    │   ├── error.interceptor.ts
    │   ├── error.interceptor.spec.ts
    │   └── loading.interceptor.ts
    ├── layouts/
    │   └── admin-layout/        (admin-layout.ts / .html / .scss)
    ├── services/
    │   ├── admin-dashboard.service.ts
    │   ├── audit-logs.service.ts
    │   ├── auth.service.ts
    │   ├── auth.service.spec.ts
    │   ├── choirs.service.ts
    │   ├── confirm-dialog.service.ts
    │   ├── loading.service.ts
    │   ├── memberships.service.ts
    │   ├── notification.service.ts
    │   ├── roles-profiles.service.ts
    │   └── users.service.ts
    ├── shared/
    │   ├── components/
    │   │   ├── confirm-dialog/  (.ts / .html / .scss)
    │   │   ├── empty-state/     (.ts / .html / .scss)
    │   │   ├── error-state/     (.ts / .html / .scss)
    │   │   ├── form-error/      (.ts / .html / .scss)
    │   │   ├── loading-overlay/ (.ts / .html / .scss)
    │   │   ├── pagination/      (.ts / .html / .scss)
    │   │   ├── status-badge/    (.ts / .html / .scss)
    │   │   └── toast-container/ (.ts / .html / .scss)
    │   ├── pipes/
    │   │   └── french-labels.pipe.ts
    │   ├── utils/
    │   │   └── form-error.util.ts
    │   └── validators/
    │       ├── custom-validators.ts
    │       └── custom-validators.spec.ts
    ├── app.ts / .html / .scss / .spec.ts
    ├── app.config.ts
    └── app.routes.ts
```

---

## 3. Conventions appliquées

- **Conventions Angular 22 (style moderne)** : Tous les composants suivent le nommage moderne sans suffixe `.component` (`login.ts`, `dashboard.ts`, `app.ts`, etc.) et exploitent `standalone: true` par défaut (aucun `standalone: true` redondant dans les décorateurs `@Component` et `@Pipe`), avec fichiers `.ts`, `.html` et `.scss` séparés. `angular.json` a également été aligné en conséquence.
- **Séparation stricte** : Aucun appel `HttpClient` dans les composants (tous passent par `services/`), typage strict sans `any` dans le code applicatif, interfaces centralisées dans `_interfaces/`.
- **Validation 100 % Angular sans validation native HTML5** :
  - `novalidate` présent sur tous les `<form>`.
  - Aucun attribut natif `required`, `minlength` ou `maxlength` utilisé sur les champs HTML.
  - Formulaires construits via Angular Reactive Forms (`FormBuilder.nonNullable`) et `CustomValidators` (`requiredField`, `emailFormat`, `minChars`, `maxChars`, `phoneFormat`, `profileCodeFormat`, `strongPassword`, `matchControl`).
  - Affichage des erreurs directement sous les champs concernés via `<app-form-error>` après interaction (`touched`/`dirty`) ou soumission (`submitted`), et bordure d’erreur visuelle (`.is-invalid`).

---

## 4. Organisation des composants, services et interfaces

### Composants fonctionnels (`src/app/component/`)
- `LoginComponent` : Connexion administrateur (`/api/v1/admin/auth/login` en mode cookie + CSRF), affichage des erreurs inline et blocage d’envoi si invalide.
- `DashboardComponent` : 4 cartes KPI (comptes globaux, sessions actives, chorales EBA, adhésions en attente), synthèse des 3 chorales et tableau paginé des demandes d’adhésion `PENDING`.
- `UsersComponent` : Recherche en temps réel, filtre par statut, tableau paginé des comptes globaux affichant pour chaque utilisateur le **nom de sa chorale** et son **rôle** (sans bouton ni modale de modification de profil utilisateur), activation/désactivation et suppression définitive avec confirmation.
- `ChoirsComponent` : Vue des 3 chorales avec affichage du **président actuel**, modification d’informations, nomination du président (bloquée si un président est déjà actif), liste paginée des membres avec retrait possible, et affectation directe d’un membre avec rôle/profil personnalisé.
- `MembershipsComponent` : Suivi multi-chorales des demandes et appartenances, approbation (avec choix rôle/profil), refus motivé, mise à jour rôle/statut/pupitre, dérogations individuelles de permissions (`grant`/`revoke`/`resetToRole`) et retrait d’un membre de la chorale (avec confirmation et conservation des historiques).
- `RolesProfilesComponent` : Configuration par chorale des permissions des rôles standards, duplication/création de rôles et profils personnalisés sans saisie manuelle de code technique (généré côté backend), et suppression sécurisée.
- `AuditLogsComponent` : Consultation paginée des journaux d’audit filtrables par chorale et code d’action, avec modale d’inspection JSON.
- `SettingsComponent` : Mise à jour du profil administrateur, changement de mot de passe (avec validation croisée) et gestion/révocation des sessions actives (y compris déconnexion de tous les appareils).
- `NotFoundComponent` et `ServerErrorComponent` : Pages d’erreur dédiées en français.

### Composants partagés (`src/app/shared/`)
- `FormErrorComponent`, `ToastContainerComponent`, `ConfirmDialogComponent`, `LoadingOverlayComponent`, `StatusBadgeComponent`, `PaginationComponent`, `EmptyStateComponent`, `ErrorStateComponent`.
- Pipes (`french-labels.pipe.ts`) : `ChoirRoleLabelPipe`, `MembershipStatusLabelPipe`, `UserStatusLabelPipe`, `PermissionLabelPipe`.

### Environnements & Services (`src/environments/`, `src/app/services/`)
- Fichiers générés via `ng generate environments` avec `fileReplacements` configuré dans `angular.json` : `environment.ts` (production) et `environment.development.ts` (développement local).
- Tous les services HTTP (`AuthService`, `AdminDashboardService`, `UsersService`, `ChoirsService`, `MembershipsService`, `RolesProfilesService`, `AuditLogsService`) et les intercepteurs importent directement `environment.apiUrl` combiné aux chemins de `API_PATHS`.
- Services transverses : `NotificationService`, `LoadingService`, `ConfirmDialogService`.

### Interfaces (`src/app/_interfaces/`)
- `api-response.interface.ts` (`ApiSuccessResponse`, `ApiErrorResponse`, `PaginatedResult`, `PaginationMeta`)
- `auth.interface.ts` (`AdminUserProfile`, `AdminLoginRequest`, `AdminCookieAuthResponse`, `CsrfResponse`, `ActiveSession`, etc.)
- `user.interface.ts` (`AdminUserListItem`, `AdminListUsersParams`, `AdminUpdateUserProfileRequest`, etc.)
- `choir-admin.interface.ts` (`AdminChoirSummary`, `AdminDashboardData`, `StandardRoleEntry`, `CustomProfileItem`, `AdminMembershipItem`, etc.)
- `audit-notification.interface.ts` (`AuditLogItem`, `NotificationItem`, `ToastMessage`, `ConfirmDialogOptions`)

---

## 5. Guards, Interceptors et Routing

### Routing (`src/app/app.routes.ts`)
- `/login` protégé par `guestGuard` (lazy-loaded).
- Routes privées sous `AdminLayoutComponent` protégées par `authGuard` (lazy-loaded) : `/dashboard` (redirection par défaut depuis `/`), `/utilisateurs`, `/chorales`, `/adhesions`, `/roles-profils`, `/journaux`, `/parametres`.
- `/erreur-serveur` et wildcard `**` vers `NotFoundComponent`.

### Guards (`src/app/guards/`)
- `authGuard` : attend l’initialisation de session si nécessaire puis vérifie `AuthService.isAuthenticated()` (`isSuperAdmin === true`), sinon redirige vers `/login`.
- `guestGuard` : empêche un administrateur déjà authentifié d’accéder à `/login` (redirige vers `/dashboard`).

### Interceptors (`src/app/interceptors/` + `app.config.ts`)
Ordre configuré : `loadingInterceptor`, `errorInterceptor`, `authInterceptor` (afin que `authInterceptor` intercepte en premier les erreurs HTTP `401 ACCESS_TOKEN_EXPIRED` au retour et renouvelle le token avant qu’`errorInterceptor` ne traite une expiration définitive).
- `LoadingInterceptor` : gère le compteur de requêtes actives simultanées dans `LoadingService` (sauf contexte `SKIP_GLOBAL_LOADING`).
- `AuthInterceptor` : active `withCredentials: true`, ajoute `X-Auth-Mode: cookie` et l’en-tête `X-XSRF-TOKEN` pour les requêtes mutantes vers l’API ; intercepte les HTTP 401 avec code `ACCESS_TOKEN_EXPIRED` pour tenter un renouvellement unique (`shareReplay`) via `/api/v1/auth/refresh` avant de rejouer la requête initiale, sans boucle infinie ni jeton dans l’URL.
- `ErrorInterceptor` : normalise toute erreur HTTP/réseau vers `NormalizedHttpError` et des messages en français (`USER_ERROR_MESSAGES` et `HTTP_FALLBACK_MESSAGES`) sans jamais exposer de message technique ; déclenche une seule fois `AuthService.handleDefinitiveSessionExpiration()` sur HTTP 401 définitif (message *« Votre session a expiré. Veuillez vous reconnecter. »*), et laisse les HTTP 403 afficher l’erreur d’autorisation sans déconnecter l’administrateur.

---

## 6. Gestion des sessions et sécurité Web (adaptation Backend + Frontend)

- **Backend (`Api`) adapté** :
  - `WebAuthCookieService`, `CsrfGuard`, `cookie-parser`, endpoint `GET /api/v1/auth/csrf`, support cookie dans `JwtAuthGuard`, `AuthController` et `AdminAuthController` lorsque `X-Auth-Mode: cookie` est envoyé (cookies `HttpOnly`, `SameSite`, `Secure` configurable via `.env`, sans affecter le mode Bearer de l’application mobile Flutter).
- **Frontend (`ClientWeb`)** :
  - Aucun mot de passe ni jeton d’authentification stocké dans `localStorage`, `sessionStorage` ou dans les URL.
  - Restauration de session au démarrage via `provideAppInitializer(() => inject(AuthService).initializeSession())`.
  - Déconnexion simple et déconnexion de tous les appareils révoquant les sessions côté serveur.

---

## 7. Tests et vérifications effectuées

Commandes exécutées sur `D:\Projet\EBA APP\ClientWeb` après les dernières modifications :
1. **`npx tsc --noEmit`** : terminé avec code `0` (aucune erreur TypeScript).
2. **`npm run build`** (`ng build`, configuration `production` par défaut) : build réussi avec code `0` dans `dist/eba-admin-web` (1 avertissement de budget CSS uniquement sur `admin-layout.scss` à `4.93 kB` pour un seuil warning de `4.00 kB`, sous le seuil erreur de `8.00 kB`).
3. **`npm test -- --watch=false`** (`ng test --watch=false` via Vitest) : **9 fichiers de tests passés (9/9), 23 tests passés (23/23)** :
   - `src/app/shared/validators/custom-validators.spec.ts` (5 tests passés)
   - `src/app/shared/components/pagination/pagination.spec.ts` (2 tests passés)
   - `src/app/guards/auth.guard.spec.ts` (3 tests passés)
   - `src/app/interceptors/auth.interceptor.spec.ts` (2 tests passés)
   - `src/app/interceptors/error.interceptor.spec.ts` (2 tests passés)
   - `src/app/services/auth.service.spec.ts` (2 tests passés)
   - `src/app/app.spec.ts` (2 tests passés)
   - `src/app/layouts/admin-layout/admin-layout.spec.ts` (3 tests passés)
   - `src/app/component/users/users.spec.ts` (2 tests passés)

Audit complémentaire sur `src/app/` :
- Aucun attribut HTML5 `required`, `minlength` ou `maxlength` dans les templates HTML.
- Aucun type `: any`, `<any>` ou `as any` dans les fichiers TypeScript.

---

## 8. État d’avancement et points restant à tester en conditions réelles

- **Réalisé et vérifié par compilation / build / tests unitaires** :
  - Architecture complète `ClientWeb`, thème fidèle à la maquette, formulaires réactifs sans validation HTML5, messages français, guards, interceptors, services et adaptation cookie/CSRF du backend.
- **Reste à vérifier en intégration end-to-end navigateur** :
  - Tests visuels et parcours complets navigateur connecté au backend `Api` démarré en local (connexion réelle, renouvellement cookie après 15 min, modales CRUD sur base PostgreSQL).
  - Réduction optionnelle de ~933 octets dans `admin-layout.scss` si l’on souhaite éliminer l’avertissement de budget `4.00 kB`.
