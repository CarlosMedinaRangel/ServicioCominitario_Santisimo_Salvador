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

@Entity('activities')
export class Activity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  employeeId!: string;

  @ApiHideProperty()
  @ManyToOne(() => Employee, (employee) => employee.activities)
  @JoinColumn({ name: 'employeeId' })
  employee?: Relation<Employee>;

  @Column('varchar', { length: 200 })
  tipo!: string;

  @Column('varchar', { length: 200 })
  descripcion!: string;

  @Column('varchar', { length: 200 })
  detalle!: string;

  @Column('timestamp')
  timestamp!: Date;

  @Column('boolean', { default: false })
  destacada!: boolean;
}
