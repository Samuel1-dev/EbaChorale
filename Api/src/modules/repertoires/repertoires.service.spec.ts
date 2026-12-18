import { ErrorCode } from '../../common/constants/error-codes';
import { PrismaService } from '../../database/prisma.service';
import { RepertoiresService } from './repertoires.service';

describe('RepertoiresService', () => {
  let service: RepertoiresService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      musicType: { findFirst: jest.fn() },
      repertoire: { findFirst: jest.fn(), create: jest.fn() },
      song: { findFirst: jest.fn() },
      storedFile: { findUnique: jest.fn() },
      repertoireSong: {
        count: jest.fn(),
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };
    service = new RepertoiresService(prisma as PrismaService);
  });

  it("crée une copie indépendante d'un chant central dans le répertoire", async () => {
    prisma.repertoire.findFirst.mockResolvedValue({ id: 'rep-1' });
    prisma.song.findFirst.mockResolvedValue({
      id: 'song-central-1',
      title: 'Saint Saint Saint',
      composer: 'EBA',
      isKnown: true,
      lyrics: 'Paroles centrales',
      audioFileId: 'audio-1',
      photoFileId: 'photo-1',
      videoFileId: 'video-1',
      customFields: { tempo: '80' },
    });
    prisma.repertoireSong.count.mockResolvedValue(2);
    prisma.repertoireSong.create.mockImplementation(({ data }: any) => ({
      id: 'rep-song-1',
      ...data,
    }));

    const copy = await service.addSongCopy('choir-1', 'rep-1', 'user-1', {
      sourceSongId: 'song-central-1',
      scale: 'Sol Majeur',
      lead: 'Frère Paul',
    });

    expect(copy.sourceSongId).toBe('song-central-1');
    expect(copy.title).toBe('Saint Saint Saint');
    expect(copy.lyrics).toBe('Paroles centrales');
    expect(copy.photoFileId).toBe('photo-1');
    expect(copy.videoFileId).toBe('video-1');
    expect(copy.scale).toBe('Sol Majeur');
    expect(copy.position).toBe(2);
  });

  it('refuse un chant ajouté manuellement non connu sans paroles', async () => {
    prisma.repertoire.findFirst.mockResolvedValue({ id: 'rep-1' });

    await expect(
      service.addSongCopy('choir-1', 'rep-1', 'user-1', {
        title: 'Chant nouveau',
        isKnown: false,
      }),
    ).rejects.toMatchObject({ errorCode: ErrorCode.BUSINESS_RULE_VIOLATION });
  });
});
