import { Injectable, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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
import { ActivitySeeder } from './seeders/activity.seeder';
import { DocumentSeeder } from './seeders/document.seeder';

@Injectable()
export class SeedService {
  constructor(
    @InjectRepository(AcademicPeriod)
    private readonly academicPeriodRepository: Repository<AcademicPeriod>,
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(EmployeePeriodAssignment)
    private readonly assignmentRepository: Repository<EmployeePeriodAssignment>,
    @InjectRepository(Schedule)
    private readonly scheduleRepository: Repository<Schedule>,
    @InjectRepository(Group)
    private readonly groupRepository: Repository<Group>,
    @InjectRepository(Activity)
    private readonly activityRepository: Repository<Activity>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(DocumentVerification)
    private readonly docVerificationRepository: Repository<DocumentVerification>,
    @InjectRepository(AvecCatalog)
    private readonly avecCatalogRepository: Repository<AvecCatalog>,
    @InjectRepository(InstitutionSettings)
    private readonly institutionSettingsRepository: Repository<InstitutionSettings>,
    private readonly configService: ConfigService,
    private readonly academicPeriodSeeder: AcademicPeriodSeeder,
    private readonly avecCatalogSeeder: AvecCatalogSeeder,
    private readonly institutionSettingsSeeder: InstitutionSettingsSeeder,
    private readonly userSeeder: UserSeeder,
    private readonly employeeSeeder: EmployeeSeeder,
    private readonly activitySeeder: ActivitySeeder,
    private readonly documentSeeder: DocumentSeeder,
  ) { }

  async runSeed() {
    const env = this.configService.get<string>('NODE_ENV');
    if (env !== 'development') {
      throw new ForbiddenException(
        `El seeder solo puede ejecutarse en entorno de desarrollo. NODE_ENV actual: "${env}". Se requiere estrictamente "development".`,
      );
    }

    await this.deleteTables();

    // 1. Ejecutar seeders en orden de dependencia relacional
    const periods = await this.academicPeriodSeeder.run();
    const avecCatalogs = await this.avecCatalogSeeder.run();
    const users = await this.userSeeder.run();
    const employees = await this.employeeSeeder.run(users, periods);
    const institutionSettings = await this.institutionSettingsSeeder.run({
      director: users.sussy,
      rector: users.ronald,
    });
    const activities = await this.activitySeeder.run(employees);
    const documents = await this.documentSeeder.run(users, employees);

    return {
      message: 'Database seeded successfully',
      academicPeriodsCount: 2,
      avecCatalogsCount: avecCatalogs.count,
      institutionSettingsCount: institutionSettings.count,
      usersCount: 1 + 6 + users.bulk.length,
      employeesCount: 6 + employees.bulk.length,
      activitiesCount: activities.activitiesCount,
      documentsCount: documents.totalCount,
    };
  }

  private async deleteTables() {
    // Eliminación en orden inverso para respetar restricciones de Foreign Key
    await this.docVerificationRepository.query('DELETE FROM document_verifications');
    await this.docVerificationRepository.query('DELETE FROM payroll_snapshots');
    await this.docVerificationRepository.query('DELETE FROM payroll_imports');
    await this.activityRepository.query('DELETE FROM activities');
    await this.groupRepository.query('DELETE FROM groups');
    await this.scheduleRepository.query('DELETE FROM schedules');
    await this.assignmentRepository.query('DELETE FROM employee_period_assignments');
    await this.institutionSettingsRepository.query(
      'DELETE FROM institution_settings',
    );
    await this.employeeRepository.query('DELETE FROM employees');
    await this.academicPeriodRepository.query('DELETE FROM academic_periods');
    await this.avecCatalogRepository.query('DELETE FROM avec_catalogs');
    await this.userRepository.query('DELETE FROM users');
  }
}
