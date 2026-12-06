import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';
import { Employee } from '../entities/employee.entity';
import {
  EmployeePeriodAssignment,
  EmployeeType,
} from '../entities/employee-period-assignment.entity';

export interface UpsertEmployeeAssignmentInput {
  userId: string;
  academicPeriodId?: string;
  start_date?: Date | string;
  religion?: string | null;
  hireDateAvec?: Date | string | null;
  hireDateOfficial?: Date | string | null;
  academicTitleCode?: string | null;
  postgraduateLevel?: string | null;
  employeeType?: EmployeeType;
  position?: string;
  cargoCode?: string | null;
  educationLevelCode?: string | null;
  categorySystem?: string | null;
  categorySchool?: string | null;
  weeklyHours?: number | null;
  dedicationHours?: number | null;
  work_time?: string | null;
  hours_per_day?: number | null;
  work_schedule?: string | null;
}

export interface UpsertEmployeeAssignmentResult {
  employee: Employee;
  assignment: EmployeePeriodAssignment;
  academicPeriod: AcademicPeriod;
  createdEmployee: boolean;
}

/**
 * Shared transactional domain helper ensuring both CRUD and Excel batch imports
 * synchronize Employee and EmployeePeriodAssignment through identical rules.
 */
@Injectable()
export class EmployeeUpsertService {
  /**
   * Resolves the target academic period inside the active transaction manager.
   */
  async resolveTargetPeriod(
    manager: EntityManager,
    academicPeriodId?: string,
  ): Promise<AcademicPeriod> {
    if (academicPeriodId) {
      const target = await manager.findOne(AcademicPeriod, {
        where: { id: academicPeriodId },
      });
      if (!target) {
        throw new NotFoundException(
          `Período académico con ID ${academicPeriodId} no encontrado.`,
        );
      }
      return target;
    }

    const active = await manager.findOne(AcademicPeriod, {
      where: { isActive: true },
    });
    if (!active) {
      throw new BadRequestException(
        'No existe ningún período académico activo para registrar la asignación laboral.',
      );
    }
    return active;
  }

  /**
   * Creates or updates the base Employee row and upserts the period assignment
   * for the resolved AcademicPeriod inside an atomic EntityManager transaction.
   */
  async upsertWithPeriodAssignment(
    manager: EntityManager,
    input: UpsertEmployeeAssignmentInput,
  ): Promise<UpsertEmployeeAssignmentResult> {
    const academicPeriod = await this.resolveTargetPeriod(
      manager,
      input.academicPeriodId,
    );

    const existingEmployee = await manager.findOne(Employee, {
      where: { userId: input.userId },
    });

    const parsedStartDate = input.start_date
      ? new Date(input.start_date)
      : existingEmployee?.start_date ?? new Date();

    let employee: Employee;
    const createdEmployee = !existingEmployee;

    if (existingEmployee) {
      let dirtyEmployee = false;
      if (input.start_date !== undefined) {
        existingEmployee.start_date = parsedStartDate;
        dirtyEmployee = true;
      }
      if (input.religion !== undefined) {
        existingEmployee.religion = input.religion;
        dirtyEmployee = true;
      }
      if (input.hireDateAvec !== undefined) {
        existingEmployee.hireDateAvec = input.hireDateAvec
          ? new Date(input.hireDateAvec)
          : null;
        dirtyEmployee = true;
      }
      if (input.hireDateOfficial !== undefined) {
        existingEmployee.hireDateOfficial = input.hireDateOfficial
          ? new Date(input.hireDateOfficial)
          : null;
        dirtyEmployee = true;
      }
      if (input.academicTitleCode !== undefined) {
        existingEmployee.academicTitleCode = input.academicTitleCode;
        dirtyEmployee = true;
      }
      if (input.postgraduateLevel !== undefined) {
        existingEmployee.postgraduateLevel = input.postgraduateLevel;
        dirtyEmployee = true;
      }

      employee = dirtyEmployee
        ? await manager.save(Employee, existingEmployee)
        : existingEmployee;
    } else {
      const created = manager.create(Employee, {
        userId: input.userId,
        start_date: parsedStartDate,
        religion: input.religion ?? null,
        hireDateAvec: input.hireDateAvec ? new Date(input.hireDateAvec) : null,
        hireDateOfficial: input.hireDateOfficial
          ? new Date(input.hireDateOfficial)
          : null,
        academicTitleCode: input.academicTitleCode ?? null,
        postgraduateLevel: input.postgraduateLevel ?? null,
      });
      employee = await manager.save(Employee, created);
    }

    const existingAssignment = await manager.findOne(
      EmployeePeriodAssignment,
      {
        where: {
          employeeId: employee.userId,
          academicPeriodId: academicPeriod.id,
        },
      },
    );

    if (existingAssignment) {
      existingAssignment.employeeType =
        input.employeeType ?? existingAssignment.employeeType;
      existingAssignment.position =
        input.position ?? existingAssignment.position;
      if (input.cargoCode !== undefined)
        existingAssignment.cargoCode = input.cargoCode;
      if (input.educationLevelCode !== undefined)
        existingAssignment.educationLevelCode = input.educationLevelCode;
      if (input.categorySystem !== undefined)
        existingAssignment.categorySystem = input.categorySystem;
      if (input.categorySchool !== undefined)
        existingAssignment.categorySchool = input.categorySchool;
      if (input.weeklyHours !== undefined)
        existingAssignment.weeklyHours = input.weeklyHours;
      if (input.dedicationHours !== undefined)
        existingAssignment.dedicationHours = input.dedicationHours;
      if (input.work_time !== undefined)
        existingAssignment.work_time = input.work_time;
      if (input.hours_per_day !== undefined)
        existingAssignment.hours_per_day = input.hours_per_day;
      if (input.work_schedule !== undefined)
        existingAssignment.work_schedule = input.work_schedule;

      const assignment = await manager.save(
        EmployeePeriodAssignment,
        existingAssignment,
      );
      return { employee, assignment, academicPeriod, createdEmployee };
    }

    const createdAssignment = manager.create(EmployeePeriodAssignment, {
      employeeId: employee.userId,
      academicPeriodId: academicPeriod.id,
      employeeType: input.employeeType ?? EmployeeType.DOCENTE,
      position: input.position ?? 'Docente',
      cargoCode: input.cargoCode ?? null,
      educationLevelCode: input.educationLevelCode ?? null,
      categorySystem: input.categorySystem ?? null,
      categorySchool: input.categorySchool ?? null,
      weeklyHours: input.weeklyHours ?? null,
      dedicationHours: input.dedicationHours ?? null,
      work_time: input.work_time ?? null,
      hours_per_day: input.hours_per_day ?? null,
      work_schedule: input.work_schedule ?? null,
    });

    const assignment = await manager.save(
      EmployeePeriodAssignment,
      createdAssignment,
    );

    return { employee, assignment, academicPeriod, createdEmployee };
  }
}
