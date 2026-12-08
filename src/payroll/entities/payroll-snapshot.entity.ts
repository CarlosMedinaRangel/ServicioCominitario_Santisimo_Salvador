import { ApiHideProperty, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';
import { Employee } from '../../empleados/entities/employee.entity';
import { EmployeeType } from '../../empleados/entities/employee-period-assignment.entity';
import { PayrollImport } from './payroll-import.entity';

export interface PayrollDiscrepancyItem {
  field: string;
  plantelValue: number;
  systemValue: number;
}

const numericTransformer = {
  to: (value?: number | null) => value ?? 0,
  from: (value?: string | number | null) =>
    value === null || value === undefined ? 0 : Number(value),
};

@Entity('payroll_snapshots')
@Index(
  'UQ_payroll_snapshot_emp_period_staff',
  ['employeeId', 'periodYear', 'periodMonth', 'staffType'],
  { unique: true },
)
export class PayrollSnapshot {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440010',
    description: 'Identificador único del snapshot salarial mensual',
  })
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({ description: 'ID del lote de importación' })
  @Column({ type: 'uuid' })
  importId!: string;

  @ApiHideProperty()
  @ManyToOne(() => PayrollImport, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'importId' })
  payrollImport?: PayrollImport;

  @ApiProperty({ description: 'ID del empleado (userId FK)' })
  @Column({ type: 'uuid' })
  employeeId!: string;

  @ApiHideProperty()
  @ManyToOne(() => Employee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employeeId' })
  employee?: Employee;

  @ApiProperty({ description: 'ID del período escolar' })
  @Column({ type: 'uuid' })
  academicPeriodId!: string;

  @ApiHideProperty()
  @ManyToOne(() => AcademicPeriod, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'academicPeriodId' })
  academicPeriod?: AcademicPeriod;

  @ApiProperty({ example: 2026 })
  @Column({ type: 'int' })
  periodYear!: number;

  @ApiProperty({ example: 11 })
  @Column({ type: 'int' })
  periodMonth!: number;

  @ApiProperty({ enum: EmployeeType })
  @Column({ type: 'enum', enum: EmployeeType })
  staffType!: EmployeeType;

  @ApiPropertyOptional({ nullable: true, example: 'MA' })
  @Column({ type: 'varchar', length: 30, nullable: true })
  cargoCodeAtPeriod?: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'EDP' })
  @Column({ type: 'varchar', length: 30, nullable: true })
  educationLevelAtPeriod?: string | null;

  // ── Columnas monetarias y de discrepancia protegidas ({ select: false }) ──

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  sueldoClasificacion!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  sueldoSistema!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  sueldoPlantel!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaAntiguedad!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaAntiguedadSistema!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaEjercicioDocente!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaEjercicioDocenteSistema!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaGeografica!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaGeograficaSistema!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaCompensacionAcademica!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaCompensacionAcademicaSistema!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaPorHijo!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaPorHijoSistema!: number;

  @ApiHideProperty()
  @Column({ type: 'int', default: 0, select: false })
  childrenCount!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaAsistencial!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaCompensatoria!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaEducacionEspecial!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaEducacionTecnica!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaJerarquica!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  primaNocturno!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  deductionSso!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  deductionRpe!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  deductionFaov!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  grossTotalSchool!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  grossTotalSystem!: number;

  @ApiHideProperty()
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, select: false, transformer: numericTransformer })
  netTotalSchool!: number;

  @ApiHideProperty()
  @Column({ type: 'boolean', default: false, select: false })
  hasSystemDiscrepancy!: boolean;

  @ApiHideProperty()
  @Column({ type: 'jsonb', nullable: true, select: false })
  discrepancyDetails?: PayrollDiscrepancyItem[] | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
