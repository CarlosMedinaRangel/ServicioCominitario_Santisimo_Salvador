import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { PayrollSnapshot } from '../entities/payroll-snapshot.entity';

const SNAPSHOT_SENSITIVE_SELECT_COLUMNS: (keyof PayrollSnapshot)[] = [
  'sueldoClasificacion',
  'sueldoSistema',
  'sueldoPlantel',
  'primaAntiguedad',
  'primaAntiguedadSistema',
  'primaEjercicioDocente',
  'primaEjercicioDocenteSistema',
  'primaGeografica',
  'primaGeograficaSistema',
  'primaCompensacionAcademica',
  'primaCompensacionAcademicaSistema',
  'primaPorHijo',
  'primaPorHijoSistema',
  'childrenCount',
  'primaAsistencial',
  'primaCompensatoria',
  'primaEducacionEspecial',
  'primaEducacionTecnica',
  'primaJerarquica',
  'primaNocturno',
  'deductionSso',
  'deductionRpe',
  'deductionFaov',
  'grossTotalSchool',
  'grossTotalSystem',
  'netTotalSchool',
  'hasSystemDiscrepancy',
  'discrepancyDetails',
];

@Injectable()
export class PayrollSnapshotRepository extends Repository<PayrollSnapshot> {
  constructor(private readonly dataSource: DataSource) {
    super(PayrollSnapshot, dataSource.createEntityManager());
  }

  async findWithFinancialsByEmployee(
    employeeId: string,
    limit = 24,
  ): Promise<PayrollSnapshot[]> {
    const qb = this.createQueryBuilder('ps')
      .leftJoinAndSelect('ps.academicPeriod', 'ap')
      .where('ps.employeeId = :employeeId', { employeeId })
      .orderBy('ps.periodYear', 'DESC')
      .addOrderBy('ps.periodMonth', 'DESC')
      .take(limit);

    for (const col of SNAPSHOT_SENSITIVE_SELECT_COLUMNS) {
      qb.addSelect(`ps.${String(col)}`);
    }

    return qb.getMany();
  }
}
