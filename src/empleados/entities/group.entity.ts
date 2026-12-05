import { ApiHideProperty } from '@nestjs/swagger';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Employee } from './employee.entity';
import { Schedule } from './schedule.entity';

import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';

@Entity('groups')
export class Group {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  employeeId!: string;

  @ApiHideProperty()
  @ManyToOne(() => Employee, (employee) => employee.groups)
  @JoinColumn({ name: 'employeeId' })
  employee?: Relation<Employee>;

  @Column('uuid', { nullable: true })
  academicPeriodId?: string;

  @ApiHideProperty()
  @ManyToOne(() => AcademicPeriod, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'academicPeriodId' })
  academicPeriod?: Relation<AcademicPeriod>;

  @Column('uuid', { nullable: true })
  scheduleId!: string;

  @ApiHideProperty()
  @ManyToOne(() => Schedule, (schedule) => schedule.groups)
  @JoinColumn({ name: 'scheduleId' })
  schedule?: Relation<Schedule>;

  @Column('varchar', { length: 100 })
  nombre!: string;

  @Column('int')
  cantidadEstudiantes!: number;
}
