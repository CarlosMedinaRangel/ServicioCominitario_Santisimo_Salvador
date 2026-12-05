import {
  EmployeePeriodAssignment,
  EmployeeType,
} from '../entities/employee-period-assignment.entity';
import { Employee } from '../entities/employee.entity';
import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';
import { type SafeUser, toSafeUser } from '../../auth/dto/user-response.dto';

export interface ResolvedEmployeeResponse {
  userId: Employee['userId'];
  start_date: Employee['start_date'];
  employeeType: EmployeeType;
  position: string;
  work_time: string;
  hours_per_day: number;
  work_schedule: string;
  academicPeriodId: string | null;
  academicPeriod: AcademicPeriod | null;
  periodAssignments?: EmployeePeriodAssignment[];
  user?: SafeUser;
  schedules?: Employee['schedules'];
  groups?: Employee['groups'];
  activities?: Employee['activities'];
}

/**
 * Picks the assignment matching `preferredPeriodId`, otherwise the active period,
 * otherwise the most recent assignment available.
 */
export function resolvePeriodAssignment(
  employee: Employee,
  preferredPeriodId?: string,
): EmployeePeriodAssignment | undefined {
  const assignments = employee.periodAssignments;
  if (!assignments || assignments.length === 0) {
    return undefined;
  }

  if (preferredPeriodId) {
    const exact = assignments.find(
      (item) => item.academicPeriodId === preferredPeriodId,
    );
    if (exact) return exact;
  }

  const active = assignments.find(
    (item) => item.academicPeriod?.isActive === true,
  );
  if (active) return active;

  return [...assignments].sort((a, b) => {
    const aTime = a.academicPeriod?.startDate
      ? new Date(a.academicPeriod.startDate).getTime()
      : new Date(a.createdAt).getTime();
    const bTime = b.academicPeriod?.startDate
      ? new Date(b.academicPeriod.startDate).getTime()
      : new Date(b.createdAt).getTime();
    return bTime - aTime;
  })[0];
}

/**
 * Projects a normalized Employee entity together with its resolved period assignment
 * into the flat API view expected by UI consumers and reports.
 */
export function toEmployeeResponse(
  employee: Employee,
  preferredPeriodId?: string,
): ResolvedEmployeeResponse {
  const assignment = resolvePeriodAssignment(employee, preferredPeriodId);

  return {
    userId: employee.userId,
    start_date: employee.start_date,
    employeeType: assignment?.employeeType ?? EmployeeType.DOCENTE,
    position: assignment?.position ?? '',
    work_time: assignment?.work_time ?? '08:00:00',
    hours_per_day: assignment?.hours_per_day ?? 8,
    work_schedule: assignment?.work_schedule ?? '',
    academicPeriodId: assignment?.academicPeriodId ?? null,
    academicPeriod: assignment?.academicPeriod ?? null,
    ...(employee.periodAssignments !== undefined
      ? { periodAssignments: employee.periodAssignments }
      : {}),
    ...(employee.user !== undefined ? { user: toSafeUser(employee.user) } : {}),
    ...(employee.schedules !== undefined
      ? { schedules: employee.schedules }
      : {}),
    ...(employee.groups !== undefined ? { groups: employee.groups } : {}),
    ...(employee.activities !== undefined
      ? { activities: employee.activities }
      : {}),
  };
}
