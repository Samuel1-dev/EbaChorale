import { PrismaService } from '../../database/prisma.service';
import { CultesService } from './cultes.service';

describe('CultesService', () => {
  let service: CultesService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      culteRubricTemplate: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      culteProgram: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
      culteProgramRubric: {
        createMany: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb(prisma),
      ),
    };

    service = new CultesService(prisma as PrismaService);
  });

  it('capture un instantané des rubriques communes lors de la création d’un culte', async () => {
    prisma.culteProgram.create.mockResolvedValue({
      id: 'culte-1',
      choirId: 'choir-1',
    });
    prisma.culteRubricTemplate.findMany.mockResolvedValue([
      { id: 'tpl-1', title: 'Louange', description: null, position: 0 },
      { id: 'tpl-2', title: 'Adoration', description: null, position: 1 },
    ]);
    prisma.culteProgram.findUnique.mockResolvedValue({
      id: 'culte-1',
      rubrics: [{ id: 'r1', title: 'Louange' }, { id: 'r2', title: 'Adoration' }],
    });

    await service.createProgram('choir-1', 'pres-1', {
      title: 'Culte du Dimanche',
      culteDate: '2026-04-12T08:30:00.000Z',
    });

    expect(prisma.culteProgramRubric.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          choirId: 'choir-1',
          culteProgramId: 'culte-1',
          sourceTemplateId: 'tpl-1',
          title: 'Louange',
          position: 0,
        }),
        expect.objectContaining({
          choirId: 'choir-1',
          culteProgramId: 'culte-1',
          sourceTemplateId: 'tpl-2',
          title: 'Adoration',
          position: 1,
        }),
      ],
    });
  });

  it('modifie uniquement le modèle commun sans altérer les anciens programmes', async () => {
    prisma.culteRubricTemplate.findFirst.mockResolvedValue({
      id: 'tpl-1',
      choirId: 'choir-1',
      isActive: true,
    });
    prisma.culteRubricTemplate.update.mockResolvedValue({
      id: 'tpl-1',
      title: 'Nouvelle Louange',
    });

    await service.updateCommonRubric('choir-1', 'tpl-1', {
      title: 'Nouvelle Louange',
    });

    expect(prisma.culteProgramRubric.updateMany).not.toHaveBeenCalled();
  });
});
