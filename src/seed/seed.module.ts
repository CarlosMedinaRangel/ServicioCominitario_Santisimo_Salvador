import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { SeedService } from './seed.service';
import { SeedController } from './seed.controller';
import { Employee } from '../empleados/entities/employee.entity';
import { EmployeePeriodAssignment } from '../empleados/entities/employee-period-assignment.entity';
import { Schedule } from '../empleados/entities/schedule.entity';
import { Group } from '../empleados/entities/group.entity';
import { Activity } from '../empleados/entities/activity.entity';
import { User } from '../auth/entities/auth.entity';
import { AcademicPeriod } from '../academic-periods/entities/academic-period.entity';
import { DocumentVerification } from '../documents/entities/document-verification.entity';
import { AvecCatalog } from '../avec-catalogs/entities/avec-catalog.entity';
import { InstitutionSettings } from '../institution-settings/entities/institution-settings.entity';

import { AcademicPeriodSeeder } from './seeders/academic-period.seeder';
import { AvecCatalogSeeder } from './seeders/avec-catalog.seeder';
import { InstitutionSettingsSeeder } from './seeders/institution-settings.seeder';
import { UserSeeder } from './seeders/user.seeder';
import { EmployeeSeeder } from './seeders/employee.seeder';
import { ScheduleSeeder } from './seeders/schedule.seeder';
import { ActivitySeeder } from './seeders/activity.seeder';
import { DocumentSeeder } from './seeders/document.seeder';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AcademicPeriod,
      Employee,
      EmployeePeriodAssignment,
      Schedule,
      Group,
      Activity,
      User,
      DocumentVerification,
      AvecCatalog,
      InstitutionSettings,
    ]),
    ConfigModule,
  ],
  controllers: [SeedController],
  providers: [
    SeedService,
    AcademicPeriodSeeder,
    AvecCatalogSeeder,
    InstitutionSettingsSeeder,
    UserSeeder,
    EmployeeSeeder,
    ScheduleSeeder,
    ActivitySeeder,
    DocumentSeeder,
  ],
  exports: [SeedService],
})
export class SeedModule {}
