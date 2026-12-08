import { ApiHideProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { Employee } from '../../empleados/entities/employee.entity';

export enum SalarySourcePolicy {
  PLANTEL = 'PLANTEL',
  SISTEMA = 'SISTEMA',
}

const decimalTransformer = {
  to: (value?: number | null) => value ?? 0,
  from: (value?: string | number | null) =>
    value === null || value === undefined ? 0 : Number(value),
};

@Entity('institution_settings')
export class InstitutionSettings {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiHideProperty()
  @Column('text', { unique: true, default: 'PRIMARY', select: false })
  singletonKey!: string;

  @Column('text')
  institutionName!: string;

  @Column('text')
  agreementText!: string;

  @Column('text')
  plantelCode!: string;

  @Column('text')
  avecCode!: string;

  @Column('text')
  rif!: string;

  @Column('text')
  address!: string;

  @Column('text')
  phone!: string;

  @Column('text', { nullable: true })
  telefax?: string | null;

  @Column('text')
  email!: string;

  @Column('text')
  city!: string;

  @Column({
    type: 'enum',
    enum: SalarySourcePolicy,
    default: SalarySourcePolicy.PLANTEL,
  })
  salarySourcePolicy!: SalarySourcePolicy;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 1000,
    transformer: decimalTransformer,
  })
  foodBenefitDocente!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 1000,
    transformer: decimalTransformer,
  })
  foodBenefitAdministrativo!: number;

  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 1127,
    transformer: decimalTransformer,
  })
  foodBenefitObrero!: number;

  @Column('uuid', { nullable: true })
  signer1EmployeeUserId?: string | null;

  @ApiHideProperty()
  @ManyToOne(() => Employee, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'signer1EmployeeUserId', referencedColumnName: 'userId' })
  signer1?: Relation<Employee> | null;

  @Column('text', { default: '' })
  signer1Prefix!: string;

  @Column('uuid', { nullable: true })
  signer2EmployeeUserId?: string | null;

  @ApiHideProperty()
  @ManyToOne(() => Employee, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'signer2EmployeeUserId', referencedColumnName: 'userId' })
  signer2?: Relation<Employee> | null;

  @Column('text', { default: '' })
  signer2Prefix!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
