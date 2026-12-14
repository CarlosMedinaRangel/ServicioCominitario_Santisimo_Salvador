import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EmployeeType } from '../../empleados/entities/employee-period-assignment.entity';

export class PayrollImportResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 2026 })
  periodYear!: number;

  @ApiProperty({ example: 11 })
  periodMonth!: number;

  @ApiProperty()
  academicPeriodId!: string;

  @ApiPropertyOptional({ nullable: true })
  academicPeriodLabel?: string | null;

  @ApiProperty({ enum: EmployeeType })
  staffType!: EmployeeType;

  @ApiProperty({ example: 'nomina-dd-centro-2026-11-23.xls' })
  filename!: string;

  @ApiProperty({ example: 79 })
  totalRowsProcessed!: number;

  @ApiProperty({ example: 2 })
  skippedVacancies!: number;

  @ApiProperty({ type: [String] })
  newCodesDetected!: string[];

  @ApiProperty()
  uploadedByUserId!: string;

  @ApiProperty()
  createdAt!: Date;
}

export class PayrollSnapshotResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  importId!: string;

  @ApiProperty()
  employeeId!: string;

  @ApiProperty()
  academicPeriodId!: string;

  @ApiPropertyOptional({ nullable: true })
  academicPeriodLabel?: string | null;

  @ApiProperty({ example: 2026 })
  periodYear!: number;

  @ApiProperty({ example: 11 })
  periodMonth!: number;

  @ApiProperty({ enum: EmployeeType })
  staffType!: EmployeeType;

  @ApiPropertyOptional({ nullable: true })
  cargoCodeAtPeriod!: string | null;

  @ApiPropertyOptional({ nullable: true })
  educationLevelAtPeriod!: string | null;

  @ApiProperty()
  sueldoClasificacion!: number;

  @ApiProperty()
  sueldoSistema!: number;

  @ApiProperty()
  primaAntiguedadSistema!: number;

  @ApiProperty()
  primaEjercicioDocenteSistema!: number;

  @ApiProperty()
  primaGeograficaSistema!: number;

  @ApiProperty()
  primaCompensacionAcademicaSistema!: number;

  @ApiProperty()
  primaPorHijoSistema!: number;

  @ApiProperty()
  childrenCount!: number;

  @ApiProperty()
  primaAsistencial!: number;

  @ApiProperty()
  primaCompensatoria!: number;

  @ApiProperty()
  primaEducacionEspecial!: number;

  @ApiProperty()
  primaEducacionTecnica!: number;

  @ApiProperty()
  primaJerarquica!: number;

  @ApiProperty()
  primaNocturno!: number;

  @ApiProperty()
  deductionSso!: number;

  @ApiProperty()
  deductionRpe!: number;

  @ApiProperty()
  deductionFaov!: number;

  @ApiProperty()
  grossTotalSystem!: number;

  @ApiProperty()
  netTotalSystem!: number;

  @ApiProperty()
  createdAt!: Date;
}
