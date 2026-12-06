import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';
import { SafeUserResponseDto } from '../../auth/dto/user-response.dto';
import { Activity } from '../entities/activity.entity';
import {
  EmployeePeriodAssignment,
  EmployeeType,
} from '../entities/employee-period-assignment.entity';

export class EmployeeResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  userId!: string;

  @ApiProperty({ example: '2020-01-15T00:00:00.000Z' })
  start_date!: Date;

  @ApiPropertyOptional({ example: 'Católica', nullable: true })
  religion?: string | null;

  @ApiPropertyOptional({ example: '2020-09-01', nullable: true })
  hireDateAvec?: Date | null;

  @ApiPropertyOptional({ example: '2018-09-01', nullable: true })
  hireDateOfficial?: Date | null;

  @ApiPropertyOptional({ example: 'LEM', nullable: true })
  academicTitleCode?: string | null;

  @ApiPropertyOptional({ example: 'Especialización', nullable: true })
  postgraduateLevel?: string | null;

  @ApiProperty({ enum: EmployeeType, example: EmployeeType.DOCENTE })
  employeeType!: EmployeeType;

  @ApiProperty({ example: 'Docente Titular' })
  position!: string;

  @ApiPropertyOptional({ example: 'DA', nullable: true })
  cargoCode?: string | null;

  @ApiPropertyOptional({ example: 'EIP', nullable: true })
  educationLevelCode?: string | null;

  @ApiPropertyOptional({ example: 'D-IV', nullable: true })
  categorySystem?: string | null;

  @ApiPropertyOptional({ example: 'D-IV', nullable: true })
  categorySchool?: string | null;

  @ApiPropertyOptional({ example: 36.5, nullable: true })
  weeklyHours?: number | null;

  @ApiPropertyOptional({ example: 36.5, nullable: true })
  dedicationHours?: number | null;

  @ApiPropertyOptional({ example: '08:00:00', nullable: true })
  work_time?: string | null;

  @ApiPropertyOptional({ example: 8, nullable: true })
  hours_per_day?: number | null;

  @ApiPropertyOptional({ example: 'Lunes a Viernes, 8am - 4pm', nullable: true })
  work_schedule?: string | null;

  @ApiPropertyOptional({
    example: '550e8400-e29b-41d4-a716-446655440001',
    nullable: true,
  })
  academicPeriodId!: string | null;

  @ApiPropertyOptional({ type: () => AcademicPeriod, nullable: true })
  academicPeriod!: AcademicPeriod | null;

  @ApiPropertyOptional({ type: () => [EmployeePeriodAssignment] })
  periodAssignments?: EmployeePeriodAssignment[];

  @ApiPropertyOptional({ type: () => SafeUserResponseDto })
  user?: SafeUserResponseDto;

  @ApiPropertyOptional({ type: () => [Activity] })
  activities?: Activity[];

  @ApiPropertyOptional({
    example: 'SS-EDID:v1:...',
    description: 'Token cifrado para el Carnet Digital (incluido en detalle)',
  })
  digitalIdToken?: string;
}
