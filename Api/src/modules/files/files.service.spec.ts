import { ConfigService } from '@nestjs/config';
import { FileCategory, StorageDriver } from '@prisma/client';
import { ErrorCode } from '../../common/constants/error-codes';
import { PrismaService } from '../../database/prisma.service';
import { FilesService } from './files.service';

describe('FilesService', () => {
  let service: FilesService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      storedFile: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
      choirMembership: {
        findUnique: jest.fn(),
      },
      choirRolePermission: {
        findUnique: jest.fn(),
      },
    };

    const configValues: Record<string, unknown> = {
      'storage.driver': 'local',
      'storage.signedUrlTtlSeconds': 900,
      'storage.maxImageSizeBytes': 10 * 1024 * 1024,
      'storage.maxAudioSizeBytes': 50 * 1024 * 1024,
      'storage.maxVideoSizeBytes': 100 * 1024 * 1024,
    };

    const configService = {
      get: jest.fn((k: string) => configValues[k]),
    } as unknown as ConfigService;

    service = new FilesService(prisma as PrismaService, configService);
  });

  it("rejette un fichier dont les octets magiques ne correspondent pas au type MIME", async () => {
    const fakePng = {
      originalname: 'evil.png',
      mimetype: 'image/png',
      size: 16,
      buffer: Buffer.from('NOT_A_PNG_SCRIPT'),
    } as Express.Multer.File;

    await expect(
      service.uploadFile(
        fakePng,
        { category: FileCategory.PROFILE_PHOTO },
        'user-1',
        false,
      ),
    ).rejects.toMatchObject({ errorCode: ErrorCode.FILE_VALIDATION_ERROR });
  });

  it("n'expose jamais objectKey lors de l'accès à un fichier et isole par chorale", async () => {
    prisma.storedFile.findUnique.mockResolvedValue({
      id: 'file-1',
      objectKey: 'choirs/choir-1/song_audio/secret-uuid.mp3',
      mimeType: 'audio/mpeg',
      sizeBytes: 2048,
      category: FileCategory.SONG_AUDIO,
      storageDriver: StorageDriver.LOCAL,
      choirId: 'choir-1',
      uploadedById: 'other-user',
    });
    prisma.choirMembership.findUnique.mockResolvedValue(null);

    await expect(
      service.getSignedAccess('file-1', 'intruder-user', false),
    ).rejects.toMatchObject({ errorCode: ErrorCode.CHOIR_MEMBERSHIP_REQUIRED });

    prisma.choirMembership.findUnique.mockResolvedValue({ status: 'ACTIVE' });
    const access = await service.getSignedAccess('file-1', 'member-user', false);
    expect(JSON.stringify(access)).not.toContain('secret-uuid.mp3');
    expect(access.signedUrl).toBe('/api/v1/files/file-1/download');
  });

  it('accepte les vidéos MP4 valides pour la catégorie SONG_VIDEO et rejette les faux MP4', async () => {
    prisma.choirMembership.findUnique.mockResolvedValue({ status: 'ACTIVE' });
    prisma.storedFile.create.mockImplementation(({ data }: any) => ({
      id: 'video-1',
      ...data,
    }));

    const fakeMp4 = {
      originalname: 'fake.mp4',
      mimetype: 'video/mp4',
      size: 16,
      buffer: Buffer.from('NOT_A_VALID_MP4'),
    } as Express.Multer.File;

    await expect(
      service.uploadFile(
        fakeMp4,
        { category: FileCategory.SONG_VIDEO, choirId: 'choir-1' },
        'user-1',
        false,
      ),
    ).rejects.toMatchObject({ errorCode: ErrorCode.FILE_VALIDATION_ERROR });

    const validMp4Header = Buffer.from([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32,
    ]);
    const validMp4 = {
      originalname: 'chant-rep.mp4',
      mimetype: 'video/mp4',
      size: validMp4Header.length,
      buffer: validMp4Header,
    } as Express.Multer.File;

    const uploaded = await service.uploadFile(
      validMp4,
      { category: FileCategory.SONG_VIDEO, choirId: 'choir-1' },
      'user-1',
      false,
    );

    expect(uploaded.id).toBe('video-1');
    expect(uploaded.category).toBe(FileCategory.SONG_VIDEO);
  });
});
