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
  employeeType?: EmployeeType;
  position?: string;
  work_time?: string;
  hours_per_day?: number;
  work_schedule?: string;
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
      if (input.start_date !== undefined) {
        existingEmployee.start_date = parsedStartDate;
        employee = await manager.save(Employee, existingEmployee);
      } else {
        employee = existingEmployee;
      }
    } else {
      const created = manager.create(Employee, {
        userId: input.userId,
        start_date: parsedStartDate,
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
      existingAssignment.work_time =
        input.work_time ?? existingAssignment.work_time;
      existingAssignment.hours_per_day =
        input.hours_per_day ?? existingAssignment.hours_per_day;
      existingAssignment.work_schedule =
        input.work_schedule ?? existingAssignment.work_schedule;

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
      work_time: input.work_time ?? '08:00:00',
      hours_per_day: input.hours_per_day ?? 8,
      work_schedule: input.work_schedule ?? 'Lunes a Viernes, 8am - 4pm',
    });

    const assignment = await manager.save(
      EmployeePeriodAssignment,
      createdAssignment,
    );

    return { employee, assignment, academicPeriod, createdEmployee };
  }
}
