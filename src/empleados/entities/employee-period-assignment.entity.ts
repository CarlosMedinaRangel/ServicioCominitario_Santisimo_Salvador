import { ApiHideProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';
import { Employee } from './employee.entity';

const decimalTransformer = {
  to: (value?: number | null) => value ?? null,
  from: (value?: string | number | null) =>
    value === null || value === undefined ? null : Number(value),
};

export enum EmployeeType {
  DOCENTE = 'DOCENTE',
  ADMINISTRATIVO = 'ADMINISTRATIVO',
  OBRERO = 'OBRERO',
}

@Entity('employee_period_assignments')
@Unique(['employeeId', 'academicPeriodId'])
export class EmployeePeriodAssignment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  employeeId!: string;

  @Column('uuid')
  academicPeriodId!: string;

  @ApiHideProperty()
  @ManyToOne(() => Employee, (employee) => employee.periodAssignments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'employeeId', referencedColumnName: 'userId' })
  employee?: Relation<Employee>;

  @ManyToOne(() => AcademicPeriod, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'academicPeriodId' })
  academicPeriod?: Relation<AcademicPeriod>;

  @Column({
    type: 'enum',
    enum: EmployeeType,
    default: EmployeeType.DOCENTE,
  })
  employeeType!: EmployeeType;

  @Column('varchar', { length: 100 })
  position!: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  cargoCode?: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  educationLevelCode?: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  categorySystem?: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  categorySchool?: string | null;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: decimalTransformer,
  })
  weeklyHours?: number | null;

  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: decimalTransformer,
  })
  dedicationHours?: number | null;

  @Column('time', { nullable: true })
  work_time?: string | null;

  @Column('int', { nullable: true })
  hours_per_day?: number | null;

  @Column('varchar', { length: 100, nullable: true })
  work_schedule?: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
