import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CaslAbilityFactory } from '../casl/casl-ability.factory';
import { Employee } from '../empleados/entities/employee.entity';
import { resolvePeriodAssignment } from '../empleados/mappers/employee-response.mapper';
import { CANONICAL_INSTITUTION_SETTINGS } from './data/institution-settings.canonical';
import {
  InstitutionSettingsResponseDto,
  toInstitutionSettingsResponse,
  toSignerProjection,
} from './dto/institution-settings-response.dto';
import { SignerCandidateResponseDto } from './dto/signer-candidate-response.dto';
import { UpdateInstitutionSettingsDto } from './dto/update-institution-settings.dto';
import { InstitutionSettings } from './entities/institution-settings.entity';
import { InstitutionSettingsRepository } from './institution-settings.repository';

function splitTitlePrefix(fullName: string): string {
  const match = fullName
    .trim()
    .match(
      /^((?:MSc\.?\s*Pbro\.?|Pbro\.?|MSc\.?|Prof[aª]?\.?|Lcdo\.?|Lcda\.?|Dr\.?|Dra\.?|Ing\.?))\s+/i,
    );
  return match ? match[1].trim() : '';
}

@Injectable()
export class InstitutionSettingsService {
  private readonly logger = new Logger(InstitutionSettingsService.name);

  constructor(
    private readonly institutionSettingsRepo: InstitutionSettingsRepository,
    @Optional()
    @InjectRepository(Employee)
    private readonly employeeRepo?: Repository<Employee>,
    @Optional()
    private readonly caslAbilityFactory: CaslAbilityFactory = new CaslAbilityFactory(),
  ) {}

  private async fetchEligibleSignerEmployees(): Promise<Employee[]> {
    if (!this.employeeRepo) return [];

    const employees = await this.employeeRepo.find({
      select: {
        userId: true,
        user: {
          id: true,
          fullName: true,
          cedula: true,
          roles: true,
          isActive: true,
        },
        periodAssignments: {
          id: true,
          academicPeriodId: true,
          position: true,
          createdAt: true,
          academicPeriod: {
            id: true,
            startDate: true,
            isActive: true,
          },
        },
      },
      where: { user: { isActive: true } },
      relations: {
        user: true,
        periodAssignments: { academicPeriod: true },
      },
    });

    return employees.filter(
      (emp) =>
        emp.user &&
        this.caslAbilityFactory
          .createForUser(emp.user)
          .can('manage', 'InstitutionSettings'),
    );
  }

  private async ensurePrimaryEntity(): Promise<InstitutionSettings> {
    const existing = await this.institutionSettingsRepo.findPrimary();
    if (existing) {
      return existing;
    }

    const candidates = await this.fetchEligibleSignerEmployees();
    const director = candidates.find((emp) =>
      /^director/i.test(resolvePeriodAssignment(emp)?.position?.trim() ?? ''),
    );
    const rector = candidates.find((emp) =>
      /rector.*administrativ/i.test(
        resolvePeriodAssignment(emp)?.position?.trim() ?? '',
      ),
    );

    const created = this.institutionSettingsRepo.create({
      ...CANONICAL_INSTITUTION_SETTINGS,
      ...(director
        ? {
            signer1EmployeeUserId: director.userId,
            signer1Prefix:
              splitTitlePrefix(director.user.fullName) ||
              CANONICAL_INSTITUTION_SETTINGS.signer1Prefix,
          }
        : {}),
      ...(rector
        ? {
            signer2EmployeeUserId: rector.userId,
            signer2Prefix:
              splitTitlePrefix(rector.user.fullName) ||
              CANONICAL_INSTITUTION_SETTINGS.signer2Prefix,
          }
        : {}),
    });

    await this.institutionSettingsRepo.save(created);
    const hydrated =
      (await this.institutionSettingsRepo.findPrimary()) ?? created;
    this.logger.log(
      `Configuración institucional inicializada (${hydrated.institutionName}).`,
    );
    return hydrated;
  }

