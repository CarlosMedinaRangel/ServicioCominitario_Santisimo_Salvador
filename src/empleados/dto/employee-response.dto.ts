import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';
import { SafeUserResponseDto } from '../../auth/dto/user-response.dto';
import { Activity } from '../entities/activity.entity';
import {
  EmployeePeriodAssignment,
  EmployeeType,
} from '../entities/employee-period-assignment.entity';
import { Group } from '../entities/group.entity';
import { Schedule } from '../entities/schedule.entity';

export class EmployeeResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  userId!: string;

  @ApiProperty({ example: '2020-01-15T00:00:00.000Z' })
  start_date!: Date;

  @ApiProperty({ enum: EmployeeType, example: EmployeeType.DOCENTE })
  employeeType!: EmployeeType;

  @ApiProperty({ example: 'Docente Titular' })
  position!: string;

  @ApiProperty({ example: '08:00:00' })
  work_time!: string;

  @ApiProperty({ example: 8 })
  hours_per_day!: number;

  @ApiProperty({ example: 'Lunes a Viernes, 8am - 4pm' })
  work_schedule!: string;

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

  @ApiPropertyOptional({ type: () => [Schedule] })
  schedules?: Schedule[];

  @ApiPropertyOptional({ type: () => [Group] })
  groups?: Group[];

  @ApiPropertyOptional({ type: () => [Activity] })
  activities?: Activity[];

  @ApiPropertyOptional({
    example: 'SS-EDID:v1:...',
    description: 'Token cifrado para el Carnet Digital (incluido en detalle)',
  })
  digitalIdToken?: string;
}
