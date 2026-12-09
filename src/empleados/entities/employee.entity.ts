import { ApiHideProperty } from '@nestjs/swagger';
import {
  Column,
  Entity,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { User } from '../../auth/entities/auth.entity';
import { Schedule } from './schedule.entity';
import { Group } from './group.entity';
import { Activity } from './activity.entity';

import { EmployeePeriodAssignment } from './employee-period-assignment.entity';

@Entity('employees')
export class Employee {
  @PrimaryColumn('uuid')
  userId!: string;

  @ApiHideProperty()
  @OneToOne(() => User, (user) => user.employee)
  @JoinColumn({ name: 'userId' })
  user!: Relation<User>;

  @Column('date')
  start_date!: Date;

  @Column({ type: 'varchar', length: 60, nullable: true })
  religion?: string | null;

  @Column({ type: 'date', nullable: true })
  hireDateAvec?: Date | null;

  @Column({ type: 'date', nullable: true })
  hireDateOfficial?: Date | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  academicTitleCode?: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  postgraduateLevel?: string | null;

  @ApiHideProperty()
  @Column({ type: 'text', nullable: true, select: false })
  digitalIdToken?: string | null;

  @OneToMany(
    () => EmployeePeriodAssignment,
    (assignment) => assignment.employee,
  )
  periodAssignments?: EmployeePeriodAssignment[];

  @OneToMany(() => Schedule, (schedule) => schedule.employee)
  schedules?: Schedule[];

  @OneToMany(() => Group, (group) => group.employee)
  groups?: Group[];

  @OneToMany(() => Activity, (activity) => activity.employee)
  activities?: Activity[];
}
