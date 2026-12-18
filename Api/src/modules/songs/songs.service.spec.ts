import { FileCategory } from '@prisma/client';
import { ErrorCode } from '../../common/constants/error-codes';
import { PrismaService } from '../../database/prisma.service';
import { SongsService } from './songs.service';

describe('SongsService', () => {
  let service: SongsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      song: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      storedFile: { findUnique: jest.fn() },
      songTemplate: { findFirst: jest.fn() },
    };
    service = new SongsService(prisma as PrismaService);
  });

  it("refuse de créer un chant non connu sans paroles", async () => {
    await expect(
      service.create('choir-1', 'user-1', {
        title: 'Chant inédit',
        isKnown: false,
        lyrics: '   ',
      }),
    ).rejects.toMatchObject({ errorCode: ErrorCode.BUSINESS_RULE_VIOLATION });
  });

  it("autorise un chant connu sans paroles ni audio", async () => {
    prisma.song.create.mockImplementation(({ data }: any) => ({
      id: 'song-1',
      ...data,
    }));

    const song = await service.create('choir-1', 'user-1', {
      title: 'Cantique connu',
      isKnown: true,
    });

    expect(song.title).toBe('Cantique connu');
    expect(song.lyrics).toBeNull();
    expect(song.audioFileId).toBeNull();
  });

  it('empêche de passer un chant à non connu si les paroles sont vides', async () => {
    prisma.song.findFirst.mockResolvedValue({
      id: 'song-1',
      choirId: 'choir-1',
      isKnown: true,
      lyrics: null,
    });

    await expect(
      service.update('choir-1', 'song-1', { isKnown: false }),
    ).rejects.toMatchObject({ errorCode: ErrorCode.BUSINESS_RULE_VIOLATION });
  });

  it('associe une photo et/ou une vidéo valides à un chant', async () => {
    prisma.storedFile.findUnique
      .mockResolvedValueOnce({
        id: 'photo-1',
        category: FileCategory.SONG_PHOTO,
        choirId: 'choir-1',
      })
      .mockResolvedValueOnce({
        id: 'video-1',
        category: FileCategory.SONG_VIDEO,
        choirId: 'choir-1',
      });

    prisma.song.create.mockImplementation(({ data }: any) => ({
      id: 'song-2',
      ...data,
    }));

    const song = await service.create('choir-1', 'user-1', {
      title: 'Cantique illustré',
      isKnown: true,
      photoFileId: 'photo-1',
      videoFileId: 'video-1',
    });

    expect(song.photoFileId).toBe('photo-1');
    expect(song.videoFileId).toBe('video-1');
    expect(song.audioFileId).toBeNull();
  });

  it('rejette une photo de chant si la catégorie du fichier ne correspond pas', async () => {
    prisma.storedFile.findUnique.mockResolvedValueOnce({
      id: 'not-a-photo',
      category: FileCategory.SONG_VIDEO,
      choirId: 'choir-1',
    });

    await expect(
      service.create('choir-1', 'user-1', {
        title: 'Cantique invalide',
        isKnown: true,
        photoFileId: 'not-a-photo',
      }),
    ).rejects.toMatchObject({ errorCode: ErrorCode.VALIDATION_ERROR });
  });
});
