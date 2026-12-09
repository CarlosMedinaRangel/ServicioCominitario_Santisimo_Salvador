import { Injectable } from '@nestjs/common';
import { AvecCatalogsRepository } from '../avec-catalogs/avec-catalogs.repository';
import { InstitutionSettingsRepository } from '../institution-settings/institution-settings.repository';
import { PayrollImportRepository } from '../payroll/repositories/payroll-import.repository';
import {
  AdminAlertItemDto,
  AdminAlertsResponseDto,
} from './dto/admin-alerts-response.dto';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly avecCatalogsRepo: AvecCatalogsRepository,
    private readonly payrollImportRepo: PayrollImportRepository,
    private readonly institutionSettingsRepo: InstitutionSettingsRepository,
  ) {}

  async getAdminAlerts(): Promise<AdminAlertsResponseDto> {
    const alerts: AdminAlertItemDto[] = [];

    const [unverifiedCodes, recentImports, settings] = await Promise.all([
      this.avecCatalogsRepo.findAllFiltered({ isVerified: false }),
      this.payrollImportRepo.findRecentImports(1),
      this.institutionSettingsRepo.findPrimary(),
    ]);

    if (unverifiedCodes.length > 0) {
      const sample = unverifiedCodes
        .slice(0, 4)
        .map((c) => c.code)
        .join(', ');
      const extra =
        unverifiedCodes.length > 4
          ? ` (+${unverifiedCodes.length - 4} más)`
          : '';
      alerts.push({
        id: 'unverified-avec-codes',
        type: 'UNVERIFIED_AVEC_CODES',
        severity: 'warning',
        title: 'Códigos AVEC sin verificar',
        description: `${unverifiedCodes.length} código(s) requieren aprobación en Catálogos AVEC: ${sample}${extra}.`,
        count: unverifiedCodes.length,
        actionPath: '/administracion?tab=catalogos',
      });
    }

    const latestImport = recentImports[0];
    if (latestImport && latestImport.discrepancyWarningsCount > 0) {
      const monthPadded = String(latestImport.periodMonth).padStart(2, '0');
      alerts.push({
        id: 'payroll-discrepancies',
        type: 'PAYROLL_DISCREPANCIES',
        severity: 'warning',
        title: 'Discrepancias en última nómina',
        description: `${latestImport.discrepancyWarningsCount} empleado(s) con diferencias Plantel vs. SISTEMA en ${latestImport.filename} (${monthPadded}/${latestImport.periodYear}).`,
        count: latestImport.discrepancyWarningsCount,
        actionPath: '/administracion?tab=institucion',
      });
    }

    const missingSettings: string[] = [];
    if (!settings) {
      missingSettings.push('configuración institucional');
    } else {
      if (!settings.institutionName?.trim()) missingSettings.push('nombre');
      if (!settings.plantelCode?.trim()) missingSettings.push('código plantel');
      if (!settings.avecCode?.trim()) missingSettings.push('código AVEC');
      if (!settings.rif?.trim()) missingSettings.push('RIF');
      if (!settings.signer1EmployeeUserId) missingSettings.push('Firmante 1');
      if (!settings.signer2EmployeeUserId) missingSettings.push('Firmante 2');
      if (Number(settings.foodBenefitDocente ?? 0) <= 0) {
        missingSettings.push('Cestaticket');
      }
    }

    if (missingSettings.length > 0) {
      alerts.push({
        id: 'institution-settings-incomplete',
        type: 'INSTITUTION_SETTINGS_INCOMPLETE',
        severity: 'info',
        title: 'Configuración institucional incompleta',
        description: `Faltan datos obligatorios en Institución: ${missingSettings.join(', ')}.`,
        count: missingSettings.length,
        actionPath: '/administracion?tab=institucion',
      });
    }

    const totalPendingItems = alerts.reduce((sum, item) => sum + item.count, 0);

    return {
      totalAlerts: alerts.length,
      totalPendingItems,
      alerts,
    };
  }
}
