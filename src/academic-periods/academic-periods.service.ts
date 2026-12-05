import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AcademicPeriodsRepository } from './academic-periods.repository';
import { CreateAcademicPeriodDto } from './dto/create-academic-period.dto';
import { UpdateAcademicPeriodDto } from './dto/update-academic-period.dto';
import { AcademicPeriod } from './entities/academic-period.entity';

@Injectable()
export class AcademicPeriodsService {
  private readonly logger = new Logger(AcademicPeriodsService.name);

  constructor(
    private readonly academicPeriodsRepo: AcademicPeriodsRepository,
    private readonly dataSource: DataSource,
  ) {}

  findAll(): Promise<AcademicPeriod[]> {
    return this.academicPeriodsRepo.findAllOrdered();
  }

  async getActive(): Promise<AcademicPeriod> {
    const active = await this.academicPeriodsRepo.findActive();
    if (!active) {
      throw new NotFoundException(
        'No hay ningún período académico activo configurado.',
      );
    }
    return active;
  }

  findActiveOptional(): Promise<AcademicPeriod | null> {
    return this.academicPeriodsRepo.findActive();
  }

  async findOne(id: string): Promise<AcademicPeriod> {
    const period = await this.academicPeriodsRepo.findOne({ where: { id } });
    if (!period) {
      throw new NotFoundException(
        `Período académico con ID ${id} no encontrado.`,
      );
    }
    return period;
  }

  async create(dto: CreateAcademicPeriodDto): Promise<AcademicPeriod> {
    const label = dto.label.trim();
    const startDate = this.parseDateOrThrow(dto.startDate, 'startDate');
    const endDate = this.parseDateOrThrow(dto.endDate, 'endDate');
    this.assertChronologicalDates(startDate, endDate);

    const existingLabel = await this.academicPeriodsRepo.findOne({
      where: { label },
    });
    if (existingLabel) {
      throw new ConflictException(
        `Ya existe un período académico con la etiqueta "${label}".`,
      );
    }

    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        if (dto.isActive) {
          await manager.update(
            AcademicPeriod,
            { isActive: true },
            { isActive: false },
          );
        }

        const period = manager.create(AcademicPeriod, {
          label,
          startDate,
          endDate,
          isActive: Boolean(dto.isActive),
        });
        return manager.save(AcademicPeriod, period);
      });

      this.logger.log(
        `Período académico creado: "${saved.label}" (activo: ${saved.isActive})`,
      );
      return saved;
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          `Ya existe un período académico con la etiqueta "${label}".`,
        );
      }
      throw error;
    }
  }

  async update(
    id: string,
    dto: UpdateAcademicPeriodDto,
  ): Promise<AcademicPeriod> {
    const period = await this.findOne(id);
    const nextLabel = dto.label !== undefined ? dto.label.trim() : period.label;
    const nextStart =
      dto.startDate !== undefined
        ? this.parseDateOrThrow(dto.startDate, 'startDate')
        : new Date(period.startDate);
    const nextEnd =
      dto.endDate !== undefined
        ? this.parseDateOrThrow(dto.endDate, 'endDate')
        : new Date(period.endDate);

    this.assertChronologicalDates(nextStart, nextEnd);

    if (nextLabel !== period.label) {
      const duplicate = await this.academicPeriodsRepo.findOne({
        where: { label: nextLabel },
      });
      if (duplicate) {
        throw new ConflictException(
          `Ya existe un período académico con la etiqueta "${nextLabel}".`,
        );
      }
    }

    period.label = nextLabel;
    period.startDate = nextStart;
    period.endDate = nextEnd;

    try {
      return await this.academicPeriodsRepo.save(period);
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException(
          `Ya existe un período académico con la etiqueta "${nextLabel}".`,
        );
      }
      throw error;
    }
  }

  async activate(id: string): Promise<AcademicPeriod> {
    const activated = await this.dataSource.transaction(async (manager) => {
      const target = await manager.findOne(AcademicPeriod, { where: { id } });
      if (!target) {
        throw new NotFoundException(
          `Período académico con ID ${id} no encontrado.`,
        );
      }

      if (target.isActive) {
        return target;
      }

      await manager.update(
        AcademicPeriod,
        { isActive: true },
        { isActive: false },
      );
      target.isActive = true;
      return manager.save(AcademicPeriod, target);
    });

    this.logger.log(`Período académico activado: "${activated.label}"`);
    return activated;
  }

  private parseDateOrThrow(raw: string, fieldName: string): Date {
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException(
        `El campo ${fieldName} no es una fecha válida.`,
      );
    }
    return parsed;
  }

  private assertChronologicalDates(startDate: Date, endDate: Date): void {
    if (startDate.getTime() >= endDate.getTime()) {
      throw new BadRequestException(
        'La fecha de inicio del período debe ser estrictamente anterior a la fecha de cierre.',
      );
    }
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: string }).code === '23505'
    );
  }
}
