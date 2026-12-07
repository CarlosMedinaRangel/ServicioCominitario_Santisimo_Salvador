import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { MockType } from '../../../test/fixtures/user.fixture';
import { EmployeeType } from '../../empleados/entities/employee-period-assignment.entity';
import { AvecCatalogsRepository } from '../avec-catalogs.repository';
import { AvecCatalogsService } from '../avec-catalogs.service';
import { CANONICAL_AVEC_CATALOGS } from '../data/avec-catalog.canonical';
import { AvecCatalog, AvecCatalogType } from '../entities/avec-catalog.entity';

describe('AvecCatalogsService', () => {
  let service: AvecCatalogsService;
  let mockRepo: MockType<AvecCatalogsRepository>;
  let mockQueryBuilder: {
    where: jest.Mock;
    andWhere: jest.Mock;
    getCount: jest.Mock;
  };
  let mockDataSource: MockType<DataSource>;

  beforeEach(async () => {
    mockQueryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(0),
    };

    mockRepo = {
      findAllFiltered: jest.fn().mockResolvedValue([]),
      findByCompositeKey: jest.fn().mockResolvedValue(null),
      findOne: jest.fn(),
      create: jest.fn((dto) => dto as AvecCatalog),
      save: jest.fn((entity) =>
        Promise.resolve({ id: 'cat-uuid-1', ...entity } as AvecCatalog),
      ),
      remove: jest.fn().mockResolvedValue(undefined),
    };

    mockDataSource = {
      getRepository: jest.fn().mockReturnValue({
        createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
      }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AvecCatalogsService,
        { provide: AvecCatalogsRepository, useValue: mockRepo },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = moduleRef.get<AvecCatalogsService>(AvecCatalogsService);
  });

  it('should provide 29 canonical seed rows (8 titles, 8 education levels, 13 cargos with 5 unverified)', () => {
    const titulos = CANONICAL_AVEC_CATALOGS.filter(
      (i) => i.catalogType === AvecCatalogType.TITULO,
    );
    const niveles = CANONICAL_AVEC_CATALOGS.filter(
      (i) => i.catalogType === AvecCatalogType.NIVEL_EDUCATIVO,
    );
    const cargos = CANONICAL_AVEC_CATALOGS.filter(
      (i) => i.catalogType === AvecCatalogType.CARGO,
    );
    const pendingCargos = cargos.filter((c) => !c.isVerified);

    expect(titulos).toHaveLength(8);
    expect(niveles).toHaveLength(8);
    expect(cargos).toHaveLength(13);
    expect(pendingCargos.map((c) => c.code)).toEqual([
      'PSI',
      'CDEM',
      'CDE',
      'CPD',
      'CC',
    ]);
  });

  it('should normalize code to uppercase and create a catalog entry', async () => {
    const created = await service.create({
      catalogType: AvecCatalogType.CARGO,
      code: '  psi ',
      staffTypeScope: EmployeeType.DOCENTE,
      labelMale: 'Psicólogo',
      labelFemale: 'Psicóloga',
    });

    expect(created.code).toBe('PSI');
    expect(created.isVerified).toBe(true);
    expect(mockRepo.save).toHaveBeenCalled();
  });

  it('should reject duplicate composite key on create with ConflictException', async () => {
    (mockRepo.findByCompositeKey as jest.Mock).mockResolvedValue({
      id: 'existing-id',
      code: 'DOC',
    });

    await expect(
      service.create({
        catalogType: AvecCatalogType.CARGO,
        code: 'DOC',
        staffTypeScope: EmployeeType.DOCENTE,
        labelMale: 'Docente',
        labelFemale: 'Docente',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should update labels and mark entry as verified', async () => {
    const existing = {
      id: 'cat-psi',
      catalogType: AvecCatalogType.CARGO,
      code: 'PSI',
      staffTypeScope: EmployeeType.DOCENTE,
      scopeKey: 'DOCENTE',
      labelMale: 'Psicólogo (Por verificar)',
      labelFemale: 'Psicóloga (Por verificar)',
      isVerified: false,
    } as AvecCatalog;

    (mockRepo.findOne as jest.Mock).mockResolvedValue(existing);

    const updated = await service.update('cat-psi', {
      labelMale: 'Psicólogo Escolar',
      labelFemale: 'Psicóloga Escolar',
      isVerified: true,
    });

    expect(updated.labelMale).toBe('Psicólogo Escolar');
    expect(updated.labelFemale).toBe('Psicóloga Escolar');
    expect(updated.isVerified).toBe(true);
  });

  it('should throw NotFoundException when entry does not exist on findOne', async () => {
    (mockRepo.findOne as jest.Mock).mockResolvedValue(null);
    await expect(service.findOne('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should block deletion with ConflictException if code is referenced by employees or assignments', async () => {
    const existing = {
      id: 'cat-doc',
      catalogType: AvecCatalogType.CARGO,
      code: 'DOC',
      staffTypeScope: EmployeeType.DOCENTE,
    } as AvecCatalog;

    (mockRepo.findOne as jest.Mock).mockResolvedValue(existing);
    mockQueryBuilder.getCount.mockResolvedValueOnce(3);

    await expect(service.remove('cat-doc')).rejects.toThrow(ConflictException);
    expect(mockRepo.remove).not.toHaveBeenCalled();
  });

  it('should delete catalog entry when no active references exist', async () => {
    const existing = {
      id: 'cat-unused',
      catalogType: AvecCatalogType.TITULO,
      code: 'OLD',
    } as AvecCatalog;

    (mockRepo.findOne as jest.Mock).mockResolvedValue(existing);
    mockQueryBuilder.getCount.mockResolvedValueOnce(0);

    const res = await service.remove('cat-unused');
    expect(res).toEqual({ deleted: true, id: 'cat-unused' });
    expect(mockRepo.remove).toHaveBeenCalledWith(existing);
  });
});
