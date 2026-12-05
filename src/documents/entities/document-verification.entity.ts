import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
  type Relation,
} from 'typeorm';
import { ApiHideProperty } from '@nestjs/swagger';
import { User } from '../../auth/entities/auth.entity';

export enum DocumentType {
  CONSTANCIA_TRABAJO = 'CONSTANCIA_TRABAJO',
  RECIBO_PAGO = 'RECIBO_PAGO',
  CONSTANCIA_ESTUDIO = 'CONSTANCIA_ESTUDIO',
  NOTAS_CERTIFICADAS = 'NOTAS_CERTIFICADAS',
  SOLVENCIA_ADMINISTRATIVA = 'SOLVENCIA_ADMINISTRATIVA',
  OTRO = 'OTRO',
}

export enum RecipientType {
  EMPLOYEE = 'EMPLOYEE',
  STUDENT = 'STUDENT',
  REPRESENTATIVE = 'REPRESENTATIVE',
}

export enum DocumentStatus {
  VALID = 'VALID',
  REVOKED = 'REVOKED',
}

@Entity('document_verifications')
export class DocumentVerification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'enum',
    enum: DocumentType,
    default: DocumentType.CONSTANCIA_TRABAJO,
  })
  documentType: DocumentType;

  @Column({
    type: 'enum',
    enum: RecipientType,
    default: RecipientType.EMPLOYEE,
  })
  recipientType: RecipientType;

  @Column({ type: 'uuid', nullable: true })
  @Index()
  recipientId?: string;

  @ApiHideProperty()
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'recipientId' })
  recipientUser?: Relation<User>;

  @Column({ type: 'varchar', length: 50 })
  @Index()
  recipientIdentifier: string;

  @Column({ type: 'varchar', length: 255 })
  recipientName: string;

  @Column({ type: 'uuid', nullable: true })
  issuedByUserId?: string;

  @ApiHideProperty()
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'issuedByUserId' })
  issuedByUser?: Relation<User>;

  @Column({ type: 'varchar', length: 255 })
  issuedByName: string;

  @Column({
    type: 'enum',
    enum: DocumentStatus,
    default: DocumentStatus.VALID,
  })
  status: DocumentStatus;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, any>;

  @ApiHideProperty()
  @Column({ type: 'text', unique: true, select: false })
  verificationCode: string;

  @CreateDateColumn()
  issuedAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
