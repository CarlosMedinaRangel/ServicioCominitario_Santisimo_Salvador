import { Module, forwardRef } from '@nestjs/common';
import { EmpleadosService } from './services/empleados.service';
import { ConstanciaService } from './services/constancia.service';
import { ExcelUploadService } from './services/excel-upload.service';
import { EmpleadosController } from './empleados.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Employee } from './entities/employee.entity';
import { EmployeePeriodAssignment } from './entities/employee-period-assignment.entity';
import { Schedule } from './entities/schedule.entity';
import { Group } from './entities/group.entity';
import { Activity } from './entities/activity.entity';
import { PrinterModule } from 'src/printer/printer.module';
import { User } from 'src/auth/entities/auth.entity';
import { AcademicPeriod } from 'src/academic-periods/entities/academic-period.entity';
import { AcademicPeriodsModule } from 'src/academic-periods/academic-periods.module';
import { CloudinaryModule } from 'src/cloudinary/cloudinary.module';
import { DocumentsModule } from 'src/documents/documents.module';
import { ActivityService } from './activity-service/activity-service.service';
import { EmployeeRepository } from './repositories/employee.repository';
import { EmployeePeriodAssignmentRepository } from './repositories/employee-period-assignment.repository';
import { EmployeeUpsertService } from './services/employee-upsert.service';
import { InstitutionSettingsModule } from 'src/institution-settings/institution-settings.module';
import { AvecCatalogsModule } from 'src/avec-catalogs/avec-catalogs.module';
import { PayrollModule } from 'src/payroll/payroll.module';

@Module({
  controllers: [EmpleadosController],
  providers: [
    EmpleadosService,
    ConstanciaService,
    ExcelUploadService,
    ActivityService,
    EmployeeRepository,
    EmployeePeriodAssignmentRepository,
    EmployeeUpsertService,
  ],
  imports: [
    TypeOrmModule.forFeature([
      Employee,
      EmployeePeriodAssignment,
      Schedule,
      Group,
      Activity,
      User,
      AcademicPeriod,
    ]),
    forwardRef(() => AcademicPeriodsModule),
    CloudinaryModule,
    PrinterModule,
    InstitutionSettingsModule,
    AvecCatalogsModule,
    PayrollModule,
    forwardRef(() => DocumentsModule),
  ],
  exports: [
    TypeOrmModule,
    EmpleadosService,
    ConstanciaService,
    ExcelUploadService,
    CloudinaryModule,
    ActivityService,
    EmployeeRepository,
    EmployeePeriodAssignmentRepository,
    EmployeeUpsertService,
  ],
})
export class EmpleadosModule {}
