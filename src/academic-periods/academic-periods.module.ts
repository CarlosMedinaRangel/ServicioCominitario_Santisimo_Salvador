import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { AcademicPeriodsController } from './academic-periods.controller';
import { AcademicPeriodsRepository } from './academic-periods.repository';
import { AcademicPeriodsService } from './academic-periods.service';
import { AcademicPeriod } from './entities/academic-period.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AcademicPeriod]), AuthModule],
  controllers: [AcademicPeriodsController],
  providers: [AcademicPeriodsRepository, AcademicPeriodsService],
  exports: [AcademicPeriodsRepository, AcademicPeriodsService],
})
export class AcademicPeriodsModule {}
