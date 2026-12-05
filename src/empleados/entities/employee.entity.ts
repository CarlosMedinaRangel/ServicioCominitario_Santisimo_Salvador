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
