import { ChoirCode, ChoirRole, Gender, PrismaClient, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import {
  ALL_CHOIR_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
} from '../../common/constants/permissions';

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

async function main(): Promise<void> {
  await seedChoirsAndPermissions();
  await seedSystemSongTemplates();
  await seedSuperAdmin();
}

main()
  .catch((error) => {
    console.error('Seed error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
