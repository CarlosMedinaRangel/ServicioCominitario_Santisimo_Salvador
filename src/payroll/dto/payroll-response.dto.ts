import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EmployeeType } from '../../empleados/entities/employee-period-assignment.entity';

export class PayrollDiscrepancyItemDto {
  @ApiProperty({ example: 'Sueldo' })
  field!: string;

  @ApiProperty({ example: 342.43 })
  plantelValue!: number;

  @ApiProperty({ example: 342.43 })
  systemValue!: number;
}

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

  @ApiProperty({ example: 11 })
  discrepancyWarningsCount!: number;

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
  sueldoPlantel!: number;

  @ApiProperty()
  primaAntiguedad!: number;

  @ApiProperty()
  primaEjercicioDocente!: number;

  @ApiProperty()
  primaGeografica!: number;

  @ApiProperty()
  primaCompensacionAcademica!: number;

  @ApiProperty()
  primaPorHijo!: number;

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
  grossTotalSchool!: number;

  @ApiProperty()
  grossTotalSystem!: number;

  @ApiProperty()
  netTotalSchool!: number;

  @ApiProperty()
  hasSystemDiscrepancy!: boolean;

  @ApiPropertyOptional({ type: [PayrollDiscrepancyItemDto], nullable: true })
  discrepancyDetails!: PayrollDiscrepancyItemDto[] | null;

  @ApiProperty()
  createdAt!: Date;
}
