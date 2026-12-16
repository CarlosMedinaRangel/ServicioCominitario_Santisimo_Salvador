import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { EmployeeType } from '../entities/employee-period-assignment.entity';

const emptyStringToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class CreateCompleteEmployeeDto {
  @ApiProperty({ example: 'juan.perez@santisimo.edu.ve' })
  @IsString()
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'ClaveSegura1' })
  @IsString()
  @MinLength(6)
  @MaxLength(50)
  @Matches(/^((?!\.)(?=.*\d)|(?=.*\W+))(?=.*[A-Z])(?=.*[a-z]).*$/, {
    message:
      'La contraseña debe tener al menos una mayúscula, una minúscula y un número o carácter especial (sin iniciar con punto)',
  })
  password!: string;

  @ApiProperty({ example: 'Juan Pérez' })
  @IsString()
  @MinLength(1)
  fullName!: string;

  @ApiProperty({ example: 'V-12345678' })
  @IsString()
  @Matches(/^[VEve]-\d{5,12}$/, {
    message: 'La cédula debe tener el formato V-12345678 o E-12345678',
  })
  cedula!: string;

  @ApiProperty({ example: '04141234567' })
  @IsString()
  @IsNotEmpty({ message: 'El teléfono es obligatorio' })
  telefono!: string;

  @ApiPropertyOptional({ enum: ['M', 'F'], example: 'M' })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsEnum(['M', 'F'], { message: 'El sexo debe ser M o F' })
  sexo?: 'M' | 'F';

  @ApiPropertyOptional({
    example: '550e8400-e29b-41d4-a716-446655440001',
    description: 'UUID del período académico destino (usa el activo si se omite)',
  })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsUUID()
  academicPeriodId?: string;

  @ApiPropertyOptional({
    enum: EmployeeType,
    default: EmployeeType.DOCENTE,
  })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsEnum(EmployeeType, {
    message: 'employeeType debe ser DOCENTE, ADMINISTRATIVO u OBRERO',
  })
  employeeType?: EmployeeType;

  @ApiProperty({ example: 'Docente de Biología' })
  @IsString()
  @IsNotEmpty({ message: 'El cargo es obligatorio' })
  position!: string;

  @ApiProperty({ example: '2024-01-15' })
  @IsString()
  @IsNotEmpty({ message: 'La fecha de ingreso es obligatoria' })
  hireDate!: string;

  @ApiPropertyOptional({ example: 'Seglar' })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  religion?: string;

  @ApiPropertyOptional({ example: '2020-09-01' })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  hireDateAvec?: string;

  @ApiPropertyOptional({ example: 'LEM' })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  academicTitleCode?: string;

  @ApiPropertyOptional({ example: 'Especialización' })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  postgraduateLevel?: string;

  @ApiPropertyOptional({ example: 'DA' })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  cargoCode?: string;

  @ApiPropertyOptional({ example: 'EIP' })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  educationLevelCode?: string;

  @ApiPropertyOptional({ example: 'D-IV' })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  categorySystem?: string;

  @ApiPropertyOptional({ example: 36.5 })
  @Transform(emptyStringToUndefined)
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  @Min(0)
  weeklyHours?: number;

  @ApiPropertyOptional({ example: '08:00' })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  work_time?: string;

  @ApiPropertyOptional({ example: 8 })
  @Transform(emptyStringToUndefined)
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  hours_per_day?: number;

  @ApiPropertyOptional({ example: 'Lunes a Viernes, 8am - 4pm' })
  @Transform(emptyStringToUndefined)
  @IsOptional()
  @IsString()
  work_schedule?: string;
}
