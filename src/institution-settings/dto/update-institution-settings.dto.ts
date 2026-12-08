import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { SalarySourcePolicy } from '../entities/institution-settings.entity';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateInstitutionSettingsDto {
  @ApiPropertyOptional({ example: 'UNIDAD EDUCATIVA COLEGIO SANTÍSIMO SALVADOR' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'El nombre de la institución no puede estar vacío.' })
  @MaxLength(200)
  institutionName?: string;

  @ApiPropertyOptional({ example: 'CONVENIO MPPE – AVEC' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'El texto del convenio no puede estar vacío.' })
  @MaxLength(150)
  agreementText?: string;

  @ApiPropertyOptional({ example: 'PD01022023' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'El código de plantel es obligatorio.' })
  @MaxLength(50)
  plantelCode?: string;

  @ApiPropertyOptional({ example: '230032' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'El código AVEC es obligatorio.' })
  @MaxLength(50)
  avecCode?: string;

  @ApiPropertyOptional({ example: 'J-09004532-5' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'El RIF es obligatorio.' })
  @MaxLength(40)
  rif?: string;

  @ApiPropertyOptional({
    example:
      'Av. Ferrero Tamayo "Sector Las Mercedes", Pueblo Nuevo, San Cristóbal – Estado Táchira – Venezuela',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'La dirección es obligatoria.' })
  @MaxLength(300)
  address?: string;

  @ApiPropertyOptional({ example: '(0276) 343 58 39' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'El teléfono es obligatorio.' })
  @MaxLength(60)
  phone?: string;

  @ApiPropertyOptional({ example: '(0276) 341 78 43', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Transform(trimString)
  @IsString()
  @MaxLength(60)
  telefax?: string | null;

  @ApiPropertyOptional({ example: 'santisimosalvador@yahoo.es' })
  @IsOptional()
  @Transform(trimString)
  @IsEmail({}, { message: 'El correo institucional no tiene un formato válido.' })
  @MaxLength(150)
  email?: string;

  @ApiPropertyOptional({ example: 'San Cristóbal' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'La ciudad es obligatoria.' })
  @MaxLength(80)
  city?: string;

  @ApiPropertyOptional({
    enum: SalarySourcePolicy,
    example: SalarySourcePolicy.PLANTEL,
  })
  @IsOptional()
  @IsEnum(SalarySourcePolicy, {
    message: 'La política salarial debe ser PLANTEL o SISTEMA.',
  })
  salarySourcePolicy?: SalarySourcePolicy;

  @ApiPropertyOptional({ example: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'El beneficio de alimentación no puede ser negativo.' })
  foodBenefitDocente?: number;

  @ApiPropertyOptional({ example: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'El beneficio de alimentación no puede ser negativo.' })
  foodBenefitAdministrativo?: number;

  @ApiPropertyOptional({ example: 1127 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'El beneficio de alimentación no puede ser negativo.' })
  foodBenefitObrero?: number;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID('4', {
    message: 'El identificador de empleado del firmante 1 debe ser UUID válido.',
  })
  signer1EmployeeUserId?: string | null;

  @ApiPropertyOptional({ example: 'MSc.' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(40)
  signer1Prefix?: string;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID('4', {
    message: 'El identificador de empleado del firmante 2 debe ser UUID válido.',
  })
  signer2EmployeeUserId?: string | null;

  @ApiPropertyOptional({ example: 'MSc. Pbro.' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(40)
  signer2Prefix?: string;
}
