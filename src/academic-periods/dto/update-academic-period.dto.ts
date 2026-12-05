import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateAcademicPeriodDto } from './create-academic-period.dto';

export class UpdateAcademicPeriodDto extends PartialType(
  OmitType(CreateAcademicPeriodDto, ['isActive'] as const),
) {}
