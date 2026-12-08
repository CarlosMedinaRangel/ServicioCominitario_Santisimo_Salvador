import { EntityData } from '../../common/types/entity-data.type';
import {
  InstitutionSettings,
  SalarySourcePolicy,
} from '../entities/institution-settings.entity';

export const CANONICAL_INSTITUTION_SETTINGS = {
  id: 'e0000000-0000-4000-8000-000000000001',
  singletonKey: 'PRIMARY',
  institutionName: 'UNIDAD EDUCATIVA COLEGIO SANTÍSIMO SALVADOR',
  agreementText: 'CONVENIO MPPE – AVEC',
  plantelCode: 'PD01022023',
  avecCode: '230032',
  rif: 'J-09004532-5',
  address:
    'Av. Ferrero Tamayo "Sector Las Mercedes", Pueblo Nuevo, San Cristóbal – Estado Táchira – Venezuela',
  phone: '(0276) 343 58 39',
  telefax: '(0276) 341 78 43',
  email: 'santisimosalvador@yahoo.es',
  city: 'San Cristóbal',
  salarySourcePolicy: SalarySourcePolicy.PLANTEL,
  foodBenefitDocente: 1000,
  foodBenefitAdministrativo: 1000,
  foodBenefitObrero: 1127,
  signer1EmployeeUserId: null,
  signer1: null,
  signer1Prefix: 'Prof.',
  signer2EmployeeUserId: null,
  signer2: null,
  signer2Prefix: 'Lcdo.',
} satisfies Omit<EntityData<InstitutionSettings>, 'createdAt' | 'updatedAt'>;
