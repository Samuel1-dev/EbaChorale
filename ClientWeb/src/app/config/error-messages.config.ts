import { ChoirRole, MembershipStatus, UserStatus } from '../_interfaces/auth.interface';

export const USER_ERROR_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR:
    'Certains champs saisis sont invalides. Veuillez vérifier le formulaire et réessayer.',
  BAD_REQUEST:
    'La demande envoyée est incomplète ou incorrecte. Veuillez vérifier les informations saisies.',
  RESOURCE_NOT_FOUND:
    "L'élément demandé est introuvable ou a déjà été supprimé.",
  CONFLICT:
    'Une donnée similaire existe déjà ou cette action est en conflit avec l’état actuel.',
  TOO_MANY_REQUESTS:
    'Trop de tentatives ont été effectuées. Veuillez patienter quelques instants avant de réessayer.',
  INVALID_CREDENTIALS:
    'Adresse e-mail ou mot de passe administrateur incorrect.',
  ACCOUNT_LOCKED:
    'Votre compte est temporairement verrouillé suite à plusieurs échecs. Veuillez réessayer plus tard.',
  EMAIL_NOT_VERIFIED:
    'Votre adresse e-mail n’est pas encore vérifiée.',
  ACCESS_TOKEN_EXPIRED:
    'Renouvellement de session en cours.',
  SESSION_INVALID:
    'Votre session a expiré. Veuillez vous reconnecter.',
  TOKEN_REVOKED:
    'Votre session a expiré. Veuillez vous reconnecter.',
  REFRESH_TOKEN_EXPIRED:
    'Votre session a expiré. Veuillez vous reconnecter.',
  REFRESH_TOKEN_REUSED:
    'Votre session a expiré. Veuillez vous reconnecter.',
  ACCOUNT_DISABLED:
    'Votre compte administrateur a été désactivé.',
  FORBIDDEN:
    "Vous n'êtes pas autorisé à effectuer cette opération.",
  SUPER_ADMIN_REQUIRED:
    "Accès réservé exclusivement à l'administrateur général.",
  BUSINESS_RULE_VIOLATION:
    "Cette opération ne respecte pas les règles de gestion de la plateforme.",
  PRESIDENT_ALREADY_EXISTS:
    'Cette chorale possède déjà un président actif. Un seul président est autorisé par chorale.',
  INTERNAL_SERVER_ERROR:
    'Une erreur serveur est survenue. Veuillez réessayer ultérieurement.',
};

export const HTTP_FALLBACK_MESSAGES = {
  network:
    'Impossible de joindre le serveur. Vérifiez votre connexion Internet ou l’état du backend.',
  unauthorized: 'Votre session a expiré. Veuillez vous reconnecter.',
  forbidden: "Vous n'êtes pas autorisé à effectuer cette opération.",
  notFound: "La ressource demandée est introuvable.",
  server:
    'Une erreur interne du serveur est survenue. Veuillez réessayer ultérieurement.',
  unknown:
    'Une erreur inattendue est survenue. Veuillez réessayer.',
} as const;

export const CHOIR_ROLE_LABELS: Record<ChoirRole, string> = {
  PRESIDENT: 'Président',
  TREASURER: 'Trésorier',
  SECRETARY: 'Secrétaire',
  CONDUCTOR: "Chef d'orchestre",
  SPIRITUAL_ADVISOR: 'Conseiller spirituel',
  MEMBER: 'Membre',
};

export const MEMBERSHIP_STATUS_LABELS: Record<MembershipStatus, string> = {
  PENDING: 'En attente',
  ACTIVE: 'Actif',
  REJECTED: 'Refusée',
  SUSPENDED: 'Suspendu',
  LEFT: 'Parti',
};

export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  PENDING_VERIFICATION: 'À vérifier',
  ACTIVE: 'Actif',
  DISABLED: 'Désactivé',
};

export const PERMISSION_LABELS: Record<string, string> = {
  CHOIR_READ: 'Consulter la chorale',
  CHOIR_UPDATE: 'Modifier les infos chorale',
  CHOIR_PHOTO_UPDATE: 'Modifier la photo chorale',
  MEMBER_READ: 'Consulter les membres',
  MEMBERSHIP_MANAGE: 'Valider / suspendre les adhésions',
  ROLE_ASSIGN: 'Attribuer rôles et permissions',
  MUSIC_READ: 'Consulter chants & répertoires',
  THEME_WRITE: 'Gérer les thèmes',
  TYPE_WRITE: 'Gérer les types',
  SONG_WRITE: 'Gérer la bibliothèque des chants',
  SONG_TEMPLATE_WRITE: 'Gérer les modèles de chants',
  REPERTOIRE_WRITE: 'Gérer les répertoires',
  EVENT_READ: 'Consulter les événements',
  EVENT_WRITE: 'Gérer les événements',
  EVENT_PROGRAM_WRITE: 'Organiser le programme événement',
  CULTE_READ: 'Consulter les cultes',
  CULTE_WRITE: 'Gérer les programmes de culte',
  CULTE_RUBRIC_WRITE: 'Gérer les rubriques communes',
  CULTE_PROGRAM_WRITE: 'Organiser les chants de culte',
  REHEARSAL_READ: 'Consulter les répétitions',
  REHEARSAL_WRITE: 'Planifier les répétitions',
  ATTENDANCE_READ: 'Consulter les présences',
  ATTENDANCE_WRITE: 'Pointer les présences',
  ATTENDANCE_VALIDATE: 'Valider les motifs d’absence',
  CONTRIBUTION_READ: 'Consulter les cotisations',
  CONTRIBUTION_MANAGE: 'Gérer les campagnes de cotisation',
  PAYMENT_RECORD: 'Enregistrer les paiements',
  ANNOUNCEMENT_READ: 'Consulter les annonces',
  ANNOUNCEMENT_WRITE: 'Publier et gérer les annonces',
  STATS_ACTIVITY_READ: 'Voir statistiques d’activité',
  STATS_ATTENDANCE_READ: 'Voir statistiques de présence',
  STATS_FINANCE_READ: 'Voir statistiques financières',
  FILE_UPLOAD: 'Téléverser des fichiers',
};
