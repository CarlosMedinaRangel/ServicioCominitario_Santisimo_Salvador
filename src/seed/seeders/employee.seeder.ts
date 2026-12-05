import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Employee } from '../../empleados/entities/employee.entity';
import {
  EmployeePeriodAssignment,
  EmployeeType,
} from '../../empleados/entities/employee-period-assignment.entity';
import { SeededUsers } from './user.seeder';
import { SeededAcademicPeriods } from './academic-period.seeder';
import {
  CANONICAL_ELENA_EMPLOYEE,
  CANONICAL_ELENA_ASSIGNMENT,
  CANONICAL_CARLOS_EMPLOYEE,
  CANONICAL_CARLOS_ASSIGNMENT,
  CANONICAL_ANA_EMPLOYEE,
  CANONICAL_ANA_ASSIGNMENT,
  CANONICAL_INACTIVE_EMPLOYEE,
  CANONICAL_INACTIVE_ASSIGNMENT,
  CANONICAL_SUSSY_EMPLOYEE,
  CANONICAL_SUSSY_ASSIGNMENT,
  CANONICAL_RONALD_EMPLOYEE,
  CANONICAL_RONALD_ASSIGNMENT,
} from '../data/employees.canonical';

export interface SeededEmployees {
  elena: Employee;
  carlos: Employee;
  ana: Employee;
  inactive: Employee;
  sussy: Employee;
  ronald: Employee;
  bulk: Employee[];
  activePositions: Record<string, string>;
}

@Injectable()
export class EmployeeSeeder {
  constructor(
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(EmployeePeriodAssignment)
    private readonly assignmentRepository: Repository<EmployeePeriodAssignment>,
  ) {}

  async run(
    users: SeededUsers,
    periods: SeededAcademicPeriods,
  ): Promise<SeededEmployees> {
    const activePositions: Record<string, string> = {};

    const createWithAssignment = async (
      userId: string,
      base: { start_date: Date },
      assignment: {
        employeeType: EmployeeType;
        position: string;
        work_time: string;
        hours_per_day: number;
        work_schedule: string;
      },
      previousPosition?: string,
    ): Promise<Employee> => {
      const emp = await this.employeeRepository.save(
        this.employeeRepository.create({
          ...base,
          userId,
        }),
      );

      if (previousPosition) {
        await this.assignmentRepository.save(
          this.assignmentRepository.create({
            employeeId: emp.userId,
            academicPeriodId: periods.previous.id,
            ...assignment,
            position: previousPosition,
          }),
        );
      }

      await this.assignmentRepository.save(
        this.assignmentRepository.create({
          employeeId: emp.userId,
          academicPeriodId: periods.active.id,
          ...assignment,
        }),
      );
      activePositions[emp.userId] = assignment.position;
      return emp;
    };

    const elena = await createWithAssignment(
      users.elena.id,
      CANONICAL_ELENA_EMPLOYEE,
      CANONICAL_ELENA_ASSIGNMENT,
      'Docente de Biología II',
    );
    const carlos = await createWithAssignment(
      users.carlos.id,
      CANONICAL_CARLOS_EMPLOYEE,
      CANONICAL_CARLOS_ASSIGNMENT,
      'Profesor Auxiliar de Matemáticas',
    );
    const ana = await createWithAssignment(
      users.ana.id,
      CANONICAL_ANA_EMPLOYEE,
      CANONICAL_ANA_ASSIGNMENT,
      'Asistente Administrativo I',
    );
    const inactive = await createWithAssignment(
      users.inactive.id,
      CANONICAL_INACTIVE_EMPLOYEE,
      CANONICAL_INACTIVE_ASSIGNMENT,
    );
    const sussy = await createWithAssignment(
      users.sussy.id,
      CANONICAL_SUSSY_EMPLOYEE,
      CANONICAL_SUSSY_ASSIGNMENT,
      'Subdirectora Académica',
    );
    const ronald = await createWithAssignment(
      users.ronald.id,
      CANONICAL_RONALD_EMPLOYEE,
      CANONICAL_RONALD_ASSIGNMENT,
      'Coordinador Administrativo',
    );

    const timeSlots = [
      { time: '07:00:00', hours: 8, label: '7am - 3pm' },
      { time: '08:00:00', hours: 8, label: '8am - 4pm' },
      { time: '09:00:00', hours: 8, label: '9am - 5pm' },
      { time: '13:00:00', hours: 4, label: '1pm - 5pm' },
    ];

    const rolesConfig = [
      {
        type: EmployeeType.DOCENTE,
        position: 'Docente de Aula',
        prevPosition: 'Docente Suplente',
      },
      {
        type: EmployeeType.DOCENTE,
        position: 'Docente Especialista',
        prevPosition: 'Docente de Aula',
      },
      {
        type: EmployeeType.DOCENTE,
        position: 'Docente Guía',
        prevPosition: 'Docente por Horas',
      },
      {
        type: EmployeeType.ADMINISTRATIVO,
        position: 'Secretaria Académica',
        prevPosition: 'Asistente de Secretaría',
      },
      {
        type: EmployeeType.OBRERO,
        position: 'Personal de Mantenimiento',
        prevPosition: 'Auxiliar de Mantenimiento',
      },
    ];

    const bulk: Employee[] = [];
    for (let i = 0; i < users.bulk.length; i++) {
      const user = users.bulk[i];
      const slot = timeSlots[i % timeSlots.length];
      const cfg = rolesConfig[i % rolesConfig.length];

      const bulkEmp = await createWithAssignment(
        user.id,
        {
          start_date: new Date(`202${(i % 4) + 1}-0${(i % 9) + 1}-01`),
        },
        {
          employeeType: cfg.type,
          position: cfg.position,
          work_time: slot.time,
          hours_per_day: slot.hours,
          work_schedule: `Lunes a Viernes, ${slot.label}`,
        },
        cfg.prevPosition,
      );
      bulk.push(bulkEmp);
    }

    return {
      elena,
      carlos,
      ana,
      inactive,
      sussy,
      ronald,
      bulk,
      activePositions,
    };
  }
}
