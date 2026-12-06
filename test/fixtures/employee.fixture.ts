import { DeepPartial } from 'typeorm';
import { Employee } from '../../src/empleados/entities/employee.entity';
import { EmployeeType } from '../../src/empleados/entities/employee-period-assignment.entity';
import { createMockUser, EntityData } from './user.fixture';

export type EmployeeFixtureOverrides = (
  | Partial<EntityData<Employee>>
  | DeepPartial<Employee>
) & {
  position?: string;
  employeeType?: EmployeeType;
  work_time?: string | null;
  hours_per_day?: number | null;
  work_schedule?: string | null;
  cargoCode?: string | null;
  educationLevelCode?: string | null;
  categorySystem?: string | null;
  categorySchool?: string | null;
  weeklyHours?: number | null;
  dedicationHours?: number | null;
  academicPeriodId?: string;
};

/**
 * Creates a mock Employee entity with sensible defaults for unit tests.
 *
 * 🛡️ SCHEMA DRIFT TRIPWIRE:
 * Instead of casting blindly with `as Employee`, the default mock object is bound
 * via `satisfies EntityData<Employee>`.
 *
 * Why this matters:
 * If an engineer alters `Employee` (e.g., adds a mandatory column, renames a property,
 * or changes a data type in `src/empleados/entities/employee.entity.ts`), TypeScript will
 * fail compilation HERE immediately, ensuring our test suite reflects real database invariants.
 *
 * @param overrides Optional partial properties to override defaults.
 * @returns An actual `Employee` instance conforming 100% to the TypeORM schema.
 */
export function createMockEmployee(
  overrides: EmployeeFixtureOverrides = {},
): Employee {
  const {
    position,
    employeeType,
    work_time,
    hours_per_day,
    work_schedule,
    cargoCode,
    educationLevelCode,
    categorySystem,
    categorySchool,
    weeklyHours,
    dedicationHours,
    academicPeriodId,
    ...entityOverrides
  } = overrides;

  const defaultUserId =
    'userId' in entityOverrides && typeof entityOverrides.userId === 'string'
      ? entityOverrides.userId
      : 'emp-uuid-mock-1';

  const defaultEmployeeData = {
    userId: defaultUserId,
    start_date: new Date('2020-01-15T00:00:00.000Z'),
    user: createMockUser({ id: defaultUserId }),
    periodAssignments: [
      {
        id: 'assign-default-id',
        employeeId: defaultUserId,
        academicPeriodId: academicPeriodId ?? 'period-active-id',
        employeeType: employeeType ?? EmployeeType.DOCENTE,
        position: position ?? 'Docente Titular',
        work_time: work_time !== undefined ? work_time : '08:00:00',
        hours_per_day: hours_per_day !== undefined ? hours_per_day : 8,
        work_schedule:
          work_schedule !== undefined
            ? work_schedule
            : 'Lunes a Viernes, 7:00am - 1:00pm',
        cargoCode: cargoCode ?? null,
        educationLevelCode: educationLevelCode ?? null,
        categorySystem: categorySystem ?? null,
        categorySchool: categorySchool ?? null,
        weeklyHours: weeklyHours ?? null,
        dedicationHours: dedicationHours ?? null,
        academicPeriod: {
          id: academicPeriodId ?? 'period-active-id',
          label: 'Septiembre 2026 - Julio 2027',
          startDate: new Date('2026-09-01T00:00:00.000Z'),
          endDate: new Date('2027-07-31T00:00:00.000Z'),
          isActive: true,
          createdAt: new Date('2026-09-01T00:00:00.000Z'),
          updatedAt: new Date('2026-09-01T00:00:00.000Z'),
        },
        createdAt: new Date('2026-09-01T00:00:00.000Z'),
        updatedAt: new Date('2026-09-01T00:00:00.000Z'),
      },
    ],
    activities: [],
  } satisfies EntityData<Employee>;

  const employee = new Employee();
  return Object.assign(employee, defaultEmployeeData, entityOverrides);
}
