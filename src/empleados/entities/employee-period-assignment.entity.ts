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

  @Column('time')
  work_time!: string;

  @Column('int')
  hours_per_day!: number;

  @Column('varchar', { length: 100 })
  work_schedule!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
