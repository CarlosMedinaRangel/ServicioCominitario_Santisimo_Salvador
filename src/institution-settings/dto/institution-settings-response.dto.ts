import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Employee } from '../../empleados/entities/employee.entity';
import { resolvePeriodAssignment } from '../../empleados/mappers/employee-response.mapper';
import { normalizeCedulaCanonical } from '../../empleados/utils/excel-parser.util';
import {
  InstitutionSettings,
  SalarySourcePolicy,
} from '../entities/institution-settings.entity';
import { SignerCandidateResponseDto } from './signer-candidate-response.dto';

export class InstitutionSettingsResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  institutionName!: string;

  @ApiProperty()
  agreementText!: string;

  @ApiProperty()
  plantelCode!: string;

  @ApiProperty()
  avecCode!: string;

  @ApiProperty()
  rif!: string;

  @ApiProperty()
  address!: string;

  @ApiProperty()
  phone!: string;

  @ApiPropertyOptional({ nullable: true })
  telefax?: string | null;

  @ApiProperty()
  email!: string;

  @ApiProperty()
  city!: string;

  @ApiProperty({ enum: SalarySourcePolicy })
  salarySourcePolicy!: SalarySourcePolicy;

  @ApiProperty()
  foodBenefitDocente!: number;

  @ApiProperty()
  foodBenefitAdministrativo!: number;

  @ApiProperty()
  foodBenefitObrero!: number;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  signer1EmployeeUserId?: string | null;

  @ApiProperty()
  signer1Prefix!: string;

  @ApiPropertyOptional({ type: SignerCandidateResponseDto, nullable: true })
  signer1!: SignerCandidateResponseDto | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  signer2EmployeeUserId?: string | null;

  @ApiProperty()
  signer2Prefix!: string;

  @ApiPropertyOptional({ type: SignerCandidateResponseDto, nullable: true })
  signer2!: SignerCandidateResponseDto | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export function toSignerProjection(
  employee?: Employee | null,
): SignerCandidateResponseDto | null {
  if (!employee?.user || employee.user.isActive === false) return null;
  return {
    userId: employee.userId,
    fullName: employee.user.fullName,
    cedula: normalizeCedulaCanonical(employee.user.cedula || ''),
    position: resolvePeriodAssignment(employee)?.position ?? '',
  };
}

export function toInstitutionSettingsResponse(
  settings: InstitutionSettings,
): InstitutionSettingsResponseDto {
  return {
    id: settings.id,
    institutionName: settings.institutionName,
    agreementText: settings.agreementText,
    plantelCode: settings.plantelCode,
    avecCode: settings.avecCode,
    rif: settings.rif,
    address: settings.address,
    phone: settings.phone,
    telefax: settings.telefax ?? null,
    email: settings.email,
    city: settings.city,
    salarySourcePolicy: settings.salarySourcePolicy,
    foodBenefitDocente: Number(settings.foodBenefitDocente ?? 0),
    foodBenefitAdministrativo: Number(settings.foodBenefitAdministrativo ?? 0),
    foodBenefitObrero: Number(settings.foodBenefitObrero ?? 0),
    signer1EmployeeUserId: settings.signer1EmployeeUserId ?? null,
    signer1Prefix: settings.signer1Prefix ?? '',
    signer1: toSignerProjection(settings.signer1),
    signer2EmployeeUserId: settings.signer2EmployeeUserId ?? null,
    signer2Prefix: settings.signer2Prefix ?? '',
    signer2: toSignerProjection(settings.signer2),
    createdAt: settings.createdAt,
    updatedAt: settings.updatedAt,
  };
}
