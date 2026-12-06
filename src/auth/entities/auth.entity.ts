import { ApiHideProperty } from '@nestjs/swagger';
import {
  BeforeInsert,
  BeforeUpdate,
  Column,
  Entity,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Employee } from '../../empleados/entities/employee.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('text', { unique: true })
  email!: string;

  @ApiHideProperty()
  @Column('text', { select: false })
  password!: string;

  @Column('text')
  fullName!: string;

  @Column('text', { unique: true, nullable: true })
  cedula?: string;

  @Column('text', { nullable: true })
  telefono?: string;

  @Column('text', { unique: true, nullable: true })
  imagen?: string | null;

  @ApiHideProperty()
  @Column('text', { nullable: true, select: false })
  publicId?: string | null;

  @Column('boolean', { default: true })
  isActive!: boolean;

  @Column('text', { array: true, default: ['user'] })
  roles!: string[];

  @ApiHideProperty()
  @Column({ type: 'int', default: 0, select: false })
  failedLoginAttempts!: number;

  @ApiHideProperty()
  @Column({ type: 'timestamp', nullable: true, select: false })
  lockedUntil?: Date | null;

  @ApiHideProperty()
  @Column({ type: 'timestamp', nullable: true, select: false })
  lastFailedAttemptAt?: Date | null;

  @ApiHideProperty()
  @Column({ type: 'int', default: 1, select: false })
  tokenVersion!: number;

  @Column({ type: 'varchar', length: 1, nullable: true })
  sexo?: 'M' | 'F' | null;

  @ApiHideProperty()
  @OneToOne(() => Employee, (employee) => employee.user)
  employee?: Relation<Employee>;

  @BeforeInsert()
  checkFilesBeforeInsert() {
    this.email = this.email.toLowerCase().trim();
    if (this.cedula) {
      this.cedula = this.cedula.replace(/\./g, '').toUpperCase();
      if (!this.cedula.startsWith('V') && !this.cedula.startsWith('E')) {
        this.cedula = 'V' + this.cedula;
      }
    }
  }

  @BeforeUpdate()
  checkFilesBeforeUpdate() {
    this.checkFilesBeforeInsert();
  }
}
