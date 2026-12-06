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
  religion: Employee['religion'];
  hireDateAvec: Employee['hireDateAvec'];
  hireDateOfficial: Employee['hireDateOfficial'];
  academicTitleCode: Employee['academicTitleCode'];
  postgraduateLevel: Employee['postgraduateLevel'];
  employeeType: EmployeeType;
  position: string;
  cargoCode: string | null;
  educationLevelCode: string | null;
  categorySystem: string | null;
  categorySchool: string | null;
  weeklyHours: number | null;
  dedicationHours: number | null;
  work_time: string | null;
  hours_per_day: number | null;
  work_schedule: string | null;
  academicPeriodId: string | null;
  academicPeriod: AcademicPeriod | null;
  periodAssignments?: EmployeePeriodAssignment[];
  user?: SafeUser;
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
    religion: employee.religion ?? null,
    hireDateAvec: employee.hireDateAvec ?? null,
    hireDateOfficial: employee.hireDateOfficial ?? null,
    academicTitleCode: employee.academicTitleCode ?? null,
    postgraduateLevel: employee.postgraduateLevel ?? null,
    employeeType: assignment?.employeeType ?? EmployeeType.DOCENTE,
    position: assignment?.position ?? '',
    cargoCode: assignment?.cargoCode ?? null,
    educationLevelCode: assignment?.educationLevelCode ?? null,
    categorySystem: assignment?.categorySystem ?? null,
    categorySchool: assignment?.categorySchool ?? null,
    weeklyHours: assignment?.weeklyHours ?? null,
    dedicationHours: assignment?.dedicationHours ?? null,
    work_time: assignment?.work_time ?? null,
    hours_per_day: assignment?.hours_per_day ?? null,
    work_schedule: assignment?.work_schedule ?? null,
    academicPeriodId: assignment?.academicPeriodId ?? null,
    academicPeriod: assignment?.academicPeriod ?? null,
    ...(employee.periodAssignments !== undefined
      ? { periodAssignments: employee.periodAssignments }
      : {}),
    ...(employee.user !== undefined ? { user: toSafeUser(employee.user) } : {}),
    ...(employee.activities !== undefined
      ? { activities: employee.activities }
      : {}),
  };
}
