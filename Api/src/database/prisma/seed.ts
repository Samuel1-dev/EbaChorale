import {
  ChoirCode,
  ChoirRole,
  Gender,
  MembershipStatus,
  PrismaClient,
  UserStatus,
} from '@prisma/client';
import * as argon2 from 'argon2';
import {
  ALL_CHOIR_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
} from '../../common/constants/permissions';

if (typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile();
  } catch {
    // Variables déjà injectées par l'environnement
  }
}

const prisma = new PrismaClient();

async function seedChoirsAndPermissions(): Promise<void> {
  const choirs: Array<{
    code: ChoirCode;
    name: string;
    description: string;
  }> = [
    {
      code: ChoirCode.FILS_D_ASAPH,
      name: "Fils d'asaph",
      description: "Chorale Fils d'asaph",
    },
    {
      code: ChoirCode.ADONAI,
      name: 'Adonaï',
      description: 'Chorale Adonaï',
    },
    {
      code: ChoirCode.MODERNE,
      name: 'Moderne',
      description: 'Chorale Moderne',
    },
  ];

  for (const choirData of choirs) {
    const choir = await prisma.choir.upsert({
      where: { code: choirData.code },
      update: { name: choirData.name },
      create: {
        code: choirData.code,
        name: choirData.name,
        description: choirData.description,
        isActive: true,
        settings: {},
      },
    });

    const roles = Object.values(ChoirRole);
    for (const role of roles) {
      const grantedSet = new Set<string>(DEFAULT_ROLE_PERMISSIONS[role] ?? []);
      for (const permission of ALL_CHOIR_PERMISSIONS) {
        await prisma.choirRolePermission.upsert({
          where: {
            choirId_role_permission: {
              choirId: choir.id,
              role,
              permission,
            },
          },
          update: {},
          create: {
            choirId: choir.id,
            role,
            permission,
            isGranted: grantedSet.has(permission),
          },
        });
      }
    }
  }
}

async function seedSystemSongTemplates(): Promise<void> {
  const existingDefault = await prisma.songTemplate.findFirst({
    where: { isSystem: true, isDefault: true, choirId: null },
  });

  if (!existingDefault) {
    await prisma.songTemplate.create({
      data: {
        name: 'Modèle Standard Louange & Adoration',
        description:
          'Structure classique pour chants de chorale (Couplets, Refrain, Pont, Observations).',
        isSystem: true,
        isDefault: true,
        choirId: null,
        fieldsSchema: [
          { key: 'tonalite', label: 'Tonalité', type: 'text', required: false },
          { key: 'tempo', label: 'Tempo / Rythme', type: 'text', required: false },
          { key: 'soliste', label: 'Soliste / Conducteur', type: 'text', required: false },
          { key: 'remarques', label: 'Remarques vocales', type: 'textarea', required: false },
        ],
      },
    });
  }
}

async function seedSuperAdmin(): Promise<void> {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD?.trim();
  if (!email || !password || password.includes('CHANGE_ME')) {
    return;
  }

  const existingSuperAdmin = await prisma.user.findFirst({
    where: { isSuperAdmin: true },
  });
  if (existingSuperAdmin) {
    return;
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
  });

  await prisma.user.create({
    data: {
      email,
      firstName: process.env.SUPER_ADMIN_FIRST_NAME?.trim() || 'Administrateur',
      lastName: process.env.SUPER_ADMIN_LAST_NAME?.trim() || 'Principal',
      phone: '+0000000000',
      gender: Gender.OTHER,
      passwordHash,
      isEmailVerified: true,
      emailVerifiedAt: new Date(),
      isSuperAdmin: true,
      status: UserStatus.ACTIVE,
    },
  });
}

async function seedChoirPresidents(): Promise<void> {
  const password = process.env.SEED_PRESIDENT_PASSWORD?.trim();
  if (!password || password.includes('CHANGE_ME')) {
    return;
  }

  const presidentConfigs: Array<{
    choirCode: ChoirCode;
    email: string;
    firstName: string;
    lastName: string;
  }> = [
    {
      choirCode: ChoirCode.FILS_D_ASAPH,
      email:
        process.env.SEED_PRESIDENT_FILS_D_ASAPH_EMAIL?.trim().toLowerCase() ||
        'president.filsdasaph@ebachorale.local',
      firstName: 'Président',
      lastName: "Fils d'asaph",
    },
    {
      choirCode: ChoirCode.ADONAI,
      email:
        process.env.SEED_PRESIDENT_ADONAI_EMAIL?.trim().toLowerCase() ||
        'president.adonai@ebachorale.local',
      firstName: 'Président',
      lastName: 'Adonaï',
    },
    {
      choirCode: ChoirCode.MODERNE,
      email:
        process.env.SEED_PRESIDENT_MODERNE_EMAIL?.trim().toLowerCase() ||
        'president.moderne@ebachorale.local',
      firstName: 'Président',
      lastName: 'Moderne',
    },
  ];

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
  });

  const superAdmin = await prisma.user.findFirst({
    where: { isSuperAdmin: true },
    select: { id: true },
  });

  for (const cfg of presidentConfigs) {
    const choir = await prisma.choir.findUnique({
      where: { code: cfg.choirCode },
      select: { id: true },
    });
    if (!choir) continue;

    const existingPresident = await prisma.choirMembership.findFirst({
      where: {
        choirId: choir.id,
        role: ChoirRole.PRESIDENT,
        status: MembershipStatus.ACTIVE,
      },
      select: { id: true },
    });
    if (existingPresident) continue;

    const now = new Date();
    const memberNameSnapshot = `${cfg.firstName} ${cfg.lastName}`.trim();

    await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({
        where: { email: cfg.email },
        select: { id: true, firstName: true, lastName: true },
      });

      if (!user) {
        user = await tx.user.create({
          data: {
            email: cfg.email,
            firstName: cfg.firstName,
            lastName: cfg.lastName,
            phone: '+0000000000',
            gender: Gender.OTHER,
            passwordHash,
            isEmailVerified: true,
            emailVerifiedAt: now,
            isSuperAdmin: false,
            status: UserStatus.ACTIVE,
          },
          select: { id: true, firstName: true, lastName: true },
        });
      }

      await tx.choirMembership.upsert({
        where: {
          userId_choirId: {
            userId: user.id,
            choirId: choir.id,
          },
        },
        update: {
          role: ChoirRole.PRESIDENT,
          status: MembershipStatus.ACTIVE,
          joinedAt: now,
          reviewedById: superAdmin?.id ?? null,
          reviewedAt: now,
        },
        create: {
          userId: user.id,
          choirId: choir.id,
          memberNameSnapshot,
          role: ChoirRole.PRESIDENT,
          status: MembershipStatus.ACTIVE,
          joinedAt: now,
          reviewedById: superAdmin?.id ?? null,
          reviewedAt: now,
        },
      });
    });
  }
}

async function main(): Promise<void> {
  await seedChoirsAndPermissions();
  await seedSystemSongTemplates();
  await seedSuperAdmin();
  await seedChoirPresidents();
}

main()
  .catch((error) => {
    console.error('Seed error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
