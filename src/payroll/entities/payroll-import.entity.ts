import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';
import { User } from '../../auth/entities/auth.entity';
import { EmployeeType } from '../../empleados/entities/employee-period-assignment.entity';

@Entity('payroll_imports')
export class PayrollImport {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Identificador único del lote de nómina importado',
  })
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({ example: 2026, description: 'Año del período de nómina' })
  @Column({ type: 'int' })
  periodYear!: number;

  @ApiProperty({ example: 11, description: 'Mes del período de nómina (1-12)' })
  @Column({ type: 'int' })
  periodMonth!: number;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440001',
    description: 'ID del período escolar asociado',
  })
  @Column({ type: 'uuid' })
  academicPeriodId!: string;

  @ApiHideProperty()
  @ManyToOne(() => AcademicPeriod, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'academicPeriodId' })
  academicPeriod?: AcademicPeriod;

  @ApiProperty({
    enum: EmployeeType,
    example: EmployeeType.DOCENTE,
    description: 'Tipo de personal del lote importado',
  })
  @Column({ type: 'enum', enum: EmployeeType })
  staffType!: EmployeeType;

  @ApiProperty({
    example: 'nomina-dd-centro-2026-11-23.xls',
    description: 'Nombre original del archivo importado',
  })
  @Column({ type: 'varchar', length: 255 })
  filename!: string;

  @ApiProperty({ example: 79, description: 'Cantidad de filas de personal procesadas' })
  @Column({ type: 'int', default: 0 })
  totalRowsProcessed!: number;

  @ApiProperty({ example: 2, description: 'Cantidad de vacantes (V-0 / VACANTE) omitidas' })
  @Column({ type: 'int', default: 0 })
  skippedVacancies!: number;

  @ApiProperty({ example: 11, description: 'Cantidad de filas con discrepancias Plantel vs. SISTEMA' })
  @Column({ type: 'int', default: 0 })
  discrepancyWarningsCount!: number;

  @ApiProperty({
    type: [String],
    example: ['CARGO:PSI'],
    description: 'Códigos nuevos auto-descubiertos en avec_catalogs durante la carga',
  })
  @Column({ type: 'jsonb', default: () => "'[]'" })
  newCodesDetected!: string[];

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440002',
    description: 'ID del usuario administrador que ejecutó la importación',
  })
  @Column({ type: 'uuid' })
  uploadedByUserId!: string;

  @ApiHideProperty()
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploadedByUserId' })
  uploadedByUser?: User;

  @ApiProperty({ description: 'Fecha y hora de la importación' })
  @CreateDateColumn()
  createdAt!: Date;
}