  async ensureSeeded(): Promise<InstitutionSettingsResponseDto> {
    return toInstitutionSettingsResponse(await this.ensurePrimaryEntity());
  }

  async getSettings(): Promise<InstitutionSettingsResponseDto> {
    return toInstitutionSettingsResponse(await this.ensurePrimaryEntity());
  }

  async getSettingsOptional(): Promise<InstitutionSettingsResponseDto | null> {
    try {
      const entity = await this.institutionSettingsRepo.findPrimary();
      return entity ? toInstitutionSettingsResponse(entity) : null;
    } catch {
      return null;
    }
  }

  async getSignerCandidates(): Promise<SignerCandidateResponseDto[]> {
    const eligible = await this.fetchEligibleSignerEmployees();

    return eligible
      .map((emp) => toSignerProjection(emp))
      .filter((item): item is SignerCandidateResponseDto => item !== null)
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'));
  }

  private async assertAuthorizedSigner(
    userId: string,
    slotLabel: string,
  ): Promise<void> {
    if (!this.employeeRepo) return;

    const employee = await this.employeeRepo.findOne({
      select: {
        userId: true,
        user: {
          id: true,
          roles: true,
          isActive: true,
        },
      },
      where: { userId },
      relations: { user: true },
    });

    if (!employee?.user || !employee.user.isActive) {
      throw new BadRequestException(
        `El empleado seleccionado para ${slotLabel} no existe o está inactivo.`,
      );
    }

    if (
      !this.caslAbilityFactory
        .createForUser(employee.user)
        .can('manage', 'InstitutionSettings')
    ) {
      throw new ForbiddenException(
        `El empleado seleccionado para ${slotLabel} no posee permisos administrativos para firmar documentos.`,
      );
    }
  }

  async updateSettings(
    dto: UpdateInstitutionSettingsDto,
  ): Promise<InstitutionSettingsResponseDto> {
    const current = await this.ensurePrimaryEntity();

    const nextSigner1 =
      dto.signer1EmployeeUserId !== undefined
        ? dto.signer1EmployeeUserId
        : current.signer1EmployeeUserId ?? null;
    const nextSigner2 =
      dto.signer2EmployeeUserId !== undefined
        ? dto.signer2EmployeeUserId
        : current.signer2EmployeeUserId ?? null;

    if (nextSigner1 && nextSigner2 && nextSigner1 === nextSigner2) {
      throw new BadRequestException(
        'Firmante 1 y Firmante 2 deben ser personas distintas.',
      );
    }

    if (dto.signer1EmployeeUserId) {
      await this.assertAuthorizedSigner(dto.signer1EmployeeUserId, 'Firmante 1');
    }
    if (dto.signer2EmployeeUserId) {
      await this.assertAuthorizedSigner(dto.signer2EmployeeUserId, 'Firmante 2');
    }

    const merged = this.institutionSettingsRepo.merge(current, {
      ...dto,
      ...(dto.signer1EmployeeUserId !== undefined
        ? { signer1EmployeeUserId: dto.signer1EmployeeUserId ?? null }
        : {}),
      ...(dto.signer2EmployeeUserId !== undefined
        ? { signer2EmployeeUserId: dto.signer2EmployeeUserId ?? null }
        : {}),
      ...(dto.telefax !== undefined ? { telefax: dto.telefax || null } : {}),
    });

    // Clear hydrated ManyToOne objects before save so TypeORM persists the new scalar FK UUID cleanly
    if (dto.signer1EmployeeUserId !== undefined) {
      delete merged.signer1;
    }
    if (dto.signer2EmployeeUserId !== undefined) {
      delete merged.signer2;
    }

    const saved = await this.institutionSettingsRepo.save(merged);
    const reloaded =
      (await this.institutionSettingsRepo.findPrimary()) ?? saved;
    return toInstitutionSettingsResponse(reloaded);
  }
}
