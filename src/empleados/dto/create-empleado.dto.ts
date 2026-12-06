import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { EmployeeType } from '../entities/employee-period-assignment.entity';

export class CreateEmpleadoDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  @IsUUID()
  userId!: string;

  @ApiPropertyOptional({
    example: '550e8400-e29b-41d4-a716-446655440001',
    description: 'UUID del período académico destino (usa el activo si se omite)',
  })
  @IsOptional()
  @IsUUID()
  academicPeriodId?: string;

  @ApiPropertyOptional({
    enum: EmployeeType,
    default: EmployeeType.DOCENTE,
    description: 'Clasificación estructural del empleado en el período',
  })
  @IsOptional()
  @IsEnum(EmployeeType, {
    message: 'employeeType debe ser DOCENTE, ADMINISTRATIVO u OBRERO',
  })
  employeeType?: EmployeeType;

  @ApiProperty({ example: 'Docente de Biología' })
  @IsString()
  position!: string;

  @ApiProperty({ example: '2024-01-15' })
  @IsString()
  start_date!: string;

  @ApiPropertyOptional({ example: 'Católica' })
  @IsOptional()
  @IsString()
  religion?: string;

  @ApiPropertyOptional({ example: '2020-09-01' })
  @IsOptional()
  @IsString()
  hireDateAvec?: string;

  @ApiPropertyOptional({ example: '2018-09-01' })
  @IsOptional()
  @IsString()
  hireDateOfficial?: string;

  @ApiPropertyOptional({ example: 'LEM' })
  @IsOptional()
  @IsString()
  academicTitleCode?: string;

  @ApiPropertyOptional({ example: 'Especialización' })
  @IsOptional()
  @IsString()
  postgraduateLevel?: string;

  @ApiPropertyOptional({ example: 'DA' })
  @IsOptional()
  @IsString()
  cargoCode?: string;

  @ApiPropertyOptional({ example: 'EIP' })
  @IsOptional()
  @IsString()
  educationLevelCode?: string;

  @ApiPropertyOptional({ example: 'D-IV' })
  @IsOptional()
  @IsString()
  categorySystem?: string;

  @ApiPropertyOptional({ example: 'D-IV' })
  @IsOptional()
  @IsString()
  categorySchool?: string;

  @ApiPropertyOptional({ example: 36.5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  weeklyHours?: number;

  @ApiPropertyOptional({ example: 36.5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  dedicationHours?: number;

  @ApiPropertyOptional({ example: '08:00' })
  @IsOptional()
  @IsString()
  work_time?: string;

  @ApiPropertyOptional({ example: 8 })
  @IsOptional()
  @IsInt()
  @Min(1)
  hours_per_day?: number;

  @ApiPropertyOptional({ example: 'Lunes a Viernes, 8am - 4pm' })
  @IsOptional()
  @IsString()
  work_schedule?: string;
}
