import { ApiHideProperty, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BeforeInsert,
  BeforeUpdate,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EmployeeType } from '../../empleados/entities/employee-period-assignment.entity';

export enum AvecCatalogType {
  CARGO = 'CARGO',
  NIVEL_EDUCATIVO = 'NIVEL_EDUCATIVO',
  TITULO = 'TITULO',
}

@Entity('avec_catalogs')
@Index('UQ_avec_catalog_type_code_scope', ['catalogType', 'code', 'scopeKey'], {
  unique: true,
})
export class AvecCatalog {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Identificador único de la entrada de catálogo AVEC',
  })
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({
    enum: AvecCatalogType,
    example: AvecCatalogType.CARGO,
    description: 'Categoría del diccionario AVEC (CARGO, NIVEL_EDUCATIVO, TITULO)',
  })
  @Column({
    type: 'enum',
    enum: AvecCatalogType,
  })
  catalogType!: AvecCatalogType;

  @ApiProperty({
    example: 'DOC',
    description: 'Código abreviado oficial reportado por nómina AVEC',
  })
  @Column({ type: 'varchar', length: 30 })
  code!: string;

  @ApiPropertyOptional({
    enum: EmployeeType,
    nullable: true,
    example: EmployeeType.DOCENTE,
    description: 'Alcance opcional por tipo de personal (null = alcance global)',
  })
  @Column({
    type: 'enum',
    enum: EmployeeType,
    nullable: true,
  })
  staffTypeScope?: EmployeeType | null;

  @ApiHideProperty()
  @Column({
    type: 'varchar',
    length: 30,
    select: false,
  })
  scopeKey!: string;

  @ApiProperty({
    example: 'Director',
    description: 'Etiqueta completa en género masculino o neutro',
  })
  @Column({ type: 'varchar', length: 180 })
  labelMale!: string;

  @ApiProperty({
    example: 'Directora',
    description: 'Etiqueta completa en género femenino',
  })
  @Column({ type: 'varchar', length: 180 })
  labelFemale!: string;

  @ApiProperty({
    example: true,
    description: 'Indica si el código y sus etiquetas fueron verificados por Administración',
    default: false,
  })
  @Column({ type: 'boolean', default: false })
  isVerified!: boolean;

  @ApiProperty({ description: 'Fecha de creación' })
  @CreateDateColumn()
  createdAt!: Date;

  @ApiProperty({ description: 'Fecha de última actualización' })
  @UpdateDateColumn()
  updatedAt!: Date;

  @BeforeInsert()
  @BeforeUpdate()
  normalizeCatalogFields() {
    this.code = (this.code ?? '').trim().toUpperCase();
    this.labelMale = (this.labelMale ?? '').trim();
    this.labelFemale = (this.labelFemale ?? '').trim();
    this.scopeKey = this.staffTypeScope ?? 'GLOBAL';
  }
}
