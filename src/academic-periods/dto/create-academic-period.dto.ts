import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateAcademicPeriodDto {
  @ApiProperty({
    example: 'Septiembre 2026 - Julio 2027',
    description: 'Etiqueta del período escolar (ej: "Septiembre 2026 - Julio 2027")',
  })
  @IsString()
  @IsNotEmpty({ message: 'La etiqueta del período académico es obligatoria.' })
  @MaxLength(100)
  label!: string;

  @ApiProperty({
    example: '2026-09-01',
    description: 'Fecha de inicio en formato ISO (YYYY-MM-DD)',
  })
  @IsDateString({}, { message: 'startDate debe ser una fecha ISO válida.' })
  startDate!: string;

  @ApiProperty({
    example: '2027-07-31',
    description: 'Fecha de fin en formato ISO (YYYY-MM-DD)',
  })
  @IsDateString({}, { message: 'endDate debe ser una fecha ISO válida.' })
  endDate!: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Marcar como período escolar activo al crearlo',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
