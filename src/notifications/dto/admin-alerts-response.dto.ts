import { ApiProperty } from '@nestjs/swagger';

export type AdminAlertType =
  | 'UNVERIFIED_AVEC_CODES'
  | 'PAYROLL_DISCREPANCIES'
  | 'INSTITUTION_SETTINGS_INCOMPLETE';

export class AdminAlertItemDto {
  @ApiProperty({ example: 'unverified-avec-codes' })
  id!: string;

  @ApiProperty({
    enum: [
      'UNVERIFIED_AVEC_CODES',
      'PAYROLL_DISCREPANCIES',
      'INSTITUTION_SETTINGS_INCOMPLETE',
    ],
  })
  type!: AdminAlertType;

  @ApiProperty({ enum: ['warning', 'info'] })
  severity!: 'warning' | 'info';

  @ApiProperty({ example: 'Códigos AVEC sin verificar' })
  title!: string;

  @ApiProperty({ example: 'Hay 5 código(s) pendientes de aprobación.' })
  description!: string;

  @ApiProperty({ example: 5 })
  count!: number;

  @ApiProperty({ example: '/administracion?tab=catalogos' })
  actionPath!: string;
}

export class AdminAlertsResponseDto {
  @ApiProperty({ example: 2 })
  totalAlerts!: number;

  @ApiProperty({ example: 16 })
  totalPendingItems!: number;

  @ApiProperty({ type: [AdminAlertItemDto] })
  alerts!: AdminAlertItemDto[];
}
