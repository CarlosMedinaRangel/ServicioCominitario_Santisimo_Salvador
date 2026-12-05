import { ApiHideProperty } from '@nestjs/swagger';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Employee } from './employee.entity';
import { Group } from './group.entity';

import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';

@Entity('schedules')
export class Schedule {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  employeeId!: string;

  @ApiHideProperty()
  @ManyToOne(() => Employee, (employee) => employee.schedules)
  @JoinColumn({ name: 'employeeId' })
  employee?: Relation<Employee>;

  @Column('uuid', { nullable: true })
  academicPeriodId?: string;

  @ApiHideProperty()
  @ManyToOne(() => AcademicPeriod, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'academicPeriodId' })
  academicPeriod?: Relation<AcademicPeriod>;

  @OneToMany(() => Group, (group) => group.schedule)
  groups?: Relation<Group>[];

  @Column('varchar', { length: 200 })
  nombre!: string;

  @Column('varchar', { length: 100 })
  aula!: string;

  @Column('time')
  horaInicio!: string;

  @Column('time')
  horaFin!: string;

  @Column('simple-json', { nullable: true })
  dias!: string[];

  @Column('varchar', { length: 50 })
  icono!: string;

  @Column('boolean', { default: true })
  activa!: boolean;
}
