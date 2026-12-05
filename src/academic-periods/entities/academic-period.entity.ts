import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('academic_periods')
export class AcademicPeriod {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'ID único del período académico (UUID)',
  })
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({
    example: 'Septiembre 2026 - Julio 2027',
    description: 'Etiqueta canónica del año escolar ("Mes Año - Mes Año")',
    uniqueItems: true,
  })
  @Column('varchar', { length: 100, unique: true })
  label!: string;

  @ApiProperty({
    example: '2026-09-01',
    description: 'Fecha de inicio del período académico',
  })
  @Column('date')
  startDate!: Date;

  @ApiProperty({
    example: '2027-07-31',
    description: 'Fecha de cierre del período académico',
  })
  @Column('date')
  endDate!: Date;

  @ApiProperty({
    example: true,
    description: 'Indica si este es el año escolar activo vigente',
    default: false,
  })
  @Column('boolean', { default: false })
  isActive!: boolean;

  @ApiProperty({ description: 'Fecha de creación del registro' })
  @CreateDateColumn()
  createdAt!: Date;

  @ApiProperty({ description: 'Fecha de última actualización' })
  @UpdateDateColumn()
  updatedAt!: Date;
}
