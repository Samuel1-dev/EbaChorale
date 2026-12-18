import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { guestGuard } from './guards/guest.guard';
import { AdminLayoutComponent } from './layouts/admin-layout/admin-layout';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./component/auth/login/login').then((m) => m.LoginComponent),
    title: 'Connexion — Administration Chorale EBA',
  },
  {
    path: '',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard',
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./component/dashboard/dashboard').then(
            (m) => m.DashboardComponent,
          ),
        title: 'Tableau de bord — Chorale EBA',
      },
      {
        path: 'utilisateurs',
        loadComponent: () =>
          import('./component/users/users').then((m) => m.UsersComponent),
        title: 'Utilisateurs — Chorale EBA',
      },
      {
        path: 'chorales',
        loadComponent: () =>
          import('./component/choirs/choirs').then((m) => m.ChoirsComponent),
        title: 'Chorales — Chorale EBA',
      },
      {
        path: 'adhesions',
        loadComponent: () =>
          import('./component/memberships/memberships').then(
            (m) => m.MembershipsComponent,
          ),
        title: 'Adhésions — Chorale EBA',
      },
      {
        path: 'roles-profils',
        loadComponent: () =>
          import('./component/roles-profiles/roles-profiles').then(
            (m) => m.RolesProfilesComponent,
          ),
        title: 'Rôles & Profils — Chorale EBA',
      },
      {
        path: 'journaux',
        loadComponent: () =>
          import('./component/audit-logs/audit-logs').then(
            (m) => m.AuditLogsComponent,
          ),
        title: 'Journaux d’audit — Chorale EBA',
      },
      {
        path: 'parametres',
        loadComponent: () =>
          import('./component/settings/settings').then(
            (m) => m.SettingsComponent,
          ),
        title: 'Paramètres — Chorale EBA',
      },
    ],
  },
  {
    path: 'erreur-serveur',
    loadComponent: () =>
      import('./component/errors/server-error/server-error').then(
        (m) => m.ServerErrorComponent,
      ),
    title: 'Erreur serveur — Chorale EBA',
  },
  {
    path: '**',
    loadComponent: () =>
      import('./component/errors/not-found/not-found').then(
        (m) => m.NotFoundComponent,
      ),
    title: 'Page introuvable — Chorale EBA',
  },
];
