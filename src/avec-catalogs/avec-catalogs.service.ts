import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Employee } from '../empleados/entities/employee.entity';
import { EmployeePeriodAssignment } from '../empleados/entities/employee-period-assignment.entity';
import {
  AvecCatalogFilterOptions,
  AvecCatalogsRepository,
} from './avec-catalogs.repository';
import { CreateAvecCatalogDto } from './dto/create-avec-catalog.dto';
import { UpdateAvecCatalogDto } from './dto/update-avec-catalog.dto';
import { AvecCatalog, AvecCatalogType } from './entities/avec-catalog.entity';

export type CargoLabelResolver = (
  codeOrPosition?: string | null,
  sexo?: string | null,
  staffType?: string | null,
) => string;

@Injectable()
export class AvecCatalogsService {
  private readonly logger = new Logger(AvecCatalogsService.name);
  private cargoLabelCache: Map<
    AvecCatalogType,
    Map<string, { labelMale: string; labelFemale: string }>
  > | null = null;

  constructor(
    private readonly avecCatalogsRepo: AvecCatalogsRepository,
    private readonly dataSource: DataSource,
  ) {}

  findAll(filters?: AvecCatalogFilterOptions): Promise<AvecCatalog[]> {
    return this.avecCatalogsRepo.findAllFiltered(filters);
  }

  async findOne(id: string): Promise<AvecCatalog> {
    const entry = await this.avecCatalogsRepo.findOne({ where: { id } });
    if (!entry) {
      throw new NotFoundException(
        `Entrada de catálogo AVEC con ID ${id} no encontrada.`,
      );
    }
    return entry;
  }

