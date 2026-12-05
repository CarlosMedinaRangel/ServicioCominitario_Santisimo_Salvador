import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';
import { EntityData } from '../../common/types/entity-data.type';

/**
 * Períodos escolares canónicos para desarrollo y pruebas de historial laboral.
 */
export const CANONICAL_PREVIOUS_PERIOD = {
  label: 'Septiembre 2025 - Julio 2026',
  startDate: new Date('2025-09-01T00:00:00.000Z'),
  endDate: new Date('2026-07-31T00:00:00.000Z'),
  isActive: false,
} satisfies Omit<EntityData<AcademicPeriod>, 'id' | 'createdAt' | 'updatedAt'>;

export const CANONICAL_ACTIVE_PERIOD = {
  label: 'Septiembre 2026 - Julio 2027',
  startDate: new Date('2026-09-01T00:00:00.000Z'),
  endDate: new Date('2027-07-31T00:00:00.000Z'),
  isActive: true,
} satisfies Omit<EntityData<AcademicPeriod>, 'id' | 'createdAt' | 'updatedAt'>;
