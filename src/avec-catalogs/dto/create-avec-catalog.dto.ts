import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { EmployeeType } from '../../empleados/entities/employee-period-assignment.entity';
import { AvecCatalogType } from '../entities/avec-catalog.entity';

export class CreateAvecCatalogDto {
  @ApiProperty({
    enum: AvecCatalogType,
    example: AvecCatalogType.CARGO,
    description: 'Tipo de catálogo AVEC',
  })
  @IsEnum(AvecCatalogType, {
    message: 'catalogType debe ser CARGO, NIVEL_EDUCATIVO o TITULO.',
  })
  catalogType!: AvecCatalogType;

  @ApiProperty({
    example: 'DOC',
    description: 'Código abreviado oficial (se normaliza a mayúsculas)',
  })
  @IsString()
  @IsNotEmpty({ message: 'El código del catálogo es obligatorio.' })
  @MaxLength(30)
  code!: string;

  @ApiPropertyOptional({
    enum: EmployeeType,
    nullable: true,
    example: EmployeeType.DOCENTE,
    description: 'Alcance opcional por tipo de personal (null/omitido = global)',
  })
  @IsOptional()
  @IsEnum(EmployeeType, {
    message: 'staffTypeScope debe ser DOCENTE, ADMINISTRATIVO u OBRERO.',
  })
  staffTypeScope?: EmployeeType | null;

  @ApiProperty({
    example: 'Docente de Aula',
    description: 'Descripción en género masculino o neutro',
  })
  @IsString()
  @IsNotEmpty({ message: 'La etiqueta masculina/neutra es obligatoria.' })
  @MaxLength(180)
  labelMale!: string;

  @ApiProperty({
    example: 'Docente de Aula',
    description: 'Descripción en género femenino',
  })
  @IsString()
  @IsNotEmpty({ message: 'La etiqueta femenina es obligatoria.' })
  @MaxLength(180)
  labelFemale!: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Marca si el código ha sido verificado con RR.HH. / AVEC',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;
}