  async create(dto: CreateAvecCatalogDto): Promise<AvecCatalog> {
    const code = dto.code.trim().toUpperCase();
    const staffTypeScope = dto.staffTypeScope ?? null;

    const duplicate = await this.avecCatalogsRepo.findByCompositeKey(
      dto.catalogType,
      code,
      staffTypeScope,
    );
    if (duplicate) {
      throw new ConflictException(
        `Ya existe una entrada para el código "${code}" en ${dto.catalogType} (${staffTypeScope ?? 'GLOBAL'}).`,
      );
    }

    try {
      const entry = this.avecCatalogsRepo.create({
        catalogType: dto.catalogType,
        code,
        staffTypeScope,
        scopeKey: staffTypeScope ?? 'GLOBAL',
        labelMale: dto.labelMale.trim(),
        labelFemale: dto.labelFemale.trim(),
        isVerified: dto.isVerified ?? true,
      });

      const saved = await this.avecCatalogsRepo.save(entry);
      this.cargoLabelCache = null;
      this.logger.log(
        `Catálogo AVEC creado: ${saved.catalogType}:${saved.code} (${saved.scopeKey ?? saved.staffTypeScope ?? 'GLOBAL'})`,
      );
      return saved;
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          `Ya existe una entrada para el código "${code}" en ${dto.catalogType} (${staffTypeScope ?? 'GLOBAL'}).`,
        );
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateAvecCatalogDto): Promise<AvecCatalog> {
    const entry = await this.findOne(id);

    const nextScope =
      dto.staffTypeScope !== undefined ? dto.staffTypeScope : entry.staffTypeScope ?? null;

    if (dto.staffTypeScope !== undefined) {
      const collision = await this.avecCatalogsRepo.findByCompositeKey(
        entry.catalogType,
        entry.code,
        nextScope,
      );
      if (collision && collision.id !== entry.id) {
        throw new ConflictException(
          `Ya existe otra entrada para "${entry.code}" en ${entry.catalogType} (${nextScope ?? 'GLOBAL'}).`,
        );
      }
      entry.staffTypeScope = nextScope;
      entry.scopeKey = nextScope ?? 'GLOBAL';
    }

    if (dto.labelMale !== undefined) {
      entry.labelMale = dto.labelMale.trim();
    }
    if (dto.labelFemale !== undefined) {
      entry.labelFemale = dto.labelFemale.trim();
    }
    if (dto.isVerified !== undefined) {
      entry.isVerified = dto.isVerified;
    }

    try {
      const saved = await this.avecCatalogsRepo.save(entry);
      this.cargoLabelCache = null;
      return saved;
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          `Ya existe otra entrada para "${entry.code}" en ${entry.catalogType} (${nextScope ?? 'GLOBAL'}).`,
        );
      }
      throw error;
    }
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const entry = await this.findOne(id);
    const inUse = await this.countActiveReferences(entry);

    if (inUse > 0) {
      throw new ConflictException(
        `No se puede eliminar "${entry.code}" (${entry.catalogType}) porque está asignado a ${inUse} registro(s) de personal.`,
      );
    }

    await this.avecCatalogsRepo.remove(entry);
    this.cargoLabelCache = null;
    this.logger.log(`Catálogo AVEC eliminado: ${entry.catalogType}:${entry.code}`);
    return { deleted: true, id: entry.id };
  }

  async getCargoLabelResolver(
    catalogType: AvecCatalogType = AvecCatalogType.CARGO,
  ): Promise<CargoLabelResolver> {
    if (!this.cargoLabelCache) {
      const entries = await this.avecCatalogsRepo.findAllFiltered();
      const grouped = new Map<
        AvecCatalogType,
        Map<string, { labelMale: string; labelFemale: string }>
      >();
      for (const type of Object.values(AvecCatalogType)) {
        grouped.set(type, new Map());
      }
      for (const entry of entries) {
        const typeMap = grouped.get(entry.catalogType);
        if (!typeMap) continue;
        const key = `${entry.staffTypeScope ?? 'GLOBAL'}:${entry.code.trim().toUpperCase()}`;
        typeMap.set(key, {
          labelMale: entry.labelMale,
          labelFemale: entry.labelFemale,
        });
      }
      this.cargoLabelCache = grouped;
    }

    const cache =
      this.cargoLabelCache.get(catalogType) ??
      new Map<string, { labelMale: string; labelFemale: string }>();
    return (codeOrPosition, sexo, staffType) => {
      const raw = String(codeOrPosition ?? '').trim();
      if (!raw) return '';
      const code = raw.toUpperCase();
      const scoped = staffType
        ? cache.get(`${staffType.toUpperCase()}:${code}`)
        : undefined;
      const entry = scoped ?? cache.get(`GLOBAL:${code}`);
      if (!entry) return raw;
      return String(sexo ?? '').toUpperCase() === 'F'
        ? entry.labelFemale
        : entry.labelMale;
    };
  }

  async resolveCargoLabel(
    codeOrPosition?: string | null,
    sexo?: string | null,
    staffType?: string | null,
  ): Promise<string> {
    const resolver = await this.getCargoLabelResolver();
    return resolver(codeOrPosition, sexo, staffType);
  }

  private async countActiveReferences(entry: AvecCatalog): Promise<number> {
    const code = entry.code.trim().toUpperCase();

    if (entry.catalogType === AvecCatalogType.TITULO) {
      return this.dataSource
        .getRepository(Employee)
        .createQueryBuilder('emp')
        .where('UPPER(TRIM(emp.academicTitleCode)) = :code', { code })
        .getCount();
    }

    if (entry.catalogType === AvecCatalogType.CARGO) {
      const qb = this.dataSource
        .getRepository(EmployeePeriodAssignment)
        .createQueryBuilder('assign')
        .where('UPPER(TRIM(assign.cargoCode)) = :code', { code });

      if (entry.staffTypeScope) {
        qb.andWhere('assign.employeeType = :scope', {
          scope: entry.staffTypeScope,
        });
      }
      return qb.getCount();
    }

    return this.dataSource
      .getRepository(EmployeePeriodAssignment)
      .createQueryBuilder('assign')
      .where('UPPER(TRIM(assign.educationLevelCode)) = :code', { code })
      .getCount();
  }

  private isUniqueConstraintError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const code = (error as { code?: unknown }).code;
    if (code === '23505') return true;
    const driverCode = (error as { driverError?: { code?: unknown } }).driverError
      ?.code;
    return driverCode === '23505';
  }
}
