import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { EmployeeType } from '../../empleados/entities/employee-period-assignment.entity';
import { CreateAvecCatalogDto } from './create-avec-catalog.dto';

export class UpdateAvecCatalogDto extends PartialType(
  OmitType(CreateAvecCatalogDto, ['catalogType', 'code'] as const),
) {
  @ApiPropertyOptional({
    enum: EmployeeType,
    nullable: true,
    description: 'Actualizar alcance por tipo de personal (null = global)',
  })
  @IsOptional()
  @IsEnum(EmployeeType, {
    message: 'staffTypeScope debe ser DOCENTE, ADMINISTRATIVO u OBRERO.',
  })
  override staffTypeScope?: EmployeeType | null;

  @ApiPropertyOptional({
    example: 'Psicólogo Escolar',
    description: 'Actualizar etiqueta masculina/neutra',
  })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  override labelMale?: string;

  @ApiPropertyOptional({
    example: 'Psicóloga Escolar',
    description: 'Actualizar etiqueta femenina',
  })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  override labelFemale?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Confirmar/verificar código tras revisión administrativa',
  })
  @IsOptional()
  @IsBoolean()
  override isVerified?: boolean;
}
